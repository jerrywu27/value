import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const frontend = await readFile(new URL("../public/index.html", import.meta.url), "utf8");

test("market report offers a filter-aware CSV export", () => {
  assert.match(frontend, /id="export-market-csv"/);
  assert.match(frontend, /link\.download = `value-market-\$\{currency\}-\$\{Number\(data\.days \|\| 90\)\}d\.csv`/);
  assert.match(frontend, /\["市场概览", currency, data\.days/);
  assert.match(frontend, /\["分类概览", currency, data\.days/);
  assert.match(frontend, /\["周度趋势", currency, data\.days/);
});

test("market CSV export protects spreadsheet formulas and stale filter responses", () => {
  assert.ok(frontend.includes(String.raw`if (/^[\s\u0000-\u001f]*[=+@-]/.test(text))`));
  assert.ok(frontend.includes(String.raw`const csv = "\uFEFF" + rows.map(row => row.map(cell).join(",")).join("\r\n")`));
  assert.match(frontend, /let marketDataRequest = 0/);
  assert.match(frontend, /requestId !== marketDataRequest/);
  assert.match(frontend, /marketDataSnapshot = null/);
  assert.match(frontend, /URL\.revokeObjectURL\(url\)/);
});

test("market export remains opt-in and reports unavailable data clearly", () => {
  assert.match(frontend, /exportButton\) exportButton\.disabled = true/);
  assert.match(frontend, /请等待市场数据加载完成/);
  assert.match(frontend, /市场报告 CSV 已导出/);
});

test("market trend signals expose sample coverage tiers consistently", () => {
  assert.match(frontend, /const coverage = Number\(categoryRow\.posts \|\| 0\) >= 10 \? "较广" : Number\(categoryRow\.posts \|\| 0\) >= 5 \? "一般" : "初步"/);
  assert.match(frontend, /<strong>\$\{row\.coverage\}<\/strong>/);
  assert.match(frontend, /"样本覆盖等级"\]/);
  assert.match(frontend, /Number\(item\.posts \|\| 0\) >= 10 \? "较广"/);
  assert.match(frontend, /初步（3–4 件）、一般（5–9 件）和较广（至少 10 件）/);
});


test("market category signals link directly into the matching discovery filter without mixing currencies", () => {
  assert.match(frontend, /data-market-discover="\$\{esc\(row\.category\)\}" data-market-currency="\$\{esc\(currency\)\}"/);
  assert.match(frontend, /content\.querySelectorAll\("\[data-market-discover\]"\)/);
  assert.match(frontend, /function openMarketCategory\(category, currency\)/);
  assert.match(frontend, /url\.searchParams\.set\("cat", category\)/);
  assert.match(frontend, /url\.searchParams\.set\("currency", currency\)/);
  assert.match(frontend, /for \(const key of \["market_currency", "market_days", "market_category"\]\) url\.searchParams\.delete\(key\)/);
  assert.match(frontend, /go\("discover"\)/);
});
