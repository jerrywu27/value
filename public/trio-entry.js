import {sets,trioPath,dailyTrio,readMine,removeMine} from './trios.js';
import {promptFor} from './everyday-choices.js';

const text=(tag,label)=>{
 const e=document.createElement(tag);
 e.textContent=label;
 return e;
};
export function trioEntry(loc){
 const deck=dailyTrio(),en=loc==='en';
 const a=document.createElement('a'),pictures=document.createElement('span');
 a.href=trioPath(deck.id,loc);a.className='tr-entry';
 for(const id of deck.ids){
  const image=document.createElement('img');
  image.alt='';image.width=64;image.height=50;
  image.loading='lazy';image.decoding='async';image.fetchPriority='low';image.src='/choice-art/'+id+'.svg';
  pictures.append(image);
 }
 const copy=document.createElement('span');
 copy.append(text('strong',en?'Three together':'一起选三题'),
   text('small',en?'Where would you two disagree?':'猜猜，哪题你俩会选得不一样？'));
 const arrow=text('span','→');arrow.setAttribute('aria-hidden','true');
 a.append(pictures,copy,arrow);
 return a;
}

export function savedTrios(before,loc){
 const i=Number(loc==='en'),t=(zh,en)=>i?en:zh;
 const shelf=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('div');
 shelf.className='tr-saved';
 shelf.append(summary,list);
 function refresh(){
  const saved=sets.map(deck=>({deck,record:readMine(deck.id)}))
    .filter(r=>r.record).sort((a,b)=>b.record.saved-a.record.saved);
  if(!saved.length){shelf.remove();return}
  summary.textContent=t('一起选三题 · 本机保存 ','Three together · Saved here · ')+saved.length;
  list.replaceChildren();
  if(!shelf.open)return;
  list.append(text('p',t('只保留自己的选择，30 天后过期。','Only your own picks. Expires after 30 days.')));
  for(const {deck,record} of saved){
   const item=document.createElement('details');
   item.append(text('summary',deck.name[i]));
   for(const [n,id] of deck.ids.entries()){
    const q=promptFor(id),line=document.createElement('p');
    line.append(text('strong',q.theme[i]),text('span',q.options[record.picks[n*2]][i]+' → '+q.options[record.picks[n*2+1]][i]));
    item.append(line);
   }
   const a=text('a',t('打开题组 ↗','Open set ↗'));a.href=trioPath(deck.id,loc);
   const remove=text('button',t('移除','Remove'));remove.type='button';remove.className='secondary';
   remove.onclick=()=>{
    if(!confirm(t('移除本机保存的这组三题？','Remove this set from this device?')))return;
    if(!removeMine(deck.id)){remove.textContent=t('移除失败，请重试','Could not remove. Retry');return}
    refresh();
    (shelf.isConnected?summary:before.querySelector('summary'))?.focus();
   };
   item.append(a,remove);list.append(item);
  }
 }
 before.before(shelf);
 shelf.ontoggle=refresh;
 refresh();
}
