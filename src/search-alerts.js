// Private saved discovery filters. Events are sparse shared milestones. No
// visitor identifiers or stored query text are copied into the event table.
const fields=["q","category","currency","reveal","media","minVotes","age","sort","subcategory"];
const version=()=>crypto.randomUUID().replaceAll("-","");
const valid=v=>typeof v==="string"&&/^[0-9a-f]{32}$/.test(v);
const pageSize=20;
const maxSeq="(SELECT COALESCE(MAX(seq),0) FROM discovery_events)";
const plainRule=r=>({id:r.id,revision:r.revision,paused:!!r.paused,
  filters:{...JSON.parse(r.criteria),sort:r.ordering},createdAt:r.created_at});

function savedCriteria(input,parse) {
  if(!input||typeof input!=="object"||Array.isArray(input)||
      Object.entries(input).some(([k,v])=>!fields.includes(k)||typeof v!=="string"))return null;
  const result=parse(new URLSearchParams(input));
  if(!result||((result.reveal==="waiting"||result.reveal==="eligible")&&result.minVotes!=="0"))return null;
  // Keep only the terms actually used by discovery. Sorting affects reopening
  // the full search, not which new matches generate alerts.
  const {searchTerms,sort,...criteria}=result;
  criteria.q=searchTerms.join(" ");
  return {criteria:JSON.stringify(criteria),sort};
}

function matching(rule,hash,request,helpers) {
  const filters=helpers.discoveryFilters(new URLSearchParams(plainRule(rule).filters));
  const {filterSql,filterArgs}=helpers.discoveryWhere(request,hash,filters);
  const min=Number(filters.minVotes);
  const threshold=min>0?String(min):["revealed","accepting"].includes(filters.reveal)?"5":"posted";
  const accepting=filters.reveal==="accepting";
  // Use the latest qualifying milestone only. Intake may open either before
  // or after the vote threshold. Its previous token never marks a reopen read.
  const kind=accepting?"e.milestone IN (?,'intake')":"e.milestone=?";
  const scope=`FROM saved_searches s JOIN discovery_events e ON e.seq>s.start_seq
    JOIN posts p ON p.id=e.post_id
    WHERE s.id=? AND s.owner_hash=? AND s.revision=? AND s.paused=0
      AND ${kind} AND e.recorded_at>=datetime('now','-30 days')
      AND NOT EXISTS(SELECT 1 FROM search_receipts a WHERE a.search_id=s.id AND a.event_seq=e.seq)
      ${accepting?`AND NOT EXISTS(SELECT 1 FROM discovery_events newer WHERE newer.post_id=p.id
                    AND newer.milestone IN (?,'intake') AND newer.seq>e.seq)`:""}
      AND COALESCE(p.owner_hash,'')<>? AND ${filterSql}`;
  return {scope,args:[rule.id,hash,rule.revision,threshold,...(accepting?[threshold]:[]),hash,...filterArgs]};
}

