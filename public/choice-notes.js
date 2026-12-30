// A private comparison is opt-in. Do not persist text, quotes, names or
// evidence. Reorder labels freely, but never repurpose a stored condition code.
import {guides, guideUrl} from './decision-index.js';
import {facets} from './choice-tags.js';

export const noteKey='worther_choice_notes_v1', limit=12, lifetime=30*86400000;
const guideById=new Map(guides.map(g=>[g.id,g]));
const general=['budget','time','convenience','durability','experience'];
const conditions={
 'secondhand-phone':{handover:['能顺利接手','Handover'],parts:['换过哪些部件','Parts history'],battery:['实际续航','Battery life']},
 'one-painting':{original:['能看到原作','Seeing the original'],details:['看清画中细节','Seeing the details'],trip:['这趟行程本身','The trip itself']},
 'tent-fit':{pads:['两张垫子并排','Both pads fit'],bags:['包能放在里面','Bags fit inside'],height:['换衣服的空间','Room to change']}
};
const lenses={...facets,experience:['实际体验','How it feels']};
const kinds={guide:['核对单','Checklist'],question:['街坊一问','Question'],note:['亲身实测','Field note'],price:['价格参考','Price check']};
const intentions={yes:['想试试','I’d try it'],maybe:['还拿不准','Unsure'],no:['倾向放弃','I’d pass']};
const decisions={
 'secondhand-phone':{yes:['想买这台','Buy this one'],no:['另找一台','Look elsewhere']},
 'tent-fit':{yes:['就选这顶','Take this tent'],no:['换一顶','Keep looking']},
 'one-painting':{yes:['专程去看','Make the trip'],no:['不跑这趟','Skip the trip']}
};
export const intentionOptions=row=>row.kind==='guide'?{...intentions,...decisions[row.id]}:intentions;
const results={again:['值得，还会选','Worth it, I’d repeat'],skip:['试过，不再选','Tried it, once was enough'],passed:['最后没试','Didn’t try it']};
const factors={same:['还是这一点','That same factor'],other:['另一个条件','Something else'],unsure:['还说不清','Hard to tell']};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const has=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const options=row=>row.kind==='guide'?conditions[row.id]:Object.fromEntries(general.map(k=>[k,lenses[k]]));
const sameSource=(a,b)=>a.kind===b.kind&&a.id===b.id&&a.version===b.version;

export function projectNote(row, now=Date.now()){
 if(!row||!has(kinds,row.kind)||typeof row.id!=='string')return null;
 const {kind,id,focus,before,after,why,updated,version}=row;
 if(kind==='guide'?!guideById.has(id):kind==='price'?!/^[a-zA-Z0-9_-]{1,100}$/.test(id)||!Number.isSafeInteger(version)||version<0:!uuid.test(id))return null;
 if(!has(options(row),focus)||!has(intentions,before)||!Number.isSafeInteger(updated)||updated<=now-lifetime||updated>now)return null;
 const done=after!=null||why!=null;
 if(done&&(!has(results,after)||!has(factors,why)))return null;
 return {kind,id,...(kind==='price'?{version}:{}),focus,before,...(done?{after,why}:{}),updated};
}
function projectAll(raw,now){
 if(raw===null)return [];
 let rows;
 try{rows=JSON.parse(raw)}catch{return []}
 if(!Array.isArray(rows))return [];
 const clean=[];
 for(const item of rows){
  const next=projectNote(item,now);
  if(next&&!clean.some(r=>sameSource(r,next)))clean.push(next);
  if(clean.length===limit)break;
 }
 return clean;
}
function save(storage,rows){
 if(rows.length)storage.setItem(noteKey,JSON.stringify(rows));
 else storage.removeItem(noteKey);
}
export function readNotes(storage,now=Date.now()){
 try{
  storage??=globalThis.localStorage;
  const raw=storage.getItem(noteKey), rows=projectAll(raw,now);
  // Retire expired fields on read, even if the last visit was weeks ago.
  if(raw!==null&&(!rows.length||raw!==JSON.stringify(rows))&&storage.getItem(noteKey)===raw){
   try{save(storage,rows)}catch{ /* Valid entries remain readable on a read-only device. */ }
  }
  return rows;
 }catch{return []}
}
export function changeNote(source,previous,edit,storage,now=Date.now()){
 try{
  storage??=globalThis.localStorage;
  const raw=storage.getItem(noteKey), rows=projectAll(raw,now);
  const found=rows.find(r=>sameSource(r,source));
  if(JSON.stringify(found??null)!==JSON.stringify(previous??null))return 'changed';
  const kept=rows.filter(r=>r!==found);
  if(edit!==null){
   if(kept.length>=limit)return 'full';
   // A follow-up can correct the result, never rewrite the original forecast.
   const {focus,before}=found||edit;
   const next=projectNote({...source,focus,before,after:edit.after,why:edit.why,updated:now},now);
   if(!next||found&&!next.after)return 'invalid';
   kept.unshift(next);
  }else if(!found)return 'changed';
  if(storage.getItem(noteKey)!==raw)return 'changed';
  save(storage,kept);
  return 'ok';
 }catch{return 'blocked'}
}
export function clearNotes(storage){
 try{(storage??globalThis.localStorage).removeItem(noteKey);return true}catch{return false}
}
export function comparison(row,i){
 const t=(z,e)=>i?e:z;
 if(!row.after)return t('等你试过，或决定放弃，再回来对照。','Come back after trying it or deciding to pass.');
 if(row.after==='passed')return t('这次没试，保留选择，不算一次实测。','You passed. This isn’t a firsthand verdict.');
 if(row.before==='maybe')return t('从拿不准，到有了自己的答案。','You went from unsure to a firsthand answer.');
 if((row.before==='yes')!==(row.after==='again'))return t('试过以后，你改了主意。','Trying it changed your mind.');
 return t('试过以后，你仍然会这样选。','Your first instinct held up.');
}
export function destination(row,loc){
 if(row.kind==='guide')return guideUrl(row.id,loc);
 if(row.kind==='price')return '/?lang='+loc+'#home?view=price&ref='+row.id;
 return '/life/n/'+row.id+'?lang='+loc;
}
export {guideById,options,results,factors,kinds,sameSource};
