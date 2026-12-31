import {choiceRound} from './choice-round.js';
import {readInvitation,choicePath} from './everyday-choices.js';

const slot=document.getElementById('choice-letter');
const loc=document.documentElement.lang,english=loc==='en';
const language=document.querySelector('[data-choice-lang]');
function show(){
 const invite=readInvitation(new URL(location.href));
 if(!invite?.prompt){
  slot.textContent=english?'Incomplete invitation. Ask for a fresh link.':'题卡链接不完整，请朋友再发一次。';
  language.hidden=true;language.removeAttribute('href');
  return;
 }
 language.hidden=false;
 const setLanguage=(p,answers)=>language.href=choicePath(p.id,english?'zh-CN':'en',answers);
 setLanguage(invite.prompt,invite.peer);
 slot.replaceChildren(choiceRound(loc,invite,p=>{
  history.replaceState(null,'',choicePath(p.id,loc));
  document.title=p.title[Number(english)]+' · Worther';
  setLanguage(p);
 }));
}
window.addEventListener('hashchange',show);
show();
