export function comparisonBand(mine,median){
 if(!Number.isSafeInteger(mine)||mine<=0||!Number.isSafeInteger(median)||median<=0)throw Error("invalid reference");
 const n=Math.round(Math.abs(mine-median)*100/median);
 return n<=5?"near":n<=15?"close":n<=35?"apart":"wide";
}
// Tiny entry shared by lazy routes. The canvas/QR bundle loads only on click.
export async function openPoster(button,locale,choices){
 if(!button?.isConnected||button.disabled)return;
 const text=button.textContent;
 button.disabled=true;
 try{
  const {openStudio}=await import("./share-poster.js");
  if(button.isConnected)openStudio(button,locale,choices);
 }catch{
  if(button.isConnected){
   const error=document.createElement("span");error.className="muted";error.setAttribute("role","status");
   error.textContent=locale==="en"?"Poster studio could not load. Try again.":"海报工作台暂时打不开，请重试。";
   button.parentElement.querySelector("[data-poster-load-error]")?.remove();error.dataset.posterLoadError="";button.after(error);
  }
 }finally{if(button.isConnected){button.disabled=false;button.textContent=text;}}
}
export function posterTrigger(locale,choices,label){
 const button=document.createElement("button");button.type="button";button.className="secondary poster-trigger";
 button.dataset.posterTrigger="";button.textContent=label||(locale==="en"?"Make a share poster":"制作分享海报");
 button.onclick=()=>openPoster(button,locale,choices);return button;
}
