// The site's API surface, served by the Worker (worker.mjs) before static
// assets. Written to .shipsite/plan/backend-contract.md; the session table and
// cookie follow owner-accounts.md, which is what QA exercises: it signs a test
// buyer in by inserting a row into shipsite_sessions (token_hash = SHA-256
// hex of the shipsite_session cookie's token, expires_at an ISO time) and
// setting that cookie, then reads GET /api/auth/me.
//
// - Probe-safe routes: /api/auth/config and /api/auth/me always answer 200
//   JSON with no session.
// - Sign-in is Google only, configured by GOOGLE_CLIENT_ID +
//   GOOGLE_CLIENT_SECRET on the Worker. Without them every auth route answers
//   its not-configured state (409 to scripts, a redirect back to the page for
//   a browser) and the chrome shows a disabled "Sign-in coming soon" control;
//   the routes turn on by themselves once the keys are on the Worker.
// - Payments: no PAYMENT_* keys are on the Workers and the pricing contract
//   has publicSalesAllowed=false, so /api/pay/checkout, /api/pay/return and
//   /api/pay/portal answer 503 payments_not_connected and no page renders a
//   buy control. The Stripe paths run only when a real key exists on the
//   Worker; /api/pay/plan always reports the pricing contract's tiers.
// - /api/_site/events accepts the measurement kit's POST (visit, task_start,
//   task_complete, export, ...) and stores each event in D1, table
//   shipsite_events (id "evt_" + 16 hex chars). No identifiers beyond the
//   session id the kit already sends; rate-limited 120/hour per visitor.
// - Rate limits are in-Worker per isolate (approximate), per the contract.
//   Contact: 5/hour per visitor; QA's x-shipsite-qa-visit header names the
//   visit and gets its own bucket when present.

const MINUTE = 60_000;
const HOUR = 3_600_000;
const SESSION_COOKIE = "shipsite_session";
const HINT_COOKIE = "shipsite_session_hint";
const STATE_COOKIE = "ss_oauth_state";
const RETURN_COOKIE = "ss_return_to";
const SESSION_TTL_MS = 14 * 24 * 3_600_000;
const PASS_TIER = "ad-free-pass";
const PASS_PRICE_USD = 1;
const PASS_DAYS = 365;

// The pricing contract's tiers, as /api/pay/plan reports them: the same
// numbers and entitlements the pages show, the paid tier different from free.
const PLANS = [
  {
    id: "free",
    name: "Free",
    price_usd: 0,
    billing_period: "none",
    purchase_type: "free",
    checkout: "disabled",
    entitlements: [
      "The full tap tempo BPM calculator on every page",
      "Live readout with sample count and confidence interval",
      "Any sound, no sign-up, no cap",
      "Display ads outside the tool area",
      "No saved history",
    ],
  },
  {
    id: PASS_TIER,
    name: "Ad-Free Pass",
    price_usd: PASS_PRICE_USD,
    billing_period: "year",
    purchase_type: "one_off",
    checkout: "enabled",
    entitlements: [
      "All ads removed on every page",
      "Tap history saved for 12 months",
      "CSV export of tap history",
      "Stats card with variance and a stability curve",
    ],
  },
];

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function clientIp(request) {
  return (
    request.headers.get("CF-Connecting-IP") ??
    (request.headers.get("X-Forwarded-For") ?? "").split(",")[0]?.trim() ??
    "unknown"
  );
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// -- in-Worker rate limiting (per isolate) ---------------------------------
const buckets = new Map();
function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) return false;
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (v.every((t) => now - t >= windowMs)) buckets.delete(k);
  }
  return true;
}

// -- cookies and sessions ---------------------------------------------------
function cookieValue(cookieHeader, name) {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
}

function sessionCookie(token, expiresMs) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Expires=${new Date(expiresMs).toUTCString()}`;
}

function hintCookie(expiresMs) {
  return `${HINT_COOKIE}=1; Path=/; SameSite=Lax; Expires=${new Date(expiresMs).toUTCString()}`;
}

function clearedCookie(name) {
  return `${name}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

// QA signs sessions in with a plain token whose SHA-256 hex is token_hash, so
// the Worker stores the same pair on its own sign-ins.
function tokenFor() {
  return crypto.randomUUID().replace(/-/g, "");
}

