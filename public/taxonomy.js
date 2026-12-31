// Stable controlled identifiers shared by browser and Worker. Never infer
// classification from historical text, model names, valuations or ownership.
export const TAXONOMY=Object.freeze({
 "闲置好物":Object.freeze([
  ["goods-digital","数码电子","Electronics"],["goods-home","家居日用","Home & daily life"],["goods-fashion","服饰配件","Clothing & accessories"],
  ["goods-sport","运动户外","Sport & outdoors"],["goods-books","书籍收藏","Books & collectibles"],["goods-tools","工具器材","Tools & equipment"]]),
 "技能服务":Object.freeze([
  ["service-design","设计与内容","Design & content"],["service-tech","技术与数据","Technology & data"],["service-education","教学与语言","Education & languages"],
  ["service-business","商务协作","Business assistance"],["service-local","生活与本地服务","Local & everyday services"],["service-repair","维修与制作","Repair & fabrication"]]),
 "奇怪需求":Object.freeze([
  ["request-sourcing","寻物与采购","Sourcing & finding"],["request-creative","定制与创意","Custom & creative projects"],
  ["request-help","协助与代办","Assistance & errands"],["request-advice","咨询与体验","Advice & experiences"]])
});
export function validSubcategory(category,value,filter=false){
 return typeof value==="string"&&(value===""||(Object.hasOwn(TAXONOMY,category)&&
   ((filter&&value==="unclassified")||TAXONOMY[category].some(row=>row[0]===value))));
}
export function subcategoryLabel(category,value,locale){
 if(value===""||value==="unclassified"||!value)return locale==="en"?"Unclassified":"未细分";
 const row=Object.hasOwn(TAXONOMY,category)&&TAXONOMY[category].find(r=>r[0]===value);
 return row?row[locale==="en"?2:1]:"";
}
if(typeof window!=="undefined"){
 const t=(zh,en)=>uiLocale==="en"?en:zh;
 const fill=(select,category,value="",filter=false)=>{
  const known=Object.hasOwn(TAXONOMY,category);
  const rows=known?TAXONOMY[category]:[];
  select.replaceChildren(new Option(filter?t("全部子类","All subcategories"):t("暂不细分","Leave unclassified"),""));
  if(filter&&known)select.add(new Option(t("未细分","Unclassified"),"unclassified"));
  for(const r of rows)select.add(new Option(r[uiLocale==="en"?2:1],r[0]));
  select.disabled=!known;select.value=validSubcategory(category,value,filter)?value:"";
 };
 const label=(category,value)=>subcategoryLabel(category,value,uiLocale);
 const button=id=>'<button type="button" class="secondary" data-taxonomy-edit="'+esc(id)+'">'+t("补充细分类","Edit subcategory")+'</button>';
 async function edit(id){
  const dialog=document.createElement("dialog");
  dialog.className="panel taxonomy-dialog";
  dialog.innerHTML='<section><h2>'+t("补充细分类","Edit subcategory")+'</h2><p class="muted" role="status" data-tax-status></p><div data-tax-body></div><button type="button" class="secondary" data-tax-close>'+t("关闭","Close")+'</button></section>';
  document.body.append(dialog);dialog.showModal();
  const close=()=>dialog.close();dialog.querySelector("[data-tax-close]").onclick=close;
  window.addEventListener("hashchange",close);
  dialog.addEventListener("close",()=>{window.removeEventListener("hashchange",close);dialog.remove()},{once:true});
  const status=dialog.querySelector("[data-tax-status]"),body=dialog.querySelector("[data-tax-body]"),path="/api/me/posts/"+encodeURIComponent(id)+"/taxonomy";
  const load=async()=>{
   status.textContent=t("正在核对资料…","Checking current classification…");body.replaceChildren();
   try{
    const d=await api(path);if(!dialog.isConnected)return;
    status.textContent="";
    body.innerHTML='<p data-evidence-user>'+esc(d.title)+'</p><form><label>'+t("细分类（可选）","Subcategory (optional)")+'<select name="subcategory"></select></label><p class="muted">'+t("更改分类不会产生新发布提醒；已有估价时会标记资料变更，旧估价不进入同规格研究样本。","Changing classification does not create a new-post alert. If estimates already exist, a context-change warning excludes old estimates from comparable research.")+'</p><button type="submit">'+t("保存细分类","Save subcategory")+'</button></form>';
    const form=body.querySelector("form");fill(form.elements.subcategory,d.category,d.subcategory);
    const save=form.querySelector("button");
    form.onsubmit=async e=>{
     e.preventDefault();if(save.disabled)return;save.disabled=true;
     try{await api(path,{method:"PUT",body:{subcategory:form.elements.subcategory.value,revision:d.revision}});close();toast(t("细分类已保存","Subcategory saved"));if(currentPage==="space")renderSpace();}
     catch(err){if(dialog.isConnected){save.disabled=false;status.textContent=err.status===409?t("资料已被更新，请重新核对。","Classification changed. Review the latest version."):t("无法保存，请重试。","Could not save. Retry.");if(err.status===409){const retry=document.createElement("button");retry.type="button";retry.textContent=t("重新读取","Reload");retry.onclick=load;status.appendChild(retry);}}}
    };
   }catch{if(dialog.isConnected){status.textContent=t("无法读取细分类。","Could not load classification.");const b=document.createElement("button");b.textContent=t("重试","Retry");b.onclick=load;body.appendChild(b);}}
  };
  void load();
 }
 document.addEventListener("click",e=>{const b=e.target.closest("[data-taxonomy-edit]");if(b)void edit(b.dataset.taxonomyEdit);});
 function refreshLocale(){
  for(const [id,parent] of [["subcategory","category"],["subcategoryFilter","filter"]]){
    const select=document.getElementById(id),category=document.getElementById(parent);
    if(select&&category){
      fill(select,category.value,select.value,id==="subcategoryFilter");
      const text=select.closest("label")?.querySelector("[data-taxonomy-label]");
      if(text)text.textContent=id==="subcategory"?t("细分类（可选）","Subcategory (optional)"):t("细分类","Subcategory");
      if(id==="subcategoryFilter")select.setAttribute("aria-label",t("按细分类筛选","Filter by subcategory"));
    }
  }
  const r=document.querySelector("#researchLab form");
  if(r?.elements.subcategory){fill(r.elements.subcategory,r.elements.category.value,r.elements.subcategory.value,true);const text=r.querySelector("[data-taxonomy-label]");if(text)text.textContent=t("细分类","Subcategory")}
  for(const el of document.querySelectorAll("[data-tax-category]"))el.textContent=label(el.dataset.taxCategory,el.dataset.taxValue);
 }
 window.ValueTaxonomy={fill,label,button,refreshLocale};
}
