// Editorial paraphrases, not user testimonials; no images from the linked sources.
const s=(zh,en)=>[zh,en];
export const copy={
 'secondhand-phone':{
  sources:[[s('Apple 支持：购买二手 iPhone','Apple Support: buying a pre-owned iPhone'),'https://support.apple.com/zh-cn/104999','https://support.apple.com/en-us/104999'],[s('Apple 支持：部件与维修历史','Apple Support: parts and service history'),'https://support.apple.com/zh-cn/102658','https://support.apple.com/en-us/102658']],
  branches:[
   [s('我怕买来不能用','Will it work for me?'),s('先确认它能交接，再谈便宜多少。','Check that it can change hands before discussing the discount.'),s('让卖家当面完成交接；若仍显示「iPhone 已与物主锁定」，别付款。单看到“你好”启动画面，不等于已成功激活。','Ask the seller to make the handover possible in person. An owner-locked screen is a reason not to buy; the Hello screen alone does not demonstrate successful activation.'),0,'activation'],
   [s('我介意换过什么','Which parts were replaced?'),s('问“换了哪一件”，比问“是不是原装”更有用。','Ask which component was replaced rather than relying on “all original.”'),s('在支持的机型与系统上，一起打开「设置 → 通用 → 关于本机」核对维修记录。遇到“未知”，让卖家解释；没有显示记录也别当成从未维修的证明。','On supported models and software, check Settings → General → About together. Ask about an Unknown entry; a missing history section is not proof the device was never repaired.'),1,'parts'],
   [s('我最在乎续航','Battery life matters most'),s('换过电池不直接等于好或坏，先看这台能显示什么。','A replacement alone does not settle battery condition.'),s('让卖家展示电池健康信息及是否有维修提示；若无法查看，把续航记为“尚未核实”。再比较同款、同容量、相近成色的报价。','Inspect battery-health information and service notices where available. If unavailable, keep battery condition unverified. Compare quotes for the same model, storage and similar condition.'),0,'battery']],
  caveat:s('这是见面核对清单，不是验真、远程诊断或估价结论。未核实机况，不能仅凭换件标签给折价率。','This is a handover checklist, not authentication, a diagnosis or a valuation. A parts label alone does not establish a discount.'),
  question:s('你买二手机时，哪个现场检查改变了你的决定？','Which in-person check changed your mind about a used phone?')},
 'one-painting':{
  sources:[[s('故宫名画记：张择端《清明上河图卷》数字图','Palace Museum: the digital Qingming scroll'),'https://minghuaji.dpm.org.cn/paint/detail?id=592d80e225aac624977fee2e19452c1f&topicType=12'],[s('故宫博物院：展览目录','Palace Museum: exhibition directory'),'https://www.dpm.org.cn/shows.html'],[s('故宫博物院：官方参观与票务公告','Palace Museum: official admission notices'),'https://ticket.dpm.org.cn/']],
  branches:[
   [s('我就想看原作','I want the original'),s('决定行程前，要有“这件作品在这次展览”的依据。','Before making a special trip, establish that this work is in that exhibition.'),s('从馆方当期展览进入具体展讯，核对作者、作品、日期和展厅。若清单没有明确写到它，把“能看到原作”留作未确认，而不是先买票再赌。','Check the museum’s current show notice for artist, work, dates and room. If the work is not explicitly listed, keep its display unconfirmed rather than assuming a ticket guarantees it.'),1,'on-view'],
   [s('我想看船和桥的细节','I want the bridge and boats'),s('这个目的，不用等到出门才知道能不能满足。','You can investigate that question before leaving home.'),s('到故宫名画记打开这幅卷子的“查看细节”。先找到虹桥下的船；如果你想看的是人和船怎样挤在一处，数字图就是一条独立可行的路。','Open the museum’s detail viewer and locate the boat beneath the bridge. If crowd and boat details are your aim, the museum’s digital image is a useful option in its own right.'),0,'scroll'],
   [s('画不在我也想逛','I’d go for the museum anyway'),s('把专程看一幅画，改成一条即使它不展也成立的路线。','Build an outing that still works without that one painting.'),s('在展览目录另选一处你也愿意看的展览，出发前用官方票务公告核对开放与预约安排。别把数字展、藏品页当现场原作的承诺。','Choose a second room you would enjoy in the museum’s visitor guide, then check opening and reservation arrangements before leaving. A collection page or digital show is not a promise that the original is on display.'),2,'museum-visit']],
  caveat:s('本页不声称这幅原作正在展出，不确认当日开放、余票或展期。数字图版权归馆方；这里直接链接原馆页面。','We do not claim the original is on display or confirm opening, tickets or exhibition dates. The linked digital image is hosted by the museum.'),
  question:s('你会为了哪一件作品专程去看展？哪些条件会让你改主意？','What single work would you travel for, and what would change your mind?')},
 'tent-fit':{
  sources:[[s('REI Co-op：如何读懂露营帐篷规格（英文）','REI Co-op: how to read camping-tent specifications'),'https://www.rei.com/learn/expert-advice/family-base-camping-tent.html']],
  branches:[
   [s('两张垫子能并排吗','Will both pads fit?'),s('先审地面尺寸，不只看“二人”两个字。','Start with the footprint, not the “two-person” label.'),s('记下自己的两张垫子最宽处和长度，向出租方或卖家要内帐地面图，把两张垫子并排画进去。帐底收窄处尤其要看，不用帐篷外尺寸替代内帐。','Measure both sleeping pads at their widest point and length. Ask for the inner-floor plan and sketch both pads side by side, especially at a tapered foot. Exterior dimensions are not a substitute.'),0,'floor'],
   [s('包也想放在里面','I want the bags inside'),s('睡得下两人，和两人能把包打开，是两个问题。','Room to sleep is not necessarily room to open both bags.'),s('先把地垫占掉的面积划掉，再为包留位置。问清门厅空间是否另算；不把外帐门厅当内帐睡眠面积。','Mark the floor taken by the pads before placing your bags. Check whether vestibule space is listed separately; it is not interior sleeping space.'),0,'bags'],
   [s('我想换衣不顶头','I want room to change'),s('最高点的一个数字，不代表整顶帐都一样高。','Peak height describes the highest point, not the whole tent.'),s('对照帐篷的侧面轮廓、门的位置与最高点。能试搭时，坐到你实际睡的位置试一遍；不能试时向商家要侧视图，再决定是否接受这个妥协。','Check the side profile, doors and peak. If a pitch is available, sit where you would actually sleep; otherwise ask for a profile drawing before deciding whether the tradeoff is acceptable.'),0,'headroom']],
  caveat:s('这是空间检查，不是某款实测、装备安全认证或租买报价。露营天气和场地条件仍应另行核对。','This is a space check, not a hands-on product review, safety certification or rental quote. Check site and weather separately.'),
  question:s('两个人第一次搭帐过夜，哪一种空间最容易低估？','Which space did you underestimate on your first two-person camping trip?')}
};
