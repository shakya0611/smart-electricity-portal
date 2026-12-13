async function seedAdminDefaults(db) {
  const run = (sql, params = []) => db.run(sql, params);
  const get = (sql, params = []) => db.get(sql, params);
  await run("INSERT OR IGNORE INTO districts (name,code) VALUES ('Aligarh','ALG')");

  const district = await get("SELECT id FROM districts WHERE name='Aligarh'");
  const divisions = [
    { name: "EDD-I Aligarh", code: "ALG-EDD-I", subdivisions: [
      { name: "Sarsol", code: "ALG-SAR" },
      { name: "Bannadevi", code: "ALG-BAN" }
    ] },
    { name: "EDD-II Aligarh", code: "ALG-EDD-II", subdivisions: [
      { name: "Civil Lines", code: "ALG-CIV" }
    ] }
  ];

  for (const divisionSeed of divisions) {
    await run("INSERT OR IGNORE INTO divisions (district_id,name,code) VALUES (?,?,?)",
      [district.id, divisionSeed.name, divisionSeed.code]);
    const division = await get("SELECT id FROM divisions WHERE district_id=? AND name=?",
      [district.id, divisionSeed.name]);
    for (const subdivisionSeed of divisionSeed.subdivisions) {
      await run("INSERT OR IGNORE INTO subdivisions (division_id,name,code) VALUES (?,?,?)",
        [division.id, subdivisionSeed.name, subdivisionSeed.code]);
    }
  }

  const categories = [
    ["power_outage", "Power Outage"],
    ["transformer_fault", "Transformer Fault"],
    ["meter_problem", "Meter Problem"],
    ["wire_damage", "Wire Damage"],
    ["damaged_pole", "Damaged Pole"],
    ["billing_issue", "Billing Issue"],
    ["street_light", "Street Light"],
    ["power_theft", "Power Theft"],
    ["voltage_fluctuation", "Voltage Fluctuation"]
  ];
  for (const [code, label] of categories) {
    await run("INSERT OR IGNORE INTO complaint_categories (code,label) VALUES (?,?)", [code, label]);
  }

  await run(
    `UPDATE users SET district_id=(SELECT id FROM districts WHERE name=users.district),
      subdivision_id=(SELECT id FROM subdivisions WHERE name=users.subdivision),
      division_id=(SELECT division_id FROM subdivisions WHERE name=users.subdivision)
     WHERE district_id IS NULL OR subdivision_id IS NULL OR division_id IS NULL`
  );
  await run(
    `UPDATE users SET employee_id=CASE email
      WHEN 'je.sarsol@uppcl.in' THEN 'ALG-JE-SAR-01'
      WHEN 'je.bannadevi@uppcl.in' THEN 'ALG-JE-BAN-01'
      WHEN 'sdo@uppcl.in' THEN 'ALG-SDO-01'
      WHEN 'xen@uppcl.in' THEN 'ALG-XEN-01'
      WHEN 'admin@uppcl.in' THEN 'ALG-ADMIN-01'
      ELSE employee_id END
     WHERE employee_id IS NULL AND email IN ('je.sarsol@uppcl.in','je.bannadevi@uppcl.in',
       'sdo@uppcl.in','xen@uppcl.in','admin@uppcl.in')`
  );
  await run(
    "INSERT OR IGNORE INTO admin_settings (setting_key,setting_value) VALUES ('emergency_acknowledgement_sla_minutes','{\"je\":5,\"sdo\":10,\"xen\":15}'),('automatic_acknowledgement_escalation','true')"
  );
}

module.exports = { seedAdminDefaults };
