/* JWT backed session and role guard shared by department portals. */
(function () {
  "use strict";
  var KEY = "uppcl_officer_session";
  var localDevelopment = window.location.protocol === "file:" ||
    (["localhost", "127.0.0.1"].includes(window.location.hostname) && window.location.port && window.location.port !== "3000");
  var BASE = String(window.UPPCL_API_BASE || (localDevelopment ? "http://localhost:3000" : "")).replace(/\/+$/, "");
  var ROLES = {
    JE: { label: "Junior Engineer", home: "../officer-portal/index.html", folder: "officer-portal", api: "je" },
    SDO: { label: "Sub Divisional Officer", home: "../upper-officer-portal/index.html", folder: "upper-officer-portal", api: "sdo" },
    EE: { label: "Executive Engineer (XEN)", home: "../xen/xen-dashboard.html", folder: "xen", api: "xen" },
    ADMIN: { label: "Administrator", home: "../admin-portal/index.html", folder: "admin-portal", api: "admin" }
  };
  function roleKey(role) { return role === "xen" ? "EE" : String(role || "").toUpperCase(); }
  function session() {
    try {
      var value = JSON.parse(localStorage.getItem(KEY));
      if (value && value.token && value.exp > Date.now() && value.user) return value;
    } catch (_) {}
    return null;
  }
  function logout() { try { localStorage.removeItem(KEY); } catch (_) {} }
  var CITIZEN_TOKEN_KEY = "uppcl_token";
  var CITIZEN_USER_KEY = "uppcl_user";
  var CITIZEN_LEGACY_KEY = "uppcl_citizen_session";
  function citizenSession() {
    try {
      var token = localStorage.getItem(CITIZEN_TOKEN_KEY);
      var userText = localStorage.getItem(CITIZEN_USER_KEY);
      var legacyText = localStorage.getItem(CITIZEN_LEGACY_KEY) || sessionStorage.getItem(CITIZEN_LEGACY_KEY);
      var legacy = legacyText ? JSON.parse(legacyText) : null;
      token = token || (legacy && legacy.token) || null;
      userText = userText || (legacy && legacy.user ? JSON.stringify(legacy.user) : null);
      if (!token || !userText) return null;
      var user = typeof userText === "string" ? JSON.parse(userText) : userText;
      localStorage.setItem(CITIZEN_TOKEN_KEY, token);
      localStorage.setItem(CITIZEN_USER_KEY, JSON.stringify(user));
      localStorage.setItem(CITIZEN_LEGACY_KEY, JSON.stringify({ token: token, user: user }));
      return { token: token, user: user };
    } catch (_) { return null; }
  }
  function saveCitizenSession(data) {
    if (!data || !data.token || !data.user || data.user.role !== "citizen") return null;
    var value = { token: data.token, user: data.user };
    localStorage.setItem(CITIZEN_TOKEN_KEY, data.token);
    localStorage.setItem(CITIZEN_USER_KEY, JSON.stringify(data.user));
    localStorage.setItem(CITIZEN_LEGACY_KEY, JSON.stringify(value));
    return value;
  }
  function clearCitizenSession() {
    localStorage.removeItem(CITIZEN_TOKEN_KEY);
    localStorage.removeItem(CITIZEN_USER_KEY);
    localStorage.removeItem(CITIZEN_LEGACY_KEY);
  }
  async function login(identifier, password) {
    var response = await fetch(BASE + "/api/auth/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: String(identifier || "").trim(), password: password })
    });
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok) throw new Error(data.message || "Could not sign in.");
    if (!ROLES[roleKey(data.user.role)]) throw new Error("This account does not have a department portal role.");
    var value = { token: data.token, user: data.user, name: data.user.full_name, role: roleKey(data.user.role), exp: Date.now() + 8 * 60 * 60 * 1000 };
    localStorage.setItem(KEY, JSON.stringify(value));
    return value;
  }
  function canOpen(value, required) { return !!value && (value.role === "ADMIN" || value.role === required); }
  function roleForPath(path) {
    var m = /^\.\.\/([a-z-]+)\/[A-Za-z0-9._-]+\.html(?:\?.*)?$/.exec(path || "");
    if (!m) return null;
    for (var key in ROLES) if (ROLES[key].folder === m[1]) return key;
    return null;
  }
  window.UPPCL_AUTH = {
    ROLES: ROLES,
    session: session,
    login: login,
    logout: logout,
    citizenSession: citizenSession,
    saveCitizenSession: saveCitizenSession,
    clearCitizenSession: clearCitizenSession,
    canOpen: canOpen,
    roleForPath: roleForPath,
    roleKey: roleKey,
    apiBase: BASE
  };
  var tag = document.currentScript, required = tag && tag.getAttribute("data-require");
  if (!required) return;
  var current = session();
  if (!canOpen(current, required)) {
    var parts = location.pathname.split("/"), file = parts.pop(), dir = parts.pop();
    document.documentElement.style.visibility = "hidden";
    location.replace("../frontend/login.html?need=" + encodeURIComponent(required) + "&next=" + encodeURIComponent("../" + dir + "/" + file));
    return;
  }
  document.addEventListener("DOMContentLoaded", function () {
    var name = document.querySelector(".officer-profile strong");
    if (name) name.textContent = "Welcome, " + current.user.full_name;
  });
})();
