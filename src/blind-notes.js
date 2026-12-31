const bases=new Set(["spec","condition","comparables","delivery","limits"]);
export function parseBlindNote(note,amount,currency,parseMoney){
  if(!note||typeof note!=="object"||Array.isArray(note)||Object.keys(note).sort().join(",")!=="basis,high,low,version")return null;
  if(![note.low,note.high].every(x=>typeof x==="string"||(typeof x==="number"&&Number.isFinite(x))))return null;
  const lo=parseMoney(note.low,currency),hi=parseMoney(note.high,currency);
  if(!Number.isSafeInteger(note.version)||note.version<0||!bases.has(note.basis)||lo===null||hi===null||lo>amount||hi<amount)return null;
  return {basis:note.basis,lo,hi,version:note.version};
}
export async function blindNotes(db,voter,offset=0){
  if(!voter)return {items:[],more:false};
  // Only one voter's current page enters the peer-price window. SQL sends
  // just a relation, never peer counts, individual prices or the peer median.
  const sql=`WITH page AS MATERIALIZED (
    SELECT b.id,b.post_id,b.amount_minor,b.created_at,p.title,p.currency,p.status,
      p.note_context_version=n.context_version AS same,n.basis,n.low_minor,n.high_minor
    FROM bids b JOIN blind_estimate_notes n ON n.bid_id=b.id JOIN posts p ON p.id=b.post_id
    WHERE b.voter_id=? ORDER BY b.created_at DESC,b.id DESC LIMIT 13 OFFSET ?
  ), peer AS (
    SELECT s.id,o.amount_minor,ROW_NUMBER() OVER(PARTITION BY s.id ORDER BY o.amount_minor) rn,
       COUNT(*) OVER(PARTITION BY s.id) cnt
    FROM page s JOIN bids o ON o.post_id=s.post_id AND o.voter_id<>? WHERE s.status='active' AND s.same=1
  ), center AS (
    SELECT id,AVG(amount_minor) AS val FROM peer WHERE cnt>=5 AND rn IN ((cnt+1)/2,(cnt+2)/2) GROUP BY id
  ) SELECT s.id,s.status,
    CASE WHEN s.status='active' THEN s.post_id END post_id,CASE WHEN s.status='active' THEN s.title END title,
    CASE WHEN s.status='active' THEN s.currency END currency,CASE WHEN s.status='active' THEN s.basis END basis,
    CASE WHEN s.status='active' THEN s.low_minor END lo,CASE WHEN s.status='active' THEN s.high_minor END hi,
    CASE WHEN s.status='active' THEN s.amount_minor END amount,CASE WHEN s.status='active' THEN s.created_at END created_at,
    CASE WHEN s.status<>'active' THEN 'unavailable' WHEN s.same=0 THEN 'changed' WHEN c.val IS NULL THEN 'waiting'
        WHEN c.val<s.low_minor THEN 'below' WHEN c.val>s.high_minor THEN 'above' ELSE 'inside' END relation
    FROM page s LEFT JOIN center c ON c.id=s.id ORDER BY s.created_at DESC,s.id DESC`;
  const rows=(await db.prepare(sql).bind(voter,offset,voter).all()).results;
  return {items:rows.slice(0,12).map(r=>r.relation==="unavailable"?{id:r.id,relation:r.relation}:
    {id:r.id,postId:r.post_id,title:r.title,currency:r.currency,basis:r.basis,lowMinor:r.lo,highMinor:r.hi,amountMinor:r.amount,createdAt:r.created_at,relation:r.relation}),more:rows.length>12};
}
export async function removeBlindNote(db,voter,id){
  if(!voter)return false;
  const r=await db.prepare("DELETE FROM blind_estimate_notes WHERE bid_id=? AND EXISTS(SELECT 1 FROM bids b WHERE b.id=blind_estimate_notes.bid_id AND b.voter_id=?)").bind(id,voter).run();
  return Number(r.meta?.changes)>0;
}
