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
- 数据库迁移：`migrations/`，当前共 60 个迁移文件（0001–0060）；编辑核对单不需要新增迁移

## 开发体验区

开发预览必须同时具备 `COMMUNITY_MODE=sandbox` 和 `PREVIEW_COMMUNITY`。确认 `/api/readiness` 返回 `sandbox:true` 和 `ready:true` 后才可进行体验区写入测试。每个预览环境共用一个 SQLite Durable Object，首次使用时在事务内运行迁移并添加带【示例】的帖子。体验区数据公开可见，仅使用合成内容，不导入正式站。没有 R2 和管理员密钥，不支持图片上传和管理员审核。

新增 SQL 文件时同步更新 `src/preview-schema.js` 的导入和列表，运行 `npm run test:acceptance`。体验区覆盖产品流程。上线前仍需独立 D1、R2 和 Turnstile 验收，不能将体验区结果当作生产环境的迁移或容量验证。

## 发布前必须完成（阻断项）

- [ ] 直接打开生活提问、实测、估价邀请与评论，不要只看首页。按[投稿可用性与草稿验收](PARTICIPATION_READINESS.md)在受限环境确认不能发送、在开放环境验证人工提交，模拟掉线后要能保存/恢复自己的文字且不会自动重发。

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
0045_owner_credentials.sql
0046_discussion_inbox.sql
0047_interest_details.sql
0048_search_alerts.sql
0049_blind_estimate_notes.sql
0050_creator_experiments.sql
0051_post_taxonomy.sql
0052_practice_context.sql
0053_valuation_factors.sql
0054_price_duels.sql
0055_topic_recent_index.sql
0056_value_museum.sql
0057_museum_tour_consent.sql
0058_life_notes.sql
0059_life_circles.sql
0060_life_editorial_covers.sql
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
- [ ] 创作者资料、关注、动态、通知未读数、独立安全备份、跨浏览器恢复与退出流程可用。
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

**重要：** 以上是本地验收。真实 Cloudflare Preview 的 D1/R2 资源隔离、目标库完整迁移账本至 0060、Turnstile 正式配置、真实网络及远程浏览器验收仍需在 Cloudflare 控制台核实；生产资源未经核实，不执行任何写入或迁移。

## 我的估价与无图发布验收

- [ ] 在隔离的 Preview D1 上应用 `0040_voter_estimate_history.sql`。核对 `bids.reveal_seen_at` 和 `idx_bids_voter_history`，对照迁移前后的报价总数。旧报价保留，旧结果初始为未读。回退应用版本可以保留这两个新增对象。
- [ ] 分别用创作者、估价访客、其他浏览器访问「我的估价」。确认创作者恢复码不能读取访客记录，邀请链接不带个人金额。核对未满五份时的隐藏状态和第五份之后的中位数、差额、完整报告、单条与批量已读。
- [ ] 暂停或审核隐藏一件测试内容。刷新后列表与计数均应排除该内容。旧页面尝试标记已读不得改变记录。
- [ ] 检查 `/api/config` 的 `mediaEnabled`。无绑定时验证纯文字发布、英文分类、清空草稿、连续提交和创作者中心。需要图片时核实独立的 `MEDIA` R2 绑定，并实际上传、读取及清理测试图片。
- [ ] 分别用中文与英文测试「帮人揭晓」。同一筛选链接在不同浏览器下应排除各自已参与或自己发布的内容。

## 预览库结构检查

访问预览地址的 `/api/readiness` 检查公开目录、发布、估价和收藏依赖的关键列。此接口只读，返回布尔值。`/api/health` 只能确认连接，两个检查均不能代替迁移账本和资源隔离核验。

在所有站点域名上，若基础目录可用但其余关键结构不完整，网页会进入只读浏览模式，仅显示公开标题、分类与浏览次数。界面不提供发布或估价入口。真实 Worker 发布入口还会拒绝业务写入和会产生写入的 GET；所有域名均以实际就绪状态为准。完整迁移但未开启正式写入时仍处于目录模式。独立沙盒不受正式站门禁限制。

