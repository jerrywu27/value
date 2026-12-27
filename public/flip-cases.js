// Editorial fiction, never market observations. Stable IDs are part of shared URLs.
const p=(zh,en)=>[zh,en], angle=(q,detail,lesson)=>({q,detail,lesson});
export const CASES=[
 {id:"quiet-keyboard",lens:"goods",art:"keys",title:p("这把键盘，说自己很安静。","The keyboard that calls itself quiet."),brief:p("卖家说：外壳没磕过，空格键除外。等等，是磕过，还是它自己在鼓掌？","The shell is spotless. The space bar, however, has a rather loud opinion."),angles:[
 angle(p("先听空格键","Listen to the space bar"),p("原装轴没换，空格键却偶尔连发。壳子新，不等于每次按键都有回应。","Original switches, but the space bar sometimes registers twice. Clean plastic tells you little about reliable typing."),p("哪些功能实际测过？有没有偶发故障？","Which functions were tested, and are any faults intermittent?")),
 angle(p("先问配件","Check the box"),p("它支持无线，但接收器不在盒里。只插线的人和要无线的人，拿到的不是同一种方便。","It supports wireless, but the receiver is missing. A wired user and a wireless user are not buying the same convenience."),p("比较同款时，配件和使用方式也一样吗？","Do the accessories and intended use match the comparison?"))]},
 {id:"last-teapot",lens:"goods",art:"pot",title:p("一把很会摆拍的茶壶。","A teapot with excellent camera presence."),brief:p("正面看是展品，背面至今没上过镜。拍照时它倒是一滴没漏。","Museum-worthy from the front. The back has never agreed to a portrait."),angles:[
 angle(p("看壶把的背面","Look behind the handle"),p("把手修补过。放在柜里和每天拿来泡茶，是两种完全不同的需求。","The handle was repaired. A display piece and an everyday teapot serve quite different purposes."),p("修补的位置会影响我的实际用途吗？","Would the repair affect my intended use?")),
 angle(p("看看壶盖","Inspect the lid"),p("壶盖是后来配的，尺寸合适但不是原配。比较成套藏品前，得先把这条写清。","The lid fits but is a replacement. That matters before comparing the pot with a complete collector’s set."),p("哪些是原装，哪些替换过？比较对象是否完整？","What is original or replaced, and is the comparable set complete?"))]},
 {id:"small-poster",lens:"services",art:"paper",title:p("“就做一张小海报。”","“It’s only one little poster.”"),brief:p("需求里只有一个“小”字。设计师拿尺子量了量，发现量不出来。","The brief says “little.” The designer tried a ruler. It didn’t help."),angles:[
 angle(p("问最后交什么","Ask what gets delivered"),p("对方还需要可编辑源文件、横版和印刷稿。一张成品图不等于三种交付。","The client needs an editable file, a landscape version and a print-ready export. That’s not just one image."),p("交付格式、尺寸和版本各有哪些？","Which formats, dimensions and versions are included?")),
 angle(p("问怎么改稿","Ask how edits work"),p("三组人分别提意见、分别确认。“只改一次”如果没说谁拍板，就未必是一次。","Three groups review separately. “One revision” can mean several rounds unless someone owns the final decision."),p("谁统一反馈？修改轮次和验收条件是什么？","Who consolidates feedback, how many rounds, and what counts as accepted?"))]},
 {id:"tiny-podcast",lens:"services",art:"wave",title:p("五分钟播客，原料有多长？","Five minutes of podcast. How much raw audio?"),brief:p("需求写着：把聊天剪得利落一点。沉默的部分表示自己很无辜。","The job: make a chat sound crisp. The pauses would like to plead their case."),angles:[
 angle(p("看原始录音","Inspect the recordings"),p("成片五分钟，素材却有四条各半小时的音轨。交付时长没有说出筛选和同步的工作量。","Five minutes out, four half-hour tracks in. The output length doesn’t tell you the sorting or syncing effort."),p("原始材料有多少？已整理到什么程度？","How much source material is there, and how well is it organized?")),
 angle(p("问是否要文字稿","Ask about a transcript"),p("除了剪音，对方还要逐字校对的文字稿。自动转写和人工校对不是同一项服务。","The client also expects a word-checked transcript. An automatic draft and a proofread transcript aren’t the same service."),p("主交付以外，哪些附加工作算在范围内？","What additional work belongs inside the agreed scope?"))]},
 {id:"box-palace",lens:"ideas",art:"box",title:p("猫的纸箱宫殿，要几居？","How many rooms does a cardboard cat palace need?"),brief:p("甲方不会说话，但对纸箱很有意见。开工前，你先问什么？","The client can’t talk, but has firm views about boxes. What do you check first?"),angles:[
 angle(p("量门，不量猫的面子","Measure the doorway"),p("成品要穿过窄门，拆装又不能用工具。外形一样，拼装结构的工作可不一样。","It must fit through a narrow doorway and come apart without tools. The same silhouette can hide a different construction job."),p("运输、尺寸、拆装有哪些硬限制？","What hard limits apply to transport, size and assembly?")),
 angle(p("怎样才算交付","Define done"),p("需求是能自己搭出来的图纸，不是寄来一座城堡。先分清交付物，才知道该估谁的工时。","They want plans they can build from, not a shipped castle. The deliverable determines whose labor you’re estimating."),p("最终需要实物、方案，还是可复用的制作说明？","Is the deliverable an object, a plan, or reusable building instructions?"))]},
 {id:"cloud-clock",lens:"ideas",art:"dial",title:p("请给一朵云打下班卡。","Please clock a cloud out of work."),brief:p("脑洞：做一只桌面摆件，云朵一到下班就溜走。预算写着“看情况”。","A desk toy where a cloud disappears after work. Budget: “depends.”"),angles:[
 angle(p("它得动几次","Ask how often it moves"),p("这次只要拍一次定格短片，不是天天自动运行。一次性道具和长期装置该分开判断。","It only needs to work for one stop-motion shot, not every afternoon. A one-off prop is not a lasting installation."),p("要演示一次，还是可长期重复使用？","Is one demonstration enough, or does it need to work repeatedly?")),
 angle(p("谁来提供材料","Ask who brings materials"),p("云朵已有，底座没有；桌面大小也固定。先列清现成材料，别把同一份准备估两次。","The cloud is supplied; the base isn’t. Desk space is fixed. List the provided materials before counting the same preparation twice."),p("谁提供什么？还缺哪些材料、空间或准备？","Who provides what, and which materials, space or preparation are missing?"))]}
];
export const SCOPE=Object.freeze({goods:"闲置好物",services:"技能服务",ideas:"奇怪需求"});
export const CASE_KEY="worther_editorial_rulers_v1";
export const findCase=id=>typeof id==="string"?CASES.find(c=>c.id===id)||null:null;
export const dayIndex=time=>((Math.floor((time+28800000)/86400000)%CASES.length)+CASES.length)%CASES.length;
export function cleanShelf(raw){try{const ids=JSON.parse(raw);return Array.isArray(ids)?[...new Set(ids.filter(id=>!!findCase(id)))].slice(0,CASES.length):[];}catch{return [];}}
export function caseFromHash(hash){return typeof hash==="string"&&hash.startsWith("#case=")?findCase(hash.slice(6)):null;}
// Invitations are public editorial copy, never the sender’s answer or a real listing.
const prompts={
 "quiet-keyboard":p("空格键在鼓掌。你先听按键，还是先翻配件盒？","The space bar is applauding. Listen to the keys or check the box?"),
 "last-teapot":p("茶壶只肯拍正脸。你先看壶把，还是先看壶盖？","This teapot only poses from the front. Inspect the handle or the lid?"),
 "small-poster":p("就做一张小海报。你会先问交付，还是先问谁拍板？","Just one little poster. Ask what gets delivered, or who gets the final say?"),
 "tiny-podcast":p("成片五分钟，沉默先喊冤。你先问素材，还是问要不要文字稿？","Five minutes of podcast. The pauses plead innocent. Ask about recordings or a transcript?"),
 "box-palace":p("猫甲方对纸箱很有意见。先量门，还是先问怎样算交付？","Your feline client has strong opinions about boxes. Measure the door or define done?"),
 "cloud-clock":p("一朵云要准点下班。先问它要动几次，还是谁来带材料？","A cloud wants to leave work on time. Ask how often it moves or who brings the materials?")
};
export function caseInvitation(id,locale){
 const c=findCase(id);if(!c)return null;const i=locale==="en"?1:0;
 return {id:c.id,title:c.title[i],teaser:prompts[c.id][i],art:c.art,number:CASES.indexOf(c)+1};
}
export function shareCase(origin,locale,id){if(!findCase(id))return null;const u=new URL("/play/case/"+id,new URL(origin).origin);u.searchParams.set("lang",locale==="en"?"en":"zh-CN");return u.href;}
