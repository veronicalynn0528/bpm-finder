// The site's own /api routes. The site launches free-first (owner-accounts.md):
// no sign-in and no selling are shown anywhere, so the pricing page shows Pro
// as coming soon, no page links into /api/auth or /api/pay, and the
// session-gated product routes answer 401 not_signed_in for scripts. A visitor
// who opens any /api address in a browser gets a redirect to a real page,
// never raw JSON or an error.

const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function wantsJson(request) {
  const accept = request.headers.get("Accept") ?? "";
  const secFetchDest = request.headers.get("Sec-Fetch-Dest") ?? "";
  return secFetchDest === "empty" || !accept.includes("text/html");
}

function sessionCookieName() {
  return "bpm_session";
}

function sessionToken(request) {
  const cookie = request.headers.get("Cookie") ?? "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${sessionCookieName()}=([A-Za-z0-9_-]+)`));
  return match ? match[1] : null;
}

async function getSession(request, env) {
  const token = sessionToken(request);
  if (!token || !env.DB) return null;
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const row = await env.DB
    .prepare("SELECT user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash = ?1")
    .bind(tokenHash)
    .first();
  if (!row) return null;
  if (new Date(row.expires_at + "Z").getTime() < Date.now()) return null;
  return { sub: row.user_sub, email: row.user_email };
}

// --- Limits. The tier numbers live here once, and the pricing page's free
// facts are the same numbers (the pricing contract's contract_nodes).

const LIMITS = {
  free: { batch_limit: 1, playlist_limit: 0, csv_export: false, pro_active: false },
  pro: { batch_limit: 200, playlist_limit: 50, csv_export: true, pro_active: true },
};

async function entitlementsFor(env, email) {
  if (!email || !env.DB) return { ...LIMITS.free, playlists_used: 0, plan: "free" };
  const sub = await env.DB
    .prepare("SELECT tier, status FROM shipsite_subscriptions WHERE user_email = ?1")
    .bind(email)
    .first();
  const tier = sub && (sub.status === "active" || sub.status === "trialing") ? sub.tier : "free";
  const limits = LIMITS[tier] ?? LIMITS.free;
  const used = await env.DB
    .prepare("SELECT COUNT(*) AS n FROM shipsite_playlists WHERE user_id = ?1")
    .bind(email)
    .first();
  return { plan: tier, playlists_used: used?.n ?? 0, ...limits };
}

// --- Rate limiting: writes 30/hour, reads 120/minute, per signed-in user.

async function rateCheck(env, userId, bucket, max, windowSeconds) {
  if (!env.DB) return true;
  const start = new Date(Date.now() - windowSeconds * 1000).toISOString().slice(0, 19).replace("T", " ");
  const row = await env.DB
    .prepare("SELECT COUNT(*) AS n FROM shipsite_rate_counts WHERE user_id = ?1 AND bucket = ?2 AND window_start > ?3")
    .bind(userId, bucket, start)
    .first();
  if ((row?.n ?? 0) >= max) return false;
  await env.DB
    .prepare(
      "INSERT INTO shipsite_rate_counts (user_id, bucket, window_start, count) VALUES (?1, ?2, ?3, 1) " +
        "ON CONFLICT (user_id, bucket, window_start) DO UPDATE SET count = count + 1"
    )
    .bind(userId, bucket, new Date().toISOString().slice(0, 19).replace("T", " "))
    .run();
  return true;
}

// --- Contact: the one route a page actually uses.

const CONTACT_MAX = 4000;
const CONTACT_RATE_LIMIT = 5;
const CONTACT_RATE_WINDOW_S = 24 * 60 * 60;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function handleContact(request, env) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }
  const email = String(payload.email ?? "").trim().slice(0, 320);
  const message = String(payload.message ?? "").trim().slice(0, CONTACT_MAX);
  if (!EMAIL_RE.test(email)) return json({ ok: false, error: "email_invalid" }, 400);
  if (message.length < 5) return json({ ok: false, error: "message_too_short" }, 400);
  const ipHashSource = request.headers.get("CF-Connecting-IP") ?? request.headers.get("X-Forwarded-For") ?? "unknown";
  const ipHash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ipHashSource)))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
  if (env.DB && !(await rateCheck(env, ipHash, "contact", CONTACT_RATE_LIMIT, CONTACT_RATE_WINDOW_S))) {
    return json({ ok: false, error: "rate_limited" }, 429);
  }
  if (env.DB) {
    const path = new URL(request.url).pathname;
    const id = [...crypto.randomUUID().replace(/-/g, "")].slice(0, 16).join("");
    await env.DB
      .prepare(
        "INSERT INTO shipsite_contact_messages (id, name, email, subject, message, user_agent, visit, path, payload) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)"
      )
      .bind(
        "msg_" + id,
        String(payload.name ?? "").trim().slice(0, 120) || null,
        email,
        String(payload.subject ?? "").trim().slice(0, 200) || null,
        message,
        request.headers.get("User-Agent")?.slice(0, 400) ?? null,
        String(payload.visit ?? "").slice(0, 400) || null,
        path,
        JSON.stringify({ name: String(payload.name ?? "").trim(), email, message })
      )
      .run();
  }
  return json({ ok: true });
}

