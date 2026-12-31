import {fieldPage,isField} from './field-page.js';
import {entryId,entryOpening} from './life-opening.js';
import {choicesApi,attachTags} from './choice-tags.js';
import {tagList} from '../public/choice-tags.js';
import {isLife,lifePage} from './life-page.js';
import {lifeApi} from './life-api.js';
import {isMuseum,renderMuseum} from "./museum-page.js";
import {isCaseShare,renderCaseShare} from "./case-share.js";
import {museumApi} from "./museum.js";
import {topicLens,topicId,topicBoard,topicPost,visibleCommentThread} from "./topic-board.js";
import {duelHash,duelSnapshot,duelView,createDuel,joinDuel,removeDuel,duelCookieName,setDuelCookie} from "./price-duel.js";
import {parseDossier,dossierReport} from "./value-dossier.js";
import {parseFactors,factorInsert,factorReport,deleteFactor,personalFactors,deleteFactorReference} from "./valuation-factors.js";
import {practiceDeck,practiceLineup,practiceRound,practiceToken} from "./price-practice.js";
import {researchFilter,researchReport,CONTEXTS as EVIDENCE_CONTEXTS} from "./research.js";
import {parseBlindNote,blindNotes,removeBlindNote} from "./blind-notes.js";
import {experimentStartInput,startExperiment,listExperiments,transitionExperiment} from "./creator-experiments.js";
import {validSubcategory} from "../public/taxonomy.js";
import {searchAlerts} from "./search-alerts.js";
import manifest from "./release-manifest.js";
import {resolveOwnerHash,ownerForCreation,applyNewOwnerCookie,ownerIdentityApi} from "./owner-identity.js";

export function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Content-Security-Policy-Report-Only": "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com"
    }
  });
}

function duelJson(data,status=200){const response=json(data,status);response.headers.set("X-Robots-Tag","noindex, nofollow");response.headers.set("Referrer-Policy","no-referrer");return response;}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[char]));
}

function escapeXml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&apos;"
  }[char]));
}

async function readJson(request) {
  // Only accept JSON bodies. Without this check, a hostile site can send a
  // simple cross-origin text/plain POST that the browser does not preflight.
  // The response may be unreadable to that site, but the write could still run.
  const contentType = request.headers.get("Content-Type") || "";
  if (!/^application\/(?:[a-z0-9.+-]*\+)?json(?:\s*;|$)/i.test(contentType.trim())) {
    return null;
  }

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

async function readBytesLimited(request, maxBytes) {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    try { await reader.cancel(); } catch {}
    return null;
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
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

function isValidOwnerId(value) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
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

function setOwnerCookie(response, ownerId) {
  response.headers.append(
    "Set-Cookie",
    `value_owner=${encodeURIComponent(ownerId)}; Max-Age=31536000; Path=/; HttpOnly; Secure; SameSite=Lax`
  );
  return response;
}

const MIN_REVEAL_VOTES = 5;
const MAX_AMOUNT = 10000000;
const ALLOWED_CURRENCIES = ["CNY", "USD", "SGD", "HKD", "EUR", "GBP", "JPY"];
function currencyScale(currency) { return currency === "JPY" ? 1 : 100; }
function parseMinorAmount(value, currency) {
  const text = typeof value === "number" && Number.isFinite(value) ? String(value) : typeof value === "string" ? value.trim() : "";
  const digits = currencyScale(currency) === 1 ? 0 : 2;
  const match = text.match(digits === 0 ? /^(0|[1-9]\d*)$/ : /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/);
  if (!match) return null;
  const whole = Number(match[1]);
  const fraction = digits === 0 ? 0 : Number(((match[2] || "") + "00").slice(0, 2));
  const minor = whole * currencyScale(currency) + fraction;
  return Number.isSafeInteger(minor) && minor >= 1 && minor <= MAX_AMOUNT * currencyScale(currency) ? minor : null;
}
function legacyMajorAmount(minor, currency) {
  return Math.max(1, Math.min(MAX_AMOUNT, Math.round(minor / currencyScale(currency))));
}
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
    // Cleanup is best-effort: a pruning failure must not fail the user's request.
    try {
      await env.DB.prepare(
        "DELETE FROM api_rate_limits WHERE window_start < ?"
      ).bind(now - 48 * 60 * 60 * 1000).run();
    } catch {
      // A later request can retry pruning.
    }
  }

  const retryAfter = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));
  return {
    allowed: Number(result?.request_count || 0) <= limit,
    retryAfter
  };
}


export async function isAdminRequest(request, env) {
  const secret = env.ADMIN_TOKEN;
  if (typeof secret !== "string" || secret.length < 32) {
    return { configured: false, authorized: false };
  }

  const authorization = request.headers.get("Authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return { configured: true, authorized: false };

  const expected = new Uint8Array(await crypto.subtle.digest(
    "SHA-256", new TextEncoder().encode(secret)
  ));
  const supplied = new Uint8Array(await crypto.subtle.digest(
    "SHA-256", new TextEncoder().encode(match[1])
  ));
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= expected[i] ^ supplied[i];
  return { configured: true, authorized: difference === 0 };
}

async function verifyTurnstile(request, env, token, expectedAction) {
  if (env.TURNSTILE_REQUIRED !== "true") return { ok: true, skipped: true };

  if (typeof env.TURNSTILE_SECRET_KEY !== "string" || !env.TURNSTILE_SECRET_KEY) {
    return { ok: false, status: 503, error: "TURNSTILE_NOT_CONFIGURED" };
  }
  if (typeof token !== "string" || !token || token.length > 2048) {
    return { ok: false, status: 400, error: "TURNSTILE_REQUIRED" };
  }

  const form = new URLSearchParams({
    secret: env.TURNSTILE_SECRET_KEY,
    response: token
  });
  const remoteIp = request.headers.get("CF-Connecting-IP");
  if (remoteIp) form.set("remoteip", remoteIp);

  let result;
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form
    });
    if (!response.ok) return { ok: false, status: 502, error: "TURNSTILE_VERIFY_UNAVAILABLE" };
    result = await response.json();
  } catch {
    return { ok: false, status: 502, error: "TURNSTILE_VERIFY_UNAVAILABLE" };
  }

  if (result?.success !== true ||
      result.action !== expectedAction ||
      (env.TURNSTILE_HOSTNAME && result.hostname !== env.TURNSTILE_HOSTNAME)) {
    return { ok: false, status: 403, error: "TURNSTILE_INVALID" };
  }
  return { ok: true };
}

function rateLimited(retryAfter) {
  const response = json({ error: "RATE_LIMITED", retryAfter }, 429);
  response.headers.set("Retry-After", String(retryAfter));
  return response;
}

const ESTIMATE_PAGE_SIZE = 12;

// Count up to the reveal threshold for filters and badges. Only rank prices
// for the requested page, never for the voter's entire history.
const estimateProgress = `(SELECT COUNT(*) FROM (
  SELECT 1 FROM bids b WHERE b.post_id = mine.post_id LIMIT ${MIN_REVEAL_VOTES}
))`;

function estimateSummary(db, voter) {
  return db.prepare(`
    WITH participation AS MATERIALIZED (
      SELECT mine.reveal_seen_at, ${estimateProgress} AS progress
      FROM bids mine JOIN posts p ON p.id = mine.post_id
      WHERE mine.voter_id = ? AND p.status = 'active'
    )
    SELECT COUNT(*) AS total,
      COUNT(*) FILTER (WHERE progress < ${MIN_REVEAL_VOTES}) AS waiting,
      COUNT(*) FILTER (WHERE progress = ${MIN_REVEAL_VOTES - 1}) AS almost,
      COUNT(*) FILTER (WHERE progress = ${MIN_REVEAL_VOTES}) AS revealed,
      COUNT(*) FILTER (WHERE progress = ${MIN_REVEAL_VOTES} AND reveal_seen_at IS NULL) AS unread
    FROM participation
  `).bind(voter);
}

function privateEstimate(row) {
  const scale = currencyScale(row.currency);
  const votes = Number(row.votes);
  const revealed = votes >= MIN_REVEAL_VOTES;
  const amount = Number(row.amount_minor);
  const median = revealed ? Number(row.median_minor) : null;
  const validMedian = Number.isSafeInteger(median) && median > 0;
  return {
    id: row.post_id, title: row.title, category: row.category, currency: row.currency,
    estimatedAt: row.created_at, votes, revealed, unread: revealed && row.reveal_seen_at == null,
    myEstimate: amount / scale,
    median: validMedian ? median / scale : null,
    difference: validMedian ? (amount - median) / scale : null
  };
}

function estimatePage(db, voter, filter, cursor, limit) {
  return db.prepare(`
    WITH page AS MATERIALIZED (
      SELECT mine.post_id, mine.created_at, mine.reveal_seen_at, p.title, p.category, p.currency,
        COALESCE(mine.amount_minor, mine.amount * CASE WHEN p.currency = 'JPY' THEN 1 ELSE 100 END) AS amount_minor
      FROM bids mine JOIN posts p ON p.id = mine.post_id
      WHERE mine.voter_id = ? AND p.status = 'active'
        ${cursor ? "AND (mine.created_at, mine.post_id) < (?, ?)" : ""}
        AND ${filter}
      ORDER BY mine.created_at DESC, mine.post_id DESC LIMIT ?
    ), ranked AS (
      SELECT b.post_id, b.amount_minor,
        ROW_NUMBER() OVER (PARTITION BY b.post_id ORDER BY b.amount_minor) AS position,
        COUNT(*) OVER (PARTITION BY b.post_id) AS votes
      FROM page JOIN bids b ON b.post_id = page.post_id
    ), stats AS (
      SELECT post_id, COUNT(*) AS votes,
        CASE WHEN COUNT(*) >= ${MIN_REVEAL_VOTES} THEN ROUND(AVG(CASE
          WHEN position IN ((votes + 1) / 2, (votes + 2) / 2) THEN amount_minor END)) END AS median_minor
      FROM ranked GROUP BY post_id
    )
    SELECT page.*, stats.votes, stats.median_minor
    FROM page JOIN stats USING (post_id)
    ORDER BY page.created_at DESC, page.post_id DESC
  `).bind(voter, ...(cursor ? [cursor[1], cursor[2]] : []), limit);
}

const REVIEW_LIMIT = 30;
async function reviewEstimates(request, db) {
  const voter = getCookie(request, "value_voter");
  // Rank bids only for this bounded selection. Never add prices across currencies.
  const rows = isValidOwnerId(voter)
    ? (await estimatePage(db, voter, `${estimateProgress} = ${MIN_REVEAL_VOTES}`, null, REVIEW_LIMIT).all()).results
    : [];
  const bucket = () => ({ total: 0, lower: 0, close: 0, higher: 0 });
  const summary = bucket();
  const categories = new Map();
  for (const row of rows) {
    const mine = Number(row.amount_minor);
    const median = Number(row.median_minor);
    if (!Number.isSafeInteger(mine) || mine <= 0 || !Number.isSafeInteger(median) || median <= 0) continue;
    // Inclusive 10% band, calculated in minor units before display rounding.
    const group = Math.abs(mine - median) <= Math.floor(median / 10) ? "close"
      : mine < median ? "lower" : "higher";
    if (!categories.has(row.category)) categories.set(row.category, { category: row.category, ...bucket() });
    for (const counts of [summary, categories.get(row.category)]) {
      counts.total++;
      counts[group]++;
    }
  }
  return json({ limit: REVIEW_LIMIT, summary, categories: [...categories.values()] });
}

// Public discussion and the private inbox share the same visibility rules.
// A child of a hidden root must not resurface in a quote or a read receipt.
const visibleThread = visibleCommentThread;
// Each conditional update targets one primary key. D1 can include the
// notification trigger's extra row in meta.changes. A miss has zero writes.
function commentUpdated(result) {
  return Number(result?.meta?.changes) > 0;
}

const myComments = `
  SELECT c.id, c.parent_id, c.post_id, c.created_at, c.creator_replied_at,
         c.creator_reply_version, c.creator_read_version
  FROM post_comments c JOIN posts p ON p.id = c.post_id AND p.status = 'active'
  WHERE c.author_hash = ?1 AND c.status = 'visible' AND ${visibleThread}`;

// Only keys, versions and dates enter the sort. Resolve text and reactions
// after pagination, keeping even a long discussion inexpensive to revisit.
const replyEvents = `
  SELECT m.id, m.post_id, m.id AS original_id, 'creator' AS kind,
         m.creator_replied_at AS event_at, m.creator_reply_version AS version,
         (m.creator_read_version < m.creator_reply_version) AS unread
  FROM mine m WHERE m.creator_replied_at IS NOT NULL
  UNION ALL
  SELECT r.id, r.post_id, m.id, 'guest', r.created_at, 1, (r.parent_read_at IS NULL)
  FROM mine m JOIN post_comments r ON r.parent_id = m.id AND r.post_id = m.post_id
  WHERE m.parent_id IS NULL AND r.status = 'visible' AND r.author_hash <> ?1`;

function discussionSummary(db, author) {
  return db.prepare(`
    WITH mine AS (${myComments}), events AS (${replyEvents})
    SELECT COUNT(*) AS replies, COUNT(*) FILTER (WHERE unread) AS unread,
      COUNT(*) FILTER (WHERE kind = 'creator') AS creator,
      COUNT(*) FILTER (WHERE kind = 'guest') AS guest,
      (SELECT COUNT(*) FROM mine) AS mine
    FROM events
  `).bind(author);
}

async function listDiscussions(request, db, url, summaryOnly) {
  const state = url.searchParams.get("state") ?? "replies";
  const filters = { replies:"1", unread:"unread = 1", creator:"kind = 'creator'", guest:"kind = 'guest'", mine:"1" };
  if (!Object.hasOwn(filters, state)) return json({error:"INVALID_FILTER"}, 400);
  const before = url.searchParams.get("before");
  const cursor = before?.match(/^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\|([a-zA-Z0-9_-]{1,100})$/);
  if (before !== null && !cursor) return json({error:"INVALID_CURSOR"}, 400);
  const voter = getCookie(request, "value_voter");
  if (!isValidOwnerId(voter)) {
    const summary = {replies:0, unread:0, creator:0, guest:0, mine:0};
    return json(summaryOnly ? summary : {summary, items:[], nextCursor:null});
  }
  const author = await sha256Hex(voter);
  const summary = discussionSummary(db, author);
  if (summaryOnly) return json(await summary.first());
  // An incoming guest reply cannot also be written by this voter, so the
  // comment ID is a unique tie-breaker even at one-second resolution.
  const events = state === "mine" ? `
    SELECT id, post_id, parent_id AS original_id, 'mine' AS kind,
           created_at AS event_at, 0 AS version, 0 AS unread FROM mine` : replyEvents;
  const limit = 12;
  const page = db.prepare(`
    WITH mine AS (${myComments}), events AS (${events}),
    page AS (
      SELECT * FROM events WHERE ${filters[state]}
        ${cursor ? "AND (event_at,id) < (?2,?3)" : ""}
      ORDER BY event_at DESC, id DESC LIMIT ${limit + 1}
    )
    SELECT e.*, p.title, p.category, COALESCE(c.parent_id,c.id) AS root_id,
           original.content AS original,
           CASE WHEN e.kind = 'creator' THEN c.creator_reply ELSE c.content END AS message,
           CASE WHEN e.kind = 'creator' THEN cp.display_name END AS display_name,
           CASE WHEN e.kind = 'mine' THEN
             (SELECT COUNT(*) FROM comment_reactions cr WHERE cr.comment_id = e.id)
           END AS helpful
    FROM page e
    JOIN posts p ON p.id = e.post_id
    JOIN post_comments c ON c.id = e.id
    LEFT JOIN post_comments original ON original.id = e.original_id
    LEFT JOIN creator_profiles cp ON cp.owner_hash = p.owner_hash AND cp.is_public = 1
    ORDER BY e.event_at DESC, e.id DESC
  `).bind(author, ...(cursor ? cursor.slice(1) : []));
  const [counts, rows] = await db.batch([summary, page]);
  const items = rows.results.slice(0, limit).map(r => ({
    id:r.id, postId:r.post_id, rootId:r.root_id, title:r.title, category:r.category,
    kind:r.kind, at:r.event_at, message:r.message, original:r.original ?? null,
    unread:Boolean(r.unread), version:r.version,
    ...(r.kind === "creator" ? {creatorName:r.display_name ?? null} : {}),
    ...(r.kind === "mine" ? {helpful:r.helpful} : {})
  }));
  const last = items.at(-1);
  return json({summary:counts.results[0], items,
    nextCursor:rows.results.length > limit ? last.at + "|" + last.id : null});
}

async function markDiscussionsRead(request, env) {
  const voter = getCookie(request, "value_voter");
  if (!isValidOwnerId(voter)) return json({error:"VOTER_REQUIRED"}, 401);
  const items = (await readJson(request))?.items;
  if (!Array.isArray(items) || !items.length || items.length > 24 ||
      !items.every(i => typeof i?.id === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(i.id) &&
        ((i.kind === "guest" && i.version === 1) ||
         (i.kind === "creator" && Number.isSafeInteger(i.version) && i.version > 0)))) {
    return json({error:"INVALID_RECEIPTS"}, 400);
  }
  const rate = await enforceRateLimit(env, request, "discussion-read", 90, 60);
  if (!rate.allowed) return rateLimited(rate.retryAfter);
  const author = await sha256Hex(voter);
  const updates = [];
  const creators = items.filter(i => i.kind === "creator");
  const guests = items.filter(i => i.kind === "guest");
  if (creators.length) {
    // A stale tab must never acknowledge a newer edit, even within one second.
    updates.push(env.DB.prepare(`
      UPDATE post_comments AS c SET creator_read_version = creator_reply_version
      WHERE c.author_hash = ?1 AND c.status = 'visible' AND ${visibleThread}
        AND c.creator_replied_at IS NOT NULL AND c.creator_read_version < c.creator_reply_version
        AND (c.id, c.creator_reply_version) IN (VALUES ${creators.map(() => "(?,?)").join(",")})
        AND EXISTS (SELECT 1 FROM posts p WHERE p.id = c.post_id AND p.status = 'active')
    `).bind(author, ...creators.flatMap(i => [i.id, i.version])));
  }
  if (guests.length) {
    updates.push(env.DB.prepare(`
      UPDATE post_comments AS c SET parent_read_at = CURRENT_TIMESTAMP
      WHERE c.status = 'visible' AND c.parent_read_at IS NULL AND c.author_hash <> ?1
        AND c.id IN (${guests.map(() => "?").join(",")})
        AND EXISTS (
          SELECT 1 FROM post_comments root JOIN posts p ON p.id = root.post_id AND p.status = 'active'
          WHERE root.id = c.parent_id AND root.post_id = c.post_id AND root.parent_id IS NULL
            AND root.status = 'visible' AND root.author_hash = ?1
        )
    `).bind(author, ...guests.map(i => i.id)));
  }
  const results = await env.DB.batch([...updates, discussionSummary(env.DB, author)]);
  const counts = results.pop();
  return json({updated:results.reduce((n,r) => n + r.meta.changes, 0), summary:counts.results[0]});
}

async function listEstimates(request, db, url, summaryOnly) {
  const state = url.searchParams.get("state") ?? "all";
  const filters = {
    all: "1",
    waiting: `${estimateProgress} < ${MIN_REVEAL_VOTES}`,
    almost: `${estimateProgress} = ${MIN_REVEAL_VOTES - 1}`,
    revealed: `${estimateProgress} = ${MIN_REVEAL_VOTES}`,
    unread: `mine.reveal_seen_at IS NULL AND ${estimateProgress} = ${MIN_REVEAL_VOTES}`
  };
  if (!Object.hasOwn(filters, state)) return json({ error: "INVALID_FILTER" }, 400);
  const before = url.searchParams.get("before");
  const cursor = before?.match(/^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\|([A-Za-z0-9_-]{1,100})$/);
  if (before !== null && !cursor) return json({ error: "INVALID_CURSOR" }, 400);
  const voter = getCookie(request, "value_voter");
  if (!isValidOwnerId(voter)) {
    const summary = { total: 0, waiting: 0, almost: 0, revealed: 0, unread: 0 };
    return json(summaryOnly ? summary : { summary, items: [], nextCursor: null });
  }
  const summaryQuery = estimateSummary(db, voter);
  if (summaryOnly) return json(await summaryQuery.first());

  const pageQuery = estimatePage(db, voter, filters[state], cursor, ESTIMATE_PAGE_SIZE + 1);
  const [counts, page] = await db.batch([summaryQuery, pageQuery]);
  const items = page.results.slice(0, ESTIMATE_PAGE_SIZE).map(privateEstimate);
  const last = items.at(-1);
  return json({ summary: counts.results[0], items,
    nextCursor: page.results.length > ESTIMATE_PAGE_SIZE ? last.estimatedAt + "|" + last.id : null });
}

async function markEstimateResultsRead(request, env) {
  const voter = getCookie(request, "value_voter");
  if (!isValidOwnerId(voter)) return json({ error: "VOTER_REQUIRED" }, 401);
  const ids = (await readJson(request))?.ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > 50 || !ids.every(validId)) {
    return json({ error: "INVALID_IDS" }, 400);
  }
  const rate = await enforceRateLimit(env, request, "estimate-results-read", 90, 60);
  if (!rate.allowed) return rateLimited(rate.retryAfter);

  // The write checks both visibility and threshold, including when a stale tab
  // tries to acknowledge a paused post or a result that has not been revealed.
  const [update, counts] = await env.DB.batch([
    env.DB.prepare(`
      UPDATE bids AS mine SET reveal_seen_at = CURRENT_TIMESTAMP
      WHERE mine.voter_id = ? AND mine.post_id IN (${ids.map(() => "?").join(",")})
        AND mine.reveal_seen_at IS NULL
        AND EXISTS (SELECT 1 FROM posts p WHERE p.id = mine.post_id AND p.status = 'active')
        AND ${estimateProgress} = ${MIN_REVEAL_VOTES}
    `).bind(voter, ...ids),
    estimateSummary(env.DB, voter)
  ]);
  return json({ updated: update.meta.changes, summary: counts.results[0] });
}

const MARKET_DAYS = ["30", "90", "365"];
const BENCHMARK_PAGE_SIZE = 6;

// Rank only bids in the same period as the public market view. Include
// zero-bid posts for coverage and suppress prices before disclosure.
function marketPostStats(source) {
  return `ranked_bids AS (
    SELECT p.id, p.category, p.currency, b.amount_minor,
      ROW_NUMBER() OVER (PARTITION BY p.id ORDER BY b.amount_minor) AS position,
      COUNT(b.id) OVER (PARTITION BY p.id) AS total
    FROM ${source} p LEFT JOIN bids b ON b.post_id = p.id
      AND b.created_at >= datetime('now', ?) AND b.amount_minor IS NOT NULL
  ), post_stats AS (
    SELECT id, category, currency, COUNT(amount_minor) AS votes,
      CASE WHEN COUNT(amount_minor) >= ${MIN_REVEAL_VOTES} THEN
        ROUND(AVG(CASE WHEN position IN ((total + 1) / 2, (total + 2) / 2)
          THEN amount_minor END)) END AS median_minor
    FROM ranked_bids GROUP BY id, category, currency
  )`;
}

async function creatorBenchmarks(request, env, url) {
  const owner = await resolveOwnerHash(request,env.DB);
  if (!owner) return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
  const days = url.searchParams.get("days") ?? "90";
  const category = url.searchParams.get("category") ?? "";
  const currency = url.searchParams.get("currency") ?? "";
  const state = url.searchParams.get("state") ?? "all";
  const offset = url.searchParams.get("offset") ?? "0";
  const filters = { all: "1", waiting: `votes < ${MIN_REVEAL_VOTES}`, revealed: `votes >= ${MIN_REVEAL_VOTES}` };
  if (!MARKET_DAYS.includes(days) || (category && !ALLOWED_CATEGORIES.includes(category)) ||
      (currency && !ALLOWED_CURRENCIES.includes(currency)) || !Object.hasOwn(filters, state) ||
      !/^(0|[1-9]\d{0,4})$/.test(offset)) {
    return json({ error: "INVALID_BENCHMARK_FILTER" }, 400);
  }
  const rate = await enforceRateLimit(env, request, "creator-benchmarks", 45, 15 * 60);
  if (!rate.allowed) return rateLimited(rate.retryAfter);
  const ownerHash = owner;
  const since = `-${days} days`;
  // Scope peer ranking to the currency/category pairs in this page. No other
  // work by the same creator can contribute to the comparison group.
  const { results } = await env.DB.prepare(`
    WITH owned AS MATERIALIZED (
      SELECT p.id, p.title, p.category, p.currency, p.created_at,
        (SELECT COUNT(*) FROM bids b WHERE b.post_id=p.id AND b.created_at >= datetime('now', ?) AND b.amount_minor IS NOT NULL) AS votes
      FROM posts p WHERE p.owner_hash=? AND p.status='active' AND p.created_at >= datetime('now', ?)
        ${category ? "AND p.category=?" : ""} ${currency ? "AND p.currency=?" : ""}
    ), page AS MATERIALIZED (
      SELECT *, COUNT(*) OVER () AS total_owned,
        ROW_NUMBER() OVER (ORDER BY CASE WHEN votes < ${MIN_REVEAL_VOTES} THEN 0 ELSE 1 END,
          CASE WHEN votes < ${MIN_REVEAL_VOTES} THEN votes END DESC, created_at DESC, id DESC) AS priority
      FROM owned WHERE ${filters[state]} ORDER BY priority LIMIT ? OFFSET ?
    ), scopes AS (SELECT DISTINCT category, currency FROM page WHERE votes >= ${MIN_REVEAL_VOTES}),
    candidates AS (
      SELECT p.id, p.category, p.currency FROM posts p JOIN scopes s USING(category, currency)
      WHERE p.status='active' AND p.created_at >= datetime('now', ?)
        AND (p.owner_hash IS NULL OR p.owner_hash <> ?)
      UNION ALL
      SELECT id, category, currency FROM page WHERE votes >= ${MIN_REVEAL_VOTES}
    ), ${marketPostStats("candidates")},
    peers AS (
      SELECT category, currency, median_minor,
        ROW_NUMBER() OVER (PARTITION BY category, currency ORDER BY median_minor) AS n,
        COUNT(*) OVER (PARTITION BY category, currency) AS size
      FROM post_stats WHERE median_minor IS NOT NULL AND id NOT IN (SELECT id FROM page)
    ), benchmarks AS (
      SELECT category, currency, COUNT(*) AS sample,
        CASE WHEN COUNT(*) >= 3 THEN ROUND(AVG(CASE
          WHEN n IN ((size+1)/2, (size+2)/2) THEN median_minor END)) END AS peer_minor
      FROM peers GROUP BY category, currency
    )
    SELECT page.*, own.median_minor, bench.sample, bench.peer_minor
    FROM page LEFT JOIN post_stats own ON own.id = page.id
    LEFT JOIN benchmarks bench ON page.votes >= ${MIN_REVEAL_VOTES} AND page.category=bench.category AND page.currency=bench.currency
    ORDER BY priority
  `).bind(since, ownerHash, since, ...(category ? [category] : []), ...(currency ? [currency] : []),
    BENCHMARK_PAGE_SIZE, Number(offset), since, ownerHash, since).all();
  const items = results.map(row => {
    const scale = currencyScale(row.currency);
    const item = { id: row.id, title: row.title, category: row.category, currency: row.currency,
      votes: row.votes, remaining: Math.max(0, MIN_REVEAL_VOTES - row.votes) };
    if (item.remaining || row.median_minor == null) return item;
    return { ...item, median: row.median_minor / scale, peerPosts: row.sample || 0,
      peerMedian: row.peer_minor == null ? null : row.peer_minor / scale,
      gapPercent: row.peer_minor > 0 ? Math.round((row.median_minor - row.peer_minor) * 1000 / row.peer_minor) / 10 : null };
  });
  const total = results[0]?.total_owned ?? 0;
  const end = Number(offset) + items.length;
  return json({ days: Number(days), category, currency, state, total, items, limit: BENCHMARK_PAGE_SIZE, nextOffset: end < total ? end : null });
}

// The snapshot belongs to the time of first reporting, not the date of a
// transaction. Do not feed this self-reported data into market estimates.
function outcomeView(row, privateFields = false) {
  if (!row || !row.kind) return null;
  const scale = currencyScale(row.currency);
  return { kind: row.kind, currency: row.currency, source: "creator_reported",
    amount: row.amount_minor == null ? null : row.amount_minor / scale,
    snapshot: row.snapshot_minor == null ? null : {
      median: row.snapshot_minor / scale, votes: row.sample_count,
      difference: row.amount_minor == null ? null : (row.amount_minor - row.snapshot_minor) / scale
    }, recordedAt: row.recorded_at,
    ...(privateFields ? { shared: Boolean(row.shared), revision: row.revision } : {}) };
}

async function outcomeApi(request, env, url, ownerRoute, id) {
  const method = request.method;
  if (id != null && !validId(id)) return json({error:"INVALID_POST_ID"},400);
  if (!ownerRoute) {
    if (method !== "GET") return json({error:"METHOD_NOT_ALLOWED"},405);
    const rate = await enforceRateLimit(env,request,"outcome-public",80,15*60);
    if (!rate.allowed) return rateLimited(rate.retryAfter);
    // A missing, hidden, private or unrevealed result looks identical. Limit
    // the reveal check to five actual independent bid rows, not posts.votes.
    const row = await env.DB.prepare(`
      SELECT o.*, p.currency FROM creator_outcomes o JOIN posts p ON p.id=o.post_id
      WHERE p.id=? AND p.status='active' AND o.shared=1
        AND EXISTS (SELECT 1 FROM bids b WHERE b.post_id=p.id LIMIT 1 OFFSET 4)
    `).bind(id).first();
    return json({outcome: outcomeView(row)});
  }
  const owner = await resolveOwnerHash(request,env.DB);
  if (!owner) return json({error:"CREATOR_IDENTITY_REQUIRED"},401);
  if (id == null ? method !== "GET" : !["GET","PUT","DELETE"].includes(method)) return json({error:"METHOD_NOT_ALLOWED"},405);
  const read = method === "GET";
  const rate = await enforceRateLimit(env,request,read ? "outcome-owner-read" : "outcome-owner-write",read ? 90 : 30,15*60);
  if (!rate.allowed) return rateLimited(rate.retryAfter);
  const hash = owner;
  if (id == null) {
    const before = url.searchParams.get("before");
    const split = before == null ? null : before.match(/^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)\|([^|]{1,100})$/);
    if (before != null && (!split || !validId(split[2]))) return json({error:"INVALID_OUTCOME_CURSOR"},400);
    const parts = split ? [split[1],split[1],split[2]] : [];
    const rows = (await env.DB.prepare(`SELECT o.*, p.title, p.currency FROM posts p
      JOIN creator_outcomes o ON o.post_id=p.id WHERE p.owner_hash=?
      ${split ? "AND (o.recorded_at < ? OR (o.recorded_at=? AND o.post_id < ?))" : ""}
      ORDER BY o.recorded_at DESC,o.post_id DESC LIMIT 21`).bind(hash,...parts).all()).results;
    const page = rows.slice(0,20), last = page.at(-1);
    const summary = await env.DB.prepare(`SELECT COUNT(*) total,
      COALESCE(SUM(o.kind='sold'),0) sold, COALESCE(SUM(o.kind='not_sold'),0) notSold
      FROM posts p JOIN creator_outcomes o ON o.post_id=p.id WHERE p.owner_hash=?`).bind(hash).first();
    return json({items:page.map(row=>({postId:row.post_id,title:row.title,...outcomeView(row,true)})),
      summary, nextCursor:rows.length>20 ? last.recorded_at+"|"+last.post_id : null});
  }
  const post = await env.DB.prepare(`SELECT p.title,p.status,p.creator_paused,p.currency,o.*
    FROM posts p LEFT JOIN creator_outcomes o ON o.post_id=p.id WHERE p.id=? AND p.owner_hash=?`).bind(id,hash).first();
  if (!post) return json({error:"POST_NOT_FOUND"},404);
  if (read) return json({outcome:outcomeView(post,true),currency:post.currency,title:post.title,canShare:post.status==="active",canEdit:post.status==="active" || (post.status==="hidden" && !!post.creator_paused)});
  const body = await readJson(request);
  if (!body || !("revision" in Object(body)) || !(body.revision === null || (typeof body.revision === "string" && /^[a-f0-9]{32}$/.test(body.revision)))) return json({error:"INVALID_OUTCOME_REVISION"},400);
  if ((post.revision ?? null) !== body.revision) return json({error:"OUTCOME_CHANGED"},409);
  if (method === "DELETE") {
    if (!post.revision) return json({ok:true});
    const removed = await env.DB.prepare(`DELETE FROM creator_outcomes WHERE post_id=? AND revision=?
      AND EXISTS(SELECT 1 FROM posts WHERE id=? AND owner_hash=?) RETURNING post_id`).bind(id,body.revision,id,hash).first();
    return removed ? json({ok:true}) : json({error:"OUTCOME_CHANGED"},409);
  }
  if (!["sold","not_sold"].includes(body.kind) || typeof body.shared !== "boolean") return json({error:"INVALID_OUTCOME"},400);
  const amount = body.kind === "sold" ? parseMinorAmount(body.amount,post.currency) : null;
  if ((body.kind === "sold" && amount == null) || (body.kind === "not_sold" && body.amount != null)) return json({error:"INVALID_OUTCOME_AMOUNT"},400);
  if (post.status !== "active" && (post.status !== "hidden" || !post.creator_paused || body.shared)) return json({error:"OUTCOME_NOT_EDITABLE"},409);
  const revision = crypto.randomUUID().replaceAll("-","");
  const editable = "p.owner_hash=? AND (p.status='active' OR (p.status='hidden' AND p.creator_paused=1 AND ?=0))";
  let row;
  if (post.revision) {
    row = await env.DB.prepare(`UPDATE creator_outcomes SET kind=?,amount_minor=?,shared=?,revision=?
      WHERE post_id=? AND revision=? AND EXISTS(SELECT 1 FROM posts p WHERE p.id=? AND ${editable}) RETURNING *`)
      .bind(body.kind,amount,+body.shared,revision,id,body.revision,id,hash,+body.shared).first();
  } else {
    row = await env.DB.prepare(`WITH ranked AS (
      SELECT amount_minor,ROW_NUMBER() OVER(ORDER BY amount_minor,id) n,COUNT(*) OVER() total
      FROM bids WHERE post_id=? AND amount_minor IS NOT NULL
    ), snapshot AS (SELECT COUNT(*) n, CASE WHEN COUNT(*)>=5 THEN
      ROUND(AVG(CASE WHEN n IN ((total+1)/2,(total+2)/2) THEN amount_minor END)) END median FROM ranked)
    INSERT INTO creator_outcomes(post_id,kind,amount_minor,shared,revision,sample_count,snapshot_minor)
      SELECT p.id,?,?,?,?,s.n,s.median FROM posts p CROSS JOIN snapshot s WHERE p.id=? AND ${editable}
      ON CONFLICT(post_id) DO NOTHING RETURNING *`).bind(id,body.kind,amount,+body.shared,revision,id,hash,+body.shared).first();
  }
  return row ? json({outcome:outcomeView({...row,currency:post.currency},true)}) : json({error:"OUTCOME_CHANGED"},409);
}

