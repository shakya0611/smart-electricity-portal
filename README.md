# Smart Electricity Portal

A full-stack complaint management portal for citizens and UPPCL officers. The application uses a shared-origin architecture so the browser loads the frontend and API from one deployment URL.

## Architecture

- **Frontend:** Static HTML/CSS/JavaScript served by Express from `/frontend`, `/officer-portal`, `/upper-officer-portal`, `/xen`, `/admin-portal`, and `/shared`.
- **Backend:** Node.js 20 and Express provide authentication, complaint workflows, notices, reports, admin APIs, and static hosting.
- **Database:** SQLite stores users, complaints, notices, and operational data in `database/smart_electricity.sqlite`.
- **AI service:** A Python standard-library HTTP service performs category and priority prediction and duplicate analysis.
- **Email:** Nodemailer sends registration OTPs through SMTP when configured; without SMTP, OTPs are logged to the backend console for local development.

The backend and AI service run together in one container. Browser requests use relative `/api` URLs on the same origin. When a page is opened directly with `file://` or from Live Server on a port other than 3000, the browser falls back to `http://localhost:3000`.

## Demo logins

All seeded demo accounts use the password `Password@123`.

| Portal | Login identifier |
| --- | --- |
| Citizen | `citizen@uppcl-demo.in` |
| JE Sarsol | `je.sarsol@uppcl.in` |
| SDO | `sdo@uppcl.in` |
| XEN | `xen@uppcl.in` |
| Admin | `admin@uppcl.in` |

The database is seeded automatically when it contains no users. These credentials are for demonstration only and must be changed before production use.

## Local setup

Requirements: Node.js 20, Python 3, and npm.

```sh
cd backend
npm ci
cd ..
./start.sh
```

On Windows, run `start.bat`. The portal is available at `http://localhost:3000`; `/` redirects to the citizen portal.

To run the backend separately:

```sh
cd backend
npm start
```

The AI service listens on `127.0.0.1:5000` by default. It requires no third-party Python packages.

## Email OTP setup

Copy `backend/.env.example` to `backend/.env` and configure SMTP:

```dotenv
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-smtp-user
SMTP_PASS=your-smtp-password
SMTP_FROM=Smart Electricity Portal <no-reply@example.com>
```

For SMTP providers that require implicit TLS, set `SMTP_SECURE=true` and use the provider's TLS port. If SMTP variables are absent, registration still works locally but the OTP is printed in the server log and is not emailed.

## Production deployment

The included Dockerfile builds the complete application:

```sh
docker build -t smart-electricity-portal .
docker run --rm -p 3000:3000 \
  -e JWT_SECRET="<long-random-secret>" \
  -e SMTP_HOST="<smtp-host>" \
  -e SMTP_PORT="587" \
  -e SMTP_SECURE="false" \
  -e SMTP_USER="<smtp-user>" \
  -e SMTP_PASS="<smtp-password>" \
  -e SMTP_FROM="Smart Electricity Portal <no-reply@example.com>" \
  -v smart-electricity-db:/app/database \
  smart-electricity-portal
```

Set `PORT` to the port assigned by the hosting platform; the container listens on `0.0.0.0`. Keep `AI_SERVICE_URL=http://127.0.0.1:5000` unless the AI service is deliberately split into another deployment.

### Render or Railway

1. Create a web service from this repository and select the Dockerfile.
2. Set `JWT_SECRET` to a long random value.
3. Configure the SMTP variables above.
4. Add a persistent volume mounted at `/app/database`.
5. Deploy. The platform supplies `PORT`; the application serves frontend and API on the same public origin.

### AWS EC2

1. Install Docker and clone the repository on the instance.
2. Build the image with the command above.
3. Run it with a persistent database volume and a reverse proxy such as Nginx or AWS Application Load Balancer for HTTPS.
4. Restrict inbound access to the proxy and set the application environment variables securely.

For all production environments, replace the demo passwords, use a strong `JWT_SECRET`, set SMTP credentials through the platform's secret manager, and back up the SQLite volume regularly.
