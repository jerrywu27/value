// Controlled discussion starters: category matching is exact. These are
// platform questions, not comments attributed to users or generated activity.
export const TOPIC_PROMPTS=Object.freeze({
  "闲置好物":Object.freeze([
    ["goods-condition","一处小瑕疵，能改变多少判断？你最想核对什么？","Could a small flaw change your judgment? What would you check first?"],
    ["goods-use","如果是你自己用，哪些用途会改变判断？","If you were using it yourself, what would change your judgment?"],
    ["goods-compare","什么才算真正可比：规格、成色还是配件？","What makes a fair comparison: specifications, condition or accessories?"]
  ]),
  "技能服务":Object.freeze([
    ["service-scope","看不见的工夫，最需要确认哪项服务范围？","For effort you cannot see, which service scope needs checking?"],
    ["service-time","如果你来做，什么准备、时间或验收要求最重要？","If you did it, which preparation, time or acceptance requirements matter most?"],
    ["service-delivery","哪些交付物、修改次数或限制需要先说清？","Which deliverables, revisions or limits should be clarified first?"]
  ]),
  "奇怪需求":Object.freeze([
    ["idea-first","如果有人把这个脑洞交给你，你会先问什么？","If you were asked to tackle this idea, what would you ask first?"],
    ["idea-limits","脑洞可以飞，哪些现实限制要先落地？","Ideas can fly. What practical constraints need grounding first?"],
    ["idea-cost","最容易被忽略的时间、材料或风险是什么？","What time, materials or risks might be overlooked?"]
  ])
});
export const TOPIC_SCOPE=Object.freeze({all:null,goods:"闲置好物",services:"技能服务",ideas:"奇怪需求"});
export const TOPIC_ID=/^[A-Za-z0-9_-]{1,100}$/;
export function validTopicLens(lens){return typeof lens==="string"&&Object.hasOwn(TOPIC_SCOPE,lens);}
export function lensForCategory(category){return Object.keys(TOPIC_SCOPE).find(k=>TOPIC_SCOPE[k]===category)||"all";}
export function promptFor(category,id){
 if(!Object.hasOwn(TOPIC_PROMPTS,category))return null;
 return TOPIC_PROMPTS[category].find(p=>p[0]===id)||TOPIC_PROMPTS[category][0];
}
export function exactPrompt(category,id){
 return Object.hasOwn(TOPIC_PROMPTS,category)?TOPIC_PROMPTS[category].find(p=>p[0]===id)||null:null;
}
export function boardRoute(lens="all"){
 if(!validTopicLens(lens))throw Error("invalid lens");return "#topics"+(lens==="all"?"":"?lens="+lens);
}
export function topicRoute(id,prompt,lens="all"){
 if(typeof id!=="string"||!TOPIC_ID.test(id)||!validTopicLens(lens)||!Object.values(TOPIC_PROMPTS).some(rows=>rows.some(p=>p[0]===prompt)))throw Error("invalid topic");
 return "#"+new URLSearchParams({topic:id,prompt,lens}).toString();
}
export function parseTopicRoute(hash){
 if(hash==="#topics")return {kind:"board",lens:"all"};
 if(hash.startsWith("#topics?")){
  const p=new URLSearchParams(hash.slice(8)),lens=p.get("lens");
  return p.size===1&&validTopicLens(lens)?{kind:"board",lens}:null;
 }
 if(hash.startsWith("#topic=")){
  const p=new URLSearchParams(hash.slice(1)),id=p.get("topic"),prompt=p.get("prompt"),lens=p.get("lens")??"all";
  if([...p.keys()].some(k=>!["topic","prompt","lens"].includes(k)||p.getAll(k).length!==1)||!id||!TOPIC_ID.test(id)||!validTopicLens(lens))return null;
  if(prompt&&!Object.values(TOPIC_PROMPTS).some(rows=>rows.some(x=>x[0]===prompt)))return null;
  return {kind:"post",id,prompt,lens};
 }
 return null;
}
