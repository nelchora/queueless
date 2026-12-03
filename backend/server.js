
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("./config/db");

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json());

const appointmentRoutes = require("./routes/appointments");
const staffRoutes = require("./routes/staff");
const requestRoutes = require("./routes/requests");
const adminRoutes = require("./routes/admin");
const ratingRoutes = require("./routes/ratings");

app.use("/api", appointmentRoutes);
app.use("/api", staffRoutes);
app.use("/api", requestRoutes);
app.use("/api", adminRoutes);
app.use("/api", ratingRoutes);

function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, office_id: user.office_id },
    process.env.JWT_SECRET,
    { expiresIn: "2h" }
  );
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: "Not authenticated" });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({ message: "Access denied" });
    }
    next();
  };
}

app.get("/api/health", (req, res) => {
  res.json({ message: "QueueLess API is running" });
});

app.get("/api/services", async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT s.*, o.name AS office_name
       FROM services s JOIN offices o ON o.id = s.office_id`
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Unable to retrieve services" });
  }
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const { full_name, email, password } = req.body;

    if (!full_name || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ message: "Invalid email address" });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters",
      });
    }

    const [existing] = await db.execute(
      "SELECT id FROM users WHERE email = ?",
      [email]
    );

    if (existing.length) {
      return res.status(409).json({
        message: "Email is already registered",
      });
    }

    const hash = await bcrypt.hash(password, 10);

    const [result] = await db.execute(
      "INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)",
      [full_name, email, hash]
    );

    const user = {
      id: result.insertId,
      full_name,
      email,
      role: "student",
      office_id: null,
    };

    res.status(201).json({
      token: signToken(user),
      user,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Registration failed" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password, login_as } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const [rows] = await db.execute(
      `SELECT id, full_name, email, password_hash, role, office_id, is_active
       FROM users WHERE email = ?`,
      [email]
    );

    const user = rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    if (!user.is_active) {
      return res.status(403).json({
        message: "This account is deactivated. Contact an administrator.",
      });
    }

    if (login_as === "student" && user.role !== "student") {
      return res.status(403).json({
        message: "This is a staff account. Please choose Staff.",
      });
    }

    if (login_as === "staff" && !["staff", "admin"].includes(user.role)) {
      return res.status(403).json({
        message: "This is not a staff account. Please choose Student.",
      });
    }

    delete user.password_hash;

    res.json({
      token: signToken(user),
      user,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Login failed" });
  }
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json(req.user);
});

app.get(
  "/api/staff/ping",
  requireAuth,
  requireRole("staff", "admin"),
  (req, res) => {
    res.json({ message: "Hello staff" });
  }
);

const PORT = process.env.PORT || 5000;

module.exports = app;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}
