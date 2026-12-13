# Smart Electricity Portal Repository Instructions

## Architecture
- Backend: Node.js + Express + SQLite (`sqlite3`) + Nodemailer.
- Backend port: `3000`.
- SQLite file: `database/smart_electricity.sqlite`.
- Database schema: `database/schema.sql`.
- Python AI service: `ai-service/app.py`, port `5000`.
- The frontend is a static HTML/CSS/JavaScript portal.

## Authentication Security
- Citizen registration must require successful verification of a 6-digit Email OTP before the account is activated.
- OTP values must be stored only as hashes. Pending registration data may remain in `otp_verifications` for no more than five minutes.
- If SMTP credentials are not configured, log the OTP clearly to the terminal using:
  `[OTP VERIFICATION] Email: <email> | OTP: <code>`
- Never accept or activate a citizen account without a matching, unexpired OTP.

## UI Protection
- Never alter `frontend/index.html`.
- Never alter `shared/officer-workspace.css`.
- Preserve existing frontend behavior and protected CSS files.
