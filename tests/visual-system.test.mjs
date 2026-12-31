import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {palette,themeCSS} from '../public/visual-palette.js';
import {renderCaseShare} from '../src/case-share.js';
import {lifePage} from '../src/life-page.js';
import {renderMuseum} from '../src/museum-page.js';
const css=readFileSync(new URL('../public/worth-theme.css',import.meta.url),'utf8');
const lum=c=>{const [r,g,b]=c.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b};
const contrast=(a,b)=>{const xs=[lum(a),lum(b)].sort((x,y)=>x-y);return(xs[1]+.05)/(xs[0]+.05)};
test('one exact palette for CSS, no-script invites, and local share images; readable functional pairs',async()=>{
 assert.equal(css,themeCSS+'\n');
 for(const [fg,bg,limit] of [['ink','surface',4.5],['muted','canvas',4.5],['muted','subtle',4.5],['accent','tint',4.5],['on-accent','accent',4.5],['danger','danger-bg',4.5],['warn','warn-bg',4.5],['focus','surface',3],['control','surface',3]]){
  assert.ok(contrast(palette[fg],palette[bg])>=limit,fg+' / '+bg);
 }
 const first=await renderCaseShare(new Request('https://example.test/play/case/small-poster')).text();
 assert.ok(first.includes(themeCSS));assert.doesNotMatch(first,/<script/i);
});
test('shared colours are present on first HTML response, also without script',async()=>{
 const get=path=>new Request('https://example.test'+path);
 const docs=[readFileSync(new URL('../public/index.html',import.meta.url),'utf8')];
 for(const path of ['/life/','/life/circles','/life/check/tent-fit','/life/choose/queue'])docs.push(await lifePage(get(path),true).text());
 for(const path of ['/museum/','/museum/tour/one-question'])docs.push(await renderMuseum(get(path),true).text());
 for(const html of docs)assert.match(html.split('</head>')[0],/<link rel="stylesheet" href="\/worth-theme\.css">/);
 assert.match(docs[0],/name="color-scheme" content="light"/);
});

test('dated public checklists and forwarded steps have an actual language switch to the same article',async()=>{
 const date=Date.parse('2026-12-30T08:00:00Z');
 for(const [loc,other] of [['zh-CN','en'],['en','zh-CN']])for(const part of ['','&check=listening']){
  const article='/life/check/whale-half-hour',req=new Request('https://example.test'+article+'?lang='+loc+part);
  const html=await lifePage(req,true,date).text(),a=html.match(/<a[^>]*data-switch-lang[^>]*href="([^"]+)"/);
  assert.ok(a,loc+part);const target=new URL(a[1].replaceAll('&amp;','&'),req.url);
  assert.equal(target.pathname,article);assert.equal(target.searchParams.get('lang'),other);assert.equal(target.searchParams.get('check'),part?'listening':null);assert.equal(target.origin,'https://example.test');
 }
});
