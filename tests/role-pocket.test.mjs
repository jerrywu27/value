import test from 'node:test';
import assert from 'node:assert/strict';
import {editions} from '../public/role-index.js';
import {stories} from '../public/role-scenes.js';
import {situations,pocket} from '../public/role-pocket.js';
import {promptFor,choicePath} from '../public/everyday-choices.js';
test('96 pocket notes are role-specific, honour the chosen limit, and link only to the blank scenario',()=>{
 const notes=new Set();
 for(const q of editions){
  const all=situations(q.id);
  assert.equal(all.length,2);
  for(const s of all){
   assert.ok(promptFor(s.id));
   for(const role of q.roles)for(const v of s.values)for(const lang of ['zh-CN','en']){
    const n=pocket(q.id,role,s.id,v,lang),i=Number(lang==='en');
    notes.add(n.sentence);
    assert.ok(n.sentence.includes(String(v)));
    assert.doesNotMatch(n.sentence,/@|https?:|#duo|<script/);
    assert.ok(!stories[q.id].roles.some(r=>n.sentence.includes(r.name[i])));
    assert.equal(n.url,choicePath(s.id,lang));
    assert.equal(n.question,promptFor(s.id).title[i]);
    // The external scenario's label and address are stable across private limits.
    assert.equal(n.question,pocket(q.id,role,s.id,s.values.at(-1),lang).question);
    assert.equal(n.url,pocket(q.id,role,s.id,s.values.at(-1),lang).url);
   }
  }
 }
 assert.equal(notes.size,96);
 for(const bad of [['joy','otter','coast',30,'en'],['joy','clock','queue',30,'en'],['joy','clock','coast',5,'en'],['joy','clock','coast',30,'xx'],['pals','fox','constructor',20,'en']])assert.equal(pocket(...bad),null);
});
