import {stories,blends} from './role-scenes.js';
import {editionFor} from './role-index.js';

// Display positions are rotated independently of the role IDs. All four have
// one vote per question. No time, user, locale, popularity or RNG weighting.
const orders=[[0,1,2,3],[2,3,0,1],[1,0,3,2],[3,2,1,0],[1,3,2,0],[3,1,0,2]];
export function score(id,answers){
 if(!editionFor(id)||!Array.isArray(answers)||answers.length>7)throw Error('Invalid attempt');
 const story=stories[id],counts=[0,0,0,0];
 for(let k=0;k<Math.min(answers.length,6);k++){
  const key=answers[k];
  if(!Number.isInteger(key)||key<0||key>3)throw Error('Invalid choice');
  counts[key]++;
 }
 const n=answers.length;
 if(n<6)return {scene:story.scenes[n],choices:orders[n]};
 const leaders=[0,1,2,3].filter(a=>counts[a]===Math.max(...counts));
 if(n===6&&leaders.length>1)return {scene:story.tie,choices:leaders};
 if(n===7&&(leaders.length===1||!leaders.includes(answers[6])))throw Error('Invalid runoff');
 const winner=n===7?answers[6]:leaders[0];
 const evidence=story.scenes.flatMap((scene,k)=>answers[k]===winner?[scene]:[]);
 const repeated=[0,1,2,3].filter(k=>counts[k]>=2);
 // No arbitrary secondary label for a three-way tie or two single votes.
 const blend=repeated.length===2?blends[id][repeated.join('')]:null;
 const contrast=blend?repeated.find(k=>k!==winner):counts[winner]===5?counts.indexOf(1):null;
 const other=contrast===null?null:{key:contrast,scene:story.scenes[answers.indexOf(contrast)]};
 return {winner,counts,evidence,runoff:n===7,blend,other};
}
export function pairing(id,me,peer){
 const q=editionFor(id);
 if(!q||!q.roles.includes(me)||!q.roles.includes(peer))throw Error('Unknown role');
 const [zh,en,detail,english]=stories[id].pairs[[q.roles.indexOf(me),q.roles.indexOf(peer)].sort().join('')];
 return {name:[zh,en],advice:[detail,english]};
}
const key=id=>'worther_role_1_'+id;
export function savedRole(id,now=Date.now()){
 if(!editionFor(id))return null;
 try{
  const value=localStorage.getItem(key(id));
  if(value===null)return null;
  const data=JSON.parse(value);
  if(editionFor(id).roles.includes(data?.role)&&Number.isSafeInteger(data.saved)&&now>=data.saved&&now-data.saved<30*86400000)return data.role;
  localStorage.removeItem(key(id));
 }catch{}
 return null;
}
export function storeRole(id,role,now=Date.now()){
 const q=editionFor(id);
 if(!q)return false;
 try{
  if(role===null){localStorage.removeItem(key(id));return true}
  if(!q.roles.includes(role))return false;
  localStorage.setItem(key(id),JSON.stringify({role,saved:now}));
  return savedRole(id,now)===role;
 }catch{return false}
}