// --- Sign-in (Google only). Nothing on the page links here while the owner's
// client is not on the Worker: config says sign_in_ready false, start sends a
// browser to the pricing page and a script the honest 409.

async function googleConfigured(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

async function handleAuth(pathname, request, env, url) {
  if (pathname === "/api/auth/config") {
    const configured = await googleConfigured(env);
    return json({ auth_methods: ["google"], sign_in_ready: configured });
  }
  if (pathname === "/api/auth/start") {
    if (!(await googleConfigured(env))) {
      if (wantsJson(request)) return json({ error: "google_auth_not_configured" }, 409);
      return Response.redirect(new URL("/pricing/", url).toString(), 302);
    }
    const state = crypto.randomUUID().replace(/-/g, "");
    const redirectUri = new URL("/api/auth/callback", url).toString();
    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid email profile");
    authUrl.searchParams.set("state", state);
    return Response.redirect(authUrl.toString(), 302);
  }
  if (pathname === "/api/auth/callback") {
    if (!(await googleConfigured(env))) {
      return json({ error: "google_auth_not_configured" }, 409);
    }
    const code = url.searchParams.get("code");
    if (!code) return json({ error: "missing_code" }, 400);
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: new URL("/api/auth/callback", url).toString(),
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) return json({ error: "token_exchange_failed" }, 502);
    const idToken = (await tokenRes.json()).id_token;
    const claims = JSON.parse(atob(idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (!env.DB) return json({ error: "storage_unavailable" }, 503);
    const userId = crypto.randomUUID();
    await env.DB
      .prepare("INSERT OR IGNORE INTO shipsite_users (id, email, display_name) VALUES (?1, ?2, ?3)")
      .bind(userId, claims.email, claims.name ?? null)
      .run();
    const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)))]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    const expires = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 19).replace("T", " ");
    await env.DB
      .prepare("INSERT INTO shipsite_sessions (id, token_hash, user_sub, user_email, expires_at) VALUES (?1, ?2, ?3, ?4, ?5)")
      .bind(crypto.randomUUID(), hash, claims.sub, claims.email, expires)
      .run();
    return new Response(null, {
      status: 302,
      headers: { Location: "/", "Set-Cookie": `${sessionCookieName()}=${token}; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000; Path=/` },
    });
  }
  if (pathname === "/api/auth/me") {
    const session = await getSession(request, env);
    if (!session) return json({ signed_in: false });
    return json({ signed_in: true, email: session.email, plan: (await entitlementsFor(env, session.email)).plan });
  }
  if (pathname === "/api/auth/signout") {
    const token = sessionToken(request);
    if (env.DB && token) {
      const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)))]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      await env.DB.prepare("DELETE FROM shipsite_sessions WHERE token_hash = ?1").bind(hash).run();
    }
    return new Response(null, {
      status: 302,
      headers: { Location: "/", "Set-Cookie": `${sessionCookieName()}=; HttpOnly; Secure; SameSite=Lax; Max-Age=0; Path=/` },
    });
  }
  return json({ error: "not_found" }, 404);
}

// --- Payments. Sales are paused (publicSalesAllowed false): no product, no
// price, no checkout. The routes answer honestly and route a visitor to the
// pricing page instead of serving JSON.

