# Worther 上线运行手册

> 目标：把开发分支安全地变成可公开运营的产品。本文是执行清单，不代表任何步骤已经完成。

## 当前发布基线

- 仓库：`jerrywu27/value`
- 开发分支：`dev/architecture-foundation`
- 当前发布 PR：[#1](https://github.com/jerrywu27/value/pull/1)
- 当前部署形态：Cloudflare Workers + Static Assets + D1
- Worker 配置：`wrangler.jsonc`
- Worker 入口：`src/worker.js`，业务逻辑：`src/index.js`
- 静态站点：`public/`
- 数据库迁移：`migrations/`，当前共 44 个迁移文件（0001–0044）

## 开发体验区

开发预览必须同时具备 `COMMUNITY_MODE=sandbox` 和 `PREVIEW_COMMUNITY`。确认 `/api/readiness` 返回 `sandbox:true` 和 `ready:true` 后才可进行体验区写入测试。每个预览环境共用一个 SQLite Durable Object，首次使用时在事务内运行迁移并添加带【示例】的帖子。体验区数据公开可见，仅使用合成内容，不导入正式站。没有 R2 和管理员密钥，不支持图片上传和管理员审核。

新增 SQL 文件时同步更新 `src/preview-schema.js` 的导入和列表，运行 `npm run test:acceptance`。体验区覆盖产品流程。上线前仍需独立 D1、R2 和 Turnstile 验收，不能将体验区结果当作生产环境的迁移或容量验证。

## 发布前必须完成（阻断项）

### 1. 固定发布候选版本

- [ ] 确认 PR 的 head SHA 与最终准备发布的提交完全一致。
- [ ] 确认该 SHA 的 GitHub Actions CI 全部成功；不能用旧提交的绿灯替代。
- [ ] 确认 Cloudflare Preview 对应同一 SHA，记录 Preview URL 和部署时间。
- [ ] 完成真实浏览器验收：桌面、窄屏手机、中文、英文、键盘操作。
- [ ] 检查浏览器 Console、Network、Worker 日志；记录所有失败请求。

### 2. 核对 Cloudflare 资源与环境变量

在 Cloudflare Dashboard 核实目标 Worker、D1 数据库和绑定，不要仅凭配置文件中的名称推定资源一定正确。当前 `wrangler.jsonc` 中 D1 绑定仅声明了 `database_name` / `database_id`，没有声明独立的 Preview D1 ID；在确认 Cloudflare PR Preview 实际绑定目标前，禁止对 Preview 执行写入型验收或迁移，也绝不能把 Preview 名称当作独立数据库的证据。

- [ ] 确认 `DB` 绑定指向预期的 D1 数据库。
- [ ] 确认静态 Assets 绑定为 `ASSETS`。
- [ ] 配置至少 32 字符的 `ADMIN_TOKEN` Worker Secret，并安全保存。
- [ ] 创建 Turnstile Widget，将 Preview/正式域名加入允许主机名。
- [ ] 配置 `TURNSTILE_SITE_KEY`（公开变量）和 `TURNSTILE_SECRET_KEY`（Worker Secret）。
- [ ] 配置 `TURNSTILE_REQUIRED=true`；确认服务端验证失败时发布、报价、举报均被拒绝。
- [ ] 如启用主机名校验，设置与实际域名一致的 `TURNSTILE_HOSTNAME`。
- [ ] 确认没有把任何 Secret 写入 Git、前端 HTML、日志或公开 API 响应。

### 3. D1 迁移——必须先 Preview，禁止盲目执行生产迁移

当前迁移文件为：

```text
0001_initial.sql
0002_prevent_duplicate_bids.sql
0003_unique_post_views.sql
0004_normalize_identity_columns.sql
0005_api_rate_limits.sql
0006_post_reports.sql
0007_admin_audit_log.sql
0008_bid_statistics_index.sql
0009_post_currency.sql
0010_exact_money_minor_units.sql
0011_stable_discovery_pagination.sql
0012_discovery_filter_indexes.sql
0013_post_comments.sql
0014_valuation_history_index.sql
0015_market_intelligence_indexes.sql
0016_creator_ownership.sql
0017_comment_reactions.sql
0018_comment_reports.sql
0019_creator_public_profiles.sql
0020_post_media.sql
0021_saved_posts.sql
0022_creator_follows.sql
0023_post_media_gallery.sql
0024_creator_analytics_time_index.sql
0025_creator_feed_index.sql
0026_creator_comment_replies.sql
0027_creator_notifications.sql
0028_comment_thread_indexes.sql
0029_notification_order_index.sql
0030_creator_valuation_reveals.sql
0031_unique_reveal_notifications.sql
0032_active_creator_count_index.sql
0033_creator_follow_mutes.sql
0034_restore_notification_order_index.sql
0035_creator_public_discovery_index.sql
0036_creator_unread_comment_notification_unique.sql
0037_reusable_post_media_assets.sql
0038_media_deletion_tombstones.sql
0039_creator_pause_state.sql
0040_voter_estimate_history.sql
0041_creator_outcomes.sql
0042_post_evidence.sql
0043_saved_watch_state.sql
0044_post_intents.sql
```

执行规则：

1. 先确认 Preview D1 是独立测试数据库，且没有生产用户数据。
2. 对照数据库当前已应用迁移记录，确定真正缺失的迁移；不要对已执行迁移重复执行。
3. 按编号顺序逐个或按经过验证的批次执行 Preview 迁移。
4. 每个迁移批次后运行数据库迁移测试，并验证关键表、索引、约束和数据回填。
5. 在 Preview 完整走通发布、报价、评论、举报、关注、通知、创作者资料、媒体、收藏、分析和管理员审核。
6. 生产迁移前备份/确认恢复策略、维护窗口和回滚边界；对不可逆的数据变更先做演练。
7. 只有 Preview 验证通过且确认生产目标数据库无误后，才安排生产迁移。不要把 CI 中的 SQLite 测试当成 Cloudflare D1 已迁移的证据。迁移 0030/0031 尤其影响创作者揭晓通知，迁移 0032/0033 分别补充活跃创作者计数索引与关注静音状态；迁移 0034 修复通知列表稳定排序索引，并覆盖已执行旧迁移的数据库。必须核对实际 D1 的 `d1_migrations` 记录、索引和关注静音字段状态。 迁移 0036 在清理历史重复未读评论通知后，为每位创作者每条内容建立唯一未读提醒约束，防止并发评论重复生成待办通知。

## Preview 端到端验收

- [ ] `GET /api/health` 返回健康状态；D1 不可用时应明确失败而不是假健康。
- [ ] 首次访问可加载首页、静态资源与配置接口。
- [ ] 新用户可以发布内容；缺少/伪造 Turnstile token 时写入被拒绝。
- [ ] 用户可以提交报价；重复报价被数据库约束阻止。
- [ ] 未达 5 份有效报价时，不泄露价格统计或发布者心理价。
- [ ] 达到揭晓门槛后，统计、深度报告、历史趋势与分享内容一致。
- [ ] 搜索、分类、币种、排序、分页和分享链接可用。
- [ ] 评论、回复、有帮助、举报的权限和限流符合预期。
- [ ] 创作者资料、关注、动态、通知未读数和恢复码流程可用。
- [ ] 图片上传/读取、相册、收藏、数据导出和经营分析可用。
- [ ] 管理员接口无凭据时拒绝访问；有效凭据可查看审核队列和审计记录。
- [ ] 检查跨用户隔离：A 用户不能读取或修改 B 用户的私有创作者数据。
- [ ] 检查隐藏、暂停、删除内容不会通过详情、分享页、站点地图或搜索接口重新公开。
- [ ] 检查页面无未处理 JS 错误、明显布局溢出、无效链接和错误语言残留。

## 中国大陆可达性与合规验收

Cloudflare 全球 Preview 可访问，不代表中国大陆各运营商网络均可访问。

- [ ] 用中国大陆不同运营商的真实网络测试 DNS、TLS、首页、静态资源、API、图片和 Turnstile。
- [ ] 分别测试微信内置浏览器、常见 Android 浏览器和 iOS Safari。
- [ ] 检查分享卡片在微信等平台的抓取效果；不能假设所有平台都支持同一种元数据。
- [ ] 在决定国内服务器、域名备案或 CDN 迁移前，先核对业务主体、数据存储、隐私政策、用户生成内容治理和适用监管要求。
- [ ] 如迁移国内基础设施，制定数据迁移、DNS 切换、回滚和停机窗口方案；不可直接切换生产流量。

## 正式发布与回滚

- [ ] 选定通过全部验收的不可变提交 SHA。
- [ ] 再次确认该 SHA 的 CI 与 Preview 部署成功。
- [ ] 生产 D1 迁移按已演练方案执行，并记录每个迁移编号。
- [ ] 配置正式域名、HTTPS、Secrets、Turnstile 主机名和 Worker 路由。
- [ ] 部署 Worker 与静态资源，验证 `/api/health`、首页、发布、报价和分享。
- [ ] 发布后持续观察错误率、延迟、限流命中、D1 错误和 Turnstile 失败率。
- [ ] 保留上一个可用 Worker 版本与静态资源版本；明确数据库迁移不可简单随 Worker 回滚。
- [ ] 若出现数据一致性或权限问题，优先关闭相关写入/功能并保全日志，不要用未经验证的逆向 SQL 强行回滚。

## 上线后的增长与商业验证

首发阶段先验证一个清晰闭环，而不是同时铺开所有功能：

1. 用户通过分享链接进入一条具体内容。
2. 用户能在几秒内理解“独立估价、人数达标后揭晓”的玩法。
3. 用户完成一次估价，并看到可信、可解释的群体结果。
4. 用户愿意把结果分享给新的参与者。
5. 平台能观测访问 → 参与 → 揭晓 → 分享的漏斗。

每周至少复盘：有效发布数、每条内容的报价参与数、达到揭晓门槛的比例、分享访问占比、次周回访、举报率、挑战失败率。区分真实数据和估算值，不用虚构用户数或成交额。

商业化先从可验证的商家合作需求开始；在没有真实合作方、明确报价、支付和履约流程前，不显示“已开通支付”“已获得收益”或虚构广告/佣金承诺。任何商业合作入口都应明确说明数据用途、联系渠道和隐私处理方式。

## 发布状态记录

| 项目 | 状态 |
|---|---|
| 最新开发提交 CI | 2026-12-23：`0a3eec5b919f15db5e73fb6dad7cc2ea466b838a` 的 [PR CI run 51334542458](https://github.com/jerrywu27/value/actions/runs/51334542458) 全部成功；仅代表该基线 SHA，修复批次的 CI 须另行确认 |
| Cloudflare Preview | **已部署基线 SHA，尚未完成远端端到端验收**。PR 机器人确认 `0a3eec5` 部署记录：[Preview](https://81753b0d-value.2117162595.workers.dev)。2026-12-24 UTC 对该 URL 的 `/api/health` 只读请求返回 200，D1 连通；并不证明绑定隔离、完整迁移或新修复批次已部署。真实远端浏览器验收仍需进行 |
| Preview D1 绑定 | 开发体验区使用独立 Durable Object SQLite，未绑定独立 D1。禁止对未确认的 D1 写入或迁移 |
| 真实浏览器 E2E | 本地浏览器已验证桌面发布、图片、移动端英文分享/估价及键盘搜索；远端仍待执行，须覆盖 Console、Network、实际资源和关键业务链路 |
| Preview D1 全量迁移 | 尚待执行；先确认独立数据库及已应用迁移记录 |
| 生产 D1 迁移 | 尚未确认执行；禁止跳过 Preview 直接迁移 |
| Turnstile 正式配置 | 尚待 Dashboard 核实；未确认 Secret/hostname/强制模式前不得宣称反机器人挑战已正式启用 |
| 生产部署 | 尚未确认；PR #1 继续保持 Draft，不合并、不部署 |
| 中国大陆多运营商测试 | 尚待执行 |
| 商业收款/结算 | 尚未接通，不可对外宣称已支持 |

- `0037_reusable_post_media_assets.sql` — 将 post_media 的唯一约束改为 `(media_key, post_id)`，支持同一创作者资产跨内容复用；保留每条内容图片位置唯一、最多 6 张与帖子删除级联。执行前必须在隔离 D1 Preview 验证数据重建及旧图库保留。


### 图库资产与内容展示一致性（2026-12-23）
- 内容详情按 `post_media.position` 排序后输出图库，封面取排序后的第一张；旧内容继续使用 `posts.image_key` 回退。
- 迁移 0037 支持同一资产跨内容复用；删除某条内容不会删除仍被其他内容引用的 R2 对象。
- Preview 验收需覆盖：旧封面回填、跨内容复用、同内容图片顺序、封面切换、删除/恢复内容后图片保留，以及仅删除未引用资产。
- R2 对象删除与 D1 引用检查并非跨服务事务；服务端 409 引用保护可防止普通误删，但不能宣称跨服务操作具备原子性。

## 本地隔离发布验收（新增 CI 门禁）

执行 `npm install --ignore-scripts --no-audit --no-fund` 后，运行 `npm run test:acceptance`。脚本新建一次性目录与纯本地 D1/R2 绑定（不读取生产 Wrangler 配置，不使用真实资源 ID），通过 Wrangler `--local` 应用迁移清单，并在 Cloudflare 的 workerd/Miniflare 运行时通过真实 D1/R2 请求跑通关键业务，结束时删除所有合成数据。自动化 CI 同样执行该测试；任一断言失败会使 CI 失败。

验收内容包括数据库迁移账本、原图上传及字节一致性、跨帖子复用与删除保护、暂停/软删除/恢复/重新公开以及平台审核不可绕过、五份估价揭晓与重复报价保护、讨论和回复分页、关注/收藏/通知、经营数据、发现搜索与审核审计、外键完整性。

真实浏览器可选验收：安装 Python Playwright 与 Chromium 后运行 `RUN_BROWSER=1 npm run test:acceptance`；如使用已安装的 Chromium，可通过 `CHROMIUM_EXECUTABLE` 指定可执行文件。浏览器测试同样只连接脚本创建的 localhost 实例，会检查桌面发布图片并跳详情、移动端英文分享入口与估价、搜索快捷键、页面横向溢出和未处理 JS/HTTP 5xx。

本轮本地验收暴露并修复：
- 真实 D1 的 `bids.id` 是非空主键，提交估价时必须生成 UUID；旧代码遗漏此列，导致核心估价接口 500。
- 原始 `posts.status` 只接受 `active/hidden/deleted`，旧版暂停/恢复写入 `closed` 会报 500。迁移 0039 用新增的 `creator_paused` 标记区分创作者暂停与平台审核隐藏；不重建帖子表，不触发外键级联删除。保留对外创作者 API `closed` 状态。平台隐藏清除暂停标记，创作者不能自行解禁。
- 发布成功处理器把新内容 ID 声明在 try 块内部、在块外使用，导致真实浏览器成功写入后无法跳转；已修复并增加回归覆盖。
- 讨论分页和 100 项媒体资产列表复用编号绑定参数，评论举报状态按批查询，不会因重复绑定或高回复量超出 D1 参数上限。

**重要：** 以上是本地验收。真实 Cloudflare Preview 的 D1/R2 资源隔离、迁移 0039 至 0044、Turnstile 正式配置、真实网络及远程浏览器验收仍需在 Cloudflare 控制台核实；生产资源未经核实，不执行任何写入或迁移。

## 我的估价与无图发布验收

- [ ] 在隔离的 Preview D1 上应用 `0040_voter_estimate_history.sql`。核对 `bids.reveal_seen_at` 和 `idx_bids_voter_history`，对照迁移前后的报价总数。旧报价保留，旧结果初始为未读。回退应用版本可以保留这两个新增对象。
- [ ] 分别用创作者、估价访客、其他浏览器访问「我的估价」。确认创作者恢复码不能读取访客记录，邀请链接不带个人金额。核对未满五份时的隐藏状态和第五份之后的中位数、差额、完整报告、单条与批量已读。
- [ ] 暂停或审核隐藏一件测试内容。刷新后列表与计数均应排除该内容。旧页面尝试标记已读不得改变记录。
- [ ] 检查 `/api/config` 的 `mediaEnabled`。无绑定时验证纯文字发布、英文分类、清空草稿、连续提交和创作者中心。需要图片时核实独立的 `MEDIA` R2 绑定，并实际上传、读取及清理测试图片。
- [ ] 分别用中文与英文测试「帮人揭晓」。同一筛选链接在不同浏览器下应排除各自已参与或自己发布的内容。

## 预览库结构检查

访问预览地址的 `/api/readiness` 检查公开目录、发布、估价和收藏依赖的关键列。此接口只读，返回布尔值。`/api/health` 只能确认连接，两个检查均不能代替迁移账本和资源隔离核验。

在 workers.dev 上，若基础目录可用但其余关键结构不完整，网页会进入只读浏览模式，仅显示公开标题、分类与浏览次数。界面不提供发布或估价入口。该模式只影响页面展示，不会变更后端权限。检查隔离的预览库迁移状态、应用缺失迁移后，点击「重新检查」恢复完整页面。

- [ ] 在已核实隔离的测试库应用 0041 后，用合成账号验证成交复盘默认私有、五份真实估价揭晓、暂停自动收回公开授权、恢复后不自动再公开、编辑冲突及删除。0041 只增加记录表、索引与状态触发器，不修改旧帖子和报价。回退应用可保留新表；不要删除用户记录。

- [ ] 在已确认隔离的测试库应用 0042，核对旧帖子仍可盲估；验证带规格和限制的发布、搜索与举报，编辑后已有估价保持并出现提示。只新增六个字段，无数据回填；回退应用版本保留新增字段。

- [ ] 在独立测试库执行 0043，核对旧收藏总数和创建时间不变，基线进度按实际最多五份估价计算；验证新收藏不产生历史假提醒、跨过四/五份阈值及信息卡更改、过期回执与额度并发、隐藏内容不泄露且可清理。回退应用可保留新增字段和触发器。

- [ ] 在独立测试库执行 0044：旧内容默认不接收意向。合成身份验证主动开启、实际五份估价门槛、去标识私有收件台、撤回、已读、关闭与审核隐藏后不自动恢复。验证并发关停、访客30条/内容100条待处理意向的原子上限。0044 增加字段、表、索引和触发器；保留已授权记录，不能将意向作为订单、合同、收费或成交。
