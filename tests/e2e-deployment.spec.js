const { test, expect } = require("@playwright/test");

const PORTAL_URL = process.env.PORTAL_URL || "http://127.0.0.1:8000";
const API_URL = process.env.API_URL || "http://localhost:3000";
const AI_URL = process.env.AI_URL || "http://127.0.0.1:5000";

const credentials = {
  citizen: { email: "citizen@uppcl-demo.in", password: "Password@123" },
  je: { email: "je.sarsol@uppcl.in", password: "Password@123" },
  sdo: { email: "sdo@uppcl.in", password: "Password@123" },
  xen: { email: "xen@uppcl.in", password: "Password@123" },
  admin: { email: "admin@uppcl.in", password: "Password@123" }
};

const complaintDescription = "Live high-tension cable sparking near Sarsol main road";
const noticeTitle = `Scheduled Feeder Maintenance - Sarsol Aligarh ${Date.now()}`;
const noticeBody = "Scheduled maintenance will be carried out on the Sarsol feeder in Aligarh.";

let complaintId;
let complaintStatus = "Submitted";
let complaintExplanation;

test.describe.configure({ mode: "serial" });

async function loginCitizen(page, account = credentials.citizen) {
  await page.addInitScript((apiUrl) => { window.UPPCL_API_BASE = apiUrl; }, API_URL);
  await page.goto(`${PORTAL_URL}/frontend/citizen-login.html`);
  await page.locator("#email").fill(account.email);
  await page.locator("#password").fill(account.password);
  await Promise.all([
    page.waitForURL(/frontend\/citizen-dashboard\.html$/),
    page.locator("#citizen-login-form button[type=submit]").click()
  ]);
}

