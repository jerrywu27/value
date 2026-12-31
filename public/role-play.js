import {parseRole,rolePath,artPath,editions} from './role-index.js';
import {score,pairing,savedRole,storeRole} from './role-score.js';
import {stories} from './role-scenes.js';
import {pocketPanel} from './role-pocket-ui.js';

const host=document.querySelector('#role');
let loc=document.documentElement.lang,i=Number(loc==='en');
const t=(zh,en)=>i?en:zh;
function el(tag,text,cls){
 const item=document.createElement(tag);
 if(text!=null)item.textContent=text;
 if(cls)item.className=cls;
 return item;
}
function button(label,cls,click){
 const b=el('button',label,cls);
 b.type='button';b.onclick=click;
 return b;
}
function link(label,href,cls){
 const a=el('a',label,cls);
 a.href=href;return a;
}
function image(id){
 const img=el('img');
 img.alt='';img.src=artPath(id);img.width=340;img.height=290;
 return img;
}
function show(card,focus=true){
 host.replaceChildren(card);
 const heading=card.querySelector('h1');
 heading.tabIndex=-1;
 if(focus){
  heading.focus({preventScroll:true});
  if(host.getBoundingClientRect().top<0)host.scrollIntoView({block:'start'});
 }
}
function render(keep=null){
 const language=document.querySelector('[data-switch-lang]');
 const page=parseRole(new URL(location.href));
 if(!page){
  language.hidden=true;
  language.removeAttribute('href');
  const error=el('article');
  error.append(el('h1',t('邀请不完整','Incomplete invitation')),el('p',t('请朋友重发链接，或从首页重新选一套。','Ask for a new link or start a quiz from home.')));
  show(error);return;
 }
 const {q,peer}=page,story=stories[q.id];
 language.hidden=false;
 language.href=rolePath(q.id,i?'zh-CN':'en',peer);
 // Keep answers in this attempt only. A new invitation always starts clean.
 const answers=keep?.answers||[],draft=keep?.draft||{};
 let savedOnly=keep?.savedOnly||null;
 // Translate the open card without putting answers, a limit or a draft into a URL,
 // storage, history.state, a cookie or an API call. New tabs and reloads start clean.
 language.onclick=e=>{
  if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const template=document.getElementById('role-alt-mast'),old=language.closest('header');
  const replacement=template?.content.querySelector('header');
  if(!replacement||!old)return;
  e.preventDefault();
  const lang=i?'zh-CN':'en';
  history.replaceState(null,'',rolePath(q.id,lang,peer));
  old.replaceWith(replacement);template.content.replaceChildren(old);
  document.documentElement.lang=loc=lang;i=Number(lang==='en');
  document.title=q.title[i]+' · Worther';
  for(const [sel,value] of [['[name="description"]',q.hook[i]],['[property="og:title"]',q.title[i]],['[property="og:description"]',q.hook[i]],['[property="og:url"]',new URL(rolePath(q.id,loc),location.origin).href]])
   document.querySelector('meta'+sel).content=value;
  const home=document.querySelector('.role-home');home.href='/?lang='+loc+'#home';home.textContent=t('← 回到 Worther 首页','← Back to Worther');
  render({answers,draft,savedOnly});host.querySelector('h1')?.focus({preventScroll:true});
 };
 function ask(focus=true){
  const next=score(q.id,answers);
  if(next.winner!==undefined){result(next);return}
  const n=answers.length,extra=n===6,card=el('article',null,'quiz-scene');
  const top=el('div',null,'quiz-top');
  top.append(el('strong',q.label[i]),el('span',extra?t('平分加赛','Tie-break'):(n+1)+' / 6'));
  const bar=el('div',null,'quiz-progress');
  bar.setAttribute('aria-hidden','true');
  for(let k=0;k<6;k++)bar.append(el('i',null,k<n?'done':k===n?'current':''));
  card.append(top,bar);
  if(peer&&n===0)card.append(el('p',t('朋友已测完。答完揭晓你们的双人组合。','Your friend finished. Find your pairing after the quiz.'),'quiz-invite'));
  const beat=el('div',null,'quiz-beat');
  beat.append(image(q.id==='pals'?'cake':'clock'),el('strong',next.scene.beat[i]));
  card.append(beat,el('h1',next.scene.question[i]));
  const options=el('div',null,'quiz-options');
  for(const [k,key] of next.choices.entries()){
   const pick=button(next.scene.actions[key][i],'quiz-answer',()=>{
    if(!pick.isConnected)return;
    answers.push(key);
    ask();
   });
   const letter=el('span','ABCD'[k]);letter.setAttribute('aria-hidden','true');
   pick.prepend(letter);
   options.append(pick);
  }
  const foot=el('div',null,'quiz-foot');
  if(n)foot.append(button(t('← 上一题','← Back'),'quiz-link',()=>{answers.pop();ask()}));
  foot.append(el('small',extra?t('两种以上风格并列，由你决定。','You have a tie. You decide.'):t('凭第一反应选，答完领角色卡','Go with your instinct. Get a role card at the end.')));
  card.append(options,foot);
  if(!n&&savedRole(q.id)){
   const saved=button(peer?t('用上次的角色看组合','Use my saved role'):t('回看本机角色卡','View saved role'),'quiz-link',()=>{
    const mine=savedRole(q.id);
    if(!mine){saved.replaceWith(el('p',t('本机记录已失效','Saved role unavailable')));return}
    savedOnly=mine;result({winner:q.roles.indexOf(mine)});
   });
   card.append(saved);
  }
  show(card,focus);
 }

 function result({winner,counts,evidence,runoff,blend,other}){
  const me=q.roles[winner],role=story.roles[winner];
  const card=el('article',null,'quiz-result');
  const cover=el('section',null,'quiz-cover');
  cover.dataset.edition=q.id;
  const copy=el('div');
  copy.append(el('small',t('这次的','This time · ')+q.label[i]),el('h1',role.name[i]),el('p',role.line[i]));
  cover.append(copy,image(me));card.append(cover);
  if(peer){
   const other=story.roles[q.roles.indexOf(peer)],pair=pairing(q.id,me,peer);
   const combo=el('section',null,'quiz-duo'),text=el('div');
   text.append(el('small',role.name[i]+' × '+other.name[i]),el('h2',pair.name[i]),el('p',pair.advice[i]));
   combo.append(image(peer),text);card.append(combo);
  }
  const first=el('section',null,'quiz-first-proof');
  const main=el('div',null,'quiz-report');
  main.append(el('p',(blend||role.gift)[i],'quiz-gift'));
  if(counts){
   const why=el('section',null,'quiz-why');
   why.append(el('h2',t('再看一眼你的选择','A closer look at your picks')));
   const labels=counts.flatMap((v,k)=>v===counts[winner]?[story.roles[k].signal[i]]:[]);
   const context=runoff?t('「'+labels.join('」「')+'」各占 '+counts[winner]+' 题。加赛时，你选了「'+story.tie.actions[winner][i]+'」。',
    labels.join(' / ')+' tied at '+counts[winner]+' each. Your deciding vote was “'+story.tie.actions[winner][i]+'”.'):
    t('六题里，你有 '+counts[winner]+' 次选择「'+role.signal[i]+'」。',counts[winner]+' of your six choices favoured “'+role.signal[i]+'”.');
   first.append(el('h2',t('角色从哪来','Why this card?')),el('p',context));
   for(const scene of [evidence[0],evidence.at(-1)]) {
    const row=el('div',null,'quiz-evidence');
    row.append(el('small',scene.beat[i]),el('span',scene.actions[winner][i]));
    (scene===evidence[0]?first:why).append(row);
   }
   if(other){
    const signal=story.roles[other.key].signal[i];
    const detail=el('div',null,'quiz-evidence quiz-other');
    const label=blend?t('另一面 · ','Also · '):t('唯一的例外 · ','One exception · ');
    detail.append(el('small',label+signal),el('span',other.scene.actions[other.key][i]));
    why.append(detail);
   }
   const breakdown=el('details',null,'quiz-counts');
   breakdown.append(el('summary',t('看全部选择和计分方式','See all choices and scoring')));
   breakdown.append(el('p',t('每题给一种倾向加一票。最高票并列时，单独加选一次，不计入原来的六票。','Each scene gives one vote to one style. A tie-break picks among the leaders without changing the six votes.')));
   counts.forEach((v,k)=>{
    const row=el('div');
    row.append(el('span',story.roles[k].signal[i]),el('b',v+' / 6'));
    breakdown.append(row);
   });
   const list=el('ol');
   answers.slice(0,6).forEach((key,k)=>{
    const entry=el('li',story.scenes[k].actions[key][i]);
    entry.append(el('small',' · '+story.roles[key].signal[i]));
    list.append(entry);
   });
   breakdown.append(list);why.append(breakdown);main.append(why);
  }else first.append(el('small',t('这是你在本机留下的角色。没有保存逐题答案，不补写理由。','This is your saved role. Your individual answers weren’t saved, so no score is shown.')));
  const tip=el('aside');
  tip.append(el('strong',t('给你的小提醒','Worth a try')),el('p',role.edge[i]));
  main.append(tip);
  const privacy=el('small',t('趣味测评，只反映这次选择。','For fun. A snapshot of these choices only.'),'quiz-note');
  const actions=el('section',null,'quiz-share');
  const stash=el('div',null,'quiz-stash');
  const saved=el('span');saved.setAttribute('role','status');
  const save=button('','quiz-link',()=>{
   const other=savedRole(q.id);
   if(other&&other!==me&&!confirm(t('替换本机上次的角色？','Replace your saved role?')))return;
   const remove=other===me;
   if(remove&&!confirm(t('移除本机角色卡？','Remove saved role?')))return;
   const ok=storeRole(q.id,remove?null:me);
   saved.textContent=ok?(remove?t('已移除','Removed'):t('只保存角色，可在「我的」回看','Role saved in My space')):t('本机无法保存，仍可分享','Storage unavailable. You can still share.');
   sync();
  });
  function sync(){save.textContent=savedRole(q.id)===me?t('移除本机角色卡','Remove saved role'):t('本机留卡 30 天','Save role for 30 days')}
  sync();
  stash.append(save,button(t('重新测','Retake'),'quiz-link',()=>{answers.length=0;savedOnly=null;delete draft.scene;delete draft.value;ask()}),saved);
  const alt=editions.find(d=>d.id!==q.id);
  card.append(first,pocketPanel(q.id,me,loc,draft),actions,main,stash,privacy,link(t('接着测 · ','Up next · ')+alt.title[i]+' →',rolePath(alt.id,loc),'quiz-next'));
  shares(actions,q,me,role,!!peer);
  show(card);
 }
 if(savedOnly&&savedRole(q.id)===savedOnly)result({winner:q.roles.indexOf(savedOnly)});
 else{savedOnly=null;ask(false)}
}

