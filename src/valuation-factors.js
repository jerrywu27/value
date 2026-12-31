import {factorChoices} from "../public/factor-taxonomy.js";
export const FACTOR_COHORT=12;
export function parseFactors(input,category){
 const spec=Object.hasOwn(factorChoices,category)?factorChoices[category]:null;
 if(!spec||!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).sort().join(",")!=="factor,gap,version")return null;
 if(!Number.isSafeInteger(input.version)||input.version<0||!spec.factor.includes(input.factor)||!(input.gap==="none"||spec.gap.includes(input.gap)))return null;
 return {version:input.version,factor:input.factor,gap:input.gap};
}
// One row per explicit opt-in, only attached to a real bid in the same D1 batch.
// If the cohort filled before the request committed, the bid can still succeed;
// never gather unnecessary new individual signals beyond the frozen cohort.
export function factorInsert(db,id,bidId,value){
 return db.prepare(`INSERT INTO valuation_factors(bid_id,post_id,context_version,factor,gap)
  SELECT id,post_id,?,?,? FROM bids WHERE id=? AND post_id=?
  AND NOT EXISTS(SELECT 1 FROM valuation_factor_publications WHERE post_id=? AND context_version=?)`)
 .bind(value.version,value.factor,value.gap,bidId,id,id,value.version);
}
export async function factorReport(db,id,voter){
 const rows=(await db.prepare(`WITH source AS MATERIALIZED (
    SELECT p.id,p.note_context_version, pub.revoked,pub.cutoff_seq,
     EXISTS(SELECT 1 FROM valuation_factors f JOIN bids b ON b.id=f.bid_id WHERE f.post_id=p.id AND b.voter_id=?) own
    FROM posts p LEFT JOIN valuation_factor_publications pub ON pub.post_id=p.id AND pub.context_version=p.note_context_version
    WHERE p.id=? AND p.status='active'
  ), member AS MATERIALIZED (
    SELECT f.factor,f.gap FROM source s JOIN valuation_factors f ON f.post_id=s.id AND f.context_version=s.note_context_version
      WHERE s.revoked=0 AND f.seq<=s.cutoff_seq
  ), tallies AS (
    SELECT 'factors' kind,factor code,COUNT(*) n FROM member GROUP BY factor HAVING COUNT(*)>=4
    UNION ALL SELECT 'gaps',gap,COUNT(*) FROM member WHERE gap<>'none' GROUP BY gap HAVING COUNT(*)>=4
  )
  SELECT s.note_context_version,s.revoked,s.cutoff_seq,s.own,(SELECT COUNT(*) FROM member) member_count,t.kind,t.code,
    CASE WHEN t.n>=8 THEN 'many' WHEN t.n>=4 THEN 'several' END band
  FROM source s LEFT JOIN tallies t ON s.revoked=0 AND (SELECT COUNT(*) FROM member)=12 ORDER BY t.kind,t.code`).bind(voter||"",id).all()).results;
 if(!rows.length)return null;
 const first=rows[0],base={myContribution:!!first.own,version:first.note_context_version};
 if(first.cutoff_seq===null)return {state:"waiting",...base};
 if(first.revoked||first.member_count!==FACTOR_COHORT)return {state:"withdrawn",...base};
 const out={state:"published",...base,sampleSize:FACTOR_COHORT,factors:[],gaps:[]};
 for(const row of rows)if(row.kind&&row.code)out[row.kind].push({code:row.code,band:row.band});
 return out;
}
export async function deleteFactor(db,postId,voter){
 if(!voter)return false;
 const r=await db.prepare(`DELETE FROM valuation_factors WHERE post_id=? AND bid_id IN
  (SELECT id FROM bids WHERE post_id=? AND voter_id=?)`).bind(postId,postId,voter).run();
 return Number(r.meta?.changes)>0;
}

export async function personalFactors(db,voter,page){
 if(!voter)return {items:[],more:false};
 const rows=(await db.prepare(`SELECT b.id ref,p.status,CASE WHEN p.status='active' THEN p.title END title
 FROM valuation_factors f JOIN bids b ON f.bid_id=b.id JOIN posts p ON p.id=f.post_id
 WHERE b.voter_id=? ORDER BY b.created_at DESC,b.id DESC LIMIT 13 OFFSET ?`).bind(voter,page*12).all()).results;
 return {items:rows.slice(0,12).map(r=>({ref:r.ref,...(r.status==="active"?{title:r.title}:{unavailable:true})})),more:rows.length>12};
}
export async function deleteFactorReference(db,ref,voter){
 if(!voter)return false;
 const x=await db.prepare("DELETE FROM valuation_factors WHERE bid_id=? AND EXISTS(SELECT 1 FROM bids b WHERE b.id=valuation_factors.bid_id AND b.voter_id=?)").bind(ref,voter).run();
 return Number(x.meta?.changes)>0;
}
