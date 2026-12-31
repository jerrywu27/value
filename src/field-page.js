// Read-only notebook for one public subject; no identity, draft, quiz state or tracking.
import {fieldFor,fieldUrl,sourceUrl} from '../public/field-subjects.js';
import {lang,uuid,moods} from '../public/life-catalog.js';
import {publicLifeRead} from './life-reader.js';
import {mast} from './worth-chrome.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const isField=path=>path==='/life/field'||path.startsWith('/life/field/');
const marker=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d~[a-z0-9-]+$/.test(s)&&uuid(s.split('~')[1]);
export async function fieldPage(req,sandbox,db,mode={}){
 const u=new URL(req.url),loc=lang(u.searchParams.get('lang')),i=Number(loc==='en'),t=(z,en)=>i?en:z;
 const subject=fieldFor(/^\/life\/field\/([a-z-]+)\/?$/.exec(u.pathname)?.[1]),q=u.searchParams,before=q.get('before');
 const headers={'Cache-Control':'no-store','Content-Type':'text/html; charset=utf-8','Content-Language':loc,'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, noarchive, nosnippet','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
 if(sandbox)headers['X-Community-Mode']='sandbox';
 const finish=(html,code=200)=>new Response(req.method==='HEAD'?null:html,{status:code,headers});
 if(!['GET','HEAD'].includes(req.method)){headers.Allow='GET, HEAD';return finish('Method not allowed',405)}
 if(!subject||Array.from(q.keys()).some(k=>!['before','lang'].includes(k)||q.getAll(k).length!==1)||before!==null&&!marker(before))return finish('<meta charset="utf-8"><a href="/">Worther</a>',subject?400:404);
 let feed=null;
 if(db){try{
  const filter=new URLSearchParams({subject:subject.id});if(before)filter.set('before',before);
  const res=await publicLifeRead(new URL('/api/life/feed?'+filter,u.origin).href,'GET',db,null,(v,n=200)=>Response.json(v,{status:n}));if(res.ok){const v=await res.json();if(Array.isArray(v.items)&&v.items.length<=12&&v.items.every(x=>x.kind==='note'&&x.root==null&&x.fieldSubject===subject.id&&uuid(x.id))&&(!v.next||marker(v.next)))feed=v;}
 }catch{/* Failure is not a zero count. Never fill with old or nearby records. */}}
 const base=fieldUrl(subject.id,loc),orig=sourceUrl(subject,loc),compose='/life/?lang='+loc+'&guide='+subject.id+'#write';
 const title=t('同题亲历','Field notes'),name=subject.title[i],canonical=new URL(base,u.origin).href;
 const docs=feed?.items.map(v=>'<article class="field-story" data-entry="'+esc(v.id)+'"><small>'+t('投稿人自述','Contributor account')+(moods[v.mood]?' · '+esc(moods[v.mood][i]):'')+'</small><h2><a href="/life/n/'+esc(v.id)+'?lang='+loc+'">'+esc(v.title)+'</a></h2><p>'+esc(v.story)+'</p>'+(v.tip?'<p class="field-tip">'+t('留给下个人：','For the next person: ')+esc(v.tip)+'</p>':'')+'<a href="/life/n/'+esc(v.id)+'?lang='+loc+'">'+t('看原帖与举报入口','Open original and reporting')+' ↗</a></article>').join('');
 const state=feed?(docs?'ready':'empty'):'unavailable';
 const scope=t('只收作者主动挂到这道题的亲历。不是投票，也不代表每个人。','Only notes their authors linked to this subject. These are not votes or representative results.');
 const endAction=mode.readOnly?'<p>'+t('当前只读，可看原帖。','Read-only here. You can still open the originals.')+(mode.takedown?' <a href="mailto:'+esc(encodeURI(mode.takedown))+'">'+t('联系运营方申请下架','Request removal')+'</a>':'')+'</p>':feed?'<a class="field-cta" href="'+esc(compose)+'">'+t('我亲身遇到过，写一条','I tried this · write a note')+' →</a>':'';
 const content=state==='unavailable'?'<p>'+t('现在无法核对投稿，没有用旧内容代替。','Field notes cannot be checked right now. No cached accounts are substituted.')+'</p><a href="'+esc(u.pathname+u.search)+'">'+t('重新核对','Retry')+' ↻</a>':docs||'<h2>'+t(before?'这一页没有可见的亲历了':'这道题还没有公开的亲历。',before?'No visible notes on this page.':'No public field notes for this subject yet.')+'</h2><p>'+t('自己遇到过才值得写，没试过也可以只看看原题。','Write only if you have been there. Just exploring? Try the original choice.')+'</p>';
 return finish('<!doctype html><html lang="'+loc+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/worther-mark.svg"><title>'+esc(name)+' · '+title+' | Worther</title><meta property="og:title" content="'+esc(name)+' · '+title+'"><meta property="og:description" content="'+esc(scope)+'"><link rel="canonical" href="'+esc(canonical)+'"><link rel="stylesheet" href="/worth-theme.css"><link rel="stylesheet" href="/worth-spine.css"><script src="/field-reader.js" defer></script></head><body class="field-book-page">'+mast(loc,fieldUrl(subject.id,i?'zh-CN':'en')+(before?'&before='+encodeURIComponent(before):''),{sandbox})+'<main class="field-book"><header><div><small>W / '+title+'</small><h1>'+esc(name)+'</h1><a href="'+esc(orig)+'">'+t(subject.type==='guide'?'看编辑核对单':'回到情境原题',subject.type==='guide'?'Open the checklist':'Open the original scenario')+' ↗</a></div><img src="'+esc(subject.art)+'" width="126" height="100" alt=""></header><p>'+scope+'</p><section data-field-state="'+state+'" data-nosnippet>'+content+'</section>'+(feed?.next?'<a href="'+esc(base+'&before='+encodeURIComponent(feed.next))+'">'+t('读更早的亲历','Read earlier notes')+' →</a>':'')+(before?'<a href="'+esc(base)+'">'+t('回到最新','Back to latest')+'</a>':'')+'<footer>'+endAction+'</footer></main></body></html>',feed?200:503);
}
