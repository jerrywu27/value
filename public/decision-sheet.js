(() => {
 const tools=document.querySelector('[data-tools]'),en=document.documentElement.lang==='en';
 if(!tools)return; const t=(a,b)=>en?b:a, msg=tools.querySelector('output'), canon=document.querySelector('link[rel=canonical]').href;
 const stamp=document.querySelector('[data-review-state]'),start=performance.now(),wall=Date.now();
 function update(){if(!stamp)return;const elapsed=Math.max(0,performance.now()-start,Date.now()-wall),left=Number(stamp.dataset.cutoff)-Number(stamp.dataset.server)-elapsed;
 if(left<=0&&stamp.dataset.reviewState==='checked'){stamp.textContent=stamp.dataset.after;stamp.dataset.reviewState=stamp.dataset.afterState}return left}
 function tick(){const left=update();if(left>0)setTimeout(tick,Math.min(2147480000,Math.ceil(left)+10))}
 tick();document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()});window.addEventListener('pageshow',update);
 tools.hidden=false;
 async function copy(value) {
  msg.replaceChildren();
  try {await navigator.clipboard.writeText(value);msg.textContent=t('已复制。','Copied.');}
  catch{const input=document.createElement('textarea');input.readOnly=true;input.rows=4;input.value=value;input.setAttribute('aria-label',t('选择文字手动复制','Select to copy manually'));msg.append(input);input.focus();input.select();}
 }
 // Only URLs rendered from registered editorial entries are transmitted.
 const slip=tools.querySelector('[data-share-check]');
 if(slip){
  slip.onclick=async()=>{
   update();msg.replaceChildren();
   const url=slip.dataset.url;
   if(navigator.share)try{
    await navigator.share({title:document.querySelector('meta[property="og:title"]').content,text:stamp.textContent,url});return;
   }catch(e){if(e.name==='AbortError')return}
   await copy(url);
  };
  return;
 }
 tools.querySelector('[data-copy]').onclick=()=>{update();const all=[...document.querySelectorAll('[data-branch]')],opened=all.filter(x=>x.open),rows=opened.length?opened:all;
 const text=[document.querySelector('h1').textContent,stamp.textContent,...rows.map(r=>r.querySelector('h2').textContent+'\n'+r.querySelector('[data-action]').textContent+'\n'+r.querySelector('.source a').href),document.querySelector('.scope p').textContent,document.querySelector('.scope small').textContent,canon].join('\n\n');void copy(text)};
 tools.querySelector('[data-share]').onclick=async()=>{update();msg.replaceChildren();if(navigator.share)try{await navigator.share({title:document.querySelector('h1').textContent,text:stamp.textContent,url:canon});return}catch(e){if(e.name==='AbortError')return}await copy(canon)};
})();
