require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("node:path");
const db = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const complaintRoutes = require("./routes/complaintRoutes");
const noticeRoutes = require("./routes/noticeRoutes");
const adminRoutes = require("./routes/adminRoutes");
const { requireAuth } = require("./middleware/authMiddleware");
const { predictComplaint } = require("./services/aiClient");

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

app.use("/api/auth", authRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/officer", complaintRoutes);
app.use("/api/notices", noticeRoutes);
app.use("/api/admin", adminRoutes);

app.get("/api/health", (req, res) => res.json({ status: "ok", service: "Smart Electricity Backend" }));
app.post("/api/ai/predict", async (req, res) => {
  const description = String(req.body && req.body.description || "").trim();
  if (description.length < 3) return res.status(400).json({ message: "A description of at least 3 characters is required." });
  try {
    return res.json(await predictComplaint(description));
  } catch (error) {
    console.error("AI prediction failed:", error);
    return res.status(503).json({ message: "AI prediction is temporarily unavailable." });
  }
});

app.get("/api/meta/categories", async (req, res) => {
  try {
    const categories = await db.all("SELECT code,label FROM complaint_categories WHERE active=1 ORDER BY label");
    return res.json({ categories });
  } catch (error) {
    console.error("GET complaint categories failed:", error);
    return res.status(500).json({ message: "Could not load complaint categories." });
  }
});
app.get("/api/meta/districts", async (req, res) => {
  try {
    const districts = await db.all("SELECT id,name FROM districts WHERE status='active' ORDER BY name");
    return res.json({ districts });
  } catch (error) {
    console.error("GET districts metadata failed:", error);
    return res.status(500).json({ message: "Could not load districts." });
  }
});
app.get("/api/meta/divisions", async (req, res) => {
  try {
    const params = [];
    let where = "WHERE d.status='active' AND v.status='active'";
    if (req.query.district_id) {
      const districtId = Number(req.query.district_id);
      if (!Number.isInteger(districtId)) return res.status(400).json({ message: "Invalid district ID." });
      where += " AND d.id=?";
      params.push(districtId);
    }
    const divisions = await db.all(
      `SELECT v.id,v.name,v.district_id,d.name AS district_name
       FROM divisions v JOIN districts d ON d.id=v.district_id
       ${where} ORDER BY v.name`,
      params
    );
    return res.json({ divisions });
  } catch (error) {
    console.error("GET divisions metadata failed:", error);
    return res.status(500).json({ message: "Could not load divisions." });
  }
});
app.get("/api/meta/subdivisions", async (req, res) => {
  try {
    const params = [];
    let where = "WHERE d.status='active' AND v.status='active' AND s.status='active'";
    if (req.query.division_id) {
      const divisionId = Number(req.query.division_id);
      if (!Number.isInteger(divisionId)) return res.status(400).json({ message: "Invalid division ID." });
      where += " AND v.id=?";
      params.push(divisionId);
    }
    const subdivisions = await db.all(
      `SELECT s.id,s.name,s.division_id,v.name AS division_name
       FROM subdivisions s JOIN divisions v ON v.id=s.division_id
       JOIN districts d ON d.id=v.district_id ${where} ORDER BY s.name`,
      params
    );
    return res.json({ subdivisions });
  } catch (error) {
    console.error("GET subdivisions metadata failed:", error);
    return res.status(500).json({ message: "Could not load subdivisions." });
  }
});
app.get("/api/meta/sections", (req, res) => res.json({ sections: [] }));

app.get("/api/notifications", requireAuth, (req, res) => res.json({ notifications: [], unread_count: 0 }));
app.patch("/api/notifications/read-all", requireAuth, (req, res) => res.json({ message: "Notifications marked as read." }));
app.patch("/api/notifications/:id/read", requireAuth, (req, res) => res.json({ message: "Notification marked as read." }));

const projectRoot = path.resolve(__dirname, "..");
const staticDirectories = [
  "frontend",
  "officer-portal",
  "upper-officer-portal",
  "xen",
  "admin-portal",
  "shared"
];
for (const directory of staticDirectories) {
  app.use(`/${directory}`, express.static(path.join(projectRoot, directory)));
}

app.get("/", (req, res) => res.redirect("/frontend/index.html"));

const port = Number(process.env.PORT || 3000);

db.initialize().then(() => {
  app.listen(port, "0.0.0.0", () => {
    console.log(`Smart Electricity backend listening on http://localhost:${port}`);
  });
}).catch(error => {
  console.error("Database initialization failed:", error);
  process.exit(1);
});
