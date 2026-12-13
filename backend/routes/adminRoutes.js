const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("../config/db");
const { requireAuth, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();
router.use(requireAuth, requireRole("admin"));

function errorResponse(res, error, action) {
  console.error(`${action} failed:`, error);
  if (String(error.message).includes("UNIQUE constraint failed")) {
    return res.status(409).json({ message: "A record with that email, code, or employee ID already exists." });
  }
  return res.status(500).json({ message: `Could not ${action.toLowerCase()}.` });
}

function text(value) {
  return String(value == null ? "" : value).trim();
}

function limitFrom(query, fallback, maximum) {
  const requested = Number(query.limit);
  return Number.isInteger(requested) && requested > 0 ? Math.min(requested, maximum) : fallback;
}

async function locationLists() {
  const [districts, divisions, subdivisions, categories] = await Promise.all([
    db.all(`SELECT d.*, COUNT(v.id) AS division_count
      FROM districts d LEFT JOIN divisions v ON v.district_id=d.id
      GROUP BY d.id ORDER BY d.name`),
    db.all(`SELECT v.*, d.name AS district_name, v.district_id
      FROM divisions v JOIN districts d ON d.id=v.district_id ORDER BY d.name,v.name`),
    db.all(`SELECT s.*, v.name AS division_name, v.district_id, d.name AS district_name
      FROM subdivisions s JOIN divisions v ON v.id=s.division_id
      JOIN districts d ON d.id=v.district_id ORDER BY d.name,v.name,s.name`),
    db.all("SELECT id,code,label,active FROM complaint_categories ORDER BY label")
  ]);
  return { districts, divisions, subdivisions, categories };
}

async function reportSummary() {
  const total = await db.get("SELECT COUNT(*) AS count FROM complaints");
  const byStatus = await db.all("SELECT status,COUNT(*) AS count FROM complaints GROUP BY status ORDER BY status");
  return { total: total.count, by_status: byStatus };
}

async function recordAudit(actorId, action, resourceType, resourceId, details) {
  await db.run(
    "INSERT INTO audit_logs (actor_id,action,resource_type,resource_id,details) VALUES (?,?,?,?,?)",
    [actorId, action, resourceType, String(resourceId), details || null]
  );
}

router.get("/dashboard", async (req, res) => {
  try {
    return res.json(await reportSummary());
  } catch (error) {
    return errorResponse(res, error, "Load admin dashboard");
  }
});

router.get("/districts", async (req, res) => {
  try {
    const { districts } = await locationLists();
    return res.json({ districts });
  } catch (error) {
    return errorResponse(res, error, "Load districts");
  }
});

router.post("/districts", async (req, res) => {
  try {
    const name = text(req.body.name);
    const code = text(req.body.code);
    if (!name || !code) return res.status(400).json({ message: "District name and code are required." });
    const result = await db.run("INSERT INTO districts (name,code) VALUES (?,?)", [name, code]);
    await recordAudit(req.user.id, "create", "district", result.lastID, name);
    return res.status(201).json({ id: result.lastID, message: "District created." });
  } catch (error) {
    return errorResponse(res, error, "Create district");
  }
});

router.get("/divisions", async (req, res) => {
  try {
    const { divisions } = await locationLists();
    return res.json({ divisions });
  } catch (error) {
    return errorResponse(res, error, "Load divisions");
  }
});

router.post("/divisions", async (req, res) => {
  try {
    const districtId = Number(req.body.district_id);
    const name = text(req.body.name);
    const code = text(req.body.code);
    if (!Number.isInteger(districtId) || !name || !code) {
      return res.status(400).json({ message: "District, division name, and code are required." });
    }
    const district = await db.get("SELECT id FROM districts WHERE id=? AND status='active'", [districtId]);
    if (!district) return res.status(400).json({ message: "Select an active district." });
    const result = await db.run("INSERT INTO divisions (district_id,name,code) VALUES (?,?,?)", [districtId, name, code]);
    await recordAudit(req.user.id, "create", "division", result.lastID, name);
    return res.status(201).json({ id: result.lastID, message: "Division created." });
  } catch (error) {
    return errorResponse(res, error, "Create division");
  }
});

router.get("/subdivisions", async (req, res) => {
  try {
    const { subdivisions } = await locationLists();
    return res.json({ subdivisions });
  } catch (error) {
    return errorResponse(res, error, "Load subdivisions");
  }
});

router.post("/subdivisions", async (req, res) => {
  try {
    const divisionId = Number(req.body.division_id);
    const name = text(req.body.name);
    const code = text(req.body.code);
    if (!Number.isInteger(divisionId) || !name || !code) {
      return res.status(400).json({ message: "Division, subdivision name, and code are required." });
    }
    const division = await db.get("SELECT id FROM divisions WHERE id=? AND status='active'", [divisionId]);
    if (!division) return res.status(400).json({ message: "Select an active division." });
    const result = await db.run("INSERT INTO subdivisions (division_id,name,code) VALUES (?,?,?)", [divisionId, name, code]);
    await recordAudit(req.user.id, "create", "subdivision", result.lastID, name);
    return res.status(201).json({ id: result.lastID, message: "Subdivision created." });
  } catch (error) {
    return errorResponse(res, error, "Create subdivision");
  }
});

router.get("/categories", async (req, res) => {
  try {
    const categories = await db.all("SELECT id,code,label,active FROM complaint_categories ORDER BY label");
    return res.json({ categories });
  } catch (error) {
    return errorResponse(res, error, "Load complaint categories");
  }
});

router.post("/categories", async (req, res) => {
  try {
    const code = text(req.body.code);
    const label = text(req.body.label);
    if (!code || !label) return res.status(400).json({ message: "Category label and code are required." });
    const result = await db.run("INSERT INTO complaint_categories (code,label) VALUES (?,?)", [code, label]);
    await recordAudit(req.user.id, "create", "complaint_category", result.lastID, code);
    return res.status(201).json({ id: result.lastID, message: "Category created." });
  } catch (error) {
    return errorResponse(res, error, "Create complaint category");
  }
});

router.get("/users", async (req, res) => {
  try {
    const limit = limitFrom(req.query, 100, 500);
    const users = await db.all(
      `SELECT u.id,u.name AS full_name,u.email,u.role,u.employee_id,u.phone,u.status,u.subdivision,
        u.district_id,u.division_id,u.subdivision_id,d.name AS district_name,
        v.name AS division_name,s.name AS subdivision_name
       FROM users u
       LEFT JOIN districts d ON d.id=u.district_id
       LEFT JOIN divisions v ON v.id=u.division_id
       LEFT JOIN subdivisions s ON s.id=u.subdivision_id
       ORDER BY u.created_at DESC LIMIT ?`,
      [limit]
    );
    return res.json({ users });
  } catch (error) {
    return errorResponse(res, error, "Load users");
  }
});

router.post("/users", async (req, res) => {
  try {
    const fullName = text(req.body.full_name);
    const email = text(req.body.email).toLowerCase();
    const employeeId = text(req.body.employee_id);
    const role = text(req.body.role).toLowerCase();
    const password = String(req.body.password || "");
    const status = text(req.body.status || "active");
    const districtId = Number(req.body.district_id);
    const divisionId = Number(req.body.division_id);
    const subdivisionId = req.body.subdivision_id ? Number(req.body.subdivision_id) : null;
    if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !employeeId ||
        !["je", "sdo", "xen"].includes(role) || password.length < 8 || password.length > 128 ||
        !["active", "inactive"].includes(status)) {
      return res.status(400).json({ message: "Enter valid officer details, role, status, and an 8–128 character password." });
    }
    const location = await db.get(
      `SELECT d.id AS district_id,d.name AS district_name,v.id AS division_id,v.name AS division_name,
        s.id AS subdivision_id,s.name AS subdivision_name
       FROM divisions v JOIN districts d ON d.id=v.district_id
       LEFT JOIN subdivisions s ON s.division_id=v.id AND s.id=?
       WHERE d.id=? AND v.id=? AND d.status='active' AND v.status='active'`,
      [subdivisionId, districtId, divisionId]
    );
    if (!location || (subdivisionId && !location.subdivision_id)) {
      return res.status(400).json({ message: "Select a valid district, division, and subdivision." });
    }
    const hash = await bcrypt.hash(password, 10);
    const result = await db.run(
      `INSERT INTO users (name,email,password_hash,role,phone,status,district,subdivision,
        district_id,division_id,subdivision_id,is_verified,employee_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?)`,
      [fullName,email,hash,role,text(req.body.phone) || null,status,location.district_name,
        location.subdivision_name || null,location.district_id,location.division_id,
        location.subdivision_id,employeeId]
    );
    await recordAudit(req.user.id, "create", "user", result.lastID, email);
    return res.status(201).json({ id: result.lastID, message: "Officer account created." });
  } catch (error) {
    return errorResponse(res, error, "Create officer account");
  }
});

