import {fieldUrl} from './field-subjects.js';
import {prompts, dailyPrompt, choicePath} from './everyday-choices.js';

const node=(tag,cls,text)=>{
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text!=null)el.textContent=text;
 return el;
};
const button=(cls,text,fn)=>{
 const el=node('button',cls,text);
 el.type='button';
 el.onclick=fn;
 return el;
};
const link=(text,href)=>{
 const el=node('a',null,text);
 el.href=href;
 return el;
};
const symbols={
 skip:'M21 6v5h-5 M20 11a8.3 8.3 0 1 0-1.8 7.2',
 share:'M12 15V3m-5 5 5-5 5 5M5 11H3v10h18V11h-2',
 picture:'M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5M16 8h.1'
};
function icon(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const p=document.createElementNS(svg.namespaceURI,'path');
 svg.setAttribute('viewBox','0 0 24 24');
 svg.setAttribute('aria-hidden','true');
 p.setAttribute('d',symbols[name]);svg.append(p);return svg;
}
export function choiceRound(loc,invitation=null,onChange=null){
 const i=Number(loc==='en'),t=(a,b)=>i?b:a;
 const box=node('section','worth-queue');
 box.dataset.queueChoice='';
 let current=invitation?.prompt||dailyPrompt(),peer=invitation?.peer;
 let ticket=0;
 const scene=node('div','wq-scene'),panel=node('div','wq-panel');
 const tag=node('span','wq-issue'),count=node('span','wq-count');
 const next=button('wq-quiet wq-skip',t('换一题','Next'),()=>{
  current=prompts[(prompts.indexOf(current)+1)%prompts.length];
  peer=null;
  if(onChange)onChange(current);
  else if(invitation)history.replaceState(history.state,'','/?lang='+loc+'&choice='+current.id+'#home');
  render(undefined,undefined,true);
 });
 next.prepend(icon('skip'));
 const toolbar=node('div','wq-top');
 toolbar.append(tag,count,next);
 const art=node('img','wq-art');art.alt='';if(!invitation&&!onChange){art.loading='lazy';art.decoding='async';art.fetchPriority='low'}art.width=420;art.height=320;
 art.onerror=()=>{art.hidden=true};
 const msg=node('div','wq-message');msg.setAttribute('role','status');
 const footer=node('div','wq-bottom');
 scene.append(toolbar,art,panel);
 box.append(scene,footer);
 const focusTitle=h=>{
  h.tabIndex=-1;h.focus({preventScroll:true});
  const rect=box.getBoundingClientRect();
  if(rect.top<0||rect.top>innerHeight*.45)box.scrollIntoView({block:'start'});
 };
 function render(first,last,focus=false){
  const turn=++ticket,subject=current,received=peer;
  const complete=last!==undefined,initial=first===undefined;
  const answers=[first,last],words=n=>subject.options[n][i];
  const numbers=prompts.indexOf(subject)+1;
  box.dataset.step=initial?'before':complete?'compare':'after';
  box.dataset.prompt=subject.id;
  // Subject colour lives in the illustration, never in the controls or page canvas.
  const src='/choice-art/'+subject.id+'.svg';
  if(art.getAttribute('src')!==src){art.hidden=false;art.src=src}
  tag.textContent=received?(complete?t('你和朋友','You and a friend')+' / '+subject.theme[i]:t('朋友邀你选 · 选完揭晓','Pick first, then compare'))
   :t('换个条件','What if')+' / '+subject.theme[i];
  count.textContent=String(numbers).padStart(2,'0')+' / '+String(prompts.length).padStart(2,'0');
  panel.replaceChildren();footer.replaceChildren();msg.replaceChildren();
  const title=node(onChange?'h1':'h2','wq-title',initial?subject.title[i]:!complete?t('如果换个条件呢？','What if this changed?')
   :received?t(['两次都不一样','有一次选得一样','两次都选到一起了'][Number(received[0]===first)+Number(received[1]===last)],
    ['Different both times','One match out of two','You agreed both times'][Number(received[0]===first)+Number(received[1]===last)])
   :first===last?t('你没改主意。','Same choice, twice.'):t('这一次，你改了主意。','You changed your mind.'));
  if(initial&&!i&&subject.title[i].includes('，')){
   const split=subject.title[i].indexOf('，')+1;
   title.replaceChildren(node('span','wq-line',subject.title[i].slice(0,split)),node('span','wq-line',subject.title[i].slice(split)));
  }
  const reflection=received?subject.together:first===last?subject.tip:subject.rethink;
  const body=node('p','wq-copy',initial?subject.setup[i]:complete?reflection[i]:subject.twist[i]);
  const controls=node('div','wq-actions');
  if(!initial&&!complete)panel.append(node('span','wq-previous',t('刚才你选了「','First choice · ')+words(first)+t('」','')));
  panel.append(title);
  if(complete){
   const table=node('table','wq-table');
   table.setAttribute('aria-label',subject.title[i]);
   const tr=table.createTHead().insertRow();
   for(const h of [t('条件','Situation'),t('你','You'),...(received?[t('朋友','Friend')]:[])]){
    const th=node('th',null,h);th.scope='col';tr.append(th);
   }
   const data=table.createTBody();
   answers.forEach((value,index)=>{
    const row=data.insertRow();
    const label=node('th',null,subject.conditions[index][i]);label.scope='row';row.append(label);
    row.insertCell().textContent=words(value);
    if(received)row.insertCell().textContent=words(received[index]);
   });
   panel.append(table);
  }
  panel.append(body,controls);
  const canUse=()=>box.isConnected&&turn===ticket;
  async function send(withAnswers){
   msg.replaceChildren();
   const url=new URL(choicePath(subject.id,loc,withAnswers?answers:null),location.origin).href;
   if(navigator.share)try{
    await navigator.share({title:subject.title[i],url});
    return;
   }catch(e){if(e.name==='AbortError'||!canUse())return}
   try{
    await navigator.clipboard.writeText(url);
    if(canUse())msg.textContent=withAnswers?t('已复制对答案链接，含你本题的两次选择。','Copied a link with your two picks.'):t('已复制原题，不带答案。','Question copied without answers.');
   }catch{
    if(!canUse())return;
    const input=node('input');input.readOnly=true;input.value=url;
    input.setAttribute('aria-label',t('手动复制链接','Copy link manually'));
    msg.replaceChildren(node('span',null,t('请手动复制','Copy this link')),input);input.focus();input.select();
   }
  }
  if(!complete){
   subject.options.forEach((value,n)=>{
    const pick=button('wq-option',value[i],()=>initial?render(n,undefined,true):render(first,n,true));
    const letter=node('span','wq-key',n?'B':'A');letter.setAttribute('aria-hidden','true');
    pick.prepend(letter);controls.append(pick);
   });
  }else{
   const neutral=button('wq-option wq-send',t('发原题','Share question'),()=>send(false));
   neutral.prepend(icon('share'));
   const agree=node('div','wq-consent');agree.hidden=true;
   const compare=button('wq-pair',t('和朋友对答案','Compare picks'),()=>{
    agree.hidden=!agree.hidden;
    compare.setAttribute('aria-expanded',String(!agree.hidden));
    if(!agree.hidden)agree.scrollIntoView({block:'nearest'});
   });
   compare.setAttribute('aria-expanded','false');
   agree.append(node('strong',null,words(first)+'  →  '+words(last)),
    node('div',null,t('链接带上你这两次选择。朋友答完再揭晓，链接内容可查看、可转发。','The link includes your two picks. They appear after play. Anyone can read or forward the link.')),
    button('wq-confirm',t('带上我的选择分享','Include my picks and share'),()=>send(true)));
   controls.append(neutral,compare);
   panel.append(agree);
  }
  const under=node('div','wq-under');
  under.append(node('span',null,t('情境题 · 不计票','Scenario · no votes')));
  if(complete)under.append(button('wq-quiet',t('重选','Restart'),()=>render(undefined,undefined,true)));
  if(!complete){
   const quick=button('wq-quiet wq-send',t('发原题','Share'),()=>send(false));
   quick.prepend(icon('share'));under.append(quick);
  }
  const print=button('wq-quiet wq-print',t('存题图','Save card'),async()=>{
   print.disabled=true;msg.textContent=t('正在画题卡…','Drawing card…');
   try{
    const {postcard}=await import('./choice-postcard.js');
    const blob=await postcard(subject.id,loc,location.origin);
    if(!canUse())return;
    const href=URL.createObjectURL(blob);
    const download=link(t('下载原题图','Save PNG'),href);
    download.download='Worther-'+subject.id+'.png';
    const picture=node('img');picture.src=href;picture.alt=subject.title[i];
    const preview=node('div','wq-preview');
    const close=button('wq-quiet',t('收起','Close'),()=>{msg.replaceChildren();print.focus()});
    const help=node('small',null,t('长按图片或下载保存。扫码只打开原题。','Hold the image or save it. The QR opens just the question.'));
    preview.append(picture,help);
    // Prepare the file in advance. The native sheet must open directly from
    // a user gesture, and cancellation must not trigger another share method.
    let primary=download;
    if(navigator.share&&navigator.canShare&&typeof File==='function'){
     const files=[new File([blob],download.download,{type:'image/png'})];
     let supported=false;
     try{supported=navigator.canShare({files})}catch{/* Keep long press and download. */}
     if(supported){
      const shareImage=button('wq-confirm wq-share-image',t('直接发题图','Share image'),async()=>{
       shareImage.disabled=true;
       try{await navigator.share({files})}
       catch(e){
        if(e.name!=='AbortError'&&canUse())help.textContent=t('发图暂不可用，请长按或下载保存。','Image sharing unavailable. Hold the image or save it.');
       }finally{shareImage.disabled=false}
      });
      preview.append(shareImage);
      primary=shareImage;
     }
    }
    preview.append(download,close);
    msg.replaceChildren(preview);primary.focus({preventScroll:true});
    preview.scrollIntoView({block:'nearest'});
    const dispose=()=>URL.revokeObjectURL(href);
    const observer=new MutationObserver(()=>{if(!preview.isConnected){dispose();observer.disconnect()}});
    observer.observe(document.body,{childList:true,subtree:true});
   }catch{
    if(canUse())msg.replaceChildren(node('span',null,t('题卡暂时不可用。','Card unavailable.')),button('wq-quiet',t('分享原题链接','Share question link'),()=>send(false)));
   }finally{print.disabled=false}
  });
  print.prepend(icon('picture'));
  under.append(print);panel.append(under,msg);
  if(complete){
   footer.append(node('span',null,t('你也遇到过？','Been there?')),
    link(t('看看同题亲历','Read firsthand accounts'),fieldUrl(subject.id,loc)),
    link(t('写下亲历','Write a note'),'/life/?lang='+loc+'&guide='+subject.id+'#write'),
    link(t('问问大家','Ask others'),'/life/circles?lang='+loc+'&guide='+subject.id+'#ask'));
  }
  if(focus)focusTitle(title);
 }
 render();
 return box;
}
