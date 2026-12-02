const pool = require("../config/db");

module.exports = async function requireStaff(req, res, next) {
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
};