router.patch("/users/:id/password", async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const password = String(req.body.password || "");
    if (!Number.isInteger(userId) || password.length < 8 || password.length > 128) {
      return res.status(400).json({ message: "Password must contain 8 to 128 characters." });
    }
    const user = await db.get("SELECT id FROM users WHERE id=?", [userId]);
    if (!user) return res.status(404).json({ message: "User not found." });
    await db.run("UPDATE users SET password_hash=? WHERE id=?", [await bcrypt.hash(password, 10), userId]);
    await recordAudit(req.user.id, "reset_password", "user", userId, null);
    return res.json({ message: "Password reset successfully. The user must sign in again." });
  } catch (error) {
    return errorResponse(res, error, "Reset user password");
  }
});

router.patch("/users/:id", async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const user = await db.get("SELECT * FROM users WHERE id=?", [userId]);
    if (!user) return res.status(404).json({ message: "User not found." });
    const status = req.body.status == null ? user.status : text(req.body.status);
    if (!["active", "inactive"].includes(status)) return res.status(400).json({ message: "Invalid account status." });
    const fields = {
      name: text(req.body.full_name || user.name),
      email: text(req.body.email || user.email).toLowerCase(),
      employee_id: text(req.body.employee_id || user.employee_id),
      phone: text(req.body.phone == null ? user.phone : req.body.phone) || null,
      role: text(req.body.role || user.role).toLowerCase()
    };
    if (!fields.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email) ||
        !["je", "sdo", "xen", "admin", "citizen"].includes(fields.role)) {
      return res.status(400).json({ message: "Enter a valid name, email, and role." });
    }
    let location = {
      district_id: user.district_id,
      division_id: user.division_id,
      subdivision_id: user.subdivision_id,
      district_name: user.district,
      subdivision_name: user.subdivision
    };
    if (req.body.district_id != null || req.body.division_id != null || req.body.subdivision_id != null) {
      const districtId = Number(req.body.district_id);
      const divisionId = Number(req.body.division_id);
      const subdivisionId = req.body.subdivision_id ? Number(req.body.subdivision_id) : null;
      const selected = await db.get(
        `SELECT d.id AS district_id,d.name AS district_name,v.id AS division_id,
          s.id AS subdivision_id,s.name AS subdivision_name
         FROM divisions v JOIN districts d ON d.id=v.district_id
         LEFT JOIN subdivisions s ON s.division_id=v.id AND s.id=?
         WHERE d.id=? AND v.id=? AND d.status='active' AND v.status='active'`,
        [subdivisionId,districtId,divisionId]
      );
      if (!selected || (subdivisionId && !selected.subdivision_id)) {
        return res.status(400).json({ message: "Select a valid district, division, and subdivision." });
      }
      location = selected;
    }
    await db.run(
      `UPDATE users SET name=?,email=?,employee_id=?,phone=?,role=?,status=?,district=?,subdivision=?,
        district_id=?,division_id=?,subdivision_id=? WHERE id=?`,
      [fields.name,fields.email,fields.employee_id,fields.phone,fields.role,status,
        location.district_name,location.subdivision_name || null,location.district_id,
        location.division_id,location.subdivision_id,userId]
    );
    await recordAudit(req.user.id, "update", "user", userId, fields.email);
    return res.json({ message: "User account updated." });
  } catch (error) {
    return errorResponse(res, error, "Update user account");
  }
});

