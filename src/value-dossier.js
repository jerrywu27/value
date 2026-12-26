import {researchSummary} from "../public/research-math.js";
const token=/^([A-Za-z0-9_-]{1,100})~(0|[1-9][0-9]{0,14})$/;
const digest=/^[a-f0-9]{64}$/;
export function parseDossier(params){
 if([...params.keys()].some(k=>!["source","peer","q","check"].includes(k)||(k!=="peer"&&params.getAll(k).length!==1)))return null;
 const source=token.exec(params.get("source")||""),raw=params.getAll("peer"),check=params.get("check")||"";
 if(!source||raw.length>4||(params.has("check")&&!digest.test(check)))return null;
 const peers=raw.map(s=>token.exec(s));if(peers.some(x=>!x))return null;
 const ids=[source[1],...peers.map(x=>x[1])];if(new Set(ids).size!==ids.length)return null;
 const q=params.get("q")||"",trim=q.trim(),terms=[...new Set(trim.replace(/[A-Z]/g,c=>c.toLowerCase()).split(/\s+/u))].sort();
 if(raw.length?([...trim].length<2||[...q].length>48||terms.length>4||/[\u0000-\u001f\u007f]/u.test(q)):params.has("q"))return null;
 return {source:{id:source[1],version:+source[2]},peers:peers.map(x=>({id:x[1],version:+x[2]})).sort((a,b)=>a.id<b.id?-1:1),q:raw.length?terms.join(" "):"",terms:raw.length?terms:[],check};
}
export async function dossierFingerprint(data){
 const bytes=new TextEncoder().encode(JSON.stringify(data));
 return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
}
export async function dossierReport(db,scope){
 const requests=[scope.source,...scope.peers],params=requests.flatMap((r,i)=>[r.id,r.version,i]);
 const values=requests.map(()=>"(?,?,?)").join(",");
 // One bounded SQL snapshot. No owner, ask, sale report, identity or individual bid fields leave this query.
 const terms=scope.terms.length?" AND "+scope.terms.map(()=>"(instr(lower(p.title),lower(?))>0 OR instr(lower(p.evidence_description),lower(?))>0)").join(" AND "):"";
 const sql=`WITH requested(id,version,slot) AS (VALUES ${values}),
 source AS MATERIALIZED (SELECT p.category,p.currency,p.evidence_context,p.subcategory,p.evidence_prior_estimates,
 p.practice_first_context,p.note_context_version FROM posts p JOIN requested r ON r.id=p.id AND r.slot=0
 WHERE p.status='active' AND p.note_context_version=r.version),
 selected AS MATERIALIZED (
 SELECT r.slot,p.id,p.title,p.category,p.currency,p.subcategory,p.evidence_description,p.evidence_limits,p.evidence_context,p.note_context_version,
 p.created_at,p.evidence_prior_estimates,p.practice_first_context
 FROM requested r JOIN posts p ON p.id=r.id AND p.status='active' AND p.note_context_version=r.version JOIN source s
 WHERE (r.slot=0 OR (p.currency=s.currency AND p.category=s.category AND p.evidence_context=s.evidence_context
   AND s.evidence_context<>'' AND (s.subcategory='' OR s.subcategory=p.subcategory)
   AND p.evidence_prior_estimates=0 AND p.practice_first_context=p.note_context_version))
 ${scope.peers.length?"AND s.evidence_prior_estimates=0 AND s.practice_first_context=s.note_context_version AND s.evidence_context<>''":""}
 ${terms}
 ), ranked AS (
 SELECT s.id,b.amount_minor,ROW_NUMBER() OVER(PARTITION BY s.id ORDER BY b.amount_minor) rn,
 COUNT(*) OVER(PARTITION BY s.id) n
 FROM selected s JOIN bids b ON s.id=b.post_id
 ), stats AS (
 SELECT id,MAX(n) n,ROUND(AVG(CASE WHEN rn IN ((n+1)/2,(n+2)/2) THEN amount_minor END)) med,
 MIN(CASE WHEN rn=(n+3)/4 THEN amount_minor END) lower,
 MIN(CASE WHEN rn=(3*n+3)/4 THEN amount_minor END) upper
 FROM ranked GROUP BY id HAVING MAX(n)>=5
 ) SELECT s.*,v.n,v.med,v.lower,v.upper,CURRENT_TIMESTAMP checked_at
 FROM selected s JOIN stats v ON s.id=v.id ORDER BY s.slot`;
 const result=(await db.prepare(sql).bind(...params,...scope.terms.flatMap(t=>[t,t])).all()).results;
 if(result.length!==requests.length)return {error:scope.peers.length?"DOSSIER_SCOPE_UNAVAILABLE":"DOSSIER_SOURCE_UNAVAILABLE",status:409};
 const row=r=>({id:r.id,version:r.note_context_version,title:r.title,category:r.category,currency:r.currency,subcategory:r.subcategory,
   description:r.evidence_description,limitations:r.evidence_limits,context:r.evidence_context,postedAt:r.created_at,
   evidenceStatus:r.evidence_prior_estimates||r.practice_first_context!==null&&r.practice_first_context!==r.note_context_version?"changed":
     r.practice_first_context===null?"unknown":"consistent",
   count:r.n,medianMinor:r.med,lowerMinor:r.lower,upperMinor:r.upper});
 const primary=row(result[0]),peers=result.slice(1).map(row);
 const data={schema:1,source:primary,peers,query:scope.q,summary:researchSummary(peers)};
 const check=await dossierFingerprint(data);
 if(scope.check&&scope.check!==check)return {error:"DOSSIER_REFERENCE_CHANGED",status:409};
 return {data:{...data,checkedAt:result[0].checked_at.replace(" ","T")+"Z",check}};
}
