# 编辑复核簿：不能用刷新页面代替复核
入口是生活页原有的「当期与过刊」；有公开选择时，真实提问、亲历和估价仍排在编辑内容之前。本批无外部请求、用户投稿、广告标签或付费引擎。
1. 直接核对发布方原文。把每个具体行动对应到来源编号，另写适用范围与局限；没有原始出处就不写成事实。英文外链如果只有中文，标明。
2. 在 src/decisions/reviews.js 为单篇填 checked 与 through。guide 是下次人工复核期限；issue 是公告的适用截止（可设置 endsAt 到具体时分，必须 UTC+8）。不要因为打包、打开网页或改文案顺带延长日期。
3. npm run editorial:review 列出 checked / due / archive / unpublished。可加 -- 2027-01-02 演练；CI 检查双语、来源、适用期、每个行动是否有出处，并跑到期边界回归。到期不是构建事故，不能为了绿灯自动续期。
4. 季节内容进入现有当期或过刊区；过期的原分享保留，但页首、原始 HTML 分享摘要、复制的核对单都标明时效。第三方已缓存的旧预览无法由本站保证刷新。
5. 旧常规清单到期会显示等待复核，给读者原文，不删除其可引用网址。本机或浏览器时间不能续期。当期归档不会发帖，不收集访问者画像。
6. 2026-12-29 逐项复核：Apple 支持的二手检查与部件记录（不能仅凭“未知”断定假件）；故宫名画记的数字图、展览目录和官方票务入口（未确认原卷在展）；REI 零售商指南的人数标称不包含行李空间，无实测背书。上海图书馆官方元旦公告：上图东馆少儿借阅与整馆开放不同步，淮海路馆的参考索取和历史文献另有时段。来源 URL 置于每张单及本期作者文件，不复制原文或馆方图片。

2026-12-30, Shanghai: checked MAP’s exhibition detail, current exhibition list and admissions page for the “half an hour / 22 minutes” issue. The museum lists the exhibition through 2027-02-21. The shorter Jan 7 editorial window is our review deadline, not a statement about closing night. After midnight Jan 8 (Asia/Shanghai) archive it, including shared single checks. No audio, exhibit images, ticket availability, queue time, or claim of attendance is reproduced. An original schematic clock represents the time budget, not the artwork.
