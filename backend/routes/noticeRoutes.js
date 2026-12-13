const express = require("express");
const db = require("../config/db");
const { requireAuth, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const district = String(req.query.district || "");
    const subdivision = String(req.query.subdivision || "");
    const params = [];
    let where = "";
    if (district) { where += " AND (district=? OR district IS NULL)"; params.push(district); }
    if (subdivision) { where += " AND (subdivision=? OR subdivision IS NULL)"; params.push(subdivision); }
    const notices = await db.all(
      `SELECT * FROM notices
       WHERE status='Published' AND audience='public'
         AND (expires_at IS NULL OR expires_at>datetime('now'))${where}
       ORDER BY created_at DESC LIMIT 100`,
      params
    );
    return res.json({ notices });
  } catch (error) {
    console.error("GET notices failed:", error);
    return res.status(500).json({ message: "Could not load notices." });
  }
});

router.get("/manage", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const requested = Number(req.query.limit);
    const limit = Number.isInteger(requested) && requested > 0 ? Math.min(requested, 500) : 100;
    const notices = await db.all(
      `SELECT n.*,d.name AS target_district_name,v.name AS target_division_name,
        s.name AS target_subdivision_name
       FROM notices n
       LEFT JOIN districts d ON d.id=n.target_district_id
       LEFT JOIN divisions v ON v.id=n.target_division_id
       LEFT JOIN subdivisions s ON s.id=n.target_subdivision_id
       ORDER BY COALESCE(n.updated_at,n.created_at) DESC,n.id DESC LIMIT ?`,
      [limit]
    );
    return res.json({ notices });
  } catch (error) {
    console.error("GET managed notices failed:", error);
    return res.status(500).json({ message: "Could not load managed notices." });
  }
});

