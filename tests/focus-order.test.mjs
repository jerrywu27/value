import test from 'node:test';import assert from 'node:assert/strict';import {lifePage} from '../src/life-page.js';
for(const lang of ['zh-CN','en'])test('entry order in '+lang+' keeps real participation first and old editorial links accessible without script',async()=>{
 const h=await lifePage(new Request('https://unit.invalid/life/?lang='+lang)).text();
 const q=h.indexOf('data-latest-question'),n=h.indexOf('data-feed'),ed=h.indexOf('data-life-inspiration'),pulse=h.indexOf('data-life-pulse');
 assert(q>0&&q<n&&n<ed&&ed<pulse);assert.match(h,/<details class="life-extras" data-life-inspiration>/);
 assert(h.indexOf('#ask')<q&&h.indexOf('data-create')<q);assert(h.includes('data-editorial="colour-walk"')&&h.includes('data-surprise'));assert.equal(h.match(/data-life-inspiration/g).length,1);assert.equal(h.match(/data-feed /g).length,1)
});