async function readSession(request, env) {
  const token = cookieValue(request.headers.get("Cookie"), SESSION_COOKIE);
  if (!token || !env.DB) return null;
  const tokenHash = await sha256Hex(token);
  const nowMs = Date.now();
  const row = await env.DB.prepare(
    "SELECT id, token_hash, user_sub, user_email, name, picture, expires_at, expires_at_ms FROM shipsite_sessions WHERE token_hash = ?1 AND (expires_at_ms > ?2 OR (expires_at_ms IS NULL AND expires_at > ?3)) LIMIT 1"
  )
    .bind(tokenHash, nowMs, new Date(nowMs).toISOString())
    .first();
  if (!row) return null;
  return {
    id: row.id,
    sub: row.user_sub,
    email: row.user_email,
    name: row.name,
    picture: row.picture,
  };
}

async function activePass(env, email) {
  if (!env.DB || !email) return null;
  const row = await env.DB.prepare(
    "SELECT pass_expires_at FROM orders WHERE email = ?1 AND status = 'paid' AND pass_expires_at > ?2 ORDER BY pass_expires_at DESC LIMIT 1"
  )
    .bind(email, Date.now())
    .first();
  return row?.pass_expires_at ?? null;
}

// -- sign-in state ----------------------------------------------------------
function googleConfigured(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function paymentsConfigured(env) {
  return Boolean(paymentSecretKey(env));
}

function paymentSecretKey(env) {
  return env.PAYMENT_SECRET_KEY ?? env.STRIPE_SECRET_KEY ?? env.PAYMENT_API_KEY ?? null;
}

function paymentWebhookSecret(env) {
  return env.PAYMENT_WEBHOOK_SECRET ?? env.STRIPE_WEBHOOK_SECRET ?? null;
}

function modeOf(env) {
  const key = paymentSecretKey(env);
  if (!key) return "setup";
  return String(key).startsWith("sk_live") ? "live" : "test";
}

function decodeJwtPayload(idToken) {
  const part = String(idToken).split(".")[1];
  if (!part) throw new Error("malformed_id_token");
  const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

function safeReturnTo(value) {
  const raw = String(value ?? "/");
  return raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("://") ? raw : "/";
}

function wantsBrowser(request) {
  const mode = request.headers.get("Sec-Fetch-Mode");
  if (mode) return mode !== "cors";
  return (request.headers.get("Accept") ?? "").includes("text/html");
}

// -- auth routes ------------------------------------------------------------
async function handleAuth(request, env, path, url) {
  switch (path) {
    case "/api/auth/config": {
      if (!rateLimit(`config:${clientIp(request)}`, 60, MINUTE)) return json({ error: "rate_limited" }, 429);
      const ready = googleConfigured(env);
      return json({
        sign_in_ready: ready,
        ...(ready ? { one_tap_client_id: env.GOOGLE_CLIENT_ID } : {}),
      });
    }
    case "/api/auth/google/start": {
      if (!rateLimit(`gstart:${clientIp(request)}`, 10, MINUTE)) return json({ error: "rate_limited" }, 429);
      if (!googleConfigured(env)) {
        if (wantsBrowser(request)) {
          return new Response(null, { status: 302, headers: { Location: new URL("/?sign_in=google_auth_not_configured", url.origin).href } });
        }
        return json({ error: "google_auth_not_configured" }, 409);
      }
      const state = tokenFor();
      const returnTo = safeReturnTo(url.searchParams.get("returnTo"));
      const redirectUri = new URL("/api/auth/google/callback", url.origin).href;
      const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      authUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
      authUrl.searchParams.set("redirect_uri", redirectUri);
      authUrl.searchParams.set("response_type", "code");
      authUrl.searchParams.set("scope", "openid email profile");
      authUrl.searchParams.set("state", state);
      authUrl.searchParams.set("prompt", "select_account");
      const maxAge = 600;
      return new Response(null, {
        status: 302,
        headers: {
          Location: authUrl.href,
          "Set-Cookie": [
            `${STATE_COOKIE}=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`,
            `${RETURN_COOKIE}=${encodeURIComponent(returnTo)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`,
          ].join(", "),
        },
      });
    }
    case "/api/auth/google/callback": {
      if (!rateLimit(`gcb:${clientIp(request)}`, 10, MINUTE)) return json({ error: "rate_limited" }, 429);
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state");
      const cookieState = cookieValue(request.headers.get("Cookie"), STATE_COOKIE);
      const returnTo = safeReturnTo(cookieValue(request.headers.get("Cookie"), RETURN_COOKIE) ?? "/");
      if (!googleConfigured(env)) {
        if (wantsBrowser(request)) {
          return new Response(null, { status: 302, headers: { Location: new URL("/?sign_in=google_auth_not_configured", url.origin).href } });
        }
        return json({ error: "google_auth_not_configured" }, 409);
      }
      if (!code || !state || !cookieState || state !== cookieState) {
        if (wantsBrowser(request)) {
          return new Response(null, { status: 302, headers: { Location: new URL("/?sign_in=invalid_state", url.origin).href } });
        }
        return json({ error: "invalid_state" }, 400);
      }
      try {
        const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code,
            client_id: env.GOOGLE_CLIENT_ID,
            client_secret: env.GOOGLE_CLIENT_SECRET,
            redirect_uri: new URL("/api/auth/google/callback", url.origin).href,
            grant_type: "authorization_code",
          }),
        });
        if (!tokenResponse.ok) throw new Error("token_exchange_failed");
        const tokens = await tokenResponse.json();
        const claims = decodeJwtPayload(tokens.id_token);
        const token = tokenFor();
        const tokenHash = await sha256Hex(token);
        const expiresMs = Date.now() + SESSION_TTL_MS;
        const sessionId = tokenFor();
        const nowIso = new Date().toISOString();
        await env.DB.prepare(
          "INSERT INTO shipsite_sessions (id, token_hash, user_sub, user_email, name, picture, expires_at, expires_at_ms, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)"
        )
          .bind(sessionId, tokenHash, String(claims.sub ?? ""), String(claims.email ?? ""), claims.name ? String(claims.name) : null, claims.picture ? String(claims.picture) : null, new Date(expiresMs).toISOString(), expiresMs, nowIso)
          .run();
        // The contract's session record (Google id, email, epoch expiry).
        await env.DB.prepare("INSERT INTO sessions (id, google_id, email, expires_at) VALUES (?1, ?2, ?3, ?4)")
          .bind(sessionId, String(claims.sub ?? ""), String(claims.email ?? ""), expiresMs)
          .run();
        return new Response(null, {
          status: 302,
          headers: {
            Location: new URL(returnTo, url.origin).href,
            "Set-Cookie": [
              sessionCookie(token, expiresMs),
              hintCookie(expiresMs),
              clearedCookie(STATE_COOKIE),
              clearedCookie(RETURN_COOKIE),
            ].join(", "),
          },
        });
      } catch (error) {
        console.warn(`google-callback: ${error?.message ?? error}`);
        if (wantsBrowser(request)) {
          return new Response(null, { status: 302, headers: { Location: new URL("/?sign_in=token_exchange_failed", url.origin).href } });
        }
        return json({ error: "token_exchange_failed" }, 502);
      }
    }
    case "/api/auth/me": {
      if (!rateLimit(`me:${clientIp(request)}`, 120, MINUTE)) return json({ error: "rate_limited" }, 429);
      if (!env.DB) return json({ signed_in: false, signedIn: false, email: null, plan: "free", subscription: false, ad_free_pass: false, pass_expires_at: null });
      const session = await readSession(request, env);
      if (!session) {
        return json({ signed_in: false, signedIn: false, email: null, plan: "free", subscription: false, ad_free_pass: false, pass_expires_at: null });
      }
      const passExpiresAt = await activePass(env, session.email);
      const passIso = passExpiresAt ? new Date(passExpiresAt).toISOString() : null;
      return json({
        signed_in: true,
        signedIn: true,
        email: session.email,
        user: { email: session.email, name: session.name, picture: session.picture },
        plan: passExpiresAt ? PASS_TIER : "free",
        subscription: false,
        ad_free_pass: Boolean(passExpiresAt),
        pass_expires_at: passIso,
      });
    }
    case "/api/auth/logout": {
      if (!rateLimit(`out:${clientIp(request)}`, 30, MINUTE)) return json({ error: "rate_limited" }, 429);
      const token = cookieValue(request.headers.get("Cookie"), SESSION_COOKIE);
      if (token && env.DB) {
        const tokenHash = await sha256Hex(token);
        const row = await env.DB.prepare("SELECT id FROM shipsite_sessions WHERE token_hash = ?1").bind(tokenHash).first();
        if (row?.id) {
          await env.DB.prepare("DELETE FROM shipsite_sessions WHERE id = ?1").bind(row.id).run();
          await env.DB.prepare("DELETE FROM sessions WHERE id = ?1").bind(row.id).run();
        }
      }
      const headers = { "Set-Cookie": [clearedCookie(SESSION_COOKIE), clearedCookie(HINT_COOKIE)].join(", ") };
      if (wantsBrowser(request)) {
        return new Response(null, { status: 303, headers: { ...headers, Location: new URL("/", url.origin).href } });
      }
      return json({ signed_in: false }, 200, headers);
    }
    default:
      return null;
  }
}

