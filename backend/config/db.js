const fs = require("node:fs");
const path = require("node:path");
const sqlite3 = require("sqlite3").verbose();

const dbPath = path.resolve(__dirname, "../../database/smart_electricity.sqlite");
const schemaPath = path.resolve(__dirname, "../../database/schema.sql");
const db = new sqlite3.Database(dbPath);

function run(sql, params = []) {
  return new Promise((resolve, reject) => db.run(sql, params, function (error) {
    error ? reject(error) : resolve(this);
  }));
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => db.get(sql, params, (error, row) => error ? reject(error) : resolve(row)));
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => db.all(sql, params, (error, rows) => error ? reject(error) : resolve(rows)));
}

function exec(sql) {
  return new Promise((resolve, reject) => db.exec(sql, error => error ? reject(error) : resolve()));
}

async function ensureColumn(table, column, definition) {
  const columns = await all(`PRAGMA table_info(${table})`);
  if (!columns.some(item => item.name === column)) {
    await exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

async function initialize() {
  await exec(fs.readFileSync(schemaPath, "utf8"));
  await ensureColumn("users", "employee_id", "TEXT");
  await ensureColumn("users", "phone", "TEXT");
  await ensureColumn("users", "status", "TEXT NOT NULL DEFAULT 'active'");
  await ensureColumn("users", "district_id", "INTEGER");
  await ensureColumn("users", "division_id", "INTEGER");
  await ensureColumn("users", "subdivision_id", "INTEGER");
  await exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_employee_id ON users(employee_id) WHERE employee_id IS NOT NULL AND employee_id!=''");
  await ensureColumn("notices", "category", "TEXT NOT NULL DEFAULT 'update'");
  await ensureColumn("notices", "status", "TEXT NOT NULL DEFAULT 'Published'");
  await ensureColumn("notices", "audience", "TEXT NOT NULL DEFAULT 'public'");
  await ensureColumn("notices", "target_scope", "TEXT NOT NULL DEFAULT 'portal'");
  await ensureColumn("notices", "target_district_id", "INTEGER");
  await ensureColumn("notices", "target_division_id", "INTEGER");
  await ensureColumn("notices", "target_subdivision_id", "INTEGER");
  await ensureColumn("notices", "expires_at", "TEXT");
  await ensureColumn("notices", "updated_at", "TEXT");
  await ensureColumn("notices", "created_by", "INTEGER");
  await ensureColumn("complaints", "resolution_notes", "TEXT");
  const { seedAdminDefaults } = require("../../database/adminDefaults");
  await seedAdminDefaults(module.exports);
  const count = await get("SELECT COUNT(*) AS count FROM users");
  if (!count || count.count === 0) {
    const { seedDatabase } = require("../../database/seed");
    await seedDatabase(dbPath);
  }
  return db;
}

module.exports = { db, dbPath, run, get, all, exec, initialize };
