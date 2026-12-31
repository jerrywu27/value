import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
const marketTools = await readFile(new URL("../public/market-tools.js", import.meta.url), "utf8");
const workerSource = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];

test("inline frontend JavaScript parses without syntax errors", () => {
  assert.ok(scripts.length > 0, "expected at least one inline application script");
  for (const [index, match] of scripts.entries()) {
    assert.doesNotThrow(() => new vm.Script(match[1], { filename: "public/index.html:inline-script-" + index }));
  }
});

test("creator gallery cleanup uses the owner-safe media deletion endpoint", () => {
  assert.match(html, /async function deleteUnusedGalleryMedia\(keys\)/);
  assert.match(html, /await api\("\/api\/media\/" \+ key, \{ method: "DELETE" \}\)/);
  assert.match(html, /panel\.dataset\.galleryUploaded/);
  assert.match(html, /仍被其他内容引用而保留/);
});

test("creator media library is mounted and supports refresh, pagination, and safe cleanup", () => {
  assert.match(html, /id="creator-media-library"/);
  assert.match(html, /id="creator-media-items"/);
  assert.match(html, /id="creator-media-refresh"/);
  assert.match(html, /id="creator-media-more"/);
  assert.match(html, /api\("\/api\/me\/media\?"/);
  assert.match(html, /data-media-delete/);
});

test("creator media library exposes a copyable public media URL", () => {
  assert.match(html, /data-media-copy=/);
  assert.match(html, /navigator\.clipboard\.writeText\(url\)/);
});

test("creator gallery can reuse owner-scoped media library assets", () => {
  assert.match(html, /data-gallery-library-open/);
  assert.match(html, /data-gallery-library-add/);
  assert.match(html, /data-gallery-library-more/);
  assert.match(html, /loadGalleryMediaPicker/);
  assert.match(html, /api\("\/api\/me\/media\?"/);
  assert.match(html, /每条内容最多 6 张图片/);
});

test("creator media bulk deletion respects per-request and hourly limits without cascading rate-limit failures", () => {
  assert.match(html, /creator-media-select-page/);
  assert.match(html, /data-media-select/);
  assert.match(html, /creator-media-delete-selected/);
  assert.match(html, /const batch = items\.slice\(0, 20\)/);
  assert.match(html, /每小时最多删除 20 张/);
  assert.match(html, /error\.status === 429/);
  assert.match(html, /rateLimited = true; break/);
  assert.match(html, /剩余图片仍保留选择，请稍后重试/);
  assert.match(html, /updateCreatorMediaBulkControls/);
  assert.match(html, /error\.status === 409/);
});


test("market dashboard derives bounded category momentum and volatility from mature weekly buckets", () => {
  assert.match(html, /const categorySignals = categories\.map/);
  assert.match(marketTools, /const change = latest !== null && previous !== null/);
  assert.match(marketTools, /const spread = values\.length >= 3/);
  assert.match(html, /item\.weekIndex !== segment\[segment\.length - 1\]\.weekIndex \+ 1/);
  assert.match(html, /const polylines = segments\.filter\(group => group\.length >= 2\)/);
  assert.match(html, /<title>市场价格趋势<\/title>/);
  assert.match(html, /<desc>每个数据点代表一个达到公开样本门槛的周度中位数/);
  assert.match(html, /<title>\$\{esc\(item\.week\)\} · \$\{scale\(item\.median\)\}<\/title>/);
  assert.match(html, /分类趋势信号/);
  assert.match(html, /样本不足时不推断方向或波动等级/);
});

test("valuation report compares an item with a time-bounded category market benchmark", () => {
  assert.match(html, /marketContext/);
  assert.match(html, /近 90 天同类市场位置/);
  assert.match(html, /至少需要 3 件其他创作者/);
  assert.match(html, /不代表成交价/);
});

test("valuation report explains voluntary sampling and avoids overstating signal quality", () => {
  assert.ok(html.includes('const maturity = votes < 10 ? "初步样本" : votes < 30 ? "样本积累中" : "样本量较多";'));
  assert.ok(html.includes('const signalLabel = signal?.level === "strong" ? "统计信号较一致"'));
  assert.ok(html.includes("报价来自主动参与的用户，并非随机抽样"));
  assert.ok(html.includes("样本量增加不代表结果必然具有整体市场代表性"));
  assert.ok(html.includes("不是置信区间、专业鉴定或真实成交价保证"));
  assert.ok(html.includes('"样本说明：报价来自主动参与的用户，并非随机抽样'));
  assert.ok(html.includes('"统计信号较一致":"Statistical signals are consistent"'));
});

test("creator notification pagination clears its stale retry message after recovery", () => {
  const loader = html.slice(html.indexOf("async function loadCreatorNotifications"), html.indexOf("const CREATOR_REPLY_TEMPLATES_KEY"));
  assert.match(loader, /panel\.querySelector\("\[data-retry-notifications-more\]"\)\?\.closest\("\.space-empty"\)\?\.remove\(\);\s*if \(markup\) panel\.insertAdjacentHTML\("beforeend", markup\)/);
});

test("opening an unread creator notification immediately synchronizes the global unread badge", () => {
  const handler = html.slice(html.indexOf('const openNotification = event.target.closest("[data-notification-open]")'), html.indexOf('const markUnread = event.target.closest("[data-notification-unread-one]")'));
  assert.match(handler, /const result = await api\([^;]+\/read"[^;]+/);
  assert.match(handler, /applyGlobalNotificationCount\(result\.unreadCount\)/);
  assert.match(handler, /globalNotificationCountCheckedAt = Date\.now\(\)/);
  assert.doesNotMatch(handler, /refreshGlobalNotificationCount\(\)/);
});

test("homepage presents the valuation journey, category discovery, and transparent community signals", () => {
  const start = html.indexOf("function homeEntryMarkup(en)");
  const end = html.indexOf("function filterDiscoverPosts", start);
  const home = html.slice(start, end);
  assert.match(home, /它到底值多少/);
  assert.match(home, /data-entry-estimate/);
  assert.match(home, /data-go="practice"/);
  assert.match(home, /独立估价/);
  assert.match(home, /达到至少 5 人/);
  assert.match(home, /data-home-category=/);
  assert.match(home, /当前展示内容/);
  assert.match(home, /不代表全站历史总量/);
  assert.match(home, /communityBoard\(app.querySelector\("#home-pick"\),"waiting"\)/);
  assert.match(html.slice(html.indexOf("function communityBoard("), start), /data-open-post=/);
  assert.match(html, /homeCategoryButton = event\.target\.closest\("\[data-home-category\]"\)/);
  assert.match(html, /\.category-entry-grid/);
  assert.match(html, /\.home-steps/);
});

test("publish workflow autosaves and restores safe text-only drafts with progress feedback", () => {
  assert.match(html, /const PUBLISH_DRAFT_KEY = "value_publish_draft_v1"/);
  assert.match(html, /function readPublishDraft\(\)/);
  assert.match(html, /function savePublishDraft\(draft\)/);
  assert.match(html, /function clearPublishDraft\(\)/);
  assert.match(html, /id="publishDraftStatus"/);
  assert.match(html, /id="publishProgressBar"/);
  assert.match(html, /id="publishProgressText"/);
  assert.match(html, /id="publishDraftClear"/);
  assert.match(html, /已恢复上次草稿 · 不含图片/);
  assert.match(html, /input\.addEventListener\("input", persistPublishDraft\)/);
  assert.match(html, /input\.addEventListener\("change", persistPublishDraft\)/);
  assert.match(html, /clearPublishDraft\(\);/);
  assert.match(html, /toast\("发布草稿已清空"\)/);
  assert.match(html, /homeLoaded=false; \/\/ The real write is authoritative/);
  assert.doesNotMatch(html.slice(html.indexOf("function savePublishDraft"), html.indexOf("function clearPublishDraft")), /imageKeys|turnstileToken/);
});

test("creator notifications expose accessible retry actions for initial and paginated failures", () => {
  assert.match(html, /data-retry-creator-notifications/);
  assert.match(html, /data-retry-notifications-more/);
  assert.match(html, /role="status" aria-live="polite">通知暂时无法读取/);
  assert.match(html, /role="status" aria-live="polite">更多通知加载失败/);
  assert.match(html, /currentPage === "space" && panel\.isConnected/);
  assert.match(html, /loadCreatorNotifications\(true\); return/);
  assert.match(html, /loadCreatorNotifications\(false\); return/);
});

test("creator analytics CSV neutralizes spreadsheet formulas and preserves CSV escaping", () => {
  const match = html.match(/function creatorAnalyticsCsvCell\(value\) \{[\s\S]*?\n\}/);
  assert.ok(match, "expected a dedicated CSV cell encoder");
  const encode = vm.runInNewContext("(" + match[0] + ")");
  assert.equal(encode("=HYPERLINK(\"https://evil.example\")"), "\"'=HYPERLINK(\"\"https://evil.example\"\")\"");
  assert.equal(encode("  +1+1"), "\"'  +1+1\"");
  assert.equal(encode("\t@SUM(1,2)"), "\"'\t@SUM(1,2)\"");
  assert.equal(encode("-10"), "\"'-10\"");
  assert.equal(encode("safe, \"quoted\" text"), "\"safe, \"\"quoted\"\" text\"");
  assert.equal(encode(null), "\"\"");
  assert.match(html, /row\.map\(creatorAnalyticsCsvCell\)/);
});

test("creator analytics turns category and funnel evidence into bounded growth experiments", () => {
  assert.match(html, /const reliableCategories =/);
  assert.match(html, /Number\(item\.posts \|\| 0\) >= 2/);
  assert.match(html, /至少 2 件内容、40 次内容触达、6 份估价/);
  assert.match(html, /estimatesPer100ViewsChangePercent != null && comparison\.estimatesPer100ViewsChangePercent <= -20/);
  assert.match(html, /排查互动效率下降/);
  assert.match(html, /复用高效互动结构/);
  assert.match(html, /下一步增长实验/);
  assert.match(html, /不代表因果结论或增长保证/);
  assert.match(html, /一次只改一类信息/);
  assert.match(html, /增长实验建议/);
  assert.match(html, /buildCreatorGrowthExperiments\(analytics\)/);
});

test("stale creator analytics failures cannot overwrite the latest request", () => {
  const start = html.indexOf("async function loadCreatorAnalytics(");
  const end = html.indexOf("\nfunction creatorCardMarkup", start);
  assert.ok(start >= 0 && end > start, "expected creator analytics loader");
  const loader = html.slice(start, end);
  assert.ok(loader.includes("if (requestId !== creatorAnalyticsRequest) return;"));
  const catchIndex = loader.indexOf("catch (error)");
  const staleGuardIndex = loader.indexOf("if (requestId !== creatorAnalyticsRequest) return;", catchIndex);
  assert.ok(catchIndex >= 0 && staleGuardIndex > catchIndex, "expected stale-request guard inside catch");
});

test("creator growth comparisons suppress tiny samples and describe meaningful declines clearly", () => {
  const start = html.indexOf("function buildCreatorGrowthExperiments(analytics) {");
  const end = html.indexOf("\nfunction creatorAnalyticsCsvCell", start);
  assert.ok(start >= 0 && end > start, "expected growth experiment helper");
  const helper = html.slice(start, end);
  const build = vm.runInNewContext("(" + helper + ")");
  const noisy = build({
    comparison: {
      currentViews: 5, previousViews: 4, currentEstimates: 0, previousEstimates: 1,
      viewsChangePercent: 25, estimatesChangePercent: -100,
      estimatesPer100ViewsChangePercent: -100
    }
  });
  assert.equal(noisy.length, 1);
  assert.match(noisy[0].evidence, /数据尚不足/);
  const meaningful = build({
    comparison: {
      currentViews: 50, previousViews: 100, currentEstimates: 4, previousEstimates: 10,
      viewsChangePercent: -50, estimatesChangePercent: -60,
      estimatesPer100ViewsChangePercent: -20
    }
  });
  assert.ok(meaningful.some(item => item.evidence.includes("内容触达量较上一周期下降 50%")));
  assert.ok(meaningful.some(item => item.evidence.includes("每百次内容触达估价较上一周期下降 20%")));
  assert.ok(html.includes("Number(comparison.currentViews || 0) >= 20 && Number(comparison.previousViews || 0) >= 20"));
  assert.ok(html.includes("Number(comparison.previousEstimates || 0) >= 3"));
});

test("creator comment management supports safe page selection and bounded bulk moderation", () => {
  assert.match(html, /creator-comments-select-page/);
  assert.match(html, /creator-comments-bulk-hide/);
  assert.match(html, /creator-comments-bulk-restore/);
  assert.match(html, /data-creator-comment-select/);
  assert.match(html, /\.slice\(0, 10\)/);
  assert.match(html, /updateCreatorCommentBulkControls/);
  assert.match(html, /COMMENT_STATE_CONFLICT|error\.status === 409/);
});


test("creator comment bulk selection enforces the ten-item batch limit before submission", () => {
  assert.match(html, /checked\.length > 10/);
  assert.match(html, /每次最多选择 10 条评论/);
  assert.match(html, /已选 " \+ selected\.length \+ " \/ 10 条/);
  assert.match(html, /inputs\.forEach\(\(input, index\) => \{ input\.checked = index < 10; \}\)/);
  assert.match(html, /已选择当前页前 10 条/);
  assert.match(html, /selectPage\.disabled = total === 0/);
});

test("valuation history offers selectable date ranges and aggregation granularity", () => {
  assert.match(html, /data-history-days/);
  assert.match(html, /data-history-granularity/);
  assert.match(html, /valuation-history/);
  assert.match(html, /averageVotes/);
  assert.match(html, /data\.item\.bucket|point\.item\.bucket/);
});


test("discovery exposes a shareable seven-day trending sort", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /value="trending">近 7 天热度/);
  assert.match(html, /"newest","near-reveal","for-you","trending","views"/);
  assert.match(html, /sort:sort\.value/);
});


test("trending discovery cards explain recent activity signals", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /const trend = post\.trend/);
  assert.match(html, /value="for-you"/);
  assert.match(html, /basis === "followed-category"/);
  assert.match(html, /近 7 天：/);
  assert.match(html, /新报价/);
  assert.match(html, /条讨论/);
});


