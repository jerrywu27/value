import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const frontend = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const readme = await readFile(new URL("../README.md", import.meta.url), "utf8");

test("creator analytics is a protected owner-scoped endpoint", () => {
  const start = worker.indexOf('url.pathname === "/api/me/analytics"');
  const end = worker.indexOf("const creatorStatusMatch", start);
  assert.ok(start >= 0 && end > start, "analytics route must exist before creator mutations");
  const route = worker.slice(start, end);
  assert.match(route, /value_owner/);
  assert.match(route, /CREATOR_IDENTITY_REQUIRED/);
  assert.match(route, /sha256Hex\(ownerId\)/);
  assert.match(route, /creator-analytics/);
  assert.match(route, /owner_hash = \?/);
  assert.match(route, /Promise\.all/);
  assert.match(route, /creator-analytics-summary-v1/);
  assert.match(route, /creator-analytics-daily-views-v1/);
  assert.match(route, /creator-analytics-daily-bids-v1/);
  assert.match(route, /creator-analytics-leaders-v1/);
  assert.doesNotMatch(route, /request\.json\(\)/);
});

test("creator analytics only emits aggregated metrics and owner content summaries", () => {
  const start = worker.indexOf('url.pathname === "/api/me/analytics"');
  const end = worker.indexOf("const creatorStatusMatch", start);
  const route = worker.slice(start, end);
  assert.match(route, /estimatesPer100Views/);
  assert.match(route, /windowDays: 14/);
  assert.match(route, /LIMIT 5/);
  assert.doesNotMatch(route, /voter_id|viewer_id|ownerId\s*:/);
});

test("creator workspace exposes 14-day trend and top-content analysis", () => {
  assert.match(frontend, /api\("\/api\/me\/analytics"\)/);
  assert.match(frontend, /近 14 天经营表现/);
  assert.match(frontend, /表现靠前的内容/);
  assert.match(frontend, /互动强度/);
  assert.match(readme, /创作者经营分析工作台/);
});
