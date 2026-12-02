const express = require("express");
const pool = require("../config/db");
const requireAuth = require("../middleware/auth");
const requireStaff = require("../middleware/requireStaff");

const router = express.Router();

router.post("/ratings", requireAuth, async (req, res) => {
  const appointmentId = Number(req.body.appointment_id);
  const rating = Number(req.body.rating);
  const comment = String(req.body.comment || "").trim();

  if (!appointmentId) return res.status(400).json({ message: "Choose an appointment to rate" });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ message: "Choose a rating from 1 to 5 stars" });
  }
  if (comment.length > 255) {
    return res.status(400).json({ message: "Comment must be 255 characters or fewer" });
  }

  try {
    const [rows] = await pool.query(
      "SELECT id, user_id, service_id, status FROM appointments WHERE id = ?",
      [appointmentId]
    );
    const appt = rows[0];
    if (!appt || Number(appt.user_id) !== Number(req.user.id)) {
      return res.status(404).json({ message: "Appointment not found" });
    }
    if (appt.status !== "Served") {
      return res.status(400).json({ message: "You can rate a service after you have been served." });
    }

    await pool.query(
      "INSERT INTO ratings (appointment_id, user_id, service_id, rating, comment) VALUES (?, ?, ?, ?, ?)",
      [appt.id, req.user.id, appt.service_id, rating, comment || null]
    );
    res.status(201).json({ message: "Thank you for your feedback" });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "You already rated this appointment." });
    }
    console.error(err);
    res.status(500).json({ message: "Could not save your rating" });
  }
});

router.get("/staff/ratings", requireAuth, requireStaff, async (req, res) => {
  try {
    const isAdmin = req.staff.role === "admin";
    const officeId = isAdmin ? Number(req.query.office_id) || null : req.staff.office_id;
    if (!isAdmin && !officeId) {
      return res.status(403).json({
        message: "Your account is not linked to an office. Ask an admin to assign one.",
      });
    }

    const [offices] = isAdmin
      ? await pool.query("SELECT id, name FROM offices ORDER BY name")
      : [[]];

    const [services] = await pool.query(
      `SELECT s.id AS service_id, s.name AS service_name, o.name AS office_name,
              ROUND(AVG(r.rating), 2) AS average, COUNT(r.id) AS total
       FROM services s
       JOIN offices o ON o.id = s.office_id
       JOIN ratings r ON r.service_id = s.id
       WHERE (? IS NULL OR s.office_id = ?)
       GROUP BY s.id, s.name, o.name
       ORDER BY average DESC, total DESC`,
      [officeId, officeId]
    );

    const [comments] = await pool.query(
      `SELECT r.id, r.rating, r.comment, r.created_at, s.name AS service_name
       FROM ratings r
       JOIN services s ON s.id = r.service_id
       WHERE (? IS NULL OR s.office_id = ?)
         AND r.comment IS NOT NULL AND r.comment <> ''
       ORDER BY r.created_at DESC
       LIMIT 20`,
      [officeId, officeId]
    );

    res.json({ offices, services, comments });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not load the ratings" });
  }
});

module.exports = router;