// No credentials or private records are written to browser storage, URLs or shares.
(() => {
  "use strict";
  const t = (zh, en) => uiLocale === "en" ? en : zh;
  const endpoint = id => "/api/me/posts/" + encodeURIComponent(id) + "/outcome";
  const publicPath = id => "/api/posts/" + encodeURIComponent(id) + "/outcome";
  const manage = id => `<button type="button" class="secondary" data-outcome-edit="${esc(id)}">${t("记录 / 编辑成交结果","Record / edit outcome")}</button>`;
  const source = () => t("由创作者自报，未经平台核实，不是交易凭证。","Creator-reported, not verified by the platform or proof of a transaction.");
  function record(o) {
    const sold = o.kind === "sold";
    const difference = o.snapshot?.difference;
    return `<p><strong>${sold ? t("已成交","Sold") + " · " + money(o.amount,o.currency) : t("未成交","Not sold")}</strong></p>
      <p class="muted">${t("首次记录（UTC）","First recorded (UTC)")}：${esc(o.recordedAt)}</p>
      <p>${o.snapshot ? t("首次记录时的群体中位数","Crowd median at first report") + "：" + money(o.snapshot.median,o.currency) +
        " · " + Number(o.snapshot.votes) + t(" 份估价"," estimates") +
        (difference == null ? "" : " · " + t("自报成交价减中位数","Reported sale minus median") + "：" + (difference > 0 ? "+" : "") + money(difference,o.currency))
        : t("首次记录时不足五份估价，没有锁定对照中位数。","Fewer than five estimates at first report; no comparison median was captured.")}</p>`;
  }
  const failure = e => e.status===409 ? t("记录状态已变化。重新读取后再编辑。","Record changed. Reload before editing.") :
    e.status===401 ? t("需要当前创作者身份。","Creator identity required.") :
    e.status===429 ? t("操作过于频繁，请稍后再试。","Too many requests. Try again later.") :
    t("操作未完成，请检查输入或重试。","Could not complete the request. Check the input or retry.");
  async function editor(id) {
    document.querySelector("#outcome-dialog")?.close();
    const d = document.createElement("dialog");
    d.id="outcome-dialog"; d.className="outcome-dialog";
    d.setAttribute("aria-labelledby","outcome-title");
    d.innerHTML=`<div class="section-title"><h2 id="outcome-title">${t("成交复盘","Outcome journal")}</h2><button type="button" class="secondary" data-close>${t("关闭","Close")}</button></div><p data-state role="status" aria-live="polite"></p><div data-body></div>`;
    document.body.append(d);
    const content=d.querySelector("[data-body]"), status=d.querySelector("[data-state]");
    d.querySelector("[data-close]").onclick=()=>d.close();
    const onNav=()=>d.close();
    window.addEventListener("hashchange",onNav);
    d.addEventListener("close",()=>{window.removeEventListener("hashchange",onNav);d.remove()},{once:true});
    d.showModal();
    async function load() {
      status.textContent=t("正在读取…","Loading…");
      content.replaceChildren();
      try {
        const {outcome:o,currency,title,canShare,canEdit}=await api(endpoint(id));
        if(!d.open) return;
        status.textContent="";
        content.innerHTML=`<h3>${esc(title)}</h3>${o ? record(o) : '<p>'+t("还没有记录。默认仅自己可见。","No report yet. Private by default.")+'</p>'}
          <p class="muted">${source()} ${t("记录不会更改内容状态，也不计入市场报价。","Recording an outcome does not close the post or affect market estimates.")}</p>
          ${canEdit ? `<form class="form" data-outcome-form>
          <label>${t("结果","Result")}<select name="kind"><option value="sold">${t("已成交","Sold")}</option><option value="not_sold">${t("未成交","Not sold")}</option></select></label>
          <label data-amount-line>${t("成交金额","Sale amount")}（${esc(currency)}）<input name="amount" type="number" inputmode="decimal" step="${currency==="JPY" ? "1" : "0.01"}" min="${currency==="JPY" ? "1" : "0.01"}" max="10000000"></label>
          <label><input type="checkbox" name="shared" ${canShare ? "" : "disabled"}> ${t("允许在公开详情页揭晓后展示这条自报记录","Show this report on the public post after reveal")}</label>
          <p class="muted">${t("至少五份独立估价后才公开展示。暂停、下架或平台隐藏时，自动收回公开授权。","Shown only after five independent estimates. Pausing, removal or moderation automatically revokes sharing.")}</p>
          <button type="submit" data-outcome-save>${t("保存结果","Save result")}</button></form>` : ""}
          ${o ? '<button type="button" class="secondary" data-drop>'+t("删除这条记录","Delete this report")+'</button>' : ""}`;
        const f=content.querySelector("form");
        const completed=()=>{document.dispatchEvent(new Event("value-outcome-changed"));toast(t("成交复盘已更新","Outcome journal updated"));d.close()};
        function problem(e) {
          status.textContent=failure(e);
          if(e.status===409) {
            content.replaceChildren();
            const b=document.createElement("button"); b.type="button";b.textContent=t("重新读取","Reload");b.onclick=load;content.append(b);
          }
        }
        if(f) {
          f.elements.kind.value=o?.kind || "sold";
          f.elements.amount.value=o?.amount ?? "";
          f.elements.shared.checked=!!o?.shared && canShare;
          const sync=()=>{const sold=f.elements.kind.value==="sold";f.elements.amount.disabled=!sold;f.elements.amount.required=sold;f.querySelector("[data-amount-line]").hidden=!sold;};
          sync(); f.elements.kind.onchange=sync;
          f.onsubmit=async e=>{
            e.preventDefault();if(d.dataset.busy==="1")return;
            d.dataset.busy="1";const save=f.querySelector("[type=submit]");save.disabled=true;
            try {await api(endpoint(id),{method:"PUT",body:{kind:f.elements.kind.value,
              amount:f.elements.kind.value==="sold" ? f.elements.amount.value : null,
              shared:f.elements.shared.checked && canShare,revision:o?.revision ?? null}});completed();}
            catch(e){problem(e)}finally{save.disabled=false;delete d.dataset.busy}
          };
        }
        const drop=content.querySelector("[data-drop]");
        if(drop) drop.onclick=async()=>{
          if(d.dataset.busy==="1" || !window.confirm(t("删除这条复盘？其公开展示和首次记录快照都会移除。","Delete this report, its shared view and comparison snapshot?"))) return;
          d.dataset.busy="1";drop.disabled=true;
          try{await api(endpoint(id),{method:"DELETE",body:{revision:o.revision}});completed()}
          catch(e){problem(e)}finally{drop.disabled=false;delete d.dataset.busy}
        };
      } catch(e) {
        if(!d.open)return;
        status.textContent=failure(e);const b=document.createElement("button");b.textContent=t("重试","Retry");b.onclick=load;content.replaceChildren(b);
      }
    }
    load();
  }

  function ledger(shell) {
    if(!shell)return;
    shell.innerHTML=`<summary>${t("我的成交复盘","My outcome journal")}</summary><p class="muted">${t("从创作者内容卡片记录是否成交。下面只列自己的记录，金额按各自币种显示。","Record results from your creator cards. This list is private; amounts keep their original currency.")}</p><div data-list></div><div data-actions></div><p data-state role="status" aria-live="polite"></p>`;
    const list=shell.querySelector("[data-list]"), actions=shell.querySelector("[data-actions]"), s=shell.querySelector("[data-state]");
    let epoch=0;
    async function load(cursor=null) {
      const gen=++epoch;actions.replaceChildren();if(!cursor)list.replaceChildren();
      s.textContent=t("正在读取…","Loading…");
      try{
        const p=await api("/api/me/outcomes"+(cursor?"?before="+encodeURIComponent(cursor):""));
        if(!shell.isConnected || gen!==epoch)return;
        if(!cursor)list.innerHTML=`<p>${t("共记录","Total")} ${Number(p.summary.total)} · ${t("已成交","Sold")} ${Number(p.summary.sold)} · ${t("未成交","Not sold")} ${Number(p.summary.notSold)}</p>`;
        for(const item of p.items) {
          const row=document.createElement("section");row.className="outcome-entry";
          row.innerHTML=`<h3>${esc(item.title)}</h3>${record(item)}<p class="muted">${item.shared ? t("已允许揭晓后展示","Sharing enabled after reveal") : t("仅自己可见","Private")}</p>${manage(item.postId)}`;
          list.append(row);
        }
        s.textContent=p.summary.total ? "" : t("暂无记录。请从下方某条内容开始。","No reports yet. Start from a post below.");
        if(p.nextCursor){const next=document.createElement("button");next.type="button";next.className="secondary";next.textContent=t("更多记录","More reports");next.onclick=()=>load(p.nextCursor);actions.append(next)}
      }catch(e){if(!shell.isConnected || gen!==epoch)return;s.textContent=failure(e);const b=document.createElement("button");b.textContent=t("重试","Retry");b.onclick=()=>load(cursor);actions.replaceChildren(b)}
    }
    shell.ontoggle=()=>{if(shell.open)load()};
    if(shell.open)load();
    shell.refreshOutcome=()=>{if(shell.open)load()};
  }

  function publicPanel(shell,id) {
    if(!shell)return;
    shell.innerHTML=`<summary>${t("创作者自报结果","Creator-reported outcome")}</summary><div role="status" aria-live="polite"></div>`;
    shell.dataset.outcomePublic=id;
    const target=shell.querySelector("div");
    async function load() {
      target.textContent=t("正在读取…","Loading…");
      try{const {outcome}=await api(publicPath(id));if(shell.isConnected)target.innerHTML=outcome
        ? record(outcome)+'<p class="muted">'+source()+'</p>' : '<p>'+t("没有公开的自报结果。","No shared outcome.")+'</p>'}
      catch(e){target.textContent=failure(e);const b=document.createElement("button");b.type="button";b.textContent=t("重试","Retry");b.onclick=load;target.append(b)}
    }
    shell.ontoggle=()=>{if(shell.open)load();else target.replaceChildren()};
    if(shell.open)load();
  }
  document.addEventListener("click",e=>{const b=e.target.closest("[data-outcome-edit]");if(b)editor(b.dataset.outcomeEdit)});
  document.addEventListener("value-outcome-changed",()=>document.querySelector("#creator-outcomes")?.refreshOutcome?.());
  window.ValueOutcomes={ledger, manage, publicPanel, refreshLocale() {
    ledger(document.querySelector("#creator-outcomes"));
    const panel=document.querySelector("[data-outcome-public]");
    if(panel?.dataset.outcomePublic)publicPanel(panel,panel.dataset.outcomePublic);
    document.querySelectorAll("[data-outcome-edit]").forEach(b=>b.textContent=t("记录 / 编辑成交结果","Record / edit outcome"));
  }};
})();
