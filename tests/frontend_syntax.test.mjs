import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

test("inline browser scripts parse without syntax errors", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)]
    .filter(match => !/\bsrc\s*=/.test(match[1]))
    .map(match => match[2]);
  assert.ok(scripts.length > 0, "expected at least one inline application script");
  for (const [index, source] of scripts.entries()) {
    assert.doesNotThrow(
      () => new vm.Script(source, { filename: "public/index.html:inline-script-" + index }),
      "inline script " + index + " should parse"
    );
  }
});

test("admin queue ignores stale responses when switching between reports and audit", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /let adminQueueRequestId = 0/);
  assert.match(html, /adminCurrentView = "reports"/);
  assert.match(html, /adminCurrentView = "audit"/);
  assert.match(html, /requestId !== adminQueueRequestId \|\| document\.querySelector\("#adminQueue"\) !== queue/);
  assert.match(html, /if \(adminCurrentView === "reports"\) await loadAdminReports\(\)/);
});


test("price statistics communicate sample maturity and avoid falsely claiming identity-verified independent bids", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("function priceInsight(post)");
  const end = html.indexOf("function card(post)", start);
  assert.ok(start >= 0 && end > start);
  const source = html.slice(start, end);
  assert.match(source, /votes < 10 \? "early" : votes < 20 \? "growing" : "larger"/);
  assert.match(source, /"初步样本"/);
  assert.match(source, /"样本有所增加"/);
  assert.match(source, /"较多样本"/);
  assert.match(source, /"份报价"/);
  assert.match(source, /不等于实名或身份核验/);
  assert.match(source, /"bids"/);
  assert.match(source, /not identity verification/);
  assert.doesNotMatch(source, /"份独立报价"|"independent bids"/);
});


test("bid submission prevents concurrent duplicate form submissions and uses accurate estimate wording", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("async function submitBid(event, id)");
  const end = html.indexOf("\nfunction shareText", start);
  assert.ok(start >= 0 && end > start);
  const submit = html.slice(start, end);
  assert.match(submit, /form\.dataset\.submitting === "true"/);
  assert.match(submit, /form\.dataset\.submitting = "true"/);
  assert.match(submit, /form\.dataset\.submitting = "false"/);
  const shareStart = end;
  const shareEnd = html.indexOf("\nasync function sharePost", shareStart);
  const share = html.slice(shareStart, shareEnd);
  assert.match(share, /已有 \$\{votes\} 份报价/);
  assert.doesNotMatch(share, /独立报价|independent estimates/);
});


test("all user-facing participation and share language avoids implying identity verification", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.doesNotMatch(html, /份独立报价|independent bids|independent estimate/i);
  assert.doesNotMatch(worker, /提交独立估价|Submit an independent estimate/i);
  assert.match(html, /再有 \$\{remaining\} 份报价/);
  assert.match(worker, /提交估价/);
});


test("admin moderation serializes all actions for the same report", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("async function moderateReport(button)");
  const end = html.indexOf("\nfunction render(page", start);
  assert.ok(start >= 0 && end > start);
  const source = html.slice(start, end);
  assert.match(source, /adminModeratingReports\.has\(reportId\)/);
  assert.match(source, /adminModeratingReports\.add\(reportId\)/);
  assert.match(source, /item\.dataset\.reportId === reportId/);
  assert.match(source, /for \(const item of relatedButtons\) item\.disabled = true/);
  assert.match(source, /finally \{/);
  assert.match(source, /adminModeratingReports\.delete\(reportId\)/);
  assert.match(source, /item\.isConnected/);
});


test("detail page includes a threaded discussion UI with guarded submission and retry", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.match(html, /id="discussionTitle"/);
  assert.match(html, /id="commentForm"/);
  assert.match(html, /data-reply-comment/);
  assert.match(html, /async function renderComments\(postId, cursor = null\)/);
  assert.match(html, /async function submitComment\(event, postId\)/);
  assert.match(html, /form\.dataset\.submitting === "true"/);
  assert.match(html, /create_comment/);
  assert.match(html, /data-load-older-comments/);
  assert.ok(html.includes('const query = cursor ? "?before=" + encodeURIComponent(cursor)'));
  assert.ok(html.includes('"?focus=" + encodeURIComponent(targetCommentId)'));
  assert.ok(html.includes('/comments${query}'));
  assert.match(worker, /LIMIT 50 OFFSET/);
  assert.match(html, /讨论暂时无法加载/);
});