router.get("/officers", async (req, res) => {
  try {
    const officers = await db.all(
      `SELECT id,name AS full_name,email,role,status,employee_id,phone,district,subdivision
       FROM users WHERE role IN ('je','sdo','xen') ORDER BY name`
    );
    return res.json({ officers });
  } catch (error) {
    return errorResponse(res, error, "Load officers");
  }
});

router.get("/reports", async (req, res) => {
  try {
    return res.json(await reportSummary());
  } catch (error) {
    return errorResponse(res, error, "Load reports");
  }
});

router.get("/reports/complaints", async (req, res) => {
  try {
    const limit = limitFrom(req.query, 100, 500);
    const complaints = await db.all(
      `SELECT c.public_id,c.complaint_type,c.district,c.priority,c.status,c.created_at,
        CASE WHEN c.status='Resolved' THEN c.updated_at ELSE NULL END AS resolved_at,
        c.resolution_notes AS resolution_summary,u.name AS resolving_officer_name,
        u.role AS resolving_officer_role
       FROM complaints c LEFT JOIN users u ON u.id=c.assigned_to
       ORDER BY c.created_at DESC LIMIT ?`,
      [limit]
    );
    return res.json({ complaints });
  } catch (error) {
    return errorResponse(res, error, "Load complaint reports");
  }
});

