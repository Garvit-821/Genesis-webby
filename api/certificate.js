/**
 * Vercel serverless certificate verification.
 * POST { event, email, phone } -> { ok: true, name } when the pair matches a participant.
 *
 * Participant tables live in api/_data/<event>.json and are generated from the
 * CSV by `npm run build:certificates` in frontend/.
 *
 * Privacy (audit D11): a wrong pair and a malformed pair get the same
 * answer, so the endpoint cannot be used to learn who attended. Attempts
 * are throttled per IP and per email (see LIMITS below).
 */

const crypto = require("crypto");
const { isConfigured, insertRow, countRows, hashIp } = require("./_lib/supabase");

// Explicit requires so Vercel bundles the data files with the function.
const EVENTS = {
  "hackers-occupied-pune": () => require("./_data/hackers-occupied-pune.json"),
};

const ALLOWED_ORIGINS = new Set(["https://www.genesishacks.com", "https://genesishacks.com"]);
const DEV_ORIGIN_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const NOT_VERIFIED = { ok: false, error: "not_verified", message: "We could not verify those details." };

function json(req, res, status, data) {
  res.statusCode = status;
  const origin = String((req.headers && req.headers.origin) || "");
  if (ALLOWED_ORIGINS.has(origin) || DEV_ORIGIN_RE.test(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept");
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(status === 204 ? "" : JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const body = req.body;
    if (body && typeof body === "object" && !Buffer.isBuffer(body)) {
      resolve(body);
      return;
    }
    if (typeof body === "string" || Buffer.isBuffer(body)) {
      try {
        resolve(body.length ? JSON.parse(String(body)) : {});
      } catch {
        reject(new Error("invalid_json"));
      }
      return;
    }
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1e4) reject(new Error("body_too_large"));
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("invalid_json"));
      }
    });
    req.on("error", reject);
  });
}

// Must stay in sync with frontend/scripts/build-certificate-data.mjs
const normEmail = (v) => String(v || "").trim().toLowerCase();
const normPhone = (v) => String(v || "").replace(/\D/g, "").slice(-10);
const keyFor = (email, phone) =>
  crypto.createHash("sha256").update(`${normEmail(email)}|${normPhone(phone)}`).digest("hex");

/*
 * Rate limiting (audit GEN-043): sliding windows per IP and per email address.
 *
 * In memory, per function instance. On Fluid Compute one instance serves many requests, so
 * this throttles real guessing well, but it is best effort: limits are not shared between
 * instances or regions and reset on a cold start. For a hard guarantee, move the counters to
 * a shared store (e.g. Upstash Redis from the Vercel Marketplace) or add a Vercel Firewall
 * rate-limit rule on /api/certificate.
 *
 * Every attempt counts, whether or not the email is registered, so being throttled reveals
 * nothing about who attended. Emails are keyed by hash, never stored in clear.
 */
const LIMITS = {
  ip: { windowMs: 10 * 60 * 1000, max: 15 },
  email: { windowMs: 60 * 60 * 1000, max: 6 },
};
const hits = { ip: new Map(), email: new Map() };

function limited(kind, key) {
  const { windowMs, max } = LIMITS[kind];
  const map = hits[kind];
  const now = Date.now();
  const recent = (map.get(key) || []).filter((t) => now - t < windowMs);
  recent.push(now);
  map.set(key, recent);
  if (map.size > 5000) {
    for (const [k, ts] of map) if (!ts.length || now - ts[ts.length - 1] >= windowMs) map.delete(k);
  }
  return recent.length > max;
}

/*
 * The same windows, shared by every instance through Supabase (public.certificate_lookups,
 * migration 20261210120100). Salted hashes only. When Supabase is not configured or does not
 * answer, this returns false and the in-memory limits above still apply, so a database hiccup
 * never blocks a real participant.
 */
const LOOKUPS = "certificate_lookups";

function hashEmail(email) {
  const salt = process.env.FORM_IP_SALT || "genesis-hacks-forms";
  return crypto.createHash("sha256").update(`${salt}:email:${email}`).digest("hex");
}

async function sharedLimited(event, ipHash, emailHash) {
  if (!isConfigured() || (!ipHash && !emailHash)) return false;
  const now = Date.now();
  const since = (ms) => `gte.${new Date(now - ms).toISOString()}`;
  const none = { ok: true, count: 0 };
  const [byIp, byEmail] = await Promise.all([
    ipHash ? countRows(LOOKUPS, { ip_hash: `eq.${ipHash}`, created_at: since(LIMITS.ip.windowMs) }) : none,
    emailHash ? countRows(LOOKUPS, { email_hash: `eq.${emailHash}`, created_at: since(LIMITS.email.windowMs) }) : none,
  ]);
  // Every attempt counts, allowed or not, so being throttled says nothing about who attended.
  await insertRow(LOOKUPS, { event, ip_hash: ipHash, email_hash: emailHash });
  return (byIp.ok && byIp.count >= LIMITS.ip.max) || (byEmail.ok && byEmail.count >= LIMITS.email.max);
}

const TOO_MANY = {
  ok: false,
  error: "too_many_attempts",
  message: "Too many attempts. Please try again later.",
};

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    json(req, res, 204, null);
    return;
  }

  if (req.method !== "POST") {
    json(req, res, 405, { ok: false, error: "method_not_allowed" });
    return;
  }

  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown")
    .split(",")[0]
    .trim();
  if (limited("ip", ip)) {
    json(req, res, 429, TOO_MANY);
    return;
  }

  let payload;
  try {
    payload = await readBody(req);
  } catch {
    json(req, res, 400, NOT_VERIFIED);
    return;
  }

  const loadEvent = EVENTS[String(payload.event || "")];
  if (!loadEvent) {
    json(req, res, 404, { ok: false, error: "unknown_event" });
    return;
  }

  const email = normEmail(payload.email);
  const phone = normPhone(payload.phone);
  if (email && limited("email", crypto.createHash("sha256").update(email).digest("hex"))) {
    json(req, res, 429, TOO_MANY);
    return;
  }
  if (await sharedLimited(String(payload.event), ip === "unknown" ? null : hashIp(ip), email ? hashEmail(email) : null)) {
    json(req, res, 429, TOO_MANY);
    return;
  }
  const wellFormed = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && phone.length === 10;
  const name = wellFormed ? loadEvent()[keyFor(email, phone)] : null;

  // Same status and body for "malformed" and "no match" (audit D11).
  if (!name) {
    json(req, res, 404, NOT_VERIFIED);
    return;
  }

  json(req, res, 200, { ok: true, name });
};
