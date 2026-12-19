# 值不值

一个让大家独立估价、在达到人数门槛后揭晓群体判断的价格社交产品。

## 本地开发

项目使用 Cloudflare Worker、静态 Assets 和 D1。Worker 入口为 `src/index.js`，网页为 `public/index.html`，数据库迁移位于 `migrations/`。

运行测试：

```bash
node --check src/index.js
node --test tests/*.test.mjs
python -m unittest discover -s tests -v
```

## Cloudflare Turnstile（生产环境建议启用）

Turnstile 对发布、报价、举报三个写入接口执行服务端 Siteverify。浏览器提交的 token 不会被直接信任；Worker 会向 Cloudflare 核验，并检查验证动作是否分别为 `create_post`、`create_bid`、`report_post`。

1. 在 Cloudflare Dashboard 打开 Turnstile，创建一个 Widget。
2. 将实际部署域名添加到 Widget 的允许主机名。
3. 获取 Site Key（公开）和 Secret Key（私密）。
4. 在 Worker 的 Variables 中设置：
   - `TURNSTILE_REQUIRED=true`
   - `TURNSTILE_SITE_KEY=<实际 Site Key>`
   - 可选：`TURNSTILE_HOSTNAME=<部署域名>`，用于额外校验 Siteverify 返回的 hostname。
5. 将 Secret Key 作为 Worker Secret 设置，名称为 `TURNSTILE_SECRET_KEY`。不要把 Secret Key 写入仓库、网页或普通明文配置。
6. 部署前先在 Cloudflare Preview 环境配置同样的变量和 Secret，并验证发布、报价、举报流程。

**安全行为：** 当 `TURNSTILE_REQUIRED=true` 时，如果 Secret Key 未配置、用户未完成挑战、Cloudflare 核验失败或动作/主机名不匹配，写入请求会被拒绝。Site Key 未配置时网页会提示配置缺失，服务器仍然拒绝写入。若 `TURNSTILE_REQUIRED` 未设置为 `true`，服务端不会强制 Turnstile（适合本地开发/测试，不适合公开生产环境）。

`GET /api/config` 只公开启用状态和 Site Key，不会返回 Secret Key。

## 管理员举报与审计接口

- `GET /api/admin/reports` 仅允许管理员读取举报队列，支持 `status`、`limit`、`offset`；默认每页 50 条，最大 100 条。
- `GET /api/admin/audit` 只读返回审核审计记录，支持 `action=all|reviewed|dismissed|actioned` 与分页参数；按创建时间和审计 ID 倒序排列。
- 两个管理读取接口分别限流；审核操作仍通过独立的管理员授权与限流路径执行。
- 审计记录不保存管理员密钥，只记录举报 ID、帖子 ID、审核动作、是否同时隐藏帖子及时间。
- 管理页面提供审核记录查看、动作筛选和分页。审计查询不会修改举报或帖子数据。
- 所有管理接口需要配置至少 32 字符的 Worker Secret `ADMIN_TOKEN`；未配置时接口关闭并返回 503。
- 审计接口依赖迁移 `0007_admin_audit_log.sql`。开发分支的数据库迁移仍须先在独立 D1 Preview 验证，不能因为 CI 通过就视为已部署。

## 公开可用性探测

- `GET /api/health` 是供监控和不同地区网络探测使用的轻量端点。
- 返回 Worker 服务与 D1 依赖是否可用；D1 不可用时返回 HTTP 503，并使用不包含内部错误、数据库标识或配置的固定响应。
- 该端点不写数据库、不需要管理员凭证，并设置 `Cache-Control: no-store`，适合从中国大陆、海外及不同运营商分别探测。
- 健康探测只能确认请求是否到达 Worker 以及 D1 是否可用；DNS、TLS、静态资源、Turnstile 和跨境链路仍需分别测试。

## 当前验证边界

GitHub CI 中的 Worker API 与 SQL migration 测试不等同于真实 Cloudflare 环境验证。D1 migrations、Turnstile Dashboard 配置、浏览器真实挑战以及 Worker 部署仍需在 Cloudflare Preview/生产环境分别验证。不要在未核对目标数据库的情况下执行生产迁移。

## 金额精度与兼容说明

