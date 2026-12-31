import {practiceToken,priceHint} from "./price-practice.js";
export const DUEL_TTL=86400;
const now=()=>Math.floor(Date.now()/1000),duelIdRe=/^[a-f0-9]{32}$/,secretRe=/^[a-f0-9]{64}$/;
export function duelId(s){return typeof s==="string"&&duelIdRe.test(s);}
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("");
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
export async function duelHash(secret){
 return typeof secret==="string"&&secretRe.test(secret)?hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret)))):null;
}
function equal(a,b){
 if(!a||!b||a.length!==64||b.length!==64)return false;
 let diff=0;for(let i=0;i<64;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;
}
export function duelScore(guess,reference){return Math.round(Math.abs(guess-reference)*100/reference);}
export function duelBand(score){return score<=5?"near":score<=15?"close":score<=35?"apart":"wide";}
const fifth="(SELECT created_at FROM bids WHERE post_id=p.id ORDER BY created_at ASC,id ASC LIMIT 1 OFFSET 4)";
const active="p.status='active' AND p.evidence_prior_estimates=0 AND p.practice_first_context=p.note_context_version";
const clues="p.title,p.category,p.currency,p.evidence_description,p.evidence_limits,p.evidence_context";
const ranked=`SELECT b.amount_minor,ROW_NUMBER() OVER(ORDER BY b.amount_minor) rn,COUNT(*) OVER() n FROM source s JOIN bids b ON b.post_id=s.post_id WHERE s.cutoff<CURRENT_TIMESTAMP AND b.created_at<=s.cutoff`;
const median=`SELECT MAX(n) count,ROUND(AVG(CASE WHEN rn IN ((n+1)/2,(n+2)/2) THEN amount_minor END)) med FROM ranked HAVING MAX(n)>=5`;
export async function duelPractice(db,round){
 const m=practiceToken(round);if(!m)return null;
 const r=await db.prepare(`WITH source AS MATERIALIZED (SELECT p.id post_id,p.note_context_version context_version,${clues},${fifth} cutoff FROM posts p
 WHERE p.id=? AND p.note_context_version=? AND ${active}),ranked AS (${ranked}),stats AS (${median})
 SELECT s.*,v.count,v.med FROM source s JOIN stats v`).bind(m[1],Number(m[2])).first();
 return r&&!priceHint(r)?r:null;
}
export async function duelSnapshot(db,id){
 const r=await db.prepare(`WITH source AS MATERIALIZED (
 SELECT d.*,${clues},${fifth} cutoff FROM practice_duels d JOIN posts p ON p.id=d.post_id AND p.note_context_version=d.context_version
 WHERE d.id=? AND d.expires_at>? AND ${active}
 ),ranked AS (${ranked}),stats AS (${median})
 SELECT s.*,v.med,v.count FROM source s JOIN stats v WHERE v.med=s.reference_minor AND v.count=s.reference_count`).bind(id,now()).first();
 return r&&!priceHint(r)?r:null;
}
export function duelView(row,hash){
 if(!row)return null;
 const role=equal(hash,row.host_hash)?"host":equal(hash,row.guest_hash)?"guest":"visitor";
 const done=row.guest_hash!==null;
 if(done&&role==="visitor")return {state:"complete",role:"visitor"};
 const view={state:done?"complete":"waiting",role,expiresAt:new Date(row.expires_at*1000).toISOString(),card:{
  round:row.post_id+"~"+row.context_version,title:row.title,category:row.category,currency:row.currency,
  description:row.evidence_description,limits:row.evidence_limits,context:row.evidence_context
 }};
 if(done){
  const my=role==="host"?row.host_score:row.guest_score,their=role==="host"?row.guest_score:row.host_score;
  view.result={outcome:my<their?"closer":my===their?"tie":"other",band:duelBand(my),medianMinor:row.reference_minor,count:row.reference_count};
 }
 return view;
}
export async function createDuel(db,round,guess,parseAmount){
 const p=await duelPractice(db,round);if(!p)return {error:"DUEL_ROUND_UNAVAILABLE",status:409};
 const amount=parseAmount(guess,p.currency);if(amount===null)return {error:"INVALID_AMOUNT",status:400};
 const score=duelScore(amount,p.med),secret=random(32),hash=await duelHash(secret),id=random(16),time=now();
 // Bounded cleanup on new sessions, plus atomic active/global caps. Expired
 // sessions are inaccessible immediately, even if physical cleanup is later.
 await db.prepare("DELETE FROM practice_duels WHERE id IN (SELECT id FROM practice_duels WHERE expires_at<=? ORDER BY expires_at,id LIMIT 200)").bind(time).run();
 const created=await db.prepare(`INSERT INTO practice_duels(id,post_id,context_version,reference_minor,reference_count,host_hash,host_score,expires_at)
 SELECT ?,p.id,p.note_context_version,?,?,?,?,? FROM posts p
 WHERE p.id=? AND p.note_context_version=? AND p.currency=? AND ${active}
 AND (SELECT COUNT(*) FROM practice_duels)<1500
 AND (SELECT COUNT(*) FROM practice_duels d WHERE d.post_id=p.id AND d.context_version=p.note_context_version AND d.expires_at>?)<120
 RETURNING id`).bind(id,p.med,p.count,hash,score,time+DUEL_TTL,p.post_id,p.context_version,p.currency,time).first();
 if(!created)return {error:"DUEL_BUSY_OR_CHANGED",status:409};
 const row=await duelSnapshot(db,id);
 if(!row){await db.prepare("DELETE FROM practice_duels WHERE id=? AND host_hash=?").bind(id,hash).run();return {error:"DUEL_ROUND_UNAVAILABLE",status:409};}
 return {id,secret,expires:row.expires_at,data:{id,...duelView(row,hash)}};
}
export async function joinDuel(db,id,guess,ownerHash,parseAmount){
 const p=await duelSnapshot(db,id);if(!p)return {error:"DUEL_UNAVAILABLE",status:404};
 if(equal(ownerHash,p.host_hash))return {error:"DUEL_ALREADY_PARTICIPANT",status:403};
 if(p.guest_hash!==null)return {error:"DUEL_FILLED",status:409};
 const amount=parseAmount(guess,p.currency);if(amount===null)return {error:"INVALID_AMOUNT",status:400};
 const time=now(),secret=random(32),hash=await duelHash(secret),score=duelScore(amount,p.reference_minor);
 const changed=await db.prepare(`UPDATE practice_duels SET guest_hash=?,guest_score=?
 WHERE id=? AND guest_hash IS NULL AND expires_at>?
 AND EXISTS(SELECT 1 FROM posts p WHERE p.id=practice_duels.post_id AND p.note_context_version=practice_duels.context_version AND ${active})
 RETURNING id`).bind(hash,score,id,time).first();
 if(!changed)return {error:"DUEL_FILLED_OR_CHANGED",status:409};
 const row=await duelSnapshot(db,id);
 if(!row)return {secret,id,expires:p.expires_at,error:"DUEL_UNAVAILABLE",status:404};
 return {secret,id,expires:row.expires_at,data:{id,...duelView(row,hash)}};
}
export async function removeDuel(db,id,hash){
 if(!hash)return false;
 const r=await db.prepare("DELETE FROM practice_duels WHERE id=? AND (host_hash=? OR guest_hash=?) RETURNING id").bind(id,hash,hash).first();
 return !!r;
}
export function duelCookieName(id){return "value_duel_"+id;}
export function setDuelCookie(response,id,secret,expires){
 const path="/api/practice/duels/"+id;
 response.headers.append("Set-Cookie",duelCookieName(id)+"="+(secret||"")+"; Path="+path+"; Max-Age="+(secret?Math.max(0,Math.min(DUEL_TTL,(expires||now()+DUEL_TTL)-now())):0)+"; HttpOnly; Secure; SameSite=Lax");
 return response;
}
