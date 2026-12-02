const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const pool = require("../config/db");
const requireAuth = require("../middleware/auth");

const router = express.Router();

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function cleanDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || "")) ? value : null;
}

async function requireStaff(req, res, next) {
  try {
    const [rows] = await pool.query("SELECT role, office_id FROM users WHERE id = ?", [req.user.id]);
    const me = rows[0];
    if (!me || !["staff", "admin"].includes(me.role)) {
      return res.status(403).json({ message: "Staff access only" });
    }
    req.staff = me;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not verify your account" });
  }
}

function scopeOffice(req) {
  if (req.staff.role === "admin") {
    return Number(req.query.office_id || req.body?.office_id) || null;
  }
  return req.staff.office_id;
}

async function getServiceForStaff(conn, req, serviceId) {
  const [rows] = await conn.query(
    "SELECT id, office_id, type FROM services WHERE id = ? FOR UPDATE",
    [serviceId]
  );
  const service = rows[0];
  if (!service) throw httpError(404, "Service not found");
  if (req.staff.role !== "admin" && service.office_id !== req.staff.office_id) {
    throw httpError(403, "That service belongs to another office");
  }
  return service;
}

router.get("/staff/queue", requireAuth, requireStaff, async (req, res) => {
  try {
    const isAdmin = req.staff.role === "admin";
    const officeId = scopeOffice(req);
    if (!isAdmin && !officeId) {
      return res.status(403).json({
        message: "Your account is not linked to an office. Ask an admin to assign one.",
      });
    }

    const [offices] = isAdmin
      ? await pool.query("SELECT id, name FROM offices ORDER BY name")
      : [[]];
    if (!officeId) return res.json({ office_id: null, offices, services: [], appointments: [] });

    const date = cleanDate(req.query.date);

    const [services] = await pool.query(
      "SELECT id, name, type FROM services WHERE office_id = ? ORDER BY name",
      [officeId]
    );

    const [appointments] = await pool.query(
      `SELECT a.id, a.queue_number, a.status, a.is_walk_in, a.service_id,
              s.name AS service_name, u.full_name AS student_name,
              TIME_FORMAT(t.start_time, '%h:%i %p') AS time_slot
       FROM appointments a
       JOIN time_slots t ON t.id = a.slot_id
       JOIN services s ON s.id = a.service_id
       JOIN users u ON u.id = a.user_id
       WHERE s.office_id = ? AND t.slot_date = COALESCE(?, CURDATE())
       ORDER BY s.name, a.queue_number`,
      [officeId, date]
    );

    res.json({ office_id: officeId, offices, services, appointments });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not load the queue" });
  }
});

router.post("/staff/call-next", requireAuth, requireStaff, async (req, res) => {
  const serviceId = Number(req.body.service_id);
  const date = cleanDate(req.body.date);
  if (!serviceId) return res.status(400).json({ message: "Choose a service" });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await getServiceForStaff(conn, req, serviceId);

    const [serving] = await conn.query(
      `SELECT a.queue_number
       FROM appointments a JOIN time_slots t ON t.id = a.slot_id
       WHERE a.service_id = ? AND t.slot_date = COALESCE(?, CURDATE()) AND a.status = 'Serving'
       LIMIT 1`,
      [serviceId, date]
    );
    if (serving.length > 0) {
      throw httpError(409, `Finish serving #${serving[0].queue_number} first.`);
    }

    const [waiting] = await conn.query(
      `SELECT a.id, a.queue_number, u.full_name
       FROM appointments a
       JOIN time_slots t ON t.id = a.slot_id
       JOIN users u ON u.id = a.user_id
       WHERE a.service_id = ? AND t.slot_date = COALESCE(?, CURDATE()) AND a.status = 'Booked'
       ORDER BY a.queue_number
       LIMIT 1
       FOR UPDATE`,
      [serviceId, date]
    );
    if (waiting.length === 0) throw httpError(404, "No one is waiting for this service.");

    await conn.query(
      "UPDATE appointments SET status = 'Serving', called_at = NOW() WHERE id = ?",
      [waiting[0].id]
    );

    await conn.commit();
    res.json({ queue_number: waiting[0].queue_number, student_name: waiting[0].full_name });
  } catch (err) {
    await conn.rollback();
    if (err.status) return res.status(err.status).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Could not call the next student" });
  } finally {
    conn.release();
  }
});

const transitions = {
  Serving: ["Booked"],
  Served: ["Serving"],
  NoShow: ["Booked", "Serving"],
};

