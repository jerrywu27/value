// The public community reader receives no request headers, identity, writable media,
// moderation token or mutation services. Both the ordinary and catalog routers
// use the same visibility/filter/packing logic. Do not add owner or write routes here.
import {fieldFor} from '../public/field-subjects.js';
import {topicBy,lanes,uuid} from '../public/life-catalog.js';
import {validCover,artUrl} from '../public/cover-library.js';
import {publicQuestions,questionCounts} from './life-circles.js';
const own=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const detail=p=>p.match(/^\/api\/life\/notes\/([^/]+)(?:\/(photo|cover))?$/);
export function readableLifePath(u,method){
 const p=u.pathname;
 if(method==='GET'&&['/api/life/feed','/api/life/pulse','/api/life/circles'].includes(p))return true;
 const m=detail(p);return !!m&&uuid(m[1])&&(method==='GET'||method==='HEAD'&&m[2]==='cover');
}
const publicCols="id,kind,root_id,angle,field_subject,cover_key,cover_motion,topic,lane,title,story,tip,mood,photo_key IS NOT NULL has_photo,photo_alt,created_at";
const pack=(r,media)=>({id:r.id,...(fieldFor(r.field_subject)&&r.kind==='note'&&r.root_id==null?{fieldSubject:r.field_subject}:{}),...(validCover(r.cover_key)&&!r.has_photo?{cover:r.cover_key,motion:r.cover_motion===1}:{}),kind:r.kind,root:r.root_id,angle:r.angle,topic:r.topic,lane:r.lane,title:r.title,story:r.story,tip:r.tip,mood:r.mood,photo:r.has_photo&&media?'/api/life/notes/'+r.id+'/photo':null,alt:r.photo_alt,created:r.created_at+'Z'});
export async function publicLifeRead(href,m,db,media,json){
 const u=new URL(href),p=u.pathname,err=(s,n)=>json({error:s},n),missing=()=>err('NOT_FOUND',404);
 if(!readableLifePath(u,m))return missing();
 if(p==='/api/life/circles')return publicQuestions(db,u,json);
 if(p==='/api/life/feed'&&m==='GET'){
  const keys=[...u.searchParams.keys()];if(new Set(keys).size!==keys.length||keys.some(k=>!['lane','topic','before','root','scope','subject'].includes(k)))return err('INVALID_FILTER',400);
  const {lane,topic,before,root,scope,subject}=Object.fromEntries(u.searchParams),where=["state='visible'","kind='note'"],args=[];
  if(subject!==undefined){
   if(!fieldFor(subject)||[lane,topic,scope,root].some(v=>v!==undefined))return err('INVALID_FILTER',400);
   where.push("root_id IS NULL","field_subject<>''","field_subject=?");args.push(subject);
  }
  if(scope!==undefined){if(scope!=='standalone'||root!==undefined)return err('INVALID_FILTER',400);where.push('root_id IS NULL')}
  if(root!==undefined){if(!uuid(root)||lane||topic)return err('INVALID_FILTER',400);const ok=await db.prepare("SELECT 1 FROM life_notes WHERE id=? AND state='visible' AND kind='question'").bind(root).first();if(!ok)return missing();where.push('root_id=?');args.push(root)}
  if(lane!==undefined){if(!own(lanes,lane))return err('INVALID_FILTER',400);where.push('lane=?');args.push(lane)}
  if(topic!==undefined){if(!topicBy(topic)||lane&&topicBy(topic).lane!==lane)return err('INVALID_FILTER',400);where.push('topic=?');args.push(topic)}
  if(before!==undefined){const [t,id,...rest]=before.split('~');if(rest.length||!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(t)||!uuid(id))return err('INVALID_CURSOR',400);where.push('(created_at,id)<(?,?)');args.push(t,id)}
  const rows=(await db.prepare('SELECT '+publicCols+' FROM life_notes WHERE '+where.join(' AND ')+' ORDER BY created_at DESC,id DESC LIMIT 13').bind(...args).all()).results;
  return json({items:rows.slice(0,12).map(r=>pack(r,media)),next:rows.length>12?rows[11].created_at+'~'+rows[11].id:null});
 }
 if(p==='/api/life/pulse'&&m==='GET'&&!u.search){
  const rows=(await db.prepare("SELECT topic,COUNT(*) AS notes,MAX(created_at) AS latest FROM (SELECT topic,created_at FROM life_notes WHERE state='visible' AND kind='note' AND root_id IS NULL AND created_at>=datetime('now','-7 days') AND created_at<=CURRENT_TIMESTAMP ORDER BY created_at DESC,id DESC LIMIT 200) GROUP BY topic ORDER BY notes DESC,latest DESC,topic LIMIT 5").all()).results;
  return json({windowDays:7,sampleLimit:200,topics:rows.filter(r=>topicBy(r.topic)).map(({topic,notes})=>({topic,notes}))});
 }
 if(u.search)return err('INVALID_FILTER',400);
 const mat=detail(p);
 if(mat){const id=mat[1],k=mat[2];
  if(!k&&m==='GET'){const row=await db.prepare("SELECT "+publicCols+" FROM life_notes WHERE id=? AND state='visible'").bind(id).first();if(!row)return missing();const packed=pack(row,media);if(row.kind==='question'){const stats=await questionCounts(db,id);if(!stats)return missing();Object.assign(packed,stats)}return json(packed)}
  if(k==='cover'&&(m==='GET'||m==='HEAD')){const r=await db.prepare("SELECT cover_key FROM life_notes WHERE id=? AND state='visible' AND photo_key IS NULL").bind(id).first();if(!validCover(r?.cover_key))return missing();return new Response(null,{status:302,headers:{Location:new URL(artUrl(r.cover_key),u.origin).href,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})}
  if(k==='photo'&&m==='GET'){const r=await db.prepare("SELECT photo_key FROM life_notes WHERE id=? AND state='visible'").bind(id).first();if(!r?.photo_key||!media)return missing();const obj=await media.get(r.photo_key);if(!obj)return missing();
   const current=await db.prepare("SELECT 1 FROM life_notes WHERE id=? AND state='visible' AND photo_key=?").bind(id,r.photo_key).first();return current?new Response(obj.body,{headers:{'Content-Type':'image/webp','X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}}):missing()}
 }
 return missing();
}
