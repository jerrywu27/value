// Three disposable read-only servers. Wall clock/date are chosen here, never by a request parameter.
import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {spawn} from 'node:child_process';
import {lifePage} from '../src/life-page.js';import {reviews,cutoff} from '../src/decisions/reviews.js';
const servers=[],origins=[],last=cutoff(reviews['new-year-library']),whale=cutoff(reviews['whale-half-hour']);
const assets=new Map([['/worth-theme.css','text/css'],['/worth-spine.css','text/css'],['/decision-sheet.css','text/css'],['/decision-sheet.js','text/javascript'],['/worther-mark.svg','image/svg+xml'],['/decision-art/new-year-library.svg','image/svg+xml'],['/decision-art/whale-half-hour.svg','image/svg+xml']]);
try{
 for(const now of [last-86400000,last-1900,last,whale-1900,whale]){
 const server=createServer(async(req,out)=>{try{
  if(req.method!=='GET'&&req.method!=='HEAD'){out.writeHead(405);out.end();return}
  const u=new URL(req.url,'http://127.0.0.1:'+server.address().port);let r;
  if(u.pathname==='/life/check/new-year-library'||u.pathname==='/life/check/whale-half-hour'||u.pathname==='/life/now')r=lifePage(new Request(u,{method:req.method}),true,now);
  else if(assets.has(u.pathname))r=new Response(await readFile(new URL('../public'+u.pathname,import.meta.url)),{headers:{'content-type':assets.get(u.pathname)}});
  else r=new Response('fixture: no such resource',{status:404});
  out.writeHead(r.status,Object.fromEntries(r.headers));out.end(req.method==='HEAD'?'':Buffer.from(await r.arrayBuffer()));
 }catch{out.writeHead(500);out.end()}});
 await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)});servers.push(server);origins.push('http://127.0.0.1:'+server.address().port)
 }
 for(const [i,origin] of origins.slice(0,3).entries()){
 const r=await fetch(origin+'/life/check/new-year-library?lang=en');assert.equal(r.headers.get('set-cookie'),null);assert.equal(r.status,200);
 assert((await r.text()).includes('data-review-state="'+(i===2?'archive':'checked')+'"'));
 }
 if(process.env.RUN_BROWSER==='1'){
 const p=spawn('python3',['scripts/review-browser.py',...origins.slice(0,3)],{stdio:'inherit'});assert.equal(await new Promise((ok,no)=>{p.once('error',no);p.once('exit',ok)}),0);
 }
 if(process.env.RUN_BROWSER==='1'){
 const p=spawn('python3',['scripts/whale-review-browser.py',...origins.slice(3)],{stdio:'inherit'});assert.equal(await new Promise((ok,no)=>{p.once('error',no);p.once('exit',ok)}),0);
 }
 console.log('PASS bounded editorial HTTP: before, at, and across actual Shanghai service closing; archived dated links readable');
}finally{await Promise.all(servers.map(s=>new Promise(resolve=>{s.close(resolve);s.closeAllConnections()})))}
