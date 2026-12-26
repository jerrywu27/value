// Live, evidence-version-pinned references. A checksum detects content changes,
// not authenticity or endorsement. No files are transmitted to a print service.
const TOKEN=/^[A-Za-z0-9_-]{1,100}~(?:0|[1-9][0-9]{0,14})$/;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const b=(text,fn,cls)=>{const n=el("button",text,cls);n.type="button";n.onclick=fn;return n;};
const a=(text,href)=>{const n=el("a",text,"dossier-link");n.href=href;return n;};
const categories={"闲置好物":"Pre-owned goods","技能服务":"Services","奇怪需求":"Unusual requests"};
const contexts={new:["全新","New"],like_new:["近新","Like new"],used:["已使用","Used"],repair:["待修","Needs repair"],remote:["远程","Remote"],onsite:["现场","On-site"],hybrid:["混合","Hybrid"],idea:["想法阶段","Idea"],specified:["要求明确","Specified"],flexible:["灵活","Flexible"]};
const scopeToken=(id,version)=>id+"~"+version;
export function dossierHash(source,peers=[],q="",check=""){
 const p=new URLSearchParams({dossier:source});
 for(const peer of peers.slice().sort())p.append("peer",peer);
 if(peers.length)p.set("q",q.trim());if(check)p.set("check",check);
 return "#"+p.toString();
}
function parseHash(){
 const p=new URLSearchParams(location.hash.slice(1));const source=p.get("dossier"),peers=p.getAll("peer"),q=p.get("q")||"",check=p.get("check")||"";
 if(!TOKEN.test(source||"")||peers.length>4||peers.some(x=>!TOKEN.test(x))||[...p.keys()].some(k=>!["dossier","peer","q","check"].includes(k)||(k!=="peer"&&p.getAll(k).length!==1)))return null;
 if(check&&!/^[a-f0-9]{64}$/.test(check))return null;
 if(new Set([source,...peers].map(x=>x.split("~")[0])).size!==peers.length+1)return null;
 if(peers.length?!q.trim():p.has("q"))return null;
 return {source,peers,q,check};
}
function format(n,c,en){return new Intl.NumberFormat(en?"en":"zh-CN",{style:"currency",currency:c,currencyDisplay:"code"}).format(n/(c==="JPY"?1:100));}
async function read(scope){
 const p=new URLSearchParams({source:scope.source});
 for(const peer of scope.peers)p.append("peer",peer);
 if(scope.peers.length)p.set("q",scope.q);if(scope.check)p.set("check",scope.check);
 return api("/api/value-dossier?"+p);
}
function currentURL(scope,check){
 const u=new URL("/",location.origin);u.searchParams.set("lang",uiLocale);u.hash=dossierHash(scope.source,scope.peers,scope.q,check);return u.href;
}
let printing=false;
function render(app,locale){
 const en=locale==="en",t=(zh,eng)=>en?eng:zh;
 const page=el("section",null,"value-dossier");page.dataset.dossierPage="";
 const content=el("div",null,"dossier-content"),body=el("div");body.dataset.dossierBody="";
 const printGuard=el("p",t("请在档案内使用「重新核对并打印」，避免打印已过期的报告。","Use Verify and print in the dossier to avoid printing a stale report."),"dossier-print-guard");
 page.append(printGuard,content);content.append(el("div","WORTHER  /  VALUE DOSSIER","eyebrow"),el("h1",t("价值研究档案","Value research dossier")),el("p",t("记录可核对的公开估价与证据，不是鉴定证书、真实成交价或收购承诺。","A traceable record of public estimates and evidence. Not an appraisal certificate, verified transaction price or purchase commitment."),"muted"),body);app.replaceChildren(page);
 const live=()=>page.isConnected;
 const scope=parseHash();
 function state(msg,code){
   const p=el("p",msg,"dossier-alert");p.setAttribute("role","status");body.replaceChildren(p);
   if(scope){
    if(code==="DOSSIER_REFERENCE_CHANGED")body.append(b(t("明确重新生成最新档案","Generate a new current dossier"),()=>{location.hash=dossierHash(scope.source,scope.peers,scope.q);}));
    else if(!code)body.append(b(t("重试核对","Retry verification"),()=>render(app,locale)));
    else if(scope.peers.length)body.append(b(t("尝试只查看原帖档案","Try a source-only dossier"),()=>{location.hash=dossierHash(scope.source);}));
    if(code&&code!=="INVALID_DOSSIER_SCOPE")body.append(b(t("重新打开公开原帖","Reopen the public listing"),()=>{location.hash="item="+encodeURIComponent(scope.source.split("~")[0]);},"secondary"));
   }
   body.append(a(t("去发现其他公开内容","Discover other public listings"),"#discover"));
 }
 function fail(e){
  if(!live())return;
  if(e.code==="DOSSIER_REFERENCE_CHANGED")state(t("公开数据已经变化。旧摘要和旧校验码不再对应当前结果；不展示旧值。","Public data has changed. The old summary and checksum no longer match. No stale values are displayed."),e.code);
  else if(["DOSSIER_SCOPE_UNAVAILABLE","DOSSIER_SOURCE_UNAVAILABLE","INVALID_DOSSIER_SCOPE"].includes(e.code))state(t("无法完整核对所选公开范围。内容可能下架、未揭晓、资料版本改变，或样本不再满足相同规格线索、币种、品类与状况要求。不会显示失效内容或偷偷替换样本。","The requested scope cannot be verified. A listing may be unavailable, unrevealed, revised or no longer match the required evidence, currency, category and condition. No stale content or substitute samples are shown."),e.code);
  else state(t("暂时无法核对档案。请联网后重试；不使用旧缓存。","Could not verify the dossier. Reconnect and retry; no cached result is substituted."));
 }
 if(!scope)return state(t("无效或不完整的档案链接。","Invalid or incomplete dossier link."),"INVALID_DOSSIER_SCOPE");
 body.textContent=t("正在核对当前公开数据…","Verifying current public data…");
 function draw(data){
  if(!live())return;scope.check=data.check;scope.q=data.query;scope.peers=data.peers.map(x=>scopeToken(x.id,x.version));
  const url=currentURL(scope,data.check);
  if(location.hash!==new URL(url).hash)history.replaceState(history.state,"",url);
  const statusText=row=>row.evidenceStatus==="consistent"?t("证据版本自首份报价未记录变化","Evidence version unchanged since first estimate"):
    row.evidenceStatus==="changed"?t("证据或公开状态版本已变；历史报价可能依据旧资料","Evidence or visibility version changed; historical estimates may reflect earlier details"):
    t("历史资料版本无法核对与首次报价一致","Legacy evidence baseline cannot be confirmed");
  const money=(n,c)=>format(n,c,en),src=data.source,sandbox=document.querySelector("#sandbox-info")?.hidden===false;
  const canCompare=src.evidenceStatus==="consistent"&&!!src.context;
  const sandboxLabel=t("隔离体验区：可能含模拟或测试数据，不代表真实行情。","Isolated preview: may include synthetic or test data; not real market evidence.");
  const banner=el("p",t("核对时刻（UTC）：","Checked (UTC): ")+data.checkedAt,"dossier-stamp");banner.dataset.dossierStamp="";
  const limits=t("本档案只使用 Worther 内自愿提交的公开统计，每帖至少 5 份估价（身份不等于认证自然人）。样本可能很小且存在选择偏差；中位数不是成交价、专业鉴定或置信区间。没有抓取其它平台，也不把个人报价、发布者心理价或自报成交价写入档案。","Uses voluntary public statistics within Worther, at least five estimates per post (identities are not verified people). Samples may be small and selected. Medians are not sale prices, professional appraisals or confidence intervals. No external marketplaces, individual bids, asking prices or self-reported sale prices are included.");
  const artifactNote=t("纸张、PDF 或已复制的摘要是核对时刻的独立副本，可能过期且不能撤回；请打开下方实时核对链接。内容校验码用于检测本范围数据变化，不是签名或权威认证。","Paper, PDF or copied text is a standalone snapshot at the stated time; it may become stale and cannot be revoked. Open the live verification link below. The content checksum detects changes within this scope; it is not a digital signature or proof of authority.");
  function listing(row,main=false){
   const section=el("article",null,"dossier-listing");
   section.append(el("p",main?t("原帖 · 当前公开证据","PRIMARY · CURRENT PUBLIC EVIDENCE"):t("手选参考样本","SELECTED REFERENCE"),"eyebrow"),el(main?"h2":"h3",row.title));
   section.append(el("p",(en?categories[row.category]||row.category:row.category)+" · "+row.currency+" · "+(contexts[row.context]?.[en?1:0]||t("状况未说明","Condition unspecified")),"muted"));
   const price=el("div",null,"dossier-price");price.append(el("span",t("群体中位数","Community median")),el("strong",money(row.medianMinor,row.currency)),el("span",row.count+t(" 份实际估价 · 中间区间 "," actual estimates · middle range ")+money(row.lowerMinor,row.currency)+" – "+money(row.upperMinor,row.currency)));
   section.append(price,el("p",statusText(row),"dossier-version"),el("p",t("发帖时刻（UTC）：","Posted (UTC): ")+row.postedAt+" · "+t("证据版本 ","Evidence version ")+row.version,"muted"),
   el("p",row.description||t("未提供规格描述","No specifications provided")),el("p",t("限制：","Limitations: ")+(row.limitations||t("无明确说明","Not specified")),"muted"),a(t("打开实时原帖 ↗","Open live source ↗"),"#item="+encodeURIComponent(row.id)));
   return section;
  }
  const article=el("div",null,"dossier-document");article.dataset.dossierDocument="";
  if(sandbox)article.append(el("p",sandboxLabel,"dossier-alert"));
  article.append(banner,el("p",t("这是当次核对记录，纸/PDF/复制件可能过期且无法撤回。使用末尾实时链接复核。","This is a time-stamped record. Paper, PDF and copied snapshots may become stale and cannot be revoked. Recheck with the live link below."),"dossier-stamp"),listing(src,true));
  const peers=el("section",null,"dossier-peers");peers.append(el("h2",t("手选参考样本","Manually selected comparable clues")));
  if(!data.peers.length)peers.append(el("p",canCompare?t("本次只核对原帖，不推算市场参考带。可到研究台选择最多 4 件同币种、同品类、同已注明状况、文字匹配且版本可核对的样本。","Single-listing dossier, no market reference band. Use the research lab to select up to four public posts with the same currency, category, stated condition, matching terms and traceable versions."):t("原帖资料版本或状况无法满足可比条件，只呈现本帖公开统计，不拼接其它参考样本。","The source evidence baseline or stated condition cannot establish comparability. Only this listing’s own public statistics are shown."),"muted"));
  else{
   peers.append(el("p",t("共同检索词：","Shared literal terms: ")+data.query+" · "+data.peers.length+t(" 个手选帖；文字匹配不等于同一型号。"," selected posts; text matching does not establish identical models.")));
   const ref=data.summary;
   if(ref)peers.append(el("p",t("各帖中位数等权参考带：","Equal-weight reference band of post medians: ")+money(ref.lowerMinor,src.currency)+" – "+money(ref.upperMinor,src.currency)+t(" · 中位数 "," · median ")+money(ref.medianMinor,src.currency),"dossier-band"));
   else peers.append(el("p",t("不足 3 个参考帖，不计算综合参考带。","Fewer than three selected comparables; no combined band."),"muted"));
   for(const row of data.peers)peers.append(listing(row));
  }
  const notes=el("aside",null,"dossier-notes");notes.append(el("h2",t("使用边界与核对","Limits and verification")),el("p",limits),el("p",artifactNote),el("p",t("内容校验码（SHA-256）：","Content checksum (SHA-256): ")+data.check,"dossier-check"),el("p",t("实时核对链接：","Live verification link: ")),a(url,url));article.append(peers,notes);
  const actions=el("div",null,"dossier-actions");const output=el("div");output.dataset.dossierCopy="";
  let busy=false;
  async function verified(mode){
   if(busy)return;busy=true;for(const x of actions.querySelectorAll("button"))x.disabled=true;
   // Clear the previous copied snapshot immediately; don't let a second action
   // read an older textarea while the new verification is still in progress.
   const checking=el("p",t("正在重新核对，未生成副本…","Rechecking current data before producing a copy…"));checking.setAttribute("role","status");output.replaceChildren(checking);
   try{const fresh=await read(scope);if(!live())return;draw(fresh);const newBody=page.querySelector("[data-dossier-body]");if(!newBody)return;
    if(mode==="print"){
     printing=true;document.body.classList.add("dossier-printing");window.print();setTimeout(endPrint,30000);return;
    }
    const plain=[t("Worther 价值研究档案（非认证）","Worther value dossier (not certified)"),...(sandbox?[sandboxLabel]:[]),src.title,t("核对 UTC：","Checked UTC: ")+fresh.checkedAt,
      t("群体中位数：","Community median: ")+money(src.medianMinor,src.currency)+" · "+src.count+t(" 份实际估价"," actual estimates"),
      t("中间区间：","Middle range: ")+money(src.lowerMinor,src.currency)+" – "+money(src.upperMinor,src.currency),t("当前证据版本：","Current evidence version: ")+src.version,statusText(src),t("规格：","Specifications: ")+(src.description||t("未说明","Not specified")),t("限制：","Limitations: ")+(src.limitations||t("未说明","Not specified")),...fresh.peers.map(r=>r.title+" · "+money(r.medianMinor,r.currency)+" · "+r.count+t(" 份估价；证据版本 "," estimates; evidence version ")+r.version),
      fresh.summary?t("手选样本中位数参考带：","Selected post median band: ")+money(fresh.summary.lowerMinor,src.currency)+" – "+money(fresh.summary.upperMinor,src.currency):t("无综合参考带","No combined reference band"),limits,artifactNote,fresh.check,url].join("\n");
    const box=newBody.querySelector("[data-dossier-copy]");const field=el("textarea");field.readOnly=true;field.value=plain;field.setSelectionRange(0,0);field.setAttribute("aria-label",t("可复制档案摘要","Dossier summary to copy"));
    let copied=false;try{await navigator.clipboard.writeText(mode==="link"?url:plain);copied=true;}catch{}
    if(!live()||!box.isConnected)return;
    if(mode==="link")field.value=url;
    box.replaceChildren(el("p",copied?t("已复制","Copied"):t("请手动选择下方文字复制","Select and copy the text below")),field);
    if(!copied){field.focus();field.select();}
   }catch(e){fail(e);}finally{busy=false;for(const x of actions.querySelectorAll("button"))x.disabled=false;}
  }
  actions.append(b(t("重新核对并打印 / PDF","Verify and print / PDF"),()=>verified("print")),b(t("复制摘要","Copy summary"),()=>verified("summary"),"secondary"),b(t("复制实时核对链接","Copy live verification link"),()=>verified("link"),"secondary"));
  const lab=new URL("/",location.origin);lab.hash="market";lab.searchParams.set("lang",locale);lab.searchParams.set("research_omit",src.id);lab.searchParams.set("research_sourceVersion",src.version);lab.searchParams.set("research_category",src.category);lab.searchParams.set("research_currency",src.currency);
  if(src.context)lab.searchParams.set("research_context",src.context);if(src.subcategory)lab.searchParams.set("research_subcategory",src.subcategory);if(data.query)lab.searchParams.set("research_q",data.query);
  if(canCompare)actions.append(a(t("去研究台挑选参考样本","Choose comparables in the research lab"),lab.href));
  else actions.append(a(t("回到行情研究台","Browse the research lab"),"#market"));
  const overview=el("div",null,"dossier-overview");overview.append(el("span",t("本帖群体中位数 · "+src.count+" 份估价","Primary median · "+src.count+" estimates")),el("strong",money(src.medianMinor,src.currency)));
  body.replaceChildren(overview,actions,output,article);
 }
 read(scope).then(data=>{if(live())draw(data)}).catch(fail);
}
function endPrint(){printing=false;document.body.classList.remove("dossier-printing");}
if(typeof window!=="undefined"){
 window.ValueDossier={render,open(post){location.hash=dossierHash(scopeToken(post.id,post.factorVersion));},fromResearch(source,version,rows,q){location.hash=dossierHash(scopeToken(source,version),rows.map(r=>scopeToken(r.id,r.evidenceVersion)),q);}};
 window.addEventListener("afterprint",endPrint);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!printing&&currentPage==="dossier"&&document.querySelector("[data-dossier-page]"))routeFromHash();});
}
