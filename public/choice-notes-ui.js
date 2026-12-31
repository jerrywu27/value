import {changeNote,clearNotes,comparison,destination,readNotes,noteKey,guideById,
 options,intentionOptions,results,factors,kinds,sameSource} from './choice-notes.js';
import {tagUrl} from './choice-tags.js';

const element=(tag,text,cls)=>{
 const n=document.createElement(tag);
 if(text!=null)n.textContent=text;
 if(cls)n.className=cls;
 return n;
};
const button=(text,run,cls='cn-action')=>{
 const b=element('button',text,cls);
 b.type='button';
 b.onclick=run;
 return b;
};
const link=(label,href)=>{
 const a=element('a',label,'cn-link');
 a.href=href;
 return a;
};
const lingua=loc=>({loc,i:Number(loc==='en'),t:(z,e)=>loc==='en'?e:z});
const title=(r,i)=>r.kind==='guide'?guideById.get(r.id).short[i]:kinds[r.kind][i];
const label=(r,i)=>options(r)[r.focus][i];
const view=(target)=>{target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'})};
const notices=new EventTarget();

function skin(){
 if(document.querySelector('link[data-note-skin]'))return;
 const css=element('link');
 css.dataset.noteSkin='';
 css.rel='stylesheet';
 css.href='/choice-notes.css';
 document.head.append(css);
}
function promptSet(parent,heading,choices,key,i,selected){
 const field=element('fieldset');
 field.dataset.noteField=key;
 field.append(element('legend',heading));
 const group=element('div',null,'cn-chips');
 const buttons=[];
 for(const [value,words] of Object.entries(choices)){
  const b=button(words[i],()=>select(value),'cn-chip');
  b.dataset.pick=value;
  buttons.push(b);
  group.append(b);
 }
 function select(value){
  selected=value;
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.pick===selected));
 }
 select(selected);
 field.append(group);
 parent.append(field);
 return {value:()=>selected,first:()=>buttons[0]};
}
function snapshot(box,row,{i,t}){
 const timeline=element('div',null,'cn-timeline');
 for(const [name,text] of [[t('当时最在意','Priority'),label(row,i)],[t('原本','At first'),intentionOptions(row)[row.before][i]],
  [t('后来','Later'),row.after?results[row.after][i]:t('还没回看','Still open')]]){
  const cell=element('div');
  cell.append(element('small',name),element('strong',text));
  timeline.append(cell);
 }
 box.append(timeline);
 const sentence=element('p',comparison(row,i),'cn-verdict');
 if(row.why)sentence.append(' '+t('决定因素 · ','What mattered · ')+factors[row.why][i]);
 box.append(sentence);
}
function nextStep(box,row,{i,t,loc},guideRows){
 const actions=element('div',null,'cn-links');
 const onOriginal=!!box.closest('[data-detail]');
 if(guideRows){
  const n=Object.keys(options(row)).indexOf(row.focus);
  const target=guideRows[n];
  actions.append(button(t('回看这一项怎么查 ↑','Revisit this check ↑'),()=>{
   target.open=true;
   view(target.querySelector('summary'));
  },'cn-link'));
 }else if(!onOriginal){
  actions.append(link(row.kind==='guide'?t('再看核对单 →','Review checklist →'):t('打开原帖核对 →','Check original →'),destination(row,loc)));
 }
 if(row.after&&row.after!=='passed'){
  if(row.kind==='guide'&&row.id!=='secondhand-phone'){
   actions.append(link(t('写下这次亲历 →','Write a field note →'),'/life/?lang='+loc+'&guide='+row.id+'#write'));
  }else if(row.kind==='guide'){
   actions.append(link(t('看看别人的二手选择 →','More secondhand choices →'),tagUrl('secondhand',loc)));
  }else if(row.kind==='note'&&!onOriginal){
   actions.firstChild.textContent=t('回到原帖，写我的版本 →','Add my version on the original →');
  }
  if(!onOriginal&&(row.kind==='price'||row.kind==='question')){
   actions.firstChild.textContent=t('回原帖说说为什么 →','Revisit the discussion →');
   if(row.kind==='price')actions.firstChild.href='/?lang='+loc+'#item='+row.id;
  }
  box.append(element('p',row.why==='other'
   ?t('哪件意料之外的事改变了你的选择？给下一个人留一句提醒吧。','Which unexpected detail made the difference? What should someone else know?')
   :t('如果朋友也在犹豫，你会提醒他先确认哪件事？','What would you tell a friend to check first?'),'cn-prompt'));
 }
 if(actions.childNodes.length)box.append(actions);
}
function editPanel(box,source,row,lang,changed,{guideRows,focus}={}){
 const {i,t}=lang;
 const status=element('div',null,'cn-status');
 status.setAttribute('role','status');
 const editing=element('div');
 const reload=()=>changed();
 function write(edit){
  const code=changeNote(source,row,edit);
  if(code==='ok'){
   changed(edit===null?'deleted':'saved');
   return;
  }
  if(code==='changed'){
   status.replaceChildren(t('这张签在别处改过或已到期。','This note changed or expired. '),button(t('重新查看','Refresh'),reload,'cn-link'));
  }else if(code==='full'){
   status.textContent=t('已存满 12 张。请先在首页「我的对照签」移除一张。','12 notes saved. Remove one from My choice notes on Home first.');
  }else status.textContent=t('此浏览器未能保存更改。你仍可看依据。','This browser couldn’t save the change. You can still read the evidence.');
 }
 function form(){
  editing.replaceChildren();
  const a=row
   ?promptSet(editing,t('你后来怎么选？','What happened?'),results,'after',i,row.after)
   :promptSet(editing,t('哪一点最能左右你的决定？','What matters most?'),options(source),'focus',i,focus);
  const b=row
   ?promptSet(editing,t('最后起决定作用的是？','What decided it?'),factors,'why',i,row.why)
   :promptSet(editing,t('如果现在就要选呢？','If you chose now?'),intentionOptions(source),'before',i);
  const submit=button(row?t('记下结果','Save outcome'):t('留在本机，过后对照','Save on this device'),()=>{
   if(!a.value()||!b.value()){
    status.textContent=t('两行各选一项再保存。','Choose one option in each row.');
    view((!a.value()?a:b).first());
    return;
   }
   write(row?{after:a.value(),why:b.value()}:{focus:a.value(),before:b.value()});
  });
  submit.dataset.noteSave='';
  editing.onclick=e=>{
   if(e.target.closest('[data-pick]'))status.replaceChildren();
  };
  editing.append(submit);
  if(!row)editing.append(element('small',t('仅存题目标识和所选项，30 天内可回看。共用浏览器的人也能看到。不会保存输入的文字和报价。','Only the source ID and selections stay in this browser for 30 days. Other users of this browser can see them. No typed text or quotes saved.'),'cn-help'));
  return a.first();
 }
 if(row){
  snapshot(box,row,lang);
  nextStep(box,row,lang,guideRows);
  const controls=element('div',null,'cn-links');
  const change=button(row.after?t('更正结果','Correct outcome'):t('我有结果了','Record outcome'),()=>{
   if(editing.childNodes.length){editing.replaceChildren();status.replaceChildren();change.setAttribute('aria-expanded','false')}
   else{change.setAttribute('aria-expanded','true');view(form())}
  },row.after?'cn-link':'cn-action');
  change.dataset.noteReview='';
  change.setAttribute('aria-expanded','false');
  const remove=button(t('移除','Remove'),()=>{
   const yes=button(t('确认移除这张','Confirm removal'),()=>write(null),'cn-link');
   status.replaceChildren(yes,button(t('取消','Cancel'),()=>{status.replaceChildren();remove.focus()},'cn-link'));
   view(yes);
  },'cn-link');
  remove.dataset.noteRemove='';
  controls.append(change,remove);
  box.append(controls);
 }else form();
 box.append(editing,status);
}

