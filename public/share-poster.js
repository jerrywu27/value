// Explicitly opened local poster studio. No uploads, analytics, external assets,
// credentials in a poster, arbitrary creator prose, or opponent information.
import QR from "./vendor/qr.js";
const kinds=["playground","practice","duel","estimate","solo-result","duel-result"];
const roundRE=/^[A-Za-z0-9_-]{1,100}~(?:0|[1-9][0-9]{0,14})$/,idRE=/^[A-Za-z0-9_-]{1,100}$/;
const bands=["near","close","apart","wide"];
const isResult=k=>k==="solo-result"||k==="duel-result";
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const assert=(x,msg="unavailable")=>{if(!x)throw Error(msg);};
export function posterURL(origin,locale,option){
 assert(option&&kinds.includes(option.kind),"invalid poster kind");
 const base=new URL(origin);
 assert(["http:","https:"].includes(base.protocol)&&!base.username&&!base.password,"invalid origin");
 const u=new URL("/",base.origin);u.searchParams.set("lang",locale==="en"?"en":"zh-CN");
 const {kind,demo}=option;assert(demo===undefined||typeof demo==="boolean","invalid demo");
 if(kind==="playground"){assert(!demo,"invalid demo");u.hash="playground";}
 else if(kind==="estimate"){
  assert(!demo&&typeof option.id==="string"&&idRE.test(option.id),"invalid public invitation");
  u.pathname="/share/"+option.id;u.searchParams.set("invite","1");
 }else{
  assert(typeof option.round==="string"&&roundRE.test(option.round),"invalid round");
  const params=new URLSearchParams();if(demo===true)params.set("demo","1");params.set("round",option.round);
  u.hash=(kind==="practice"||kind==="solo-result"?"practice":"duel")+"?"+params.toString();
 }
 // All input is the origin + a vetted public route. There is deliberately no
 // option accepting arbitrary URLs, player names, room IDs, or share text.
 assert(u.href.length<=350&&/^[\x21-\x7e]+$/.test(u.href),"link too long");
 return u.href;
}
export function qrMatrix(url){
 const q=QR(0,"M");q.addData(url,"Byte");q.make();
 return Array.from({length:q.getModuleCount()},(_,y)=>Array.from({length:q.getModuleCount()},(_,x)=>q.isDark(y,x)));
}
const texts={
 playground:["游乐场开放题","PLAYGROUND","给直觉","过个秤。","来猜猜生活里的东西值多少。","Weigh your","intuition.","Guess what everyday things are worth."],
 practice:["单人眼力挑战","SOLO CHALLENGE","它到底","值多少？","先猜一猜，再对照群体判断。","What's it","worth?","Guess first, then compare with the crowd."],
 duel:["好友同题挑战","FRIEND CHALLENGE","两把尺子，","同一道题。","各自猜价，看看与群体参照的距离。","Two guesses.","One clue.","Start a fresh duel on this clue."],
 estimate:["独立估价邀请","REAL ESTIMATE INVITE","请来判断","它的价值。","打开公开线索，再决定是否真实估价。","What do","you think?","Read public clues before deciding to estimate."]
};
const resultPhrases={
 near:["直觉和参照","碰了个拳。","0–5% · 很接近参照","Intuition meets","the reference.","0–5% · Near the reference"],
 close:["尺子拐了","一个小弯。","6–15% · 有一点距离","A little bend","in the tape.","6–15% · A little apart"],
 apart:["眼力发现了","另一条路。","16–35% · 有明显距离","A different","route to value.","16–35% · Further apart"],
 wide:["脑洞出门","散了个步。","36% 以上 · 判断距离较大","A scenic route","for intuition.","36%+ · A broader difference"]
};
export function posterModel({origin,locale="zh-CN",option,sandbox=false,now=Date.now()}){
 const kind=option.kind,en=locale==="en",result=isResult(kind),demo=option.demo===true,url=posterURL(origin,locale,option);
 const t=(zh,eng)=>en?eng:zh;
 assert(!demo||sandbox,"demo outside sandbox");
 let badge,lines,sub,band=null;
 if(result){
  assert(bands.includes(option.band),"invalid result band");
  const r=resultPhrases[option.band];badge=t(kind==="solo-result"?"单人匿名练习战报":"好友擂台 · 我的区间",kind==="solo-result"?"SOLO PRACTICE RECAP":"DUEL · MY BAND");
  lines=en?r.slice(3,5):r.slice(0,2);band=en?r[5]:r[2];
  sub=t("我的猜价距群体参照多少？取整，不是认证。","My rounded absolute relative difference; not a verified win.");
 }else{
  const r=texts[kind];badge=r[en?1:0];lines=en?r.slice(5,7):r.slice(2,4);sub=r[en?7:4];
 }
 const scope=demo?t("隔离模拟 · 预设数据","ISOLATED SIMULATION · PRESET DATA"):sandbox?t("公开体验区 · 测试数据","SANDBOX · TEST DATA"):t("WORTHER · 值不值","WORTHER · COMMUNITY");
 const action=kind==="estimate"?t("扫码阅读公开线索","SCAN PUBLIC CLUES"):kind==="playground"?t("扫码进入游乐场","SCAN TO PLAY"):t("扫码尝试同一道题","SCAN SAME CLUE");
 const note=kind==="estimate"?t("独立估价邀请，不是交易或付款。","Independent estimation, not an order or payment."):t("练习对照，不是成交价或真实价值认证。","Practice comparison, not a verified value or sale.");
 const expiry=t("图片为快照，下载后无法撤回。以扫码实时状态为准。","Image snapshot cannot be recalled. Check the live link.");
 const timestamp=new Date(now+8*3600000).toISOString().slice(0,16).replace("T"," ")+" UTC+8";
 // Explicit projection: no private input/amount, title, room ID, role, score or
 // user's generated text, even if the caller's option object contains them.
 return {url,locale:en?"en":"zh-CN",kind,badge,lines,sub,band,scope,action,note,expiry,timestamp,host:new URL(url).host,
   palette:kind==="estimate"?"#ffe8bc":result?"#ded4ff":"#ccff65",result,demo,sandbox};
}
async function fetchJson(path,signal,fixture){
 const res=await fetch(path,{credentials:"omit",cache:"no-store",signal,referrerPolicy:"no-referrer"});
 assert(res.ok);if(fixture)assert(res.headers.get("x-community-mode")==="sandbox"&&res.headers.get(fixture[0])===fixture[1]);
 return res.json();
}
async function validate(option,signal){
 assert(!bootPending&&!catalogOnly);
 if(isResult(option.kind)){
  assert(typeof option.verify==="function");
  assert(await option.verify(signal));return option.kind+":"+option.round+":"+option.band;
 }
 if(option.kind==="playground"){
  const r=await fetchJson("/api/readiness",signal);assert(r?.ready===true&&["local","sandbox","public"].includes(r.releaseMode));return r.releaseMode;
 }
 if(option.kind==="estimate"){
  const row=await fetchJson("/api/invitation/"+encodeURIComponent(option.id),signal);
  assert(row.id===option.id&&Number.isSafeInteger(row.version));return "invite:"+row.id+"~"+row.version;
 }
 const duel=option.kind==="duel",demo=option.demo===true,prefix=demo?(duel?"/api/practice-duel-demo/":"/api/practice-demo/"):"/api/practice/";
 const fixture=demo?(duel?["x-duel-fixture","synthetic-duel"]:["x-practice-fixture","synthetic-walkthrough"]):null;
 const row=await fetchJson(prefix+"card?round="+encodeURIComponent(option.round),signal,fixture);
 assert(row.round===option.round);return "round:"+row.round;
}
function fillRound(ctx,x,y,w,h,r,color,stroke){
 ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
 ctx.fillStyle=color;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=3;ctx.stroke();}
}
const family='system-ui,-apple-system,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
function fit(ctx,text,x,y,max,size,color,weight=800){
 ctx.font=weight+" "+size+"px "+family;
 while(size>20&&ctx.measureText(text).width>max){size-=2;ctx.font=weight+" "+size+"px "+family;}
 ctx.fillStyle=color;ctx.fillText(text,x,y);
}
function wrap(ctx,text,x,y,max,size,lineHeight,color,weight=600){
 ctx.font=weight+" "+size+"px "+family;ctx.fillStyle=color;
 // Measure each code point; break English at spaces when possible, CJK at
 // natural character boundaries. Fixed copy and a bounded domain never clip.
 let line="",rows=[];
 for(const ch of text){if(line&&ctx.measureText(line+ch).width>max){const space=line.lastIndexOf(" ");if(space>0){rows.push(line.slice(0,space));line=line.slice(space+1)+ch;}else{rows.push(line);line=ch;}}else line+=ch;}
 if(line)rows.push(line);for(const [i,l] of rows.entries())ctx.fillText(l,x,y+i*lineHeight);return rows.length;
}
async function loadMark(){
 const img=new Image();img.decoding="async";img.src="/play-mark.svg";
 // One same-origin original asset. A missing asset cannot silently produce a
 // partially branded poster; the user gets a retryable error.
 if(typeof img.decode==="function")await img.decode();else await new Promise((ok,no)=>{img.onload=ok;img.onerror=no;});
 return img;
}
async function makePNG(model){
 const image=await loadMark(),canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1440;
 const ctx=canvas.getContext("2d",{alpha:false});assert(ctx,"canvas unavailable");ctx.textBaseline="alphabetic";
 const ink="#16251a",muted="#3d5038",paper="#f9f8ed";
 ctx.fillStyle="#111b14";ctx.fillRect(0,0,1080,1440);fillRound(ctx,34,34,1012,1372,54,model.palette);
 // Original diagonal ticket marks, contained in border.
 ctx.save();ctx.beginPath();ctx.rect(48,48,984,692);ctx.clip();ctx.strokeStyle="#ffffff45";ctx.lineWidth=4;
 for(let i=600;i<1470;i+=60){ctx.beginPath();ctx.moveTo(i,48);ctx.lineTo(i-560,740);ctx.stroke();}ctx.restore();
 fit(ctx,"WORTHER  /  PRICE PLAY",84,112,820,32,ink,850);
 fillRound(ctx,84,145,912,72,16,ink);
 fit(ctx,model.scope,108,192,865,32,"#f1ffd6",760);
 fit(ctx,model.badge,84,282,680,38,ink,750);
 ctx.drawImage(image,696,282,296,230);
 const size=model.locale==="en"?72:88;
 fit(ctx,model.lines[0],84,391,610,size,ink,850);
 fit(ctx,model.lines[1],84,496,610,size,ink,850);
 wrap(ctx,model.sub,84,570,910,36,48,ink,650);
 if(model.band){
  fillRound(ctx,84,642,912,77,18,ink);
  fit(ctx,model.band,107,692,865,37,"#f1ffd6",750);
 }else{
  fit(ctx,model.kind==="estimate"?(model.sandbox?(model.locale==="en"?"TEST ESTIMATE":"体验区测试估价"):(model.locale==="en"?"REAL COMMUNITY ESTIMATE":"正式社区估价")):(model.locale==="en"?"NO STAKES · JUST PRACTICE":"无赌注 · 仅练习"),84,693,900,38,ink,750);
 }
 ctx.save();ctx.beginPath();ctx.setLineDash([13,12]);ctx.strokeStyle="#527238";ctx.lineWidth=3;ctx.moveTo(84,760);ctx.lineTo(996,760);ctx.stroke();ctx.restore();
 fillRound(ctx,68,790,944,450,34,paper,"#879a75");
 const matrix=qrMatrix(model.url),n=matrix.length,unit=Math.floor(400/(n+8));assert(unit>=3,"QR size");
 const side=unit*(n+8),qx=92+Math.floor((410-side)/2),qy=814+Math.floor((410-side)/2);
 ctx.fillStyle="#fff";ctx.fillRect(qx,qy,side,side);ctx.fillStyle="#121712";
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(matrix[y][x])ctx.fillRect(qx+(x+4)*unit,qy+(y+4)*unit,unit,unit);
 fit(ctx,model.action,540,879,438,38,ink,850);
 wrap(ctx,model.locale==="en"?"Open the public link. The image contains no prices, names or duel access code.":"扫码走公开入口。海报不附金额、姓名或私局凭证。",540,942,420,32,43,ink,650);
 wrap(ctx,model.host.length<=64?model.host:(model.locale==="en"?"The QR encodes the full public URL.":"二维码包含完整公开地址。"),540,1111,415,24,31,muted,600);
 fit(ctx,(model.locale==="en"?"Created on device · ":"本机生成 · ")+model.timestamp,84,1294,910,29,ink,700);
 fit(ctx,model.note,84,1342,910,29,ink,700);
 fit(ctx,model.expiry,84,1384,910,25,ink,600);
 const blob=await new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error("PNG unavailable")),"image/png"));
 assert(blob.type==="image/png"&&blob.size<=6*1024*1024,"PNG too large");return blob;
}
let studio=null,serial=0;
export function openStudio(anchor,locale,choices){
 studio?.close();const en=locale==="en",t=(zh,eng)=>en?eng:zh;
 const sandbox=document.querySelector("#sandbox-info")?.hidden===false;
 assert(!bootPending&&!catalogOnly&&Array.isArray(choices)&&choices.length>0&&choices.length<=2);
 const options=choices.map(o=>({option:o,model:posterModel({origin:location.origin,locale,option:o,sandbox})}));
 const dlg=el("dialog",null,"poster-studio");dlg.dataset.posterStudio="";dlg.id="poster-studio-"+(++serial);studio=dlg;
 const h=el("h2",t("眼力海报工作台","Price poster studio"));h.id=dlg.id+"-title";dlg.setAttribute("aria-labelledby",h.id);
 const description=el("p",t("本机制作 PNG，不上传、不代发。选择公开挑战海报或自愿分享自己的粗区间。海报没有姓名、原帖正文、具体金额或私局入口。","Create a PNG here, without uploads or automatic posting. Choose a public challenge or opt in to your own broad result band. No names, listing text, exact prices or private duel links."),"poster-explainer");
 const form=el("form",null,"poster-design-form"),fieldset=el("fieldset"),legend=el("legend",t("选择海报内容","Choose poster content"));fieldset.append(legend);
 let selected=0,seq=0,controller=null,objectURL=null,state=null;
 const checkbox=el("input");checkbox.type="checkbox";const consent=el("label",null,"poster-consent");
 consent.append(checkbox,el("span",t("我愿意公开自己的粗区间。图片下载后无法撤回；不代表平台认证或真实价值。","I opt in to sharing my own broad band. A saved image cannot be recalled; it is not a verified appraisal.")));
 const radios=[];for(const [i,{model}] of options.entries()){
  const label=el("label",null,"poster-option"),radio=el("input");radio.type="radio";radio.name=dlg.id+"-mode";radio.value=String(i);radio.checked=i===0;
  radio.onchange=()=>{selected=i;checkbox.checked=false;reset();paintMode();};radios.push(radio);label.append(radio,el("span",model.badge));fieldset.append(label);
 }
 const go=el("button",t("核对并生成 PNG","Verify and make PNG"));go.type="submit";
 const status=el("p");status.setAttribute("role","status");status.dataset.posterStatus="";
 const preview=el("div",null,"poster-preview");preview.dataset.posterPreview="";
 const actions=el("div",null,"poster-actions");
 const urlField=el("textarea");urlField.readOnly=true;urlField.setAttribute("aria-label",t("公开海报链接","Public poster link"));urlField.hidden=true;
 const button=(label,fn)=>{const b=el("button",label,"secondary");b.type="button";b.onclick=fn;return b;};
 const download=button(t("核对后下载 PNG","Verify and download PNG"),()=>send("download"));
 const copy=button(t("核对后复制公开链接","Verify and copy public link"),()=>send("copy"));
 const share=button(t("核对后打开系统分享","Verify and open share sheet"),()=>send("share"));
 const close=button(t("关闭","Close"),()=>dlg.close());close.classList.add("poster-close");
 actions.append(download,copy,share);const footer=el("p",t("图片仅是生成时的练习或邀请快照；保存后的文件无法远程撤回。接收方扫码时仍须核对当前状态。","An image is a snapshot of the practice or invitation at creation. Saved files cannot be remotely recalled. Recipients should check the live link."),"poster-explainer");
 const heading=el("div",null,"poster-heading");heading.append(h,close);dlg.append(heading,description,form,status,preview,actions,urlField,footer);form.append(fieldset,consent,go);
 function active(){return dlg.isConnected&&dlg.open&&anchor.isConnected;}
 function clearPreview(){if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null;}state=null;preview.replaceChildren();actions.hidden=true;urlField.value="";urlField.hidden=true;}
 function reset(){seq++;controller?.abort();clearPreview();status.textContent="";go.disabled=false;fieldset.disabled=false;checkbox.disabled=false;}
 function paintMode(){const result=options[selected].model.result;consent.hidden=!result;checkbox.required=result;go.textContent=t("核对并生成 PNG","Verify and make PNG");}
 function busy(flag){go.disabled=flag;fieldset.disabled=flag;checkbox.disabled=flag;for(const b of [download,copy,share])b.disabled=flag;}
 function fail(){reset();status.textContent=t("当前线索或对决无法核对（可能已下架、变更、撤回或网络中断）。不保存旧海报，请重新生成。","The source or duel cannot be verified (removed, changed, withdrawn or offline). No stale poster is exported. Generate again.");}
 async function prepare(){
  reset();if(options[selected].model.result&&!checkbox.checked){status.textContent=t("请先明确选择公开自己的区间。","Opt in to sharing your band first.");return;}
  const option=options[selected].option,task=++seq;controller=new AbortController();const signal=controller.signal;busy(true);status.textContent=t("正在核对并在本机绘制…","Verifying and drawing on this browser…");
  try{
   const fingerprint=await validate(option,signal);
   const model=posterModel({origin:location.origin,locale,option,sandbox});
   const blob=await makePNG(model);if(!active()||seq!==task)return;
   // Asset load/render may take time. Don't show a stale preview if changed
   // while drawing, even before download. Verify exactly the original scope.
   assert(fingerprint===await validate(option,signal));if(!active()||seq!==task)return;
   state={blob,model,fingerprint,option};objectURL=URL.createObjectURL(blob);
   const img=el("img");img.src=objectURL;img.alt=[model.badge,...model.lines,model.band,model.scope,model.note].filter(Boolean).join(" · ");img.width=1080;img.height=1440;img.dataset.posterImage="";
   preview.append(img,el("p",model.scope+" · "+model.timestamp,"poster-explainer"));urlField.value=model.url;urlField.hidden=false;
   actions.hidden=false;share.hidden=true;try{share.hidden=!(typeof navigator.share==="function"&&typeof navigator.canShare==="function"&&navigator.canShare({files:[new File([blob],"worther-price-play.png",{type:"image/png"})]}));}catch{/* keep download and copy available */}
   status.textContent=t("海报已生成。核对后可保存或分享。","Poster ready. Verify again to save or share.");busy(false);
  }catch{if(active()&&seq===task)fail();}
 }
 form.onsubmit=e=>{e.preventDefault();void prepare();};
 checkbox.onchange=()=>{if(!checkbox.checked&&options[selected].model.result)reset();};
 async function send(mode){
  if(!state||!active())return;const snapshot=state,task=++seq;controller?.abort();controller=new AbortController();busy(true);
  status.textContent=t("正在重新核对…","Checking the live source again…");
  try{assert(snapshot.fingerprint===await validate(snapshot.option,controller.signal));if(!active()||seq!==task||state!==snapshot)return;}
  catch{if(active()&&seq===task)fail();return;}
  try{
   if(mode==="download"){
    const a=el("a");a.href=objectURL;a.download="worther-price-play.png";dlg.append(a);a.click();a.remove();
    status.textContent=t("已请求下载 PNG；保存后由你决定如何分享。","PNG download requested; you decide where to share it.");
   }else if(mode==="copy"){
    try{await navigator.clipboard.writeText(snapshot.model.url);status.textContent=t("公开链接已复制。","Public link copied.");}
    catch{urlField.focus();urlField.select();status.textContent=t("请手动复制公开链接。","Copy the public link manually.");}
   }else{
    const file=new File([snapshot.blob],"worther-price-play.png",{type:"image/png"});
    if(!navigator.canShare({files:[file]}))throw Error("unsupported");
    await navigator.share({files:[file],title:snapshot.model.badge});status.textContent=t("系统分享已返回。","Share sheet returned.");
   }
  }catch(e){if(active()&&e.name!=="AbortError")status.textContent=t("系统分享不可用，请下载 PNG 后自行分享。","System sharing is unavailable; download the PNG to share yourself.");}
  finally{if(active()&&seq===task)busy(false);}
 }
 function cleanup(){seq++;controller?.abort();clearPreview();window.removeEventListener("hashchange",routeChanged);window.removeEventListener("pagehide",routeChanged);document.removeEventListener("visibilitychange",visibility);dlg.remove();if(studio===dlg)studio=null;if(anchor.isConnected)anchor.focus({preventScroll:true});}
 function routeChanged(){if(dlg.open)dlg.close();}
 function visibility(){if(document.hidden)return;if(!anchor.isConnected){routeChanged();return;}if(!state)return;const s=state,task=seq;void validate(s.option,new AbortController().signal).then(v=>{if(active()&&seq===task&&v!==s.fingerprint)fail();}).catch(()=>{if(active()&&seq===task)fail();});}
 dlg.addEventListener("close",cleanup,{once:true});window.addEventListener("hashchange",routeChanged);window.addEventListener("pagehide",routeChanged);document.addEventListener("visibilitychange",visibility);
 document.body.append(dlg);clearPreview();paintMode();dlg.showModal();radios[0].focus();
}
