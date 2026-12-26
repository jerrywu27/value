// Two consenting participants, one stable practice reference. No real bid or public leaderboard.
import {parseGuess} from "./price-practice.js";
import {rememberDuel,forgetDuel} from "./play-records.js";
import {posterTrigger} from "./poster-trigger.js";
const idPattern=/^[a-f0-9]{32}$/,roundPattern=/^[A-Za-z0-9_-]{1,100}~(?:0|[1-9][0-9]{0,14})$/;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const b=(label,fn,cls)=>{const n=el("button",label,cls);n.type="button";n.onclick=fn;return n;};
const a=(label,href,cls)=>{const n=el("a",label,cls||"duel-link");n.href=href;return n;};
const contexts={new:["全新","New"],like_new:["近新","Like new"],used:["已使用","Used"],repair:["待修","Needs repair"],remote:["远程服务","Remote"],onsite:["现场服务","On-site"],hybrid:["混合服务","Hybrid"],idea:["想法阶段","Idea"],specified:["要求明确","Specified"],flexible:["方案灵活","Flexible"]};
const categories={"闲置好物":"Pre-owned goods","技能服务":"Services","奇怪需求":"Unusual requests"};
export function duelURL(type,id,demo=false){const p=new URLSearchParams();if(demo)p.set("demo","1");if(type&&id)p.set(type,id);return "#duel"+(p.size?"?"+p:"");}
function scope(){
 const raw=location.hash.split("?")[1]||"",p=new URLSearchParams(raw),demo=p.get("demo")==="1",id=p.get("id"),round=p.get("round");
 if([...p.keys()].some(k=>!["id","round","demo"].includes(k)||p.getAll(k).length!==1)||(p.has("demo")&&!demo)||(id&&round)||(p.has("id")&&!idPattern.test(id||""))||(p.has("round")&&!roundPattern.test(round||"")))return null;
 return {demo,id,round};
}
let serial=0;
async function request(demo,path,method="GET",body,signal){
 if(bootPending||catalogOnly)throw Object.assign(new Error("release"),{code:"RELEASE_READ_ONLY"});
 const prefix=demo?"/api/practice-duel-demo/":"/api/practice/";
 const init={method,credentials:"same-origin",cache:"no-store",referrerPolicy:"no-referrer",signal};
 if(body){init.headers={"Content-Type":"application/json"};init.body=JSON.stringify(body);}
 const r=await fetch(prefix+path,init),data=await r.json().catch(()=>({}));
 if(!r.ok)throw Object.assign(new Error("duel request"),{code:data.error,status:r.status});
 if(demo&&(r.headers.get("x-community-mode")!=="sandbox"||r.headers.get("x-duel-fixture")!=="synthetic-duel"))throw new Error("unverified sandbox");
 return data;
}
function render(app,locale){
 const generation=++serial,en=locale==="en",t=(zh,eng)=>en?eng:zh,s=scope(),demo=s?.demo||false;
 const fixturePrefix=demo?t("【隔离模拟对决】","[Simulated duel] "):document.querySelector("#sandbox-info")?.hidden===false?t("【隔离体验区对决】","[Sandbox duel] "):"";
 const page=el("section",null,"price-duel");page.dataset.priceDuel="";app.replaceChildren(page);
 const live=()=>page.isConnected&&generation===serial;
 const hero=el("header",null,"duel-hero");
 const intro=el("div");intro.append(el("p","WORTHER  /  FRIENDLY DUEL","eyebrow"),el("h1",t("眼力擂台","Price sense duel")),
  el("p",t("两个人，一道题。看看谁的判断更接近群体参照。","Two people, one clue. See whose estimate is closer to the crowd reference.")));
 page.append(a(t("← 今天玩什么 · 价值游乐场","← Playground · choose what to play"),"#playground","play-back"));
 hero.append(intro,el("div","◎ × ◎","duel-mark"));hero.lastChild.setAttribute("aria-hidden","true");page.append(hero);
 if(demo)page.append(el("p",t("隔离模拟擂台 · 全部题目与参照均为预设样例，不代表真实行情。","ISOLATED SIMULATED DUEL · Preset listings and references, not real market evidence."),"duel-demo-banner"));
 const main=el("div");main.dataset.duelBody="";page.append(main);
 const rules=el("details",null,"duel-rules");rules.append(el("summary",t("怎么玩？规则与隐私","How to play · rules and privacy")),
 el("p",t("自愿猜价，不是真实报价，不下单、不付费、不设赌注或奖励。先锁定双方判断，再对照首次 5 份估价所在完整秒的群体中位数。同秒报价一并计入。","Voluntary practice only: no real bid, order, fee, stake or prize. Both guesses are locked before comparing with the median through the completed second of the fifth estimate.")),
 el("p",t("按猜价与参照的绝对相对差四舍五入到整数百分比，数值较小的一方更接近；相同则平手。参照不是标准答案，公开结果也可以查找，本局不是防作弊比赛。","Absolute relative difference is rounded to a whole percent. Lower is closer; equal scores tie. The reference is not a correct price, and public results can be looked up. This is not an anti-cheat contest.")),
 el("p",t("参与时仅为本局计算误差分值，不保存原猜价或其他身份；对方看不到你的具体金额或分值。邀请链接可由一位持有者接受一次，完成后只有本局原浏览器参与者能看自己的结果。本机最多保留六个未过期的快捷入口，不存战绩，可在游乐场清除。24 小时后不可访问；任一方可撤回整局。","The server computes only this duel's difference score, without storing the original amount or other identity. Opponents never see your amount or score. Anyone holding the invitation can take the one guest slot; once complete only participating browsers can see their own result. This browser remembers up to six unexpired shortcuts, not results; clear them in the Playground. Access expires after 24 hours. Either participant can withdraw the whole duel.")));
 page.append(rules);
 const dest=(type,id)=>duelURL(type,id,demo);
 const full=(type,id)=>{const u=new URL("/",location.origin);u.searchParams.set("lang",locale);u.hash=dest(type,id);return u.href;};
 function message(text){const p=el("p",text,"duel-notice");p.setAttribute("role","status");main.replaceChildren(p);}
 function actions(...items){const row=el("div",null,"duel-actions");row.append(...items);main.append(row);return row;}
 function goNew(){if(s?.id||s?.round)location.hash=dest();else render(app,locale);}
 function statusRetry(text){message(text);actions(b(t("重试","Retry"),()=>render(app,locale)),a(t("回单人练习","Back to solo practice"),demo?"#practice?demo=1":"#practice"));}
 function withdraw(id){
  const slot=el("section",null,"duel-withdraw");
  slot.append(b(t("撤回本局","Withdraw this duel"),()=>{
   slot.replaceChildren(el("p",t("确认撤回？对决记录和双方结果将不可访问，真实估价不受影响。","Withdraw the entire duel? Neither participant will have access to the result; real estimates are unaffected.")),
    b(t("确认撤回","Confirm withdrawal"),async e=>{e.target.disabled=true;try{await request(demo,"duels/"+id,"DELETE");forgetDuel(id,demo);if(live()){message(t("本局已撤回。","This duel was withdrawn."));actions(b(t("回到擂台","Back to duels"),goNew));}}catch{if(live()){slot.append(el("p",t("无法确认撤回。只有本局参与浏览器可以撤回，请稍后重试。","Withdrawal could not be confirmed. Only a participating browser can withdraw; retry later.")));e.target.disabled=false;}}},
    "secondary"),b(t("取消","Cancel"),()=>render(app,locale),"secondary"));
  },"secondary"));return slot;
 }
 function unavailable(id=s?.id){
  if(id)forgetDuel(id,demo);
  message(t("这局暂时不可用。可能已过期、撤回，或原题不再符合公开证据条件。不会显示旧题、旧金额或旧结果。","This duel is unavailable. It may have expired, been withdrawn or lost its eligible public evidence. No stale clue, amount or result is shown."));
  actions(b(t("重新选题","Choose another round"),goNew));
  if(id)main.append(withdraw(id));
 }
 function card(clue){
  const c=el("article",null,"duel-clue");
  c.append(el("p",(en?categories[clue.category]||clue.category:clue.category)+" · "+clue.currency+(contexts[clue.context]?" · "+contexts[clue.context][en?1:0]:""),"eyebrow"),el("h2",clue.title));
  c.lastChild.dataset.duelTitle="";
  if(clue.description)c.append(el("p",clue.description));
  if(clue.limits)c.append(el("p",t("限制：","Limitations: ")+clue.limits,"muted"));
  if(!clue.description&&!clue.limits)c.append(el("p",t("更多规格未说明。根据现有线索猜就好。","No extra specifications. Use the available clues."),"muted"));
  return c;
 }
 function copyBox(label,payload,caption){
  const slot=el("div",null,"duel-copy");
  slot.append(b(label,async()=>{
   let copied=false;try{await navigator.clipboard.writeText(payload);copied=true;}catch{}
   if(!live()||!slot.isConnected)return;
   const field=el("textarea");field.setAttribute("aria-label",caption);field.readOnly=true;field.value=payload;field.setSelectionRange(0,0);
   const msg=el("p",copied?t("已复制，自己决定发给谁。","Copied. You decide who to send it to."):t("复制这段文字后自行发送。","Copy the message yourself to share."));msg.setAttribute("role","status");
   slot.replaceChildren(msg,field);if(!copied){field.focus();field.select();}
  }));return slot;
 }
 function expiry(at){return el("p",t("为保护隐私，访问有效至：","Privacy expiry: ")+new Intl.DateTimeFormat(en?"en":"zh-CN",{dateStyle:"medium",timeStyle:"short"}).format(new Date(at)),"muted");}
 function seats(role,done,result){
  const game=el("div",null,"duel-seats");
  function side(which,icon,name,complete){
   let winner=false;if(done&&result&&result.outcome!=="tie")winner=(result.outcome==="closer"?role:(role==="host"?"guest":"host"))===which;
   const c=el("div",null,"duel-seat"+(winner?" duel-seat-closer":""));
   const mark=el("span",icon,"duel-avatar");mark.setAttribute("aria-hidden","true");
   c.append(mark,el("strong",name+(role===which?t("（你）"," (you)"):"")),el("small",complete?t("判断已锁定","Guess locked"):t("等待接题","Waiting for guest")));
   return c;
  }
  game.append(side("host","◎",t("发起席","Host"),true),el("span","VS","duel-vs"),side("guest","◈",t("接题席","Guest"),done));return game;
 }
 function form(clue,mode,id){
  const box=el("form",null,"duel-form");const label=el("label",t("你的练习猜价","Your practice guess")+" ("+clue.currency+")");label.htmlFor="duel-guess";
  const input=el("input");input.id="duel-guess";input.required=true;input.inputMode=clue.currency==="JPY"?"numeric":"decimal";input.autocomplete="off";input.maxLength=12;
  const consent=el("label",null,"duel-consent"),check=el("input");check.type="checkbox";check.required=true;consent.append(check,el("span",t("自愿参与，同意只为本局计算并短期保存误差分值。原猜价不保存，不会变公开估价；本机保留短期续局入口。","I opt in to calculating and temporarily storing this duel's difference score. The original guess is not stored; this is not a public bid. A short-lived resume link is kept on this browser.")));
  const submit=el("button",mode==="host"?t("锁定判断，发起对决","Lock guess and invite a friend"):t("接招！锁定判断","Accept and lock my guess"));submit.type="submit";
  const info=el("p");info.setAttribute("role","status");info.id="duel-status";input.setAttribute("aria-describedby",info.id);
  box.append(label,input,consent,submit,info);box.onsubmit=async e=>{
   e.preventDefault();if(submit.disabled||!check.checked)return;
   if(parseGuess(input.value,clue.currency)==null){info.textContent=t("请输入有效金额（日元为整数，其它币种最多两位小数）。","Enter a valid amount (whole yen; up to two decimals otherwise).");input.focus();return;}
   submit.disabled=true;input.readOnly=true;info.textContent=t("正在锁定本局判断…","Locking this duel's guess…");
   try{const data=await request(demo,mode==="host"?"duels":"duels/"+id+"/join","POST",mode==="host"?{round:clue.round,guess:input.value}:{guess:input.value});
    if(!live())return;
    if(mode==="host")history.pushState(null,"",dest("id",data.id));
    // Reopen canonical state and prove the per-duel browser cookie, without
    // holding an unverified participant result in UI memory.
    render(app,locale);
   }catch(e){if(!live())return;
    if(["DUEL_ROUND_UNAVAILABLE","DUEL_UNAVAILABLE","DUEL_BUSY_OR_CHANGED"].includes(e.code)){unavailable(id);return;}
    if(["DUEL_FILLED","DUEL_FILLED_OR_CHANGED","DUEL_ALREADY_PARTICIPANT"].includes(e.code)){render(app,locale);return;}
    info.textContent=e.status===429?t("请求较频繁，稍后再试。","Too many attempts. Try later."):t("网络未能确认本次提交；可刷新本局核对状态。","Submission could not be confirmed. Reopen the duel to check its state.");
    submit.disabled=false;input.readOnly=false;
   }
  };return box;
 }
 function play(clue,mode,id){
  main.replaceChildren(card(clue),el("p",mode==="host"?t("先锁定你的猜价，再把同题链接发给一个朋友。","Lock a guess first, then share the same challenge with a friend."):t("你是接题人。第一位成功提交的受邀者锁定这个席位。","You are the invited challenger. The first successful guest submission takes this slot."),"muted"),form(clue,mode,id));
  if(id&&currentExpiry)main.append(expiry(currentExpiry));
  main.append(posterTrigger(locale,[{kind:"duel",round:clue.round,demo}],t("制作公开同题海报（不进入本局）","Make public challenge poster (not this duel)")));
 }
 let currentExpiry="";
 function show(data){
  if(!live())return;
  if(data.role==="visitor")forgetDuel(data.id,demo);else rememberDuel(data,demo);
  if(data.role==="visitor"&&data.state==="complete"){message(t("本局已经完成。只有原参与浏览器可看自己的结果；邀请链接不会显示他人的战绩。","This duel is complete. Only participating browsers can see their own result; the invitation link reveals no private scores."));actions(b(t("开一局新的","Start a new duel"),goNew));return;}
  currentExpiry=data.expiresAt;
  if(data.role==="visitor"){play(data.card,"guest",data.id);return;}
  if(data.state==="waiting"){
   const waitingTitle=el("h2",t("第一把尺子已就位，等另一位朋友。","One measuring tape is ready. Waiting for a friend."));waitingTitle.setAttribute("role","status");waitingTitle.tabIndex=-1;
   main.replaceChildren(seats(data.role,false),waitingTitle,card(data.card),expiry(data.expiresAt));waitingTitle.focus({preventScroll:true});
   const payload=fixturePrefix+t("我已锁定一道眼力题。你觉得它值多少？来同题对决（练习而已，没有标准答案）：","I've locked my guess. Think you can get closer to the crowd? Join this practice duel, no correct answer:")+" "+full("id",data.id);
   main.append(copyBox(t("复制无剧透邀请","Copy spoiler-free invitation"),payload,t("好友邀请链接","Friend invitation")));
   main.append(posterTrigger(locale,[{kind:"duel",round:data.card.round,demo}],t("制作公开同题海报（不进入本局）","Make public challenge poster (not this duel)")));
   actions(b(t("核对好友是否已完成","Check whether your friend is done"),()=>render(app,locale),"secondary"),a(t("先去逛逛 · 可在游乐场续局","Explore for now · resume in Playground"),"#playground"));
   main.append(withdraw(data.id));return;
  }
  const r=data.result,game=el("section",null,"duel-result");game.dataset.duelResult="";
  const headline=r.outcome==="closer"?t("这把尺子，这回少绕了个弯！","Your measuring tape was closer this time!"):r.outcome==="tie"?t("你俩像共用了一把尺。","Looks like you shared a measuring tape."):t("另一把尺子这次更近。","The other measuring tape was closer this time.");
  const subtitle=r.outcome==="closer"?t("你更接近群体参照 · 不代表猜中了真价。","You were closer to the crowd reference, not necessarily the true price."):r.outcome==="tie"?t("整数相对差相同，本局平手。","Equal rounded relative differences: a tie."):t("好友更接近群体参照。群体判断不是真值，差别值得看看。","Your friend was closer to the reference. Crowd judgment is not truth; differences are worth exploring.");
  const band={near:t("很接近参照 · 0–5%","Near the reference · 0–5%"),close:t("有一点距离 · 6–15%","A little apart · 6–15%"),apart:t("有明显距离 · 16–35%","Further apart · 16–35%"),wide:t("判断方向不同 · 36% 以上","A broader difference · 36% or more")}[r.band];
  const title=el("h2",headline);title.tabIndex=-1;title.setAttribute("role","status");
  const ref=el("div",null,"duel-reference");ref.append(el("span",demo?t("预设模拟参照中位数","Preset simulated reference median"):t("首次揭晓群体中位数","First-reveal crowd median")),el("strong",new Intl.NumberFormat(en?"en":"zh-CN",{style:"currency",currency:data.card.currency,currencyDisplay:"code"}).format(r.medianMinor/(data.card.currency==="JPY"?1:100))),el("small",r.count+(demo?t(" 份模拟报价，不代表真实行情"," preset estimates, not real market data"):t(" 份早期估价，并非成交价"," early estimates, not a verified sale price"))));
  game.append(el("span","✳   REVEALED   ✳","duel-reveal-mark"),seats(data.role,true,r),title,el("p",subtitle),ref,el("p",t("仅你的区间：","Your band only: ")+band,"duel-band"));
  game.append(el("p",t("对方的具体分值和原猜价不会显示。","The other participant's exact score and original guess are not shown."),"muted"));main.replaceChildren(game,card(data.card),expiry(data.expiresAt));title.focus({preventScroll:true});
  const resultText=fixturePrefix+t("Worther 眼力擂台：","Worther price sense duel: ")+subtitle+" "+band+" "+t("没有标准答案，不含原金额，来猜同一题：","No correct price or original amount included. Try the same clue:")+" "+full("round",data.card.round);
  main.append(copyBox(t("复制我的匿名战绩（不含金额）","Copy my anonymous result (no amounts)"),resultText,t("我的匿名战绩","My anonymous result")));
  main.append(posterTrigger(locale,[{kind:"duel",round:data.card.round,demo},{kind:"duel-result",round:data.card.round,demo,band:r.band,verify:async signal=>{
   const fresh=await request(demo,"duels/"+data.id,"GET",undefined,signal);
   return fresh.role===data.role&&fresh.state==="complete"&&fresh.card?.round===data.card.round&&fresh.result?.band===r.band&&fresh.result?.medianMinor===r.medianMinor&&fresh.result?.count===r.count;
  }}],t("制作挑战海报 / 匿名战报","Make challenge poster / anonymous recap")));
  actions(a(t("同题再玩一局","Play the same clue again"),dest("round",data.card.round)),b(t("换一道题看看","Choose another clue"),goNew,"secondary"));
  if(!demo)actions(a(t("去核对公开原帖","Inspect the original public post"),"#item="+encodeURIComponent(data.card.round.split("~")[0])));
  main.append(withdraw(data.id));
 }
 async function run(){
  if(!s){message(t("邀请链接格式不完整。","Invalid duel link."));actions(a(t("回到擂台","Back to duels"),"#duel"));return;}
  if(demo&&document.querySelector("#sandbox-info")?.hidden!==false){message(t("模拟擂台只在隔离体验区开放。","The simulated duel is available only in the isolated preview."));return;}
  message(t("正在核对题目…","Checking the current round…"));
  try{
   if(s.id){const data=await request(demo,"duels/"+s.id);if(live())show(data);return;}
   let round=s.round;
   if(!round){
    let deck=await request(demo,"deck");
    if(demo&&!deck.rounds.length){await new Promise(r=>setTimeout(r,1150));deck=await request(demo,"deck");}
    if(!live())return;
    if(!deck.rounds.length){message(t("暂时没有符合条件的真实题目。不会用模拟题填充真实擂台。","No eligible genuine rounds yet. Simulated data is not used to fill the regular duel."));
     if(!demo&&document.querySelector("#sandbox-info")?.hidden===false)actions(a(t("进入独立模拟擂台","Try the separate simulated duel"),"#duel?demo=1"));
     actions(a(t("去看看单人练习","Explore solo practice"),demo?"#practice?demo=1":"#practice"));return;}
    round=deck.rounds[0];
    const clue=await request(demo,"card?round="+encodeURIComponent(round));if(!live())return;
    if(deck.rounds.length>1){play(clue,"host");const picker=el("div",null,"duel-actions");deck.rounds.forEach((token,i)=>{if(token!==round)picker.append(a(t("换第 "+(i+1)+" 题","Try clue "+(i+1)),dest("round",token)));});main.prepend(picker);}
    else play(clue,"host");
   }else{const clue=await request(demo,"card?round="+encodeURIComponent(round));if(live())play(clue,"host");}
  }catch(e){if(!live())return;if(e.status===404||e.status===409)unavailable();else statusRetry(t("暂时无法读取本局。检查网络后重试，不显示缓存结果。","Could not verify this duel. Reconnect and retry; no cached result is displayed."));}
 }
 void run();
}
if(typeof window!=="undefined"){
 window.ValueDuel={render};
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&location.hash.startsWith("#duel")&&document.querySelector("[data-price-duel]")&&scope()?.id)routeFromHash();});
 window.addEventListener("pageshow",e=>{if(e.persisted&&location.hash.startsWith("#duel"))location.reload();});
}