test("discussion pagination deduplicates pages, prevents concurrent loads, and preserves older comments on retry", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("const commentPages = new Map();");
  const end = html.indexOf("\nasync function submitComment", start);
  assert.ok(start >= 0 && end > start);
  const source = html.slice(start, end);
  assert.match(source, /const commentLoading = new Set\(\)/);
  assert.match(source, /commentLoading\.has\(postId\)/);
  assert.match(source, /new Set\(previous\.map\(item => item\.id\)\)/);
  assert.match(source, /incoming\.filter\(item => !known\.has\(item\.id\)\)/);
  assert.match(source, /cursor && list\.querySelector\("\[data-load-older-comments\]"\)/);
  assert.match(source, /retry\.textContent = "加载失败，点击重试"/);
  assert.match(source, /finally \{/);
  assert.match(source, /commentLoading\.delete\(postId\)/);
});


test("older parent threads do not cause paginated replies to disappear", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("async function renderComments(postId, cursor = null)");
  const end = html.indexOf("\nasync function submitComment", start);
  assert.ok(start >= 0 && end > start);
  const source = html.slice(start, end);
  assert.match(source, /const rootIds = new Set\(roots\.map\(item => item\.id\)\)/);
  assert.match(source, /const orphanReplies = comments\.filter\(item => item\.parentId && !rootIds\.has\(item\.parentId\)\)/);
  assert.match(source, /以下回复的原讨论在更早的页面中/);
  assert.match(source, /threadMarkup \+ orphanMarkup/);
});


