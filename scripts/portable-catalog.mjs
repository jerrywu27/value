// LOCAL SYNTHETIC REHEARSAL ONLY. No production DB input, external object store,
// verification credentials, OS env configuration, writable binding or network listener outside loopback.
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFile,readdir,mkdtemp,rm} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import manifest from '../src/release-manifest.js';
import {productionFetch} from '../src/release-router.js';
import {readableLifePath} from '../src/life-reader.js';
import {isLife} from '../src/life-page.js';
import {nativeDb} from './native-catalog-db.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const mime={'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.json':'application/json','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ico':'image/x-icon'};
const basic=new Set(['/api/readiness','/api/config','/api/catalog']);
const marker='Worther · 本机合成演练 / Local synthetic rehearsal. No real posts, mail or uploads.';
async function localAssets(){
 const map=new Map();
 async function walk(dir,rel=''){for(const ent of await readdir(dir,{withFileTypes:true})){
  if(ent.name.startsWith('.')||ent.isSymbolicLink())continue;
  const path=join(dir,ent.name),url=rel+'/'+ent.name;
  if(ent.isDirectory())await walk(path,url);
  else if(ent.isFile()&&Object.hasOwn(mime,extname(ent.name)))map.set(url,path);
 }}
 await walk(join(root,'public'));
 return {has:path=>path==='/'||map.has(path),async fetch(req){
  const path=new URL(req.url).pathname,found=map.get(path==='/'?'/index.html':path);
  return found?new Response(req.method==='HEAD'?null:await readFile(found),{headers:{'content-type':mime[extname(found)]}}):new Response('Not found',{status:404});
 }};
}
export async function startPortableCatalog(){
 const dir=await mkdtemp(join(tmpdir(),'worther-synthetic-node-')),file=join(dir,'disposable.sqlite');
 let conn,server,closed=false;
 async function close(){if(closed)return;closed=true;try{if(server?.listening){const done=new Promise(ok=>server.close(ok));server.closeAllConnections();await done}}finally{try{conn?.close()}finally{await rm(dir,{recursive:true,force:true})}}}
 try{
  const q=randomUUID(),a=randomUUID(),title='【本机合成】第一次扎营，借帐篷还是租？',reply='【本机合成】我先问能不能挡雨，再选借或租。';
  const seed=new DatabaseSync(file);try{
   seed.exec('PRAGMA foreign_keys=ON; CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE); BEGIN IMMEDIATE;');
   const names=(await readdir(join(root,'migrations'))).sort();
   if(JSON.stringify(names)!==JSON.stringify(manifest.migrations))throw Error('Migration list does not match versioned manifest');
   for(const name of names){seed.exec(await readFile(join(root,'migrations',name),'utf8'));seed.prepare('INSERT INTO d1_migrations(name) VALUES(?)').run(name)}
   const add=seed.prepare("INSERT INTO life_notes(id,attempt,owner_hash,kind,topic,lane,title,story,mood,root_id,angle,cover_key) VALUES (?,?,?,?,'open-roam','roam',?,'仅用于演练；不是真人投稿。','again',?,?,?)");
   add.run(q,randomUUID(),'fixture-owner','question',title,null,'','camp');add.run(a,randomUUID(),'fixture-friend','note',reply,q,'alternative','');
   seed.exec('COMMIT;');if(seed.prepare('PRAGMA foreign_key_check').all().length)throw Error('Invalid fixture');
  }finally{seed.close()}
  conn=new DatabaseSync(file,{readOnly:true});conn.exec('PRAGMA query_only=ON');
  const assets=await localAssets(),env={DB:nativeDb(conn),ASSETS:assets,PUBLIC_LIFE_READER_HOST:'127.0.0.1',PUBLIC_LIFE_TAKEDOWN_EMAIL:'takedown@example.invalid'};
  let origin;
  server=createServer(async(incoming,out)=>{
   const fail=(status,code)=>{if(out.headersSent){out.destroy();return}out.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-robots-tag':'noindex'});out.end(JSON.stringify({error:code}))};
   try{
    if(!origin||incoming.socket.remoteAddress!=='127.0.0.1'||'http://'+incoming.headers.host!==origin)return fail(403,'LOCAL_HOST_ONLY');
    const method=incoming.method;if(!['GET','HEAD'].includes(method))return fail(503,'RELEASE_READ_ONLY');
    if(typeof incoming.url!=='string'||!incoming.url.startsWith('/')||incoming.url.length>4096)return fail(400,'INVALID_PATH');
    const url=new URL(incoming.url,origin);if(url.origin!==origin)return fail(400,'INVALID_PATH');
    const api=url.pathname.startsWith('/api/');
    if(api&&!(method==='GET'&&basic.has(url.pathname))&&!readableLifePath(url,method))return fail(503,'RELEASE_READ_ONLY');
    if(!api&&!isLife(url.pathname)&&!assets.has(url.pathname))return fail(404,'NOT_FOUND');
    // Discard all inbound identity/forwarding headers. The rehearsal has no identity services.
    const response=await productionFetch(new Request(url,{method}),env);
    if(response.headers.has('Set-Cookie'))return fail(500,'UNEXPECTED_IDENTITY');
    const headers=Object.fromEntries(response.headers);
    delete headers['content-length'];headers['x-worther-fixture']='local-synthetic';headers['x-robots-tag']='noindex, nofollow';
    headers['cache-control']='no-store';headers['referrer-policy']='no-referrer';
    headers['content-security-policy']="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'";
    if(method==='HEAD'){out.writeHead(response.status,headers);out.end();return}
    const body=headers['content-type']?.includes('text/html')?(await response.text()).replace(/<body\b[^>]*>/i,match=>match+'<aside aria-label="local synthetic rehearsal">'+marker+'</aside>'):Buffer.from(await response.arrayBuffer());
    out.writeHead(response.status,headers);out.end(body);
   }catch{fail(503,'LOCAL_READ_UNAVAILABLE')}
  });
  server.requestTimeout=10000;server.headersTimeout=8000;
  await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)});
  origin='http://127.0.0.1:'+server.address().port;
  return {origin,q,a,title,reply,close};
 }catch(e){await close();throw e}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==2)throw Error('This synthetic rehearsal accepts no arguments or input DB paths.');
 const demo=await startPortableCatalog();
 console.log('LOCAL SYNTHETIC ONLY; no real users, fees or email. '+demo.origin+'/?lang=zh-CN#home');
 for(const sig of ['SIGTERM','SIGINT'])process.once(sig,()=>void demo.close().then(()=>process.exit(0)));
}
