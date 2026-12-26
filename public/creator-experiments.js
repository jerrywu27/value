(() => {
 const t=(zh,en)=>uiLocale==="en"?en:zh;
 const words={title:["标题","Title"],evidence:["规格与限制","Specs and limitations"],gallery:["图片","Images"],intake:["开放/调整意向","Interest intake"]};
 const states={observing:["观察中","Observing"],completed:["已完成","Completed"],cancelled:["已取消","Cancelled"],interrupted:["公开状态变动，已中断","Interrupted by availability"]};
 const date=n=>new Date(n*1000).toISOString().slice(0,16).replace("T"," ")+" UTC";
 function button(id,title){return '<button type="button" class="secondary" data-experiment-start="'+esc(id)+'" data-experiment-title="'+esc(title)+'">'+t("开启经营实验","Start observation")+'</button>'}
 function counts(c){return c?'<p>'+t("去重浏览事件","Deduplicated view events")+' <strong>'+Number(c.views)+'</strong></p><p>'+t("估价份数","Estimates")+' <strong>'+Number(c.bids)+'</strong></p>':'<p>'+t("未保存完整观察数据","No completed observation data saved")+'</p>';}
 function card(r){
   const ended=r.state!=="observing",state=t(...states[r.state]);
   const actionButton=(op,label)=>'<button type="button" class="secondary" data-exp-op="'+op+'" data-exp-id="'+esc(r.id)+'">'+label+'</button>';
   if(!r.available)return '<article class="experiment-entry" data-experiment-card><strong>'+t("不可用的原帖","Unavailable post")+'</strong><p>'+esc(state)+'</p>'+(ended?actionButton("delete",t("删除记录","Delete record")):"")+'</article>';
   const pct=Math.floor(100*r.elapsedSeconds/(86400*r.days)),comparable=r.state==="completed"&&r.baseline.full&&!r.furtherChange;
   const small=r.baseline.views<20||r.baseline.bids<5||!r.followup||r.followup.views<20||r.followup.bids<5;
   const hint=r.furtherChange?t("观察期间还有资料或意向设置变化，不做单项行动的对比结论。","Other context or intake settings changed during observation. Do not attribute a result to one action."):
     !r.baseline.full?t("发布未满完整历史窗：历史样本不足，不计算前后差。","The post did not exist for the full baseline window. No before/after difference."):
     !ended?t("尚未完成观察，不与完整历史窗计算差额。","Do not compare a partial observation with the full baseline."):
     comparable?t("仅为这两个窗口的描述性记录，不代表调整造成了变化。","These are descriptive counts, not an effect caused by the change."):
     t("未完成观察，不能生成可比差额。","Observation not completed; no comparable delta.");
   return `<article class="experiment-entry" data-experiment-card><div class="section-title"><strong data-evidence-user>${esc(r.title)}</strong><span class="pill">${esc(state)}</span></div>
     <p>${t("自报行动","Self-reported action")}: ${esc(t(...words[r.action]))} · ${r.days} ${t("天","days")}</p><p class="muted">${date(r.startedAt)} → ${date(r.endAt)}</p>
     <progress value="${pct}" max="100" aria-label="${t("观察时段进度","Observation progress")}"></progress>
     <div class="experiment-grid"><div><strong>${t("冻结的历史窗","Frozen baseline")}</strong>${counts(r.baseline)}</div><div><strong>${r.state==="completed"?t("完成时冻结","Final snapshot"):t("当前观察窗","Current observation window")}</strong>${counts(r.followup)}</div></div>
     <p class="muted">${esc(hint)}</p>${comparable?(small?'<p>'+t("计数较少，仅供查看，不计算增长率。","Small event counts; no growth rates.")+'</p>':
      '<p data-exp-delta>'+t("浏览事件差","View difference")+' '+((r.followup.views-r.baseline.views)>0?"+":"")+(r.followup.views-r.baseline.views)+' · '+t("估价份数差","Estimate difference")+' '+((r.followup.bids-r.baseline.bids)>0?"+":"")+(r.followup.bids-r.baseline.bids)+'</p>'):""}
     <div class="actions">${!ended?(r.readyToFinish?actionButton("complete",t("确认完成并冻结结果","Finish and freeze results")):"")+actionButton("cancel",t("提前取消","Cancel observation")):actionButton("delete",t("删除记录","Delete record"))}
     <button type="button" class="secondary" data-open-post="${esc(r.postId)}">${t("查看原帖","Inspect post")}</button></div></article>`;
 }
 function mount(root,open=false){
  if(!root)return;
  root.innerHTML=`<summary>${t("经营实验台 · 行动与数据复盘","Creator experiment desk · Actions and review")}</summary>
   <p>${t("实际调整一项内容后，从该内容卡片开启 7 或 14 天观察。记录历史窗和随后同长度窗口内的去重浏览事件和估价份数。不做成交预测。","After making one change, start a 7- or 14-day observation from that post card. We record view events and estimate counts across equal windows. No sales forecasts.")}</p>
   <p class="muted">${t("同一匿名浏览识别号对同一帖只计一次浏览，回访不会再次计入。历史窗曾下架、缺失历史事件或流量变化都会影响结果。意向不是订单，估价不是成交。","A viewer key counts only once per post, including across windows. Earlier unavailability, missing historical events or traffic changes may affect results. Interest is not an order; estimates are not sales.")}</p>
   <div data-experiment-form></div><button type="button" class="secondary" data-experiment-refresh>${t("刷新记录","Refresh records")}</button><p role="status" data-experiment-status></p><div data-experiment-list></div>`;
  root.open=open;let page=0,seq=0,selected=null;
  const formRoot=root.querySelector("[data-experiment-form]"),list=root.querySelector("[data-experiment-list]"),status=root.querySelector("[data-experiment-status]");
  const live=()=>root.isConnected&&root.open;
  async function load(){
   const n=++seq;status.textContent=t("读取中…","Loading…");list.replaceChildren();
   try{
    const data=await api("/api/me/experiments?page="+page);if(n!==seq||!live())return;
    if(!data.items.length&&page){page--;return load()}
    status.textContent=data.items.length?t("第 "+(page+1)+" 页","Page "+(page+1)):t("还没有记录，从一条公开中的自有内容开启观察。","No observations yet. Start from one of your active posts.");
    list.innerHTML=data.items.map(card).join("")+'<div class="actions">'+(page?'<button class="secondary" data-exp-prev>'+t("上一页","Previous")+'</button>':'')+(data.more?'<button class="secondary" data-exp-next>'+t("下一页","Next")+'</button>':'')+'</div>';
   }catch(e){if(n===seq&&live())status.textContent=e.status===401?t("需要有效的创作者身份，可先找回身份。","A valid creator identity is required. Restore it in My space."):t("未能读取记录，可重试。","Could not read records. Retry.");}
  }
  root.startExperiment=(postId,title)=>{
   selected=postId;root.open=true;
   formRoot.innerHTML=`<form class="experiment-form panel"><h3>${t("记录刚刚完成的一次调整","Record a change you just made")}</h3><p data-evidence-user>${esc(title)}</p>
    <label>${t("只选择主要行动","Select the main action")}<select name="action">${Object.keys(words).map(k=>'<option value="'+k+'">'+esc(t(...words[k]))+'</option>').join("")}</select></label>
    <label>${t("观察周期","Observation length")}<select name="days"><option value="7">7 ${t("天","days")}</option><option value="14">14 ${t("天","days")}</option></select></label>
    <label><input name="confirm" type="checkbox" required> ${t("我已做完这项调整，并理解这是观察，不是系统对照实验。","I have made this change and understand this is observational, not a controlled experiment.")}</label>
    <div class="actions"><button type="submit">${t("现在开启并冻结历史数据","Start now and freeze baseline")}</button><button type="button" class="secondary" data-exp-dismiss>${t("返回","Back")}</button></div><p data-exp-form-status role="status"></p></form>`;
   const el=formRoot.querySelector("form"),submit=el.querySelector('[type=submit]'),msg=el.querySelector("[data-exp-form-status]");
   el.querySelector("[data-exp-dismiss]").onclick=()=>{if(!submit.disabled){selected=null;formRoot.replaceChildren();}};
   el.onsubmit=async event=>{
    event.preventDefault();if(!el.elements.confirm.checked||submit.disabled)return;
    submit.disabled=true;msg.textContent=t("正在创建…","Starting…");
    try{await api("/api/me/experiments/start",{method:"POST",body:{postId,action:el.elements.action.value,days:Number(el.elements.days.value)}});if(live()&&selected===postId){selected=null;formRoot.replaceChildren();page=0;await load();}}
    catch(e){if(el.isConnected){msg.textContent=e.code==="EXPERIMENT_ALREADY_OPEN"?t("本帖已有未结束记录。","This post already has an open observation."):e.code==="EXPERIMENT_LIMIT"?t("本帖已达 20 条记录，请先删除不需要的已结束记录。","This post has 20 records; delete an ended record first."):t("未能开启观察，请查看内容仍公开且身份有效后重试。","Could not start. Check the post and your identity.");submit.disabled=false;}}
   };root.scrollIntoView({block:"start"});
  };
  root.ontoggle=()=>{if(!root.isConnected)return;if(root.open)void load();else{seq++;list.replaceChildren();status.textContent="";formRoot.replaceChildren();selected=null;}};
  root.querySelector("[data-experiment-refresh]").onclick=load;
  list.onclick=async e=>{
   const b=e.target.closest("button");if(!b)return;
   if(b.hasAttribute("data-exp-next")){page++;return load()}if(b.hasAttribute("data-exp-prev")){page=Math.max(0,page-1);return load()}
   const {expOp:op,expId:id}=b.dataset;if(!op||!id)return;
   if(op!=="complete"&&!confirm(op==="delete"?t("永久删除这条记录？","Permanently delete this record?"):t("立即取消本次观察？不能恢复或生成完成结果。","Cancel now? This observation cannot be resumed or completed.")))return;
   b.disabled=true;try{await api("/api/me/experiments/action",{method:"POST",body:{id,op}});if(live())await load();}
   catch{if(live()){status.textContent=t("未能执行操作，请刷新核对到期时间与状态。","Operation failed. Refresh the due time and status.");b.disabled=false;}}
  };
  if(open)void load();
 }
 document.addEventListener("click",e=>{const b=e.target.closest("[data-experiment-start]");if(b)document.querySelector("#creator-experiments")?.startExperiment?.(b.dataset.experimentStart,b.dataset.experimentTitle);});
 window.ValueExperiments={button,mount,refreshLocale(){const root=document.querySelector("#creator-experiments");if(root)mount(root,root.open);}};
})();
