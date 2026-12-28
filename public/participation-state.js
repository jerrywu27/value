// Advisory presentation gate only. The Worker must still authorize each mutation atomically.
const loopback=h=>['127.0.0.1','localhost','[::1]'].includes(h);
export function classifyParticipation(value,host=''){
 if(!value||typeof value.ready!=='boolean'||value.error||typeof value.sandbox!=='boolean')return 'unknown';
 if(value.releaseMode==='catalog')return !value.sandbox?'limited':'unknown';
 if(value.releaseMode==='sandbox'&&value.sandbox)return value.ready?'open':'limited';
 if(value.releaseMode==='local'&&!value.sandbox&&loopback(host))return value.ready?'open':'limited';
 if(value.releaseMode==='public'&&!value.sandbox&&value.ready)return 'open';
 return 'unknown';
}
let pending=null,last='unknown',at=-Infinity,generation=0;
export function invalidateParticipation(state='unknown'){generation++;pending=null;last=state==='limited'?'limited':'unknown';at=-Infinity}
export async function checkParticipation({force=false}={}){
 if(pending)return pending;if(!force&&last==='open'&&performance.now()-at<15000)return 'open';
 const v=generation,ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
 const p=(async()=>{let state='unknown';try{const r=await fetch('/api/readiness',{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:ctrl.signal});if(r.ok)state=classifyParticipation(await r.json(),location.hostname)}catch{}finally{clearTimeout(timer)}
  if(v!==generation)return last==='open'?'unknown':last;last=state;at=performance.now();return state})();
 pending=p;try{return await p}finally{if(pending===p)pending=null}
}
