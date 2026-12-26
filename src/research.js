import { researchSummary } from "../public/research-math.js";
import {validSubcategory} from "../public/taxonomy.js";

const POOL = 200, MATCHES = 24, MIN_VOTES = 5;
export const CONTEXTS = Object.freeze({"闲置好物":["new","like_new","used","repair"],"技能服务":["remote","onsite","hybrid"],"奇怪需求":["idea","specified","flexible"]});
const currencies=new Set(["CNY","USD","SGD","HKD","EUR","GBP","JPY"]);
const keys=new Set(["q","category","currency","context","days","omit","subcategory"]);
export function researchFilter(params) {
  if ([...params.keys()].some(k=>!keys.has(k)||params.getAll(k).length!==1)) return null;
  const raw=params.get("q")||"", q=raw.trim(), category=params.get("category")||"",
    currency=params.get("currency")||"", context=params.get("context")||"",
    days=params.get("days")||"90", omit=params.get("omit")||"",subcategory=params.get("subcategory")||"";
  const terms=[...new Set(q.split(/\s+/u))];
  if ([...raw].length>48 || [...q].length<2 || /[\u0000-\u001f\u007f]/u.test(raw) || terms.length>4 ||
      !Object.hasOwn(CONTEXTS,category) || !currencies.has(currency) || !validSubcategory(category,subcategory,true) ||
      (context&&!CONTEXTS[category].includes(context)) || !["30","90","365"].includes(days) ||
      (omit&&!/^[A-Za-z0-9_-]{1,100}$/.test(omit))) return null;
  return {q:terms.join(" "),terms,category,currency,context,days:Number(days),omit,...(subcategory?{subcategory}:{})};
}

export async function researchReport(db, f) {
  // Limit text scans BEFORE applying literal keyword/condition filters. Limit the
  // number of posts entering the bid window separately. Counts and samples are
  // from the same SQL snapshot. Never trust denormalised posts.votes for reveal.
  const terms=f.terms.map(()=>"(instr(lower(title), lower(?))>0 OR instr(lower(evidence_description), lower(?))>0)").join(" AND ");
  const sql=`WITH poolplus AS MATERIALIZED (
    SELECT id,title,created_at,evidence_description,evidence_limits,evidence_context,evidence_prior_estimates,subcategory,note_context_version
    FROM posts WHERE status='active' AND category=? AND currency=? AND created_at BETWEEN datetime('now',?) AND CURRENT_TIMESTAMP
    ${f.omit?"AND id<>?":""} ${f.subcategory?"AND subcategory=?":""} ORDER BY created_at DESC,id DESC LIMIT ${POOL+1}
  ), pool AS MATERIALIZED (SELECT * FROM poolplus ORDER BY created_at DESC,id DESC LIMIT ${POOL}),
  matches AS MATERIALIZED (SELECT * FROM pool WHERE ${terms}${f.context?" AND evidence_context=?":""}),
  sample AS MATERIALIZED (SELECT * FROM matches ORDER BY created_at DESC,id DESC LIMIT ${MATCHES}),
  ranked AS (
    SELECT s.id,b.amount_minor,
      ROW_NUMBER() OVER (PARTITION BY s.id ORDER BY b.amount_minor) AS rn,
      COUNT(*) OVER (PARTITION BY s.id) AS n
    FROM sample s JOIN bids b ON b.post_id=s.id WHERE s.evidence_prior_estimates=0
  ), prices AS (
    SELECT id, MAX(n) AS n,
      ROUND(AVG(CASE WHEN rn IN ((n+1)/2,(n+2)/2) THEN amount_minor END)) AS median_minor
    FROM ranked GROUP BY id
  ), coverage AS (SELECT (SELECT COUNT(*) FROM poolplus) AS pool_plus,
      (SELECT COUNT(*) FROM matches) AS matched, (SELECT COUNT(*) FROM sample) AS examined,
      (SELECT COUNT(*) FROM sample WHERE evidence_prior_estimates=1) AS revised),
  eligible AS (
    SELECT s.id,s.title,s.evidence_description,s.evidence_limits,s.evidence_context,s.created_at,p.n,p.median_minor,s.subcategory,s.note_context_version
    FROM sample s JOIN prices p ON p.id=s.id WHERE p.n>=${MIN_VOTES} AND s.evidence_prior_estimates=0
  )
  SELECT c.*,e.* FROM coverage c LEFT JOIN eligible e ON TRUE ORDER BY e.created_at DESC,e.id DESC`;
  const args=[f.category,f.currency,"-"+f.days+" days",...(f.omit?[f.omit]:[]),...(f.subcategory?[f.subcategory==="unclassified"?"":f.subcategory]:[]),...f.terms.flatMap(t=>[t,t]),...(f.context?[f.context]:[])];
  const rows=(await db.prepare(sql).bind(...args).all()).results;
  const c=rows[0];
  const items=rows.filter(r=>r.id!=null).map(r=>({id:r.id,title:r.title,evidenceVersion:r.note_context_version,context:r.evidence_context,...(r.subcategory?{subcategory:r.subcategory}:{}),
    description:r.evidence_description,limits:r.evidence_limits,postedAt:r.created_at,votes:r.n,medianMinor:r.median_minor}));
  return {version:1,filters:{q:f.q,category:f.category,currency:f.currency,context:f.context,days:f.days,omit:f.omit,...(f.subcategory?{subcategory:f.subcategory}:{})},
    limits:{pool:POOL,matches:MATCHES,reveal:MIN_VOTES,minPosts:3},
    coverage:{pool:Math.min(POOL,c.pool_plus),poolClipped:c.pool_plus>POOL,matched:c.matched,examined:c.examined,
      revised:c.revised,pending:c.examined-c.revised-items.length,eligible:items.length},
    summary:researchSummary(items),items};
}
