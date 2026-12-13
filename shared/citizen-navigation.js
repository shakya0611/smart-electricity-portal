(function () {
  "use strict";
  var TOKEN_KEY = "uppcl_token";
  var USER_KEY = "uppcl_user";
  var LEGACY_KEY = "uppcl_citizen_session";

  function citizenSession() {
    try {
      var token = localStorage.getItem(TOKEN_KEY);
      var userText = localStorage.getItem(USER_KEY);
      var legacyText = localStorage.getItem(LEGACY_KEY) || sessionStorage.getItem(LEGACY_KEY);
      var legacy = legacyText ? JSON.parse(legacyText) : null;
      token = token || (legacy && legacy.token) || null;
      userText = userText || (legacy && legacy.user ? JSON.stringify(legacy.user) : null);
      if (!token || !userText) return null;
      var user = typeof userText === "string" ? JSON.parse(userText) : userText;
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      localStorage.setItem(LEGACY_KEY, JSON.stringify({ token: token, user: user }));
      return { token: token, user: user };
    } catch (error) {
      return null;
    }
  }

  var inComplaints = /\/frontend\/complaints\//.test(location.pathname);
  var frontendBase = inComplaints ? "../" : "";
  var complaintBase = inComplaints ? "./" : "complaints/";
  var citizen = citizenSession();

  function addCitizenAccountBar() {
    if (!citizen) return;
    var existing = document.querySelector(".citizen-topbar");
    var bar = existing || document.createElement("div");
    if (!existing) {
      bar.className = "citizen-topbar";
      var gov = document.querySelector(".gov-bar");
      if (gov && gov.nextSibling) document.body.insertBefore(bar, gov.nextSibling);
      else document.body.insertBefore(bar, document.body.firstChild);
    }
    var name = existing ? bar.querySelector("#dashboard-user") : null;
    if (!name) {
      name = document.createElement("span");
      name.id = "dashboard-user";
      bar.insertBefore(name, bar.firstChild);
    }
    name.textContent = "Signed in: " + (citizen.user.full_name || citizen.user.name || citizen.user.email);

    var dashboard = document.createElement("a");
    dashboard.href = frontendBase + "citizen-dashboard.html";
    dashboard.textContent = "Dashboard";
    var newComplaint = document.createElement("a");
    newComplaint.href = complaintBase + "complaints.html";
    newComplaint.textContent = "New Complaint";
    var track = document.createElement("a");
    track.href = complaintBase + "track-complaints.html";
    track.textContent = "Track Complaint";
    var notices = document.createElement("a");
    notices.href = frontendBase + "notices.html";
    notices.textContent = "Notices";
    var logout = existing ? bar.querySelector("#citizen-logout") : null;
    if (!logout) {
      logout = document.createElement("button");
      logout.type = "button";
      logout.className = "citizen-btn secondary";
    }
    logout.textContent = "Logout";
    logout.addEventListener("click", function () {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(LEGACY_KEY);
      try { sessionStorage.removeItem(LEGACY_KEY); } catch (error) {}
      location.href = frontendBase + "citizen-login.html";
    });
    bar.append(dashboard, newComplaint, track, notices);
    if (!existing) bar.append(logout);
  }

  addCitizenAccountBar();

  var nav = document.querySelector(".main-nav");
  var links = nav && nav.querySelector(".nav-inner");
  if (!nav || !links) return;
  var toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "citizen-menu-toggle";
  toggle.textContent = "☰  Menu";
  toggle.setAttribute("aria-label", "Open main navigation");
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", "citizen-main-navigation");
  links.id = "citizen-main-navigation";
  nav.insertBefore(toggle, links);
  toggle.addEventListener("click", function () {
    var open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close main navigation" : "Open main navigation");
  });
  links.addEventListener("click", function (event) {
    if (event.target.closest("a")) {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    }
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    }
  });
  window.addEventListener("resize", function () {
    if (window.innerWidth > 700) {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open main navigation");
    }
  });
})();
