import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
export async function verifyFieldBook({call,mf,pass}){
 const key='mystery',url='/life/field/'+key+'?lang=zh-CN',feed='/api/life/feed?subject='+key,owner='value_owner='+randomUUID(),peer='value_owner='+randomUUID();
 const html=async()=>{const r=await mf.dispatchFetch('http://localhost'+url);assert.equal(r.headers.get('set-cookie'),null);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(r.status,200);return r.text()};
 const make=(title,other={},expect=201)=>call('/api/life/notes',{expect,cookie:owner,ip:'192.0.2.218',method:'POST',body:{topic:'open-eat',mood:'twist',title,story:'仅供本机验收的合成亲历内容。',attempt:randomUUID(),consent:true,...other}});
 await call(feed+'&lane=eat',{expect:400});await call(feed+'&subject=queue',{expect:400});await call('/api/life/feed?subject=unknown',{expect:400});
 const ordinary=await make('未选择关联的本机记录');const other=await make('选择在另一题的本机记录',{fieldSubject:'queue'});
 await make('错频道',{fieldSubject:key,topic:'open-roam'},400);await make('错原题',{fieldSubject:'unknown'},400);
 const entry=await make('只在面包原题主动关联的本机亲历',{fieldSubject:key});
 await call('/api/life/notes/'+other.id+'/field-subject',{method:'DELETE',cookie:peer,expect:404});
 assert.equal((await call('/api/life/feed?subject=queue')).items[0].id,other.id);
 await call('/api/life/notes/'+other.id+'/field-subject',{method:'DELETE',cookie:owner});
 assert.equal((await call('/api/life/notes/'+other.id)).id,other.id);assert(!('fieldSubject' in await call('/api/life/notes/'+other.id)));assert.deepEqual((await call('/api/life/feed?subject=queue')).items,[]);
 const linked=await call(feed);assert.deepEqual(linked.items.map(x=>x.id),[entry.id]);assert.equal(linked.items[0].fieldSubject,key);
 let page=await html();assert(page.includes(entry.id)&&!page.includes(ordinary.id)&&!page.includes(other.id));assert(!page.split('</head>')[0].includes(entry.id));assert(!page.includes('owner_hash'));
 await call('/api/life/notes/'+entry.id+'/flag',{method:'POST',cookie:peer,ip:'192.0.2.219',body:{reason:'other'},expect:201});
 const flag=(await call('/api/admin/life/flags',{admin:true})).items.find(x=>x.note_id===entry.id);assert(flag);
 await call('/api/admin/life/flags/'+flag.id,{admin:true,method:'POST',body:{action:'hide'}});
 page=await html();assert(!page.includes(entry.id));assert(page.includes('data-field-state="empty"'));assert.deepEqual((await call(feed)).items,[]);
 for(const obj of [entry,other,ordinary])await call('/api/life/notes/'+obj.id,{cookie:owner,method:'DELETE'});
 pass('Same-subject firsthand notebook: explicit author link only, exact subject and lane, no old/reply inference, server-rendered read without identity, report/hide and withdrawal');
}