export async function searchAlerts(request,env,url,id,helpers) {
  const {json,readJson,resolveOwnerHash,enforceRateLimit,rateLimited,discoveryFilters}=helpers;
  const db=env.DB,method=request.method;
  const hash=await resolveOwnerHash(request,db);
  if(!hash)return json({error:"CREATOR_IDENTITY_REQUIRED"},401);
  if(id&&id!=="read"&&!valid(id))return json({error:"INVALID_SEARCH_ID"},400);
  if(!(id==="read"?["POST"]:id?["GET","PUT","DELETE"]:["GET","POST"]).includes(method))
    return json({error:"METHOD_NOT_ALLOWED"},405);
  const read=method==="GET";
  const rate=await enforceRateLimit(env,request,read?"search-alerts-read":"search-alerts-write",read?120:60,900);
  if(!rate.allowed)return rateLimited(rate.retryAfter);
  const body=read?null:await readJson(request);
  const invalid=()=>json({error:"INVALID_SEARCH"},400);
  const conflict=()=>json({error:"SEARCH_CHANGED"},409);

  if(!id&&read){
    const summary=url.searchParams.get("summary");
    if(summary!==null&&summary!=="1")return invalid();
    const rules=(await db.prepare("SELECT * FROM saved_searches WHERE owner_hash=? ORDER BY created_at DESC,id DESC LIMIT 8").bind(hash).all()).results;
    const active=rules.filter(r=>!r.paused);
    // A badge counts subscriptions, not unique posts. Short circuit after the
    // first hit on home. Per-rule counts stop at 100 and are shown as 99+.
    const queries=active.map(rule=>{
      const {scope,args}=matching(rule,hash,request,helpers);
      return db.prepare(`SELECT COUNT(*) n FROM (SELECT 1 ${scope} LIMIT ${summary?1:100})`).bind(...args);
    });
    const counts=queries.length?await db.batch(queries):[];
    const byId=new Map(active.map((r,i)=>[r.id,Number(counts[i].results[0].n)]));
    const updated=[...byId.values()].filter(Boolean).length;
    if(summary)return json({updated});
    return json({updated,limit:8,rules:rules.map(r=>({...plainRule(r),unread:byId.get(r.id)||0}))});
  }
  if(!id){
    const input=savedCriteria(body?.filters,discoveryFilters);
    if(!input)return invalid();
    try{
      const row=await db.prepare(`INSERT INTO saved_searches(id,owner_hash,criteria,ordering,start_seq,revision)
        VALUES(?,?,?,?,${maxSeq},?) ON CONFLICT(owner_hash,criteria) DO NOTHING RETURNING *`)
        .bind(version(),hash,input.criteria,input.sort,version()).first();
      if(row)return json({created:true,rule:plainRule(row)},201);
      const duplicate=await db.prepare("SELECT * FROM saved_searches WHERE owner_hash=? AND criteria=?").bind(hash,input.criteria).first();
      return duplicate?json({created:false,rule:plainRule(duplicate)}):conflict();
    }catch(e){
      if(String(e.message).includes("SEARCH_LIMIT"))return json({error:"SEARCH_LIMIT"},409);
      throw e;
    }
  }
  const key=id==="read"?body?.id:id;
  if(!valid(key)||(!read&&!valid(body?.revision)))return invalid();
  const rule=await db.prepare("SELECT * FROM saved_searches WHERE id=? AND owner_hash=?").bind(key,hash).first();
  if(!rule)return json({error:"SEARCH_NOT_FOUND"},404);
  if(!read&&rule.revision!==body.revision)return conflict();
  if(method==="DELETE"){
    const result=await db.prepare("DELETE FROM saved_searches WHERE id=? AND owner_hash=? AND revision=? RETURNING id")
      .bind(id,hash,body.revision).first();
    return result?json({deleted:true}):conflict();
  }
  if(method==="PUT"){
    if(typeof body.paused!=="boolean")return invalid();
    if(!!rule.paused===body.paused)return json({rule:plainRule(rule)});
    const result=await db.prepare(`UPDATE saved_searches SET paused=?,revision=?,start_seq=${maxSeq}
      WHERE id=? AND owner_hash=? AND revision=? RETURNING *`)
      .bind(+body.paused,version(),id,hash,body.revision).first();
    return result?json({rule:plainRule(result)}):conflict();
  }
  if(rule.paused)return conflict();
  const {scope,args}=matching(rule,hash,request,helpers);
  if(id==="read"){
    const events=body.events;
    if(!Array.isArray(events)||!events.length||events.length>pageSize||!events.every(valid)||
        new Set(events).size!==events.length)return invalid();
    // Re-evaluate visibility and eligibility in the write statement. Each
    // receipt covers one rendered event of one rule, never an entire time range.
    const result=await db.prepare(`INSERT INTO search_receipts(search_id,event_seq)
      SELECT s.id,e.seq ${scope} AND e.token IN (${events.map(()=>"?").join(",")})
      ON CONFLICT(search_id,event_seq) DO NOTHING RETURNING event_seq`).bind(...args,...events).all();
    return json({updated:result.results.length});
  }
  const before=url.searchParams.get("before");
  if(before!==null&&!valid(before))return invalid();
  const rows=(await db.prepare(`SELECT e.token,e.milestone,e.recorded_at,p.id,p.title,p.category,p.currency,
      EXISTS(SELECT 1 FROM saved_posts b WHERE b.owner_hash=s.owner_hash AND b.post_id=p.id) AS saved,
      (SELECT COUNT(*) FROM bids b WHERE b.post_id=p.id) AS votes
    ${scope} ${before?"AND e.seq<(SELECT seq FROM discovery_events WHERE token=?)":""}
    ORDER BY e.seq DESC LIMIT ${pageSize+1}`).bind(...args,...(before?[before]:[])).all()).results;
  const items=rows.slice(0,pageSize).map(r=>({postId:r.id,title:r.title,category:r.category,currency:r.currency,
    votes:r.votes,saved:!!r.saved,event:r.token,milestone:r.milestone,at:r.recorded_at}));
  return json({items,nextCursor:rows.length>pageSize?items.at(-1).event:null});
}