- `posts.ask_minor` 和 `bids.amount_minor` 是金额的权威存储字段，统一使用最小货币单位整数：CNY、USD、SGD、HKD、EUR、GBP 以 1/100 主币为单位，JPY 以 1 主币为单位。
- `posts.ask` 和 `bids.amount` 是为旧版读取逻辑保留的兼容字段，只保存近似的主币整数；它们不能用于精确金额展示、排序或统计。新增代码必须读取和写入 `*_minor` 字段。
- 迁移 `0010_exact_money_minor_units.sql` 会按帖子币种回填历史金额。执行迁移前应先在 D1 Preview 验证迁移结果，再安排生产迁移；当前开发分支的迁移尚未在 Cloudflare D1 执行。
- 当前金额能力用于价格信息与群体估价，不是支付、结算或汇兑系统；不同币种不会直接合并统计，也不会自动换汇。


## 发现页分页性能

- 迁移 `0011_stable_discovery_pagination.sql` 为公开内容列表建立 `(status, created_at DESC, id DESC)` 复合索引。
- 发现页分页使用发布时间与帖子 ID 的双字段稳定排序；同一秒创建的多条内容也有确定顺序，避免数据库在相同时间戳下任意重排造成分页重复或遗漏。
- 迁移需按编号顺序先在 D1 Preview 验证，再安排生产执行；本提交不执行任何 Cloudflare D1 迁移。


## 搜索引擎抓取入口

- Worker 动态提供 `/robots.txt` 与 `/sitemap.xml`；站点地图包含首页和最多 50,000 条公开 active 帖子的分享落地页。
- 隐藏/删除内容不会进入站点地图，API 路径通过 robots 规则排除抓取；站点地图以当前请求域名生成，适配正式域名和预览域名。
- 站点地图缓存 5 分钟，避免每次爬虫请求都重复查询 D1。


## 服务端发现与筛选

- `GET /api/discover` 在数据库端执行关键词、分类、币种、揭晓状态筛选和排序，并返回总匹配数、当前页、分页状态。
- 搜索/筛选不再局限于浏览器已加载的 100 条数据；切换条件后从服务端重新查询，加载更多继续读取同一筛选结果集。
- 所有排序均由白名单映射到固定 SQL 片段，筛选值全部使用绑定参数；分页上限与 100 条页大小保持一致。
- 不同币种的价格排序与价差排序分组进行，避免把不同币种的金额直接横向比较。


## 发现页筛选索引

- 迁移 `0012_discovery_filter_indexes.sql` 为常用的分类与币种筛选分别建立与发布时间/ID排序匹配的复合索引。
- Worker 只在用户实际选择筛选项时追加对应 SQL 条件，不再使用“空值 OR 条件”包裹所有过滤项，以便 SQLite/D1 识别并使用索引。
- 迁移测试通过 `EXPLAIN QUERY PLAN` 验证分类和币种查询确实使用对应索引。


## 公开内容详情接口

- `GET /api/posts/:id` 返回单条公开内容及报价统计；隐藏/不存在的内容统一返回 404。
- 浏览器打开分享链接时，如果帖子不在首页预加载的首 100 条内，会按 ID 获取详情，不再因本地缓存未命中而误报“找不到内容”。
- 发现页从服务端加载的帖子会同步进入共享缓存，确保详情、分享等动作可继续使用；浏览量更新不再用首页首 100 条覆盖发现页缓存。


## 深度估价报告与同类对标

- `GET /api/posts/:id/insights` 为单条公开内容生成隐私保护的估价报告；帖子必须处于 active 状态，接口独立限流。
- 报价不足 5 份时，只返回当前样本数与揭晓门槛，不返回任何价格统计；达到门槛后才返回聚合指标。
- 报告包括平均数、中位数、四分位区间、截尾均值、最高/最低价，以及按 1.5 倍四分位距规则识别的离群报价数量。
- 同类对标仅选取相同分类、相同币种、仍为 active 且已达到揭晓门槛的其他帖子，最多展示 5 条；计算同类中位数时不会跨币种换算或混合。
- API 只返回聚合统计与可公开的同类帖子标题/中位数，不返回个人报价明细、访客 Cookie 或投票者标识。
- 这些统计是社区估价分布的描述性指标，不是实名验证、专业鉴定、真实成交价或统计学置信区间。浏览器 Cookie 限制不能证明一个人只有一个身份。
- 深度报告不新增数据库表或迁移，直接基于 `bids.amount_minor` 与 `posts` 计算；不需要执行 D1 schema migration。

## 历史估价趋势与横向比较

