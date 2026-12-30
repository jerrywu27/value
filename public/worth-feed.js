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
export function interleave(groups){const result=[];for(let n=0;n<4;n++)for(const k of ['question','note','price'])if(groups[k]?.[n])result.push(groups[k][n]);return uniq(result)}
const angles={same:['我的做法','My way'],different:['我不一样','A different take'],alternative:['换个条件','Another approach']};
export function sourceEvidence(kind,id,detail,replies){
 if(!qid(id)||detail?.id!==id||detail.kind!==(kind==='question'?'question':'note')||!text(detail.title,54)||!lanes.includes(detail.lane))throw Error('unverified');
 if(kind==='note'){if(!text(detail.story,440))throw Error('unverified');return {story:detail.story,tip:text(detail.tip,160)}}
 if(kind!=='question'||!Array.isArray(replies?.items)||replies.items.length>12)throw Error('unverified');
 const takes=replies.items.filter(r=>qid(r?.id)&&r.root===id&&r.kind==='note'&&r.lane===detail.lane&&Object.hasOwn(angles,r.angle)&&text(r.story,440));
 return {story:text(detail.story,440),takes:takes.slice(0,2).map(r=>({angle:r.angle,story:r.story}))}
}
async function liveJson(path,routeSignal){
 const req=new AbortController(),stop=()=>req.abort();if(routeSignal.aborted)throw Error('left');routeSignal.addEventListener('abort',stop,{once:true});const timer=setTimeout(stop,6500);
 try{const r=await fetch(path,{signal:req.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});if(!r.ok)throw Object.assign(Error('unavailable'),{status:r.status});return await r.json()}finally{clearTimeout(timer);routeSignal.removeEventListener('abort',stop)}
}
// A fixed editorial thought experiment. Neither answer leaves this component.
function queueChoice(loc){
 const i=loc==='en'?1:0,t=(z,e)=>i?e:z,box=el('section',null,'worth-queue');
 box.dataset.queueChoice='';
 const top=el('div',null,'wq-top');
 top.append(el('span',t('编辑设问 / 只改一个条件','EDITORIAL / CHANGE ONE THING')),el('strong',t('等位 40 分钟','40 MIN WAIT')));
 const title=el('h2',t('为一碗招牌面，你愿意等吗？','Would you wait for the signature noodles?'));
 const panel=el('div'),msg=el('div',null,'wq-message');
 msg.setAttribute('role','status');
 const choices=[t('等这一碗','I’ll wait'),t('换一家','Go elsewhere')];
 function control(text,run,cls){
  const b=el('button',text,cls);
  b.type='button';
  b.onclick=run;
  return b;
 }
 function stage(first,last){
  const done=last!==undefined,initial=first===undefined;
  const note=el('p',initial
   ?t('隔壁就是你想逛的书店。但面馆只认现场排队，离开就得重排。','There’s a bookshop next door you’d love to visit. Leave the queue and you lose your place.')
   :done?(first===last
    ?t('换了等法，你没改主意。下次换个问题试试，等多久才会让你改选？','Same choice either way. How long would the wait have to be to change your mind?')
    :t('同样是 40 分钟，你换了选择。下次先问一句，取号以后能不能离开？','Same 40 minutes, different choice. Next time ask if you can leave after taking a number.'))
   :t('还是这碗面，还是 40 分钟。现在可以取号去逛书店，快到号再回来。你还选刚才那个吗？','Same noodles, same wait. Now you can take a number, browse the bookshop and return when it’s your turn. Still the same choice?'));
  note.tabIndex=-1;
  const row=el('div',null,'wq-actions');
  panel.replaceChildren();
  if(!initial){
   const receipt=el('div',null,'wq-receipt');
   receipt.append(el('span',t('站在门口','Stand in line')),el('b',choices[first]));
   if(done)receipt.append(el('span',t('取号逛书店','Visit bookshop')),el('b',choices[last]));
   panel.append(receipt);
  }
  panel.append(note,row);
  if(!done){
   choices.forEach((label,index)=>row.append(control(label,()=>initial?stage(index):stage(first,index),'wq-option')));
  }else{
   const share=control(t('把原题发给朋友','Send just the question'),async()=>{
    const url=new URL('/?lang='+loc+'&choice=queue#home',location.origin).href;
    msg.replaceChildren();
    if(navigator.share)try{await navigator.share({title:title.textContent,url});return}catch(e){if(e.name==='AbortError')return}
    try{await navigator.clipboard.writeText(url);msg.textContent=t('已复制原题链接，不含你的选择。','Copied the question without your choices.')}
    catch{
     const input=el('input');input.readOnly=true;input.value=url;input.setAttribute('aria-label',t('手动复制原题链接','Copy the original question link'));msg.replaceChildren(input);input.focus();input.select();
    }
   },'wq-option');
   row.append(share,control(t('重选','Restart'),()=>{msg.replaceChildren();stage();panel.querySelector('button').focus()},'wq-reset'));
   const foot=el('div',null,'wq-next');
   foot.append(el('small',t('真遇到过？说说你那一次。','Faced a queue like this? Tell us what happened.')),
    link(t('我等过，写亲历 →','I’ve waited →'),'/life/?lang='+loc+'&guide=queue#write'),
    link(t('有家店想问问 →','Ask about a place →'),'/life/circles?lang='+loc+'&guide=queue#ask'));
   panel.append(foot);
  }
  box.dataset.step=initial?'before':done?'compare':'after';
  if(!initial)note.focus({preventScroll:true});
 }
 box.append(top,title,panel,msg,el('small',t('假设情境 · 选择只在这张卡上，不计票、不保存。','Hypothetical. No votes. Your choices stay on this card and aren’t saved.')));
 stage();
 return box;
}