// Public, creator-provided valuation context, not an inspection certificate.
// Category-specific evidence and research use the same controlled context vocabulary.
function evidenceInput(value,category) {
  if (value===undefined) return {description:"",limits:"",context:""};
  if (!value || typeof value!=="object" || Array.isArray(value) || !Object.hasOwn(EVIDENCE_CONTEXTS,category)) return null;
  const read=(key,max)=>{
    if(value[key]===undefined)return "";
    if(typeof value[key]!=="string")return null;
    const text=value[key].normalize("NFKC").replace(/\r\n?/g,"\n").trim();
    return text.length<=max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text) ? text:null;
  };
  const description=read("description",600),limits=read("limits",250),context=read("context",20);
  if(description===null || limits===null || context===null || (context && !EVIDENCE_CONTEXTS[category].includes(context)))return null;
  return {description,limits,context};
}
function evidenceView(row,owner=false) {
  return {description:row.evidence_description||"",limits:row.evidence_limits||"",context:row.evidence_context||"",
    updatedAt:row.evidence_updated_at||null,priorEstimates:!!row.evidence_prior_estimates,
    ...(owner?{revision:row.evidence_revision||null}:{})};
}
function evidenceSummary(row) {
  if(!row.evidence_context&&!row.evidence_description&&!row.evidence_limits&&!row.evidence_prior_estimates)return {};
  return {evidenceSummary:{context:row.evidence_context||"",snippet:(row.evidence_description||row.evidence_limits||"").slice(0,90),priorEstimates:!!row.evidence_prior_estimates}};
}
async function manageEvidence(request,env,id) {
  if(!validId(id))return json({error:"INVALID_POST_ID"},400);
  if(!["GET","PUT"].includes(request.method))return json({error:"METHOD_NOT_ALLOWED"},405);
  const owner=await resolveOwnerHash(request,env.DB);
  if(!owner)return json({error:"CREATOR_IDENTITY_REQUIRED"},401);
  const rate=await enforceRateLimit(env,request,request.method==="GET"?"evidence-read":"evidence-write",request.method==="GET"?90:20,15*60);
  if(!rate.allowed)return rateLimited(rate.retryAfter);
  const hash=owner;
  const editable="(status='active' OR (status='hidden' AND creator_paused=1))";
  const post=await env.DB.prepare(`SELECT title,category,evidence_description,evidence_limits,evidence_context,evidence_revision,evidence_updated_at,evidence_prior_estimates FROM posts WHERE id=? AND owner_hash=? AND ${editable}`).bind(id,hash).first();
  if(!post)return json({error:"POST_NOT_FOUND_OR_NOT_EDITABLE"},404);
  if(request.method==="GET")return json({title:post.title,category:post.category,evidence:evidenceView(post,true)});
  const body=await readJson(request);
  if(!body || !(body.revision===null || (typeof body.revision==="string" && /^[a-f0-9]{32}$/.test(body.revision))) || body.evidence===undefined)return json({error:"INVALID_EVIDENCE"},400);
  const value=evidenceInput(body.evidence,post.category);
  if(!value)return json({error:"INVALID_EVIDENCE"},400);
  const prev=evidenceView(post,true);
  if(prev.revision!==body.revision)return json({error:"EVIDENCE_CHANGED"},409);
  if(value.description===prev.description&&value.limits===prev.limits&&value.context===prev.context)return json({evidence:prev});
  // Compare versions and actual bid rows in the same update.
  const next=await env.DB.prepare(`UPDATE posts SET evidence_description=?,evidence_limits=?,evidence_context=?,
    evidence_revision=?,evidence_updated_at=CURRENT_TIMESTAMP,
    evidence_prior_estimates=CASE WHEN EXISTS(SELECT 1 FROM bids WHERE bids.post_id=posts.id) THEN 1 ELSE evidence_prior_estimates END
    WHERE id=? AND owner_hash=? AND evidence_revision IS ? AND ${editable}
    RETURNING evidence_description,evidence_limits,evidence_context,evidence_revision,evidence_updated_at,evidence_prior_estimates`)
    .bind(value.description,value.limits,value.context,crypto.randomUUID().replaceAll("-",""),id,hash,body.revision).first();
  return next?json({evidence:evidenceView(next,true)}):json({error:"EVIDENCE_CHANGED"},409);
}

// Watchlist rows are scoped exclusively to the recoverable owner cookie.
// Acknowledgements identify a saved incarnation and the actually displayed
// progress/revision; acknowledging stale UI cannot consume a later update.
const watchProgress="(SELECT COUNT(*) FROM (SELECT 1 FROM bids b WHERE b.post_id=saved_posts.post_id LIMIT 5))";
const validWatchToken=value=>typeof value==="string" && /^[a-f0-9]{32}$/.test(value);
async function watchlistApi(request,env,url,action) {
  const owner=await resolveOwnerHash(request,env.DB);
  if(!owner)return json({error:"CREATOR_IDENTITY_REQUIRED"},401);
  if((action==="list"&&request.method!=="GET") || (action!=="list"&&request.method!=="POST"))return json({error:"METHOD_NOT_ALLOWED"},405);
  const rate=await enforceRateLimit(env,request,action==="list"?"watchlist-read":"watchlist-write",action==="list"?120:60,15*60);
  if(!rate.allowed)return rateLimited(rate.retryAfter);
  const hash=owner;
  if(action==="list"){
    const summaryOnly=url.searchParams.get("summary");
    if(summaryOnly!==null&&summaryOnly!=="1")return json({error:"INVALID_WATCH_FILTER"},400);
    // No hidden post text, version or progress crosses the API boundary.
    const rows=(await env.DB.prepare(`SELECT s.post_id,s.created_at,s.watch_progress,s.watch_revision,s.watch_generation,
      CASE WHEN p.status='active' THEN 1 ELSE 0 END AS available,
      CASE WHEN p.status='active' THEN p.title END AS title,
      CASE WHEN p.status='active' THEN p.category END AS category,
      CASE WHEN p.status='active' THEN p.currency END AS currency,
      CASE WHEN p.status='active' THEN p.evidence_revision END AS revision,
      CASE WHEN p.status='active' THEN (SELECT COUNT(*) FROM (SELECT 1 FROM bids b WHERE b.post_id=s.post_id LIMIT 5)) END AS progress
      FROM saved_posts s LEFT JOIN posts p ON p.id=s.post_id WHERE s.owner_hash=?
      ORDER BY s.created_at DESC,s.post_id DESC LIMIT 101`).bind(hash).all()).results||[];
    const items=rows.slice(0,100).map(r=>{
      if(!r.available)return {id:r.post_id,savedAt:r.created_at,available:false};
      const progress=Number(r.progress),revealed=progress===5;
      const updates={near:progress===4 && r.watch_progress<4,
        revealed:revealed && r.watch_progress<5,evidence:(r.revision||null)!==(r.watch_revision||null)};
      return {id:r.post_id,savedAt:r.created_at,available:true,title:r.title,category:r.category,currency:r.currency,
        progress,revealed,updates,unread:Object.values(updates).some(Boolean),
        receipt:{id:r.post_id,generation:r.watch_generation,progress,revision:r.revision||null}};
    });
    const summary={total:items.length,available:0,unavailable:0,unread:0,near:0,revealed:0};
    for(const row of items){if(row.available){summary.available++;if(row.unread)summary.unread++;if(row.progress===4)summary.near++;if(row.revealed)summary.revealed++}else summary.unavailable++}
    return json({summary,limit:30,truncated:rows.length>100,...(!summaryOnly?{items}:{})});
  }
  if(action==="clear-unavailable") {
    const body=await readJson(request);
    if(body?.confirm!==true)return json({error:"CONFIRM_CLEANUP"},400);
    const changed=await env.DB.prepare(`DELETE FROM saved_posts WHERE owner_hash=?
      AND NOT EXISTS(SELECT 1 FROM posts p WHERE p.id=saved_posts.post_id AND p.status='active')`).bind(hash).run();
    return json({removed:Number(changed.meta?.changes||0)});
  }
  const receipts=(await readJson(request))?.receipts;
  if(!Array.isArray(receipts)||!receipts.length||receipts.length>30||receipts.some(r=>!validId(r?.id)||
      !validWatchToken(r.generation)||!Number.isInteger(r.progress)||r.progress<0||r.progress>5||
      !(r.revision===null||validWatchToken(r.revision)))||new Set(receipts.map(r=>r.id)).size!==receipts.length)return json({error:"INVALID_WATCH_RECEIPTS"},400);
  const writes=receipts.map(r=>env.DB.prepare(`UPDATE saved_posts SET watch_progress=MAX(watch_progress,?),
      watch_revision=CASE WHEN EXISTS(SELECT 1 FROM posts p WHERE p.id=saved_posts.post_id AND p.evidence_revision IS ?) THEN ? ELSE watch_revision END
      WHERE owner_hash=? AND post_id=? AND watch_generation=?
      AND EXISTS(SELECT 1 FROM posts p WHERE p.id=saved_posts.post_id AND p.status='active')
      AND ? <= ${watchProgress}
      AND (watch_progress<? OR (watch_revision IS NOT ? AND EXISTS(
        SELECT 1 FROM posts p WHERE p.id=saved_posts.post_id AND p.evidence_revision IS ?)))`)
    .bind(r.progress,r.revision,r.revision,hash,r.id,r.generation,r.progress,r.progress,r.revision,r.revision));
  const results=await env.DB.batch(writes);
  return json({updated:results.reduce((n,r)=>n+Number(r.meta?.changes||0),0)});
}

// A signal of potential interest is intentionally not a message, order,
// reservation, price offer or contract. It must never enter market statistics.
const INTENT_TOPICS=["general","details","scope","timing","handoff"];
const INTENT_REPLIES={acknowledged:["reviewing","see_details","discussion"],declined:["unavailable","capacity","mismatch"]};
const INTENT_STATES=["pending","acknowledged","declined","closed"];
const intentVersion=()=>crypto.randomUUID().replaceAll("-","");
const validIntentVersion=value=>typeof value==="string"&&/^[a-f0-9]{32}$/.test(value);
const intentReveal="EXISTS(SELECT 1 FROM bids b WHERE b.post_id=p.id LIMIT 1 OFFSET 4)";
const intentOpen="p.status='active' AND p.intake_open=1 AND p.intake_revision IS NOT NULL AND p.owner_hash IS NOT NULL AND "+intentReveal;
const intentUnread="i.state<>'pending' AND i.seen_revision IS NOT i.revision";
function intentView(row) {
  return {id:row.id,kind:row.kind,state:row.state,revision:row.revision,createdAt:row.created_at,updatedAt:row.updated_at,
    ...(row.post_status && row.post_status!=="active"?{}:{topic:row.topic,responseCode:row.response_code}),
    unread:row.state!=="pending"&&row.seen_revision!==row.revision};
}
async function intentCounts(db,hash) {
  const r=await db.prepare(`WITH owned AS (
    SELECT i.kind,i.state,${intentOpen} AS open FROM posts p JOIN post_intents i ON i.post_id=p.id WHERE p.owner_hash=?
  ) SELECT COUNT(*) creatorTotal,
    COALESCE(SUM(state='pending' AND open),0) creatorPending,
    COALESCE(SUM(state='pending' AND open AND kind='ready'),0) creatorReady,
    COALESCE(SUM(state='acknowledged'),0) creatorAcknowledged,
    COALESCE(SUM(state='declined'),0) creatorDeclined,
    COALESCE(SUM(state='closed'),0) creatorClosed,
    (SELECT COUNT(*) FROM post_intents i WHERE i.visitor_hash=? AND ${intentUnread}) visitorUnread
    FROM owned`).bind(hash,hash).first();
  return Object.fromEntries(["creatorTotal","creatorPending","creatorReady","creatorAcknowledged","creatorDeclined","creatorClosed","visitorUnread"].map(key=>[key,Number(r?.[key]||0)]));
}
async function intakeApi(request,env,url,id,manage) {
  if(!validId(id))return json({error:"INVALID_POST_ID"},400);
  const owner=await resolveOwnerHash(request,env.DB),hash=owner||null;
  if(manage&&!hash)return json({error:"CREATOR_IDENTITY_REQUIRED"},401);
  if(!["GET",...(manage?["PUT"]:["POST"])].includes(request.method))return json({error:"METHOD_NOT_ALLOWED"},405);
  const rate=await enforceRateLimit(env,request,request.method==="GET"?"intake-read":"intake-write",request.method==="GET"?120:40,15*60);
  if(!rate.allowed)return rateLimited(rate.retryAfter);
  if(manage) {
    const post=await env.DB.prepare(`SELECT p.title,p.intake_open,p.intake_revision,
      ${intentReveal} AS mature FROM posts p WHERE p.id=? AND p.owner_hash=? AND p.status='active'`).bind(id,hash).first();
    if(!post)return json({error:"POST_NOT_FOUND_OR_NOT_EDITABLE"},404);
    if(request.method==="GET")return json({title:post.title,open:!!post.intake_open,revision:post.intake_revision||null,mature:!!post.mature});
    const body=await readJson(request);
    if(typeof body?.open!=="boolean"||!(body.revision===null||validIntentVersion(body.revision)))return json({error:"INVALID_INTAKE"},400);
    const version=intentVersion();
    const change=await env.DB.prepare(`UPDATE posts SET intake_revision=CASE WHEN intake_open=? THEN intake_revision ELSE ? END,intake_open=?
      WHERE id=? AND owner_hash=? AND status='active' AND intake_revision IS ? RETURNING intake_open,intake_revision`)
      .bind(+body.open,version,+body.open,id,hash,body.revision).first();
    return change?json({open:!!change.intake_open,revision:change.intake_revision||null}):json({error:"INTAKE_CHANGED"},409);
  }
  const post=await env.DB.prepare(`SELECT p.owner_hash,p.intake_revision,${intentOpen} AS open
      FROM posts p WHERE p.id=? AND p.status='active'`).bind(id).first();
  if(!post)return json({error:"POST_NOT_FOUND"},404);
  const isCreator=!!hash&&post.owner_hash===hash;
  const own=hash&&!isCreator?await env.DB.prepare("SELECT * FROM post_intents WHERE post_id=? AND visitor_hash=?").bind(id,hash).first():null;
  if(request.method==="GET")return json({open:!!post.open,intakeRevision:post.open?post.intake_revision:null,isCreator,
    ownIntent:own?intentView(own):null});
  if(!hash)return json({error:"CREATOR_IDENTITY_REQUIRED"},401);
  if(isCreator)return json({error:"OWN_POST"},403);
  if(!post.open)return json({error:"INTAKE_CLOSED"},409);
  const body=await readJson(request);
  const topic=body?.topic===undefined?(own?.state==="pending"?own.topic:"general"):body.topic;
  if(!INTENT_TOPICS.includes(topic)||!["ready","exploring"].includes(body?.kind)||!validIntentVersion(body.intakeRevision)||
    !(body.revision===null||validIntentVersion(body.revision)))return json({error:"INVALID_INTENT"},400);
  if(body.intakeRevision!==post.intake_revision||(own?.revision||null)!==body.revision)return json({error:"INTENT_CHANGED"},409);
  const eligible=`${intentOpen} AND p.intake_revision=? AND p.owner_hash<>?`;
  let row;
  try{
    if(own){
      // Pending choices can change; closed signals may be explicitly submitted
      // again. Acknowledged/declined requests are never silently reopened.
      row=await env.DB.prepare(`UPDATE post_intents SET
        revision=CASE WHEN state='pending' AND kind=? AND topic=? THEN revision ELSE ? END,
        updated_at=CASE WHEN state='pending' AND kind=? AND topic=? THEN updated_at ELSE CURRENT_TIMESTAMP END,
        kind=?,topic=?,state='pending',seen_revision=NULL,response_code=NULL
        WHERE id=? AND visitor_hash=? AND revision=? AND state IN ('pending','closed')
          AND EXISTS(SELECT 1 FROM posts p WHERE p.id=post_intents.post_id AND ${eligible})
        RETURNING *`).bind(body.kind,topic,intentVersion(),body.kind,topic,body.kind,topic,own.id,hash,body.revision,body.intakeRevision,hash).first();
    }else{
      row=await env.DB.prepare(`INSERT INTO post_intents(id,post_id,visitor_hash,kind,topic,state,revision)
         SELECT ?,p.id,?,?,?,'pending',? FROM posts p WHERE p.id=? AND ${eligible}
         ON CONFLICT(post_id,visitor_hash) DO NOTHING RETURNING *`)
        .bind(crypto.randomUUID(),hash,body.kind,topic,intentVersion(),id,body.intakeRevision,hash).first();
    }
  }catch(e){
    const msg=String(e?.message||"");
    for(const code of ["INTENT_VISITOR_LIMIT","INTENT_POST_LIMIT"])if(msg.includes(code))return json({error:code},409);
    throw e;
  }
  return row?json({intent:intentView(row)}):json({error:"INTENT_CHANGED"},409);
}
async function creatorWorkload(db,hash) {
  const rows=await db.prepare(`SELECT p.id AS postId,p.title,COUNT(*) AS pending,
      SUM(i.kind='ready') AS ready,SUM(i.updated_at<=datetime('now','-48 hours')) AS waiting,
      MIN(i.updated_at) AS oldest,
      SUM(i.topic='general') AS general,SUM(i.topic='details') AS details,SUM(i.topic='scope') AS scope,
      SUM(i.topic='timing') AS timing,SUM(i.topic='handoff') AS handoff
    FROM posts p JOIN post_intents i ON i.post_id=p.id AND i.state='pending'
    WHERE p.owner_hash=? AND ${intentOpen}
    GROUP BY p.id,p.title ORDER BY waiting DESC,oldest ASC,p.id ASC LIMIT 6`).bind(hash).all();
  return rows.results||[];
}
// A single matched snapshot guards the whole selection. A withdrawn, edited,
// already handled or out-of-scope row disqualifies the entire update.
async function respondToSelection(db,hash,body) {
  const rows=body?.items;
  if(!validId(body?.postId)||!Array.isArray(rows)||rows.length<1||rows.length>20||
      rows.some(r=>!isValidOwnerId(r?.id)||!validIntentVersion(r?.revision))||
      new Set(rows.map(r=>r.id)).size!==rows.length||
      !["acknowledged","declined"].includes(body.state)||!INTENT_REPLIES[body.state].includes(body.responseCode)){
    return json({error:"INVALID_INTENT_BATCH"},400);
  }
  const updated=await db.prepare(`WITH chosen(id,revision) AS (VALUES ${rows.map(()=>"(?,?)").join(",")}),
    matched AS MATERIALIZED (
      SELECT i.id FROM chosen c JOIN post_intents i ON i.id=c.id AND i.revision=c.revision
      JOIN posts p ON p.id=i.post_id
      WHERE i.state='pending' AND p.id=? AND p.owner_hash=? AND ${intentOpen}
    )
    UPDATE post_intents SET state=?,response_code=?,revision=lower(hex(randomblob(16))),updated_at=CURRENT_TIMESTAMP
    WHERE id IN (SELECT id FROM matched) AND (SELECT COUNT(*) FROM matched)=?
    RETURNING id`).bind(...rows.flatMap(r=>[r.id,r.revision]),body.postId,hash,body.state,body.responseCode,rows.length).all();
  return updated.results.length===rows.length?json({updated:rows.length}):json({error:"INTENT_BATCH_CHANGED"},409);
}
async function privateIntents(request,env,url,id,action) {
  const owner=await resolveOwnerHash(request,env.DB);
  if(!owner)return json({error:"CREATOR_IDENTITY_REQUIRED"},401);
  if(action==="list"?request.method!=="GET":request.method!==(action==="withdraw"?"DELETE":"POST"))return json({error:"METHOD_NOT_ALLOWED"},405);
  const hash=owner;
  const rate=await enforceRateLimit(env,request,action==="list"?"intent-desk-read":"intent-desk-write",action==="list"?120:40,15*60);
  if(!rate.allowed)return rateLimited(rate.retryAfter);
  if(action==="list"){
    const summary=url.searchParams.get("summary");
    if(summary==="1")return json({counts:await intentCounts(env.DB,hash)});
    if(summary!==null)return json({error:"INVALID_INTENT_FILTER"},400);
    const role=url.searchParams.get("role")||"creator";
    const state=url.searchParams.get("state")||"all",before=url.searchParams.get("before");
    const cursor=before?.match(/^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)\|([0-9a-f-]{36})$/);
    if(!["creator","visitor"].includes(role)||!(state==="all"||INTENT_STATES.includes(state)||(role==="visitor"&&state==="unread"))||
       (before!==null&&!cursor))return json({error:"INVALID_INTENT_FILTER"},400);
    const kind=url.searchParams.get("kind"),topic=url.searchParams.get("topic"),post=url.searchParams.get("post");
    if((kind!==null&&!["ready","exploring"].includes(kind))||(topic!==null&&!INTENT_TOPICS.includes(topic))||
      (post!==null&&(!validId(post)||role!=="creator")))return json({error:"INVALID_INTENT_FILTER"},400);
    const conditions=[role==="creator"?"p.owner_hash=?":"i.visitor_hash=?"],args=[hash];
    if(state==="unread")conditions.push(intentUnread);
    else if(state!=="all"){conditions.push("i.state=?");args.push(state)}
    if(kind){conditions.push("i.kind=?");args.push(kind)}
    if(topic){conditions.push("i.topic=? AND p.status='active'");args.push(topic)}
    if(post){conditions.push("p.id=? AND p.status='active'");args.push(post)}
    // Work oldest pending requests first. History and visitor updates stay newest first.
    const fifo=role==="creator"&&state==="pending";
    if(cursor){
      const op=fifo?">":"<";
      conditions.push(`(i.updated_at ${op} ? OR (i.updated_at=? AND i.id ${op} ?))`);
      args.push(cursor[1],cursor[1],cursor[2]);
    }
    const page=(await env.DB.prepare(`SELECT i.*,p.status AS post_status,
        CASE WHEN p.status='active' THEN p.title END AS title,
        CASE WHEN p.status='active' THEN p.category END AS category,
        CASE WHEN p.status='active' THEN p.id END AS public_id,
        ${intentOpen} AS open
        FROM post_intents i JOIN posts p ON p.id=i.post_id WHERE ${conditions.join(" AND ")}
        ORDER BY ${fifo?"i.updated_at ASC,i.id ASC":"i.updated_at DESC,i.id DESC"} LIMIT 21`)
      .bind(...args).all()).results||[];
    const items=page.slice(0,20).map(r=>({ ...intentView(r),
      available:r.post_status==="active",open:!!r.open,
      ...(r.post_status==="active"?{postId:r.public_id,title:r.title,category:r.category}:{})}));
    // The responder's inbox has no visitor identity or seen-state metadata.
    if(role==="creator")for(const r of items)delete r.unread;
    const last=items.at(-1);
    const workload=role==="creator"&&!cursor?await creatorWorkload(env.DB,hash):undefined;
    return json({items,workload,counts:await intentCounts(env.DB,hash),nextCursor:page.length>20?last.updatedAt+"|"+last.id:null});
  }
  if(action==="batch")return respondToSelection(env.DB,hash,await readJson(request));
  if(!isValidOwnerId(id))return json({error:"INVALID_INTENT_ID"},400);
  const body=await readJson(request);
  if(!validIntentVersion(body?.revision))return json({error:"INVALID_INTENT"},400);
  let row;
  if(action==="respond"){
    if(!["acknowledged","declined"].includes(body.state))return json({error:"INVALID_INTENT"},400);
    const code=body.responseCode??null;
    if(code!==null&&!INTENT_REPLIES[body.state].includes(code))return json({error:"INVALID_INTENT_RESPONSE"},400);
    row=await env.DB.prepare(`UPDATE post_intents SET state=?,response_code=?,revision=?,updated_at=CURRENT_TIMESTAMP
      WHERE id=? AND revision=? AND state='pending'
      AND EXISTS(SELECT 1 FROM posts p WHERE p.id=post_intents.post_id AND p.owner_hash=? AND ${intentOpen}) RETURNING id`)
      .bind(body.state,code,intentVersion(),id,body.revision,hash).first();
  }else if(action==="withdraw"){
    row=await env.DB.prepare("DELETE FROM post_intents WHERE id=? AND visitor_hash=? AND revision=? RETURNING id")
      .bind(id,hash,body.revision).first();
  }else{
    const result=await env.DB.prepare(`UPDATE post_intents SET seen_revision=revision
      WHERE id=? AND visitor_hash=? AND revision=? AND state<>'pending' AND seen_revision IS NOT revision`).bind(id,hash,body.revision).run();
    return json({updated:Number(result.meta?.changes||0)});
  }
  return row?json({ok:true}):json({error:"INTENT_CHANGED_OR_UNAVAILABLE"},409);
}

// Search results and saved-search alerts share the same visibility and matching rules.
function discoveryFilters(params) {
  const query = (params.get("q") || "").normalize("NFKC").trim().slice(0, 100);
  // Treat space-separated terms as an AND query across title, category, currency and optional evidence.
  // This makes multi-word product searches useful without requiring a heavyweight search service.
  const searchTerms = [...new Set(query.split(/\s+/).filter(Boolean))].slice(0, 5);
  const category = params.get("category") || "";
  const currency = params.get("currency") || "";
  const reveal = params.get("reveal") || "all";
  const media = params.get("media") || "all";
  const minVotesRaw = params.get("minVotes") || "0";
  const subcategory=params.get("subcategory")||"";
  if(params.getAll("subcategory").length>1||!validSubcategory(category,subcategory,true))return null;
  const age = params.get("age") || "all";
  const sort = params.get("sort") || "newest";
  if (!["", ...ALLOWED_CATEGORIES].includes(category) ||
      !["", ...ALLOWED_CURRENCIES].includes(currency) ||
      !["all", "revealed", "waiting", "eligible", "accepting"].includes(reveal) ||
      !["all", "with-image"].includes(media) ||
      !["0", "5", "10", "20"].includes(minVotesRaw) ||
      !["all", "1d", "7d", "30d", "90d", "365d"].includes(age) ||
      !["newest", "trending", "for-you", "views", "votes", "price-low", "price-high", "disagreement", "quality", "relevance", "near-reveal"].includes(sort)) {
    return null;
  }

  return {q:query,category,currency,reveal,media,minVotes:minVotesRaw,age,sort,searchTerms,...(subcategory?{subcategory}:{})};
}
function discoveryWhere(request, viewerHash, filters, snapshotCreatedAt="", snapshotId="") {
  const {category,currency,reveal,media,minVotes,age,sort,searchTerms,subcategory}=filters;
  const filterClauses = ["p.status = 'active'"];
  const filterArgs = [];
  if (snapshotCreatedAt && snapshotId) {
    filterClauses.push("(p.created_at < ? OR (p.created_at = ? AND p.id <= ?))");
    filterArgs.push(snapshotCreatedAt, snapshotCreatedAt, snapshotId);
  }
  for (const term of searchTerms) {
    filterClauses.push(`(instr(lower(p.title), lower(?)) > 0
      OR instr(lower(p.category), lower(?)) > 0
      OR instr(lower(p.currency || char(10) || p.evidence_description || char(10) || p.evidence_limits), lower(?)) > 0)`);
    filterArgs.push(term, term, term);
  }
  if (category) {
    filterClauses.push("p.category = ?");
    filterArgs.push(category);
  }
  if(subcategory){filterClauses.push("p.subcategory = ?");filterArgs.push(subcategory==="unclassified"?"":subcategory);}
  if (currency) {
    filterClauses.push("p.currency = ?");
    filterArgs.push(currency);
  }
  if (reveal === "revealed") {
    filterClauses.push(`(SELECT COUNT(*) FROM bids vote_filter WHERE vote_filter.post_id = p.id) >= ${MIN_REVEAL_VOTES}`);
  } else if (reveal === "waiting" || reveal === "eligible") {
    filterClauses.push(`(SELECT COUNT(*) FROM bids vote_filter WHERE vote_filter.post_id = p.id) < ${MIN_REVEAL_VOTES}`);
  }
  if (reveal === "accepting") {
    // Enforce maturity against real estimates. Do not surface counts or visitor records.
    filterClauses.push(intentOpen);
    filterClauses.push("NOT EXISTS (SELECT 1 FROM post_intents q WHERE q.post_id=p.id AND q.state='pending' LIMIT 1 OFFSET 99)");
    if (viewerHash) {
      filterClauses.push("p.owner_hash<>? AND NOT EXISTS (SELECT 1 FROM post_intents q WHERE q.post_id=p.id AND q.visitor_hash=? AND q.state<>'closed')");
      filterArgs.push(viewerHash,viewerHash);
    }
  }
  if (reveal === "eligible") {
    const voter = getCookie(request, "value_voter");
    if (voter) {
      filterClauses.push("NOT EXISTS (SELECT 1 FROM bids own WHERE own.post_id = p.id AND own.voter_id = ?)");
      filterArgs.push(voter);
    }
    if (viewerHash) {
      filterClauses.push("COALESCE(p.owner_hash, '') <> ?");
      filterArgs.push(viewerHash);
    }
  }
  if (media === "with-image") filterClauses.push("(p.image_key IS NOT NULL AND p.image_key <> '')");
  if (minVotes > 0) {
    filterClauses.push("(SELECT COUNT(*) FROM bids vote_filter WHERE vote_filter.post_id = p.id) >= ?");
    filterArgs.push(Number(minVotes));
  }
  const ageModifier = { "1d": "-1 day", "7d": "-7 days", "30d": "-30 days", "90d": "-90 days", "365d": "-365 days" }[age];
  if (ageModifier) filterClauses.push(`p.created_at >= datetime('now', '${ageModifier}')`);
  if (sort === "for-you") {
    filterClauses.push("COALESCE(p.owner_hash, '') <> ?");
    filterArgs.push(viewerHash);
  }
  const filterSql = filterClauses.join(" AND ");
  return {filterSql,filterArgs};
}