- [ ] 在已核实隔离的测试库应用 0041 后，用合成账号验证成交复盘默认私有、五份真实估价揭晓、暂停自动收回公开授权、恢复后不自动再公开、编辑冲突及删除。0041 只增加记录表、索引与状态触发器，不修改旧帖子和报价。回退应用可保留新表；不要删除用户记录。

- [ ] 在已确认隔离的测试库应用 0042，核对旧帖子仍可盲估；验证带规格和限制的发布、搜索与举报，编辑后已有估价保持并出现提示。只新增六个字段，无数据回填；回退应用版本保留新增字段。

- [ ] 在独立测试库执行 0043，核对旧收藏总数和创建时间不变，基线进度按实际最多五份估价计算；验证新收藏不产生历史假提醒、跨过四/五份阈值及信息卡更改、过期回执与额度并发、隐藏内容不泄露且可清理。回退应用可保留新增字段和触发器。

- [ ] 在独立测试库执行 0044：旧内容默认不接收意向。合成身份验证主动开启、实际五份估价门槛、去标识私有收件台、撤回、已读、关闭与审核隐藏后不自动恢复。验证并发关停、访客30条/内容100条待处理意向的原子上限。0044 增加字段、表、索引和触发器；保留已授权记录，不能将意向作为订单、合同、收费或成交。


## 发布安全门禁（代码已实现；实际生产操作仍需授权）

**当前正式站不能从 main 的仓库状态推断数据库状态。** 仓库 base commit `a94a646324952233a3349fb0c9f980f87cc467d2` 仅有前三个迁移；`scripts/legacy-baseline.json` 固定了实际 Git 文件的 SHA-256。历史 API 与这些 SQL 存在列名差异；旧部署可能经过手工修复。不要假设生产恰好是三迁移，也不要运行重复的迁移或修改历史 SQL 来掩盖问题。

- 实际部署入口 `src/worker.js` 在正式模式默认只开放公开目录、健康、就绪检查和允许的纯公共读接口；其他业务请求（包括会建立身份、写入限流记录的 GET）返回 503 `RELEASE_READ_ONLY`。网页在任意域名清楚显示只读状态。完整 schema 可继续用已审核、纯只读的公开列表、发现和详情路由；不完整 schema 只允许基础公开目录等基础读取。
- 正式开放要求 `PUBLIC_WRITES_ENABLED=true`，实际 `DB/ASSETS`、`TURNSTILE_REQUIRED=true`、真实 Site Key 与 Secret、与访问主机一致的 `TURNSTILE_HOSTNAME`、至少32字符的管理员 Secret、全部应用表/列/命名索引/触发器，以及完整有序的 D1 迁移账本。R2 是可选媒体能力；未绑定时纯文字模式仍可上线。配置存在并不能证明是真正的资源、可用验证码或实际生产备份。
- `/api/readiness` 返回结构布尔值、`releaseMode`（正式 `catalog/public`，沙盒 `sandbox`），不返回 Secret、账号、数据库标识或用户记录。带有效管理员 Bearer 的 GET `/api/admin/release-preflight` 额外返回各配置检查和账本是否完整，只返回布尔值和固定说明；不要在聊天、URL、命令历史或截图泄露真实凭据。可在受控终端用安全输入和 stdin curl config 传递，不写入文件/历史。
- 新迁移后必须同步 `src/preview-schema.js` 并执行 `python scripts/release-manifest.py > src/release-manifest.js`，CI 对照所有迁移检查清单一致性。发布门禁每次业务请求检查元数据和账本，不依赖过期的客户端状态。

### 离线预检与真实本地升级演练

`npm run test:upgrade` 是 CI 的实际入站 Worker 验收：验证 main 的前三个迁移字节，先由 Wrangler **--local** 应用到一次性 D1、填入合成历史帖子（公开/隐藏/删除）、旧访客与规范化估价身份、金额、围观记录，再停止实例、在同一持久化本地库应用其余迁移。核验旧行、编号、身份、金额分单位、时间戳、未绑定旧创作者、外键和账本，验证正式只读、完整配置与主机、缺失依赖、实际服务器防绕过和旧访客已读操作。没有生产数据或远程资源。可选 RUN_BROWSER=1 同时检查只读页面及既有沙盒完整业务。

