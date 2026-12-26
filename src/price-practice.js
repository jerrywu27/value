// Read-only practice. A round names the public evidence version, not a user.
// The reveal cohort ends at the (completed) second of the fifth distinct bid;
// later bids do not move its reference. Same-second ties are included.
const POOL=120, SIZE=3;
const tokenRe=/^([A-Za-z0-9_-]{1,100})~(0|[1-9][0-9]{0,14})$/;
export function practiceToken(s){return typeof s==="string"&&tokenRe.exec(s);}
export function practiceDay(now=Date.now()){return new Date(now+8*3600000).toISOString().slice(0,10);}
function key(s){let h=2166136261;for(const ch of s)h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;}
// Skip obvious self-disclosed prices rather than treating them as clues.
// Creator prose is not independently verified or subject to perfect semantic redaction.
export function priceHint(r){
  const raw=[r.title,r.evidence_description,r.evidence_limits].filter(Boolean).join(" ").normalize("NFKC");
  const units=/(?:[¥$€£￥]|\b(?:CNY|USD|JPY|GBP|HKD|SGD|EUR|RMB)\s*)\s*\d|\d[\d.,]*\s*(?:元|块钱|人民币|美元|日元|港币|英镑|欧元|dollars?\b|yen\b|CNY\b|USD\b|JPY\b|GBP\b|HKD\b|SGD\b|EUR\b)|(?:成交价|估价|心理价|售价|报价|标价|出价|原价|到手价|要价|asking price|sold for|median price)\s*[:：=]?\s*\d/iu;
  return units.test(raw);
}
export function pickPractice(rows,day){
  // Stable ordering across replicas; today's selection can change if the public pool changes.
  const ranked=rows.filter(r=>!priceHint(r)).map(r=>({round:r.id+"~"+r.note_context_version,category:r.category})).filter(r=>practiceToken(r.round))
    .sort((a,b)=>key(day+":"+a.round)-key(day+":"+b.round)||(a.round<b.round?-1:1));
  const out=[],seen=new Set();
  for(const r of ranked)if(!seen.has(r.category)){out.push(r);seen.add(r.category);if(out.length===SIZE)break;}
  for(const r of ranked)if(out.length<SIZE&&!out.includes(r))out.push(r);
  return out.map(x=>x.round);
}
const fifth="(SELECT created_at FROM bids WHERE post_id=p.id ORDER BY created_at ASC,id ASC LIMIT 1 OFFSET 4)";
async function dailyPool(db){
  const day=practiceDay();
  const rows=(await db.prepare(`WITH pool AS MATERIALIZED (SELECT id,category,currency,evidence_context,note_context_version,title,evidence_description,evidence_limits FROM posts INDEXED BY practice_current_pool
    WHERE status='active' AND evidence_prior_estimates=0 AND practice_first_context=note_context_version ORDER BY created_at DESC,id DESC LIMIT ${POOL})
    SELECT p.* FROM pool p WHERE ${fifth} < CURRENT_TIMESTAMP`).all()).results;
  return {day,rows,rounds:pickPractice(rows,day)};
}
export async function practiceDeck(db){
  const {day,rounds}=await dailyPool(db);
  return {day,rounds};
}
// Same bounded snapshot and selection as the practice deck, without answer,
// amount, media, creator, score or participation data. Avoids one GET per card.
export async function practiceLineup(db){
  const {day,rows,rounds}=await dailyPool(db);
  const byRound=new Map(rows.map(row=>[row.id+"~"+row.note_context_version,row]));
  return {day,cards:rounds.map(round=>{
    const {title,category,currency,evidence_context:context}=byRound.get(round);
    return {round,title,category,currency,context};
  })};
}
export async function practiceRound(db,token,answer){
  const m=practiceToken(token);if(!m)return null;
  const post="SELECT p.id,p.title,p.category,p.currency,p.evidence_description,p.evidence_limits,p.evidence_context,"+
    fifth+" cutoff FROM posts p WHERE p.id=? AND p.note_context_version=? AND p.status='active' AND p.evidence_prior_estimates=0 AND p.practice_first_context=p.note_context_version";
  const sql=answer?`WITH source AS MATERIALIZED (${post}), prices AS (
     SELECT b.amount_minor, ROW_NUMBER() OVER (ORDER BY b.amount_minor) rn,COUNT(*) OVER() n
     FROM source p JOIN bids b ON b.post_id=p.id WHERE p.cutoff<CURRENT_TIMESTAMP AND b.created_at<=p.cutoff)
     SELECT (SELECT title FROM source) title,(SELECT evidence_description FROM source) evidence_description,(SELECT evidence_limits FROM source) evidence_limits,MAX(n) n, ROUND(AVG(CASE WHEN rn IN ((n+1)/2,(n+2)/2) THEN amount_minor END)) median
     FROM prices HAVING MAX(n)>=5`:`WITH source AS MATERIALIZED (${post}) SELECT * FROM source WHERE cutoff<CURRENT_TIMESTAMP`;
  const r=await db.prepare(sql).bind(m[1],Number(m[2])).first();
  if(!r||priceHint(r))return null;
  return answer?{round:token,source:m[1],medianMinor:r.median,count:r.n}:
    {round:token,title:r.title,category:r.category,currency:r.currency,description:r.evidence_description,limits:r.evidence_limits,context:r.evidence_context};
}
