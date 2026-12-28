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
  return data.lanes.pending.filter(x=>x?.state==='pending'&&typeof x.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x.id)&&cats.includes(x.category)&&text(x.title,110)&&Number.isInteger(x.bidCount)&&x.bidCount>=0&&x.bidCount<5).map(x=>({kind,id:x.id,title:x.title,sample:x.title.startsWith('【示例】')}));
 }
 if(!['question','note'].includes(kind)||!Array.isArray(data?.items)||data.items.length>12)throw Error('unavailable');
 return data.items.filter(x=>x&&qid(x.id)&&lanes.includes(x.lane)&&text(x.title,54)&&(kind==='question'?Number.isSafeInteger(x.replies)&&x.replies>=0:x.kind==='note'&&x.root==null&&text(x.story,440))).slice(0,4).map(x=>({kind,id:x.id,title:x.title,reason:text(x.story,440),...(kind==='question'?{replies:x.replies}:{})}));
}
const names={question:['街坊一问','Community question'],note:['亲身实测','Field note'],price:['独立盲估','Blind estimate'],editor:['编辑发问','Editorial question']};
const prompts={question:['先想想：如果是你，会怎么选？','What would you choose, and why?'],note:['先想想：你愿意为它花时间吗？','Would this be worth your time?'],price:['先想想：什么细节会改变你的出价？','Which detail would change your estimate?'],editor:['你更在意那声「咔嚓」，还是少洗一个盘子？','Would you rather save that crunch or skip the washing up?']};
const fallback={id:'crunch',kind:'editor',title:['为了最后一口脆薯条，值得多洗一个盘子吗？','Is one last crunchy fry worth an extra dish?']};
const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!=null)n.textContent=value;if(cls)n.className=cls;return n};
const link=(label,href,cls)=>{const a=el('a',label,cls);a.href=href;return a};
const uniq=(rows)=>{const seen=new Set();return rows.filter(r=>{const k=r.kind+':'+r.id;if(seen.has(k))return false;seen.add(k);return true})};
function destinations(r,loc){return r.kind==='price'?'/?lang='+loc+'#invite='+encodeURIComponent(r.id):'/life/'+(r.kind==='editor'?'crunch':'n/'+r.id)+'?lang='+loc}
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
let ctrl;
function render(app,loc,requested='all'){
 ctrl?.abort();ctrl=new AbortController();const signal=ctrl.signal,i=loc==='en'?1:0,t=(a,b)=>t2(i,a,b),start=k=>'/life/'+k+'?lang='+loc;
 const wrap=el('div',null,'worth-room');wrap.dataset.worthRoom='';wrap.dataset.homeEntry='';app.replaceChildren(wrap);
 const intro=el('header',null,'worth-intro'),brand=el('span','WORTHER / FIELD GUIDE','worth-caps');
 intro.append(brand,el('h1',t('值不值，先别听别人的。','Worth it? Make your own call.')),el('p',t('看一个生活选择，先想你会怎么选，再看亲历者的理由。','Start with an everyday choice. Make up your own mind, then see what others actually tried.')));wrap.append(intro);
 const spotlight=el('section',null,'worth-lead');spotlight.setAttribute('aria-label',t('先做一个判断','Make a first judgment'));wrap.append(spotlight);
 const thread=el('section',null,'worth-thread'),h=el('h2',t('更多值得想一想的事','More choices to consider')),filters=el('div',null,'worth-tabs'),list=el('div',null,'worth-list'),status=el('p',null,'worth-status');status.setAttribute('role','status');filters.setAttribute('aria-label',t('按判断依据筛选','Filter by kind of evidence'));thread.append(el('span','02 / ON THE TABLE','worth-caps'),h,filters,list,status);wrap.append(thread);
 const more=el('nav',null,'worth-footpaths');more.setAttribute('aria-label',t('接下来去哪里','Where next'));wrap.append(more);
 const links=[[t('看别人的生活实测','Browse firsthand experiences'),start(''),'lifeLink'],[t('看看当期编辑选题','Browse the current editorial issue'),start('now'),'nowLink'],[t('我有个问题想问','I have a question or a take'),'/?lang='+loc+'#contribute','contributeLink'],[t('打开估价工作台','Open the valuation desk'),'/?lang='+loc+'#valuation','valuationDesk'],[t('练练判断，再回来','Practise making a judgment'),'/?lang='+loc+'#playground','playLink'],[t('看看哪些价值被留下','See what creators chose to preserve'),'/museum/?lang='+loc,'museumLink']];
 const moreSummary=el('details'),summary=el('summary',t('换一种方式看依据','More ways to explore evidence'));moreSummary.append(summary);
 for(const [s,url,key] of links){const a=link(s+' ↗',url);a.dataset[key]='';(key==='lifeLink'||key==='contributeLink'?more:moreSummary).append(a)}more.append(moreSummary);
 const updates=el('section');updates.id='home-updates';updates.hidden=true;updates.setAttribute('aria-label',t('与你有关','Your updates'));wrap.append(updates);
 const groups={},fail=new Set(),buttons=new Map();let active=kinds.includes(requested)?requested:'all',held=false,ready=false,lead,turned=false;
 const words={all:t('全部','All'),question:t('大家在问','Questions'),note:t('有人试过','Firsthand'),price:t('正在盲估','Blind estimates')};
 const live=()=>wrap.isConnected&&!signal.aborted;
 spotlight.addEventListener('pointerdown',()=>{held=true});
 function feature(r){lead=r;turned=false;spotlight.dataset.kind=r.kind;spotlight.replaceChildren();
  const cap=el('div',null,'worth-caption');cap.append(el('span','01 / '+t('现在想一件事','ONE CHOICE')),el('b',(r.sample?t('沙盒示例 · ','Sandbox sample · '):'')+names[r.kind][i]));
  const main=el('div',null,'worth-lead-copy'),title=el('h2',r.kind==='editor'?r.title[i]:r.title);title.dataset.worthTitle='';
  const q=el('p',prompts[r.kind][i]);const reveal=el('button',t('我想好了，看依据','See the evidence')+'  ↘','worth-turn');reveal.type='button';reveal.dataset.worthTurn='';reveal.setAttribute('aria-expanded','false');reveal.setAttribute('aria-controls','worth-reason');
  main.append(title,q);let thought,margin;
  if(r.kind==='question'||r.kind==='note'){const draft=el('details',null,'worth-scratch'),toggle=el('summary',t('先留一句自己的理由（选填）','Jot down your reason (optional)')),label=el('label',t('什么条件会改变你的想法？只留在这张卡，不会发布。','What would change your mind? Only on this card; never published.'));
   thought=el('textarea');thought.dataset.worthThought='';thought.maxLength=180;thought.rows=2;thought.autocomplete='off';thought.spellcheck=false;thought.addEventListener('input',()=>{held=true});label.append(thought);draft.append(toggle,label);main.append(draft);}
  main.append(reveal);const art=el('div',null,'worth-art');art.setAttribute('aria-hidden','true');art.append(el('span','W'),el('b','?'));
  const reason=el('section',null,'worth-reason');reason.id='worth-reason';reason.hidden=true;const title2=el('h3',t('这份依据来自哪里？','What is the evidence?'));title2.tabIndex=-1;
  const info=r.kind==='editor'?t('编辑给的是试法，不是测评结论：把同一份薯条分两盘，一份摊开、一份堆起，尝过再说。','An editorial test, not a review: split one batch of fries. Spread one half and pile the other. Try both before deciding.'):r.kind==='note'?r.reason:r.kind==='question'?(r.reason||t('这是一位社区成员提出的问题，没有标准答案。','A community member asked this question. There is no standard answer.')):t('只看公开规格，独立估价。至少五份有效估价才揭晓群体参考，它不是一口价。','Read the specifications and estimate independently. A reference opens after five eligible estimates. It is not a sale price.');
  reason.append(title2,el('p',info));if(r.kind==='question')reason.append(el('small',r.replies? t('当前有 '+r.replies+' 条公开接力，不等于同意票。',r.replies+' public takes, not votes in agreement.'):t('目前没有公开接力，可以留下第一种看法。','There are no public takes yet. You can contribute the first.')));
  const action=link((r.kind==='price'?t('去看规格，独立估一次','Read the specs and estimate'):r.kind==='question'?t('打开原题，看不同做法','Open the question and its takes'):r.kind==='note'?t('读完整实测和适用条件','Read the full firsthand account'):t('打开这道题，看做法或写我的版本','Open the test or add my version'))+' →',destinations(r,loc),'worth-mainlink');action.dataset.worthOpen='';reason.append(action);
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
    }catch(e){if(!show())return;if(e.status===404){groups[r.kind]=(groups[r.kind]||[]).filter(x=>x.id!==r.id);title.textContent=t('这个选择已经不再公开','This choice is no longer public');draw()}raw.textContent=e.status===404?t('原帖已不可见，不再展示旧依据。','The original is no longer visible. Its old evidence is not displayed.'):t('现在核对不了原帖。收起后可再试，不用旧内容代替。','Unable to check the original. Close and retry; no old evidence shown.');}
   };
  }
  if(r.kind==='editor'){
   const sides=el('div',null,'worth-sides'),other=el('button',t('我选少洗盘子','I prefer less washing up'),'worth-alt'),prior=el('p',null,'worth-position'),base=reveal.onclick;
   other.type='button';other.dataset.worthSide='ease';other.setAttribute('aria-controls',reason.id);prior.dataset.worthPosition='';reason.insertBefore(prior,title2.nextSibling);
   const taste=t('我选脆的那口','I prefer the crunch'),ease=t('我选少洗盘子','I prefer less washing up');reveal.textContent=taste+' ↘';
   function choose(key){turned=false;base();prior.textContent=key==='crunch'?t('你先选了口感。可以留意：第一口和最后一口到底差多少？','You chose texture. Notice how much the first and last bite actually differ.'):t('你先选了省事。可以留意：省下一个盘子，口感损失在不在意？','You chose convenience. Is the change in texture noticeable enough to matter?');reveal.setAttribute('aria-pressed',String(key==='crunch'));other.setAttribute('aria-pressed',String(key==='ease'));reveal.textContent=taste+' ↘';other.textContent=ease+' ↘';other.setAttribute('aria-expanded','true')}
   reveal.setAttribute('aria-pressed','false');other.setAttribute('aria-pressed','false');other.setAttribute('aria-expanded','false');reveal.onclick=()=>choose('crunch');other.onclick=()=>choose('ease');sides.append(reveal,other);main.append(sides);
  }
  spotlight.append(cap,main,art,reason);
 }
 function blank(kind){lead=null;turned=false;spotlight.replaceChildren();spotlight.dataset.kind=kind;
  const cap=el('span',names[kind][i],'worth-caps'),head=el('h2',!ready?t('在核对公开内容…','Checking the public source…'):fail.has(kind)?t('这一类内容暂时无法核对','This source could not be verified'):t('还没有可展示的公开内容','No eligible public choices yet'));
  const a=link(kind==='price'?t('去估价工作台','Visit the valuation desk'):t('我来带个头','Contribute a first example'),kind==='price'?'/?lang='+loc+'#valuation':'/?lang='+loc+'#contribute','worth-mainlink');spotlight.append(cap,head,a);
 }
 function draw(){if(!live())return;
  const rows=active==='all'?interleave(groups):groups[active]||[];if(!held&&!spotlight.contains(document.activeElement)){const candidate=rows.find(x=>!x.sample)||(active==='all'?fallback:rows[0]||null);if(candidate&&candidate!==lead)feature(candidate);else if(!candidate)blank(active)}
  buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(active===k)));
  list.replaceChildren();for(const r of rows.slice(0,9)){
   const row=el('article',null,'worth-row worth-source'),pick=el('button',r.title,'worth-pick'),path=link(t('直接去原帖 ↗','Open original ↗'),destinations(r,loc));
   path.dataset.worthKind=r.kind;pick.type='button';pick.dataset.worthChoose=r.id;pick.setAttribute('aria-label',t('先判断：','Consider: ')+r.title);
   pick.onclick=()=>{held=true;feature(r);const title=spotlight.querySelector('[data-worth-title]');title.tabIndex=-1;title.focus({preventScroll:true});spotlight.scrollIntoView({block:'center',behavior:'instant'})};
   row.append(el('small',(r.sample?t('沙盒示例 · ','Sandbox sample · '):'')+names[r.kind][i]),pick,path);list.append(row)}

  if(!rows.length&&ready){const c=el('p',null,'worth-empty');c.textContent=fail.size&&(active==='all'||fail.has(active))?t('暂时无法核对这一类内容，未使用旧内容填充。','Could not verify this selection; no old cards were substituted.'):t('这个选项下还没有可显示的公开内容。','No eligible public entries in this selection.');list.append(c)}
  status.textContent=!ready?t('正在核对三类公开内容…','Checking the three public sources…'):fail.size?t('部分来源暂不能核对。','Some sources could not be checked.'):t('按类型交错展示最近公开内容；不是热度榜，不把口味换算成价格。','Recent public entries alternate by type. This is not a popularity ranking or a price for taste.');
 }
 for(const k of kinds){const b=el('button',words[k]);b.type='button';b.dataset.worthFilter=k;buttons.set(k,b);b.onclick=()=>{active=k;held=false;history.replaceState(history.state,'','/?lang='+loc+'#home'+(k==='all'?'':'?view='+k));draw()};filters.append(b)}
 draw();
 Promise.allSettled(Object.entries(endpoint).map(async([k,uri])=>{try{groups[k]=project(k,await liveJson(uri,signal))}catch{fail.add(k)}finally{draw()}})).then(()=>{ready=true;draw()});
}
function contribute(app,loc){const en=loc==='en',t=(a,b)=>en?b:a,box=el('section',null,'worth-room worth-contribute');app.replaceChildren(box);box.append(el('span','WORTHER / YOUR TURN','worth-caps'),el('h1',t('这次，你带来什么依据？','What are you bringing to the table?')),el('p',t('同一个「值不值」，可以从三种不同的地方开始。','One question about worth. Three different places to start.')));
 for(const [label,why,url] of [[t('我想问问大家','I have a question'),t('抛一个有分歧的生活选择，不用标价。','Ask about a choice people see differently. No price needed.'),'/life/circles?lang='+loc+'#ask'],[t('我亲自试过','I tried it myself'),t('讲一个细节、适用条件，或者你为什么不会再来。','Share a detail, a condition or why you would skip it next time.'),'/life/?lang='+loc+'#write'],[t('我想知道值多少钱','I need a price reference'),t('写清物品或服务的规格，由别人独立盲估。','Describe the item or service. Others estimate independently.'),'/?lang='+loc+'#publish']]){const a=link('',url,'worth-row');a.append(el('strong',label),el('span',why+' →'));box.append(a)}}
if(typeof window!=='undefined')window.ValueWorth={render,contribute,stop(){ctrl?.abort()}};
