import {CASES,SCOPE,CASE_KEY,findCase,dayIndex,cleanShelf,caseFromHash,shareCase,caseInvitation} from "./flip-cases.js";
const n=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(text,key,fn)=>{const e=n("button",text);e.type="button";e.dataset.caseKey=key;e.onclick=fn;return e;};
const link=(text,href)=>{const e=n("a",text);e.href=href;return e;};
const pair=(locale,zh,en)=>locale==="en"?en:zh;
const SVG="http://www.w3.org/2000/svg";
// Small original single-stroke illustrations; no external media or fonts.
const drawing={keys:"M8 27h48v25H8z M14 33h4m4 0h4m4 0h4m4 0h4m4 0h4 M14 39h4m4 0h4m4 0h4m4 0h4m4 0h4 M23 46h18 M40 25v-6q0-5 7-5h6",
 pot:"M15 28h31v7q0 16-14 17H27Q15 52 15 38z M16 33L6 28l9 17 M46 31q16-8 12 4q-2 8-13 8 M19 24h23l-6-5h-9z M30 18v-4",
 paper:"M13 8h29l10 10v38H13z M41 8v12h11 M20 30l6-6 9 10 6-3 4 6H20z M20 42h23 M20 48h14",
 wave:"M8 22v20m8-27v33m8-21v9m8-29v49m8-38v27m8-34v42m8-28v14",
 box:"M6 28l14-10 12 6 12-6 14 10-13 7-13-6-13 6z M12 33v15l20 9 20-9V33 M32 29v27 M25 21v-9l6 5 7-5v10",
 dial:"M12 31a20 20 0 1 0 40 0 20 20 0 0 0-40 0z M32 15v3m14 13h-3m-11 14v3m-14-17h3 M32 23v9l7 5 M20 55l-4 4m28-4 4 4"};