export function mountNote(parent,source,loc,guideRows){
 skin();
 const lang=lingua(loc),{t}=lang;
 const fold=element('details',null,'cn-card');
 fold.dataset.choiceNote=source.kind;
 const summary=element('summary');
 const content=element('div',null,'cn-body');
 fold.append(summary,content);
 parent.append(fold);
 function render(message,focus){
  const row=readNotes().find(x=>sameSource(x,source));
  guideRows?.forEach(branch=>{
   branch.querySelector('[data-note-pick]').textContent=row
    ?t('查看我的对照签 ↓','Review my note ↓')
    :t('这一点最关键，留张签 ↓','This matters most. Keep a note ↓');
  });
  summary.textContent=row?t('我的对照签 · ','My choice note · ')+(row.after?t('已回看','Reviewed'):t('后来怎么样了？','What happened?'))
    :t('这次你会怎么选？留张对照签','What would you choose? Keep a note');
  content.replaceChildren();
  if(message){
   const live=element('div',message==='deleted'?t('已移除。','Note removed.'):t('已存到本机，可从首页「我的对照签」回来。','Saved here. Return from My choice notes on Home.'),'cn-status');
   live.setAttribute('role','status');
   content.append(live);
  }
  editPanel(content,source,row,lang,action=>{
   render(action);
   notices.dispatchEvent(new Event('change'));
  },{guideRows,focus});
  if(message||focus){
   fold.open=true;
   summary.focus({preventScroll:true});
   summary.scrollIntoView({block:'start'});
  }
 }
 if(guideRows)guideRows.forEach((branch,n)=>{
  const select=button('',()=>{
   render(null,Object.keys(options(source))[n]);
  },'cn-link');
  select.dataset.notePick='';
  branch.append(select);
 });
 fold.addEventListener('notechange',()=>render());
 render();
 return fold;
}

