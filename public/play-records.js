// Browser-only convenience links. No score, raw guess, title, identity,
// participant secret, cross-device sync, or requests to recover a local entry.
const SOLO="value_price_practice_done_v1",DUELS="value_practice_duel_links_v1";
const roundPattern=/^[A-Za-z0-9_-]{1,100}~(?:0|[1-9][0-9]{0,14})$/,idPattern=/^[a-f0-9]{32}$/;
const key=(base,demo)=>base+(demo?"_demo":"");
function read(storage,k){try{const data=JSON.parse(storage.getItem(k));return Array.isArray(data)?data:[];}catch{return [];}}
function write(storage,k,data){try{if(data.length)storage.setItem(k,JSON.stringify(data));else storage.removeItem(k);}catch{/* private browsers may disallow storage */}}
function store(){try{return globalThis.localStorage;}catch{return undefined;}}
export function practiceHistory(demo=false,storage=store()){
  return [...new Set(read(storage,key(SOLO,demo)).filter(s=>typeof s==="string"&&roundPattern.test(s)))].slice(-60);
}
export function rememberPractice(round,demo=false,storage=store()){
  if(roundPattern.test(String(round)))write(storage,key(SOLO,demo),[...practiceHistory(demo,storage).filter(x=>x!==round),round].slice(-60));
}
export function clearPractice(demo=false,storage=store()){write(storage,key(SOLO,demo),[]);}
export function duelHistory(demo=false,storage=store(),now=Date.now()){
  const k=key(DUELS,demo),raw=read(storage,k),seen=new Set(),rows=[];
  for(const value of raw){
    if(!value||typeof value.id!=="string"||!idPattern.test(value.id)||!Number.isSafeInteger(value.expires)||value.expires<=now||value.expires>now+86400000||seen.has(value.id))continue;
    // Project the two allowed fields; even malformed storage never becomes UI/share content.
    seen.add(value.id);rows.push({id:value.id,expires:value.expires});
    if(rows.length===6)break;
  }
  if(JSON.stringify(rows)!==JSON.stringify(raw))write(storage,k,rows);
  return rows;
}
export function rememberDuel(data,demo=false,storage=store(),now=Date.now()){
  // The caller has just reopened server-authoritative state with its scoped
  // HTTP-only cookie. An invitation/visitor response is never saved.
  if(!["host","guest"].includes(data?.role)||!["waiting","complete"].includes(data.state)||typeof data.id!=="string"||!idPattern.test(data.id))return;
  const expires=Date.parse(data.expiresAt);
  if(!Number.isSafeInteger(expires)||expires<=now||expires>now+86400000)return;
  write(storage,key(DUELS,demo),[{id:data.id,expires},...duelHistory(demo,storage,now).filter(x=>x.id!==data.id)].slice(0,6));
}
export function forgetDuel(id,demo=false,storage=store(),now=Date.now()){
  write(storage,key(DUELS,demo),duelHistory(demo,storage,now).filter(x=>x.id!==id));
}
export function clearDuels(demo=false,storage=store()){write(storage,key(DUELS,demo),[]);}