// These metadata-only checks never inspect user records, secrets or binding IDs.
export async function readinessState(env, guarded=false, hostname="") {
  try {
    const schema = await env.DB.prepare(`
      SELECT
        (SELECT COUNT(*) FROM pragma_table_info('posts') WHERE name IN
          ('id','title','category','status','created_at','views')) AS catalog,
        (SELECT COUNT(*) FROM pragma_table_info('posts') WHERE name IN
          ('currency','ask_minor','owner_hash','image_key','creator_paused')) AS publication,
        (SELECT COUNT(*) FROM pragma_table_info('bids') WHERE name IN
          ('post_id','voter_id','amount_minor','reveal_seen_at')) AS estimates,
        (SELECT COUNT(*) FROM pragma_table_info('saved_posts') WHERE name IN
          ('post_id','owner_hash','created_at')) AS saves,
        (SELECT COUNT(*) FROM pragma_table_info('post_comments') WHERE name IN
          ('creator_reply_version','creator_read_version','parent_read_at','creator_hidden')) AS discussions,
        (SELECT COUNT(*) FROM pragma_table_info('creator_outcomes') WHERE name IN
          ('post_id','kind','amount_minor','shared','sample_count','snapshot_minor','revision','recorded_at')) AS outcomes,
        EXISTS(SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='creator_outcomes_revoke_after_hide') AS revokes,
        (SELECT COUNT(*) FROM pragma_table_info('posts') WHERE name IN
          ('evidence_description','evidence_limits','evidence_context','evidence_revision','evidence_updated_at','evidence_prior_estimates')) AS evidence,
        (SELECT COUNT(*) FROM pragma_table_info('saved_posts') WHERE name IN ('watch_progress','watch_revision','watch_generation')) AS watchlist,
        (SELECT COUNT(*) FROM sqlite_master WHERE type='trigger' AND name IN ('saved_watch_initialize','saved_watch_cap')) AS watch_triggers,
        (SELECT COUNT(*) FROM pragma_table_info('posts') WHERE name IN ('intake_open','intake_revision')) AS intake,
        (SELECT COUNT(*) FROM pragma_table_info('post_intents') WHERE name IN ('id','post_id','visitor_hash','kind','state','revision','seen_revision','created_at','updated_at','topic','response_code')) AS intents,
        (SELECT COUNT(*) FROM sqlite_master WHERE type='trigger' AND name IN ('intake_explicit_close','intake_hidden_close','intents_visitor_cap','intents_pending_cap','intents_reopen_cap','intents_clear_closed_response')) AS intent_triggers,
        (SELECT COUNT(*) FROM pragma_table_info('saved_searches') WHERE name IN ('id','owner_hash','criteria','ordering','start_seq','paused','revision','created_at')) AS searches,
        (SELECT COUNT(*) FROM pragma_table_info('discovery_events') WHERE name IN ('seq','token','post_id','milestone','recorded_at')) AS events,
        (SELECT COUNT(*) FROM pragma_table_info('search_receipts') WHERE name IN ('search_id','event_seq')) AS receipts,
        (SELECT COUNT(*) FROM sqlite_master WHERE type='trigger' AND name IN ('search_quota','discovery_posted','discovery_estimates','discovery_intake','discovery_unavailable','discovery_prune')) AS search_triggers,
        (SELECT COUNT(*) FROM pragma_table_info('owner_credentials') WHERE name IN ('owner_hash','session_hash','recovery_hash','session_expires_at','updated_at')) AS credentials,
        (SELECT COUNT(*) FROM pragma_table_info('recovery_candidates') WHERE name IN ('key_hash','expires_at')) AS recovery_candidates,
        (SELECT COUNT(*) FROM sqlite_master WHERE type='trigger' AND name IN ('owner_credential_consume_insert','owner_credential_consume_update')) AS credential_triggers
    `).first();
    const checks = { catalog:schema.catalog === 6, publication:schema.publication === 5,
      estimates:schema.estimates === 4, saves:schema.saves === 3, discussions:schema.discussions === 4, outcomes:schema.outcomes === 8 && schema.revokes === 1, evidence:schema.evidence === 6, watchlist:schema.watchlist === 3 && schema.watch_triggers === 2, intents:schema.intake === 2 && schema.intents === 11 && schema.intent_triggers === 6, identity:schema.credentials===5&&schema.recovery_candidates===2&&schema.credential_triggers===2 };
    checks.searches=schema.searches===8&&schema.events===5&&schema.receipts===2&&schema.search_triggers===6;
    const checksComplete = await completeSchema(env.DB);
    checks.complete=checksComplete;
    const ready=Object.values(checks).every(Boolean);
    let lifeReading=false;
    let releaseMode=env.sandbox===true?"sandbox":"local";
    if(guarded) {
      const policy=releasePolicy(env,hostname);
      const hostMatch=lifeReaderHost(env,hostname);
      const ledger=ready&&(policy.enabled||hostMatch)&&await migrationLedgerComplete(env.DB);
      releaseMode=policy.enabled&&ledger?"public":"catalog";
      lifeReading=Boolean(releaseMode==="catalog"&&hostMatch&&ledger);
    }
    return {ready,checks,sandbox:env.sandbox===true,releaseMode,...(lifeReading?{lifeReading:true}:{})};
  } catch { return {ready:false,error:"CHECK_UNAVAILABLE",sandbox:env.sandbox===true,releaseMode:guarded?"catalog":"local"}; }
}
// Deliberately distinct from the public-writes switch. No wildcard, alias, or
// implicit fallback to the write hostname. The operator must own takedowns.
// Only an explicitly publishable, staffed address. Never infer from admin/user settings.
export const publicTakedown=env=>typeof env.PUBLIC_LIFE_TAKEDOWN_EMAIL==="string"&&env.PUBLIC_LIFE_TAKEDOWN_EMAIL.length<=254&&/^[A-Za-z0-9](?:[A-Za-z0-9._+-]{0,62}[A-Za-z0-9])?@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/.test(env.PUBLIC_LIFE_TAKEDOWN_EMAIL)?env.PUBLIC_LIFE_TAKEDOWN_EMAIL:"";
export const lifeReaderHost=(env,hostname)=>Boolean(publicTakedown(env))&&typeof env.PUBLIC_LIFE_READER_HOST==="string"&&hostname.length>0&&env.PUBLIC_LIFE_READER_HOST.toLowerCase()===hostname.toLowerCase();
export function releasePolicy(env,hostname="") {
  const nonempty=value=>typeof value==="string"&&value.trim().length>0;
  const checks={
    explicit:env.PUBLIC_WRITES_ENABLED==="true",
    database:!!env.DB,
    assets:!!env.ASSETS,
    verificationRequired:env.TURNSTILE_REQUIRED==="true",
    verificationConfigured:nonempty(env.TURNSTILE_SITE_KEY)&&nonempty(env.TURNSTILE_SECRET_KEY)&&nonempty(env.TURNSTILE_HOSTNAME),
    verificationHostname:nonempty(env.TURNSTILE_HOSTNAME)&&hostname.toLowerCase()===env.TURNSTILE_HOSTNAME.trim().toLowerCase(),
    moderationConfigured:typeof env.ADMIN_TOKEN==="string"&&env.ADMIN_TOKEN.trim().length>=32
  };
  return {checks,enabled:Object.values(checks).every(Boolean),mediaConfigured:!!env.MEDIA};
}
export async function migrationLedgerComplete(db) {
  try{
    const {results}=await db.prepare("SELECT name FROM d1_migrations ORDER BY id").all();
    return results.length===manifest.migrations.length&&results.every((r,i)=>r.name===manifest.migrations[i]);
  }catch{return false}
}
async function completeSchema(db) {
  // The table names and SQL literals below originate solely from the versioned manifest.
  const literals=names=>names.map(n=>"'"+n.replaceAll("'","''")+"'").join(",");
  const columns=Object.entries(manifest.tables).map(([table,names],i)=>
    "(SELECT COUNT(*) FROM pragma_table_info('"+table+"') WHERE name IN ("+literals(names)+")) AS c"+i);
  const sql="SELECT "+columns.join(",")+
    ",(SELECT COUNT(*) FROM sqlite_master WHERE type='index' AND name IN ("+literals(manifest.indexes)+")) AS idx"+
    ",(SELECT COUNT(*) FROM sqlite_master WHERE type='trigger' AND name IN ("+literals(manifest.triggers)+")) AS trg";
  const row=await db.prepare(sql).first();
  return !!row&&Object.values(manifest.tables).every((names,i)=>row["c"+i]===names.length)
    &&row.idx===manifest.indexes.length&&row.trg===manifest.triggers.length;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const method = request.method;
    if(isField(url.pathname))return fieldPage(request,Boolean(env.sandbox),env.DB);
    if(entryId(url.pathname))return entryOpening(request,Boolean(env.sandbox),env.DB);
    if(isLife(url.pathname))return lifePage(request,Boolean(env.sandbox));
    if(isMuseum(url.pathname))return renderMuseum(request,Boolean(env.sandbox));
    if(isCaseShare(url.pathname))return renderCaseShare(request,Boolean(env.sandbox));

    try {
      if(url.pathname==='/api/choice-tags'||url.pathname.startsWith('/api/choice-tags/'))return await choicesApi(request,env,url,{json,resolveOwnerHash,readJson,enforceRateLimit,rateLimited});
      if(url.pathname.startsWith('/api/life/')||url.pathname==='/api/me/life'||url.pathname.startsWith('/api/admin/life/'))return await lifeApi(request,env,url,{json,resolveOwnerHash,ownerForCreation,applyNewOwnerCookie,setOwnerCookie,readJson,verifyTurnstile,enforceRateLimit,rateLimited,isAdminRequest});
      if(url.pathname==="/api/me/museum/desk"||url.pathname.startsWith("/api/museum/")||/^\/api\/me\/posts\/[^/]+\/museum$/.test(url.pathname))return await museumApi(request,env,url,{json,readJson,resolveOwnerHash,enforceRateLimit,rateLimited,validId});
      const searches=url.pathname.match(/^\/api\/me\/searches(?:\/([a-z0-9-]+))?$/);
      if(searches)return await searchAlerts(request,env,url,searches[1],{
        json,readJson,resolveOwnerHash,enforceRateLimit,rateLimited,discoveryFilters,discoveryWhere
      });
      const intakePath=url.pathname.match(/^\/api\/(me\/)?posts\/([^/]+)\/intake$/);
      if(intakePath){
        let id;try{id=decodeURIComponent(intakePath[2])}catch{return json({error:"INVALID_POST_ID"},400)}
        return await intakeApi(request,env,url,id,Boolean(intakePath[1]));
      }
      if(url.pathname==="/api/me/intents/respond")return await privateIntents(request,env,url,null,"batch");
      if(url.pathname==="/api/me/intents")return await privateIntents(request,env,url,null,"list");
      const intentPath=url.pathname.match(/^\/api\/me\/intents\/([0-9a-f-]{36})(?:\/(respond|read))?$/i);
      if(intentPath)return await privateIntents(request,env,url,intentPath[1],intentPath[2]||"withdraw");
      if(url.pathname==="/api/me/watchlist")return await watchlistApi(request,env,url,"list");
      if(url.pathname==="/api/me/watchlist/read")return await watchlistApi(request,env,url,"read");
      if(url.pathname==="/api/me/watchlist/clear-unavailable")return await watchlistApi(request,env,url,"clear-unavailable");
      const evidencePath=url.pathname.match(/^\/api\/me\/posts\/([^/]+)\/evidence$/);
      if(evidencePath) {
        let id;try{id=decodeURIComponent(evidencePath[1])}catch{return json({error:"INVALID_POST_ID"},400)}
        return await manageEvidence(request,env,id);
      }
      const taxonomyPath=url.pathname.match(/^\/api\/me\/posts\/([^/]+)\/taxonomy$/);
      if(taxonomyPath){
        if(!["GET","PUT"].includes(method))return json({error:"METHOD_NOT_ALLOWED"},405);
        const id=taxonomyPath[1];if(!validId(id)||url.search)return json({error:"NOT_FOUND"},404);
        const owner=await resolveOwnerHash(request,env.DB);if(!owner)return json({error:"CREATOR_IDENTITY_REQUIRED"},401);
        const rate=await enforceRateLimit(env,request,method==="GET"?"taxonomy-read":"taxonomy-write",method==="GET"?90:30,15*60);
        if(!rate.allowed)return rateLimited(rate.retryAfter);
        const editable="(status='active' OR (status='hidden' AND creator_paused=1))";
        const lookup=()=>env.DB.prepare("SELECT title,category,subcategory,taxonomy_revision AS revision,evidence_prior_estimates AS prior FROM posts WHERE id=? AND owner_hash=? AND "+editable).bind(id,owner);
        const post=await lookup().first();if(!post)return json({error:"NOT_FOUND"},404);
        if(method==="GET")return json(post);
        const body=await readJson(request);
        if(!body||typeof body!=="object"||Object.keys(body).sort().join(",")!=="revision,subcategory"||!Number.isSafeInteger(body.revision)||body.revision<0||!validSubcategory(post.category,body.subcategory))return json({error:"INVALID_SUBCATEGORY"},400);
        const result=await env.DB.batch([
          env.DB.prepare("UPDATE posts SET subcategory=? WHERE id=? AND owner_hash=? AND taxonomy_revision=? AND "+editable).bind(body.subcategory,id,owner,body.revision),lookup()]);
        if(!result[1].results.length)return json({error:"NOT_FOUND"},404);
        return Number(result[0].meta?.changes)>0?json(result[1].results[0]):json({error:"TAXONOMY_CHANGED"},409);
      }
      if(url.pathname==="/api/me/experiments" || url.pathname==="/api/me/experiments/start" || url.pathname==="/api/me/experiments/action"){
        const list=url.pathname==="/api/me/experiments",start=url.pathname.endsWith("/start");
        if(method!==(list?"GET":"POST"))return json({error:"METHOD_NOT_ALLOWED"},405);
        const owner=await resolveOwnerHash(request,env.DB);
        if(!owner)return json({error:"CREATOR_IDENTITY_REQUIRED"},401);
        const rate=await enforceRateLimit(env,request,list?"experiment-read":"experiment-write",list?90:30,15*60);
        if(!rate.allowed)return rateLimited(rate.retryAfter);
        if(list){
          if([...url.searchParams.keys()].some(k=>k!=="page")||url.searchParams.getAll("page").length>1)return json({error:"INVALID_PAGE"},400);
          const page=url.searchParams.get("page")??"0";if(!/^(0|[1-9][0-9]{0,5})$/.test(page))return json({error:"INVALID_PAGE"},400);
          return json(await listExperiments(env.DB,owner,Number(page)*12));
        }
        if(url.search)return json({error:"INVALID_REQUEST"},400);
        const body=await readJson(request);
        if(start){
          const input=experimentStartInput(body,validId);if(!input)return json({error:"INVALID_EXPERIMENT"},400);
          const result=await startExperiment(env.DB,owner,input,crypto.randomUUID());return json(result.value,result.status);
        }
        if(!body||typeof body!=="object"||Object.keys(body).sort().join(",")!=="id,op"||!validId(body.id)||!["complete","cancel","delete"].includes(body.op))return json({error:"INVALID_EXPERIMENT"},400);
        const result=await transitionExperiment(env.DB,owner,body.id,body.op);return json(result.value,result.status);
      }
      if (url.pathname === "/api/me/outcomes") return await outcomeApi(request, env, url, true, null);
      const outcomePath = url.pathname.match(/^\/api\/(me\/)?posts\/([^/]+)\/outcome$/);
      if (outcomePath) return await outcomeApi(request, env, url, Boolean(outcomePath[1]), outcomePath[2]);
      if (url.pathname === "/robots.txt" && method === "GET") {
        const body = [
          "User-agent: *",
          "Allow: /",
          "Disallow: /api/",
          `Sitemap: ${url.origin}/sitemap.xml`
        ].join("\n") + "\n";
        return new Response(body, {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=300",
            "X-Content-Type-Options": "nosniff"
          }
        });
      }

      const sitemapHeaders = {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=300",
        "X-Content-Type-Options": "nosniff"
      };
      if (url.pathname === "/sitemap.xml" && method === "GET") {
        const [postCount, creatorCount] = await Promise.all([
          env.DB.prepare("SELECT COUNT(*) AS total FROM posts WHERE status = 'active'").first(),
          env.DB.prepare("SELECT COUNT(*) AS total FROM creator_profiles WHERE is_public = 1").first()
        ]);
        const sitemapUrls = ["/sitemap-static.xml"];
        for (let page = 1; page <= Math.max(1, Math.ceil(Number(postCount?.total || 0) / 50000)); page++) sitemapUrls.push(`/sitemap-posts-${page}.xml`);
        for (let page = 1; page <= Math.max(1, Math.ceil(Number(creatorCount?.total || 0) / 50000)); page++) sitemapUrls.push(`/sitemap-creators-${page}.xml`);
        const body = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.map(path => `  <sitemap><loc>${escapeXml(url.origin + path)}</loc></sitemap>`).join("\n")}\n</sitemapindex>`;
        return new Response(body, {headers:sitemapHeaders});
      }
      if (url.pathname === "/sitemap-static.xml" && method === "GET") {
        const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${escapeXml(url.origin)}/</loc></url>\n</urlset>`;
        return new Response(body, {headers:sitemapHeaders});
      }
      const postSitemapMatch = url.pathname.match(/^\/sitemap-posts-(\d+)\.xml$/);
      if (postSitemapMatch && method === "GET") {
        const page = Number(postSitemapMatch[1]);
        if (!Number.isSafeInteger(page) || page < 1 || page > 100000) return new Response("Not found", {status:404});
        const total = Number((await env.DB.prepare("SELECT COUNT(*) AS total FROM posts WHERE status = 'active'").first())?.total || 0);
        if (page > Math.max(1, Math.ceil(total / 50000))) return new Response("Not found", {status:404});
        const postsResult = await env.DB.prepare(`
          SELECT id FROM posts WHERE status = 'active'
          ORDER BY created_at DESC, id DESC LIMIT 50000 OFFSET ?
        `).bind((page - 1) * 50000).all();
        const locations = (postsResult.results || []).map(post => `<url><loc>${escapeXml(url.origin)}/share/${encodeURIComponent(post.id)}</loc></url>`);
        const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locations.map(location => "  " + location).join("\n")}\n</urlset>`;
        return new Response(body, {headers:sitemapHeaders});
      }
      const creatorSitemapMatch = url.pathname.match(/^\/sitemap-creators-(\d+)\.xml$/);
      if (creatorSitemapMatch && method === "GET") {
        const page = Number(creatorSitemapMatch[1]);
        if (!Number.isSafeInteger(page) || page < 1 || page > 100000) return new Response("Not found", {status:404});
        const total = Number((await env.DB.prepare("SELECT COUNT(*) AS total FROM creator_profiles WHERE is_public = 1").first())?.total || 0);
        if (page > Math.max(1, Math.ceil(total / 50000))) return new Response("Not found", {status:404});
        const creatorsResult = await env.DB.prepare(`
          SELECT public_id FROM creator_profiles WHERE is_public = 1
          ORDER BY updated_at DESC, public_id DESC LIMIT 50000 OFFSET ?
        `).bind((page - 1) * 50000).all();
        const locations = (creatorsResult.results || []).map(profile => `<url><loc>${escapeXml(url.origin)}/creator/${encodeURIComponent(profile.public_id)}</loc></url>`);
        const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locations.map(location => "  " + location).join("\n")}\n</urlset>`;
        return new Response(body, {headers:sitemapHeaders});
      }

      if (["/api/me/identity","/api/me/recovery-code","/api/me/recovery-code/prepare","/api/me/recover","/api/me/session/end"].includes(url.pathname)) {
        try{return await ownerIdentityApi(request,env,url.pathname,{json,readJson,enforceRateLimit,rateLimited,setOwnerCookie})}
        catch{return json({error:"IDENTITY_SERVICE_UNAVAILABLE"},503)}
      }

      if (method === "GET" && ["/api/me/discussions", "/api/me/discussions/summary"].includes(url.pathname)) {
        return await listDiscussions(request, env.DB, url, url.pathname.endsWith("/summary"));
      }
      if (method === "POST" && url.pathname === "/api/me/discussions/read") {
        return await markDiscussionsRead(request, env);
      }

      if(url.pathname==="/api/me/estimates/notes" && method==="GET"){
        if([...url.searchParams.keys()].some(k=>k!=="page")||url.searchParams.getAll("page").length>1)return json({error:"INVALID_PAGE"},400);
        const page=url.searchParams.get("page")??"0";if(!/^(0|[1-9][0-9]{0,5})$/.test(page))return json({error:"INVALID_PAGE"},400);
        const voter=getCookie(request,"value_voter");if(!voter)return json({items:[],more:false});
        const rate=await enforceRateLimit(env,request,"blind-notes-read",90,60);if(!rate.allowed)return rateLimited(rate.retryAfter);
        return json(await blindNotes(env.DB,voter,Number(page)*12));
      }
      if(url.pathname==="/api/me/estimates/notes/remove" && method==="POST"){
        if(url.search)return json({error:"INVALID_REQUEST"},400);
        const voter=getCookie(request,"value_voter"),body=await readJson(request);
        if(!body||Object.keys(body).length!==1||!validId(body.id))return json({error:"INVALID_REQUEST"},400);
        const rate=await enforceRateLimit(env,request,"blind-notes-remove",30,60);if(!rate.allowed)return rateLimited(rate.retryAfter);
        return (await removeBlindNote(env.DB,voter,body.id))?json({removed:true}):json({error:"NOT_FOUND"},404);
      }
      if (method === "GET" && url.pathname === "/api/me/estimates/review") {
        return await reviewEstimates(request, env.DB);
      }
      if (method === "GET" && ["/api/me/estimates", "/api/me/estimates/summary"].includes(url.pathname)) {
        return await listEstimates(request, env.DB, url, url.pathname.endsWith("/summary"));
      }
      if (method === "POST" && url.pathname === "/api/me/estimates/read") {
        return await markEstimateResultsRead(request, env);
      }

      if (url.pathname === "/api/me/saved" && (method === "GET" || method === "PUT" || method === "POST")) {
        const ownerIdentity = await ownerForCreation(request,env.DB);
        if (!ownerIdentity.hash) return json({error:"CREATOR_IDENTITY_INVALID"},401);
        const ownerHash = ownerIdentity.hash;
        if (method === "GET") {
          const rate = await enforceRateLimit(env, request, "saved-posts-read", 120, 15 * 60);
          if (!rate.allowed) return rateLimited(rate.retryAfter);
          const rows = await env.DB.prepare("SELECT s.post_id FROM saved_posts s INNER JOIN posts p ON p.id = s.post_id WHERE s.owner_hash = ? AND p.status = 'active' ORDER BY s.created_at DESC, s.post_id DESC LIMIT 30").bind(ownerHash).all();
          return applyNewOwnerCookie(json({ savedIds: (rows.results || []).map(row => row.post_id), limit: 30 }), ownerIdentity,setOwnerCookie);
        }
        if (method === "POST") {
          const rate = await enforceRateLimit(env, request, "saved-posts-sync", 10, 15 * 60);
          if (!rate.allowed) return rateLimited(rate.retryAfter);
          const body = await readJson(request);
          if (!Array.isArray(body?.postIds) || body.postIds.length > 30 || body.postIds.some(id => !validId(id))) return json({ error: "INVALID_SAVED_POSTS" }, 400);
          for (const postId of [...new Set(body.postIds)]) {
            try {
              await env.DB.prepare("INSERT OR IGNORE INTO saved_posts (owner_hash, post_id) SELECT ?, id FROM posts WHERE id = ? AND status = 'active'").bind(ownerHash, postId).run();
            } catch(error) {
              if(String(error?.message||"").includes("SAVED_POST_LIMIT")) break;
              throw error;
            }
          }
        } else {
          const rate = await enforceRateLimit(env, request, "saved-posts-write", 60, 15 * 60);
          if (!rate.allowed) return rateLimited(rate.retryAfter);
          const body = await readJson(request);
          if (!validId(body?.postId) || typeof body?.saved !== "boolean") return json({ error: "INVALID_SAVED_POST" }, 400);
          if (body.saved) {
            const post = await env.DB.prepare("SELECT id FROM posts WHERE id = ? AND status = 'active'").bind(body.postId).first();
            if (!post) return json({ error: "POST_NOT_FOUND" }, 404);
            try {
              await env.DB.prepare("INSERT OR IGNORE INTO saved_posts (owner_hash, post_id) SELECT ?, id FROM posts WHERE id = ? AND status = 'active'").bind(ownerHash, body.postId).run();
            } catch(error) {
              if(String(error?.message||"").includes("SAVED_POST_LIMIT"))return json({error:"SAVED_POST_LIMIT",limit:30},409);
              throw error;
            }
            if(!await env.DB.prepare("SELECT id FROM posts WHERE id = ? AND status = 'active'").bind(body.postId).first())return json({error:"POST_NOT_FOUND"},404);
          } else {
            await env.DB.prepare("DELETE FROM saved_posts WHERE owner_hash = ? AND post_id = ?").bind(ownerHash, body.postId).run();
          }
        }
        const rows = await env.DB.prepare("SELECT s.post_id FROM saved_posts s INNER JOIN posts p ON p.id = s.post_id WHERE s.owner_hash = ? AND p.status = 'active' ORDER BY s.created_at DESC, s.post_id DESC LIMIT 30").bind(ownerHash).all();
        return applyNewOwnerCookie(json({ savedIds: (rows.results || []).map(row => row.post_id), limit: 30 }), ownerIdentity,setOwnerCookie);
      }

      if (url.pathname === "/api/me/profile" && (method === "GET" || method === "PUT")) {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        const ownerHash = ownerId;
        if (method === "GET") {
          const profile = await env.DB.prepare("SELECT public_id, display_name, bio, is_public, created_at, updated_at FROM creator_profiles WHERE owner_hash = ?").bind(ownerHash).first();
          return json({ profile: profile ? { publicId: profile.public_id, displayName: profile.display_name, bio: profile.bio || "", isPublic: Boolean(profile.is_public), createdAt: profile.created_at, updatedAt: profile.updated_at } : null });
        }
        const rate = await enforceRateLimit(env, request, "creator-profile-write", 10, 3600);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const body = await readJson(request);
        const displayName = typeof body?.displayName === "string" ? body.displayName.normalize("NFKC").trim() : "";
        const bio = typeof body?.bio === "string" ? body.bio.normalize("NFKC").trim() : "";
        if (!displayName || displayName.length > 30 || bio.length > 160 || typeof body?.isPublic !== "boolean") return json({ error: "INVALID_CREATOR_PROFILE" }, 400);
        const profile = await env.DB.prepare(`INSERT INTO creator_profiles (owner_hash, public_id, display_name, bio, is_public) VALUES (?, ?, ?, ?, ?) ON CONFLICT(owner_hash) DO UPDATE SET display_name = excluded.display_name, bio = excluded.bio, is_public = excluded.is_public, updated_at = CURRENT_TIMESTAMP RETURNING public_id, display_name, bio, is_public, created_at, updated_at`).bind(ownerHash, crypto.randomUUID(), displayName, bio, body.isPublic ? 1 : 0).first();
        return json({ profile: { publicId: profile.public_id, displayName: profile.display_name, bio: profile.bio || "", isPublic: Boolean(profile.is_public), createdAt: profile.created_at, updatedAt: profile.updated_at } });
      }
      if (url.pathname === "/api/me/follow-suggestions" && method === "GET") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        const ownerHash = ownerId;
        const rate = await enforceRateLimit(env, request, "creator-follow-suggestions-read", 30, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const rows = await env.DB.prepare(`
          /* follow-suggestions-v1 */
          WITH creator_candidates AS (
            SELECT cp.public_id, cp.display_name, cp.bio, cp.owner_hash,
              COUNT(*) AS active_posts,
              MAX(p.created_at) AS latest_post,
              (SELECT p2.category FROM posts p2
                WHERE p2.owner_hash = cp.owner_hash AND p2.status = 'active'
                GROUP BY p2.category
                ORDER BY COUNT(*) DESC, MAX(p2.created_at) DESC, p2.category ASC
                LIMIT 1) AS top_category
            FROM creator_profiles cp
            CROSS JOIN posts p
            WHERE cp.is_public = 1 AND cp.owner_hash <> ?
              AND p.owner_hash = cp.owner_hash AND p.status = 'active'
              AND NOT EXISTS (
                SELECT 1 FROM creator_follows mine
                WHERE mine.follower_hash = ? AND mine.creator_public_id = cp.public_id
              )
            GROUP BY cp.public_id, cp.owner_hash, cp.display_name, cp.bio
          ),
          ranked_candidates AS (
            SELECT *, ROW_NUMBER() OVER (
              PARTITION BY COALESCE(top_category, '其他')
              ORDER BY latest_post DESC, active_posts DESC, public_id ASC
            ) AS category_rank
            FROM creator_candidates
          )
          SELECT public_id, display_name, bio, active_posts, latest_post, top_category
          FROM ranked_candidates
          ORDER BY category_rank ASC, latest_post DESC, active_posts DESC, public_id ASC
          LIMIT 120
        `).bind(ownerHash, ownerHash).all();
        // Pull a wider candidate pool, then rotate across primary categories.
        // This gives the client a larger discovery pool without letting one
        // prolific category dominate the recommendations.
        const groups = new Map();
        for (const row of rows.results || []) {
          const category = row.top_category || "其他";
          if (!groups.has(category)) groups.set(category, []);
          groups.get(category).push(row);
        }
        const orderedGroups = [...groups.entries()].sort((a, b) => {
          const latestA = String(a[1][0]?.latest_post || "");
          const latestB = String(b[1][0]?.latest_post || "");
          return latestB.localeCompare(latestA) || a[0].localeCompare(b[0]);
        });
        const suggestions = [];
        while (suggestions.length < 24 && orderedGroups.some(([, items]) => items.length)) {
          for (const [, items] of orderedGroups) {
            if (items.length && suggestions.length < 24) suggestions.push(items.shift());
          }
        }
        return json({ suggestions: suggestions.map(row => ({
          publicId: row.public_id, displayName: row.display_name, bio: row.bio || "",
          activePosts: Number(row.active_posts || 0), topCategory: row.top_category || null, latestPostAt: row.latest_post || null
        })) });
      }

      if (url.pathname === "/api/me/feed" && method === "GET") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        const ownerHash = ownerId;
        const rawOffset = url.searchParams.get("offset") || "0";
        const offset = Number(rawOffset);
        if (!/^(0|[1-9]\d*)$/.test(rawOffset) || !Number.isSafeInteger(offset) || offset > 100000) return json({ error: "INVALID_OFFSET" }, 400);
        const rawCursor = url.searchParams.get("cursor");
        let cursorParts = null;
        if (rawCursor !== null) {
          const separator = rawCursor.indexOf("|");
          const createdAt = separator > 0 ? rawCursor.slice(0, separator) : "";
          const postId = separator > 0 ? rawCursor.slice(separator + 1) : "";
          if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(createdAt) || !validId(postId) || postId.length < 4) {
            return json({ error: "INVALID_FEED_CURSOR" }, 400);
          }
          cursorParts = { createdAt, postId };
        }
        const cursorClause = cursorParts
          ? " AND (p.created_at < ? OR (p.created_at = ? AND p.id < ?))"
          : "";
        const rate = await enforceRateLimit(env, request, "creator-feed-read", 60, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const rows = await env.DB.prepare(`
          SELECT p.id, p.title, p.category, p.currency, p.views, p.image_key, p.created_at,
            cp.public_id AS creator_public_id, cp.display_name AS creator_name,
            (SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id) AS votes,
            (SELECT ROUND(AVG(b.amount_minor)) FROM bids b WHERE b.post_id = p.id) AS average_minor,
            (SELECT MIN(b.amount_minor) FROM bids b WHERE b.post_id = p.id) AS minimum_minor,
            (SELECT MAX(b.amount_minor) FROM bids b WHERE b.post_id = p.id) AS maximum_minor,
            p.ask_minor
          FROM creator_follows f
          CROSS JOIN creator_profiles cp
          CROSS JOIN posts p
          WHERE f.follower_hash = ?
            AND cp.public_id = f.creator_public_id AND cp.is_public = 1
            AND f.muted_at IS NULL
            AND p.owner_hash = cp.owner_hash AND p.status = 'active'
            ${cursorClause}
          ORDER BY p.created_at DESC, p.id DESC
          LIMIT 31 OFFSET ?
        `).bind(...(cursorParts ? [ownerHash, cursorParts.createdAt, cursorParts.createdAt, cursorParts.postId, offset] : [ownerHash, offset])).all();
        const pageRows = (rows.results || []).slice(0, 30);
        const posts = pageRows.map(row => {
          const votes = Number(row.votes || 0);
          const revealed = votes >= 5;
          const scale = currencyScale(row.currency || "CNY");
          return { id: row.id, title: row.title, category: row.category, currency: row.currency || "CNY",
            views: Number(row.views || 0), votes, imageUrl: row.image_key ? "/media/" + row.image_key : null,
            createdAt: row.created_at || null, creatorPublicId: row.creator_public_id, creatorName: row.creator_name,
            revealed, average: revealed && row.average_minor !== null ? Number(row.average_minor) / scale : null,
            minimum: revealed && row.minimum_minor !== null ? Number(row.minimum_minor) / scale : null,
            maximum: revealed && row.maximum_minor !== null ? Number(row.maximum_minor) / scale : null,
            ask: revealed && row.ask_minor !== null ? Number(row.ask_minor) / scale : null };
        });
        const hasMore = (rows.results || []).length > 30;
        const lastPost = posts[posts.length - 1];
        const nextCursor = hasMore && lastPost?.createdAt
          ? lastPost.createdAt + "|" + lastPost.id
          : null;
        return json({ posts, offset, limit: 30, hasMore, nextOffset: offset + posts.length, nextCursor });
      }

      if (url.pathname === "/api/me/following" && (method === "GET" || method === "PUT")) {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        const ownerHash = ownerId;
        if (method === "GET") {
          const rate = await enforceRateLimit(env, request, "creator-following-read", 60, 15 * 60);
          if (!rate.allowed) return rateLimited(rate.retryAfter);
          const rows = await env.DB.prepare("SELECT f.creator_public_id AS public_id, p.display_name, p.bio, f.muted_at FROM creator_follows f INNER JOIN creator_profiles p ON p.public_id = f.creator_public_id WHERE f.follower_hash = ? AND p.is_public = 1 ORDER BY f.created_at DESC, f.creator_public_id DESC LIMIT 100").bind(ownerHash).all();
          return json({ following: (rows.results || []).map(row => ({ publicId: row.public_id, displayName: row.display_name, bio: row.bio || "", isMuted: Boolean(row.muted_at) })) });
        }
        const rate = await enforceRateLimit(env, request, "creator-following-write", 30, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const body = await readJson(request);
        const publicId = typeof body?.publicId === "string" ? body.publicId.toLowerCase() : "";
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(publicId) || typeof body?.following !== "boolean") return json({ error: "INVALID_FOLLOW" }, 400);
        const profile = await env.DB.prepare("SELECT public_id, owner_hash FROM creator_profiles WHERE public_id = ? AND is_public = 1").bind(publicId).first();
        if (!profile) return json({ error: "CREATOR_NOT_FOUND" }, 404);
        if (profile.owner_hash === ownerHash) return json({ error: "CANNOT_FOLLOW_SELF" }, 409);
        if (body.following) {
          // Keep the follow edge and its notification atomic. The second statement
          // runs only when INSERT OR IGNORE actually created a new relationship.
          await env.DB.batch([
            env.DB.prepare("INSERT OR IGNORE INTO creator_follows (follower_hash, creator_public_id) VALUES (?, ?)").bind(ownerHash, publicId),
            env.DB.prepare("INSERT INTO creator_notifications (id, owner_hash, type, message) SELECT ?, ?, 'new_follower', '有新用户关注了你的创作者主页' WHERE changes() = 1").bind(crypto.randomUUID(), profile.owner_hash)
          ]);
        } else {
          await env.DB.prepare("DELETE FROM creator_follows WHERE follower_hash = ? AND creator_public_id = ?").bind(ownerHash, publicId).run();
        }
        const count = await env.DB.prepare("SELECT COUNT(*) AS total FROM creator_follows WHERE creator_public_id = ?").bind(publicId).first();
        return json({ following: body.following, followerCount: Number(count?.total || 0) });
      }

      const followingMuteMatch = url.pathname.match(/^\/api\/me\/following\/([0-9a-f-]{36})\/mute$/i);
      if (followingMuteMatch && method === "POST") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        const ownerHash = ownerId;
        const rate = await enforceRateLimit(env, request, "creator-following-mute", 30, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const publicId = followingMuteMatch[1].toLowerCase();
        const body = await readJson(request);
        if (typeof body?.muted !== "boolean") return json({ error: "INVALID_MUTE_SETTING" }, 400);
        const result = await env.DB.prepare(`
          UPDATE creator_follows
          SET muted_at = CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE NULL END
          WHERE follower_hash = ? AND creator_public_id = ?
            AND EXISTS (SELECT 1 FROM creator_profiles WHERE public_id = ? AND is_public = 1)
        `).bind(body.muted ? 1 : 0, ownerHash, publicId, publicId).run();
        if (!Number(result?.meta?.changes || 0)) return json({ error: "FOLLOW_NOT_FOUND" }, 404);
        return json({ publicId, muted: body.muted });
      }

      const creatorPublicMatch = url.pathname.match(/^\/api\/creators\/([0-9a-f-]{36})$/i);
      if (creatorPublicMatch && method === "GET") {
        const publicId = creatorPublicMatch[1].toLowerCase();
        const rawCursor = url.searchParams.get("cursor");
        let cursorParts = null;
        if (rawCursor !== null) {
          const separator = rawCursor.indexOf("|");
          const createdAt = separator > 0 ? rawCursor.slice(0, separator) : "";
          const postId = separator > 0 ? rawCursor.slice(separator + 1) : "";
          if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(createdAt) || !validId(postId) || postId.length < 4) return json({ error: "INVALID_CREATOR_CURSOR" }, 400);
          cursorParts = { createdAt, postId };
        }
        const profile = await env.DB.prepare("SELECT public_id, owner_hash, display_name, bio FROM creator_profiles WHERE public_id = ? AND is_public = 1").bind(publicId).first();
        if (!profile) return json({ error: "CREATOR_NOT_FOUND" }, 404);
        const rate = await enforceRateLimit(env, request, "creator-public-profile", 60, 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const cursorClause = cursorParts ? " AND (p.created_at < ? OR (p.created_at = ? AND p.id < ?))" : "";
        const rows = await env.DB.prepare(`SELECT p.id, p.title, p.category, p.currency, p.views, p.image_key, p.created_at, (SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id) AS votes FROM posts p WHERE p.owner_hash = ? AND p.status = 'active' ${cursorClause} ORDER BY p.created_at DESC, p.id DESC LIMIT 31`).bind(...(cursorParts ? [profile.owner_hash, cursorParts.createdAt, cursorParts.createdAt, cursorParts.postId] : [profile.owner_hash])).all();
        const pageRows = (rows.results || []).slice(0, 30);
        const items = pageRows.map(row => ({ id: row.id, title: row.title, category: row.category, imageUrl: row.image_key ? "/media/" + row.image_key : null, currency: row.currency || "CNY", views: Number(row.views || 0), votes: Number(row.votes || 0), createdAt: row.created_at || null }));
        const hasMore = (rows.results || []).length > 30;
        const lastPost = items[items.length - 1];
        const nextCursor = hasMore && lastPost?.createdAt ? lastPost.createdAt + "|" + lastPost.id : null;
        const [followerCount, totals] = await Promise.all([
          env.DB.prepare("SELECT COUNT(*) AS total FROM creator_follows WHERE creator_public_id = ?").bind(publicId).first(),
          env.DB.prepare("SELECT COUNT(*) AS total, COALESCE(SUM(views), 0) AS views FROM posts WHERE owner_hash = ? AND status = 'active'").bind(profile.owner_hash).first()
        ]);
        const ownerId = await resolveOwnerHash(request,env.DB);
        const viewerHash = ownerId || "";
        const isOwn = Boolean(viewerHash && viewerHash === profile.owner_hash);
        const followed = viewerHash && !isOwn ? await env.DB.prepare("SELECT 1 AS followed FROM creator_follows WHERE follower_hash = ? AND creator_public_id = ?").bind(viewerHash, publicId).first() : null;
        return json({ profile: { publicId: profile.public_id, displayName: profile.display_name, bio: profile.bio || "" }, stats: { publicPosts: Number(totals?.total ?? items.length), views: Number(totals?.views ?? items.reduce((sum, item) => sum + item.views, 0)), followers: Number(followerCount?.total || 0) }, viewer: { isOwn, isFollowing: Boolean(followed) }, posts: items, hasMore, nextCursor });
      }

      if (url.pathname === "/api/me/media" && method === "GET") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) {
          return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        }
        if (!env.MEDIA) return json({ error: "MEDIA_STORAGE_UNAVAILABLE" }, 503);
        const rawLimit = url.searchParams.get("limit") || "50";
        const limit = Number(rawLimit);
        const cursor = url.searchParams.get("cursor") || undefined;
        if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100 || String(limit) !== rawLimit ||
            (cursor && (cursor.length > 2048 || cursor.includes("\r") || cursor.includes("\n")))) {
          return json({ error: "INVALID_MEDIA_PAGE" }, 400);
        }
        const rate = await enforceRateLimit(env, request, "creator-media-list", 60, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const ownerHash = ownerId;
        const prefix = ownerHash.slice(0, 12) + "/";
        const page = await env.MEDIA.list({
          prefix, limit, ...(cursor ? { cursor } : {}),
          include: ["customMetadata", "httpMetadata"]
        });
        const owned = (page.objects || []).filter(object =>
          object.customMetadata?.ownerHash === ownerHash && object.key.startsWith(prefix)
        );
        const keys = owned.map(object => object.key);
        let referenced = new Set();
        let pendingDeletions = new Set();
        if (keys.length) {
          // The same keys occur in both UNION branches. Numbered parameters
          // keep a 100-object page within the D1 bind limit.
          const placeholders = keys.map((_, index) => "?" + (index + 1)).join(",");
          const [references, tombstones] = await Promise.all([
            env.DB.prepare(`
              SELECT media_key AS media_key FROM post_media WHERE media_key IN (${placeholders})
              UNION
              SELECT image_key AS media_key FROM posts WHERE image_key IN (${placeholders})
            `).bind(...keys).all(),
            env.DB.prepare(`SELECT media_key FROM media_deletions WHERE media_key IN (${placeholders})`).bind(...keys).all()
          ]);
          referenced = new Set((references.results || []).map(row => row.media_key).filter(Boolean));
          pendingDeletions = new Set((tombstones.results || []).map(row => row.media_key).filter(Boolean));
        }
        const now = Date.now();
        return json({
          items: owned.map(object => {
            const uploadedAt = object.uploaded || null;
            const uploadedAtMs = uploadedAt ? Date.parse(uploadedAt) : NaN;
            const orphanAgeHours = Number.isFinite(uploadedAtMs)
              ? Math.max(0, (now - uploadedAtMs) / 3600000)
              : null;
            const isReferenced = referenced.has(object.key);
            const deletionPending = pendingDeletions.has(object.key);
            return {
              key: object.key,
              imageUrl: "/media/" + object.key,
              size: Number(object.size || 0),
              uploadedAt,
              contentType: object.httpMetadata?.contentType || null,
              referenced: isReferenced,
              deletionPending,
              orphanAgeHours,
              cleanupEligible: !isReferenced && !deletionPending && orphanAgeHours !== null && orphanAgeHours >= 24
            };
          }),
          nextCursor: page.truncated ? page.cursor || null : null
        });
      }

      const mediaMatch = url.pathname.match(/^\/media\/([0-9a-f]{12}\/([0-9a-f-]{36})\.(jpg|png|webp|gif))$/i);
      if (mediaMatch && method === "GET") {
        if (!env.MEDIA) return json({ error: "MEDIA_STORAGE_UNAVAILABLE" }, 503);
        const object = await env.MEDIA.get(mediaMatch[1]);
        if (!object) return json({ error: "MEDIA_NOT_FOUND" }, 404);
        const contentType = object.httpMetadata?.contentType || "application/octet-stream";
        if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(contentType)) return json({ error: "MEDIA_TYPE_INVALID" }, 415);
        return new Response(object.body, { headers: { "Content-Type": contentType, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin" }});
      }
      const mediaDeleteMatch = url.pathname.match(/^\/api\/media\/([0-9a-f]{12}\/[0-9a-f-]{36}\.(?:jpg|png|webp|gif))$/i);
      if (mediaDeleteMatch && method === "DELETE") {
        if (!env.MEDIA) return json({ error: "MEDIA_STORAGE_UNAVAILABLE" }, 503);
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) {
          return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        }
        const ownerHash = ownerId;
        const key = mediaDeleteMatch[1];
        if (!key.startsWith(ownerHash.slice(0, 12) + "/")) return json({ error: "MEDIA_NOT_FOUND" }, 404);
        const rate = await enforceRateLimit(env, request, "creator-media-delete", 20, 3600);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const object = await env.MEDIA.get(key);
        const existingTombstone = await env.DB.prepare(
          "SELECT owner_hash FROM media_deletions WHERE media_key = ?"
        ).bind(key).first();
        // A tombstone is durable ownership proof after an interrupted R2 delete.
        if (object && object.customMetadata?.ownerHash !== ownerHash) return json({ error: "MEDIA_NOT_FOUND" }, 404);
        if (!object && existingTombstone?.owner_hash !== ownerHash) return json({ error: "MEDIA_NOT_FOUND" }, 404);
        if (existingTombstone && existingTombstone.owner_hash !== ownerHash) return json({ error: "MEDIA_NOT_FOUND" }, 404);
        if (!existingTombstone) {
          const lock = await env.DB.prepare(`
            INSERT INTO media_deletions (media_key, owner_hash)
            SELECT ?, ?
            WHERE NOT EXISTS (SELECT 1 FROM posts WHERE image_key = ?)
              AND NOT EXISTS (SELECT 1 FROM post_media WHERE media_key = ?)
            ON CONFLICT(media_key) DO NOTHING
          `).bind(key, ownerHash, key, key).run();
          if (Number(lock.meta?.changes || 0) !== 1) {
            const raced = await env.DB.prepare(
              "SELECT owner_hash FROM media_deletions WHERE media_key = ?"
            ).bind(key).first();
            if (raced?.owner_hash !== ownerHash) {
              return json({ error: "MEDIA_IN_USE", message: "This image is still attached to a post." }, 409);
            }
          }
        }
        // Keep the tombstone if R2 fails: new references remain blocked and a
        // repeated DELETE can safely retry the same object deletion.
        if (object) {
          try {
            await env.MEDIA.delete(key);
          } catch {
            return json({ error: "MEDIA_DELETE_PENDING", message: "Deletion is pending. Retry this request; the asset is protected from new references." }, 503);
          }
        }
        return json({ deleted: true, key, alreadyDeleted: !object });
      }

      if (url.pathname === "/api/media" && method === "POST") {
        if (!env.MEDIA) return json({ error: "MEDIA_STORAGE_UNAVAILABLE" }, 503);
        const ownerIdentity = await ownerForCreation(request,env.DB);
        if (!ownerIdentity.hash) return json({error:"CREATOR_IDENTITY_INVALID"},401);
        const rate = await enforceRateLimit(env, request, "creator-media-upload", 10, 3600);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const maxMediaBytes = 5 * 1024 * 1024;
        const declaredLength = request.headers.get("content-length");
        if (declaredLength !== null && (!/^\d+$/.test(declaredLength) || Number(declaredLength) > maxMediaBytes)) {
          return json({ error: "MEDIA_TOO_LARGE" }, 413);
        }
        // Enforce the limit while streaming. Do not buffer an attacker-controlled
        // request body in full before discovering that it exceeds the upload cap.
        const bytes = await readBytesLimited(request, maxMediaBytes);
        if (bytes === null) return json({ error: "MEDIA_TOO_LARGE" }, 413);
        if (!bytes.length) return json({ error: "EMPTY_MEDIA" }, 400);
        let mime = "", extension = "";
        if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) { mime = "image/jpeg"; extension = "jpg"; }
        else if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) { mime = "image/png"; extension = "png"; }
        else if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0,4)) === "RIFF" && String.fromCharCode(...bytes.slice(8,12)) === "WEBP") { mime = "image/webp"; extension = "webp"; }
        else if (bytes.length >= 6 && ["GIF87a", "GIF89a"].includes(String.fromCharCode(...bytes.slice(0,6)))) { mime = "image/gif"; extension = "gif"; }
        else return json({ error: "UNSUPPORTED_IMAGE_FORMAT" }, 415);
        const ownerHash = ownerIdentity.hash;
        const key = ownerHash.slice(0, 12) + "/" + crypto.randomUUID() + "." + extension;
        await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: mime, cacheControl: "public, max-age=31536000, immutable" }, customMetadata: { ownerHash } });
        return applyNewOwnerCookie(json({ key, imageUrl: "/media/" + key, contentType: mime, size: bytes.byteLength }, 201), ownerIdentity,setOwnerCookie);
      }

      if (url.pathname === "/api/config" && method === "GET") {
        const enabled = env.TURNSTILE_REQUIRED === "true";
        return json({
          mediaEnabled: Boolean(env.MEDIA),
          turnstile: {
            enabled,
            siteKey: enabled && typeof env.TURNSTILE_SITE_KEY === "string"
              ? env.TURNSTILE_SITE_KEY
              : ""
          }
        });
      }

      if (url.pathname === "/api/me/export" && method === "GET") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) {
          return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        }
        const ownerHash = ownerId;
        const rate = await enforceRateLimit(env, request, "creator-export", 5, 60 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const format = url.searchParams.get("format") || "csv";
        if (!["csv", "json"].includes(format)) return json({ error: "INVALID_EXPORT_FORMAT" }, 400);
        const result = await env.DB.prepare(`
          /* creator-export-v1 */
          WITH ranked_bids AS (
            SELECT b.post_id, b.amount_minor,
              ROW_NUMBER() OVER (PARTITION BY b.post_id ORDER BY b.amount_minor, b.id) AS position,
              COUNT(*) OVER (PARTITION BY b.post_id) AS total
            FROM bids b INNER JOIN posts p ON p.id = b.post_id
            WHERE p.owner_hash = ?
          ), bid_stats AS (
            SELECT post_id, COUNT(*) AS estimates,
              ROUND(AVG(CASE WHEN position IN ((total + 1) / 2, (total + 2) / 2)
                THEN amount_minor END)) AS median_minor
            FROM ranked_bids GROUP BY post_id
          )
          SELECT p.id, p.title, p.category, p.currency, CASE WHEN p.status = 'hidden' AND p.creator_paused = 1 THEN 'closed' ELSE p.status END AS status, p.views, p.created_at,
            COALESCE(s.estimates, 0) AS estimates,
            CASE WHEN COALESCE(s.estimates, 0) >= 5 THEN s.median_minor ELSE NULL END AS median_minor
          FROM posts p LEFT JOIN bid_stats s ON s.post_id = p.id
          WHERE p.owner_hash = ?
          ORDER BY p.created_at DESC, p.id DESC LIMIT 5000
        `).bind(ownerHash, ownerHash).all();
        const items = (result.results || []).map(row => ({
          id: row.id, title: row.title, category: row.category,
          currency: row.currency || "CNY", status: row.status,
          views: Number(row.views || 0), estimates: Number(row.estimates || 0),
          revealedMedian: row.median_minor == null ? null :
            Number(row.median_minor) / currencyScale(row.currency || "CNY"),
          createdAt: row.created_at || null
        }));
        if (format === "json") {
          return new Response(JSON.stringify({
            exportedAt: new Date().toISOString(), count: items.length,
            truncated: items.length === 5000, items
          }, null, 2), {
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Content-Disposition": 'attachment; filename="value-creator-export.json"',
              "Cache-Control": "no-store",
              "X-Content-Type-Options": "nosniff"
            }
          });
        }
        const columns = ["id", "title", "category", "currency", "status", "views", "estimates", "revealedMedian", "createdAt"];
        const cell = value => {
          let text = value == null ? "" : String(value);
          if (/^[\\s\\u0000-\\u001f]*[=+@-]/.test(text)) text = "'" + text;
          return '"' + text.replace(/"/g, '""') + '"';
        };
        const csv = [columns.join(","), ...items.map(item => columns.map(key => cell(item[key])).join(","))].join("\r\n");
        return new Response("\uFEFF" + csv, {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="value-creator-export.csv"',
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff"
          }
        });
      }

      if (url.pathname === "/api/me/posts" && method === "GET") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) {
          return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        }
        const rawLimit = url.searchParams.get("limit") || "100";
        const rawOffset = url.searchParams.get("offset") || "0";
        const limit = Number(rawLimit);
        const offset = Number(rawOffset);
        if (!/^(?:[1-9]\d{0,2})$/.test(rawLimit) || !Number.isSafeInteger(limit) || limit > 100 ||
            !/^(0|[1-9]\d*)$/.test(rawOffset) || !Number.isSafeInteger(offset) || offset > 100000) {
          return json({ error: "INVALID_PAGINATION" }, 400);
        }
        const ownerHash = ownerId;
        const rate = await enforceRateLimit(env, request, "creator-posts", 30, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const rows = await env.DB.prepare(`
          /* creator-workspace-posts-v1 */
          WITH ranked_bids AS (
            SELECT b.post_id, b.amount_minor,
              ROW_NUMBER() OVER (PARTITION BY b.post_id ORDER BY b.amount_minor, b.id) AS position,
              COUNT(*) OVER (PARTITION BY b.post_id) AS total
            FROM bids b INNER JOIN posts p ON p.id = b.post_id
            WHERE p.owner_hash = ?
          ), bid_stats AS (
            SELECT post_id, COUNT(*) AS votes,
              ROUND(AVG(CASE WHEN position IN ((total + 1) / 2, (total + 2) / 2)
                THEN amount_minor END)) AS median_minor
            FROM ranked_bids GROUP BY post_id
          )
          SELECT p.id, p.title, p.category, p.currency, CASE WHEN p.status = 'hidden' AND p.creator_paused = 1 THEN 'closed' ELSE p.status END AS status, p.views, p.created_at,
            COALESCE(s.votes, 0) AS votes,p.subcategory,
            CASE WHEN COALESCE(s.votes, 0) >= 5 THEN s.median_minor ELSE NULL END AS median_minor
          FROM posts p LEFT JOIN bid_stats s ON s.post_id = p.id
          WHERE p.owner_hash = ?
          ORDER BY p.created_at DESC, p.id DESC LIMIT ? OFFSET ?
        `).bind(ownerHash, ownerHash, limit, offset).all();
        const [totalRow, aggregateRow] = await Promise.all([
          env.DB.prepare("SELECT COUNT(*) AS total FROM posts WHERE owner_hash = ?").bind(ownerHash).first(),
          env.DB.prepare(`
            SELECT COUNT(*) AS posts, COALESCE(SUM(p.views), 0) AS views,
              COALESCE(SUM((SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id)), 0) AS estimates,
              COALESCE(SUM(CASE WHEN (SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id) >= 5 THEN 1 ELSE 0 END), 0) AS revealed,
              COALESCE(SUM(CASE WHEN p.status = 'active' THEN 1 ELSE 0 END), 0) AS active,
              COALESCE(SUM(CASE WHEN p.status = 'hidden' AND p.creator_paused = 1 THEN 1 ELSE 0 END), 0) AS paused,
              COALESCE(SUM(CASE WHEN p.status = 'hidden' AND p.creator_paused = 0 THEN 1 ELSE 0 END), 0) AS hidden,
              COALESCE(SUM(CASE WHEN p.status = 'deleted' THEN 1 ELSE 0 END), 0) AS deleted
            FROM posts p WHERE p.owner_hash = ?
          `).bind(ownerHash).first()
        ]);
        const totalCount = Number(totalRow?.total || 0);
        const items = (rows.results || []).map(row => ({
          id: row.id, title: row.title, category: row.category,...(row.subcategory?{subcategory:row.subcategory}:{}),
          currency: row.currency || "CNY", status: row.status,
          views: Number(row.views || 0), votes: Number(row.votes || 0),
          median: row.median_minor == null ? null :
            Number(row.median_minor) / currencyScale(row.currency || "CNY"),
          revealed: Number(row.votes || 0) >= MIN_REVEAL_VOTES,
          createdAt: row.created_at || null
        }));
        return json({
          count: items.length,
          totalCount,
          limit, offset, hasMore: offset + items.length < totalCount, nextOffset: offset + items.length,
          totals: {
            posts: Number(aggregateRow?.posts || 0),
            views: Number(aggregateRow?.views || 0),
            estimates: Number(aggregateRow?.estimates || 0),
            revealed: Number(aggregateRow?.revealed || 0),
            active: Number(aggregateRow?.active || 0),
            paused: Number(aggregateRow?.paused || 0),
            hidden: Number(aggregateRow?.hidden || 0),
            deleted: Number(aggregateRow?.deleted || 0)
          },
          items,
          identity: "anonymous_creator",
          recovery: "optional_recovery_key"
        });
      }

      if (url.pathname === "/api/me/notifications/unread-count" && method === "GET") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        const rate = await enforceRateLimit(env, request, "creator-notifications-count", 120, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const ownerHash = ownerId;
        if (url.searchParams.get("home") === "1") {
          const counts = await env.DB.prepare(`
            SELECT (SELECT COUNT(*) FROM creator_notifications WHERE owner_hash=? AND read_at IS NULL) AS unreadCount,
              (SELECT COUNT(*) FROM post_comments c JOIN posts p ON p.id=c.post_id
               WHERE p.owner_hash=? AND p.status='active' AND c.status='visible' AND ${visibleThread} AND COALESCE(c.creator_reply,'')='') AS unanswered
          `).bind(ownerHash,ownerHash).first();
          return json(counts);
        }
        const unread = await env.DB.prepare("SELECT COUNT(*) AS total FROM creator_notifications WHERE owner_hash = ? AND read_at IS NULL").bind(ownerHash).first();
        return json({ unreadCount: Math.max(0, Number(unread?.total || 0)) });
      }

      if (url.pathname === "/api/me/notifications" && method === "GET") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        const cursor = url.searchParams.get("cursor") || "";
        const status = url.searchParams.get("status") || "all";
        const type = url.searchParams.get("type") || "all";
        let cursorCreatedAt = null, cursorId = null;
        if (cursor) {
          const separator = cursor.lastIndexOf("|");
          cursorCreatedAt = separator > 0 ? cursor.slice(0, separator) : "";
          cursorId = separator > 0 ? cursor.slice(separator + 1) : "";
        }
        if ((cursor && (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(cursorCreatedAt) || !validId(cursorId) || cursorId.length > 100)) ||
            !["all", "unread", "read"].includes(status) || !["all", "new_comment", "new_follower", "new_reveal"].includes(type)) {
          return json({ error: "INVALID_NOTIFICATION_PAGE" }, 400);
        }
        const rate = await enforceRateLimit(env, request, "creator-notifications-read", 60, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const ownerHash = ownerId;
        const readFilter = status === "unread" ? " AND n.read_at IS NULL" : status === "read" ? " AND n.read_at IS NOT NULL" : "";
        const typeFilter = type === "all" ? "" : " AND n.type = ?";
        const cursorFilter = cursor ? " AND (n.created_at < ? OR (n.created_at = ? AND n.id < ?))" : "";
        const bindings = [ownerHash];
        if (type !== "all") bindings.push(type);
        if (cursor) bindings.push(cursorCreatedAt, cursorCreatedAt, cursorId);
        const [page, unread] = await Promise.all([
          env.DB.prepare("SELECT n.id, n.type, n.message, n.post_id, p.title AS post_title, n.comment_id, n.created_at, n.read_at FROM creator_notifications n LEFT JOIN posts p ON p.id = n.post_id WHERE n.owner_hash = ?" + readFilter + typeFilter + cursorFilter + " ORDER BY n.created_at DESC, n.id DESC LIMIT 51").bind(...bindings).all(),
          env.DB.prepare("SELECT COUNT(*) AS total FROM creator_notifications WHERE owner_hash = ? AND read_at IS NULL").bind(ownerHash).first()
        ]);
        const rows = page.results || [];
        const hasMore = rows.length > 50;
        const pageRows = rows.slice(0, 50);
        const items = pageRows.map(row => ({
          id: row.id, type: row.type, message: row.message,
          postId: row.post_id || null, postTitle: row.post_title || null,
          commentId: row.comment_id || null, createdAt: row.created_at,
          readAt: row.read_at || null
        }));
        const last = pageRows[pageRows.length - 1];
        const nextCursor = hasMore && last ? String(last.created_at) + "|" + String(last.id) : null;
        return json({ items, unreadCount: Number(unread?.total || 0), limit: 50, hasMore, nextCursor, filters: { status, type } });
      }

      if (url.pathname === "/api/me/notifications/bulk" && method === "POST") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        const rate = await enforceRateLimit(env, request, "creator-notifications-bulk", 10, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const body = await readJson(request);
        const action = body?.action;
        const ids = Array.isArray(body?.ids) ? [...new Set(body.ids)] : [];
        if (!["read", "unread"].includes(action) || ids.length < 1 || ids.length > 10 ||
            ids.some(id => typeof id !== "string" || !validId(id) || id.includes("/") || /[\u0000-\u001f\u007f]/.test(id))) {
          return json({ error: "INVALID_BULK_NOTIFICATION_ACTION" }, 400);
        }
        const ownerHash = ownerId;
        const nextReadAt = action === "read" ? "CURRENT_TIMESTAMP" : "NULL";
        const expectedReadState = action === "read" ? "read_at IS NULL" : "read_at IS NOT NULL";
        const statements = ids.map(id => env.DB.prepare(
          "UPDATE creator_notifications SET read_at = " + nextReadAt + " WHERE id = ? AND owner_hash = ? AND " + expectedReadState
        ).bind(id, ownerHash));
        const results = await env.DB.batch(statements);
        const updated = results.reduce((sum, result) => sum + Number(result?.meta?.changes || 0), 0);
        const unread = await env.DB.prepare("SELECT COUNT(*) AS total FROM creator_notifications WHERE owner_hash = ? AND read_at IS NULL").bind(ownerHash).first();
        return json({ ok: true, action, requested: ids.length, updated, unreadCount: Number(unread?.total || 0) });
      }
      if (url.pathname === "/api/me/notifications/read-all" && method === "POST") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        const rate = await enforceRateLimit(env, request, "creator-notifications-write", 10, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const ownerHash = ownerId;
        const result = await env.DB.prepare("UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP WHERE owner_hash = ? AND read_at IS NULL").bind(ownerHash).run();
        return json({ ok: true, markedRead: Number(result?.meta?.changes || 0) });
      }

      if (url.pathname === "/api/me/notifications/clear-read" && method === "POST") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        const rate = await enforceRateLimit(env, request, "creator-notifications-write", 5, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const ownerHash = ownerId;
        const result = await env.DB.prepare("DELETE FROM creator_notifications WHERE owner_hash = ? AND read_at IS NOT NULL").bind(ownerHash).run();
        return json({ ok: true, deleted: Number(result?.meta?.changes || 0) });
      }

      const notificationUnreadMatch = url.pathname.match(/^\/api\/me\/notifications\/([^/]+)\/unread$/);
      if (notificationUnreadMatch && method === "POST") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        let notificationId;
        try { notificationId = decodeURIComponent(notificationUnreadMatch[1]); } catch { return json({ error: "NOTIFICATION_NOT_FOUND" }, 404); }
        if (!validId(notificationId) || notificationId.includes("/") || /[\u0000-\u001f\u007f]/.test(notificationId)) return json({ error: "NOTIFICATION_NOT_FOUND" }, 404);
        const rate = await enforceRateLimit(env, request, "creator-notifications-write", 30, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const ownerHash = ownerId;
        const existing = await env.DB.prepare("SELECT id, read_at FROM creator_notifications WHERE id = ? AND owner_hash = ?").bind(notificationId, ownerHash).first();
        if (!existing) return json({ error: "NOTIFICATION_NOT_FOUND" }, 404);
        if (existing.read_at) {
          await env.DB.prepare("UPDATE creator_notifications SET read_at = NULL WHERE id = ? AND owner_hash = ? AND read_at IS NOT NULL").bind(notificationId, ownerHash).run();
        }
        const unread = await env.DB.prepare("SELECT COUNT(*) AS total FROM creator_notifications WHERE owner_hash = ? AND read_at IS NULL").bind(ownerHash).first();
        return json({ ok: true, alreadyUnread: !existing.read_at, unreadCount: Number(unread?.total || 0) });
      }

      const notificationReadMatch = url.pathname.match(/^\/api\/me\/notifications\/([^/]+)\/read$/);
      if (notificationReadMatch && method === "POST") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) {
          return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        }
        let notificationId;
        try { notificationId = decodeURIComponent(notificationReadMatch[1]); } catch { return json({ error: "NOTIFICATION_NOT_FOUND" }, 404); }
        if (!validId(notificationId) || notificationId.includes("/") || /[\u0000-\u001f\u007f]/.test(notificationId)) {
          return json({ error: "NOTIFICATION_NOT_FOUND" }, 404);
        }
        const rate = await enforceRateLimit(env, request, "creator-notifications-write", 30, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const ownerHash = ownerId;
        const existing = await env.DB.prepare("SELECT id, read_at FROM creator_notifications WHERE id = ? AND owner_hash = ?")
          .bind(notificationId, ownerHash).first();
        if (!existing) return json({ error: "NOTIFICATION_NOT_FOUND" }, 404);
        if (!existing.read_at) {
          await env.DB.prepare("UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP WHERE id = ? AND owner_hash = ? AND read_at IS NULL")
            .bind(notificationId, ownerHash).run();
        }
        const unread = await env.DB.prepare("SELECT COUNT(*) AS total FROM creator_notifications WHERE owner_hash = ? AND read_at IS NULL")
          .bind(ownerHash).first();
        return json({ ok: true, alreadyRead: Boolean(existing.read_at), unreadCount: Number(unread?.total || 0) });
      }

      if (url.pathname === "/api/me/comments" && method === "GET") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) {
          return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        }
        const status = url.searchParams.get("status") || "visible";
        const reply = url.searchParams.get("reply") || "all";
        const sort = url.searchParams.get("sort") || "newest";
        const search = (url.searchParams.get("q") || "").normalize("NFKC").trim();
        const rawOffset = url.searchParams.get("offset") || "0";
        const offset = Number(rawOffset), limit = 30;
        if (!["visible", "hidden", "all"].includes(status) || !["all", "unanswered", "replied"].includes(reply) || !["newest", "helpful"].includes(sort) || search.length > 80 ||
            !/^(0|[1-9]\d*)$/.test(rawOffset) || !Number.isSafeInteger(offset) || offset > 10000) {
          return json({ error: "INVALID_COMMENT_PAGE" }, 400);
        }
        const rate = await enforceRateLimit(env, request, "creator-comments-read", 30, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const ownerHash = ownerId;
        const filter = (status === "all" ? "" : " AND c.status = ?") +
          ` AND p.status='active' AND (c.status='visible' OR c.creator_hidden=1) AND ${visibleThread}`;
        const replyFilter = reply === "all" ? "" : reply === "unanswered" ? " AND COALESCE(c.creator_reply, '') = ''" : " AND COALESCE(c.creator_reply, '') <> ''";
        const searchFilter = search ? " AND (instr(lower(c.content), lower(?)) > 0 OR instr(lower(p.title), lower(?)) > 0)" : "";
        const countSql = "SELECT COUNT(*) AS total FROM post_comments c INNER JOIN posts p ON p.id = c.post_id WHERE p.owner_hash = ?" + filter + replyFilter + searchFilter;
        const listSql = "SELECT c.id, c.post_id, p.title AS post_title, c.content, c.status, c.created_at, c.creator_reply, c.creator_replied_at, (SELECT COUNT(*) FROM comment_reactions cr WHERE cr.comment_id = c.id) AS reaction_count FROM post_comments c INNER JOIN posts p ON p.id = c.post_id WHERE p.owner_hash = ?" + filter + replyFilter + searchFilter + " ORDER BY " + (sort === "helpful" ? "reaction_count DESC, c.created_at DESC, c.id DESC" : "c.created_at DESC, c.id DESC") + " LIMIT ? OFFSET ?";
        const statusArgs = status === "all" ? [] : [status];
        const replyArgs = [];
        const searchArgs = search ? [search, search] : [];
        const [totalRow, page] = await Promise.all([
          env.DB.prepare(countSql).bind(ownerHash, ...statusArgs, ...replyArgs, ...searchArgs).first(),
          env.DB.prepare(listSql).bind(ownerHash, ...statusArgs, ...replyArgs, ...searchArgs, limit + 1, offset).all()
        ]);
        const items = (page.results || []).slice(0, limit).map(row => ({
          id: row.id, postId: row.post_id, postTitle: row.post_title, content: row.content,
          status: row.status, createdAt: row.created_at, reactionCount: Number(row.reaction_count || 0),
          creatorReply: row.creator_reply || "", creatorRepliedAt: row.creator_replied_at || null
        }));
        const total = Number(totalRow?.total || 0);
        return json({ items, total, offset, limit, hasMore: offset + items.length < total, nextOffset: offset + items.length, filters: { status, reply, q: search, sort } });
      }

      if (url.pathname === "/api/me/comments/bulk" && method === "POST") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) {
          return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        }
        const rate = await enforceRateLimit(env, request, "creator-comment-moderation-bulk", 10, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const body = await readJson(request);
        const action = body?.action;
        const ids = Array.isArray(body?.ids) ? [...new Set(body.ids)] : [];
        if (!["hide", "restore"].includes(action) || ids.length < 1 || ids.length > 10 ||
            ids.some(id => typeof id !== "string" || !validId(id))) {
          return json({ error: "INVALID_BULK_COMMENT_ACTION" }, 400);
        }
        const ownerHash = ownerId;
        const placeholders = ids.map(() => "?").join(",");
        const rows = await env.DB.prepare(
          "SELECT c.id, c.status FROM post_comments c INNER JOIN posts p ON p.id = c.post_id WHERE p.owner_hash = ? AND c.id IN (" + placeholders + ")"
        ).bind(ownerHash, ...ids).all();
        const byId = new Map((rows.results || []).map(row => [row.id, row.status]));
        const expected = action === "hide" ? "visible" : "hidden";
        const nextStatus = action === "hide" ? "hidden" : "visible";
        const eligible = ids.filter(id => byId.get(id) === expected);
        const statements = [];
        for (const id of eligible) {
          statements.push(env.DB.prepare(
            "UPDATE post_comments SET status = ?1, creator_hidden = (?1 = 'hidden') WHERE id = ? AND status = ? AND EXISTS (SELECT 1 FROM posts p WHERE p.id = post_comments.post_id AND p.owner_hash = ?) AND (status = 'visible' OR creator_hidden = 1)"
          ).bind(nextStatus, id, expected, ownerHash));
          if (action === "hide") {
            statements.push(env.DB.prepare(
              "UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP WHERE owner_hash = ? AND comment_id = ? AND type = 'new_comment' AND read_at IS NULL AND EXISTS (SELECT 1 FROM post_comments c INNER JOIN posts p ON p.id = c.post_id WHERE c.id = creator_notifications.comment_id AND c.status = 'hidden' AND p.owner_hash = ?)"
            ).bind(ownerHash, id, ownerHash));
          }
        }
        const results = statements.length ? await env.DB.batch(statements) : [];
        const changedIds = new Set(eligible.filter((id, index) => commentUpdated(results[index * (action === "hide" ? 2 : 1)])));
        const outcomes = ids.map(id => ({
          id,
          status: !byId.has(id) ? "not_found" : byId.get(id) !== expected ? "conflict" : changedIds.has(id) ? "updated" : "conflict"
        }));
        return json({ ok: true, action, outcomes, updated: changedIds.size });
      }

      const creatorCommentReplyMatch = url.pathname.match(/^\/api\/me\/comments\/([^/]+)\/reply$/);
      if (creatorCommentReplyMatch && method === "POST") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) {
          return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        }
        const commentId = creatorCommentReplyMatch[1];
        if (!validId(commentId)) return json({ error: "NOT_FOUND" }, 404);
        const rate = await enforceRateLimit(env, request, "creator-comment-reply", 20, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const body = await readJson(request);
        const content = typeof body?.content === "string" ? body.content.normalize("NFKC").trim() : "";
        if (!content || content.length > 500) return json({ error: "INVALID_CREATOR_REPLY" }, 400);
        const ownerHash = ownerId;
        const existing = await env.DB.prepare(
          "SELECT c.id, c.status FROM post_comments c INNER JOIN posts p ON p.id = c.post_id WHERE c.id = ? AND p.owner_hash = ?"
        ).bind(commentId, ownerHash).first();
        if (!existing) return json({ error: "NOT_FOUND" }, 404);
        if (existing.status !== "visible") return json({ error: "COMMENT_NOT_VISIBLE", status: existing.status }, 409);
        // Resolve only the notification tied to this exact reply. A concurrent
        // hide or owner change must leave the inbox untouched.
        const [updated] = await env.DB.batch([
          env.DB.prepare(
            `UPDATE post_comments SET creator_reply = ?1,
              creator_replied_at = CASE WHEN creator_reply = ?1 THEN creator_replied_at ELSE CURRENT_TIMESTAMP END,
              creator_reply_version = creator_reply_version + CASE WHEN creator_reply IS NOT NULL AND creator_reply <> ?1 THEN 1 ELSE 0 END
              WHERE id = ? AND status = 'visible' AND EXISTS (SELECT 1 FROM posts p WHERE p.id = post_comments.post_id AND p.owner_hash = ?)
                AND EXISTS (SELECT 1 FROM posts p WHERE p.id=post_comments.post_id AND p.status='active')
                AND (parent_id IS NULL OR EXISTS (SELECT 1 FROM post_comments root WHERE root.id=post_comments.parent_id
                     AND root.post_id=post_comments.post_id AND root.parent_id IS NULL AND root.status='visible'))`
          ).bind(content, commentId, ownerHash),
          env.DB.prepare(
            "UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP WHERE owner_hash = ? AND comment_id = ? AND type = 'new_comment' AND read_at IS NULL AND changes() = 1"
          ).bind(ownerHash, commentId)
        ]);
        if (Number(updated?.meta?.changes || 0) !== 1) return json({ error: "COMMENT_STATE_CONFLICT" }, 409);
        return json({ ok: true, id: commentId, creatorReply: content });
      }

      const creatorCommentActionMatch = url.pathname.match(/^\/api\/me\/comments\/([^/]+)$/);
      if (creatorCommentActionMatch && method === "POST") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) {
          return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        }
        const commentId = creatorCommentActionMatch[1];
        if (!validId(commentId)) return json({ error: "NOT_FOUND" }, 404);
        const rate = await enforceRateLimit(env, request, "creator-comment-moderation", 30, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const body = await readJson(request), action = body?.action;
        if (!["hide", "restore"].includes(action)) return json({ error: "INVALID_ACTION" }, 400);
        const ownerHash = ownerId;
        const existing = await env.DB.prepare(
          "SELECT c.id, c.status FROM post_comments c INNER JOIN posts p ON p.id = c.post_id WHERE c.id = ? AND p.owner_hash = ?"
        ).bind(commentId, ownerHash).first();
        if (!existing) return json({ error: "NOT_FOUND" }, 404);
        const expected = action === "hide" ? "visible" : "hidden";
        const nextStatus = action === "hide" ? "hidden" : "visible";
        if (existing.status !== expected) return json({ error: "COMMENT_STATE_CONFLICT", status: existing.status }, 409);
        const statements = [
          env.DB.prepare(
            "UPDATE post_comments SET status = ?1, creator_hidden = (?1 = 'hidden') WHERE id = ? AND status = ? AND EXISTS (SELECT 1 FROM posts p WHERE p.id = post_comments.post_id AND p.owner_hash = ?) AND (status = 'visible' OR creator_hidden = 1)"
          ).bind(nextStatus, commentId, expected, ownerHash)
        ];
        if (action === "hide") {
          statements.push(env.DB.prepare(
            "UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP WHERE owner_hash = ? AND comment_id = ? AND type = 'new_comment' AND read_at IS NULL AND EXISTS (SELECT 1 FROM post_comments c INNER JOIN posts p ON p.id = c.post_id WHERE c.id = creator_notifications.comment_id AND c.status = 'hidden' AND p.owner_hash = ?)"
          ).bind(ownerHash, commentId, ownerHash));
        }
        const results = await env.DB.batch(statements);
        if (!commentUpdated(results[0])) return json({ error: "COMMENT_STATE_CONFLICT" }, 409);
        return json({ ok: true, id: commentId, status: nextStatus });
      }

      if (url.pathname === "/api/me/benchmarks" && method === "GET") {
        return await creatorBenchmarks(request, env, url);
      }

      if (url.pathname === "/api/me/analytics" && method === "GET") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) {
          return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        }
        const rawWindowDays = url.searchParams.get("days") || "14";
        const windowDays = Number(rawWindowDays);
        if (!["7", "14", "30", "90"].includes(rawWindowDays)) {
          return json({ error: "INVALID_ANALYTICS_WINDOW" }, 400);
        }
        const ownerHash = ownerId;
        const rate = await enforceRateLimit(env, request, "creator-analytics", 20, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);

        const [summary, dailyViews, dailyBids, dailyFollowers, currentVisitors, previousViews, previousBids, leaders, conversionLeaders, opportunities, staleListings, categoryPerformance] = await Promise.all([
          env.DB.prepare(`
            /* creator-analytics-summary-v1 */
            SELECT COUNT(*) AS posts,
              COALESCE(SUM(views), 0) AS views,
              COALESCE(SUM((SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id)), 0) AS estimates,
              SUM(CASE WHEN p.views > 0 THEN 1 ELSE 0 END) AS posts_with_views,
              SUM(CASE WHEN (SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id) >= 1 THEN 1 ELSE 0 END) AS posts_with_estimates,
              SUM(CASE WHEN (SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id) >= 5 THEN 1 ELSE 0 END) AS revealed,
              SUM(CASE WHEN p.status = 'active' THEN 1 ELSE 0 END) AS active,
              SUM(CASE WHEN p.status = 'hidden' AND p.creator_paused = 1 THEN 1 ELSE 0 END) AS paused,
              SUM(CASE WHEN p.status = 'hidden' AND p.creator_paused = 0 THEN 1 ELSE 0 END) AS hidden,
              SUM(CASE WHEN p.status = 'deleted' THEN 1 ELSE 0 END) AS deleted,
              (SELECT COUNT(*) FROM creator_follows f JOIN creator_profiles cp ON cp.public_id = f.creator_public_id WHERE cp.owner_hash = ? AND cp.is_public = 1) AS followers
            FROM posts p WHERE owner_hash = ?
          `).bind(ownerHash, ownerHash).first(),
          env.DB.prepare(`
            /* creator-analytics-daily-views-v1 */
            WITH RECURSIVE days(day, n) AS (
              SELECT date('now', '-' || (? - 1) || ' days'), 0
              UNION ALL SELECT date(day, '+1 day'), n + 1 FROM days WHERE n < ? - 1
            )
            SELECT days.day, COUNT(v.post_id) AS views,
              COUNT(DISTINCT v.viewer_id) AS visitors
            FROM days LEFT JOIN post_views v ON v.viewed_at >= CAST(strftime('%s', days.day) AS INTEGER) * 1000
              AND v.viewed_at < CAST(strftime('%s', days.day, '+1 day') AS INTEGER) * 1000
              AND EXISTS (SELECT 1 FROM posts p WHERE p.id = v.post_id AND p.owner_hash = ?)
            GROUP BY days.day ORDER BY days.day
          `).bind(windowDays, windowDays, ownerHash).all(),
          env.DB.prepare(`
            /* creator-analytics-daily-bids-v1 */
            WITH RECURSIVE days(day, n) AS (
              SELECT date('now', '-' || (? - 1) || ' days'), 0
              UNION ALL SELECT date(day, '+1 day'), n + 1 FROM days WHERE n < ? - 1
            )
            SELECT days.day, COUNT(b.id) AS estimates
            FROM days LEFT JOIN bids b ON b.created_at >= days.day || ' 00:00:00'
              AND b.created_at < date(days.day, '+1 day') || ' 00:00:00'
              AND EXISTS (SELECT 1 FROM posts p WHERE p.id = b.post_id AND p.owner_hash = ?)
            GROUP BY days.day ORDER BY days.day
          `).bind(windowDays, windowDays, ownerHash).all(),
          env.DB.prepare(`
            /* creator-analytics-daily-followers-v1 */
            WITH RECURSIVE days(day, n) AS (
              SELECT date('now', '-' || (? - 1) || ' days'), 0
              UNION ALL SELECT date(day, '+1 day'), n + 1 FROM days WHERE n < ? - 1
            )
            SELECT days.day, COUNT(f.follower_hash) AS followers
            FROM days LEFT JOIN creator_profiles cp ON cp.owner_hash = ? AND cp.is_public = 1
            LEFT JOIN creator_follows f ON f.creator_public_id = cp.public_id
              AND f.created_at >= days.day || ' 00:00:00'
              AND f.created_at < date(days.day, '+1 day') || ' 00:00:00'
            GROUP BY days.day ORDER BY days.day
          `).bind(windowDays, windowDays, ownerHash).all(),
          env.DB.prepare(`
            /* creator-analytics-current-visitors-v1 */
            SELECT COUNT(DISTINCT v.viewer_id) AS visitors
            FROM post_views v INNER JOIN posts p ON p.id = v.post_id
            WHERE p.owner_hash = ?
              AND v.viewed_at >= CAST(strftime('%s', date('now', '-' || (? - 1) || ' days')) AS INTEGER) * 1000
              AND v.viewed_at < CAST(strftime('%s', date('now', '+1 day')) AS INTEGER) * 1000
          `).bind(ownerHash, windowDays).first(),
          env.DB.prepare(`
            /* creator-analytics-previous-views-v1 */
            SELECT COUNT(*) AS views, COUNT(DISTINCT v.viewer_id) AS visitors FROM post_views v
            INNER JOIN posts p ON p.id = v.post_id
            WHERE p.owner_hash = ?
              AND v.viewed_at >= CAST(strftime('%s', date('now', '-' || (2 * ? - 1) || ' days')) AS INTEGER) * 1000
              AND v.viewed_at < CAST(strftime('%s', date('now', '-' || (? - 1) || ' days')) AS INTEGER) * 1000
          `).bind(ownerHash, windowDays, windowDays).first(),
          env.DB.prepare(`
            /* creator-analytics-previous-bids-v1 */
            SELECT COUNT(*) AS estimates FROM bids b
            INNER JOIN posts p ON p.id = b.post_id
            WHERE p.owner_hash = ?
              AND b.created_at >= date('now', '-' || (2 * ? - 1) || ' days') || ' 00:00:00'
              AND b.created_at < date('now', '-' || (? - 1) || ' days') || ' 00:00:00'
          `).bind(ownerHash, windowDays, windowDays).first(),
          env.DB.prepare(`
            /* creator-analytics-leaders-v1 */
            SELECT p.id, p.title, p.category, CASE WHEN p.status = 'hidden' AND p.creator_paused = 1 THEN 'closed' ELSE p.status END AS status, p.views,
              (SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id) AS estimates
            FROM posts p WHERE p.owner_hash = ?
            ORDER BY estimates DESC, p.views DESC, p.created_at DESC LIMIT 5
          `).bind(ownerHash).all(),
          env.DB.prepare(`
            /* creator-analytics-conversion-v1 */
            SELECT p.id, p.title, p.category, p.views,
              (SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id) AS estimates
            FROM posts p
            WHERE p.owner_hash = ? AND (p.status = 'active' OR (p.status = 'hidden' AND p.creator_paused = 1)) AND p.views >= 20
              AND (SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id) >= 3
            ORDER BY (1.0 * (SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id)) / MAX(p.views, 1) DESC,
              estimates DESC, p.created_at DESC
            LIMIT 5
          `).bind(ownerHash).all(),
          env.DB.prepare(`
            /* creator-analytics-opportunities-v1 */
            SELECT p.id, p.title, p.category, p.views,
              (SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id) AS estimates
            FROM posts p
            WHERE p.owner_hash = ? AND p.status = 'active' AND p.views >= 20
              AND (SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id) < 3
            ORDER BY p.views DESC, p.created_at DESC
            LIMIT 3
          `).bind(ownerHash).all(),
          env.DB.prepare(`
            /* creator-analytics-stale-listings-v1 */
            SELECT p.id, p.title, p.category, p.views, p.created_at,
              CAST(julianday('now') - julianday(p.created_at) AS INTEGER) AS age_days,
              (SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id) AS estimates
            FROM posts p
            WHERE p.owner_hash = ? AND p.status = 'active'
              AND julianday(p.created_at) <= julianday('now', '-7 days')
              AND (SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id) < 3
            ORDER BY p.views DESC, p.created_at ASC
            LIMIT 5
          `).bind(ownerHash).all(),
          env.DB.prepare(`
            /* creator-analytics-category-performance-v1 */
            SELECT p.category, COUNT(*) AS posts,
              COALESCE(SUM(p.views), 0) AS views,
              COALESCE(SUM((SELECT COUNT(*) FROM bids b WHERE b.post_id = p.id)), 0) AS estimates,
              SUM(CASE WHEN p.status = 'active' THEN 1 ELSE 0 END) AS active
            FROM posts p
            WHERE p.owner_hash = ?
            GROUP BY p.category
            ORDER BY estimates DESC, views DESC, p.category ASC
            LIMIT 10
          `).bind(ownerHash).all()
        ]);
        const views = Number(summary?.views || 0);
        const estimates = Number(summary?.estimates || 0);
        const periodViews = (dailyViews.results || []).reduce((sum, row) => sum + Number(row.views || 0), 0);
        const periodEstimates = (dailyBids.results || []).reduce((sum, row) => sum + Number(row.estimates || 0), 0);
        const priorViews = Number(previousViews?.views || 0);
        const priorEstimates = Number(previousBids?.estimates || 0);
        const currentEstimatesPer100Views = periodViews > 0 ? Math.round(periodEstimates * 10000 / periodViews) / 100 : null;
        const previousEstimatesPer100Views = priorViews > 0 ? Math.round(priorEstimates * 10000 / priorViews) / 100 : null;
        const changePercent = (current, previous) => previous > 0 ? Math.round((current - previous) * 1000 / previous) / 10 : null;
        return json({
          windowDays,
          comparison: {
            currentViews: periodViews, previousViews: priorViews,
            currentEstimatesPer100Views, previousEstimatesPer100Views,
            estimatesPer100ViewsChangePercent: currentEstimatesPer100Views == null || previousEstimatesPer100Views == null
              ? null : changePercent(currentEstimatesPer100Views, previousEstimatesPer100Views),
            currentVisitors: Number(currentVisitors?.visitors || 0),
            previousVisitors: Number(previousViews?.visitors || 0),
            currentEstimates: periodEstimates, previousEstimates: priorEstimates,
            viewsChangePercent: changePercent(periodViews, priorViews),
            visitorsChangePercent: changePercent(Number(currentVisitors?.visitors || 0), Number(previousViews?.visitors || 0)),
            estimatesChangePercent: changePercent(periodEstimates, priorEstimates)
          },
          summary: {
            posts: Number(summary?.posts || 0), views,
            estimates, revealed: Number(summary?.revealed || 0),
            active: Number(summary?.active || 0), paused: Number(summary?.paused || 0),
            hidden: Number(summary?.hidden || 0), deleted: Number(summary?.deleted || 0),
            followers: Number(summary?.followers || 0),
            estimatesPer100Views: views > 0 ? Math.round(estimates * 10000 / views) / 100 : null
          },
          funnel: (() => {
            const total = Number(summary?.posts || 0);
            const viewed = Number(summary?.posts_with_views || 0);
            const participated = Number(summary?.posts_with_estimates || 0);
            const revealed = Number(summary?.revealed || 0);
            const rate = (count, base) => base > 0 ? Math.round(count * 1000 / base) / 10 : null;
            return {
              totalPosts: total, viewedPosts: viewed, participatedPosts: participated, revealedPosts: revealed,
              viewCoveragePercent: rate(viewed, total),
              estimateParticipationPercent: rate(participated, viewed),
              revealAmongParticipatingPercent: rate(revealed, participated)
            };
          })(),
          daily: (dailyViews.results || []).map((row, index) => ({
            day: row.day, views: Number(row.views || 0),
            visitors: Number(row.visitors || 0),
            estimates: Number(dailyBids.results?.[index]?.estimates || 0),
            newFollowers: Number(dailyFollowers.results?.[index]?.followers || 0)
          })),
          leaders: (leaders.results || []).map(row => ({
            id: row.id, title: row.title, category: row.category, status: row.status,
            views: Number(row.views || 0), estimates: Number(row.estimates || 0)
          })),
          conversionLeaders: (conversionLeaders.results || []).map(row => {
            const views = Number(row.views || 0), estimates = Number(row.estimates || 0);
            return {
              id: row.id, title: row.title, category: row.category,
              views, estimates,
              estimatesPer100Views: views > 0 ? Math.round(estimates * 10000 / views) / 100 : null
            };
          }),
          opportunities: (opportunities.results || []).map(row => ({
            id: row.id, title: row.title, category: row.category,
            views: Number(row.views || 0), estimates: Number(row.estimates || 0),
            suggestion: "内容已有一定触达，但估价参与偏少；可补充成色、规格、使用时间和期望交易条件。"
          })),
          staleListings: (staleListings.results || []).map(row => ({
            id: row.id, title: row.title, category: row.category,
            views: Number(row.views || 0), estimates: Number(row.estimates || 0),
            ageDays: Math.max(7, Number(row.age_days || 0)),
            suggestion: Number(row.views || 0) < 20
              ? "已公开至少 7 天但内容触达不足 20 次：先检查标题可搜索性、封面与分享渠道。"
              : "已有一定内容触达但估价不足 3 份：补充规格、成色、使用时间、瑕疵和交易条件。"
          })),
          categoryPerformance: (categoryPerformance.results || []).map(row => {
            const views = Number(row.views || 0), estimates = Number(row.estimates || 0);
            return {
              category: row.category, posts: Number(row.posts || 0),
              active: Number(row.active || 0), views, estimates,
              estimatesPer100Views: views > 0 ? Math.round(estimates * 10000 / views) / 100 : null
            };
          })
        });
      }

      if (url.pathname === "/api/me/posts/bulk" && method === "POST") {
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) {
          return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        }
        const ownerHash = ownerId;
        const rate = await enforceRateLimit(env, request, "creator-post-bulk", 8, 60 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const body = await readJson(request);
        const action = body?.action;
        const rawIds = body?.ids;
        if (!Array.isArray(rawIds) || rawIds.length < 1 || rawIds.length > 50 ||
            rawIds.some(id => typeof id !== "string" || !validId(id))) {
          return json({ error: "INVALID_BULK_SELECTION", maximum: 50 }, 400);
        }
        const ids = [...new Set(rawIds)];
        if (!["pause", "reopen", "delete", "restore"].includes(action)) {
          return json({ error: "INVALID_BULK_ACTION" }, 400);
        }
        const nextStatus = action === "pause" ? "closed" : action === "reopen" ? "active" : action === "restore" ? "closed" : "deleted";
        const eligibleStatuses = action === "restore" ? "status = 'deleted'" : "(status = 'active' OR (status = 'hidden' AND creator_paused = 1))";
        const statements = [];
        const statusResultIndexes = [];
        for (const id of ids) {
          statusResultIndexes.push(statements.length);
          statements.push(env.DB.prepare(`
            UPDATE posts SET status = ?, creator_paused = ?
            WHERE owner_hash = ? AND ${eligibleStatuses} AND id = ?
          `).bind(nextStatus === "closed" ? "hidden" : nextStatus, nextStatus === "closed" ? 1 : 0, ownerHash, id));
          if (action === "delete") {
            statements.push(env.DB.prepare(`
              UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP
              WHERE owner_hash = ? AND post_id = ? AND type = 'new_comment' AND read_at IS NULL AND changes() = 1
                AND EXISTS (SELECT 1 FROM posts p WHERE p.id = ? AND p.owner_hash = ? AND p.status = 'deleted')
            `).bind(ownerHash, id, id, ownerHash));
          }
        }
        const results = await env.DB.batch(statements);
        const outcomes = ids.map((id, index) => ({
          id,
          status: Number(results[statusResultIndexes[index]]?.meta?.changes || 0) > 0 ? "updated" : "skipped"
        }));
        const changed = outcomes.filter(item => item.status === "updated").length;
        return json({
          ok: true, action, status: nextStatus,
          requested: ids.length, changed, skipped: ids.length - changed,
          outcomes
        });
      }
      const creatorRestoreMatch = url.pathname.match(new RegExp("^/api/me/posts/([^/]+)/restore$"));
      if (creatorRestoreMatch && method === "POST") {
        let postId;
        try { postId = decodeURIComponent(creatorRestoreMatch[1]); }
        catch { return json({ error: "INVALID_POST_ID" }, 400); }
        if (!validId(postId)) return json({ error: "INVALID_POST_ID" }, 400);
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        const ownerHash = ownerId;
        const rate = await enforceRateLimit(env, request, "creator-post-restore", 10, 60 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const result = await env.DB.prepare("UPDATE posts SET status = 'hidden', creator_paused = 1 WHERE id = ? AND owner_hash = ? AND status = 'deleted'").bind(postId, ownerHash).run();
        if (!result.meta?.changes) return json({ error: "POST_NOT_FOUND_OR_NOT_RESTORABLE" }, 404);
        return json({ ok: true, id: postId, status: "closed", restored: true });
      }

      const creatorDeleteMatch = url.pathname.match(/^\/api\/me\/posts\/([^/]+)$/);
      if (creatorDeleteMatch && method === "DELETE") {
        let postId;
        try { postId = decodeURIComponent(creatorDeleteMatch[1]); }
        catch { return json({ error: "INVALID_POST_ID" }, 400); }
        if (!validId(postId)) return json({ error: "INVALID_POST_ID" }, 400);
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) {
          return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        }
        const ownerHash = ownerId;
        const rate = await enforceRateLimit(env, request, "creator-post-delete", 5, 60 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const results = await env.DB.batch([
          env.DB.prepare(`
            UPDATE posts SET status = ?, creator_paused = ?
            WHERE owner_hash = ? AND (status = 'active' OR (status = 'hidden' AND creator_paused = 1)) AND id = ?
          `).bind('deleted', 0, ownerHash, postId),
          env.DB.prepare(`
            UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP
            WHERE owner_hash = ? AND post_id = ? AND type = 'new_comment' AND read_at IS NULL
              AND EXISTS (SELECT 1 FROM posts p WHERE p.id = ? AND p.owner_hash = ? AND p.status = 'deleted')
          `).bind(ownerHash, postId, postId, ownerHash)
        ]);
        if (!Number(results[0]?.meta?.changes || 0)) {
          return json({ error: "POST_NOT_FOUND_OR_NOT_DELETABLE" }, 404);
        }
        return json({ ok: true, id: postId, status: "deleted" });
      }

      const creatorEditMatch = url.pathname.match(/^\/api\/me\/posts\/([^/]+)\/edit$/);
      if (creatorEditMatch && method === "POST") {
        let postId;
        try { postId = decodeURIComponent(creatorEditMatch[1]); }
        catch { return json({ error: "INVALID_POST_ID" }, 400); }
        if (!validId(postId)) return json({ error: "INVALID_POST_ID" }, 400);
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) {
          return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        }
        const ownerHash = ownerId;
        const rate = await enforceRateLimit(env, request, "creator-post-edit", 15, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const body = await readJson(request);
        const title = typeof body?.title === "string" ? body.title.normalize("NFKC").trim() : "";
        if (!title || title.length > 60) {
          return json({ error: "INVALID_POST_TITLE", maximumLength: 60 }, 400);
        }
        const result = await env.DB.prepare(`
          UPDATE posts SET title = ?
          WHERE id = ? AND owner_hash = ? AND (status = 'active' OR (status = 'hidden' AND creator_paused = 1))
        `).bind(title, postId, ownerHash).run();
        if (!result.meta?.changes) {
          return json({ error: "POST_NOT_FOUND_OR_NOT_EDITABLE" }, 404);
        }
        return json({ ok: true, id: postId, title });
      }

      const creatorMediaMatch = url.pathname.match(/^\/api\/me\/posts\/([^/]+)\/media$/);
      if (creatorMediaMatch && (method === "GET" || method === "PUT")) {
        let postId;
        try { postId = decodeURIComponent(creatorMediaMatch[1]); }
        catch { return json({ error: "INVALID_POST_ID" }, 400); }
        if (!validId(postId)) return json({ error: "INVALID_POST_ID" }, 400);
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        const ownerHash = ownerId;
        const post = await env.DB.prepare("SELECT id, image_key FROM posts WHERE id = ? AND owner_hash = ? AND (status = 'active' OR (status = 'hidden' AND creator_paused = 1))").bind(postId, ownerHash).first();
        if (!post) return json({ error: "POST_NOT_FOUND_OR_NOT_MANAGEABLE" }, 404);
        if (method === "GET") {
          const rows = await env.DB.prepare("SELECT media_key, position FROM post_media WHERE post_id = ? ORDER BY position ASC").bind(postId).all();
          const items = rows.results || [];
          if (!items.length && post.image_key) items.push({ media_key: post.image_key, position: 0 });
          return json({ items: items.map(item => ({ key: item.media_key, imageUrl: "/media/" + item.media_key, position: item.position })), limit: 6 });
        }
        const rate = await enforceRateLimit(env, request, "creator-post-media-write", 20, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const body = await readJson(request);
        const keys = body?.mediaKeys;
        const keyPattern = /^[0-9a-f]{12}\/[0-9a-f-]{36}\.(jpg|png|webp|gif)$/i;
        if (!Array.isArray(keys) || keys.length > 6 || keys.some(key => typeof key !== "string" || !keyPattern.test(key)) || new Set(keys).size !== keys.length) return json({ error: "INVALID_POST_MEDIA", limit: 6 }, 400);
        if (keys.length && !env.MEDIA) return json({ error: "MEDIA_STORAGE_UNAVAILABLE" }, 503);
        for (const key of keys) {
          const deletion = await env.DB.prepare("SELECT 1 AS deleting FROM media_deletions WHERE media_key = ?").bind(key).first();
          if (deletion) return json({ error: "MEDIA_DELETING" }, 409);
          const object = await env.MEDIA.get(key);
          if (!object || object.customMetadata?.ownerHash !== ownerHash) return json({ error: "MEDIA_NOT_OWNED" }, 403);
        }
        const statements = [
          env.DB.prepare("DELETE FROM post_media WHERE post_id = ?").bind(postId),
          ...keys.map((key, position) => env.DB.prepare("INSERT INTO post_media (media_key, post_id, position) VALUES (?, ?, ?)").bind(key, postId, position)),
          env.DB.prepare("UPDATE posts SET image_key = ? WHERE id = ? AND owner_hash = ?").bind(keys[0] || null, postId, ownerHash)
        ];
        try {
          await env.DB.batch(statements);
        } catch (error) {
          if (String(error?.message || "").includes("MEDIA_DELETING")) return json({ error: "MEDIA_DELETING" }, 409);
          throw error;
        }
        return json({ ok: true, items: keys.map((key, position) => ({ key, imageUrl: "/media/" + key, position })), coverKey: keys[0] || null, limit: 6 });
      }

      const creatorStatusMatch = url.pathname.match(/^\/api\/me\/posts\/([^/]+)\/status$/);
      if (creatorStatusMatch && method === "POST") {
        const postId = decodeURIComponent(creatorStatusMatch[1]);
        if (!validId(postId)) return json({ error: "INVALID_POST_ID" }, 400);
        const ownerId = await resolveOwnerHash(request,env.DB);
        if (!ownerId) {
          return json({ error: "CREATOR_IDENTITY_REQUIRED" }, 401);
        }
        const ownerHash = ownerId;
        const rate = await enforceRateLimit(env, request, "creator-post-status", 20, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const body = await readJson(request);
        if (!body || !["active", "closed"].includes(body.status)) {
          return json({ error: "INVALID_CREATOR_STATUS" }, 400);
        }
        const result = await env.DB.prepare(`
          UPDATE posts SET status = ?, creator_paused = ?
          WHERE id = ? AND owner_hash = ? AND (status = 'active' OR (status = 'hidden' AND creator_paused = 1))
        `).bind(body.status === "closed" ? "hidden" : body.status, body.status === "closed" ? 1 : 0, postId, ownerHash).run();
        if (!result.meta?.changes) {
          return json({ error: "POST_NOT_FOUND_OR_NOT_MANAGEABLE" }, 404);
        }
        return json({ ok: true, id: postId, status: body.status });
      }

      if (url.pathname === "/api/readiness" && method === "GET") {
        const status=await readinessState(env);
        return json(status,status.error?503:200);
      }

      // Minimal public catalog for a database that has not yet been upgraded.
      // No legacy amounts, identity columns, or writes are needed.
      if (url.pathname === "/api/catalog" && method === "GET") {
        const q = (url.searchParams.get("q") || "").trim().slice(0,100);
        const category = url.searchParams.get("category") || "";
        const popular = url.searchParams.get("sort") === "views";
        if (category && !ALLOWED_CATEGORIES.includes(category)) return json({ error:"INVALID_FILTER" },400);
        const { results } = await env.DB.prepare(`
          SELECT title, category, views FROM posts WHERE status = 'active'
            ${q ? "AND instr(lower(title), lower(?)) > 0" : ""}
            ${category ? "AND category = ?" : ""}
          ORDER BY ${popular ? "views DESC," : ""} created_at DESC, id DESC LIMIT 30
        `).bind(...[q,category].filter(Boolean)).all();
        return json({ items:results });
      }

      if (url.pathname === "/api/health" && method === "GET") {
        // Keep this endpoint safe for public regional probes: report dependency
        // state, but never expose database errors, bindings, or configuration.
        try {
          const result = await env.DB.prepare("SELECT 1 AS ok").first();
          const database = result?.ok === 1 ? "ok" : "unavailable";
          const ok = database === "ok";
          return json({
            ok,
            service: "ok",
            database
          }, ok ? 200 : 503);
        } catch {
          return json({
            ok: false,
            service: "ok",
            database: "unavailable"
          }, 503);
        }
      }


      if(url.pathname==="/api/topics"||url.pathname==="/api/topics/post"){
        if(method!=="GET")return json({error:"METHOD_NOT_ALLOWED"},405);
        if(url.pathname==="/api/topics"){
          const lens=topicLens(url.searchParams);if(lens===null)return json({error:"INVALID_TOPIC_SCOPE"},400);
          return json(await topicBoard(env.DB,lens));
        }
        const id=topicId(url.searchParams);if(!id)return json({error:"INVALID_TOPIC_SCOPE"},400);
        const data=await topicPost(env.DB,id);return data?json(data):json({error:"TOPIC_UNAVAILABLE"},404);
      }

      if(url.pathname==="/api/practice/duels"&&method==="POST"){
        if(url.searchParams.size)return duelJson({error:"INVALID_DUEL_REQUEST"},400);
        const rate=await enforceRateLimit(env,request,"practice-duel-create",10,3600);
        if(!rate.allowed)return rateLimited(rate.retryAfter);
        const body=await readJson(request);
        if(!body||Array.isArray(body)||Object.keys(body).sort().join(",")!=="guess,round"||!practiceToken(body.round)||typeof body.guess!=="string")return duelJson({error:"INVALID_DUEL_REQUEST"},400);
        const result=await createDuel(env.DB,body.round,body.guess,parseMinorAmount);
        if(result.error)return duelJson({error:result.error},result.status);
        return setDuelCookie(duelJson(result.data,201),result.id,result.secret,result.expires);
      }
      const duelMatch=url.pathname.match(/^\/api\/practice\/duels\/([a-f0-9]{32})(\/join)?$/);
      if(duelMatch){
        const id=duelMatch[1],joining=!!duelMatch[2];
        if(url.searchParams.size)return duelJson({error:"INVALID_DUEL_REQUEST"},400);
        const hash=await duelHash(getCookie(request,duelCookieName(id)));
        if(method==="GET"&&!joining){
          const row=await duelSnapshot(env.DB,id);
          return row?duelJson({id,...duelView(row,hash)}):duelJson({error:"DUEL_UNAVAILABLE"},404);
        }
        if(method==="POST"&&joining){
          const rate=await enforceRateLimit(env,request,"practice-duel-join",24,3600);
          if(!rate.allowed)return rateLimited(rate.retryAfter);
          const body=await readJson(request);
          if(!body||Array.isArray(body)||Object.keys(body).join(",")!=="guess"||typeof body.guess!=="string")return duelJson({error:"INVALID_DUEL_REQUEST"},400);
          const result=await joinDuel(env.DB,id,body.guess,hash,parseMinorAmount);
          const response=result.error?duelJson({error:result.error},result.status):duelJson(result.data,201);
          return result.secret?setDuelCookie(response,id,result.secret,result.expires):response;
        }
        if(method==="DELETE"&&!joining){
          if(!hash)return duelJson({error:"DUEL_UNAVAILABLE"},404);
          const rate=await enforceRateLimit(env,request,"practice-duel-withdraw",30,3600);
          if(!rate.allowed)return rateLimited(rate.retryAfter);
          return await removeDuel(env.DB,id,hash)?setDuelCookie(duelJson({removed:true}),id,null):duelJson({error:"DUEL_UNAVAILABLE"},404);
        }
        return duelJson({error:"METHOD_NOT_ALLOWED"},405);
      }
      if (["/api/practice/deck","/api/practice/lineup","/api/practice/card","/api/practice/reveal"].includes(url.pathname)) {
        if(method!=="GET")return json({error:"METHOD_NOT_ALLOWED"},405);
        const params=url.searchParams;
        if(url.pathname.endsWith("/deck"))return params.size?json({error:"INVALID_PRACTICE_REQUEST"},400):json(await practiceDeck(env.DB));
        if(url.pathname.endsWith("/lineup"))return params.size?json({error:"INVALID_PRACTICE_REQUEST"},400):json(await practiceLineup(env.DB));
        const round=params.get("round");
        if(params.size!==1||!practiceToken(round))return json({error:"INVALID_PRACTICE_REQUEST"},400);
        const data=await practiceRound(env.DB,round,url.pathname.endsWith("/reveal"));
        return data?json(data):json({error:"ROUND_UNAVAILABLE"},404);
      }
      if(url.pathname==="/api/value-dossier"&&method==="GET"){
        const scope=parseDossier(url.searchParams);
        if(!scope)return json({error:"INVALID_DOSSIER_SCOPE"},400);
        const report=await dossierReport(env.DB,scope);
        return report.error?json({error:report.error},report.status):json(report.data);
      }
      if (url.pathname === "/api/market/research" && method === "GET") {
        const filters = researchFilter(url.searchParams);
        if (!filters) return json({error:"INVALID_RESEARCH_FILTER"},400);
        const rate = await enforceRateLimit(env,request,"market-research",30,60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        return json(await researchReport(env.DB,filters));
      }
      if (url.pathname === "/api/market/overview" && method === "GET") {
        const currency = url.searchParams.get("currency") || "CNY";
        const category = url.searchParams.get("category") || "";
        const rawDays = url.searchParams.get("days") || "90";
        const days = Number(rawDays);
        if (!ALLOWED_CURRENCIES.includes(currency) || !MARKET_DAYS.includes(rawDays) ||
            !["", ...ALLOWED_CATEGORIES].includes(category)) {
          return json({ error: "INVALID_MARKET_FILTER" }, 400);
        }
        const limit = await enforceRateLimit(env, request, "market-overview", 60, 60);
        if (!limit.allowed) return rateLimited(limit.retryAfter);
        const modifier = `-${days} days`;
        const categoryClause = category ? " AND p.category = ?" : "";
        const args = [currency, modifier, ...(category ? [category] : []), modifier];
        const eligibleCte = `
          WITH scoped AS (
            SELECT p.id, p.category, p.currency FROM posts p
            WHERE p.status='active' AND p.currency=? AND p.created_at >= datetime('now', ?)${categoryClause}
          ), ${marketPostStats("scoped")}
        `;
        const [categoryRows, summaryRow, trendRows] = await Promise.all([
          env.DB.prepare(`
            /* market-category-v1 */
            ${eligibleCte}, ranked AS (
              SELECT category, votes, median_minor,
                ROW_NUMBER() OVER (PARTITION BY category ORDER BY median_minor) AS position,
                COUNT(*) OVER (PARTITION BY category) AS category_total
              FROM post_stats WHERE median_minor IS NOT NULL
            ), disclosed AS (
              SELECT category, SUM(votes) AS quote_count,
                CASE WHEN COUNT(*) >= 5 THEN MAX(CASE WHEN position = (category_total + 3) / 4
                  THEN median_minor END) END AS lower_minor,
                CASE WHEN COUNT(*) >= 5 THEN MAX(CASE WHEN position = (3 * category_total + 3) / 4
                  THEN median_minor END) END AS upper_minor,
                ROUND(AVG(median_minor)) AS average_post_median_minor,
                ROUND(AVG(CASE WHEN position IN ((category_total + 1) / 2, (category_total + 2) / 2)
                  THEN median_minor END)) AS median_post_median_minor
              FROM ranked GROUP BY category HAVING COUNT(*) >= 3
            ), coverage AS (
              SELECT category, COUNT(*) AS active_count,
                COUNT(median_minor) AS post_count,
                COUNT(*) FILTER (WHERE votes=4) AS one_away,
                COUNT(*) FILTER (WHERE votes=0) AS no_bids
              FROM post_stats GROUP BY category
            )
            SELECT coverage.*, disclosed.quote_count, disclosed.lower_minor, disclosed.upper_minor,
              disclosed.average_post_median_minor, disclosed.median_post_median_minor
            FROM coverage LEFT JOIN disclosed USING(category) ORDER BY post_count DESC, category
          `).bind(...args).all(),
          env.DB.prepare(`
            /* market-summary-v1 */
            ${eligibleCte}, ranked AS (
              SELECT votes, median_minor, ROW_NUMBER() OVER (ORDER BY median_minor) AS position,
                COUNT(*) OVER () AS total FROM post_stats WHERE median_minor IS NOT NULL
            )
            SELECT COUNT(*) AS mature_posts, COALESCE(SUM(votes), 0) AS quote_count,
              CASE WHEN COUNT(*) >= 3 THEN ROUND(AVG(median_minor)) ELSE NULL END AS average_post_median_minor,
              CASE WHEN COUNT(*) >= 3 THEN ROUND(AVG(CASE WHEN position IN ((total + 1) / 2, (total + 2) / 2)
                THEN median_minor END)) ELSE NULL END AS market_median_minor,
              (SELECT COUNT(*) FROM scoped) AS eligible_posts
            FROM ranked
          `).bind(...args).first(),
          env.DB.prepare(`
            /* market-trends-v1 */
            WITH weekly_bids AS (
              SELECT p.id, p.category, date(b.created_at, '-6 days', 'weekday 1') AS bucket, b.amount_minor,
                ROW_NUMBER() OVER (PARTITION BY p.id, date(b.created_at, '-6 days', 'weekday 1') ORDER BY b.amount_minor) AS position,
                COUNT(*) OVER (PARTITION BY p.id, date(b.created_at, '-6 days', 'weekday 1')) AS total
              FROM posts p INNER JOIN bids b ON b.post_id = p.id
              WHERE p.status = 'active' AND p.currency = ?
                AND p.created_at >= datetime('now', ?)${categoryClause}
                AND b.created_at >= datetime('now', ?) AND b.amount_minor IS NOT NULL
            ), post_weeks AS (
              SELECT id, category, bucket, COUNT(*) AS votes,
                ROUND(AVG(CASE WHEN position IN ((total + 1) / 2, (total + 2) / 2)
                  THEN amount_minor END)) AS median_minor
              FROM weekly_bids GROUP BY id, category, bucket HAVING COUNT(*) >= 5
            ), ranked AS (
              SELECT category, bucket, votes, median_minor,
                ROW_NUMBER() OVER (PARTITION BY category, bucket ORDER BY median_minor) AS position,
                COUNT(*) OVER (PARTITION BY category, bucket) AS bucket_total
              FROM post_weeks
            )
            SELECT category, bucket, COUNT(*) AS post_count, SUM(votes) AS quote_count,
              ROUND(AVG(median_minor)) AS average_post_median_minor,
              ROUND(AVG(CASE WHEN position IN ((bucket_total + 1) / 2, (bucket_total + 2) / 2)
                THEN median_minor END)) AS median_post_median_minor
            FROM ranked GROUP BY category, bucket HAVING COUNT(*) >= 3 ORDER BY bucket, category
          `).bind(...args).all()
        ]);
        const scale = currencyScale(currency);
        const coverage = (categoryRows.results || []).map(row => ({
          category: row.category, active: Number(row.active_count ?? row.post_count),
          mature: Number(row.post_count), oneAway: Number(row.one_away || 0), noBids: Number(row.no_bids || 0)
        }));
        const categories = (categoryRows.results || []).filter(row => row.post_count >= 3).map(row => ({
          category: row.category, posts: Number(row.post_count || 0), quotes: Number(row.quote_count || 0),
          lower: row.lower_minor == null ? null : row.lower_minor / scale,
          upper: row.upper_minor == null ? null : row.upper_minor / scale,
          average: row.average_post_median_minor == null ? null : Number(row.average_post_median_minor) / scale,
          median: row.median_post_median_minor == null ? null : Number(row.median_post_median_minor) / scale
        }));
        const trends = (trendRows.results || []).map(row => ({
          category: row.category, week: row.bucket, posts: Number(row.post_count || 0), quotes: Number(row.quote_count || 0),
          median: Number(row.median_post_median_minor) / scale
        }));
        return json({
          currency, category: category || null, days, minimumPostVotes: 5, minimumBucketPosts: 3,
          summary: (() => {
            const maturePosts = Number(summaryRow?.mature_posts || 0);
            const eligiblePosts = Number(summaryRow?.eligible_posts || 0);
            return {
              maturePosts, eligiblePosts,
              matureCoveragePercent: eligiblePosts ? Math.round(maturePosts / eligiblePosts * 1000) / 10 : 0,
              quotes: Number(summaryRow?.quote_count || 0),
              average: summaryRow?.average_post_median_minor == null ? null : Number(summaryRow.average_post_median_minor) / scale,
              median: summaryRow?.market_median_minor == null ? null : Number(summaryRow.market_median_minor) / scale
            };
          })(),
          methodology: {
            postMaturityVotes: 5, minimumMarketPosts: 3, minimumTrendPostsPerWeek: 3, quartiles: "nearest rank, at least 5 mature posts", weekStarts: "Monday (UTC)",
            unit: "one median per eligible post; posts weighted equally",
            priceDisclosure: "market values are withheld below the minimum mature-post sample",
            coverageDisclosure: "coverage is mature posts divided by active posts in the selected currency, category, and time window"
          },
          coverage, categories, trends
        });
      }

      if (url.pathname === "/api/discover" && method === "GET") {
        const rawOffset = url.searchParams.get("offset") || "0";
        const offset = Number(rawOffset);
        if (!/^(0|[1-9]\d*)$/.test(rawOffset) || !Number.isSafeInteger(offset) || offset > 100000) {
          return json({ error: "INVALID_OFFSET" }, 400);
        }

                // Keep newly-created posts out of later pages in the same discovery session.
        // Ranking signals remain live; this fence specifically prevents new inserts
        // from shifting the offset window while a visitor is paging through results.
        const rawSnapshot = url.searchParams.get("snapshot");
        let snapshotCreatedAt = "";
        let snapshotId = "";
        if (rawSnapshot !== null) {
          const separator = rawSnapshot.indexOf("|");
          snapshotCreatedAt = separator > 0 ? rawSnapshot.slice(0, separator) : "";
          snapshotId = separator > 0 ? rawSnapshot.slice(separator + 1) : "";
          if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(snapshotCreatedAt) ||
              !/^[A-Za-z0-9_-]{4,128}$/.test(snapshotId)) {
            return json({ error: "INVALID_DISCOVERY_SNAPSHOT" }, 400);
          }
        } else {
          const latestPost = await env.DB.prepare(
            "SELECT created_at, id FROM posts WHERE status = 'active' ORDER BY created_at DESC, id DESC LIMIT 1"
          ).first();
          snapshotCreatedAt = latestPost?.created_at || "";
          snapshotId = latestPost?.id || "";
        }

        const viewerId = await resolveOwnerHash(request,env.DB);
        const viewerHash = viewerId || "";
        const filters=discoveryFilters(url.searchParams);
        if (!filters) return json({ error: "INVALID_FILTER" }, 400);
        const {q:query,reveal,sort,searchTerms}=filters;
        let personalizationHash = "";
        if (sort === "for-you") {
          const ownerId = await resolveOwnerHash(request,env.DB);
          if (!ownerId) {
            return json({ error: "PERSONALIZATION_REQUIRES_IDENTITY" }, 401);
          }
          personalizationHash = ownerId;
        }
        const {filterSql,filterArgs}=discoveryWhere(request, viewerHash, filters, snapshotCreatedAt, snapshotId);
        const totalRow = await env.DB.prepare(`
          SELECT COUNT(*) AS total
          FROM posts p
          WHERE ${filterSql}
        `).bind(...filterArgs).first();
        // Give newer/smaller creators a modest exploration boost in recommendation feeds.
        // This is deliberately bounded: creator size is not treated as a quality signal.
        const needsCreatorExploration = ["for-you", "trending", "quality"].includes(sort);
        const creatorExplorationCte = needsCreatorExploration ? `
          creator_activity AS (
            SELECT owner_hash, COUNT(*) AS active_posts
            FROM posts
            WHERE status = 'active' AND owner_hash IS NOT NULL
            GROUP BY owner_hash
          )` : "";
        const creatorExplorationJoin = needsCreatorExploration
          ? "LEFT JOIN creator_activity ca ON ca.owner_hash = p.owner_hash"
          : "";
        const creatorExplorationScore = needsCreatorExploration
          ? " + CASE WHEN cp.public_id IS NOT NULL AND COALESCE(ca.active_posts, 0) <= 3 THEN 4 WHEN cp.public_id IS NOT NULL AND COALESCE(ca.active_posts, 0) <= 10 THEN 1.5 ELSE 0 END"
          : "";
        // Interleave recommendation results by each owner’s own ranking; ownerless posts stay independent.
        const needsCreatorDiversity = ["for-you", "trending", "quality"].includes(sort);
        const estimateVoterId = getCookie(request, "value_voter");
        const hasEstimateIdentity = isValidOwnerId(estimateVoterId);
        const orderByArgs = sort === "relevance" && query
          ? [query, query, query, query, ...searchTerms.flatMap(term => [term, term, term])]
          : [];
        const relevanceTermScore = searchTerms.length
          ? searchTerms.map(() => `CASE WHEN instr(lower(p.title), lower(?)) > 0 THEN 3
              WHEN instr(lower(p.category), lower(?)) > 0 THEN 2
              WHEN instr(lower(p.currency), lower(?)) > 0 THEN 1 ELSE 0 END`).join(" + ")
          : "0";
        const orderBy = {
          relevance: query
            ? `CASE WHEN lower(p.title) = lower(?) THEN 0
                WHEN instr(lower(p.title), lower(?)) > 0 THEN 1
                WHEN instr(lower(p.category), lower(?)) > 0 THEN 2
                WHEN instr(lower(p.currency), lower(?)) > 0 THEN 3 ELSE 4 END,
                (${relevanceTermScore}) DESC, p.created_at DESC, p.id DESC`
            : "p.created_at DESC, p.id DESC",
          newest: "p.created_at DESC, p.id DESC",
          "near-reveal": `CASE WHEN COALESCE(b.votes, 0) BETWEEN 1 AND ${MIN_REVEAL_VOTES - 1} THEN 0
              WHEN COALESCE(b.votes, 0) = 0 THEN 1 ELSE 2 END,
            CASE WHEN COALESCE(b.votes, 0) BETWEEN 1 AND ${MIN_REVEAL_VOTES - 1} THEN b.votes END DESC,
            p.created_at DESC, p.id DESC`,
          "for-you": `(MIN(COALESCE(fca.followed_creators, 0), 5) * 8
            + ${hasEstimateIdentity ? "MIN(COALESCE(eca.own_estimates, 0), 10) * 2" : "0"}
            + MIN(COALESCE(b.votes, 0), 30) * 0.5
            + MIN(COALESCE(cs.helpful_reactions, 0), 20) * 0.5
            + MIN(MAX(30 - (julianday('now') - julianday(p.created_at)), 0), 30) * 0.2${creatorExplorationScore}) DESC,
            p.created_at DESC, p.id DESC`,
          trending: `(MIN(COALESCE(ts.recent_views, 0), 200) * 0.1 + MIN(COALESCE(ts.recent_bids, 0), 30) * 3 + MIN(COALESCE(ts.recent_comments, 0), 20) * 0.5 + MIN(COALESCE(ts.helpful_reactions, 0), 30) * 0.25${creatorExplorationScore}) DESC, p.created_at DESC, p.id DESC`,
          views: "p.views DESC, p.created_at DESC, p.id DESC",
          votes: "COALESCE(b.votes, 0) DESC, p.created_at DESC, p.id DESC",
          "price-low": `CASE WHEN b.votes >= ${MIN_REVEAL_VOTES} AND b.median_minor IS NOT NULL THEN 0 ELSE 1 END, COALESCE(p.currency, 'CNY'), b.median_minor ASC, p.created_at DESC, p.id DESC`,
          "price-high": `CASE WHEN b.votes >= ${MIN_REVEAL_VOTES} AND b.median_minor IS NOT NULL THEN 0 ELSE 1 END, COALESCE(p.currency, 'CNY'), b.median_minor DESC, p.created_at DESC, p.id DESC`,
          disagreement: `CASE WHEN b.votes >= ${MIN_REVEAL_VOTES} AND b.median_minor > 0 THEN 0 ELSE 1 END, COALESCE(p.currency, 'CNY'), (b.maximum_minor - b.minimum_minor) * 1.0 / NULLIF(b.median_minor, 0) DESC, COALESCE(b.votes, 0) DESC, p.created_at DESC, p.id DESC`,
          quality: `CASE WHEN COALESCE(b.votes, 0) >= ${MIN_REVEAL_VOTES} THEN 0 ELSE 1 END,
            (MIN(COALESCE(b.votes, 0), 10) * 3 + MIN(MAX(COALESCE(b.votes, 0) - 10, 0), 40) * 1
              + MIN(COALESCE(p.views, 0), 1000) / 100.0
              + CASE WHEN COALESCE(p.views, 0) >= 20
                THEN MIN(COALESCE(b.votes, 0) * 1.0 / NULLIF(p.views, 0), 0.5) * 20
                ELSE 0 END
              + MIN(COALESCE(cs.helpful_reactions, 0), 50) * 0.5
              + MIN(COALESCE(cs.visible_comments, 0), 20) * 0.1
              + MIN(MAX(14 - (julianday('now') - julianday(p.created_at)), 0), 14) * 0.15
              - CASE WHEN b.median_minor > 0 AND b.q1_minor IS NOT NULL AND b.q3_minor IS NOT NULL
                THEN MIN(MAX((b.q3_minor - b.q1_minor) * 1.0 / b.median_minor, 0), 2) * 2
                ELSE 0 END${creatorExplorationScore}) DESC,
            p.created_at DESC, p.id DESC`
        }[sort];
        const creatorDiversitySelect = needsCreatorDiversity
          ? ", ROW_NUMBER() OVER (PARTITION BY COALESCE(NULLIF(p.owner_hash, ''), 'post:' || p.id) ORDER BY " + orderBy + ") AS creator_post_rank"
          : "";
        const personalizationCtes = sort === "for-you" ? `
          followed_category_affinity AS (
            SELECT followed_posts.category, COUNT(DISTINCT f.creator_public_id) AS followed_creators
            FROM creator_follows f
            INNER JOIN creator_profiles cp ON cp.public_id = f.creator_public_id AND cp.is_public = 1
            INNER JOIN posts followed_posts ON followed_posts.owner_hash = cp.owner_hash
              AND followed_posts.status = 'active'
              AND followed_posts.created_at >= datetime('now', '-90 days')
            WHERE f.follower_hash = ?
            GROUP BY followed_posts.category
          )${hasEstimateIdentity ? `,
          estimated_category_affinity AS (
            SELECT own_post.category, COUNT(*) AS own_estimates
            FROM bids own_bid
            INNER JOIN posts own_post ON own_post.id = own_bid.post_id
            WHERE own_bid.voter_id = ?
              AND own_bid.created_at >= datetime('now', '-90 days')
              AND own_post.status = 'active'
            GROUP BY own_post.category
          )` : ""}` : "";
        const personalizationJoin = sort === "for-you"
          ? "LEFT JOIN followed_category_affinity fca ON fca.category = p.category" +
            (hasEstimateIdentity ? " LEFT JOIN estimated_category_affinity eca ON eca.category = p.category" : "")
          : "";
        const personalizationSelect = sort === "for-you"
          ? ", COALESCE(fca.followed_creators, 0) AS followed_creators" +
            (hasEstimateIdentity ? ", COALESCE(eca.own_estimates, 0) AS own_estimates" : "")
          : "";
        const personalizationArgs = sort === "for-you"
          ? [personalizationHash, ...(hasEstimateIdentity ? [estimateVoterId] : [])]
          : [];
        const trendingCtes = sort === "trending" ? `
          recent_views AS (
            SELECT pv.post_id, COUNT(*) AS recent_views FROM post_views pv
            INNER JOIN filtered_posts fp ON fp.id = pv.post_id
            WHERE pv.viewed_at >= CAST(strftime('%s', 'now', '-7 days') AS INTEGER) * 1000
              AND pv.viewed_at <= CAST(strftime('%s', 'now') AS INTEGER) * 1000 + 999
            GROUP BY pv.post_id
          ),
          recent_bids AS (
            SELECT b.post_id, COUNT(*) AS recent_bids FROM bids b
            INNER JOIN filtered_posts fp ON fp.id = b.post_id
            WHERE b.created_at >= datetime('now', '-7 days') AND b.created_at <= CURRENT_TIMESTAMP
            GROUP BY b.post_id
          ),
          recent_discussion AS (
            SELECT c.post_id, COUNT(DISTINCT c.id) AS recent_comments,
              COUNT(cr.comment_id) AS helpful_reactions
            FROM post_comments c
            INNER JOIN filtered_posts fp ON fp.id = c.post_id
            LEFT JOIN comment_reactions cr ON cr.comment_id = c.id AND cr.created_at >= datetime('now', '-7 days') AND cr.created_at <= CURRENT_TIMESTAMP
            WHERE c.status = 'visible' AND ${visibleThread} AND c.created_at >= datetime('now', '-7 days') AND c.created_at <= CURRENT_TIMESTAMP
            GROUP BY c.post_id
          ),
          trend_signals AS (
            SELECT fp.id AS post_id, COALESCE(rv.recent_views, 0) AS recent_views,
              COALESCE(rb.recent_bids, 0) AS recent_bids,
              COALESCE(rd.recent_comments, 0) AS recent_comments,
              COALESCE(rd.helpful_reactions, 0) AS helpful_reactions
            FROM filtered_posts fp
            LEFT JOIN recent_views rv ON rv.post_id = fp.id
            LEFT JOIN recent_bids rb ON rb.post_id = fp.id
            LEFT JOIN recent_discussion rd ON rd.post_id = fp.id
          )` : "";
        const trendingJoin = sort === "trending" ? "LEFT JOIN trend_signals ts ON ts.post_id = p.id" : "";
        const trendingSelect = sort === "trending"
          ? ", COALESCE(ts.recent_views, 0) AS recent_views, COALESCE(ts.recent_bids, 0) AS recent_bids, COALESCE(ts.recent_comments, 0) AS recent_comments"
          : "";
        const needsCommentSignals = sort === "for-you" || sort === "quality";
        const commentSignalsCte = needsCommentSignals ? `
          comment_signals AS (
            SELECT c.post_id, COUNT(DISTINCT c.id) AS visible_comments,
              COUNT(cr.comment_id) AS helpful_reactions
            FROM post_comments c
            INNER JOIN filtered_posts fp ON fp.id = c.post_id
            LEFT JOIN comment_reactions cr ON cr.comment_id = c.id
            WHERE c.status = 'visible' AND ${visibleThread} AND c.created_at <= CURRENT_TIMESTAMP
            GROUP BY c.post_id
          )` : "";
        const commentSignalsJoin = needsCommentSignals ? "LEFT JOIN comment_signals cs ON cs.post_id = p.id" : "";
        const { results = [] } = await env.DB.prepare(`
          WITH filtered_posts AS (
            SELECT p.id, p.title, p.category, p.ask_minor, p.currency, p.views, p.image_key, p.created_at, p.owner_hash, p.evidence_description, p.evidence_limits, p.evidence_context, p.evidence_prior_estimates,p.subcategory
            FROM posts p
            WHERE ${filterSql}
          ),
          ${commentSignalsCte}${commentSignalsCte ? "," : ""}
          ${personalizationCtes}${personalizationCtes ? "," : ""}
          ${trendingCtes}${trendingCtes ? "," : ""}
          ${creatorExplorationCte}${creatorExplorationCte ? "," : ""}
          ranked_bids AS (
            SELECT b.post_id, b.amount_minor,
              ROW_NUMBER() OVER (PARTITION BY b.post_id ORDER BY b.amount_minor) AS position,
              COUNT(*) OVER (PARTITION BY b.post_id) AS total
            FROM bids b
            INNER JOIN filtered_posts p ON p.id = b.post_id
          ),
          bid_stats AS (
            SELECT post_id, COUNT(*) AS votes,
              ROUND(AVG(amount_minor)) AS average_minor,
              ROUND(AVG(CASE WHEN position IN ((total + 1) / 2, (total + 2) / 2)
                THEN amount_minor END)) AS median_minor,
              MIN(CASE WHEN position = (total + 3) / 4 THEN amount_minor END) AS q1_minor,
              MIN(CASE WHEN position = (3 * total + 3) / 4 THEN amount_minor END) AS q3_minor,
              MIN(amount_minor) AS minimum_minor, MAX(amount_minor) AS maximum_minor
            FROM ranked_bids GROUP BY post_id
          )
          SELECT p.id, p.title, p.category, p.ask_minor, p.currency, p.views, p.image_key,
            p.evidence_description,p.evidence_limits,p.evidence_context,p.evidence_prior_estimates,p.subcategory,
            COALESCE(b.votes, 0) AS votes, b.average_minor, b.median_minor, b.q1_minor, b.q3_minor, b.minimum_minor, b.maximum_minor,
            cp.public_id AS creator_public_id, cp.display_name AS creator_display_name,
            CASE WHEN ? <> '' AND cp.owner_hash = ? THEN 1 ELSE 0 END AS creator_is_own,
            CASE WHEN ? <> '' AND EXISTS (
              SELECT 1 FROM creator_follows cf
              WHERE cf.follower_hash = ? AND cf.creator_public_id = cp.public_id
            ) THEN 1 ELSE 0 END AS creator_is_following
            ${trendingSelect}${personalizationSelect}${creatorDiversitySelect}
          FROM filtered_posts p
          LEFT JOIN creator_profiles cp ON cp.owner_hash = p.owner_hash AND cp.is_public = 1
          LEFT JOIN bid_stats b ON b.post_id = p.id
          ${commentSignalsJoin}
          ${trendingJoin}
          ${personalizationJoin}
          ${creatorExplorationJoin}
          ORDER BY ${needsCreatorDiversity ? "creator_post_rank ASC, " : ""}${orderBy}
          LIMIT 100 OFFSET ?
        `).bind(...filterArgs, ...personalizationArgs, viewerHash, viewerHash, viewerHash, viewerHash, ...orderByArgs, offset).all();

        const posts = results.map(post => {
          const votes = Number(post.votes || 0);
          const revealed = votes >= MIN_REVEAL_VOTES;
          const postCurrency = post.currency || "CNY";
          return {
            id: post.id, title: post.title, category: post.category,...(post.subcategory?{subcategory:post.subcategory}:{}),
            creator: post.creator_public_id ? {
              publicId: post.creator_public_id,
              displayName: post.creator_display_name || "值不值创作者",
              isOwn: Boolean(post.creator_is_own),
              isFollowing: Boolean(post.creator_is_following),
              canFollow: Boolean(viewerHash)
            } : null,
            imageUrl: post.image_key ? "/media/" + post.image_key : null,
            currency: postCurrency,
            ...evidenceSummary(post),
            ...(reveal==="accepting"?{acceptingInterest:true}:{}),
            ask: revealed && post.ask_minor !== null ? Number(post.ask_minor) / currencyScale(postCurrency) : null,
            views: Number(post.views || 0), votes, revealed,
            average: revealed && post.average_minor !== null ? Number(post.average_minor) / currencyScale(postCurrency) : null,
            median: revealed && post.median_minor !== null ? Number(post.median_minor) / currencyScale(postCurrency) : null,
            q1: revealed && post.q1_minor !== null ? Number(post.q1_minor) / currencyScale(postCurrency) : null,
            q3: revealed && post.q3_minor !== null ? Number(post.q3_minor) / currencyScale(postCurrency) : null,
            minimum: revealed && post.minimum_minor !== null ? Number(post.minimum_minor) / currencyScale(postCurrency) : null,
            maximum: revealed && post.maximum_minor !== null ? Number(post.maximum_minor) / currencyScale(postCurrency) : null,
            trend: sort === "trending" ? {
              views: Number(post.recent_views || 0),
              bids: Number(post.recent_bids || 0),
              comments: Number(post.recent_comments || 0)
            } : null,
            recommendation: sort === "for-you" ? {
              basis: Number(post.followed_creators || 0) > 0 && Number(post.own_estimates || 0) > 0
                ? "followed-and-estimate-history"
                : Number(post.own_estimates || 0) > 0
                  ? "estimate-history"
                  : Number(post.followed_creators || 0) > 0
                    ? "followed-category"
                    : "quality-and-recency"
            } : null
          };
        });
        const total = Number(totalRow?.total || 0);
        return json({
          posts, total, offset, limit: 100,
          hasMore: offset + posts.length < total,
          snapshot: snapshotCreatedAt && snapshotId ? snapshotCreatedAt + "|" + snapshotId : null
        });
      }

      // The homepage and rankings use the full public catalog, independent of
      // which posts happen to be cached in a particular visitor's browser.
      if (url.pathname === "/api/community" && method === "GET") {
        const mode = url.searchParams.get("mode") ?? "week";
        const category = url.searchParams.get("category") ?? "";
        const windows = { day: "-1 day", week: "-7 days", month: "-30 days" };
        const windowed = Object.hasOwn(windows, mode);
        if ((!windowed && !["all", "views", "waiting", "first", "suggested"].includes(mode)) ||
            !["", ...ALLOWED_CATEGORIES].includes(category)) {
          return json({ error: "INVALID_FILTER" }, 400);
        }
        const suggested = mode === "suggested";
        const challenge = suggested || mode === "waiting" || mode === "first";
        const limit = challenge ? 6 : 30;
        const args = [];
        const conditions = ["p.status = 'active'"];
        let score;
        let aggregate = "";
        let join = "";
        const voter = challenge ? getCookie(request, "value_voter") : null;
        if (challenge) {
          const owner = await resolveOwnerHash(request,env.DB);
          if (voter) {
            conditions.push("NOT EXISTS (SELECT 1 FROM bids mine WHERE mine.post_id = p.id AND mine.voter_id = ?)");
            args.push(voter);
          }
          if (owner) {
            conditions.push("COALESCE(p.owner_hash, '') <> ?");
            args.push(owner);
          }
          if (mode === "first") {
            conditions.push("NOT EXISTS (SELECT 1 FROM bids b WHERE b.post_id = p.id)");
            score = "0";
          } else {
            // Stop at five even if a popular post has thousands of estimates.
            score = `(SELECT COUNT(*) FROM (SELECT 1 FROM bids b WHERE b.post_id = p.id LIMIT ${MIN_REVEAL_VOTES}))`;
          }
        } else if (mode === "views") {
          score = "p.views";
          conditions.push("p.views > 0");
        } else {
          aggregate = `activity AS (
            SELECT post_id, COUNT(*) AS hits FROM bids
            ${windowed ? "WHERE created_at >= datetime('now', ?) AND created_at <= CURRENT_TIMESTAMP" : ""}
            GROUP BY post_id
          ),`;
          if (windowed) args.push(windows[mode]);
          join = "JOIN activity a ON a.post_id = p.id";
          score = "a.hits";
        }
        if (category) {
          conditions.push("p.category = ?");
          args.push(category);
        }
        // Use categories only. No prices or participation history leave this query.
        if (suggested) {
          args.unshift(isValidOwnerId(voter) ? voter : null);
          aggregate = `recent AS (
            SELECT p.category FROM bids b JOIN posts p ON p.id = b.post_id
            WHERE b.voter_id = ? AND p.status = 'active'
            ORDER BY b.created_at DESC, b.post_id DESC LIMIT 30
          ), interests AS (SELECT category, COUNT(*) AS hits FROM recent GROUP BY category),`;
        }
        const { results } = await env.DB.prepare(`
          WITH ${aggregate} candidates AS (
            SELECT p.id, p.title, p.category, p.currency, p.image_key, p.created_at, ${score} AS score
            FROM posts p ${join} WHERE ${conditions.join(" AND ")}
          )
          ${suggested ? `, diversified AS (
            SELECT c.*, COALESCE(i.hits,0) AS affinity,
              ROW_NUMBER() OVER (PARTITION BY c.category ORDER BY c.score DESC, c.created_at DESC, c.id DESC) AS position
            FROM candidates c LEFT JOIN interests i ON i.category = c.category
            WHERE c.score < ${MIN_REVEAL_VOTES}
          )
          SELECT * FROM diversified ORDER BY position, affinity DESC, score DESC, created_at DESC, id DESC`
          : `SELECT * FROM candidates
          ${mode === "waiting" ? "WHERE score < " + MIN_REVEAL_VOTES : ""}
          ORDER BY score DESC, created_at DESC, id DESC`} LIMIT ${limit}
        `).bind(...args).all();
        return json({ mode, category, items: results.map(row => ({
          id: row.id, title: row.title, category: row.category, currency: row.currency,
          imageUrl: row.image_key ? "/media/" + row.image_key : null,
          ...(suggested ? {reason:row.affinity > 0 ? "recent" : row.score === MIN_REVEAL_VOTES - 1 ? "almost" : "explore"} : {}),
          count: Number(row.score)
        })) });
      }

      if (url.pathname === "/api/posts" && method === "GET") {
        const rawOffset = url.searchParams.get("offset") || "0";
        const offset = Number(rawOffset);
        if (!/^(0|[1-9]\d*)$/.test(rawOffset) || !Number.isSafeInteger(offset) || offset > 100000) {
          return json({ error: "INVALID_OFFSET" }, 400);
        }
        const { results = [] } = await env.DB.prepare(`
          WITH active_posts AS (
            SELECT id, title, category, ask_minor, currency, views, image_key, created_at,subcategory
            FROM posts
            WHERE status = 'active'
            ORDER BY created_at DESC, id DESC
            LIMIT 100 OFFSET ?
          ),
          ranked_bids AS (
            SELECT
              b.post_id,
              b.amount_minor,
              ROW_NUMBER() OVER (PARTITION BY b.post_id ORDER BY b.amount_minor) AS position,
              COUNT(*) OVER (PARTITION BY b.post_id) AS total
            FROM bids b
            INNER JOIN active_posts p ON p.id = b.post_id
          ),
          bid_stats AS (
            SELECT
              post_id,
              COUNT(*) AS votes,
              ROUND(AVG(amount_minor)) AS average_minor,
              ROUND(AVG(CASE WHEN position IN ((total + 1) / 2, (total + 2) / 2)
                THEN amount_minor END)) AS median_minor,
              MIN(CASE WHEN position = (total + 3) / 4 THEN amount_minor END) AS q1_minor,
              MIN(CASE WHEN position = (3 * total + 3) / 4 THEN amount_minor END) AS q3_minor,
              MIN(amount_minor) AS minimum_minor,
              MAX(amount_minor) AS maximum_minor
            FROM ranked_bids
            GROUP BY post_id
          )
          SELECT
            p.id,
            p.title,
            p.category,
            p.ask_minor,
            p.currency,
            p.subcategory,
            p.views,
            p.image_key,
            COALESCE(b.votes, 0) AS votes,
            b.average_minor,
            b.median_minor,
            b.q1_minor,
            b.q3_minor,
            b.minimum_minor,
            b.maximum_minor
          FROM active_posts p
          LEFT JOIN bid_stats b ON b.post_id = p.id
          ORDER BY p.created_at DESC, p.id DESC
        `).bind(offset).all();

        return json(results.map(post => {
          const votes = Number(post.votes || 0);
          const revealed = votes >= MIN_REVEAL_VOTES;

          return {
            id: post.id,
            title: post.title,
            category: post.category,...(post.subcategory?{subcategory:post.subcategory}:{}),
            imageUrl: post.image_key ? "/media/" + post.image_key : null,
            currency: post.currency || "CNY",
            ask: revealed && post.ask_minor !== null ? Number(post.ask_minor) / currencyScale(post.currency || "CNY") : null,
            views: Number(post.views || 0),
            votes,
            revealed,
            average: revealed && post.average_minor !== null ? Number(post.average_minor) / currencyScale(post.currency || "CNY") : null,
            median: revealed && post.median_minor !== null ? Number(post.median_minor) / currencyScale(post.currency || "CNY") : null,
            q1: revealed && post.q1_minor !== null ? Number(post.q1_minor) / currencyScale(post.currency || "CNY") : null,
            q3: revealed && post.q3_minor !== null ? Number(post.q3_minor) / currencyScale(post.currency || "CNY") : null,
            minimum: revealed && post.minimum_minor !== null ? Number(post.minimum_minor) / currencyScale(post.currency || "CNY") : null,
            maximum: revealed && post.maximum_minor !== null ? Number(post.maximum_minor) / currencyScale(post.currency || "CNY") : null
          };
        }));
      }

      const postDetailMatch = url.pathname.match(/^\/api\/posts\/([^/]+)$/);
      if (postDetailMatch && method === "GET") {
        const id = postDetailMatch[1];
        if (!validId(id)) return json({ error: "NOT_FOUND" }, 404);
        const post = await env.DB.prepare(`
          WITH ranked_bids AS (
            SELECT post_id, amount_minor,
              ROW_NUMBER() OVER (PARTITION BY post_id ORDER BY amount_minor) AS position,
              COUNT(*) OVER (PARTITION BY post_id) AS total
            FROM bids WHERE post_id = ?
          ),
          bid_stats AS (
            SELECT post_id, COUNT(*) AS votes,
              ROUND(AVG(amount_minor)) AS average_minor,
              ROUND(AVG(CASE WHEN position IN ((total + 1) / 2, (total + 2) / 2)
                THEN amount_minor END)) AS median_minor,
              MIN(CASE WHEN position = (total + 3) / 4 THEN amount_minor END) AS q1_minor,
              MIN(CASE WHEN position = (3 * total + 3) / 4 THEN amount_minor END) AS q3_minor,
              MIN(amount_minor) AS minimum_minor, MAX(amount_minor) AS maximum_minor
            FROM ranked_bids GROUP BY post_id
          )
          SELECT p.id, p.title, p.category, p.ask_minor, p.currency, p.views, p.image_key,
            p.evidence_description,p.evidence_limits,p.evidence_context,p.evidence_updated_at,p.evidence_prior_estimates,
            COALESCE((SELECT GROUP_CONCAT(ordered_media.media_key, '|') FROM (SELECT pm.media_key FROM post_media pm WHERE pm.post_id = p.id ORDER BY pm.position ASC) AS ordered_media), p.image_key) AS gallery_keys,
            COALESCE(b.votes, 0) AS votes, b.average_minor, b.median_minor,
            b.q1_minor, b.q3_minor, b.minimum_minor, b.maximum_minor,
            cp.public_id AS creator_public_id, cp.display_name AS creator_name,
            COALESCE((SELECT 1 FROM bids viewer_bid WHERE viewer_bid.post_id = p.id AND viewer_bid.voter_id = ? LIMIT 1), 0) AS viewer_has_estimated,
            p.owner_hash,p.note_context_version,p.subcategory,
            NOT EXISTS(SELECT 1 FROM valuation_factor_publications f WHERE f.post_id=p.id AND f.context_version=p.note_context_version) factor_open
          FROM posts p
          LEFT JOIN bid_stats b ON b.post_id = p.id
          LEFT JOIN creator_profiles cp ON cp.owner_hash = p.owner_hash AND cp.is_public = 1
          WHERE p.id = ? AND p.status = 'active'
        `).bind(id, getCookie(request, "value_voter") || "", id).first();
        if (!post) return json({ error: "NOT_FOUND" }, 404);
        const votes = Number(post.votes || 0);
        const revealed = votes >= MIN_REVEAL_VOTES;
        const postCurrency = post.currency || "CNY";
        const viewerOwnerId = await resolveOwnerHash(request,env.DB);
        const viewerIsCreator = Boolean(viewerOwnerId && post.owner_hash &&
          viewerOwnerId === post.owner_hash);
        const galleryKeys = (post.gallery_keys || post.image_key || "").split("|").filter(Boolean);
        return json({
          id: post.id, title: post.title, category: post.category,...(post.subcategory?{subcategory:post.subcategory}:{}), imageUrl: galleryKeys[0] ? "/media/" + galleryKeys[0] : null,
          imageUrls: galleryKeys.map(key => "/media/" + key), currency: postCurrency, evidence:evidenceView(post),
          ...(!revealed?{noteContext:Number(post.note_context_version||0)}:{}),
          ...(post.factor_open!==undefined?{factorVersion:Number(post.note_context_version||0)}:{}),
          ...(post.factor_open===1?{factorContext:Number(post.note_context_version||0)}:{}),
          creatorPublicId: post.creator_public_id || null, creatorName: post.creator_name || null,
          viewerHasEstimated: Boolean(post.viewer_has_estimated),
          viewerCanEstimate: !viewerIsCreator,
          ask: revealed && post.ask_minor !== null ? Number(post.ask_minor) / currencyScale(postCurrency) : null,
          views: Number(post.views || 0), votes, revealed,
          average: revealed && post.average_minor !== null ? Number(post.average_minor) / currencyScale(postCurrency) : null,
          median: revealed && post.median_minor !== null ? Number(post.median_minor) / currencyScale(postCurrency) : null,
          q1: revealed && post.q1_minor !== null ? Number(post.q1_minor) / currencyScale(postCurrency) : null,
          q3: revealed && post.q3_minor !== null ? Number(post.q3_minor) / currencyScale(postCurrency) : null,
          minimum: revealed && post.minimum_minor !== null ? Number(post.minimum_minor) / currencyScale(postCurrency) : null,
          maximum: revealed && post.maximum_minor !== null ? Number(post.maximum_minor) / currencyScale(postCurrency) : null
        });
      }

      if (url.pathname === "/api/posts" && method === "POST") {
        const rate = await enforceRateLimit(env, request, "create-post", 5, 60 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);

        const body = await readJson(request);
        const challenge = await verifyTurnstile(request, env, body?.turnstileToken, "create_post");
        if (!challenge.ok) return json({ error: challenge.error }, challenge.status);

        const title = typeof body?.title === "string" ? body.title.trim() : "";
        if (body?.acceptInterest !== undefined && typeof body.acceptInterest !== "boolean") {
          return json({ error: "INVALID_INTAKE" }, 400);
        }
        const choiceTags=tagList(body?.tags===undefined?[]:body.tags);if(!choiceTags)return json({error:'INVALID_TAGS'},400);
        const acceptInterest = body?.acceptInterest === true;
        const requestedImageKeys = Array.isArray(body?.imageKeys) ? body.imageKeys : (typeof body?.imageKey === "string" && body.imageKey ? [body.imageKey] : []);
        const imageKeys = requestedImageKeys;
        const imageKey = imageKeys[0] || null;
        const category = body?.category;
        const subcategory=body?.subcategory===undefined?"":body.subcategory;
        if(!validSubcategory(category,subcategory))return json({error:"INVALID_SUBCATEGORY"},400);
        const currency = typeof body?.currency === "string" ? body.currency.toUpperCase() : "CNY";
        const askMinor = ALLOWED_CURRENCIES.includes(currency) ? parseMinorAmount(body?.ask, currency) : null;
        const evidence=evidenceInput(body?.evidence,category);
        if(!evidence)return json({error:"INVALID_EVIDENCE"},400);

        if (
          !title ||
          title.length > 60 ||
          askMinor === null ||
          !ALLOWED_CATEGORIES.includes(category)
        ) {
          return json({ error: "INVALID_POST" }, 400);
        }

        const id = crypto.randomUUID();
        const ownerIdentity = await ownerForCreation(request,env.DB);
        if (!ownerIdentity.hash) return json({error:"CREATOR_IDENTITY_INVALID"},401);
        const ownerHash = ownerIdentity.hash;
        const mediaKeyPattern = /^[0-9a-f]{12}\/[0-9a-f-]{36}\.(jpg|png|webp|gif)$/i;
        if (!Array.isArray(imageKeys) || imageKeys.length > 6 || imageKeys.some(key => typeof key !== "string" || !mediaKeyPattern.test(key)) || new Set(imageKeys).size !== imageKeys.length) return json({ error: "INVALID_POST_MEDIA", limit: 6 }, 400);
        if (imageKeys.length && !env.MEDIA) return json({ error: "MEDIA_STORAGE_UNAVAILABLE" }, 503);
        for (const key of imageKeys) {
          const deletion = await env.DB.prepare("SELECT 1 AS deleting FROM media_deletions WHERE media_key = ?").bind(key).first();
          if (deletion) return json({ error: "MEDIA_DELETING" }, 409);
          const image = await env.MEDIA.get(key);
          if (!image || image.customMetadata?.ownerHash !== ownerHash) return json({ error: "MEDIA_NOT_OWNED" }, 403);
        }
        const evidenceVersion=evidence.description || evidence.limits || evidence.context ? crypto.randomUUID().replaceAll("-","") : null;
        const publishStatements = [
          env.DB.prepare(`
            INSERT INTO posts (id, title, category, ask, currency, views, ask_minor, owner_hash, image_key,
              evidence_description,evidence_limits,evidence_context,evidence_revision,evidence_updated_at,intake_open,intake_revision,subcategory)
            VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? IS NOT NULL THEN CURRENT_TIMESTAMP END,?,?,?)
          `).bind(id, title, category, legacyMajorAmount(askMinor, currency), currency, askMinor, ownerHash, imageKey,
            evidence.description,evidence.limits,evidence.context,evidenceVersion,evidenceVersion,+acceptInterest,acceptInterest?intentVersion():null,subcategory),
          ...(choiceTags.length?[attachTags(env.DB,"post",id,choiceTags)]:[]),
          ...imageKeys.map((key, position) =>
            env.DB.prepare("INSERT INTO post_media (media_key, post_id, position) VALUES (?, ?, ?)").bind(key, id, position)
          )
        ];
        // D1 batch is transactional: never expose a published post with only part
        // of its selected gallery linked when a media-row insert fails.
        try {
          await env.DB.batch(publishStatements);
        } catch (error) {
          if (String(error?.message || "").includes("MEDIA_DELETING")) return json({ error: "MEDIA_DELETING" }, 409);
          throw error;
        }

        return applyNewOwnerCookie(json({
          id,
          title,
          category,...(subcategory?{subcategory}:{}),
          imageUrl: imageKey ? "/media/" + imageKey : null,
          currency,
          ask: askMinor / currencyScale(currency),
          views: 0,
          votes: 0,
          revealed: false,
          average: null
        }, 201), ownerIdentity,setOwnerCookie);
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

        // D1 batch executes these statements transactionally. The second
        // statement only increments the counter when the INSERT created a row.
        // This prevents a stored deduplication key with a stale view counter
        // if the counter update fails between two independent requests.
        const viewResults = await env.DB.batch([
          env.DB.prepare(`
            INSERT OR IGNORE INTO post_views
              (post_id, viewer_id, viewed_at)
            VALUES (?, ?, ?)
          `).bind(id, viewerId, Date.now()),
          env.DB.prepare(
            "UPDATE posts SET views = views + 1 WHERE id = ? AND changes() = 1"
          ).bind(id)
        ]);

        const isNewView = Number(viewResults?.[0]?.meta?.changes || 0) > 0;

        return setViewerCookie(
          json({
            ok: true,
            counted: isNewView
          }),
          viewerId
        );
      }

      const factorsMatch=url.pathname.match(/^\/api\/valuation-factors\/([A-Za-z0-9_-]{1,100})$/);
      if(factorsMatch&&method==="GET"){
        if(url.searchParams.size)return json({error:"INVALID_FACTOR_FILTER"},400);
        const data=await factorReport(env.DB,factorsMatch[1],getCookie(request,"value_voter")||"");
        return data?json(data):json({error:"NOT_FOUND"},404);
      }
      if(url.pathname==="/api/me/valuation-factor-contributions"&&method==="GET"){
        const page=url.searchParams.get("page")||"0";
        if([...url.searchParams.keys()].some(k=>k!=="page"||url.searchParams.getAll(k).length!==1)||! /^(0|[1-9][0-9]{0,3})$/.test(page))return json({error:"INVALID_FACTOR_FILTER"},400);
        return json(await personalFactors(env.DB,getCookie(request,"value_voter")||"",Number(page)));
      }
      const factorRef=url.pathname.match(/^\/api\/me\/valuation-factor-contributions\/([A-Za-z0-9_-]{1,100})$/);
      if(factorRef&&method==="DELETE"){
        const voter=getCookie(request,"value_voter");if(!voter)return json({error:"VOTER_REQUIRED"},401);
        const rate=await enforceRateLimit(env,request,"delete-valuation-factor",30,3600);
        if(!rate.allowed)return rateLimited(rate.retryAfter);
        return json({removed:await deleteFactorReference(env.DB,factorRef[1],voter)});
      }
      const factorDelete=url.pathname.match(/^\/api\/me\/valuation-factors\/([A-Za-z0-9_-]{1,100})$/);
      if(factorDelete&&method==="DELETE"){
        const voter=getCookie(request,"value_voter");
        if(!voter)return json({error:"VOTER_REQUIRED"},401);
        const rate=await enforceRateLimit(env,request,"delete-valuation-factor",30,3600);
        if(!rate.allowed)return rateLimited(rate.retryAfter);
        return json({removed:await deleteFactor(env.DB,factorDelete[1],voter)});
      }
      const invitationMatch=url.pathname.match(/^\/api\/invitation\/([A-Za-z0-9_-]{1,100})$/);
      if(invitationMatch && method==="GET"){
        if(url.searchParams.size)return json({error:"INVALID_INVITATION"},400);
        const owner=await resolveOwnerHash(request,env.DB),voter=getCookie(request,"value_voter")||"";
        const p=await env.DB.prepare(`SELECT p.id,p.title,p.category,p.subcategory,p.currency,p.evidence_description,
          p.evidence_limits,p.evidence_context,p.evidence_prior_estimates,p.note_context_version,
          NOT EXISTS(SELECT 1 FROM valuation_factor_publications f WHERE f.post_id=p.id AND f.context_version=p.note_context_version) factor_open,
          (p.owner_hash=? AND p.owner_hash IS NOT NULL) own,
          EXISTS(SELECT 1 FROM bids b WHERE b.post_id=p.id AND b.voter_id=?) done,
          COALESCE((SELECT GROUP_CONCAT(m.media_key,'|') FROM (SELECT media_key FROM post_media WHERE post_id=p.id ORDER BY position) m),p.image_key) images
          FROM posts p WHERE p.id=? AND p.status='active'`).bind(owner||"",voter,invitationMatch[1]).first();
        if(!p)return json({error:"NOT_FOUND"},404);
        return json({id:p.id,title:p.title,category:p.category,subcategory:p.subcategory,currency:p.currency,
          description:p.evidence_description,limits:p.evidence_limits,context:p.evidence_context,
          changedEvidence:!!p.evidence_prior_estimates,version:p.note_context_version,factorOpen:!!p.factor_open,
          imageUrls:(p.images||"").split("|").filter(Boolean).map(key=>"/media/"+key),
          state:p.own?"owner":p.done?"submitted":"open"});
      }

      const bidMatch = url.pathname.match(/^\/api\/posts\/([^/]+)\/bids$/);
      if (bidMatch && method === "POST") {
        // A short burst ceiling complements the hourly network ceiling and
        // per-post cap. It slows scripted cross-post flooding without treating
        // an unusual estimate amount as proof of abuse.
        const burstRate = await enforceRateLimit(env, request, "submit-bid-burst", 12, 10 * 60);
        if (!burstRate.allowed) return rateLimited(burstRate.retryAfter);
        const rate = await enforceRateLimit(env, request, "submit-bid", 30, 60 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);

        const id = bidMatch[1];
        if (!validId(id)) return json({ error: "NOT_FOUND" }, 404);

        // A per-post ceiling complements the global endpoint limit: rotating
        // browser cookies must not let one network flood a single estimate.
        const postRate = await enforceRateLimit(env, request, `submit-bid:${id}`, 10, 60 * 60);
        if (!postRate.allowed) return rateLimited(postRate.retryAfter);

        const body = await readJson(request);
        const challenge = await verifyTurnstile(request, env, body?.turnstileToken, "create_bid");
        if (!challenge.ok) return json({ error: challenge.error }, challenge.status);
        const post = await env.DB.prepare(
          "SELECT id, status, currency, category, owner_hash FROM posts WHERE id = ?"
        ).bind(id).first();
        if (!post || post.status !== "active") return json({ error: "NOT_FOUND" }, 404);
        const creatorId = await resolveOwnerHash(request,env.DB);
        if (creatorId && post.owner_hash &&
            creatorId === post.owner_hash) {
          return json({ error: "OWN_ESTIMATE_NOT_ALLOWED" }, 403);
        }
        const currency = post.currency || "CNY";
        const amountMinor = parseMinorAmount(body?.amount, currency);
        if (amountMinor === null) return json({ error: "INVALID_AMOUNT" }, 400);

        const voterId = getCookie(request, "value_voter") || crypto.randomUUID();

        const hasInvitation=Object.hasOwn(body||{},"invitationContext");
        const invitationVersion=body?.invitationContext;
        if(hasInvitation&&(!Number.isSafeInteger(invitationVersion)||invitationVersion<0))
          return json({error:"INVALID_INVITATION"},400);
        const hasFactors=Object.hasOwn(body||{},"valuationFactors");
        const factor=hasFactors?parseFactors(body.valuationFactors,post.category):null;
        if(hasFactors&&(!factor||(hasInvitation&&factor.version!==invitationVersion)))return json({error:"INVALID_VALUATION_FACTORS"},400);
        const useContext=hasInvitation||hasFactors,contextVersion=hasInvitation?invitationVersion:factor?.version;
        const hasNote=Object.hasOwn(body||{},"blindNote");
        const note=hasNote?parseBlindNote(body.blindNote,amountMinor,currency,parseMinorAmount):null;
        if(hasNote&&(!note||hasInvitation||(hasFactors&&note.version!==factor.version)))return json({error:"INVALID_BLIND_NOTE"},400);
        const newBidId=crypto.randomUUID();
        // Keep the accepted estimate, aggregate read, and threshold notification
        // in one D1 batch. If a later statement fails, D1 rolls the whole batch back,
        // so a retry cannot be stranded behind an already-inserted estimate.
        const statements = [
          useContext?env.DB.prepare(
            "INSERT INTO bids (post_id,amount,voter_id,amount_minor,id) SELECT id,?,?,?,? FROM posts WHERE id=? AND status='active' AND note_context_version=? AND currency=? AND (owner_hash IS NULL OR owner_hash<>?)"
          ).bind(legacyMajorAmount(amountMinor,currency),voterId,amountMinor,newBidId,id,contextVersion,currency,creatorId||""):
          env.DB.prepare(
            "INSERT INTO bids (post_id, amount, voter_id, amount_minor, id) VALUES (?, ?, ?, ?, ?)"
          ).bind(id, legacyMajorAmount(amountMinor, currency), voterId, amountMinor, newBidId),
          env.DB.prepare(`
            SELECT COUNT(*) AS votes, ROUND(AVG(amount_minor)) AS average_minor
              ${useContext?", COALESCE(MAX(CASE WHEN id=? THEN 1 ELSE 0 END),0) AS accepted":""}
            FROM bids
            WHERE post_id = ?
          `).bind(...(useContext?[newBidId,id]:[id]))
        ];
        if (post.owner_hash) {
          // The notification is committed with the fifth estimate; the partial unique
          // index keeps concurrent threshold crossings idempotent.
          statements.push(env.DB.prepare(
            "INSERT OR IGNORE INTO creator_notifications (id, owner_hash, type, post_id, comment_id, message) SELECT ?, ?, 'new_reveal', ?, NULL, '你的内容已达到 5 份有效估价，群体估价结果现已揭晓' WHERE (SELECT COUNT(*) FROM bids WHERE post_id = ?) >= ?"+(useContext?" AND EXISTS(SELECT 1 FROM bids WHERE id=?)":"")
          ).bind(crypto.randomUUID(), post.owner_hash, id, id, MIN_REVEAL_VOTES,...(useContext?[newBidId]:[])));
        }

        if(note)statements.push(env.DB.prepare("INSERT INTO blind_estimate_notes(bid_id,context_version,basis,low_minor,high_minor) VALUES(?,?,?,?,?)").bind(newBidId,note.version,note.basis,note.lo,note.hi));
        if(factor){
          statements.push(factorInsert(env.DB,id,newBidId,factor));
          statements.push(env.DB.prepare("SELECT EXISTS(SELECT 1 FROM valuation_factors WHERE bid_id=?) stored").bind(newBidId));
        }
        let batchResults;
        try {
          batchResults = await env.DB.batch(statements);
        } catch (error) {
          if(note && String(error?.message||"").includes("BLIND_NOTE_CHANGED"))return json({error:"BLIND_NOTE_CHANGED"},409);
          if (String(error?.message || "").toLowerCase().includes("unique")) {
            return setVoterCookie(
              json({ error: "ALREADY_BID" }, 409),
              voterId
            );
          }
          throw error;
        }

        const result = batchResults?.[1]?.results?.[0];
        if (!result) throw new Error("Estimate aggregate missing after atomic D1 batch");
        // D1 and the preview adapter count trigger writes differently. Authoritatively
        // confirm this exact new bid ID in the same transaction instead of meta.changes.
        if(useContext&&Number(result.accepted)!==1)return json({error:hasInvitation?"INVITATION_CHANGED":"FACTOR_CONTEXT_CHANGED"},409);
        const factorStored=!!(factor&&batchResults.at(-1)?.results?.[0]?.stored);
        const votes = Number(result.votes || 0);
        const revealed = votes >= MIN_REVEAL_VOTES;

        return setVoterCookie(
          json({
            ok: true,
            ...(factor?{factorAccepted:factorStored}:{}),
            votes,
            revealed,
            average: revealed && result?.average_minor !== null
              ? Number(result.average_minor) / currencyScale(currency)
              : null
          }, 201),
          voterId
        );
      }


      const insightsMatch = url.pathname.match(/^\/api\/posts\/([^/]+)\/insights$/);
      if (insightsMatch && method === "GET") {
        const id = insightsMatch[1];
        if (!validId(id)) return json({ error: "NOT_FOUND" }, 404);
        const rate = await enforceRateLimit(env, request, "valuation-insights", 60, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const post = await env.DB.prepare(
          "SELECT id, status, currency, category, owner_hash FROM posts WHERE id = ?"
        ).bind(id).first();
        if (!post || post.status !== "active") return json({ error: "NOT_FOUND" }, 404);
        const currency = post.currency || "CNY";
        const stats = await env.DB.prepare(`
          /* valuation-report-v1 */
          WITH ranked_bids AS (
            SELECT amount_minor,
              ROW_NUMBER() OVER (ORDER BY amount_minor, id) AS position,
              COUNT(*) OVER () AS total
            FROM bids WHERE post_id = ?
          ),
          quartiles AS (
            SELECT COUNT(*) AS votes,
              ROUND(AVG(amount_minor)) AS average_minor,
              ROUND(AVG(CASE WHEN position IN ((total + 1) / 2, (total + 2) / 2)
                THEN amount_minor END)) AS median_minor,
              MIN(CASE WHEN position = (total + 3) / 4 THEN amount_minor END) AS q1_minor,
              MIN(CASE WHEN position = (3 * total + 3) / 4 THEN amount_minor END) AS q3_minor,
              MIN(amount_minor) AS minimum_minor,
              MAX(amount_minor) AS maximum_minor
            FROM ranked_bids
          )
          SELECT q.*,
            (SELECT ROUND(AVG(amount_minor)) FROM ranked_bids
              WHERE position > CAST(total * 0.1 AS INTEGER)
                AND position <= total - CAST(total * 0.1 AS INTEGER)) AS trimmed_mean_minor,
            (SELECT COUNT(*) FROM ranked_bids
              WHERE amount_minor < q.q1_minor - 1.5 * (q.q3_minor - q.q1_minor)
                 OR amount_minor > q.q3_minor + 1.5 * (q.q3_minor - q.q1_minor)) AS outlier_count
          FROM quartiles q
        `).bind(id).first();
        const votes = Number(stats?.votes || 0);
        if (votes < MIN_REVEAL_VOTES) {
          return json({ revealed: false, votes, minimumVotes: MIN_REVEAL_VOTES });
        }
        const scale = currencyScale(currency);
        const amount = value => value === null || value === undefined ? null : Number(value) / scale;
        const q1 = amount(stats.q1_minor), q3 = amount(stats.q3_minor);
        const median = amount(stats.median_minor);
        const spreadRatio = median > 0 && q1 !== null && q3 !== null
          ? (q3 - q1) / median
          : null;
        const outlierCount = Math.max(0, Math.min(votes, Number(stats.outlier_count || 0)));
        const outlierRatio = votes ? outlierCount / votes : 0;
        const trimmedMean = amount(stats.trimmed_mean_minor);
        const medianTrimmedGapRatio = median > 0 && trimmedMean !== null
          ? Math.abs(trimmedMean - median) / median
          : null;
        const centralAgreement = medianTrimmedGapRatio === null ? "unknown"
          : medianTrimmedGapRatio <= 0.05 ? "strong"
            : medianTrimmedGapRatio <= 0.15 ? "moderate" : "weak";
        // Descriptive diagnostics only: these are not a statistical confidence interval.
        const dispersion = spreadRatio === null ? "unknown"
          : spreadRatio >= 0.75 ? "high" : spreadRatio >= 0.35 ? "moderate" : "low";
        const signalReasons = [];
        if (votes < 10) signalReasons.push("sample_size_small");
        if (dispersion === "high") signalReasons.push("price_dispersion_high");
        if (outlierRatio >= 0.1) signalReasons.push("outlier_share_high");
        if (centralAgreement === "weak") signalReasons.push("central_estimates_diverge");
        if (votes >= 30 && dispersion === "low" && outlierRatio < 0.1 && centralAgreement === "strong") signalReasons.push("signals_consistent");
        const signalLevel = votes < 10 || dispersion === "high" || outlierRatio >= 0.2 || centralAgreement === "weak"
          ? "limited" : votes < 30 || dispersion === "moderate" || outlierRatio >= 0.1 || centralAgreement === "moderate"
            ? "developing" : "strong";
        const [comparableRows, marketSnapshot] = await Promise.all([
          env.DB.prepare(`
            /* valuation-comparables-v1 */
            WITH eligible_posts AS (
              SELECT p.id, p.title, p.created_at
              FROM posts p
              WHERE p.status = 'active' AND p.category = ? AND COALESCE(p.currency, 'CNY') = ? AND p.id <> ?
                AND COALESCE(p.owner_hash, '') <> ?
                AND (SELECT COUNT(*) FROM bids eligible_bids WHERE eligible_bids.post_id = p.id) >= ?
              ORDER BY p.created_at DESC, p.id DESC
              LIMIT 50
            ),
            ranked_bids AS (
              SELECT b.post_id, b.amount_minor,
                ROW_NUMBER() OVER (PARTITION BY b.post_id ORDER BY b.amount_minor, b.id) AS position,
                COUNT(*) OVER (PARTITION BY b.post_id) AS total
              FROM bids b INNER JOIN eligible_posts p ON p.id = b.post_id
            ),
            bid_stats AS (
              SELECT post_id, COUNT(*) AS votes,
                ROUND(AVG(CASE WHEN position IN ((total + 1) / 2, (total + 2) / 2)
                  THEN amount_minor END)) AS median_minor
              FROM ranked_bids GROUP BY post_id
            )
            SELECT p.id, p.title, s.votes, s.median_minor
            FROM eligible_posts p INNER JOIN bid_stats s ON s.post_id = p.id
            WHERE s.votes >= ?
            ORDER BY p.created_at DESC, p.id DESC
            LIMIT 5
          `).bind(post.category, currency, id, post.owner_hash ?? "", MIN_REVEAL_VOTES, MIN_REVEAL_VOTES).all(),
          env.DB.prepare(`
            /* valuation-market-snapshot-v1 */
            WITH eligible_posts AS (
              SELECT p.id
              FROM posts p
              WHERE p.status = 'active' AND p.category = ?
                AND COALESCE(p.currency, 'CNY') = ?
                AND p.id <> ? AND COALESCE(p.owner_hash, '') <> ?
                AND p.created_at >= datetime('now', '-90 days')
            ),
            ranked_bids AS (
              SELECT b.post_id, b.amount_minor,
                ROW_NUMBER() OVER (PARTITION BY b.post_id ORDER BY b.amount_minor, b.id) AS position,
                COUNT(*) OVER (PARTITION BY b.post_id) AS total
              FROM bids b INNER JOIN eligible_posts p ON p.id = b.post_id
              WHERE b.created_at >= datetime('now', '-90 days')
            ),
            post_stats AS (
              SELECT post_id, COUNT(*) AS votes,
                ROUND(AVG(CASE WHEN position IN ((total + 1) / 2, (total + 2) / 2)
                  THEN amount_minor END)) AS median_minor
              FROM ranked_bids GROUP BY post_id HAVING COUNT(*) >= ?
            ),
            market_ranked AS (
              SELECT median_minor,
                ROW_NUMBER() OVER (ORDER BY median_minor) AS position,
                COUNT(*) OVER () AS total
              FROM post_stats
            )
            SELECT COUNT(*) AS mature_posts,
              COALESCE((SELECT SUM(votes) FROM post_stats), 0) AS quote_count,
              CASE WHEN COUNT(*) >= 3 THEN ROUND(AVG(CASE
                WHEN position IN ((total + 1) / 2, (total + 2) / 2) THEN median_minor END))
                ELSE NULL END AS market_median_minor
            FROM market_ranked
          `).bind(post.category, currency, id, post.owner_hash ?? "", MIN_REVEAL_VOTES).first()
        ]);
        const comparables = (comparableRows.results || []).map(row => ({
          id: row.id, title: row.title, votes: Number(row.votes || 0),
          median: Number(row.median_minor) / scale
        })).filter(row => Number.isFinite(row.median) && row.median > 0);
        const peerValues = comparables.map(row => row.median).sort((a, b) => a - b);
        const peerMedian = peerValues.length
          ? peerValues.length % 2
            ? peerValues[(peerValues.length - 1) / 2]
            : (peerValues[peerValues.length / 2 - 1] + peerValues[peerValues.length / 2]) / 2
          : null;
        return json({
          revealed: true, currency, votes,
          average: amount(stats.average_minor),
          median,
          trimmedMean,
          medianTrimmedGapRatio,
          centralAgreement,
          q1, q3,
          minimum: amount(stats.minimum_minor),
          maximum: amount(stats.maximum_minor),
          outlierCount,
          outlierRatio,
          spreadRatio,
          signalQuality: { level: signalLevel, dispersion, sampleSize: votes, reasons: signalReasons },
          peerEvidence: {
            level: comparables.length >= 3 ? "supporting" : comparables.length > 0 ? "limited" : "unavailable",
            sampleSize: comparables.length
          },
          methodology: "median_iqr_trimmed_mean_agreement_v2",
          peerCount: comparables.length,
          peerMedian,
          marketContext: {
            level: Number(marketSnapshot?.mature_posts || 0) >= 3 ? "supporting" : "unavailable",
            windowDays: 90,
            maturePosts: Number(marketSnapshot?.mature_posts || 0),
            quotes: Number(marketSnapshot?.quote_count || 0),
            median: marketSnapshot?.market_median_minor == null ? null : Number(marketSnapshot.market_median_minor) / scale
          },
          comparables
        });
      }


      const historyMatch = url.pathname.match(/^\/api\/posts\/([^/]+)\/history$/);
      if (historyMatch && method === "GET") {
        const id = historyMatch[1];
        if (!validId(id)) return json({ error: "NOT_FOUND" }, 404);
        const rate = await enforceRateLimit(env, request, "valuation-history", 30, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const post = await env.DB.prepare(
          "SELECT id, status, currency FROM posts WHERE id = ?"
        ).bind(id).first();
        if (!post || post.status !== "active") return json({ error: "NOT_FOUND" }, 404);
        const rawDays = url.searchParams.get("days") || "90";
        const days = Number(rawDays);
        const granularity = url.searchParams.get("granularity") || "week";
        if (!["30", "90", "365"].includes(rawDays) || !["day", "week"].includes(granularity)) {
          return json({ error: "INVALID_HISTORY_RANGE" }, 400);
        }
        const format = granularity === "day" ? "%Y-%m-%d" : "%Y-W%W";
        const rows = await env.DB.prepare(`
          /* valuation-history-v1 */
          WITH filtered_bids AS (
            SELECT id, amount_minor, strftime(?, created_at) AS bucket
            FROM bids
            WHERE post_id = ? AND created_at >= datetime('now', ?)
              AND created_at IS NOT NULL
          ),
          ranked_bids AS (
            SELECT bucket, amount_minor,
              ROW_NUMBER() OVER (PARTITION BY bucket ORDER BY amount_minor, id) AS position,
              COUNT(*) OVER (PARTITION BY bucket) AS total
            FROM filtered_bids
            WHERE bucket IS NOT NULL
          )
          SELECT bucket, COUNT(*) AS votes,
            ROUND(AVG(amount_minor)) AS average_minor,
            ROUND(AVG(CASE WHEN position IN ((total + 1) / 2, (total + 2) / 2)
              THEN amount_minor END)) AS median_minor
          FROM ranked_bids
          GROUP BY bucket, total
          HAVING COUNT(*) >= ?
          ORDER BY bucket ASC
        `).bind(format, id, `-${days} days`, MIN_REVEAL_VOTES).all();
        const scale = currencyScale(post.currency || "CNY");
        const buckets = (rows.results || []).map(row => ({
          bucket: row.bucket, votes: Number(row.votes || 0),
          median: Number(row.median_minor) / scale,
          average: Number(row.average_minor) / scale
        })).filter(row => Number.isFinite(row.median) && row.median > 0 &&
          Number.isFinite(row.average) && row.average > 0);
        return json({
          revealed: buckets.length > 0, currency: post.currency || "CNY",
          days, granularity, minimumBucketVotes: MIN_REVEAL_VOTES, buckets
        });
      }

      if (url.pathname === "/api/compare" && method === "GET") {
        const rate = await enforceRateLimit(env, request, "valuation-compare", 30, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const rawIds = url.searchParams.get("ids") || "";
        const ids = rawIds.split(",").map(value => value.trim());
        if (ids.length < 2 || ids.length > 4 ||
            ids.some(id => !validId(id)) || new Set(ids).size !== ids.length) {
          return json({ error: "INVALID_COMPARE_IDS", minimum: 2, maximum: 4 }, 400);
        }
        const placeholders = ids.map(() => "?").join(", ");
        const rows = await env.DB.prepare(`
          /* valuation-compare-v1 */
          WITH selected_posts AS (
            SELECT id, title, category, currency, created_at
            FROM posts WHERE status = 'active' AND id IN (${placeholders})
          ),
          ranked_bids AS (
            SELECT b.post_id, b.amount_minor,
              ROW_NUMBER() OVER (PARTITION BY b.post_id ORDER BY b.amount_minor, b.id) AS position,
              COUNT(*) OVER (PARTITION BY b.post_id) AS total
            FROM bids b INNER JOIN selected_posts p ON p.id = b.post_id
          ),
          bid_stats AS (
            SELECT post_id, COUNT(*) AS votes,
              ROUND(AVG(amount_minor)) AS average_minor,
              ROUND(AVG(CASE WHEN position IN ((total + 1) / 2, (total + 2) / 2)
                THEN amount_minor END)) AS median_minor,
              MIN(CASE WHEN position = (total + 3) / 4 THEN amount_minor END) AS q1_minor,
              MIN(CASE WHEN position = (3 * total + 3) / 4 THEN amount_minor END) AS q3_minor,
              MIN(amount_minor) AS minimum_minor, MAX(amount_minor) AS maximum_minor
            FROM ranked_bids GROUP BY post_id
          )
          SELECT p.id, p.title, p.category, p.currency, p.created_at,
            COALESCE(s.votes, 0) AS votes, s.average_minor, s.median_minor,
            s.q1_minor, s.q3_minor, s.minimum_minor, s.maximum_minor
          FROM selected_posts p LEFT JOIN bid_stats s ON s.post_id = p.id
          ORDER BY p.created_at DESC, p.id DESC
        `).bind(...ids).all();
        const selectedById = new Map((rows.results || []).map(row => [row.id, row]));
        if (ids.some(id => !selectedById.has(id))) return json({ error: "POST_NOT_FOUND" }, 404);
        const selected = ids.map(id => selectedById.get(id));
        const category = selected[0].category;
        const currency = selected[0].currency || "CNY";
        if (selected.some(row => row.category !== category)) {
          return json({ error: "COMPARE_CATEGORY_MISMATCH" }, 422);
        }
        if (selected.some(row => (row.currency || "CNY") !== currency)) {
          return json({ error: "COMPARE_CURRENCY_MISMATCH" }, 422);
        }
        const scale = currencyScale(currency);
        const items = selected.map(row => ({
          id: row.id, title: row.title, category: row.category, currency,
          votes: Number(row.votes || 0),
          median: row.median_minor == null ? null : Number(row.median_minor) / scale,
          average: row.average_minor == null ? null : Number(row.average_minor) / scale,
          q1: row.q1_minor == null ? null : Number(row.q1_minor) / scale,
          q3: row.q3_minor == null ? null : Number(row.q3_minor) / scale,
          minimum: row.minimum_minor == null ? null : Number(row.minimum_minor) / scale,
          maximum: row.maximum_minor == null ? null : Number(row.maximum_minor) / scale,
          createdAt: row.created_at || null
        }));
        if (items.some(item => item.votes < MIN_REVEAL_VOTES || !Number.isFinite(item.median))) {
          return json({ error: "COMPARE_SAMPLES_LOCKED", minimumVotes: MIN_REVEAL_VOTES }, 409);
        }
        return json({ currency, category, count: items.length, items,
          methodology: "same_category_currency_median_iqr_v1" });
      }

      const commentsMatch = url.pathname.match(/^\/api\/posts\/([^/]+)\/comments$/);
      if (commentsMatch && method === "GET") {
        const id = commentsMatch[1];
        if (!validId(id)) return json({ error: "NOT_FOUND" }, 404);
        const post = await env.DB.prepare("SELECT id FROM posts WHERE id = ? AND status = 'active'").bind(id).first();
        if (!post) return json({ error: "NOT_FOUND" }, 404);
        const rawOffset = url.searchParams.get("offset") || "0";
        const offset = Number(rawOffset);
        if (!/^(0|[1-9][0-9]*)$/.test(rawOffset) || !Number.isSafeInteger(offset) || offset > 10000) {
          return json({ error: "INVALID_OFFSET" }, 400);
        }
        const rawCursor = url.searchParams.get("before");
        let cursorParts = null;
        if (rawCursor !== null) {
          const separator = rawCursor.indexOf("|");
          const createdAt = separator > 0 ? rawCursor.slice(0, separator) : "";
          const commentId = separator > 0 ? rawCursor.slice(separator + 1) : "";
          if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(createdAt) || !validId(commentId)) {
            return json({ error: "INVALID_COMMENT_CURSOR" }, 400);
          }
          cursorParts = { createdAt, commentId };
        }
        const focus = url.searchParams.get("focus");
        if (focus !== null && (!validId(focus) || cursorParts || offset)) return json({ error:"INVALID_FOCUS" }, 400);
        const totalRow = await env.DB.prepare(
          `SELECT COUNT(*) AS total FROM post_comments c WHERE c.post_id = ? AND c.status = 'visible' AND ${visibleThread}`
        ).bind(id).first();
        const viewerId = getCookie(request, "value_voter");
        const viewerHash = viewerId ? await sha256Hex(viewerId) : null;
        let pageRows = [];
        let hasMore = false;
        let nextCursor = null;
        if (cursorParts || offset === 0) {
          // Cursor pagination advances by root thread, so replies never drift onto another page.
          const rootCursorClause = cursorParts
            ? " AND (created_at < ? OR (created_at = ? AND id < ?))"
            : "";
          const rootSql = `
            SELECT id, created_at FROM post_comments
            WHERE post_id = ? AND status = 'visible' AND parent_id IS NULL${rootCursorClause}
            ORDER BY created_at DESC, id DESC LIMIT 51
          `;
          const rootArgs = cursorParts
            ? [id, cursorParts.createdAt, cursorParts.createdAt, cursorParts.commentId]
            : [id];
          const rootResult = await env.DB.prepare(rootSql).bind(...rootArgs).all();
          const roots = rootResult.results || [];
          const pageRoots = roots.slice(0, 50);
          hasMore = roots.length > 50;
          const lastRoot = pageRoots[pageRoots.length - 1];
          nextCursor = hasMore && lastRoot ? lastRoot.created_at + "|" + lastRoot.id : null;
          // Include a linked older thread without moving the regular page cursor.
          if (focus && !pageRoots.some(r => r.id === focus)) {
            const linkedRoot = await env.DB.prepare(`
              SELECT COALESCE(c.parent_id, c.id) AS id FROM post_comments c
              WHERE c.id = ? AND c.post_id = ? AND c.status = 'visible' AND ${visibleThread}
            `).bind(focus, id).first();
            if (linkedRoot && !pageRoots.some(r => r.id === linkedRoot.id)) pageRoots.push(linkedRoot);
          }
          if (pageRoots.length) {
            const rootIds = pageRoots.map(root => root.id);
            // Reuse bound root IDs in both predicates; at 50 roots the old
            // duplicate placeholders exceeded D1's 100-parameter limit.
            const placeholders = rootIds.map((_, index) => "?" + (index + 6)).join(",");
            const threadSql = `
              SELECT c.id, c.parent_id, c.author_hash, c.content, c.created_at,
                c.creator_reply, c.creator_replied_at, cp.display_name AS creator_reply_author,
                (SELECT COUNT(*) FROM comment_reactions cr WHERE cr.comment_id = c.id) AS reaction_count,
                CASE WHEN ? IS NOT NULL AND EXISTS (
                  SELECT 1 FROM comment_reactions mine
                  WHERE mine.comment_id = c.id AND mine.voter_hash = ?
                ) THEN 1 ELSE 0 END AS reacted_by_me,
                CASE WHEN ? IS NOT NULL AND c.author_hash = ? THEN 1 ELSE 0 END AS authored_by_me
              FROM post_comments c
              LEFT JOIN creator_profiles cp ON cp.owner_hash = (SELECT owner_hash FROM posts WHERE id = c.post_id) AND cp.is_public = 1
              WHERE c.post_id = ? AND c.status = 'visible' AND ${visibleThread}
                AND (c.id IN (${placeholders}) OR c.parent_id IN (${placeholders}))
              ORDER BY c.created_at ASC, c.id ASC
            `;
            const threadArgs = [viewerHash, viewerHash, viewerHash, viewerHash, id, ...rootIds];
            const threadResult = await env.DB.prepare(threadSql).bind(...threadArgs).all();
            const rows = threadResult.results || [];
            const byRoot = new Map(pageRoots.map(root => [root.id, []]));
            for (const row of rows) {
              const rootId = row.parent_id || row.id;
              if (byRoot.has(rootId)) byRoot.get(rootId).push(row);
            }
            pageRows = pageRoots.slice().reverse().flatMap(root => byRoot.get(root.id) || []);
          }
        } else {
          const query = `
            SELECT c.id, c.parent_id, c.author_hash, c.content, c.created_at,
              c.creator_reply, c.creator_replied_at, cp.display_name AS creator_reply_author,
              (SELECT COUNT(*) FROM comment_reactions cr WHERE cr.comment_id = c.id) AS reaction_count,
              CASE WHEN ? IS NOT NULL AND EXISTS (
                SELECT 1 FROM comment_reactions mine
                WHERE mine.comment_id = c.id AND mine.voter_hash = ?
              ) THEN 1 ELSE 0 END AS reacted_by_me,
              CASE WHEN ? IS NOT NULL AND c.author_hash = ? THEN 1 ELSE 0 END AS authored_by_me
            FROM post_comments c
            LEFT JOIN creator_profiles cp ON cp.owner_hash = (SELECT owner_hash FROM posts WHERE id = c.post_id) AND cp.is_public = 1
            WHERE c.post_id = ? AND c.status = 'visible' AND ${visibleThread}
            ORDER BY c.created_at DESC, c.id DESC LIMIT 50 OFFSET ?
          `;
          const { results = [] } = await env.DB.prepare(query)
            .bind(viewerHash, viewerHash, viewerHash, viewerHash, id, offset).all();
          pageRows = results.reverse();
          hasMore = offset + results.length < Number(totalRow?.total || 0);
        }
        const lastComment = pageRows.filter(comment => !comment.parent_id).at(-1);
        if (!cursorParts && offset > 0 && hasMore && lastComment) nextCursor = lastComment.created_at + "|" + lastComment.id;
        const total = Number(totalRow?.total || 0);
        const reporterId = getCookie(request, "value_reporter");
        const reporterHash = reporterId ? await sha256Hex(reporterId) : null;
        const reportedCommentIds = new Set();
        if (reporterHash && pageRows.length) {
          const commentIds = pageRows.map(comment => comment.id);
          // A root page may include more than 100 replies; cap each lookup
          // at 99 comment IDs plus the reporter identity.
          for (let start = 0; start < commentIds.length; start += 99) {
            const chunk = commentIds.slice(start, start + 99);
            const placeholders = chunk.map(() => "?").join(",");
            const reportedRows = await env.DB.prepare(
              `SELECT comment_id FROM comment_reports WHERE reporter_hash = ? AND comment_id IN (${placeholders})`
            ).bind(reporterHash, ...chunk).all();
            for (const row of reportedRows.results || []) reportedCommentIds.add(row.comment_id);
          }
        }
        return json({
          comments: pageRows.map(comment => ({
            id: comment.id, parentId: comment.parent_id || null,
            author: `访客-${String(comment.author_hash || "").slice(0, 6)}`,
            content: comment.content, createdAt: comment.created_at,
            creatorReply: comment.creator_reply || null,
            creatorReplyAuthor: comment.creator_reply ? (comment.creator_reply_author || "内容创作者") : null,
            creatorRepliedAt: comment.creator_replied_at || null,
            reactionCount: Number(comment.reaction_count || 0),
            reactedByMe: Number(comment.reacted_by_me || 0) === 1,
            authoredByMe: Number(comment.authored_by_me || 0) === 1,
            reportedByMe: reportedCommentIds.has(comment.id)
          })),
          total, offset, limit: 50, hasMore, nextCursor,
          ...(focus ? { focusFound:pageRows.some(row => row.id === focus) } : {})
        });
      }
      if (commentsMatch && method === "POST") {
        const id = commentsMatch[1];
        if (!validId(id)) return json({ error: "NOT_FOUND" }, 404);
        const rate = await enforceRateLimit(env, request, "post-comment", 10, 60 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const postRate = await enforceRateLimit(env, request, `post-comment:${id}`, 5, 60 * 60);
        if (!postRate.allowed) return rateLimited(postRate.retryAfter);
        const post = await env.DB.prepare("SELECT id, owner_hash FROM posts WHERE id = ? AND status = 'active'").bind(id).first();
        if (!post) return json({ error: "NOT_FOUND" }, 404);

        const body = await readJson(request);
        const content = typeof body?.content === "string" ? body.content.normalize("NFKC").trim() : "";
        const parentId = body?.parentId == null || body.parentId === "" ? null : body.parentId;
        if (!content || content.length > 500 || (parentId !== null && !validId(parentId))) {
          return json({ error: "INVALID_COMMENT" }, 400);
        }
        if (parentId !== null) {
          const parentComment = await env.DB.prepare(
            "SELECT id, parent_id FROM post_comments WHERE id = ? AND post_id = ? AND status = 'visible'"
          ).bind(parentId, id).first();
          if (!parentComment) return json({ error: "INVALID_PARENT" }, 400);
          if (parentComment.parent_id) return json({ error: "REPLY_DEPTH_EXCEEDED" }, 400);
        }
        const challenge = await verifyTurnstile(request, env, body?.turnstileToken, "create_comment");
        if (!challenge.ok) return json({ error: challenge.error }, challenge.status);
        const voterId = getCookie(request, "value_voter") || crypto.randomUUID();
        const authorHash = await sha256Hex(voterId);
        const commentId = crypto.randomUUID();
        const commentInsert = env.DB.prepare(`
          INSERT INTO post_comments (id, post_id, parent_id, author_hash, content)
          VALUES (?, ?, ?, ?, ?)
        `).bind(commentId, id, parentId, authorHash, content);
        if (post.owner_hash) {
          await env.DB.batch([
            commentInsert,
            env.DB.prepare(`
              INSERT OR IGNORE INTO creator_notifications (id, owner_hash, type, post_id, comment_id, message)
              SELECT ?, ?, 'new_comment', ?, ?, '你的内容收到新评论'
              WHERE NOT EXISTS (
                SELECT 1 FROM creator_notifications
                WHERE owner_hash = ? AND type = 'new_comment' AND post_id = ?
                  AND read_at IS NULL AND created_at >= datetime('now', '-24 hours')
              )
            `).bind(crypto.randomUUID(), post.owner_hash, id, commentId, post.owner_hash, id)
          ]);
        } else {
          await commentInsert.run();
        }
        return setVoterCookie(json({
          ok: true,
          comment: { id: commentId, parentId, author: `访客-${authorHash.slice(0, 6)}`,
            content, createdAt: new Date().toISOString() }
        }, 201), voterId);
      }

      const commentReportMatch = url.pathname.match(/^\/api\/comments\/([^/]+)\/reports$/);
      if (commentReportMatch && method === "POST") {
        const rate = await enforceRateLimit(env, request, "comment-report", 5, 60 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const commentId = commentReportMatch[1];
        if (!validId(commentId)) return json({ error: "NOT_FOUND" }, 404);
        const comment = await env.DB.prepare(`
          SELECT c.id, c.post_id FROM post_comments c
          JOIN posts p ON p.id = c.post_id
          WHERE c.id = ? AND c.status = 'visible' AND p.status = 'active' AND ${visibleThread}
        `).bind(commentId).first();
        if (!comment) return json({ error: "NOT_FOUND" }, 404);
        const body = await readJson(request);
        const challenge = await verifyTurnstile(request, env, body?.turnstileToken, "report_post");
        if (!challenge.ok) return json({ error: challenge.error }, challenge.status);
        const allowedReasons = ["色情低俗", "欺诈诈骗", "违法违规", "骚扰辱骂", "虚假信息", "其他"];
        const reason = body?.reason;
        const details = typeof body?.details === "string" ? body.details.trim() : "";
        if (!allowedReasons.includes(reason) || details.length > 300) {
          return json({ error: "INVALID_REPORT" }, 400);
        }
        const reporterId = getCookie(request, "value_reporter") || crypto.randomUUID();
        const reporterHash = await sha256Hex(reporterId);
        try {
          await env.DB.prepare(
            "INSERT INTO comment_reports (id, comment_id, post_id, reporter_hash, reason, details) VALUES (?, ?, ?, ?, ?, ?)"
          ).bind(crypto.randomUUID(), commentId, comment.post_id, reporterHash, reason, details || null).run();
        } catch (error) {
          if (String(error?.message || "").toLowerCase().includes("unique")) {
            return setReporterCookie(json({ error: "ALREADY_REPORTED" }, 409), reporterId);
          }
          throw error;
        }
        return setReporterCookie(json({ ok: true, status: "pending" }, 201), reporterId);
      }

      const commentDeleteMatch = url.pathname.match(/^\/api\/comments\/([^/]+)$/);
      if (commentDeleteMatch && method === "DELETE") {
        const commentId = commentDeleteMatch[1];
        if (!validId(commentId)) return json({ error: "NOT_FOUND" }, 404);
        const voterId = getCookie(request, "value_voter");
        if (!voterId || voterId.length < 20 || voterId.length > 100) {
          return json({ error: "COMMENT_AUTHOR_REQUIRED" }, 401);
        }
        const rate = await enforceRateLimit(env, request, "comment-delete", 5, 60 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const authorHash = await sha256Hex(voterId);
        const result = await env.DB.prepare(`
          UPDATE post_comments SET status = 'hidden'
          WHERE id = ? AND author_hash = ? AND status = 'visible'
            AND EXISTS (SELECT 1 FROM posts p WHERE p.id = post_comments.post_id AND p.status = 'active')
        `).bind(commentId, authorHash).run();
        if (!commentUpdated(result)) {
          return json({ error: "COMMENT_NOT_FOUND_OR_NOT_OWNED" }, 404);
        }
        return json({ ok: true, deleted: true });
      }

      const commentReactionMatch = url.pathname.match(/^\/api\/comments\/([^/]+)\/reaction$/);
      if (commentReactionMatch && (method === "POST" || method === "DELETE")) {
        const commentId = commentReactionMatch[1];
        if (!validId(commentId)) return json({ error: "NOT_FOUND" }, 404);
        const rate = await enforceRateLimit(env, request, "comment-reaction", 30, 60 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const commentRate = await enforceRateLimit(env, request, `comment-reaction:${commentId}`, 15, 60 * 60);
        if (!commentRate.allowed) return rateLimited(commentRate.retryAfter);
        const comment = await env.DB.prepare(`
          SELECT c.id FROM post_comments c
          JOIN posts p ON p.id = c.post_id
          WHERE c.id = ? AND c.status = 'visible' AND p.status = 'active' AND ${visibleThread}
        `).bind(commentId).first();
        if (!comment) return json({ error: "NOT_FOUND" }, 404);
        const existingVoterId = getCookie(request, "value_voter");
        if (method === "POST") {
          const body = await readJson(request);
          if (!body || typeof body !== "object" || Array.isArray(body)) {
            return json({ error: "INVALID_REACTION" }, 400);
          }
        }
        if (method === "DELETE" && !existingVoterId) {
          const countRow = await env.DB.prepare(
            "SELECT COUNT(*) AS total FROM comment_reactions WHERE comment_id = ?"
          ).bind(commentId).first();
          return json({ ok: true, reacted: false, reactionCount: Number(countRow?.total || 0), changed: false });
        }
        const voterId = existingVoterId || crypto.randomUUID();
        const voterHash = await sha256Hex(voterId);
        let changed = false;
        if (method === "POST") {
          const result = await env.DB.prepare(
            "INSERT OR IGNORE INTO comment_reactions (comment_id, voter_hash) VALUES (?, ?)"
          ).bind(commentId, voterHash).run();
          changed = Number(result?.meta?.changes || 0) > 0;
        } else {
          const result = await env.DB.prepare(
            "DELETE FROM comment_reactions WHERE comment_id = ? AND voter_hash = ?"
          ).bind(commentId, voterHash).run();
          changed = Number(result?.meta?.changes || 0) > 0;
        }
        const countRow = await env.DB.prepare(
          "SELECT COUNT(*) AS total FROM comment_reactions WHERE comment_id = ?"
        ).bind(commentId).first();
        const response = json({
          ok: true, reacted: method === "POST" ? true : false,
          reactionCount: Number(countRow?.total || 0), changed
        });
        return existingVoterId ? response : setVoterCookie(response, voterId);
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
        const challenge = await verifyTurnstile(request, env, body?.turnstileToken, "report_post");
        if (!challenge.ok) return json({ error: challenge.error }, challenge.status);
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


      if (url.pathname === "/api/admin/reports" && method === "GET") {
        const rate = await enforceRateLimit(env, request, "admin-report-access", 30, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const auth = await isAdminRequest(request, env);
        if (!auth.configured) return json({ error: "ADMIN_NOT_CONFIGURED" }, 503);
        if (!auth.authorized) return json({ error: "UNAUTHORIZED" }, 401);

        const status = url.searchParams.get("status") || "pending";
        const rawOffset = url.searchParams.get("offset") || "0";
        const rawLimit = url.searchParams.get("limit") || "50";
        const offset = Number(rawOffset);
        const requestedLimit = Number(rawLimit);
        if (!["pending", "reviewed", "dismissed", "actioned"].includes(status)) {
          return json({ error: "INVALID_STATUS" }, 400);
        }
        if (!/^(0|[1-9]\d*)$/.test(rawOffset) || !Number.isSafeInteger(offset) || offset > 10000 ||
            !/^[1-9]\d*$/.test(rawLimit) || !Number.isSafeInteger(requestedLimit) ||
            requestedLimit > 100) {
          return json({ error: "INVALID_PAGINATION" }, 400);
        }

        // Fetch one extra row to determine whether another page exists without
        // running a separate COUNT query on every admin navigation.
        const { results = [] } = await env.DB.prepare(`
          SELECT r.id, r.post_id, p.title, r.reason, r.details, r.status, r.created_at,
            p.evidence_description,p.evidence_limits,p.evidence_context,p.evidence_updated_at,p.evidence_prior_estimates
          FROM post_reports r
          JOIN posts p ON p.id = r.post_id
          WHERE r.status = ?
          ORDER BY r.created_at ASC, r.id ASC
          LIMIT ? OFFSET ?
        `).bind(status, requestedLimit + 1, offset).all();
        const hasMore = results.length > requestedLimit;
        return json({
          reports: results.slice(0, requestedLimit),
          offset,
          limit: requestedLimit,
          hasMore
        });
      }

      if (url.pathname === "/api/admin/comment-reports" && method === "GET") {
        const rate = await enforceRateLimit(env, request, "admin-comment-report-access", 30, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const auth = await isAdminRequest(request, env);
        if (!auth.configured) return json({ error: "ADMIN_NOT_CONFIGURED" }, 503);
        if (!auth.authorized) return json({ error: "UNAUTHORIZED" }, 401);
        const status = url.searchParams.get("status") || "pending";
        const rawOffset = url.searchParams.get("offset") || "0";
        const rawLimit = url.searchParams.get("limit") || "50";
        const offset = Number(rawOffset), requestedLimit = Number(rawLimit);
        if (!["pending", "reviewed", "dismissed", "actioned"].includes(status)) {
          return json({ error: "INVALID_STATUS" }, 400);
        }
        if (!/^(0|[1-9]\d*)$/.test(rawOffset) || !Number.isSafeInteger(offset) || offset > 10000 ||
            !/^[1-9]\d*$/.test(rawLimit) || !Number.isSafeInteger(requestedLimit) || requestedLimit > 100) {
          return json({ error: "INVALID_PAGINATION" }, 400);
        }
        const { results = [] } = await env.DB.prepare(`
          SELECT r.id, r.comment_id, r.post_id, p.title, c.content AS comment_content,
            r.reason, r.details, r.status, r.created_at
          FROM comment_reports r
          JOIN posts p ON p.id = r.post_id
          JOIN post_comments c ON c.id = r.comment_id
          WHERE r.status = ?
          ORDER BY r.created_at ASC, r.id ASC
          LIMIT ? OFFSET ?
        `).bind(status, requestedLimit + 1, offset).all();
        return json({ reports:results.slice(0, requestedLimit), offset, limit:requestedLimit, hasMore:results.length > requestedLimit });
      }

      const commentAdminActionMatch = url.pathname.match(/^\/api\/admin\/comment-reports\/([^/]+)\/action$/);
      if (commentAdminActionMatch && method === "POST") {
        const rate = await enforceRateLimit(env, request, "admin-moderation", 20, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const auth = await isAdminRequest(request, env);
        if (!auth.configured) return json({ error: "ADMIN_NOT_CONFIGURED" }, 503);
        if (!auth.authorized) return json({ error: "UNAUTHORIZED" }, 401);
        const reportId = commentAdminActionMatch[1];
        if (!validId(reportId)) return json({ error: "NOT_FOUND" }, 404);
        const body = await readJson(request), action = body?.action;
        if (!["reviewed", "dismissed", "actioned"].includes(action)) return json({ error: "INVALID_ACTION" }, 400);
        const report = await env.DB.prepare(
          "SELECT id, comment_id, post_id, status FROM comment_reports WHERE id = ?"
        ).bind(reportId).first();
        if (!report) return json({ error: "NOT_FOUND" }, 404);
        if (report.status !== "pending") return json({ error: "ALREADY_PROCESSED" }, 409);
        const statements = [
          env.DB.prepare("UPDATE comment_reports SET status = ? WHERE id = ? AND status = 'pending'").bind(action, reportId),
          env.DB.prepare("INSERT INTO admin_audit_log (report_id, post_id, action, post_hidden) SELECT ?, ?, ?, 0 WHERE changes() = 1").bind(reportId, report.post_id, action)
        ];
        if (action === "actioned") statements.push(env.DB.prepare(
          "UPDATE post_comments SET status = 'hidden', creator_hidden = 0 WHERE id = ? AND changes() = 1"
        ).bind(report.comment_id));
        const results = await env.DB.batch(statements);
        if (Number(results?.[0]?.meta?.changes || 0) !== 1) return json({ error: "ALREADY_PROCESSED" }, 409);
        return json({ ok:true, status:action, commentHidden:action === "actioned" });
      }

      if (url.pathname === "/api/admin/audit" && method === "GET") {
        const rate = await enforceRateLimit(env, request, "admin-audit-access", 30, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const auth = await isAdminRequest(request, env);
        if (!auth.configured) return json({ error: "ADMIN_NOT_CONFIGURED" }, 503);
        if (!auth.authorized) return json({ error: "UNAUTHORIZED" }, 401);

        const action = url.searchParams.get("action") || "all";
        const rawOffset = url.searchParams.get("offset") || "0";
        const rawLimit = url.searchParams.get("limit") || "50";
        const offset = Number(rawOffset);
        const requestedLimit = Number(rawLimit);
        if (!["all", "reviewed", "dismissed", "actioned"].includes(action)) {
          return json({ error: "INVALID_ACTION_FILTER" }, 400);
        }
        if (!/^(0|[1-9]\d*)$/.test(rawOffset) || !Number.isSafeInteger(offset) || offset > 10000 ||
            !/^[1-9]\d*$/.test(rawLimit) || !Number.isSafeInteger(requestedLimit) ||
            requestedLimit > 100) {
          return json({ error: "INVALID_PAGINATION" }, 400);
        }

        const { results = [] } = await env.DB.prepare(`
          SELECT a.id, a.report_id, a.post_id, a.action, a.post_hidden, a.created_at
          FROM admin_audit_log a
          WHERE (? = 'all' OR a.action = ?)
          ORDER BY a.created_at DESC, a.id DESC
          LIMIT ? OFFSET ?
        `).bind(action, action, requestedLimit + 1, offset).all();
        const hasMore = results.length > requestedLimit;
        return json({
          entries: results.slice(0, requestedLimit),
          action,
          offset,
          limit: requestedLimit,
          hasMore
        });
      }

      const adminActionMatch = url.pathname.match(/^\/api\/admin\/reports\/([^/]+)\/action$/);
      if (adminActionMatch && method === "POST") {
        const rate = await enforceRateLimit(env, request, "admin-moderation", 20, 15 * 60);
        if (!rate.allowed) return rateLimited(rate.retryAfter);
        const auth = await isAdminRequest(request, env);
        if (!auth.configured) return json({ error: "ADMIN_NOT_CONFIGURED" }, 503);
        if (!auth.authorized) return json({ error: "UNAUTHORIZED" }, 401);

        const reportId = adminActionMatch[1];
        if (!validId(reportId)) return json({ error: "NOT_FOUND" }, 404);
        const body = await readJson(request);
        const action = body?.action;
        const hidePost = body?.hidePost === true;
        if (!["reviewed", "dismissed", "actioned"].includes(action) ||
            (body?.hidePost !== undefined && typeof body.hidePost !== "boolean") ||
            (hidePost && action !== "actioned")) {
          return json({ error: "INVALID_ACTION" }, 400);
        }

        const report = await env.DB.prepare(
          "SELECT id, post_id, status FROM post_reports WHERE id = ?"
        ).bind(reportId).first();
        if (!report) return json({ error: "NOT_FOUND" }, 404);
        if (report.status !== "pending") return json({ error: "ALREADY_PROCESSED" }, 409);

        const statements = [
          env.DB.prepare(
            "UPDATE post_reports SET status = ? WHERE id = ? AND status = 'pending'"
          ).bind(action, reportId),
          env.DB.prepare(`
            INSERT INTO admin_audit_log (report_id, post_id, action, post_hidden)
            SELECT ?, ?, ?, ?
            WHERE changes() = 1
          `).bind(reportId, report.post_id, action, hidePost ? 1 : 0)
        ];
        if (hidePost) {
          statements.push(env.DB.prepare(
            "UPDATE posts SET status = 'hidden', creator_paused = 0 WHERE id = ? AND changes() = 1"
          ).bind(report.post_id));
          statements.push(env.DB.prepare(`
            UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP
            WHERE post_id = ? AND type = 'new_comment' AND read_at IS NULL AND changes() = 1
              AND EXISTS (SELECT 1 FROM posts p WHERE p.id = creator_notifications.post_id AND p.status = 'hidden')
          `).bind(report.post_id));
        }

        const results = await env.DB.batch(statements);
        if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
          return json({ error: "ALREADY_PROCESSED" }, 409);
        }
        return json({ ok: true, status: action, postHidden: hidePost });
      }

      const creatorShareMatch = url.pathname.match(/^\/creator\/([0-9a-f-]{36})$/i);
      if (creatorShareMatch && method === "GET") {
        const publicId = creatorShareMatch[1].toLowerCase();
        const profile = await env.DB.prepare("SELECT public_id, owner_hash, display_name, bio FROM creator_profiles WHERE public_id = ? AND is_public = 1").bind(publicId).first();
        if (!profile) return new Response("Not found", {status:404,headers:{"Content-Type":"text/plain; charset=utf-8","X-Content-Type-Options":"nosniff"}});
        const [postCount, followerCount] = await Promise.all([
          env.DB.prepare("SELECT COUNT(*) AS total FROM posts WHERE owner_hash = ? AND status = 'active'").bind(profile.owner_hash).first(),
          env.DB.prepare("SELECT COUNT(*) AS total FROM creator_follows WHERE creator_public_id = ?").bind(publicId).first()
        ]);
        const locale = url.searchParams.get("lang") === "en" ? "en" : "zh-CN";
        const isEnglish = locale === "en";
        const nameText = String(profile.display_name || (isEnglish ? "Value Check creator" : "值不值创作者"));
        const bioText = String(profile.bio || "");
        const titleText = isEnglish ? nameText + " | Value Check creator" : nameText + "｜值不值创作者主页";
        const descriptionText = isEnglish ? (bioText ? bioText + " · " : "") + Number(postCount?.total || 0) + " public posts on Value Check." : (bioText ? bioText + " · " : "") + "已公开 " + Number(postCount?.total || 0) + " 件内容，欢迎查看创作者主页。";
        const title = escapeHtml(titleText);
        const description = escapeHtml(descriptionText);
        const zhUrl = url.origin + "/creator/" + encodeURIComponent(publicId);
        const enUrl = zhUrl + "?lang=en";
        const canonicalUrl = isEnglish ? enUrl : zhUrl;
        const appUrl = "/?lang=" + locale + "#creator=" + encodeURIComponent(publicId);
        const siteName = isEnglish ? "Value Check" : "值不值";
        const structuredData = JSON.stringify({"@context":"https://schema.org","@type":"ProfilePage",name:nameText,description:descriptionText,url:canonicalUrl,mainEntity:{"@type":"Person",name:nameText,description:bioText},isPartOf:{"@type":"WebSite",name:siteName,url:url.origin}}).replace(/</g, "\\u003c");
        const html = "<!doctype html><html lang=\"" + locale + "\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"robots\" content=\"index,follow\"><meta name=\"description\" content=\"" + description + "\"><link rel=\"canonical\" href=\"" + escapeHtml(canonicalUrl) + "\"><link rel=\"alternate\" hreflang=\"zh-CN\" href=\"" + escapeHtml(zhUrl) + "\"><link rel=\"alternate\" hreflang=\"en\" href=\"" + escapeHtml(enUrl) + "\"><meta property=\"og:type\" content=\"profile\"><meta property=\"og:site_name\" content=\"" + siteName + "\"><meta property=\"og:title\" content=\"" + title + "\"><meta property=\"og:description\" content=\"" + description + "\"><meta property=\"og:url\" content=\"" + escapeHtml(canonicalUrl) + "\"><meta name=\"twitter:card\" content=\"summary\"><meta name=\"twitter:title\" content=\"" + title + "\"><meta name=\"twitter:description\" content=\"" + description + "\"><script type=\"application/ld+json\">" + structuredData + "</script><title>" + title + "</title><meta http-equiv=\"refresh\" content=\"0;url=" + escapeHtml(appUrl) + "\"></head><body><main><h1>" + title + "</h1><p>" + description + "</p><a href=\"" + escapeHtml(appUrl) + "\">" + (isEnglish ? "View creator profile" : "查看创作者主页") + "</a><p>" + (isEnglish ? "Followers: " : "关注者：") + Number(followerCount?.total || 0) + "</p></main></body></html>";
        return new Response(html, {headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"public, max-age=60, s-maxage=300","X-Content-Type-Options":"nosniff"}});
      }

      const shareMatch = url.pathname.match(/^\/share\/([^/]+)$/);
      if (shareMatch && method === "GET") {
        const id = shareMatch[1];
        if (!validId(id)) return new Response("Not found", { status:404 });
        const post = await env.DB.prepare(
          "SELECT id, title, category FROM posts WHERE id = ? AND status = 'active'"
        ).bind(id).first();
        if (!post) return new Response("Not found", {
          status:404,
          headers:{"Content-Type":"text/plain; charset=utf-8","X-Content-Type-Options":"nosniff"}
        });

        const locale = url.searchParams.get("lang") === "en" ? "en" : "zh-CN";
        const isEnglish = locale === "en";
        if(url.searchParams.get("invite")==="1"){
          if(!/^[A-Za-z0-9_-]{1,100}$/.test(id))return new Response("Not found",{status:404});
          // Deliberately don't include creator-supplied title, photos, counters or prices
          // in share previews; link previews should never anchor a new participant.
          const title=isEnglish?"What is it worth? Make your own estimate.":"你觉得它值多少？先按自己的判断估一次。";
          const desc=isEnglish?"Read the publicly supplied clues first. Reference prices are not shown here before you decide.":"先看公开线索，不附心理价或群体统计。由你独立判断。";
          const target="/?lang="+locale+"#invite="+encodeURIComponent(id);
          const meta=escapeHtml(title),copy=escapeHtml(desc);
          return new Response(`<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>${meta} | Worther</title><link rel="icon" type="image/svg+xml" href="/worther-mark.svg"><meta property="og:site_name" content="Worther"><meta property="og:title" content="${meta}"><meta property="og:description" content="${copy}"><meta property="og:type" content="website"><meta name="description" content="${copy}"><meta name="twitter:card" content="summary"><meta name="twitter:title" content="${meta}"><meta name="twitter:description" content="${copy}"><meta http-equiv="refresh" content="0;url=${escapeHtml(target)}"></head><body style="font:18px/1.5 system-ui;margin:2rem;max-width:38rem"><p><img class="worth-mark" src="/worther-mark.svg" width="26" height="26" alt=""> Worther</p><h1>${meta}</h1><p>${copy}</p><a href="${escapeHtml(target)}">${isEnglish?"Open the spoiler-free estimate":"打开估价邀请"} →</a></body></html>`,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, follow","X-Frame-Options":"DENY","Referrer-Policy":"no-referrer"}});
        }
        const title = escapeHtml(post.title);
        const category = escapeHtml(post.category || (isEnglish ? "Community valuation" : "社区估价"));
        const descriptionText = isEnglish
          ? `See what “${post.title}” is worth on Value Check. Submit an estimate and reveal the crowd estimate when enough people participate.`
          : `来「值不值」看看“${post.title}”值多少。提交估价，达到人数门槛后揭晓群体价格。`;
        const description = escapeHtml(descriptionText);
        const zhShareUrl = `${url.origin}/share/${encodeURIComponent(id)}`;
        const enShareUrl = `${zhShareUrl}?lang=en`;
        const shareUrl = isEnglish ? enShareUrl : zhShareUrl;
        const appUrl = `/?lang=${locale}#item=${encodeURIComponent(id)}`;
        const siteName = isEnglish ? "Value Check" : "值不值";
        const pageTitle = isEnglish ? `${title} | Value Check` : `${title}｜值不值`;
        const structuredData = JSON.stringify({
          "@context":"https://schema.org",
          "@type":"WebPage",
          name:post.title,
          description:descriptionText,
          url:shareUrl,
          inLanguage:locale,
          isPartOf:{"@type":"WebSite","name":siteName,"url":url.origin}
        }).replace(/</g, "\\u003c");
        const html = `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="index,follow">
<meta name="description" content="${description}">
<link rel="canonical" href="${escapeHtml(shareUrl)}">
<link rel="alternate" hreflang="zh-CN" href="${escapeHtml(zhShareUrl)}">
<link rel="alternate" hreflang="en" href="${escapeHtml(enShareUrl)}">
<meta property="og:type" content="article">
<meta property="og:locale" content="${isEnglish ? "en_US" : "zh_CN"}">
<meta property="og:locale:alternate" content="${isEnglish ? "zh_CN" : "en_US"}">
<meta property="og:site_name" content="${siteName}">
<meta property="og:title" content="${pageTitle}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${escapeHtml(shareUrl)}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${pageTitle}">
<meta name="twitter:description" content="${description}">
<script type="application/ld+json">${structuredData}</script>
<title>${pageTitle}</title>
<meta http-equiv="refresh" content="0;url=${escapeHtml(appUrl)}">
</head>
<body style="margin:0;background:#10110f;color:#f5f6ef;font:16px/1.6 system-ui,-apple-system,sans-serif"><main style="max-width:720px;margin:10vh auto;padding:24px"><p style="color:#ccff5d;font-size:13px;font-weight:700">${category}</p><h1 style="font-size:clamp(30px,7vw,52px);line-height:1.12;overflow-wrap:anywhere">${title}</h1><p style="color:#a5a99f">${isEnglish ? "A community valuation is waiting for your independent estimate." : "这里正在收集真实判断，等你提交一份独立估价。"}</p><p><a href="${appUrl}" style="display:inline-block;padding:13px 19px;border-radius:10px;background:#ccff5d;color:#15170f;text-decoration:none;font-weight:800">${isEnglish ? "View and submit an estimate" : "查看内容并提交估价"} →</a></p><p style="color:#a5a99f;font-size:13px">${isEnglish ? "Opening Value Check…" : "正在打开「值不值」…"} ${isEnglish ? "If you are not redirected, use the button above." : "如果没有自动跳转，请点击上方按钮继续。"}</p></main></body>
</html>`;
        return new Response(html, {
          headers:{
            "Content-Type":"text/html; charset=utf-8",
            "Cache-Control":"public, max-age=60, s-maxage=300",
            "X-Content-Type-Options":"nosniff",
            "X-Frame-Options":"DENY",
            "Referrer-Policy":"strict-origin-when-cross-origin",
            "Content-Security-Policy-Report-Only":"default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'"
          }
        });
      }

      if (url.pathname.startsWith("/api/")) {
        return json({ error: "NOT_FOUND" }, 404);
      }

      const assetResponse = await env.ASSETS.fetch(request);
      const headers = new Headers(assetResponse.headers);
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("X-Frame-Options", "DENY");
      headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
      headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
      headers.set("Content-Security-Policy-Report-Only", "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com");
      return new Response(assetResponse.body, {
        status: assetResponse.status,
        statusText: assetResponse.statusText,
        headers
      });
        } catch (error) {
      console.error("API error:", error);
      return json({
        error: "INTERNAL_ERROR"
      }, 500);
    }
  }
};
