import {attachTags} from './choice-tags.js';
import {tagList} from '../public/choice-tags.js';
import {acceptCover,validCover} from '../public/cover-library.js';
import {safeText,uuid,lanes} from '../public/life-catalog.js';
export const angles={same:['我也是','Same here'],different:['我正相反','My opposite take'],alternative:['还有个玩法','Another way']};
const cursor=s=>{if(typeof s!=='string')return null;const [ts,id,...rest]=s.split('~');return !rest.length&&/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(ts)&&uuid(id)?[ts,id]:null};
const counts="(SELECT COUNT(*) FROM life_notes q WHERE q.root_id=n.id AND q.state='visible') replies,(SELECT COUNT(DISTINCT q.owner_hash) FROM life_notes q WHERE q.root_id=n.id AND q.state='visible') voices";
export const questionCounts=async(db,id)=>await db.prepare("SELECT "+counts+",(SELECT COUNT(*)<120 FROM life_notes c WHERE c.root_id=n.id) accepting FROM life_notes n WHERE n.id=? AND n.kind='question' AND n.state='visible'").bind(id).first();
export function questionInput(b){if(!b||Object.getPrototypeOf(b)!==Object.prototype||Object.keys(b).some(k=>!['title','story','lane','tags','cover','motion','consent','attempt','turnstileToken'].includes(k))||!Object.hasOwn(lanes,b.lane)||b.consent!==true||!uuid(b.attempt))return null;const title=safeText(b.title,54,4),story=safeText(b.story??'',240);const tags=tagList(b.tags===undefined?[]:b.tags);if(!tags)return null;const art=acceptCover(b);return !title||story===null||!art?null:{...art,...(tags.length?{tags}:{}),title,story,lane:b.lane}}
export async function questionApi(req,db,u,h){
 const {json,rate,challenge,ownerForCreation,applyNewOwnerCookie,setOwnerCookie,boundedNote}=h,err=(error,n)=>json({error},n),m=req.method,p=u.pathname;
 if(p==='/api/life/circles'&&m==='POST'&&!u.search){
  const lim=await rate('life-question',5);if(lim)return lim;const b=await boundedNote(req),v=questionInput(b);if(!v)return err('INVALID_QUESTION',400);const ch=await challenge(b,'life_create');if(ch)return ch;const owner=await ownerForCreation(req,db);if(!owner.hash)return err('CREATOR_IDENTITY_INVALID',401);
  const id=crypto.randomUUID();const ins=db.prepare("INSERT OR IGNORE INTO life_notes(id,attempt,owner_hash,kind,topic,lane,title,story,mood,cover_key,cover_motion) SELECT ?,?,?,'question',?,?,?,?,'again',?,? WHERE (SELECT COUNT(*) FROM life_notes WHERE kind='question' AND owner_hash=? AND created_at>=datetime('now','-1 day'))<3 AND (SELECT COUNT(*) FROM life_notes WHERE owner_hash=? AND state='visible')<40 AND NOT EXISTS(SELECT 1 FROM life_notes WHERE owner_hash=? AND title=? AND kind='question' AND state='visible')").bind(id,b.attempt,owner.hash,'open-'+v.lane,v.lane,v.title,v.story,v.cover||'',v.motion?1:0,owner.hash,owner.hash,owner.hash,v.title);const r=v.tags?.length?(await db.batch([ins,attachTags(db,"life",id,v.tags)]))[0]:await ins.run();return r.meta.changes?applyNewOwnerCookie(json({id},201),owner,setOwnerCookie):err('DUPLICATE_OR_LIMIT',409);
 }
 return null;
}
export async function publicQuestions(db,u,json){
 const err=(error,n)=>json({error},n);
  const params=u.searchParams,keys=[...params.keys()];if(new Set(keys).size!==keys.length||keys.some(k=>!['q','lane','before'].includes(k)))return err('INVALID_FILTER',400);
  const q=safeText(params.get('q')??'',48),lane=params.get('lane'),before=params.get('before'),bc=cursor(before);if(q===null||lane!==null&&!Object.hasOwn(lanes,lane)||before!==null&&!bc)return err('INVALID_FILTER',400);
  const wh=['1'],args=[];if(q){wh.push("(instr(lower(title),lower(?))>0 OR instr(lower(story),lower(?))>0)");args.push(q,q)}if(lane){wh.push("lane=?");args.push(lane)}if(bc){wh.push("(created_at,id)<(?,?)");args.push(...bc)}
  const result=(await db.prepare("WITH recent AS MATERIALIZED (SELECT id,title,story,lane,created_at,cover_key,cover_motion FROM life_notes WHERE kind='question' AND state='visible' ORDER BY created_at DESC,id DESC LIMIT 200) SELECT n.*, "+counts+" FROM recent n WHERE "+wh.join(' AND ')+" ORDER BY created_at DESC,id DESC LIMIT 13").bind(...args).all()).results;return json({items:result.slice(0,12).map(({cover_key,cover_motion,...r})=>({...r,...(validCover(cover_key)?{cover:cover_key,motion:cover_motion===1}:{})})),next:result.length>12?result[11].created_at+'~'+result[11].id:null,searchWindow:200});
}