test("creator feed uses cursor pagination and interleaves followed creators", () => {
  assert.match(html, /let creatorFeedCursor=null/);
  assert.match(html, /function diversifyCreatorFeed\(posts\)/);
  assert.match(html, /const posts=diversifyCreatorFeed\(result\.posts\|\|\[\]\)/);
  assert.match(html, /api\("\/api\/me\/feed"\+query\)/);
  assert.match(html, /creatorFeedCursor=result\.nextCursor\|\|null/);
});


test("discovery cards link public creators and offer follow actions only when eligible", () => {
  assert.match(html, /const creatorHtml = creator/);
  assert.match(html, /data-follow-creator=/);
  assert.match(html, /creator\.canFollow && !creator\.isOwn/);
  assert.match(html, /creator\.isFollowing \? "true" : "false"/);
});


test("public comment threads render official creator replies and creator inbox can publish them", () => {
  assert.match(html, /creator-comment-reply/);
  assert.match(html, /data-creator-comment-reply/);
  assert.match(html, /data-save-creator-comment-reply/);
  assert.match(html, /\/reply/);
  assert.match(html, /作者公开回复/);
});


test("creator workspace includes private notification inbox with refresh and mark-all-read actions", () => {
  assert.match(html, /id="creator-notifications"/);
  assert.match(html, /id="creator-notifications-list"/);
  assert.match(html, /id="creator-notifications-unread"/);
  assert.match(html, /api\/me\/notifications\/read-all/);
  assert.match(html, /loadCreatorNotifications\(true\)/);
  assert.match(html, /收到新评论/);
  assert.match(html, /新增主页关注/);
});

