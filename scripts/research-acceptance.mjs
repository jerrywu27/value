import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {spawn} from "node:child_process";
export async function verifyResearch({db,call,mf,pass}){
  const route=(overrides={})=>"/api/market/research?"+new URLSearchParams({category:"闲置好物",currency:"CNY",context:"used",days:"90",q:"LabQuartz 64GB",...overrides});
  const ids=[];
  for (const [i,price,votes,flags] of [
    [0,10000,30,{}],[1,20000,5,{}],[2,30000,5,{}],[3,90000,6,{}],
    [4,77700,4,{}],[5,77700,5,{revised:1}],[6,77700,5,{status:"hidden"}],
    [7,77700,5,{status:"deleted"}],[8,77700,5,{currency:"USD"}],
    [9,77700,5,{category:"技能服务",context:"remote"}],[10,88800,5,{context:"new"}],
    [11,77700,5,{days:91}],[12,77700,5,{spec:"128GB"}],[13,77700,0,{claimed:99}],[14,77700,5,{days:-7}]
  ]){
    const id=randomUUID();ids.push(id);
    const title=(i<4?"LabQuartz model ":"LabQuartz EXCLUDED-")+i;
    await db.prepare(`INSERT INTO posts(id,title,ask,ask_minor,currency,category,status,votes,evidence_context,evidence_description,evidence_limits,evidence_prior_estimates,created_at)
      VALUES (?,?,123456,12345600,?,?,?,?,?,?,?,?,datetime('now',?))`).bind(id,title,flags.currency||"CNY",flags.category||"闲置好物",flags.status||"active",flags.claimed??votes,flags.context||"used",flags.spec||"公示 64GB <测试>", "不含配件",flags.revised||0,String(-(flags.days||0))+" days").run();
    if(votes)await db.batch(Array.from({length:votes},()=>db.prepare('INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES (?,?,?,?,?)').bind(randomUUID(),id,randomUUID(),Math.max(1,Math.round(price/100)),price)));
  }
  const r=await call(route());assert.deepEqual(r.summary,{posts:4,lowerMinor:17500,medianMinor:25000,upperMinor:45000});
  assert.deepEqual(r.items.map(i=>i.id).sort(),ids.slice(0,4).sort());
  assert.deepEqual([r.coverage.matched,r.coverage.pending,r.coverage.revised,r.coverage.eligible],[7,2,1,4]);
  assert.equal(r.items.find(row=>row.id===ids[0]).votes,30);
  assert.ok(r.items.every(row=>Object.keys(row).sort().join(",")==="context,description,evidenceVersion,id,limits,medianMinor,postedAt,title,votes"));
  assert.doesNotMatch(JSON.stringify(r),/EXCLUDED|123456|owner_hash|voter_id|amount_minor|creator_outcomes/);
  assert.equal((await call(route({omit:ids[0]}))).summary.posts,3);
  assert.equal((await call(route({days:"365"}))).items.length,5);
  assert.equal((await call(route({q:"LabQuartz %"}))).items.length,0);
  assert.equal((await call(route({currency:"USD"}))).summary,null);
  await call(route({context:"onsite"}),{expect:400});
  pass("evidence-matched price research: literal words, currency, context, 5-bid gate, after-bid revisions, dates, source omission and equal post weighting");
  if(process.env.RUN_BROWSER==="1"){
    const c=spawn("python3",["scripts/research-browser.py",String(await mf.ready)],{stdio:"inherit"});
    const code=await new Promise((resolve,reject)=>{c.on("close",resolve);c.on("error",reject)});
    assert.equal(code,0);pass("actual bilingual research browser workflow, local what-if and manual curation");
  }
  // Exercise search caps separately so broad scans cannot silently masquerade
  // as complete market coverage. This is a synthetic, isolated currency cohort.
  for(let batch=0;batch<7;batch++){
    const records=Array.from({length:30},(_,idx)=>{const n=String(batch*30+idx).padStart(3,"0");
      return db.prepare("INSERT INTO posts(id,title,ask,ask_minor,currency,category) VALUES(?,?,1,1,'JPY','奇怪需求')").bind("cap-"+n,"ResearchCap "+n)});
    await db.batch(records);
  }
  const cap=await call(route({currency:"JPY",category:"奇怪需求",context:"",q:"ResearchCap"}));
  assert.deepEqual(cap.coverage,{pool:200,poolClipped:true,matched:200,examined:24,revised:0,pending:24,eligible:0});
  assert.equal(cap.summary,null);assert.deepEqual(cap.items,[]);
  await db.prepare("UPDATE posts SET status='hidden' WHERE id=?").bind(ids[0]).run();
  assert.ok(!(await call(route())).items.some(i=>i.id===ids[0]));
  pass("research coverage has explicit scan and valuation caps; new reads drop moderated samples");
}