对经授权取得的**本地 SQLite 副本**（不要直接使用正在运行的线上库），运行：

```sh
python scripts/release-preflight.py /path/to/authorized-copy.sqlite
```

如果导出的副本不含 `d1_migrations`，需要从同一数据库另行核实并导出完整、按执行顺序的迁移名，再用 `--ledger-file verified-names.txt`（每行一个名字）。缺失、未知或非连续账本、结构与账本不一致、旧匿名身份冲突或异常时间都会阻断，不会自动删行或猜测身份。脚本只读打开源文件，在临时 SQLite 副本上演练缺失迁移，验证应用结构、外键、金额、核心行及现有字段完整性；0036 规范明确保留每组一条旧未读评论通知。只输出布尔值、迁移名和非敏感阻断类型，不输出个人记录或数据指纹。必须保留原始备份并实际演练恢复，不从预检成功推断线上可写。

### 推荐的首次正式启用顺序（等待明确授权）

1. 固定候选 SHA、CI 和沙盒，核实真实生产目标/独立测试资源。批准维护窗口，在旧 main 仍运行时不能依赖新代码的写入开关；先安排明确停写或批准部署新候选的默认目录模式，确认正式业务写入返回 503。
2. 在停写状态取得并核实备份、迁移账本、数据库标识与恢复点，在有权限的隔离环境演练备份恢复；本地副本执行上述预检。出现阻断就停下来处理，尤其是旧字段人工变化。
3. 仅经批准依账本应用实际缺失的生产迁移。保持目录模式；核对数据、完整账本、外键、两个检查端点和授权管理接口。真实 Turnstile 的主机名/无效 token/有效 token（人工测试）与 R2（若启用）在隔离环境先验收。
4. 只有运营方明确判断可上线并批准才在预期正式主机配置 PUBLIC_WRITES_ENABLED=true。必要时撤回该开关，立即恢复受限模式。迁移 0004 已重建匿名身份表；**不要将改造后的数据库直接交回旧 main 写入器**。回退优先停写并使用匹配当前 schema 的兼容候选；如确需恢复旧备份，须在授权维护窗口处理备份后产生的真实数据、验证恢复对象与影响，再恢复服务。没有已验证备份恢复方案不得上线。


### 0045 身份安全验收
- [ ] 仅在独立合成测试库验证历史 UUID 归属与旧恢复码升级：同 owner_hash 的内容、收藏、关注、通知、意向、图片等不修改归属；旧 Cookie 与已用码在激活后拒绝授权。
- [ ] 验证新键只显示一次、候选 15 分钟期限、显式保存后激活、哈希落库、响应 no-store、提交 JSON 与来源校验、无 URL/日志/公开接口凭据；并发恢复和更换只能一方成功。恢复后旧会话失效，新估价身份不随恢复迁移。
- [ ] 本地退出/切换仅清理确认范围内浏览器缓存，保留服务器数据。已无有效会话且无恢复码时没有人工找回承诺。真实环境不要采集用户恢复码。
- [ ] **不可回退至会忽略 owner_credentials 的历史应用版本。** 0045 激活后旧版将重新相信被吊销 UUID；回滚只能使用保留统一身份校验的兼容构建并首先关闭公开写入。任何真实数据库恢复需独立批准，不能重放旧凭据或抹去较新的吊销记录。

### 0046 讨论与回访验收

