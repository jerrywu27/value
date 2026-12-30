import {signatureNode} from './worth-signature.js';
import {posterTrigger} from "./poster-trigger.js";
// An intentionally spoiler-free experience, not an anti-cheat boundary.
const allowed=/^[A-Za-z0-9_-]{1,100}$/;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const link=(text,url)=>{const a=el("a",text,"inv-link");a.href=url;return a;};
const btn=(text,fn,cls)=>{const b=el("button",text,cls);b.type="button";b.onclick=fn;return b;};
const cats={"闲置好物":"Pre-owned goods","技能服务":"Services","奇怪需求":"Unusual requests"};
const contexts={new:["全新","New"],like_new:["近新","Like new"],used:["已使用","Used"],repair:["待修","Needs repair"],remote:["远程","Remote"],onsite:["现场","On-site"],hybrid:["混合","Hybrid"],idea:["想法","Idea"],specified:["明确","Specified"],flexible:["灵活","Flexible"]};
export function invitationLink(origin,id,locale){
 if(typeof id!=="string"||!allowed.test(id))throw Error("invalid invitation id");
 const u=new URL("/share/"+id,origin);u.searchParams.set("invite","1");u.searchParams.set("lang",locale==="en"?"en":"zh-CN");return u.href;
}
function compose(id,locale){
 const t=(a,b)=>locale==="en"?b:a;
 document.querySelector("#invitation-dialog")?.remove();
 const dlg=el("dialog",null,"invitation-dialog");dlg.id="invitation-dialog";
 const title=el("h2",t("分享独立盲估邀请","Share an independent estimate invitation"));title.id="invitation-dialog-title";dlg.setAttribute("aria-labelledby",title.id);
 const url=invitationLink(location.origin,id,locale),intro=t("你觉得它值多少？先来做一份独立估价：","What is it worth? Make an independent estimate:"),copy=intro+" "+url;
 const field=el("textarea");field.readOnly=true;field.setAttribute("aria-label",t("可分享邀请文案","Invitation message to share"));field.value=copy;field.setSelectionRange(0,0);
 const message=el("p");message.setAttribute("role","status");const row=el("div",null,"actions");
 const clipboard=btn(t("复制邀请","Copy invitation"),async()=>{try{await navigator.clipboard.writeText(copy);message.textContent=t("邀请文案和链接已复制","Invitation and link copied");}catch{field.focus();field.select();message.textContent=t("请手动复制选中文字。","Select and copy the message manually.");}});row.append(clipboard);
 if(navigator.share)row.append(btn(t("打开分享","Open share sheet"),async()=>{try{await navigator.share({title:t("你觉得它值多少？","What is it worth?"),text:intro,url});message.textContent=t("已完成分享操作","Share action completed");}catch(e){if(e.name!=="AbortError"){field.focus();field.select();message.textContent=t("请复制文案后手动发送","Copy the message to share manually.");}}},"secondary"));
 row.append(posterTrigger(locale,[{kind:"estimate",id}],t("制作独立估价邀请海报","Make independent estimate poster")));
 row.append(btn(t("关闭","Close"),()=>dlg.close(),"secondary"));
 dlg.append(title,el("p",t("朋友先看公开线索，按自己的判断提交估价，不附心理价或群体统计。不自动发送。","Friends see public clues first, without the asking price or statistics attached. Nothing is sent automatically.")),el("p",t("不防查公开结果；原帖文字或照片可能本身含价格。","Public results remain searchable; creator-supplied text or photos may themselves mention prices."),"muted"),field,row,message);
 dlg.addEventListener("close",()=>dlg.remove());document.body.append(dlg);dlg.showModal();clipboard.focus();
}
async function render(app,id,locale){
 const en=locale==="en",t=(a,b)=>en?b:a,page=el("section",null,"invitation-page");page.dataset.invitationPage="";
 const body=el("div");body.dataset.invitationBody="";const heading=el("h1",t("独立估一次","Make an independent estimate"));page.append(heading,body);
 app.replaceChildren(page);const live=()=>page.isConnected;
 const sub=text=>el("p",text,"muted"),explore=()=>link(t("看看其他待估内容","Explore other listings"),"/?reveal=eligible&sort=near-reveal#discover");
 function state(msg,retry=false){if(!heading.isConnected)page.prepend(heading);const p=el("p",msg);p.setAttribute("role","status");body.replaceChildren(p);
  if(retry)body.append(btn(t("重新核对内容","Reload current listing"),()=>routeFromHash()));
  body.append(explore(),link(t("先练习，不提交真实估价","Try price practice instead"),"#practice"));}
 function unavailable(){state(t("这份邀请已不可用，原帖可能下架或不可见。","This invitation is unavailable. The listing may have been removed."));}
 function receipt(p,result){
  const box=el("section",null,"inv-receipt");box.dataset.inviteReceipt="";const own=p.state==="owner";
  heading.remove();const h=el("h1",own?t("这是你自己的内容","This is your own listing"):result?t("你的真实估价已提交","Your real estimate was submitted"):t("你已估过这条内容","You already estimated this listing"));h.tabIndex=-1;
  box.append(h,sub(own?t("不能估自己的帖子，可以转发独立邀请。","You cannot estimate your own listing; you can share an invitation."):t("个人报价不会公开，也不用再报一次。","Your individual estimate stays private. No need to bid again.")));
  if(result?.factorAccepted===false)box.append(sub(t("线索汇总人数已满，报价已保存，可选贡献未保存。","The clue cohort is full. Your estimate was saved; the optional contribution was not stored.")));
  if(result)box.append(el("p",result.revealed?t("群体结果已揭晓，可选择查看。","The community result is available when you choose to open it."):t("目前有 "+result.votes+" 份估价；达到 5 份才公开统计。",result.votes+" estimates so far; statistics are displayed at five.")));
  box.append(link(t("查看当前原帖与结果 →","Open the public listing and result →"),"#item="+id),link(t("我的估价与回访","My estimates and revisits"),"#estimates"),btn(t("邀请另一位朋友独立估价","Invite another friend to estimate"),()=>compose(id,locale)),explore());
  if(result?.revealed)box.append(link(t("对照我实际看到的报价 →","Compare a quote I received →"),"#home?view=price&ref="+id));
  body.replaceChildren(box);h.focus({preventScroll:true});
 }
 if(!allowed.test(id))return unavailable();
 state(t("正在核对公开线索…","Checking the public clues…"));
 let p;try{p=await api("/api/invitation/"+id);}catch(e){if(live()){if(e.status===404)unavailable();else state(t("暂时无法确认原帖，请重试。","Could not verify the listing. Please retry."),true);}return;}
 if(!live())return;if(p.state!=="open")return receipt(p,null);
 const card=el("article",null,"inv-card");heading.remove();const h=el("h1",p.title);h.dataset.invitationTitle="";
 card.append(signatureNode(p.title?.startsWith('【示例】')?'sample':'price',locale),h,el("p",(en?(cats[p.category]||p.category):p.category)+" · "+p.currency,"eyebrow"));
 for(const src of p.imageUrls||[])if(typeof src==="string"&&/^\/media\/[A-Za-z0-9_./-]+$/.test(src)){const im=el("img");im.src=src;im.alt=p.title;im.loading="lazy";card.append(im);}
 if(p.description)card.append(el("p",p.description));
 if(contexts[p.context])card.append(sub(t("公开状况：","Listed condition: ")+contexts[p.context][en?1:0]));
 if(p.limits)card.append(sub(t("限制：","Limitations: ")+p.limits));
 if(p.changedEvidence)card.append(sub(t("发布者曾更新线索，过去估价可能基于旧资料。","The creator updated clues; past estimates may reflect earlier details.")));
 if(!p.description&&!p.context&&!p.limits&&!p.imageUrls?.length)card.append(sub(t("发布者没有提供更多线索。","No additional clues were supplied.")));
 const privacy=sub(t("这是一次真实估价，不下单、不付款。此页不附心理价或群体统计；公开结果可自行查找，原帖文字或图片也可能提及价格。","This is a real estimate, not an order or payment. This page omits asking prices and statistics. Public results can still be looked up; creator-provided text/photos may mention prices."));
 const form=el("form",null,"inv-form"),lab=el("label",t("你的独立判断","Your independent estimate")+" ("+p.currency+")");lab.htmlFor="invite-amount";
 const input=el("input");input.id="invite-amount";input.inputMode=p.currency==="JPY"?"numeric":"decimal";input.maxLength=12;input.required=true;input.autocomplete="off";
 const verification=el("div");verification.id="inviteTurnstile";
 const submit=el("button",t("提交真实估价","Submit my real estimate"));submit.type="submit";
 const info=el("p");info.setAttribute("role","status");info.id="invitation-status";input.setAttribute("aria-describedby",info.id);
 const factorSlot=el("div");if(p.factorOpen)window.ValueFactors?.field(factorSlot,p.category,p.version,en);
 const boundary=el("details",null,"estimate-boundary");boundary.append(el("summary",t("这是估价，不是下单或付款","An estimate, not an order or payment")),privacy);form.append(lab,input,boundary,factorSlot,verification,submit,info);body.replaceChildren(card,form,link(t("不提交，直接查看公开原帖","Skip and view the public listing"),"#item="+id),link(t("先做练习，不提交真实估价","Try practice instead; no real bid"),"#practice"));
 void mountTurnstile("inviteTurnstile","create_bid");
 form.onsubmit=async e=>{
  e.preventDefault();if(submit.disabled)return;
  if(!validMoneyInput(input.value,p.currency)){info.textContent=t("请输入有效金额（日元为整数，其它币种最多两位小数）。","Enter a valid amount (whole yen; up to two decimals otherwise).");input.focus();return;}
  const turnstileToken=getTurnstileToken("inviteTurnstile");
  if(!configLoaded||(turnstileConfig.enabled&&!turnstileToken)){info.textContent=t("须先完成验证才能提交。","Verification must be ready before submission.");return;}
  let valuationFactors;try{valuationFactors=window.ValueFactors?.read(form);}catch(e){info.textContent=e.message;return;}
  submit.disabled=true;input.readOnly=true;
  try{const result=await api("/api/posts/"+id+"/bids",{method:"POST",body:{amount:input.value,invitationContext:p.version,turnstileToken,...(valuationFactors?{valuationFactors}:{})}});homeLoaded=false;if(live())receipt(p,result);}
  catch(e){if(!live())return;resetTurnstile("inviteTurnstile");
   if(e.status===404){unavailable();return;}
   if(e.code==="INVITATION_CHANGED"){state(t("你阅读的线索已变化。请重新核对，之前的金额没有提交。","The clues changed. Review the latest listing first; your old amount was not submitted."),true);return;}
   if(e.code==="ALREADY_BID"||e.code==="OWN_ESTIMATE_NOT_ALLOWED"){routeFromHash();return;}
   info.textContent=e.status===429?t("提交过于频繁，稍后再试。","Too many attempts. Try later."):t("未能确认提交，请稍后重试。","Could not confirm submission. Please retry.");
   submit.disabled=false;input.readOnly=false;
  }
 };
}
if(typeof window!=="undefined"){
 window.ValueInvite={render,compose};
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&currentPage==="invite"&&document.querySelector("[data-invitation-page]"))routeFromHash();});
}
