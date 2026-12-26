import {GUIDES,publicChecks} from "./creator-brief.js";
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
function mount(slot,callbacks){
 if(!slot?.isConnected)return null;
 const {read,focus}=callbacks;
 let locale=callbacks.locale();const t=(zh,en)=>locale==="en"?en:zh,at=list=>list[locale==="en"?1:0];
 const section=el("section",null,"creator-studio");section.dataset.creatorStudio="";slot.replaceChildren(section);
 const heading=el("div",null,"studio-head"),actions=el("div",null,"studio-links"),shelf=el("div",null,"studio-questions"),review=el("details",null,"studio-review"),summary=el("summary"),paper=el("div",null,"studio-paper");
 const tag=el("small"),h=el("h2"),intro=el("p"),cat=el("button"),reviewTitle=el("span"),reviewBody=el("div");cat.type="button";cat.onclick=()=>focus("category");cat.dataset.studioCategory="";
 const start=el("button");start.type="button";start.onclick=()=>focus("title");start.dataset.studioStart="";heading.append(tag,h,intro);actions.append(start,cat);review.append(summary,paper);summary.append(reviewTitle);paper.append(reviewBody);
 section.append(heading,actions,shelf,review);
 let lastCat="";
 function update({force=false}={}){
  if(!section.isConnected)return;const d=read(),g=GUIDES[d.category]||GUIDES["闲置好物"];
  if(force||lastCat!==d.category){lastCat=d.category;tag.textContent="W / CREATOR BRIEF  ·  "+at(g.tag);h.textContent=at(g.heading);
   intro.textContent=t("三问只作提示。点问题会跳到你的原草稿，不会替你编事实。","Three prompts, not mandatory steps. Each opens the actual draft field; nothing is written for you.");
   start.textContent=t("直接写草稿 →","Go straight to my draft →");cat.textContent=t("调整内容分类 →","Change category →");reviewTitle.textContent=t("试映：陌生人估价前会看到什么？","Rehearse: what will a visitor see before the reveal?");
   shelf.replaceChildren();g.questions.forEach(([key,zh,en,description,help],i)=>{const b=el("button",null,"studio-question");b.type="button";b.dataset.studioField=key;b.onclick=()=>focus(key);b.append(el("span","0"+(i+1)),el("strong",t(zh,en)),el("small",t(description,help)));shelf.append(b);});}
  if(!review.open)return;
  const issues=publicChecks(d),safe=(key,str)=>issues.some(i=>i.field===key)?t("这处文字有待核对的公开线索；请回原字段修改。","Check this public field in the draft before publishing."):str;
  const f=el("div",null,"studio-preview-copy");f.dataset.studioBlind="";
  f.append(el("small",t("本机试映 · 不是已发布的帖子","LOCAL REHEARSAL · NOT A PUBLISHED LISTING")),el("h3",safe("title",d.title)||t("你的标题会出现在这里","Your title appears here")));
  const categoryEn={"闲置好物":"Pre-owned goods","技能服务":"Services","奇怪需求":"Unusual requests"};f.append(el("span",(locale==="en"?categoryEn[d.category]:d.category)+(d.subcategory?" · "+d.subcategory:"")+" · "+d.currency,"studio-meta"));
  if(d.context)f.append(el("p",d.context));
  for(const [field,label] of [["description",t("已给出的事实","Facts supplied")],["limits",t("边界与不足","Limits and defects")]]){
   f.append(el("b",label),el("p",safe(field,d[field])||t("尚未补充；可留空。","Not supplied; optional.")));
  }
  f.append(el("p",d.images?t("本次选择 "+d.images+" 张图。请逐张检查人脸、地址、联系方式和价格标签。","You selected "+d.images+" image(s). Check faces, addresses, contact details and price labels."):t("当前是文字稿，不要求图片。","Text-only draft; images are not required.")));
  f.append(el("small",t("心理价不会出现在揭晓前的公开价格栏。满 5 份有效估价后可能随结果公开；不要把价格写进公开标题、说明或图片。","The asking-price field is hidden before the reveal. It may appear alongside results after five valid estimates. Keep price clues out of the public title, details and images.")));
  reviewBody.replaceChildren(f);
  if(issues.length)reviewBody.append(el("p",t("发现可能的联系方式或明示心理价。请先检查公开文字。","Possible contact details or explicit asking price found. Review the public text."),"studio-warning"));
 }
 review.addEventListener("toggle",()=>{if(review.open)update();else reviewBody.replaceChildren()});
 const fields={title:["标题","title"],description:["规格与情况","details"],limits:["缺陷与限制","limits"]};
 function check(target,moveFocus=true){
  const d=read(),issues=publicChecks(d);target.replaceChildren();target.hidden=!issues.length;if(!issues.length)return true;
  target.dataset.creatorStudio="";target.className="studio-warning";target.setAttribute("role","alert");
  target.append(el("b",t("先别发：公开文字里可能带有联系方式或心理价。","Pause: public text may contain contact details or an explicit asking price.")),el("p",t("已保留原草稿，没有发布。修改标出的字段再提交；图片仍需你自行检查。","Your draft stays intact and was not published. Edit the flagged fields before submitting. Please check images yourself.")));
  for(const name of new Set(issues.map(v=>v.field))){const b=el("button",t("检查","Check ")+at(fields[name]));b.type="button";b.onclick=()=>focus(name);target.append(b);}
  target.tabIndex=-1;if(moveFocus)target.focus();return false;
 }
 update({force:true});return {update,check,locale(l){locale=l;update({force:true});}};
}
if(typeof window!=="undefined")window.ValueCreatorStudio={mount};
