import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {noteKey,changeNote,clearNotes,projectNote,readNotes,comparison,destination,limit,lifetime,options} from '../public/choice-notes.js';
import {guides} from '../public/decision-index.js';
import {copy} from '../src/decisions/copy.js';
import {decisionPage} from '../src/decisions/page.js';

const now=Date.UTC(2026,11,30);
function memory(){
 const data=new Map();
 return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
}
const guide={kind:'guide',id:'secondhand-phone'},note={kind:'note',id:randomUUID()};
const initial={focus:'parts',before:'no'};
const decision={...guide,...initial,updated:now};
test('only supported public ids, stable priorities and complete outcomes survive the projection',()=>{
 const projected=projectNote({...decision,raw:'seller',reason:'input',title:'withdrawn',quote:300,creator:123,version:3},now);
 assert.deepEqual(projected,decision);
 for(const bad of [{kind:'__proto__'},{id:'new-year-library'},{kind:'note'},{focus:'toString'},{before:['yes']},{after:'skip'},{why:'other'},{after:'yes',why:'same'},{updated:now+1},{updated:now-lifetime}]){
  assert.equal(projectNote({...decision,...bad},now),null);
 }
 const price={...decision,kind:'price',id:'item-1',focus:'budget'};
 for(const version of [undefined,-1,1.5,'1'])assert.equal(projectNote({...price,version},now),null);
 assert.equal(projectNote({...price,id:'../bad',version:1},now),null);
 assert.equal(destination(projectNote({...price,version:2},now),'en'),'/?lang=en#home?view=price&ref=item-1');
 assert.equal(destination({...note,kind:'question'},'zh-CN'),'/life/n/'+note.id+'?lang=zh-CN');
});
test('initial call stays fixed, correction is allowed, stale editors cannot restore removed decisions',()=>{
 const s=memory(),write=(old,edit)=>changeNote(guide,old,edit,s,now+1);
 assert.equal(changeNote(guide,null,initial,s,now),'ok');
 const [a]=readNotes(s,now);
 assert.deepEqual(a,decision);
 assert.equal(write(null,initial),'changed');
 assert.equal(write(a,{before:'yes',focus:'battery',after:'again',why:'other'}),'ok');
 const [b]=readNotes(s,now+1);
 assert.equal(b.before,'no');
 assert.equal(b.focus,'parts');
 assert.match(comparison(b,0),/改了主意/);
 assert.equal(write(a,null),'changed');
 assert.equal(write(b,{after:'passed',why:'same'}),'ok');
 const [c]=readNotes(s,now+1);
 assert.match(comparison(c,1),/isn’t a firsthand/);
 assert.equal(write(c,null),'ok');
 assert.equal(write(c,{after:'again',why:'same'}),'changed');
 assert.equal(s.getItem(noteKey),null);
});
test('guests may decline storage, expired data ages out and clearing is isolated',()=>{
 const s=memory();
 const blocked={getItem(){throw Error()},setItem(){throw Error()},removeItem(){throw Error()}};
 assert.deepEqual(readNotes(blocked,now),[]);
 assert.equal(changeNote(guide,null,initial,blocked,now),'blocked');
 assert.equal(clearNotes(blocked),false);
 s.setItem('something-else','safe');
 s.setItem(noteKey,JSON.stringify([null,{...decision,raw:'bad'},decision]));
 assert.deepEqual(readNotes(s,now),[decision]);
 assert.equal(s.getItem(noteKey),JSON.stringify([decision]));
 assert.deepEqual(readNotes(s,now+lifetime),[]);
 assert.equal(s.getItem(noteKey),null);
 s.setItem(noteKey,'junk');
 assert.deepEqual(readNotes(s,now),[]);
 assert.equal(clearNotes(s),true);
 assert.equal(s.getItem('something-else'),'safe');
});
test('bounded notes never silently evict and different price evidence versions are separate',()=>{
 const s=memory();
 for(let version=0;version<limit;version++){
  assert.equal(changeNote({kind:'price',id:'item-1',version},null,{focus:'time',before:'yes'},s,now),'ok');
 }
 assert.equal(changeNote(note,null,{focus:'budget',before:'yes'},s,now),'full');
 assert.equal(readNotes(s,now).length,limit);
 const [row]=readNotes(s,now);
 assert.equal(changeNote(row,row,{after:'skip',why:'same'},s,now),'ok');
 assert.equal(readNotes(s,now).filter(x=>x.after).length,1);
});
test('the evergreen guide conditions correspond to original actions, and dated notices stay independent',async()=>{
 const clock=Date.UTC(2026,11,30);
 const page=id=>decisionPage(new Request('https://site.invalid/life/check/'+id),true,clock).text();
 for(const {id} of guides){
  assert.equal(Object.keys(options({kind:'guide',id})).length,copy[id].branches.length);
  assert.ok((await page(id)).includes('data-choice-guide="'+id+'"'));
 }
 assert.doesNotMatch(await page('new-year-library'),/choice-notes-ui|data-choice-guide/);
});
