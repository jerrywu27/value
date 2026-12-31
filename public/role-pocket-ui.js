import {situations,pocket} from './role-pocket.js';

export function pocketPanel(id,role,locale,state={}){
 const i=Number(locale==='en'),t=(a,b)=>i?b:a;
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 const button=(s,fn)=>{const b=make('button',s);b.type='button';b.onclick=fn;return b};
 const root=make('section',null,'quiz-pocket'),drawer=make('div',null,'pocket-drawer');
 const h=make('h2',id==='pals'?t('下次约朋友，怎么开口？','Make the next invitation yours'):t('下次花钱，先划条线','Set a limit for the next spend'));
 root.append(make('small',t('角色卡的另一面','The useful side of your card')),h);
 const scenarios=make('div',null,'pocket-options');
 scenarios.setAttribute('role','group');scenarios.setAttribute('aria-label',h.textContent);
 let token=0;
 function update(){
  token++;drawer.replaceChildren();scenarios.replaceChildren();
  const all=situations(id);
  for(const s of all){
   const b=button(s.name[i],()=>{state.scene=state.scene===s.id?null:s.id;state.value=null;update();scenarios.querySelector('[data-s="'+s.id+'"]').focus({preventScroll:true})});
   b.dataset.s=s.id;b.setAttribute('aria-pressed',String(state.scene===s.id));scenarios.append(b);
  }
  const s=all.find(s=>s.id===state.scene);if(!s)return;
  const ask=make('h3',s.ask[i]),limits=make('div',null,'pocket-limits');
  limits.setAttribute('role','group');limits.setAttribute('aria-label',ask.textContent);
  for(const v of s.values){
   const b=button(s.unit(v,i),()=>{state.value=v;update();drawer.querySelector('[data-v="'+v+'"]').focus({preventScroll:true})});
   b.dataset.v=v;b.setAttribute('aria-pressed',String(state.value===v));limits.append(b);
  }
  drawer.append(ask,limits);
  const chosen=pocket(id,role,s.id,state.value,locale);if(!chosen)return;
  const receipt=make('div',null,'pocket-slip'),quote=make('blockquote',chosen.sentence);
  receipt.append(make('small',id==='pals'?t('可以这样发到群里','A message for the group'):t('留给自己的决定','A note to yourself')),quote);
  const info=make('small',null,'pocket-status');info.setAttribute('role','status');
  const copy=button(t('复制这句话','Copy this sentence'),async()=>{
   const version=token;copy.disabled=true;
   try{await navigator.clipboard.writeText(chosen.sentence);
    if(version===token&&root.isConnected)info.textContent=t('已复制，未发送。','Copied, not sent.');
   }catch{
    if(version!==token||!root.isConnected)return;
    const n=make('textarea');n.readOnly=true;n.value=chosen.sentence;n.rows=3;n.setAttribute('aria-label',t('手动复制这句话','Copy the sentence manually'));
    info.replaceChildren(n);n.focus();n.select();
   }finally{copy.disabled=false}
  });
  const onward=make('div',null,'pocket-onward');
  const hint=make('small',t('另做一道题 · 固定情境，不带你的上限','A separate scenario · Your limit stays here'));
  const next=make('a',chosen.question+' →');next.href=chosen.url;
  onward.append(hint,next);
  receipt.append(copy,info);drawer.append(receipt,onward);
 }
 root.append(scenarios,drawer);update();return root;
}
