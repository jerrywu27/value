// The subscription list and receipts live on the server. The dashboard has
// no search identifiers in its URL and never writes criteria to local storage.
(() => {
  "use strict";
  const base="/api/me/searches";
  const t=(zh,en)=>uiLocale==="en"?en:zh;
  let identity=0,sequence=0,preferred="";
  const notify=n=>window.dispatchEvent(new CustomEvent("search-updates",{detail:n}));
  async function refresh(){
    const seq=++sequence;
    try{
      const r=await api(base+"?summary=1");
      if(seq===sequence)notify(r.updated);
    }catch{if(seq===sequence)notify(0)}
  }
  function invalidate(){
    ++identity;++sequence;preferred="";notify(0);
    document.querySelector("[data-search-inbox]")?.replaceChildren();
    document.querySelector("[data-search-offer]")?.replaceChildren();
  }
  function errorText(e){
    if(e.code==="SAVED_POST_LIMIT")return t("收藏已满，请先在我的空间移除不再关注的作品。","Your watchlist is full. Remove a saved post in My space first.");
    if(e.code==="SEARCH_LIMIT")return t("最多订阅 8 组条件，请先删除不再使用的订阅。","Limit of eight searches. Remove one to make room.");
    if(e.status===401)return t("当前浏览器身份已失效，请到我的空间检查身份。","Check your browser identity in My space.");
    if(e.status===404||e.status===409)return t("订阅状态已变化，请刷新列表。","This search changed. Refresh your inbox.");
    if(e.status===429)return t("操作频繁，请稍后重试。","Too many requests. Try later.");
    return t("暂时无法完成，请重试。","Something went wrong. Retry.");
  }
  const categories={"闲置好物":"Pre-owned","技能服务":"Services","奇怪需求":"Curious requests"};
  const category=c=>uiLocale==="en"?categories[c]||c:c;
  function trigger(f){
    const n=Number(f.minVotes||0);
    if(f.reveal==="accepting")return n>5?t("可登记意向且满 "+n+" 份估价","Intake open with "+n+" estimates"):t("可登记意向","Open for interest");
    if(f.reveal==="eligible")return t("我能估价的新作品","New posts I can estimate");
    if(f.reveal==="waiting")return t("待揭晓的新作品","New unrevealed posts");
    if(n>5)return t("满 "+n+" 份估价",n+" estimates reached");
    if(f.reveal==="revealed"||n===5)return t("新揭晓","Newly revealed");
    return t("新发布","New posts");
  }
  function describe(f){
    const terms=f.q?[...new Set(f.q.split(/\s+/).filter(Boolean))].slice(0,5).join(" "):"";
    return [terms?"“"+terms+"”":"",category(f.category),f.subcategory?window.ValueTaxonomy?.label(f.category,f.subcategory):"",f.currency,trigger(f),
      f.media==="with-image"?t("有图","With images"):"",
      f.age!=="all"?t("近 "+parseInt(f.age,10)+" 天","Last "+parseInt(f.age,10)+" days"):""].filter(Boolean).join(" · ");
  }
  function explore(filters){
    const params={};
    for(const [k,v] of Object.entries(filters)){
      if(v&&(v!=="all"||k==="q")&&!(k==="minVotes"&&v==="0")&&!(k==="sort"&&v==="newest"))params[k==="category"?"cat":k]=v;
    }
    exploreFromHome(params);
  }
  function offer(root,params){
    if(!root)return;
    const epoch=identity;
    let busy=false,saved="",message="";
    const filters=()=>{
      const p=params();p.delete("offset");p.delete("snapshot");
      return Object.fromEntries(p);
    };
    const current=()=>root.isConnected&&identity===epoch;
    function draw(){
      if(!current())return;
      const f=filters(),done=saved===JSON.stringify(f);
      root.innerHTML=`<div class="search-pitch"><div><strong>${esc(describe(f))}</strong>
        <small class="muted">${t("订阅后在首页提醒新匹配，不补发旧内容。仅当前身份可见。","Get new matches on home after subscribing. Private to this identity.")}</small></div>
        <div class="actions"><button type="button" data-search-create ${busy||done?"disabled":""}>${busy?t("保存中…","Saving…"):done?t("已订阅","Subscribed"):t("订阅这组条件","Subscribe")}</button>
        <button type="button" class="secondary" data-go="subscriptions">${t("我的订阅","My searches")} ↗</button></div></div>
        <div role="status" data-search-message>${esc(message)}</div>`;
    }
    root.onclick=async e=>{
      if(!e.target.closest("[data-search-create]")||busy)return;
      const f=filters(),key=JSON.stringify(f);
      busy=true;message="";draw();
      try{
        const r=await api(base,{method:"POST",body:{filters:f}});
        if(!current())return;
        preferred=r.rule.id;
        if(JSON.stringify(filters())===key){
          saved=key;
          message=r.rule.paused?t("已有相同订阅，当前已暂停，可在「我的订阅」恢复。","This search is paused. Resume it in My searches."):
            r.created?t("订阅成功。今后有新匹配，首页会提醒你。","Subscribed. Look for new matches on home."):
            t("已订阅相同条件，原有的未读提醒已保留。","Already subscribed. Your unread matches are unchanged.");
        }
      }catch(err){if(current())message=errorText(err)}
      finally{busy=false;draw()}
    };
    root.updateOffer=()=>{message="";draw()};draw();
  }
  function render(){
    app.innerHTML='<section class="search-inbox" data-search-inbox></section>';
    const root=app.querySelector("[data-search-inbox]"),epoch=identity;
    let rules=[],selected=null,items=[],cursor=null,loading=true,busy=false,error="",notice="",seq=0,loaded=false;
    const active=n=>root.isConnected&&identity===epoch&&seq===n;
    function row(item){
      const intake=selected.filters.reveal==="accepting";
      const compared=readComparePostIds().includes(item.postId);
      const action=intake?'data-intent-jump':'data-open-post';
      const label=item.milestone==="intake"?t("开启意向","Intake opened"):item.milestone==="posted"?t("新发布","New post"):
        t("达到 "+item.milestone+" 份估价",item.milestone+" estimates reached");
      return `<article class="search-match" data-search-event="${esc(item.event)}">
        <div class="search-meta"><span>${label}</span><time datetime="${esc(item.at.replace(" ","T"))}Z">${esc(item.at.slice(0,16))} UTC</time></div>
        <h3><a ${action}="${esc(item.postId)}" href="#item=${encodeURIComponent(item.postId)}${intake?"&section=intake":""}">${esc(item.title)}</a></h3>
        <div class="muted">${esc(category(item.category))} · ${esc(item.currency)} · ${item.votes} ${t("份估价","estimates")}</div>
        <div class="actions">
          <button type="button" ${action}="${esc(item.postId)}">${intake?t("查看意向登记","View intake"):t("查看作品","View post")} ↗</button>
          <button type="button" class="secondary" data-search-save ${item.saved?"disabled":""}>${item.saved?t("已收藏","Saved"):t("收藏","Save")}</button>
          ${compared?`<button type="button" class="secondary" data-go="compare">${t("查看对比","View comparison")} ↗</button>`:
            `<button type="button" class="secondary" data-search-compare>${t("加入对比","Add to compare")}</button>`}
          <button type="button" class="secondary" data-search-read>${t("标为已读","Mark read")}</button>
        </div></article>`;
    }
    function results(){
      if(!selected)return "";
      const s=selected;
      return `<section class="panel search-detail" aria-labelledby="search-focus">
        <h2 id="search-focus" tabindex="-1">${esc(describe(s.filters))}</h2>
        <div class="actions"><button type="button" class="secondary" data-search-open>${t("查看全部匹配","Open full search")} ↗</button>
          <button type="button" class="secondary" data-search-pause>${s.paused?t("恢复订阅","Resume"):t("暂停","Pause")}</button>
          <button type="button" class="secondary" data-search-delete>${t("删除","Delete")}</button></div>
        ${s.paused?`<p class="muted">${t("订阅已暂停。恢复后从当时开始接收新匹配。","Paused. Only new matches after resuming will appear.")}</p>`:
          items.length?`<div class="search-meta search-read"><strong>${t("未读动态","Unread matches")}</strong>
            <button type="button" class="secondary" data-search-read-page>${t("标记本页已读","Mark this page read")} (${items.length})</button></div>
            ${items.map(row).join("")}
            ${cursor?`<button type="button" class="secondary" data-search-next>${t("下一页","Next page")} →</button>`:""}`:
          !loading&&!error?`<p class="empty">${t("暂无未读动态。可查看全部匹配，包括订阅前发布的内容。","No unread matches. Open the full search to include earlier posts.")}</p>`:""}
          ${before?`<button type="button" class="secondary" data-search-first>${t("返回最新","Back to newest")}</button>`:""}
      </section>`;
    }
    function draw(){
      if(!root.isConnected||identity!==epoch)return;
      root.innerHTML=`<div class="search-heading"><h1>${t("我的订阅","My searches")}</h1>
        <div class="actions"><button type="button" class="secondary" data-search-reload>${t("刷新","Refresh")}</button>
        <button type="button" data-search-discover>${t("去发现页订阅","Browse to subscribe")} ↗</button></div></div>
        <p class="muted">${t("只提醒订阅后近 30 天内的新匹配，排除自己的作品。不同订阅独立计数，打开作品不会自动标为已读。","New matches from the past 30 days after you subscribed. Your own posts are excluded. Each search has separate receipts. Opening a post keeps it unread.")}</p>
        <div role="status" data-search-status>${esc(error||notice||(loading?t("正在读取…","Loading…"):""))}</div>
        ${!loaded?"":!rules.length?`<section class="panel search-starters"><h2>${t("想等什么新动态？","What would you like to follow?")}</h2>
          <p class="muted">${t("选择方向，在发现页加上关键词、分类或币种，再点「订阅这组条件」。最多保存 8 组。","Pick a starting point, refine your filters in Discover and subscribe. Save up to eight searches.")}</p>
          <div class="actions">${["revealed","accepting","eligible"].map(reveal=>`<button type="button" class="secondary" data-search-preset="${reveal}">${trigger({reveal})} ↗</button>`).join("")}</div></section>`:
        `<div class="search-layout"><div class="search-list">
          <div class="search-meta"><strong>${t("订阅条件","Saved filters")}</strong><span>${rules.length} / 8</span></div>
          ${rules.map(r=>`<button type="button" class="secondary search-rule" aria-pressed="${selected?.id===r.id}" data-search-id="${esc(r.id)}">
            <span>${esc(describe(r.filters))}</span>
            <small>${r.paused?t("已暂停","Paused"):r.unread?(r.unread>99?"99+":r.unread)+t(" 条未读"," unread"):t("暂无新动态","Up to date")}</small></button>`).join("")}
        </div>${results()}</div>`}`;
      if(busy||loading)root.querySelectorAll("button").forEach(b=>b.disabled=true);
    }
    let before=null;
    async function load(id,after=null,focus=false){
      const n=++seq;
      error="";loading=true;items=[];cursor=null;before=after;draw();
      try{
        const data=await api(base);
        if(!active(n))return;
        ++sequence;notify(data.updated);
        rules=data.rules;loaded=true;
        selected=rules.find(r=>r.id===id)||rules.find(r=>r.unread)||rules[0];
        preferred=selected?.id||"";
        if(selected&&!selected.paused){
          const page=await api(base+"/"+selected.id+(after?"?before="+encodeURIComponent(after):""));
          if(!active(n))return;
          items=page.items;cursor=page.nextCursor;
        }
      }catch(e){
        if(!active(n))return;
        rules=[];selected=null;loaded=false;error=errorText(e);
        if(e.status===401){preferred="";notify(0)}
      }
      loading=false;draw();
      if(focus)root.querySelector("#search-focus")?.focus();
    }
    async function savePost(item){
      if(!item||item.saved||busy)return;
      busy=true;notice=error="";const n=++seq;draw();
      try{
        const result=await api("/api/me/saved",{method:"PUT",body:{postId:item.postId,saved:true}});
        if(!active(n))return;
        writeLocalPostIds(SAVED_POSTS_KEY,result.savedIds);
        item.saved=true;
        window.ValueWatchlist?.refreshBadge(true);
        notice=t("已收藏。后续揭晓进度和说明修改可在收藏动态查看。","Saved. Track reveal progress and edits in your watchlist.");
        toast(notice);
      }catch(e){if(!active(n))return;error=errorText(e);toast(error)}
      busy=false;draw();
    }
    async function change(action,events){
      const s=selected;
      if(!s||busy||loading)return;
      if(action==="delete"&&!confirm(t("删除这组订阅和它的已读记录？不会影响收藏。","Delete this search and its receipts? Saved posts are unaffected.")))return;
      if(action==="pause"&&!s.paused&&!confirm(t("暂停会清空当前未读，恢复时只接收之后的新匹配。确认暂停？","Pausing clears current alerts. Only new matches after resuming will appear. Pause?")))return;
      const n=++seq;busy=true;error=notice="";draw();
      try{
        const revision=s.revision;
        const r=action==="read"?await api(base+"/read",{method:"POST",body:{id:s.id,revision,events}}):
          await api(base+"/"+s.id,{method:action==="delete"?"DELETE":"PUT",body:action==="delete"?{revision}:{paused:!s.paused,revision}});
        if(!active(n))return;
        notice=action==="read"?t("已标记 "+r.updated+" 条。","Marked "+r.updated+" read."):
          action==="delete"?t("订阅已删除。","Search deleted."):s.paused?t("订阅已恢复。","Resumed."):t("订阅已暂停。","Paused.");
      }catch(e){if(!active(n))return;notice=errorText(e)}
      busy=false;await load(s.id);
    }
    root.onclick=e=>{
      const b=e.target.closest("button");
      if(!b||busy||loading)return;
      notice="";
      if(b.hasAttribute("data-search-discover"))return explore({});
      if(b.dataset.searchPreset)return explore({reveal:b.dataset.searchPreset});
      if(b.dataset.searchId)return load(b.dataset.searchId,null,true);
      if(b.hasAttribute("data-search-reload")||b.hasAttribute("data-search-first"))return load(selected?.id);
      if(b.hasAttribute("data-search-next"))return load(selected.id,cursor,true);
      if(b.hasAttribute("data-search-open"))return explore(selected.filters);
      if(b.hasAttribute("data-search-pause"))return change("pause");
      if(b.hasAttribute("data-search-delete"))return change("delete");
      if(b.hasAttribute("data-search-read-page"))return change("read",items.map(i=>i.event));
      const item=items.find(r=>r.event===b.closest("[data-search-event]")?.dataset.searchEvent);
      if(!item)return;
      if(b.hasAttribute("data-search-read"))return change("read",[item.event]);
      if(b.hasAttribute("data-search-save"))return savePost(item);
      if(b.hasAttribute("data-search-compare")){addComparePost(item.postId);syncCompareNavigation();draw()}
    };
    root.refreshSearch=()=>{if(!busy&&!loading)load(selected?.id)};
    load(history.state?.resume==="subscriptions"?"":preferred);
  }
  window.addEventListener("focus",()=>{
    if(document.querySelector("[data-search-inbox]"))document.querySelector("[data-search-inbox]").refreshSearch?.();
    else if(document.querySelector("#home-pick"))void refresh();
  });
  window.ValueSearches={render,offer,refresh,invalidate};
})();
