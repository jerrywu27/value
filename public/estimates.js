"use strict";

// Keep private amounts in this view's closure. Never put them into the public
// post cache, browser storage, URLs, analytics exports or sharing payloads.
window.ValueEstimates = (() => {
  const t = (zh, en) => uiLocale === "en" ? en : zh;
  const path = "/api/me/estimates";
  let badgeVersion = 0;
  let lastCheck = 0;

  function updateBadge(summary) {
    ++badgeVersion;
    lastCheck = Date.now();
    const {unread, almost, waiting, total} = summary;
    window.dispatchEvent(new CustomEvent("estimate-counts", {detail:{unread, almost, waiting, total}}));
    const count = Number(summary.unread);
    const badge = document.querySelector("#estimate-unread");
    badge.hidden = !(count > 0);
    badge.textContent = count > 99 ? "99+" : String(count);
    badge.setAttribute("aria-label", t(count + " 条未读估价结果", count + " unread results"));
  }

  async function refreshBadge(force = false) {
    if (!force && Date.now() - lastCheck < 60000) return;
    const version = ++badgeVersion;
    lastCheck = Date.now();
    try {
      const summary = await api(path + "/summary");
      if (version === badgeVersion) updateBadge(summary);
    } catch { /* Leave the last successful count visible. */ }
  }

  function cardMarkup(item) {
    const id = esc(item.id);
    const ready = item.revealed === true && Number.isSafeInteger(item.votes) && item.votes >= MIN_REVEAL_VOTES;
    const comparable = ready && Number.isFinite(item.median) && item.median > 0 && Number.isFinite(item.difference);
    const unread = ready && item.unread;
    const remaining = Math.max(0, MIN_REVEAL_VOTES - item.votes);
    const currency = item.currency;
    const format = value => esc(money(value, currency));
    const when = new Date(item.estimatedAt.replace(" ", "T") + "Z");
    const date = Number.isFinite(when.getTime()) ? when.toLocaleDateString(uiLocale, {
      year: "numeric", month: "short", day: "numeric"
    }) : "";
    const delta = item.difference;
    const comparison = !comparable ? "" : delta === 0 ? t("与中位数相同", "At the median")
      : delta > 0 ? t("高于中位数 ", "Above median by ") + format(delta)
      : t("低于中位数 ", "Below median by ") + format(-delta);
    const status = ready ? (unread ? t("未读结果", "Unread") : t("已揭晓", "Revealed"))
      : t("还差 " + remaining + " 份揭晓", remaining + " more to reveal");
    return `<article class="estimate-row" data-estimate="${id}">
      <div class="estimate-meta">
        <span class="muted">${esc(date)} · ${esc(currency)} · ${Number(item.votes)} ${t("份报价", "bids")}</span>
        <span class="estimate-state${unread ? " fresh" : ""}">${status}</span>
      </div>
      <h2><a href="#item=${encodeURIComponent(item.id)}" data-estimate-open="${id}">${esc(item.title)}</a></h2>
      <div class="estimate-prices">
        <div>${t("我的报价", "My estimate")}<strong data-my-price>${format(item.myEstimate)}</strong></div>
        <div>${t("群体中位数", "Crowd median")}<strong data-crowd-price>${comparable ? format(item.median) : "—"}</strong></div>
      </div>
      ${ready ? `<p class="estimate-gap">${comparison || t("统计暂不可用", "Statistics unavailable")}</p>`
        : `<div class="estimate-progress"><progress value="${Number(item.votes)}" max="${MIN_REVEAL_VOTES}" aria-label="${t("揭晓进度", "Reveal progress")}"></progress>${Number(item.votes)} / ${MIN_REVEAL_VOTES}</div>`}
      <div class="actions">
        <button type="button" class="secondary" data-estimate-open="${id}">${t("查看详情 ↗", "View post")}</button>
        ${!ready ? `<button type="button" data-copy-creator-share="${id}">${t("复制邀请链接", "Copy invite link")}</button>` : ""}
        ${unread ? `<button type="button" data-estimate-read="${id}">${t("标为已读", "Mark as read")}</button>` : ""}
      </div>
    </article>`;
  }

  function reviewMarkup({summary, categories, limit}) {
    if (!summary.total) return t("有已揭晓的估价后，就能在这里复盘。", "Come back when a result is available.");
    const groups = [
      ["lower", t("偏低", "Lower")],
      ["close", t("接近", "Close")],
      ["higher", t("偏高", "Higher")]
    ];
    const breakdown = counts => `<div class="review-strip" aria-hidden="true">${groups.map(([key]) =>
      counts[key] ? `<i class="${key}" style="flex:${Number(counts[key])}"></i>` : "").join("")}</div>
      <div class="review-key">${groups.map(([key,label]) =>
        `<span><i class="${key}"></i>${label} <b>${Number(counts[key])}</b></span>`).join("")}</div>`;
    return `<div class="review-heading">
        <strong>${t("最近参与的 " + summary.total + " 件已揭晓内容", "Your last " + summary.total + " estimates with results")}</strong>
        <button type="button" class="secondary" data-estimate-filter="revealed">${t("逐条查看", "View results")} ↓</button>
      </div>${breakdown(summary)}
      <p class="muted">${t("差额在群体中位数的 ±10% 以内算接近。每件按原币种单独比较，最多统计最近 " + limit + " 件。中位数含你的报价，不能用来判定对错。",
        "Close means within ±10% of the median. Each post uses its own currency, up to " + limit + " results. The median includes your estimate and does not measure accuracy.")}</p>
      <div class="review-categories">${categories.map(row => `<section>
        <div class="review-heading"><strong>${esc(t(row.category, APP_EN.get(row.category) || row.category))} · ${Number(row.total)}</strong>
          <button type="button" class="secondary" data-estimate-category="${esc(row.category)}">${t("同类待估", "Try similar")} ↗</button>
        </div>${breakdown(row)}</section>`).join("")}</div>`;
  }

  function render(initialState = "all") {
    const filters = {
      all: t("全部", "All"), unread: t("未读结果", "Unread"), waiting: t("待揭晓", "Waiting"),
      almost: t("只差一份", "One away"), revealed: t("已揭晓", "Revealed")
    };
    let state = Object.hasOwn(filters, initialState) ? initialState : "all";
    let items = [], cursor = null, version = 0, loading = false, writing = false;
    app.innerHTML = `<section class="estimate-page">
      <div class="estimate-heading">
        <div><h1>${t("我的估价", "My estimates")}</h1>
          <p class="muted">${t("记录与此浏览器绑定，清除 Cookie 后无法用创作者恢复码找回。仅显示公开中的内容。",
          "Only active posts are listed. Clearing cookies removes access. Creator codes cannot restore estimates.")}</p>
        </div>
        <button type="button" data-estimate-next>${t("去帮人揭晓 ↗", "Help reveal a price")}</button>
      </div>
      <details class="blind-notebook" data-private-notes>
        <summary>${t("我的盲估判断手记","My blind reasoning notebook")}</summary>
        <p>${t("只对比原始区间与至少五份其他报价的中位数，不含你自己。其他报价可能在揭晓后提交。群体不是真值，这不是正确率、成交价或评分。资料变化后停止对照。清除报价 Cookie 或使用另一浏览器将无法查看。","Compares your original range against at least five other estimates, excluding yours. Some may have been submitted after reveal. Consensus is not truth, a sale price or a score. Changes to the post stop comparison. A different browser or cleared voter cookie cannot access these notes.")}</p>
        <p role="status" data-note-status></p><div data-note-list></div>
      </details>
      <details class="factor-card" data-my-factor-contributions>
        <summary>${t("管理我自愿分享的价值线索","Manage my voluntary value-clue contributions")}</summary>
        <p class="muted">${t("可撤回自己的线索贡献，即使原帖已隐藏。真实报价和私密手记不会删除。","Withdraw your own clue contributions, even for unavailable posts. Real estimates and private notes remain.")}</p><div data-my-factor-list></div>
      </details>
      <details class="estimate-review" hidden>
        <summary>${t("估价复盘 · 我与群体的判断差多少？", "My estimates compared with the crowd")}</summary>
        <div data-review-body aria-live="polite"></div>
      </details>
      <div class="estimate-filters" role="group" aria-label="${t("按揭晓进度筛选", "Filter by reveal status")}">
        ${Object.entries(filters).map(([key, label]) => `<button class="secondary" type="button" data-estimate-filter="${key}">${label}<strong>—</strong></button>`).join("")}
      </div>
      <div class="estimate-toolbar">
        <span class="muted" role="status" data-estimate-message></span>
        <div class="actions">
          <button type="button" class="secondary" data-estimate-bulk hidden></button>
          <button type="button" class="secondary" data-estimate-refresh>${t("刷新", "Refresh")}</button>
        </div>
      </div>
      <div class="estimate-list"></div>
      <div class="estimate-bottom">
        <button type="button" class="secondary" data-estimate-retry hidden>${t("重试", "Retry")}</button>
        <button type="button" class="secondary" data-estimate-more hidden>${t("加载更多", "Load more")}</button>
      </div>
      <p class="muted">${t("中位数包含你的报价，会随新报价变化。差额只用于比较，不代表成交价或估价准确率。",
        "The median includes your estimate and changes with new bids. The difference is not a sale price or an accuracy score.")}</p>
    </section>`;
    const root = app.querySelector(".estimate-page");
    noteVault(root.querySelector("[data-private-notes]"));
    const factorDetails=root.querySelector("[data-my-factor-contributions]");
    factorDetails.ontoggle=async()=>{if(!factorDetails.open)return;const slot=factorDetails.querySelector("[data-my-factor-list]");
      try{await ensureRouteAsset("factors");if(slot.isConnected&&factorDetails.open)window.ValueFactors.personal(slot,uiLocale==="en");}
      catch{if(slot.isConnected)slot.textContent=t("暂时不可用，关闭后重试。","Unavailable. Close and reopen to retry.");}
    };
    const list = root.querySelector(".estimate-list");
    const message = root.querySelector("[data-estimate-message]");
    const buttons = [...root.querySelectorAll("[data-estimate-filter]")];
    const bulk = root.querySelector("[data-estimate-bulk]");
    const more = root.querySelector("[data-estimate-more]");
    const retry = root.querySelector("[data-estimate-retry]");
    const refresh = root.querySelector("[data-estimate-refresh]");
    const active = () => currentPage === "estimates" && root.isConnected;
    const review = root.querySelector(".estimate-review");
    const reviewBody = root.querySelector("[data-review-body]");
    let reviewVersion = 0;
    async function loadReview() {
      const request = ++reviewVersion;
      if (!review.open || review.hidden) return;
      reviewBody.textContent = t("正在汇总…", "Loading…");
      try {
        const data = await api(path + "/review");
        if (active() && request === reviewVersion) reviewBody.innerHTML = reviewMarkup(data);
      } catch {
        if (active() && request === reviewVersion) reviewBody.innerHTML =
          `<button type="button" class="secondary" data-review-retry>${t("暂时无法读取，点此重试", "Could not load. Retry")}</button>`;
      }
    }
    review.addEventListener("toggle", loadReview);
    const unreadIds = () => items.filter(item => item.unread && item.votes >= MIN_REVEAL_VOTES).slice(0, 50).map(item => item.id);
    function controls() {
      list.setAttribute("aria-busy", String(loading || writing));
      root.dataset.state = state;
      for (const button of buttons) {
        button.setAttribute("aria-pressed", String(button.dataset.estimateFilter === state));
        button.disabled = writing;
      }
      const n = unreadIds().length;
      bulk.hidden = n < 2;
      bulk.textContent = t("标记前 " + n + " 条未读为已读", "Mark first " + n + " unread as read");
      more.hidden = !cursor || !retry.hidden;
      for (const button of [more, refresh, bulk, ...root.querySelectorAll("[data-estimate-read]")]) {
        button.disabled = loading || writing;
      }
    }
    function draw(summary) {
      updateBadge(summary);
      review.hidden = !summary.revealed;
      if (review.hidden) {
        review.open = false;
        reviewBody.replaceChildren();
      }
      for (const button of buttons) {
        const key = button.dataset.estimateFilter;
        button.querySelector("strong").textContent = String(summary[key === "all" ? "total" : key]);
      }
      list.innerHTML = items.length ? items.map(cardMarkup).join("") :
        `<div class="space-empty">${summary.total
          ? t("这个筛选条件下还没有记录。", "No results for this filter.")
          : t("还没有可查看的估价。选一件感兴趣的内容，留下你的第一份判断。", "No estimates to show. Find a post and make your first estimate.")}
          <div><button type="button" class="secondary" ${summary.total ? 'data-estimate-filter="all"' : "data-estimate-next"}>
            ${summary.total ? t("查看全部", "Show all") : t("去估价", "Find a post")} ↗</button></div></div>`;
      message.textContent = t("已加载 " + items.length + " 条，按估价时间倒序", items.length + " loaded · Newest estimates first");
    }

    async function load(append = false, reset = false) {
      if (writing || (append && (!cursor || loading))) return;
      const request = ++version;
      loading = true;
      if (reset) { items = []; cursor = null; list.replaceChildren(); }
      retry.hidden = true;
      message.textContent = t("正在读取估价…", "Loading estimates…");
      controls();
      const query = new URLSearchParams({ state });
      if (append) query.set("before", cursor);
      try {
        const page = await api(path + "?" + query);
        if (!active() || request !== version) return;
        const known = new Set(append ? items.map(item => item.id) : []);
        items = (append ? items : []).concat(page.items.filter(item => !known.has(item.id)));
        cursor = page.nextCursor;
        draw(page.summary);
      } catch {
        if (!active() || request !== version) return;
        message.textContent = t("读取失败，请重试。", "Could not load estimates. Try again.");
        retry.hidden = false;
        retry.onclick = () => load(append);
      } finally {
        if (active() && request === version) { loading = false; controls(); }
      }
    }
    async function markRead(ids) {
      if (loading || writing || !ids.length) return;
      writing = true;
      controls();
      try {
        const result = await api(path + "/read", { method: "POST", body: { ids } });
        if (!active()) {
          if (currentPage === "estimates") app.querySelector("[data-estimate-refresh]")?.click();
          void refreshBadge(true);
          return;
        }
        // A post might have been taken down, or read in another tab.
        if (result.updated !== ids.length) {
          writing = false;
          await load(false, true);
          return;
        }
        const read = new Set(ids);
        items = items.filter(item => state !== "unread" || !read.has(item.id))
          .map(item => read.has(item.id) ? { ...item, unread: false } : item);
        draw(result.summary);
        if (!items.length && cursor) {
          writing = false;
          await load(true);
        }
      } catch {
        if (active()) message.textContent = t("标记失败，请重试。", "Could not mark as read. Try again.");
      } finally {
        if (active()) { writing = false; controls(); }
      }
    }
    root.addEventListener("click", event => {
      const control = event.target.closest("button, a");
      if (!control) return;
      if (control.hasAttribute("data-review-retry")) return void loadReview();
      if (control.hasAttribute("data-estimate-next") || control.dataset.estimateCategory) {
        const params = new URLSearchParams({ reveal: "eligible", sort: "near-reveal", lang: uiLocale });
        if (control.dataset.estimateCategory) params.set("cat", control.dataset.estimateCategory);
        history.pushState(null, "", "/?" + params + "#discover");
        routeFromHash();
        window.scrollTo({ top: 0 });
      } else if (control.dataset.estimateOpen) {
        event.preventDefault();
        void openPost(control.dataset.estimateOpen);
      } else if (control.dataset.estimateFilter && !writing) {
        state = control.dataset.estimateFilter;
        if (review.contains(control)) {
          review.open = false;
          buttons.find(button => button.dataset.estimateFilter === state)?.focus();
        }
        void load(false, true);
      } else if (control.dataset.estimateRead) {
        void markRead([control.dataset.estimateRead]);
      } else if (control === bulk) void markRead(unreadIds());
      else if (control === more) void load(true);
      else if (control === refresh) { void load(); void loadReview(); }
    });
    void load();
  }

  const noteBases={spec:["型号与规格","Model and specification"],condition:["成色与磨损","Condition and wear"],comparables:["了解的可比对象","Familiar comparable items"],delivery:["工作量与交付","Effort and delivery"],limits:["缺失信息与限制","Missing details or limitations"]};
  const noteLabel=k=>Object.hasOwn(noteBases,k)?t(...noteBases[k]):"";
  function noteFields(post){
    if(!Number.isSafeInteger(post.noteContext)||post.noteContext<0)return "";
    return `<details class="blind-notebook" data-blind-form data-version="${post.noteContext}">
      <summary>${t("写下我的盲估判断（可选，仅自己可见）","Record my blind reasoning (optional, only for me)")}</summary>
      <p>${t("先写下原本的理由和区间，即使猜错也不必迎合他人。手记与报价一起提交，事后不能补写或更改；可以单独删除。","Record your starting point before seeing the result. The note is sealed with the estimate, cannot be added or edited later, and can be deleted separately.")}</p>
      <label><input type="checkbox" data-note-enable> ${t("随本次报价封存手记","Seal a note with this estimate")}</label>
      <fieldset data-note-fields disabled style="min-width:0">
       <legend>${t("我的判断","My reasoning")}</legend>
       <label>${t("最主要的依据","Main consideration")}<select data-note-basis><option value="">${t("请选择","Choose one")}</option>${Object.keys(noteBases).map(k=>'<option value="'+k+'">'+esc(noteLabel(k))+'</option>').join("")}</select></label>
       <label>${t("我认为合理的最低价","My lower bound")} · ${esc(post.currency)}<input data-note-low inputmode="decimal" maxlength="14" autocomplete="off"></label>
       <label>${t("我认为合理的最高价","My upper bound")} · ${esc(post.currency)}<input data-note-high inputmode="decimal" maxlength="14" autocomplete="off"></label>
      </fieldset>
      <p class="muted">${t("区间需包含你的报价。之后可到「我的估价」复盘，创作者和其他访客看不到。","The range must contain your estimate. Revisit it in My estimates; creators and other visitors cannot see it.")}</p></details>`;
  }
  function readNote(form,amount,currency){
    const root=form.querySelector("[data-blind-form]");
    if(!root?.querySelector("[data-note-enable]")?.checked)return undefined;
    const basis=root.querySelector("[data-note-basis]").value,low=root.querySelector("[data-note-low]").value.trim(),high=root.querySelector("[data-note-high]").value.trim();
    if(!Object.hasOwn(noteBases,basis)||!validMoneyInput(low,currency)||!validMoneyInput(high,currency)||Number(low)>Number(amount)||Number(high)<Number(amount))throw Error(t("请选择依据，区间需包含你的报价，金额格式须符合币种。","Choose a basis and a valid currency range containing your estimate."));
    return {basis,low,high,version:Number(root.dataset.version)};
  }
  function bindNoteForm(form){
    const box=form?.querySelector("[data-note-enable]");if(!box)return;
    box.onchange=()=>{form.querySelector("[data-note-fields]").disabled=!box.checked};
  }
  function noteVault(root){
    if(!root)return;
    let page=0,sequence=0;
    const body=root.querySelector("[data-note-list]"),status=root.querySelector("[data-note-status]");
    const states={
      waiting:["等待至少五份其他报价；不显示对照。","Waiting for at least five other estimates. No comparison yet."],
      changed:["原帖资料、图片或公开状态已变，不再做对照。","The post, images or availability changed. Comparison discontinued."],
      below:["其他报价的中位数低于我的区间。","The other estimates’ median is below my range."],
      above:["其他报价的中位数高于我的区间。","The other estimates’ median is above my range."],
      inside:["其他报价的中位数落在我的区间内。","The other estimates’ median is within my range."],
      unavailable:["原帖不再公开，内容已遮蔽。","The post is unavailable; its details are hidden."]};
    async function load(){
      const seq=++sequence;body.replaceChildren();status.textContent=t("正在读取我的手记…","Loading my notes…");
      try{
        const data=await api("/api/me/estimates/notes?page="+page);
        if(seq!==sequence||!root.isConnected||!root.open)return;
        if(!data.items.length&&page){page--;return load();}
        status.textContent=data.items.length?t("第 "+(page+1)+" 页","Page "+(page+1)):t("还没有手记。只有在揭晓前随报价主动封存的手记才会出现在这里。","No notes. Only notes deliberately sealed with a pre-reveal estimate appear here.");
        body.innerHTML=data.items.map(n=>{
          const hidden=n.relation==="unavailable",scale=n.currency==="JPY"?1:100;
          return '<article class="panel" data-private-note><strong data-evidence-user>'+esc(hidden?t("不可用的原帖","Unavailable post"):n.title)+'</strong>'+
            (hidden?'':'<p>'+esc(noteLabel(n.basis))+' · '+esc(n.createdAt.slice(0,10))+' UTC</p><p>'+t("我的报价：","My estimate: ")+esc(money(n.amountMinor/scale,n.currency))+' · '+t("原始区间：","Original range: ")+esc(money(n.lowMinor/scale,n.currency))+' – '+esc(money(n.highMinor/scale,n.currency))+'</p>')+
            '<p data-note-relation>'+esc(t(...states[n.relation]))+'</p><button type="button" class="secondary" data-remove-note="'+esc(n.id)+'">'+t("删除手记","Delete note")+'</button></article>';
        }).join("")+'<div class="actions">'+(page?'<button type="button" data-note-prev>'+t("上一页","Previous")+'</button>':'')+(data.more?'<button type="button" data-note-next>'+t("下一页","Next")+'</button>':'')+'</div>';
      }catch{if(seq===sequence&&root.open){status.textContent=t("未能读取手记。","Could not load notes.");body.innerHTML='<button type="button" data-note-retry>'+t("重试","Retry")+'</button>';}}
    }
    root.addEventListener("toggle",()=>{if(root.open)void load();else{sequence++;body.replaceChildren();status.textContent=""}});
    body.onclick=async e=>{
      const b=e.target.closest("button");if(!b)return;
      if(b.hasAttribute("data-note-next")){page++;return load()}
      if(b.hasAttribute("data-note-prev")){page=Math.max(0,page-1);return load()}
      if(b.hasAttribute("data-note-retry"))return load();
      if(b.dataset.removeNote&&confirm(t("只删除这篇手记？原报价仍保留，手记不能恢复。","Delete only this note? The estimate remains; the note cannot be restored."))){
        b.disabled=true;
        try{await api("/api/me/estimates/notes/remove",{method:"POST",body:{id:b.dataset.removeNote}});if(root.isConnected&&root.open)await load();}
        catch{status.textContent=t("删除失败，请重试。","Could not delete. Retry.");b.disabled=false;}
      }
    };
  }

  window.addEventListener?.("pagehide",()=>{
    for(const f of document.querySelectorAll("[data-blind-form]")){
      f.open=false;
      for(const input of f.querySelectorAll("input,select")){if(input.type==="checkbox")input.checked=false;else input.value="";}
      const fields=f.querySelector("fieldset");if(fields)fields.disabled=true;
    }
    for(const vault of document.querySelectorAll("[data-private-notes]")){
      vault.open=false;vault.querySelector("[data-note-list]")?.replaceChildren();
    }
  });
  return { render, refreshBadge, noteFields, readNote, bindNoteForm };
})();
