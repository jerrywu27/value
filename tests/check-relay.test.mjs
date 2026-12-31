import test from 'node:test';
import assert from 'node:assert/strict';
import {decisionPage} from '../src/decisions/page.js';
import {copy} from '../src/decisions/copy.js';
import {datedIssues} from '../src/decisions/dated-issues.js';
import {cutoff,reviews} from '../src/decisions/reviews.js';
const entries={...copy,...Object.fromEntries(datedIssues.map(r=>[r.guide.id,r.copy]))},base='https://example.test/life/check/';
const before=Date.parse('2026-12-30T12:00:00Z');
const render=(id,s='',now=before)=>decisionPage(new Request(base+id+s),true,now);
test('registered stable public steps each open their real source and limit, not a private record',async()=>{
 const expected={'whale-half-hour':['listening','entry','company'],'secondhand-phone':['activation','parts','battery'],'one-painting':['on-view','scroll','museum-visit'],'tent-fit':['floor','bags','headroom'],'new-year-library':['children','retrieval','documents']};
 for(const [id,d] of Object.entries(entries)){
  assert.deepEqual(d.branches.map(r=>r[4]),expected[id]);
  for(const lang of ['zh-CN','en'])for(const [label,head,step,j,key] of d.branches){
   const i=+(lang==='en'),res=render(id,'?lang='+lang+'&check='+key+'&sender=private-1747#local-1747'),html=await res.text();
   assert.equal(res.status,200);assert.equal(res.headers.get('set-cookie'),null);
   for(const str of [head[i],step[i],d.caveat[i],d.sources[j][1],key])assert.ok(html.includes(str)||html.includes(str.replaceAll('&','&amp;'))||i&&str===d.sources[j][1]&&html.includes(d.sources[j][2]));
   assert(!/private-1747|local-1747|choice-notes-ui|data-choice-guide|data-note-pick/.test(html));
   assert.equal((html.match(/data-next-check/g)||[]).length,2);assert.ok(html.includes('data-public-check="'+key+'"'));
   assert.match(html,/<link rel="canonical" href="[^"]+\?lang=(zh-CN|en)">/);assert.match(html,/data-url="[^"]+\?lang=(zh-CN|en)&amp;check=[a-z-]+"/);
  }
 }
});
test('malformed, duplicate or cross-guide pointers return the whole original without repeating parameters',async()=>{
 for(const v of ['?check=not-a-key','?check=bags&check=bags','?check=activation','?check=','?check=__proto__','?check=%3Cscript%3E']){
  const html=await render('tent-fit',v).text();assert(!html.includes('data-public-check'));assert.equal((html.match(/data-check-open/g)||[]).length,3);assert(!html.includes('not-a-key'));
 }
});
test('a carried check uses the same expiry boundary as its whole sheet',async()=>{
 for(const [id,key] of [['one-painting','on-view'],['new-year-library','children']]){
  const end=cutoff(reviews[id]);
  for(const [at,state] of [[end-1,'checked'],[end,id==='new-year-library'?'archive':'due']]){
   const h=await render(id,'?check='+key,at).text();assert.ok(h.includes('data-review-state="'+state+'"'));assert.ok(h.includes('data-cutoff="'+end+'"'));
  }
 }
});
