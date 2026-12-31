import {promptFor, rotationIndex} from './everyday-choices.js';

// IDs are printed in invitations. Append a new set rather than reordering
// existing questions or swapping the two options on any published question.
export const themes=[
 ['meal','饭搭子','Eating out','queue mystery pot'],
 ['trip','旅行搭子','On the road','coast camera detour'],
 ['weekend','周末搭子','A free weekend','live sunrise clay'],
 ['home','一起过日子','At home','flowers sweater lamp']
].map(([id,zh,en,ids])=>({id,name:[zh,en],ids:ids.split(' ')}));

const mixes=[
 'sunrise camera pot','flowers live detour','mystery lamp clay',
 'camera pot queue','live detour coast','lamp clay sweater',
 'pot queue sunrise','detour coast flowers','clay sweater mystery',
 'queue sunrise camera','coast flowers live','sweater mystery lamp'
].map((s,i)=>{
 const n=String(i+1).padStart(2,'0');
 return {id:'mix'+n,name:['随手三题 '+n,'Mix '+n],ids:s.split(' ')};
});
export const sets=[...themes,...mixes];
export const trioFor=id=>sets.find(deck=>deck.id===id);
export const dailyTrio=(now=Date.now())=>mixes[rotationIndex(mixes.length,now)];
export const validPicks=value=>typeof value==='string'&&/^[01]{6}$/.test(value);
export function trioPath(id,loc,picks=null){
 if(!trioFor(id)||picks!==null&&!validPicks(picks))throw Error('Invalid set');
 return '/life/trio/'+id+'?lang='+(loc==='en'?'en':'zh-CN')+(picks===null?'':'#with='+id+'.'+picks);
}
export function readTrio(url){
 const id=/^\/life\/trio\/([a-z0-9]+)\/?$/.exec(url.pathname)?.[1];
 const deck=trioFor(id);
 if(!deck||['with','pair','choice','picks'].some(k=>url.searchParams.has(k)))return null;
 if(!url.hash)return {deck,peer:null};
 const pair=/^#with=([a-z0-9]+)\.([01]{6})$/.exec(url.hash);
 return pair&&pair[1]===id ? {deck,peer:pair[2]} : null;
}

// One match means choosing alike under one of the six conditions.
// Prefer a point of disagreement that only appeared after the twist.
export function compareTrio(id,mine,peer=null){
 const deck=trioFor(id);
 if(!deck||!validPicks(mine)||(peer!==null&&!validPicks(peer)))throw Error('Incomplete answers');
 const rows=deck.ids.map((qid,k)=>{
  const m=mine.slice(k*2,k*2+2), f=peer?.slice(k*2,k*2+2);
  return {prompt:promptFor(qid),mine:m,peer:f,changed:m[0]!==m[1],
   matches:f===undefined?null:[m[0]===f[0],m[1]===f[1]]};
 });
 const divergence=peer&&(rows.find(r=>r.matches[0]&&!r.matches[1])||rows.find(r=>!r.matches.every(Boolean)));
 const topic=divergence||rows.find(r=>r.changed)||rows[0];
 return {rows,topic,changes:rows.filter(r=>r.changed).length,
  same:peer===null?null:rows.flatMap(r=>r.matches).filter(Boolean).length};
}

// Per-set keys avoid overwriting other tabs' choices. Store only after a
// deliberate save, never the visitor's URL, friend's picks or profile.
const prefix='worther_trio_v1_',lifetime=30*86400000;
export function readMine(id,now=Date.now()){
 if(!trioFor(id))return null;
 try{
  const raw=localStorage.getItem(prefix+id);
  if(raw===null)return null;
  const record=JSON.parse(raw);
  if(validPicks(record?.picks)&&Number.isSafeInteger(record.saved)&&record.saved<=now&&now-record.saved<lifetime)
   return {picks:record.picks,saved:record.saved};
  localStorage.removeItem(prefix+id);
 }catch{}
 return null;
}
export function saveMine(id,picks,now=Date.now()){
 if(!trioFor(id)||!validPicks(picks))return false;
 try{
  localStorage.setItem(prefix+id,JSON.stringify({picks,saved:now}));
  return readMine(id,now)?.picks===picks;
 }catch{return false}
}
export function removeMine(id){
 if(!trioFor(id))return false;
 try{localStorage.removeItem(prefix+id);return true}catch{return false}
}
