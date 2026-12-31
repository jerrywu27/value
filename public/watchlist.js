// Private, server-authoritative activity for the saved posts of this identity.
(() => {
  "use strict";
  const t=(zh,en)=>uiLocale==="en"?en:zh;
  const endpoint="/api/me/watchlist";
  let badgeAt=0,badgeSeq=0,identityEpoch=0;
  function publishCount(summary){window.dispatchEvent(new CustomEvent("watchlist-counts",{detail:summary||{}}))}
  async function refreshBadge(force=false){
    if(!force&&Date.now()-badgeAt<30000)return;
    badgeAt=Date.now();const seq=++badgeSeq;
    try{const r=await api(endpoint+"?summary=1");if(seq===badgeSeq)publishCount(r.summary)}
    catch{if(seq===badgeSeq)publishCount({})}
  }
  function invalidate(){++identityEpoch;++badgeSeq;badgeAt=0;publishCount({});document.querySelector("#saved-posts")?.invalidateWatch?.()}
  function mount(root,initial="all") {
    if(!root)return;
    let filter=initial==="updates"?"updates":"all",data=null,epoch=0,busy=false;
    const selectChoices=()=>[
      ["all",t("全部收藏","All saved")],["updates",t("未读动态","Unread updates")],
      ["near",t("只差一份","One away")],["revealed",t("已揭晓","Revealed")],
      ["unavailable",t("暂不可见","Unavailable")]];
    const escaped=esc;
    const visible=()=>data?.items.filter(r=>filter==="all" ||
      (filter==="updates"&&r.unread) || (filter==="near"&&r.available&&r.progress===4) ||
      (filter==="revealed"&&r.available&&r.revealed) || (filter==="unavailable"&&!r.available))||[];
    function card(r){
      if(!r.available)return `<article class="watch-entry" data-watch-row data-watch-id="${escaped(r.id)}" data-unavailable>
        <strong>${t("这条收藏暂不可见","This saved post is unavailable")}</strong>
        <p class="muted">${t("可能已暂停、下架或删除。不会显示非公开内容。","It may have been paused or removed. Non-public content is not shown.")}</p>
        <button type="button" class="secondary" data-watch-remove>${t("移除收藏","Remove saved post")}</button></article>`;
      const messages=[r.updates.near?t("只差一份估价","One estimate away"):null,
        r.updates.revealed?t("新揭晓","New result"):null,r.updates.evidence?t("估价信息已更新","Evidence updated"):null].filter(Boolean);
      return `<article class="watch-entry" data-watch-row data-watch-id="${escaped(r.id)}">
        <div class="card-top"><span>${escaped(r.category)} · ${escaped(r.currency)}</span><span>${r.revealed?t("已揭晓","Revealed"):r.progress+" / 5 "+t("份估价","estimates")}</span></div>
        <h3><a data-open-post="${escaped(r.id)}" href="#item=${encodeURIComponent(r.id)}" data-watch-title>${escaped(r.title)}</a></h3>
        ${!r.revealed?`<progress max="5" value="${r.progress}" aria-label="${t("揭晓进度","Reveal progress")}"></progress>`:""}
        ${messages.length?'<p data-watch-unread class="watch-new">'+messages.map(escaped).join(" · ")+'</p>':'<p class="muted">'+t("没有新动态","No new updates")+'</p>'}
        <div class="actions"><button type="button" data-open-post="${escaped(r.id)}">${t("查看内容","View post")} ↗</button>
        ${r.unread?'<button type="button" class="secondary" data-watch-ack>'+t("标为已读","Mark read")+'</button>':""}
        <button type="button" class="secondary" data-watch-remove>${t("移除收藏","Remove saved post")}</button></div></article>`;
    }
    function draw(){
      if(!root.isConnected)return;
      const s=data?.summary,rows=visible(),n=rows.filter(r=>r.unread).length;
      root.innerHTML=`<div class="section-title"><h2>${t("收藏动态","Watchlist")}</h2><button type="button" class="secondary" data-watch-refresh>${t("刷新","Refresh")}</button></div>
        <p class="muted">${t("保存后的揭晓进度和估价信息变化只在本站显示，标为已读不会改变我的估价记录。","Updates since saving appear only here, not as external notifications. Marking read does not change My estimates.")}</p>
        ${s?`<div class="watch-stats"><span>${t("收藏","Saved")} ${s.total} / ${data.limit}</span><span data-watch-count>${t("未读","Unread")} ${s.unread}</span><span>${t("暂不可见","Unavailable")} ${s.unavailable}</span></div>
        <div class="filters"><label>${t("筛选","Filter")} <select data-watch-filter>${selectChoices().map(([key,name])=>`<option value="${key}" ${filter===key?"selected":""}>${name}</option>`).join("")}</select></label>
        ${n?`<button type="button" class="secondary" data-watch-ack-page>${t("标记所示动态已读","Mark shown updates read")} (${Math.min(30,n)})</button>`:""}
        ${s.unavailable?'<button type="button" class="secondary" data-watch-clear>'+t("清理暂不可见收藏","Clear unavailable bookmarks")+'</button>':""}</div>
        ${data.truncated?'<p class="muted">'+t("历史收藏超过显示上限；移除部分后加载更多。","Older bookmarks exceed the display limit; remove some to see more.")+'</p>':""}
        <div class="watch-rows">${rows.length?rows.map(card).join(""):`<p class="space-empty">${filter==="all"?t("还没有收藏，逛逛时点收藏即可回访。","Nothing saved. Bookmark a post to follow its progress."):t("此筛选没有符合的收藏。","No saved posts match this filter.")}</p>`}</div>`:""}
        <p data-watch-state role="status" aria-live="polite">${data?"":t("正在加载…","Loading…")}</p>`;
      const input=root.querySelector("[data-watch-filter]");if(input)input.onchange=()=>{filter=input.value;draw()};
      root.querySelector("[data-watch-refresh]").onclick=()=>load();
      root.querySelectorAll("button").forEach(b=>{if(busy)b.disabled=true});
    }
    function status(message){const node=root.querySelector("[data-watch-state]");if(node)node.textContent=message}
    async function load(){
      const seq=++epoch;
      try{const result=await api(endpoint);if(!root.isConnected||seq!==epoch)return;
        data=result;const activeIds=result.items.filter(r=>r.available).map(r=>r.id).slice(0,30);
        writeLocalPostIds(SAVED_POSTS_KEY,activeIds);
        const count=document.querySelector("#saved-count");if(count)count.textContent=String(result.summary.available);
        badgeAt=Date.now();++badgeSeq;publishCount(result.summary);draw();
      }catch(e){if(!root.isConnected||seq!==epoch)return;data=null;const count=document.querySelector("#saved-count");if(count)count.textContent="—";publishCount({});draw();status(t("未能读取收藏动态，请刷新重试。","Could not load the watchlist. Refresh to retry."))}
    }
    async function change(action,row){
      if(busy)return;
      if(action==="clear"&&!window.confirm(t("仅移除当前仍不可见的收藏？","Remove only saved posts that are still unavailable?")))return;
      const identity=identityEpoch;
      busy=true;++epoch;draw();
      let error;
      try{
        if(action==="remove"){const result=await api("/api/me/saved",{method:"PUT",body:{postId:row.id,saved:false}});if(identity===identityEpoch)writeLocalPostIds(SAVED_POSTS_KEY,result.savedIds||[])}
        else if(action==="clear")await api(endpoint+"/clear-unavailable",{method:"POST",body:{confirm:true}});
        else {const receipts=(action==="ack" ? [row] : visible().filter(r=>r.unread)).map(r=>r.receipt).slice(0,30);
          if(receipts.length)await api(endpoint+"/read",{method:"POST",body:{receipts}})}
      }catch(e){error=e}
      busy=false;if(identity!==identityEpoch)return;await load();if(error)status(t("操作未完成，请重试。","Action failed. Please retry."));
    }
    root.onclick=e=>{
      const button=e.target.closest("button");if(!button||busy)return;
      const row=data?.items.find(r=>r.id===button.closest("[data-watch-row]")?.dataset.watchId);
      if(button.matches("[data-watch-remove]")&&row)change("remove",row);
      else if(button.matches("[data-watch-ack]")&&row)change("ack",row);
      else if(button.matches("[data-watch-ack-page]"))change("ack-page");
      else if(button.matches("[data-watch-clear]"))change("clear");
    };
    root.refreshWatch=load;root.refreshWatchLocale=draw;
    root.invalidateWatch=()=>{++epoch;data=null;busy=false;draw()};

    draw();load();
  }
  function updateCurrent(){if(document.hidden)return;const root=document.querySelector("#saved-posts");if(root?.refreshWatch)root.refreshWatch();else refreshBadge()}
  window.addEventListener("focus",updateCurrent);
  document.addEventListener("visibilitychange",updateCurrent);
  window.addEventListener("storage",e=>{if(e.key==="value_saved_posts_v1")updateCurrent()});
  window.ValueWatchlist={mount,refreshBadge,invalidate,refreshLocale(){document.querySelector("#saved-posts")?.refreshWatchLocale?.()}};
})();