async function loginOfficer(page, account, homePath) {
  await page.addInitScript((apiUrl) => { window.UPPCL_API_BASE = apiUrl; }, API_URL);
  await page.goto(`${PORTAL_URL}/frontend/login.html`);
  await page.locator("#empid").fill(account.email);
  await page.locator("#pwd").fill(account.password);
  await Promise.all([
    page.waitForURL(new RegExp(homePath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$")),
    page.locator("#login-form button[type=submit]").click()
  ]);
}

async function apiLogin(request, account) {
  const response = await request.post(`${API_URL}/api/auth/login`, {
    data: { identifier: account.email, password: account.password }
  });
  expect(response.ok(), `Login failed for ${account.email}: ${await response.text()}`).toBeTruthy();
  return response.json();
}

async function authenticatedApi(request, token, path, options = {}) {
  const response = await request.fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`
    }
  });
  expect(response.ok(), `${options.method || "GET"} ${path} failed: ${await response.text()}`).toBeTruthy();
  return response.json();
}

async function visibleNoticeTitles(page, token) {
  return page.evaluate(async ({ apiUrl, token }) => {
    const response = await fetch(`${apiUrl}/api/notices`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!response.ok) throw new Error(`Notice API returned ${response.status}`);
    const data = await response.json();
    return (data.notices || []).map((notice) => notice.title);
  }, { apiUrl: API_URL, token });
}

test("backend and AI services are healthy", async ({ request }) => {
  const backendResponse = await request.get(`${API_URL}/api/health`);
  expect(backendResponse.ok()).toBeTruthy();
  expect(await backendResponse.json()).toMatchObject({ status: "ok" });

  const aiResponse = await request.get(`${AI_URL}/health`);
  expect(aiResponse.ok()).toBeTruthy();
  expect(await aiResponse.json()).toMatchObject({ status: "ok" });
});

test("citizen registers and tracks a high-priority complaint", async ({ page, request }) => {
  await loginCitizen(page);
  await page.goto(`${PORTAL_URL}/frontend/complaints/complaints.html`);

  await expect(page.locator("#new-complaint-form")).toBeVisible();
  await page.locator("#category").selectOption({ label: "Wire Damage" });
  await page.locator("#district").selectOption({ label: "Aligarh" });
  await expect(page.locator("#division option", { hasText: "EDD-I Aligarh" })).toHaveCount(1);
  await page.locator("#division").selectOption({ label: "EDD-I Aligarh" });
  await expect(page.locator("#subdivision option", { hasText: "Sarsol" })).toHaveCount(1);
  await page.locator("#subdivision").selectOption({ label: "Sarsol" });
  await page.locator("#address").fill("Sarsol main road, Aligarh");
  await page.locator("#description").fill(complaintDescription);

  const aiResponsePromise = page.waitForResponse(
    (response) => response.url() === `${AI_URL.replace("127.0.0.1", "localhost")}/predict`
      && response.request().method() === "POST"
  );
  const submissionResponsePromise = page.waitForResponse(
    (response) => response.url() === `${API_URL}/api/complaints` && response.request().method() === "POST"
  );
  await page.locator("#new-complaint-form button[type=submit]").click();
  const aiResponse = await aiResponsePromise;
  expect(aiResponse.ok()).toBeTruthy();
  expect((await aiResponse.json()).priority).toBe("High");
  const submissionResponse = await submissionResponsePromise;
  expect(submissionResponse.ok()).toBeTruthy();
  const submission = await submissionResponse.json();

  complaintId = submission.public_id;
  complaintExplanation = submission.complaint.ai_explanation;
  expect(complaintId).toMatch(/^CMP-[A-Z]{3}-\d{7}$/);
  expect(submission.complaint.priority).toBe("High");
  const citizenSession = await apiLogin(request, credentials.citizen);
  const storedComplaint = await authenticatedApi(request, citizenSession.token, `/api/complaints/${complaintId}`);
  expect(storedComplaint.complaint.priority).toBe("High");

  const confirmation = page.locator("#complaint-message");
  await expect(confirmation).toContainText(`Complaint submitted. Your complaint ID is ${complaintId}.`);
  await expect(confirmation).toContainText(`${submission.complaint.priority} priority`);
  if (submission.ai_analysis.duplicate.is_duplicate) {
    await expect(confirmation).toContainText("Similar active complaints were found");
  } else {
    await expect(confirmation).not.toContainText("Similar active complaints were found");
  }

  await page.goto(`${PORTAL_URL}/frontend/complaints/track-complaints.html?id=${encodeURIComponent(complaintId)}`);
  await expect(page.locator("#track-result")).toBeVisible();
  await expect(page.locator("#track-result h2")).toHaveText(`Complaint ${complaintId}`);
  await expect(page.locator("#track-result")).toContainText("Submitted");
  await expect(page.locator("#track-result")).toContainText("Live high-tension cable sparking near Sarsol main road");
  await expect(page.locator("#track-result")).toContainText(submission.complaint.priority);
  await expect(page.locator("#track-result h3")).toContainText("Complaint history");
  await expect(page.locator("#track-result .complaint-history")).toHaveCount(1);
});

test("JE updates and escalates the complaint; SDO and XEN can see it", async ({ page, request }) => {
  expect(complaintId).toBeTruthy();

  const adminSession = await apiLogin(request, credentials.admin);
  const officers = await authenticatedApi(request, adminSession.token, "/api/admin/officers");
  const je = officers.officers.find((officer) => officer.email === credentials.je.email);
  expect(je).toBeTruthy();

  await authenticatedApi(request, adminSession.token, `/api/complaints/${complaintId}/assign`, {
    method: "POST",
    data: { officer_id: je.id, remarks: "Deployment E2E workflow assignment" }
  });

  await loginOfficer(page, credentials.je, "/officer-portal/index.html");
  await page.goto(`${PORTAL_URL}/officer-portal/complaints.html`);
  await expect(page.locator("#queue-table")).toContainText(complaintId);
  await page.goto(`${PORTAL_URL}/officer-portal/complaint-details.html?id=${encodeURIComponent(complaintId)}`);
  await expect(page.locator("#officer-work-content")).toContainText(complaintId);
  await expect(page.locator("#officer-work-content")).toContainText("Operational priority: High");
  await expect(page.locator("#officer-work-content")).toContainText("AI triage assessment");
  await expect(page.locator("#officer-work-content")).toContainText(complaintExplanation);
  await expect(page.locator("#status-form")).toBeVisible();
  await expect(page.locator("#escalate-form")).toBeVisible();
  const jeSession = await apiLogin(request, credentials.je);
  const inProgress = await authenticatedApi(request, jeSession.token, `/api/complaints/${complaintId}/status`, {
    method: "PATCH",
    data: {
      status: "In Progress",
      remarks: "Field investigation started for the sparking cable."
    }
  });
  expect(inProgress.status).toBe("In Progress");
  complaintStatus = "In Progress";

  const escalated = await authenticatedApi(request, jeSession.token, `/api/complaints/${complaintId}/status`, {
    method: "PATCH",
    data: {
      status: "Escalated",
      remarks: "Escalated to the SDO for higher-level review."
    }
  });
  expect(escalated.status).toBe("Escalated");
  complaintStatus = "Escalated";

  const sdo = officers.officers.find((officer) => officer.email === credentials.sdo.email);
  const xen = officers.officers.find((officer) => officer.email === credentials.xen.email);
  expect(sdo).toBeTruthy();
  expect(xen).toBeTruthy();

  await authenticatedApi(request, adminSession.token, `/api/complaints/${complaintId}/assign`, {
    method: "POST",
    data: { officer_id: sdo.id, remarks: "JE escalation routed to SDO" }
  });
  complaintStatus = "Assigned";

  await loginOfficer(page, credentials.sdo, "/upper-officer-portal/index.html");
  await page.goto(`${PORTAL_URL}/upper-officer-portal/complaints.html`);
  await expect(page.locator("#queue-table")).toContainText(complaintId);
  await expect(page.locator("#queue-table")).toContainText(complaintStatus);

  await authenticatedApi(request, adminSession.token, `/api/complaints/${complaintId}/assign`, {
    method: "POST",
    data: { officer_id: xen.id, remarks: "JE escalation routed to XEN" }
  });

  await loginOfficer(page, credentials.xen, "/xen/xen-dashboard.html");
  await page.goto(`${PORTAL_URL}/xen/xen-complaints.html`);
  await expect(page.locator("#queue-table")).toContainText(complaintId);
  await expect(page.locator("#queue-table")).toContainText(complaintStatus);
});

test("admin publishes a notice visible to citizen and officer portals", async ({ page, request }) => {
  await loginOfficer(page, credentials.admin, "/admin-portal/index.html");
  await page.goto(`${PORTAL_URL}/admin-portal/notices.html`);
  await expect(page.locator("#admin-notice-form")).toBeVisible();

  await page.locator("#admin-notice-form input[name=title]").fill(noticeTitle);
  await page.locator("#admin-notice-form select[name=category]").selectOption("shutdown");
  await page.locator("#admin-notice-form select[name=audience]").selectOption("public");
  await page.locator("#admin-notice-form select[name=target_scope]").selectOption("subdivision");
  const subdivisionOption = page.locator('#admin-notice-form select[name=target_subdivision_id] option', {
    hasText: "Sarsol"
  });
  await subdivisionOption.waitFor({ state: "attached" });
  await page.locator("#admin-notice-form select[name=target_subdivision_id]").selectOption(
    await subdivisionOption.getAttribute("value")
  );
  await page.locator("#admin-notice-form textarea[name=body]").fill(noticeBody);

  page.once("dialog", (dialog) => dialog.accept());
  await page.locator('#admin-notice-form button[type=submit][value="Published"]').click();
  await expect(page.locator(".admin-api-table")).toContainText(noticeTitle);
  await expect(page.locator(".admin-api-table")).toContainText("Published");

  await loginCitizen(page);
  await page.goto(`${PORTAL_URL}/frontend/notices.html`);
  await expect(page.locator(".api-notice-card")).toContainText([noticeTitle]);

  const citizenSession = await apiLogin(request, credentials.citizen);
  const citizenNoticeTitles = await visibleNoticeTitles(page, citizenSession.token);
  expect(citizenNoticeTitles).toContain(noticeTitle);

  const officerAccounts = [credentials.je, credentials.sdo, credentials.xen];
  for (const account of officerAccounts) {
    const session = await apiLogin(request, account);
    await page.goto(`${PORTAL_URL}/officer-portal/notices.html`);
    await expect(page.locator("main")).toBeVisible();
    expect(await visibleNoticeTitles(page, session.token)).toContain(noticeTitle);
  }

  expect(citizenSession.user.role).toBe("citizen");
});