function glyph(key){const svg=document.createElementNS(SVG,"svg");svg.setAttribute("viewBox","0 0 64 64");svg.setAttribute("aria-hidden","true");svg.classList.add("flip-art");const path=document.createElementNS(SVG,"path");for(const [k,v] of Object.entries({d:drawing[key],fill:"none",stroke:"currentColor","stroke-width":"2.8","stroke-linejoin":"round","stroke-linecap":"round"}))path.setAttribute(k,v);svg.append(path);return svg}
const read=()=>{try{return cleanShelf(localStorage.getItem(CASE_KEY))}catch{return []}};
function write(ids){try{if(ids.length)localStorage.setItem(CASE_KEY,JSON.stringify(ids));else localStorage.removeItem(CASE_KEY);return true;}catch{return false;}}
let todayState=null,opened=null; // Answer/angle is memory-only, not a history or share parameter.
function ensureDay(){const slot=Math.floor((Date.now()+28800000)/86400000);if(!todayState||todayState.slot!==slot)todayState={slot,id:CASES[dayIndex(Date.now())].id,angle:null};return todayState;}
function style(){
 if(document.querySelector("link[data-flip-style]"))return;
 const css=document.createElement("link");css.rel="stylesheet";css.href="/flip-desk.css";css.dataset.flipStyle="";document.head.append(css);
}
function mount(slot,locale,state,shared){
 style();
 const c=findCase(state.id),t=(zh,en)=>pair(locale,zh,en),v=a=>a[locale==="en"?1:0];
 const root=n("div",null,"flip-desk");root.dataset.flipDesk="";slot.replaceChildren(root);
 const paint=(focus,auto=false)=>{
  if(!slot.isConnected)return;
  const saved=read(),a=c.angles[state.angle];root.replaceChildren();
  const card=n("article",null,"flip-ticket");card.dataset.caseId=c.id;card.dataset.face=a?"back":"front";
  card.setAttribute("aria-label",t("估价翻面局","Flip the brief"));
  const rail=n("div",null,"flip-rail");rail.append(n("b","W / FLIP"),n("span",t("编辑虚构小剧场","EDITORIAL FICTION")),n("i",String(CASES.indexOf(c)+1).padStart(2,"0")+" / "+String(CASES.length).padStart(2,"0")));card.append(rail);
  const copy=n("div",null,"flip-copy"),title=n(shared?"h1":"h2",v(c.title));title.dataset.caseHeadline="";title.tabIndex=-1;
  copy.append(n("small",a?t("背面 / 换个角度","SIDE B / A CLOSER LOOK"):t("正面 / 估价翻面局","SIDE A / FLIP THE BRIEF")),title,n("p",v(c.brief),"flip-brief"));card.append(copy,glyph(c.art));
  const control=n("div",null,"flip-choice");control.append(n("strong",t("如果是你，先看哪儿？","What would you look at first?")));
  const opts=n("div",null,"flip-buttons");c.angles.forEach((row,i)=>{const b=button(v(row.q),"angle-"+i,()=>{state.angle=i;paint("answer",true)});b.setAttribute("aria-pressed",String(state.angle===i));opts.append(b);});control.append(opts);
  card.append(control);
  if(a){
   const back=n("section",null,"flip-answer");back.dataset.caseAnswer="";back.tabIndex=-1;back.append(n("b",t("你翻开的是：","You turned over: ")+v(a.q)),n("p",v(a.detail)),n("small",t("带走这把判断尺","A question to keep")),n("strong",v(a.lesson)));
   card.append(back);
  }
  const foot=n("div",null,"flip-foot");
  foot.append(n("span",t("没有标准身价。不是市场数据，也不提交估价。","No price to win. Fiction, not market data or a submitted estimate.")));
  card.append(foot);root.append(card);
  const actions=n("div",null,"flip-actions");
  if(a){
   const category=SCOPE[c.lens];
   const jump=button(t("拿这把尺看同类待估 →","Use this lens on eligible listings →"),"estimate",()=>exploreFromHome({cat:category,reveal:"eligible",sort:"near-reveal"}));jump.className="flip-main";actions.append(jump);
   actions.append(link(t("聊聊同类话题","Discuss this category"),"#topics?lens="+c.lens),button(t("带着核对单去发布","Take checklist to Publish"),"publish",()=>{
    history.pushState({flipFrom:c.id},"",new URL("/?lang="+locale+"#publish",location.origin));render("publish");window.scrollTo({top:0,behavior:"instant"});
   }));
   actions.append(button(saved.includes(c.id)?t("移出本机口袋尺","Remove from pocket"):t("收进口袋尺（本机）","Pocket this checklist"),"save",()=>{
    const ids=read(),adding=!ids.includes(c.id);const ok=write(adding?[...ids,c.id]:ids.filter(x=>x!==c.id));paint("save");root.querySelector(".flip-note").textContent=ok?(adding?t("已在本机收藏，只记题号。","Saved on this browser: case ID only."):t("已从本机收藏移除。","Removed from this browser.")):t("浏览器未允许保存，不影响继续体验。","Storage is unavailable. You can still play.");
   }));
  }
  const share=button(t("请朋友翻这题 ↗","Share this case ↗"),"share",async()=>{
   const url=shareCase(location.origin,locale,c.id),invite=caseInvitation(c.id,locale);
   const intro=t("Worther 虚构小剧场：","Worther editorial fiction: ")+invite.teaser,payload=intro+" "+url;
   const manual=()=>{const out=n("textarea");out.readOnly=true;out.value=payload;out.setAttribute("aria-label",t("无剧透同题邀请","Spoiler-free case invitation"));output.replaceChildren(out);return out;};
   const copy=async()=>{
    let copied=false;try{await navigator.clipboard.writeText(payload);copied=true;}catch{}
    if(!share.isConnected)return;
    note.textContent=copied?t("已复制邀请，不含你选的角度。","Invitation copied without your choice."):t("请手动复制下面这段邀请。","Select and copy the invitation below.");
    const field=manual();if(!copied){field.focus();field.select();}
   };
   if(typeof navigator.share!=="function"){await copy();return;}
   try{
    await navigator.share({title:invite.title,text:intro,url});
    if(!share.isConnected)return;note.textContent=t("可另行复制同题邀请。","You can also copy the same-case invitation.");
   }catch(e){
    if(!share.isConnected)return;note.textContent=e?.name==="AbortError"?t("已取消。没有自动复制。","Cancelled. Nothing was copied automatically."):t("系统分享不可用，可改为复制。","System sharing is unavailable. You can copy instead.");
   }
   const btn=button(t("复制这道题的邀请","Copy case invitation"),"copy-invite",copy);
   output.replaceChildren(btn);btn.focus({preventScroll:true});
  });actions.append(share);
  const next=button(t("换个脑洞 →","Another case →"),"next",()=>{
    const id=CASES[(CASES.indexOf(c)+1)%CASES.length].id;
    if(shared){location.hash="case="+id;}else{state.id=id;state.angle=null;mount(slot,locale,state,false);slot.querySelector("[data-case-headline]")?.focus();}
  });actions.append(next);root.append(actions);
  const note=n("p",null,"flip-note");note.setAttribute("role","status");root.append(note);const output=n("div",null,"flip-output");root.append(output);
  const drawer=n("details",null,"flip-pocket");drawer.open=!!state.drawer;drawer.ontoggle=()=>{if(drawer.isConnected)state.drawer=drawer.open;};
  const summary=n("summary",t("我的口袋尺","My pocket checklists")+" · "+saved.length);drawer.append(summary,n("p",t("主动收藏才会留下题号。本浏览器可清空，不记选择、报价或成绩。","Only saved case IDs stay on this browser. No choices, estimates or scores.")));
  if(saved.length){const list=n("ul");saved.forEach(id=>{const row=n("li"),item=findCase(id);row.append(link(v(item.title),"#case="+id));list.append(row)});drawer.append(list,button(t("清空本机口袋尺","Clear all pocket checklists"),"clear",()=>{const ok=write([]);paint("drawer");root.querySelector(".flip-note").textContent=ok?t("已清空。","Cleared."):t("清除失败，请检查浏览器设置。","Could not clear storage.");}));}
  root.append(drawer);
  if(shared)root.append(link(t("← 回到 Worther 首页","← Back to Worther home"),"#home"));
  const target=focus==="answer"?root.querySelector("[data-case-answer]"):focus==="drawer"?summary:focus?root.querySelector('[data-case-key="'+focus+'"]'):null;
  if(target)target.focus({preventScroll:!auto});
 };
 paint();return root;
}
export function mountHome(slot,locale){if(!slot?.isConnected)return;return mount(slot,locale,ensureDay(),false);}
export function shared(app,locale){const c=caseFromHash(location.hash);
 if(!c){const p=n("section",null,"panel");p.append(n("h1",pair(locale,"找不到这道小剧场","This case is unavailable")),link(pair(locale,"返回首页","Back to home"),"#home"));app.replaceChildren(p);return;}
 if(opened?.id!==c.id)opened={id:c.id,angle:null};const page=n("section",null,"flip-shared");app.replaceChildren(page);mount(page,locale,opened,true);
}
export function mountPublish(slot,locale,id){
 const c=findCase(id);if(!c||!slot?.isConnected)return;style();const t=(zh,en)=>pair(locale,zh,en),v=a=>a[locale==="en"?1:0];
 const category=document.querySelector("#category"),visible=()=>category.value===SCOPE[c.lens];
 const draw=()=>{slot.replaceChildren();slot.dataset.flipDesk="";slot.className="flip-checklist";
  slot.append(n("strong",t("从小剧场带来的核对单","Checklist from the case")),n("p",v(c.title)));
  if(visible()){
   const list=n("ul");for(const a of c.angles)list.append(n("li",v(a.lesson)));slot.append(list);
   slot.append(button(t("自己填写规格与情况 ↓","Describe your own facts ↓"),"focus-evidence",()=>document.querySelector('#publishEvidence [name=evidenceDescription]')?.focus()));
  }else slot.append(n("p",t("这张清单属于「"+SCOPE[c.lens]+"」。你当前的分类和草稿保持原样；选择对应分类才展开。","This checklist is for "+({goods:"pre-owned goods",services:"services",ideas:"unusual requests"}[c.lens])+". Your current category and draft have not changed. Choose the matching category to open it.")));
  slot.append(n("small",t("仅供自己核对，不会写入草稿或公开内容。","For your reference only. Nothing is filled into your draft or public post.")));
 };category.addEventListener("change",draw);slot.flipLocale=next=>{locale=next;draw()};draw();
}
if(typeof window!=="undefined")window.ValueFlip={mountHome,shared,mountPublish};