// -- pay routes -------------------------------------------------------------
function planPayload(env) {
  return {
    keysBound: paymentsConfigured(env),
    mode: modeOf(env),
    plans: PLANS,
    entry_offer: { tier_id: PASS_TIER, price_usd: PASS_PRICE_USD, billing_period: "year", purchase_type: "one_off" },
  };
}

async function grantPassOnce(env, orderId, providerRef) {
  const row = await env.DB.prepare("SELECT id, email, status FROM orders WHERE id = ?1").bind(orderId).first();
  if (!row) return { granted: false, reason: "unknown_order" };
  if (row.status !== "pending") return { granted: false, reason: "already_settled" };
  const passExpiresAt = Date.now() + PASS_DAYS * 24 * 3_600_000;
  const result = await env.DB.prepare(
    "UPDATE orders SET status = 'paid', pass_expires_at = ?2, provider_ref = COALESCE(?3, provider_ref) WHERE id = ?1 AND status = 'pending'"
  )
    .bind(orderId, passExpiresAt, providerRef)
    .run();
  return result.meta?.changes ? { granted: true, passExpiresAt } : { granted: false, reason: "race_lost" };
}

async function handlePay(request, env, path, url, session) {
  switch (path) {
    case "/api/pay/plan": {
      return json(planPayload(env));
    }
    case "/api/pay/checkout": {
      if (!rateLimit(`checkout:${clientIp(request)}`, 10, MINUTE)) return json({ error: "rate_limited" }, 429);
      if (!session) return json({ error: "not_signed_in", checkout_url: null }, 401);
      if (!paymentsConfigured(env)) return json({ error: "payments_not_connected", checkout_url: null }, 503);
      const tier = request.method === "GET" ? url.searchParams.get("plan") : (await request.json().catch(() => null))?.tier;
      if (tier !== PASS_TIER) return json({ error: "unknown_tier", checkout_url: null }, 400);
      const orderId = `ord_${tokenFor()}`;
      const returnTo = safeReturnTo(url.searchParams.get("returnTo"));
      await env.DB.prepare(
        "INSERT INTO orders (id, email, amount_usd, status, return_to, created_at) VALUES (?1, ?2, ?3, 'pending', ?4, ?5)"
      )
        .bind(orderId, session.email, PASS_PRICE_USD, returnTo, new Date().toISOString())
        .run();
      const params = new URLSearchParams();
      params.set("mode", "payment");
      params.set("client_reference_id", orderId);
      params.set("customer_email", session.email ?? "");
      params.set("success_url", `${url.origin}/api/pay/return?order=${orderId}&session_id={CHECKOUT_SESSION_ID}`);
      params.set("cancel_url", `${url.origin}/pricing/`);
      params.set("line_items[0][quantity]", "1");
      params.set("line_items[0][price_data][currency]", "usd");
      params.set("line_items[0][price_data][unit_amount]", String(PASS_PRICE_USD * 100));
      params.set("line_items[0][price_data][product_data][name]", "Ad-Free Pass (1 year)");
      params.set("metadata[order_id]", orderId);
      params.set("metadata[shipsite_project_id]", String(env.SHIPSITE_PROJECT_ID ?? ""));
      params.set("metadata[shipsite_tier_id]", PASS_TIER);
      const stripeResponse = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: { Authorization: `Bearer ${paymentSecretKey(env)}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: params,
      });
      if (!stripeResponse.ok) {
        console.warn(`stripe-checkout: ${stripeResponse.status}`);
        return json({ error: "checkout_failed", checkout_url: null }, 502);
      }
      const checkout = await stripeResponse.json();
      await env.DB.prepare("UPDATE orders SET provider_ref = ?2 WHERE id = ?1").bind(orderId, checkout.id).run();
      const checkoutUrl = checkout.url ?? null;
      if (request.method === "GET" && checkoutUrl) {
        return new Response(null, { status: 302, headers: { Location: checkoutUrl } });
      }
      return json({ checkout_url: checkoutUrl, error: null, order_id: orderId });
    }
    case "/api/pay/return": {
      if (!paymentsConfigured(env)) return json({ error: "payments_not_connected", checkout_url: null }, 503);
      if (!session) return json({ error: "not_signed_in", checkout_url: null }, 401);
      const orderId = url.searchParams.get("order");
      const providerSessionId = url.searchParams.get("session_id");
      if (!orderId || !providerSessionId) return json({ error: "missing_order" }, 400);
      const order = await env.DB.prepare("SELECT id, email, amount_usd, status, return_to, provider_ref FROM orders WHERE id = ?1").bind(orderId).first();
      if (!order) return json({ error: "unknown_order" }, 404);
      const retrieve = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(providerSessionId)}`, {
        headers: { Authorization: `Bearer ${paymentSecretKey(env)}` },
      });
      if (!retrieve.ok) return json({ error: "retrieve_failed" }, 502);
      const providerOrder = await retrieve.json();
      // The provider order must be this project's saved checkout: same id, this
      // project's metadata, the approved amount. Conflicts stay ungranted.
      if (providerOrder.metadata?.order_id !== orderId || providerOrder.metadata?.shipsite_project_id !== String(env.SHIPSITE_PROJECT_ID ?? "")) {
        return new Response(null, { status: 302, headers: { Location: new URL("/pricing/?payment=mismatch", url.origin).href } });
      }
      const paid = providerOrder.payment_status === "paid" && providerOrder.amount_total === PASS_PRICE_USD * 100;
      if (!paid) {
        return new Response(null, { status: 302, headers: { Location: new URL("/pricing/?payment=pending", url.origin).href } });
      }
      if (order.status !== "paid") await grantPassOnce(env, orderId, providerOrder.id);
      return new Response(null, { status: 302, headers: { Location: new URL(safeReturnTo(order.return_to), url.origin).href } });
    }
    case "/api/pay/portal": {
      if (!rateLimit(`portal:${clientIp(request)}`, 10, MINUTE)) return json({ error: "rate_limited" }, 429);
      if (!session) return json({ error: "not_signed_in" }, 401);
      if (!paymentsConfigured(env)) return json({ error: "payments_not_connected" }, 503);
      // The pass is a one-off payment, not a subscription: there is no billing
      // portal to open until a recurring plan exists. The pass lifetime and
      // refund path are handled from the refund policy page and email.
      return json({ error: "portal_not_available", portal_url: null }, 501);
    }
    case "/api/pay/webhook": {
      const raw = await request.text();
      const secret = paymentWebhookSecret(env);
      if (!secret) return json({ error: "bad_signature" }, 400);
      const header = request.headers.get("Stripe-Signature") ?? "";
      const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")).filter((p) => p.length === 2));
      if (!parts.t || !parts.v1) return json({ error: "bad_signature" }, 400);
      const fresh = Math.abs(Date.now() / 1000 - Number(parts.t)) < 300;
      const expected = await hmacHex(secret, `${parts.t}.${raw}`);
      if (!fresh || expected !== parts.v1) return json({ error: "bad_signature" }, 400);
      let event;
      try {
        event = JSON.parse(raw);
      } catch {
        return json({ error: "bad_signature" }, 400);
      }
      const orderId = event?.data?.object?.metadata?.order_id ?? event?.data?.object?.client_reference_id ?? null;
      if (event?.type === "checkout.session.completed" && orderId) {
        await grantPassOnce(env, orderId, event.data.object.id ?? null);
      } else if (event?.type === "charge.refunded" && orderId) {
        await env.DB.prepare("UPDATE orders SET status = 'refunded', pass_expires_at = NULL WHERE id = ?1 AND status = 'paid'").bind(orderId).run();
      }
      // Unrelated notifications are acknowledged without side effects.
      return json({ received: true });
    }
    default:
      return null;
  }
}