router.patch("/staff/appointments/:id/status", requireAuth, requireStaff, async (req, res) => {
  const next = req.body.status;
  if (!transitions[next]) return res.status(400).json({ message: "Invalid status" });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT a.id, a.status, a.slot_id, a.is_walk_in, a.service_id, s.office_id,
              DATE_FORMAT(t.slot_date, '%Y-%m-%d') AS slot_date
       FROM appointments a
       JOIN services s ON s.id = a.service_id
       JOIN time_slots t ON t.id = a.slot_id
       WHERE a.id = ?
       FOR UPDATE`,
      [req.params.id]
    );
    const appt = rows[0];
    if (!appt) throw httpError(404, "Appointment not found");
    if (req.staff.role !== "admin" && appt.office_id !== req.staff.office_id) {
      throw httpError(403, "That appointment belongs to another office");
    }
    if (!transitions[next].includes(appt.status)) {
      throw httpError(400, `A ${appt.status} appointment cannot be changed to ${next}.`);
    }

    if (next === "Serving") {
      const [serving] = await conn.query(
        `SELECT a2.queue_number
         FROM appointments a2 JOIN time_slots t2 ON t2.id = a2.slot_id
         WHERE a2.service_id = ? AND t2.slot_date = ? AND a2.status = 'Serving' AND a2.id <> ?
         LIMIT 1`,
        [appt.service_id, appt.slot_date, appt.id]
      );
      if (serving.length > 0) {
        throw httpError(409, `Finish serving #${serving[0].queue_number} first.`);
      }
      await conn.query(
        "UPDATE appointments SET status = 'Serving', called_at = NOW() WHERE id = ?",
        [appt.id]
      );
    } else if (next === "Served") {
      await conn.query(
        "UPDATE appointments SET status = 'Served', completed_at = NOW() WHERE id = ?",
        [appt.id]
      );
    } else {
      await conn.query(
        "UPDATE appointments SET status = 'NoShow', completed_at = NOW() WHERE id = ?",
        [appt.id]
      );
      if (!appt.is_walk_in) {
        await conn.query(
          "UPDATE time_slots SET booked_count = GREATEST(booked_count - 1, 0) WHERE id = ?",
          [appt.slot_id]
        );
      }
    }

    await conn.commit();
    res.json({ message: "Updated" });
  } catch (err) {
    await conn.rollback();
    if (err.status) return res.status(err.status).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Could not update the appointment" });
  } finally {
    conn.release();
  }
});

router.post("/staff/walk-ins", requireAuth, requireStaff, async (req, res) => {
  const serviceId = Number(req.body.service_id);
  const fullName = String(req.body.full_name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  if (!serviceId || !fullName) {
    return res.status(400).json({ message: "Choose a service and enter the student's name" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const service = await getServiceForStaff(conn, req, serviceId);
    if (service.type === "request") {
      throw httpError(400, "This service is request-only and has no queue.");
    }

    const [slots] = await conn.query(
      `SELECT id FROM time_slots
       WHERE service_id = ? AND slot_date = CURDATE()
       ORDER BY start_time LIMIT 1`,
      [serviceId]
    );
    if (slots.length === 0) {
      throw httpError(400, "There is no time slot for this service today. Add a slot first.");
    }

    let userId = null;
    if (email) {
      const [users] = await conn.query("SELECT id, role FROM users WHERE email = ?", [email]);
      if (users.length === 0) {
        throw httpError(
          404,
          "No student has that email. Leave the email empty to add them as a guest."
        );
      }
      if (users[0].role !== "student") {
        throw httpError(400, "That email belongs to a staff or admin account.");
      }
      userId = users[0].id;

      const [active] = await conn.query(
        `SELECT id FROM appointments
         WHERE user_id = ? AND service_id = ? AND status IN ('Booked', 'Serving') LIMIT 1`,
        [userId, serviceId]
      );
      if (active.length > 0) {
        throw httpError(409, "This student already has an active appointment for this service.");
      }
    }

    if (!userId) {
      const guestEmail = `walkin-${Date.now()}-${crypto.randomBytes(3).toString("hex")}@walkin.local`;
      const hash = await bcrypt.hash(crypto.randomBytes(16).toString("hex"), 10);
      const [created] = await conn.query(
        "INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'student')",
        [fullName, guestEmail, hash]
      );
      userId = created.insertId;
    }

    const [next] = await conn.query(
      `SELECT COALESCE(MAX(a.queue_number), 0) + 1 AS next_number
       FROM appointments a JOIN time_slots t ON t.id = a.slot_id
       WHERE a.service_id = ? AND t.slot_date = CURDATE()`,
      [serviceId]
    );
    const queueNumber = next[0].next_number;

    await conn.query(
      `INSERT INTO appointments (user_id, service_id, slot_id, queue_number, status, is_walk_in)
       VALUES (?, ?, ?, ?, 'Booked', 1)`,
      [userId, serviceId, slots[0].id, queueNumber]
    );

    await conn.commit();
    res.status(201).json({ queue_number: queueNumber });
  } catch (err) {
    await conn.rollback();
    if (err.status) return res.status(err.status).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Could not add the walk-in" });
  } finally {
    conn.release();
  }
});

module.exports = router;