test("personal space keeps authoritative saved state and validated bounded recent history", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /const SAVED_POSTS_KEY = "value_saved_posts_v1"/);
  assert.match(html, /const RECENT_POSTS_KEY = "value_recent_posts_v1"/);
  assert.match(html, /const MAX_LOCAL_POSTS = 30/);
  assert.match(html, /function readLocalPostIds\(key\)/);
  assert.match(html, /catch \{\s*return \[\];\s*\}/);
  assert.match(html, /function writeLocalPostIds\(key, ids\)/);
  assert.match(html, /\.slice\(0, MAX_LOCAL_POSTS\)/);
  assert.match(html, /function toggleSavedPost\(id\)/);
  assert.match(html, /function recordRecentPost\(id\)/);
  assert.match(html, /async function resolveLocalPosts\(ids\)/);
  assert.match(html, /Promise\.allSettled\(ids\.map/);
  const savedLoader=html.slice(html.indexOf("async function loadSavedState()"),html.indexOf("function recentPostIds()"));
  assert.match(savedLoader,/writeLocalPostIds\(SAVED_POSTS_KEY, remote.savedIds/);
  assert.doesNotMatch(savedLoader,/method:"POST"/,"a stale local cache must never resurrect removed bookmarks");
  assert.match(html, /async function renderSpace\(\)/);
  assert.match(html, /id="saved-posts"/);
  assert.match(html, /id="creator-feed-list"/);
  assert.match(html, /api\("\/api\/me\/feed/);
  assert.match(html, /关注动态/);
  assert.match(html, /id="recent-posts"/);
  assert.match(html, /id="clear-recent"/);
  assert.match(html, /data-toggle-save=/);
  assert.match(html, /recordRecentPost\(id\)/);
  assert.match(html, /"space"\) return renderSpace\(\)/);
  assert.match(html, /"admin", "space", "estimates", "discussions", "subscriptions"\]/);
  assert.match(html, /data-page="space" data-go="space"/);
  assert.match(html, /nav:\["看选择","搜索估价帖","话题场","游乐场","排行榜","市场行情","横向对比","＋ 发布","我的","我的估价","我的讨论","搜索订阅","我来贡献","估价工作台"\]/);
  assert.match(html, /nav:\["Explore choices","Search listings","Topics","Play","Rankings","Market","Compare",/);
  assert.match(html, /收藏与关注保存在云端/);
  assert.match(html, /最近浏览记录仅存于当前浏览器/);
});


test("market intelligence dashboard is wired to a public privacy-filtered API", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.match(html, /data-page="market" data-go="market"/);
  assert.match(html, /nav:\["看选择","搜索估价帖","话题场","游乐场","排行榜","市场行情","横向对比","＋ 发布","我的","我的估价","我的讨论","搜索订阅","我来贡献","估价工作台"\]/);
  assert.match(html, /nav:\["Explore choices","Search listings","Topics","Play","Rankings","Market","Compare",/);
  assert.match(html, /data-page="compare" data-go="compare"><span class="nav-label">横向对比<\/span><span class="nav-unread"/);
  assert.match(html, /"rank", "market", "compare", "publish"/);
  assert.match(html, /function renderMarket/);
  assert.match(html, /function loadMarketData/);
  assert.match(html, /市场价格趋势/);
  assert.match(html, /分类市场概览/);
  assert.match(html, /商品等权计算/);
  assert.match(worker, /\/api\/market\/overview/);
  assert.match(worker, /market-category-v1/);
  assert.match(worker, /market-summary-v1/);
  assert.match(worker, /market-trends-v1/);
  assert.match(worker, /HAVING COUNT\(\*\) >= 5/);
  assert.match(worker, /HAVING COUNT\(\*\) >= 3/);
  assert.ok(html.includes("function exportMarketJson()"));
  assert.ok(html.includes("function shareMarketView()"));
  assert.ok(html.includes("function syncMarketUrl(currency, days, category)"));
  assert.ok(html.includes("function readMarketPresets()"));
  assert.ok(html.includes("function saveMarketPreset()"));
  assert.ok(html.includes("function applyMarketPreset(index)"));
  assert.ok(html.includes("function deleteMarketPreset(index)"));
  assert.match(html, /MARKET_PRESET_LIMIT = 8/);
  assert.match(html, /id="save-market-preset"/);
  assert.match(html, /id="marketSavedViews"/);
  assert.match(html, /addEventListener\("click", saveMarketPreset\)/);
  assert.match(html, /renderMarketPresets\(\);/);
  assert.match(html, /applyMarketPreset\(use\.dataset\.marketPresetUse\)/);
  assert.match(html, /deleteMarketPreset\(remove\.dataset\.marketPresetDelete\)/);
  assert.match(html, /data-market-preset-use/);
  assert.match(html, /data-market-preset-delete/);
  assert.match(html, /localStorage\.setItem\(MARKET_PRESETS_KEY/);

  assert.match(html, /market_currency/);
  assert.match(html, /market_days/);
  assert.match(html, /market_category/);
  assert.match(html, /id="export-market-json"/);
  assert.match(html, /id="share-market-view"/);
  assert.match(html, /minimumQuotesPerPost: 5/);
  assert.match(html, /不含帖子作者、报价者身份、个人报价明细/);
});
test("detail page exposes a privacy-thresholded historical trend and local comparison workflow", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.match(worker, /valuation-history-v1/);
  assert.match(worker, /HAVING COUNT\(\*\) >= \?/);
  assert.match(worker, /valuation-compare-v1/);
  assert.match(worker, /COMPARE_CURRENCY_MISMATCH/);
  assert.match(html, /function valuationHistoryMarkup\(data, currency, postId\)/);
  assert.match(html, /value_compare_posts_v1/);
  assert.match(html, /data-add-compare/);
  assert.match(html, /data-run-compare/);
  assert.match(html, /商品横向对比|Side-by-side comparison/);
  assert.match(html, /对比清单只保存在当前设备/);
});
test("detail page exposes a privacy-thresholded historical trend and local comparison workflow", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.match(worker, /valuation-history-v1/);
  assert.match(worker, /HAVING COUNT\(\*\) >= \?/);
  assert.match(worker, /valuation-compare-v1/);
  assert.match(worker, /COMPARE_CURRENCY_MISMATCH/);
  assert.match(html, /function valuationHistoryMarkup\(data, currency, postId\)/);
  assert.match(html, /value_compare_posts_v1/);
  assert.match(html, /data-add-compare/);
  assert.match(html, /data-run-compare/);
  assert.match(html, /商品横向对比|Side-by-side comparison/);
  assert.match(html, /对比清单只保存在当前设备/);
});
test("deep valuation report communicates robust statistics without claiming verified appraisal", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("function valuationReportMarkup(report)");
  const end = html.indexOf("\nfunction card(post)", start);
  assert.ok(start >= 0 && end > start);
  const render = new Function("money", "MIN_REVEAL_VOTES", "esc", html.slice(start, end) + "; return valuationReportMarkup;")(
    (value, currency) => `${currency} ${value}`, 5, value => String(value)
  );
  const markup = render({
    revealed:true, votes:24, currency:"CNY",
    median:150, trimmedMean:155, q1:130, q3:180,
    minimum:80, maximum:900, outlierCount:2, spreadRatio:0.33,
    peerCount:2, peerMedian:160,
    comparables:[{id:"peer-a",title:"同类商品 A",median:150},{id:"peer-b",title:"同类商品 B",median:170}]
  });
  assert.match(markup, /深度估价报告/);
  assert.match(markup, /稳健估价中枢/);
  assert.match(markup, /截尾均值/);
  assert.match(markup, /群体中位数/);
  assert.match(markup, /中间 50% 报价/);
  assert.match(markup, /极端报价提示/);
  assert.match(markup, /同类样本中位数/);
  assert.match(markup, /同类商品 A/);
  assert.match(markup, /CNY 160/);
  assert.match(markup, /2 \/ 24/);
  assert.match(markup, /不是置信区间、专业鉴定或真实成交价保证/);
  assert.match(markup, /报价来自主动参与的用户，并非随机抽样/);
  assert.match(markup, /样本量增加不代表结果必然具有整体市场代表性/);
  assert.match(markup, /统计信号有限/);
  assert.doesNotMatch(markup, /visitorIds|value_voter|个人报价明细/);

  const locked = render({revealed:false,votes:4});
  assert.equal(locked, "");
  const inconsistent = render({
    revealed:true,votes:8,currency:"CNY",
    median:100,trimmedMean:100,q1:120,q3:150,
    minimum:80,maximum:200,outlierCount:0
  });
  assert.equal(inconsistent, "");
});


