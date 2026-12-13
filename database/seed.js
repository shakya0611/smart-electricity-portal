const fs = require("node:fs");
const path = require("node:path");
const sqlite3 = require(path.resolve(__dirname, "../backend/node_modules/sqlite3"));
const bcrypt = require(path.resolve(__dirname, "../backend/node_modules/bcryptjs"));

const dbDir = __dirname;
const dbPath = path.join(dbDir, "smart_electricity.sqlite");
const schemaPath = path.join(dbDir, "schema.sql");

function run(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (error) { error ? reject(error) : resolve(this); });
  });
}

function get(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (error, row) => error ? reject(error) : resolve(row));
  });
}

function exec(db, sql) {
  return new Promise((resolve, reject) => {
    db.exec(sql, error => error ? reject(error) : resolve());
  });
}

async function ensureColumn(db, table, column, definition) {
  const columns = await new Promise((resolve, reject) => {
    db.all(`PRAGMA table_info(${table})`, (error, rows) => error ? reject(error) : resolve(rows));
  });
  if (!columns.some(item => item.name === column)) {
    await exec(db, `ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

async function seedDatabase(targetDbPath = dbPath) {
  const db = new sqlite3.Database(targetDbPath);
  await exec(db, fs.readFileSync(schemaPath, "utf8"));
  for (const [table, column, definition] of [
    ["users", "employee_id", "TEXT"],
    ["users", "phone", "TEXT"],
    ["users", "status", "TEXT NOT NULL DEFAULT 'active'"],
    ["users", "district_id", "INTEGER"],
    ["users", "division_id", "INTEGER"],
    ["users", "subdivision_id", "INTEGER"],
    ["notices", "category", "TEXT NOT NULL DEFAULT 'update'"],
    ["notices", "status", "TEXT NOT NULL DEFAULT 'Published'"],
    ["notices", "audience", "TEXT NOT NULL DEFAULT 'public'"],
    ["notices", "target_scope", "TEXT NOT NULL DEFAULT 'portal'"],
    ["notices", "target_district_id", "INTEGER"],
    ["notices", "target_division_id", "INTEGER"],
    ["notices", "target_subdivision_id", "INTEGER"],
    ["notices", "expires_at", "TEXT"],
    ["notices", "updated_at", "TEXT"],
    ["notices", "created_by", "INTEGER"]
  ]) {
    await ensureColumn(db, table, column, definition);
  }
  await exec(db, "CREATE UNIQUE INDEX IF NOT EXISTS idx_users_employee_id ON users(employee_id) WHERE employee_id IS NOT NULL AND employee_id!=''");
  const { seedAdminDefaults } = require("./adminDefaults");
  await seedAdminDefaults({
    run: (sql, params) => run(db, sql, params),
    get: (sql, params) => get(db, sql, params)
  });
  const passwordHash = await bcrypt.hash("Password@123", 10);

  const staff = [
    ["Sarsol JE", "je.sarsol@uppcl.in", "je", "ALG-JE-SAR-01", "Aligarh", "Sarsol"],
    ["Bannadevi JE", "je.bannadevi@uppcl.in", "je", "ALG-JE-BAN-01", "Aligarh", "Bannadevi"],
    ["Civil Lines SDO", "sdo@uppcl.in", "sdo", "ALG-SDO-01", "Aligarh", "Civil Lines"],
    ["Aligarh XEN", "xen@uppcl.in", "xen", "ALG-XEN-01", "Aligarh", null],
    ["Portal Admin", "admin@uppcl.in", "admin", "ALG-ADMIN-01", "Aligarh", null]
  ];
  for (const [name, email, role, consumer, district, subdivision] of staff) {
    await run(db, `INSERT OR IGNORE INTO users
      (name,email,password_hash,role,consumer_number,district,subdivision,is_verified)
      VALUES (?,?,?,?,?,?,?,1)`,
      [name, email, passwordHash, role, consumer, district, subdivision]);
  }

  await run(db, `INSERT OR IGNORE INTO users
    (name,email,password_hash,role,consumer_number,district,subdivision,is_verified)
    VALUES (?,?,?,?,?,?,?,1)`,
    ["Demo Citizen", "citizen@uppcl-demo.in", passwordHash, "citizen", "ALG-10024567", "Aligarh", "Sarsol"]);

  await seedAdminDefaults({
    run: (sql, params) => run(db, sql, params),
    get: (sql, params) => get(db, sql, params)
  });

  const citizen = await get(db, "SELECT id FROM users WHERE email = ?", ["citizen@uppcl-demo.in"]);

  const complaints = [
    ["CMP-ALG-1001","Power Outage","No supply for more than six hours near Sarsol Road.","Sarsol Road, Sarsol","Aligarh","Sarsol","High",1],
    ["CMP-ALG-1002","Transformer Fault","Transformer sparks and oil leakage outside the market.","Achal Tank Colony","Aligarh","Sarsol","High",0],
    ["CMP-ALG-1003","Wire Damage","Low hanging live wire over a residential lane.","Lodhi Nagar","Aligarh","Sarsol","High",0],
    ["CMP-ALG-1004","Meter Problem","Meter reading has not changed despite regular usage.","Sarsol Extension","Aligarh","Sarsol","Medium",0],
    ["CMP-ALG-1005","Damaged Pole","Broken electricity pole leaning toward the street.","Naurangabad","Aligarh","Sarsol","High",0],
    ["CMP-ALG-1006","Power Outage","Whole Bannadevi colony has been without power overnight.","Bannadevi Colony","Aligarh","Bannadevi","High",1],
    ["CMP-ALG-1007","Voltage Fluctuation","Frequent voltage fluctuations damaging household appliances.","Nehru Nagar","Aligarh","Bannadevi","Medium",0],
    ["CMP-ALG-1008","Billing Issue","Bill shows an incorrect meter reading and old arrears.","Rly Road","Aligarh","Bannadevi","Low",0],
    ["CMP-ALG-1009","Street Light","Street lights are not working for five consecutive nights.","Bannadevi Main Road","Aligarh","Bannadevi","Low",0],
    ["CMP-ALG-1010","Power Outage","Emergency shutdown at the Civil Lines feeder.","Civil Lines","Aligarh","Civil Lines","High",1],
    ["CMP-ALG-1011","Transformer Fault","Burning smell and abnormal noise from transformer.","Kela Nagar","Aligarh","Civil Lines","High",0],
    ["CMP-ALG-1012","Meter Problem","Digital meter display is blank and reconnectivity is uncertain.","Ramghat Road","Aligarh","Civil Lines","Medium",0],
    ["CMP-ALG-1013","Wire Damage","Fallen service cable blocked the entrance to the house.","Shah Jamal","Aligarh","Civil Lines","High",0],
    ["CMP-ALG-1014","Power Theft","Suspected unauthorized connection near a workshop.","Pala Sahibabad","Aligarh","Sarsol","Medium",0]
  ];
  for (const [publicId,type,description,address,district,subdivision,priority,duplicate] of complaints) {
    await run(db, `INSERT OR IGNORE INTO complaints
      (public_id,citizen_id,complaint_type,description,address,district,subdivision,status,priority,ai_confidence,ai_explanation,duplicate_count)
      VALUES (?,?,?,?,?,?,?, 'Submitted', ?,0.75,'Seeded realistic Aligarh complaint for portal demonstration.',?)`,
      [publicId,citizen.id,type,description,address,district,subdivision,priority,duplicate]);
  }

  const notices = [
    ["Planned maintenance: Sarsol 11 kV feeder","Power supply may remain interrupted from 10:00 AM to 2:00 PM for line maintenance.","Aligarh","Sarsol","High"],
    ["Bannadevi transformer maintenance","Transformer and cable inspection is scheduled during the evening hours.","Aligarh","Bannadevi","Medium"],
    ["Civil Lines emergency shutdown","Emergency work may affect a few feeders; restoration updates will be posted here.","Aligarh","Civil Lines","High"],
    ["Monsoon safety advisory","Keep clear of fallen wires and report hazards to UPPCL Helpline 1912.","Aligarh",null,"Medium"]
  ];
  for (const notice of notices) {
    const existing = await get(db,
      "SELECT id FROM notices WHERE title=? AND district=? AND ifnull(subdivision,'')=ifnull(?, '')",
      [notice[0], notice[2], notice[3]]);
    if (!existing) {
      await run(db,
        "INSERT INTO notices (title,content,district,subdivision,severity) VALUES (?,?,?,?,?)",
        notice);
    }
  }

  await new Promise((resolve, reject) => db.close(error => error ? reject(error) : resolve()));
  return { database: targetDbPath, staff: staff.length, citizen: 1, complaints: complaints.length, notices: notices.length };
}

module.exports = { seedDatabase };

if (require.main === module) {
  seedDatabase().then(result => {
    console.log("Database seeded:", JSON.stringify(result));
  }).catch(error => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  });
}
