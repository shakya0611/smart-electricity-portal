/* Live department workspace shared by JE, SDO and XEN portals. */
(function () {
  "use strict";
  var A = window.UPPCL_AUTH, session = A && A.session();
  if (!session) return;
  var role = session.user.role, base = String(A.apiBase || "").replace(/\/+$/, ""), page = location.pathname.split("/").pop();
  var main = document.getElementById("officer-workspace") || document.querySelector("main");
  if (!main) return;
  var menuButton = document.createElement("button");
  menuButton.type = "button";
  menuButton.className = "officer-mobile-menu";
  menuButton.setAttribute("aria-label", "Open navigation menu");
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.textContent = "☰ Menu";
  document.body.appendChild(menuButton);
  var menuBackdrop = document.createElement("button");
  menuBackdrop.type = "button";
  menuBackdrop.className = "officer-menu-backdrop";
  menuBackdrop.setAttribute("aria-label", "Close navigation menu");
  document.body.appendChild(menuBackdrop);
  function closeMenu() {
    document.body.classList.remove("officer-nav-open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation menu");
  }
  menuButton.addEventListener("click", function () {
    var open = document.body.classList.toggle("officer-nav-open");
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
  });
  menuBackdrop.addEventListener("click", closeMenu);
  document.addEventListener("keydown", function (event) { if (event.key === "Escape") closeMenu(); });
  window.addEventListener("resize", function () { if (window.innerWidth > 900) closeMenu(); });
  document.querySelectorAll(".sidebar a, .xen-sidebar a").forEach(function (link) { link.addEventListener("click", closeMenu); });
  main.classList.add("officer-workspace");
  document.querySelectorAll(".sidebar b").forEach(function (badge) { badge.hidden = true; });
  document.querySelectorAll(".notification-btn, .notification").forEach(function (node) { var clean = node.cloneNode(true); clean.setAttribute("data-notifications", "1"); node.replaceWith(clean); });
  var esc = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); };
  function request(path, options) {
    options = options || {}; options.headers = Object.assign({}, options.headers, { Authorization: "Bearer " + session.token });
    if (options.body && !(options.body instanceof FormData)) options.headers["Content-Type"] = "application/json";
    return fetch(base + path, options).then(function (r) { return r.json().catch(function () { return {}; }).then(function (data) { if (!r.ok) throw new Error(data.message || "Request failed."); return data; }); });
  }
  function say(text, bad) { var box = document.getElementById("officer-message"); if (!box) return; box.textContent = text; box.className = "officer-message" + (bad ? " is-error" : ""); box.hidden = false; }
  function title() { return role === "je" ? "Junior Engineer" : role === "sdo" ? "Sub Divisional Officer" : role === "xen" ? "Executive Engineer (XEN)" : "Administrator"; }
  var portalDirectory = location.pathname.replace(/\/[^/]*$/, "");
  function xenPage(file) { return /\/xen$/.test(portalDirectory) ? file : "../xen/" + file; }
  function rolePage(file) { return role === "xen" ? xenPage(file) : file; }
  function heading(name, lead) { return '<div class="officer-work-head"><div><p class="eyebrow">' + esc(title()) + " WORKSPACE</p><h1>" + esc(name) + '</h1><p>' + esc(lead) + '</p></div><div class="officer-work-actions"><button type="button" data-refresh>Refresh</button><a href="' + (role === "je" || role === "sdo" ? "index.html" : rolePage("xen-dashboard.html")) + '">Dashboard</a><a href="' + (role === "je" || role === "sdo" ? "reports.html" : rolePage("xen-performance.html")) + '">Reports</a><button type="button" data-notifications>Notifications</button></div></div><div id="officer-message" class="officer-message" role="status" hidden></div><section id="officer-work-content"><p>Loading your assigned complaints…</p></section>'; }
  var isDetail = /details|task-details/.test(page) || (role === "xen" && !!new URLSearchParams(location.search).get("id")), isReport = /report|performance/.test(page), isAssign = /assign-task/.test(page), isList = /complaints|tasks|assigned|in-progress|resolved|escalation|field-update/.test(page);
  main.innerHTML = heading(isDetail ? "Complaint investigation" : isReport ? "Operational reports" : isAssign ? "Assign a complaint" : isList ? "Complaint work queue" : "Operational dashboard", "Live complaint data from your assigned district and division.");
  var content = document.getElementById("officer-work-content");
  var statuses = ["Submitted", "Assigned", "Under Investigation", "In Progress", "Escalated", "Resolved", "Rejected"];
  function statusClass(value) { return String(value || "").toLowerCase().replace(/[^a-z]+/g, "-"); }
  function statCards(summary) {
    var counts = Object.fromEntries((summary.by_status || []).map(function (x) { return [x.status, Number(x.count)]; }));
    return '<div class="officer-stats"><article><span>Total</span><strong>' + Number(summary.total || 0) + '</strong></article><article><span>Needs assignment</span><strong>' + (counts.Submitted || 0) + '</strong></article><article><span>Pending acknowledgement</span><strong>' + (summary.pending_acknowledgement || 0) + '</strong></article><article><span>Acknowledged</span><strong>' + (summary.acknowledged || 0) + '</strong></article><article><span>In progress</span><strong>' + ((counts["In Progress"] || 0) + (counts["Under Investigation"] || 0)) + '</strong></article><article><span>Escalated</span><strong>' + (counts.Escalated || 0) + '</strong></article><article><span>Resolved</span><strong>' + (counts.Resolved || 0) + '</strong></article></div>';
  }
  function rowsTable(rows) {
    if (!rows.length) return '<div class="officer-empty">No complaints are currently visible in your role and area scope.</div>';
    return '<div class="officer-table-wrap"><table class="officer-table"><thead><tr><th>Complaint</th><th>Category</th><th>Location</th><th>Priority</th><th>AI recommendation</th><th>Possible duplicate</th><th>Status</th><th>Assigned officer</th><th>Assigned on</th><th>Acknowledgement</th><th>Reported</th><th>Actions</th></tr></thead><tbody>' + rows.map(function (c) {
      var aiPriority = c.ai_priority_recommendation ? esc(c.ai_priority_recommendation) + " · " + Math.round(Number(c.ai_priority_confidence || 0) * 100) + "%" : "Unavailable";
      var possibleDup = c.ai_duplicate_of ? esc(c.ai_duplicate_public_id || "Match") + " · " + Math.round(Number(c.ai_duplicate_score || 0) * 100) + "%" : "—";
      var acknowledgement = c.acknowledged_at ? "Acknowledged · " + new Date(c.acknowledged_at).toLocaleString() : c.assigned_officer_id ? "Pending" + (c.acknowledgement_due_at ? " · due " + new Date(c.acknowledgement_due_at).toLocaleString() : "") : "—";
      var canAcknowledge = ["je", "sdo", "xen"].includes(role) && Number(c.assigned_officer_id) === Number(session.user.id) && !c.acknowledged_at && ["Assigned", "Escalated"].includes(c.status);
      var acknowledgeAction = canAcknowledge ? '<button type="button" class="officer-button" data-acknowledge="' + esc(c.public_id) + '">Acknowledge</button> ' : "";
      return '<tr><td><strong>' + esc(c.public_id) + '</strong></td><td>' + esc(c.complaint_type) + '</td><td>' + esc(c.address || c.district || "—") + '</td><td>' + esc(c.priority) + '</td><td>' + aiPriority + '</td><td>' + possibleDup + '</td><td><span class="officer-status status-' + statusClass(c.status) + '">' + esc(c.status) + '</span></td><td>' + esc(c.assigned_officer_name ? c.assigned_officer_name + " · " + String(c.assigned_officer_role || "").toUpperCase() : "Unassigned") + '</td><td>' + esc(c.assigned_at ? new Date(c.assigned_at).toLocaleString() : "—") + '</td><td>' + esc(acknowledgement) + '</td><td>' + esc(new Date(c.created_at).toLocaleDateString()) + '</td><td>' + acknowledgeAction + '<a class="officer-button" href="' + esc(detailPath()) + '?id=' + encodeURIComponent(c.public_id) + '">Open</a></td></tr>';
    }).join("") + '</tbody></table></div>';
  }
  function detailPath() { return role === "je" ? "complaint-details.html" : role === "sdo" ? "task-details.html" : rolePage("xen-complaints.html"); }
  function complaintList() { return request("/api/officer/complaints?limit=100").then(function (data) { return data.complaints || []; }); }
  function loadDashboard() {
    return Promise.all([request("/api/officer/dashboard"), complaintList()]).then(function (result) {
      var counts = result[0].by_status || [];
      var total = result[0].total || 0;
      var pendingAck = result[1].filter(function (c) { return Number(c.assigned_officer_id) === Number(session.user.id) && !c.acknowledged_at && ["Assigned", "Escalated"].includes(c.status); }).length;
      var acknowledged = result[1].filter(function (c) { return !!c.acknowledged_at; }).length;
      content.innerHTML = statCards({ total: total, by_status: counts, pending_acknowledgement: pendingAck, acknowledged: acknowledged }) + '<div class="officer-filter"><input id="queue-search" type="search" placeholder="Search complaint ID, type, status or location"><select id="queue-status"><option value="">All statuses</option>' + statuses.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join("") + '</select></div><div id="queue-table">' + rowsTable(result[1].slice(0, 12)) + '</div>';
      window.__officerRows = result[1]; bindFilters(result[1]);
    });
  }
  function loadList() {
    return complaintList().then(function (rows) { content.innerHTML = '<div class="officer-filter"><input id="queue-search" type="search" placeholder="Search complaint ID, category or location"><select id="queue-status"><option value="">All statuses</option>' + statuses.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join("") + '</select><select id="queue-priority"><option value="">All priorities</option><option>Critical</option><option>High</option><option>Medium</option><option>Low</option></select><select id="queue-ack"><option value="">All acknowledgement states</option><option value="pending">Pending acknowledgement</option><option value="acknowledged">Acknowledged</option></select></div><div id="queue-table">' + rowsTable(rows) + '</div>'; window.__officerRows = rows; bindFilters(rows); });
  }
  function bindFilters(rows) {
    ["queue-search", "queue-status", "queue-priority", "queue-ack"].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      var eventName = id === "queue-search" ? "input" : "change";
      el.addEventListener(eventName, function () {
        var q = (document.getElementById("queue-search") || {}).value || "", st = (document.getElementById("queue-status") || {}).value || "", pr = (document.getElementById("queue-priority") || {}).value || "", ack = (document.getElementById("queue-ack") || {}).value || "";
        var filtered = rows.filter(function (r) { return (!q || [r.public_id, r.complaint_type, r.status, r.address, r.district].join(" ").toLowerCase().includes(q.toLowerCase())) && (!st || r.status === st) && (!pr || r.priority === pr) && (!ack || (ack === "acknowledged" ? !!r.acknowledged_at : !!r.assigned_officer_id && !r.acknowledged_at && ["Assigned", "Escalated"].includes(r.status))); });
        document.getElementById("queue-table").innerHTML = rowsTable(filtered);
      });
    });
  }
  function loadDetail() {
    var id = new URLSearchParams(location.search).get("id");
    if (!id) { content.innerHTML = '<div class="officer-empty">Select a complaint from the work queue to view it. <a href="' + (role === "je" || role === "sdo" ? "complaints.html" : rolePage("xen-complaints.html")) + '">Open complaint queue</a></div>'; return Promise.resolve(); }
    return request("/api/officer/complaints/" + encodeURIComponent(id)).then(function (data) {
      var c = data.complaint, history = data.history || [], evidence = data.evidence || [], duplicateReviews = data.duplicate_reviews || [], priorityOverrides = data.priority_overrides || [];
      var remarks = history.map(function (h) { return '<li><strong>' + esc(String(h.event_type || "Update").replace(/_/g, " ")) + '</strong> · ' + esc(h.actor_name || "Department") + ' · ' + esc(h.created_at) + '<p>' + esc(h.remarks || "") + '</p>' + (h.to_status ? '<small>' + esc(h.from_status || "New") + ' → ' + esc(h.to_status) + '</small>' : "") + '</li>'; }).join("");
      var assignmentRows = (data.assignments || []).map(function (a) { return '<li><strong>' + esc(a.assigned_officer_name || "Officer unavailable") + ' · ' + esc(String(a.assigned_officer_role || "").toUpperCase()) + '</strong><p>Assigned by ' + esc(a.assigner_name || "Department") + ' · ' + esc(new Date(a.assigned_at).toLocaleString()) + '</p><p>' + esc(a.remarks || "No assignment remarks.") + '</p><small>' + (a.acknowledged_at ? "Acknowledged " + esc(new Date(a.acknowledged_at).toLocaleString()) : "Acknowledgement pending") + '</small></li>'; }).join("") || "<li>No assignment records.</li>";
      var files = evidence.map(function (e) { return '<li><a href="' + esc(base + e.url) + '" target="_blank" rel="noopener" data-evidence="' + esc(e.id) + '">' + esc(e.original_name) + '</a> · ' + esc(e.evidence_kind) + '</li>'; }).join("") || "<li>No evidence attached.</li>";
      var duplicateReviewRows = duplicateReviews.map(function (review) { return '<li><strong>' + esc(review.candidate_public_id || "Candidate complaint") + '</strong> · ' + Math.round(Number(review.suggestion_score || 0) * 100) + '% · ' + esc(review.decision) + (review.review_remarks ? '<p>' + esc(review.review_remarks) + '</p>' : '') + (review.decision === "pending" ? '<form class="duplicate-review-form" data-review-id="' + esc(review.id) + '"><label>Decision<select name="decision"><option value="confirmed">Confirm related incident</option><option value="rejected">Not related</option></select></label><label>Review remarks<textarea name="remarks" required maxlength="2000"></textarea></label><button class="officer-button" type="submit">Save duplicate review</button></form>' : '') + '</li>'; }).join("") || "<li>No AI duplicate suggestions require review.</li>";
      var priorityOverrideRows = priorityOverrides.map(function (override) { return '<li>' + esc(override.previous_priority + " → " + override.new_priority) + ' · ' + esc(override.overridden_by_name || "Department") + '<p>' + esc(override.reason) + '</p></li>'; }).join("") || "<li>No priority overrides recorded.</li>";
      var actions = '<section class="officer-panel"><h2>Investigation and remarks</h2><form id="status-form"><label>Update status<select name="status" required>' + ["Under Investigation", "In Progress", "Rejected"].filter(function (s) { return role !== "je" || s !== "Rejected"; }).map(function (s) { return '<option>' + s + '</option>'; }).join("") + '</select></label><label>Officer remarks<textarea name="remarks" required maxlength="4000" placeholder="Record investigation findings or work performed"></textarea></label><label>Estimated restoration (optional)<input name="estimated_restoration_at" type="datetime-local"></label><button class="officer-button" type="submit">Save update</button></form>';
      var canResolve = ["je", "sdo", "xen"].includes(role) && ["Under Investigation", "In Progress"].includes(c.status);
      if (role === "je") canResolve = canResolve && Number(c.assigned_officer_id) === Number(session.user.id) && !!c.acknowledged_at;
      if (["sdo", "xen"].includes(role) && Number(c.assigned_officer_id) === Number(session.user.id) && !c.acknowledged_at) canResolve = false;
      if (canResolve) actions += '<form id="resolve-form"><h3>Resolve Complaint</h3><label>Resolution remarks (required)<textarea name="remarks" required maxlength="4000" placeholder="Describe the repair completed and restored service"></textarea></label><label>Supporting repair photograph (optional)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label><p>Resolution date and time will be recorded by the server.</p><button class="officer-button" type="submit">Resolve Complaint</button></form>';
      if (["je", "sdo", "xen"].includes(role) && Number(c.assigned_officer_id) === Number(session.user.id) && ["Assigned", "Escalated"].includes(c.status) && !c.acknowledged_at) {
        actions += '<form id="ack-form"><h3>Acknowledge assignment</h3><label>Acknowledgement remarks (optional)<textarea name="remarks" maxlength="1000"></textarea></label><p>Target acknowledgement: within ' + Number(c.acknowledgement_sla_minutes || 0) + ' minutes of assignment' + (c.acknowledgement_due_at ? ' · due ' + esc(new Date(c.acknowledgement_due_at).toLocaleString()) : '') + '.</p><button class="officer-button" type="submit">Acknowledge complaint</button></form>';
      }
      if (role === "je" || role === "sdo") actions += '<form id="escalate-form"><h3>Escalate to ' + (role === "je" ? "SDO" : "XEN") + '</h3><label>Escalation remarks<textarea name="remarks" required maxlength="4000"></textarea></label><label>Forward to<select name="officer_id" required><option value="">Select officer</option></select></label><button class="officer-button" type="submit">Escalate complaint</button></form>';
      if (role === "sdo" || role === "xen") actions += '<form id="assign-form"><h3>Assign to ' + (role === "sdo" ? "JE" : "SDO") + '</h3><label>Officer<select name="officer_id" required><option value="">Select officer</option></select></label><label>Assignment remarks<textarea name="remarks" maxlength="2000"></textarea></label><button class="officer-button" type="submit">Assign complaint</button></form><form id="review-form"><h3>Review proposed resolution</h3><label>Decision<select name="decision"><option value="approve">Approve and resolve</option><option value="return">Return for more work</option></select></label><label>Resolution summary (required to approve)<textarea name="resolution_summary" maxlength="4000"></textarea></label><label>Review remarks<textarea name="remarks" required maxlength="4000"></textarea></label><button class="officer-button" type="submit">Submit review</button></form>';
      if (!['Resolved', 'Rejected'].includes(c.status)) actions += '<form id="priority-override-form"><h3>Priority correction</h3><label>Operational priority<select name="priority"><option>Critical</option><option>High</option><option>Medium</option><option>Low</option></select></label><label>Reason for correction<textarea name="reason" required maxlength="2000"></textarea></label><button class="officer-button" type="submit">Record priority correction</button></form>';
      actions += '<form id="evidence-form"><h3>Attach investigation evidence</h3><label>Image evidence<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required></label><button class="officer-button" type="submit">Upload evidence</button></form></section>';
      var aiRecommendation = c.ai_priority_recommendation || (c.ai_explanation && !/^AI service unavailable/i.test(c.ai_explanation) ? c.priority : "");
      var aiConfidence = c.ai_priority_confidence == null ? c.ai_confidence : c.ai_priority_confidence;
      var aiSummary = aiRecommendation ? esc(aiRecommendation) + " (" + Math.round(Number(aiConfidence || 0) * 100) + "% confidence)" : "AI analysis unavailable for this complaint";
      var aiDuplicate = c.ai_duplicate_of ? "Possible duplicate of " + esc(c.ai_duplicate_public_id || "another complaint") + " (" + Math.round(Number(c.ai_duplicate_score || 0) * 100) + "% text similarity)" : "No qualifying duplicate was found";
      content.innerHTML = '<a href="' + (role === "je" || role === "sdo" ? "complaints.html" : rolePage("xen-complaints.html")) + '">← Back to work queue</a><div class="officer-detail-grid"><section class="officer-panel"><h2>' + esc(c.public_id) + ' · ' + esc(c.complaint_type) + '</h2><p><span class="officer-status status-' + statusClass(c.status) + '">' + esc(c.status) + '</span> · Operational priority: ' + esc(c.priority) + '</p><section class="officer-ai-assessment"><h3>AI triage assessment</h3><p>Learned fault priority: <strong>' + aiSummary + '</strong>' + (c.ai_priority_requires_review ? ' · <strong>Manual review required</strong>' : '') + '</p><p>' + esc(c.ai_recommendation_reason || c.ai_explanation || "The AI service did not provide a recommendation.") + '</p><p>' + aiDuplicate + '</p></section><dl><dt>Citizen</dt><dd>' + esc(c.citizen_name) + '</dd><dt>Consumer number</dt><dd>' + esc(c.consumer_number || "Not provided") + '</dd><dt>Address</dt><dd>' + esc(c.address || "Not provided") + '</dd><dt>District / division</dt><dd>' + esc(c.district || c.district_id || "—") + " / " + esc(c.division_id || "—") + '</dd><dt>Operational queue</dt><dd>' + esc(c.operational_queue || "Manual assignment") + '</dd><dt>Supervisory responsibility</dt><dd>' + esc(c.supervisory_role ? String(c.supervisory_role).toUpperCase() : "Not configured") + '</dd><dt>Formal grievance jurisdiction</dt><dd>' + esc(c.grievance_jurisdiction || "Not configured") + '</dd><dt>Routing note</dt><dd>' + esc(c.assignment_failure_reason || "—") + '</dd><dt>Assigned to</dt><dd>' + esc(c.assigned_officer_name ? c.assigned_officer_name + " · " + String(c.assigned_officer_role || "").toUpperCase() : "Unassigned") + '</dd><dt>Assigned on</dt><dd>' + esc(c.assigned_at ? new Date(c.assigned_at).toLocaleString() : "Not assigned") + '</dd><dt>Acknowledged on</dt><dd>' + esc(c.acknowledged_at ? new Date(c.acknowledged_at).toLocaleString() : "Pending") + '</dd><dt>Description</dt><dd>' + esc(c.description) + '</dd><dt>Resolution</dt><dd>' + esc(c.resolution_summary || "Pending") + '</dd><dt>Resolved on</dt><dd>' + esc(c.resolved_at ? new Date(c.resolved_at).toLocaleString() : "—") + '</dd><dt>Resolved by</dt><dd>' + esc(c.resolving_officer_name ? c.resolving_officer_name + " · " + String(c.resolving_officer_role || "").toUpperCase() : "—") + '</dd></dl><h3>Duplicate suggestions</h3><ol class="officer-history">' + duplicateReviewRows + '</ol><h3>Priority corrections</h3><ol class="officer-history">' + priorityOverrideRows + '</ol><h3>Assignment history</h3><ol class="officer-history">' + assignmentRows + '</ol><h3>Evidence</h3><ul id="officer-evidence">' + files + '</ul><h3>Complaint history and remarks</h3><ol class="officer-history">' + remarks + '</ol></section>' + actions + '</div>';
      document.querySelectorAll("[data-evidence]").forEach(function (link) { link.addEventListener("click", function (e) { e.preventDefault(); request("/api/officer/complaints/" + encodeURIComponent(id)).then(function () { return fetch(base + link.getAttribute("href").replace(base, ""), { headers: { Authorization: "Bearer " + session.token } }); }).then(function (r) { if (!r.ok) throw new Error("Evidence download failed."); return r.blob(); }).then(function (blob) { window.open(URL.createObjectURL(blob), "_blank", "noopener"); }).catch(function (error) { say(error.message, true); }); }); });
      return loadOfficers().then(function (officers) { ["assign-form", "escalate-form"].forEach(function (formId) { var f = document.getElementById(formId); if (!f) return; var select = f.elements.officer_id, wanted = formId === "assign-form" ? (role === "sdo" ? "je" : "sdo") : (role === "je" ? "sdo" : "xen"); officers.filter(function (o) { return o.role === wanted; }).forEach(function (o) { select.add(new Option(o.full_name + " · " + (o.employee_id || o.role.toUpperCase()), o.id)); }); }); bindDetailForms(id); }).catch(function (error) { say(error.message, true); bindDetailForms(id); });
    });
  }
  function loadOfficers() { return request("/api/officer/officers").then(function (d) { return d.officers || []; }); }
  function bindDetailForms(id) {
    var ack = document.getElementById("ack-form"); if (ack) ack.addEventListener("submit", function (e) { e.preventDefault(); var f = e.currentTarget, button = f.querySelector("button[type=submit]"); button.disabled = true; button.textContent = "Acknowledging…"; request("/api/officer/complaints/" + encodeURIComponent(id) + "/acknowledge", { method: "POST", body: JSON.stringify({ remarks: f.elements.remarks.value }) }).then(function (d) { say(d.message); return loadDetail(); }).catch(function (err) { say(err.message, true); button.disabled = false; button.textContent = "Acknowledge complaint"; }); });
    var sf = document.getElementById("status-form");
    if (sf) sf.addEventListener("submit", function (e) { e.preventDefault(); var f = e.currentTarget; var body = { status: f.elements.status.value, remarks: f.elements.remarks.value }; if (f.elements.estimated_restoration_at.value) body.estimated_restoration_at = new Date(f.elements.estimated_restoration_at.value).toISOString(); request("/api/officer/complaints/" + encodeURIComponent(id) + "/status", { method: "PATCH", body: JSON.stringify(body) }).then(function (d) { say(d.message); loadDetail(); }).catch(function (err) { say(err.message, true); }); });
    var af = document.getElementById("assign-form"); if (af) af.addEventListener("submit", function (e) { e.preventDefault(); var f = e.currentTarget; request("/api/officer/complaints/" + encodeURIComponent(id) + "/assign", { method: "POST", body: JSON.stringify({ officer_id: f.elements.officer_id.value, remarks: f.elements.remarks.value }) }).then(function (d) { say(d.message); loadDetail(); }).catch(function (err) { say(err.message, true); }); });
    var ef = document.getElementById("escalate-form"); if (ef) ef.addEventListener("submit", function (e) { e.preventDefault(); var f = e.currentTarget; request("/api/officer/complaints/" + encodeURIComponent(id) + "/escalate", { method: "POST", body: JSON.stringify({ officer_id: f.elements.officer_id.value, remarks: f.elements.remarks.value }) }).then(function (d) { say(d.message); loadDetail(); }).catch(function (err) { say(err.message, true); }); });
    var rf = document.getElementById("review-form"); if (rf) rf.addEventListener("submit", function (e) { e.preventDefault(); var f = e.currentTarget; request("/api/officer/complaints/" + encodeURIComponent(id) + "/review", { method: "POST", body: JSON.stringify({ decision: f.elements.decision.value, resolution_summary: f.elements.resolution_summary.value, remarks: f.elements.remarks.value }) }).then(function (d) { say(d.message); loadDetail(); }).catch(function (err) { say(err.message, true); }); });
    var resolveForm = document.getElementById("resolve-form");
    if (resolveForm) resolveForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var form = e.currentTarget, button = form.querySelector("button[type=submit]"), payload = new FormData();
      payload.append("remarks", form.elements.remarks.value);
      if (form.elements.photo.files[0]) payload.append("photo", form.elements.photo.files[0]);
      button.disabled = true; button.textContent = "Resolving…";
      request("/api/officer/complaints/" + encodeURIComponent(id) + "/resolve", { method: "POST", body: payload })
        .then(function (d) { say(d.message); return loadDetail(); })
        .catch(function (err) { say(err.message, true); button.disabled = false; button.textContent = "Resolve Complaint"; });
    });
    document.querySelectorAll(".duplicate-review-form").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var f = e.currentTarget, button = f.querySelector("button[type=submit]");
        button.disabled = true;
        request("/api/officer/complaints/" + encodeURIComponent(id) + "/duplicate-reviews/" + encodeURIComponent(f.dataset.reviewId), { method: "POST", body: JSON.stringify({ decision: f.elements.decision.value, remarks: f.elements.remarks.value }) })
          .then(function (d) { say(d.message); return loadDetail(); })
          .catch(function (err) { say(err.message, true); button.disabled = false; });
      });
    });
    var priorityOverride = document.getElementById("priority-override-form");
    if (priorityOverride) priorityOverride.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.currentTarget, button = f.querySelector("button[type=submit]");
      button.disabled = true;
      request("/api/officer/complaints/" + encodeURIComponent(id) + "/priority-overrides", { method: "POST", body: JSON.stringify({ priority: f.elements.priority.value, reason: f.elements.reason.value }) })
        .then(function (d) { say(d.message); return loadDetail(); })
        .catch(function (err) { say(err.message, true); button.disabled = false; });
    });
    var up = document.getElementById("evidence-form"); if (up) up.addEventListener("submit", function (e) { e.preventDefault(); var form = new FormData(); form.append("photo", up.elements.photo.files[0]); request("/api/officer/complaints/" + encodeURIComponent(id) + "/evidence", { method: "POST", body: form }).then(function () { say("Investigation evidence uploaded."); loadDetail(); }).catch(function (err) { say(err.message, true); }); });
  }
  function loadAssignPage() {
    return Promise.all([complaintList(), loadOfficers()]).then(function (r) {
      var targetRole = role === "sdo" ? "je" : "sdo", choices = r[1].filter(function (x) { return x.role === targetRole; });
      content.innerHTML = '<section class="officer-panel"><form id="queue-assign"><label>Complaint<select name="complaint_id" required><option value="">Select an open complaint</option>' + r[0].filter(function (x) { return !["Resolved", "Rejected"].includes(x.status); }).map(function (x) { return '<option value="' + esc(x.public_id) + '">' + esc(x.public_id + " · " + x.complaint_type + " · " + x.status) + '</option>'; }).join("") + '</select></label><label>' + (targetRole === "je" ? "Junior Engineer" : "Sub Divisional Officer") + '<select name="officer_id" required><option value="">Select officer</option>' + choices.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.full_name + " · " + (x.employee_id || "")) + '</option>'; }).join("") + '</select></label><label>Assignment remarks<textarea name="remarks" maxlength="2000"></textarea></label><button class="officer-button">Assign complaint</button></form></section>' + rowsTable(r[0]);
      document.getElementById("queue-assign").addEventListener("submit", function (e) { e.preventDefault(); var f = e.currentTarget; request("/api/officer/complaints/" + encodeURIComponent(f.elements.complaint_id.value) + "/assign", { method: "POST", body: JSON.stringify({ officer_id: f.elements.officer_id.value, remarks: f.elements.remarks.value }) }).then(function (d) { say(d.message); loadAssignPage(); }).catch(function (err) { say(err.message, true); }); });
    });
  }
  function loadReports() {
    return Promise.all([request("/api/reports/complaints?limit=500"), role === "je" ? Promise.resolve({ officers: [] }) : request("/api/reports/officer-performance")]).then(function (r) {
      var data = r[0].complaints || [], officers = r[1].officers || [];
      var header = '<div class="officer-report-actions"><label>From <input id="report-from" type="date"></label><label>To <input id="report-to" type="date"></label><button type="button" id="report-filter">Filter</button><button type="button" id="report-csv">Download CSV</button></div>';
      content.innerHTML = header + '<div class="officer-stats"><article><span>Rows in report</span><strong>' + data.length + '</strong></article><article><span>Resolved in report</span><strong>' + data.filter(function (x) { return x.status === "Resolved"; }).length + '</strong></article><article><span>Open in report</span><strong>' + data.filter(function (x) { return !["Resolved", "Rejected"].includes(x.status); }).length + '</strong></article></div><div class="officer-table-wrap"><table class="officer-table"><thead><tr><th>Complaint</th><th>Type</th><th>District</th><th>Priority</th><th>Status</th><th>Created</th><th>Resolved</th><th>Resolution</th><th>Resolved by</th></tr></thead><tbody id="report-rows"></tbody></table></div>' + (role === "je" ? "" : '<h2>Officer workload</h2><div class="officer-table-wrap"><table class="officer-table"><thead><tr><th>Officer</th><th>Role</th><th>Total</th><th>Open</th><th>Resolved</th></tr></thead><tbody>' + officers.map(function (o) { return '<tr><td>' + esc(o.full_name) + '</td><td>' + esc(o.role.toUpperCase()) + '</td><td>' + Number(o.total_assigned || 0) + '</td><td>' + Number(o.open || 0) + '</td><td>' + Number(o.resolved || 0) + '</td></tr>'; }).join("") + '</tbody></table></div>');
      function render(list) { document.getElementById("report-rows").innerHTML = list.map(function (x) { return '<tr><td>' + esc(x.public_id) + '</td><td>' + esc(x.complaint_type) + '</td><td>' + esc(x.district || "—") + '</td><td>' + esc(x.priority) + '</td><td>' + esc(x.status) + '</td><td>' + esc(x.created_at) + '</td><td>' + esc(x.resolved_at || "—") + '</td><td>' + esc(x.resolution_summary || "—") + '</td><td>' + esc(x.resolving_officer_name || "—") + '</td></tr>'; }).join("") || '<tr><td colspan="9">No report data for the selected range.</td></tr>'; }
      render(data); document.getElementById("report-filter").onclick = function () { var qs = new URLSearchParams(); qs.set("limit", "500"); var from = document.getElementById("report-from").value, to = document.getElementById("report-to").value; if (from) qs.set("from", from); if (to) qs.set("to", to); request("/api/reports/complaints?" + qs).then(function (d) { data = d.complaints || []; render(data); }).catch(function (e) { say(e.message, true); }); };
      document.getElementById("report-csv").onclick = function () { var columns = ["public_id", "complaint_type", "district", "priority", "status", "created_at", "resolved_at", "resolution_summary", "resolving_officer_name", "resolving_officer_role"]; var csv = [columns.join(",")].concat(data.map(function (x) { return columns.map(function (c) { return '"' + String(x[c] || "").replace(/"/g, '""') + '"'; }).join(","); })).join("\r\n"); var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "complaint-report.csv"; a.click(); URL.revokeObjectURL(a.href); };
    });
  }
  function notifications() { return request("/api/notifications").then(function (d) { var list = d.notifications || []; var badge = document.querySelector(".notification-badge, .notification span, .notification-btn span"); if (badge) { badge.textContent = d.unread_count || ""; badge.hidden = !d.unread_count; } var text = list.length ? list.slice(0, 10).map(function (n) { return (n.read_at ? "" : "• ") + n.title + ": " + n.message; }).join("\n") : "No notifications."; window.alert(text); }); }
  notifications().catch(function () {});
  document.addEventListener("click", function (e) {
    var ackButton = e.target.closest("[data-acknowledge]");
    if (ackButton) {
      var complaintId = ackButton.getAttribute("data-acknowledge");
      ackButton.disabled = true;
      ackButton.textContent = "Acknowledging…";
      request("/api/officer/complaints/" + encodeURIComponent(complaintId) + "/acknowledge", {
        method: "POST",
        body: JSON.stringify({ remarks: "Assignment acknowledged from the work queue." })
      }).then(function (data) {
        say(data.message);
        renderPage();
      }).catch(function (error) {
        say(error.message, true);
        ackButton.disabled = false;
        ackButton.textContent = "Acknowledge";
      });
      return;
    }
    if (e.target.closest("[data-refresh]")) renderPage();
    if (e.target.closest("[data-notifications]")) notifications().catch(function (err) { say(err.message, true); });
  });
  function renderPage() { content.innerHTML = "<p>Loading live complaint data…</p>"; var p = isDetail ? loadDetail() : isReport ? loadReports() : isAssign ? loadAssignPage() : isList ? loadList() : loadDashboard(); p.catch(function (err) { content.innerHTML = '<div class="officer-empty">' + esc(err.message) + '</div>'; }); }
  renderPage();
})();
