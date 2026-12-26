"use strict";

// Keep the list in this view. Only counts are shared with the rest of the UI.
window.ValueDiscussions = (() => {
  const path = "/api/me/discussions";
  const t = (zh, en) => uiLocale === "en" ? en : zh;
  let checked = 0, badgeRequest = 0;
  let sync;
  function initSync() {
    if (sync || !window.BroadcastChannel) return;
    try {
      sync = new BroadcastChannel("value-discussion-updates");
      sync.onmessage = () => {
        if (catalogOnly) return;
        void refresh(true);
        const panel = document.querySelector("[data-discussion-changed]");
        if (panel) panel.hidden = false;
      };
    } catch { /* Private browsing may disallow cross-tab updates. */ }
  }

  function counts(summary) {
    if (!Number.isSafeInteger(summary?.unread)) return;
    ++badgeRequest;
    checked = Date.now();
    const badge = document.getElementById("discussion-unread");
    const n = summary.unread;
    badge.hidden = n === 0;
    badge.textContent = n > 99 ? "99+" : String(n);
    badge.setAttribute("aria-label", t(n + " 条未读回复", n + " unread replies"));
    window.dispatchEvent(new CustomEvent("discussion-counts", {detail:n}));
  }

  async function refresh(force = false) {
    initSync();
    if (!force && Date.now() - checked < 45000) return;
    const ticket = ++badgeRequest;
    checked = Date.now();
    try {
      const data = await api(path + "/summary");
      if (ticket === badgeRequest) counts(data);
    } catch { /* Opening the inbox always retries with the full list. */ }
  }

  function changed() {
    sync?.postMessage("refresh");
    void refresh(true);
  }

  function card(item, index) {
    const creator = item.kind === "creator";
    const mine = item.kind === "mine";
    const label = creator ? t("创作者回复", "Creator reply") : mine ? t("我的留言", "My comment") : t("社区回复", "Guest reply");
    const link = "#item=" + encodeURIComponent(item.postId) + "&comment=" + encodeURIComponent(item.id);
    const stamp = new Date(item.at.replace(" ", "T") + "Z");
    const at = stamp.toLocaleString(uiLocale, {dateStyle:"medium",timeStyle:"short"});
    return `<article class="discussion-entry" data-kind="${item.kind}" data-unread="${item.unread}">
      <div class="discussion-line">
        <span><b>${label}</b>${creator && item.creatorName ? " · " + esc(item.creatorName) : ""}
        ${creator && item.version > 1 ? t(" · 已编辑"," · Edited") : ""}</span>
        <time class="muted" datetime="${stamp.toISOString()}">${esc(at)}</time>
      </div>
      <h2><a href="${link}">${esc(item.title)}</a></h2>
      ${item.original ? `<blockquote><span>${mine ? t("原评论", "Original comment") : t("我的留言", "My comment")}</span>${esc(item.original)}</blockquote>` : ""}
      <p>${esc(item.message)}</p>
      <div class="discussion-line">
        <div class="discussion-links">
          <a href="${link}">${t("查看原文", "View thread")} ↗</a>
          <a href="${link}&respond=1" data-continue>${t("继续讨论", "Continue")} ↗</a>
        </div>
        ${mine ? `<span class="muted">${t("有帮助", "Helpful")} · ${item.helpful}</span>` :
          item.unread ? `<button class="secondary" type="button" data-discussion-read="${index}">${t("标为已读", "Mark read")}</button>` :
          `<span class="muted">${t("已读","Read")}</span>`}
      </div>
    </article>`;
  }

  function render() {
    initSync();
    const filters = [
      ["replies", t("全部回复","Replies")], ["unread", t("未读","Unread")],
      ["creator", t("创作者","Creators")], ["guest", t("社区","Guests")], ["mine", t("我发的","Mine")]
    ];
    const previous = history.state?.discussion;
    let state = filters.some(([key]) => key === previous) ? previous : "replies";
    let stack = [null], next = null, items = [], request = 0, saving = false;
    app.innerHTML = `<section class="discussion-page">
      <div class="discussion-line">
        <div><div class="eyebrow">COMMUNITY</div><h1>${t("我的讨论","My discussions")}</h1></div>
        <button type="button" class="secondary" data-discussion-refresh>${t("刷新","Refresh")}</button>
      </div>
      <p class="muted">${t("这里只汇总本浏览器参与的公开讨论。清除 Cookie 后，创作者恢复码无法找回这些记录。","Public conversations from this browser. Clearing cookies removes access, even with a creator recovery code.")}</p>
      <div class="discussion-tabs" role="group" aria-label="${t("筛选讨论","Filter discussions")}">
        ${filters.map(([key,label])=>`<button type="button" data-discussion-filter="${key}">${label}<strong>—</strong></button>`).join("")}
      </div>
      <button class="secondary" type="button" data-discussion-changed hidden>${t("其他页面有更新，点击刷新","Updated in another tab · Refresh")}</button>
      <div class="discussion-line">
        <span class="muted" role="status" aria-live="polite"></span>
        <button type="button" class="secondary" data-discussion-bulk hidden></button>
      </div>
      <div data-discussion-list></div>
      <div class="discussion-line">
        <button type="button" class="secondary" data-discussion-prev hidden>${t("上一页","Previous")}</button>
        <button type="button" data-discussion-next hidden>${t("下一页","Next")}</button>
      </div>
    </section>`;
    const root = app.querySelector(".discussion-page");
    const active = () => root.isConnected && currentPage === "discussions";
    const find = selector => root.querySelector(selector);
    const bulk = find("[data-discussion-bulk]");
    const list = find("[data-discussion-list]");
    const info = find("[role=status]");
    const tabs = root.querySelectorAll("[data-discussion-filter]");
    const unread = () => items.filter(i => i.unread);
    const empty = () => {
      if (stack.length > 1) return t("本页已没有可见记录，请返回上一页。","No visible entries left on this page.");
      if (state === "unread") return t("未读回复已全部处理。","You’re caught up.");
      if (state === "mine") return t("在内容下留言后，可以从这里回到原讨论。","Your published comments will appear here.");
      if (state === "creator") return t("创作者对你留言的公开回应会出现在这里。","Responses from creators will appear here.");
      if (state === "guest") return t("其他访客直接回复你的主评论后，会显示在这里。","Other visitors’ direct replies to your comments will appear here.");
      return t("暂时没有收到回复。去逛逛，分享你的估价依据。","No replies yet. Explore a post and share what shaped your estimate.");
    };

    async function load() {
      const token = ++request;
      const query = new URLSearchParams({state});
      if (stack.at(-1)) query.set("before", stack.at(-1));
      history.replaceState({...history.state,discussion:state}, "", location.href);
      for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.discussionFilter === state));
      items = [];
      next = null;
      list.innerHTML = "";
      list.setAttribute("aria-busy","true");
      info.textContent = t("正在加载…","Loading…");
      bulk.hidden = find("[data-discussion-prev]").hidden = find("[data-discussion-next]").hidden = true;
      find("[data-discussion-changed]").hidden = true;
      try {
        const data = await api(path + "?" + query);
        if (!active() || token !== request) return;
        items = data.items;
        next = data.nextCursor;
        counts(data.summary);
        for (const tab of tabs) tab.querySelector("strong").textContent = data.summary[tab.dataset.discussionFilter];
        info.textContent = t("第 " + stack.length + " 页 · 共 " + data.summary[state] + " 条", "Page " + stack.length + " · " + data.summary[state] + " total");
        bulk.hidden = !unread().length;
        bulk.textContent = t("本页 " + unread().length + " 条标为已读", "Mark " + unread().length + " read on this page");
        find("[data-discussion-prev]").hidden = stack.length === 1;
        find("[data-discussion-next]").hidden = !next;
        list.innerHTML = items.length ? items.map(card).join("") :
          `<div class="space-empty"><p>${empty()}</p>
            ${state !== "replies" && data.summary.replies ? `<button type="button" data-all-replies>${t("查看全部回复","All replies")}</button>` :
            `<button type="button" data-go="discover">${t("去逛逛","Explore")} ↗</button>`}</div>`;
      } catch {
        if (!active() || token !== request) return;
        info.textContent = t("讨论暂时无法加载。","Couldn’t load discussions.");
        list.innerHTML = `<button type="button" data-retry-discussions>${t("重试","Retry")}</button>`;
      } finally {
        if (active() && token === request) list.removeAttribute("aria-busy");
      }
    }

    async function mark(rows) {
      if (saving || !rows.length) return;
      saving = true;
      const buttons = root.querySelectorAll("button");
      for (const b of buttons) b.disabled = true;
      info.textContent = t("正在保存…","Saving…");
      try {
        const body = {items:rows.map(({id,kind,version}) => ({id,kind,version}))};
        const result = await api(path + "/read", {method:"POST",body});
        sync?.postMessage("refresh");
        if (!active()) return void refresh(true);
        counts(result.summary);
        if (state === "unread" && rows.length === items.length) stack = [null];
        if (result.updated < rows.length) toast(t("部分回复已变化，已重新核对。","Some replies changed. List refreshed."));
        await load();
      } catch {
        if (active()) info.textContent = t("未能确认已读状态，请重试。","Couldn’t confirm read status. Please retry.");
      } finally {
        saving = false;
        for (const b of buttons) b.disabled = false;
      }
    }

    root.onclick = e => {
      const b = e.target.closest("button");
      if (!b || saving) return;
      if (b.hasAttribute("data-discussion-read")) return void mark([items[Number(b.dataset.discussionRead)]]);
      if (b === bulk) return void mark(unread());
      if (b.matches("[data-discussion-filter],[data-all-replies]")) {
        state = b.dataset.discussionFilter || "replies";
        stack = [null];
      } else if (b.hasAttribute("data-discussion-next") && next) stack.push(next);
      else if (b.hasAttribute("data-discussion-prev") && stack.length > 1) stack.pop();
      else if (b.matches("[data-discussion-refresh],[data-discussion-changed]")) stack = [null];
      else if (!b.hasAttribute("data-retry-discussions")) return;
      void load();
      if (b.matches("[data-discussion-next],[data-discussion-prev]")) find(".discussion-tabs").scrollIntoView({block:"start"});
    };
    void load();
  }
  return {render,refresh,changed};
})();
