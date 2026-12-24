"use strict";

// Market observations contain public aggregate counts only. The private
// portfolio below lives in its panel, never in a preset or a shared URL.
window.ValueMarket = (() => {
  const t = (zh,en) => uiLocale === "en" ? en : zh;
  const categoryName = key => esc(t(key, APP_EN.get(key) || key));
  const signed = n => n > 0 ? "+" + n : String(n);
  const price = (value,currency) => esc(money(value,currency));
  const day = 86400000;

  function weekAxis(trends) {
    const starts = trends.map(row => Date.parse(row.week + "T00:00:00Z")).filter(Number.isFinite);
    if (!starts.length) return [];
    const first = Math.min(...starts);
    const size = Math.min(54, 1 + Math.round((Math.max(...starts) - first) / (7 * day)));
    return Array.from({length:size}, (_,i) => new Date(first + i * day * 7).toISOString().slice(0,10));
  }

  function movement(rows) {
    const values = rows.map(row => row.median);
    const latest = values.at(-1) ?? null;
    const previous = values.at(-2) ?? null;
    const change = latest !== null && previous !== null && previous > 0 ? (latest - previous) / previous : null;
    const center = values.reduce((sum,value) => sum + value,0) / values.length;
    const spread = values.length >= 3 && center > 0 ? (Math.max(...values) - Math.min(...values)) / center : null;
    const direction = change === null ? "样本不足" : change > 0.05 ? "近期上行" : change < -0.05 ? "近期回落" : "近期平稳";
    const volatility = spread === null ? "样本不足" : spread >= 0.25 ? "区间波动较大" : spread >= 0.1 ? "区间波动中等" : "区间波动较小";
    return {latest, change, spread, direction, volatility};
  }

  function coverageMarkup(data) {
    const groups = data.coverage || [];
    const cards = groups.map(row => {
      const waiting = row.active - row.mature;
      const publicPrice = data.categories.find(item => item.category === row.category)?.median;
      return `<article class="market-tile">
        <div class="market-line"><strong>${categoryName(row.category)}</strong>
          <span class="muted">${row.mature} / ${row.active} ${t("件已揭晓","revealed")}</span></div>
        <div class="market-price">${publicPrice != null ? price(publicPrice,data.currency)
          : t("还差 " + (3-row.mature) + " 件揭晓", (3-row.mature) + " more results needed")}</div>
        <div class="muted">${publicPrice != null ? t("分类参考中位数","Category median") : t("满 3 件才显示参考价","Median available from 3 results")}</div>
        <progress aria-label="${t("已揭晓件数","Revealed posts")}" value="${row.mature}" max="${row.active}"></progress>
        <div class="market-stats">
          <span>${t("待揭晓","Waiting")} <b>${waiting}</b></span>
          <span>${t("只差一份","One away")} <b>${row.oneAway}</b></span>
          <span>${t("零报价","No bids")} <b>${row.noBids}</b></span>
        </div>
        <div class="market-line">
          <button type="button" data-market-visit="${esc(row.category)}" data-pending="${waiting > 0}">
            ${waiting ? t("去帮忙估价","Find open posts") : t("看已揭晓","View results")} ↗</button>
          ${data.category ? "" : `<button class="secondary" type="button" data-market-narrow="${esc(row.category)}">${t("只看这类","Focus")}</button>`}
        </div>
      </article>`;
    }).join("");
    return `<section class="market-coverage">
      <div class="market-line"><h2>${t("分类进度","Category coverage")}</h2>
        <span class="muted">${esc(data.currency)} · ${t("近 " + data.days + " 天",data.days + " days")}</span></div>
      ${groups.length ? `<div class="market-cards">${cards}</div>
        <p class="market-foot">${t("每件收齐 5 份估价后揭晓。待揭晓包含只差一份和零报价的内容，进入估价页后会排除自己发布和已估过的内容。",
        "Results unlock at five estimates. Open posts exclude your own and those you already estimated.")}</p>`
        : `<p>${t("这个范围暂无公开内容。可调整筛选，或邀请大家给你的物品估价。","No public posts in this range. Try another filter or request an estimate.")}</p>`}
      <div class="market-line">
        <button class="secondary" type="button" data-bench-open>${t("对照我的作品","Compare my posts")} ↗</button>
        ${data.category ? `<button type="button" class="secondary" data-market-narrow="">${t("全部分类","All categories")}</button>` : ""}
        ${!groups.length && !data.category ? `<button type="button" data-go="publish">${t("发布内容","Post")}</button>` : ""}
      </div></section>`;
  }

  function priceCheck(data) {
    if (!data.category) return "";
    const row = data.categories.find(item => item.category === data.category);
    const allowed = row?.posts >= 3 && row.median > 0;
    const spread = row?.lower != null && row?.upper != null
      ? `<p class="market-foot">${t("分类中间价格区间（第 25 至 75 百分位）","Category 25th–75th percentile")} · ${price(row.lower,data.currency)} – ${price(row.upper,data.currency)}</p>` : "";
    return `<section class="market-price-test">
      <div class="market-line"><strong>${categoryName(data.category)} · ${t("发布前试算","Compare a price")}</strong>
        <button type="button" class="secondary" data-market-publish>${t("发起同类估价","Post in this category")} ↗</button></div>
      ${allowed ? `${spread}
        <p class="market-foot">${t("只在本页计算，不保存、不提交。比较对象是整个分类的社区估价，包含不同型号、规格和成色。","Local only. This broad category can include different models and conditions.")}</p>
        <form autocomplete="off">
          <label>${t("预期价格","Your price")} · ${esc(data.currency)}
            <input type="text" inputmode="${data.currency === "JPY" ? "numeric" : "decimal"}" maxlength="16" placeholder="${t("输入金额","Enter amount")}" required>
          </label><button type="submit">${t("计算差额","Compare")}</button>
        </form>
        <output aria-live="polite"></output>`
        : `<p class="market-foot">${t("至少需要 3 件已揭晓作品才可试算。你可以先发布，邀请社区独立估价。","At least 3 results are needed for a comparison.")}</p>`}
    </section>`;
  }

  function bindPriceCheck(root,data) {
    const panel = root.querySelector(".market-price-test");
    if (!panel) return;
    panel.querySelector("[data-market-publish]").onclick = () => {
      history.pushState({publishFrom:{category:data.category,currency:data.currency}}, "", "/?lang="+uiLocale+"#publish");
      render("publish");
      window.scrollTo({top:0});
    };
    const form = panel.querySelector("form");
    if (!form) return;
    const input = form.querySelector("input");
    const output = panel.querySelector("output");
    const row = data.categories.find(item => item.category === data.category);
    input.oninput = () => { output.textContent = ""; input.removeAttribute("aria-invalid"); };
    form.onsubmit = event => {
      event.preventDefault();
      if (!validMoneyInput(input.value,data.currency)) {
        output.textContent = data.currency === "JPY" ? t("请输入 1 至 1000 万的整数。","Enter a whole number from 1 to 10,000,000.")
          : t("请输入 0.01 至 1000 万的金额，最多两位小数。","Enter 0.01 to 10,000,000 with up to two decimals.");
        input.setAttribute("aria-invalid","true");
        input.focus();
        return;
      }
      const scale = data.currency === "JPY" ? 1 : 100;
      const median = Math.round(row.median * scale);
      const gap = Math.round(Number(input.value) * scale) - median;
      const ratio = Math.abs(gap) / median * 100;
      const percent = ratio < 0.1 ? "<0.1%" : ratio.toFixed(1)+"%";
      output.textContent = gap === 0 ? t("与分类中位数相同","At the category median") :
        (gap > 0 ? t("高于分类中位数 ","Above the category median by ") : t("低于分类中位数 ","Below the category median by ")) +
        money(Math.abs(gap)/scale,data.currency) + " (" + percent + ")";
    };
  }

  function benchmarkSettings(root) {
    return Object.fromEntries(new FormData(root.querySelector("form")));
  }

  function benchmarkCard(item, days) {
    const amount = value => price(value, item.currency);
    const available = item.gapPercent != null;
    const badge = item.remaining ? t("还差 " + item.remaining + " 份",item.remaining + " more needed")
      : available ? t("已可对照","Comparable") : t("同类样本不足","Limited peers");
    const comparison = item.remaining
      ? `<progress value="${item.votes}" max="5" aria-label="${t("估价进度","Progress")}"></progress>
         <p class="muted">${t("先邀请更多人独立估价，满 5 份后再对照。","Invite estimates. A comparison requires five bids.")}</p>`
      : `<dl>
          <div><dt>${t("作品中位数","Post median")}</dt><dd>${amount(item.median)}</dd></div>
          <div><dt>${t("其他作品","Peer median")} · ${item.peerPosts}</dt><dd>${available ? amount(item.peerMedian) : "—"}</dd></div>
        </dl>
        <p class="muted">${available
          ? t("相对同类参考价 ","Compared with peers ") + '<strong>' + signed(item.gapPercent) + '%</strong>'
          : t("还需要 " + (3-item.peerPosts) + " 件其他作品揭晓。",(3-item.peerPosts) + " more peer results needed.")}</p>`;
    return `<article class="market-tile" data-bench-row>
      <div class="market-line"><span class="muted">${categoryName(item.category)} · ${esc(item.currency)}</span><b>${badge}</b></div>
      <h3><a href="#item=${encodeURIComponent(item.id)}" data-open-post="${esc(item.id)}">${esc(item.title)} ↗</a></h3>
      ${comparison}
      <div class="market-line">
        ${item.remaining ? `<button type="button" data-copy-creator-share="${esc(item.id)}">${t("复制邀请链接","Copy invite")}</button>`
          : `<button type="button" data-open-post="${esc(item.id)}">${t("查看报告","View report")}</button>`}
        <button class="secondary" type="button" data-bench-market="${esc(item.category)}" data-currency="${esc(item.currency)}" data-days="${days}">${t("同类行情","Market")} ↗</button>
      </div></article>`;
  }

  function mountBenchmarks(root, initial) {
    root.innerHTML = `<summary>${t("作品行情对照","Compare my posts")} <span>${t("按分类和币种查看","By category and currency")}</span></summary>
      <p class="market-foot">${t("仅比较所选周期内发布且仍公开的作品。满 5 份估价后，可与同分类、同币种的其他作品对照。至少需要 3 件已揭晓的其他作品，排除你的所有作品。差异反映样本构成，不能当作成交价或调价建议。",
      "Active posts published in this period only. Benchmarks need 3 revealed posts in the same currency and category, excluding all your posts. Differences do not imply sale prices.")}</p>
      <form class="market-filters">
        <select name="days" aria-label="${t("对照周期","Period")}">${[30,90,365].map(n=>`<option value="${n}">${t("近 "+n+" 天",n+" days")}</option>`).join("")}</select>
        <select name="category" aria-label="${t("作品分类","Category")}"><option value="">${t("全部分类","All categories")}</option>
          ${["闲置好物","技能服务","奇怪需求"].map(key=>`<option value="${key}">${categoryName(key)}</option>`).join("")}</select>
        <select name="currency" aria-label="${t("作品币种","Currency")}"><option value="">${t("全部币种","All currencies")}</option>
          ${["CNY","USD","SGD","HKD","EUR","GBP","JPY"].map(key=>`<option>${key}</option>`).join("")}</select>
        <select name="state" aria-label="${t("揭晓状态","Status")}"><option value="all">${t("全部进度","All")}</option>
          <option value="waiting">${t("待揭晓","Waiting")}</option><option value="revealed">${t("已揭晓","Revealed")}</option></select>
        <button type="submit" class="secondary">${t("刷新","Refresh")}</button>
      </form>
      <div data-bench-list aria-live="polite"></div>`;
    const form = root.querySelector("form");
    const list = root.querySelector("[data-bench-list]");
    for (const field of form.querySelectorAll("select")) {
      const value = String(initial?.[field.name] ?? (field.name === "days" ? "90" : field.value));
      if ([...field.options].some(option => option.value === value)) field.value = value;
    }
    let version = 0;
    let offset = Number.isSafeInteger(initial?.offset) ? initial.offset : 0;
    async function load(start) {
      const request = ++version;
      offset = start;
      const filters = benchmarkSettings(root);
      history.replaceState({...history.state, bench:{...filters,offset}}, "");
      list.textContent = t("正在计算作品和同类中位数…","Loading benchmarks…");
      list.setAttribute("aria-busy","true");
      try {
        const result = await api("/api/me/benchmarks?" + new URLSearchParams({...filters,offset}));
        if (request !== version || !root.isConnected) return;
        if (offset && !result.items.length) return load(0);
        const cards = result.items.map(item => benchmarkCard(item,result.days)).join("");
        list.innerHTML = !cards ? `<p class="muted">${t("当前筛选下没有公开作品。试试其他分类或周期。","No active posts match these filters.")}</p>
          <button type="button" data-go="publish">${t("发布内容","New post")}</button>`
          : `<div class="market-line"><span>${offset+1}–${offset+result.items.length} / ${result.total}</span>
            <span class="muted">${t("即将揭晓的作品排在前面","Closest to reveal first")}</span></div>
            <div class="market-cards">${cards}</div>
            <div class="market-line">
            ${offset ? `<button class="secondary" type="button" data-bench-page="${Math.max(0,offset-result.limit)}">${t("上一页","Previous")}</button>` : ""}
            ${result.nextOffset != null ? `<button class="secondary" type="button" data-bench-page="${result.nextOffset}">${t("下一页","Next")}</button>` : ""}
            </div>`;
      } catch (error) {
        if (request !== version || !root.isConnected) return;
        list.innerHTML = `<p>${error.status === 429 ? t("请求频繁，请稍后再试。","Try again later.") : t("对照数据暂不可用。","Benchmarks unavailable.")}</p>
          <button class="secondary" type="button" data-bench-page="${offset}">${t("重试","Retry")}</button>`;
      } finally { if (request === version) list.removeAttribute("aria-busy"); }
    }
    form.onchange = () => load(0);
    form.onsubmit = event => { event.preventDefault(); void load(offset); };
    root.addEventListener("toggle", () => {
      if (root.open) void load(offset);
      else {
        version++;
        list.replaceChildren();
        if (root.isConnected) history.replaceState({...history.state,bench:null},"");
      }
    });
    list.onclick = event => {
      const page = event.target.closest("[data-bench-page]");
      if (page) { void load(Number(page.dataset.benchPage)); root.scrollIntoView({block:"start"}); }
      const button = event.target.closest("[data-bench-market]");
      if (button) {
        const params = new URLSearchParams({market_currency:button.dataset.currency,market_category:button.dataset.benchMarket,
          market_days:button.dataset.days,lang:uiLocale});
        history.pushState(null,"","/?" + params + "#market");
        render("market");
        window.scrollTo({top:0});
      }
    };
    if (initial) root.open = true;
  }

  function baseline(summary) {
    if (!summary || ![summary.maturePosts,summary.eligiblePosts,summary.quotes].every(n => Number.isSafeInteger(n) && n >= 0)
        || summary.maturePosts > summary.eligiblePosts) return null;
    return {
      eligiblePosts:summary.eligiblePosts, maturePosts:summary.maturePosts, quotes:summary.quotes,
      median:summary.maturePosts >= 3 && Number.isFinite(summary.median) && summary.median > 0 ? summary.median : null
    };
  }

  function observation(data, presets) {
    if (!data) return "";
    const preset = presets.find(p => p.currency === data.currency && Number(p.days) === data.days &&
      (p.category || "") === (data.category || ""));
    const then = baseline(preset?.baseline);
    const now = baseline(data.summary);
    if (!then || !now) return "";
    const delta = (key, label) => `<span>${label} <b>${signed(now[key] - then[key])}</b></span>`;
    let line = t("两次样本均不足","Insufficient samples at both dates");
    if (now.median != null && then.median != null) {
      const percentage = Math.round((now.median - then.median) * 1000 / then.median) / 10;
      line = price(then.median,data.currency) + " → " + price(now.median,data.currency) + " (" + signed(percentage) + "%)";
    } else if (now.median != null) line = t("已达到展示门槛 ","Now visible ") + price(now.median,data.currency);
    else if (then.median != null) line = t("当前样本不足，暂停比较","Insufficient samples now");
    const date = new Date(preset.savedAt).toLocaleString(uiLocale);
    return `<aside class="market-observe">
      <div class="market-line"><strong>${t("与保存时相比","Since saved")}</strong><span class="muted">${esc(date)}</span></div>
      <div class="market-stats">
        ${delta("eligiblePosts", t("公开作品","Active"))}
        ${delta("maturePosts",t("已揭晓","Revealed"))}
        ${delta("quotes",t("成熟样本报价","Bids on revealed posts"))}
      </div>
      <div>${t("参考中位数","Median")} · ${line}</div>
      <p class="market-foot">${t("统计窗口会随日期移动，样本进出也会影响差异。再次保存可更新比较起点。","Changes also reflect posts entering and leaving the time window. Save again to replace the baseline.")}</p>
    </aside>`;
  }

  function weekDetails(root, data, weeks) {
    if (!weeks.length) return;
    const box = document.createElement("div");
    box.className = "market-weeks";
    box.innerHTML = `<label>${t("按周查看 · 周一起算 (UTC)","Week starting Monday (UTC)")}
      <select aria-label="${t("查看周度样本","Choose week")}">
      ${weeks.slice().reverse().map(week=>`<option>${esc(week)}</option>`).join("")}</select></label>
      <div aria-live="polite"></div>`;
    const select = box.querySelector("select");
    select.onchange = () => {
      const rows = data.trends.filter(row => row.week === select.value);
      box.querySelector("div").innerHTML = rows.map(row => `<div class="market-line">
        <strong>${categoryName(row.category)} · ${price(row.median,data.currency)}</strong>
        <span class="muted">${row.posts} ${t("件","posts")} · ${row.quotes} ${t("份估价","estimates")}</span></div>`).join("") ||
        t("这一周没有分类达到公开门槛。","No eligible category for this week.");
    };
    select.onchange();
    root.querySelector("svg").closest("section").append(box);
  }

  return { weekAxis, movement, coverageMarkup, priceCheck, bindPriceCheck, mountBenchmarks, baseline, observation, weekDetails };
})();