function shares(node,q,me,role,reply){
 const status=el('div',null,'quiz-status');
 status.setAttribute('role','status');
 const preview=el('div',null,'quiz-preview');
 const toggle=button(t('生成角色卡','Make card'),'quiz-image',async()=>{
  if(preview.childElementCount){preview.replaceChildren();toggle.setAttribute('aria-expanded','false');return}
  toggle.disabled=true;
  status.replaceChildren();
  try{
   const {roleCard}=await import('./role-card.js');
   const blob=await roleCard(q.id,loc,me);
   if(!node.isConnected)return;
   const src=URL.createObjectURL(blob);
   const img=el('img');img.src=src;img.alt=role.name[i]+t(' · 角色卡',' · Role card');
   const download=link(t('下载图片','Download PNG'),src);
   download.download='Worther-'+me+'.png';
   preview.append(img,el('small',t('长按或下载。二维码只带你的角色。','Hold to save. The QR carries only your role.')),download);
   const release=new MutationObserver(()=>{if(!img.isConnected){URL.revokeObjectURL(src);release.disconnect()}});
   release.observe(document.body,{childList:true,subtree:true});
   toggle.setAttribute('aria-expanded','true');
   preview.scrollIntoView({block:'nearest'});
  }catch{status.textContent=t('无法生成图片，可以分享链接。','Card unavailable. Try sharing a link.')}
  finally{toggle.disabled=false}
 });
 toggle.setAttribute('aria-expanded','false');
 async function send(include){
  status.replaceChildren();
  const url=new URL(rolePath(q.id,loc,include?me:null),location.origin).href;
  if(navigator.share){
   try{await navigator.share({title:q.title[i],url});return}
   catch(e){if(e?.name==='AbortError'||!node.isConnected)return}
  }
  try{
   await navigator.clipboard.writeText(url);
   status.textContent=include?t('已复制角色邀请链接','Role invitation copied'):t('已复制空白测评链接','Blank quiz copied');
  }catch{
   if(!node.isConnected)return;
   const field=el('input');field.type='text';field.readOnly=true;field.value=url;
   field.setAttribute('aria-label',t('手动复制链接','Copy link manually'));
   status.replaceChildren(field);field.focus();field.select();
  }
 }
 const buttons=el('div',null,'quiz-buttons');
 buttons.append(button(reply?t('把角色发回去','Send role back'):t('邀朋友测组合','Find our pairing'),'quiz-send',()=>send(true)),toggle);
 node.append(buttons,el('small',t('邀请链接和图片会公开你的角色，不含逐题答案。','Links and cards share your role, never individual picks.')),
  button(t('只发空白测评','Share blank quiz'),'quiz-link quiz-blank',()=>send(false)),status,preview);
}

window.addEventListener('hashchange',()=>render());
render();