// -- contact ----------------------------------------------------------------
async function handleContact(request, env, path) {
  if (path !== "/api/_site/contact") return null;
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!env.DB) return json({ error: "database_not_configured" }, 503);
  const body = await request.json().catch(() => null);
  const name = String(body?.name ?? "").trim().slice(0, 200);
  const email = String(body?.email ?? "").trim();
  const message = String(body?.message ?? "").trim();
  if (!email || !message) return json({ error: "missing_fields" }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320) return json({ error: "invalid_email" }, 400);
  if (message.length > 10_000) return json({ error: "message_too_long" }, 400);
  // Rate limit per visitor: QA's x-shipsite-qa-visit header names the visit
  // when present and gets its own bucket; otherwise the hashed address.
  const qaVisit = request.headers.get("x-shipsite-qa-visit");
  const visitorKey = qaVisit ? `qa:${qaVisit}` : `ip:${await sha256Hex(`${clientIp(request)}::contact`)}`;
  if (!rateLimit(visitorKey, 5, HOUR)) return json({ error: "rate_limited" }, 429);
  const id = `msg_${tokenFor().slice(0, 16)}`;
  const nowIso = new Date().toISOString();
  const pagePath = String(body?.path ?? "/contact/").slice(0, 200);
  const ipHash = qaVisit ? null : await sha256Hex(`${clientIp(request)}::contact`);
  await env.DB.prepare(
    "INSERT INTO shipsite_contact_messages (id, name, email, message, payload, path, ip_hash, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)"
  )
    .bind(id, name || null, email, message, JSON.stringify({ name, email, message }), pagePath, ipHash, nowIso)
    .run();
  return json({ ok: true });
}

