/* Live administrator console backed by the protected admin/report APIs. */
(function () {
  "use strict";
  var A = window.UPPCL_AUTH, session = A && A.session();
  if (!session || session.role !== "ADMIN") return;
  var base = A.apiBase, page = location.pathname.split("/").pop(), main = document.querySelector("main");
  if (page === "logout.html") { A.logout(); location.replace("../frontend/login.html?logout=1"); return; }
  if (!main) return;
  main.classList.add("admin-api-workspace");
  var esc = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); };
  function req(path, options) {
    options = options || {}; options.headers = Object.assign({}, options.headers, { Authorization: "Bearer " + session.token });
    if (options.body) options.headers["Content-Type"] = "application/json";
    return fetch(base + path, options).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.message || "Request failed."); return d; }); });
  }
  function shell(title, subtitle) {
    main.innerHTML = '<div class="admin-api-head"><div><p>ADMINISTRATOR CONSOLE</p><h1>' + esc(title) + '</h1><span>' + esc(subtitle) + '</span></div><div><button type="button" data-admin-refresh>Refresh</button><button type="button" data-admin-logout>Sign out</button></div></div><div id="admin-api-message" role="status" hidden></div><section id="admin-api-content"><p>Loading data from the portal API…</p></section>';
  }
  function message(text, error) { var box = document.getElementById("admin-api-message"); box.hidden = false; box.textContent = text; box.className = error ? "admin-api-error" : "admin-api-ok"; }
  function table(headers, rows, className) {
    if (!rows.length) return '<p class="admin-api-empty">No records found.</p>';
    var tableClass = className ? " " + esc(className) : "";
    var wrapClass = className === "admin-users-table" ? " admin-users-table-wrap" : "";
    return '<div class="admin-api-table-wrap' + wrapClass + '"><table class="admin-api-table' + tableClass + '"><thead><tr>' + headers.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join("") + '</tr></thead><tbody>' + rows.join("") + '</tbody></table></div>';
  }
  function actionButton(action, id, label) { return '<button type="button" class="admin-api-button" data-admin-action="' + esc(action) + '" data-id="' + esc(id) + '">' + esc(label) + '</button>'; }
  var content, loader, userDirectory = { tab: "staff", page: 1, search: "", subdivision: "", status: "" };
  function install(title, subtitle, callback) { shell(title, subtitle); content = document.getElementById("admin-api-content"); loader = callback; callback().catch(function (e) { content.innerHTML = '<p class="admin-api-error">' + esc(e.message) + '</p>'; }); }
  function dashboard() {
    return Promise.all([req("/api/admin/dashboard"), req("/api/complaints?limit=10"), req("/api/admin/users?limit=100")]).then(function (r) {
      var summary = r[0], complaints = r[1].complaints || [], users = r[2].users || [], stats = Object.fromEntries((summary.by_status || []).map(function (x) { return [x.status, Number(x.count)]; }));
      content.innerHTML = '<div class="admin-api-stats"><article><span>Total complaints</span><strong>' + Number(summary.total || 0) + '</strong></article><article><span>Open complaints</span><strong>' + complaints.reduce(function (n, c) { return n + (!['Resolved','Rejected'].includes(c.status) ? 1 : 0); }, 0) + '</strong></article><article><span>Escalated</span><strong>' + (stats.Escalated || 0) + '</strong></article><article><span>Active officers</span><strong>' + users.filter(function (u) { return ["je","sdo","xen"].includes(u.role) && u.status === "active"; }).length + '</strong></article></div><h2>Recent complaints</h2>' + complaintsTable(complaints);
    });
  }
  function complaintsTable(rows) { return table(["ID", "Issue", "Area", "Priority", "Status", "AI priority", "Assigned", "Action"], rows.map(function (c) { return '<tr><td>' + esc(c.public_id) + '</td><td>' + esc(c.complaint_type) + '</td><td>' + esc(c.district || c.address || "—") + '</td><td>' + esc(c.priority) + '</td><td>' + esc(c.status) + '</td><td>' + esc(c.ai_priority_recommendation || "—") + '</td><td>' + esc(c.assigned_officer_name || "Unassigned") + '</td><td>' + actionButton("complaint", c.public_id, "Manage") + '</td></tr>'; })); }
  function complaints() {
    return req("/api/complaints?limit=100").then(function (d) { content.innerHTML = '<input class="admin-api-search" id="admin-complaint-search" type="search" placeholder="Filter complaints"><div id="admin-complaint-table">' + complaintsTable(d.complaints || []) + '</div>'; var input = document.getElementById("admin-complaint-search"); input.addEventListener("input", function () { var q = input.value.toLowerCase(); document.querySelectorAll("#admin-complaint-table tbody tr").forEach(function (tr) { tr.hidden = !tr.textContent.toLowerCase().includes(q); }); }); });
  }
  function complaintDetail(id) {
    return Promise.all([req("/api/complaints/" + encodeURIComponent(id)), req("/api/admin/officers")]).then(function (r) {
      var c = r[0].complaint, officers = (r[1].officers || []).filter(function (o) { return o.status === "active"; });
      content.innerHTML = '<button class="admin-api-button" id="admin-complaint-back">← Back to complaints</button><div class="admin-api-detail"><section><h2>' + esc(c.public_id) + ' · ' + esc(c.complaint_type) + '</h2><p><strong>' + esc(c.status) + '</strong> · Operational priority: ' + esc(c.priority) + '</p><p><b>AI recommendation:</b> ' + esc(c.ai_priority_recommendation || "Unavailable") + (c.ai_priority_confidence == null ? "" : " · " + Math.round(c.ai_priority_confidence * 100) + "% confidence") + '</p><p>' + esc(c.ai_recommendation_reason || "") + '</p><p>' + esc(c.ai_duplicate_public_id ? "Possible duplicate of " + c.ai_duplicate_public_id : "No qualifying duplicate recorded") + '</p><dl><dt>Citizen</dt><dd>' + esc(c.citizen_name) + '</dd><dt>Address</dt><dd>' + esc(c.address || "—") + '</dd><dt>Description</dt><dd>' + esc(c.description) + '</dd><dt>Resolution</dt><dd>' + esc(c.resolution_summary || "Pending") + '</dd></dl><h3>History</h3><ol>' + (r[0].history || []).map(function (h) { return '<li>' + esc(h.event_type.replace(/_/g, " ")) + ' · ' + esc(h.actor_name || "Department") + ' · ' + esc(h.remarks || "") + '</li>'; }).join("") + '</ol></section><section><form id="admin-assign-form"><h3>Assign complaint</h3><label>Officer<select name="officer_id"><option value="">Select officer</option>' + officers.map(function (o) { return '<option value="' + esc(o.id) + '">' + esc(o.full_name + " · " + o.role.toUpperCase()) + '</option>'; }).join("") + '</select></label><label>Assignment remarks<textarea name="remarks"></textarea></label><button class="admin-api-button">Assign</button></form><form id="admin-status-form"><h3>Update status</h3><label>Status<select name="status">' + ["Submitted","Pending","Assigned","Under Investigation","In Progress","Escalated","Resolved","Rejected"].map(function (s) { return '<option' + (s === c.status ? ' selected' : '') + '>' + s + '</option>'; }).join("") + '</select></label><label>Remarks<textarea name="remarks" required></textarea></label><label>Resolution summary<textarea name="resolution_summary"></textarea></label><button class="admin-api-button">Save status</button></form></section></div>';
      document.getElementById("admin-complaint-back").onclick = function () { install("Complaint management", "All complaints with database-backed assignment and status controls.", complaints); };
      document.getElementById("admin-assign-form").onsubmit = function (e) { e.preventDefault(); var f = e.currentTarget; req("/api/complaints/" + encodeURIComponent(id) + "/assign", { method: "POST", body: JSON.stringify({ officer_id: f.elements.officer_id.value, remarks: f.elements.remarks.value }) }).then(function (v) { message(v.message); complaintDetail(id); }).catch(function (err) { message(err.message, true); }); };
      document.getElementById("admin-status-form").onsubmit = function (e) { e.preventDefault(); var f = e.currentTarget, body = { status: f.elements.status.value, remarks: f.elements.remarks.value }; if (f.elements.resolution_summary.value) body.resolution_summary = f.elements.resolution_summary.value; req("/api/complaints/" + encodeURIComponent(id) + "/status", { method: "PATCH", body: JSON.stringify(body) }).then(function (v) { message(v.message); complaintDetail(id); }).catch(function (err) { message(err.message, true); }); };
    });
  }
  function users() {
    return Promise.all([req("/api/admin/users?limit=500"), req("/api/admin/districts"), req("/api/admin/divisions"), req("/api/admin/subdivisions")]).then(function (r) {
      var rows = r[0].users || [], districts = r[1].districts || [], divisions = r[2].divisions || [], subdivisions = r[3].subdivisions || [];
      var divisionOptions = '<option value="">Select division</option>' + divisions.filter(function (d) { return d.status === "active"; }).map(function (d) { return '<option value="' + d.id + '" data-district="' + d.district_id + '">' + esc(d.name + " · " + d.district_name) + '</option>'; }).join("");
      var districtOptions = '<option value="">Select district</option>' + districts.filter(function (d) { return d.status === "active"; }).map(function (d) { return '<option value="' + d.id + '">' + esc(d.name) + '</option>'; }).join("");
      var subdivisionOptions = '<option value="">None</option>' + subdivisions.filter(function (s) { return s.status === "active"; }).map(function (s) { return '<option value="' + s.id + '" data-division="' + s.division_id + '">' + esc(s.name + " · " + s.division_name) + '</option>'; }).join("");
      function roleOptions(role) { return ["je", "sdo", "xen"].map(function (v) { return '<option value="' + v + '"' + (v === role ? " selected" : "") + '>' + v.toUpperCase() + '</option>'; }).join(""); }
      function bindScope(form) {
        var district = form.elements.district_id, division = form.elements.division_id, subdivision = form.elements.subdivision_id;
        function filter() {
          Array.from(division.options).forEach(function (o) { o.hidden = !!o.value && !!district.value && o.dataset.district !== district.value; });
          if (division.selectedOptions[0] && division.selectedOptions[0].hidden) division.value = "";
          Array.from(subdivision.options).forEach(function (o) { o.hidden = !!o.value && !!division.value && o.dataset.division !== division.value; });
          if (subdivision.selectedOptions[0] && subdivision.selectedOptions[0].hidden) subdivision.value = "";
        }
        district.addEventListener("change", filter); division.addEventListener("change", filter); filter();
      }
      content.innerHTML = '<div class="admin-user-tabs" role="tablist" aria-label="User account types"><button type="button" id="admin-users-staff-tab" role="tab" aria-controls="admin-users-staff-panel" data-user-tab="staff">Officers &amp; Staff <span id="admin-users-staff-count"></span></button><button type="button" id="admin-users-citizens-tab" role="tab" aria-controls="admin-users-citizens-panel" data-user-tab="citizens">Registered Citizens <span id="admin-users-citizens-count"></span></button></div>' +
        '<section id="admin-users-staff-panel" class="admin-user-tab-panel" role="tabpanel" aria-labelledby="admin-users-staff-tab"><section class="admin-api-panel"><h2>Create officer account</h2><p>Officer accounts are available only to signed-in administrators. The server hashes the initial password.</p><form id="admin-user-form" class="admin-api-form"><label>Full name<input name="full_name" required maxlength="160"></label><label>Official email<input type="email" name="email" required maxlength="254"></label><label>Employee ID<input name="employee_id" required maxlength="60"></label><label>Role<select name="role">' + roleOptions("je") + '</select></label><label>Phone<input name="phone" maxlength="20"></label><label>Initial password<input name="password" type="password" minlength="8" maxlength="128" required autocomplete="new-password"></label><label>District<select name="district_id" required>' + districtOptions + '</select></label><label>Division<select name="division_id" required>' + divisionOptions + '</select></label><label>Subdivision (JE/SDO, optional)<select name="subdivision_id">' + subdivisionOptions + '</select></label><label>Account status<select name="status"><option value="active">Active</option><option value="inactive">Inactive</option></select></label><button type="submit" class="admin-api-button">Create officer</button></form></section></section>' +
        '<section id="admin-users-citizens-panel" class="admin-user-tab-panel" role="tabpanel" aria-labelledby="admin-users-citizens-tab" hidden><h2>Registered Citizens</h2><p>Citizen accounts are read from registrations on the portal.</p></section><section class="admin-api-panel" id="admin-edit-panel" hidden></section>' +
        '<section class="admin-api-panel admin-user-directory"><h2 id="admin-user-directory-title">Officers &amp; Staff Directory</h2><div class="admin-user-filters"><label>Search name, email or ID<input type="search" id="admin-user-search" placeholder="Search name, email or ID" autocomplete="off"></label><label>Subdivision<select id="admin-user-subdivision"><option value="">All subdivisions</option><option value="Sarsol">Sarsol</option><option value="Bannadevi">Bannadevi</option><option value="Civil Lines">Civil Lines</option></select></label><label>Status<select id="admin-user-status"><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label></div><p class="admin-user-result-count" id="admin-user-result-count" aria-live="polite"></p><div id="admin-user-table"></div><div class="admin-user-pagination"><span id="admin-user-page-indicator" aria-live="polite"></span><div><button type="button" id="admin-user-prev">Prev</button><button type="button" id="admin-user-next">Next</button></div></div></section>';
      var staffCount = rows.filter(function (u) { return ["je", "sdo", "xen", "admin"].includes(String(u.role).toLowerCase()); }).length;
      var citizenCount = rows.filter(function (u) { return String(u.role).toLowerCase() === "citizen"; }).length;
      document.getElementById("admin-users-staff-count").textContent = staffCount;
      document.getElementById("admin-users-citizens-count").textContent = citizenCount;
      var searchInput = document.getElementById("admin-user-search");
      var subdivisionInput = document.getElementById("admin-user-subdivision");
      var statusInput = document.getElementById("admin-user-status");
      searchInput.value = userDirectory.search;
      subdivisionInput.value = userDirectory.subdivision;
      statusInput.value = userDirectory.status;
      function renderDirectory() {
        var citizens = userDirectory.tab === "citizens";
        document.getElementById("admin-users-staff-panel").hidden = citizens;
        document.getElementById("admin-users-citizens-panel").hidden = !citizens;
        document.getElementById("admin-user-directory-title").textContent = citizens ? "Registered Citizens Directory" : "Officers & Staff Directory";
        content.querySelectorAll("[data-user-tab]").forEach(function (tab) {
          var selected = tab.dataset.userTab === userDirectory.tab;
          tab.setAttribute("aria-selected", String(selected));
          tab.classList.toggle("active", selected);
        });
        var directoryRows = rows.filter(function (u) {
          var role = String(u.role || "").toLowerCase();
          return citizens ? role === "citizen" : ["je", "sdo", "xen", "admin"].includes(role);
        }).filter(function (u) {
          var haystack = [u.full_name, u.email, u.id, u.employee_id].join(" ").toLowerCase();
          if (userDirectory.search && haystack.indexOf(userDirectory.search.toLowerCase()) === -1) return false;
          var subdivision = String(u.subdivision_name || u.subdivision || "").toLowerCase();
          if (userDirectory.subdivision && subdivision.indexOf(userDirectory.subdivision.toLowerCase()) === -1) return false;
          if (userDirectory.status && String(u.status || "").toLowerCase() !== userDirectory.status) return false;
          return true;
        });
        var pageCount = Math.max(1, Math.ceil(directoryRows.length / 15));
        userDirectory.page = Math.min(Math.max(1, userDirectory.page), pageCount);
        var start = (userDirectory.page - 1) * 15;
        var visibleRows = directoryRows.slice(start, start + 15);
        var tableRows = visibleRows.map(function (u) {
          var role = String(u.role || "").toLowerCase();
          var division = divisions.find(function (x) { return Number(x.id) === Number(u.division_id); });
          var subdivision = subdivisions.find(function (x) { return Number(x.id) === Number(u.subdivision_id); });
          var subdivisionName = u.subdivision_name || u.subdivision || (subdivision && subdivision.name) || "—";
          var area = division ? division.name + " · " + division.district_name : (u.district_name || u.district || "—");
          var edit = ["je", "sdo", "xen"].includes(role) ? actionButton("edit-user", u.id, "Edit") : "";
          var active = String(u.status || "").toLowerCase() === "active";
          return '<tr><td data-label="ID"><strong>' + esc(u.id) + '</strong></td><td data-label="Name">' + esc(u.full_name) + '</td><td data-label="Email">' + esc(u.email) + '</td><td data-label="Role">' + esc(role.toUpperCase()) + '</td><td data-label="Subdivision">' + esc(subdivisionName) + '</td><td data-label="Division / District">' + esc(area) + '</td><td data-label="Status">' + esc(u.status || "unknown") + '</td><td data-label="Actions"><div class="actions-cell">' + edit + actionButton("reset-password", u.id, "Reset password") + actionButton("toggle-user", u.id, active ? "Deactivate" : "Activate") + '</div></td></tr>';
        });
        document.getElementById("admin-user-table").innerHTML = table(["ID", "Name", "Email", "Role", "Subdivision", "Division / District", "Status", "Actions"], tableRows, "admin-users-table");
        var firstResult = directoryRows.length ? start + 1 : 0;
        var lastResult = Math.min(start + visibleRows.length, directoryRows.length);
        document.getElementById("admin-user-result-count").textContent = "Showing " + firstResult + "–" + lastResult + " of " + directoryRows.length + " users";
        document.getElementById("admin-user-page-indicator").textContent = "Page " + userDirectory.page + " of " + pageCount;
        document.getElementById("admin-user-prev").disabled = userDirectory.page <= 1;
        document.getElementById("admin-user-next").disabled = userDirectory.page >= pageCount;
      }
      content.querySelectorAll("[data-user-tab]").forEach(function (tab) {
        tab.addEventListener("click", function () {
          if (userDirectory.tab !== tab.dataset.userTab) document.getElementById("admin-edit-panel").hidden = true;
          userDirectory.tab = tab.dataset.userTab; userDirectory.page = 1; renderDirectory();
        });
      });
      searchInput.addEventListener("input", function () { userDirectory.search = searchInput.value.trim(); userDirectory.page = 1; renderDirectory(); });
      subdivisionInput.addEventListener("change", function () { userDirectory.subdivision = subdivisionInput.value; userDirectory.page = 1; renderDirectory(); });
      statusInput.addEventListener("change", function () { userDirectory.status = statusInput.value; userDirectory.page = 1; renderDirectory(); });
      document.getElementById("admin-user-prev").addEventListener("click", function () { userDirectory.page -= 1; renderDirectory(); });
      document.getElementById("admin-user-next").addEventListener("click", function () { userDirectory.page += 1; renderDirectory(); });
      renderDirectory();
      var createForm = document.getElementById("admin-user-form"); bindScope(createForm);
      createForm.elements.role.addEventListener("change", function () { if (createForm.elements.role.value === "xen") createForm.elements.subdivision_id.value = ""; });
      createForm.onsubmit = function (e) { e.preventDefault(); var f = e.currentTarget, button = f.querySelector("button[type=submit]"); button.disabled = true; button.textContent = "Creating…"; var body = Object.fromEntries(new FormData(f).entries()); ["district_id", "division_id", "subdivision_id"].forEach(function (key) { body[key] = body[key] || null; }); req("/api/admin/users", { method: "POST", body: JSON.stringify(body) }).then(function () { message("Officer account created."); return users(); }).catch(function (err) { message(err.message, true); button.disabled = false; button.textContent = "Create officer"; }); };
      content.onclick = function (event) {
        var target = event.target;
        var button = target.closest && target.closest("[data-admin-action='edit-user'],[data-admin-action='reset-password']");
        if (!button) return;
        var user = rows.find(function (x) { return Number(x.id) === Number(button.dataset.id); });
        if (!user) return;
        var panel = document.getElementById("admin-edit-panel");
        panel.hidden = false;
        if (button.dataset.adminAction === "edit-user") {
          panel.innerHTML = '<h2>Edit officer account</h2><form id="admin-edit-user-form" class="admin-api-form"><label>Full name<input name="full_name" required maxlength="160" value="' + esc(user.full_name) + '"></label><label>Official email<input type="email" name="email" required maxlength="254" value="' + esc(user.email) + '"></label><label>Employee ID<input name="employee_id" required maxlength="60" value="' + esc(user.employee_id || "") + '"></label><label>Phone<input name="phone" maxlength="20" value="' + esc(user.phone || "") + '"></label><label>Role<select name="role">' + roleOptions(user.role) + '</select></label><label>District<select name="district_id">' + districtOptions + '</select></label><label>Division<select name="division_id">' + divisionOptions + '</select></label><label>Subdivision (JE/SDO, optional)<select name="subdivision_id">' + subdivisionOptions + '</select></label><button type="submit" class="admin-api-button">Save officer</button></form>';
          var editForm = document.getElementById("admin-edit-user-form");
          editForm.elements.district_id.value = user.district_id || "";
          editForm.elements.division_id.value = user.division_id || "";
          editForm.elements.subdivision_id.value = user.subdivision_id || "";
          bindScope(editForm);
          editForm.elements.role.addEventListener("change", function () {
            if (editForm.elements.role.value === "xen") editForm.elements.subdivision_id.value = "";
          });
          editForm.onsubmit = function (submitEvent) {
            submitEvent.preventDefault();
            var save = editForm.querySelector("button[type=submit]");
            var body = Object.fromEntries(new FormData(editForm).entries());
            ["district_id", "division_id", "subdivision_id"].forEach(function (key) { body[key] = body[key] || null; });
            save.disabled = true; save.textContent = "Saving…";
            req("/api/admin/users/" + user.id, { method: "PATCH", body: JSON.stringify(body) })
              .then(function () { message("Officer account updated."); return users(); })
              .catch(function (error) { message(error.message, true); save.disabled = false; save.textContent = "Save officer"; });
          };
        } else {
          panel.innerHTML = '<h2>Reset password · ' + esc(user.full_name) + '</h2><p>This administrator action replaces the account password and signs the user out of existing sessions.</p><form id="admin-reset-password-form" class="admin-api-form"><label>New password<input name="password" type="password" minlength="8" maxlength="128" autocomplete="new-password" required></label><label>Confirm new password<input name="confirm_password" type="password" minlength="8" maxlength="128" autocomplete="new-password" required></label><button type="submit" class="admin-api-button">Reset password</button></form>';
          var resetForm = document.getElementById("admin-reset-password-form");
          resetForm.onsubmit = function (submitEvent) {
            submitEvent.preventDefault();
            var save = resetForm.querySelector("button[type=submit]"), password = resetForm.elements.password.value;
            if (password !== resetForm.elements.confirm_password.value) { message("The passwords do not match.", true); return; }
            if (password.length < 8 || password.length > 128) { message("Password must contain 8 to 128 characters.", true); return; }
            save.disabled = true; save.textContent = "Resetting…";
            req("/api/admin/users/" + user.id + "/password", { method: "PATCH", body: JSON.stringify({ password: password }) })
              .then(function (result) { message(result.message || "Password reset successfully. The user must sign in again."); return users(); })
              .catch(function (error) { message(error.message, true); save.disabled = false; save.textContent = "Reset password"; });
          };
        }
        panel.scrollIntoView({ behavior: "smooth", block: "start" });
      };
    });
  }
  function districts() {
    return Promise.all([req("/api/admin/districts"), req("/api/admin/divisions"), req("/api/admin/categories"), req("/api/admin/subdivisions")]).then(function (r) {
      var ds = r[0].districts || [], vs = r[1].divisions || [], cs = r[2].categories || [], ss = r[3].subdivisions || [];
      content.innerHTML = '<div class="admin-api-columns"><section class="admin-api-panel"><h2>Districts</h2><form id="district-form" class="admin-api-form"><label>Name<input name="name" required maxlength="120"></label><label>Code<input name="code" required maxlength="24"></label><button class="admin-api-button">Add district</button></form>' + table(["Name", "Code", "Divisions"], ds.map(function (d) { return '<tr><td>' + esc(d.name) + '</td><td>' + esc(d.code) + '</td><td>' + Number(d.division_count || 0) + '</td></tr>'; })) + '</section><section class="admin-api-panel"><h2>Divisions</h2><form id="division-form" class="admin-api-form"><label>District<select name="district_id" required>' + ds.filter(function (d) { return d.status === "active"; }).map(function (d) { return '<option value="' + d.id + '">' + esc(d.name) + '</option>'; }).join("") + '</select></label><label>Name<input name="name" required maxlength="120"></label><label>Code<input name="code" required maxlength="24"></label><button class="admin-api-button">Add division</button></form>' + table(["Division", "District", "Code"], vs.map(function (d) { return '<tr><td>' + esc(d.name) + '</td><td>' + esc(d.district_name) + '</td><td>' + esc(d.code) + '</td></tr>'; })) + '</section></div><section class="admin-api-panel"><h2>Subdivisions</h2><form id="subdivision-form" class="admin-api-form"><label>Division<select name="division_id" required>' + vs.filter(function (d) { return d.status === "active"; }).map(function (d) { return '<option value="' + d.id + '">' + esc(d.name + " · " + d.district_name) + '</option>'; }).join("") + '</select></label><label>Name<input name="name" required maxlength="120"></label><label>Code<input name="code" required maxlength="24"></label><button class="admin-api-button">Add subdivision</button></form>' + table(["Subdivision", "Division", "District", "Code", "Status"], ss.map(function (s) { return '<tr><td>' + esc(s.name) + '</td><td>' + esc(s.division_name) + '</td><td>' + esc(s.district_name) + '</td><td>' + esc(s.code) + '</td><td>' + esc(s.status) + '</td></tr>'; })) + '</section><section class="admin-api-panel"><h2>Complaint categories</h2><form id="category-form" class="admin-api-form"><label>Category label<input name="label" required maxlength="120"></label><label>Category code<input name="code" required maxlength="40"></label><button class="admin-api-button">Add category</button></form>' + table(["Code", "Label", "Status"], cs.map(function (c) { return '<tr><td>' + esc(c.code) + '</td><td>' + esc(c.label) + '</td><td>' + (c.active ? "Active" : "Inactive") + '</td></tr>'; })) + '</section>';
      bindCreate("district-form", "/api/admin/districts", "District created."); bindCreate("division-form", "/api/admin/divisions", "Division created."); bindCreate("subdivision-form", "/api/admin/subdivisions", "Subdivision created."); bindCreate("category-form", "/api/admin/categories", "Category created.");
    });
  }
  function bindCreate(id, path, success) { document.getElementById(id).onsubmit = function (e) { e.preventDefault(); var body = Object.fromEntries(new FormData(e.currentTarget).entries()); req(path, { method: "POST", body: JSON.stringify(body) }).then(function () { message(success); loader(); }).catch(function (err) { message(err.message, true); }); }; }
  function reports() {
    return Promise.all([req("/api/admin/reports"), req("/api/admin/reports/complaints?limit=500"), req("/api/admin/reports/officer-performance")]).then(function (r) {
      var summary = r[0], rows = r[1].complaints || [], officers = r[2].officers || [];
      content.innerHTML = '<div class="admin-api-stats"><article><span>Total</span><strong>' + Number(summary.total || 0) + '</strong></article>' + (summary.by_status || []).map(function (s) { return '<article><span>' + esc(s.status) + '</span><strong>' + Number(s.count) + '</strong></article>'; }).join("") + '</div><button type="button" class="admin-api-button" id="admin-csv">Download complaint CSV</button><h2>Complaint report</h2>' + table(["ID", "Type", "District", "Priority", "Status", "Created", "Resolved", "Resolution", "Resolved by"], rows.map(function (c) { return '<tr><td>' + esc(c.public_id) + '</td><td>' + esc(c.complaint_type) + '</td><td>' + esc(c.district || "—") + '</td><td>' + esc(c.priority) + '</td><td>' + esc(c.status) + '</td><td>' + esc(c.created_at) + '</td><td>' + esc(c.resolved_at || "—") + '</td><td>' + esc(c.resolution_summary || "—") + '</td><td>' + esc(c.resolving_officer_name || "—") + '</td></tr>'; })) + '<h2>Officer performance</h2>' + table(["Officer", "Role", "Assigned", "Open", "Resolved"], officers.map(function (o) { return '<tr><td>' + esc(o.full_name) + '</td><td>' + esc(o.role.toUpperCase()) + '</td><td>' + Number(o.total_assigned || 0) + '</td><td>' + Number(o.open || 0) + '</td><td>' + Number(o.resolved || 0) + '</td></tr>'; }));
      document.getElementById("admin-csv").onclick = function () { var cols = ["public_id", "complaint_type", "district", "priority", "status", "created_at", "resolved_at", "resolution_summary", "resolving_officer_name", "resolving_officer_role"]; var csv = [cols.join(",")].concat(rows.map(function (x) { return cols.map(function (k) { return '"' + String(x[k] || "").replace(/"/g, '""') + '"'; }).join(","); })).join("\r\n"); var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "admin-complaints.csv"; a.click(); URL.revokeObjectURL(a.href); };
    });
  }
  function settings() {
    return Promise.all([req("/api/admin/settings"), req("/api/admin/audit-logs?limit=100"), req("/api/auth/profile")]).then(function (r) {
      var values = r[0].settings || [], logs = r[1].logs || [];
      var settingMap = Object.fromEntries(values.map(function (s) { return [s.setting_key, s.setting_value]; }));
      var sla = settingMap.emergency_acknowledgement_sla_minutes || { je: 5, sdo: 10, xen: 15 };
      var automatic = settingMap.automatic_acknowledgement_escalation !== false;
      var user = r[2].user;
      content.innerHTML = '<section class="admin-api-panel"><h2>Acknowledgement SLA</h2><p>Automatic escalation checks run on the backend every 30 seconds and resume after a service restart. Only same-area active officers are selected.</p><form id="sla-form" class="admin-api-form"><label>JE deadline (minutes)<input name="je" type="number" min="1" max="1440" required value="' + Number(sla.je || 5) + '"></label><label>SDO deadline (minutes)<input name="sdo" type="number" min="1" max="1440" required value="' + Number(sla.sdo || 10) + '"></label><label>XEN deadline (minutes)<input name="xen" type="number" min="1" max="1440" required value="' + Number(sla.xen || 15) + '"></label><label><input name="enabled" type="checkbox"' + (automatic ? ' checked' : '') + '> Enable automatic acknowledgement escalation</label><button class="admin-api-button">Save SLA settings</button></form></section>' +
        '<section class="admin-api-panel"><h2>Administrator profile</h2><form id="admin-profile-form" class="admin-api-form"><label>Full name<input name="full_name" required maxlength="160" value="' + esc(user.full_name) + '"></label><label>Email<input name="email" type="email" required maxlength="254" value="' + esc(user.email) + '"></label><label>Phone<input name="phone" maxlength="20" value="' + esc(user.phone || '') + '"></label><button class="admin-api-button">Save profile</button></form></section>' +
        '<section class="admin-api-panel"><h2>Change password</h2><p>Changing your password signs out other active sessions.</p><form id="admin-password-form" class="admin-api-form"><label>Current password<input name="current_password" type="password" autocomplete="current-password" required></label><label>New password<input name="new_password" type="password" minlength="8" maxlength="128" autocomplete="new-password" required></label><button class="admin-api-button">Update password</button></form></section>' +
        '<section class="admin-api-panel"><h2>Persisted system settings</h2>' + table(["Key", "Value", "Updated"], values.map(function (s) { return '<tr><td>' + esc(s.setting_key) + '</td><td>' + esc(JSON.stringify(s.setting_value)) + '</td><td>' + esc(s.updated_at) + '</td></tr>'; })) + '</section><h2>Recent audit activity</h2>' + table(["Action", "User", "Resource", "Time"], logs.map(function (l) { return '<tr><td>' + esc(l.action) + '</td><td>' + esc(l.actor_name || "System") + '</td><td>' + esc(l.resource_type) + ' ' + esc(l.resource_id || "") + '</td><td>' + esc(l.created_at) + '</td></tr>'; }));
      document.getElementById("sla-form").onsubmit = function (e) { e.preventDefault(); var f = e.currentTarget; req("/api/admin/settings", { method: "PATCH", body: JSON.stringify({ settings: { emergency_acknowledgement_sla_minutes: { je: Number(f.elements.je.value), sdo: Number(f.elements.sdo.value), xen: Number(f.elements.xen.value) }, automatic_acknowledgement_escalation: f.elements.enabled.checked } }) }).then(function () { message("Acknowledgement SLA settings saved."); settings(); }).catch(function (err) { message(err.message, true); }); };
      document.getElementById("admin-profile-form").onsubmit = function (e) { e.preventDefault(); var body = Object.fromEntries(new FormData(e.currentTarget).entries()); req("/api/auth/profile", { method: "PATCH", body: JSON.stringify(body) }).then(function () { message("Profile updated."); settings(); }).catch(function (err) { message(err.message, true); }); };
      document.getElementById("admin-password-form").onsubmit = function (e) { e.preventDefault(); var body = Object.fromEntries(new FormData(e.currentTarget).entries()); req("/api/auth/password", { method: "PATCH", body: JSON.stringify(body) }).then(function () { A.logout(); location.replace("../frontend/login.html?passwordChanged=1"); }).catch(function (err) { message(err.message, true); }); };
    });
  }
  function notices() {
    return Promise.all([
      req("/api/notices/manage?limit=100"),
      req("/api/admin/districts"),
      req("/api/admin/divisions"),
      req("/api/admin/subdivisions")
    ]).then(function (r) {
      var rows = r[0].notices || [];
      var districts = (r[1].districts || []).filter(function (x) { return x.status === "active"; });
      var divisions = (r[2].divisions || []).filter(function (x) { return x.status === "active"; });
      var subdivisions = (r[3].subdivisions || []).filter(function (x) { return x.status === "active"; });
      function targetName(n) {
        if (n.target_scope === "portal") return "All portal users";
        if (n.target_scope === "district") return n.target_district_name || "District";
        if (n.target_scope === "division") return n.target_division_name || "Division";
        return n.target_subdivision_name || "Subdivision";
      }
      function date(value) {
        if (!value) return "No expiry";
        var d = new Date(value);
        return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
      }
      function optionRows(items, label) {
        return items.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(label(x)) + '</option>'; }).join("");
      }
      var actions = rows.map(function (n) {
        var buttons = [];
        if (["Draft", "Rejected", "Unpublished"].includes(n.status)) buttons.push(actionButton("notice-publish", n.id, "Publish"));
        if (n.status === "Published") buttons.push(actionButton("notice-unpublish", n.id, "Unpublish"));
        if (["Published", "Expired"].includes(n.status)) buttons.push(actionButton("notice-extend", n.id, "Extend expiry"));
        if (n.status !== "Archived") buttons.push(actionButton("notice-archive", n.id, "Archive"));
        return '<tr><td><strong>' + esc(n.title) + '</strong></td><td>' + esc(n.category.replace(/_/g, " ")) + '</td><td>' + esc(n.status) + '</td><td>' + esc(targetName(n)) + '</td><td>' + esc(n.audience) + '</td><td>' + esc(date(n.expires_at)) + '</td><td><div class="admin-api-actions">' + buttons.join("") + '</div></td></tr>';
      });
      content.innerHTML = '<section class="admin-api-panel"><h2>Create a notice</h2><p>Notice publishing and audience are enforced by your administrator role.</p><form id="admin-notice-form" class="admin-api-form">' +
        '<label>Title<input name="title" required maxlength="200"></label>' +
        '<label>Category<select name="category" required><option value="shutdown">Power shutdown</option><option value="tender">Tender</option><option value="bill_relief">Bill relief</option><option value="update">Service update</option><option value="emergency">Emergency</option></select></label>' +
        '<label>Audience<select name="audience" required><option value="public">Public</option><option value="internal">Internal staff</option></select></label>' +
        '<label>Target area<select name="target_scope" required><option value="portal">All portal users</option><option value="district">District</option><option value="division">Division</option><option value="subdivision">Subdivision</option></select></label>' +
        '<label class="admin-notice-target" data-scope-panel="district" hidden>District<select name="target_district_id"><option value="">Select district</option>' + optionRows(districts, function (d) { return d.name; }) + '</select></label>' +
        '<label class="admin-notice-target" data-scope-panel="division" hidden>Division<select name="target_division_id"><option value="">Select division</option>' + optionRows(divisions, function (d) { return d.name + " · " + d.district_name; }) + '</select></label>' +
        '<label class="admin-notice-target" data-scope-panel="subdivision" hidden>Subdivision<select name="target_subdivision_id"><option value="">Select subdivision</option>' + optionRows(subdivisions, function (d) { return d.name + " · " + d.division_name; }) + '</select></label>' +
        '<label>Expiry (optional)<input name="expires_at" type="datetime-local"></label>' +
        '<label class="admin-notice-body">Notice text<textarea name="body" required maxlength="20000" rows="5"></textarea></label>' +
        '<div class="admin-notice-submit"><button class="admin-api-button" type="submit" name="status" value="Draft">Save draft</button><button class="admin-api-button" type="submit" name="status" value="Published">Create and publish</button></div></form></section>' +
        '<section class="admin-api-panel"><div class="admin-api-notice-head"><div><h2>Notice records</h2><p>Showing up to 100 most recently updated records.</p></div><label>Filter notices<input id="admin-notice-search" type="search" placeholder="Search title, status, category or area"></label></div>' + table(["Title", "Category", "Status", "Target", "Audience", "Expires", "Actions"], actions) + '</section>';
      var scope = document.querySelector('[name="target_scope"]');
      function updateScope() {
        document.querySelectorAll(".admin-notice-target").forEach(function (el) {
          var visible = el.dataset.scopePanel === scope.value;
          el.hidden = !visible;
          var control = el.querySelector("select"); control.required = visible;
        });
      }
      scope.addEventListener("change", updateScope); updateScope();
      var search = document.getElementById("admin-notice-search");
      search.addEventListener("input", function () {
        document.querySelectorAll(".admin-api-table tbody tr").forEach(function (tr) { tr.hidden = !tr.textContent.toLowerCase().includes(search.value.trim().toLowerCase()); });
      });
      document.getElementById("admin-notice-form").addEventListener("submit", function (event) {
        event.preventDefault();
        var form = event.currentTarget, data = new FormData(form), target = data.get("target_scope");
        var publishNow = event.submitter && event.submitter.value === "Published";
        if (publishNow && !window.confirm("Publish this notice now? It will be visible to its selected audience.")) return;
        var body = { title: data.get("title"), body: data.get("body"), category: data.get("category"), audience: data.get("audience"), target_scope: target, status: publishNow ? "Published" : "Draft" };
        if (target === "district") body.target_district_id = data.get("target_district_id");
        if (target === "division") body.target_division_id = data.get("target_division_id");
        if (target === "subdivision") body.target_subdivision_id = data.get("target_subdivision_id");
        if (data.get("expires_at")) body.expires_at = new Date(data.get("expires_at")).toISOString();
        var buttons = form.querySelectorAll("button[type=submit]"); buttons.forEach(function (b) { b.disabled = true; });
        req("/api/notices", { method: "POST", body: JSON.stringify(body) }).then(function (result) {
          return notices().then(function () { message(result.message || "Notice saved."); });
        }).catch(function (error) { message(error.message, true); buttons.forEach(function (b) { b.disabled = false; }); });
      });
    });
  }
  function pageData() {
    if (page === "users.html") return ["User management", "Create officer accounts and manage registered citizens.", users];
    if (page === "districts.html") return ["District and division management", "Manage database-backed locations and complaint categories.", districts];
    if (page === "complaints.html") return ["Complaint management", "View and manage complaints with server-side audit history.", complaints];
    if (page === "reports.html") return ["System reports", "Database-backed complaint and officer performance reports.", reports];
    if (page === "settings.html") return ["System settings and audit", "Manage persisted settings and inspect recent audit events.", settings];
    if (page === "notices.html") return ["Notices", "Manage published notices with scoped access and audit history.", notices];
    return ["Administrator dashboard", "Live overview from the portal APIs.", dashboard];
  }
  var config = pageData();
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-admin-refresh]")) { install.apply(null, config); return; }
    if (e.target.closest("[data-admin-logout]")) { A.logout(); location.href = "../frontend/login.html?logout=1"; return; }
    if (e.target.closest("[data-admin-action='complaint']")) { var id = e.target.closest("[data-admin-action]").dataset.id; install("Complaint detail", "Review and manage this case.", function () { return complaintDetail(id); }); return; }
    if (e.target.closest("[data-admin-action='toggle-user']")) { var button = e.target.closest("[data-admin-action]"), uid = button.dataset.id, current = button.textContent === "Deactivate"; req("/api/admin/users/" + uid, { method: "PATCH", body: JSON.stringify({ status: current ? "inactive" : "active" }) }).then(function () { message("User status updated."); users(); }).catch(function (err) { message(err.message, true); }); }
    var noticeAction = e.target.closest("[data-admin-action^='notice-']");
    if (noticeAction) {
      var action = noticeAction.dataset.adminAction.slice("notice-".length), noticeId = encodeURIComponent(noticeAction.dataset.id);
      if (action === "archive" && !window.confirm("Archive this notice? It will no longer appear as an active notice.")) return;
      if (action === "publish" && !window.confirm("Publish this notice to its selected audience?")) return;
      if (action === "unpublish" && !window.confirm("Unpublish this notice now?")) return;
      var payload = {};
      if (action === "extend") {
        var expiry = window.prompt("Enter the new expiry date and time (YYYY-MM-DDTHH:MM):");
        if (!expiry) return;
        var expiryDate = new Date(expiry);
        if (!Number.isFinite(expiryDate.getTime()) || expiryDate <= new Date()) { message("Choose a valid future expiry date and time.", true); return; }
        payload.expires_at = expiryDate.toISOString();
      }
      req("/api/notices/" + noticeId + "/" + action, { method: "POST", body: JSON.stringify(payload) }).then(function (result) {
        return notices().then(function () { message(result.message || "Notice updated."); });
      }).catch(function (err) { message(err.message, true); });
      return;
    }
    if (e.target.closest("#admin-complaint-back")) install.apply(null, config);
  });
  install.apply(null, config);
})();
