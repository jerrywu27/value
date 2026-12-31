export const ACTIONS=Object.freeze(["title","evidence","gallery","intake"]);
export function experimentStartInput(body,validId){
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).sort().join(",")!=="action,days,postId")return null;
 if(!validId(body.postId)||!ACTIONS.includes(body.action)||![7,14].includes(body.days))return null;
 return body;
}
// Only timestamped event rows, not historical aggregate counters or prices.
// View records are unique per post/viewer for the lifetime of the post.
const views=(id,lo,hi)=>`(SELECT COUNT(*) FROM post_views v WHERE v.post_id=${id} AND v.viewed_at>=1000*(${lo}) AND v.viewed_at<1000*(${hi}))`;
const bids=(id,lo,hi)=>`(SELECT COUNT(*) FROM bids b WHERE b.post_id=${id} AND b.created_at>=datetime(${lo},'unixepoch') AND b.created_at<datetime(${hi},'unixepoch'))`;
export async function startExperiment(db,owner,body,id){
 const lower="clock.now-?*86400";
 const sql=`WITH clock AS (SELECT unixepoch() AS now)
 INSERT INTO creator_experiments(id,post_id,action,days,started_at,baseline_full,baseline_views,baseline_bids,start_context,start_intake)
 SELECT ?,p.id,?,?,clock.now,COALESCE(unixepoch(p.created_at)<=(${lower}),0),
 ${views("p.id",lower,"clock.now")},${bids("p.id",lower,"clock.now")},p.note_context_version,p.intake_revision
 FROM posts p CROSS JOIN clock WHERE p.id=? AND p.owner_hash=? AND p.status='active'
 RETURNING id`;
 try{
  const r=await db.prepare(sql).bind(id,body.action,body.days,body.days,body.days,body.days,body.postId,owner).first();
  return r?{status:201,value:{id:r.id}}:{status:404,value:{error:"NOT_FOUND"}};
 }catch(e){
  if(String(e.message).includes("EXPERIMENT_LIMIT"))return {status:409,value:{error:"EXPERIMENT_LIMIT"}};
  if(String(e.message).includes("UNIQUE constraint failed: creator_experiments.post_id"))return {status:409,value:{error:"EXPERIMENT_ALREADY_OPEN"}};
  throw e;
 }
}
export async function listExperiments(db,owner,offset){
 const end="s.started_at+s.days*86400",until=`MIN(${end},s.now)`;
 const sql=`WITH page AS MATERIALIZED (
   SELECT e.*,p.title,p.status,p.note_context_version,p.intake_revision,unixepoch() AS now FROM creator_experiments e
   JOIN posts p ON p.id=e.post_id WHERE p.owner_hash=? ORDER BY e.started_at DESC,e.id DESC LIMIT 13 OFFSET ?
 )
 SELECT s.*,
 CASE WHEN s.status='active' AND s.state='observing' THEN ${views("s.post_id","s.started_at",until)} END AS live_views,
 CASE WHEN s.status='active' AND s.state='observing' THEN ${bids("s.post_id","s.started_at",until)} END AS live_bids
 FROM page s ORDER BY s.started_at DESC,s.id DESC`;
 const rows=(await db.prepare(sql).bind(owner,offset).all()).results;
 return {items:rows.slice(0,12).map(r=>{
  const basic={id:r.id,state:r.state};
  if(r.status!=="active")return {...basic,available:false};
  const observing=r.state==="observing",completed=r.state==="completed",end=r.started_at+r.days*86400;
  return {...basic,available:true,postId:r.post_id,title:r.title,action:r.action,days:r.days,startedAt:r.started_at,endAt:end,finishedAt:r.finished_at,
    baseline:{full:Boolean(r.baseline_full),views:r.baseline_views,bids:r.baseline_bids},
    followup:completed?{views:r.follow_views,bids:r.follow_bids}:observing?{views:r.live_views,bids:r.live_bids}:null,
    elapsedSeconds:completed?r.days*86400:Math.max(0,Math.min(end,r.finished_at??r.now)-r.started_at),
    readyToFinish:observing&&r.now>=end,
    furtherChange:completed?Boolean(r.additional_change):observing?(r.start_context!==r.note_context_version||r.start_intake!==r.intake_revision):null};
 }),more:rows.length>12};
}
export async function transitionExperiment(db,owner,id,op){
 const own="EXISTS(SELECT 1 FROM posts p WHERE p.id=creator_experiments.post_id AND p.owner_hash=?)";
 if(op==="delete"){
  const r=await db.prepare(`DELETE FROM creator_experiments WHERE id=? AND state<>'observing' AND ${own}`).bind(id,owner).run();
  return Number(r.meta?.changes)>0?{status:200,value:{removed:true}}:{status:404,value:{error:"NOT_FOUND"}};
 }
 let result;
 if(op==="cancel"){
  result=await db.prepare(`UPDATE creator_experiments SET state='cancelled',finished_at=unixepoch() WHERE id=? AND state='observing' AND ${own} RETURNING state`).bind(id,owner).first();
 }else{
  const end="started_at+days*86400";
  result=await db.prepare(`UPDATE creator_experiments SET state='completed',finished_at=unixepoch(),
  follow_views=${views("creator_experiments.post_id","started_at",end)},follow_bids=${bids("creator_experiments.post_id","started_at",end)},
  additional_change=(SELECT p.note_context_version<>start_context OR p.intake_revision IS NOT start_intake FROM posts p WHERE p.id=creator_experiments.post_id)
  WHERE id=? AND state='observing' AND unixepoch()>=${end} AND ${own}
  AND EXISTS(SELECT 1 FROM posts p WHERE p.id=creator_experiments.post_id AND p.status='active') RETURNING state`).bind(id,owner).first();
 }
 if(result)return {status:200,value:{state:result.state}};
 const row=await db.prepare(`SELECT state FROM creator_experiments WHERE id=? AND ${own}`).bind(id,owner).first();
 if(!row)return {status:404,value:{error:"NOT_FOUND"}};
 const target=op==="cancel"?"cancelled":"completed";
 return row.state===target?{status:200,value:{state:target}}:{status:409,value:{error:row.state==="observing"?"EXPERIMENT_NOT_DUE":"EXPERIMENT_ENDED"}};
}
