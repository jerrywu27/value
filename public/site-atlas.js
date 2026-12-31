// Navigation only: search a fixed bilingual route dictionary, never content,
// never send the query to a server or retain it between opens.
(() => {
 "use strict";
 const menu=document.querySelector("#site-atlas"),toggle=document.querySelector("#atlas-toggle"),nav=document.querySelector("#primary-navigation");
 if(!menu||!toggle||!nav)return;
 const find=document.querySelector("#atlas-find"),dot=document.querySelector("#atlas-dot"),none=document.querySelector("#atlas-none");
 const keys=Object.freeze({
 valuation:"价格 盲估 工具 估价工作台 valuation desk price",contribute:"贡献 问题 经历 判断 contribute question experience",home:"起点 首页 主页 开始 home start brief flip 首页翻面局",discover:"发现 浏览 逛逛 搜索 分类 估价 explore discover search listings",playground:"游戏 游乐场 眼力 擂台 练习 对决 海报 play practice duel poster",
 publish:"发布 投稿 发帖 草稿 问价值 发起 publish draft create post ask",topics:"话题 讨论 社区 分享 脑洞 topics community conversation discuss",
 rank:"排行 榜单 排名 rankings leaderboard board",market:"市场 行情 研究 同规格 样本 market research samples",
 compare:"横向 对比 比较 清单 compare shortlist",space:"我的 空间 创作者 收藏 意向 通知 身份 恢复 my space creator saved identity inbox",
 estimates:"我的 估价 报价 手记 揭晓 复盘 my estimates bids results notes",discussions:"我的 讨论 留言 回复 回信 my discussions replies comments",
 subscriptions:"搜索 订阅 提醒 通知 alerts subscriptions searches"
 });
 const groupText={start:["开始","Get started"],play:["玩与聊","Play & talk"],research:["研究价值","Research value"],mine:["我的","My activity"]};
 const extra={case:["估价翻面局","Flip the brief"],practice:["单人眼力价","Solo practice"],duel:["好友擂台","Friend duel"],dossier:["价值研究档案","Value dossier"],invite:["独立估价邀请","Valuation invitation"],detail:["内容详情","Listing"],creator:["创作者主页","Creator"],admin:["管理审核","Moderation"]};
 const routes=[...nav.querySelectorAll("[data-page]")],slots=[...menu.querySelectorAll("[data-page],[data-atlas-go]")],groups=[...menu.querySelectorAll("[data-atlas-group]")];
 const by=new Map(routes.map(e=>[e.dataset.page,e])),key=e=>e.dataset.page||e.dataset.atlasGo;
 const t=(zh,en)=>uiLocale==="en"?en:zh;
 const norm=q=>String(q||"").normalize("NFKC").toLowerCase().trim().slice(0,40);
 const title=k=>by.get(k)?.querySelector(".nav-label")?.textContent||((k in extra)?t(...extra[k]):"");
 const enabled=k=>by.has(k)&&!by.get(k).hidden&&!by.get(k).disabled;
 let openLast=false,routeName=currentPage;
 function refresh(){
  const current=title(routeName);
  document.querySelector("#brand-home").setAttribute("aria-label",t("值不值首页","Worther home"));
  document.querySelector("[data-atlas-label]").textContent=t("导航","Menu");
  document.querySelector("#atlas-heading").textContent=t("站内地图","Site directory");
  document.querySelector("[data-atlas-close]").textContent=t("关闭","Close");
  document.querySelector("#atlas-find-label").textContent=t("找入口","Find a destination");find.placeholder=t("试试：行情、草稿、回复","Try: market, draft, replies");
  document.querySelector("[data-atlas-now]").textContent=(bootPending?t("正在打开…","Opening…"):catalogOnly?t("当前仅开放目录浏览","Read-only catalog"):t("你在：","You are here: ")+current);
  groups.forEach(g=>g.querySelector("h3").textContent=t(...groupText[g.dataset.atlasGroup]));
  for(const s of slots){const k=key(s);if(!s.hasAttribute("data-atlas-go"))continue;s.querySelector(".nav-label").textContent=title(k);s.hidden=!enabled(k);
   const active=by.get(k)?.getAttribute("aria-current");if(active)s.setAttribute("aria-current",active);else s.removeAttribute("aria-current");}
  const activeSecondary=!bootPending&&!catalogOnly&&!!by.get(routeName)?.closest("#site-atlas");
  toggle.classList.toggle("atlas-current",activeSecondary);
  // Existing private badges may overlap: signal a pending update without
  // summing them. A comparison shortlist is not unread activity.
  const hasUnread=!bootPending&&!catalogOnly&&["#discussion-unread","#estimate-unread","#nav-notification-unread"].some(sel=>{
   const b=document.querySelector(sel);return b&&!b.hidden&&enabled(b.closest("[data-page]")?.dataset.page)&&/^[1-9]/.test(b.textContent);
  });
  dot.hidden=!hasUnread;
  toggle.setAttribute("aria-label",t("站内导航","Site menu")+(activeSecondary?", "+current:"")+(hasUnread?t("，有未读动态",", unread updates"):""));
  filter();
 }
 function filter(){
  const terms=norm(find.value).split(/\s+/).filter(Boolean);let count=0;
  for(const e of slots){const k=key(e),hay=norm(title(k))+" "+keys[k];const ok=enabled(k)&&terms.every(x=>hay.includes(x));
   e.toggleAttribute("data-atlas-off",!ok);if(ok)count++;}
  for(const g of groups)g.toggleAttribute("data-atlas-off",![...g.querySelectorAll("[data-page],[data-atlas-go]")].some(x=>!x.hasAttribute("data-atlas-off")));
  none.hidden=!!count;none.textContent=t("没有匹配入口。可以清空搜索再看看。","No matching destinations. Clear your search to browse all.");
 }
 function close(restore=false){if(menu.open)menu.open=false;toggle.setAttribute("aria-expanded","false");find.value="";filter();if(restore&&!menu.hidden)toggle.focus({preventScroll:true});}
 function available(){if(catalogOnly&&!bootPending)close();menu.hidden=!routes.some(b=>!b.hidden&&!b.disabled);refresh();}
 menu.addEventListener("toggle",()=>{toggle.setAttribute("aria-expanded",String(menu.open));
  if(menu.open){refresh();if(!openLast&&menu.contains(document.activeElement))find.focus({preventScroll:true});}
  else{find.value="";filter();}openLast=menu.open;});
 find.addEventListener("input",filter);
 menu.querySelector("[data-atlas-close]").onclick=()=>close(true);
 menu.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close(true);}
  if(e.key==="Enter"&&e.target===find){const options=slots.filter(b=>enabled(key(b))&&!b.hasAttribute("data-atlas-off"));if(options.length===1){e.preventDefault();options[0].click();}}});
 menu.addEventListener("focusout",e=>{if(e.relatedTarget&&!menu.contains(e.relatedTarget))close();});
 document.addEventListener("pointerdown",e=>{if(menu.open&&!menu.contains(e.target))close();});
 menu.addEventListener("click",e=>{const b=e.target.closest("[data-page],[data-atlas-go]");if(!b||!menu.contains(b))return;
  const k=key(b);if(!enabled(k)||b.hasAttribute("data-atlas-off")){e.preventDefault();e.stopPropagation();return;}
  const proxy=b.hasAttribute("data-atlas-go");close();if(proxy){e.stopPropagation();by.get(k).click();}
  queueMicrotask(()=>document.querySelector("#app")?.focus({preventScroll:true}));});
 const skip=document.querySelector("#skip-link");skip.onclick=e=>{e.preventDefault();close();const main=document.querySelector("#app");main.focus({preventScroll:true});main.scrollIntoView({block:"start",behavior:"instant"});};
 const observer=new MutationObserver(()=>refresh());
 for(const b of routes)observer.observe(b,{attributes:true,attributeFilter:["hidden","disabled"]});
 for(const b of nav.querySelectorAll(".nav-unread"))observer.observe(b,{attributes:true,attributeFilter:["hidden"],childList:true,characterData:true,subtree:true});
 window.ValueAtlas={refresh,availability:available,route(k){if(routeName!==k)close();routeName=k;refresh();}};
 available();menu.classList.add("atlas-ready");toggle.setAttribute("aria-expanded",String(menu.open));
})();
