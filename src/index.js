function json(data, status = 200) {
  return Response.json(data, { status });
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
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
          SELECT
            p.id, p.title, p.category, p.ask, p.views,
            COUNT(b.id) AS votes,
            COALESCE(json_group_array(b.amount) FILTER (WHERE b.id IS NOT NULL), '[]') AS bids
          FROM posts p
          LEFT JOIN bids b ON b.post_id = p.id
          GROUP BY p.id
          ORDER BY p.created_at DESC
        `).all();

        return json(results.map(post => ({
          ...post,
          ask: Number(post.ask),
          views: Number(post.views),
          votes: Number(post.votes),
          bids: JSON.parse(post.bids)
        })));
      }

      if (url.pathname === "/api/posts" && method === "POST") {
        const body = await readJson(request);
        const title = typeof body?.title === "string" ? body.title.trim() : "";
        const category = body?.category;
        const ask = Number(body?.ask);
        const allowedCategories = ["闲置好物", "技能服务", "奇怪需求"];

        if (!title || title.length > 60 || !Number.isSafeInteger(ask) || ask < 1 || ask > 10000000 || !allowedCategories.includes(category)) {
          return json({ error: "INVALID_POST" }, 400);
        }

        const id = crypto.randomUUID();
        await env.DB.prepare(`
          INSERT INTO posts (id, title, category, ask, views)
          VALUES (?, ?, ?, ?, 1)
        `).bind(id, title, category, ask).run();

        return json({
          id, title, category, ask, views: 1, votes: 0, bids: []
        }, 201);
      }

      const viewMatch = url.pathname.match(/^\/api\/posts\/([^/]+)\/view$/);
      if (viewMatch && method === "POST") {
        const result = await env.DB.prepare(
          "UPDATE posts SET views = views + 1 WHERE id = ?"
        ).bind(viewMatch[1]).run();

        if (!result.meta.changes) return json({ error: "NOT_FOUND" }, 404);
        return json({ ok: true });
      }

      const bidMatch = url.pathname.match(/^\/api\/posts\/([^/]+)\/bids$/);
      if (bidMatch && method === "POST") {
        const body = await readJson(request);
        const amount = Number(body?.amount);

        if (!Number.isSafeInteger(amount) || amount < 1 || amount > 10000000) {
          return json({ error: "INVALID_AMOUNT" }, 400);
        }

        const result = await env.DB.prepare(
          "INSERT INTO bids (post_id, amount) SELECT id, ? FROM posts WHERE id = ?"
        ).bind(amount, bidMatch[1]).run();

        if (!result.meta.changes) return json({ error: "NOT_FOUND" }, 404);
        return json({ ok: true }, 201);
      }

      if (url.pathname.startsWith("/api/")) {
        return json({ error: "NOT_FOUND" }, 404);
      }

      return env.ASSETS.fetch(request);
    } catch (error) {
      console.error(error);
      return json({ error: "INTERNAL_ERROR" }, 500);
    }
  },
};
