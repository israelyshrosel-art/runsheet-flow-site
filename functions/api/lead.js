const MAX_BODY_BYTES = 16 * 1024;
const UPSTREAM_TIMEOUT_MS = 10_000;

const LIMITS = {
  name: 120,
  business: 160,
  email: 254,
  service: 100,
  notes: 2000,
};

const ALLOWED_SERVICES = new Set([
  "AI Voice Receptionist",
  "Calendar Booking & Tech Dispatch",
  "CRM & Lead Follow-up",
  "Workflow Automation",
  "Website Build",
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function cleanString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function isValidWebhookUrl(raw) {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method !== "POST") {
    return jsonResponse(
      { ok: false, error: "Method not allowed. Use POST." },
      405,
      { Allow: "POST" }
    );
  }

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonResponse(
      { ok: false, error: "Content-Type must be application/json." },
      415
    );
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return jsonResponse(
      { ok: false, error: "Request body is too large." },
      413
    );
  }

  let body;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON payload." }, 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonResponse({ ok: false, error: "Invalid payload format." }, 400);
  }

  // Honeypot check (pair with an .hp-field input named "website" in index.html)
  const honeypot = cleanString(body.website);
  if (honeypot) {
    return jsonResponse({ ok: true }, 200);
  }

  const name = cleanString(body.name);
  const business = cleanString(body.business);
  const email = cleanString(body.email);
  const service = cleanString(body.service);
  const notes = cleanString(body.notes);

  if (!name) {
    return jsonResponse({ ok: false, error: "Please enter your name." }, 400);
  }
  if (name.length > LIMITS.name) {
    return jsonResponse(
      { ok: false, error: `Name must be ${LIMITS.name} characters or fewer.` },
      400
    );
  }

  if (!business) {
    return jsonResponse(
      { ok: false, error: "Please enter your business name." },
      400
    );
  }
  if (business.length > LIMITS.business) {
    return jsonResponse(
      {
        ok: false,
        error: `Business name must be ${LIMITS.business} characters or fewer.`,
      },
      400
    );
  }

  if (!email || email.length > LIMITS.email || !EMAIL_RE.test(email)) {
    return jsonResponse(
      { ok: false, error: "Please enter a valid work email address." },
      400
    );
  }

  if (!service || service.length > LIMITS.service || !ALLOWED_SERVICES.has(service)) {
    return jsonResponse(
      { ok: false, error: "Please select a valid workflow option." },
      400
    );
  }

  if (notes.length > LIMITS.notes) {
    return jsonResponse(
      {
        ok: false,
        error: `Notes must be ${LIMITS.notes} characters or fewer.`,
      },
      400
    );
  }

  const webhookUrl = cleanString(env?.MAKE_WEBHOOK_URL);
  if (!isValidWebhookUrl(webhookUrl)) {
    return jsonResponse(
      { ok: false, error: "Lead intake service is not configured." },
      500
    );
  }

  const outboundPayload = {
    name,
    business,
    email,
    service,
    notes,
    source: "Runsheet Flow website",
    submittedAt: new Date().toISOString(),
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const upstream = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(outboundPayload),
      signal: controller.signal,
    });

    if (!upstream.ok) {
      return jsonResponse(
        { ok: false, error: "Could not deliver your inquiry right now. Please try again." },
        502
      );
    }

    return jsonResponse({ ok: true }, 200);
  } catch (err) {
    if (err && err.name === "AbortError") {
      return jsonResponse(
        { ok: false, error: "Request timed out. Please try again." },
        504
      );
    }
    return jsonResponse(
      { ok: false, error: "Could not deliver your inquiry right now. Please try again." },
      502
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