// -- events -----------------------------------------------------------------
async function handleEvents(request, env, path) {
  if (path !== "/api/_site/events") return null;
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!env.DB) return json({ error: "database_not_configured" }, 503);
  const body = await request.json().catch(() => null);
  const name = String(body?.name ?? "").trim().slice(0, 64);
  const pagePath = String(body?.path ?? "/").slice(0, 200);
  if (!name) return json({ error: "missing_fields" }, 400);
  const propsJson = body?.props == null ? null : JSON.stringify(body.props).slice(0, 4000);
  const sid = body?.sid == null ? null : String(body.sid).slice(0, 64);
  // Rate limit per visitor: QA's x-shipsite-qa-visit header names the visit
  // when present and gets its own bucket; otherwise the hashed address.
  const qaVisit = request.headers.get("x-shipsite-qa-visit");
  const visitorKey = qaVisit ? `qa:${qaVisit}` : `ip:${await sha256Hex(`${clientIp(request)}::events`)}`;
  if (!rateLimit(visitorKey, 120, HOUR)) return json({ error: "rate_limited" }, 429);
  const id = `evt_${tokenFor().slice(0, 16)}`;
  await env.DB.prepare(
    "INSERT INTO shipsite_events (id, name, path, props, sid, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)"
  ).bind(id, name, pagePath, propsJson, sid, new Date().toISOString()).run();
  return new Response(null, { status: 204 });
}

