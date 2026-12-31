// An evidence label describes who is speaking, not identity, verification or sponsorship.
// Only closed editorial constants enter HTML. Never pass titles, display names or user tags into it.
export const mark='<img class="worth-mark" src="/worther-mark.svg" width="26" height="26" alt="">';
export const iconHead='<link rel="icon" type="image/svg+xml" href="/worther-mark.svg">';
const cards={
 question:[['社区提问','Community question'],['提问人还在做选择。打开原题能看不同做法，不是投票裁决。','Someone is weighing a choice. The original collects approaches, not a vote on the right answer.']],
 reply:[['社区回应','Community response'],['这是对原题的一种看法或做法，不一定是本人试过的经历。','One response to a question. It may be an opinion or a possible approach, not a firsthand report.']],
 note:[['投稿人亲历','Firsthand account'],['这是投稿人自己遇到的情况。换个人、换个条件，结论可能不同。','One contributor describes their experience. Different circumstances may lead to another choice.']],
 price:[['独立盲估','Blind estimate'],['先看同一份规格，各自估价；没有人给出成交承诺。','Estimate from the same description without seeing other guesses. No one is promising a sale.']],
 revealed:[['揭晓后的价格参考','Revealed price reference'],['这是对这件东西的独立估价汇总，不是成交记录，也不是建议售价。','This combines independent estimates of this item. It is neither a completed sale nor a suggested asking price.']],
 editorial:[['编辑核对单','Editorial checklist'],['编辑对照公开资料整理。沿来源可自己核对，不是投稿人的亲历。','Editors compared published sources. Follow them to check for yourself; this is not a firsthand report.']],
 sample:[['预设示例','Preset example'],['这是演练用例，不是社区真实投稿或市场报价。','This example is for practice. It is not a community submission or a market quote.']]
};
export function signature(kind,loc){
 if(!Object.hasOwn(cards,kind))return '';
 const i=+(loc==='en'),[label,body]=cards[kind];
 return '<details class="worth-signature" data-source-signature="'+kind+'"><summary><i class="worth-source-fold" aria-hidden="true"></i><span>'+label[i]+'</span></summary><p>'+body[i]+'</p></details>';
}
export function signatureNode(kind,loc){
 const node=document.createElement('template');node.innerHTML=signature(kind,loc);
 return node.content.firstElementChild;
}