test("public creator pages support content search, category filtering, and share links", () => {
  assert.match(html, /id="public-creator-search"/);
  assert.match(html, /id="public-creator-category"/);
  assert.match(html, /public-creator-no-results/);
  assert.match(html, /data-share-public-creator/);
  assert.match(html, /navigator\.share/);
  assert.match(html, /loading="lazy" decoding="async"/);
});
test("public creator profile exposes a guarded accessible retry when initial loading fails", () => {
  assert.ok(html.includes('if(currentPage!=="creator"||!content?.isConnected)return;'));
  assert.ok(html.includes("data-retry-public-creator"));
  assert.ok(html.includes("重试加载主页"));
  assert.ok(html.includes('renderPublicCreator(publicId)'));
});

test("creator profile save reports accessible progress and guards stale submissions", () => {
  assert.match(html, /let creatorProfileSaveRequestId=0/);
  assert.match(html, /正在保存主页设置/);
  assert.match(html, /button\.setAttribute\("aria-busy","true"\)/);
  assert.match(html, /requestId!==creatorProfileSaveRequestId\|\|currentPage!=="space"\|\|!el\.isConnected/);
  assert.match(html, /requestId===creatorProfileSaveRequestId&&currentPage==="space"&&el\.isConnected/);
  assert.match(html, /保存失败，请检查网络后重试/);
});

test("creator profile editor exposes an accessible retry and ignores stale requests", () => {
  assert.match(html, /let creatorProfileRequestId=0/);
  assert.match(html, /requestId!==creatorProfileRequestId\|\|currentPage!=="space"\|\|!panel\.isConnected/);
  assert.match(html, /data-retry-creator-profile/);
  assert.match(html, /主页设置暂时不可用，请检查网络后重试/);
  assert.match(html, /event\.target\.closest\("\[data-retry-creator-profile\]"\)\)loadCreatorProfile\(\)/);
  assert.match(html, /requestId===creatorProfileRequestId&&currentPage==="space"&&panel\.isConnected/);
});

test("creator following list exposes an accessible retry action after request failure", () => {
  assert.match(html, /data-retry-creator-following/);
  assert.match(html, /关注列表暂时不可用，请检查网络后重试/);
  assert.match(html, /if\(event\.target\.closest\("\[data-retry-creator-following\]"\)\)loadCreatorFollowing\(\)/);
  assert.match(html, /requestId===creatorFollowingRequestId&&currentPage==="space"&&panel\.isConnected/);
});

test("creator following management supports search and direct unfollow", () => {
  assert.match(html, /creator-following-search/);
  assert.match(html, /creator-following-cards/);
  assert.match(html, /data-follow-creator=.*已关注/);
  assert.match(html, /loadCreatorFollowing\(\),[\s\S]*loadCreatorFeed\(true\)/);
});

test("creator notification inbox paginates without replacing earlier notifications", () => {
  assert.match(html, /id="creator-notifications-more"/);
  assert.match(html, /creatorNotificationsHasMore/);
  assert.match(html, /loadCreatorNotifications\(false\)/);
  assert.match(html, /panel\.insertAdjacentHTML\("beforeend", markup\)/);
  assert.match(html, /data-notification-type/);
  assert.match(html, /value="new_reveal">估价已揭晓/);
  assert.match(html, /群体估价已揭晓/);
  assert.match(html, /more\.hidden = !creatorNotificationsHasMore/);
});

test("following feed supports searchable, category-based filtering across loaded pages", () => {
  assert.match(html, /id="creator-feed-search"/);
  assert.match(html, /id="creator-feed-category"/);
  assert.match(html, /data-feed-search=/);
  assert.match(html, /data-feed-category=/);
  assert.match(html, /function applyCreatorFeedFilters\(\)/);
  assert.match(html, /筛选仅作用于已加载动态/);
});

test("opening a creator notification marks it read before navigating to its post", () => {
  assert.match(html, /data-notification-open=/);
  assert.match(html, /data-notification-unread=/);
  assert.match(html, /openNotification\.dataset\.notificationUnread === "true"/);
  assert.match(html, /encodeURIComponent\(openNotification\.dataset\.notificationOpen\) \+ "\/read"/);
});