let ctrl;
function render(app,loc,requested='all',pinned=null,onPublicSettled){
 ctrl?.abort();ctrl=new AbortController();const signal=ctrl.signal,i=loc==='en'?1:0,t=(a,b)=>t2(i,a,b),start=k=>'/life/'+k+'?lang='+loc;
 const wrap=el('div',null,'worth-room');wrap.dataset.worthRoom='';wrap.dataset.homeEntry='';app.replaceChildren(wrap);
 const intro=el('header',null,'worth-intro'),brand=el('span',t('WORTHER / 对照签','WORTHER / CHOICE NOTES'),'worth-caps');
 intro.append(brand,el('h1',t('这件事，值不值？','Is it worth it to you?')),el('p',t('先看别人的亲历，拿不准价格就对照估价。记下你最在意的那一点，试过再看有没有改主意。','Pick what matters. Check firsthand accounts or price estimates. Keep a note and see what changed after you tried it.')));wrap.append(intro);
 const params=new URL(location.href).searchParams;
 if(!pinned&&requested==='all'&&!params.has('tag')&&params.getAll('choice').length===1&&params.get('choice')==='queue'){
  const play=queueChoice(loc);
  wrap.append(play,link(t('回到首页，看真实选择 →','Back to the reading room →'),'/?lang='+loc+'#home','worth-mainlink'));
  return;
 }
 const spotlight=el('section',null,'worth-lead');spotlight.setAttribute('aria-label',t('先做一个判断','Make a first judgment'));wrap.append(spotlight);
 const thread=el('section',null,'worth-thread'),h=el('h2',t('更多值得想一想的事','More choices to consider')),filters=el('div',null,'worth-tabs'),list=el('div',null,'worth-list'),status=el('p',null,'worth-status');status.setAttribute('role','status');filters.setAttribute('aria-label',t('按判断依据筛选','Filter by kind of evidence'));thread.append(el('span','02 / ON THE TABLE','worth-caps'),h,filters,list,status);wrap.append(thread);
 const tagView=params.has('tag');
 if(tagView){wrap.dataset.choiceLooking='';spotlight.hidden=thread.hidden=true}
 void import('./choice-tags-ui.js').then(m=>{if(wrap.isConnected)m.tagShelf(wrap,thread,loc)}).catch(()=>{if(wrap.isConnected&&tagView)wrap.append(link(t('无法打开标签，返回全部选择','Tags unavailable. Return to all choices'),'/?lang='+loc+'#home'))});
 // A shared tag link is a public read, not an ordinary homepage visit: no
 // unrelated feeds, private badge lookups, or hidden lead card behind this page.
 if(tagView)return;
 const notes=import('./choice-notes-ui.js').catch(()=>null);
 function offerNote(parent,source){
  void notes.then(ui=>{
   if(ui&&!signal.aborted&&parent.isConnected)ui.mountNote(parent,source,loc);
  });
 }
 // Saved sources are resolved only on a reader's explicit request. Never
 // substitute another price revision or the title of a withdrawn post.
 if(!pinned)void notes.then(ui=>{
  if(!ui||signal.aborted||!wrap.isConnected)return;
  ui.mountShelf(spotlight,loc,signal,async row=>{
   if(row.kind==='price'){
    const value=await loadReference(row.id,url=>liveJson(url,signal));
    if(value.pending||value.version!==row.version||value.status!=='consistent')throw Object.assign(Error(),{status:409});
    return value.title;
   }
   const detail=await liveJson('/api/life/notes/'+row.id,signal);
   sourceEvidence(row.kind,row.id,detail,{items:[]});
   return detail.title;
  });
 });
 const more=el('nav',null,'worth-footpaths');more.setAttribute('aria-label',t('接下来去哪里','Where next'));wrap.append(more);
 const links=[[t('看别人的生活实测','Browse firsthand experiences'),start(''),'lifeLink'],[t('看看当期编辑选题','Browse the current editorial issue'),start('now'),'nowLink'],[t('我有个问题想问','I have a question or a take'),'/?lang='+loc+'#contribute','contributeLink'],[t('打开估价工作台','Open the valuation desk'),'/?lang='+loc+'#valuation','valuationDesk'],[t('练练判断，再回来','Practise making a judgment'),'/?lang='+loc+'#playground','playLink'],[t('看看哪些价值被留下','See what creators chose to preserve'),'/museum/?lang='+loc,'museumLink']];
 const moreSummary=el('details'),summary=el('summary',t('换一种方式看依据','More ways to explore evidence'));moreSummary.append(summary);
 for(const [s,url,key] of links){const a=link(s+' ↗',url);a.dataset[key]='';(key==='lifeLink'||key==='contributeLink'?more:moreSummary).append(a)}more.append(moreSummary);
 moreSummary.append(link(t('只改一个条件，试试你会不会改主意','Change one thing. Would you choose differently?'),'/?lang='+loc+'&choice=queue#home'));
 for(const g of guides){moreSummary.append(link(t('编辑核对单：','Editorial checklist: ')+g.short[i],guideUrl(g.id,loc)))}
 const updates=el('section');updates.id='home-updates';updates.hidden=true;updates.setAttribute('aria-label',t('与你有关','Your updates'));wrap.append(updates);
 const groups={},fail=new Set(),buttons=new Map();let checking=false,settledOnce=false;const retry=el('button',t('重新核对公开内容','Retry public sources'),'secondary');retry.type='button';retry.dataset.worthRetry='';retry.hidden=true;thread.append(retry);retry.onclick=()=>refreshSources([...fail]);let active=kinds.includes(requested)?requested:'all',held=false,ready=false,lead,turned=false,pinRow=null,pinError=false;
 const words={all:t('全部','All'),question:t('大家在问','Questions'),note:t('有人试过','Firsthand'),price:t('问价格，看参考','Price checks')};
 const live=()=>wrap.isConnected&&!signal.aborted;
 spotlight.addEventListener('pointerdown',()=>{held=true});
 const sourceName=r=>(r.sample?t('预设示例 · ','Preset example · '):'')+(r.revealed?t('已揭晓 · 价格参考','Revealed · Price reference'):names[r.kind][i]);
 function feature(r){delete spotlight.dataset.editorLead;lead=r;turned=false;spotlight.dataset.kind=r.kind;spotlight.replaceChildren();
  const cap=el('div',null,'worth-caption');cap.append(el('span','01 / '+t('现在想一件事','ONE CHOICE')),signatureNode(r.sample?'sample':r.revealed?'revealed':r.kind,loc));
  const main=el('div',null,'worth-lead-copy'),title=el('h2',r.title);title.dataset.worthTitle='';
  const q=el('p',r.revealed?t('你考虑的是不是同款、同成色？先看看这件的独立估价，再对照自己看到的价格。','Is it the same item in similar condition? Check independent estimates before comparing your own quote.'):prompts[r.kind][i]);const reveal=el('button',t('我想好了，看依据','See the evidence')+'  ↘','worth-turn');reveal.type='button';reveal.dataset.worthTurn='';reveal.setAttribute('aria-expanded','false');reveal.setAttribute('aria-controls','worth-reason');
  main.append(title,q);if(r.revealed){reveal.textContent=t('看看这件估了多少','See this item’s estimates')+' ↘';main.dataset.referenceLead='';}let thought,margin;
  if(r.kind==='question'||r.kind==='note'){const draft=el('details',null,'worth-scratch'),toggle=el('summary',t('先留一句自己的理由（选填）','Jot down your reason (optional)')),label=el('label',t('什么条件会改变你的想法？只留在这张卡，不会发布。','What would change your mind? Only on this card; never published.'));
   thought=el('textarea');thought.dataset.worthThought='';thought.maxLength=180;thought.rows=2;thought.autocomplete='off';thought.spellcheck=false;thought.addEventListener('input',()=>{held=true});label.append(thought);draft.append(toggle,label);main.append(draft);}
  main.append(reveal);const art=el('div',null,'worth-art');if(r.photo||validCover(r.cover)){art.classList.add('worth-public-visual');if(r.photo){const im=el('img');im.src=r.photo;im.alt=r.alt||t('作者的实拍','Contributor photo');im.loading='lazy';art.append(im)}else art.append(coverFigure(r.cover,r.motion,loc))}else{art.setAttribute('aria-hidden','true');art.classList.add('worth-fold');art.innerHTML=mark}
  const reason=el('section',null,'worth-reason');reason.id='worth-reason';reason.hidden=true;const title2=el('h3',t('这份依据来自哪里？','What is the evidence?'));title2.tabIndex=-1;
  const info=r.kind==='note'?r.reason:r.kind==='question'?(r.reason||t('这是一位社区成员提出的问题，没有标准答案。','A community member asked this question. There is no standard answer.')):t('只看公开规格，独立估价。至少五份有效估价才揭晓群体参考，它不是一口价。','Read the specifications and estimate independently. A reference opens after five eligible estimates. It is not a sale price.');
  reason.append(title2,el('p',info));if(r.kind==='question')reason.append(el('small',r.replies? t('当前有 '+r.replies+' 条公开接力，不等于同意票。',r.replies+' public takes, not votes in agreement.'):t('目前没有公开接力，可以留下第一种看法。','There are no public takes yet. You can contribute the first.')));
  const action=link((r.kind==='price'?t('去看规格，独立估一次','Read the specs and estimate'):r.kind==='question'?t('打开原题，看不同做法','Open the question and its takes'):r.kind==='note'?t('读完整实测和适用条件','Read the full firsthand account'):t('看公开依据','View public evidence'))+' →',destinations(r,loc),'worth-mainlink');action.dataset.worthOpen='';reason.append(action);
  reveal.onclick=()=>{held=true;turned=!turned;reason.hidden=!turned;reveal.setAttribute('aria-expanded',String(turned));reveal.textContent=turned?t('收起依据','Hide evidence'):t('我想好了，看依据','See the evidence')+' ↘';if(turned)title2.focus({preventScroll:true})};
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
  const g=guides[0],cap=el('div',null,'worth-caption');cap.append(el('span','01 / '+t('出门前翻一页','BEFORE YOU GO')),signatureNode('editorial',loc));
  const box=el('div',null,'worth-lead-copy'),title=el('h2',g.title[i]),read=link(t('拿一张见面验机清单 →','Get the handover checklist →'),guideUrl(g.id,loc),'worth-mainlink');
  read.dataset.guideEntry=g.id;box.append(title,el('p',g.hook[i]),read);
  const art=el('img',null,'choice-figure');art.src='/decision-art/'+g.id+'.svg';art.alt='';art.width=210;art.height=160;art.decoding='async';
  const sub=el('div',null,'choice-shelf');sub.append(el('span',t('还在犹豫…','Also considering…')));
  for(const k of guides.slice(1)){const other=link(k.short[i]+' ↗',guideUrl(k.id,loc));other.dataset.guideEntry=k.id;sub.append(other)}
  const issue=link(t('近期出门，先查安排','Going out? Check dated notices')+' ↗',start('now')+'#decision-note');issue.dataset.datedEvidence='';sub.append(issue);
  spotlight.append(cap,box,art,sub);
 }
 function unavailablePin(){delete spotlight.dataset.editorLead;lead=null;turned=false;spotlight.replaceChildren();spotlight.dataset.kind='unavailable';spotlight.append(el('h2',t('这条分享暂不可用','This shared choice is unavailable')),el('p',t('原帖可能已撤回，或现在无法核对。不会用另一条内容代替。','The listing may have been withdrawn or could not be verified. We won’t substitute a different item.')),link(t('看看其他选择','Explore other choices'),'/?lang='+loc+'#home','worth-mainlink'));}
 function draw(){if(!live())return;
  const rows=active==='all'?interleave(groups).filter(x=>!x.sample):groups[active]||[];if(!held&&!spotlight.contains(document.activeElement)){const candidate=pinned?pinRow:active==='all'?rows.find(x=>!x.sample):rows[0];if(candidate&&candidate!==lead)feature(candidate);else if(!candidate){if(pinned&&pinError)unavailablePin();else if(!pinned&&active==='all')editorLead(!ready?'checking':fail.size?'unavailable':'start');else if(!ready||pinned){delete spotlight.dataset.editorLead;spotlight.dataset.kind='loading';spotlight.replaceChildren(el('p',t('正在核对公开内容…','Checking public sources…')))}else blank(active)}}
  buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(active===k)));
  list.replaceChildren();for(const r of rows.slice(0,9)){
   const row=el('article',null,'worth-row worth-source'),pick=el('button',r.title,'worth-pick'),path=link(t('直接去原帖 ↗','Open original ↗'),destinations(r,loc));
   path.dataset.worthKind=r.kind;pick.type='button';pick.dataset.worthChoose=r.id;pick.setAttribute('aria-label',t('先判断：','Consider: ')+r.title);
   pick.onclick=()=>{if(pinned){pinned=null;history.replaceState(history.state,'','/?lang='+loc+'#home?view=price')}held=true;feature(r);const title=spotlight.querySelector('[data-worth-title]');title.tabIndex=-1;title.focus({preventScroll:true});spotlight.scrollIntoView({block:'center',behavior:'instant'})};
   row.append(el('small',sourceName(r)),pick,path);list.append(row)}

  const practice=!rows.length&&ready&&active==='all'&&!fail.size;
  if(practice)list.append(queueChoice(loc));
  else if(!rows.length&&ready){const c=el('p',null,'worth-empty');c.textContent=fail.size&&(active==='all'||fail.has(active))?t('暂时无法核对这一类内容，未使用旧内容填充。','Could not verify this selection; no old cards were substituted.'):t('这个选项下还没有可显示的公开内容。','No eligible public entries in this selection.');list.append(c)}
  retry.hidden=!ready||!fail.size;retry.disabled=checking;status.textContent=!ready?t('正在核对三类公开内容…','Checking the three public sources…'):fail.size?t('部分来源暂不能核对。','Some sources could not be checked.'):practice?t('这里还没有可展示的真实投稿。想看估价示例，可选「问价格，看参考」。','No eligible community entries here yet. Find practice examples under Price checks.'):t('按类型交错展示最近公开内容；不是热度榜，不把口味换算成价格。','Recent public entries alternate by type. This is not a popularity ranking or a price for taste.');
 }
 for(const k of kinds){const b=el('button',words[k]);b.type='button';b.dataset.worthFilter=k;buttons.set(k,b);b.onclick=()=>{pinned=null;active=k;held=false;history.replaceState(history.state,'','/?lang='+loc+'#home'+(k==='all'?'':'?view='+k));draw()};filters.append(b)}
 const pinnedInitial=pinned;
 if(pinnedInitial)liveJson('/api/topics/post?id='+encodeURIComponent(pinnedInitial),signal).then(d=>{if(!live()||pinned!==pinnedInitial)return;
  const row=d?.post;if(row?.id!==pinnedInitial)throw Error('mismatch');const rows=project('price',{lens:'all',lanes:{pending:row.state==='pending'?[row]:[],opening:row.state==='revealed'?[row]:[]}});if(!rows.length)throw Error('unavailable');pinRow=rows[0];draw();}).catch(()=>{if(live()&&pinned===pinnedInitial){pinError=true;draw()}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&lead?.revealed&&turned){held=false;feature(lead)}},{signal});
 draw();
 function refreshSources(keys){if(checking||!keys.length||!live())return;checking=true;retry.disabled=true;
  Promise.allSettled(keys.map(async k=>{try{groups[k]=project(k,await liveJson(endpoint[k],signal));fail.delete(k)}catch{fail.add(k)}finally{draw()}})).then(()=>{if(!live())return;ready=true;checking=false;draw();if(!settledOnce){settledOnce=true;onPublicSettled?.()}});
 }
 refreshSources(Object.keys(endpoint));
}
function contribute(app,loc){const en=loc==='en',t=(a,b)=>en?b:a,box=el('section',null,'worth-room worth-contribute');app.replaceChildren(box);box.append(el('span',t('WORTHER / 写下你的对照签','WORTHER / ADD A CHOICE NOTE'),'worth-caps'),el('h1',t('这次，你带来什么依据？','What are you bringing to the table?')),el('p',t('同一个「值不值」，可以从三种不同的地方开始。','One question about worth. Three different places to start.')));
 for(const [label,why,url] of [[t('我想问问大家','I have a question'),t('抛一个有分歧的生活选择，不用标价。','Ask about a choice people see differently. No price needed.'),'/life/circles?lang='+loc+'#ask'],[t('我亲自试过','I tried it myself'),t('讲一个细节、适用条件，或者你为什么不会再来。','Share a detail, a condition or why you would skip it next time.'),'/life/?lang='+loc+'#write'],[t('我想知道值多少钱','I need a price reference'),t('写清物品或服务的规格，由别人独立盲估。','Describe the item or service. Others estimate independently.'),'/?lang='+loc+'#publish']]){const row=el('article',null,'worth-row'),kind=url.includes('#ask')?'question':url.includes('#write')?'note':'price',a=link(label+' →',url,'worth-contribution-link');row.append(signatureNode(kind,loc),a,el('span',why));box.append(row)}}
if(typeof window!=='undefined')window.ValueWorth={render,contribute,stop(){ctrl?.abort()}};
