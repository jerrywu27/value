import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const start = source.indexOf('if (url.pathname === "/api/discover" && method === "GET")');
const end = source.indexOf('if (url.pathname === "/api/', start + 10);
const discover = source.slice(start, end > start ? end : start + 50000);

test("for-you discovery uses the private recent estimate categories as an additional signal", () => {
  assert.match(discover, /const estimateVoterId = getCookie\(request, "value_voter"\)/);
  assert.match(discover, /const hasEstimateIdentity = isValidOwnerId\(estimateVoterId\)/);
  assert.match(discover, /estimated_category_affinity AS/);
  assert.match(discover, /own_bid\.voter_id = \?/);
  assert.match(discover, /own_bid\.created_at >= datetime\('now', '-90 days'\)/);
  assert.match(discover, /own_post\.status = 'active'/);
  assert.match(discover, /LEFT JOIN estimated_category_affinity eca ON eca\.category = p\.category/);
  assert.match(discover, /MIN\(COALESCE\(eca\.own_estimates, 0\), 10\) \* 2/);
});

test("estimate preference is optional for new users and bound after followed-creator affinity", () => {
  assert.match(discover, /hasEstimateIdentity \? `[\s\S]*?estimated_category_affinity AS/);
  assert.match(discover, /\[personalizationHash, \.\.\.\(hasEstimateIdentity \? \[estimateVoterId\] : \[\]\)\]/);
  assert.match(discover, /\.bind\(\.\.\.filterArgs, \.\.\.personalizationArgs, viewerHash/);
});

test("private estimate-category counts are used only for ranking and are not returned in post payloads", () => {
  const mappingStart = discover.indexOf("const posts = results.map(post =>");
  const mappingEnd = discover.indexOf("return json(", mappingStart);
  const mapping = discover.slice(mappingStart, mappingEnd > mappingStart ? mappingEnd : mappingStart + 5000);
  assert.match(mapping, /estimatedCategoryActivity: Number\(post\.own_estimates \|\| 0\)/);
  assert.match(mapping, /followed-and-estimate-history/);
  assert.match(mapping, /estimate-history/);
  assert.doesNotMatch(mapping, /estimateVoterId/);
});

test("recommendation cards explain estimate-interest and followed-creator reasons without exposing counts", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /结合你关注的创作者和近期估价兴趣推荐/);
  assert.match(html, /根据你近期参与估价的内容类别推荐/);
  assert.match(html, /与你关注的创作者发布类别相关/);
  assert.match(html, /根据社区质量、内容新鲜度与探索机会推荐/);
  assert.match(html, /aria-label="推荐理由"/);
  assert.doesNotMatch(html, /estimatedCategoryActivity[^\n]*toLocaleString/);
});
