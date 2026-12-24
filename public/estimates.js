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
    const list = root.querySelector(".estimate-list");
    const message = root.querySelector("[data-estimate-message]");
    const buttons = [...root.querySelectorAll("[data-estimate-filter]")];
    const bulk = root.querySelector("[data-estimate-bulk]");
    const more = root.querySelector("[data-estimate-more]");
    const retry = root.querySelector("[data-estimate-retry]");
    const refresh = root.querySelector("[data-estimate-refresh]");
    const active = () => currentPage === "estimates" && root.isConnected;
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
      if (control.hasAttribute("data-estimate-next")) {
        const params = new URLSearchParams({ reveal: "eligible", sort: "near-reveal", lang: uiLocale });
        history.pushState(null, "", "/?" + params + "#discover");
        routeFromHash();
        window.scrollTo({ top: 0 });
      } else if (control.dataset.estimateOpen) {
        event.preventDefault();
        void openPost(control.dataset.estimateOpen);
      } else if (control.dataset.estimateFilter && !writing) {
        state = control.dataset.estimateFilter;
        void load(false, true);
      } else if (control.dataset.estimateRead) {
        void markRead([control.dataset.estimateRead]);
      } else if (control === bulk) void markRead(unreadIds());
      else if (control === more) void load(true);
      else if (control === refresh) void load();
    });
    void load();
  }

  return { render, refreshBadge };
})();
