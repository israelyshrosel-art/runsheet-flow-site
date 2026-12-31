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
const DEFAULT_ALLOWED_ORIGINS = ["https://runsheet-flow-site.pages.dev"];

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

function parseOrigin(raw) {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:") return parsed.origin;
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return parsed.origin;
    }
    return null;
  } catch {
    return null;
  }
}

function isAllowedOrigin(request, env) {
  const originHeader = request.headers.get("Origin");
  const refererHeader = request.headers.get("Referer");

  // Direct non-browser clients (e.g. curl smoke tests) omit both headers.
  if (!originHeader && !refererHeader) {
    return true;
  }

  const origin = originHeader ? parseOrigin(originHeader) : null;
  const refererOrigin = refererHeader ? parseOrigin(refererHeader) : null;

  if (originHeader && !origin) return false;
  if (refererHeader && !refererOrigin) return false;
  if (origin && refererOrigin && origin !== refererOrigin) return false;

  const candidate = origin || refererOrigin;
  if (!candidate) return false;

  const requestOrigin = parseOrigin(request.url);
  const allowed = new Set(DEFAULT_ALLOWED_ORIGINS);
  if (requestOrigin) allowed.add(requestOrigin);

  const extra = [env?.ALLOWED_ORIGINS, env?.ALLOWED_ORIGIN]
    .filter((v) => typeof v === "string")
    .flatMap((v) => v.split(","));
  for (const item of extra) {
    const parsed = parseOrigin(item.trim());
    if (parsed) allowed.add(parsed);
  }

  if (allowed.has(candidate)) return true;

  // Allow Cloudflare Pages preview deployments for this project.
  try {
    const host = new URL(candidate).hostname.toLowerCase();
    if (host.endsWith(".runsheet-flow-site.pages.dev")) return true;
  } catch {
    return false;
  }

  return false;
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

  if (!isAllowedOrigin(request, env)) {
    return jsonResponse(
      { ok: false, code: "ORIGIN_FORBIDDEN", error: "Origin is not allowed." },
      403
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
    console.error("Lead proxy error: MAKE_WEBHOOK_URL is missing or invalid.");
    return jsonResponse(
      {
        ok: false,
        code: "WEBHOOK_NOT_CONFIGURED",
        error: "Lead intake service is not configured.",
      },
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
      let snippet = "";
      try {
        snippet = (await upstream.text()).slice(0, 300);
      } catch {
        snippet = "";
      }
      console.error(
        `Lead proxy error: Make webhook returned HTTP ${upstream.status}`,
        snippet
      );
      return jsonResponse(
        {
          ok: false,
          code: "UPSTREAM_ERROR",
          upstreamStatus: upstream.status,
          error: "Could not deliver your inquiry right now. Please try again.",
        },
        502
      );
    }

    return jsonResponse({ ok: true }, 200);
  } catch (err) {
    if (err && err.name === "AbortError") {
      console.error("Lead proxy error: Make webhook request timed out.");
      return jsonResponse(
        {
          ok: false,
          code: "UPSTREAM_TIMEOUT",
          error: "Request timed out. Please try again.",
        },
        504
      );
    }
    console.error(
      "Lead proxy error: Make webhook fetch failed:",
      err instanceof Error ? err.message : String(err)
    );
    return jsonResponse(
      {
        ok: false,
        code: "UPSTREAM_ERROR",
        error: "Could not deliver your inquiry right now. Please try again.",
      },
      502
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
