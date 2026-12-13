(function () {
  "use strict";

  var SESSION_KEY = "uppcl_citizen_session";
  var TOKEN_KEY = "uppcl_token";
  var USER_KEY = "uppcl_user";
  var localDevelopment = window.location.protocol === "file:" ||
    (["localhost", "127.0.0.1"].includes(window.location.hostname) && window.location.port && window.location.port !== "3000");
  var API_BASE = String(window.UPPCL_API_BASE || (localDevelopment ? "http://localhost:3000" : "")).replace(/\/+$/, "");

  function session() {
    try {
      var token = localStorage.getItem(TOKEN_KEY);
      var userText = localStorage.getItem(USER_KEY);
      var legacy = null;
      if (!token || !userText) {
        var legacyText = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
        if (legacyText) legacy = JSON.parse(legacyText);
        token = token || (legacy && legacy.token) || null;
        userText = userText || (legacy && legacy.user ? JSON.stringify(legacy.user) : null);
      }
      if (!token || !userText) return null;
      var user = typeof userText === "string" ? JSON.parse(userText) : userText;
      if (token !== localStorage.getItem(TOKEN_KEY)) localStorage.setItem(TOKEN_KEY, token);
      if (userText !== localStorage.getItem(USER_KEY)) localStorage.setItem(USER_KEY, JSON.stringify(user));
      if (legacy) localStorage.setItem(SESSION_KEY, JSON.stringify({ token: token, user: user }));
      return { token: token, user: user };
    }
    catch (error) { return null; }
  }

  function saveSession(data) {
    if (!data || !data.token || !data.user || data.user.role !== "citizen") {
      throw new Error("This sign-in is not a citizen account.");
    }
    var value = JSON.stringify({ token: data.token, user: data.user });
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    localStorage.setItem(SESSION_KEY, value);
    sessionStorage.setItem(SESSION_KEY, value);
    return data.user;
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  }

  async function request(route, options) {
    options = options || {};
    var headers = new Headers(options.headers || {});
    var token = options.anonymous ? null : (session() || {}).token;
    if (token) headers.set("Authorization", "Bearer " + token);
    if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    var response;
    try {
      response = await fetch(API_BASE + route, {
        method: options.method || "GET",
        headers: headers,
        body: options.body && !(options.body instanceof FormData) && headers.get("Content-Type") === "application/json"
          ? JSON.stringify(options.body) : options.body
      });
    } catch (error) {
      throw new Error("Could not reach the portal service. Check that the backend is running.");
    }
    var payload;
    var contentType = response.headers.get("content-type") || "";
    try { payload = contentType.indexOf("application/json") >= 0 ? await response.json() : await response.text(); }
    catch (error) { payload = {}; }
    if (!response.ok) {
      var message = payload && payload.message ? payload.message : "The request could not be completed.";
      var invalidExpired = /invalid|expired|unauthorized|authentication required|session|unavailable|inactive/i.test(message);
      if (response.status === 401 && !options.anonymous && invalidExpired) clearSession();
      var failure = new Error(message);
      failure.status = response.status;
      throw failure;
    }
    return payload;
  }

  async function requireCitizen(loginHref) {
    var current = session();
    if (!current || !current.token) {
      window.location.href = loginHref || "citizen-login.html";
      return null;
    }
    try {
      var response = await request("/api/auth/profile");
      if (!response.user || response.user.role !== "citizen") throw new Error("A citizen account is required.");
      current.user = response.user;
      var value = JSON.stringify(current);
      localStorage.setItem(TOKEN_KEY, current.token);
      localStorage.setItem(USER_KEY, JSON.stringify(response.user));
      localStorage.setItem(SESSION_KEY, value);
      sessionStorage.setItem(SESSION_KEY, value);
      return response.user;
    } catch (error) {
      if (error && error.status === 401) {
        window.location.href = loginHref || "citizen-login.html";
        return null;
      }
      return current.user;
    }
  }

  window.CITIZEN_API = {
    baseUrl: API_BASE,
    session: session,
    saveSession: saveSession,
    clearSession: clearSession,
    request: request,
    requireCitizen: requireCitizen
  };
})();
