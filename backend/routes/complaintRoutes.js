const express = require("express");
const multer = require("multer");
const db = require("../config/db");
const { analyzeComplaint } = require("../services/aiClient");
const { requireAuth, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

function publicId(district) {
  const prefix = String(district || "UP").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "UP";
  return `CMP-${prefix}-${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 10)}`;
}

router.post("/", requireAuth, upload.single("photo"), async (req, res) => {
  try {
    if (req.user.role !== "citizen") return res.status(403).json({ message: "Only citizen accounts may submit complaints." });
    const body = req.body || {};
    const complaintType = String(body.complaint_type || "").trim();
    const description = String(body.description || "").trim();
    const address = String(body.address || "").trim();
    let district = String(body.district || body.district_name || req.user.district || "Aligarh").trim();
    let subdivision = String(body.subdivision || body.subdivision_name || "").trim();
    let selectedDistrict = null;
    if (body.district_id) {
      const districtId = Number(body.district_id);
      if (!Number.isInteger(districtId)) return res.status(400).json({ message: "Invalid district." });
      selectedDistrict = await db.get("SELECT id,name FROM districts WHERE id=? AND status='active'", [districtId]);
      if (!selectedDistrict) return res.status(400).json({ message: "Select an active district." });
      district = selectedDistrict.name;
    }
    let selectedDivision = null;
    if (body.division_id) {
      const divisionId = Number(body.division_id);
      if (!Number.isInteger(divisionId)) return res.status(400).json({ message: "Invalid division." });
      selectedDivision = await db.get(
        `SELECT v.id,v.district_id,d.name AS district_name FROM divisions v
         JOIN districts d ON d.id=v.district_id
         WHERE v.id=? AND v.status='active' AND d.status='active'`,
        [divisionId]
      );
      if (!selectedDivision || (selectedDistrict && selectedDivision.district_id !== selectedDistrict.id)) {
        return res.status(400).json({ message: "Select a division in the chosen district." });
      }
      if (!selectedDistrict) district = selectedDivision.district_name;
    }
    if (body.subdivision_id) {
      const subdivisionId = Number(body.subdivision_id);
      if (!Number.isInteger(subdivisionId)) return res.status(400).json({ message: "Invalid subdivision." });
      const selectedSubdivision = await db.get(
        `SELECT s.name,s.division_id,d.id AS district_id,d.name AS district_name
         FROM subdivisions s JOIN divisions v ON v.id=s.division_id
         JOIN districts d ON d.id=v.district_id
         WHERE s.id=? AND s.status='active' AND v.status='active' AND d.status='active'`,
        [subdivisionId]
      );
      if (!selectedSubdivision ||
          (selectedDistrict && selectedSubdivision.district_id !== selectedDistrict.id) ||
          (selectedDivision && selectedSubdivision.division_id !== selectedDivision.id)) {
        return res.status(400).json({ message: "Select a subdivision in the chosen division." });
      }
      subdivision = selectedSubdivision.name;
      district = selectedSubdivision.district_name;
    }
    if (!subdivision && !body.district_id && !body.division_id) {
      subdivision = req.user.subdivision || null;
    }
    if (complaintType.length < 2 || description.length < 3) {
      return res.status(400).json({ message: "Complaint type and description are required." });
    }

    const recent = await db.all(
      `SELECT public_id, complaint_type, description, address, district, subdivision, status, created_at
       FROM complaints
       WHERE district=? AND complaint_type=? AND status!='Resolved'
       ORDER BY created_at DESC LIMIT 30`,
      [district, complaintType]
    );
    let priority = "Medium";
    let confidence = 0.5;
    let explanation = "AI service unavailable; a safe Medium priority was assigned.";
    let duplicateCount = 0;
    try {
      const ai = await analyzeComplaint(
        { complaint_type: complaintType, description, address, district, subdivision },
        recent
      );
      const aiPriority = ai.priority && ai.priority.label;
      priority = aiPriority === "Critical" ? "High" : aiPriority || "Medium";
      if (!["High", "Medium", "Low"].includes(priority)) priority = "Medium";
      confidence = Number(ai.priority && ai.priority.confidence || 0.5);
      explanation = ai.priority && ai.priority.reason
        ? ai.priority.reason
        : "AI priority and duplicate analysis completed.";
      duplicateCount = ai.duplicate && Array.isArray(ai.duplicate.matches)
        ? ai.duplicate.matches.length
        : 0;
    } catch (error) {
      console.warn("AI complaint analysis unavailable:", error.message);
    }

    let id;
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = publicId(district);
      try {
        const inserted = await db.run(
          `INSERT INTO complaints
           (public_id,citizen_id,complaint_type,description,address,district,subdivision,status,priority,ai_confidence,ai_explanation,duplicate_count)
           VALUES (?,?,?,?,?,?,?,'Submitted',?,?,?,?)`,
          [candidate,req.user.id,complaintType,description,address,district,subdivision,priority,confidence,explanation,duplicateCount]
        );
        id = candidate;
        break;
      } catch (error) {
        if (!String(error.message).includes("UNIQUE") && attempt === 4) throw error;
      }
    }
    const complaint = await db.get("SELECT * FROM complaints WHERE public_id=?", [id]);
    const aiAvailable = confidence > 0.5 && explanation !== "AI service unavailable; a safe Medium priority was assigned.";
    return res.status(201).json({
      public_id: id,
      complaint,
      ai_analysis: {
        available: aiAvailable,
        priority: { label: priority, confidence, explanation },
        duplicate: { is_duplicate: duplicateCount > 0, matches: duplicateCount }
      }
    });
  } catch (error) {
    console.error("POST complaint failed:", error);
    return res.status(500).json({ message: "Could not submit the complaint." });
  }
});

