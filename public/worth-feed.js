import {fieldFront} from './field-front.js';
import {quizEntry} from './role-index.js';
import {trioEntry,savedTrios} from './trio-entry.js';
import {choiceRound} from './choice-round.js';
import {readInvitation,choicePath,dailyPrompt} from './everyday-choices.js';
import {signatureNode,mark} from './worth-signature.js';
import {guides,guideUrl} from './decision-index.js';
import {validCover} from './cover-library.js';
import {coverFigure} from './cover-picker.js';
import {referenceUrl,loadReference,showDecision} from './price-decision.js';
// One public reading room. The source desks own all writes and private state.
// Price, firsthand accounts and questions keep separate evidence contracts.
const t2=(i,a,b)=>i?b:a;
const qid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
const text=(x,n)=>typeof x==='string'&&x.trim()&&x.length<=n?x:'';
const lanes=['eat','roam','play'],cats=['闲置好物','技能服务','奇怪需求'];
const endpoint={question:'/api/life/circles',note:'/api/life/feed?scope=standalone',price:'/api/topics?lens=all'};
export const kinds=['all','question','note','price'];
export function project(kind,data){
 if(kind==='price'){
  if(data?.lens!=='all'||!Array.isArray(data?.lanes?.pending)||data.lanes.pending.length>3)throw Error('unavailable');
  const safe=x=>typeof x?.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x.id)&&cats.includes(x.category)&&text(x.title,110);
  const pending=data.lanes.pending.filter(x=>safe(x)&&x.state==='pending'&&Number.isInteger(x.bidCount)&&x.bidCount>=0&&x.bidCount<5).map(x=>({kind,id:x.id,title:x.title,sample:x.title.startsWith('【示例】')}));
  const done=[];for(const k of ['opening','discussing']){const part=data.lanes[k]??[];if(!Array.isArray(part)||part.length>3)throw Error('unavailable');for(const x of part)if(safe(x)&&x.state==='revealed'&&Number.isSafeInteger(x.referenceVersion)&&x.referenceVersion>=0)done.push({kind,id:x.id,title:x.title,sample:x.title.startsWith('【示例】'),revealed:true,category:x.category});}
  return uniq([...done,...pending]);
 }
 if(!['question','note'].includes(kind)||!Array.isArray(data?.items)||data.items.length>12)throw Error('unavailable');
 return data.items.filter(x=>x&&qid(x.id)&&lanes.includes(x.lane)&&text(x.title,54)&&(kind==='question'?Number.isSafeInteger(x.replies)&&x.replies>=0:x.kind==='note'&&x.root==null&&text(x.story,440))).slice(0,4).map(x=>({kind,id:x.id,title:x.title,reason:text(x.story,440),...(kind==='note'&&x.photo==='/api/life/notes/'+x.id+'/photo'?{photo:x.photo,alt:text(x.alt,80)}:validCover(x.cover)?{cover:x.cover,motion:x.motion===true}:{}),...(kind==='question'?{replies:x.replies}:{})}));
}
const names={question:['街坊一问','Community question'],note:['亲身实测','Field note'],price:['独立盲估','Blind estimate']};
const prompts={question:['先想想：如果是你，会怎么选？','What would you choose, and why?'],note:['先想想：你愿意为它花时间吗？','Would this be worth your time?'],price:['先想想：什么细节会改变你的出价？','Which detail would change your estimate?']};
const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!=null)n.textContent=value;if(cls)n.className=cls;return n};
const link=(label,href,cls)=>{const a=el('a',label,cls);a.href=href;return a};
const uniq=(rows)=>{const seen=new Set();return rows.filter(r=>{const k=r.kind+':'+r.id;if(seen.has(k))return false;seen.add(k);return true})};
function destinations(r,loc){return r.kind==='price'?(r.revealed?referenceUrl(r.id,loc):'/?lang='+loc+'#invite='+encodeURIComponent(r.id)):'/life/n/'+r.id+'?lang='+loc}
// A non-quiz doorway only quotes an eligible public community source. Practice,
// price fixtures, unverified/stale sources and a recipient's quiz data never feed it.
export function lifeDoor(groups,failed,ready,loc){
 const en=loc==='en',base='/life/circles?lang='+loc;
 const browse=()=>({kind:'index',label:ready?(en?'Questions · Not verified':'看提问 · 未核实'):(en?'Questions · Checking':'看提问 · 核对中'),href:base});
 if(!['note','question'].every(k=>Array.isArray(groups[k])||failed.has(k)))return browse();
 const row=['note','question'].flatMap(k=>!failed.has(k)?(groups[k]||[]):[]).find(r=>
  ['note','question'].includes(r.kind)&&qid(r.id)&&text(r.title,54)&&!r.sample&&!/^【(?:示例|演示)】/.test(r.title));
 if(row)return {kind:row.kind,label:(row.kind==='note'?(en?'Firsthand · ':'亲历 · '):(en?'Question · ':'提问 · '))+row.title,href:destinations(row,loc)};
 if(!ready||failed.has('note')||failed.has('question'))return browse();
 return {kind:'ask',label:en?'Ask about your choice':'提个生活问题',href:base+'#ask'};
}
export function interleave(groups){const result=[];for(let n=0;n<4;n++)for(const k of ['question','note','price'])if(groups[k]?.[n])result.push(groups[k][n]);return uniq(result)}
const angles={same:['我的做法','My way'],different:['我不一样','A different take'],alternative:['换个条件','Another approach']};
export function sourceEvidence(kind,id,detail,replies){
 if(!qid(id)||detail?.id!==id||detail.kind!==(kind==='question'?'question':'note')||!text(detail.title,54)||!lanes.includes(detail.lane))throw Error('unverified');
 if(kind==='note'){if(!text(detail.story,440))throw Error('unverified');return {story:detail.story,tip:text(detail.tip,160)}}
 if(kind!=='question'||!Array.isArray(replies?.items)||replies.items.length>12)throw Error('unverified');
 const takes=replies.items.filter(r=>qid(r?.id)&&r.root===id&&r.kind==='note'&&r.lane===detail.lane&&Object.hasOwn(angles,r.angle)&&text(r.story,440));
 return {story:text(detail.story,440),takes:takes.slice(0,2).map(r=>({angle:r.angle,story:r.story}))}
}
// Cold mobile transport includes the body/download, not just the server's
// response headers. Keep the independent homepage sources bounded but give
// them time to finish; a deliberate detail read retains its shorter deadline.
const homeSourcesBudgetMs=18000;
async function liveJson(path,routeSignal,homeSource=false){
 const req=new AbortController(),stop=()=>req.abort();if(routeSignal.aborted)throw Error('left');routeSignal.addEventListener('abort',stop,{once:true});const timer=setTimeout(stop,homeSource?homeSourcesBudgetMs:6500);
 try{const r=await fetch(path,{signal:req.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',...(homeSource?{priority:'high'}:{})});if(!r.ok)throw Object.assign(Error('unavailable'),{status:r.status});return await r.json()}finally{clearTimeout(timer);routeSignal.removeEventListener('abort',stop)}
}
let ctrl;
// A reader has to request a source check. Never include titles or private
// observations in the initial summary, even on the personal page.
function attachNotes(ui,before,loc,signal){
  ui.mountShelf(before,loc,signal,async row=>{
   if(row.kind==='price'){
    const value=await loadReference(row.id,url=>liveJson(url,signal));
    if(value.pending||value.version!==row.version||value.status!=='consistent')throw Object.assign(Error(),{status:409});
    return value.title;
   }
   const detail=await liveJson('/api/life/notes/'+row.id,signal);
   sourceEvidence(row.kind,row.id,detail,{items:[]});
   return detail.title;
  });
}
export function personalNotes(before,loc){
 savedTrios(before,loc);
 void import('./role-shelf.js').then(m=>{if(before.isConnected)m.roleShelf(before,loc)}).catch(()=>{});
 ctrl?.abort();
 ctrl=new AbortController();
 const {signal}=ctrl;
 void import('./choice-notes-ui.js').then(ui=>{
  if(before.isConnected&&!signal.aborted)attachNotes(ui,before,loc,signal);
 }).catch(()=>{});
}
function render(app,loc,requested='all',pinned=null,onPublicSettled){
 ctrl?.abort();ctrl=new AbortController();const signal=ctrl.signal,i=loc==='en'?1:0,t=(a,b)=>t2(i,a,b),start=k=>'/life/'+k+'?lang='+loc;
 const wrap=el('div',null,'worth-room');wrap.dataset.worthRoom='';wrap.dataset.homeEntry='';app.replaceChildren(wrap);
 const intro=el('header',null,'worth-intro');
 intro.append(el('h1',t('这件事，值不值？','Is it worth it to you?')));
 wrap.append(intro);
 const url=new URL(location.href),params=url.searchParams;
 const invitation=!pinned&&requested==='all'&&!params.has('tag')&&readInvitation(url);
 if(invitation){
  wrap.dataset.invitation='';
  const back=link(t('回到 Worther 首页 →','Explore Worther →'),'/?lang='+loc+'#home','worth-return-home');
  if(invitation.invalid)wrap.append(el('p',t('这张题卡的链接不完整，请朋友再发一次。','This invitation is incomplete. Ask your friend for a fresh link.')));
  else wrap.append(choiceRound(loc,invitation));
  wrap.append(back);
  return;
 }
 const spotlight=el('section',null,'worth-lead');spotlight.setAttribute('aria-label',t('先做一个判断','Make a first judgment'));wrap.append(spotlight);
 const thread=el('section',null,'worth-thread'),h=el('h2',t('看看大家怎么选','Community choices')),filters=el('div',null,'worth-tabs'),list=el('div',null,'worth-list'),status=el('p',null,'worth-status');status.setAttribute('role','status');filters.setAttribute('aria-label',t('按判断依据筛选','Filter by kind of evidence'));thread.append(h,filters,list,status);wrap.append(thread);
 const tagView=params.has('tag');
 if(tagView){wrap.dataset.choiceLooking='';spotlight.hidden=thread.hidden=true}
 void import('./choice-tags-ui.js').then(m=>{if(wrap.isConnected)m.tagShelf(wrap,thread,loc)}).catch(()=>{if(wrap.isConnected&&tagView)wrap.append(link(t('无法打开标签，返回全部选择','Tags unavailable. Return to all choices'),'/?lang='+loc+'#home'))});
 // A shared tag link is a public read, not an ordinary homepage visit: no
 // unrelated feeds, private badge lookups, or hidden lead card behind this page.
 if(tagView)return;
 const today=dailyPrompt();
 const shortcut=link(t('换个条件 · ','What if · ')+today.title[i]+' →',choicePath(today.id,loc),'worth-today');
 shortcut.hidden=true;
 const featureQuiz=quizEntry(loc),trio=trioEntry(loc);
 const door=link('',start('circles'),'worth-door-link'),doorWords=el('span');
 door.append(doorWords,el('span','↗'));door.lastChild.setAttribute('aria-hidden','true');intro.append(door);
 const editorExtras=el('div',null,'field-editor-extras');
 spotlight.after(featureQuiz,editorExtras,trio,shortcut);
 const notes=import('./choice-notes-ui.js').catch(()=>null);
 function offerNote(parent,source){
  void notes.then(ui=>{
   if(ui&&!signal.aborted&&parent.isConnected)ui.mountNote(parent,source,loc);
  });
 }
 if(!pinned)void notes.then(ui=>{
  if(ui&&!signal.aborted&&wrap.isConnected)attachNotes(ui,shortcut,loc,signal);
 });
 const more=el('nav',null,'worth-footpaths');more.setAttribute('aria-label',t('接下来去哪里','Where next'));wrap.append(more);
 const links=[[t('看亲历','Field notes'),start(''),'lifeLink'],[t('看看当期编辑选题','Browse the current editorial issue'),start('now'),'nowLink'],[t('我也想问','Ask a question'),'/?lang='+loc+'#contribute','contributeLink'],[t('打开估价工作台','Open the valuation desk'),'/?lang='+loc+'#valuation','valuationDesk'],[t('练练判断，再回来','Practise making a judgment'),'/?lang='+loc+'#playground','playLink'],[t('看看哪些价值被留下','See what creators chose to preserve'),'/museum/?lang='+loc,'museumLink']];
 const moreSummary=el('details'),summary=el('summary',t('更多去处','More to explore'));moreSummary.append(summary);
 for(const [s,url,key] of links){const a=link(s+' ↗',url);a.dataset[key]='';(key==='lifeLink'||key==='contributeLink'?more:moreSummary).append(a)}more.append(moreSummary);
 for(const g of guides){moreSummary.append(link(t('编辑核对单：','Editorial checklist: ')+g.short[i],guideUrl(g.id,loc)))}
 const updates=el('section');updates.id='home-updates';updates.hidden=true;updates.setAttribute('aria-label',t('与你有关','Your updates'));wrap.append(updates);
 const groups={},fail=new Set(),buttons=new Map();let checking=false,settledOnce=false;const retry=el('button',t('重新核对公开内容','Retry public sources'),'secondary');retry.type='button';retry.dataset.worthRetry='';retry.hidden=true;thread.append(retry);retry.onclick=()=>refreshSources([...fail]);let active=kinds.includes(requested)?requested:'all',held=false,ready=false,lead,turned=false,pinRow=null,pinError=false;
 const words={all:t('全部','All'),question:t('大家在问','Questions'),note:t('有人试过','Firsthand'),price:t('估价参考','Prices')};
 const live=()=>wrap.isConnected&&!signal.aborted;
 spotlight.addEventListener('pointerdown',()=>{held=true});
 const sourceName=r=>(r.sample?t('预设示例 · ','Preset example · '):'')+(r.revealed?t('已揭晓 · 价格参考','Revealed · Price reference'):names[r.kind][i]);
 function feature(r){delete spotlight.dataset.editorLead;lead=r;turned=false;spotlight.dataset.kind=r.kind;spotlight.replaceChildren();
  const cap=el('div',null,'worth-caption');cap.append(signatureNode(r.sample?'sample':r.revealed?'revealed':r.kind,loc));
  const main=el('div',null,'worth-lead-copy'),title=el('h2',r.title);title.dataset.worthTitle='';
  const q=el('p',r.revealed?t('你考虑的是不是同款、同成色？先看看这件的独立估价，再对照自己看到的价格。','Is it the same item in similar condition? Check independent estimates before comparing your own quote.'):prompts[r.kind][i]);const reveal=el('button',t('看看依据','See the evidence')+'  ↘','worth-turn');reveal.type='button';reveal.dataset.worthTurn='';reveal.setAttribute('aria-expanded','false');reveal.setAttribute('aria-controls','worth-reason');
  main.append(title,q,reveal);if(r.revealed){reveal.textContent=t('看看这件估了多少','See this item’s estimates')+' ↘';main.dataset.referenceLead='';}let thought,margin;
  if(r.kind==='question'||r.kind==='note'){const draft=el('details',null,'worth-scratch'),toggle=el('summary',t('先留一句自己的理由（选填）','Jot down your reason (optional)')),label=el('label',t('什么条件会改变你的想法？只留在这张卡，不会发布。','What would change your mind? Only on this card; never published.'));
   thought=el('textarea');thought.dataset.worthThought='';thought.maxLength=180;thought.rows=2;thought.autocomplete='off';thought.spellcheck=false;thought.addEventListener('input',()=>{held=true});label.append(thought);draft.append(toggle,label);main.append(draft);}
  const art=el('div',null,'worth-art');if(r.photo||validCover(r.cover)){art.classList.add('worth-public-visual');if(r.photo){const im=el('img');im.src=r.photo;im.alt=r.alt||t('作者的实拍','Contributor photo');im.loading='lazy';art.append(im)}else art.append(coverFigure(r.cover,r.motion,loc))}else{art.setAttribute('aria-hidden','true');art.classList.add('worth-fold');art.innerHTML=mark}
  const reason=el('section',null,'worth-reason');reason.id='worth-reason';reason.hidden=true;const title2=el('h3',t('这份依据来自哪里？','What is the evidence?'));title2.tabIndex=-1;
  const info=r.kind==='note'?r.reason:r.kind==='question'?(r.reason||t('这是一位社区成员提出的问题，没有标准答案。','A community member asked this question. There is no standard answer.')):t('只看公开规格，独立估价。至少五份有效估价才揭晓群体参考，它不是一口价。','Read the specifications and estimate independently. A reference opens after five eligible estimates. It is not a sale price.');
  reason.append(title2,el('p',info));if(r.kind==='question')reason.append(el('small',r.replies? t('当前有 '+r.replies+' 条公开接力，不等于同意票。',r.replies+' public takes, not votes in agreement.'):t('目前没有公开接力，可以留下第一种看法。','There are no public takes yet. You can contribute the first.')));
  const action=link((r.kind==='price'?t('去看规格，独立估一次','Read the specs and estimate'):r.kind==='question'?t('打开原题，看不同做法','Open the question and its takes'):r.kind==='note'?t('读完整实测和适用条件','Read the full firsthand account'):t('看公开依据','View public evidence'))+' →',destinations(r,loc),'worth-mainlink');action.dataset.worthOpen='';reason.append(action);
  reveal.onclick=()=>{held=true;turned=!turned;reason.hidden=!turned;reveal.setAttribute('aria-expanded',String(turned));reveal.textContent=turned?t('收起依据','Hide evidence'):t('看看依据','See the evidence')+' ↘';if(turned)title2.focus({preventScroll:true})};
  if(thought){
   const raw=el('section',null,'worth-other');raw.dataset.worthOther='';raw.setAttribute('aria-live','polite');
   margin=el('p',null,'worth-position');margin.dataset.worthOwn='';margin.hidden=true;reason.replaceChildren(title2,margin,raw,action);
   const base=reveal.onclick;let version=0;reveal.onclick=async()=>{base();const v=++version;raw.replaceChildren();action.hidden=true;
    if(!turned){margin.replaceChildren();return}
    const mine=thought.value.trim();margin.hidden=!mine;margin.textContent=mine?t('我原先看重：','What mattered to me: ')+mine:'';
    raw.textContent=t('正在核对原帖和公开依据…','Checking the original source and evidence…');
    const show=()=>live()&&raw.isConnected&&turned&&v===version;
    try{const [detail,replies]=await Promise.all([liveJson('/api/life/notes/'+r.id,signal),r.kind==='question'?liveJson('/api/life/feed?root='+r.id,signal):null]);
     if(!show())return;const ev=sourceEvidence(r.kind,r.id,detail,replies);raw.replaceChildren();
     if(r.kind==='note'){raw.append(el('b',t('亲历者写道','The contributor wrote')),el('blockquote',ev.story));if(ev.tip)raw.append(el('p',t('作者补充：','Their tip: ')+ev.tip))}
     else{if(ev.story)raw.append(el('p',t('提问缘由：','Why they asked: ')+ev.story));
      if(!ev.takes.length)raw.append(el('p',t('还没有公开接力。这里暂时没有别人的答案。','There are no public takes yet. No one else’s answer to show.')));
      for(const a of ev.takes){raw.append(el('b',t('公开接力 · ','Public take · ')+angles[a.angle][i]),el('blockquote',a.story));}
      if(ev.takes.length)raw.append(el('small',t('最多展示最近两条，不是投票结果。','Up to two recent takes, not a vote.')));}
     action.hidden=false;
     offerNote(raw,{kind:r.kind,id:r.id});
    }catch(e){if(!show())return;if(e.status===404){groups[r.kind]=(groups[r.kind]||[]).filter(x=>x.id!==r.id);title.textContent=t('这个选择已经不再公开','This choice is no longer public');draw()}raw.textContent=e.status===404?t('原帖已不可见，不再展示旧依据。','The original is no longer visible. Its old evidence is not displayed.'):t('现在核对不了原帖。收起后可再试，不用旧内容代替。','Unable to check the original. Close and retry; no old evidence shown.');}
   };
  }
  if(r.revealed){
   const raw=el('section',null,'value-material');raw.dataset.referenceResult='';raw.setAttribute('aria-live','polite');reason.replaceChildren(raw);let ver=0;
   const invalid=e=>{if(e?.status===404||e?.status===409){groups.price=(groups.price||[]).filter(x=>x.id!==r.id);title.textContent=t('这份价格参考暂不可用','This price reference is unavailable');draw()}raw.replaceChildren(el('p',t('原帖状态已变或暂时无法核对，旧区间已移除。收起再打开可重试。','The source changed or could not be checked. The old range is removed. Close and reopen to retry.')));};
   const read=url=>liveJson(url,signal);reveal.onclick=async()=>{held=true;turned=!turned;const v=++ver;reason.hidden=!turned;reveal.setAttribute('aria-expanded',String(turned));reveal.textContent=turned?t('收起价格参考','Hide price reference'):t('看看这件估了多少','See this item’s estimates')+' ↘';raw.replaceChildren();if(!turned)return;
    raw.textContent=t('正在核对原帖…','Checking the current listing…');
    try{const s=await loadReference(r.id,read);if(!live()||!raw.isConnected||!turned||v!==ver)return;
      raw.replaceChildren();showDecision(raw,{s,lang:loc,read,onInvalid:invalid});
      if(!s.pending&&!r.sample&&!s.title.startsWith('【示例】')&&s.status==='consistent')offerNote(raw,{kind:'price',id:s.id,version:s.version});}
    catch(e){if(!live()||!raw.isConnected||v!==ver)return;invalid();if(e.status===404||e.status===409){
      groups.price=(groups.price||[]).filter(x=>x.id!==r.id);title.textContent=t('这份价格参考暂不可用','This price reference is unavailable');draw();}}
   };
  }
  spotlight.append(cap,main,art,reason);
 }
 function blank(kind){delete spotlight.dataset.editorLead;lead=null;turned=false;spotlight.replaceChildren();spotlight.dataset.kind=kind;
  const cap=el('span',names[kind][i],'worth-caps'),head=el('h2',!ready?t('在核对公开内容…','Checking the public source…'):fail.has(kind)?t('这一类内容暂时无法核对','This source could not be verified'):t('还没有可展示的公开内容','No eligible public choices yet'));
  const a=link(kind==='price'?t('去估价工作台','Visit the valuation desk'):t('我来带个头','Contribute a first example'),kind==='price'?'/?lang='+loc+'#valuation':'/?lang='+loc+'#contribute','worth-mainlink');spotlight.append(cap,head,a);
 }
 function editorLead(state){
  if(spotlight.dataset.editorLead){spotlight.dataset.kind=state;return}
  lead=null;turned=false;spotlight.replaceChildren();spotlight.dataset.editorLead='true';spotlight.dataset.kind=state;
  const shelf=el('section',null,'worth-guides'),cap=el('div',null,'worth-guides-head');
  cap.append(el('h2',t('拿不准？先查一件事','Before you decide')),signatureNode('editorial',loc));
  shelf.append(cap);
  const cards=el('div',null,'worth-guide-row');
  for(const g of guides){
   const a=link('',guideUrl(g.id,loc),'worth-guide');
   a.dataset.guideEntry=g.id;
   const art=el('img');art.alt='';art.loading='lazy';art.decoding='async';art.fetchPriority='low';art.src='/decision-art/'+g.id+'.svg';art.width=70;art.height=54;
   a.append(art,el('span',g.short[i]),el('span','↗'));
   cards.append(a);
  }
  shelf.append(cards);
  const issue=link(t('近期出门，先查安排','Check dated notices')+' ↗',start('now')+'#decision-note');
  issue.dataset.datedEvidence='';shelf.append(issue);
  const previous=el('details',null,'role-extra');
  previous.append(el('summary',t('换个条件 · 玩一道生活选择题','What if · A daily choice')),choiceRound(loc),trio);
  spotlight.append(fieldFront(loc));editorExtras.replaceChildren(previous,shelf);
 }
 function unavailablePin(){delete spotlight.dataset.editorLead;lead=null;turned=false;spotlight.replaceChildren();spotlight.dataset.kind='unavailable';spotlight.append(el('h2',t('这条分享暂不可用','This shared choice is unavailable')),el('p',t('原帖可能已撤回，或现在无法核对。不会用另一条内容代替。','The listing may have been withdrawn or could not be verified. We won’t substitute a different item.')),link(t('看看其他选择','Explore other choices'),'/?lang='+loc+'#home','worth-mainlink'));}
 function draw(){if(!live())return;
  const rows=active==='all'?interleave(groups).filter(x=>!x.sample):groups[active]||[];if(!held&&!spotlight.contains(document.activeElement)){const candidate=pinned?pinRow:active==='all'?rows.find(x=>!x.sample):rows[0];if(candidate&&candidate!==lead)feature(candidate);else if(!candidate){if(pinned&&pinError)unavailablePin();else if(!pinned&&active==='all')editorLead(!ready?'checking':fail.size?'unavailable':'start');else if(!ready||pinned){delete spotlight.dataset.editorLead;spotlight.dataset.kind='loading';spotlight.replaceChildren(el('p',t('正在核对公开内容…','Checking public sources…')))}else blank(active)}}
  buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(active===k)));
  // The all-feed should not print the current cover twice. Filtered indexes remain complete.
  const indexRows=active==='all'&&lead?rows.filter(r=>r.id!==lead.id||r.kind!==lead.kind):rows;
  list.replaceChildren();for(const r of indexRows.slice(0,9)){
   const row=el('article',null,'worth-row worth-source'),pick=el('button',r.title,'worth-pick'),path=link(t('直接去原帖 ↗','Open original ↗'),destinations(r,loc));
   path.dataset.worthKind=r.kind;pick.type='button';pick.dataset.worthChoose=r.id;pick.setAttribute('aria-label',t('先判断：','Consider: ')+r.title);
   pick.onclick=()=>{if(pinned){pinned=null;history.replaceState(history.state,'','/?lang='+loc+'#home?view=price')}held=true;feature(r);wrap.removeAttribute('data-calm');if(active==='all')draw();const title=spotlight.querySelector('[data-worth-title]');title.tabIndex=-1;title.focus({preventScroll:true});spotlight.scrollIntoView({block:'center',behavior:'instant'})};
   row.append(el('small',sourceName(r)),pick,path);list.append(row)}

  const practice=!rows.length&&ready&&active==='all'&&!fail.size;
  spotlight.querySelector('[data-field-front]')?.updateKnownEmpty(ready&&!fail.has('note')&&Array.isArray(groups.note)&&!groups.note.length);
  editorExtras.hidden=!spotlight.dataset.editorLead;
  if(!spotlight.dataset.editorLead){if(trio.previousElementSibling!==editorExtras)editorExtras.after(trio);if(editorExtras.childElementCount)editorExtras.replaceChildren()}
  featureQuiz.hidden=!!pinned||active!=='all';
  door.hidden=featureQuiz.hidden;
  intro.classList.toggle('worth-door',!door.hidden);
  if(!door.hidden){
   const entry=lifeDoor(groups,fail,ready,loc);
   // Keep a focused fallback stable, but never leave a removed post as the destination.
   if(document.activeElement!==door||!door.dataset.kind||['question','note'].includes(door.dataset.kind)){
    door.dataset.kind=entry.kind;door.setAttribute('href',entry.href);doorWords.textContent=entry.label;
   }
  }
  trio.hidden=!!pinned||active!=='all'||(!lead&&!spotlight.dataset.editorLead);
  shortcut.hidden=!!pinned||active!=='all'||!lead;
  wrap.toggleAttribute('data-calm',!!spotlight.dataset.editorLead);
  thread.toggleAttribute('data-no-entries',!rows.length&&active==='all');
  if(!practice&&!rows.length&&ready){const c=el('p',null,'worth-empty');c.textContent=fail.size&&(active==='all'||fail.has(active))?t('暂时无法核对这一类内容，未使用旧内容填充。','Could not verify this selection; no old cards were substituted.'):t('这个选项下还没有可显示的公开内容。','No eligible public entries in this selection.');list.append(c)}
  retry.hidden=!ready||!fail.size;retry.disabled=checking;status.textContent=!ready?t('正在核对三类公开内容…','Checking the three public sources…'):fail.size?t('部分来源暂不能核对。','Some sources could not be checked.'):practice?t('还没有公开投稿。估价示例在「估价参考」里。','No community entries yet. See Prices for examples.'):t('按来源交错展示近期公开内容。','Recent public entries, alternating by source.');
 }
 for(const k of kinds){const b=el('button',words[k]);b.type='button';b.dataset.worthFilter=k;buttons.set(k,b);b.onclick=()=>{pinned=null;active=k;held=false;history.replaceState(history.state,'','/?lang='+loc+'#home'+(k==='all'?'':'?view='+k));draw()};filters.append(b)}
 const pinnedInitial=pinned;
 if(pinnedInitial)liveJson('/api/topics/post?id='+encodeURIComponent(pinnedInitial),signal).then(d=>{if(!live()||pinned!==pinnedInitial)return;
  const row=d?.post;if(row?.id!==pinnedInitial)throw Error('mismatch');const rows=project('price',{lens:'all',lanes:{pending:row.state==='pending'?[row]:[],opening:row.state==='revealed'?[row]:[]}});if(!rows.length)throw Error('unavailable');pinRow=rows[0];draw();}).catch(()=>{if(live()&&pinned===pinnedInitial){pinError=true;draw()}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&lead?.revealed&&turned){held=false;feature(lead)}},{signal});
 function refreshSources(keys){if(checking||!keys.length||!live())return;checking=true;retry.disabled=true;
  Promise.allSettled(keys.map(async k=>{try{groups[k]=project(k,await liveJson(endpoint[k],signal,true));fail.delete(k)}catch{fail.add(k)}finally{draw()}})).then(()=>{if(!live())return;ready=true;checking=false;draw();if(!settledOnce){settledOnce=true;onPublicSettled?.()}});
 }
 // Start the three public checks before attaching the fallback article's
 // image resources. At most one active request per source; only explicitly
 // failed sources may be retried by the reader.
 refreshSources(Object.keys(endpoint));
 draw();
}
function contribute(app,loc){
 const t=(zh,en)=>loc==='en'?en:zh;
 const box=el('section',null,'worth-room worth-contribute');
 box.append(el('h1',t('这次想聊什么？','What’s on your mind?')));
 const paths=[
  ['question', '/life/circles?lang='+loc+'#ask', t('我想问问大家','I have a question'),
    t('说说你在犹豫什么，听听别人会怎么选。','Share a choice you’re unsure about and see what others would do.')],
  ['note', '/life/?lang='+loc+'#write', t('我亲自试过','I tried it myself'),
    t('讲讲你做了什么，下次还会不会这样选。','What did you try? Would you choose it again?')],
  ['price', '/?lang='+loc+'#publish', t('我想知道值多少钱','I need a price reference'),
    t('写明物品或服务的细节，请大家独立估价。','Describe the item or service. Others estimate independently.')]
 ];
 for(const [kind,url,label,why] of paths){
  const row=el('article',null,'worth-row'),illustration=el('img');
  illustration.src='/decision-art/start-'+kind+'.svg';
  illustration.alt='';
  illustration.width=illustration.height=74;
  row.append(illustration,link(label+' →',url,'worth-contribution-link'),el('span',why),signatureNode(kind,loc));
  box.append(row);
 }
 app.replaceChildren(box);
}
if(typeof window!=='undefined')window.ValueWorth={render,contribute,stop(){ctrl?.abort()}};