test("creator inbox lets users mark one notification read without exposing other creators", () => {
  assert.match(html, /data-notification-read-one=/);
  assert.match(html, /\/api\/me\/notifications\/.*\/read/);
  assert.match(html, /这条通知已标为已读/);
});


test("creator notification inbox offers server-side all, unread, and read filters", () => {
  assert.match(html, /id="creator-notifications-status"/);
  assert.match(html, /value="unread">仅未读/);
  assert.match(html, /value="read">仅已读/);
  assert.match(html, /notificationStatus/);
});


test("public creator pages provide progressive loading for large portfolios", () => {
 assert.match(html, /public-creator-more/);
 assert.match(html, /cursor=/);
 assert.match(html, /已加载 /);
});

test("creator analytics daily view and estimate queries bind their recursive date windows before owner hash", () => {
  const views = workerSource.match(/\/\* creator-analytics-daily-views-v1 \*\/([\s\S]*?)\.all\(\)/)?.[1] || "";
  const estimates = workerSource.match(/\/\* creator-analytics-daily-bids-v1 \*\/([\s\S]*?)\.all\(\)/)?.[1] || "";
  assert.match(views, /\.bind\(windowDays, windowDays, ownerHash\)/);
  assert.match(estimates, /\.bind\(windowDays, windowDays, ownerHash\)/);
});

test("creator workspace supports bulk restore of deleted content without auto-publishing", () => {
  assert.match(html, /data-creator-bulk="restore">批量恢复/);
  assert.match(html, /\["active", "closed", "deleted"\]\.includes\(item\.status\)/);
  assert.match(html, /restore:"恢复到暂停状态"/);
  assert.match(html, /恢复后统一进入暂停状态，不会自动公开/);
});

test("comparison report visualizes comparable price ranges on one validated scale", () => {
  assert.match(html, /compare-visual-list/);
  assert.match(html, /compare-full-range/);
  assert.match(html, /compare-middle-range/);
  assert.match(html, /compare-median-marker/);
  assert.match(html, /INVALID_COMPARE_STATISTICS/);
  assert.match(html, /同一刻度/);
  assert.match(html, /<th>.*Mean|均值/);
});

test("discovery explains each ranking mode and refreshes the explanation with the selected sort", () => {
  assert.match(html, /const sortHints=/);
  assert.match(html, /syncSortHint=\(\)=>/);
  assert.match(html, /sort\.addEventListener\("change",\(\)=>\{syncSortHint\(\);update\(\);\}\)/);
  assert.match(html, /综合质量推荐/);
  assert.match(html, /近 7 天新增的独立访客内容触达、报价和讨论活动/);
  assert.match(html, /不同币种分组，不进行汇率换算/);
});

test("discovery gives actionable feedback when personalized recommendations lack a valid identity", () => {
  assert.match(html, /error\.status===401/);
  assert.match(html, /个性化推荐暂不可用/);
  assert.match(html, /当前浏览器身份尚未建立或已失效/);
  assert.match(html, /使用「综合质量推荐」/);
});

test("creator feed preserves loaded content on pagination errors and safely retries stale requests", () => {
  assert.match(html, /let creatorFeedRequestId=0/);
  assert.match(html, /const requestId=reset\?\+\+creatorFeedRequestId:creatorFeedRequestId/);
  assert.match(html, /requestId!==creatorFeedRequestId/);
  assert.match(html, /已加载的内容会保留/);
  assert.match(html, /data-feed-retry/);
  assert.match(html, /if\(creatorFeedLoading&&!reset\)return/);
});

test("creator following list ignores stale responses and scopes search to its own panel", () => {
  assert.match(html, /let creatorFollowingRequestId=0/);
  assert.match(html, /requestId!==creatorFollowingRequestId\|\|currentPage!=="space"\|\|!panel\.isConnected/);
  assert.match(html, /requestId===creatorFollowingRequestId&&currentPage==="space"&&panel\.isConnected/);
  assert.match(html, /const search=panel\.querySelector\("#creator-following-search"\)/);
  assert.match(html, /panel\.querySelectorAll\("#creator-following-cards article"\)/);
});

test("creator follow suggestions explain public activity ranking and are wired into the creator workspace", () => {
  assert.match(html, /id="creator-follow-suggestions"/);
  assert.match(html, /loadCreatorSuggestions\(\)/);
  assert.match(html, /\/api\/me\/follow-suggestions/);
  assert.match(html, /公开内容活跃度，不代表专业认证或交易信誉/);
  assert.match(html, /data-follow-creator=/);
});

test("creator suggestion follow actions expose inline pending and failure feedback and clear busy state", () => {
  assert.match(html, /data-follow-status role="status" aria-live="polite"/);
  assert.match(html, /button\.setAttribute\("aria-busy","true"\)/);
  assert.match(html, /正在更新关注状态/);
  assert.match(html, /当前关注状态未更改/);
  assert.match(html, /button\.removeAttribute\("aria-busy"\)/);
});