router.get("/track/:publicId", async (req, res) => {
  try {
    const complaint = await db.get("SELECT * FROM complaints WHERE public_id=?", [req.params.publicId]);
    if (!complaint) return res.status(404).json({ message: "Complaint not found." });
    return res.json({ complaint, history: [] });
  } catch (error) {
    console.error("Track complaint failed:", error);
    return res.status(500).json({ message: "Could not track the complaint." });
  }
});

router.get("/", requireAuth, async (req, res) => {
  try {
    const role = req.user.role;
    const params = [];
    let where = "";
    if (role === "citizen") { where = " WHERE citizen_id=?"; params.push(req.user.id); }
    else if (role === "je" || role === "sdo") { where = " WHERE district=?"; params.push(req.user.district || "Aligarh"); }
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const complaints = await db.all(
      `SELECT c.*, u.name AS citizen_name, a.name AS assigned_officer_name
       FROM complaints c
       LEFT JOIN users u ON u.id=c.citizen_id
       LEFT JOIN users a ON a.id=c.assigned_to
       ${where} ORDER BY c.created_at DESC LIMIT ${limit}`,
      params
    );
    return res.json({ complaints });
  } catch (error) {
    console.error("GET complaints failed:", error);
    return res.status(500).json({ message: "Could not load complaints." });
  }
});

router.patch("/:id/status", requireAuth, requireRole("je","sdo","xen","admin"), async (req, res) => {
  try {
    const status = String(req.body.status || "").trim();
    const notes = String(req.body.resolution_notes || req.body.remarks || "").trim();
    const allowedStatuses = ["Submitted","Pending","Assigned","Under Investigation","In Progress","Escalated","Resolved","Rejected"];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid complaint status." });
    }
    const complaint = await db.get("SELECT * FROM complaints WHERE id=? OR public_id=?", [req.params.id, req.params.id]);
    if (!complaint) return res.status(404).json({ message: "Complaint not found." });
    const normalizedStatus = status === "Pending" ? "Submitted" :
      status === "Under Investigation" ? "In Progress" : status === "Rejected" ? "Resolved" : status;
    await db.run(
      "UPDATE complaints SET status=?, resolution_notes=?, updated_at=datetime('now') WHERE id=?",
      [normalizedStatus,String(req.body.resolution_summary || notes || complaint.resolution_notes || ""),complaint.id]
    );
    return res.json({ message: "Complaint status updated.", public_id: complaint.public_id, status: normalizedStatus });
  } catch (error) {
    console.error("PATCH complaint status failed:", error);
    return res.status(500).json({ message: "Could not update complaint status." });
  }
});

router.get("/dashboard", requireAuth, requireRole("je","sdo","xen","admin"), async (req, res) => {
  const params = [req.user.district || "Aligarh"];
  let districtWhere = "";
  if (req.user.role !== "xen" && req.user.role !== "admin") districtWhere = " WHERE district=?";
  if (req.user.role === "xen") districtWhere = " WHERE district=?";
  if (req.user.role === "admin") { districtWhere = ""; params.length = 0; }
  const rows = await db.all(
    `SELECT status, COUNT(*) AS count FROM complaints${districtWhere} GROUP BY status`,
    params
  );
  const total = await db.get(
    `SELECT COUNT(*) AS count FROM complaints${districtWhere}`,
    params
  );
  return res.json({ total: total.count, by_status: rows });
});