test("creator workspace uses anonymous device ownership and privacy-gated aggregates", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  const migration = await readFile(new URL("../migrations/0016_creator_ownership.sql", import.meta.url), "utf8");
  assert.match(worker, /\/api\/me\/posts/);
  assert.match(worker, /creator-workspace-posts-v1/);
  assert.match(worker, /owner_hash/);
  assert.match(worker, /setOwnerCookie/);
  assert.match(worker, /recovery: "optional_recovery_key"/);
  assert.match(worker, /CASE WHEN COALESCE\(s\.votes, 0\) >= 5 THEN s\.median_minor ELSE NULL END/);
  assert.match(html, /创作者中心/);
  assert.match(html, /creator-views/);
  assert.match(html, /creator-estimates/);
  assert.match(html, /本设备发布记录/);
  assert.match(html, /id="identity-center"/);
  assert.match(html, /ValueIdentity\?\.mount/);
  assert.match(worker, /\/api\/me\/recovery-code/);
  assert.match(worker, /\/api\/me\/recover/);
  assert.match(migration, /owner_hash TEXT/);
  assert.match(migration, /idx_posts_owner_created/);
});


test("creator workspace exposes pause and reopen management actions", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.match(html, /data-creator-status/);
  assert.match(html, /暂停展示/);
  assert.match(html, /重新公开/);
  assert.match(html, /\/api\/me\/posts\//);
  assert.match(worker, /creator-post-status/);
  assert.match(worker, /POST_NOT_FOUND_OR_NOT_MANAGEABLE/);
  assert.match(worker, /owner_hash = \?/);
});


