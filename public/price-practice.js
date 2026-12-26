// No bid, view or analytics events. The practice amount never leaves this tab.
import {practiceHistory,rememberPractice,clearPractice} from "./play-records.js";
import {posterTrigger,comparisonBand} from "./poster-trigger.js";
const token=/^[A-Za-z0-9_-]{1,100}~(?:0|[1-9][0-9]{0,14})$/;
export function parseGuess(s,currency){
  s=String(s).trim();const scale=currency==="JPY"?1:100;
  const m=(scale===1?/^(0|[1-9]\d{0,7})$/:/^(0|[1-9]\d{0,7})(?:\.(\d{1,2}))?$/).exec(s);
  if(!m)return null;
  const n=Number(m[1])*scale+Number(((m[2]||"")+"00").slice(0,2));
  return n>0&&n<=10000000*scale?n:null;
}
const ctxs={new:["全新","New"],like_new:["近新","Like new"],used:["已使用","Used"],repair:["待修","Needs repair"],remote:["远程服务","Remote"],onsite:["现场服务","On-site"],hybrid:["混合服务","Hybrid"],idea:["想法阶段","Idea"],specified:["要求明确","Specified"],flexible:["方案灵活","Flexible"]};
const cats={"闲置好物":"Pre-owned goods","技能服务":"Services","奇怪需求":"Unusual requests"};
const sectionURL=(round,demo)=>"#practice?"+(demo?"demo=1&":"")+"round="+encodeURIComponent(round);
function el(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;}
async function read(path,signal,demo){
  const r=await fetch((demo?"/api/practice-demo/":"/api/practice/")+path,{signal,credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer"});
  if(demo&&r.ok&&(r.headers.get("x-community-mode")!=="sandbox"||r.headers.get("x-practice-fixture")!=="synthetic-walkthrough"))throw new Error("not a demo");
  if(!r.ok){const error=new Error("request");error.status=r.status;throw error;}return r.json();
}
let active;
async function render(app,locale){
  active?.abort();active=new AbortController();const signal=active.signal;
  const en=locale==="en",t=(a,b)=>en?b:a;
  const raw=location.hash.split("?")[1]||"",q=new URLSearchParams(raw),requested=q.get("round"),demo=q.get("demo")==="1";
  const isSandbox=document.querySelector("#sandbox-info")?.hidden===false;
  const get=(path,signal)=>read(path,signal,demo);
  const sec=el("section",null,"price-practice");sec.dataset.pricePractice="";app.replaceChildren(sec);
  const live=()=>sec.isConnected&&!signal.aborted;
  sec.setAttribute("aria-labelledby","price-practice-heading");
  const label=el("div","WORTHER  /  PRICE PRACTICE","eyebrow");
  const title=el("h1",t("今日眼力价","The daily price challenge"));title.id="price-practice-heading";
  const intro=el("p",t("先读物品或服务线索，猜一个价，再看最早一批人怎么估。没有标准答案，也不产生真实报价。","Read the clues, guess a price, then see the early crowd’s estimate. There is no correct price and this is not a real bid."));
  const body=el("div");body.dataset.practiceBody="";const foot=el("aside");sec.append(label,title,intro,body,foot);
  const back=el("a",t("← 今天玩什么 · 价值游乐场","← Playground · choose what to play"),"play-back");back.href="#playground";sec.prepend(back);
  if(demo){label.textContent=t("独立沙盒 · 预设演示","ISOLATED SANDBOX · SIMULATED");intro.textContent=t("这是一道交互演示。题目与报价都是仓库预置示例，不来自真实用户，不代表行情，也不会计入正式练习。","This is a walkthrough. All listings and estimates here are preset fixtures, not real users or market evidence. Demo progress is separate.");}
  function action(txt,fn){const b=el("button",txt,"secondary");b.type="button";b.addEventListener("click",fn);return b;}
  const home=()=>{if(location.hash==="#practice")render(app,locale);else location.hash="practice";};
  function state(text,again=false){const p=el("p",text);p.setAttribute("role","status");body.replaceChildren(p);
    if(again)body.append(action(t("重试","Retry"),()=>render(app,locale)),action(t("返回今日题目","Today's rounds"),home));}
  function unavailable(){state(t("这道题已不可用。原帖可能下架、线索已变，或样本不足；不显示旧答案。","This round is unavailable. Its source, clues or eligible sample may have changed. No old result is shown."),true);}
  function fail(e){if(!live())return;if([400,404].includes(e.status))unavailable();
    else state(t("暂时无法读取题目。请联网后重试；不会用缓存估价替代。","The round could not be loaded. Reconnect and retry; no cached price is substituted."),true);}
  const link=(txt,href)=>{const a=el("a",txt);a.href=href;return a;};
  const shareUrl=round=>{const u=new URL("/",location.origin);u.hash=sectionURL(round,demo);return u.href;};
  function share(round){
    const u=shareUrl(round),box=el("div");box.className="pp-share";
    box.append(action(t("邀请朋友猜同一题","Invite a friend to this round"),async()=>{
      let copied=false;try{await navigator.clipboard.writeText(u);copied=true;}catch{/* provide manual copy */}
      if(!live())return;
      const field=el("input");field.readOnly=true;field.value=u;field.setAttribute("aria-label",t("不含答案的链接","Spoiler-free link"));
      const msg=el("span",copied?t("已复制题目链接，不含答案。","Round link copied. No answer included."):t("复制以下题目链接，不含答案。","Copy this link. It contains no answer."));msg.setAttribute("role","status");box.replaceChildren(msg,field);if(!copied){field.focus();field.select();}
    }));return box;
  }
  let rounds=[],day="";
  function footer(){
    const h=practiceHistory(demo);const small=el("p",(demo?t("演示 · ","Demo · "):"")+t("本机已练 "+h.length+" 题（最多保留最近 60 题）。不保存金额，不跨设备同步。","This browser remembers "+h.length+" completed rounds (up to 60), not amounts. No cross-device sync."));
    foot.replaceChildren(small);if(h.length)foot.append(action(t("清除本机练习记录","Clear local practice history"),()=>{clearPractice(demo);footer();}));
  }
  function choices(selected){
    const nav=el("nav");nav.className="pp-rounds";nav.setAttribute("aria-label",t("今日题目","Today's rounds"));
    const done=practiceHistory(demo);rounds.forEach((r,i)=>{const a=link((en?"Round ":"第 ")+(i+1)+(en?"":" 题")+(done.includes(r)?" ✓":""),sectionURL(r,demo));
      if(r===selected)a.setAttribute("aria-current","page");nav.append(a);});return nav;
  }
  function money(n,c){return new Intl.NumberFormat(en?"en":"zh-CN",{style:"currency",currency:c,currencyDisplay:"code"}).format(n/(c==="JPY"?1:100));}
  async function show(round,card){
    if(!live())return;
    const kicker=el("p",(en?(cats[card.category]||card.category):card.category)+" · "+card.currency+(ctxs[card.context]?" · "+ctxs[card.context][en?1:0]:""),"eyebrow");
    const h=el("h2",card.title);h.dataset.practiceTitle="";
    const panel=el("article",null,"pp-card");panel.append(kicker,h);
    if(card.description)panel.append(el("p",card.description));
    if(card.limits)panel.append(el("p",t("限制或瑕疵：","Limitations: ")+card.limits));
    if(!card.description&&!card.limits)panel.append(el("p",t("发布者未提供更多规格，请按现有线索判断。","No additional specifications were supplied. Use the clues available."),"muted"));
    const area=el("div");panel.append(area);
    body.replaceChildren();if(day)body.append(el("p",day+" · UTC+8","muted"));if(rounds.length)body.append(choices(round));const posterBox=el("div",null,"pp-poster");const challenge={kind:"practice",round,demo};
    posterBox.append(posterTrigger(locale,[challenge]));body.append(panel,share(round),posterBox);
    body.append(link(demo?t("去独立模拟擂台 · 好友对决","Try the separate simulated friend duel"):t("同一道题，发个好友对决 →","Challenge a friend on this clue →"),demo?"#duel?demo=1":"#duel?round="+encodeURIComponent(round)));
    const form=el("form");form.className="pp-form";const lab=el("label",t("你觉得值多少？","What's your estimate?")+" ("+card.currency+")");lab.htmlFor="practice-guess";
    const input=el("input");input.id="practice-guess";input.inputMode=card.currency==="JPY"?"numeric":"decimal";input.autocomplete="off";input.maxLength=12;input.required=true;
    const submit=el("button",t("锁定我的猜价，看对照","Lock my guess and compare"));submit.type="submit";const error=el("p");error.setAttribute("role","status");error.id="practice-error";input.setAttribute("aria-describedby",error.id);
    form.append(lab,input,submit,error);area.append(form);
    form.onsubmit=async ev=>{ev.preventDefault();if(submit.disabled)return;const mine=parseGuess(input.value,card.currency);
      if(mine==null){error.textContent=t("请输入大于 0、不超过 1000 万的金额；日元用整数，其他币种最多两位小数。","Enter a positive amount up to 10 million. Whole yen only; otherwise, up to two decimal places.");input.focus();return;}
      submit.disabled=true;input.readOnly=true;
      try{const r=await get("reveal?round="+encodeURIComponent(round),signal);if(!live())return;
        rememberPractice(round,demo);footer();const diff=mine-r.medianMinor;
        const result=el("section",null,"pp-result");result.dataset.practiceResult="";result.setAttribute("aria-labelledby","practice-compare");
        const hdr=el("h3",t("你的判断和当时的人群","Your guess and the early crowd"));hdr.id="practice-compare";hdr.tabIndex=-1;
        result.append(hdr,el("p",t("你猜：","Your guess: ")+money(mine,card.currency)),el("p",t("群体中位数：","Crowd median: ")+money(r.medianMinor,card.currency)),
          el("strong",diff===0?t("恰好相同","Exactly the same"):((diff>0?t("你高出 ","You were above by "):t("你低了 ","You were below by "))+money(Math.abs(diff),card.currency))),
          el("p",demo?t("本演示使用 "+r.count+" 份预设报价，不代表真实用户或成交。","This demonstration uses "+r.count+" preset estimates, not actual users or transactions."):t("截至第 5 位不同估价身份提交的那一秒，共 "+r.count+" 份匿名估价。差额不是对错，也不是成交价。","Includes "+r.count+" anonymous estimates through the second the fifth distinct estimator submitted. The difference is not a score or a sale price.")),
          demo?el("p",t("示例来源：Worther 预览初始化数据。正式练习从这里打开真实原帖。","Source: Worther sandbox factory fixtures. In an ordinary round, this opens the real public listing.")):link(t("对照原帖与公开线索","Explore the original public post"),"#item="+encodeURIComponent(r.source)));
        const next=rounds.find(x=>x!==round&&!practiceHistory(demo).includes(x));if(next)result.append(link(t("下一道未练题 →","Next unplayed round →"),sectionURL(next,demo)));
        area.replaceChildren(result);
        const band=comparisonBand(mine,r.medianMinor);
        posterBox.replaceChildren(posterTrigger(locale,[challenge,{kind:"solo-result",round,demo,band,verify:async signal=>{
          const fresh=await get("reveal?round="+encodeURIComponent(round),signal);
          return fresh.round===round&&fresh.medianMinor===r.medianMinor&&fresh.count===r.count;
        }}],t("制作挑战海报 / 匿名战报","Make challenge poster / anonymous recap")));
        const nav=body.querySelector(".pp-rounds");if(nav)nav.replaceWith(choices(round));hdr.focus();
      }catch(e){fail(e);}
    };
  }
  footer();state(t("正在找可练的公开题目…","Finding eligible public rounds…"));
  if(raw&&([...q.keys()].some(k=>!["demo","round"].includes(k)||q.getAll(k).length!==1)||(q.has("demo")&&!demo)||(q.has("round")&&!token.test(requested))))return unavailable();
  if(demo&&!isSandbox){state(t("演示只在隔离预览中提供。","The walkthrough is available only in the isolated preview."));body.append(link(t("查看正常题库","Open regular rounds"),"#practice"));return;}
  try{
    // Deep links do not depend on a successful deck request.
    if(requested){const deckTask=get("deck",signal).catch(()=>null);
      const card=await get("card?round="+encodeURIComponent(requested),signal);await show(requested,card);
      void deckTask.then(d=>{if(!live()||!d)return;rounds=d.rounds;day=d.day;if(rounds.length&&!body.querySelector(".pp-rounds")&&body.querySelector(".pp-card"))body.prepend(choices(requested));});
    }else{let d=await get("deck",signal);
      // A freshly provisioned sandbox fixture may still be in the fifth bid's clock second.
      if(demo&&d.rounds.length===0&&live()){await new Promise(r=>setTimeout(r,1150));if(!live())return;d=await get("deck",signal);}
      if(!live())return;rounds=d.rounds;day=d.day;
      if(!rounds.length){state(t("今天没有合适的公开题目。要有至少 5 份估价，而且线索仍和首次估价时一致。晚些再来。","No eligible public rounds today. A round needs five estimates and clues consistent with its first estimate. Check back later."));if(isSandbox&&!demo){const a=link(t("试做预设演示题（非真实行情）","Try a simulated walkthrough (not market data)"),"#practice?demo=1");a.dataset.practiceDemo="";body.append(a,el("br"));}
        if(isSandbox&&!demo)body.append(link(t("进入独立模拟好友擂台","Try the separate simulated friend duel"),"#duel?demo=1"),el("br"));
        body.append(link(t("去发现真实待估内容","Discover genuine listings"),"#discover"));return;}
      const selected=rounds.find(x=>!practiceHistory(demo).includes(x))||rounds[0];
      const card=await get("card?round="+encodeURIComponent(selected),signal);if(!live())return;history.replaceState(history.state,"",sectionURL(selected,demo));await show(selected,card);}
  }catch(e){fail(e);}
}
if(typeof window!=="undefined"){window.ValuePractice={render};window.addEventListener("pagehide",()=>active?.abort());document.addEventListener("visibilitychange",()=>{if(!document.hidden && location.hash.startsWith("#practice") && document.querySelector("[data-price-practice]"))window.ValuePractice.render(document.querySelector("[data-price-practice]").parentElement,document.documentElement.lang.startsWith("en")?"en":"zh-CN");});window.addEventListener("pageshow",e=>{if(e.persisted&&location.hash.startsWith("#practice"))location.reload();});}
