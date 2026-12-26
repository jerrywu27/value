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
  const topics=()=>[
    ["general",t("先了解一下","General interest")],["details",t("规格或实际状况","Specifications or condition")],
    ["scope",t("包含的内容和范围","What's included")],["timing",t("可提供的时间","Availability")],
    ["handoff",t("交付方式","Delivery method")]
  ];
  const replies=()=>({
    acknowledged:[["reviewing",t("已收到，正在评估需求","Received and reviewing")],
      ["see_details",t("请先查看作品公开说明","Please review the post details")],
      ["discussion",t("可以在公开讨论区提问","Questions are welcome in public discussion")]],
    declined:[["unavailable",t("目前无法提供","Currently unavailable")],
      ["capacity",t("近期安排已满","No capacity right now")],
      ["mismatch",t("暂时无法满足这项需求","Unable to meet this need")]]
  });
  const optionsFor=(rows,value)=>rows.map(([code,label])=>`<option value="${code}" ${code===value?"selected":""}>${esc(label)}</option>`).join("");
  const topicLabel=r=>topics().find(([code])=>code===r.topic)?.[1]||"";
  function response(r,id){
    const label=replies()[r.state]?.find(([code])=>code===r.responseCode)?.[1];
    if(!label)return "";
    const section=r.responseCode==="discussion"?"discussion":r.responseCode==="see_details"?"details":"";
    const action=section==="discussion"?t("查看讨论区（发言公开，请勿留联系方式）","See public discussion. Do not post contact details."):t("查看作品说明","View post details");
    return `<div class="intent-response" data-intent-response>${t("创作者回应","Creator response")} · ${esc(label)}
      ${section&&id?`<br><a data-intent-jump="${esc(id)}" data-section="${section}" href="#item=${encodeURIComponent(id)}&section=${section}">${action}</a>`:""}</div>`;
  }
  const note=()=>t("意向不构成订单、成交、预约或合同。本平台不提供付款、担保、自由私信或联系方式交换。创作者可见意向类型、关注点、状态和时间，看不到你的身份和个人报价。","An expression of interest is not an order, sale, reservation or contract. No payments, escrow, free-text messages or contact exchange. The creator sees your interest, topic, status and time. Your identity and individual estimate stay private.");
  let sequence=0,identityEpoch=0,at=0;
  function countEvent(counts){window.dispatchEvent(new CustomEvent("intent-counts",{detail:counts||{}}))}
  async function refreshBadge(force=false){if(!force&&Date.now()-at<30000)return;at=Date.now();const n=++sequence;
    try{const r=await api(path+"?summary=1");if(n===sequence)countEvent(r.counts)}catch{if(n===sequence)countEvent({})}}
  function invalidate(){
    ++sequence;++identityEpoch;at=0;countEvent({});
    document.querySelector("#intake-dialog")?.close();
    document.querySelector("[data-intake-panel]")?.invalidateIntent?.();
    document.querySelector("#intent-hub")?.invalidateIntent?.();
  }
  const errorCopy=e=>e.code==="INTENT_VISITOR_LIMIT"?t("最多30条意向，请到我的意向撤回不再关注的记录。","30-interest limit. Withdraw old entries in My interest."):
    e.code==="INTENT_BATCH_CHANGED"?t("部分意向已变更，本次整批未发送。请核对更新后的列表再选择。","The selection changed. No replies sent. Check the refreshed list and select again."):
    e.code==="INTENT_POST_LIMIT"?t("创作者待处理意向已满，请稍后重试。","Creator inbox is full. Try again later."):
    e.status===409?t("状态已变化或暂达上限，请重新读取。","Status changed or capacity reached. Reload."):
    e.status===401?t("需要当前浏览器身份。","Current browser identity required."):
    e.status===429?t("操作过于频繁，请稍后重试。","Too many requests. Try later."):t("操作未完成，请重试。","Could not complete the action. Retry.");
  const btn=(cmd,text,cls="secondary")=>`<button type="button" class="${cls}" data-intent-${cmd}>${text}</button>`;
  function creatorButton(id){return `<button type="button" class="secondary" data-intake-manage="${esc(id)}">${t("管理供需意向","Manage interest intake")}</button>`}
  function renderPanel(root,id){
    if(!root)return;
    let data=null,epoch=0,busy=false,error="",draft=null;
    const identity=identityEpoch;
    let jump=new URLSearchParams(location.hash.slice(1)).get("section")==="intake";
    const current=()=>root.isConnected&&identity===identityEpoch;
    function draw(){
      if(!current())return;
      const r=data?.ownIntent,canEdit=data?.open&&!data.isCreator&&(!r||["pending","closed"].includes(r.state));
      root.innerHTML=`<h2>${t("供需意向","Expressions of interest")}</h2><p class="muted">${note()}</p>
      ${!data?'<p data-intent-state role="status">'+(error||t("正在读取…","Loading…"))+'</p>':`<p class="muted">${data.isCreator?t("这是你的内容，请在创作者中心管理意向。","This is your post; manage intake in My space."):data.open?t("创作者已开启意向登记。","Creator accepts expressions of interest."):t("这条内容目前不接受意向登记。","Interest intake is currently closed.")}</p>
      ${data.isCreator?creatorButton(id):""}
      ${r?`<p data-own-intent><strong>${stateLabel(r.state)}</strong> · ${kindLabel(r.kind)} · ${topicLabel(r)}</p>${response(r,id)}`:""}
      ${canEdit?`<form class="form" data-intent-form><label>${t("你的意向","Your interest")} <select name="kind"><option value="exploring">${kindLabel("exploring")}</option><option value="ready">${kindLabel("ready")}</option></select></label>
        <label>${t("你最想了解什么？","What matters most to you?")}<select name="topic">${optionsFor(topics(),draft?.topic??(r?.state==="pending"?r.topic:"general"))}</select></label>
        <small class="muted">${t("可在「我的空间 → 我发出的意向」查看答复或撤回，待确认时可修改。","Find replies or withdraw in My space → My interest. You can edit while pending.")}</small>
        <button type="submit">${r?.state==="pending"?t("更新意向","Update interest"):t("提交非约束意向","Submit non-binding interest")}</button></form>`:""}
      ${r?btn("withdraw",t("撤回意向","Withdraw interest")):""}`}
      ${btn("refresh",t("重新读取","Refresh"))}
      <p role="status" data-intent-result aria-live="polite">${error}</p>`;
      const f=root.querySelector("form");
      if(f){
        f.elements.kind.value=draft?.kind??(r?.state==="pending"?r.kind:"exploring");
        f.onchange=()=>{draft={kind:f.elements.kind.value,topic:f.elements.topic.value}};
        f.onsubmit=e=>{e.preventDefault();act("submit",f.elements.kind.value,f.elements.topic.value)};
      }
      if(jump&&(data||error)){
        jump=false;root.tabIndex=-1;root.focus({preventScroll:true});root.scrollIntoView({behavior:"instant"});
      }
      root.querySelector("[data-intent-refresh]").onclick=load;
      const drop=root.querySelector("[data-intent-withdraw]");if(drop)drop.onclick=()=>act("withdraw");
      root.querySelectorAll("button,select").forEach(b=>b.disabled=busy);
    }
    async function load(){if(!current())return;const seq=++epoch;error="";
      try{const result=await api(postPath(id));if(seq===epoch&&current()){data=result;draft=null;draw()}}
      catch(e){if(seq===epoch&&root.isConnected){data=null;error=errorCopy(e);draw()}}}
    async function act(action,kind,topic){
      if(busy||!data||!current())return;
      if(action==="withdraw"&&!window.confirm(t("撤回这条意向？创作者将无法继续看到它。","Withdraw this interest? The creator will no longer see it.")))return;
      busy=true;++epoch;error="";draw();
      try{const r=data.ownIntent;
        if(action==="submit")await api(postPath(id),{method:"POST",body:{kind,topic,revision:r?.revision??null,intakeRevision:data.intakeRevision}});
        else await api(path+"/"+encodeURIComponent(r.id),{method:"DELETE",body:{revision:r.revision}});
        if(!current())return;
        busy=false;await load();refreshBadge(true);
        if(current()&&data)toast(action==="submit"?t("意向已登记，可在我的空间查看回复","Interest saved. Check My space for replies."):t("意向已撤回","Interest withdrawn"));
      }catch(e){busy=false;error=errorCopy(e);const msg=error;await load();error=msg;draw()}
    }
    root.invalidateIntent=()=>{++epoch;data=null;draft=null;root.replaceChildren();if(root.isConnected)renderPanel(root,id)};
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
    let workload=[],post="",kind="",topic="";
    const drafts=new Map(),selection=new Set();
    let batching=false,choice="";
    function resetBatch(){batching=false;choice="";selection.clear()}
    function topicBreakdown(){
      const w=workload.find(w=>w.postId===post);
      if(!w||state!=="pending")return "";
      return `<p class="muted">${t("这件作品的全部待确认意向","All pending requests for this post")}</p>
        <div class="actions">${topics().filter(([code])=>w[code]).map(([code,label])=>
          `<button type="button" class="secondary" data-intent-topic-pick="${code}" aria-pressed="${topic===code}">${esc(label)} · ${w[code]}</button>`).join("")}</div>`;
    }
    const selectable=r=>r.open&&r.state==="pending"&&r.postId===post;
    function batchTools(){
      if(role!=="creator"||!post||state!=="pending"||!items.some(selectable))return "";
      if(!batching)return btn("batch-start",t("批量回应","Reply to several"));
      const groups=replies();
      return `<div class="intent-response">
        <div class="actions">${btn("batch-toggle",t("选择前 20 条或清空","Select up to 20 or clear"))}${btn("batch-cancel",t("退出批量回应","Exit selection"))}</div>
        <div class="intent-controls"><label>${t("统一回应","Shared response")}
          <select data-intent-batch-code><option value="">${t("选择回应内容","Choose a response")}</option>
            <optgroup label="${t("已了解","Acknowledge")}">${optionsFor(groups.acknowledged,choice)}</optgroup>
            <optgroup label="${t("暂不接洽","Not proceeding")}">${optionsFor(groups.declined,choice)}</optgroup>
          </select></label></div>
        <p role="status" data-intent-selected></p>${btn("batch-send",t("确认并发送","Review and send"),"primary")}
      </div>`;
    }
    function syncBatch(){
      const code=root.querySelector("[data-intent-batch-code]");
      if(!code)return;
      code.onchange=()=>{choice=code.value;syncBatch()};
      root.querySelector("[data-intent-selected]").textContent=t("已选 ","Selected ")+selection.size+" / 20";
      root.querySelector("[data-intent-batch-send]").disabled=busy||!choice||!selection.size;
      root.querySelectorAll("[data-intent-check]").forEach(box=>{
        const id=box.closest("[data-intent-id]").dataset.intentId;
        box.checked=selection.has(id);
        box.disabled=busy||(!box.checked&&selection.size>=20);
        box.onchange=()=>{if(box.checked)selection.add(id);else selection.delete(id);syncBatch()};
      });
    }
    async function sendBatch(){
      const selected=items.filter(r=>selectable(r)&&selection.has(r.id));
      const group=Object.entries(replies()).find(([,opts])=>opts.some(([code])=>code===choice));
      if(!group||!selected.length||selected.length!==selection.size||busy)return;
      const [next,opts]=group,label=opts.find(([code])=>code===choice)[1];
      if(!window.confirm(t("确认向以下作品的 "+selected.length+" 条意向发送同一回应？","Send the same response to "+selected.length+" requests for this post?")+"\n"+selected[0].title+"\n"+stateLabel(next)+" · "+label))return;
      const identity=identityEpoch;
      busy=true;++epoch;draw();let failure="";
      try{
        await api(path+"/respond",{method:"POST",body:{postId:post,state:next,responseCode:choice,
          items:selected.map(({id,revision})=>({id,revision}))}});
      }catch(e){failure=errorCopy(e)}
      if(identity!==identityEpoch)return;
      busy=false;
      if(!failure){
        selected.forEach(r=>drafts.delete(r.revision));
        toast(t("已回应 "+selected.length+" 条意向","Replied to "+selected.length+" requests"));
      }
      await load();if(failure){error=failure;draw()}
    }
    function clearScope(){post=kind=topic="";drafts.clear()}
    function queue(){
      if(role!=="creator")return "";
      return `${workload.length?`<h3>${t("优先处理的作品","Work queue")}</h3>
        <p class="muted">${t("最多展示 6 件，优先列出等待超过 48 小时的意向。选择作品查看待确认记录，最早的排在前面。","Up to six posts, prioritizing requests waiting 48 hours. Select a post to see pending requests, oldest first.")}</p>
        <div class="intent-workload">${workload.map(w=>`<button type="button" class="secondary" data-intent-post="${esc(w.postId)}" aria-pressed="${w.postId===post}">
          <strong>${esc(w.title)}</strong>
          <span>${t("待确认","Pending")} ${w.pending} · ${t("近期意向","Near-term")} ${w.ready}</span>
          ${w.waiting?`<span class="pill">${t("已等 48 小时","Waiting 48h")} · ${w.waiting}</span>`:""}
        </button>`).join("")}</div>`:""}
        ${post?`<div class="actions"><strong>${esc(workload.find(w=>w.postId===post)?.title||items[0]?.title||t("已选作品","Selected post"))}</strong>
          ${btn("all-posts",t("返回全部作品","All posts"))}
          ${workload.some(w=>w.postId===post)||items.some(i=>i.available)?(window.ValueEvidence?.button(post)||"")+creatorButton(post):""}
        </div>${topicBreakdown()}`:""}`;
    }
    function replyControls(r){
      const selected=drafts.get(r.revision)||"";
      const groups=replies();
      return `<div class="intent-controls"><label>${t("附上回应（可选）","Add a response (optional)")}
        <select data-intent-code><option value="">${t("只更新状态","Status only")}</option>
          <optgroup label="${t("已了解","Acknowledge")}">${optionsFor(groups.acknowledged,selected)}</optgroup>
          <optgroup label="${t("暂不接洽","Not proceeding")}">${optionsFor(groups.declined,selected)}</optgroup>
        </select></label></div><div class="actions">
        ${btn("ack",t("已了解意向","Acknowledge"),"primary")}${btn("decline",t("暂不接洽","Not proceeding"))}
      </div>`;
    }
    function syncReply(control){
      const row=control.closest("[data-intent-id]"),code=control.value;
      for(const [cmd,state] of [["ack","acknowledged"],["decline","declined"]]){
        row.querySelector("[data-intent-"+cmd+"]").disabled=busy||!!code&&!replies()[state].some(([c])=>c===code);
      }
    }
    const options=()=>[["all",t("全部","All")],["pending",t("待确认","Pending")],["acknowledged",t("已了解","Acknowledged")],
      ["declined",t("暂不接洽","Not proceeding")],["closed",t("已关闭","Closed")],...(role==="visitor"?[["unread",t("未读回复","Unread responses")]]:[])];
    function row(r){
      return `<article class="intent-row" data-intent-id="${esc(r.id)}"><h3>${r.available?'<a data-intent-user data-open-post="'+esc(r.postId)+'" href="#item='+encodeURIComponent(r.postId)+'">'+esc(r.title)+'</a>':t("内容暂不可见","Post unavailable")}</h3>
        <p><strong>${stateLabel(r.state)}</strong> · ${kindLabel(r.kind)} ${r.unread?'<span class="pill">'+t("新状态","New status")+'</span>':""}</p>
        ${r.topic?`<p>${t("关注点","Topic")} · <strong>${topicLabel(r)}</strong></p>`:""}
        ${response(r,role==="visitor"?r.postId:null)}
        <p class="muted">${t("更新（UTC）","Updated (UTC)")} ${esc(r.updatedAt)}</p>
        ${role==="creator"&&r.open&&r.state==="pending"?
          batching?`<label class="intake-opt"><input type="checkbox" data-intent-check>${t("选中此意向","Select request")}</label>`:replyControls(r):""}
        ${role==="creator"&&!post&&r.open&&r.state==="pending"?`<button type="button" class="secondary" data-intent-post="${esc(r.postId)}">${t("处理此作品的待确认意向","Work on this post")}</button>`:""}
        <div class="actions">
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

        ${queue()}
        <div class="intent-controls">
          <label>${t("处理状态","Status")}<select data-intent-filter>${optionsFor(options(),state)}</select></label>
          <label>${t("意向类型","Interest")}<select data-intent-kind>${optionsFor([["",t("全部类型","All types")],["ready",kindLabel("ready")],["exploring",kindLabel("exploring")]],kind)}</select></label>
          <label>${t("关注点","Topic")}<select data-intent-topic>${optionsFor([["",t("全部关注点","All topics")],...topics()],topic)}</select></label>
        </div>
        ${kind||topic?btn("clear",t("清除类型和关注点","Reset type and topic")):""}
        ${batchTools()}
        <p role="status" data-intent-desk-status>${error||(!loaded?t("正在加载…","Loading…"):"")}</p>
        <div data-intent-list>${items.map(row).join("")}</div>${loaded&&!items.length?'<p class="muted">'+t("没有符合条件的意向。","No matching expressions.")+'</p>':""}
        ${cursor?btn("more",t("更多","Load more")):""}`;
      root.querySelector("[data-intent-filter]").onchange=e=>{state=e.target.value;load()};
      root.querySelector("[data-intent-kind]").onchange=e=>{kind=e.target.value;load()};
      root.querySelector("[data-intent-topic]").onchange=e=>{topic=e.target.value;load()};
      root.querySelectorAll("button,select").forEach(b=>b.disabled=busy);
      syncBatch();
      root.querySelectorAll("[data-intent-code]").forEach(control=>{
        syncReply(control);
        control.onchange=()=>{
          const r=items.find(i=>i.id===control.closest("[data-intent-id]").dataset.intentId);
          if(control.value)drafts.set(r.revision,control.value);else drafts.delete(r.revision);
          syncReply(control);
        };
      });
    }
    async function load(append=false){
      const seq=++epoch,identity=identityEpoch,previous=append?cursor:null;error="";
      if(!append){resetBatch();items=[];cursor=null;loaded=false;workload=[];draw()}
      try{
        const args=new URLSearchParams({role,state});if(previous)args.set("before",previous);
        if(kind)args.set("kind",kind);
        if(topic)args.set("topic",topic);
        if(post)args.set("post",post);
        const r=await api(path+"?"+args);if(!root.isConnected||seq!==epoch||identity!==identityEpoch)return;
        items=append?[...items,...r.items.filter(newRow=>!items.some(old=>old.id===newRow.id))]:r.items;
        if(!append)workload=r.workload||[];
        cursor=r.nextCursor;counts=r.counts;loaded=true;at=Date.now();++sequence;countEvent(counts);draw();
      }catch(e){if(root.isConnected&&seq===epoch){if(!append)items=[];error=errorCopy(e);loaded=true;draw()}}
    }
    async function act(cmd,r){
      if(busy||!r)return;if(cmd==="withdraw"&&!window.confirm(t("撤回意向，创作者将无法继续看到它？","Withdraw interest so the creator can no longer see it?")))return;
      busy=true;++epoch;draw();let failure="";
      const id=encodeURIComponent(r.id),identity=identityEpoch;
      try{if(cmd==="ack"||cmd==="decline")await api(path+"/"+id+"/respond",{method:"POST",body:{revision:r.revision,state:cmd==="ack"?"acknowledged":"declined",responseCode:drafts.get(r.revision)||null}});
        else await api(path+"/"+id+(cmd==="read"?"/read":""),{method:cmd==="read"?"POST":"DELETE",body:{revision:r.revision}});
      }catch(e){failure=errorCopy(e)}
      if(identity!==identityEpoch)return;
      busy=false;
      if(!failure){
        drafts.delete(r.revision);
        if(cmd==="ack"||cmd==="decline")toast(t("回应已发送给登记人","Response sent"));
      }
      await load();if(failure){error=failure;draw()}
    }
    root.onclick=e=>{
      const b=e.target.closest("button");if(!b||busy)return;
      if(b.dataset.intentRole){role=b.dataset.intentRole;state="all";clearScope();load();return}
      if(b.dataset.intentTopicPick){topic=topic===b.dataset.intentTopicPick?"":b.dataset.intentTopicPick;kind="";load();return}
      if(b.matches("[data-intent-batch-start]")){batching=true;draw();return}
      if(b.matches("[data-intent-batch-cancel]")){resetBatch();draw();return}
      if(b.matches("[data-intent-batch-toggle]")){
        if(selection.size)selection.clear();else items.filter(selectable).slice(0,20).forEach(r=>selection.add(r.id));
        syncBatch();return;
      }
      if(b.matches("[data-intent-batch-send]")){sendBatch();return}
      if(b.dataset.intentPost){post=b.dataset.intentPost;kind=topic="";state="pending";load();return}
      if(b.matches("[data-intent-all-posts]")){post="";load();return}
      if(b.matches("[data-intent-clear]")){kind=topic="";load();return}
      if(b.matches("[data-intent-refresh]")){load();return}
      if(b.matches("[data-intent-more]")){load(true);return}
      const r=items.find(x=>x.id===b.closest("[data-intent-id]")?.dataset.intentId);
      for(const cmd of ["ack","decline","read","withdraw"])if(b.matches("[data-intent-"+cmd+"]"))act(cmd,r);
    };
    root.refreshIntent=()=>{if(root.open&&!busy&&!batching)load()};
    root.refreshIntentLocale=draw;
    root.invalidateIntent=()=>{++epoch;resetBatch();clearScope();busy=false;error="";workload=[];items=[];cursor=null;counts={};loaded=false;draw()};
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