router.get("/complaints", requireAuth, requireRole("je","sdo","xen","admin"), async (req, res) => {
  const role = req.user.role;
  const params = [];
  let where = "";
  if (role !== "admin") { where = " WHERE c.district=?"; params.push(req.user.district || "Aligarh"); }
  if (role === "je" && req.user.subdivision) {
    where += " AND c.subdivision=?";
    params.push(req.user.subdivision);
  }
  const complaints = await db.all(
    `SELECT c.*, u.name AS citizen_name, a.name AS assigned_officer_name
     FROM complaints c
     LEFT JOIN users u ON u.id=c.citizen_id
     LEFT JOIN users a ON a.id=c.assigned_to
     ${where} ORDER BY c.created_at DESC LIMIT 100`,
    params
  );
  return res.json({ complaints });
});

router.get("/complaints/:id", requireAuth, requireRole("je","sdo","xen","admin"), async (req, res) => {
  const complaint = await db.get(
    `SELECT c.*, u.name AS citizen_name, a.name AS assigned_officer_name
     FROM complaints c LEFT JOIN users u ON u.id=c.citizen_id
     LEFT JOIN users a ON a.id=c.assigned_to
     WHERE c.id=? OR c.public_id=?`,
    [req.params.id, req.params.id]
  );
  if (!complaint) return res.status(404).json({ message: "Complaint not found." });
  return res.json({ complaint, history: [], evidence: [], assignments: [] });
});

router.post("/:id/assign", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const complaint = await db.get("SELECT * FROM complaints WHERE id=? OR public_id=?",
      [req.params.id, req.params.id]);
    if (!complaint) return res.status(404).json({ message: "Complaint not found." });
    const officerId = Number(req.body.officer_id);
    if (!Number.isInteger(officerId)) return res.status(400).json({ message: "Select an officer." });
    const officer = await db.get(
      "SELECT id,role,status,district,subdivision FROM users WHERE id=? AND role IN ('je','sdo','xen')",
      [officerId]
    );
    if (!officer || officer.status !== "active") {
      return res.status(400).json({ message: "Select an active officer." });
    }
    if (officer.district && complaint.district && officer.district !== complaint.district) {
      return res.status(400).json({ message: "The officer is outside this complaint's district." });
    }
    await db.run(
      "UPDATE complaints SET assigned_to=?,status='Assigned',updated_at=datetime('now') WHERE id=?",
      [officerId, complaint.id]
    );
    return res.json({ message: "Complaint assigned.", assigned_to: officerId });
  } catch (error) {
    console.error("POST complaint assignment failed:", error);
    return res.status(500).json({ message: "Could not assign the complaint." });
  }
});

router.patch("/complaints/:id/status", requireAuth, requireRole("je","sdo","xen","admin"), async (req, res) => {
  const status = String(req.body.status || "").trim();
  if (!["Submitted","Assigned","In Progress","Escalated","Resolved","Under Investigation","Rejected"].includes(status)) {
    return res.status(400).json({ message: "Invalid complaint status." });
  }
  const complaint = await db.get("SELECT * FROM complaints WHERE id=? OR public_id=?", [req.params.id, req.params.id]);
  if (!complaint) return res.status(404).json({ message: "Complaint not found." });
  const normalized = status === "Under Investigation" ? "In Progress" : status === "Rejected" ? "Resolved" : status;
  await db.run("UPDATE complaints SET status=?, resolution_notes=?, updated_at=datetime('now') WHERE id=?",
    [normalized, String(req.body.remarks || req.body.resolution_notes || ""), complaint.id]);
  return res.json({ message: "Complaint status updated.", status: normalized });
});

router.get("/:publicId", requireAuth, async (req, res) => {
  const complaint = await db.get(
    `SELECT c.*, u.name AS citizen_name, a.name AS assigned_officer_name
     FROM complaints c
     LEFT JOIN users u ON u.id=c.citizen_id
     LEFT JOIN users a ON a.id=c.assigned_to
     WHERE c.public_id=?`,
    [req.params.publicId]
  );
  if (!complaint) return res.status(404).json({ message: "Complaint not found." });
  if (req.user.role === "citizen" && Number(complaint.citizen_id) !== Number(req.user.id)) {
    return res.status(403).json({ message: "Complaint is not owned by this citizen." });
  }
  return res.json({ complaint, history: [] });
});

module.exports = router;
