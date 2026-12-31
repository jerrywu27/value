import { researchSummary } from "./research-math.js";
import {subcategoryLabel} from "./taxonomy.js";
const t=(zh,en)=>uiLocale==="en"?en:zh;
const groups={"闲置好物":[["new","全新","New"],["like_new","接近全新","Like new"],["used","使用过","Used"],["repair","待修","Needs repair"]],"技能服务":[["remote","线上交付","Remote"],["onsite","线下交付","On site"],["hybrid","混合交付","Hybrid"]],"奇怪需求":[["idea","初步想法","Early idea"],["specified","要求明确","Specified"],["flexible","可协商","Flexible"]]};
const names={"闲置好物":"Second-hand goods","技能服务":"Services","奇怪需求":"Unusual requests"};
const currencies=["CNY","USD","SGD","HKD","EUR","GBP","JPY"];
const ctxName=k=>{const r=Object.values(groups).flat().find(x=>x[0]===k);return r?t(r[1],r[2]):t("未说明","Unspecified");};
const minor=(n,c)=>money(n/(c==="JPY"?1:100),c);
const opts=(xs)=>xs.map(([v,s])=>`<option value="${esc(v)}">${esc(s)}</option>`).join("");
const key="research_";
function queryURL(f) {
  const u=new URL("/",location.origin);u.hash="market";u.searchParams.set("lang",uiLocale);
  for(const [k,v] of Object.entries(f))if(v)u.searchParams.set(key+k,v);
  return u;
}
function mount(root) {
  if(!root||root.dataset.mounted)return;
  root.dataset.mounted="1";
  const incoming=new URLSearchParams(location.search);
  const f0=Object.fromEntries([...incoming].filter(([k])=>k.startsWith(key)).map(([k,v])=>[k.slice(key.length),v]));
  root.innerHTML=`<div class="eyebrow">WORTHER RESEARCH</div><h2>${t("同规格估价研究台","Comparable estimate lab")}</h2>
    <p>${t("想知道同型号、相近成色的物品被估多少？输入型号或规格，逐条核对公开信息，再选择可比样本。","Search by model or specification, inspect the evidence, then choose the posts you consider comparable.")}</p>
    <form autocomplete="off"><div class="research-fields">
      <label>${t("分类","Category")}<select name="category">${opts(Object.keys(groups).map(k=>[k,t(k,names[k])]))}</select></label>
      <label><span data-taxonomy-label>${t("细分类","Subcategory")}</span><select name="subcategory"></select></label>
      <label>${t("币种","Currency")}<select name="currency">${opts(currencies.map(c=>[c,c]))}</select></label>
      <label>${t("发布时段","Posting window")}<select name="days">${opts([30,90,365].map(n=>[String(n),t("近 "+n+" 天","Last "+n+" days")]))}</select></label>
      <label>${t("成色 / 交付 / 需求阶段","Condition / delivery / stage")}<select name="context"></select></label></div>
      <label>${t("型号或规格关键词","Model or specification keywords")}<input name="q" required minlength="2" maxlength="48" placeholder="${t("例如：机械键盘 茶轴","e.g. keyboard tactile")}"></label>
      <p class="muted">${t("空格分隔的词都必须出现在标题或规格中。匹配文字不代表是完全相同的商品。","All words must match the title or specification. A text match alone does not mean identical products.")}</p>
      <div data-research-omit></div><button type="submit">${t("查找可比样本","Find comparable posts")}</button>
    </form><p role="status" aria-live="polite" data-research-status></p><div data-research-results></div>`;
  const form=root.querySelector("form"), fields=form.elements, results=root.querySelector("[data-research-results]"),
    status=root.querySelector("[data-research-status]");
  const category0=Object.hasOwn(groups,f0.category)?f0.category:document.querySelector("#marketCategory")?.value;
  fields.category.value=Object.hasOwn(groups,category0)?category0:"闲置好物";
  const currency0=f0.currency||document.querySelector("#marketCurrency")?.value;
  fields.currency.value=currencies.includes(currency0)?currency0:"CNY";
  fields.days.value=["30","90","365"].includes(f0.days)?f0.days:"90";
  const refreshContext=()=>{fields.context.innerHTML=opts([["",t("不限（包含未说明）","Any, including unspecified")],...groups[fields.category.value].map(([v,zh,en])=>[v,t(zh,en)])]);};
  refreshContext();
  ValueTaxonomy.fill(fields.subcategory,fields.category.value,f0.subcategory||"",true);
  if(groups[fields.category.value].some(x=>x[0]===f0.context))fields.context.value=f0.context;
  fields.q.value=String(f0.q||"").slice(0,48);
  const omit=/^[A-Za-z0-9_-]{1,100}$/.test(f0.omit||"")?f0.omit:"";
  if(omit)root.querySelector("[data-research-omit]").innerHTML='<p class="muted">'+t("已排除进入研究台时查看的原帖。","The source post is excluded from this search.")+'</p>';
  const sourceVersion=/^(0|[1-9][0-9]{0,14})$/.test(f0.sourceVersion||"")?Number(f0.sourceVersion):null;
  let sequence=0;
  const invalidate=()=>{sequence++;results.replaceChildren();results.removeAttribute("aria-busy");status.textContent="";};
  fields.category.addEventListener("change",()=>{refreshContext();ValueTaxonomy.fill(fields.subcategory,fields.category.value,"",true);invalidate();});
  form.addEventListener("input",invalidate);
  form.addEventListener("change",invalidate);
  async function run() {
    const id=++sequence;
    const q=fields.q.value.trim();
    if([...q].length<2||q.split(/\s+/u).length>4){invalidate();status.textContent=t("请输入 2 至 48 个字符，最多四组词。","Enter 2–48 characters, up to four words.");fields.q.focus();return;}
    results.replaceChildren();status.textContent=t("正在匹配公开样本…","Matching public posts…");results.setAttribute("aria-busy","true");
    const f={category:fields.category.value,currency:fields.currency.value,context:fields.context.value,days:fields.days.value,q,...(fields.subcategory.value?{subcategory:fields.subcategory.value}:{}),...(omit?{omit}:{})};
    try {
      const data=await api("/api/market/research?"+new URLSearchParams(f));
      if(id!==sequence||!root.isConnected)return;
      status.textContent=t("找到 "+data.items.length+" 件可核对样本。","Found "+data.items.length+" reviewable posts.");
      showResults(results,data,sourceVersion);
    } catch(e) {
      if(id!==sequence||!root.isConnected)return;
      status.textContent=e.status===429?t("查询频繁，请稍后重试。","Too many searches. Try again later."):
        e.status===503?t("研究台暂未开放，稍后可用相同条件重试。","The lab is currently unavailable. Retry with the same filters later."):
        t("未能读取样本，请检查条件并重试。","Could not load samples. Check the filters and retry.");
    } finally {if(id===sequence)results.removeAttribute("aria-busy");}
  }
  form.onsubmit=e=>{e.preventDefault();void run();};
  if(f0.q)void run();
  if(f0.omit&&!f0.q){fields.q.focus({preventScroll:true});root.scrollIntoView({block:"start"});}
}
function showResults(root,data,sourceVersion=null) {
  const c=data.coverage,f=data.filters,items=data.items,selected=new Set(items.map(r=>r.id));
  const link=queryURL({...f,...(f.omit&&sourceVersion!==null?{sourceVersion:String(sourceVersion)}:{})});
  root.innerHTML=`<p class="research-coverage" data-research-coverage>${t(
    "核查近 "+f.days+" 天该分类/币种最新 "+c.pool+" 帖；命中 "+c.matched+" 帖，核对其中最新 "+c.examined+" 帖。未满 5 份报价 "+c.pending+" 帖，已有报价后改过规格 "+c.revised+" 帖，均不纳入。",
    "Checked the "+c.pool+" newest posts in this category/currency over "+f.days+" days. "+c.matched+" matched; reviewed the newest "+c.examined+". Excluded "+c.pending+" below five estimates and "+c.revised+" revised after estimates.")}${c.poolClipped?t(" 仅扫描最近 200 帖，并非全站普查。"," Only the newest 200 posts were scanned; not an exhaustive search."):""}</p>
    ${f.subcategory?`<p>${t("仅限细分类：","Subcategory: ")}${esc(subcategoryLabel(f.category,f.subcategory,uiLocale))}</p>`:""}
    <p class="muted">${t("每帖取累计报价的中位数，各帖等权。参考带描述所选帖子中位数的分布，不是个体报价区间、置信区间或真实成交行情。","Each post contributes one median of its lifetime estimates. The band describes selected post medians, not individual bids, statistical confidence or verified sale prices.")}</p>
    <a href="${esc(link.href)}" data-research-link>${t("当前筛选链接（重新查询，不含手选样本与试算价）","Link to these filters (live results, no manual selection or test price)")}</a>
    ${items.length&&f.omit&&sourceVersion!==null?`<div class="actions"><button type="button" data-research-dossier>${t("用手选样本生成价值档案","Build a dossier from selected samples")}</button><p class="muted">${t("选择 1–4 件；仅分享公开关键词和手选帖，不含试算价。档案重新核对原帖与每项证据版本。","Select 1–4 posts. Only public terms and selected listings are shared, not your test price. The dossier rechecks evidence versions for every item.")}</p><p role="status" data-dossier-research-status></p></div>`:""}
    ${items.length?`<section class="research-bench"><div data-research-summary aria-live="polite"></div>
      <label>${t("本地试算价格（选填）","Test a price locally (optional)")} · ${esc(f.currency)}<input data-research-price autocomplete="off" inputmode="${f.currency==="JPY"?"numeric":"decimal"}" maxlength="18"></label><output data-research-position aria-live="polite"></output></section>
      <div class="market-line"><h3>${t("样本证据 · 取消勾选不可比条目","Evidence · uncheck unsuitable posts")}</h3><button type="button" class="secondary" data-research-all>${t("重新全选","Select all")}</button></div>
      <div class="research-list">${items.map(r=>`<article data-research-row>
        <label class="research-choice"><input type="checkbox" value="${esc(r.id)}" checked><strong data-evidence-user>${esc(r.title)}</strong></label>
        <p>${esc(ctxName(r.context))} · ${esc(subcategoryLabel(f.category,r.subcategory,uiLocale))} · ${esc(r.postedAt.slice(0,10))} UTC · ${r.votes} ${t("份报价","estimates")} · ${t("中位数","median")} ${esc(minor(r.medianMinor,f.currency))}</p>
        <p data-evidence-user>${esc(r.description||t("未提供规格说明","No specification supplied"))}</p>
        ${r.limits?`<p class="muted" data-evidence-user>${t("限制：","Limitations: ")}${esc(r.limits)}</p>`:""}
        <a href="#item=${encodeURIComponent(r.id)}" data-open-post="${esc(r.id)}">${t("核对原帖","Inspect source post")} ↗</a></article>`).join("")}</div>`:
      '<p>'+t("没有可纳入的公开样本。可更换关键词、放宽成色或调整时段；不会用其他类别、币种或未揭晓的报价补足。","No eligible public sample. Try different terms, condition or dates. Other categories, currencies and unrevealed bids are never substituted.")+'</p>'}`;
  if(!items.length)return;
  const price=root.querySelector("[data-research-price]"), out=root.querySelector("[data-research-position]");
  function calculate() {
    const picked=items.filter(row=>selected.has(row.id)), s=researchSummary(picked);
    const title=t("选取 "+picked.length+" / "+items.length+" 件","Selected "+picked.length+" / "+items.length);
    const summary=root.querySelector("[data-research-summary]");
    summary.textContent=!s?title+" · "+t("不足 3 件，不计算综合参考。","Fewer than three posts: no cohort reference."):
      title+" · "+t("样本中位数 ","Cohort median ")+minor(s.medianMinor,f.currency)+" · "+t("中间 50% 参考带 ","Middle 50% band ")+minor(s.lowerMinor,f.currency)+" – "+minor(s.upperMinor,f.currency);
    price.disabled=!s;out.textContent="";price.removeAttribute("aria-invalid");
    if(!s||!price.value.trim())return;
    if(!validMoneyInput(price.value.trim(),f.currency)){price.setAttribute("aria-invalid","true");out.textContent=t("金额格式无效。","Invalid amount.");return;}
    const value=Math.round(Number(price.value)*(f.currency==="JPY"?1:100)), gap=value-s.medianMinor;
    const pos=value<s.lowerMinor?t("低于参考带","Below the band"):value>s.upperMinor?t("高于参考带","Above the band"):t("在参考带内","Within the band");
    out.textContent=pos+" · "+(gap===0?t("等于样本中位数","At the cohort median"):
      (gap>0?t("高出中位数 ","Above the median by "):t("低于中位数 ","Below the median by "))+minor(Math.abs(gap),f.currency));
  }
  for(const cb of root.querySelectorAll('input[type="checkbox"]'))cb.onchange=()=>{if(cb.checked)selected.add(cb.value);else selected.delete(cb.value);calculate();};
  root.querySelector("[data-research-all]").onclick=()=>{for(const cb of root.querySelectorAll('input[type="checkbox"]')){cb.checked=true;selected.add(cb.value);}calculate();};
  const dossier=root.querySelector("[data-research-dossier]");
  if(dossier)dossier.onclick=async()=>{
    const picked=items.filter(row=>selected.has(row.id)),status=root.querySelector("[data-dossier-research-status]");
    if(picked.length<1||picked.length>4){status.textContent=t("请选择 1 至 4 件参考帖，不会自动截去其他选择。","Choose 1–4 reference posts. Extra selections are never silently dropped.");return;}
    try{await ensureRouteAsset("dossier");if(root.isConnected)window.ValueDossier.fromResearch(f.omit,sourceVersion,picked,f.q);}catch{if(root.isConnected)status.textContent=t("档案暂时不可用，请重试。","Dossier unavailable. Retry.");}
  };
  price.oninput=calculate;calculate();
}
window.ValueResearch={mount,fromPost(post){const u=queryURL({category:post.category,currency:post.currency,context:post.evidence?.context||"",subcategory:post.subcategory||"",omit:post.id,...(Number.isSafeInteger(post.factorVersion)?{sourceVersion:String(post.factorVersion)}:{})});
  history.pushState(null,"",u);render("market");}};
mount(document.querySelector("#researchLab"));
