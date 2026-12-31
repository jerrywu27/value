import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const frontend = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
const readme = await readFile(new URL("../README.md", import.meta.url), "utf8");

test("creator analytics is a protected owner-scoped endpoint", () => {
  const start = worker.indexOf('url.pathname === "/api/me/analytics"');
  const end = worker.indexOf("const creatorStatusMatch", start);
  assert.ok(start >= 0 && end > start, "analytics route must exist before creator mutations");
  const route = worker.slice(start, end);
  assert.match(route, /await resolveOwnerHash\(request,env\.DB\)/);
  assert.match(route, /CREATOR_IDENTITY_REQUIRED/);
  assert.match(route, /ownerHash = ownerId/);
  assert.match(route, /creator-analytics/);
  assert.match(route, /owner_hash = \?/);
  assert.match(route, /Promise\.all/);
  assert.match(route, /creator-analytics-summary-v1/);
  assert.match(route, /SUM\(CASE WHEN p\.status = 'active' THEN 1 ELSE 0 END\) AS active/);
  assert.match(route, /SUM\(CASE WHEN p\.status = 'hidden' AND p\.creator_paused = 1 THEN 1 ELSE 0 END\) AS paused/);
  assert.match(route, /SUM\(CASE WHEN p\.status = 'hidden' AND p\.creator_paused = 0 THEN 1 ELSE 0 END\) AS hidden/);
  assert.match(route, /SUM\(CASE WHEN p\.status = 'deleted' THEN 1 ELSE 0 END\) AS deleted/);
  assert.match(route, /hidden: Number\(summary\?\.hidden \|\| 0\)/);
  assert.match(route, /deleted: Number\(summary\?\.deleted \|\| 0\)/);
  assert.match(route, /creator-analytics-daily-views-v1/);
  assert.match(route, /COUNT\(DISTINCT v\.viewer_id\) AS visitors/);
  assert.match(route, /creator-analytics-current-visitors-v1/);
  assert.match(route, /currentVisitors: Number\(currentVisitors\?\.visitors/);
  assert.match(route, /visitorsChangePercent: changePercent/);
  assert.match(route, /visitors: Number\(row\.visitors/);
  assert.match(route, /creator-analytics-daily-bids-v1/);
  assert.match(route, /creator-analytics-daily-followers-v1/);
  assert.match(route, /creator-analytics-previous-views-v1/);
  assert.match(route, /creator-analytics-previous-bids-v1/);
  assert.match(route, /creator_follows/);
  assert.match(route, /creator_profiles/);
  assert.match(route, /cp\.is_public = 1/);
  assert.match(route, /creator-analytics-leaders-v1/);
  assert.doesNotMatch(route, /request\.json\(\)/);
});

test("creator analytics only emits aggregated metrics and owner content summaries", () => {
  const start = worker.indexOf('url.pathname === "/api/me/analytics"');
  const end = worker.indexOf("const creatorStatusMatch", start);
  const route = worker.slice(start, end);
  assert.match(route, /estimatesPer100Views/);
  assert.match(route, /followers: Number\(summary\?\.followers/);
  assert.match(route, /newFollowers: Number\(dailyFollowers/);
  assert.match(route, /viewsChangePercent: changePercent/);
  assert.match(route, /estimatesChangePercent: changePercent/);
  assert.match(route, /windowDays,/);
  assert.match(route, /\["7", "14", "30", "90"\]/);
  assert.match(route, /LIMIT 5/);
  assert.doesNotMatch(route, /voter_id|ownerId\s*:/);
  assert.match(route, /COUNT\(DISTINCT v\.viewer_id\) AS visitors/);
});

test("creator workspace exposes 14-day trend and top-content analysis", () => {
  assert.match(frontend, /api\("\/api\/me\/analytics\?days="/);
  assert.match(frontend, /analytics\.windowDays/);
  assert.match(frontend, /新增关注/);
  assert.match(frontend, /较上一周期/);
  assert.match(frontend, /内容首次触达访客 · 较上一周期/);
  assert.match(frontend, /内容触达量 · 较上一周期/);
  assert.match(frontend, /内容触达次数（访客×内容去重）/);
  assert.match(frontend, /累计 \$\{Number\(item\.views\)\} 次内容触达/);
  assert.match(frontend, /累计内容触达/);
  assert.match(frontend, /累计内容触达；分类：/);

  assert.match(frontend, /估价 \/ 100 次内容触达/);
  assert.match(frontend, /次内容触达，\$\{row\.estimates\} 份估价/);
  assert.match(frontend, /内容触达不足优先改善曝光/);
  assert.match(frontend, /内容触达变化：/);

  assert.match(frontend, /不是原始页面曝光次数/);
  assert.match(frontend, /更换设备而变化/);
  assert.match(frontend, /comparison\.currentVisitors/);
  assert.match(frontend, /"内容首次触达访客"/);
  assert.match(frontend, /Number\(item\.visitors \|\| 0\)/);
  assert.match(frontend, /data-creator-analytics-export/);
  assert.match(frontend, /exportCreatorAnalyticsCsv/);
  assert.match(frontend, /value-analytics-/);
  assert.match(frontend, /运营行动建议/);
  assert.ok(frontend.includes("const cell = value"));
  assert.ok(frontend.includes("[=+@-]"));
  assert.match(frontend, /creator-analytics-window/);
  assert.match(frontend, /data-creator-analytics-refresh/);
  assert.match(frontend, /creator-analytics-updated/);
  assert.match(frontend, /data-creator-analytics-retry/);
  assert.match(frontend, /每日数据明细（按统计日期）/);
  assert.match(frontend, /aria-label="创作者每日经营数据"/);
  assert.match(frontend, /dailyRows = daily\.map/);
  assert.match(frontend, /估价数量领先/);
  assert.match(frontend, /互动强度/);
  assert.match(readme, /创作者经营分析工作台/);
});

test("creator title editing is owner-scoped, rate-limited, and excludes moderated content", () => {
  const start = worker.indexOf("const creatorEditMatch");
  const end = worker.indexOf("const creatorStatusMatch", start);
  assert.ok(start >= 0 && end > start, "creator edit route must exist before status route");
  const route = worker.slice(start, end);
  assert.match(route, /await resolveOwnerHash\(request,env\.DB\)/);
  assert.match(route, /ownerHash = ownerId/);
  assert.match(route, /creator-post-edit/);
  assert.match(route, /owner_hash = \?/);
  assert.match(route, /status = 'active' OR \(status = 'hidden' AND creator_paused = 1\)/);
  assert.match(route, /title\.normalize\("NFKC"\)/);
  assert.match(route, /title\.length > 60/);
  assert.match(frontend, /data-creator-edit-toggle/);
  assert.match(frontend, /\/edit/);
  assert.match(frontend, /内容标题已更新/);
});

test("creator deletion soft-deletes only owned active or paused content", () => {
  const start = worker.indexOf("const creatorDeleteMatch");
  const end = worker.indexOf("const creatorEditMatch", start);
  assert.ok(start >= 0 && end > start, "creator delete route must precede edit route");
  const route = worker.slice(start, end);
  assert.match(route, /method === "DELETE"/);
  assert.match(route, /await resolveOwnerHash\(request,env\.DB\)/);
  assert.match(route, /ownerHash = ownerId/);
  assert.match(route, /creator-post-delete/);
  assert.match(route, /UPDATE posts SET status = \?/);
  assert.match(route, /env\.DB\.batch\(\[/);
  assert.match(route, /UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP/);
  assert.match(route, /owner_hash = \?/);
  assert.match(route, /status = 'active' OR \(status = 'hidden' AND creator_paused = 1\)/);
  assert.match(frontend, /data-creator-delete/);
  assert.match(frontend, /已有报价保留用于平台统计/);
});


test("creator export is private, owner-scoped, rate-limited, and protects low-sample prices", () => {
  const start = worker.indexOf('url.pathname === "/api/me/export"');
  const end = worker.indexOf('url.pathname === "/api/me/posts" && method === "GET"', start);
  assert.ok(start >= 0 && end > start, "creator export route must exist before creator workspace route");
  const route = worker.slice(start, end);
  assert.match(route, /await resolveOwnerHash\(request,env\.DB\)/);
  assert.match(route, /ownerHash = ownerId/);
  assert.match(route, /creator-export/);
  assert.match(route, /owner_hash = \?/);
  assert.match(route, /LIMIT 5000/);
  assert.match(route, /\["csv", "json"\]/);
  assert.match(route, /revealedMedian/);
  assert.match(route, /COALESCE\(s\.estimates, 0\) >= 5/);
  assert.match(route, /Content-Disposition/);
  assert.match(route, /text\/csv/);
  assert.match(route, /application\/json/);
  assert.match(route, /text\.replace\(\/"\/g, '""'\)/);
  assert.match(route, /Cache-Control.*no-store/);
});

test("creator workspace offers CSV and JSON downloads", () => {
  assert.match(frontend, /data-creator-export="csv"/);
  assert.match(frontend, /data-creator-export="json"/);
  assert.match(frontend, /async function exportCreatorData\(format\)/);
  assert.match(frontend, /URL\.createObjectURL/);
  assert.match(readme, /创作者数据导出/);
});


test("creator bulk management is owner-scoped, bounded, and only changes manageable posts", () => {
  const start = worker.indexOf('url.pathname === "/api/me/posts/bulk"');
  const end = worker.indexOf("const creatorDeleteMatch", start);
  assert.ok(start >= 0 && end > start, "bulk route must exist before single-post mutations");
  const route = worker.slice(start, end);
  assert.match(route, /await resolveOwnerHash\(request,env\.DB\)/);
  assert.match(route, /ownerHash = ownerId/);
  assert.match(route, /creator-post-bulk/);
  assert.match(route, /rawIds\.length > 50/);
  assert.match(route, /\["pause", "reopen", "delete", "restore"\]/);
  assert.match(route, /owner_hash = \?/);
  assert.match(route, /status = 'active' OR \(status = 'hidden' AND creator_paused = 1\)/);
  assert.match(route, /requested: ids\.length/);
  assert.match(frontend, /data-creator-select-all/);
  assert.match(frontend, /data-creator-select=/);
  assert.match(frontend, /data-creator-bulk="pause"/);
  assert.match(frontend, /data-creator-bulk="reopen"/);
  assert.match(frontend, /data-creator-bulk="delete"/);
  assert.match(frontend, /data-creator-bulk="restore"/);
  assert.match(frontend, /data-creator-bulk-result/);
  assert.match(frontend, /result\.outcomes/);
});



test("creator analytics ranks meaningful estimate efficiency and flags high-view low-participation opportunities", () => {
  const start = worker.indexOf('url.pathname === "/api/me/analytics"');
  const end = worker.indexOf("const creatorStatusMatch", start);
  const route = worker.slice(start, end);
  assert.match(route, /creator-analytics-conversion-v1/);
  assert.match(route, /p\.views >= 20/);
  assert.match(route, /COUNT\(\*\) FROM bids b WHERE b\.post_id = p\.id\) >= 3/);
  assert.match(route, /creator-analytics-opportunities-v1/);
  assert.match(route, /p\.status = 'active' AND p\.views >= 20/);
  assert.match(route, /COUNT\(\*\) FROM bids b WHERE b\.post_id = p\.id\) < 3/);
  assert.match(route, /conversionLeaders:/);
  assert.match(route, /estimatesPer100Views:/);
  assert.match(route, /opportunities:/);
  assert.match(route, /补充成色、规格、使用时间/);
  assert.match(route, /owner_hash = \?/);
});

test("creator workspace explains conversion leaderboard thresholds and actionable opportunities", () => {
  assert.match(frontend, /互动效率领先/);
  assert.match(frontend, /当前粉丝/);
  assert.match(frontend, /新增关注/);
  assert.match(frontend, /值得优化的内容/);
  assert.match(frontend, /data-creator-analytics-export/);
  assert.match(frontend, /exportCreatorAnalyticsCsv/);
  assert.match(frontend, /value-analytics-/);
  assert.match(frontend, /运营行动建议/);
  assert.ok(frontend.includes("const cell = value"));
  assert.ok(frontend.includes("[=+@-]"));
  assert.match(frontend, /周期汇总/);
  assert.match(frontend, /账号累计/);
  assert.match(frontend, /上期对比/);
  assert.match(frontend, /conversionLeaders \|\| \[\]/);
  assert.doesNotMatch(frontend, /for \(const item of analytics\.opportunities \|\| \[\]\) rows\.push\(\["增长实验候选"/);
  assert.match(frontend, /至少有 20 次内容触达和 3 份估价/);
  assert.match(frontend, /少于 3 份估价/);
  assert.match(readme, /创作者内容转化分析/);
});


test("creator analytics uses indexable time ranges for its 14-day trend scans", () => {
  const start = worker.indexOf('url.pathname === "/api/me/analytics"');
  const end = worker.indexOf("const creatorStatusMatch", start);
  const route = worker.slice(start, end);
  assert.match(route, /v\.viewed_at >= CAST\(strftime\('%s', days\.day\) AS INTEGER\) \* 1000/);
  assert.match(route, /v\.viewed_at < CAST\(strftime\('%s', days\.day, '\+1 day'\) AS INTEGER\) \* 1000/);
  assert.match(route, /b\.created_at >= days\.day \|\| ' 00:00:00'/);
  assert.match(route, /b\.created_at < date\(days\.day, '\+1 day'\) \|\| ' 00:00:00'/);
  assert.doesNotMatch(route, /date\(v\.viewed_at/);
  assert.doesNotMatch(route, /date\(b\.created_at/);
});


test("creator analytics exports the same evidence-based growth experiments shown in the workspace", () => {
  assert.match(frontend, /function buildCreatorGrowthExperiments\(analytics\)/);
  assert.ok(frontend.includes('for (const item of buildCreatorGrowthExperiments(analytics)) rows.push(["增长实验建议"'));
  assert.match(frontend, /至少 2 件内容、40 次内容触达、6 份估价/);
  assert.match(frontend, /排查互动效率下降/);
  assert.match(frontend, /复用高效互动结构/);
  assert.match(frontend, /建立可比较的增长实验/);
  assert.match(frontend, /一次只改一类信息/);
});

test("creator analytics accepts only bounded 7, 14, 30, and 90 day windows", () => {
  const start = worker.indexOf('url.pathname === "/api/me/analytics"');
  const end = worker.indexOf("const creatorStatusMatch", start);
  const route = worker.slice(start, end);
  assert.match(route, /url\.searchParams\.get\("days"\) \|\| "14"/);
  assert.match(route, /\["7", "14", "30", "90"\]\.includes\(rawWindowDays\)/);
  assert.match(route, /INVALID_ANALYTICS_WINDOW/);
  assert.match(route, /windowDays:|windowDays,/);
  assert.equal((route.match(/\.bind\(windowDays, ownerHash, windowDays\)\.all\(\)/g) || []).length, 0);
  assert.match(route, /\.bind\(windowDays, windowDays, ownerHash\)\.all\(\)/);
  assert.equal((route.match(/date\('now', '-' \|\| \(\? - 1\) \|\| ' days'\)/g) || []).length, 6);
  assert.match(route, /FROM days WHERE n < \? - 1/);
  assert.match(route, /date\('now', '-' \|\| \(\? - 1\) \|\| ' days'\)/);
});

test("creator analytics period selector reloads and ignores stale responses", () => {
  assert.match(frontend, /id="creator-analytics-window"/);
  assert.match(frontend, /option value="7"/);
  assert.match(frontend, /option value="30"/);
  assert.match(frontend, /option value="90"/);
  assert.match(frontend, /api\("\/api\/me\/analytics\?days="/);
  assert.match(frontend, /creatorAnalyticsRequest/);
  assert.match(frontend, /loadCreatorAnalytics\(Number\(event\.target\.value\)\)/);
});

test("creator comment management is owner-scoped, paginated, and reversible", () => {
  assert.match(worker, /url\.pathname === "\/api\/me\/comments" && method === "GET"/);
  assert.match(worker, /p\.owner_hash = \?/);
  assert.match(worker, /creator-comment-moderation/);
  assert.match(worker, /COMMENT_STATE_CONFLICT/);
  assert.match(worker, /\["hide", "restore"\]/);
  assert.match(frontend, /id="creator-comment-management"/);
  assert.match(frontend, /data-creator-comment-action/);
  assert.match(frontend, /loadCreatorComments\(true\)/);
  assert.match(readme, /创作者评论管理/);
});

test("creator comment filters ignore stale responses and preserve the latest selection", () => {
  assert.match(frontend, /creatorCommentsRequest/);
  assert.match(frontend, /requestId !== creatorCommentsRequest/);
  assert.match(frontend, /reset \? \+\+creatorCommentsRequest/);
});


test("creator analytics compares period-level estimate efficiency without inventing rates for zero-view periods", () => {
  const start = worker.indexOf('url.pathname === "/api/me/analytics"');
  const end = worker.indexOf("const creatorStatusMatch", start);
  const route = worker.slice(start, end);
  assert.match(route, /currentEstimatesPer100Views = periodViews > 0/);
  assert.match(route, /previousEstimatesPer100Views = priorViews > 0/);
  assert.match(route, /estimatesPer100ViewsChangePercent:/);
  assert.match(route, /currentEstimatesPer100Views == null \|\| previousEstimatesPer100Views == null/);
  assert.match(frontend, /每百次内容触达估价 · 效率变化/);
  assert.match(frontend, /comparison\.currentEstimatesPer100Views/);
  assert.match(frontend, /comparison\.previousEstimatesPer100Views/);
  assert.match(frontend, /comparison\.estimatesPer100ViewsChangePercent/);
  assert.match(frontend, /每百次内容触达估价：本期/);
});


test("creator analytics exposes an honest content-level participation funnel", () => {
  const start = worker.indexOf('url.pathname === "/api/me/analytics"');
  const end = worker.indexOf("const creatorStatusMatch", start);
  const route = worker.slice(start, end);
  assert.match(route, /posts_with_views/);
  assert.match(route, /posts_with_estimates/);
  assert.match(route, /funnel: \(\(\) =>/);
  assert.match(route, /viewedPosts: viewed/);
  assert.match(route, /participatedPosts: participated/);
  assert.match(route, /revealedPosts: revealed/);
  assert.match(route, /estimateParticipationPercent: rate\(participated, viewed\)/);
  assert.match(route, /revealAmongParticipatingPercent: rate\(revealed, participated\)/);
  assert.match(frontend, /内容参与漏斗 · 全部内容累计/);
  assert.match(frontend, /analytics\.funnel/);
  assert.match(frontend, /内容参与漏斗/);
  assert.match(frontend, /不是用户级转化路径/);
});


test("creator analytics surfaces aging active listings with stage-specific recommendations", () => {
  const start = worker.indexOf('url.pathname === "/api/me/analytics"');
  const end = worker.indexOf("const creatorStatusMatch", start);
  const route = worker.slice(start, end);
  assert.match(route, /creator-analytics-stale-listings-v1/);
  assert.match(route, /p\.status = 'active'/);
  assert.match(route, /julianday\(p\.created_at\) <= julianday\('now', '-7 days'\)/);
  assert.match(route, /age_days/);
  assert.match(route, /staleListings: \(staleListings\.results \|\| \[\]\)\.map/);
  assert.match(route, /已公开至少 7 天但内容触达不足 20 次/);
  assert.match(frontend, /长期待优化内容 · 已公开至少 7 天/);
  assert.match(frontend, /内容触达不足优先改善曝光/);
  assert.match(frontend, /analytics\.staleListings/);
  assert.match(frontend, /长期待优化内容/);
  assert.match(frontend, /长期待优化内容/);
});


test("creator notifications support validated server-side type filters", () => {
  const start = worker.indexOf('url.pathname === "/api/me/notifications"');
  const end = worker.indexOf('url.pathname === "/api/me/notifications/read-all"', start);
  assert.ok(start >= 0 && end > start, "notification list route must exist");
  const route = worker.slice(start, end);
  assert.match(route, /const type = url\.searchParams\.get\("type"\) \|\| "all"/);
  assert.match(route, /\["all", "new_comment", "new_follower", "new_reveal"\]\.includes\(type\)/);
  assert.match(route, /const typeFilter = type === "all" \? "" : " AND n\.type = \?"/);
  assert.match(route, /\+ readFilter \+ typeFilter/);
  assert.match(route, /const bindings = \[ownerHash\]/);
  assert.match(route, /if \(type !== "all"\) bindings\.push\(type\)/);
  assert.match(route, /if \(cursor\) bindings\.push\(cursorCreatedAt, cursorCreatedAt, cursorId\)/);
  assert.ok(route.includes("!/^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2}$/"), "cursor timestamps must validate real digits, not a literal backslash-d sequence");
  assert.match(frontend, /creator-notifications-type/);
  assert.match(frontend, /notificationType/);
  assert.match(frontend, /#creator-notifications-status, #creator-notifications-type/);
});


test("creator comment inbox supports bounded server-side search across comment text and post title", () => {
  const start = worker.indexOf('url.pathname === "/api/me/comments"');
  const end = worker.indexOf("const creatorCommentReplyMatch", start);
  assert.ok(start >= 0 && end > start, "creator comments route must exist");
  const route = worker.slice(start, end);
  assert.match(route, /normalize\("NFKC"\)\.trim\(\)/);
  assert.match(route, /search\.length > 80/);
  assert.match(route, /instr\(lower\(c\.content\), lower\(\?\)\) > 0/);
  assert.match(route, /instr\(lower\(p\.title\), lower\(\?\)\) > 0/);
  assert.match(route, /\.bind\(ownerHash, \.\.\.statusArgs, \.\.\.replyArgs, \.\.\.searchArgs/);
  assert.match(frontend, /creator-comments-search/);
  assert.match(frontend, /query\.set\("q", search\)/);
});


test("creator comment inbox supports deterministic newest and helpful sorting", () => {
  const start = worker.indexOf('url.pathname === "/api/me/comments"');
  const end = worker.indexOf("const creatorCommentReplyMatch", start);
  assert.ok(start >= 0 && end > start);
  const route = worker.slice(start, end);
  assert.match(route, /const sort = url\.searchParams\.get\("sort"\) \|\| "newest"/);
  assert.match(route, /\["newest", "helpful"\]\.includes\(sort\)/);
  assert.match(route, /reaction_count DESC, c\.created_at DESC, c\.id DESC/);
  assert.match(route, /c\.created_at DESC, c\.id DESC/);
  assert.match(frontend, /id="creator-comments-sort"/);
  assert.match(frontend, /option value="helpful">最有帮助/);
  assert.match(frontend, /new URLSearchParams\(\{status, reply, sort, offset:/);
  assert.match(frontend, /#creator-comments-status, #creator-comments-reply, #creator-comments-sort/);
  assert.match(frontend, /clearTimeout\(creatorCommentsSearchTimer\); creatorCommentsSearchTimer = null; loadCreatorComments\(true\)/);

});


test("creator comment bulk moderation is owner-scoped, bounded, and reports per-item outcomes", () => {
  const start = worker.indexOf('url.pathname === "/api/me/comments/bulk"');
  const end = worker.indexOf("const creatorCommentReplyMatch", start);
  assert.ok(start >= 0 && end > start);
  const route = worker.slice(start, end);
  assert.match(route, /ids\.length > 10/);
  assert.match(route, /p\.owner_hash = \?/);
  assert.match(route, /env\.DB\.batch\(statements\)/);
  assert.match(route, /status: !byId\.has\(id\) \? "not_found"/);
  assert.ok(frontend.includes('api("/api/me/comments/bulk"'));
  assert.ok(!frontend.includes('for (const item of selected) { try { await api("/api/me/comments/'));
});

test("creator comment inbox filters unanswered and replied discussions on the server", () => {
  const start = worker.indexOf('url.pathname === "/api/me/comments"');
  const end = worker.indexOf("const creatorCommentReplyMatch", start);
  const route = worker.slice(start, end);
  assert.match(route, /const reply = url\.searchParams\.get\("reply"\) \|\| "all"/);
  assert.match(route, /\["all", "unanswered", "replied"\]\.includes\(reply\)/);
  assert.match(route, /COALESCE\(c\.creator_reply, ''\) = ''/);
  assert.match(route, /COALESCE\(c\.creator_reply, ''\) <> ''/);
  assert.equal((route.match(/filter \+ replyFilter \+ searchFilter/g) || []).length, 2);
  assert.equal((route.match(/\.\.\.replyArgs/g) || []).length, 2);
  assert.match(frontend, /id="creator-comments-reply"/);
  assert.match(frontend, /option value="unanswered">仅未回复/);
  assert.match(frontend, /new URLSearchParams\(\{status, reply, sort, offset:/);
  assert.match(frontend, /#creator-comments-status, #creator-comments-reply, #creator-comments-sort/);
});


test("creator analytics refreshes on return to a visible workspace with a bounded cooldown", () => {
  assert.match(frontend, /function refreshCreatorAnalyticsWhenVisible\(\)/);
  assert.match(frontend, /document\.visibilityState !== "visible"/);
  assert.match(frontend, /Date\.now\(\) - creatorAnalyticsLastRefreshAt >= 60_000/);
  assert.match(frontend, /creatorAnalyticsLastRefreshAt = Date\.now\(\)/);
  assert.match(frontend, /let creatorActionCenterLastRefreshAt = 0/);
  assert.match(frontend, /Date\.now\(\) - creatorActionCenterLastRefreshAt >= 60_000/);
  assert.match(frontend, /creatorActionCenterLastRefreshAt = Date\.now\(\)/);
  assert.match(frontend, /loadCreatorActionCenter\(\);/);
  assert.match(frontend, /"#creator-status-hidden": workspaceSummary\.hidden/);
  assert.match(frontend, /"#creator-status-deleted": workspaceSummary\.deleted/);
  assert.match(frontend, /"#creator-views": workspaceSummary\.views/);
  assert.match(frontend, /"#creator-estimates": workspaceSummary\.estimates/);
  assert.match(frontend, /window\.addEventListener\("focus", refreshCreatorAnalyticsWhenVisible\)/);
  assert.match(frontend, /document\.addEventListener\("visibilitychange", refreshCreatorAnalyticsWhenVisible\)/);
  assert.match(frontend, /data-creator-analytics-refresh/);
  assert.match(frontend, /data-creator-analytics-retry/);
  assert.match(frontend, /每日经营数据/);
  assert.match(readme, /创作者经营分析工作台/);
});

test("creator workspace exports a privacy-bounded JSON analytics snapshot", () => {
  assert.match(frontend, /function exportCreatorAnalyticsJson\(\)/);
  assert.match(frontend, /exportType: "creator-analytics"/);
  assert.match(frontend, /JSON\.stringify\(payload, null, 2\)/);
  assert.match(frontend, /data-creator-analytics-export="json"/);
  assert.match(frontend, /dataset\.creatorAnalyticsExport === "json"/);
  assert.match(frontend, /不包含报价者或访客身份及个人报价明细/);
  assert.match(frontend, /value-analytics-\$\{Number\(analytics\.windowDays \|\| 14\)\}d\.json/);
});

test("creator following feed supports creator/category filters and popularity sorting", () => {
  assert.match(frontend, /id="creator-feed-creator"/);
  assert.match(frontend, /id="creator-feed-sort"/);
  assert.match(frontend, /value="views">浏览最多/);
  assert.match(frontend, /value="estimates">估价最多/);
  assert.match(frontend, /data-feed-creator-name=/);
  assert.match(frontend, /data-feed-views=/);
  assert.match(frontend, /data-feed-estimates=/);
  assert.match(frontend, /const creators = \[\.\.\.new Map\(cards\.map/);
  assert.match(frontend, /显示 " \+ visible \+ " \/ " \+ cards\.length/);
  assert.match(frontend, /加载更多后会自动应用当前条件/);
  assert.match(readme, /关注动态筛选与排序/);
});


test("creator bulk management caps selection at the API limit and reflects eligible state", () => {
  assert.match(frontend, /index < 50/);
  assert.match(frontend, /已选 " \+ selected \+ " \/ 50 条/);
  assert.match(frontend, /button\.disabled = selected === 0/);
  assert.match(frontend, /每批最多 50 条/);
});

test("creator bulk actions enforce the 50-item cap and only enable valid status transitions", () => {
  assert.match(frontend, /document\.querySelectorAll\("\[data-creator-select\]:checked"\)\.length > 50/);
  assert.match(frontend, /eligibleByAction/);
  assert.match(frontend, /status === "active"/);
  assert.match(frontend, /status === "deleted"/);
  assert.match(frontend, /button\.disabled = \(eligibleByAction\[button\.dataset\.creatorBulk\] \|\| 0\) === 0/);
});

test("creator comment bulk moderation exposes eligible counts and persistent per-item outcomes", () => {
  assert.match(frontend, /可隐藏 " \+ visible \+ "，可恢复 " \+ hidden/);
  assert.match(frontend, /批量隐藏（" \+ visible \+ "）/);
  assert.match(frontend, /creator-comments-bulk-result/);
  assert.match(frontend, /状态冲突 " \+ conflicts/);
  assert.match(frontend, /本批评论未确认更新/);
});

test("creator feed cards link to public profiles and offer per-creator mute controls", () => {
  assert.match(frontend, /data-mute-creator=/);
  assert.match(frontend, /暂停此人动态/);
  assert.match(frontend, /encodeURIComponent\(post\.creatorPublicId/);
  assert.match(frontend, /data-feed-id=/);
  assert.match(frontend, /String\(b\.dataset\.feedId \|\| ""\)\.localeCompare\(String\(a\.dataset\.feedId \|\| ""\)\)/);
  assert.match(readme, /关注动态直达主页与快速静音/);
});

test("creator follow state synchronizes profile, workspace controls, and other browser tabs", () => {
  assert.match(frontend, /function applyCreatorFollowState\(publicId, following, followerCount\)/);
  assert.match(frontend, /value_creator_follow_sync_v1/);
  assert.match(frontend, /window\.addEventListener\("storage"/);
  assert.match(frontend, /publishCreatorFollowState\(publicId, result\.following, result\.followerCount\)/);
  assert.match(frontend, /Promise\.allSettled\(\[loadCreatorSuggestions\(\), loadCreatorFollowing\(\), loadCreatorFeed\(true\)\]\)/);
  assert.match(readme, /跨标签关注状态同步/);
});


test("creator mute preferences synchronize feed visibility and controls across browser tabs", () => {
  assert.match(frontend, /function applyCreatorMuteState\(publicId, muted\)/);
  assert.match(frontend, /value_creator_mute_sync_v1/);
  assert.match(frontend, /window\.addEventListener\("storage"/);
  assert.match(frontend, /publishCreatorMuteState\(publicId, muted\)/);
  assert.match(frontend, /Promise\.allSettled\(\[loadCreatorFollowing\(\), loadCreatorFeed\(true\)\]\)/);
  assert.match(readme, /跨标签关注状态同步/);
});
test("creator notification inbox supports bounded bulk read and unread actions for selected loaded items", () => {
  assert.match(frontend, /data-notification-card data-notification-id=/);
  assert.match(frontend, /data-notification-select/);
  assert.match(frontend, /creator-notifications-select-page/);
  assert.match(frontend, /creator-notifications-bulk-read/);
  assert.match(frontend, /creator-notifications-bulk-unread/);
  assert.match(frontend, /\.slice\(0, 10\)/);
  assert.match(frontend, /批量更新完成：成功 /);
  assert.match(frontend, /updateCreatorNotificationBulkControls/);
});
test("opening a creator notification synchronizes its card state and available actions", () => {
  assert.match(frontend, /card\.dataset\.notificationRead = "true"/);
  assert.match(frontend, /card\.querySelector\("\[data-notification-read-one\]"\)\?\.remove\(\)/);
  assert.match(frontend, /restore\.dataset\.notificationUnreadOne = openNotification\.dataset\.notificationOpen/);
  assert.match(frontend, /applyGlobalNotificationCount\(result\.unreadCount\)/);
});
test("publishing a creator comment reply clears the local draft and updates its status", () => {
  assert.match(frontend, /clearCreatorCommentDraft\(saveCreatorReply\.dataset\.saveCreatorCommentReply\)/);
  assert.match(frontend, /回复已公开，本地草稿已清理/);
  assert.match(frontend, /await loadCreatorComments\(true\)/);
});

test("creator action center aggregates owner-scoped unread notifications and unanswered comments", () => {
  assert.match(frontend, /id="creator-action-center"/);
  assert.match(frontend, /api\("\/api\/me\/notifications\?status=unread&type=all"\)/);
  assert.match(frontend, /api\("\/api\/me\/comments\?status=visible&reply=unanswered&sort=newest&offset=0"\)/);
  assert.match(frontend, /data-creator-action-center-nav="comments"/);
  assert.match(frontend, /data-creator-action-center-nav="notifications" data-task-id=/);
  assert.match(frontend, /!replyIds\.has\(item\.commentId\)/);
  assert.match(frontend, /data-creator-action-center-nav=/);
  assert.match(frontend, /loadCreatorActionCenter\(\)/);
  assert.match(frontend, /部分数据暂时无法读取/);
  assert.match(readme, /创作者待办工作台/);
});

test("creator action center never reports zero tasks when either source failed", () => {
  assert.match(frontend, /notificationData \? unread : "暂不可用"/);
  assert.match(frontend, /commentData \? unanswered : "暂不可用"/);
  assert.match(frontend, /不能将读取失败视为零待办/);
  assert.match(frontend, /id="creator-action-center-retry"/);
  assert.match(frontend, /#creator-action-center-refresh, #creator-action-center-retry/);
  assert.match(frontend, /成功读取的一侧仍正常显示/);
});

test("creator action center ignores stale overlapping refresh responses", () => {
  assert.match(frontend, /let creatorActionCenterRequest = 0/);
  assert.match(frontend, /const requestId = \+\+creatorActionCenterRequest/);
  assert.match(frontend, /requestId !== creatorActionCenterRequest/);
  assert.match(frontend, /Promise\.allSettled\(\[/);
  assert.match(frontend, /部分数据暂时无法读取/);
});

test("partial creator gallery uploads are cleaned up without discarding earlier pending uploads", () => {
  const start = frontend.indexOf('const input = event.target.closest("[data-gallery-upload]")');
  const end = frontend.indexOf('document.addEventListener("submit", async event => {', start);
  assert.ok(start >= 0 && end > start, "gallery upload handler must exist");
  const handler = frontend.slice(start, end);
  assert.match(handler, /const uploadedBefore = \(panel\.dataset\.galleryUploaded \|\| ""\)/);
  assert.match(handler, /const uploadedThisAttempt = \[\]/);
  assert.match(handler, /await deleteUnusedGalleryMedia\(uploadedThisAttempt\)/);
  assert.match(handler, /panel\.dataset\.galleryUploaded = uploadedBefore\.join\("\|"\)/);
  assert.match(handler, /typeof result\.key !== "string" \|\| !result\.key/);
});

test("creator action center refreshes after notification and comment mutations", () => {
  assert.match(frontend, /loadCreatorActionCenter\(\);\s*const card = openNotification/);
  assert.match(frontend, /loadCreatorActionCenter\(\);\s*toast\("已重新放入未读提醒"\)/);
  assert.match(frontend, /loadCreatorActionCenter\(\);\s*const changed = Math\.max\(0, Number\(result\.updated\) \|\| 0\);\s*const skipped = Math\.max\(0, ids\.length - changed\);\s*toast\("批量更新完成/);
  assert.match(frontend, /loadCreatorActionCenter\(\);\s*if \(resultLine\)/);
});

test("creator action center refreshes after successful creator reply and comment moderation", () => {
  assert.match(frontend, /await loadCreatorComments\(true\);\s*loadCreatorActionCenter\(\);\s*\} catch \(error\) \{\s*toast\(error\.status === 409 \? "这条评论已不可见/);
  assert.match(frontend, /await loadCreatorComments\(true\);\s*if \(action === "hide"\) \{\s*await loadCreatorNotifications\(true\);\s*await refreshGlobalNotificationCount\(true\);\s*\}\s*loadCreatorActionCenter\(\);\s*\} catch \(error\) \{\s*toast\(error\.status === 409 \? "评论状态已变化/);
});


test("creator content workspace exposes owner-scoped lifecycle counts and one-click status filters", () => {
  const start = worker.indexOf('url.pathname === "/api/me/posts" && method === "GET"');
  const end = worker.indexOf('url.pathname === "/api/me/notifications/unread-count"', start);
  assert.ok(start >= 0 && end > start, "creator posts route must exist");
  const route = worker.slice(start, end);
  for (const status of ["active", "hidden", "deleted"]) {
    assert.ok(route.includes("p.status = '" + status + "'"), "missing status count for " + status);
  }
  assert.match(route, /p\.creator_paused = 1 THEN 1 ELSE 0 END\), 0\) AS paused/);
  assert.match(route, /p\.creator_paused = 0 THEN 1 ELSE 0 END\), 0\) AS hidden/);
  assert.match(route, /WHERE p\.owner_hash = \?/);
  assert.match(route, /active: Number\(aggregateRow\?\.active/);
  assert.match(route, /paused: Number\(aggregateRow\?\.paused/);
  assert.match(route, /hidden: Number\(aggregateRow\?\.hidden/);
  assert.match(route, /deleted: Number\(aggregateRow\?\.deleted/);
  assert.match(frontend, /id="creator-status-active"/);
  assert.match(frontend, /id="creator-status-paused"/);
  assert.match(frontend, /id="creator-status-hidden"/);
  assert.match(frontend, /id="creator-status-deleted"/);
  assert.match(frontend, /data-creator-status-shortcut="active"/);
  assert.match(frontend, /data-creator-status-shortcut="closed"/);
  assert.match(frontend, /data-creator-status-shortcut="hidden"/);
  assert.match(frontend, /data-creator-status-shortcut="deleted"/);
  assert.match(frontend, /filter\.dispatchEvent\(new Event\("change"/);
  assert.match(readme, /创作者内容生命周期总览/);
});


test("creator content performance summary follows the active search and status filters", () => {
  assert.match(frontend, /id="creator-performance-summary"/);
  assert.match(frontend, /id="creator-performance-count"/);
  assert.match(frontend, /id="creator-performance-views"/);
  assert.match(frontend, /id="creator-performance-votes"/);
  assert.match(frontend, /id="creator-performance-average"/);
  assert.match(frontend, /const matchedCards = cards\.filter\(card => !card\.hidden\)/);
  assert.match(frontend, /data-creator-card data-post-id=/);
  assert.match(frontend, /data-views="\$\{Number\(item\.views/);
  assert.match(frontend, /data-votes="\$\{Number\(item\.votes/);
  assert.match(frontend, /matchedCards\.reduce\(\(sum, card\) => sum \+ Math\.max\(0, Number\(card\.dataset\.views/);
  assert.match(frontend, /matchedCards\.reduce\(\(sum, card\) => sum \+ Math\.max\(0, Number\(card\.dataset\.votes/);
  assert.match(frontend, /\(b\.dataset\.created \|\| ""\)\.localeCompare\(a\.dataset\.created \|\| ""\)/);
  assert.match(frontend, /\(a\.dataset\.postId \|\| ""\)\.localeCompare\(b\.dataset\.postId \|\| ""\)/);
  assert.match(readme, /创作者筛选内容表现汇总/);
});


test("creator comment inbox links each comment to its owner-scoped source post", () => {
  assert.match(frontend, /data-creator-comment-post=/);
  assert.match(frontend, /encodeURIComponent\(item\.postId\)/);
  assert.match(frontend, /item\.postId \? '<a href=/);
  assert.match(readme, /创作者评论关联内容直达/);
});


test("creator post cards show actionable performance diagnostics for each lifecycle state", () => {
  assert.match(frontend, /data-creator-diagnosis/);
  assert.match(frontend, /目前尚无浏览记录/);
  assert.match(frontend, /已有浏览但尚未收到估价/);
  assert.match(frontend, /内容已经收到估价/);
  assert.match(frontend, /内容目前被平台隐藏/);
  assert.match(frontend, /内容位于回收站/);
  assert.match(frontend, /完善标题与信息/);
  assert.match(frontend, /检查封面图片/);
  assert.match(readme, /创作者内容表现诊断/);
});


test("creator post cards show actionable performance diagnostics for each lifecycle state", () => {
  assert.match(frontend, /data-creator-diagnosis/);
  assert.match(frontend, /目前尚无浏览记录/);
  assert.match(frontend, /已有浏览但尚未收到估价/);
  assert.match(frontend, /内容已经收到估价/);
  assert.match(frontend, /内容目前被平台隐藏/);
  assert.match(frontend, /内容位于回收站/);
  assert.match(frontend, /完善标题与信息/);
  assert.match(frontend, /检查封面图片/);
  assert.match(readme, /创作者内容表现诊断/);
});

 
test("active creator post cards provide a share-and-estimate invitation with safe fallbacks", () => {
  assert.match(frontend, /data-share-creator-post=/);
  assert.match(frontend, /function shareCreatorPost\(id, button\)/);
  assert.match(frontend, /navigator\.share\(\{ title: "Worther 值不值｜生活选择的判断社区"/);
  assert.match(frontend, /navigator\.clipboard\.writeText\(payload\)/);
  assert.match(frontend, /error\?\.name === "AbortError"/);
  assert.match(frontend, /data-share-creator-post=/);
  assert.match(readme, /创作者内容分享与估价邀请/);
});

 
test("public creator pages make every public post directly shareable", () => {
  assert.match(frontend, /data-share-public-post=/);
  assert.match(frontend, /async function sharePublicCreatorPost\(id, button\)/);
  assert.match(frontend, /来看看这条公开内容，并参与社区估价/);
  assert.match(frontend, /function renderPublicCreator\(publicId\)/);
  assert.match(frontend, /加载更多公开内容/);
});

test("hiding creator comments refreshes notification inbox, global unread badge, and action center", () => {
  const start = frontend.indexOf('const bulkCommentAction = event.target.closest("#creator-comments-bulk-hide, #creator-comments-bulk-restore")');
  const end = frontend.indexOf('const saveCreatorReply = event.target.closest("[data-save-creator-comment-reply]")', start);
  assert.ok(start >= 0 && end > start);
  const bulk = frontend.slice(start, end);
  assert.match(bulk, /if \(action === "hide"\)[\s\S]*?await loadCreatorNotifications\(true\)[\s\S]*?await refreshGlobalNotificationCount\(true\)/);
  assert.match(bulk, /loadCreatorActionCenter\(\)/);
  const singleStart = frontend.indexOf('const commentAction = event.target.closest("[data-creator-comment-action]")');
  const singleEnd = frontend.indexOf('const refresh = event.target.closest("#creator-media-refresh")', singleStart);
  assert.ok(singleStart >= 0 && singleEnd > singleStart);
  const single = frontend.slice(singleStart, singleEnd);
  assert.match(single, /if \(action === "hide"\)[\s\S]*?await loadCreatorNotifications\(true\)[\s\S]*?await refreshGlobalNotificationCount\(true\)/);
});

test("creator comment replies remain owner-scoped during the final conditional update", () => {
  const start = worker.indexOf("const creatorCommentReplyMatch");
  const end = worker.indexOf("const creatorCommentActionMatch", start);
  assert.ok(start >= 0 && end > start, "creator reply route must exist");
  const route = worker.slice(start, end);
  assert.ok(route.includes("WHERE c.id = ? AND p.owner_hash = ?"), "initial lookup must be owner-scoped");
  assert.ok(route.includes("AND EXISTS (SELECT 1 FROM posts p WHERE p.id = post_comments.post_id AND p.owner_hash = ?)"), "final write must re-check ownership");
  assert.ok(route.includes(".bind(content, commentId, ownerHash)"), "final write must bind the verified owner hash");
  assert.match(route, /env\.DB\.batch\(\[[\s\S]*?UPDATE post_comments SET creator_reply[\s\S]*?UPDATE creator_notifications SET read_at[\s\S]*?changes\(\) = 1/);
  assert.match(route, /COMMENT_STATE_CONFLICT/);
  assert.match(route, /COMMENT_NOT_VISIBLE/);
});


test("single-comment moderation rechecks creator ownership in the final conditional update", () => {
  const start = worker.indexOf("const creatorCommentActionMatch");
  const end = worker.indexOf('if (url.pathname === "/api/me/analytics"', start);
  assert.ok(start >= 0 && end > start);
  const route = worker.slice(start, end);
  assert.ok(route.includes("p.owner_hash = ?"), "initial lookup and final update must both be owner-scoped");
  assert.ok(route.includes("AND EXISTS (SELECT 1 FROM posts p WHERE p.id = post_comments.post_id AND p.owner_hash = ?)"));
  assert.ok(route.includes(".bind(nextStatus, commentId, expected, ownerHash)"), "state update must bind the verified owner hash");
  assert.ok(route.includes("const results = await env.DB.batch(statements)"), "comment and notification state must commit atomically");
  assert.ok(route.includes('if (action === "hide")'), "only hiding comments should resolve unread notifications");
});

test("late estimate submission completion never navigates the visitor away from their current page", () => {
  const start = frontend.indexOf("async function submitBid(event, id)");
  const end = frontend.indexOf("\nfunction shareText", start);
  assert.ok(start >= 0 && end > start, "estimate submission handler must exist");
  const handler = frontend.slice(start, end);
  assert.match(handler, /if \(isCurrentDetail\(id\)\) render\("detail", id\)/);
  assert.doesNotMatch(handler, /\n\s*render\("detail", id\);\n\s*const refreshedPost/);
  assert.doesNotMatch(handler, /await loadPosts\(\)/, "an estimate must not reset the visitor's loaded discovery pages");
  assert.match(handler, /cachedPost\.votes = voteCount/);
  assert.match(handler, /cachedPost\.revealed = revealed/);
  assert.match(handler, /if \(isCurrentDetail\(id\)\) render\("detail", id\)/);
  assert.match(handler, /估价已提交！目前已有/);
});

test("visitor comment refresh uses the first-page endpoint and recovers after a stale in-flight render", () => {
  assert.match(frontend, /await renderComments\(post\.id\);/);
  assert.doesNotMatch(frontend, /await renderComments\(post\.id, 0\);/);
  assert.match(frontend, /replacementList !== list && replacementList\.dataset\.postId === postId/);
  assert.match(frontend, /Once the old request releases its lock/);
});

test("visitor comment refresh requests are queued while the same post is already loading", () => {
  assert.match(frontend, /const commentRefreshPending = new Set\(\)/);
  assert.match(frontend, /if \(commentLoading\.has\(postId\)\) \{[\s\S]*?if \(!cursor\) commentRefreshPending\.add\(postId\)/);
  assert.match(frontend, /const refreshPending = commentRefreshPending\.delete\(postId\)/);
  assert.match(frontend, /if \(refreshPending && currentPage === "detail" && replacementList\?\.dataset\.postId === postId\)[\s\S]*?void renderComments\(postId\)/);
  assert.match(frontend, /A successful submit\/delete requested a first-page refresh while this request held the lock/);
});

test("creator comment inbox search is debounced to protect rate limits while filters stay immediate", () => {
  assert.match(frontend, /let creatorCommentsSearchTimer = null/);
  assert.match(frontend, /event\.target\.matches\("#creator-comments-search"\)[\s\S]*?clearTimeout\(creatorCommentsSearchTimer\)[\s\S]*?setTimeout\(\(\) => loadCreatorComments\(true\), 280\)/);
  assert.match(frontend, /#creator-comments-status, #creator-comments-reply, #creator-comments-sort/);
  assert.doesNotMatch(frontend, /if \(event\.target\.matches\("#creator-comments-search"\)\) \{ loadCreatorComments\(true\); return; \}/);
  assert.match(readme, /评论收件箱搜索输入采用短延迟合并请求/);
  assert.ok(frontend.includes('clearTimeout(creatorCommentsSearchTimer); creatorCommentsSearchTimer = null; loadCreatorComments(true)'));
});


test("duplicate estimate responses refresh the detail into its already-estimated state", () => {
  assert.match(frontend, /error\.code === "ALREADY_BID" && isCurrentDetail\(id\)/);
  assert.match(frontend, /await render\("detail", id\)/);
  assert.match(frontend, /post\.viewerHasEstimated/);
  assert.match(frontend, /感谢你的参与，你已经提交过这条内容的估价/);
  assert.match(frontend, /你的个人报价不会公开/);
});

