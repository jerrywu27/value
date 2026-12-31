// On return, recheck current visibility from the server. No read receipt or private storage.
let suspended=false;
const hide=()=>{const p=document.querySelector('[data-field-state]');if(p){p.hidden=true;suspended=true}};
const resume=()=>{if(suspended&&!document.hidden){suspended=false;location.reload()}};
document.addEventListener('visibilitychange',()=>document.hidden?hide():resume());
addEventListener('pagehide',hide);
addEventListener('pageshow',e=>{if(e.persisted){hide();resume()}});
