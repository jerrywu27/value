// Public invitations contain a stable edition and (optionally) one role, never a transcript.
export const editions=[
 {id:'pals',title:['朋友局里，你是哪种搭子？','Who are you in the group chat?'],
  hook:['蛋糕盒一歪，祝福语只剩一个「快」。先救蛋糕，还是先救场？','The birthday cake slid sideways in its box. Fix the icing or rescue the moment?'],
  label:['朋友局隐藏角色','Your role in the group'],roles:['otter','rabbit','pup','fox']},
 {id:'joy',title:['你最舍得为哪种快乐买单？','What kind of joy do you buy?'],
  hook:['同样的预算，四种花法。看看你最舍不得省的是什么。','One budget, four ways to spend it. Which treat would you keep?'],
  label:['快乐消费图鉴','Your spending style'],roles:['clock','camera','chair','cake']}
];
export const editionFor=id=>editions.find(q=>q.id===id);
export function rolePath(id,lang,role=null){
 const q=editionFor(id);
 if(!q||role!==null&&!q.roles.includes(role))throw Error('Unknown role');
 return '/life/quiz/'+id+'?lang='+(lang==='en'?'en':'zh-CN')+(role===null?'':'#duo='+id+'.'+role);
}
export function parseRole(url){
 const q=editionFor(/^\/life\/quiz\/([a-z]+)\/?$/.exec(url.pathname)?.[1]);
 if(!q||['duo','role','answers','picks'].some(k=>url.searchParams.has(k)))return null;
 if(!url.hash)return {q,peer:null};
 const m=/^#duo=([a-z]+)\.([a-z]+)$/.exec(url.hash);
 return m&&m[1]===q.id&&q.roles.includes(m[2])?{q,peer:m[2]}:null;
}

export const artPath=role=>role==='camera'?'/choice-art/camera.svg':'/role-art/'+role+'.svg';

function make(tag,text,cls){
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 if(cls)node.className=cls;
 return node;
}
export function quizEntry(locale){
 const i=Number(locale==='en');
 const wrap=make('section',null,'role-feature');
 wrap.setAttribute('aria-label',i?'Worther quizzes':'Worther 趣味测评');
 for(const q of editions){
  const a=make('a',null,'role-'+q.id);
  a.href=rolePath(q.id,locale);
  const copy=make('div'),pictures=make('div',null,'role-cast');
  for(const id of q.id==='pals'?['fox','rabbit','otter','pup','cake']:['clock','camera']){
   const img=make('img');
   img.loading='lazy';img.decoding='async';img.fetchPriority='low';img.src=artPath(id);img.width=340;img.height=290;img.alt='';
   pictures.append(img);
  }
  const title=make('h2',q.title[i]);
  if(!i&&q.id==='pals')title.replaceChildren('朋友局里，',make('br'),'你是哪种搭子？');
  if(!i&&q.id==='joy')title.replaceChildren('你最舍得',make('br'),'为哪种快乐买单？');
  copy.append(make('small',i?'6 scenes  /  '+q.label[i]:q.label[i]+'  /  6 题'),title);
  if(q.id==='pals')copy.append(make('p',q.hook[i]));
  copy.append(make('span',q.id==='pals'?(i?'Find my role  →':'测出我的角色  →'):(i?'Find my style  →':'看看我舍不得省什么  →')));
  a.append(copy,pictures);wrap.append(a);
 }
 return wrap;
}
