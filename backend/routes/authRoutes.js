const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/db");
const { sendOtpEmail } = require("../services/emailService");
const { requireAuth } = require("../middleware/authMiddleware");

const router = express.Router();

function profile(row) {
  return {
    id: row.id,
    full_name: row.name,
    name: row.name,
    email: row.email,
    role: row.role,
    phone: row.phone,
    consumer_number: row.consumer_number,
    district: row.district,
    subdivision: row.subdivision,
    is_verified: Boolean(row.is_verified)
  };
}

function signedToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, district: user.district, subdivision: user.subdivision },
    process.env.JWT_SECRET || "smart-electricity-dev-secret",
    { expiresIn: "8h" }
  );
}

router.post("/send-otp", async (req, res) => {
  try {
    const name = String(req.body.name || req.body.full_name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const consumerNumber = String(req.body.consumer_number || "").trim() || null;
    const district = String(req.body.district || "Aligarh").trim();
    const subdivision = String(req.body.subdivision || "").trim() || null;
    if (name.length < 2) return res.status(400).json({ message: "Full name is required." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: "A valid email address is required." });
    if (password.length < 8) return res.status(400).json({ message: "Password must contain at least 8 characters." });
    const existing = await db.get("SELECT id FROM users WHERE email = ?", [email]);
    if (existing) return res.status(409).json({ message: "An account already exists for this email." });

    const passwordHash = await bcrypt.hash(password, 10);
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    await db.run(`INSERT INTO otp_verifications
      (email,name,password_hash,consumer_number,district,subdivision,otp_hash,expires_at,attempts)
      VALUES (?,?,?,?,?,?,?,?,0)
      ON CONFLICT(email) DO UPDATE SET
        name=excluded.name,password_hash=excluded.password_hash,
        consumer_number=excluded.consumer_number,district=excluded.district,
        subdivision=excluded.subdivision,otp_hash=excluded.otp_hash,
        expires_at=excluded.expires_at,attempts=0,created_at=datetime('now')`,
      [email,name,passwordHash,consumerNumber,district,subdivision,otpHash,expiresAt]);
    await sendOtpEmail(email, otp).catch(error => console.error("Email delivery failed:", error.message));
    return res.json({ message: "A 6-digit OTP has been sent to your email.", expires_in_seconds: 300 });
  } catch (error) {
    console.error("send-otp failed:", error);
    return res.status(500).json({ message: "Could not send the verification OTP." });
  }
});

router.post("/verify-otp", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const otp = String(req.body.otp || "").trim();
    if (!/^\d{6}$/.test(otp)) return res.status(400).json({ message: "Enter the 6-digit OTP." });
    const pending = await db.get("SELECT * FROM otp_verifications WHERE email=?", [email]);
    if (!pending) return res.status(404).json({ message: "No pending registration was found for this email." });
    if (new Date(pending.expires_at).getTime() <= Date.now()) {
      await db.run("DELETE FROM otp_verifications WHERE id=?", [pending.id]);
      return res.status(410).json({ message: "The OTP has expired. Request a new one." });
    }
    if (pending.attempts >= 5) return res.status(429).json({ message: "Too many invalid OTP attempts." });
    const valid = await bcrypt.compare(otp, pending.otp_hash);
    if (!valid) {
      await db.run("UPDATE otp_verifications SET attempts=attempts+1 WHERE id=?", [pending.id]);
      return res.status(400).json({ message: "The OTP is invalid." });
    }
    const existing = await db.get("SELECT id FROM users WHERE email=?", [email]);
    if (existing) {
      await db.run("DELETE FROM otp_verifications WHERE id=?", [pending.id]);
      return res.status(409).json({ message: "An account already exists for this email." });
    }
    await db.run("BEGIN");
    const inserted = await db.run(`INSERT INTO users
      (name,email,password_hash,role,consumer_number,district,subdivision,is_verified)
      VALUES (?,?,?, 'citizen',?,?,?,1)`,
      [pending.name,pending.email,pending.password_hash,pending.consumer_number,pending.district,pending.subdivision]);
    await db.run("DELETE FROM otp_verifications WHERE id=?", [pending.id]);
    await db.run("COMMIT");
    const user = await db.get("SELECT * FROM users WHERE id=?", [inserted.lastID]);
    const userProfile = profile(user);
    return res.status(201).json({ token: signedToken(user), user: userProfile });
  } catch (error) {
    try { await db.run("ROLLBACK"); } catch (_) {}
    console.error("verify-otp failed:", error);
    return res.status(500).json({ message: "Could not verify the OTP." });
  }
});

router.post("/login", async (req, res) => {
  try {
    const identifier = String(req.body.identifier || req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const user = await db.get("SELECT * FROM users WHERE email=?", [identifier]);
    if (!user || !user.is_verified) return res.status(401).json({ message: "Invalid credentials or account not verified." });
    if (!(await bcrypt.compare(password, user.password_hash))) return res.status(401).json({ message: "Invalid credentials or account not verified." });
    return res.json({ token: signedToken(user), user: profile(user) });
  } catch (error) {
    console.error("login failed:", error);
    return res.status(500).json({ message: "Could not sign in." });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  const user = await db.get("SELECT * FROM users WHERE id=?", [req.user.id]);
  if (!user || !user.is_verified) return res.status(401).json({ message: "Account is unavailable." });
  return res.json({ user: profile(user) });
});
router.get("/profile", requireAuth, async (req, res) => {
  const user = await db.get("SELECT * FROM users WHERE id=?", [req.user.id]);
  if (!user) return res.status(401).json({ message: "Account is unavailable." });
  return res.json({ user: profile(user) });
});

router.patch("/profile", requireAuth, async (req, res) => {
  const user = await db.get("SELECT * FROM users WHERE id=?", [req.user.id]);
  if (!user) return res.status(401).json({ message: "Account is unavailable." });
  const name = String(req.body.full_name || req.body.name || user.name).trim();
  const email = String(req.body.email || user.email).trim().toLowerCase();
  const phone = String(req.body.phone == null ? user.phone || "" : req.body.phone).trim() || null;
  if (!name || !email) return res.status(400).json({ message: "Name and email are required." });
  await db.run("UPDATE users SET name=?, email=?, phone=? WHERE id=?", [name,email,phone,user.id]);
  const updated = await db.get("SELECT * FROM users WHERE id=?", [user.id]);
  return res.json({ user: profile(updated) });
});

router.patch("/password", requireAuth, async (req, res) => {
  const user = await db.get("SELECT * FROM users WHERE id=?", [req.user.id]);
  if (!user) return res.status(401).json({ message: "Account is unavailable." });
  const currentPassword = String(req.body.current_password || "");
  const newPassword = String(req.body.new_password || req.body.password || "");
  if (newPassword.length < 8) return res.status(400).json({ message: "New password must contain at least 8 characters." });
  if (!(await bcrypt.compare(currentPassword, user.password_hash))) {
    return res.status(400).json({ message: "Current password is incorrect." });
  }
  await db.run("UPDATE users SET password_hash=? WHERE id=?", [await bcrypt.hash(newPassword,10), user.id]);
  return res.json({ message: "Password updated." });
});

module.exports = router;
