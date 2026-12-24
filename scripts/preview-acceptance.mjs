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
  assets:{directory:resolve('public'),binding:'ASSETS',routerConfig:{has_user_worker:true,static_routing:{user_worker:['/api/*']}}}
}));
async function api(path,method='GET',body,cookie='',status=200){
  const res=await mf.dispatchFetch('http://localhost/api/'+path,{method,headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const text=await res.text();
  assert.equal(res.status,status,path+' '+text.slice(0,400));
  assert.equal(res.headers.get('x-community-mode'),'sandbox');
  return JSON.parse(text);
}
try {
  const state=await api('readiness');
  assert.equal(state.ready && state.sandbox,true);
  const fixtures = (await api('community?mode=all')).items;
  assert.ok(fixtures.length >= 2 && fixtures.every(item=>item.title.startsWith('【示例】')));
  const owner='value_owner='+randomUUID();
  const viewer='value_owner='+randomUUID();
  const {id}=await api('posts','POST',{title:'隔离测试键盘',ask:'125',category:'闲置好物',currency:'CNY'},owner,201);
  const post='posts/'+id;
  await api(post+'/bids','POST',{amount:'99'},owner,403);
  const voters=Array.from({length:5},()=> 'value_voter='+randomUUID());
  for(const [i,voter] of voters.entries()){
    const data=await api(post+'/bids','POST',{amount:String(100+i*10)},voter,201);
    assert.equal(data.revealed,i===4);
    if(i<4) assert.equal((await api(post)).ask,null);
  }
  await api(post+'/bids','POST',{amount:'99'},voters[0],409);
  assert.equal((await api(post)).median,120);
  assert.equal((await api('me/estimates','GET',undefined,voters[0])).items[0].myEstimate,100);
  await api(post+'/comments','POST',{content:'测试留言'},voters[1],201);
  assert.equal((await api(post+'/comments')).total,1);
  assert.ok((await api('me/saved','PUT',{postId:id,saved:true},viewer)).savedIds.includes(id));
  assert.ok(!(await api('me/saved','GET',undefined,owner)).savedIds.includes(id));
  assert.equal((await api('discover?q='+encodeURIComponent('隔离测试键盘'))).total,1);
  console.log('PASS isolated preview community, voting, history, discussion, search and private saves');
  if(process.env.RUN_BROWSER==='1') {
    console.log(String(await mf.ready));
    const {spawn}=await import("node:child_process");
    const child=spawn("python3",["scripts/preview-browser.py",String(await mf.ready)],{stdio:"inherit"});
    assert.equal(await new Promise(resolve=>child.on("exit",resolve)),0);
  }
}finally{await mf.dispose()}