test("discovery normalizes compatibility characters and bounds search query before API requests", () => {
  assert.match(html, /const normalizedQuery=\(search\.value\|\|""\)\.normalize\("NFKC"\)\.trim\(\)\.slice\(0,100\)/);
  assert.match(html, /const values=\{q:normalizedQuery,category:category\.value/);
});

test("creator suggestions can be searched and filtered by category with stale-request protection and retry", () => {
  assert.match(html, /id="creator-suggestion-search"/);
  assert.match(html, /id="creator-suggestion-category"/);
  assert.match(html, /data-suggestion-search=/);
  assert.match(html, /data-suggestion-category=/);
  assert.match(html, /creatorSuggestionsRequestId/);
  assert.match(html, /requestId!==creatorSuggestionsRequestId/);
  assert.match(html, /data-retry-creator-suggestions/);
  assert.match(html, /textContent="显示 "\+visible\+" \/ "\+items\.length\+" 位创作者/);
});


test("recommendation discovery uses server interleaving while near-reveal preserves priority bands during creator rotation", () => {
  assert.match(html, /const diversifyDiscoveryCreators=\(source,perCreator=2\)=>/);
  assert.match(html, /const diversifyNearRevealCreators=source=>/);
  assert.match(html, /const bands=\[\[\],\[\],\[\]\]/);
  assert.match(html, /const band=votes>=MIN_REVEAL_VOTES\?2:votes>0\?0:1/);
  assert.match(html, /bands\.flatMap\(band=>diversifyDiscoveryCreators\(band,1\)\)/);
  assert.match(html, /const displayIncoming=sort\.value==="near-reveal"/);
  assert.match(html, /diversifyNearRevealCreators\(incoming\)/);
  assert.match(html, /uniqueIncoming=displayIncoming\.filter\(post=>!known\.has\(post\.id\)\)/);
  assert.match(html, /items=items\.concat\(uniqueIncoming\)/);
  assert.doesNotMatch(html, /items=sort\.value==="near-reveal"\?diversifyNearRevealCreators\(combined\):combined/);
  assert.match(html, /if\(append\)\{[\s\S]*uniqueIncoming=displayIncoming\.filter/);
  assert.match(html, /for\(let count=0;count<perCreator&&queue\.length;count\+\+\)result\.push\(queue\.shift\(\)\)/);
  assert.match(workerSource, /const needsCreatorDiversity = \["for-you", "trending", "quality"\]\.includes\(sort\)/);
  assert.match(workerSource, /ORDER BY \$\{needsCreatorDiversity \? "creator_post_rank ASC, " : ""\}\$\{orderBy\}/);
});


test("creator suggestion cards explain their public activity signals and show the latest public update date", () => {
  assert.match(html, /item\.latestPostAt\?String\(item\.latestPostAt\)\.slice\(0,10\)/);
  assert.match(html, /推荐依据：公开作品活跃度与主要内容分类/);
  assert.match(html, /不代表专业认证或交易信誉/);
});


test("public creator profile supports loaded-content sorting and transparent live filter counts", () => {
  assert.match(html, /id="public-creator-sort"/);
  assert.match(html, /data-views=/);
  assert.match(html, /data-votes=/);
  assert.match(html, /mode==="views"\?Number\(b\.dataset\.views\)-Number\(a\.dataset\.views\)/);
  assert.match(html, /符合筛选条件/);
  assert.match(html, /排序仅作用于已加载内容/);
  assert.match(html, /sort\.addEventListener\("change",applyFilters\)/);
});


test("creator follow success synchronizes all visible controls and refreshes workspace surfaces", () => {
  assert.match(html, /relatedButtons\.forEach\(button=>\{/);
  assert.match(html, /document\.querySelectorAll\("\[data-follower-count\]"\)\.forEach/);
  assert.match(html, /if\(result\.following&&suggestionCard\)suggestionCard\.remove\(\)/);
  assert.match(html, /Promise\.allSettled\(\[/);
  assert.match(html, /loadCreatorSuggestions\(\),[\s\S]*loadCreatorFollowing\(\),[\s\S]*loadCreatorFeed\(true\)/);
});

test("public creator follow updates the matching follower count and announces the result", () => {
  assert.match(html, /data-follower-count data-follower-creator=/);
  assert.ok(html.includes('followButton.closest(".public-creator-hero")?.querySelector("[data-follow-status]")'));
  assert.ok(html.includes("count.dataset.followerCreator === publicId"));
  assert.match(html, /已关注这位创作者。/);
  assert.match(html, /已取消关注。/);
});

test("creator follow state synchronizes every visible control for the same public creator", () => {
  assert.ok(html.includes("const publicId=followButton.dataset.followCreator"));
  assert.ok(html.includes("const relatedButtons=[...document.querySelectorAll"));
  assert.ok(html.includes("applyCreatorFollowState(publicId, result.following, result.followerCount)"));
  assert.match(html, /relatedButtons\.forEach\(button=>\{if\(button\.isConnected\)button\.disabled=false;\}\)/);
});


test("discovery pagination overlaps dynamic ranking boundaries with monotonic scan progress", () => {
  assert.match(html, /const discoveryPageOverlap=20/);
  assert.match(html, /const pageOffset=offset/);
  assert.match(html, /const advanceBy=Math\.max\(1,incoming\.length-discoveryPageOverlap\)/);
  assert.match(html, /offset=pageOffset\+advanceBy/);
  assert.match(html, /Re-read the tail of the previous page/);
});

test("discovery pagination preserves already-rendered card order and deduplicates only incoming posts", () => {
  assert.match(html, /uniqueIncoming=displayIncoming\.filter\(post=>!known\.has\(post\.id\)\)/);
  assert.match(html, /items=items\.concat\(uniqueIncoming\)/);
  assert.doesNotMatch(html, /diversifyNearRevealCreators\(combined\)/);
});


test("discovery offers explicit cold-start category entry points without silently profiling visitors", () => {
  assert.match(html, /id="discover-cold-start"/);
  assert.match(html, /data-discover-category="闲置好物"/);
  assert.match(html, /data-discover-category="技能服务"/);
  assert.match(html, /data-discover-category="奇怪需求"/);
  assert.match(html, /这里只用于本次筛选，不会自动建立兴趣画像/);
  assert.match(html, /coldStart\.hidden=active/);
  assert.match(html, /category\.value=choice\.dataset\.discoverCategory/);
});


test("publish image uploads reject stale selections and block submission while uploads are pending", () => {
  assert.match(html, /let imageUploadSequence = 0;/);
  assert.match(html, /let imageUploadPending = false;/);
  assert.match(html, /const uploadSequence = \+\+imageUploadSequence/);
  assert.match(html, /if \(uploadSequence !== imageUploadSequence\) return;/);
  assert.match(html, /imageUploadPending = true/);
  assert.match(html, /imageUploadPending = false/);
  assert.match(html, /if \(imageUploadPending\) \{[\s\S]*?图片仍在上传，请等待完成后再发布/);
});

test("discovery empty states guide new visitors toward publishing or recovering from over-filtering", () => {
  assert.match(html, /id="discover-empty-title"/);
  assert.match(html, /这里还没有内容，来开启第一份估价/);
  assert.match(html, /发布一件闲置物品、一项技能服务/);
  assert.match(html, /data-go="publish"/);
  assert.match(html, /data-empty-reset/);
  assert.match(html, /document\.querySelector\("#resetDiscover"\)\.click\(\)/);
  assert.match(html, /No matching posts yet/);
  assert.match(html, /Be the first to start a valuation/);
});

test("discovery cold-start entry points are localized in English mode", () => {
  assert.match(html, /"第一次来？从感兴趣的方向开始":"New here\? Start with a category"/);
  assert.match(html, /"选择一个分类即可查看相关内容。这里只用于本次筛选，不会自动建立兴趣画像。":"Choose a category to explore related posts\./);
});


test("discovery cold-start panel respects the hidden state despite its flex layout", () => {
  assert.match(html, /\.cold-start-panel\[hidden\]\s*\{\s*display:none;/);
  assert.match(html, /coldStart\.hidden=active/);
});

test("estimate submission explains independent bidding and always recovers its in-flight state", () => {
  assert.match(html, /请独立判断，不必迎合发布者心理价/);
  assert.match(html, /id="bidStatus" class="muted" role="status" aria-live="polite"/);
  assert.match(html, /if \(turnstileConfig\.enabled && !turnstileToken\) \{[\s\S]*?return;[\s\S]*?\}/);
  assert.match(html, /if \(status\) status\.textContent = "完成人机验证后即可提交。"/);
  assert.match(html, /form\.dataset\.submitting = "false"/);
  assert.match(html, /正在安全提交你的估价/);
  assert.match(html, /估价已接收，正在更新群体进度/);
  assert.match(html, /let bidResult/);
  assert.match(html, /bidResult = await api/);
  assert.match(html, /const voteCount = Number\.isSafeInteger/);
  assert.match(html, /const remaining = Math\.max\(0, MIN_REVEAL_VOTES - voteCount\)/);
  assert.match(html, /群体结果已达到揭晓门槛/);
  assert.match(html, /再有 \$\{remaining\} 份即可揭晓；可以分享邀请更多人参与/);
});

test("already-estimated detail pages safely skip absent estimate form listeners", () => {
  assert.match(html, /if \(bidAmountInput && bidInputHint && bidForm\) \{/);
  assert.match(html, /bidForm\.addEventListener\("submit"/);
});

test("detail page replaces the estimate form after the current voter has already estimated", () => {
  assert.match(html, /post\.viewerHasEstimated/);
  assert.match(html, /你已经提交过这条内容的估价/);
  assert.match(html, /个人报价不会公开/);
});

test("creator-owned post details explain why self-estimation is unavailable", () => {
  assert.match(html, /post\.viewerCanEstimate === false/);
  assert.match(html, /这是你发布的内容/);
  assert.match(html, /你不能给自己的内容估价/);
  assert.match(html, /To keep community estimates independent/);
});

test("bid form offers a private optional evidence checklist without blocking estimates", () => {
  assert.match(html, /id="bidEvidenceChecklist"/);
  assert.equal((html.match(/data-bid-evidence>/g) || []).length, 4);
  assert.match(html, /估价依据自检（可选，不影响提交）/);
  assert.match(html, /不会记录或上传勾选内容/);
  assert.match(html, /bidEvidenceChecklist\?\.addEventListener\("change"/);
  assert.ok(html.includes("已核对 ${checked} / 4 项"));
  assert.match(html, /bidForm\.addEventListener\("submit"/);
});

test("public creator share actions prevent duplicate taps and recover from cancellation and clipboard fallback", () => {
  assert.match(html, /const activeCreatorShares = new Set\(\)/);
  assert.match(html, /if\(!publicId\|\|activeCreatorShares\.has\(publicId\)\)return/);
  assert.match(html, /data-share-public-creator/);
  assert.match(html, /item\.setAttribute\("aria-busy","true"\)/);
  assert.match(html, /if\(error\?\.name==="AbortError"\)return/);
  assert.match(html, /navigator\.clipboard&&window\.isSecureContext/);
  assert.match(html, /activeCreatorShares\.delete\(publicId\)/);
  assert.match(html, /item\.removeAttribute\("aria-busy"\)/);
  assert.match(html, /创作者主页分享已完成/);
});

test("share actions prevent duplicate taps and restore every entry point after completion or cancellation", () => {
  assert.match(html, /const activeSharePosts = new Set\(\)/);
  assert.match(html, /if \(!post \|\| activeSharePosts\.has\(id\)\) return/);
  assert.match(html, /button\.setAttribute\("aria-busy", "true"\)/);
  assert.match(html, /if \(error\.name === "AbortError"\) return/);
  assert.match(html, /activeSharePosts\.delete\(id\)/);
  assert.match(html, /button\.removeAttribute\("aria-busy"\)/);
  assert.match(html, /分享已完成/);
});

test("detail pages turn estimate progress into a prominent one-tap invitation", () => {
  assert.ok(html.includes("function invitePanelMarkup(post)"));
  assert.ok(html.includes("目前已有 ${votes} 份报价，再邀请 ${remaining} 位朋友参与"));
  assert.ok(html.includes('data-share-post="${esc(post.id)}"'));
  assert.ok(html.includes("${invitePanelMarkup(post)}"));
  assert.ok(html.includes(".invite-panel"));
  assert.ok(html.includes("你的报价不会公开。"));
  assert.ok(html.includes('uiLocale === "en" ? "Your individual estimate stays private."'));
  assert.ok(html.includes("There are ${votes} estimates."));
  assert.ok(html.includes("Invite ${remaining} more people to unlock the community result."));
});
test("detail rendering ignores stale responses after navigation to another item", () => {
  assert.match(html, /function isCurrentDetail\(id\)/);
  assert.match(html, /location\.hash === "#item=" \+ encodeURIComponent\(id\)/);
  assert.match(html, /if \(!isCurrentDetail\(id\)\) return;/);
});

test("stale comment requests cannot overwrite a newly opened discussion", () => {
  assert.match(html, /currentList !== list \|\| currentList\.dataset\.postId !== postId/);
  assert.match(html, /activeList !== list \|\| activeList\?\.dataset\.postId !== postId/);
  assert.match(html, /activeList === list \? list\.querySelector\("\[data-load-older-comments\]"\) : null/);
});

test("loading older public comments prepends them before newer discussion", () => {
  assert.match(html, /const comments = \[\.\.\.incoming\.filter\(item => !known\.has\(item\.id\)\), \.\.\.previous\];/);
});

test("comment composer provides a live character count and actionable submission feedback", () => {
  assert.match(html, /id="commentLength" aria-live="polite">0 \/ 500/);
  assert.match(html, /commentInput\.addEventListener\("input"/);
  assert.match(html, /id="commentStatus" class="muted" role="status" aria-live="polite"/);
  assert.match(html, /完成人机验证后即可发布/);
  assert.match(html, /正在发布评论/);
  assert.match(html, /评论已发布，正在刷新讨论/);
});

test("stale detail fetch and view-count responses cannot replace a newer detail route", () => {
  assert.match(html, /if \(isCurrentDetail\(id\)\) app\.innerHTML = .*找不到这条内容/);
  assert.match(html, /if \(currentPage === "detail" && location\.hash === "#item=" \+ encodeURIComponent\(id\)\) render\("detail", id\);/);
});

test("report submission validates before locking and always releases its in-flight state", () => {
  const start = html.indexOf("async function submitReport");
  const end = html.indexOf("async function submitBid", start);
  const handler = html.slice(start, end);
  assert.ok(handler.includes("const form = event.currentTarget"));
  assert.ok(handler.includes('if (form.dataset.submitting === "true") return'));
  assert.ok(handler.indexOf("if (turnstileConfig.enabled && !turnstileToken)") > handler.indexOf("const turnstileToken"));
  assert.ok(handler.indexOf('form.dataset.submitting = "true"') > handler.indexOf("if (turnstileConfig.enabled && !turnstileToken)"));
  assert.ok(handler.includes('finally {\n    form.dataset.submitting = "false";'));
  assert.ok(handler.includes("if (button.isConnected) button.disabled = false;"));
  assert.ok(!handler.includes('form.dataset.submitting = "false";\n    return;'));
});


test("global unread badge refreshes on startup and when the tab becomes active", () => {
  assert.match(html, /api\(\x27\/api\/me\/notifications\/unread-count\x27\)/);
  assert.match(html, /window\.addEventListener\(\x27focus\x27/);
  assert.match(html, /document\.addEventListener\(\x27visibilitychange\x27/);
  assert.match(html, /Date\.now\(\) - globalNotificationCountCheckedAt < 60000/);
  assert.match(html, /refreshGlobalNotificationCount\(true\)/);
  assert.match(html, /applyGlobalNotificationCount\(unreadCount\)/);
});
test("creator notification unread count is surfaced in the global navigation without breaking locale labels", () => {
  assert.match(html, /id="nav-notification-unread" hidden aria-label="未读通知"/);
  assert.match(html, /button\.querySelector\(["']\.nav-label["']\)/);
  assert.match(html, /const navUnread = document\.querySelector\(["']#nav-notification-unread["']\)/);
  assert.match(html, /navUnread\.hidden = unreadCount === 0/);
  assert.match(html, /unreadCount > 99 \? ["']99\+["'] : String\(unreadCount\)/);
  assert.match(html, /navButton\.setAttribute\(["']aria-label["']/);
  assert.match(html, /\.nav-unread\[hidden\]\s*\{display:none\}/);
});;

test("successful publishing opens the new post so creators can immediately invite more people to submit their own estimates", () => {
  const start = html.indexOf('document.querySelector("#postForm").addEventListener("submit"');
  const end = html.indexOf("\n}\n\nfunction isCurrentDetail", start);
  const handler = html.slice(start, end);
  assert.match(handler, /let createdPost;\s*try \{\s*createdPost = await api\("\/api\/posts"/);
  assert.match(handler, /现在可以分享给朋友，邀请更多人提交自己的估价/);
  assert.match(handler, /go\("detail", createdPost\.id\)/);
  assert.doesNotMatch(handler, /go\("discover"\)/);
});

test("abandoned publish image uploads are deleted when a selection changes or a later upload fails", () => {
  assert.match(html, /const discardUploadedImages = async keys =>/);
  assert.match(html, /mediaWrite\("\/api\/media\/" \+ key, \{ method:"DELETE" \}\)/);
  assert.match(html, /const selectionKeys = \[\]/);
  assert.match(html, /if \(uploadSequence !== imageUploadSequence \|\| !postForm\.isConnected\) \{[\s\S]*?discardUploadedImages\(selectionKeys\)/);
  assert.match(html, /if \(selectionKeys\.length\) await discardUploadedImages\(selectionKeys\)/);
  assert.match(html, /if \(previouslyUploadedKeys\.length\) discardUploadedImages\(previouslyUploadedKeys\)/);
});


test("comment report success and duplicate responses leave a clear disabled reported state", () => {
  assert.match(html, /const reportButton = form\.closest\("\.comment"\)\?\.querySelector\("\[data-report-comment\]"\)/);
  assert.match(html, /reportButton\.textContent = "已举报"/);
  assert.match(html, /error\.code === "ALREADY_REPORTED"/);
  assert.match(html, /你已举报过这条评论，平台正在审核/);
  assert.match(html, /你已提交过这条评论的举报/);
  assert.match(html, /item\.reportedByMe \? "已举报"/);
  assert.match(html, /disabled aria-label=/);
});

test("estimate amount input explains currency precision and validates feedback as the user types", () => {
  assert.match(html, /id="bidInputHint" class="muted" role="status" aria-live="polite"/);
  assert.match(html, /日元估价必须为整数/);
  assert.match(html, /估价最多支持两位小数/);
  assert.match(html, /bidAmountInput\.addEventListener\("input"/);
  assert.match(html, /validMoneyInput\(value, currency\)/);
  assert.match(html, /请输入 1–10,000,000 之间的日元整数/);
  assert.match(html, /请输入 0\.01–10,000,000 之间的金额，最多两位小数/);
});


test("publish form provides a live local preview and non-blocking title quality guidance", () => {
  assert.match(html, /aria-label="发布内容实时预览"/);
  assert.match(html, /id="publishPreviewTitle"/);
  assert.match(html, /id="publishPreviewCategory"/);
  assert.match(html, /id="publishPreviewPrice"/);
  assert.match(html, /id="publishPreviewImages"/);
  assert.match(html, /id="publishTitleCount"/);
  assert.match(html, /const updatePublishPreview = \(\) =>/);
  assert.match(html, /input\.addEventListener\("input", updatePublishPreview\)/);
  assert.match(html, /money\(askInput\.value, currencyInput\.value\)/);
  assert.match(html, /已添加 \$\{uploadedImageKeys\.length\}\/6 张图片/);
  assert.match(html, /预览不会提前公开/);
  assert.match(html, /建议补充品牌、型号、成色或服务范围/);
  assert.match(html, /updatePublishPreview\(\);/);
});


test("discovery offers a near-reveal ranking to help complete community estimate samples", () => {
  assert.match(html, /<option value="near-reveal">即将揭晓（优先补齐报价）<\/option>/);
  assert.match(html, /"near-reveal":"先展示已有 1–4 份报价/);
  assert.match(html, /随后展示尚无报价的新内容，最后展示已揭晓内容/);
  assert.match(workerSource, /COALESCE\(b\.votes, 0\) = 0 THEN 1 ELSE 2 END/);
  assert.match(html, /"near-reveal"/);
  assert.match(html, /sort\.value==="near-reveal"/);
  assert.match(workerSource, /"near-reveal": `CASE WHEN COALESCE\(b\.votes, 0\) BETWEEN 1 AND \$\{MIN_REVEAL_VOTES - 1\}/);
});

test("revealed estimate invitations explain voluntary sampling and protect individual bids", () => {
  assert.match(html, /邀请更多人，积累参考样本/);
  assert.match(html, /并非随机市场抽样/);
  assert.match(html, /你的个人报价不会公开/);
  assert.match(html, /分享结果，邀请更多估价/);
  assert.match(html, /not a random market survey/);
  assert.match(html, /Your individual estimate stays private/);
});

test("shared estimate copy discloses voluntary sampling and individual bid privacy", () => {
  assert.match(html, /数据来自主动参与者，并非随机市场抽样/);
  assert.match(html, /个人报价不会公开/);
  assert.match(html, /Based on voluntary contributions, not a random market survey/);
  assert.match(html, /Individual estimates stay private/);
});

test("share text includes only revealed aggregates and always explains voluntary sampling", async () => {
  const start=html.indexOf("function shareText(post, locale =");
  const end=html.indexOf("\nconst activeSharePosts",start);
  assert.ok(start>=0&&end>start,"expected shareText helper");
  const helper=html.slice(start,end);
  const money=(amount,currency)=>`${currency} ${amount}`;
  const validPriceStats=post=>post.votes>=5&&
    [post.average,post.median,post.minimum,post.maximum].every(value=>Number.isFinite(Number(value))&&Number(value)>0);
  const shareText=new Function("money","validPriceStats","MIN_REVEAL_VOTES",helper+"; return shareText;")(money,validPriceStats,5);
  const revealed=shareText({title:"相机",votes:6,currency:"CNY",average:275,median:250,minimum:100,maximum:500},"zh-CN");
  assert.match(revealed,/中位数 CNY 250/);
  assert.match(revealed,/均值 CNY 275/);
  assert.match(revealed,/区间 CNY 100–CNY 500/);
  assert.match(revealed,/主动参与者，并非随机市场抽样/);
  assert.match(revealed,/个人报价不会公开/);
  const unrevealed=shareText({title:"相机",votes:3,currency:"CNY",ask:900},"zh-CN");
  assert.match(unrevealed,/再有 2 人即可揭晓/);
  assert.doesNotMatch(unrevealed,/中位数|均值|区间|900/);
  assert.match(unrevealed,/个人报价不会公开/);
  const english=shareText({title:"Camera",votes:5,currency:"USD",average:275,median:250,minimum:100,maximum:500},"en");
  assert.match(english,/median USD 250/);
  assert.match(english,/not a random market survey/);
  assert.match(english,/Individual estimates stay private/);
});
test("creator notification inbox uses stable keyset cursors instead of mutable offsets", () => {
  assert.match(workerSource, /cursorCreatedAt/);
  assert.match(workerSource, /n\.created_at < \?/);
  assert.match(workerSource, /n\.id < \?/);
  assert.match(workerSource, /ORDER BY n\.created_at DESC, n\.id DESC LIMIT 51/);
  assert.match(workerSource, /nextCursor/);
  assert.doesNotMatch(workerSource, /creatorNotificationsOffset/);
  assert.match(html, /encodeURIComponent\(creatorNotificationsCursor\)/);
});


test("creator profile sharing uses crawler-readable canonical profile URLs", () => {
  assert.ok(html.includes('location.origin+"/creator/"+encodeURIComponent(button.dataset.copyCreatorLink)'));
  assert.ok(html.includes('location.origin+"/creator/"+encodeURIComponent(publicId)'));
  assert.ok(html.includes('uiLocale==="en"?"?lang=en":""'));
  assert.ok(workerSource.includes('const creatorShareMatch = url.pathname.match(/^\\/creator\\/([0-9a-f-]{36})$/i);'));
  assert.ok(workerSource.includes('"@type":"ProfilePage"'));
  assert.ok(workerSource.includes('creator_profiles WHERE public_id = ? AND is_public = 1'));
});

test("creator analytics optimization cards can copy privacy-safe public share links", () => {
  assert.match(html, /async function copyCreatorShareLink\(postId\)/);
  assert.ok(html.includes('new URL("/share/" + encodeURIComponent(id) + locale, location.origin)'));
  assert.match(html, /data-copy-creator-share="\$\{esc\(item\.id\)\}"/);
  assert.match(html, /event\.target\.closest\("\[data-copy-creator-share\]"\)/);
  assert.match(html, /复制分享链接/);
  assert.match(html, /navigator\.clipboard && window\.isSecureContext/);
  assert.match(html, /document\.execCommand\("copy"\)/);
});


test("creator comment notifications deep-link to the related post and focus the matching comment", () => {
  assert.match(html, /item\.commentId \? '&comment=' \+ encodeURIComponent\(item\.commentId\)/);
  assert.match(html, /item\.commentId \? "查看评论" : "查看内容"/);
  assert.match(html, /data-comment-id="\$\{esc\(item\.id\)\}"/);
  assert.match(html, /const targetCommentId = routeParams\.get\("comment"\)/);
  assert.match(html, /targetComment\.scrollIntoView\(\{ behavior: "smooth", block: "center" \}\)/);
  assert.match(html, /const routeParams = new URLSearchParams\(hash\)/);
  assert.match(html, /routeParams\.has\("item"\)/);
});


test("notification comment deep links automatically traverse older root-thread pages with a bounded search", () => {
  assert.match(html, /const commentLocateAttempts = new Map\(\)/);
  assert.match(html, /const locatingTarget = Boolean\(targetCommentId && routeParams\.get\("item"\) === postId\)/);
  assert.match(html, /const attempts = commentLocateAttempts\.get\(locateKey\) \|\| 0/);
  assert.match(html, /if \(attempts < 10\)/);
  assert.match(html, /locateNextCursor = data\.nextCursor/);
  assert.match(html, /void renderComments\(postId, locateNextCursor\)/);
  assert.match(html, /未找到这条评论，可能已被删除或隐藏/);
});

test("creator notification center can safely clear read items without touching unread items", () => {
  assert.match(html, /id="creator-notifications-clear-read"/);
  assert.match(html, /\/api\/me\/notifications\/clear-read/);
  assert.match(html, /只删除已读通知，未读通知会保留/);
  assert.match(html, /已清理 .* 条已读通知/);
});

test("creator notification center can restore a read notification to unread", () => {
  assert.match(html, /data-notification-unread-one/);
  assert.match(html, /\/api\/me\/notifications\/.*\/unread/);
  assert.match(html, /已重新放入未读提醒/);
});

test("creator comment replies support private local reusable templates", () => {
  assert.match(html, /value_creator_reply_templates_v1/);
  assert.match(html, /id="creator-reply-template-save"/);
  assert.match(html, /id="creator-reply-template-delete"/);
  assert.match(html, /data-creator-reply-template/);
  assert.match(html, /data-insert-creator-reply-template/);
  assert.match(html, /slice\(0, 10\)/);
  assert.match(html, /仅保存在本浏览器/);
});

test("creator comment reply drafts autosave locally and clear after successful publish", () => {
  assert.match(html, /value_creator_comment_drafts_v1/);
  assert.match(html, /function readCreatorCommentDrafts/);
  assert.match(html, /function saveCreatorCommentDraft/);
  assert.match(html, /data-comment-draft-status/);
  assert.match(html, /草稿已保存在本浏览器，尚未公开/);
  assert.match(html, /clearCreatorCommentDraft\(saveCreatorReply\.dataset\.saveCreatorCommentReply\)/);
  assert.match(html, /slice\(0, 100\)/);
  assert.match(html, /30 \* 24 \* 60 \* 60 \* 1000/);
});
