import test from "node:test";
import vm from "node:vm";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const frontend = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");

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
  assert.match(frontend, /exploreFromHome\(\{cat:category,currency,age:marketDataSnapshot\.days \+ "d",reveal:"revealed"/);
  assert.match(frontend, /reveal:pending \? "eligible" : "revealed"/);
});

const moduleText = await readFile(new URL("../public/market-tools.js", import.meta.url), "utf8");
const window = {};
vm.runInNewContext(moduleText,{window,uiLocale:"zh",esc:String,money:n=>"¥"+n});
const market = window.ValueMarket;

test("weekly axis leaves empty weeks visible across New Year", () => {
  const axis = market.weekAxis([{week:"2027-01-11"},{week:"2026-12-21"},{week:"2026-12-21"}]);
  assert.deepEqual(Array.from(axis),["2026-12-21","2026-12-28","2027-01-04","2027-01-11"]);
  assert.equal(market.weekAxis([]).length,0);
  assert.match(frontend,/weeks = ValueMarket\.weekAxis\(trends\)/);
});

test("market CSV derives each change from earlier observations only", async () => {
  const marketDataSnapshot = {
    currency:"JPY", days:90, category:"奇怪需求", summary:{maturePosts:3},
    categories:[{category:"奇怪需求",posts:3}],
    trends:[100,150,120].map((median,i)=>({category:"奇怪需求",posts:3,week:"2026-04-"+[13,20,27][i],median}))
  };
  let result;
  const context = {
    marketDataSnapshot, ValueMarket:market, Blob, toast(){},
    URL:{createObjectURL(blob){result=blob; return "local";},revokeObjectURL(){}},
    document:{body:{appendChild(){}},createElement(){return {click(){},remove(){}}}}
  };
  const code = frontend.slice(frontend.indexOf("function exportMarketCsv()"), frontend.indexOf("async function loadMarketData()"));
  vm.runInNewContext(code + "\nexportMarketCsv();",context);
  const lines = (await result.text()).split("\r\n").slice(-3).map(line=>line.replaceAll('"','').split(','));
  assert.deepEqual(lines.map(row=>row[11]),["","50","-20"]);
  assert.deepEqual(lines.map(row=>row[12]),["样本不足","近期上行","近期回落"]);
  assert.deepEqual(lines.map(row=>row[13]),["","","40.54"]);
});

test("saved observation compares identical public scopes only and honors loss of sample eligibility", () => {
  const summary = {eligiblePosts:4,maturePosts:3,quotes:16,median:123};
  const data = {category:"技能服务",currency:"CNY",days:90,summary};
  const baseline = market.baseline({...summary,title:"private",owner_hash:"private"});
  assert.deepEqual({...baseline},summary);
  const presets = [{category:data.category,currency:data.currency,days:90,baseline,savedAt:1}];
  assert.match(market.observation(data,presets),/¥123/);
  for(const mismatch of [{category:null},{currency:"JPY"},{days:30}]) {
    assert.equal(market.observation({...data,...mismatch},presets),"");
  }
  const suppressed = market.observation({...data,summary:{...summary,maturePosts:2}},presets);
  assert.match(suppressed,/当前样本不足/);
  assert.doesNotMatch(suppressed,/¥123/);
  assert.equal(market.baseline({...summary,eligiblePosts:-1}),null);
  assert.equal(market.observation(data,[{...presets[0],baseline:null}]),"");
});