async function handlePay(pathname, request, env, url) {
  if (pathname === "/api/pay/plan") {
    return json({
      plans: [
        { id: "free", name: "Free", price: 0, period: null, available: true },
        { id: "pro", name: "Pro", price: null, period: null, available: false, reason: "sales_not_connected" },
      ],
      visitor: await entitlementsFor(env, (await getSession(request, env))?.email ?? null),
      offers: [],
    });
  }
  if (pathname === "/api/pay/status") {
    const key = env.PAYMENT_SECRET_KEY ?? env.PAYMENT_TEST_SECRET_KEY ?? "";
    return json({
      keysBound: Boolean(key),
      mode: key.startsWith("sk_live_") || key.startsWith("rk_live_") ? "live" : key ? "test" : null,
      project: env.SHIPSITE_PROJECT_ID ?? null,
      products: {},
    });
  }
  if (pathname === "/api/pay/webhook") {
    if (!env.STRIPE_WEBHOOK_SECRET) return json({ error: "webhook_not_configured" }, 503);
    // Sales are paused; a signed event can only arrive from a paused store.
    return json({ error: "sales_paused" }, 400);
  }
  if (!wantsJson(request)) {
    return Response.redirect(new URL("/pricing/", url).toString(), 302);
  }
  if (pathname === "/api/pay/checkout") return json({ error: "sales_not_connected" }, 503);
  if (pathname === "/api/pay/return") return json({ error: "no_pending_purchase" }, 409);
  if (pathname === "/api/pay/portal") return json({ error: "sales_not_connected" }, 503);
  return json({ error: "not_found" }, 404);
}

// --- Playlist library and entitlements: the signed-in product.

function trackRows(payload) {
  return Array.isArray(payload?.tracks) ? payload.tracks.slice(0, 50) : [];
}

