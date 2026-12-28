// Public topic discovery: explicit bounded observations, not a popularity score.
// No guesses/asking values, comments, author identifiers, views or private data.
import {priceHint} from "./price-practice.js";
export const TOPIC_LIMITS=Object.freeze({newest:120,recentRows:360,commentSample:20,perLane:3});
export const TOPIC_LENSES=Object.freeze({all:null,goods:"闲置好物",services:"技能服务",ideas:"奇怪需求"});
const idPattern=/^[A-Za-z0-9_-]{1,100}$/;
// Same visibility rule used by public comment reads and private inbox.
export const visibleCommentThread=`(c.parent_id IS NULL OR EXISTS (
  SELECT 1 FROM post_comments root WHERE root.id = c.parent_id
    AND root.post_id = c.post_id AND root.parent_id IS NULL AND root.status = 'visible'
))`;
export function topicLens(params){
 if([...params.keys()].some(k=>k!=="lens")||params.getAll("lens").length>1)return null;
 const lens=params.get("lens")??"all";return Object.hasOwn(TOPIC_LENSES,lens)?lens:null;
}
export function topicId(params){
 const id=params.get("id");return params.size===1&&typeof id==="string"&&idPattern.test(id)?id:null;
}
const {newest,recentRows,commentSample,perLane}=TOPIC_LIMITS;
const recentWindow=`c.created_at>=datetime('now','-7 days') AND c.created_at<=CURRENT_TIMESTAMP`;
// Post-first lookup uses the existing comment post/status/date index. Examine
// only the most recent 20 qualifying rows, with a lower-bound display at 20.
// Use author_hash only within SQL to test whether >=2 cookie identities occur.
// Never expose the count of distinct identities or exact event timestamps.
const activitySql=`(SELECT json_object('n',COUNT(*),'multi',COUNT(DISTINCT author_hash)>=2,'latest',MAX(created_at))
  FROM (SELECT c.author_hash,c.created_at FROM post_comments c
    WHERE c.post_id=p.id AND c.status='visible' AND ${recentWindow} AND ${visibleCommentThread}
    ORDER BY c.created_at DESC,c.id DESC LIMIT ${commentSample}))`;
const baseProjection=`p.id,p.title,p.category,p.subcategory,p.currency,p.created_at,p.note_context_version,
  (SELECT COUNT(*) FROM (SELECT 1 FROM bids b WHERE b.post_id=p.id AND b.created_at<=CURRENT_TIMESTAMP LIMIT 5)) AS bid_count`;
function projection(row){
 const pending=Number(row.bid_count)<5,data={id:row.id,title:pending&&priceHint({title:row.title})?null:row.title,
   category:row.category,subcategory:row.subcategory||"",currency:row.currency,state:pending?"pending":"revealed"};
 if(pending)return {...data,bidCount:Number(row.bid_count)};
 const a=JSON.parse(row.activity||"{}");
 return {...data,referenceVersion:Number(row.note_context_version??0),commentCount:Number(a.n||0),capped:Number(a.n)>=commentSample,multipleVoices:a.multi===1};
}
function newer(a,b){return a.created_at===b.created_at?(a.id<b.id?1:a.id>b.id?-1:0):a.created_at<b.created_at?1:-1;}
function voicesFirst(a,b){
 const av=JSON.parse(a.activity||"{}").latest||"",bv=JSON.parse(b.activity||"{}").latest||"";
 return av===bv?newer(a,b):av<bv?1:-1;
}
export function chooseTopicLanes(rows){
 const pool=rows.filter(row=>typeof row.id==="string"&&idPattern.test(row.id));
 const ready=pool.filter(r=>Number(r.bid_count)>=5);
 const pending=pool.filter(r=>Number(r.bid_count)<5&&!priceHint({title:r.title})).sort(newer);
 const discussing=ready.filter(r=>JSON.parse(r.activity||"{}").multi===1).sort(voicesFirst);
 const opening=ready.filter(r=>JSON.parse(r.activity||"{}").multi!==1).sort(newer);
 function diverse(list){
  const result=[],seen=new Set();
  for(const row of list){if(!seen.has(row.category)){result.push(row);seen.add(row.category);if(result.length===perLane)break;}}
  for(const row of list){if(result.length===perLane)break;if(!result.includes(row))result.push(row);}
  return result.map(projection);
 }
 return {discussing:diverse(discussing),pending:diverse(pending),opening:diverse(opening)};
}
export async function topicBoard(db,lens){
 const category=TOPIC_LENSES[lens],filter=category?" AND p.category=?":"";
 // Bound the recent global comment input *before* joining, then filter
 // hidden/deleted posts and children of hidden roots. An omitted match is
 // never represented as a complete census. Newest per-category uses the
 // existing status/category index. Recheck per-post observations separately.
 const sql=`WITH newest AS MATERIALIZED (
   SELECT p.id FROM posts p WHERE p.status='active' AND p.created_at<=CURRENT_TIMESTAMP${filter}
   ORDER BY p.created_at DESC,p.id DESC LIMIT ${newest}
 ), recent AS MATERIALIZED (
   SELECT c.post_id,c.parent_id,c.created_at,c.id FROM post_comments c INDEXED BY idx_topic_visible_recent
   WHERE c.status='visible' AND ${recentWindow}
   ORDER BY c.created_at DESC,c.id DESC LIMIT ${recentRows}
 ), candidates AS MATERIALIZED (
   SELECT id FROM newest UNION
   SELECT c.post_id FROM recent c JOIN posts p ON p.id=c.post_id
   WHERE p.status='active' AND p.created_at<=CURRENT_TIMESTAMP AND ${visibleCommentThread}${filter}
 ), sources AS MATERIALIZED (
   SELECT ${baseProjection} FROM posts p JOIN candidates t ON t.id=p.id WHERE p.status='active'
 )
 SELECT p.*,CASE WHEN p.bid_count>=5 THEN ${activitySql} ELSE NULL END activity FROM sources p`;
 const {results}=await db.prepare(sql).bind(...(category?[category,category]:[])).all();
 return {lens,windowDays:7,limits:TOPIC_LIMITS,checkedAt:new Date().toISOString(),lanes:chooseTopicLanes(results||[])};
}
export async function topicPost(db,id){
 const row=await db.prepare(`WITH source AS MATERIALIZED (
   SELECT ${baseProjection} FROM posts p WHERE p.id=? AND p.status='active' AND p.created_at<=CURRENT_TIMESTAMP
 ) SELECT p.*,CASE WHEN p.bid_count>=5 THEN ${activitySql} ELSE NULL END activity FROM source p`).bind(id).first();
 if(!row)return null;return {post:projection(row),windowDays:7,commentSample,checkedAt:new Date().toISOString()};
}
