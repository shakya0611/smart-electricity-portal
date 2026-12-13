(function () {
  "use strict";
  var A = window.CITIZEN_API;
  var $ = function (id) { return document.getElementById(id); };

  function formatDate(value) {
    if (!value) return "Not provided";
    var date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  }
  function message(el, type, text) { el.className = "alert alert-" + type + " citizen-message"; el.textContent = text; el.hidden = false; }
  function setText(el, value) { el.textContent = value == null || value === "" ? "—" : String(value); }
  function renderComplaints(data) {
    var list = $("complaint-list");
    list.replaceChildren();
    if (!data.length) {
      list.innerHTML = '<div class="citizen-empty">You have not submitted a complaint yet. <a href="complaints/complaints.html#complaint-form">Report an electricity problem</a>.</div>';
      return;
    }
    data.forEach(function (complaint) {
      var card = document.createElement("article"); card.className = "citizen-complaint";
      var details = document.createElement("div");
      var title = document.createElement("h3"); title.textContent = complaint.public_id || ("Complaint #" + complaint.id);
      var category = document.createElement("p"); category.textContent = (complaint.complaint_type || "Complaint").replace(/_/g, " ");
      var location = document.createElement("p"); location.textContent = [complaint.address, complaint.district].filter(Boolean).join(" · ") || "Location not provided";
      var update = document.createElement("p"); update.textContent = "Submitted " + formatDate(complaint.created_at) + (complaint.estimated_restoration_at ? " · Estimated restoration " + formatDate(complaint.estimated_restoration_at) : "");
      details.append(title, category, location, update);
      var actions = document.createElement("div"); actions.className = "citizen-actions";
      var badge = document.createElement("span"); badge.className = "citizen-status"; badge.textContent = complaint.status || "Submitted";
      var link = document.createElement("a"); link.className = "citizen-btn secondary"; link.href = "complaints/track-complaints.html?id=" + encodeURIComponent(complaint.public_id || complaint.id); link.textContent = "View updates";
      actions.append(badge, link); card.append(details, actions); list.append(card);
    });
  }
  function renderNotifications(data) {
    var list = $("notification-list"); list.replaceChildren();
    if (!data.length) { list.innerHTML = '<div class="citizen-empty">You have no notifications.</div>'; return; }
    data.forEach(function (notification) {
      var item = document.createElement("article"); item.className = "citizen-notification" + (notification.read_at ? "" : " unread");
      var title = document.createElement("strong"); title.textContent = notification.title;
      var text = document.createElement("p"); text.textContent = notification.message;
      var date = document.createElement("small"); date.textContent = formatDate(notification.created_at);
      item.append(title, text, date);
      if (!notification.read_at) {
        var button = document.createElement("button"); button.type = "button"; button.className = "citizen-btn secondary"; button.textContent = "Mark read";
        button.addEventListener("click", async function () { try { await A.request("/api/notifications/" + notification.id + "/read", { method: "PATCH" }); await loadNotifications(); } catch (error) { message($("dashboard-message"), "error", error.message); } });
        item.append(button);
      }
      list.append(item);
    });
  }
  async function loadNotifications() {
    var result = await A.request("/api/notifications");
    renderNotifications(result.notifications || []);
  }
  async function loadDashboard() {
    var complaints = [];
    try {
      var complaintResult = await A.request("/api/complaints");
      complaints = complaintResult.complaints || [];
      setText($("stat-total"), complaints.length);
      setText($("stat-open"), complaints.filter(function (c) { return !["Resolved", "Rejected"].includes(c.status); }).length);
      setText($("stat-progress"), complaints.filter(function (c) { return ["Under Investigation", "In Progress"].includes(c.status); }).length);
      setText($("stat-resolved"), complaints.filter(function (c) { return c.status === "Resolved"; }).length);
      renderComplaints(complaints);
    } catch (error) {
      renderComplaints([]);
      message($("dashboard-message"), "error", error.message);
    }
    try {
      var notificationResult = await A.request("/api/notifications");
      renderNotifications(notificationResult.notifications || []);
    } catch (error) {
      renderNotifications([]);
    }
  }

  document.addEventListener("DOMContentLoaded", async function () {
    var loginHref = "citizen-login.html?next=citizen-dashboard.html";
    var user = await A.requireCitizen(loginHref);
    if (!user) return;
    $("dashboard-user").textContent = user.full_name;
    $("welcome-title").textContent = "Welcome, " + user.full_name;
    $("profile-name").value = user.full_name || "";
    $("profile-email").value = user.email || "";
    $("profile-phone").value = user.phone || "";
    if (new URLSearchParams(location.search).get("welcome")) message($("dashboard-message"), "ok", "Your citizen account is ready.");

    var logoutButton = $("citizen-logout");
    if (logoutButton) logoutButton.addEventListener("click", function () { A.clearSession(); window.location.href = "citizen-login.html"; });
    $("mark-all-read").addEventListener("click", async function () {
      try { await A.request("/api/notifications/read-all", { method: "PATCH" }); await loadNotifications(); }
      catch (error) { message($("dashboard-message"), "error", error.message); }
    });
    $("profile-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      var button = event.currentTarget.querySelector("button[type=submit]"); button.disabled = true;
      try {
        var result = await A.request("/api/auth/profile", { method: "PATCH", body: { full_name: $("profile-name").value.trim(), email: $("profile-email").value.trim(), phone: $("profile-phone").value.trim() } });
        var stored = A.session(); stored.user = result.user;
        var value = JSON.stringify(stored);
        localStorage.setItem("uppcl_token", stored.token);
        localStorage.setItem("uppcl_user", JSON.stringify(stored.user));
        localStorage.setItem("uppcl_citizen_session", value);
        sessionStorage.setItem("uppcl_citizen_session", value);
        $("dashboard-user").textContent = result.user.full_name; $("welcome-title").textContent = "Welcome, " + result.user.full_name;
        message($("profile-message"), "ok", "Profile updated.");
      } catch (error) { message($("profile-message"), "error", error.message); }
      finally { button.disabled = false; }
    });
    $("password-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      var button = event.currentTarget.querySelector("button[type=submit]"); button.disabled = true;
      try {
        await A.request("/api/auth/password", { method: "PATCH", body: { current_password: $("current-password").value, new_password: $("new-password").value } });
        A.clearSession(); window.location.href = "citizen-login.html?passwordChanged=1";
      } catch (error) { message($("password-message"), "error", error.message); button.disabled = false; }
    });
    try { await loadDashboard(); }
    catch (error) { message($("dashboard-message"), "error", error.message); }
  });
})();
