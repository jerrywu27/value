import {TOPIC_PROMPTS,TOPIC_SCOPE,TOPIC_ID,validTopicLens,lensForCategory,promptFor,exactPrompt,boardRoute,topicRoute,parseTopicRoute} from "./topic-prompts.js";
import {subcategoryLabel} from "./taxonomy.js";
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const a=(text,href,cls="topic-link")=>{const n=el("a",text,cls);n.href=href;return n;};
const b=(text,fn,cls="secondary")=>{const n=el("button",text,cls);n.type="button";n.onclick=fn;return n;};
const categories={"闲置好物":"Pre-owned goods","技能服务":"Services","奇怪需求":"Unusual requests"};
const currencies=["CNY","USD","SGD","HKD","EUR","GBP","JPY"];
let controller=null;
async function read(path,signal){
 if(bootPending||catalogOnly)throw Error("read only");
 const r=await fetch(path,{credentials:"omit",signal,cache:"no-store",referrerPolicy:"no-referrer"});
 if(!r.ok)throw Object.assign(Error("not available"),{status:r.status});return r.json();
}
function validPost(post){
 if(!post||typeof post.id!=="string"||!TOPIC_ID.test(post.id)||!(post.title===null||typeof post.title==="string")||!Object.hasOwn(categories,post.category)||!currencies.includes(post.currency)||typeof post.subcategory!=="string")return false;
 if(post.state==="pending")return Number.isInteger(post.bidCount)&&post.bidCount>=0&&post.bidCount<5&&!Object.hasOwn(post,"commentCount")&&!Object.hasOwn(post,"multipleVoices");
 return post.state==="revealed"&&Number.isInteger(post.commentCount)&&post.commentCount>=0&&post.commentCount<=20&&typeof post.capped==="boolean"&&post.capped===(post.commentCount===20)&&typeof post.multipleVoices==="boolean"&&(!post.multipleVoices||post.commentCount>=2)&&!Object.hasOwn(post,"bidCount");
}
export function validBoard(data,lens){
 if(data?.lens!==lens||data.windowDays!==7||data.limits?.commentSample!==20||data.limits?.perLane!==3||data.limits?.newest!==120||data.limits?.recentRows!==360||typeof data.checkedAt!=="string"||!Number.isFinite(Date.parse(data.checkedAt))||!data.lanes)return false;
 const seen=new Set();
 for(const lane of ["pending","discussing","opening"]){
  const rows=data.lanes[lane];if(!Array.isArray(rows)||rows.length>3)return false;
  for(const row of rows){
   if(!validPost(row)||seen.has(row.id)||(lens!=="all"&&row.category!==TOPIC_SCOPE[lens])||
      (lane==="pending"?row.state!=="pending"||row.title===null:row.state!=="revealed"||row.multipleVoices!==(lane==="discussing")))return false;
   seen.add(row.id);
  }
 }
 return true;
}
function canonicalLink(hash,locale){const u=new URL("/",location.origin);u.searchParams.set("lang",locale);u.hash=hash;return u.href;}
function render(app,locale){
 controller?.abort();controller=new AbortController();const signal=controller.signal;
 const en=locale==="en",t=(zh,eng)=>en?eng:zh,scope=parseTopicRoute(location.hash),
       sandbox=document.querySelector("#sandbox-info")?.hidden===false;
 const page=el("section",null,"topic-page");page.dataset.topicPage="";page.setAttribute("aria-labelledby","topic-heading");app.replaceChildren(page);
 const live=()=>page.isConnected&&!signal.aborted;
 const hero=el("section",null,"topic-hero"),copy=el("div",null,"topic-hero-copy");
 copy.append(el("p","WORTHER / TOPIC STUDIO","topic-kicker"));
 const heading=el("h1",scope?.kind==="post"?t("这题怎么聊？","What's your angle?"):t("脑洞价值话题场","The value topic room"));heading.id="topic-heading";heading.tabIndex=-1;
 copy.append(heading,el("p",scope?.kind==="post"?t("价值没有标准答案，先换个角度。","Value is not a single answer. Try another angle."):t("脑洞有价？让一个好问题，把讨论打开。","What is an idea worth? A good question opens the discussion.")));
 const mark=el("div",null,"topic-mark");mark.setAttribute("aria-hidden","true");mark.append(el("span","?"),el("i","…"));
 hero.append(copy,mark);page.append(hero);
 const nav=el("div",null,"topic-top-actions");nav.append(a(t("← 返回发现","← Explore"),"#discover"),a(t("◎ 先玩眼力价","◎ Price Playground"),"#playground"));page.append(nav);
 if(sandbox)page.append(el("p",t("公开体验区 · 示例与测试留言不代表真实社区热度。","Sandbox · preset listings and test comments do not represent real community activity."),"topic-sandbox"));
 const body=el("div");body.dataset.topicBody="";page.append(body);
 const status=(target,msg,retry)=>{const p=el("p",msg,"topic-notice");p.setAttribute("role","status");target.replaceChildren(p);if(retry)target.append(b(t("重新读取","Reload"),retry));};
 const cat=post=>(en?categories[post.category]:post.category)+(post.subcategory?" · "+subcategoryLabel(post.category,post.subcategory,locale):"")+" · "+post.currency;
 const displayTitle=p=>p.title===null?t("一条公开待估内容（省略可能含价格提示的标题）","A public listing awaiting estimates (title omitted: may hint at price)"):p.title;
 const metric=p=>p.state==="pending"?t(p.bidCount+" / 5 份当前有效估价",p.bidCount+" / 5 current estimates"):
  t("近7日 "+(p.capped?"20+":p.commentCount)+" 条可见留言（含访客回复）","Last 7 days: "+(p.capped?"20+":p.commentCount)+" visible comments (including guest replies)");
 const safeShare=(target,button,payload)=>{
  button.disabled=true;const r=el("div",null,"topic-copy-output");
  const msg=el("p");msg.setAttribute("role","status");
  const field=el("textarea");field.readOnly=true;field.value=payload;field.setAttribute("aria-label",t("话题分享文案","Topic share text"));
  target.replaceChildren(r);r.append(msg,field);
  void (async()=>{let copied=false;try{await navigator.clipboard.writeText(payload);copied=true;}catch{}
   if(!live()||!r.isConnected)return;msg.textContent=copied?t("已复制公开话题链接。由你决定发给谁。","Public topic link copied. You decide who to send it to."):t("请复制以下文案，自行分享。","Copy the text to share yourself.");
   if(!copied){field.focus();field.select();}if(button.isConnected)button.disabled=false;
  })();
 };
 const prefix=sandbox?t("【公开体验区】","[Sandbox] "):"";
 function shareBoard(lens,slot,button){safeShare(slot,button,prefix+t("脑洞有价？来 Worther 话题场聊聊不同角度：","What is an idea worth? Join Worther's topic room:")+" "+canonicalLink(boardRoute(lens),locale));}
 const method=el("details",null,"topic-method");
 method.append(el("summary",t("话题是如何选出来的？","How topics are selected")),el("p",t("这里不是热搜榜。先看所选分类最近 120 件公开内容，以及全场最近 360 条状态可见的留言候选（进一步排除下架帖、隐藏根及其回复）。再按每帖近 7 日最新至多 20 条公开留言观察。","This is not a popularity ranking. The pool combines the newest 120 public listings in the selected category with the latest 360 nominally visible comment candidates across the site (excluding hidden listings and hidden-root replies). Then inspect up to 20 recent visible comments per post.")),el("p",t("近 7 天指滚动 UTC 时间；达到 20 条显示 20+（至少20条），只计公开留言/访客回复，不计浏览、点赞或创作者的编辑回复。两种匿名评论身份并非两位经验证的真人。每分场至多3条，先覆盖不同分类，再按最近公开留言或发布时间选择；不是全站完整统计。","Rolling UTC seven-day window. 20+ means at least 20. Counts include public comments and guest replies, not views, likes or editable creator responses. Separate anonymous identities are not verified people. At most three cards per group, category diversity first, then recent visible comments or publication date; not a site-wide census.")),el("p",t("未揭晓分场仅看实际估价门槛；不附群体价、心理价或讨论数量。原帖公开文字可能提及价格；此处省略明显含金额提示的待估标题。","Pending topics only use the actual estimate threshold, never asking or crowd prices or discussion counts. User prose may mention prices; obvious price-hint titles are omitted in the pending board.")));
 function lensNav(lens){
  const bar=el("nav",null,"topic-lenses");bar.setAttribute("aria-label",t("选择话题分场","Choose topic category"));
  const labels={all:t("全部话题","All"),goods:t("闲置好物 · 用处","Goods · use"),services:t("技能服务 · 工夫","Services · effort"),ideas:t("奇怪需求 · 脑洞","Unusual ideas")};
  for(const key of Object.keys(TOPIC_SCOPE)){const link=a(labels[key],boardRoute(key),"topic-lens");if(key===lens)link.setAttribute("aria-current","page");bar.append(link);}return bar;
 }
 function laneSection(lane,rows,lens){
  const descriptor={
   discussing:[t("观点正在碰头","Perspectives in conversation"),t("已揭晓 · 最新可见留言样本中至少两种匿名参与身份；按最近公开留言选择，不按数量排名。","Revealed · at least two anonymous author identities in the recent visible sample; recency, not a popularity score."),t("暂时还没有符合多角度讨论条件的内容。","No matching multi-perspective discussions right now.")],
   pending:[t("先别看参照，来估一下","Guess before comparing"),t("未揭晓 · 先做独立估价；这里不展示讨论、心理价或群体价格。","Pending · make an independent estimate first; no discussion count or prices here."),t("暂时没有符合条件的未揭晓话题。","No matching unrevealed topics right now.")],
   opening:[t("留个新角度","Offer another angle"),t("已揭晓 · 最近可见留言样本暂未观察到两种身份。你可以带着问题加入。","Revealed · fewer than two distinct author identities observed in the recent sample. Bring your own question."),t("暂时没有合适的已揭晓新话题。","No matching revealed starter topics right now.")]
  }[lane];
  const section=el("section",null,"topic-lane topic-"+lane);section.dataset.topicLane=lane;
  const h=el("h2",descriptor[0]);section.append(h,el("p",descriptor[1],"topic-sub"));
  if(!rows.length){section.append(el("div",descriptor[2],"topic-notice"));return section;}
  const grid=el("div",null,"topic-grid");
  for(const post of rows){
    const prompt=promptFor(post.category),card=el("article",null,"topic-card");card.dataset.topicCard=post.id;
    card.append(el("p",cat(post),"topic-meta"),el("h3",displayTitle(post)),el("p",metric(post),"topic-signal"));
    const quote=el("p",prompt[en?2:1],"topic-question");quote.prepend(el("span",t("发问角度","QUESTION"),"topic-question-label"));card.append(quote);
    const dest=topicRoute(post.id,prompt[0],lens);
    card.append(a(lane==="pending"?t("打开话题，独立估价 →","Open topic · estimate →"):t("打开话题，聊聊观点 →","Open topic · discuss →"),dest,"topic-solid"));
    grid.append(card);
  }
  section.append(grid);return section;
 }
 async function board(){
  const lens=scope.lens;body.replaceChildren(lensNav(lens));
  const tools=el("div",null,"topic-actions"),shareSlot=el("div");
  const copyButton=b(t("复制分场邀请","Copy topic room invite"),()=>shareBoard(lens,shareSlot,copyButton));tools.append(copyButton,b(t("更新话题","Refresh topics"),()=>render(app,locale)));
  body.append(tools,shareSlot,method);const lists=el("div");lists.dataset.topicLanes="";body.append(lists);
  status(lists,t("正在核对公开话题…","Checking current public topics…"));
  try{
   const data=await read("/api/topics?lens="+lens,signal);if(!live())return;if(!validBoard(data,lens))throw Error("invalid");
   const checked=new Intl.DateTimeFormat(en?"en":"zh-CN",{timeZone:"Asia/Shanghai",dateStyle:"medium",timeStyle:"short"}).format(new Date(data.checkedAt));
   const stamp=el("p",t("核对于 ","Checked ")+checked+" · UTC+8 · "+t("当前公开快照","Public snapshot"),"topic-meta");
   const jumps=el("nav",null,"topic-jumps");jumps.setAttribute("aria-label",t("跳转到讨论分场","Jump to topic group"));lists.replaceChildren(stamp,jumps);
   const labels={discussing:t("观点碰头","Perspectives"),pending:t("独立估价","Estimate"),opening:t("新角度","New angles")};
   for(const lane of ["discussing","pending","opening"]){
    const section=laneSection(lane,data.lanes[lane],lens);lists.append(section);
    jumps.append(b(labels[lane],()=>{const h=section.querySelector("h2");h.tabIndex=-1;h.focus({preventScroll:true});h.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});}));
   }
   if(!Object.values(data.lanes).some(rows=>rows.length))lists.append(el("p",t("脑洞场等第一份真实内容。你可以发布问题，或去游乐场练习。","The room is waiting for genuine content. Publish a question or try the Playground."),"topic-notice"));
   lists.append(a(t("我有个脑洞，去发布 →","Publish a question →"),"#publish","topic-solid"));
  }catch{if(live())status(lists,t("话题暂时读不到，不使用缓存或模仿热度。请联网重试。","Could not verify topics. No cached or fabricated activity is displayed. Retry when connected."),()=>render(app,locale));}
 }
 async function individual(){
  const id=scope.id,path="/api/topics/post?id="+encodeURIComponent(id);
  body.replaceChildren(a(t("← 返回话题场","← Topic room"),boardRoute(scope.lens)));
  const surface=el("div");surface.dataset.topicDetail="";body.append(surface,method);
  status(surface,t("正在核对这个公开话题…","Checking this public topic…"));
  try{
   const data=await read(path,signal);if(!live())return;
   const post=data?.post;if(!validPost(post)||post.id!==id||data.windowDays!==7||data.commentSample!==20||!Number.isFinite(Date.parse(data.checkedAt)))throw Error("invalid");
   let chosen=promptFor(post.category,scope.prompt);
   const lens=scope.lens==="all"||TOPIC_SCOPE[scope.lens]===post.category?scope.lens:lensForCategory(post.category);
   const detail=el("article",null,"topic-detail-card"),checked=new Intl.DateTimeFormat(en?"en":"zh-CN",{timeZone:"Asia/Shanghai",dateStyle:"medium",timeStyle:"short"}).format(new Date(data.checkedAt));detail.append(el("p",t("核对于 ","Checked ")+checked+" · UTC+8","topic-meta"),el("p",cat(post),"topic-meta"),el("h2",displayTitle(post)),el("p",metric(post),"topic-signal"),
    el("p",post.state==="pending"?t("这条话题尚未揭晓，请先独立估价，不附讨论或价格。","Not yet revealed: give an independent estimate first. No discussion or price is attached."):t("已揭晓。群体参照不是正确答案；欢迎说说自己的理由。","Revealed. The crowd reference is not a correct answer. Add your reasoning."),"topic-sub"));
   const promptBox=el("section",null,"topic-prompt-picker"),question=el("h3",chosen[en?2:1]);
   const buttons=el("div",null,"topic-actions");promptBox.append(el("span",t("挑一个发问角度（平台问题，不是用户留言）","Choose a question (platform prompt, not a user comment)"),"topic-meta"),question,buttons);
   let action=a("", "#home","topic-solid");const shareSlot=el("div"),shareBtn=b(t("复制无金额话题邀请","Copy topic invitation (no prices)"),async()=>{
    shareBtn.disabled=true;const selected=chosen;
    try{
      const fresh=(await read(path,signal)).post;
      if(!live())return;if(chosen!==selected){shareBtn.disabled=false;return;}
      if(!validPost(fresh)||fresh.id!==id||fresh.state!==post.state||fresh.category!==post.category||fresh.title!==post.title){render(app,locale);return;}
      const payload=prefix+t("这个话题，你会怎么想？","What is your angle on this topic?")+" "+selected[en?2:1]+" "+canonicalLink(topicRoute(id,selected[0],lens),locale);
      safeShare(shareSlot,shareBtn,payload);
    }catch{if(live()){surface.replaceChildren(el("p",t("话题不可用或网络异常，不复制旧链接。","The topic could not be verified. No stale link is copied."),"topic-notice"),b(t("重新核对","Recheck"),()=>render(app,locale)));}}
   });
   function paint(){
    question.textContent=chosen[en?2:1];
    for(const button of buttons.querySelectorAll("button"))button.setAttribute("aria-pressed",String(button.dataset.prompt===chosen[0]));
    if(post.state==="pending"){
      action.textContent=t("先读公开线索，提交独立估价 →","Read clues and estimate independently →");action.href="#invite="+encodeURIComponent(id);
    }else{
      action.textContent=t("带着这个问题去讨论 →","Discuss with this question →");
      action.href="#"+new URLSearchParams({item:id,section:"discussion",topic:"1",prompt:chosen[0],lens}).toString();
    }
    history.replaceState(history.state,"",topicRoute(id,chosen[0],lens));shareSlot.replaceChildren();
   }
   for(const [i,prompt] of TOPIC_PROMPTS[post.category].entries()){
    const pick=b(t("角度 "+(i+1),"Angle "+(i+1)),()=>{chosen=prompt;paint();});pick.dataset.prompt=prompt[0];buttons.append(pick);
   }
   detail.append(promptBox,action,shareBtn,shareSlot,a(t("回到分场","Back to topic room"),boardRoute(lens)));
   surface.replaceChildren(detail);paint();
  }catch(e){if(live())status(surface,e.status===404?t("这条话题已经不可见或下架，不展示旧标题。","This topic is no longer available. No old title is shown."):t("话题暂时无法核对，不显示缓存内容。","Could not verify the topic. No cached content is shown."),()=>render(app,locale));}
 }
 if(document.activeElement===document.body)heading.focus({preventScroll:true});
 if(!scope){status(body,t("话题链接不完整。","Invalid topic link."));body.append(a(t("打开话题场","Open topic room"),"#topics"));return;}
 if(scope.kind==="board")void board();else void individual();
}
// Actual discussion-entry integration; only a revealed detail with a matching
// controlled prompt can expose the starter. Never send, persist or overwrite.
export function mountStarter(post,locale){
 const slot=document.querySelector("[data-topic-starter]");if(!slot)return;
 slot.replaceChildren();slot.hidden=true;
 const p=new URLSearchParams(location.hash.slice(1)),id=p.get("item"),lens=p.get("lens");
 if(p.get("topic")!=="1"||id!==post.id||p.getAll("prompt").length!==1||!validTopicLens(lens)||!Number.isSafeInteger(Number(post.votes))||Number(post.votes)<5)return;
 const prompt=exactPrompt(post.category,p.get("prompt"));if(!prompt)return;
 const en=locale==="en",t=(zh,eng)=>en?eng:zh,question=prompt[en?2:1];slot.hidden=false;
 slot.append(el("span",t("来自话题场 · 平台问题","From the topic room · platform prompt"),"topic-kicker"),el("h3",question));
 const info=el("p",t("你可以用这道问题开头，也可以直接写自己的观点。不会自动发帖。","Use this question as an opener, or write your own view. Nothing is posted automatically."),"topic-sub");
 const message=el("p");message.setAttribute("role","status");
 slot.append(info,b(t("把问题带到评论草稿","Add question to comment draft"),()=>{
  const field=document.querySelector("#commentContent"),parent=document.querySelector("#commentParentId");
  if(!field)return;
  if(field.value.length||parent?.value){message.textContent=t("已有草稿或回复对象，已保留原文字。你可以手动复制上面的问题。","Your draft or reply target was preserved. You can copy the question manually.");field.focus();return;}
  field.value=question+"\n";field.dispatchEvent(new Event("input",{bubbles:true}));field.focus();field.setSelectionRange(field.value.length,field.value.length);
  message.textContent=t("问题已放入草稿。由你编辑并决定是否发布。","Question added to the draft. Edit it and decide whether to post.");
 }),a(t("← 返回话题场","← Topic room"),boardRoute(lens)),message);
}
if(typeof window!=="undefined"){
 window.ValueTopics={render,mountStarter};
 window.addEventListener("hashchange",()=>{if(!location.hash.startsWith("#topics")&&!location.hash.startsWith("#topic="))controller?.abort();});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&document.querySelector("[data-topic-page]")&&(location.hash.startsWith("#topics")||location.hash.startsWith("#topic=")))routeFromHash();});
 window.addEventListener("pageshow",e=>{if(e.persisted&&(location.hash.startsWith("#topics")||location.hash.startsWith("#topic=")))location.reload();});
 window.addEventListener("pagehide",()=>controller?.abort());
}
