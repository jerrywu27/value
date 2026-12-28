import {topicBy,lanes,moods,flagReasons,uuid,safeText} from '../public/life-catalog.js';
import {editionBy,editionState,sqlTime} from '../public/life-editions.js';
import {acceptCover,validCover,artUrl} from '../public/cover-library.js';
import {angles,questionApi,questionCounts} from './life-circles.js';
const own=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const has=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>keys.includes(k));
const publicCols="id,kind,root_id,angle,cover_key,cover_motion,topic,lane,title,story,tip,mood,photo_key IS NOT NULL has_photo,photo_alt,created_at";
const pack=r=>({id:r.id,...(validCover(r.cover_key)&&!r.has_photo?{cover:r.cover_key,motion:r.cover_motion===1}:{}),kind:r.kind,root:r.root_id,angle:r.angle,topic:r.topic,lane:r.lane,title:r.title,story:r.story,tip:r.tip,mood:r.mood,photo:r.has_photo?'/api/life/notes/'+r.id+'/photo':null,alt:r.photo_alt,created:r.created_at+'Z'});
const changed=r=>Number(r.meta?.changes||0);
const cap=145000;
export async function boundedNote(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||'')||!request.body||Number(request.headers.get('content-length')||0)>cap)return null;
 const rd=request.body.getReader(),chunks=[];let n=0;try{for(;;){const r=await rd.read();if(r.done)break;if((n+=r.value.length)>cap){await rd.cancel();return null}chunks.push(r.value)}const b=new Uint8Array(n);let at=0;for(const c of chunks){b.set(c,at);at+=c.length}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b))}catch{return null}
}
// Accept only a bounded, lossy VP8 frame in a single WebP chunk, never EXIF,
// animation or attached metadata. The browser re-rasterizes input locally.
export function safePhoto(s){
 if(typeof s!=='string'||!s.length||s.length>136536||s.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))return null;
 let b;try{b=Uint8Array.from(atob(s),c=>c.charCodeAt(0))}catch{return null}
 if(b.length<30||b.length>102400)return null;const view=new DataView(b.buffer),str=(i,n)=>String.fromCharCode(...b.slice(i,i+n)),w=view.getUint16(26,true),h=view.getUint16(28,true),n=view.getUint32(16,true);
 if(str(0,4)!=='RIFF'||view.getUint32(4,true)!==b.length-8||str(8,8)!=='WEBPVP8 '||n<10||20+n+(n%2)!==b.length||(n%2&&b[b.length-1]!==0)||b[20]&1||b[23]!==0x9d||b[24]!==1||b[25]!==0x2a||!w||!h||w>720||h>720)return null;return b;
}
export function parseNote(b){
 if(!has(b,['topic','title','story','tip','mood','photo','alt','cover','motion','root','angle','attempt','consent','turnstileToken'])||!topicBy(b.topic)||!own(moods,b.mood)||b.consent!==true||!uuid(b.attempt))return null;
 const title=safeText(b.title,54,2),story=safeText(b.story,440,6),tip=safeText(b.tip??'',120),alt=safeText(b.alt??'',80,b.photo?2:0);
 if([title,story,tip,alt].includes(null)||(!b.photo&&alt)||b.photo!=null&&typeof b.photo!=='string')return null;
 if((b.root!=null||b.angle!=null)&&(!uuid(b.root)||!own(angles,b.angle)||b.topic!=='open-'+topicBy(b.topic).lane))return null;
 const bytes=b.photo?safePhoto(b.photo):null;if(b.photo&&!bytes)return null;
 const art=acceptCover(b);if(!art)return null;return {...art,title,story,tip,alt,bytes,root:b.root??null,angle:b.angle??'',lane:topicBy(b.topic).lane,topic:b.topic,mood:b.mood};
}
export async function lifeApi(req,env,u,h){
 const {json,resolveOwnerHash,ownerForCreation,applyNewOwnerCookie,setOwnerCookie,readJson,verifyTurnstile,enforceRateLimit,rateLimited,isAdminRequest}=h;
 const p=u.pathname,m=req.method,db=env.DB,err=(s,n)=>json({error:s},n),missing=()=>err('NOT_FOUND',404);
 if(!['GET','HEAD'].includes(m)&&req.headers.get('Origin')&&req.headers.get('Origin')!==u.origin)return err('INVALID_ORIGIN',403);
 const rate=async (scope,n)=>{const r=await enforceRateLimit(env,req,scope,n,3600);return !r.allowed&&rateLimited(r.retryAfter)};
 const challenge=async (body,action)=>{const r=await verifyTurnstile(req,env,body?.turnstileToken,action);return !r.ok&&err(r.error,r.status)};
 if(p==='/api/life/circles'){const out=await questionApi(req,db,u,{json,rate,challenge,ownerForCreation,applyNewOwnerCookie,setOwnerCookie,boundedNote});if(out)return out}
 if(p==='/api/life/feed'&&m==='GET'){
  const keys=[...u.searchParams.keys()];if(new Set(keys).size!==keys.length||keys.some(k=>!['lane','topic','before','root','scope'].includes(k)))return err('INVALID_FILTER',400);
  const {lane,topic,before,root,scope}=Object.fromEntries(u.searchParams),where=["state='visible'","kind='note'"],args=[];
  if(scope!==undefined){if(scope!=='standalone'||root!==undefined)return err('INVALID_FILTER',400);where.push('root_id IS NULL')}
  if(root!==undefined){if(!uuid(root)||lane||topic)return err('INVALID_FILTER',400);const ok=await db.prepare("SELECT 1 FROM life_notes WHERE id=? AND state='visible' AND kind='question'").bind(root).first();if(!ok)return missing();where.push('root_id=?');args.push(root)}
  if(lane!==undefined){if(!own(lanes,lane))return err('INVALID_FILTER',400);where.push('lane=?');args.push(lane)}
  if(topic!==undefined){if(!topicBy(topic)||lane&&topicBy(topic).lane!==lane)return err('INVALID_FILTER',400);where.push('topic=?');args.push(topic)}
  if(before!==undefined){const [t,id,...rest]=before.split('~');if(rest.length||!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(t)||!uuid(id))return err('INVALID_CURSOR',400);where.push('(created_at,id)<(?,?)');args.push(t,id)}
  const rows=(await db.prepare('SELECT '+publicCols+' FROM life_notes WHERE '+where.join(' AND ')+' ORDER BY created_at DESC,id DESC LIMIT 13').bind(...args).all()).results;
  return json({items:rows.slice(0,12).map(pack),next:rows.length>12?rows[11].created_at+'~'+rows[11].id:null});
 }
 if(p==='/api/life/pulse'&&m==='GET'&&!u.search){
  const rows=(await db.prepare("SELECT topic,COUNT(*) AS notes,MAX(created_at) AS latest FROM (SELECT topic,created_at FROM life_notes WHERE state='visible' AND kind='note' AND created_at>=datetime('now','-7 days') AND created_at<=CURRENT_TIMESTAMP ORDER BY created_at DESC,id DESC LIMIT 200) GROUP BY topic ORDER BY notes DESC,latest DESC,topic LIMIT 5").all()).results;
  return json({windowDays:7,sampleLimit:200,topics:rows.filter(r=>topicBy(r.topic)).map(({topic,notes})=>({topic,notes}))});
 }
 if(u.search)return err('INVALID_FILTER',400);
 if(p==='/api/life/notes'&&m==='POST'){
  const lim=await rate('life-create',10);if(lim)return lim;const b=await boundedNote(req),v=parseNote(b);if(!v)return err('INVALID_LIFE_NOTE',400);
  const edition=editionBy(v.topic);if(edition&&editionState(edition)!=='current')return err('EDITION_CLOSED',409);
  const chk=await challenge(b,'life_create');if(chk)return chk;
  const owner=await ownerForCreation(req,db);if(!owner.hash)return err('CREATOR_IDENTITY_INVALID',401);
  if(v.bytes&&!env.MEDIA)return err('MEDIA_STORAGE_UNAVAILABLE',503);
  const id=crypto.randomUUID(),key=v.bytes?'life/'+crypto.randomUUID()+'.webp':null;
  if(key)await env.MEDIA.put(key,v.bytes,{httpMetadata:{contentType:'image/webp',cacheControl:'no-store'}});
  let result;try{result=await db.prepare("INSERT OR IGNORE INTO life_notes(id,attempt,owner_hash,topic,lane,title,story,tip,mood,photo_key,photo_alt,root_id,angle,cover_key,cover_motion) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM life_notes WHERE owner_hash=? AND state='visible')<40 AND (? IS NULL OR (EXISTS (SELECT 1 FROM life_notes WHERE id=? AND kind='question' AND state='visible' AND lane=?) AND (SELECT count(*) FROM life_notes WHERE root_id=?)<120 AND (SELECT count(*) FROM life_notes WHERE root_id=? AND owner_hash=?)<5)) AND (? IS NULL OR (CURRENT_TIMESTAMP>=? AND CURRENT_TIMESTAMP<?))").bind(id,b.attempt,owner.hash,v.topic,v.lane,v.title,v.story,v.tip,v.mood,key,v.alt,v.root,v.angle,v.cover||'',v.motion?1:0,owner.hash,v.root,v.root,v.lane,v.root,v.root,owner.hash,edition?.id??null,edition?sqlTime(edition.start):null,edition?sqlTime(edition.end):null).run()}catch(e){if(key)await env.MEDIA.delete(key);throw e}
  if(!changed(result)){if(key)await env.MEDIA.delete(key);return err('DUPLICATE_OR_LIMIT',409)}
  return applyNewOwnerCookie(json({id},201),owner,setOwnerCookie);
 }
 if(p==='/api/me/life'&&m==='GET'){
  const o=await resolveOwnerHash(req,db);if(!o)return err('CREATOR_IDENTITY_REQUIRED',401);
  const rows=(await db.prepare("SELECT id,title,topic,state,kind FROM life_notes WHERE owner_hash=? AND state!='withdrawn' ORDER BY created_at DESC,id DESC LIMIT 40").bind(o).all()).results;return json({items:rows});
 }
 const mat=p.match(/^\/api\/life\/notes\/([^/]+)(?:\/(photo|flag|cover))?$/);
 if(mat&&uuid(mat[1])){const id=mat[1],k=mat[2];
  if(!k&&m==='GET'){const row=await db.prepare("SELECT "+publicCols+" FROM life_notes WHERE id=? AND state='visible'").bind(id).first();if(!row)return missing();const packed=pack(row);if(row.kind==='question'){const stats=await questionCounts(db,id);if(!stats)return missing();Object.assign(packed,stats)}return json(packed)}
  if(k==='cover'&&(m==='GET'||m==='HEAD')){const r=await db.prepare("SELECT cover_key FROM life_notes WHERE id=? AND state='visible' AND photo_key IS NULL").bind(id).first();if(!validCover(r?.cover_key))return missing();return new Response(null,{status:302,headers:{Location:new URL(artUrl(r.cover_key),u.origin).href,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})}
  if(k==='photo'&&m==='GET'){const r=await db.prepare("SELECT photo_key FROM life_notes WHERE id=? AND state='visible'").bind(id).first();if(!r?.photo_key||!env.MEDIA)return missing();const obj=await env.MEDIA.get(r.photo_key);return obj?new Response(obj.body,{headers:{'Content-Type':'image/webp','X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}}):missing()}
  if(!k&&m==='DELETE'){
   const o=await resolveOwnerHash(req,db);if(!o)return err('CREATOR_IDENTITY_REQUIRED',401);const r=await db.prepare("SELECT photo_key FROM life_notes WHERE id=? AND owner_hash=?").bind(id,o).first();if(!r)return missing();
   await db.prepare("UPDATE life_notes SET state='withdrawn',title='',story='',tip='',photo_alt='',cover_key='',cover_motion=0 WHERE id=? AND owner_hash=?").bind(id,o).run();
   if(r.photo_key&&env.MEDIA){await env.MEDIA.delete(r.photo_key);await db.prepare("UPDATE life_notes SET photo_key=NULL WHERE id=? AND state='withdrawn'").bind(id).run()}return json({removed:true});
  }
  if(k==='flag'&&m==='POST'){
   const lim=await rate('life-report',12);if(lim)return lim;const b=await readJson(req);if(!has(b,['reason','turnstileToken'])||!own(flagReasons,b.reason))return err('INVALID_REASON',400);const chk=await challenge(b,'life_report');if(chk)return chk;
   const o=await ownerForCreation(req,db);if(!o.hash)return err('CREATOR_IDENTITY_INVALID',401);
   const r=await db.prepare("INSERT OR IGNORE INTO life_flags(id,note_id,reporter_hash,reason) SELECT ?,id,?,? FROM life_notes WHERE id=? AND state='visible' AND owner_hash!=?").bind(crypto.randomUUID(),o.hash,b.reason,id,o.hash).run();
   return changed(r)?applyNewOwnerCookie(json({reported:true},201),o,setOwnerCookie):err('UNAVAILABLE_OR_ALREADY_REPORTED',409);
  }
 }
 if(p==='/api/admin/life/flags'||p.startsWith('/api/admin/life/flags/')){
  const lim=await rate('life-moderation',100);if(lim)return lim;const auth=await isAdminRequest(req,env);if(!auth.configured||!auth.authorized)return err('ADMIN_REQUIRED',auth.configured?401:503);
  if(p==='/api/admin/life/flags'&&m==='GET')return json({items:(await db.prepare("SELECT f.id,f.note_id,f.reason,n.kind,n.title,n.story,n.tip,n.photo_alt,n.topic,n.photo_key IS NOT NULL has_photo FROM life_flags f JOIN life_notes n ON n.id=f.note_id WHERE f.status='pending' AND n.state='visible' ORDER BY f.created_at,f.id LIMIT 40").all()).results});
  const fid=p.split('/').pop(),b=await readJson(req);if(!uuid(fid)||m!=='POST'||!has(b,['action'])||!['hide','dismiss'].includes(b.action))return err('INVALID_ACTION',400);
  const st=b.action==='hide'?'hidden':'dismissed';const q=db.prepare("UPDATE life_flags SET status=? WHERE id=? AND status='pending' RETURNING note_id").bind(st,fid);
  const batch=b.action==='hide'?[db.prepare("UPDATE life_notes SET state='hidden' WHERE state='visible' AND id=(SELECT note_id FROM life_flags WHERE id=? AND status='pending')").bind(fid),q]:[q];const out=await db.batch(batch);return changed(out.at(-1))?json({action:b.action}):err('NO_PENDING_FLAG',409);
 }
 return missing();
}
