import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prompts,promptFor,dailyPrompt,choicePath,readInvitation} from '../public/everyday-choices.js';
import {isFacet} from '../public/choice-tags.js';
import {lifePage} from '../src/life-page.js';

const origin='https://preview.example';
const url=path=>new URL(path,origin);
const ids=['queue','coast','sweater','sunrise','flowers','mystery','camera','live','lamp','pot','detour','clay'];

test('daily editorial rotation crosses midnight in Shanghai without changing old invitations',()=>{
 const start=Date.parse('2026-12-30T00:00:00+08:00');
 assert.deepEqual(prompts.map(p=>p.id),ids);
 for(let i=-24;i<=24;i++){
  const day=start+i*86400000;
  assert.equal(dailyPrompt(day).id,ids[(i+24)%12]);
  assert.equal(dailyPrompt(day-1).id,ids[(i+35)%12]);
  assert.equal(readInvitation(url('/?lang=zh-CN&choice=queue#home')).prompt,promptFor('queue'));
 }
 assert.equal(readInvitation(url('/#home')),null);
});
test('all bilingual prompts fit community forms and have self-contained editorial art',()=>{
 for(const p of prompts){
  assert.ok(isFacet(p.tag));
  assert.ok(['eat','roam','play'].includes(p.lane));
  assert.equal(p.options.length,2);assert.equal(p.conditions.length,2);
  for(const words of [p.title,p.theme,p.setup,p.twist,p.starter,p.heading,p.story,p.rethink,p.together,p.tip,...p.options,...p.conditions]){
   assert.ok(words.length===2&&words.every(v=>v?.trim()));
  }
  for(const i of [0,1]){
   assert.notEqual(p.options[0][i],p.options[1][i]);
   assert.notEqual(p.conditions[0][i],p.conditions[1][i]);
   assert.ok(p.starter[i].length>=4&&p.starter[i].length<=54);
  }
  const svg=readFileSync(new URL('../public/choice-art/'+p.id+'.svg',import.meta.url),'utf8');
  assert.match(svg,/viewBox="0 0 420 320"/);
  assert.doesNotMatch(svg,/<(?:script|foreignObject|image)\b|\bhref\s*=|url\(https?:/i);
 }
});
test('default links are neutral, comparison adds only two binary picks to the fragment',()=>{
 for(const id of ids)for(const lang of ['zh-CN','en']){
  const base=choicePath(id,lang);
  assert.equal(base,'/life/choose/'+id+'?lang='+lang);
  assert.deepEqual(readInvitation(url(base)),{prompt:promptFor(id)});
  for(const peer of [[0,0],[0,1],[1,0],[1,1]]){
   const paired=url(choicePath(id,lang,peer));
   assert.equal(paired.pathname+paired.search,base);
   assert.deepEqual(readInvitation(paired),{prompt:promptFor(id),peer});
   assert.equal(choicePath(readInvitation(paired).prompt.id,lang),base);
  }
 }
});
test('broken, ambiguous and cross-question invitations never silently substitute a match',()=>{
 for(const path of [
  '/?choice=queue&choice=coast#home','/?choice=other#home','/?choice=queue#home?pair=coast.01',
  '/#home?pair=queue.00','/life/choose/coast?choice=coast','/life/choose/coast?pair=coast.01',
  ...['pair=queue.01','pair=coast.02','pair=coast.0','pair=coast.111','pair=coast.00&pair=coast.10','pair=coast.10&private=1'].map(x=>'/life/choose/coast#'+x)
 ])assert.deepEqual(readInvitation(url(path)),{invalid:true},path);
 for(const pair of [1,{},[],[0],[1,0,1],[0,'0'],[2,0],new Array(2)])assert.throws(()=>choicePath('queue','en',pair));
 assert.throws(()=>choicePath('nope','en'));
 assert.equal(choicePath('coast','en&private=1'),'/life/choose/coast?lang=zh-CN');
});
test('first response and unfurls describe only the first choice, with no data access or personal input',async()=>{
 for(const id of ids)for(const lang of ['zh-CN','en']){
  const p=promptFor(id),i=Number(lang==='en'),path=choicePath(id,lang);
  const page=lifePage(new Request(url(path+'&text=private-test-12')),true);
  assert.equal(page.status,200);
  assert.equal(page.headers.get('Set-Cookie'),null);
  assert.equal(page.headers.get('X-Community-Mode'),'sandbox');
  assert.equal(page.headers.get('Referrer-Policy'),'no-referrer');
  const html=await page.text();
  assert.ok(html.includes('property="og:title" content="'+p.title[i]+'"'));
  assert.ok(html.includes('property="og:url" content="'+origin+path+'"'));
  assert.ok(html.includes(p.setup[i])&&html.includes(p.options[0][i])&&html.includes(p.options[1][i]));
  assert.ok(!html.includes(p.twist[i]));
  assert.doesNotMatch(html,/private-test-12|pair=|\/api\/|\/life\.js/);
  assert.ok(Buffer.byteLength(html)<4096);
 }
 const path='/life/choose/queue';
 assert.equal(await lifePage(new Request(url(path),{method:'HEAD'})).text(),'');
 assert.equal(lifePage(new Request(url(path),{method:'POST'})).status,405);
 for(const child of ['missing','queue/extra','queue?choice=coast','queue?pair=queue.00'])assert.equal(lifePage(new Request(url('/life/choose/'+child))).status,404);
});
