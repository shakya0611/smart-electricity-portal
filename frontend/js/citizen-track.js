(function () {
  "use strict";
  var A = window.CITIZEN_API;
  var $ = function (id) { return document.getElementById(id); };
  var message = $("track-message");
  var resultBox = $("track-result");
  var objectUrls = [];

  function showMessage(kind, text) {
    message.className = "complaint-message alert alert-" + kind;
    message.textContent = text; message.hidden = false;
  }
  function addDetail(parent, label, value) {
    var row = document.createElement("p");
    var title = document.createElement("strong"); title.textContent = label + ": ";
    row.append(title, document.createTextNode(value == null || value === "" ? "Not provided" : String(value)));
    parent.append(row);
  }
  function dateText(value) {
    if (!value) return "Not provided";
    var date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  }
  async function renderEvidence(item, target) {
    var session = A.session();
    var response = await fetch(A.baseUrl + item.url, { headers: { Authorization: "Bearer " + session.token } });
    if (!response.ok) return;
    var url = URL.createObjectURL(await response.blob()); objectUrls.push(url);
    var figure = document.createElement("figure"); figure.className = "tracked-evidence-item";
    var img = document.createElement("img"); img.src = url; img.alt = "Evidence uploaded for this complaint"; img.loading = "lazy";
    var caption = document.createElement("figcaption"); caption.textContent = item.original_name || "Complaint evidence";
    figure.append(img, caption); target.append(figure);
  }
  function render(data) {
    var c = data.complaint;
    resultBox.replaceChildren(); resultBox.hidden = false;
    var heading = document.createElement("div"); heading.className = "track-result-heading";
    var title = document.createElement("h2"); title.textContent = "Complaint " + c.public_id;
    var badge = document.createElement("span"); badge.className = "citizen-status"; badge.textContent = c.status;
    heading.append(title, badge); resultBox.append(heading);
    addDetail(resultBox, "Category", (c.complaint_type || "").replace(/_/g, " "));
    addDetail(resultBox, "Description", c.description);
    addDetail(resultBox, "Location", [c.address, c.district].filter(Boolean).join(", "));
    addDetail(resultBox, "Priority", c.priority);
    addDetail(resultBox, "Assigned officer", c.assigned_officer_name ? c.assigned_officer_name + (c.assigned_officer_role ? " · " + c.assigned_officer_role.toUpperCase() : "") : null);
    addDetail(resultBox, "Assigned on", dateText(c.assigned_at));
    addDetail(resultBox, "Acknowledged", dateText(c.acknowledged_at));
    if (c.acknowledgement_due_at && !c.acknowledged_at) addDetail(resultBox, "Acknowledgement target", "Within " + c.acknowledgement_sla_minutes + " minutes · due " + dateText(c.acknowledgement_due_at));
    addDetail(resultBox, "Estimated restoration", dateText(c.estimated_restoration_at));
    addDetail(resultBox, "Resolution", c.resolution_summary);
    addDetail(resultBox, "Resolved on", dateText(c.resolved_at));
    addDetail(resultBox, "Resolved by", c.resolving_officer_name ? c.resolving_officer_name + (c.resolving_officer_role ? " · " + c.resolving_officer_role.toUpperCase() : "") : null);
    addDetail(resultBox, "Submitted", dateText(c.created_at));

    var historyTitle = document.createElement("h3"); historyTitle.textContent = "Complaint history"; resultBox.append(historyTitle);
    var history = document.createElement("ol"); history.className = "complaint-history";
    (data.history || []).forEach(function (event) {
      var item = document.createElement("li");
      var status = event.event_type === "acknowledged" ? "Acknowledged" : (event.to_status ? event.to_status : event.event_type);
      var statusText = document.createElement("strong"); statusText.textContent = status;
      var actor = document.createElement("span"); actor.textContent = event.actor_name ? " · " + event.actor_name + (event.actor_role ? " (" + event.actor_role.toUpperCase() + ")" : "") : "";
      var remarks = document.createElement("p"); remarks.textContent = event.remarks || "";
      var date = document.createElement("small"); date.textContent = dateText(event.created_at);
      item.append(statusText, actor, remarks, date); history.append(item);
    });
    resultBox.append(history);

    if ((data.evidence || []).length) {
      var evidenceHeading = document.createElement("h3"); evidenceHeading.textContent = "Evidence"; resultBox.append(evidenceHeading);
      var evidenceList = document.createElement("div"); evidenceList.className = "tracked-evidence"; resultBox.append(evidenceList);
      Promise.all(data.evidence.map(function (evidence) { return renderEvidence(evidence, evidenceList); })).catch(function () {});
    }
  }

  document.addEventListener("DOMContentLoaded", async function () {
    var user = await A.requireCitizen("../citizen-login.html?next=complaints%2Ftrack-complaints.html");
    if (!user) return;
    $("track-form").addEventListener("submit", async function (event) {
      event.preventDefault(); message.hidden = true; resultBox.hidden = true;
      var id = $("complaint-id").value.trim();
      if (!id) { showMessage("error", "Enter a complaint ID to continue."); return; }
      var button = event.currentTarget.querySelector("button[type=submit]"); button.disabled = true; button.textContent = "Loading…";
      try { var data = await A.request("/api/complaints/track/" + encodeURIComponent(id)); render(data); }
      catch (error) { showMessage("error", error.message); }
      finally { button.disabled = false; button.textContent = "🔍 Track Complaint"; }
    });
    var id = new URLSearchParams(location.search).get("id");
    if (id) { $("complaint-id").value = id; $("track-form").requestSubmit(); }
    window.addEventListener("beforeunload", function () { objectUrls.forEach(URL.revokeObjectURL); });
  });
})();
