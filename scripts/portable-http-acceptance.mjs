// Pure Node + native SQLite. No Wrangler, Miniflare, third-party packages, account, network service or API keys.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {mkdtemp,mkdir,cp,writeFile,rm,access} from 'node:fs/promises';
import {createInterface} from 'node:readline';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url)),tmp=await mkdtemp(join(tmpdir(),'worther-package-free-'));
let child,done;
try{
 // A clean tree with no node_modules, bundler, imported credentials or daemon:
 // the public proof goes through an OS listener in another plain Node process.
 const app=join(tmp,'app');await mkdir(join(app,'scripts'),{recursive:true});
 await Promise.all(['src','public','migrations','scripts/portable-catalog.mjs','scripts/native-catalog-db.mjs'].map(p=>cp(join(root,p),join(app,p),{recursive:true})));
 await writeFile(join(app,'package.json'),'{"type":"module"}');await assert.rejects(access(join(app,'node_modules')));
 child=spawn(process.execPath,['scripts/portable-catalog.mjs'],{cwd:app,env:{TMPDIR:tmp},stdio:['ignore','pipe','pipe']});
 done=new Promise((ok,no)=>{child.once('exit',ok);child.once('error',no)});
 let stderr='';child.stderr.on('data',b=>{stderr=(stderr+b).slice(-2000)});
 const lines=createInterface({input:child.stdout});
 const base=await new Promise((ok,no)=>{
  const timeout=setTimeout(()=>no(Error('Local reader failed to announce its loopback URL')),15000);
  done.then(code=>{clearTimeout(timeout);no(Error('Exited '+code+': '+stderr))},no);
  lines.on('line',line=>{const m=line.match(/(http:\/\/127\.0\.0\.1:\d+)\/\?lang=zh-CN#home$/);if(m){clearTimeout(timeout);ok(m[1])}});
 });
 const demo={title:'【本机合成】第一次扎营，借帐篷还是租？',reply:'【本机合成】我先问能不能挡雨，再选借或租。'};
 const initial=await (await fetch(base+'/api/life/circles')).json();assert.equal(initial.items.length,1);demo.q=initial.items[0].id;

 const http=async(path,init={})=>{const r=await fetch(base+path,{redirect:'manual',...init});assert.equal(r.headers.get('set-cookie'),null);return r};
 const check=await http('/api/readiness');const v=await check.json();assert(v.ready&&v.lifeReading&&v.releaseMode==='catalog'&&!v.sandbox);
 for(const path of ['/?lang=zh-CN','/life/circles?lang=zh-CN','/life/n/'+demo.q+'?lang=en']){
  const r=await http(path);assert.equal(r.status,200);assert.equal(r.headers.get('x-worther-fixture'),'local-synthetic');
  assert.match(await r.text(),/Local synthetic rehearsal/);
 }
 for(const path of ['/life.js','/cover-art/v1/camp.jpg']){const r=await http(path);assert.equal(r.status,200);assert((await r.arrayBuffer()).byteLength>100)}
 const opening=await (await http('/life/n/'+demo.q+'?lang=en')).text();assert(opening.includes('<h1>'+demo.title+'</h1>'));assert(!opening.split('</head>')[0].includes(demo.title)&&!opening.includes(demo.reply));
 const f=await (await http('/api/life/circles')).json();assert.deepEqual(f.items.map(x=>x.id),[demo.q]);
 const detail=await (await http('/api/life/notes/'+demo.q)).json();assert.equal(detail.title,demo.title);assert.equal(detail.replies,1);
 const notes=await (await http('/api/life/feed?root='+demo.q)).json();assert.equal(notes.items[0].title,demo.reply);
 const field=await http('/life/field/tent-fit?lang=en');assert.equal(field.status,200);const fieldHtml=await field.text();assert.match(fieldHtml,/data-field-state="empty"/);assert.match(fieldHtml,/mailto:takedown@example.invalid/);assert(!fieldHtml.includes('class="field-cta"'));assert.deepEqual((await (await http('/api/life/feed?subject=tent-fit')).json()).items,[]);
 const cover=await http('/api/life/notes/'+demo.q+'/cover',{method:'HEAD'});assert.equal(cover.status,302);assert.equal(cover.headers.get('location'),base+'/cover-art/v1/camp.jpg');
 assert.equal((await http('/api/me/life')).status,503);assert.equal((await http('/api/life/notes',{method:'POST'})).status,503);
 assert.equal((await http('/api/admin/life/flags')).status,503);assert.equal((await http('/no-such-static-page')).status,404);
 if(process.env.RUN_BROWSER==='1'){
  const script=fileURLToPath(new URL('./catalog-reader-browser.py',import.meta.url));
  const p=spawn('python3',[script,base,demo.q,demo.title,demo.reply],{stdio:'inherit'});assert.equal(await new Promise((ok,no)=>{p.once('exit',ok);p.once('error',no)}),0);
 }
 console.log('PASS package-free subprocess loopback Node HTTP/SQLite: shared release router, actual static shell and module, synthetic catalog, visible note, reply and cover; strict public read routes only');
}finally{try{if(child&&child.exitCode===null){child.kill('SIGTERM');await done}}finally{await rm(tmp,{recursive:true,force:true})}}
