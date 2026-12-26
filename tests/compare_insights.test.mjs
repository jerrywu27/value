import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const frontend = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
const readme = await readFile(new URL("../README.md", import.meta.url), "utf8");

test("comparison report adds relative median and middle-range observations without overstating value", () => {
  const start = frontend.indexOf("async function runCompareReport()");
  const end = frontend.indexOf("function valuationReportMarkup", start);
  assert.ok(start >= 0 && end > start, "comparison report must exist");
  const report = frontend.slice(start, end);
  assert.match(report, /const lowestMedian = \[\.\.\.numericItems\]/);
  assert.match(report, /const tightestSpread = \[\.\.\.numericItems\]/);
  assert.match(report, /medianGapPercent: \(item\.median - lowestMedian\.median\)/);
  assert.match(report, /middleSpreadPercent: \(item\.q3 - item\.q1\) \/ item\.median/);
  assert.match(report, /较最低中位数/);
  assert.match(report, /中间跨度 \/ 中位数/);
  assert.match(report, /不代表商品质量更好或交易风险更低/);
  assert.match(readme, /商品横向对比的相对价格观察/);
  assert.match(readme, /较窄的中间区间只代表当前报价更集中/);
});

test("comparison reports can be shared without embedding private estimates", () => {
  assert.ok(frontend.includes("function importCompareIdsFromUrl()"));
  assert.ok(frontend.includes('url.searchParams.get("compare")'));
  assert.ok(frontend.includes('url.searchParams.set("compare", ids.join(","))'));
  assert.ok(frontend.includes("function shareCompareReport()"));
  assert.ok(frontend.includes("data-share-compare"));
  assert.ok(frontend.includes("importCompareIdsFromUrl();"));
  assert.ok(readme.includes("可分享的商品横向对比"));
  assert.ok(readme.includes("不包含个人报价、创作者身份、访客标识或浏览器凭据"));
});

test("shared comparison import rejects malformed, duplicate, and oversized ID lists", () => {
  assert.match(frontend, /shared\.length <= 403/);
  assert.match(frontend, /rawIds\.length >= 2 && rawIds\.length <= 4/);
  assert.match(frontend, /rawIds\.every\(id => id\.length > 0 && id\.length <= 100\)/);
  assert.match(frontend, /new Set\(rawIds\)\.size === rawIds\.length/);
  assert.match(frontend, /if \(valid\) \{/);
  assert.match(frontend, /url\.searchParams\.delete\("compare"\)/);
});

test("comparison link copy has a clipboard fallback for unsupported browsers", () => {
  assert.match(frontend, /navigator\.clipboard && window\.isSecureContext/);
  assert.match(frontend, /document\.execCommand\("copy"\)/);
  assert.match(frontend, /请从地址栏手动复制链接/);
});


test("comparison workspace is reachable from navigation and supports list management", () => {
  assert.match(frontend, /data-page="compare" data-go="compare"/);
  assert.match(frontend, /function renderCompareWorkspace\(\)/);
  assert.match(frontend, /function syncCompareNavigation\(\)/);
  assert.match(frontend, /data-compare-build/);
  assert.match(frontend, /data-compare-remove/);
  assert.match(frontend, /data-compare-clear/);
  assert.match(frontend, /\/api\/compare\?ids=/);
  assert.match(frontend, /横向对比/);
  assert.match(readme, /独立商品横向对比工作区/);
  assert.match(readme, /分享链接导入的清单也可直接在工作区查看和生成报告/);
});
