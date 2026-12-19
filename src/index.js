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