async function handlePlaylist(pathname, request, env, method) {
  const session = await getSession(request, env);
  if (!session) return json({ error: "not_signed_in" }, 401);

  if (pathname === "/api/me/entitlements" && method === "GET") {
    return json(await entitlementsFor(env, session.email));
  }

  if (pathname === "/api/me/csv-export" && method === "GET") {
    const ent = await entitlementsFor(env, session.email);
    if (!ent.csv_export) return json({ error: "csv_export_locked" }, 403);
    return json({ ok: true, note: "the CSV the page built may be downloaded" });
  }

  if (pathname === "/api/playlists" && method === "GET") {
    if (!(await rateCheck(env, session.email, "read", 120, 60))) return json({ error: "rate_limited" }, 429);
    const rows = await env.DB
      .prepare("SELECT id, name, created_at FROM shipsite_playlists WHERE user_id = ?1 ORDER BY created_at DESC")
      .bind(session.email)
      .all();
    return json({ playlists: rows.results ?? [] });
  }

  if (pathname === "/api/playlists" && method === "POST") {
    if (!(await rateCheck(env, session.email, "write", 30, 3600))) return json({ error: "rate_limited" }, 429);
    const ent = await entitlementsFor(env, session.email);
    if (ent.playlists_used >= ent.playlist_limit) {
      return json({ error: "quota_exceeded", limit: ent.playlist_limit, used: ent.playlists_used }, 422);
    }
    let payload;
    try {
      payload = await request.json();
    } catch {
      return json({ error: "invalid_json" }, 400);
    }
    const name = String(payload?.name ?? "").trim().slice(0, 200);
    if (!name) return json({ error: "name_required" }, 400);
    const idempotencyKey = request.headers.get("Idempotency-Key")?.slice(0, 120) || null;
    if (idempotencyKey) {
      const existing = await env.DB
        .prepare("SELECT id, name, created_at FROM shipsite_playlists WHERE user_id = ?1 AND idempotency_key = ?2")
        .bind(session.email, idempotencyKey)
        .first();
      if (existing) return json({ playlist: existing, replayed: true }, 200);
    }
    const id = crypto.randomUUID();
    const tracks = trackRows(payload);
    await env.DB.batch([
      env.DB.prepare("INSERT INTO shipsite_playlists (id, user_id, name, idempotency_key) VALUES (?1, ?2, ?3, ?4)").bind(
        id,
        session.email,
        name,
        idempotencyKey
      ),
      ...tracks.map((track, i) =>
        env.DB
          .prepare("INSERT INTO shipsite_playlist_tracks (playlist_id, position, filename, bpm, key_name, camelot) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
          .bind(id, i + 1, String(track.filename ?? `track-${i + 1}`).slice(0, 300), Number(track.bpm) || null, String(track.key ?? "").slice(0, 20) || null, String(track.camelot ?? "").slice(0, 4) || null)
      ),
    ]);
    return json({ playlist: { id, name, created_at: new Date().toISOString() }, tracks: tracks.length }, 201);
  }

  const playlistMatch = pathname.match(/^\/api\/playlists\/([A-Za-z0-9-]+)$/);
  if (playlistMatch) {
    const playlistId = playlistMatch[1];
    const owned = await env.DB
      .prepare("SELECT id FROM shipsite_playlists WHERE id = ?1 AND user_id = ?2")
      .bind(playlistId, session.email)
      .first();
    if (!owned) return json({ error: "not_found" }, 404);
    if (method === "GET") {
      if (!(await rateCheck(env, session.email, "read", 120, 60))) return json({ error: "rate_limited" }, 429);
      const playlist = await env.DB
        .prepare("SELECT id, name, created_at FROM shipsite_playlists WHERE id = ?1")
        .bind(playlistId)
        .first();
      const tracks = await env.DB
        .prepare("SELECT position, filename, bpm, key_name, camelot FROM shipsite_playlist_tracks WHERE playlist_id = ?1 ORDER BY position")
        .bind(playlistId)
        .all();
      return json({ playlist, tracks: tracks.results ?? [] });
    }
    if (method === "DELETE") {
      if (!(await rateCheck(env, session.email, "write", 30, 3600))) return json({ error: "rate_limited" }, 429);
      await env.DB.batch([
        env.DB.prepare("DELETE FROM shipsite_playlist_tracks WHERE playlist_id = ?1").bind(playlistId),
        env.DB.prepare("DELETE FROM shipsite_playlists WHERE id = ?1 AND user_id = ?2").bind(playlistId, session.email),
      ]);
      return json({ ok: true });
    }
  }
  return json({ error: "not_found" }, 404);
}

// --- Events: the site's measurement record (owner-accounts.md "Events").
// The site launches free-first and measures in aggregate mode, so it reports
// page_view, task_start, task_complete, task_error and export and never the
// selling events (purchase, refund, checkout_started, checkout_completed).

const EVENT_NAMES = new Set(["page_view", "task_start", "task_complete", "task_error", "export"]);
const EVENT_REFUSED = new Set(["purchase", "refund", "checkout_started", "checkout_completed"]);

async function handleEvent(request, env) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const name = String(payload?.name ?? "");
  if (EVENT_REFUSED.has(name)) return json({ error: "event_not_reported_here" }, 400);
  if (!EVENT_NAMES.has(name)) return json({ error: "unknown_event" }, 400);
  const path = String(payload?.path ?? "/").slice(0, 300);
  let propsJson = null;
  if (payload?.props != null) {
    try {
      propsJson = JSON.stringify(payload.props).slice(0, 2000);
    } catch {
      propsJson = null;
    }
  }
  if (env.DB) {
    if (!(await rateCheck(env, "visitor", "event", 600, 3600))) return json({ error: "rate_limited" }, 429);
    const id = "evt_" + crypto.randomUUID().replace(/-/g, "").slice(0, 16);
    await env.DB
      .prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at) VALUES (?, ?, ?, ?, ?)")
      .bind(id, name, path, propsJson, new Date().toISOString())
      .run();
    // Prune rows past 90 days now and then, instead of a scheduled job.
    if (Math.random() < 0.02) {
      await env.DB
        .prepare("DELETE FROM shipsite_events WHERE occurred_at < ?1")
        .bind(new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString())
        .run();
    }
    return json({ ok: true, id }, 202);
  }
  return json({ ok: true, stored: false }, 202);
}

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method;
  try {
    const known =
      pathname === "/api/_site/contact" ||
      pathname === "/api/_site/events" ||
      pathname.startsWith("/api/auth/") ||
      pathname.startsWith("/api/pay/") ||
      pathname === "/api/me/entitlements" ||
      pathname === "/api/me/csv-export" ||
      pathname === "/api/playlists" ||
      pathname.startsWith("/api/playlists/");
    // A visitor who opens any /api address in a browser gets a real page,
    // never raw JSON or an error (owner-accounts.md). Server callers carry
    // no Accept: text/html and reach the handlers below as before.
    if (known && !wantsJson(request)) return Response.redirect(new URL("/", url).toString(), 302);
    if (pathname === "/api/_site/contact" && method === "POST") return await handleContact(request, env);
    if (pathname === "/api/_site/events" && method === "POST") return await handleEvent(request, env);
    if (pathname.startsWith("/api/auth/")) return await handleAuth(pathname, request, env, url);
    if (pathname.startsWith("/api/pay/")) return await handlePay(pathname, request, env, url);
    if (
      pathname === "/api/me/entitlements" ||
      pathname === "/api/me/csv-export" ||
      pathname === "/api/playlists" ||
      pathname.startsWith("/api/playlists/")
    ) {
      return await handlePlaylist(pathname, request, env, method);
    }
    // A visitor who opens an unknown /api address gets a page, not raw JSON.
    if (!wantsJson(request)) return Response.redirect(new URL("/", url).toString(), 302);
    return json({ error: "not_found" }, 404);
  } catch (err) {
    console.error("api_error", pathname, err && err.message, err && err.stack);
    return json({ error: "internal_error" }, 500);
  }
}
