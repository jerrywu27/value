import {savedRole,storeRole} from './role-score.js';
import {editions,rolePath,artPath} from './role-index.js';
import {stories} from './role-scenes.js';

// Private role names and images are mounted only when their owner opens the shelf.
export function roleShelf(before,loc){
 const i=Number(loc==='en'),t=(zh,en)=>i?en:zh;
 const shelf=document.createElement('details'),head=document.createElement('summary');
 shelf.className='quiz-saved';
 function refresh(){
  const entries=editions.map(q=>[q,savedRole(q.id)]).filter(([,role])=>role);
  if(!entries.length){shelf.remove();return}
  head.textContent=t('我的测评角色卡 · ','My quiz cards · ')+entries.length;
  shelf.replaceChildren(head);
  if(!shelf.open)return;
  const note=document.createElement('p');
  note.textContent=t('仅本机，30 天后过期。不保存逐题答案。','Saved here for 30 days. Individual choices are never saved.');
  shelf.append(note);
  for(const [q,role] of entries){
   const row=document.createElement('div'),a=document.createElement('a'),img=document.createElement('img'),del=document.createElement('button');
   img.src=artPath(role);img.alt='';img.width=62;img.height=53;
   a.href=rolePath(q.id,loc);
   a.append(img,stories[q.id].roles[q.roles.indexOf(role)].name[i]+' ↗');
   del.type='button';del.className='secondary';del.textContent=t('移除','Remove');
   del.onclick=()=>{
    if(!confirm(t('移除这张本机角色卡？','Remove this local role card?')))return;
    if(savedRole(q.id)===role&&!storeRole(q.id,null)){del.textContent=t('移除失败','Could not remove');return}
    refresh();
    (shelf.isConnected?head:before.querySelector('summary'))?.focus();
   };
   row.append(a,del);shelf.append(row);
  }
 }
 shelf.ontoggle=refresh;
 before.before(shelf);refresh();
}