// -- dispatch ---------------------------------------------------------------
export async function handleApi(request, env, _ctx) {
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return null;
  }
  let path = url.pathname;
  if (!path.startsWith("/api/")) return null;
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1); // /api/ routes are never redirected

  let response;
  try {
    if (path === "/api/_site/events") {
      response = (await handleEvents(request, env, path)) ?? json({ error: "not_found" }, 404);
    } else if (path === "/api/_site/contact") {
      response = (await handleContact(request, env, path)) ?? json({ error: "not_found" }, 404);
    } else if (path.startsWith("/api/auth/")) {
      response = (await handleAuth(request, env, path, url)) ?? json({ error: "not_found" }, 404);
    } else if (path.startsWith("/api/pay/")) {
      const session = await readSession(request, env);
      response = (await handlePay(request, env, path, url, session)) ?? json({ error: "not_found" }, 404);
    } else {
      response = json({ error: "not_found" }, 404);
    }
  } catch (error) {
    console.warn(`api-error:${path}: ${error?.message ?? error}`);
    response = json({ error: "internal_error" }, 500);
  }

  // Security headers on every API answer; the preview never gets indexed.
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  headers.set("Referrer-Policy", "same-origin");
  if (env.SHIPSITE_ENVIRONMENT === "preview") headers.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
