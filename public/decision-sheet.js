(() => {
 const tools=document.querySelector('[data-tools]'),en=document.documentElement.lang==='en';
 if(!tools)return; const t=(a,b)=>en?b:a, msg=tools.querySelector('output'), canon=document.querySelector('link[rel=canonical]').href;
 tools.hidden=false;
 async function copy(value) {
  msg.replaceChildren();
  try {await navigator.clipboard.writeText(value);msg.textContent=t('已复制。','Copied.');}
  catch{const input=document.createElement('textarea');input.readOnly=true;input.rows=4;input.value=value;input.setAttribute('aria-label',t('选择文字手动复制','Select to copy manually'));msg.append(input);input.focus();input.select();}
 }
 tools.querySelector('[data-copy]').onclick=()=>{const all=[...document.querySelectorAll('[data-branch]')],opened=all.filter(x=>x.open),rows=opened.length?opened:all;
 const text=[document.querySelector('h1').textContent,...rows.map(r=>r.querySelector('h2').textContent+'\n'+r.querySelector('[data-action]').textContent+'\n'+r.querySelector('.source a').href),document.querySelector('.scope p').textContent,document.querySelector('.scope small').textContent,canon].join('\n\n');void copy(text)};
 tools.querySelector('[data-share]').onclick=async()=>{msg.replaceChildren();if(navigator.share)try{await navigator.share({title:document.querySelector('h1').textContent,url:canon});return}catch(e){if(e.name==='AbortError')return}await copy(canon)};
})();
