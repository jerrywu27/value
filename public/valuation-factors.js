import {factorChoices,factorLabel} from "/factor-taxonomy.js";
const n=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const langs=en=>(zh,eng)=>en?eng:zh;
function field(root,category,version,en){
 if(!root||!Number.isSafeInteger(version)||version<0||!Object.hasOwn(factorChoices,category))return;
 const previous={enabled:root.querySelector("[data-factor-consent]")?.checked,focus:root.querySelector("[data-factor-focus]")?.value,gap:root.querySelector("[data-factor-gap]")?.value,open:root.querySelector("details")?.open};
 const t=langs(en),spec=factorChoices[category];root.dataset.factorForm="";root.dataset.version=String(version);
 const details=n("details",null,"factor-card");
 const summary=n("summary",t("贡献价值线索（自愿，汇总公开）","Contribute value clues (optional, aggregate-only)"));
 const consent=n("label",null,"factor-consent"),box=n("input");box.type="checkbox";box.dataset.factorConsent="";
 consent.append(box,n("span",t("我愿意把以下两个选择用于匿名汇总","I opt in to anonymous aggregation of these selections")));
 const form=n("fieldset");form.disabled=true;form.style.minWidth="0";
 function select(text,kind,keys,placeholder){
  const label=n("label",text),s=n("select");s.dataset[kind]="";
  s.add(new Option(placeholder,""));for(const code of keys)s.add(new Option(factorLabel(code,en),code));label.append(s);form.append(label);return s;
 }
 const focus=select(t("最影响我判断价值的因素","The main factor in my assessment"),"factorFocus",spec.factor,t("请选择一项","Choose one"));
 const gap=select(t("最希望补充核对的信息","What would I most like to verify?"),"factorGap",spec.gap,t("不选择（可选）","No selection (optional)"));
 box.checked=!!previous.enabled;focus.value=previous.focus||"";gap.value=previous.gap||"";details.open=!!previous.open;form.disabled=!box.checked;
 box.onchange=()=>form.disabled=!box.checked;
 details.append(summary,n("p",t("仅收集下方选项，与私密手记无关；不会公开你的选项、金额或身份。当前版本前 12 份自愿贡献形成一次汇总，只展示足够多人共同关注的线索，不是核实事实。可单独撤回贡献。","Only these selections are collected, separately from private notes. Your individual choices, amount and identity are not shown. A fixed report uses the first 12 voluntary contributions for this version and shows only common themes, not verified facts. You can withdraw your contribution."),"muted"),consent,form);
 root.replaceChildren(details);
}
function read(form){
 const root=form.querySelector("[data-factor-form]");if(!root?.querySelector("[data-factor-consent]")?.checked)return undefined;
 const focus=root.querySelector("[data-factor-focus]").value,gap=root.querySelector("[data-factor-gap]").value||"none";
 if(!focus)throw new Error(uiLocale==="en"?"Choose one main factor, or opt out.":"请选择主要因素，或取消贡献授权。");
 return {version:Number(root.dataset.version),factor:focus,gap};
}
async function report(root,post,en){
 if(!root)return;const t=langs(en),id=post.id,seq=String(Number(root.dataset.factorSeq||0)+1);root.dataset.factorSeq=seq;const current=()=>root.isConnected&&root.dataset.factorSeq===seq;
 const title=n("h2",t("为什么大家这样估？","What shapes the crowd's estimates?"));
 const area=n("div");root.replaceChildren(title,area);root.classList.add("factor-report");
 function status(text){const p=n("p",text,"muted");p.setAttribute("role","status");area.replaceChildren(p);}
 function button(text,fn){const b=n("button",text,"secondary");b.type="button";b.onclick=fn;return b;}
 status(t("正在核对价值线索…","Checking value clues…"));
 try{
  const data=await api("/api/valuation-factors/"+id);if(!current())return;
  if(data.version!==post.factorVersion){status(t("当前原帖线索已变化。重新打开后再看报告。","The listing clues have changed. Reopen it to view the report."));area.append(button(t("重新打开原帖","Reopen listing"),()=>routeFromHash()));return;}
  if(data.state==="waiting")status(t("这个版本尚无公开线索报告。至少 12 个不同估价身份自愿贡献后，才可能形成一次汇总。未达到门槛不显示进度。","No public clue report yet for this version. A fixed report requires 12 distinct estimator identities to opt in. Progress is not displayed."));
  else if(data.state==="withdrawn")status(t("这份汇总已撤回。为避免通过前后差异推断个人选择，不会重新发布这个版本的汇总。","This report was withdrawn. We do not republish this version, to avoid exposing individual choices through changes."));
  else if(data.state==="published"){
   area.replaceChildren(n("p",t("基于本版本前 12 份自愿选择；并非全体参与者、认证自然人、交易数据或事实核验。","Based on the first 12 voluntary contributions for this version, not all estimators, verified people, transactions or facts."),"muted"));
   function group(heading,entries,fallback){
    const box=n("section",null,"factor-group");box.append(n("h3",heading));
    if(!entries.length)box.append(n("p",fallback,"muted"));
    for(const e of entries){const line=n("div",null,"factor-signal"),label=n("strong",factorLabel(e.code,en));
     const tag=n("span",e.band==="many"?t("较多关注","Widely chosen"):t("共同关注","Commonly chosen"),"factor-band");
     line.append(label,tag);box.append(line);}
    area.append(box);
   }
   group(t("影响价值的共同考虑","Common value considerations"),data.factors,t("没有达到公开门槛的共同因素。","No shared consideration met the publication threshold."));
   group(t("希望再补充什么","Information people would like to verify"),data.gaps,t("没有达到公开门槛的共同补证方向。","No shared information request met the publication threshold."));
   area.append(n("p",t("共同关注 = 至少 4 份自愿选择；较多关注 = 至少 8 份。未列出不等于没有人选择。只代表意见，不能据此判断涨跌幅或物品真假。","Commonly chosen = at least 4 selections; widely chosen = at least 8. Omitted does not mean nobody chose it. These are opinions, not verified attributes or causal price effects."),"muted"));
   if(post.viewerCanEstimate===false&&data.gaps.length){const advisory=n("p",t("你可以依据这些意见补充可核对资料；修改线索会使本版本报告失效。","Consider adding verifiable details in response to these opinions. Editing clues invalidates this version's report."));const a=n("a",t("到我的空间编辑 →","Edit in My space →"));a.href="#space";area.append(advisory,a);}
  }else{status(t("暂时无法确认报告。","Could not verify this report."));return;}
  if(data.myContribution||data.state==="withdrawn"){ // Only the current voter gets a self-state flag; retraction of any old version is supported.
   if(data.myContribution){
    const section=n("section",null,"factor-withdraw");section.append(n("p",t("你曾自愿贡献线索。撤回不会取消真实估价或私密手记；若已计入公开汇总，整份汇总将撤回。","You contributed voluntarily. Withdrawal leaves your real estimate and private note intact; if it was in a report, the entire report is withdrawn."),"muted"));
    const b=button(t("撤回我的线索","Withdraw my contribution"),()=>{
     section.replaceChildren(n("p",t("确认撤回？这项贡献不能补回。","Confirm withdrawal? You cannot add this contribution back.")));
     const confirm=button(t("确认撤回","Confirm withdrawal"),async()=>{confirm.disabled=true;try{await api("/api/me/valuation-factors/"+id,{method:"DELETE"});if(root.isConnected)report(root,post,en);}catch{if(section.isConnected){confirm.disabled=false;section.append(n("p",t("撤回未确认，请重试。","Withdrawal could not be confirmed. Try again.")));}}});
     section.append(confirm,button(t("取消","Cancel"),()=>report(root,post,en)));
    });section.append(b);area.append(section);
   }
  }
 }catch{if(current()){status(t("报告暂时不可用，不展示缓存。","Report unavailable; no cached report is shown."));area.append(button(t("重试","Retry"),()=>report(root,post,en)));}}
}
function personal(root,en){
 if(!root)return;
 const t=langs(en);const list=n("div");root.replaceChildren(list);let page=0,seq=0;
 const button=(txt,fn)=>{const b=n("button",txt,"secondary");b.type="button";b.onclick=fn;return b;};
 async function load(){
  const now=++seq;list.textContent=t("正在读取…","Loading…");
  try{const data=await api("/api/me/valuation-factor-contributions?page="+page);if(now!==seq||!list.isConnected)return;
    list.replaceChildren();
    if(!data.items.length){list.append(n("p",t("此身份没有可撤回的线索贡献。","No contributions to withdraw for this identity."),"muted"));}
    for(const item of data.items){
     const row=n("div",null,"factor-withdraw");row.append(n("strong",item.unavailable?t("原帖不可用（已遮蔽）","Listing unavailable (redacted)"):item.title));
     const ask=button(t("撤回线索","Withdraw contribution"),()=>{
       const confirm=button(t("确认撤回","Confirm withdrawal"),async()=>{confirm.disabled=true;try{await api("/api/me/valuation-factor-contributions/"+encodeURIComponent(item.ref),{method:"DELETE"});page=0;void load();}catch{confirm.disabled=false;row.append(n("p",t("撤回未确认，请重试。","Withdrawal not confirmed. Retry.")));}});
       ask.replaceWith(n("p",t("真实估价和私密手记不变；若该贡献已入报告，报告永久撤回。","Your bid and private note remain. If included in a report, that report is withdrawn permanently."),"muted"),confirm,button(t("取消","Cancel"),load));
     });row.append(ask);list.append(row);
    }
    if(page>0)list.append(button(t("上一页","Previous"),()=>{page--;void load()}));
    if(data.more)list.append(button(t("下一页","Next"),()=>{page++;void load()}));
  }catch{if(now===seq&&list.isConnected){list.textContent=t("贡献暂时不可用。","Contributions unavailable.");list.append(button(t("重试","Retry"),load));}}
 }
 void load();
}
window.ValueFactors={field,read,report,personal};
document.addEventListener("visibilitychange",()=>{if(document.hidden||currentPage!=="detail")return;
 const id=new URLSearchParams(location.hash.slice(1)).get("item"),post=posts.find(x=>x.id===id),root=document.querySelector("[data-factor-report]");
 if(post&&root)void report(root,post,uiLocale==="en");
});