router.get("/reports/officer-performance", async (req, res) => {
  try {
    const officers = await db.all(
      `SELECT u.id,u.name AS full_name,u.role,
        COUNT(c.id) AS total_assigned,
        SUM(CASE WHEN c.id IS NOT NULL AND c.status!='Resolved' THEN 1 ELSE 0 END) AS open,
        SUM(CASE WHEN c.status='Resolved' THEN 1 ELSE 0 END) AS resolved
       FROM users u LEFT JOIN complaints c ON c.assigned_to=u.id
       WHERE u.role IN ('je','sdo','xen') GROUP BY u.id ORDER BY u.name`
    );
    return res.json({ officers });
  } catch (error) {
    return errorResponse(res, error, "Load officer performance");
  }
});

router.get("/settings", async (req, res) => {
  try {
    const rows = await db.all("SELECT setting_key,setting_value,updated_at FROM admin_settings ORDER BY setting_key");
    const settings = rows.map(row => {
      let value;
      try {
        value = JSON.parse(row.setting_value);
      } catch (error) {
        console.error(`Invalid stored admin setting ${row.setting_key}:`, error);
        value = row.setting_value;
      }
      return { setting_key: row.setting_key, setting_value: value, updated_at: row.updated_at };
    });
    return res.json({ settings });
  } catch (error) {
    return errorResponse(res, error, "Load admin settings");
  }
});

router.patch("/settings", async (req, res) => {
  try {
    const settings = req.body.settings;
    if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
      return res.status(400).json({ message: "Settings must be provided as an object." });
    }
    for (const [key, value] of Object.entries(settings)) {
      await db.run(
        `INSERT INTO admin_settings (setting_key,setting_value,updated_at) VALUES (?,?,datetime('now'))
         ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=datetime('now')`,
        [key, JSON.stringify(value)]
      );
    }
    await recordAudit(req.user.id, "update", "settings", "admin", Object.keys(settings).join(","));
    return res.json({ message: "Admin settings updated." });
  } catch (error) {
    return errorResponse(res, error, "Save admin settings");
  }
});

router.get("/audit-logs", async (req, res) => {
  try {
    const limit = limitFrom(req.query, 100, 500);
    const logs = await db.all(
      `SELECT a.id,a.action,a.resource_type,a.resource_id,a.created_at,u.name AS actor_name
       FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id
       ORDER BY a.created_at DESC,a.id DESC LIMIT ?`,
      [limit]
    );
    return res.json({ logs });
  } catch (error) {
    return errorResponse(res, error, "Load audit logs");
  }
});

module.exports = router;