test("discussion comments expose reversible helpful reactions with accessible state", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.match(html, /data-comment-reaction=/);
  assert.match(html, /aria-pressed=/);
  assert.match(html, /已觉得有帮助/);
  assert.match(html, /api\/comments\/\$\{encodeURIComponent\(commentId\)\}\/reaction/);
  assert.match(worker, /comment-reaction/);
  assert.match(worker, /comment_reactions/);
  assert.match(worker, /reacted_by_me/);
});

test("creator workspace supports searchable status filters and visible-only bulk selection", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /id="creator-search"/);
  assert.match(html, /id="creator-status-filter"/);
  assert.match(html, /data-creator-card/);
  assert.match(html, /data-search=/);
  assert.match(html, /applyCreatorFilters/);
  assert.match(html, /全选筛选结果/);
  assert.match(html, /creator-filter-count/);
  assert.ok(html.includes("creator.items.length} / ${creator.totalCount}"));
  assert.match(html, /!input.closest\("\[data-creator-card\]"\)\?\.hidden/);
});


test("creator workspace sorts filtered posts by recent activity, views, and estimates", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /id="creator-sort"/);
  assert.match(html, /value="views">浏览最多/);
  assert.match(html, /value="votes">估价最多/);
  assert.match(html, /data-views=/);
  assert.match(html, /data-votes=/);
  assert.match(html, /cards\.sort\(/);
  assert.match(html, /grid\.append\(card\)/);
});


test("creator workspace labels paused posts correctly and explains empty filter results", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /item\.status === "closed" \? "已暂停"/);
  assert.match(html, /item\.status === "hidden" \? "平台隐藏"/);
  assert.match(html, /data-creator-no-results/);
  assert.match(html, /本设备发布记录/);
  assert.match(html, /creator\.hasMore/);
  assert.match(html, /data-creator-load-more/);
});


test("shared responsive styles keep creator bulk controls usable on narrow screens", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /\.creator-bulk-toolbar\s*\{/);
  assert.match(html, /@media\(max-width:760px\)\s*\{[\s\S]*?\.creator-bulk-toolbar/);
  assert.match(html, /@media\(max-width:380px\)/);
  assert.match(html, /button:focus-visible/);
});

test("comment reporting uses an inline accessible form instead of blocking prompts", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /data-comment-report-form/);
  assert.match(html, /data-cancel-comment-report/);
  assert.match(html, /addEventListener\("submit", async event => \{/);
  assert.match(html, /name="reason"/);
  assert.match(html, /maxlength="300"/);
  assert.doesNotMatch(html, /prompt\("请选择举报原因/);
  assert.match(html, /form\.dataset\.submitting = "true"/);
});

test("admin interface exposes a separate comment moderation queue", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /showAdminCommentReports/);
  assert.match(html, /api\/admin\/comment-reports/);
  assert.match(html, /data-comment-admin-action/);
  assert.match(html, /moderateCommentReport/);
  assert.match(html, /不会隐藏整篇帖子/);
});

test("valuation report explains the current price position against mature peer medians", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("function valuationReportMarkup(report)");
  const end = html.indexOf("\nfunction card(post)", start);
  assert.ok(start >= 0 && end > start);
  const source = html.slice(start, end);
  assert.match(source, /const peerGap = Number\.isFinite\(peerMedian\)/);
  assert.match(source, /低于同类中位数/);
  assert.match(source, /高于同类中位数/);
  assert.match(source, /与同类中位数接近/);
  assert.match(source, /不代表真实成交价/);
  assert.match(source, /peerInsightMarkup/);
});


test("frontend API serializes object request bodies as JSON", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /body = JSON\.stringify\(body\)/);
  assert.match(html, /body instanceof FormData/);
});
