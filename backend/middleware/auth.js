const jwt = require("jsonwebtoken");
const pool = require("../config/db");

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Please log in first" });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res
      .status(401)
      .json({ message: "Your session has expired. Please log in again." });
  }

  try {
    // Load the account fresh, so role changes and deactivation apply right away
    const [rows] = await pool.query(
      "SELECT id, full_name, email, role, office_id, is_active FROM users WHERE id = ?",
      [payload.id]
    );
    const user = rows[0];
    if (!user || !user.is_active) {
      return res.status(401).json({ message: "This account is not active." });
    }
    req.user = user;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not verify your login" });
  }
}

module.exports = requireAuth;
module.exports.requireAuth = requireAuth;