router.post("/", requireAuth, requireRole("admin", "je", "sdo", "xen"), async (req, res) => {
  try {
    const title = String(req.body.title || "").trim();
    const allowedCategories = ["shutdown", "tender", "bill_relief", "update", "emergency"];
    const categoryAliases = { safety: "update", general: "update", planned_shutdown: "shutdown" };
    const rawCategory = String(req.body.category || "").trim().toLowerCase();
    const category = categoryAliases[rawCategory] || rawCategory;
    const area = String(req.body.area || "").trim();
    let content = String(req.body.body || req.body.content || req.body.description || "").trim();
    if (area) content += `\n\nAffected area: ${area}`;
    if (!title || title.length > 200 || !content || content.length > 20000 || area.length > 200 ||
        !allowedCategories.includes(category)) {
      return res.status(400).json({ message: "Enter a valid title, notice body, category, and affected area." });
    }

    let district = null, subdivision = null;
    let districtId = null, divisionId = null, subdivisionId = null;
    let targetScope, audience, status;
    if (req.user.role === "admin") {
      targetScope = String(req.body.target_scope || "").trim();
      audience = String(req.body.audience || "").trim();
      status = String(req.body.status || "Draft").trim();
      if (!["public", "internal"].includes(audience) ||
          !["portal", "district", "division", "subdivision"].includes(targetScope) ||
          !["Draft", "Published"].includes(status)) {
        return res.status(400).json({ message: "Enter a valid audience, target, and notice status." });
      }
      if (targetScope === "district") {
        districtId = Number(req.body.target_district_id);
        const selected = await db.get("SELECT id,name FROM districts WHERE id=? AND status='active'", [districtId]);
        if (!selected) return res.status(400).json({ message: "Select an active district." });
        district = selected.name;
      } else if (targetScope === "division") {
        divisionId = Number(req.body.target_division_id);
        const selected = await db.get(
          `SELECT v.id,d.id AS district_id,d.name AS district_name FROM divisions v
           JOIN districts d ON d.id=v.district_id WHERE v.id=? AND v.status='active' AND d.status='active'`,
          [divisionId]
        );
        if (!selected) return res.status(400).json({ message: "Select an active division." });
        districtId = selected.district_id;
        district = selected.district_name;
      } else if (targetScope === "subdivision") {
        subdivisionId = Number(req.body.target_subdivision_id);
        const selected = await db.get(
          `SELECT s.id AS subdivision_id,v.id AS division_id,d.id AS district_id,
            s.name AS subdivision_name,d.name AS district_name FROM subdivisions s
           JOIN divisions v ON v.id=s.division_id JOIN districts d ON d.id=v.district_id
           WHERE s.id=? AND s.status='active' AND v.status='active' AND d.status='active'`,
          [subdivisionId]
        );
        if (!selected) return res.status(400).json({ message: "Select an active subdivision." });
        subdivisionId = selected.subdivision_id;
        divisionId = selected.division_id;
        districtId = selected.district_id;
        district = selected.district_name;
        subdivision = selected.subdivision_name;
      }
    } else {
      const user = await db.get(
        `SELECT id,role,status,district_id,division_id,subdivision_id
         FROM users WHERE id=?`,
        [req.user.id]
      );
      if (!user || user.status !== "active" || user.role !== req.user.role) {
        return res.status(403).json({ message: "An active officer account is required to publish notices." });
      }
      const location = await db.get(
        `SELECT d.id AS district_id,d.name AS district_name,
          v.id AS division_id,s.id AS subdivision_id,s.name AS subdivision_name
         FROM districts d
         LEFT JOIN divisions v ON v.id=? AND v.district_id=d.id AND v.status='active'
         LEFT JOIN subdivisions s ON s.id=? AND s.division_id=v.id AND s.status='active'
         WHERE d.id=? AND d.status='active'`,
        [user.division_id,user.subdivision_id,user.district_id]
      );
      if (!location) return res.status(403).json({ message: "Your account has no active notice area." });
      districtId = location.district_id;
      district = location.district_name;
      if (req.user.role === "xen") {
        targetScope = "district";
      } else if (req.user.role === "sdo" && location.division_id) {
        targetScope = "division";
        divisionId = location.division_id;
      } else if (req.user.role === "je" && location.subdivision_id) {
        targetScope = "subdivision";
        divisionId = location.division_id;
        subdivisionId = location.subdivision_id;
        subdivision = location.subdivision_name;
      } else {
        return res.status(403).json({ message: "Your account has no active notice area for this role." });
      }
      audience = "public";
      status = String(req.body.status || "Published").trim();
      if (!["Draft", "Published"].includes(status)) {
        return res.status(400).json({ message: "Officer notices must be drafts or published." });
      }
    }
    let expiresAt = null;
    if (req.body.expires_at) {
      const expiry = new Date(req.body.expires_at);
      if (!Number.isFinite(expiry.getTime()) || expiry <= new Date()) {
        return res.status(400).json({ message: "Expiry must be a valid future date and time." });
      }
      expiresAt = expiry.toISOString();
    }
    const result = await db.run(
      `INSERT INTO notices (title,content,district,subdivision,severity,category,status,audience,
        target_scope,target_district_id,target_division_id,target_subdivision_id,expires_at,updated_at,created_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'),?)`,
      [title,content,district,subdivision,category === "emergency" ? "High" : "Medium",
        category,status,audience,targetScope,districtId,divisionId,subdivisionId,expiresAt,req.user.id]
    );
    await db.run(
      "INSERT INTO audit_logs (actor_id,action,resource_type,resource_id,details) VALUES (?,?,?,?,?)",
      [req.user.id, "create", "notice", String(result.lastID), title]
    );
    return res.status(201).json({ id: result.lastID, message: "Notice saved." });
  } catch (error) {
    console.error("POST notice failed:", error);
    return res.status(500).json({ message: "Could not save the notice." });
  }
});

router.post("/:id/:action", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const noticeId = Number(req.params.id);
    if (!Number.isInteger(noticeId)) return res.status(400).json({ message: "Invalid notice ID." });
    const notice = await db.get("SELECT id,title,status FROM notices WHERE id=?", [noticeId]);
    if (!notice) return res.status(404).json({ message: "Notice not found." });
    const { action } = req.params;
    let status = notice.status;
    let expiresAt = null;
    if (action === "publish") status = "Published";
    else if (action === "unpublish") status = "Unpublished";
    else if (action === "archive") status = "Archived";
    else if (action === "extend") {
      const expiry = new Date(req.body.expires_at);
      if (!Number.isFinite(expiry.getTime()) || expiry <= new Date()) {
        return res.status(400).json({ message: "Expiry must be a valid future date and time." });
      }
      status = "Published";
      expiresAt = expiry.toISOString();
    } else {
      return res.status(400).json({ message: "Unsupported notice action." });
    }
    if (expiresAt) {
      await db.run("UPDATE notices SET status=?,expires_at=?,updated_at=datetime('now') WHERE id=?",
        [status,expiresAt,noticeId]);
    } else {
      await db.run("UPDATE notices SET status=?,updated_at=datetime('now') WHERE id=?", [status,noticeId]);
    }
    await db.run(
      "INSERT INTO audit_logs (actor_id,action,resource_type,resource_id,details) VALUES (?,?,?,?,?)",
      [req.user.id, action, "notice", String(noticeId), notice.title]
    );
    return res.json({ message: "Notice updated.", status });
  } catch (error) {
    console.error("Update notice failed:", error);
    return res.status(500).json({ message: "Could not update the notice." });
  }
});

module.exports = router;
