import assert from 'node:assert/strict';import {randomUUID as id} from 'node:crypto';import {spawn} from 'node:child_process';
export async function verifyFriendOpening({call,mf,db,pass}){
 const own='value_owner='+id(),other='value_owner='+id(),ip='203.0.113.146',qTitle='合成：雨天坐船 <慢一点> 还是走桥？',nTitle='合成：等船时我数了三次潮汐',replyTitle='合成答复，仅供打开后阅读',mk=(path,body)=>call(path,{method:'POST',ip,cookie:own,body:{attempt:id(),consent:true,...body},expect:201});
 const q=await mk('/api/life/circles',{title:qTitle,story:'我更想听见水声，不想错过最后一班船。',lane:'roam'}),n=await mk('/api/life/notes',{topic:'open-roam',mood:'again',title:nTitle,story:'第一趟等了很久，第二趟我干脆走了桥。'}),reply=await mk('/api/life/notes',{topic:'open-roam',mood:'again',title:replyTitle,story:'这是后来回复者的单独看法，不进原题的分享。',root:q.id,angle:'alternative'});
 const get=async(id,method='GET',status=200)=>{const r=await mf.dispatchFetch('http://localhost/life/n/'+id+'?lang=en&art=1',{method});assert.equal(r.status,status);assert.equal(r.headers.get('set-cookie'),null);assert.equal(r.headers.get('cache-control'),'no-store');return r.text()};
 const meta=x=>x.split('</head>')[0],esc='合成：雨天坐船 &lt;慢一点&gt; 还是走桥？',pref=(cookie,v,revision,expect=200)=>call('/api/life/notes/'+q.id+'/social-title',{cookie,ip,method:'PUT',body:{allow:v,revision},expect});
 let html=await get(q.id);assert.ok(html.includes('<h1>'+esc+'</h1>'));assert(!html.includes(replyTitle));assert(!html.includes('value_owner')&&!html.includes('owner_hash')&&!html.includes('这是后来回复者'));assert(!meta(html).includes(esc)&&meta(html).includes('A friend asks:'));assert(!meta(await get(n.id)).includes(nTitle));assert.equal(await get(q.id,'HEAD'),'');await pref(other,true,0,404);
 await pref(own,true,0);assert(meta(await get(q.id)).includes(esc));await pref(own,false,0,409);await pref(own,false,1);assert(!meta(await get(q.id)).includes(esc));
 pass('server-rendered real source title and brief excerpt; independent sender/recipient and neutral default social metadata, exact owner opt-in, escaping, no private data or other answers, no GET identity');
 if(process.env.RUN_BROWSER==='1'||process.env.RUN_FRIEND_BROWSER==='1'){
  const bp=spawn('python3',['scripts/friend-opening-browser.py',String(await mf.ready),q.id,qTitle,replyTitle],{stdio:'inherit',env:{...process.env,FRIEND_FIXTURE:own.split('=')[1]}});assert.equal(await new Promise((ok,no)=>{bp.once('exit',ok);bp.once('error',no)}),0);
  pass('390px owner and three fresh no-JavaScript/slow-script recipients: same real title immediately; explicit allow/refuse changes newly read cards only');
 }
 const rev=(await call('/api/me/life',{cookie:own})).items.find(x=>x.id===q.id).shareTitleRevision;await pref(own,true,rev);
 await db.prepare("UPDATE life_notes SET state='hidden' WHERE id=?").bind(q.id).run();for(const i of [q.id,reply.id]){const closed=await get(i,'GET',404);assert(!closed.includes(esc)&&!closed.includes(replyTitle)&&!closed.includes('property="og:image"'))}
 await db.prepare("UPDATE life_notes SET state='visible' WHERE id=?").bind(q.id).run();assert(!meta(await get(q.id)).includes(esc));await call('/api/life/notes/'+q.id,{method:'DELETE',cookie:own,ip});assert(!(await get(q.id,'GET',404)).includes(esc));await call('/api/life/notes/'+n.id,{method:'DELETE',cookie:own,ip});
 pass('parent hidden/withdrawn, reply deep links and restoration: fresh status + neutral unfurl, no cached text or automatically restored social permission');
}
