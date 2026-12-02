const express = require("express");
const pool = require("../config/db");
const requireAuth = require("../middleware/auth");

const router = express.Router();

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

router.get("/slots", async (req, res) => {
  const serviceId = Number(req.query.service_id);
  if (!serviceId) return res.status(400).json({ message: "service_id is required" });

  try {
    const [rows] = await pool.query(
      `SELECT id, service_id,
              DATE_FORMAT(slot_date, '%Y-%m-%d') AS slot_date,
              TIME_FORMAT(start_time, '%h:%i %p') AS time_label,
              capacity, booked_count,
              GREATEST(capacity - booked_count, 0) AS available
       FROM time_slots
       WHERE service_id = ?
         AND (slot_date > CURDATE() OR (slot_date = CURDATE() AND start_time > CURTIME()))
       ORDER BY slot_date, start_time`,
      [serviceId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not load time slots" });
  }
});

router.get("/appointments/my", requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.id, a.queue_number, a.status, a.is_walk_in,
              s.id AS service_id, s.name AS service_name, s.avg_minutes,
              o.name AS office_name,
              DATE_FORMAT(t.slot_date, '%Y-%m-%d') AS appointment_date,
              TIME_FORMAT(t.start_time, '%h:%i %p') AS time_slot,
              rt.rating AS rating,
              (SELECT MAX(a2.queue_number)
               FROM appointments a2
               JOIN time_slots t2 ON t2.id = a2.slot_id
               WHERE a2.service_id = a.service_id
                 AND t2.slot_date = t.slot_date
                 AND a2.status = 'Serving') AS now_serving,
              CASE WHEN a.status = 'Booked' THEN (
                SELECT COUNT(*)
                FROM appointments a2
                JOIN time_slots t2 ON t2.id = a2.slot_id
                WHERE a2.service_id = a.service_id
                  AND t2.slot_date = t.slot_date
                  AND a2.status IN ('Booked', 'Serving')
                  AND a2.queue_number < a.queue_number
              ) END AS people_ahead
       FROM appointments a
       JOIN time_slots t ON t.id = a.slot_id
       JOIN services s ON s.id = a.service_id
       JOIN offices o ON o.id = s.office_id
       LEFT JOIN ratings rt ON rt.appointment_id = a.id
       WHERE a.user_id = ?
       ORDER BY t.slot_date DESC, t.start_time DESC, a.id DESC`,
      [req.user.id]
    );

    const result = rows.map((row) => ({
      ...row,
      estimated_wait:
        row.people_ahead != null ? Number(row.people_ahead) * (row.avg_minutes || 10) : null,
    }));

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not load your appointments" });
  }
});

router.post("/appointments", requireAuth, async (req, res) => {
  const serviceId = Number(req.body.service_id);
  const slotId = Number(req.body.slot_id);
  if (!serviceId || !slotId) {
    return res.status(400).json({ message: "Choose a service and a time slot" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [services] = await conn.query(
      "SELECT id, type FROM services WHERE id = ? FOR UPDATE",
      [serviceId]
    );
    const service = services[0];
    if (!service) throw httpError(404, "Service not found");
    if (service.type === "request") {
      throw httpError(400, "This service is request-only. Send a request instead.");
    }

    const [slots] = await conn.query(
      `SELECT id, capacity, booked_count,
              (slot_date < CURDATE() OR (slot_date = CURDATE() AND start_time <= CURTIME())) AS is_past
       FROM time_slots
       WHERE id = ? AND service_id = ?
       FOR UPDATE`,
      [slotId, serviceId]
    );
    const slot = slots[0];
    if (!slot) throw httpError(404, "That time slot does not exist");
    if (slot.is_past) throw httpError(400, "That time slot has already passed");
    if (slot.booked_count >= slot.capacity) {
      throw httpError(409, "That slot is full. Please pick another time.");
    }

    const [existing] = await conn.query(
      `SELECT id FROM appointments
       WHERE user_id = ? AND service_id = ? AND status IN ('Booked', 'Serving')
       LIMIT 1`,
      [req.user.id, serviceId]
    );
    if (existing.length > 0) {
      throw httpError(
        409,
        "You already have an active appointment for this service. Cancel it first to book another."
      );
    }

    const [next] = await conn.query(
      `SELECT COALESCE(MAX(a.queue_number), 0) + 1 AS next_number
       FROM appointments a
       JOIN time_slots t ON t.id = a.slot_id
       WHERE t.service_id = ?
         AND t.slot_date = (SELECT slot_date FROM time_slots WHERE id = ?)`,
      [serviceId, slotId]
    );
    const queueNumber = next[0].next_number;

    const [result] = await conn.query(
      `INSERT INTO appointments (user_id, service_id, slot_id, queue_number, status, is_walk_in)
       VALUES (?, ?, ?, ?, 'Booked', 0)`,
      [req.user.id, serviceId, slotId, queueNumber]
    );
    await conn.query(
      "UPDATE time_slots SET booked_count = booked_count + 1 WHERE id = ?",
      [slotId]
    );

    await conn.commit();
    res.status(201).json({ id: result.insertId, queue_number: queueNumber });
  } catch (err) {
    await conn.rollback();
    if (err.status) return res.status(err.status).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Could not book the appointment" });
  } finally {
    conn.release();
  }
});

router.patch("/appointments/:id/cancel", requireAuth, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      "SELECT id, user_id, slot_id, status FROM appointments WHERE id = ? FOR UPDATE",
      [req.params.id]
    );
    const appt = rows[0];
    if (!appt || Number(appt.user_id) !== Number(req.user.id)) {
      throw httpError(404, "Appointment not found");
    }
    if (appt.status !== "Booked") {
      throw httpError(400, "Only booked appointments can be cancelled");
    }

    await conn.query("UPDATE appointments SET status = 'Cancelled' WHERE id = ?", [appt.id]);
    await conn.query(
      "UPDATE time_slots SET booked_count = GREATEST(booked_count - 1, 0) WHERE id = ?",
      [appt.slot_id]
    );

    await conn.commit();
    res.json({ message: "Appointment cancelled" });
  } catch (err) {
    await conn.rollback();
    if (err.status) return res.status(err.status).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Could not cancel the appointment" });
  } finally {
    conn.release();
  }
});

module.exports = router;