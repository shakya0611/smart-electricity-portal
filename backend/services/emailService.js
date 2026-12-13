const nodemailer = require("nodemailer");

async function sendOtpEmail(email, otp) {
  const smtpReady = process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS;
  console.log(`[OTP VERIFICATION] Email: ${email} | OTP: ${otp}`);
  if (!smtpReady) return { delivered: false, fallback: "console" };

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || "false").toLowerCase() === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: email,
    subject: "Your Smart Electricity Portal OTP",
    text: `Your 6-digit verification OTP is ${otp}. It expires in 5 minutes.`,
    html: `<p>Your 6-digit verification OTP is <strong>${otp}</strong>.</p><p>It expires in 5 minutes.</p>`
  });
  return { delivered: true };
}

module.exports = { sendOtpEmail };
