import {readTrio,trioPath,compareTrio,readMine,saveMine,themes,dailyTrio} from './trios.js';
import {promptFor} from './everyday-choices.js';

const host=document.getElementById('trio'),locale=document.documentElement.lang;
const language=document.querySelector('[data-choice-lang]');
const i=Number(locale==='en'),t=(zh,en)=>i?en:zh;
const el=(tag,text,style)=>{
 const item=document.createElement(tag);
 if(text!=null)item.textContent=text;
 if(style)item.className=style;
 return item;
};
function action(title,style,run){
 const b=el('button',title,style);
 b.type='button';b.onclick=run;
 return b;
}
function anchor(text,href,style){
 const a=el('a',text,style);a.href=href;return a;
}
function art(p){
 const img=el('img',null,'tr-art');
 img.width=420;img.height=320;img.alt='';
 img.src='/choice-art/'+p.id+'.svg';img.onerror=()=>{img.hidden=true};
 return img;
}
function putTitle(container,text){
 const h=el('h1',text);
 h.tabIndex=-1;
 container.append(h);
 return h;
}
function focusCard(title){
 title.focus({preventScroll:true});
 if(host.getBoundingClientRect().top<0)host.scrollIntoView({block:'start'});
}

function render(){
 host.replaceChildren();
 const invite=readTrio(new URL(location.href));
 if(!invite){
  language.hidden=true;language.removeAttribute('href');
  putTitle(host,t('邀请不完整，请朋友重发。','This invitation is incomplete. Ask for a new link.'));
  return;
 }
 const {deck,peer}=invite,id=deck.id;
 language.hidden=false;
 language.href=trioPath(id,i?'zh-CN':'en',peer);
 const stage=el('article');
 const more=el('nav',null,'tr-more');
 more.setAttribute('aria-label',t('其他题组','Other sets'));
 more.append(el('span',t('换个主题','More sets')));
 for(const other of [dailyTrio(),...themes]){
  if(other.id===id)continue;
  more.append(anchor(other.name[i],trioPath(other.id,locale)));
 }
 const test=anchor(t('想知道你是哪种搭子？测测朋友局隐藏角色 →','Discover your role in the group →'),'/life/quiz/pals?lang='+locale,'tr-quiz');
 host.append(stage,test,more);
 // Keep the in-progress picks in this view only. An old URL, language
 // switch or previous visitor's saved picks can't advance a new attempt.
 let answers='';
 function ask(focus=false){
  const index=Math.floor(answers.length/2),second=answers.length%2;
  const p=promptFor(deck.ids[index]);
  stage.className='tr-play';
  stage.dataset.step=String(answers.length+1);
  const bar=el('div',null,'tr-bar'),track=el('span',null,'tr-track');
  track.setAttribute('aria-hidden','true');
  for(let j=0;j<6;j++)track.append(el('i',null,j<answers.length?'done':j===answers.length?'now':''));
  bar.append(el('strong',deck.name[i]),track,el('span',(index+1)+' / 3'));
  const body=el('div',null,'tr-body');
  body.append(el('small',second?t('刚才选了「','You chose “')+p.options[answers.at(-1)][i]+t('」','”')
   :t('一起选三题 · 每题选两次','Three questions · two picks each')));
  const title=putTitle(body,second?t('换个条件呢？','What if this changes?'):p.title[i]);
  if(!i&&!second&&p.title[i].includes('，')){
   const split=p.title[i].indexOf('，')+1;
   title.replaceChildren(p.title[i].slice(0,split),el('br'),p.title[i].slice(split));
  }
  body.append(el('p',second?p.twist[i]:p.setup[i]));
  const choices=el('div',null,'tr-options');
  p.options.forEach((words,n)=>{
   const b=action(words[i],'tr-pick',()=>{
    if(!b.isConnected)return;
    answers+=n;
    if(answers.length===6)result();
    else ask(true);
   });
   const letter=el('span',n?'B':'A');letter.setAttribute('aria-hidden','true');
   b.prepend(letter);choices.append(b);
  });
  body.append(choices);
  const end=el('div',null,'tr-foot');
  if(answers.length){
   end.append(action(t('← 上一步','← Back'),'tr-back',()=>{answers=answers.slice(0,-1);ask(true)}));
  }
  end.append(el('span',peer?t('答完再看朋友怎么选','Your friend’s picks appear at the end')
    :t('答完可以发给朋友对答案','Invite a friend after all six picks')));
  body.append(end);
  stage.replaceChildren(bar,art(p),body);
  if(!answers.length&&readMine(id)){
   const saved=action(peer?t('用本机保存的选择对答案','Compare using my saved picks'):t('查看我上次的选择','Review my saved picks'),'tr-back tr-resume',()=>{
    const entry=readMine(id);
    if(!entry){saved.replaceWith(el('p',t('本机记录已失效。','Saved picks unavailable.')));return}
    answers=entry.picks;
    result();
   });
   body.append(saved);
  }
  if(focus)focusCard(title);
 }

 function result(){
  const picks=answers;
  const {rows,topic,same,changes}=compareTrio(id,picks,peer);
  stage.className='tr-result';stage.dataset.step='result';
  stage.replaceChildren(el('small',deck.name[i]+' · '+t('一起选三题','Three together')));
  const title=putTitle(stage,peer
   ?t('六次选择，'+same+' 次相同。',same+' out of 6 picks in common.')
   :[t('三题都没改主意。','You stuck with all three.'),t('有一题，你改了主意。','You changed your mind once.'),t('有两题，你改了主意。','You changed your mind twice.'),t('每次换条件，你都改了主意。','You changed your mind all three times.')][changes]);
  const highlight=el('div',null,'tr-talk');
  const p=topic.prompt;
  const pos=topic.matches?.indexOf(false);
  const lead=peer?(pos>=0?t('这里选得不一样 · ','Different picks · ')+p.conditions[pos][i]
     :t('你俩都选了 · ','You both picked · ')+p.options[topic.mine[1]][i])
    :t('聊聊这题 · ','Talk about · ')+p.theme[i];
  const prompt=el('div');
  prompt.append(el('small',lead),el('p',peer?p.together[i]:topic.changed?p.rethink[i]:p.tip[i]));
  highlight.append(art(p),prompt);
  const share=el('section',null,'tr-share');
  const details=el('div',null,'tr-details');
  for(const r of rows){
   const q=r.prompt;
   const table=el('table'),cap=table.createCaption();
   cap.textContent=q.theme[i];
   const header=table.createTHead().insertRow();
   for(const text of [t('条件','Condition'),t('我','Me'),...(peer?[t('朋友','Friend')]:[])]){
    const th=el('th',text);th.scope='col';header.append(th);
   }
   const body=table.createTBody();
   q.conditions.forEach((words,n)=>{
    const row=body.insertRow(),label=el('th',words[i]);label.scope='row';
    row.append(label);
    row.insertCell().textContent=q.options[r.mine[n]][i];
    if(peer){
     row.insertCell().textContent=q.options[r.peer[n]][i];
     if(!r.matches[n])row.className='tr-different';
    }
   });
   details.append(table);
  }
  const tools=el('div',null,'tr-tools'),saveInfo=el('div',null,'tr-info');
  saveInfo.setAttribute('role','status');
  const save=action('', 'tr-back',()=>{
   const current=readMine(id);
   if(current&&current.picks!==picks){
    if(!confirm(t('替换本机保存的这组三题？','Replace this set of picks on this device?')))return;
   }
   if(saveMine(id,picks)){
    save.disabled=true;save.textContent=t('已存到本机','Saved here');
    saveInfo.replaceChildren(anchor(t('到「我的」回看 →','Review in My space →'),'/?lang='+locale+'#space'));
   }else saveInfo.textContent=t('浏览器无法保存，仍可继续对答案。','Storage unavailable. You can still compare picks.');
  });
  save.disabled=readMine(id)?.picks===picks;
  save.textContent=save.disabled?t('已存到本机','Saved here'):t('本机留一份 · 30 天','Save here · 30 days');
  const reset=action(t('重新选','Start over'),'tr-back',()=>{answers='';ask(true)});
  tools.append(save,reset);
  const related=el('div',null,'tr-related');
  related.append(el('span',p.theme[i]),anchor(t('问问大家 ↗','Ask others ↗'),'/life/circles?lang='+locale+'&guide='+p.id+'#ask'),
     anchor(t('写下亲历 ↗','Tell your story ↗'),'/life/?lang='+locale+'&guide='+p.id+'#write'));
  stage.append(highlight,share,tools,saveInfo,details,related);
  shareOptions(share,deck,picks,!!peer);
  focusCard(title);
 }
 ask();
}