export function mountShelf(before,loc,signal,verify){
 const lang=lingua(loc),{i,t}=lang;
 const fold=element('details',null,'cn-card cn-shelf');
 fold.dataset.noteShelf='';
 const summary=element('summary'),body=element('div',null,'cn-body');
 fold.append(summary,body);
 before.before(fold);
 function refreshCard(){
  before.querySelector('[data-choice-note]')?.dispatchEvent(new Event('notechange'));
 }
 let opened=null;
 function draw(){
  const rows=readNotes();
  const count=rows.filter(r=>!r.after).length;
  fold.hidden=!rows.length;
  if(fold.hidden){body.replaceChildren();return}
  skin();
  summary.textContent=t('我的对照签 · '+count+' 张待回看 · 共 '+rows.length+' 张','My choice notes · '+count+' open · '+rows.length+' total');
  body.replaceChildren();
  if(!fold.open)return;
  body.append(element('small',t('只在本浏览器保留 30 天，移除不会影响公开内容。原帖以重新打开时为准。','30 days in this browser. Removal leaves public posts alone. Reopen to check current availability.'),'cn-help'));
  for(const row of rows.sort((a,b)=>Number(!!a.after)-Number(!!b.after))){
   const item=element('details',null,'cn-entry'),head=element('summary');
   head.textContent=(row.after?t('已回看','Reviewed'):t('待回看','Open'))+' · '+title(row,i)+' / '+label(row,i);
   head.append(' ',element('span',new Date(row.updated).toLocaleDateString(loc,{month:'short',day:'numeric'}),'cn-date'));
   item.append(head);
   item.dataset.noteEntry=row.kind;
   if(row.kind!=='guide'){
    const check=button(t('核对原题名称','Check source title'),async()=>{
     check.disabled=true;
     try{
      const name=await verify(row);
      if(check.isConnected)check.replaceWith(element('strong',name,'cn-source'));
     }catch(e){
      check.textContent=e.status===404||e.status===409?t('原题或该版本已不可用','Source or version unavailable'):t('暂时无法核对，重试','Could not check. Retry');
      check.disabled=false;
     }
    },'cn-link');
    item.append(check);
   }
   editPanel(item,row,row,lang,action=>{
    opened=action==='deleted'?null:row;
    draw();
    refreshCard();
    if(fold.hidden){before.tabIndex=-1;view(before)}
    else view(body.querySelector('details[open] summary')||summary);
   });
   item.open=!!opened&&sameSource(opened,row);
   body.append(item);
  }
  opened=null;
  const clear=button(t('清空本机对照签','Clear local choice notes'),()=>{
   const confirm=button(t('确认清空','Confirm clearing all'),()=>{
    if(!clearNotes()){confirm.textContent=t('无法清空，请重试','Could not clear. Retry');return}
    draw();
    refreshCard();
    before.tabIndex=-1;view(before);
   },'cn-action');
   clear.replaceWith(confirm,button(t('取消','Cancel'),()=>{draw();summary.focus()},'cn-link'));
   view(confirm);
  },'cn-link');
  clear.dataset.noteClear='';
  body.append(clear);
 }
 fold.ontoggle=draw;
 notices.addEventListener('change',draw,{signal});
 window.addEventListener('storage',e=>{if(!e.key||e.key===noteKey)draw()},{signal});
 window.addEventListener('pageshow',draw,{signal});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){fold.open=false;body.replaceChildren()}else draw()},{signal});
 draw();
}

// Refresh the active card across tabs and browser history, including standalone
// guides and shared originals. Do not keep references to detached cards.
if(typeof window!=='undefined'){
 const refresh=()=>document.querySelectorAll('[data-choice-note]').forEach(card=>card.dispatchEvent(new Event('notechange')));
 window.addEventListener('storage',e=>{if(!e.key||e.key===noteKey)refresh()});
 window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
}

// Optional enhancement. The dated notice and every no-JS visit stay readable.
const sheet=typeof document==='undefined'?null:document.querySelector('[data-choice-guide]');
if(sheet&&guideById.has(sheet.dataset.choiceGuide)){
 const rows=[...sheet.querySelectorAll('[data-branch]')];
 const holder=element('div');
 rows.at(-1).after(holder);
 const lang=document.documentElement.lang;
 mountNote(holder,{kind:'guide',id:sheet.dataset.choiceGuide},lang,rows);
 sheet.querySelector('.strap').textContent=lang==='en'
  ?'Open the condition that matters most. Check it, then keep a note for later.'
  :'挑一条最在意的条件。看怎么查，留张签，试过再对照。';
}
