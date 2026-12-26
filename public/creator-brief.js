// Editor-side check, not a guarantee of privacy or server moderation.
export const GUIDES={
 "闲置好物":{tag:["物品事实单","Item brief"],heading:["别只说“九成新”。","Go beyond “like new.”"],questions:[["title","是哪一件？","Which item is it?","写型号或品名，让人知道你在问什么。","Name the model or item so the reader knows what to value."],["description","实际测过什么？","What did you test?","说明功能、版本和配件。不要把推测写成已验证。","Describe function, version and accessories. Separate checks from assumptions."],["limits","少什么，坏在哪？","What’s missing or damaged?","补充维修、缺件或瑕疵，不知道的可以留空。","Mention repairs, missing parts or flaws. Leave unknowns open."]]},
 "技能服务":{tag:["服务交付单","Service brief"],heading:["一张小海报，也要说清“小”。","Even a small job needs a clear scope."],questions:[["title","要交付什么？","What will you deliver?","把服务写成一个具体成果，而不是一个形容词。","Name a concrete deliverable rather than an adjective."],["description","怎么交、交几份？","Which formats and versions?","写工作范围、格式、数量或时长。","Describe scope, format, quantity or time."],["limits","谁验收，怎么改？","How will review work?","哪些修改包含在内，哪些另谈？","Which revisions are included and which are separate?"]]},
 "奇怪需求":{tag:["脑洞任务单","Idea brief"],heading:["脑洞先起飞，落点也写上。","Let the idea fly. Name its landing spot."],questions:[["title","想解决什么？","What should happen?","用一句话描述问题或你想看到的效果。","State the problem or the effect you want."],["description","做成什么算完成？","What counts as done?","说明成果、使用场景和可行的验收方法。","Describe the output, use case and acceptance criteria."],["limits","有哪些现实限制？","Which limits are real?","列出材料、时间、尺寸等边界，不要填私人住址。","Note materials, time or size. Do not include a private address."]]}
};
const contact=/(?:[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}|(?:^|[^0-9])(?:\+?86[ -]?)?1[3-9]\d{9}(?!\d)|(?:微信号|wechat\s*(?:id|handle))\s*[:：=]\s*[\w-]{3,})/i;
const anchor=/(?:心理价|心里价|我的预期价|我的期望价|my\s+(?:asking|target|expected)\s+price)\s*(?:[:：=]|是|为|is)?\s*(?:(?:rmb|cny|usd|eur|hkd|sgd|jpy|gbp|人民币)\s*|[￥¥$€£]\s*)?[0-9]/i;
export function publicChecks({title="",description="",limits=""}={}){
 const out=[];for(const [field,val] of Object.entries({title,description,limits})){
  const value=String(val||"").slice(0,620).normalize("NFKC");
  if(contact.test(value))out.push({field,type:"contact"});if(anchor.test(value))out.push({field,type:"anchor"});
 }return out;
}
