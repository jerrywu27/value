import test from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';
import {fields,fieldFor,fieldUrl,sourceUrl} from '../public/field-subjects.js';import {fieldPage} from '../src/field-page.js';
import {parseNote} from '../src/life-api.js';import {lifePage} from '../src/life-page.js';
const base={topic:'open-eat',mood:'again',title:'下班后面的面包',story:'只在本机验证这一个具体情况。',attempt:randomUUID(),consent:true};
test('a subject only records an explicit public ID with its own lane; no private choices or automatic links',()=>{
 assert(!('fieldSubject' in parseNote(base)));assert.equal(parseNote({...base,fieldSubject:'mystery'}).fieldSubject,'mystery');
 for(const fieldSubject of ['',null,13,'unknown','toString','joy','#pair=mystery.01'])assert.equal(parseNote({...base,fieldSubject}),null);
 for(const extra of [{root:randomUUID(),angle:'same'},{topic:'open-roam'},{picks:[0,1]},{result:'role'}])assert.equal(parseNote({...base,fieldSubject:'mystery',...extra}),null);
 assert.equal(new Set(fields.map(x=>x.id)).size,fields.length);for(const s of fields)for(const l of ['zh-CN','en']){
 assert.equal(fieldFor(s.id),s);assert.equal(fieldUrl(s.id,l),'/life/field/'+s.id+'?lang='+l);assert.equal(new URL('https://local'+sourceUrl(s,l)).search,'?lang='+l);}
});
test('no DB is not an empty list; bad subject cannot request a draft or another topic; no script needed',async()=>{
 const req=(p,method='GET')=>new Request('https://x'+p,{method});const out=await fieldPage(req('/life/field/coast?lang=en'),false,null);
 assert.equal(out.status,503);assert.equal(out.headers.get('set-cookie'),null);let html=await out.text();assert.match(html,/data-field-state="unavailable"/);assert(!html.includes('data-field-state="empty"'));assert.match(html,/\/life\/choose\/coast\?lang=en/);
 for(const [p,m,code] of [['/life/field/what','GET',404],['/life/field/coast?answers=10','GET',400],['/life/field/coast?before=xx','GET',400],['/life/field/coast','POST',405]])assert.equal((await fieldPage(req(p,m),false,null)).status,code);
 for(const [path,id] of [['/life/choose/mystery','mystery'],['/life/check/one-painting','one-painting']]){
  html=await lifePage(req(path+'?lang=en')).text();assert(html.includes('/life/field/'+id+'?lang=en'));}
});
