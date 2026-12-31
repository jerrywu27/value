(() => {
  "use strict";
  const t=(zh,en)=>uiLocale==="en"?en:zh;
  const contexts={
    "闲置好物":[["new","全新","New"],["like_new","接近全新","Like new"],["used","正常使用痕迹","Used"],["repair","有故障 / 待修","Needs repair"]],
    "技能服务":[["remote","线上交付","Remote"],["onsite","线下交付","In person"],["hybrid","线上与线下","Hybrid"]],
    "奇怪需求":[["idea","初步想法","Early idea"],["specified","明确要求","Defined requirements"],["flexible","可协商方案","Flexible scope"]]};
  const prompts={
    "闲置好物":["品牌、型号、规格、使用时长、功能状态","Brand, model, specifications, age, working state","瑕疵、维修历史、缺失配件","Defects, repair history, missing accessories"],
    "技能服务":["交付物、预计时长、所需技能","Deliverables, duration, skills","修改次数、包含 / 不包含的服务","Revision limits, included / excluded work"],
    "奇怪需求":["要解决的问题、规模、完成标准","Problem, scale, acceptance criteria","时间要求、材料或其他限制","Timeline, materials or other constraints"]};
  const label=code=>{const row=Object.values(contexts).flat().find(v=>v[0]===code);return row?t(row[1],row[2]):""};
  function fields(shell,category,getCategory,value={}) {
    shell.innerHTML=`<strong data-ev-label></strong><p class="muted" data-ev-help></p>
      <label><span data-ev-context-label></span><select name="evidenceContext"></select></label>
      <label><span data-ev-description-label></span><textarea name="evidenceDescription" maxlength="600" rows="4"></textarea></label>
      <small data-ev-count="description" class="muted"></small>
      <label><span data-ev-limits-label></span><textarea name="evidenceLimits" maxlength="250" rows="3"></textarea></label>
      <small data-ev-count="limits" class="muted"></small>`;
    const select=shell.querySelector("select"),areas=shell.querySelectorAll("textarea");
    areas[0].value=value?.description||"";areas[1].value=value?.limits||"";
    const count=()=>{shell.querySelector('[data-ev-count="description"]').textContent=areas[0].value.length+" / 600";shell.querySelector('[data-ev-count="limits"]').textContent=areas[1].value.length+" / 250"};
    const update=(next=getCategory())=>{
      const current=!select.options.length?value?.context:select.value,allowed=contexts[next]||[],text=prompts[next]||prompts["奇怪需求"];
      shell.querySelector("[data-ev-label]").textContent=t("估价信息卡（选填）","Valuation evidence (optional)");
      shell.querySelector("[data-ev-help]").textContent=t("补充事实，让陌生人也能独立估价。以下信息会公开，请勿填写心理价、联系方式、确切住址或隐私。","Provide facts for independent estimates. These fields are public: no target price, contact details, exact address or private information.");
      shell.querySelector("[data-ev-context-label]").textContent=t("成色 / 交付方式 / 需求阶段","Condition / delivery / scope");
      shell.querySelector("[data-ev-description-label]").textContent=t("规格与具体情况","Specifications and details");
      shell.querySelector("[data-ev-limits-label]").textContent=t("缺陷、边界与限制","Defects, scope and limitations");
      areas[0].placeholder=t(text[0],text[1]);areas[1].placeholder=t(text[2],text[3]);
      select.replaceChildren(new Option(t("未说明","Not specified"),""),...allowed.map(v=>new Option(t(v[1],v[2]),v[0])));
      select.value=allowed.some(v=>v[0]===current)?current:"";count();
    };
    shell.refreshEvidence=()=>update(getCategory());areas.forEach(a=>a.addEventListener("input",count));update(category);
    return {value:()=>({context:select.value,description:areas[0].value.trim(),limits:areas[1].value.trim()}),
      category:()=>update(getCategory()),clear:()=>{select.value="";areas.forEach(a=>a.value="");update(getCategory())}};
  }
  function bodyMarkup(v,preview=false) {
    if(!v?.description&&!v?.limits&&!v?.context&&!v?.priorEstimates&&preview)return t("尚未补充估价信息","No evidence added yet");
    return `<div class="evidence-body">${v?.context?'<span class="pill">'+esc(label(v.context))+'</span>':""}
      ${v?.description?'<strong>'+t("规格与具体情况","Specifications and details")+'</strong><p data-evidence-user>'+esc(v.description)+'</p>':""}
      ${v?.limits?'<strong>'+t("缺陷、边界与限制","Defects, scope and limitations")+'</strong><p data-evidence-user>'+esc(v.limits)+'</p>':""}
      ${(!v?.description&&!v?.limits&&!v?.context&&!preview)?'<p class="muted">'+t("创作者尚未补充信息。可先查看讨论或提问。","No evidence supplied. Check the discussion or ask a question.")+'</p>':""}
      ${v?.priorEstimates?'<p role="note" class="evidence-warning">'+t("此信息卡在已有估价后被修改；先前估价可能依据旧说明。","This evidence was modified after estimates existed; earlier estimates may refer to previous details.")+'</p>':""}
      ${v?.updatedAt&&!preview?'<small class="muted">'+t("最近修改（UTC）","Last updated (UTC)")+' '+esc(v.updatedAt)+'</small>':""}</div>`;
  }
  function show(shell,value,preview=false) {
    if(!shell)return;
    shell.refreshEvidence=()=>{shell.innerHTML=preview?bodyMarkup(value,true):'<h2>'+t("估价信息卡","Valuation evidence")+'</h2>'+bodyMarkup(value)+'<small class="muted">'+t("由创作者提供，未经平台核实；不代表质量认证。","Provided by the creator; not verified or certified by the platform.")+'</small>'};
    shell.refreshEvidence();
  }
  function summary(row) {
    if(!row)return "";
    return `<p class="evidence-snippet" data-evidence-copy><span class="pill" data-evidence-code="${esc(row.context||"")}">${esc(label(row.context)||t("有估价说明","Evidence added"))}</span>
      ${row.snippet?'<span data-evidence-user>'+esc(row.snippet)+(row.snippet.length===90?"…":"")+'</span>':""}
      ${row.priorEstimates?'<small data-evidence-edited>'+t("说明有更新","Evidence updated")+'</small>':""}</p>`;
  }
  function button(id){return `<button type="button" class="secondary" data-evidence-edit="${esc(id)}">${t("编辑估价信息","Edit valuation evidence")}</button>`}
  const route=id=>"/api/me/posts/"+encodeURIComponent(id)+"/evidence";
  async function editor(id) {
    document.querySelector("#evidence-dialog")?.close();
    const d=document.createElement("dialog");d.id="evidence-dialog";d.className="outcome-dialog";d.setAttribute("aria-labelledby","evidence-editor-title");
    d.innerHTML=`<div class="section-title"><h2 id="evidence-editor-title">${t("编辑估价信息","Edit valuation evidence")}</h2><button class="secondary" data-close type="button">${t("关闭","Close")}</button></div><div data-body></div><p data-state role="status" aria-live="polite"></p>`;
    document.body.append(d);d.showModal();const nav=()=>d.close();window.addEventListener("hashchange",nav);
    d.addEventListener("close",()=>{window.removeEventListener("hashchange",nav);d.remove()},{once:true});d.querySelector("[data-close]").onclick=nav;
    const body=d.querySelector("[data-body]"),status=d.querySelector("[data-state]");
    async function load() {
      status.textContent=t("读取中…","Loading…");body.replaceChildren();
      try{
        const {title,category,evidence}=await api(route(id));if(!d.open)return;
        status.textContent="";body.innerHTML=`<h3>${esc(title)}</h3><p class="muted">${t("修改不会清除现有估价。已有估价时会提示旧估价可能基于旧说明。","Edits preserve existing estimates. If any exist, the card flags the change.")}</p><form class="form"><div class="evidence-widget" data-evidence-widget></div><button type="submit" data-evidence-save>${t("保存信息","Save evidence")}</button></form>`;
        const form=body.querySelector("form"),widget=fields(form.querySelector("[data-evidence-widget]"),category,()=>category,evidence);
        form.onsubmit=async e=>{
          e.preventDefault();if(d.dataset.busy)return;d.dataset.busy="1";const save=form.querySelector("button");save.disabled=true;
          try{await api(route(id),{method:"PUT",body:{revision:evidence.revision,evidence:widget.value()}});toast(t("估价信息已保存","Evidence saved"));d.close()}
          catch(e){if(e.status===409){body.replaceChildren();status.textContent=t("信息已变化，请重新读取后编辑。","Evidence changed; reload to edit.");retry()}
            else status.textContent=t("保存失败，请核对信息后重试。","Save failed. Check the information and retry.")}
          finally{save.disabled=false;delete d.dataset.busy}
        };
      }catch(e){if(!d.open)return;status.textContent=e.status===404?t("内容不可编辑。","This post cannot be edited."):t("读取失败，请重试。","Could not load evidence. Retry.");retry()}
    }
    function retry(){const b=document.createElement("button");b.type="button";b.textContent=t("重新读取","Reload");b.onclick=load;body.append(b)}
    load();
  }
  function admin(report) {return (report.evidence_description||report.evidence_limits||report.evidence_context||report.evidence_prior_estimates)
    ?`<details><summary>${t("当前信息卡（非举报时快照）","Current evidence (not report-time snapshot)")}</summary>${bodyMarkup({description:report.evidence_description,limits:report.evidence_limits,context:report.evidence_context,updatedAt:report.evidence_updated_at,priorEstimates:report.evidence_prior_estimates})}</details>`:""}
  document.addEventListener("click",e=>{const target=e.target.closest("[data-evidence-edit]");if(target)editor(target.dataset.evidenceEdit)});
  window.ValueEvidence={fields,preview:(shell,value)=>show(shell,value,true),show,summary,button,admin,refreshLocale(){
    document.querySelectorAll("[data-evidence-widget],[data-evidence-view]").forEach(el=>el.refreshEvidence?.());
    document.querySelectorAll("[data-evidence-edit]").forEach(el=>el.textContent=t("编辑估价信息","Edit valuation evidence"));
    document.querySelectorAll("[data-evidence-code]").forEach(el=>el.textContent=label(el.dataset.evidenceCode)||t("有估价说明","Evidence added"));
    document.querySelectorAll("[data-evidence-edited]").forEach(el=>el.textContent=t("说明有更新","Evidence updated"));
  }};
})();