- [ ] 在隔离副本上核对升级前后评论数、回复内容和时间。已有创作者回复从版本 1 开始，已有社区回复和创作者回复初始未读。确认旧版隐藏记录维持隐藏，且创作者无法自行重新展示。
- [ ] 检查 `idx_comments_by_participant` 和 `comment_hide_resolve_notices`，核对就绪检查中的 `discussions`、`complete` 和迁移清单。只读模式须拒绝个人列表和已读写入。
- [ ] 用不同浏览器分别扮演留言者、其他访客和创作者。检查未读、编辑后再次提醒、旧标签页、跳转及公开跟进。撤回主评论后核对通知、公开列表与待办。平台已处理的评论不能由创作者恢复。
- [ ] 回滚时保留评论隐藏来源和恢复权限校验，避免使用忽略 `creator_hidden` 的旧管理接口。

### 0047 意向发现和回应验收

- [ ] 核对新增字段 `topic`、`response_code`、索引 `posts_open_intake` 和触发器 `intents_clear_closed_response`。检查原意向的版本和已读状态，原作品的接收设置应保持不变。
- [ ] 用不同浏览器身份验证默认不勾选、草稿恢复不授权、满五份真实估价才可发现、创作者不能给自己登记。验证只读模式阻断意向筛选与私有处理。
- [ ] 验证按作品、类型和关注点筛选，确认同一作品的 20 条批量处理。撤回一条后旧批次应全部拒绝。核对两位访客只看到各自回应，关停后不会沿用旧回应。核对公开详情、分享和行情未包含意向记录。

### 0048 搜索订阅与回访验收

- [ ] 确认迁移账本、`checks.searches` 与 `checks.complete`。核对 `saved_searches`、`discovery_events`、`search_receipts` 及清单中的索引和触发器。只读模式应拒绝私有列表和订阅写入。
- [ ] 仅在隔离库中，用两个身份验证已有作品无补发，新增作品、真实的第 5、10、20 份估价以及开放意向能按条件触发，未揭晓结果不能出现价格。验证同秒分页、下架移除、30 天过期清理和 8 组并发上限。
- [ ] 验证首页组数、单条与整页已读、跨组隔离、暂停期间无补发、旧回执不清除新结果。检查恢复身份可以找回订阅，旧身份访问受限。确认已收藏状态、加入对比和打开详情不自动已读。

`0056_value_museum.sql` starts with an empty voluntary museum, adds its indexed wall and revocation triggers. No existing post is entered. Rehearse with the full schema and fresh operator backup; never run migrations from the preview against production.

`0057_museum_tour_consent.sql` adds a default-off revocable permission for an existing museum label to be reused in a visitor-curated tour. It does not grant reuse to any existing exhibit. No production migration has been performed.


`0058_life_notes.sql` adds an empty, separate lifestyle notes and moderation queue. Rehearse against an isolated backup; R2 is optional. No production migration has been performed.

`0059_life_circles.sql` adds opt-in community questions and atomic reply visibility closure. Legacy notes remain ordinary notes. Rehearse before any production migration.

`0060_life_editorial_covers.sql` adds a closed illustration key and one optional motion flag to life notes and questions. Existing rows remain text/photo only. An actual photo and an illustration cannot occupy the same post. Rehearse the complete historical upgrades in isolation before production. No Workers AI binding, model deployment, external upload or inference budget is required for these six local, labelled prints. See [Creator cover design and optional future provider](CREATOR_COVERS.md).

内地托管与维护阅读：见[迁移边界、只读恢复演练与阿里云待验项](MAINLAND_PORTABILITY.md)。

- 0061_choice_tags.sql: optional explicit labels for public entries and opted-in creator profiles. No historical labels are inferred. Applied in isolated rehearsal only; validate new index and triggers in restore rehearsal before a release.

- 0062_life_share_consent.sql: existing lifestyle submissions do not opt in to a social title; withdrawing or hiding clears any previous consent.
- 0063_life_field_subject.sql: new, separate opt-in for a firsthand note to appear on one public scenario or checklist. Previous notes default to no subject; no backfill. Verify visitor → subject notebook (also without JavaScript) → original and opt-in publication → independent reader → withdrawal/moderation. A missing or inaccessible reader must display unavailable rather than an empty notebook. Do not run this migration against production as part of a preview rehearsal.
