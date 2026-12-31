import {buildSync} from 'esbuild';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
const schema = readFileSync('src/preview-schema.js','utf8');
assert.deepEqual([...schema.matchAll(/from "..\/migrations\/(.+\.sql)"/g)].map(m=>m[1]),readdirSync('migrations').filter(x=>x.endsWith('.sql')).sort());
const mf = new Miniflare(convertV4MiniflareOptions({
  modules:true,script:buildSync({entryPoints:['src/worker.js'],bundle:true,format:'esm',loader:{'.sql':'text'},write:false}).outputFiles[0].text,
  compatibilityDate:'2025-01-01',
  durableObjects:{PREVIEW_COMMUNITY:{className:'PreviewCommunity',useSQLite:true}},
  bindings:{COMMUNITY_MODE:'sandbox'},host:'127.0.0.1',port:0,
  assets:{directory:resolve('public'),binding:'ASSETS',routerConfig:{has_user_worker:true,static_routing:{user_worker:['/api/*','/play/case','/play/case/*','/museum','/museum/*','/life','/life/*']}}}
}));
async function api(path,method='GET',body,cookie='',status=200,fixtureIP=''){
  const res=await mf.dispatchFetch('http://localhost/api/'+path,{method,headers:{cookie,'Content-Type':'application/json',...(fixtureIP?{'CF-Connecting-IP':fixtureIP}:{})},body:JSON.stringify(body)});
  const text=await res.text();
  assert.equal(res.status,status,path+' '+text.slice(0,400));
  assert.equal(res.headers.get('x-community-mode'),'sandbox');
  return JSON.parse(text);
}
try {
  // Preview crawlers must not receive a generic app shell, or touch the shared DO.
  const invite=await mf.dispatchFetch("http://localhost/play/case/small-poster?lang=zh-CN",{headers:{cookie:"value_owner=test-not-serialized"}});
  const first=await invite.text();assert.equal(invite.status,200);assert.equal(invite.headers.get("x-community-mode"),"sandbox");assert.equal(invite.headers.get("set-cookie"),null);
  assert.match(first,/谁拍板/);assert.doesNotMatch(first,/三组人|test-not-serialized/);
  const state=await api('readiness');
  assert.equal(state.ready && state.sandbox,true);
  assert.match(await (await mf.dispatchFetch('http://localhost/life/now?lang=en')).text(),/The What-Now Almanac/);
  assert.deepEqual((await api('life/circles')).items,[]);assert.match(await (await mf.dispatchFetch('http://localhost/life/circles?lang=en')).text(),/The Question Table/);
  const life=await mf.dispatchFetch('http://localhost/life/crunch?lang=en');assert.equal(life.status,200);assert.match(await life.text(),/last crunch/);assert.deepEqual((await api('life/feed')).items,[]);assert.deepEqual((await api('life/pulse')).topics,[]);
  if(process.env.RUN_BROWSER==='1'){
    // Exercise the actual empty-room homepage before later gates publish eligible price fixtures.
    const {spawn}=await import('node:child_process');const field=spawn('python3',['scripts/field-book-browser.py',String(await mf.ready)],{stdio:'inherit'});
    assert.equal(await new Promise((ok,no)=>{field.once('exit',ok);field.once('error',no)}),0);
    const transport=spawn('python3',['scripts/home-source-transport-browser.py',String(await mf.ready)],{stdio:'inherit'});
    assert.equal(await new Promise((ok,no)=>{transport.once('exit',ok);transport.once('error',no)}),0);
  }
  const museum=await mf.dispatchFetch('http://localhost/museum/invisible-work?lang=en');assert.equal(museum.status,200);assert.match(await museum.text(),/The Invisible Hour/);assert.deepEqual((await api('museum/rooms/invisible-work')).items,[]);
  assert.equal((await api('me/museum/desk','GET',undefined,'',401)).error,'CREATOR_IDENTITY_REQUIRED');
  const tour=await mf.dispatchFetch('http://localhost/museum/tour/one-question?lang=en');assert.equal(tour.status,200);assert.match(await tour.text(),/One More Question/);assert.deepEqual((await api('museum/tour/stops?ids='+'a'.repeat(32))).stops,[null]);
  const fixtures = (await api('community?mode=all')).items;
  assert.ok(fixtures.length >= 2 && fixtures.every(item=>item.title.startsWith('【示例】')));
  const owner='value_owner='+randomUUID();
  const viewer='value_owner='+randomUUID();
  const {id}=await api('posts','POST',{title:'隔离测试键盘',ask:'125',category:'闲置好物',currency:'CNY',evidence:{context:'used',description:'隔离专用白轴规格',limits:'无原装线'}},owner,201);
  const post='posts/'+id;
  const labQuery='market/research?'+new URLSearchParams({q:'隔离测试键盘 白轴',category:'闲置好物',currency:'CNY',context:'used'});
  assert.equal((await api(labQuery)).coverage.pending,1);
  assert.deepEqual((await api(labQuery)).items,[]);
  const initialEvidence=(await api(post)).evidence;
  assert.equal(initialEvidence.description,'隔离专用白轴规格');
  assert.equal(initialEvidence.context,'used');
  assert.equal(initialEvidence.priorEstimates,false);
  assert.equal((await api(post)).ask,null);
  assert.equal((await api('discover?q='+encodeURIComponent('白轴规格 无原装线')+'&sort=relevance')).posts[0].id,id);
  await api('me/'+post+'/evidence','GET',undefined,viewer,404);
  await api(post+'/bids','POST',{amount:'99'},owner,403);
  const voters=Array.from({length:5},()=> 'value_voter='+randomUUID());
  for(const [i,voter] of voters.entries()){
    const data=await api(post+'/bids','POST',{amount:String(100+i*10)},voter,201);
    assert.equal(data.revealed,i===4);
    if(i<4) assert.equal((await api(post)).ask,null);
  }
  const study=await api(labQuery);
  assert.deepEqual(study.items.map(r=>[r.id,r.medianMinor,r.votes]),[[id,12000,5]]);
  assert.equal(study.summary,null);
  console.log('PASS isolated sandbox evidence research: pending-to-revealed sample with suppressed cohort band');
  await api(post+'/bids','POST',{amount:'99'},voters[0],409);
  assert.equal((await api(post)).median,120);
  assert.equal((await api('me/estimates','GET',undefined,voters[0])).items[0].myEstimate,100);
  const {comment}=await api(post+'/comments','POST',{content:'测试留言'},voters[1],201);
  const discussion=await api('me/discussions?state=mine','GET',undefined,voters[1]);
  assert.equal(discussion.items[0].id,comment.id);
  assert.equal((await api('me/discussions/summary','GET',undefined,owner)).mine,0);
  assert.equal((await api(post+'/comments?focus='+comment.id)).focusFound,true);
  assert.equal((await api(post+'/comments')).total,1);
  assert.ok((await api('me/saved','PUT',{postId:id,saved:true},viewer)).savedIds.includes(id));
  assert.ok(!(await api('me/saved','GET',undefined,owner)).savedIds.includes(id));
  assert.equal((await api('discover?q='+encodeURIComponent('隔离测试键盘'))).total,1);
  const counts = await api('me/notifications/unread-count?home=1','GET',undefined,owner);
  assert.deepEqual(Object.keys(counts).sort(),['unanswered','unreadCount']);
  assert.equal(counts.unanswered,1);
  assert.equal((await api('me/notifications/unread-count?home=1','GET',undefined,viewer)).unanswered,0);
  await api('me/notifications/unread-count?home=1','GET',undefined,'',401);
  const picks=async (cookie,category='')=>(await api('community?mode=suggested&category='+encodeURIComponent(category),'GET',undefined,cookie)).items;
  const personal=await picks(voters[0]);
  assert.equal(personal[0].reason,'recent');
  assert.equal(personal[0].category,'闲置好物');
  assert.equal(personal[1].category,'奇怪需求');
  assert.equal((await picks(viewer))[0].reason,'almost');
  assert.ok(personal.every(row=>!('affinity' in row || 'voter_id' in row || 'ask' in row || 'median' in row)));
  assert.equal((await picks(viewer,'奇怪需求')).length,1);
  const discover = await api('discover?sort=for-you','GET',undefined,viewer+'; '+voters[0]);
  assert.ok(discover.posts.some(item=>item.recommendation?.basis==='estimate-history'));
  assert.ok(discover.posts.every(item=>Object.keys(item.recommendation).join(',')==='basis'));
  const newViewer = await api('discover?sort=for-you','GET',undefined,viewer);
  assert.ok(newViewer.posts.every(item=>item.recommendation.basis==='quality-and-recency'));
  const privateReview = await api('me/estimates/review','GET',undefined,voters[1]);
  assert.deepEqual(privateReview.summary,{total:1,lower:0,close:1,higher:0});
  assert.equal((await api('me/estimates/review','GET',undefined,owner)).summary.total,0);
  await api('community?mode=suggested&category=bad','GET',undefined,'',400);
  const extra=await api('posts','POST',{title:'隔离测试音箱',ask:'200',category:'闲置好物',currency:'CNY'},owner,201);
  assert.ok(!(await picks(owner)).some(item=>item.id===extra.id));
  assert.equal((await picks(voters[0]))[1].category,'奇怪需求');
  await api('posts/'+extra.id+'/bids','POST',{amount:'80'},voters[0],201);
  assert.ok(!(await picks(voters[0])).some(item=>item.id===extra.id));
  const bench = 'me/benchmarks?days=90&currency=CNY&category='+encodeURIComponent('闲置好物');
  await api(bench,'GET',undefined,'',401);
  for(const bad of ['days=7','currency=AAA','state=toString','offset=-1','offset=00','category=unknown']){
    await api('me/benchmarks?'+bad,'GET',undefined,owner,400);
  }
  const portfolio = await api(bench,'GET',undefined,owner);
  assert.equal(portfolio.total,2);
  assert.equal(portfolio.items[0].id,extra.id);
  assert.equal(portfolio.items[0].remaining,4);
  assert.ok(!('median' in portfolio.items[0] || 'peerMedian' in portfolio.items[0]));
  assert.equal(portfolio.items[1].median,120);
  assert.equal(portfolio.items[1].peerMedian,null);
  assert.equal(portfolio.items[1].peerPosts,1);
  assert.equal((await api(bench+'&state=waiting','GET',undefined,owner)).total,1);
  assert.equal((await api(bench+'&state=revealed','GET',undefined,owner)).total,1);
  assert.equal((await api(bench,'GET',undefined,viewer)).total,0);
  const market=await api('market/overview?days=90&currency=CNY&category='+encodeURIComponent('闲置好物'));
  assert.equal(market.summary.median,null);
  assert.deepEqual(market.coverage,[{category:'闲置好物',active:4,mature:2,oneAway:1,noBids:0}]);
  console.log('PASS market coverage, pending price suppression, owner-only benchmarking and filters');
  console.log('PASS personalized ranking, diversity, privacy and owner-scoped tasks');
  console.log('PASS isolated preview community, voting, history, discussion, search and private saves');
  const op='me/posts/'+id+'/outcome';
  const privateReport=(await api(op,'PUT',{kind:'sold',amount:'119.25',shared:false,revision:null},owner)).outcome;
  assert.equal(privateReport.snapshot.difference,-0.75);
  assert.equal((await api(post+'/outcome')).outcome,null);
  await api(op,'GET',undefined,viewer,404);
  const optIn=(await api(op,'PUT',{kind:'sold',amount:'119.25',shared:true,revision:privateReport.revision},owner)).outcome;
  assert.equal((await api(post+'/outcome')).outcome.amount,119.25);
  await api(op,'DELETE',{revision:optIn.revision},owner);
  assert.equal((await api(post+'/outcome')).outcome,null);
  console.log('PASS durable-object journal create, visibility, snapshot and withdrawal');
  await api('me/watchlist','GET',undefined,'',401);
  const beforeWatch=await api('me/watchlist','GET',undefined,viewer);
  assert.equal(beforeWatch.summary.unread,0);
  await api('me/saved','PUT',{postId:extra.id,saved:true},viewer);
  await api('me/posts/'+extra.id+'/evidence','PUT',{revision:null,evidence:{description:'更新的合成音箱规格',context:'used'}},owner);
  const watch=await api('me/watchlist','GET',undefined,viewer);
  assert.equal(watch.summary.unread,1);
  assert.equal(watch.items.find(r=>r.id===extra.id).updates.evidence,true);
  assert.equal((await api('me/watchlist','GET',undefined,owner)).summary.total,0);
  assert.ok(!('items' in await api('me/watchlist?summary=1','GET',undefined,viewer)));
  console.log('PASS private durable-object watchlist snapshots, evidence updates and identity isolation');
  const subscriber='value_owner='+randomUUID();
  const alerts='me/searches';
  const rule=(await api(alerts,'POST',{filters:{q:'键盘',reveal:'accepting'}},subscriber,201)).rule;
  assert.deepEqual(await api(alerts+'?summary=1','GET',undefined,subscriber),{updated:0});
  const intentPath='posts/'+id+'/intake',manage='me/'+intentPath;
  assert.equal((await api(intentPath)).open,false);
  const enabled=(await api(manage,'PUT',{open:true,revision:null},owner)).revision;
  assert.equal((await api(intentPath)).open,true);
  assert.deepEqual(await api(alerts+'?summary=1','GET',undefined,subscriber),{updated:1});
  const hits=await api(alerts+'/'+rule.id,'GET',undefined,subscriber);
  assert.deepEqual(hits.items.map(i=>i.postId),[id]);
  await api(alerts+'/'+rule.id,'GET',undefined,owner,404);
  const receipt={id:rule.id,revision:rule.revision,events:[hits.items[0].event]};
  assert.equal((await api(alerts+'/read','POST',receipt,subscriber)).updated,1);
  assert.equal((await api(alerts+'/read','POST',receipt,subscriber)).updated,0);
  assert.equal((await api(alerts+'?summary=1','GET',undefined,subscriber)).updated,0);
  console.log('PASS sandbox search alerts, opening milestone, owner-scoped results and exact receipt replay');
  await api(intentPath,'POST',{kind:'ready',revision:null,intakeRevision:enabled},owner,403);
  const interest=(await api(intentPath,'POST',{kind:'ready',revision:null,intakeRevision:enabled},viewer)).intent;
  assert.equal((await api('me/intents?role=creator','GET',undefined,owner)).counts.creatorPending,1);
  assert.equal((await api(intentPath)).ownIntent,null);
  await api('me/intents/'+interest.id+'/respond','POST',{revision:interest.revision,state:'acknowledged'},owner);
  const reply=(await api(intentPath,'GET',undefined,viewer)).ownIntent;
  assert.equal(reply.unread,true);
  assert.equal((await api('me/intents/'+reply.id+'/read','POST',{revision:reply.revision},viewer)).updated,1);
  await api('me/intents/'+reply.id,'DELETE',{revision:reply.revision},viewer);
  await api(manage,'PUT',{open:false,revision:enabled},owner);
  console.log('PASS isolated durable-object opt-in intent, private response, acknowledgement and withdrawal');
  if(process.env.RUN_BROWSER==='1') {
    console.log(String(await mf.ready));
    const {spawn}=await import("node:child_process");
    const door=spawn("python3",["scripts/home-life-door-browser.py",String(await mf.ready)],{stdio:"inherit"});
    assert.equal(await new Promise((ok,no)=>{door.once("exit",ok);door.once("error",no)}),0);
    const roles=spawn("python3",["scripts/role-browser.py",String(await mf.ready)],{stdio:"inherit"});
    assert.equal(await new Promise((ok,no)=>{roles.once("exit",ok);roles.once("error",no)}),0);
    const pocket=spawn("python3",["scripts/role-pocket-browser.py",String(await mf.ready)],{stdio:"inherit"});
    assert.equal(await new Promise((ok,no)=>{pocket.once("exit",ok);pocket.once("error",no)}),0);
    const trios=spawn("python3",["scripts/trio-browser.py",String(await mf.ready)],{stdio:"inherit"});
    assert.equal(await new Promise((ok,no)=>{trios.once("exit",ok);trios.once("error",no)}),0);
    const choices=spawn("python3",["scripts/choice-round-browser.py",String(await mf.ready)],{stdio:"inherit"});
    assert.equal(await new Promise((ok,no)=>{choices.once("exit",ok);choices.once("error",no)}),0);
    const surfaces=spawn("python3",["scripts/surface-browser.py",String(await mf.ready)],{stdio:"inherit"});
    assert.equal(await new Promise((ok,no)=>{surfaces.once("exit",ok);surfaces.once("error",no)}),0);
    const child=spawn("python3",["scripts/preview-browser.py",String(await mf.ready)],{stdio:"inherit",env:{...process.env,TEST_COMMENTER:voters[1].split("=")[1],TEST_COMMENT_ID:comment.id,TEST_OWNER:owner.split("=")[1],TEST_WATCHER:viewer.split("=")[1],TEST_WATCH_POST:extra.id,TEST_INTENT_POST:id}});
    assert.equal(await new Promise(resolve=>child.on("exit",resolve)),0);
    const routeBrowser=spawn("python3",["scripts/route-browser.py",String(await mf.ready),id],{stdio:"inherit"});
    assert.equal(await new Promise((resolve,reject)=>{routeBrowser.once("exit",resolve);routeBrowser.once("error",reject)}),0);
    const delivery=spawn("python3",["scripts/delivery-browser.py",String(await mf.ready)],{stdio:"inherit"});
    assert.equal(await new Promise((ok,no)=>{delivery.once("exit",ok);delivery.once("error",no)}),0);
  }
  // New private-note account is disjoint from the rest of this disposable sandbox.
  const noteOwner='value_owner='+randomUUID(),noteVoter='value_voter='+randomUUID();
  const blank=await api('posts','POST',{title:'独立判断手记演练',ask:'90',currency:'CNY',category:'闲置好物'},noteOwner,201);
  const np='posts/'+blank.id,ctx=(await api(np)).noteContext;
  await api(np+'/bids','POST',{amount:'100',blindNote:{basis:'spec',low:'95',high:'105',version:ctx}},noteVoter,201,'192.0.2.201');
  assert.equal((await api('me/estimates/notes','GET',undefined,noteVoter)).items[0].relation,'waiting');
  for(let i=0;i<5;i++)await api(np+'/bids','POST',{amount:'85'},'value_voter='+randomUUID(),201,'192.0.2.'+(202+i));
  const notebook=(await api('me/estimates/notes','GET',undefined,noteVoter)).items[0];assert.equal(notebook.relation,'below');
  assert.equal((await api('me/estimates/notes','GET',undefined,noteOwner)).items.length,0);
  await api('me/estimates/notes/remove','POST',{id:notebook.id},noteVoter);
  assert.equal((await api(np)).votes,6);console.log('PASS isolated durable-object private notebook sealing, five-other threshold, owner isolation and independent deletion');
  const observing=await api('me/experiments/start','POST',{postId:blank.id,action:'title',days:7},noteOwner,201,'192.0.2.211');
  let desk=await api('me/experiments','GET',undefined,noteOwner);assert.equal(desk.items[0].state,'observing');
  assert.equal(desk.items[0].baseline.full,false);
  assert.equal((await api('me/experiments','GET',undefined,viewer)).items.length,0);
  await api('me/experiments/action','POST',{id:observing.id,op:'complete'},noteOwner,409,'192.0.2.211');
  await api('me/experiments/action','POST',{id:observing.id,op:'cancel'},noteOwner,200,'192.0.2.211');
  assert.equal((await api('me/experiments','GET',undefined,noteOwner)).items[0].state,'cancelled');
  await api('me/experiments/action','POST',{id:observing.id,op:'delete'},noteOwner,200,'192.0.2.211');
  console.log('PASS isolated durable-object private observation: baseline, due gate, owner isolation, cancellation and deletion');
  const typed=await api('posts','POST',{title:'隔离细分类样本',ask:'120',currency:'CNY',category:'闲置好物',subcategory:'goods-digital'},noteOwner,201,'192.0.2.224');
  const facetQuery='discover?'+new URLSearchParams({q:'隔离细分类样本',category:'闲置好物',subcategory:'goods-digital'});
  assert.equal((await api(facetQuery)).posts[0].id,typed.id);
  assert.equal((await api('posts/'+typed.id)).subcategory,'goods-digital');
  const taxonomy=await api('me/posts/'+typed.id+'/taxonomy','GET',undefined,noteOwner);
  await api('me/posts/'+typed.id+'/taxonomy','PUT',{subcategory:'goods-home',revision:taxonomy.revision},noteOwner,200,'192.0.2.224');
  assert.equal((await api(facetQuery)).total,0);
  console.log('PASS isolated durable-object typed publication, exact facet search and owner reclassification');
  let deck=await api('practice/deck');
  if(!deck.rounds.length){await new Promise(r=>setTimeout(r,1100));deck=await api('practice/deck');}
  assert.ok(deck.rounds.length>0&&deck.rounds.length<=3);const practiceKey=encodeURIComponent(deck.rounds[0]);
  const practiceCard=await api('practice/card?round='+practiceKey);
  assert.deepEqual(Object.keys(practiceCard).sort(),['category','context','currency','description','limits','round','title'].sort());
  const comparison=await api('practice/reveal?round='+practiceKey);
  assert.ok(comparison.count>=5&&comparison.medianMinor>0);
  console.log('PASS isolated durable-object daily practice without bid submission or answer on prompt');
  let demos=await api('practice-demo/deck');
  if(!demos.rounds.length){await new Promise(r=>setTimeout(r,1150));demos=await api('practice-demo/deck');}
  assert.equal(demos.rounds.length,2);
  for(const key of demos.rounds){
    const qp='?round='+encodeURIComponent(key),response=await mf.dispatchFetch('http://localhost/api/practice-demo/card'+qp);
    assert.equal(response.headers.get('x-practice-fixture'),'synthetic-walkthrough');assert.equal(response.headers.get('set-cookie'),null);
    const d=await response.json();assert.ok(d.title.startsWith('【示例】'));assert.equal(d.medianMinor,undefined);
    const answer=await api('practice-demo/reveal'+qp);
    assert.ok(answer.count===5&&answer.medianMinor===40000||answer.count===6&&answer.medianMinor===83500);
    await api('practice/card'+qp,'GET',undefined,'',404);
  }
  await api('practice-demo/card?round='+practiceKey,'GET',undefined,'',404);
  for(const [suffix,method] of [['reveal','POST'],['posts','GET'],['me/identity','GET']]){
    const r=await mf.dispatchFetch('http://localhost/api/practice-demo/'+suffix,{method});assert.equal(r.status,404);
  }
  if(process.env.RUN_BROWSER==='1'){
    const {spawn}=await import("node:child_process");const b=spawn("python3",["scripts/practice-demo-browser.py",String(await mf.ready)],{stdio:"inherit"});
    assert.equal(await new Promise((resolve,reject)=>{b.once("exit",resolve);b.once("error",reject)}),0);
  }
  console.log('PASS explicit read-only walkthrough uses separate sandbox object; sample rounds, progress and links cannot cross into ordinary practice');
  const inv=await api('invitation/'+typed.id,'GET',undefined,noteOwner);
  assert.equal(inv.state,'owner');assert.equal(inv.ask,undefined);
  const newPeer='value_voter='+randomUUID();
  const activePrompt=await api('invitation/'+typed.id);assert.equal(activePrompt.state,'open');
  const invResult=await api('posts/'+typed.id+'/bids','POST',{amount:'133',invitationContext:activePrompt.version},newPeer,201,'192.0.2.219');
  assert.equal(invResult.ok,true);assert.equal((await api('invitation/'+typed.id,'GET',undefined,newPeer)).state,'submitted');
  console.log('PASS isolated durable-object spoiler-free invitation uses the same actual bid ledger');
  const factorFixture=(await api('posts','POST',{title:'隔离线索汇总验收',ask:'120',category:'闲置好物',currency:'CNY'},'value_owner='+randomUUID(),201,'198.51.100.10')).id;
  const factorPath='valuation-factors/'+factorFixture;
  const contributors=Array.from({length:12},()=> 'value_voter='+randomUUID());
  assert.deepEqual(await api(factorPath),{state:'waiting',myContribution:false,version:0});
  for(let i=0;i<12;i++){
    const result=await api('posts/'+factorFixture+'/bids','POST',{amount:'110',valuationFactors:{version:0,factor:i<8?'condition':'comparables',gap:'proof'}},contributors[i],201,'198.51.100.'+(11+i));
    assert.equal(result.factorAccepted,true);
    if(i<11)assert.equal((await api(factorPath)).state,'waiting');
  }
  const published=await api(factorPath);assert.equal(published.state,'published');assert.equal(published.sampleSize,12);
  assert.deepEqual(published.factors,[{code:'comparables',band:'several'},{code:'condition',band:'many'}]);
  assert.equal((await api('me/valuation-factors/'+factorFixture,'DELETE',undefined,contributors[0],200,'198.51.100.24')).removed,true);
  assert.equal((await api(factorPath)).state,'withdrawn');assert.equal((await api('posts/'+factorFixture)).votes,12);
  console.log('PASS isolated durable-object voluntary fixed aggregate, no partial disclosure and full report withdrawal without changing votes');
  const docs=[];
  for(let i=0;i<4;i++){
   const r=await api("posts","POST",{title:"DossierSandbox model "+i,ask:"500",category:"闲置好物",currency:"CNY",evidence:{context:"used",description:"DossierSandbox tactile"}},'value_owner='+randomUUID(),201,'203.0.113.'+(20+i));
   for(let j=0;j<5;j++)await api("posts/"+r.id+"/bids","POST",{amount:String(100+j*10)},'value_voter='+randomUUID(),201,'203.0.113.'+(30+i*5+j));
   docs.push(r.id+"~0");
  }
  const param=new URLSearchParams({source:docs[0],q:"DossierSandbox tactile"});for(const peer of docs.slice(1))param.append("peer",peer);
  const dossier=await api("value-dossier?"+param);
  assert.equal(dossier.source.count,5);assert.equal(dossier.summary.posts,3);assert.equal(dossier.source.evidenceStatus,"consistent");
  param.set("check",dossier.check);assert.equal((await api("value-dossier?"+param)).check,dossier.check);
  assert.equal((await api("value-dossier?"+param)).source.ask,undefined);
  console.log("PASS isolated durable-object coherent version-pinned dossier and deterministic current public checksum");
  const topics=await api("topics?lens=goods");
  assert.ok(Object.values(topics.lanes).flat().every(p=>p.category==="闲置好物"&&!Object.hasOwn(p,"ask")&&!Object.hasOwn(p,"median")));
  const topic=(await api("topics/post?id="+id)).post;
  assert.equal(topic.state,"revealed");assert.ok(topic.commentCount>=1&&!Object.hasOwn(topic,"content"));
  console.log("PASS sandbox public topic scopes and observed visible discussions, no rates or private estimates");
  const ordinaryDeck=await api("practice/deck"),lineup=await api("practice/lineup");
  assert.deepEqual(lineup.cards.map(c=>c.round),ordinaryDeck.rounds);
  assert.ok(lineup.cards.every(c=>Object.keys(c).sort().join(",")==="category,context,currency,round,title"));
  for(const name of ["practice-demo","practice-duel-demo"]){
    const blocked=await mf.dispatchFetch("http://localhost/api/"+name+"/lineup");assert.equal(blocked.status,404);
  }
  console.log("PASS ordinary sandbox daily public lineup distinct from both simulation namespaces");
  let duelDeck=await api("practice-duel-demo/deck");
  if(!duelDeck.rounds.length){await new Promise(r=>setTimeout(r,1150));duelDeck=await api("practice-duel-demo/deck");}
  assert.equal(duelDeck.rounds.length,2);
  const dh=await mf.dispatchFetch("http://localhost/api/practice-duel-demo/duels",{method:"POST",headers:{"Content-Type":"application/json","CF-Connecting-IP":"203.0.113.130"},body:JSON.stringify({round:duelDeck.rounds[0],guess:"100"})});
  assert.equal(dh.status,201,await dh.clone().text());assert.equal(dh.headers.get("x-duel-fixture"),"synthetic-duel");
  const d=await dh.json(),duelCookie=dh.headers.get("set-cookie").split(";")[0];
  assert.match(dh.headers.get("set-cookie"),/Path=\/api\/practice-duel-demo\/duels\//);
  assert.equal(d.role,"host");assert.equal(d.result,undefined);
  await api("practice/duels/"+d.id,"GET",undefined,duelCookie,404);
  assert.equal((await api("practice-duel-demo/duels/"+d.id,"GET",undefined,duelCookie)).role,"host");
  const dg=await mf.dispatchFetch("http://localhost/api/practice-duel-demo/duels/"+d.id+"/join",{method:"POST",headers:{"Content-Type":"application/json","CF-Connecting-IP":"203.0.113.131"},body:JSON.stringify({guess:"120"})});
  assert.equal(dg.status,201,await dg.clone().text());const guestData=await dg.json();
  assert.equal(guestData.role,"guest");assert.ok(guestData.result.medianMinor>0);
  assert.deepEqual(await api("practice-duel-demo/duels/"+d.id),{id:d.id,state:"complete",role:"visitor"});
  const deleted=await api("practice-duel-demo/duels/"+d.id,"DELETE",undefined,duelCookie,200,"203.0.113.132");assert.equal(deleted.removed,true);
  const blockedDemo=await mf.dispatchFetch("http://localhost/api/practice-duel-demo/posts",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});assert.equal(blockedDemo.status,404);
  if(process.env.RUN_BROWSER==="1"){
    const {spawn}=await import("node:child_process");const dBrowser=spawn("python3",["scripts/duel-browser.py",String(await mf.ready),"demo"],{stdio:"inherit"});
    assert.equal(await new Promise((resolve,reject)=>{dBrowser.once("exit",resolve);dBrowser.once("error",reject)}),0);
    const posterBrowser=spawn("python3",["scripts/poster-browser.py",String(await mf.ready),"demo","unused"],{stdio:"inherit"});
    assert.equal(await new Promise((resolve,reject)=>{posterBrowser.once("exit",resolve);posterBrowser.once("error",reject)}),0);
  }
  console.log("PASS synthetic duel deep isolation, scoped controls, private reveal, delete and blocked normal mutations");
  // End with credential changes so prior browser fixtures can retain their
  // unupgraded synthetic cookies until their tests have completed.
  // One simulated recovery client. Keep its IP quota separate from the many
  // desktop and mobile browser scenarios sharing Miniflare's loopback IP.
  const recoveryIP='192.0.2.244';
  const recoveryAPI=(path,method,body,cookie)=>api(path,method,body,cookie,200,recoveryIP);
  const prepared=(await recoveryAPI('me/recovery-code/prepare','POST',{})).code;
  const response=await mf.dispatchFetch('http://localhost/api/me/recovery-code',{method:'POST',headers:{'CF-Connecting-IP':recoveryIP,cookie:owner,'Content-Type':'application/json'},body:JSON.stringify({replacement:prepared,saved:true})});
  assert.equal(response.status,200);
  const session=response.headers.get('set-cookie').split(';')[0];
  assert.match(session,/^value_owner=ws1_[a-f0-9]{64}$/);
  assert.equal((await recoveryAPI('me/identity','GET',undefined,owner)).state,'invalid');
  assert.equal((await recoveryAPI('me/posts','GET',undefined,session)).totalCount,2);
  const next=(await recoveryAPI('me/recovery-code/prepare','POST',{})).code;
  const res=await mf.dispatchFetch('http://localhost/api/me/recover',{method:'POST',headers:{'CF-Connecting-IP':recoveryIP,'Content-Type':'application/json'},body:JSON.stringify({code:prepared,replacement:next,saved:true,switchIdentity:true})});
  assert.equal(res.status,200);
  const restored=res.headers.get('set-cookie').split(';')[0];
  assert.equal((await recoveryAPI('me/identity','GET',undefined,session)).state,'invalid');
  assert.equal((await recoveryAPI('me/posts','GET',undefined,restored)).totalCount,2);
  console.log('PASS isolated durable-object recovery, stable ownership and old session revocation');

}finally{await mf.dispose()}