- `GET /api/posts/:id/history?days=30|90|365&granularity=day|week` 提供单帖历史估价趋势。每个时间桶至少需要 5 份报价才会返回该桶的中位数与均值；低于门槛的时间桶完全省略，不输出单人报价或低样本价格。
- 默认前端展示近 90 天按周汇总的中位数曲线。趋势来自社区报价记录，不代表真实成交价、挂牌价或专业估值；尚未达到门槛的时间桶不会出现在图表中。
- `GET /api/compare?ids=id1,id2` 支持 2–4 条内容的服务端横向比较。内容必须全部公开、处于 active 状态、属于相同分类和相同币种，并且每条至少有 5 份报价；跨币种不做自动换汇，分类不一致也不生成误导性排名。
- 对比清单保存在当前浏览器设备的 localStorage，不是账号云同步。清除浏览器数据会清空清单。
- 迁移 `0014_valuation_history_index.sql` 为按帖子和时间窗口读取报价建立覆盖索引。该迁移只在开发分支中，必须先在独立 D1 Preview 验证，当前不执行任何 Cloudflare D1 迁移。
## 市场行情中心

- 首页导航新增公开市场行情中心，支持按 CNY、USD、SGD、HKD、EUR、GBP、JPY 分币种浏览，并按 30/90/365 天和分类筛选。
- `GET /api/market/overview?currency=CNY&days=90&category=...` 汇总成熟商品数量、报价量、商品中位数均值、市场中位数、分类统计和按周趋势。
- 统计采用两阶段等权口径：先计算每件商品自己的群体中位数，再以商品为单位汇总，避免高热度商品因报价数量多而支配整个市场指标。
- 每件商品至少 5 份报价才参与统计；分类统计和趋势时间桶至少需要 3 件成熟商品。仅 active 内容参与，低样本分类/时间桶直接省略。
- 所有金额以最小货币单位计算并按商品币种分别展示，不跨币种换算。数据是社区估价信号，不代表成交价、挂牌价或专业鉴定。
- 迁移 `0015_market_intelligence_indexes.sql` 为币种/分类/时间窗口查询建立索引；上线前需在独立 D1 Preview 验证迁移和查询计划。

## 创作者中心与匿名内容归属

- 新发布内容会绑定到本设备的匿名创作者凭据；凭据通过 HttpOnly、Secure、SameSite=Lax Cookie 保存，数据库只保存 SHA-256 摘要，不保存原始凭据。
- GET /api/me/posts 返回本设备创建的内容、浏览总量、估价份数和达到 5 份门槛后的群体中位数；未达到门槛时不返回价格统计。
- 创作者中心当前最多展示最近 100 条发布记录。它不是实名账号系统：清除 Cookie、换浏览器或换设备后无法恢复，当前没有邮箱/手机号验证、恢复码或跨设备同步。
- 迁移 0016_creator_ownership.sql 为帖子增加可空 owner_hash 和查询索引。历史帖子保持未归属，不会猜测或批量认领。
- 上线前必须按顺序在 D1 Preview 执行并验证迁移；本次只修改开发分支，不执行 Cloudflare D1 迁移。


### 创作者内容管理

- 在创作者中心可暂停公开内容（状态变为 `closed`），也可重新公开（恢复 `active`）。
- `POST /api/me/posts/:id/status` 仅接受 `active` 或 `closed`，必须提供本设备匿名凭据；数据库更新同时校验内容 ID、owner_hash 和原状态，不能操作其他设备或被治理隐藏的内容。
- 暂停展示不会删除帖子、报价或评论；重新公开后沿用原有历史数据。内容治理隐藏的内容不能通过创作者接口自行恢复。


## 创作者经营分析工作台

- `GET /api/me/analytics` 在匿名设备凭据校验后，聚合该设备名下全部内容的总量、公开/暂停状态、累计浏览、估价份数与达到揭晓门槛的内容数。
- 提供近 14 天逐日浏览与估价趋势，以及按估价量、浏览量排序的前 5 条内容；所有查询均以服务端计算的 owner_hash 限定，不接受客户端传入归属标识。
- 新增互动强度参考值（每 100 次浏览对应的估价份数），只作为平台互动行为的描述性指标，不代表独立用户转化率、成交率或收入。
- 分析接口独立限流；没有匿名创作者凭据时返回 401。仅返回聚合数据与创作者本人内容标题，不返回访客标识或单人报价。
- 趋势基于已有 `post_views.viewed_at` 与 `bids.created_at` 计算，不新增迁移、不需要生产数据结构变更。
