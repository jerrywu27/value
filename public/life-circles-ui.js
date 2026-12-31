import {checkDraftFields} from './life-field-errors.js';
import {picker,entryTags} from './choice-tags-ui.js';
import {boundaryError,denial,localTextDraft,publicationLookup,writeGate} from './life-participation.js';
import {uuid} from './life-catalog.js';
import {guides} from './decision-index.js';
import {prompts} from './everyday-choices.js';
// Community topics and notes are rendered as text, not HTML. No record is posted on selection.
import {coverPicker,coverFigure} from './cover-picker.js';
import {validCover} from './cover-library.js';
export function circlesUI(d){const {i,t,$,el,button,anchor,api,post,field,captcha,share,report,openForm,noteCard,status,say,urlFor,loc,lanes}=d;
 const angles={same:['我也是','Same here'],different:['我正相反','My opposite take'],alternative:['还有个玩法','Another way']};let searchSeq=0,roomSeq=0,showing=false,recheck=()=>{};
 const stats=v=>i?(v.replies+(v.replies===1?' public take · ':' public takes · ')+v.voices+(v.voices===1?' participating identity':' participating identities')):(v.replies+' 条公开接力 · '+v.voices+' 个参与身份');
 function tile(v){const n=el('article',null,'question '+v.lane),s=el('small',t('街坊开题','Community question')+' / '+lanes[v.lane][i]),h=el('h3');h.append(anchor(v.title,'n/'+v.id));n.append(s,h);if(validCover(v.cover))n.append(coverFigure(v.cover,v.motion,loc));if(v.story)n.append(el('p',v.story));n.append(el('span',stats(v),'tag'));return n}
 async function browse(cursor=null){const results=$('[data-questions]');if(!results)return;const f=$('[data-find]'),ticket=++searchSeq,p=new URLSearchParams();if(f?.elements.q.value.trim())p.set('q',f.elements.q.value.trim());if(f?.elements.channel.value)p.set('lane',f.elements.channel.value);if(cursor)p.set('before',cursor);if(!cursor)results.replaceChildren(el('p',t('在找大家新开的题…','Checking community questions…')));
 try{const r=await api('/api/life/circles?'+p);if(ticket!==searchSeq)return;if(!cursor)results.replaceChildren();else results.querySelector('[data-qmore]')?.remove();if(!r.items.length&&!cursor)results.append(el('p',t('没有符合条件的公开话题。不是每个角落都得硬造热闹。','No matching public questions. An empty corner is still an honest one.')));r.items.forEach(v=>results.append(tile(v)));if(r.next){const b=button(t('继续看话题','More questions'),()=>{b.disabled=true;browse(r.next)});b.dataset.qmore='';results.append(b)}}catch{if(ticket===searchSeq)results.replaceChildren(el('p',t('话题暂时取不到。','Could not check these questions.')),button(t('再试一次','Retry'),()=>browse()))}}
 async function ask(trigger){const box=$('[data-ask-box]');if(!box)return;if(showing){box.querySelector('input')?.focus();return}showing=true;const f=el('form',null,'draft');box.replaceChildren(f);f.append(el('h2',t('抛一个你真想听回答的问题','Ask something you actually want answered')),el('p',t('不用交攻略，不必先有答案。不要放广告、联系方式、具体住址或他人隐私。','No guide or answer required. Leave out ads, contact details, addresses and other people’s private information.')));
 const title=field(f,t('问题（4–54 字）','Question (4–54 characters)'),'input',54);title.placeholder=t('例：第一次露营，帐篷租还是买？','Rent or buy a tent for a first camping trip?');const story=field(f,t('为什么突然想问？（选填）','What made you ask? (optional)'),'textarea',240,false),lane=field(f,t('放到哪个角落','Choose a corner'),'select');Object.entries(lanes).forEach(([k,v])=>{const op=el('option',v[i]);op.value=k;lane.append(op)});
 const params=new URLSearchParams(location.search),chosen=params.getAll('guide').length===1&&[...guides,...prompts].find(g=>g.id!=='secondhand-phone'&&g.id===params.get('guide'));if(chosen){const apply=button(t('借用一个问法（我可以改）','Use a question starter I can edit'),()=>{if(title.value.trim()||story.value.trim()){out.textContent=t('已保留你写的内容。','Your existing text was kept.');return}title.value=chosen.starter[i];lane.value=chosen.lane||'roam';title.dispatchEvent(new Event('input',{bubbles:true}));apply.disabled=true;title.focus()});apply.dataset.guideStarter='';f.append(apply)}
 const tagPick=picker(f,loc);const art=coverPicker(f,{lang:loc,inputs:[title,story,lane],context:()=>({value:title.value+' '+story.value,lane:lane.value})});
 const check=field(f,t('同意公开这个问题。撤回后，题目及本题下的接力也不再公开。','Publish this question. Withdrawing closes the question and all its public takes.'),'input');check.type='checkbox';const cr=el('div'),out=el('output'),row=el('div',null,'actions'),sub=el('button',t('开题','Open question'));sub.disabled=true;const cancel=button(t('不发了','Cancel'),()=>{if(busy)return;gate.destroy();box.replaceChildren();showing=false;trigger.focus()});row.append(sub,cancel);f.append(cr,row,out);out.setAttribute('role','status');title.focus();
 let cap,busy=false,cfg;const attempt=crypto.randomUUID(),draft=localTextDraft(f,'question',{title,story},check);
 const gate=writeGate({form:f,action:sub,consent:check,draft:true,dispose:()=>{cap?.remove();cap=null},challenge:async live=>{const conf=await api('/api/config');if(!live())return;const c=await captcha(cr,'life_create',conf);if(!live()){c.remove();return}cfg=conf;cap=c}});
 f.onsubmit=async ev=>{ev.preventDefault();if(busy||sub.disabled)return;if(!checkDraftFields(f,[[title,54,4],[story,240,0]],loc,out))return;const token=cap.get();if(cfg.turnstile.enabled&&!token){out.textContent=t('请先完成人机验证。','Complete verification first.');return}busy=true;sub.disabled=cancel.disabled=true;try{const b={tags:tagPick.value(),...art.value(),title:title.value,story:story.value,lane:lane.value,consent:check.checked,attempt,turnstileToken:token},r=await post('/api/life/circles',b);if(!uuid(r?.id))throw denial('unknown',true);draft.published(b);gate.destroy();location.assign(urlFor('n/'+r.id,loc))}catch(e){out.textContent=e.status===400?t('服务器没有接受这个问题，未指明具体哪一项。文字已保留，没有自动重发。','The server declined this question without identifying a field. Your text was kept; nothing was retried.'):say(e);publicationLookup(out,e);busy=false;cancel.disabled=false;const state=boundaryError(e);if(state)gate.blocked(state);else{cap?.reset();sub.disabled=false}}}}
 // A shared canonical question starts with the visitor's own condition, not
 // someone else's argument or a popularity count. No authentication or write
 // is performed until the existing public composer is explicitly submitted.
 function question(v){
  const n=el('article',null,'question-room '+v.lane);n.append(el('h1',v.title));if(v.story)n.append(el('p',v.story));if(validCover(v.cover))n.append(coverFigure(v.cover,v.motion,loc));
  const gate=el('section',null,'worth-question-gate'),label=el('label',t('如果是你，会怎么选？什么条件会改变你的想法？','What would you choose? What would change your mind?')),thought=el('textarea');
  thought.rows=3;thought.maxLength=180;thought.autocomplete='off';thought.spellcheck=false;thought.dataset.questionThought='';label.append(thought);
  const hint=el('p',t('选填。只留在本页，不保存、不发布，也不会跟着分享链接。','Optional. Only on this page; never stored, published or included in a share.'));
  hint.id='question-thought-hint';thought.setAttribute('aria-describedby',hint.id);
  const turn=button(t('对照我的想法，看讨论','Compare my thought with the discussion'),()=>open(true),''),skip=button(t('看大家怎么做','See what others do'),()=>open(true));
  turn.dataset.questionReveal='';skip.dataset.questionDiscuss='';for(const b of [turn,skip]){b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','question-discussion')}
  const choices=el('div',null,'actions');const scratch=el('details',null,'private-line');scratch.dataset.questionScratch='';const sum=el('summary',t('先写下我的想法（选填）','Jot down my thought (optional)'));scratch.append(sum,label,hint,turn);choices.append(skip);gate.append(choices,scratch);n.append(gate);
  const publicActions=el('div',null,'actions');publicActions.append(button(t('发给朋友接一句','Pass it to a friend'),()=>share('n/'+v.id,v.title,v.cover)),button(t('举报','Report'),ev=>report(n,v.id,ev.currentTarget)));n.append(publicActions);
  const secs=el('section',null,'worth-discussion'),head=el('h2',t('大家是怎么想的','What people said')),own=el('p',null,'worth-question-own'),statsBox=el('p',null,'tag'),identity=el('p',t('同一身份可写不同接力；身份不是认证人数。只看自愿公开且仍可见的内容。','One identity can add different takes. These are not verified people. Only currently public takes count.')),bar=el('div',null,'actions'),res=el('div');
  secs.id='question-discussion';secs.dataset.questionDiscussion='';secs.hidden=true;head.tabIndex=-1;head.id='question-discussion-heading';secs.setAttribute('aria-labelledby',head.id);own.dataset.questionOwn='';own.hidden=true;statsBox.hidden=true;identity.hidden=true;res.setAttribute('aria-live','polite');
  const comparison=el('div');
  secs.append(head,own,statsBox,identity,bar,res,comparison);n.append(secs);
  const ticket=++roomSeq;let generation=0,opened=false;
  const live=g=>ticket===roomSeq&&generation===g&&n.isConnected;
  function unavailable(){opened=false;generation++;thought.value='';own.replaceChildren();n.replaceChildren(el('h1',t('这个话题已不可见','This question is unavailable')),anchor(t('再逛逛','Browse'), 'circles'))}
  function replyActions(q){
   bar.replaceChildren();if(!q.accepting)bar.append(el('p',t('这桌已经收题，可继续看大家的接力，或者另开一个话题。','This table is full. Browse its takes or open another question.')));
   for(const [k,names] of Object.entries(q.accepting?angles:{})){const b=button(names[i],ev=>openForm(q.topic,ev.currentTarget,{id:q.id,title:q.title,angle:k}),k==='same'?'':'soft');b.dataset.angle=k;bar.append(b)}
  }
  async function answers(cursor=null){
   const g=++generation,p=new URLSearchParams({root:v.id});if(cursor)p.set('before',cursor);
   // Never leave earlier evidence available during a fresh check or an outage.
   if(!cursor){comparison.replaceChildren();statsBox.hidden=true;identity.hidden=true;bar.replaceChildren();res.replaceChildren(el('p',t('正在核对公开接力…','Checking public takes…')))}
   try{
    const [q,r]=await Promise.all([api('/api/life/notes/'+v.id),api('/api/life/feed?'+p)]);
    if(!live(g))return;
    if(q?.id!==v.id||q.kind!=='question'||!Array.isArray(r?.items)||r.items.length>12||r.items.some(x=>x?.root!==v.id||x.kind!=='note'))throw Error('UNVERIFIED');
    statsBox.textContent=stats(q);statsBox.hidden=false;identity.hidden=false;replyActions(q);
    // The private comparison belongs after the reader has opened the discussion.
    if(!cursor&&uuid(q.id)){
     const place=el('div');
     comparison.append(place);
     void import('./choice-notes-ui.js').then(({mountNote})=>{
      if(place.isConnected&&opened)mountNote(place,{kind:'question',id:q.id},loc);
     }).catch(()=>{ /* Discussion works even without the optional note. */ });
    }
    if(!cursor)res.replaceChildren();res.querySelector('[data-more]')?.remove();
    if(!r.items.length&&!cursor)res.append(el('p',t('目前没有公开接力。这个问题还没有展示别人的做法。','There are no public takes yet. No one else’s approach is shown.')));
    r.items.forEach(x=>res.append(noteCard(x)));if(r.next){const b=button(t('更多接力','More takes'),()=>{b.disabled=true;void answers(r.next)});b.dataset.more='';res.append(b)}
   }catch(e){if(!live(g))return;if(e.status===404){unavailable();return}comparison.replaceChildren();statsBox.hidden=true;identity.hidden=true;bar.replaceChildren();res.replaceChildren(el('p',t('暂时读不到这些接力，没有展示旧内容。','Takes are unavailable. No cached evidence is shown.')),button(t('再试一次','Retry'),()=>answers()))}
  }
  function open(keep){
   if(opened)return;opened=true;const mine=keep?thought.value.trim():'';
   // This string is only a text node in the local comparison, never a draft,
   // parameter, analytics event, comment or share payload.
   own.textContent=mine?t('我原先看重：','What mattered to me: ')+mine:'';own.hidden=!mine;thought.value='';gate.hidden=true;secs.hidden=false;
   for(const b of [turn,skip])b.setAttribute('aria-expanded','true');head.focus();void answers();
  }
  recheck=()=>{if(opened&&n.isConnected)void answers()};
  return n
 }
 function init(){const f=$('[data-find]');if(f){f.onsubmit=ev=>{ev.preventDefault();browse()};d.afterComposer(()=>void browse())}document.querySelectorAll('[data-ask]').forEach(b=>{b.disabled=false;b.onclick=()=>ask(b)})}
 return {question,browse,init,angles,recheckQuestion:()=>recheck()};
}
