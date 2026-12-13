async function analyzeComplaint(complaint, candidates) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const response = await fetch(`${process.env.AI_SERVICE_URL || "http://127.0.0.1:5000"}/v1/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ complaint, candidates }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`AI service returned ${response.status}`);
    const analysis = await response.json();
    if (analysis.priority && analysis.priority.label === "Critical") {
      analysis.priority.label = "High";
    }
    return analysis;
  } finally {
    clearTimeout(timer);
  }
}

async function predictComplaint(description) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetch(`${process.env.AI_SERVICE_URL || "http://127.0.0.1:5000"}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ description }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`AI service returned ${response.status}`);
    return response.json();
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { analyzeComplaint, predictComplaint };
