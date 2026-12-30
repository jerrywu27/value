import assert from 'node:assert/strict';
import {randomUUID as id} from 'node:crypto';import {spawn} from 'node:child_process';
import {loadReference} from '../public/price-decision.js';
import {project} from '../public/worth-feed.js';
export async function verifyWorth({call,mf,pass}){
const sheet=await mf.dispatchFetch('http://localhost/life/check/tent-fit?lang=en');assert.equal(sheet.status,200);assert.equal(sheet.headers.get('Set-Cookie'),null);const sheetBody=await sheet.text();assert.match(sheetBody,/Will both pads fit/);assert.match(sheetBody,/data-checked="2026-12-29"/);assert.match(sheetBody,/2027-02-27/);assert.equal((await mf.dispatchFetch('http://localhost/life/check/missing')).status,404);pass('source-linked static choices read without login or a DB write, with proper missing-sheet status');
const owner='value_owner='+id(),ip='192.0.2.211',body={title:'合成：第一口先喝汤还是先夹面？',story:'我发现先喝汤和先拌面会吃到不同味道。',attempt:id(),consent:true},write=(path,body)=>call(path,{method:'POST',cookie:owner,ip,expect:201,body});
const q=await write('/api/life/circles',{...body,lane:'eat'}),note=await write('/api/life/notes',{...body,title:'合成：地铁口的台阶怎么走',story:'下雨时慢走两步，反而更能看清低矮的台阶。',topic:'open-roam',mood:'twist',attempt:id()}),price=await write('/api/posts',{title:'合成：通勤帆布包',ask:'8391.57',category:'闲置好物',currency:'CNY',imageKeys:[]});
const peer='value_owner='+id();await call('/api/life/notes',{method:'POST',cookie:peer,ip:'192.0.2.212',expect:201,body:{root:q.id,topic:'open-eat',angle:'different',title:'合成：汤单独喝',story:'筷子先不动，我留一小勺清汤作对照。',mood:'again',attempt:id(),consent:true}});
try{
const qrows=project('question',await call('/api/life/circles')),nrows=project('note',await call('/api/life/feed?scope=standalone')),prows=project('price',await call('/api/topics?lens=all'));
assert.ok(qrows.some(r=>r.id===q.id));assert.ok(nrows.some(r=>r.id===note.id));assert.ok(!nrows.some(r=>r.title==='合成：汤单独喝'));await call('/api/life/feed?scope=standalone&root='+q.id,{expect:400});await call('/api/life/feed?scope=unknown',{expect:400});assert.ok(prows.some(r=>r.id===price.id));assert.ok(!JSON.stringify(prows).includes('8391'));
pass('one real question, firsthand note and still-blind listing qualify through their own public sources, with no mixed totals or private asking prices');
if(process.env.RUN_BROWSER==='1'){
 const visual=spawn('python3',['scripts/visual-system-browser.py',String(await mf.ready),q.id,note.id,price.id],{stdio:'inherit'});assert.equal(await new Promise((ok,no)=>{visual.once('exit',ok);visual.once('error',no)}),0);pass('daylight design system: real first faces, full-width questions, keyboard parity and overflow across 36 route/viewport pairs');
 const focus=spawn('python3',['scripts/focus-order-browser.py',String(await mf.ready),q.id,note.id],{stdio:'inherit'});assert.equal(await new Promise((ok,no)=>{focus.once('exit',ok);focus.once('error',no)}),0);pass('community and actual practice before inspiration and generic invitations; old lanes, editorial source and sharing preserved in 3 widths');
 const relay=spawn('python3',['scripts/check-relay-browser.py',String(await mf.ready)],{stdio:'inherit'});assert.equal(await new Promise((ok,no)=>{relay.once('exit',ok);relay.once('error',no)}),0);pass('read a single sourced step and choose a different one for the next recipient, without reader data or a referral chain');
 const sheets=spawn('python3',['scripts/decision-sheet-browser.py',String(await mf.ready)],{stdio:'inherit'});assert.equal(await new Promise((ok,no)=>{sheets.once('exit',ok);sheets.once('error',no)}),0);pass('editorial cold start: three cited decisions, accessible share to a fresh no-script reader, safe draft transfer and honest degraded public sources');
 const proc=spawn('python3',['scripts/worth-browser.py',String(await mf.ready),q.id,note.id,price.id],{stdio:'inherit'});assert.equal(await new Promise((ok,no)=>{proc.once('exit',ok);proc.once('error',no)}),0);
 pass('320px Chinese and desktop English: actual paths from public choices to sources, own question/note/publish, no-write judgment, retained links and degraded sources');
}
for(const [i,n] of [100,110,120,130].entries())await call('/api/posts/'+price.id+'/bids',{method:'POST',cookie:'value_voter='+id(),ip:'192.0.2.'+(221+i),body:{amount:String(n)},expect:201});
assert.deepEqual(await loadReference(price.id,call),{pending:true,id:price.id});
await call('/api/posts/'+price.id+'/bids',{method:'POST',cookie:'value_voter='+id(),ip:'192.0.2.225',body:{amount:'140'},expect:201});
const published=await loadReference(price.id,call);assert.equal(published.count,5);assert.equal(published.median,12000);assert.equal(published.id,price.id);
const board=await call('/api/topics?lens=all');assert.ok(!board.lanes.pending.some(r=>r.id===price.id));
assert(!JSON.stringify(published).includes('8391'));pass('same stable public price choice stays blind at four, reveals actual same-listing figures at five, never copies asking price or private input');
if(process.env.RUN_BROWSER==='1'){
const notes=spawn('python3',['scripts/choice-notes-browser.py',String(await mf.ready),q.id,note.id,price.id],{stdio:'inherit'});
assert.equal(await new Promise((ok,no)=>{notes.once('exit',ok);notes.once('error',no)}),0);
const ch=spawn('python3',['scripts/price-decision-browser.py',String(await mf.ready),price.id],{stdio:'inherit'});assert.equal(await new Promise((ok,no)=>{ch.once('exit',ok);ch.once('error',no)}),0);pass('price choice after reveal: two isolated browsers compare an offer privately, share only source ID, reject stale source, follow full evidence and return');}
}finally{
for(const item of [q,note])await call('/api/life/notes/'+item.id,{method:'DELETE',cookie:owner,ip});
await call('/api/me/posts/'+price.id+'/status',{method:'POST',cookie:owner,body:{status:'closed'},ip});
}assert.ok(!project('question',await call('/api/life/circles')).some(r=>r.id===q.id));assert.ok(!project('note',await call('/api/life/feed?scope=standalone')).some(r=>r.id===note.id));assert.ok(!project('price',await call('/api/topics?lens=all')).some(r=>r.id===price.id));pass('withdrawn experiences and questions, and paused price listings, vanish from all three source selections');
}
