// Only public editorial IDs. Never infer a connection from a tag, answer, title or author.
import {prompts,choicePath} from './everyday-choices.js';
import {guides,guideUrl} from './decision-index.js';
const guideIds=['tent-fit','one-painting'];
export const fields=[
 ...prompts.map(p=>({id:p.id,lane:p.lane,type:'scene',title:p.title,short:p.theme,hook:p.setup,art:'/choice-art/'+p.id+'.svg'})),
 ...guides.filter(g=>guideIds.includes(g.id)).map(g=>({id:g.id,lane:'roam',type:'guide',title:g.title,short:g.short,hook:g.hook,art:'/decision-art/'+g.id+'.svg'}))
];
export const fieldFor=id=>typeof id==='string'&&fields.find(s=>s.id===id)||null;
const language=loc=>loc==='en'?'en':'zh-CN';
export const fieldUrl=(id,loc)=>fieldFor(id)?'/life/field/'+id+'?lang='+language(loc):null;
export const sourceUrl=(s,loc)=>s.type==='guide'?guideUrl(s.id,language(loc)):choicePath(s.id,language(loc));
