const express = require("express");
const bcrypt = require("bcrypt");
const pool = require("../config/db");
const requireAuth = require("../middleware/auth");

const router = express.Router();

const ROLES = ["student", "staff", "admin"];

function requireAdmin(req, res, next) {
  if (req.user.role !== "admin") {
    return res.status(403).json({ message: "Admin access only" });
  }
  next();
}

function validateAnnouncement(body) {
  const title = String(body.title || "").trim();
  const content = String(body.content || "").trim();
  if (!title) return { error: "Enter a title" };
  if (title.length > 150) return { error: "Title must be 150 characters or fewer" };
  if (!content) return { error: "Enter the announcement text" };
  if (content.length > 2000) return { error: "Text must be 2000 characters or fewer" };
  return { title, content };
}

async function officeExists(id) {
  const [rows] = await pool.query("SELECT id FROM offices WHERE id = ?", [id]);
  return rows.length > 0;
}

router.get("/announcements", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, title, content, created_at, updated_at FROM announcements ORDER BY created_at DESC, id DESC LIMIT 50"
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not load announcements" });
  }
});

router.post("/admin/announcements", requireAuth, requireAdmin, async (req, res) => {
  const v = validateAnnouncement(req.body);
  if (v.error) return res.status(400).json({ message: v.error });

  try {
    const [result] = await pool.query(
      "INSERT INTO announcements (title, content, created_by) VALUES (?, ?, ?)",
      [v.title, v.content, req.user.id]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not post the announcement" });
  }
});

router.put("/admin/announcements/:id", requireAuth, requireAdmin, async (req, res) => {
  const v = validateAnnouncement(req.body);
  if (v.error) return res.status(400).json({ message: v.error });

  try {
    const [result] = await pool.query(
      "UPDATE announcements SET title = ?, content = ? WHERE id = ?",
      [v.title, v.content, req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Announcement not found" });
    }
    res.json({ message: "Updated" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not update the announcement" });
  }
});

router.delete("/admin/announcements/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const [result] = await pool.query("DELETE FROM announcements WHERE id = ?", [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Announcement not found" });
    }
    res.json({ message: "Deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not delete the announcement" });
  }
});

router.get("/admin/users", requireAuth, requireAdmin, async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    const like = `%${q}%`;
    const role = ROLES.includes(req.query.role) ? req.query.role : null;

    const [offices] = await pool.query("SELECT id, name FROM offices ORDER BY name");
    const [users] = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.role, u.office_id, o.name AS office_name,
              u.is_active, u.created_at
       FROM users u
       LEFT JOIN offices o ON o.id = u.office_id
       WHERE u.email NOT LIKE '%@walkin.local'
         AND (? = '' OR u.full_name LIKE ? OR u.email LIKE ?)
         AND (? IS NULL OR u.role = ?)
       ORDER BY FIELD(u.role, 'admin', 'staff', 'student'), u.full_name`,
      [q, like, like, role, role]
    );
    res.json({ offices, users });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not load the accounts" });
  }
});

router.post("/admin/users", requireAuth, requireAdmin, async (req, res) => {
  const fullName = String(req.body.full_name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const role = req.body.role;
  const officeId = Number(req.body.office_id) || null;

  if (!fullName) return res.status(400).json({ message: "Enter the full name" });
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: "Enter a valid email address" });
  if (password.length < 8) {
    return res.status(400).json({ message: "Password must be at least 8 characters" });
  }
  if (!["staff", "admin"].includes(role)) {
    return res.status(400).json({ message: "Choose Staff or Admin" });
  }

  try {
    if (role === "staff") {
      if (!officeId) return res.status(400).json({ message: "Choose an office for the staff account" });
      if (!(await officeExists(officeId))) {
        return res.status(400).json({ message: "That office does not exist" });
      }
    }

    const [existing] = await pool.query("SELECT id FROM users WHERE email = ?", [email]);
    if (existing.length > 0) {
      return res.status(409).json({ message: "Email is already registered" });
    }

    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      "INSERT INTO users (full_name, email, password_hash, role, office_id) VALUES (?, ?, ?, ?, ?)",
      [fullName, email, hash, role, role === "staff" ? officeId : null]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not create the account" });
  }
});

router.patch("/admin/users/:id", requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);

  try {
    const [rows] = await pool.query(
      "SELECT id, role, office_id, is_active FROM users WHERE id = ?",
      [id]
    );
    const target = rows[0];
    if (!target) return res.status(404).json({ message: "Account not found" });

    let role = target.role;
    let officeId = target.office_id;
    let active = target.is_active ? 1 : 0;

    if (req.body.role !== undefined) {
      if (!ROLES.includes(req.body.role)) return res.status(400).json({ message: "Invalid role" });
      role = req.body.role;
    }
    if (req.body.office_id !== undefined) {
      officeId = req.body.office_id ? Number(req.body.office_id) : null;
    }
    if (req.body.is_active !== undefined) {
      active = req.body.is_active ? 1 : 0;
    }

    if (id === Number(req.user.id) && (role !== target.role || !active)) {
      return res.status(400).json({
        message: "You cannot change your own role or deactivate your own account.",
      });
    }

    if (role === "staff") {
      if (!officeId) return res.status(400).json({ message: "Choose an office for staff accounts" });
      if (!(await officeExists(officeId))) {
        return res.status(400).json({ message: "That office does not exist" });
      }
    } else {
      officeId = null;
    }

    await pool.query("UPDATE users SET role = ?, office_id = ?, is_active = ? WHERE id = ?", [
      role,
      officeId,
      active,
      id,
    ]);
    res.json({ message: "Updated" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not update the account" });
  }
});

module.exports = router;