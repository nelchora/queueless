const express = require("express");
const pool = require("../config/db");
const requireAuth = require("../middleware/auth");
const requireStaff = require("../middleware/requireStaff");

const router = express.Router();

const STATUSES = ["Submitted", "Processing", "Ready for Pickup", "Claimed", "Rejected"];

const transitions = {
  Submitted: ["Processing", "Rejected"],
  Processing: ["Ready for Pickup", "Rejected"],
  "Ready for Pickup": ["Claimed", "Rejected"],
  Claimed: [],
  Rejected: [],
};

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

router.post("/requests", requireAuth, async (req, res) => {
  const serviceId = Number(req.body.service_id);
  const copies = Number(req.body.copies ?? 1);
  const purpose = String(req.body.purpose || "").trim();

  if (!serviceId) return res.status(400).json({ message: "Choose a service" });
  if (!Number.isInteger(copies) || copies < 1 || copies > 10) {
    return res.status(400).json({ message: "Copies must be a whole number from 1 to 10" });
  }
  if (!purpose) return res.status(400).json({ message: "Tell us the purpose of your request" });
  if (purpose.length > 255) {
    return res.status(400).json({ message: "Purpose must be 255 characters or fewer" });
  }

  try {
    const [services] = await pool.query("SELECT id, type FROM services WHERE id = ?", [serviceId]);
    if (services.length === 0) return res.status(404).json({ message: "Service not found" });
    if (services[0].type === "appointment") {
      return res.status(400).json({ message: "This service is appointment-only. Book a time slot instead." });
    }

    const [result] = await pool.query(
      "INSERT INTO requests (user_id, service_id, copies, purpose, status) VALUES (?, ?, ?, ?, 'Submitted')",
      [req.user.id, serviceId, copies, purpose]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not send your request" });
  }
});

router.get("/requests/my", requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.id, r.service_id, r.copies, r.purpose, r.status, r.remarks,
              r.created_at, r.updated_at,
              s.name AS service_name, o.name AS office_name
       FROM requests r
       JOIN services s ON s.id = r.service_id
       JOIN offices o ON o.id = s.office_id
       WHERE r.user_id = ?
       ORDER BY r.created_at DESC, r.id DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not load your requests" });
  }
});

router.get("/staff/requests", requireAuth, requireStaff, async (req, res) => {
  try {
    const isAdmin = req.staff.role === "admin";
    const officeId = isAdmin ? Number(req.query.office_id) || null : req.staff.office_id;
    if (!isAdmin && !officeId) {
      return res.status(403).json({
        message: "Your account is not linked to an office. Ask an admin to assign one.",
      });
    }

    const status = STATUSES.includes(req.query.status) ? req.query.status : null;
    const q = String(req.query.q || "").trim();
    const like = `%${q}%`;

    const [offices] = isAdmin
      ? await pool.query("SELECT id, name FROM offices ORDER BY name")
      : [[]];

    const [requests] = await pool.query(
      `SELECT r.id, r.service_id, r.copies, r.purpose, r.status, r.remarks,
              r.created_at, r.updated_at,
              s.name AS service_name, o.name AS office_name,
              u.full_name AS student_name, u.email AS student_email
       FROM requests r
       JOIN services s ON s.id = r.service_id
       JOIN offices o ON o.id = s.office_id
       JOIN users u ON u.id = r.user_id
       WHERE (? IS NULL OR s.office_id = ?)
         AND (? IS NULL OR r.status = ?)
         AND (? = '' OR u.full_name LIKE ? OR u.email LIKE ? OR s.name LIKE ? OR r.purpose LIKE ?)
       ORDER BY FIELD(r.status, 'Submitted', 'Processing', 'Ready for Pickup', 'Claimed', 'Rejected'),
                r.created_at DESC`,
      [officeId, officeId, status, status, q, like, like, like, like]
    );

    res.json({ offices, requests });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not load the requests" });
  }
});

router.patch("/staff/requests/:id", requireAuth, requireStaff, async (req, res) => {
  const nextStatus = req.body.status || null;
  const remarksGiven = req.body.remarks !== undefined;
  const remarks = remarksGiven ? String(req.body.remarks).trim() : null;

  if (!nextStatus && !remarksGiven) {
    return res.status(400).json({ message: "Nothing to update" });
  }
  if (nextStatus && !STATUSES.includes(nextStatus)) {
    return res.status(400).json({ message: "Invalid status" });
  }
  if (remarks && remarks.length > 255) {
    return res.status(400).json({ message: "Remarks must be 255 characters or fewer" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT r.id, r.status, r.remarks, s.office_id
       FROM requests r
       JOIN services s ON s.id = r.service_id
       WHERE r.id = ?
       FOR UPDATE`,
      [req.params.id]
    );
    const current = rows[0];
    if (!current) throw httpError(404, "Request not found");
    if (req.staff.role !== "admin" && current.office_id !== req.staff.office_id) {
      throw httpError(403, "That request belongs to another office");
    }

    const newRemarks = remarksGiven ? remarks || null : current.remarks;
    let newStatus = current.status;

    if (nextStatus && nextStatus !== current.status) {
      if (!transitions[current.status].includes(nextStatus)) {
        throw httpError(400, `A ${current.status} request cannot be changed to ${nextStatus}.`);
      }
      if (nextStatus === "Rejected" && !newRemarks) {
        throw httpError(400, "Add a remark explaining why this request is rejected.");
      }
      newStatus = nextStatus;
    }

    await conn.query(
      "UPDATE requests SET status = ?, remarks = ?, updated_at = NOW() WHERE id = ?",
      [newStatus, newRemarks, current.id]
    );

    await conn.commit();
    res.json({ message: "Updated" });
  } catch (err) {
    await conn.rollback();
    if (err.status) return res.status(err.status).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Could not update the request" });
  } finally {
    conn.release();
  }
});

module.exports = router;