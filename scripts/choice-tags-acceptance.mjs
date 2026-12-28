import assert from 'node:assert/strict';
import {randomUUID as id} from 'node:crypto';
import {spawn} from 'node:child_process';
export async function verifyTags({call,mf,db,pass}){
 const owner='value_owner='+id(),peer='value_owner='+id(),ip='198.51.100.253',base='/api/choice-tags',browse=t=>call(base+'?tag='+t),endpoint=(k,v)=>base+'/'+k+'/'+v;
 const read=(k,id)=>call(endpoint(k,id)),edit=(k,id,tags,revision,cookie=owner,expect=200,publicConsent=true)=>call(endpoint(k,id),{method:'PUT',ip,cookie,expect,body:{tags,revision,publicConsent}});
 const create=(path,body)=>call(path,{method:'POST',cookie:owner,ip,expect:201,body}),common={title:'合成：要不要自己补帆布袋？',story:'补好提带后带去买菜，用了好几次。',attempt:id(),consent:true,tags:['repair','secondhand']};
 const p=await create('/api/posts',{title:'合成：我的旧袋预计三十七元',ask:'3142.16',category:'闲置好物',imageKeys:[],tags:['repair'],currency:'CNY'}),q=await create('/api/life/circles',{...common,lane:'roam'}),n=await create('/api/life/notes',{...common,title:'合成：针脚松了两行',topic:'open-roam',mood:'again',attempt:id()}),r=await create('/api/life/notes',{...common,title:'我的提手换了条带子',topic:'open-roam',mood:'again',root:q.id,angle:'alternative',attempt:id()});
 const profile=async isPublic=>(await call('/api/me/profile',{method:'PUT',cookie:owner,ip,body:{displayName:'合成：旧物笔记',bio:'独立公开的创作者介绍',isPublic}})).profile;
 const c=await profile(false);await call(endpoint('creator',c.publicId),{expect:404});await edit('creator',c.publicId,['repair'],'',owner,404);await profile(true);
 await edit('creator',c.publicId,['repair'],'');const res=await browse('repair');
 for(const [k,v] of [['post',p.id],['life',q.id],['life',n.id],['life',r.id],['creator',c.publicId]])assert.ok(res.groups[k].items.some(x=>x.id===v));
 assert.deepEqual(res.groups.post.items.find(x=>x.id===p.id),{id:p.id,title:null,type:'blind'});
 assert.ok(!/3142|owner_hash|session|myBid|心理价/.test(JSON.stringify(res)));
 const response=await mf.dispatchFetch('http://localhost'+base+'?tag=repair');assert.equal(response.headers.get('set-cookie'),null);assert.equal(response.headers.get('cache-control'),'no-store');await response.arrayBuffer();
 await call(base+'?tag=nope',{expect:400});await call(base+'?tag=repair&tag=repair',{expect:400});await edit('life',q.id,['tech'],'',peer,404);
 const orig=await read('life',n.id);await edit('life',n.id,['food'],orig.revision,owner,400,false);await edit('life',n.id,['repair','repair'],orig.revision,owner,400);await edit('life',n.id,['repair','food','home','time'],orig.revision,owner,400);
 const changed=await edit('life',n.id,['budget'],orig.revision);await edit('life',n.id,[],orig.revision,owner,409);
 assert.deepEqual((await read('life',n.id)).tags,['budget']);assert.ok(!(await browse('repair')).groups.life.items.some(x=>x.id===n.id));assert.ok((await browse('budget')).groups.life.items.some(x=>x.id===n.id));
 const check=await call('/api/creators/'+c.publicId);assert.ok(!JSON.stringify(check).includes(q.id)&&!JSON.stringify(check).includes(n.id));
 pass('explicit, public, bounded bilingual choice tags connect questions, experiences, price checks and separately opted-in profiles; no blind titles, private associations, false tag matches or tracking cookies');
 if(process.env.RUN_BROWSER==='1'||process.env.RUN_TAG_BROWSER==='1'){
  const s=spawn('python3',['scripts/choice-tags-browser.py',String(await mf.ready),q.id,p.id,c.publicId],{stdio:'inherit',env:{...process.env,TAG_FIXTURE_OWNER:owner.substring('value_owner='.length)}});assert.equal(await new Promise((ok,no)=>{s.once('error',no);s.once('exit',ok)}),0);
  pass('320px/390px Chinese and desktop English: private save/clear, creator opts in/edits, stranger follows exact tagged sources, real posting and empty filters');
 }
 await edit('life',n.id,[],changed.revision);await profile(false);await profile(true);assert.deepEqual(await read('creator',c.publicId),{tags:[],revision:''});
 await call('/api/life/notes/'+q.id,{method:'DELETE',ip,cookie:owner});await call(endpoint('life',r.id),{expect:404});
 assert.ok(!(await browse('repair')).groups.life.items.some(x=>[q.id,r.id].includes(x.id)));
 await call('/api/me/posts/'+p.id+'/status',{method:'POST',cookie:owner,ip,body:{status:'closed'}});
 await call(endpoint('post',p.id),{expect:404});await call('/api/me/posts/'+p.id+'/status',{method:'POST',cookie:owner,ip,body:{status:'active'}});assert.deepEqual((await read('post',p.id)).tags,[]);
 await call('/api/me/posts/'+p.id+'/status',{method:'POST',cookie:owner,ip,body:{status:'closed'}});await call('/api/life/notes/'+n.id,{method:'DELETE',ip,cookie:owner});await profile(false);
 for(const x of [q.id,r.id,p.id,c.publicId,n.id])assert.equal((await db.prepare('SELECT count(*) n FROM choice_tag_members WHERE target=?').bind(x).first()).n,0);
 pass('only the owner can edit; version conflict, withdrawal, root/child moderation, private/public reversals and reopening never resurrect old tags');
}
