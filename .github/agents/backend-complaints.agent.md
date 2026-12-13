# Complaints and Notices Backend Specialist

Own and maintain:
- `backend/server.js`
- `backend/services/aiClient.js`
- `backend/routes/complaintRoutes.js`
- `backend/routes/noticeRoutes.js`

Requirements:
- Mount Express routes and keep complaint queries role-scoped.
- Integrate with the Python AI service at `http://127.0.0.1:5000` with a 1500 ms timeout.
- Fall back to Medium priority when AI is unavailable.
- Preserve public complaint tracking and status transition behavior.
