function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

async function readJson(request) {
  const declaredLength = request.headers.get("Content-Length");
  if (declaredLength && (!/^\d+$/.test(declaredLength) || Number(declaredLength) > 16 * 1024)) {
    return null;
  }

  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 16 * 1024) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
}

function validId(id) {
  return typeof id === "string" && id.length > 0 && id.length <= 100;
}

function getCookie(request, name) {
  const cookieHeader = request.headers.get("Cookie") || "";

  for (const item of cookieHeader.split(";")) {
    const [key, ...valueParts] = item.trim().split("=");

    if (key === name) {
      try {
        return decodeURIComponent(valueParts.join("="));
      } catch {
        return null;
      }
    }
  }

  return null;
}

function setVoterCookie(response, voterId) {
  response.headers.append(
    "Set-Cookie",
    `value_voter=${encodeURIComponent(voterId)}; Max-Age=31536000; Path=/; HttpOnly; Secure; SameSite=Lax`
  );

  return response;
}


function setReporterCookie(response, reporterId) {
  response.headers.append(
    "Set-Cookie",
    `value_reporter=${encodeURIComponent(reporterId)}; Max-Age=31536000; Path=/; HttpOnly; Secure; SameSite=Lax`
  );
  return response;
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

function setViewerCookie(response, viewerId) {
  response.headers.append(
    "Set-Cookie",
    `value_viewer=${encodeURIComponent(viewerId)}; Max-Age=31536000; Path=/; HttpOnly; Secure; SameSite=Lax`
  );

  return response;
}

const MIN_REVEAL_VOTES = 5;
const MAX_AMOUNT = 10000000;
const ALLOWED_CATEGORIES = ["闲置好物", "技能服务", "奇怪需求"];

// Cloudflare overwrites CF-Connecting-IP at the edge. Hash it before storage so
// the rate-limit table never contains raw IP addresses.
async function enforceRateLimit(env, request, scope, limit, windowSeconds) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const input = new TextEncoder().encode(`${scope}: ${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", input);
  const key = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const windowStart = Math.floor(now / windowMs) * windowMs;

  const result = await env.DB.prepare(`
    INSERT INTO api_rate_limits (key_hash, window_start, request_count)
    VALUES (?, ?, 1)
    ON CONFLICT (key_hash, window_start)
    DO UPDATE SET request_count = request_count + 1
    RETURNING request_count
  `).bind(key, windowStart).first();

  // Opportunistic pruning keeps old counters from accumulating indefinitely.
  if (Math.random() < 0.01) {
    await env.DB.prepare(
      "DELETE FROM api_rate_limits WHERE window_start < ?"
    ).bind(now - 48 * 60 * 60 * 1000).run();
  }

  const retryAfter = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));
  return {
    allowed: Number(result?.request_count || 0) <= limit,
    retryAfter
  };
}

function rateLimited(retryAfter) {
  const response = json({ error: "RATE_LIMITED", retryAfter }, 429);
  response.headers.set("Retry-After", String(retryAfter));
  return response;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const method = request.method;

    try {
      if (url.pathname === "/api/health" && method === "GET") {
        const result = await env.DB.prepare("SELECT 1 AS ok").first();
        return json({ ok: result?.ok === 1 });
      }

      if (url.pathname === "/api/posts" && method === "GET") {
        const { results = [] } = await env.DB.prepare(`
          WITH ranked_bids AS (
            SELECT
              post_id,
              amount,
              ROW_NUMBER() OVER (PARTITION BY post_id ORDER BY amount) AS position,
              COUNT(*) OVER (PARTITION BY post_id) AS total
            FROM bids
          ),
          bid_stats AS (
            SELECT
              post_id,
              COUNT(*) AS votes,
              AVG(amount) AS average,
              AVG(CASE WHEN position IN ((total + 1) / 2, (total + 2) / 2)
                THEN amount END) AS median,
              MIN(amount) AS minimum,
              MAX(amount) AS maximum
            FROM ranked_bids
            GROUP BY post_id
          )
          SELECT
            p.id,
            p.title,
            p.category,
            p.ask,
            p.views,
            COALESCE(b.votes, 0) AS votes,
            b.average,
            b.median,
            b.minimum,
            b.maximum
          FROM posts p
          LEFT JOIN bid_stats b ON b.post_id = p.id
          WHERE p.status = 'active'
          ORDER BY p.rowid DESC
          LIMIT 100
        `).all();

        return json(results.map(post => {
          const votes = Number(post.votes || 0);
          const revealed = votes >= MIN_REVEAL_VOTES;

          return {
            id: post.id,
            title: post.title,
            category: post.category,
            ask: revealed ? Number(post.ask) : null,
            views: Number(post.views || 0),
            votes,
            revealed,
            average: revealed && post.average !== null ? Math.round(Number(post.average)) : null,
            median: revealed && post.median !== null ? Math.round(Number(post.median)) : null,
            minimum: revealed && post.minimum !== null ? Number(post.minimum) : null,
            maximum: revealed && post.maximum !== null ? Number(post.maximum) : null
          };
        }));
      }

      if (url.pathname === "/api/posts" && method === "POST") {
        const rate = await enforceRateLimit(env, request, "create-post", 5, 60 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);

        const body = await readJson(request);
        const title = typeof body?.title === "string" ? body.title.trim() : "";
        const category = body?.category;
        const ask = Number(body?.ask);

        if (
          !title ||
          title.length > 60 ||
          !Number.isSafeInteger(ask) ||
          ask < 1 ||
          ask > MAX_AMOUNT ||
          !ALLOWED_CATEGORIES.includes(category)
        ) {
          return json({ error: "INVALID_POST" }, 400);
        }

        const id = crypto.randomUUID();

        await env.DB.prepare(`
          INSERT INTO posts (id, title, category, ask, views)
          VALUES (?, ?, ?, ?, 0)
        `).bind(id, title, category, ask).run();

        return json({
          id,
          title,
          category,
          ask,
          views: 0,
          votes: 0,
          revealed: false,
          average: null
        }, 201);
      }

      const viewMatch = url.pathname.match(/^\/api\/posts\/([^/]+)\/view$/);

      if (viewMatch && method === "POST") {
        const rate = await enforceRateLimit(env, request, "post-view", 120, 60 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);

        const id = viewMatch[1];

        if (!validId(id)) {
          return json({ error: "NOT_FOUND" }, 404);
        }

        const post = await env.DB.prepare(
          "SELECT id, status FROM posts WHERE id = ?"
        ).bind(id).first();

        if (!post || post.status !== "active") {
          return json({ error: "NOT_FOUND" }, 404);
        }

        const viewerId = getCookie(request, "value_viewer") || crypto.randomUUID();

        const viewResult = await env.DB.prepare(`
          INSERT OR IGNORE INTO post_views
            (post_id, viewer_id, viewed_at)
          VALUES (?, ?, ?)
        `).bind(id, viewerId, Date.now()).run();

        const isNewView = Number(viewResult.meta?.changes || 0) > 0;

        if (isNewView) {
          await env.DB.prepare(
            "UPDATE posts SET views = views + 1 WHERE id = ?"
          ).bind(id).run();
        }

        return setViewerCookie(
          json({
            ok: true,
            counted: isNewView
          }),
          viewerId
        );
      }

      const bidMatch = url.pathname.match(/^\/api\/posts\/([^/]+)\/bids$/);
      if (bidMatch && method === "POST") {
        const rate = await enforceRateLimit(env, request, "submit-bid", 30, 60 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);

        const id = bidMatch[1];
        if (!validId(id)) return json({ error: "NOT_FOUND" }, 404);

        const body = await readJson(request);
        const amount = Number(body?.amount);

        if (
          !Number.isSafeInteger(amount) ||
          amount < 1 ||
          amount > MAX_AMOUNT
        ) {
          return json({ error: "INVALID_AMOUNT" }, 400);
        }

        const post = await env.DB.prepare(
          "SELECT id, status FROM posts WHERE id = ?"
        ).bind(id).first();

        if (!post || post.status !== "active") return json({ error: "NOT_FOUND" }, 404);

        const voterId = getCookie(request, "value_voter") || crypto.randomUUID();

        try {
          await env.DB.prepare(
            "INSERT INTO bids (post_id, amount, voter_id) VALUES (?, ?, ?)"
          ).bind(id, amount, voterId).run();
        } catch (error) {
          if (String(error?.message || "").toLowerCase().includes("unique")) {
            return setVoterCookie(
              json({ error: "ALREADY_BID" }, 409),
              voterId
            );
          }

          throw error;
        }

        const result = await env.DB.prepare(`

          SELECT COUNT(*) AS votes, AVG(amount) AS average
          FROM bids
          WHERE post_id = ?
        `).bind(id).first();

        const votes = Number(result?.votes || 0);
        const revealed = votes >= MIN_REVEAL_VOTES;

        return setVoterCookie(
          json({
            ok: true,
            votes,
            revealed,
            average: revealed && result?.average !== null
              ? Math.round(Number(result.average))
              : null
          }, 201),
          voterId
        );
      }


      const reportMatch = url.pathname.match(/^\/api\/posts\/([^/]+)\/reports$/);
      if (reportMatch && method === "POST") {
        const rate = await enforceRateLimit(env, request, "post-report", 5, 60 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);

        const id = reportMatch[1];
        if (!validId(id)) return json({ error: "NOT_FOUND" }, 404);

        const post = await env.DB.prepare(
          "SELECT id, status FROM posts WHERE id = ?"
        ).bind(id).first();
        if (!post || post.status !== "active") return json({ error: "NOT_FOUND" }, 404);

        const body = await readJson(request);
        const reason = body?.reason;
        const allowedReasons = ["色情低俗", "欺诈诈骗", "违法违规", "骚扰辱骂", "虚假信息", "其他"];
        const details = typeof body?.details === "string" ? body.details.trim() : "";
        if (!allowedReasons.includes(reason) || details.length > 300) {
          return json({ error: "INVALID_REPORT" }, 400);
        }

        const reporterId = getCookie(request, "value_reporter") || crypto.randomUUID();
        const reporterHash = await sha256Hex(reporterId);
        try {
          await env.DB.prepare(
            "INSERT INTO post_reports (id, post_id, reporter_hash, reason, details) VALUES (?, ?, ?, ?, ?)"
          ).bind(crypto.randomUUID(), id, reporterHash, reason, details || null).run();
        } catch (error) {
          if (String(error?.message || "").toLowerCase().includes("unique")) {
            return setReporterCookie(json({ error: "ALREADY_REPORTED" }, 409), reporterId);
          }
          throw error;
        }

        return setReporterCookie(json({ ok: true, status: "pending" }, 201), reporterId);
      }

      if (url.pathname.startsWith("/api/")) {
        return json({ error: "NOT_FOUND" }, 404);
      }

      return env.ASSETS.fetch(request);
        } catch (error) {
      console.error("API error:", error);
      return json({
        error: "INTERNAL_ERROR"
      }, 500);
    }
  }
};
