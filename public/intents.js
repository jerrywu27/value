// Non-binding, anonymous interest only. No contacts, messaging text, orders,
// reservation, payment or escrow. Private state is not cached or shared in URLs.
(() => {
  "use strict";
  const t=(zh,en)=>uiLocale==="en"?en:zh;
  const path="/api/me/intents";
  const postPath=id=>"/api/posts/"+encodeURIComponent(id)+"/intake";
  const managePath=id=>"/api/me/posts/"+encodeURIComponent(id)+"/intake";
  const stateLabel=state=>({pending:t("待创作者确认","Awaiting acknowledgement"),acknowledged:t("创作者已了解意向","Creator acknowledged"),declined:t("暂不接洽","Not proceeding"),closed:t("已关闭","Closed")}[state]||"");
  const kindLabel=kind=>kind==="ready"?t("近期有意向","Interested soon"):t("仍在了解","Exploring");
  const note=()=>t("意向不构成订单、成交、预约或合同。本平台不提供付款、担保、自由私信或联系方式交换。本次登记只向创作者显示意向类型、状态和时间，个人报价不公开。","An expression of interest is not an order, sale, reservation or contract. No payments, escrow, free-text messages or contact exchange. Only interest type, state and time are shown to the creator; your individual estimate remains private.");
  let sequence=0,identityEpoch=0,at=0;
  function countEvent(counts){window.dispatchEvent(new CustomEvent("intent-counts",{detail:counts||{}}))}
  async function refreshBadge(force=false){if(!force&&Date.now()-at<30000)return;at=Date.now();const n=++sequence;
    try{const r=await api(path+"?summary=1");if(n===sequence)countEvent(r.counts)}catch{if(n===sequence)countEvent({})}}
  function invalidate(){++sequence;++identityEpoch;at=0;countEvent({});document.querySelector("#intent-hub")?.invalidateIntent?.()}
  const errorCopy=e=>e.code==="INTENT_VISITOR_LIMIT"?t("最多30条意向，请到我的意向撤回不再关注的记录。","30-interest limit. Withdraw old entries in My interest."):
    e.code==="INTENT_POST_LIMIT"?t("创作者待处理意向已满，请稍后重试。","Creator inbox is full. Try again later."):
    e.status===409?t("状态已变化或暂达上限，请重新读取。","Status changed or capacity reached. Reload."):
    e.status===401?t("需要当前浏览器身份。","Current browser identity required."):
    e.status===429?t("操作过于频繁，请稍后重试。","Too many requests. Try later."):t("操作未完成，请重试。","Could not complete the action. Retry.");
  const btn=(cmd,text,cls="secondary")=>`<button type="button" class="${cls}" data-intent-${cmd}>${text}</button>`;
  function creatorButton(id){return `<button type="button" class="secondary" data-intake-manage="${esc(id)}">${t("管理供需意向","Manage interest intake")}</button>`}
  function renderPanel(root,id){
    if(!root)return;
    let data=null,epoch=0,busy=false,error="";
    function draw(){
      if(!root.isConnected)return;
      const r=data?.ownIntent,canEdit=data?.open&&!data.isCreator&&(!r||["pending","closed"].includes(r.state));
      root.innerHTML=`<h2>${t("供需意向","Expressions of interest")}</h2><p class="muted">${note()}</p>
      ${!data?'<p data-intent-state role="status">'+(error||t("正在读取…","Loading…"))+'</p>':`<p class="muted">${data.isCreator?t("这是你的内容，请在创作者中心管理意向。","This is your post; manage intake in My space."):data.open?t("创作者已开启意向登记。","Creator accepts expressions of interest."):t("这条内容目前不接受意向登记。","Interest intake is currently closed.")}</p>
      ${r?'<p data-own-intent><strong>'+stateLabel(r.state)+'</strong> · '+kindLabel(r.kind)+'</p>':""}
      ${canEdit?`<form class="form" data-intent-form><label>${t("你的意向","Your interest")} <select name="kind"><option value="exploring">${kindLabel("exploring")}</option><option value="ready">${kindLabel("ready")}</option></select></label>
        <button type="submit">${r?.state==="pending"?t("更新意向","Update interest"):t("提交非约束意向","Submit non-binding interest")}</button></form>`:""}
      ${r?btn("withdraw",t("撤回意向","Withdraw interest")):""}`}
      ${btn("refresh",t("重新读取","Refresh"))}
      <p role="status" data-intent-result aria-live="polite">${error}</p>`;
      const f=root.querySelector("form");
      if(f){f.elements.kind.value=r?.kind||"exploring";f.onsubmit=e=>{e.preventDefault();act("submit",f.elements.kind.value)}}
      root.querySelector("[data-intent-refresh]").onclick=load;
      const drop=root.querySelector("[data-intent-withdraw]");if(drop)drop.onclick=()=>act("withdraw");
      root.querySelectorAll("button").forEach(b=>b.disabled=busy);
    }
    async function load(){const seq=++epoch;error="";
      try{const result=await api(postPath(id));if(seq===epoch&&root.isConnected){data=result;draw()}}
      catch(e){if(seq===epoch&&root.isConnected){data=null;error=errorCopy(e);draw()}}}
    async function act(action,kind){
      if(busy||!data)return;
      if(action==="withdraw"&&!window.confirm(t("撤回这条意向？创作者将无法继续看到它。","Withdraw this interest? The creator will no longer see it.")))return;
      busy=true;++epoch;error="";draw();
      try{const r=data.ownIntent;
        if(action==="submit")await api(postPath(id),{method:"POST",body:{kind,revision:r?.revision??null,intakeRevision:data.intakeRevision}});
        else await api(path+"/"+encodeURIComponent(r.id),{method:"DELETE",body:{revision:r.revision}});
        busy=false;await load();refreshBadge(true);
      }catch(e){busy=false;error=errorCopy(e);const msg=error;await load();error=msg;draw()}
    }
    root.refreshIntentLocale=draw;draw();load();
  }
  function manage(id){
    document.querySelector("#intake-dialog")?.close();
    const d=document.createElement("dialog");d.id="intake-dialog";d.className="outcome-dialog";d.setAttribute("aria-labelledby","intake-dialog-title");
    d.innerHTML=`<div class="section-title"><h2 id="intake-dialog-title">${t("供需意向设置","Interest intake settings")}</h2><button type="button" class="secondary" data-close>${t("关闭","Close")}</button></div><div data-body></div><p role="status" data-status></p>`;
    document.body.append(d);d.showModal();const nav=()=>d.close();window.addEventListener("hashchange",nav);
    d.addEventListener("close",()=>{window.removeEventListener("hashchange",nav);d.remove()},{once:true});d.querySelector("[data-close]").onclick=nav;
    const body=d.querySelector("[data-body]"),s=d.querySelector("[data-status]");
    async function load(){
      body.replaceChildren();s.textContent=t("读取中…","Loading…");
      try{
        const data=await api(managePath(id));if(!d.open)return;s.textContent="";
        body.innerHTML=`<h3>${esc(data.title)}</h3><p>${data.open?t("已开启意向","Intake open"):t("意向默认关闭","Intake closed")}</p>
          <p class="muted">${note()}</p><p class="muted">${data.mature?t("已有五份估价，公开详情可登记意向。","Five estimates reached; public detail can accept interest."):t("满五份估价后才接受访客登记。","Visitors can submit only after five estimates.")}</p>
          <p class="muted">${t("关闭或暂停、下架会关闭未处理和已了解的意向；再次开启不会自动恢复这些记录。","Closing or hiding closes outstanding and acknowledged interest. Reopening does not reactivate old records.")}</p>
          <button type="button" data-intake-toggle>${data.open?t("关闭意向登记","Close intake"):t("明确开启意向登记","Explicitly open intake")}</button>`;
        const b=body.querySelector("button");
        b.onclick=async()=>{
          if(data.open&&!window.confirm(t("关闭意向登记及当前未结束的意向？","Close intake and end current outstanding expressions?")))return;
          b.disabled=true;
          try{await api(managePath(id),{method:"PUT",body:{open:!data.open,revision:data.revision}});
            toast(t("意向设置已更新","Intake updated"));d.close();refreshBadge(true);document.querySelector("#intent-hub")?.refreshIntent?.();}
          catch(e){s.textContent=errorCopy(e);body.replaceChildren();retry()}
        };
      }catch(e){if(d.open){s.textContent=errorCopy(e);retry()}}
    }
    function retry(){const b=document.createElement("button");b.type="button";b.textContent=t("重新读取","Reload");b.onclick=load;body.append(b)}
    load();
  }
  function hub(root,start){
    if(!root)return;
    let role=start==="visitor"?"visitor":"creator",state=start==="visitor"?"unread":start==="creator"?"pending":"all";
    let items=[],cursor=null,counts={},loaded=false,error="",epoch=0,busy=false;
    const options=()=>[["all",t("全部","All")],["pending",t("待确认","Pending")],["acknowledged",t("已了解","Acknowledged")],
      ["declined",t("暂不接洽","Not proceeding")],["closed",t("已关闭","Closed")],...(role==="visitor"?[["unread",t("未读回复","Unread responses")]]:[])];
    function row(r){
      return `<article class="intent-row" data-intent-id="${esc(r.id)}"><h3>${r.available?'<a data-intent-user data-open-post="'+esc(r.postId)+'" href="#item='+encodeURIComponent(r.postId)+'">'+esc(r.title)+'</a>':t("内容暂不可见","Post unavailable")}</h3>
        <p><strong>${stateLabel(r.state)}</strong> · ${kindLabel(r.kind)} ${r.unread?'<span class="pill">'+t("新状态","New status")+'</span>':""}</p>
        <p class="muted">${t("更新（UTC）","Updated (UTC)")} ${esc(r.updatedAt)}</p><div class="actions">
        ${role==="creator"&&r.open&&r.state==="pending"?btn("ack",t("已了解意向","Acknowledge"),"primary")+btn("decline",t("暂不接洽","Not proceeding")):""}
        ${role==="visitor"?(r.unread?btn("read",t("标为已读","Mark read")):"")+btn("withdraw",t("撤回意向","Withdraw interest")):""}
        </div></article>`;
    }
    function draw(){
      if(!root.isConnected)return;
      root.innerHTML=`<summary>${t("供需意向工作台","Interest desk")}</summary><p class="muted">${note()}</p>
        <div class="actions"><button data-intent-role="creator" class="secondary" aria-pressed="${role==="creator"}">${t("收到的意向","Received interest")}</button>
          <button data-intent-role="visitor" class="secondary" aria-pressed="${role==="visitor"}">${t("我发出的意向","My interest")}</button>${btn("refresh",t("刷新","Refresh"))}</div>
        <p class="muted">${t("待确认","Pending")} ${counts.creatorPending??"—"} · ${t("我的未读状态","My unread responses")} ${counts.visitorUnread??"—"}</p>
        ${role==="creator"?`<div class="intent-metrics"><span>${t("收到的意向","Received")} ${counts.creatorTotal??"—"}</span><span>${t("近期意向待确认","Near-term pending")} ${counts.creatorReady??"—"}</span><span>${t("已了解","Acknowledged")} ${counts.creatorAcknowledged??"—"}</span><span>${t("暂不接洽","Not proceeding")} ${counts.creatorDeclined??"—"}</span><span>${t("已关闭","Closed")} ${counts.creatorClosed??"—"}</span></div><p class="muted">${t("这是意向记录数，不是独立买家认证、成交率或收入。","These are interest records, not verified buyers, conversion rates or revenue.")}</p>`:""}

        <label>${t("筛选","Filter")} <select data-intent-filter>${options().map(([key,label])=>`<option value="${key}" ${key===state?"selected":""}>${label}</option>`).join("")}</select></label>
        <div data-intent-list>${items.map(row).join("")}</div>${loaded&&!items.length?'<p class="muted">'+t("没有符合条件的意向。","No matching expressions.")+'</p>':""}
        ${cursor?btn("more",t("更多","Load more")):""}<p role="status" data-intent-desk-status>${error||(!loaded?t("正在加载…","Loading…"):"")}</p>`;
      const f=root.querySelector("select");f.onchange=()=>{state=f.value;load()};
      root.querySelectorAll("button").forEach(b=>b.disabled=busy);
    }
    async function load(append=false){
      const seq=++epoch,identity=identityEpoch,previous=append?cursor:null;error="";
      if(!append){items=[];cursor=null;loaded=false;draw()}
      try{
        const args=new URLSearchParams({role,state});if(previous)args.set("before",previous);
        const r=await api(path+"?"+args);if(!root.isConnected||seq!==epoch||identity!==identityEpoch)return;
        items=append?[...items,...r.items.filter(newRow=>!items.some(old=>old.id===newRow.id))]:r.items;
        cursor=r.nextCursor;counts=r.counts;loaded=true;at=Date.now();++sequence;countEvent(counts);draw();
      }catch(e){if(root.isConnected&&seq===epoch){if(!append)items=[];error=errorCopy(e);loaded=true;draw()}}
    }
    async function act(cmd,r){
      if(busy||!r)return;if(cmd==="withdraw"&&!window.confirm(t("撤回意向，创作者将无法继续看到它？","Withdraw interest so the creator can no longer see it?")))return;
      busy=true;++epoch;draw();let failure="";
      const id=encodeURIComponent(r.id),identity=identityEpoch;
      try{if(cmd==="ack"||cmd==="decline")await api(path+"/"+id+"/respond",{method:"POST",body:{revision:r.revision,state:cmd==="ack"?"acknowledged":"declined"}});
        else await api(path+"/"+id+(cmd==="read"?"/read":""),{method:cmd==="read"?"POST":"DELETE",body:{revision:r.revision}});
      }catch(e){failure=errorCopy(e)}
      busy=false;if(identity!==identityEpoch)return;await load();if(failure){error=failure;draw()}
    }
    root.onclick=e=>{
      const b=e.target.closest("button");if(!b||busy)return;
      if(b.dataset.intentRole){role=b.dataset.intentRole;state="all";load();return}
      if(b.matches("[data-intent-refresh]")){load();return}
      if(b.matches("[data-intent-more]")){load(true);return}
      const r=items.find(x=>x.id===b.closest("[data-intent-id]")?.dataset.intentId);
      for(const cmd of ["ack","decline","read","withdraw"])if(b.matches("[data-intent-"+cmd+"]"))act(cmd,r);
    };
    root.refreshIntent=()=>{if(root.open)load()};
    root.refreshIntentLocale=draw;
    root.invalidateIntent=()=>{++epoch;items=[];cursor=null;counts={};loaded=false;draw()};
    root.ontoggle=()=>{if(root.open&&!loaded)load()};
    draw();if(start){root.open=true;load()}
  }
  document.addEventListener("click",e=>{const b=e.target.closest("[data-intake-manage]");if(b)manage(b.dataset.intakeManage)});
  window.addEventListener("focus",()=>{document.querySelector("#intent-hub")?.refreshIntent?.();refreshBadge()});
  window.ValueIntents={creatorButton,renderPanel,hub,refreshBadge,invalidate,refreshLocale(){
    document.querySelector("[data-intake-panel]")?.refreshIntentLocale?.();
    document.querySelector("#intent-hub")?.refreshIntentLocale?.();
    document.querySelectorAll("[data-intake-manage]").forEach(b=>b.textContent=t("管理供需意向","Manage interest intake"));
  }};
})();
