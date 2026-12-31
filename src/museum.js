import {museumDesk} from './museum-staging.js';
import {roomById,roomByCat} from '../public/museum-catalog.js';
const key=()=>crypto.randomUUID().replaceAll('-','');
const token=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s);
export const eligible=`p.status='active' AND p.created_at<=CURRENT_TIMESTAMP AND p.owner_hash IS NOT NULL AND trim(p.evidence_description)<>'' AND p.evidence_prior_estimates=0 AND p.practice_first_context=p.note_context_version AND EXISTS(SELECT 1 FROM bids b WHERE b.post_id=p.id AND b.amount_minor>0 AND b.created_at<=CURRENT_TIMESTAMP LIMIT 1 OFFSET 4)`;
const columns='p.id AS postId,p.title,p.evidence_description AS facts,p.evidence_limits AS limits,e.ticket,e.room,e.lens,e.tour_key AS tourKey';
const available=`e.active=1 AND e.version=p.note_context_version AND ${eligible}`;
const whereOwner='p.id=? AND p.owner_hash=?';
export async function museumApi(request,env,url,{json,readJson,resolveOwnerHash,enforceRateLimit,rateLimited,validId}){
 const method=request.method,db=env.DB,send=(o,n=200)=>{const res=json(o,n);res.headers.set('Cache-Control','no-store');return res};
 if(url.pathname==='/api/me/museum/desk')return museumDesk(request,db,url,send,resolveOwnerHash);
 if(url.pathname==='/api/museum/tour/stops'){
  if(method!=='GET')return send({error:'METHOD_NOT_ALLOWED'},405);
  const raw=url.searchParams.get('ids')||'',ids=raw.split('~');if(url.searchParams.size!==1||raw.length>98||ids.length>3||!ids.every(token)||new Set(ids).size!==ids.length)return send({error:'INVALID_TOUR_STOPS'},400);
  const {results}=await db.prepare(`SELECT ${columns} FROM museum_entries e INDEXED BY museum_tour_grant JOIN posts p ON p.id=e.post_id WHERE e.tour_key IS NOT NULL AND e.tour_key IN (${ids.map(()=>'?').join(',')}) AND ${available}`).bind(...ids).all();
  return send({stops:ids.map(k=>results.find(r=>r.tourKey===k)||null)});
 }
 if(url.search)return send({error:'INVALID_SCOPE'},400);
 const roomMatch=/^\/api\/museum\/rooms\/([a-z-]+)$/.exec(url.pathname),piece=/^\/api\/museum\/pieces\/([0-9a-f]{32})$/.exec(url.pathname);
 if(roomMatch||piece){
  if(method!=='GET')return send({error:'METHOD_NOT_ALLOWED'},405);
  if(piece){const row=await db.prepare(`SELECT ${columns} FROM museum_entries e JOIN posts p ON p.id=e.post_id WHERE e.ticket=? AND ${available}`).bind(piece[1]).first();return row?send({exhibit:row}):send({error:'EXHIBIT_UNAVAILABLE'},404);}
  const room=roomById(roomMatch[1]);if(!room)return send({error:'UNKNOWN_ROOM'},404);
  const rows=(await db.prepare(`SELECT ${columns} FROM museum_entries e INDEXED BY museum_room_wall JOIN posts p ON p.id=e.post_id WHERE e.room=? AND ${available} ORDER BY e.opened_at DESC,e.ticket DESC LIMIT 13`).bind(room.id).all()).results;
  return send({room:room.id,items:rows.slice(0,12),more:rows.length>12});
 }
 const m=/^\/api\/me\/posts\/([^/]+)\/museum$/.exec(url.pathname);if(!m||!validId(m[1]))return send({error:'NOT_FOUND'},404);
 if(!['GET','PUT','DELETE','PATCH'].includes(method))return send({error:'METHOD_NOT_ALLOWED'},405);
 const owner=await resolveOwnerHash(request,db);if(!owner)return send({error:'CREATOR_IDENTITY_REQUIRED'},401);
 if(method!=='GET'){const rate=await enforceRateLimit(env,request,'museum-write',30,900);if(!rate.allowed)return rateLimited(rate.retryAfter);}
 const id=m[1],lookup=()=>db.prepare(`SELECT p.title,p.category,p.evidence_description AS facts,p.evidence_limits AS limits,p.note_context_version AS version,(${eligible}) AS eligible,e.active,e.revision,e.ticket,e.lens,e.tour_key AS tourKey FROM posts p LEFT JOIN museum_entries e ON e.post_id=p.id WHERE ${whereOwner}`).bind(id,owner).first();
 const post=await lookup();if(!post)return send({error:'NOT_FOUND'},404);
 const room=roomByCat(post.category),state=r=>({title:r.title,room:room?.id||null,facts:r.facts,limits:r.limits,version:r.version,eligible:!!r.eligible&&!!room,revision:r.revision??null,exhibit:r.active?{ticket:r.ticket,lens:r.lens,tourAllowed:!!r.tourKey}:null});
 if(method==='GET')return send(state(post));
 const body=await readJson(request),withdraw=method==='DELETE';
 if(method==='PATCH'){
  if(!body||typeof body!=='object'||Object.keys(body).sort().join(',')!=='allowTour,revision'||typeof body.allowTour!=='boolean'||!token(body.revision))return send({error:'INVALID_TOUR_CONSENT'},400);
  const row=await db.prepare(`UPDATE museum_entries SET tour_key=?,revision=? WHERE post_id=? AND revision=? AND active=1 AND (tour_key IS NULL)=? AND EXISTS(SELECT 1 FROM posts p WHERE ${whereOwner} AND ${eligible} AND p.note_context_version=museum_entries.version) RETURNING post_id`).bind(body.allowTour?key():null,key(),id,body.revision,body.allowTour?1:0,id,owner).first();
  return row?send({ok:true}):send({error:'EXHIBIT_CHANGED'},409);
 }
 if(!body||Array.isArray(body)||typeof body!=='object'||Object.keys(body).sort().join(',')!==(withdraw?'revision':'lens,revision,version')||!(body.revision===null||token(body.revision))||(!withdraw&&(!Number.isSafeInteger(body.version)||body.version<0||![0,1,2].includes(body.lens))))return send({error:'INVALID_MUSEUM_EDIT'},400);
 if((post.revision??null)!==body.revision)return send({error:'EXHIBIT_CHANGED'},409);
 if(withdraw){if(!post.active)return send({ok:true});const row=await db.prepare(`UPDATE museum_entries SET active=0,revision=? WHERE post_id=? AND revision=? AND active=1 AND EXISTS(SELECT 1 FROM posts p WHERE ${whereOwner}) RETURNING post_id`).bind(key(),id,body.revision,id,owner).first();return row?send({ok:true}):send({error:'EXHIBIT_CHANGED'},409);}
 if(!room||!post.eligible||post.version!==body.version)return send({error:'EXHIBIT_INELIGIBLE'},409);
 // The conditional SELECT and upsert are one statement: quota, consent to this evidence version, ownership, prior revision and active status cannot race.
 const row=await db.prepare(`INSERT INTO museum_entries(post_id,room,lens,version,active,revision,ticket) SELECT p.id,?,?,p.note_context_version,1,?,? FROM posts p WHERE ${whereOwner} AND ${eligible} AND p.note_context_version=? AND p.category=? AND (SELECT revision FROM museum_entries WHERE post_id=p.id) IS ? AND NOT EXISTS(SELECT 1 FROM museum_entries other JOIN posts op ON op.id=other.post_id WHERE other.active=1 AND op.owner_hash=p.owner_hash AND op.id<>p.id LIMIT 1 OFFSET 2) ON CONFLICT(post_id) DO UPDATE SET room=excluded.room,lens=excluded.lens,version=excluded.version,active=1,revision=excluded.revision,ticket=excluded.ticket,tour_key=NULL,opened_at=CURRENT_TIMESTAMP RETURNING ticket`).bind(room.id,body.lens,key(),key(),id,owner,body.version,room.cat,body.revision).first();
 return row?send({ok:true,ticket:row.ticket}):send({error:'EXHIBIT_CHANGED_OR_LIMIT'},409);
}
