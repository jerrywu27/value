import assert from "node:assert/strict";import {randomUUID} from "node:crypto";import {spawn} from "node:child_process";
export async function verifyTopics({db,call,mf,pass}){
 const suffix=randomUUID().slice(0,8),pid=k=>"topic-"+suffix+"-"+k;
 const good=pid("goods"),service=pid("service"),idea=pid("idea"),pending=pid("pending"),future=pid("future"),price=pid("price"),many=pid("many"),hidden=pid("hidden");
 async function source(id,category,title,count,futureBid=false){
   await db.prepare("INSERT INTO posts(id,title,ask,ask_minor,currency,category,votes,views) VALUES(?,?,98765,9876500,'CNY',?,777,654)").bind(id,title,category).run();
   for(let i=0;i<count;i++)await db.prepare("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor,created_at) VALUES(?,?,?,100,10000,datetime('now','-1 day'))").bind(randomUUID(),id,randomUUID()).run();
   if(futureBid)await db.prepare("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor,created_at) VALUES(?,?,?,100,10000,datetime('now','+1 day'))").bind(randomUUID(),id,randomUUID()).run();
 }
 async function comment(post,author,parent=null,status="visible",when="-1 second",id="topic-comment-"+randomUUID()){
   await db.prepare("INSERT INTO post_comments(id,post_id,parent_id,author_hash,content,status,created_at) VALUES(?,?,?,?,?,?,datetime('now',?))").bind(id,post,parent,author,"PRIVATE_TOPIC_COMMENT_SENTINEL",status,when).run();return id;
 }
 await source(good,"闲置好物","话题测试物品 "+suffix,5);
 await source(service,"技能服务","话题测试服务 "+suffix,5);
 await source(idea,"奇怪需求","话题测试脑洞 "+suffix,5);
 await source(pending,"奇怪需求","新做一座猫咪纸箱城堡 "+suffix,4);
 await source(future,"奇怪需求","尚未合格 "+suffix,4,true);
 await source(price,"奇怪需求","心理价 888 元 "+suffix,1);
 await source(many,"技能服务","同一身份发言 "+suffix,5);
 await source(hidden,"奇怪需求","已隐藏 "+suffix,5);
 const root=await comment(good,"TOPIC_SECRET_AUTHOR_A",null,"visible","-1 second","topic-root-"+suffix);
 await comment(good,"TOPIC_SECRET_AUTHOR_B",root);
 const badRoot=await comment(good,"hidden-author",null,"hidden");
 await comment(good,"other-hidden-child",badRoot);
 await comment(good,"future-author",null,"visible","+1 day");
 await comment(good,"old-author",null,"visible","-8 days");
 await db.prepare("UPDATE post_comments SET creator_reply='PRIVATE_CREATOR_EDIT',creator_replied_at=CURRENT_TIMESTAMP WHERE id=?").bind(root).run();
 for(const id of [service,idea]){const root=await comment(id,"topic-voter-1");await comment(id,"topic-voter-2",root);}
 await comment(pending,"pending-private");await comment(pending,"pending-other-private");
 for(let i=0;i<25;i++)await comment(many,"same-cookie");
 await comment(many,"older-distinct",null,"visible","-2 days");
 await comment(hidden,"hidden-author");await db.prepare("UPDATE posts SET status='hidden' WHERE id=?").bind(hidden).run();
 const detail=async id=>(await call("/api/topics/post?id="+id)).post;
 const before=await db.prepare(`SELECT (SELECT COUNT(*) FROM bids) bids,(SELECT COUNT(*) FROM post_comments) comments,(SELECT TOTAL(views) FROM posts) views,
 (SELECT COUNT(*) FROM post_views) seen,(SELECT COUNT(*) FROM discovery_events) events,(SELECT COUNT(*) FROM api_rate_limits) rates`).first();
 const board=await call("/api/topics");assert.equal(board.windowDays,7);
 assert.ok(Object.values(board.lanes).every(rows=>rows.length<=3));
 assert.deepEqual(new Set(board.lanes.discussing.map(r=>r.category)),new Set(["闲置好物","技能服务","奇怪需求"]));
 const g=await detail(good);assert.deepEqual(g,{id:good,title:"话题测试物品 "+suffix,category:"闲置好物",subcategory:"",currency:"CNY",state:"revealed",referenceVersion:0,commentCount:2,capped:false,multipleVoices:true});
 assert.deepEqual(await detail(pending),{id:pending,title:"新做一座猫咪纸箱城堡 "+suffix,category:"奇怪需求",subcategory:"",currency:"CNY",state:"pending",bidCount:4});
 assert.equal((await detail(future)).bidCount,4);assert.equal((await detail(price)).title,null);
 const m=await detail(many);assert.equal(m.commentCount,20);assert.equal(m.capped,true);assert.equal(m.multipleVoices,false);
 await call("/api/topics/post?id="+hidden,{expect:404});await call("/api/topics/post?id="+pid("unknown"),{expect:404});
 for(const p of ["/api/topics?lens=evil","/api/topics?lens=ideas&lens=goods","/api/topics?extra=1","/api/topics/post?id="+good+"&guess=4","/api/topics/post?id=.."])await call(p,{expect:400});
 await call("/api/topics",{method:"POST",body:{id:good},expect:405});
 const response=await mf.dispatchFetch("http://localhost/api/topics?lens=ideas");assert.equal(response.headers.get("set-cookie"),null);assert.equal(response.headers.get("cache-control"),"no-store");
 const scoped=await response.json();assert.ok(Object.values(scoped.lanes).flat().every(p=>p.category==="奇怪需求"));assert.ok(scoped.lanes.discussing.some(r=>r.id===idea));assert.ok(scoped.lanes.pending.some(r=>r.id===pending));
 const json=JSON.stringify(board)+JSON.stringify(scoped)+JSON.stringify(g);
 for(const bad of ["9876500","PRIVATE_TOPIC_COMMENT","PRIVATE_CREATOR_EDIT","TOPIC_SECRET_AUTHOR","owner_hash","author_hash","ask_minor","medianMinor","hidden-author"])assert.ok(!json.includes(bad),bad);
 const after=await db.prepare(`SELECT (SELECT COUNT(*) FROM bids) bids,(SELECT COUNT(*) FROM post_comments) comments,(SELECT TOTAL(views) FROM posts) views,
 (SELECT COUNT(*) FROM post_views) seen,(SELECT COUNT(*) FROM discovery_events) events,(SELECT COUNT(*) FROM api_rate_limits) rates`).first();assert.deepEqual(after,before);
 const plan=(await db.prepare("EXPLAIN QUERY PLAN SELECT post_id FROM post_comments INDEXED BY idx_topic_visible_recent WHERE status='visible' AND created_at>=datetime('now','-7 days') AND created_at<=CURRENT_TIMESTAMP ORDER BY created_at DESC,id DESC LIMIT 360").all()).results;
 assert.ok(JSON.stringify(plan).includes("idx_topic_visible_recent"));
 pass("bounded topic lanes use actual five-estimate threshold, recent visible roots/children, sampled distinct identities, exact scope, no hidden content, cookies or write/event counters");
 // Existing public trending signals now honor hidden roots and window bounds too.
 const trend=async()=>(await call("/api/discover?sort=trending&q="+encodeURIComponent("话题测试物品 "+suffix))).posts.find(r=>r.id===good).trend.comments;
 assert.equal(await trend(),2);
 if(process.env.RUN_BROWSER==="1"){
   const child=spawn("python3",["scripts/topics-browser.py",String(await mf.ready),idea,pending],{stdio:"inherit"});
   assert.equal(await new Promise((ok,no)=>{child.once("exit",ok);child.once("error",no)}),0);
   pass("actual bilingual mobile topic board to live shared topic, controlled non-overwriting comment draft and real public submission, blind pending estimate, hidden/stale/network states");
 }
 await db.prepare("UPDATE post_comments SET status='hidden' WHERE id=?").bind(root).run();
 assert.equal((await detail(good)).commentCount,0);assert.equal((await detail(good)).multipleVoices,false);assert.equal(await trend(),0);
 await db.prepare("UPDATE posts SET status='hidden' WHERE id=?").bind(idea).run();
 await call("/api/topics/post?id="+idea,{expect:404});
 assert.ok(!Object.values((await call("/api/topics?lens=ideas")).lanes).flat().some(r=>r.id===idea));
 pass("shared discussion/root hide immediately removes dependent signals and topic post visibility; existing discovery trend matches public visibility");
}
