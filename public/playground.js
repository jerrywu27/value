import {practiceHistory,clearPractice,duelHistory,forgetDuel,clearDuels} from "./play-records.js";
import {posterTrigger} from "./poster-trigger.js";

const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const a=(text,href,cls)=>{const n=el("a",text,cls||"play-link");n.href=href;return n;};
const b=(text,run,cls="secondary")=>{const n=el("button",text,cls);n.type="button";n.onclick=run;return n;};
const categories={"闲置好物":"Pre-owned goods","技能服务":"Services","奇怪需求":"Unusual requests"};
const contexts={new:["全新","New"],like_new:["近新","Like new"],used:["已使用","Used"],repair:["待修","Needs repair"],remote:["远程服务","Remote"],onsite:["现场服务","On-site"],hybrid:["混合服务","Hybrid"],idea:["想法阶段","Idea"],specified:["要求明确","Specified"],flexible:["方案灵活","Flexible"]};
const roundPattern=/^[A-Za-z0-9_-]{1,100}~(?:0|[1-9][0-9]{0,14})$/;
const detailPattern=/^[A-Za-z0-9_-]{1,100}$/;
const currencies=["CNY","USD","SGD","HKD","EUR","GBP","JPY"];
// Only the safe, current card projections are ever rendered by this surface.
export function validLineup(data){
 return typeof data?.day==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(data.day)&&Array.isArray(data.cards)&&data.cards.length<=3&&
  new Set(data.cards.map(c=>c?.round)).size===data.cards.length&&data.cards.every(c=>
   c&&typeof c.round==="string"&&roundPattern.test(c.round)&&typeof c.title==="string"&&c.title.length>0&&c.title.length<=100&&
   Object.hasOwn(categories,c.category)&&currencies.includes(c.currency)&&(c.context==null||c.context===""||Object.hasOwn(contexts,c.context)));
}
let controller;
async function read(path,signal,credentials){
 if(bootPending||catalogOnly)throw new Error("release");
 const res=await fetch(path,{signal,credentials,cache:"no-store",referrerPolicy:"no-referrer"});
 if(!res.ok)throw new Error("unavailable");
 return res.json();
}
function render(app,locale){
 controller?.abort();controller=new AbortController();const signal=controller.signal;
 const en=locale==="en",t=(zh,eng)=>en?eng:zh;
 const sandbox=document.querySelector("#sandbox-info")?.hidden===false;
 const page=el("section",null,"playground");page.dataset.playground="";page.setAttribute("aria-labelledby","playground-title");app.replaceChildren(page);
 const live=()=>page.isConnected&&!signal.aborted;
 const hero=el("section",null,"playground-hero");
 const heroBody=el("div",null,"playground-hero-copy");
 heroBody.append(el("span",t("判断练习","Judgment practice"),"play-kicker"));
 const title=el("h1",t("今天玩什么？","What's worth playing?"));title.id="playground-title";title.tabIndex=-1;
 heroBody.append(title,el("p",t("给直觉过个秤。先猜，再看大家怎么想。","Weigh your intuition. Guess first, then see what the crowd thought.")),el("small",t("不下单、不付款、不赌钱。猜价只是练习。","No orders, payments or stakes. Guessing here is just practice.")));
 const mark=el("img",null,"play-mascot");mark.src="/play-mark.svg";mark.alt="";mark.width=180;mark.height=140;mark.decoding="async";
 hero.append(heroBody,mark);page.append(hero);
 const top=el("div",null,"play-top-actions");
 const copyField=el("div",null,"play-copy");
 const copy=b(t("↗ 复制游乐场链接","↗ Copy Playground link"),async()=>{
   const u=new URL("/",location.origin);u.searchParams.set("lang",locale);u.hash="playground";
   const payload=(sandbox?t("【公开体验区】","[Sandbox] "):"")+t("猜猜生活里的东西值多少！来 Worther 价值游乐场：","How much is an everyday thing worth? Try the Worther Playground:")+" "+u.href;
   let copied=false;try{await navigator.clipboard.writeText(payload);copied=true;}catch{}
   if(!live())return;
   const status=el("p",copied?t("链接已复制，不含答案或个人记录。","Copied. No answers or personal history in the link."):t("请复制下方文字，自行发给朋友。","Copy the message to share yourself."));status.setAttribute("role","status");
   const input=el("textarea");input.readOnly=true;input.value=payload;input.setAttribute("aria-label",t("游乐场分享文字","Playground share text"));
   copyField.replaceChildren(status,input);if(!copied){input.focus();input.select();}
 });
 top.append(a(t("← 返回首页","← Home"),"#home"),a(t("去话题场聊聊 →","Discuss in the topic room →"),"#topics"));
 // This is an optional public invitation, not a result. Actual result posters remain on the completed round.
 const invitations=el("details",null,"play-invite-options");invitations.dataset.playInvitations="";invitations.append(el("summary",t("邀请朋友来玩（不含答案）","Invite a friend (no answers)")),copy,posterTrigger(locale,[{kind:"playground"}],t("制作游乐场海报","Make Playground poster")),copyField);
 const panel=(id,index,headline,description)=>{
  const section=el("section",null,"play-panel");section.setAttribute("aria-labelledby",id);
  const label=el("span",index,"play-section-label"),h=el("h2",headline);h.id=id;
  section.append(label,h,el("p",description,"play-sub"));page.append(section);return section;
 };
 const daily=panel("play-daily","01 / PLAY",t("今日题单","Today's clues"),t("每天按 UTC+8 从符合条件的已揭晓公开内容中选最多三题；随公开状态更新。这里不先展示群体价或发布者心理价。","Up to three eligible revealed public listings, selected by UTC+8 date and updated as listings change. No crowd or asking price shown here."));
 const dailyStatus=el("div",null,"play-daily-body");dailyStatus.dataset.playDaily="";daily.append(dailyStatus);
 daily.append(invitations);
 const resume=panel("play-resume","02 / RETURN",t("本机小册子","Browser notebook"),t("还想回去看看？这里仅记得练过哪些题和你参与过的短期对决入口，不保存金额、名称、战绩或身份；不跨设备同步。","Want to revisit? This remembers completed round IDs and short-lived links to your participated duels only. No amounts, titles, results or identities; no device sync."));
 const records=el("div");records.dataset.playRecords="";resume.append(records);
 const real=panel("play-real","03 / CONTRIBUTE",t("真的来估个价","Make a real estimate"),t("这是独立的正式估价入口。以下是当前等你参与的待揭晓内容；打开原帖再决定是否提交。","A separate real-estimate area. These listings are awaiting estimates you may give; open a post and decide whether to submit."));
 real.classList.add("play-real-panel");
 if(sandbox)real.append(el("p",t("公开体验区 · 这里提交的估价是测试数据，不代表真实行情。","Sandbox · estimates submitted here are test data, not real market evidence."),"play-date"));
 const realBody=el("div");realBody.dataset.playReal="";real.append(realBody);
 const explore=new URLSearchParams({lang:locale,reveal:"eligible",sort:"near-reveal"});
 real.append(a(t("查看全部可估内容 →","All eligible listings →"),"/?"+explore+"#discover","play-solid"),a(t("我也想发布内容","Publish something of my own"),"#publish"));
 if(sandbox){
   const demo=panel("play-demo","QA / SANDBOX",t("隔离模拟体验","Isolated simulation"),t("这两个演示独立于普通题库，题目和参照均为预设数据，并非真实用户估价。","These two walkthroughs are separate from the regular lineup. Their clues and references are preset, not actual user estimates."));
   demo.classList.add("play-demo-panel");
   const row=el("div",null,"play-actions");row.append(a(t("模拟单人练习","Simulated solo practice"),"#practice?demo=1","play-outline"),a(t("模拟好友擂台","Simulated friend duel"),"#duel?demo=1","play-outline"));demo.append(row);
   const history=el("div");history.dataset.playDemoRecords="";demo.append(history);
 }
 page.append(top);
 let lineup=null,eligible=null,dailyRun=0,realRun=0;
 function notice(target,text,action){
  const msg=el("p",text,"play-notice");msg.setAttribute("role","status");target.replaceChildren(msg);if(action)target.append(b(t("重新读取","Reload"),action));
 }
 function paintRecords(){
   function list(scope,target){
     const completed=practiceHistory(scope),duels=duelHistory(scope);
     const badge=el("p",t("已练习（本机记录）："+completed.length+" 题","Local completed rounds: "+completed.length),"play-record-count");
     badge.setAttribute("role","status");target.replaceChildren(badge);
     if(completed.length)target.append(b(t("清除练习记录","Clear practice record"),()=>{clearPractice(scope);paintRecords();if(!scope&&lineup)paintLineup();}));
     if(!duels.length){target.append(el("p",t("暂无可续局的本机入口。","No saved duel shortcuts on this browser."),"muted"));return;}
     target.append(el("p",t("近期对决入口 · 打开时才向服务器核对是否仍有效","Recent duels · server checks availability only when opened"),"play-record-count"));
     const nav=el("ul",null,"play-records-list");
     duels.forEach((d,i)=>{
       const row=el("li"),link=a(t("续局 "+(i+1)+" →","Reopen duel "+(i+1)+" →"),"#duel?"+(scope?"demo=1&":"")+"id="+d.id,"play-link");
       row.append(link,b(t("移除入口","Remove shortcut")+" "+(i+1),()=>{forgetDuel(d.id,scope);paintRecords();}));nav.append(row);
     });
     target.append(nav,b(t("清除全部续局入口","Clear duel shortcuts"),()=>{clearDuels(scope);paintRecords();}),el("p",t("移除快捷入口不等于撤回对决。打开原局可撤回；24 小时后自动失效。","Removing a shortcut does not withdraw the duel. Open the original duel to withdraw; access expires after 24 hours."),"muted"));
   }
   list(false,records);
   if(sandbox)list(true,page.querySelector("[data-play-demo-records]"));
 }
 function paintLineup(){
  const {day,cards}=lineup,done=practiceHistory();
  dailyStatus.replaceChildren(el("p",day+" · UTC+8 · "+(sandbox?t("公开体验区题单 · 含模拟数据","Sandbox lineup · may contain simulated data"):t("公开题单","Public lineup")),"play-date"));
  const demoPanel=page.querySelector('.play-demo-panel');if(demoPanel){if(!cards.length)daily.after(demoPanel);else real.after(demoPanel)}
  if(!cards.length){
    dailyStatus.append(el("p",t("今天的秤还在休息。暂无符合条件的题目。","The measuring tape is taking a break: no eligible clues right now."),"play-notice"),
      el("p",t("需要至少五份独立估价，并且首次估价的线索仍一致。不会用预设示例替代正式题单。","Rounds need five distinct estimator identities and unchanged first-estimate clues. Preset examples never fill the ordinary lineup."),"muted"),b(t("更新今日题单","Refresh lineup"),loadDaily));
    return;
  }
  const list=el("div",null,"play-clues");
  cards.forEach((c,i)=>{
    const row=el("article",null,"play-clue"),meta=el("div",null,"play-card-meta");
    meta.append(el("span",t("题 "+(i+1),"Clue "+(i+1))),el("span",(en?categories[c.category]:c.category)+" · "+c.currency+(contexts[c.context]?" · "+contexts[c.context][en?1:0]:"")));
    row.append(meta,el("h3",c.title),el("span",done.includes(c.round)?t("✓ 本机练过，可再猜","✓ Played here · play again"):t("猜价练习 · 群体参照未展示","Practice · reference hidden"),"play-done"));
    const actions=el("div",null,"play-actions");
    actions.append(a(t("一个人猜 →","Solo guess →"),"#practice?round="+encodeURIComponent(c.round),"play-solid"),
      a(t("两个人比 ⇄","Duel ⇄"),"#duel?round="+encodeURIComponent(c.round),"play-outline"));
    row.append(actions);list.append(row);
  });
  dailyStatus.append(list,b(t("更新今日题单","Refresh lineup"),loadDaily));
 }
 async function loadDaily(){
  const seq=++dailyRun;lineup=null;notice(dailyStatus,t("正在找合格的公开题目…","Finding eligible public clues…"));
  try{
    const data=await read("/api/practice/lineup",signal,"omit");
    if(!live()||seq!==dailyRun)return;
    if(!validLineup(data))throw new Error("invalid lineup");
    lineup=data;paintLineup();
  }catch{if(live()&&seq===dailyRun)notice(dailyStatus,t("题单暂时读不到。联网后重新读取，不展示缓存题目。","Could not verify the lineup. Reconnect and reload; no cached clues are shown."),loadDaily);}
 }
 async function loadReal(){
   const seq=++realRun;eligible=null;notice(realBody,t("正在核对待估内容…","Checking eligible listings…"));
   try{
     const data=await read("/api/community?mode=waiting&category=",signal,"same-origin");
     if(!live()||seq!==realRun)return;
     if(!Array.isArray(data.items)||data.items.length>6)throw new Error("invalid eligible feed");
     eligible=data.items.slice(0,3);
     if(!eligible.every(r=>r&&typeof r.id==="string"&&detailPattern.test(r.id)&&typeof r.title==="string"&&typeof r.count==="number"&&Number.isInteger(r.count)&&r.count>=0&&r.count<5&&Object.hasOwn(categories,r.category)&&currencies.includes(r.currency)))throw new Error("invalid eligible row");
     realBody.replaceChildren();
     if(!eligible.length){notice(realBody,t("当前没有匹配的待估内容。可以发布一个真实问题。","No matching listings await your estimate right now. You can publish your own question."),loadReal);return;}
     const list=el("div",null,"play-real-list");
     eligible.forEach(r=>{
       const row=el("article"),heading=el("h3",r.title);
       const meta=el("p",(en?categories[r.category]:r.category)+" · "+r.currency+" · "+r.count+"/5 "+t("份已收到","estimates received"),"muted");
       const link=a(t("打开原帖估价 →","Open real listing →"),"#item="+encodeURIComponent(r.id),"play-link");
       row.append(heading,meta,link);list.append(row);
     });
     realBody.append(list);
   }catch{if(live()&&seq===realRun)notice(realBody,t("待估列表暂时读不到，不展示缓存内容。","Eligible listings could not be loaded. No cached content is shown."),loadReal);}
 }
 if(document.activeElement===document.body)title.focus({preventScroll:true});
 paintRecords();void loadDaily();void loadReal();
}
if(typeof window!=="undefined"){
 window.ValuePlayground={render};
 window.addEventListener("hashchange",()=>{if(location.hash!=="#playground")controller?.abort();});
 document.addEventListener("visibilitychange",()=>{
   if(!document.hidden&&location.hash==="#playground"&&document.querySelector("[data-playground]"))routeFromHash();
 });
 window.addEventListener("pageshow",e=>{if(e.persisted&&location.hash==="#playground")location.reload();});
 window.addEventListener("pagehide",()=>controller?.abort());
}