// Build fresh URLs, even if the recipient follows a link that contains a
// friend's choices. Only explicit actions export the six current picks.
function shareOptions(slot,deck,picks,reply){
 const feedback=el('div',null,'tr-info');
 feedback.setAttribute('role','status');
 const send=el('details'),summary=el('summary',reply?t('发回我的选择','Send picks back'):t('和朋友对答案','Compare with a friend'));
 const url=withMine=>new URL(trioPath(deck.id,locale,withMine?picks:null),location.origin).href;
 const copy=async withMine=>{
  feedback.replaceChildren();
  feedback.dataset.includesPicks=String(withMine);
  const data={title:deck.name[i]+t(' · 一起选三题',' · Three together'),url:url(withMine)};
  if(navigator.share){
   try{await navigator.share(data);return}
   catch(err){if(err?.name==='AbortError'||!slot.isConnected||(withMine&&!send.open))return}
  }
  try{
   await navigator.clipboard.writeText(data.url);
   feedback.textContent=withMine?t('已复制，只含你的六次选择。','Copied with your six picks only.'):t('已复制空白题组。','Copied without answers.');
  }catch{
   if(!slot.isConnected||(withMine&&!send.open))return;
   const input=el('input');input.readOnly=true;input.value=data.url;
   input.setAttribute('aria-label',t('手动复制链接','Copy link manually'));
   feedback.replaceChildren(input);input.focus();input.select();
  }
 };
 const qr=el('div',null,'tr-qr');
 const scan=action(t('当面扫码','Show QR'),'tr-scan',async()=>{
  if(qr.childElementCount){qr.replaceChildren();scan.setAttribute('aria-expanded','false');return}
  preview.replaceChildren();card.setAttribute('aria-expanded','false');
  scan.disabled=true;
  try{
   const {qrMatrix}=await import('./share-poster.js');
   if(!send.open||!slot.isConnected)return;
   const matrix=qrMatrix(url(true)),size=matrix.length+8;
   const canvas=el('canvas');canvas.width=canvas.height=size*6;
   const c=canvas.getContext('2d');
   c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);
   c.fillStyle='#101a14';
   matrix.forEach((row,y)=>row.forEach((bit,x)=>{if(bit)c.fillRect((x+4)*6,(y+4)*6,6,6)}));
   canvas.setAttribute('role','img');canvas.setAttribute('aria-label',t('包含我的选择的二维码','QR code with my picks'));
   qr.append(canvas);scan.setAttribute('aria-expanded','true');
   canvas.scrollIntoView({block:'nearest'});
  }catch{feedback.textContent=t('暂时画不出二维码，请用链接。','QR unavailable. Please share a link.')}
  finally{scan.disabled=false}
 });
 scan.setAttribute('aria-expanded','false');
 const preview=el('div',null,'tr-preview');
 const card=action(t('存邀请图','Make card'),'tr-card',async()=>{
  if(preview.childElementCount){preview.replaceChildren();card.setAttribute('aria-expanded','false');return}
  qr.replaceChildren();scan.setAttribute('aria-expanded','false');
  card.disabled=true;
  try{
   const {trioCard}=await import('./trio-card.js');
   const png=await trioCard(deck.id,locale,picks);
   if(!slot.isConnected||!send.open||qr.childElementCount)return;
   const source=URL.createObjectURL(png);
   const image=el('img');
   image.alt=t('三题邀请图，二维码含我的六次选择','Invitation card with my picks in the QR code');
   image.src=source;
   const download=anchor(t('下载邀请图','Save PNG'),source);
   download.download='Worther-'+deck.id+'.png';
   preview.append(image,el('small',t('长按或下载保存，图中二维码含你的选择。','Hold to save. The QR includes your picks.')),download);
   const release=new MutationObserver(()=>{
    if(!image.isConnected){URL.revokeObjectURL(source);release.disconnect()}
   });
   release.observe(document.body,{childList:true,subtree:true});
   card.setAttribute('aria-expanded','true');
   download.focus({preventScroll:true});
   preview.scrollIntoView({block:'nearest'});
  }catch{feedback.textContent=t('生成失败，请用链接邀请。','Image unavailable. Try a link.')}
  finally{card.disabled=false}
 });
 card.setAttribute('aria-expanded','false');
 const actions=el('div',null,'tr-actions');
 actions.append(action(t('发链接','Share link'),'tr-send',()=>copy(true)),scan,card);
 const how=reply?t('把你的选择发回去，朋友也能看对比。','Send your picks back so your friend can compare too.')
  :t('请朋友答完发回来。本机留一份，收到回复就不用重选。','Ask your friend to send their picks back. Save yours here to compare without replaying.');
 const notice=t('链接和二维码含你的六次选择，收到的人可查看或转发。','Anyone with the link or QR can read or forward your six picks.');
 send.append(summary,el('p',how+' '+notice),actions,qr,preview);
 send.ontoggle=()=>{
  if(!send.open){
   qr.replaceChildren();preview.replaceChildren();
   if(feedback.dataset.includesPicks==='true')feedback.replaceChildren();
   scan.setAttribute('aria-expanded','false');card.setAttribute('aria-expanded','false');
  }
 };
 const blank=action(t('只发题目','Share blank set'),'tr-blank',()=>{send.open=false;copy(false)});
 slot.append(send,blank,feedback);
}

window.addEventListener('hashchange',render);
render();
