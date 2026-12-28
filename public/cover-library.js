// These are pre-made AI editorial prints. No prompt, text or photo is sent to a model.
export const prints=Object.freeze({
 soup:['热汤上桌','A bowl of soup',/汤|面条|面馆|火锅|拉面|早餐|noodle|soup|broth|ramen/i],
 picnic:['草地午餐','Lunch on a blanket',/野餐|三明治|便当|三文治|午餐|picnic|sandwich|lunch/i],
 walk:['绕路散步','The longer walk',/徒步|散步|步行|公园|逛街|人行|walk|hike|trail|park/i],
 camp:['山里的帐篷','A tent in the hills',/露营|帐篷|营地|山里|tent|camping|campsite/i],
 show:['一张入场券','An admission ticket',/音乐会|剧场|展览|演出|电影|舞台|concert|cinema|show|ticket|theatre|museum/i],
 home:['窗边一页书','A page by the window',/读书|阅读|看书|宅家|书店|旧书|书架|图书馆|read|book|library|at home/i]
});
export const validCover=k=>typeof k==='string'&&Object.hasOwn(prints,k);
export const artUrl=k=>validCover(k)?'/cover-art/v1/'+k+'.jpg':null;
export function chooseCover(value,lane){const s=String(value||'').slice(0,1050);return Object.keys(prints).find(k=>prints[k][2].test(s))||({eat:'soup',roam:'walk',play:'home'}[lane]||'home')}
export function acceptCover(b){
 if(!Object.hasOwn(b,'cover')&&!Object.hasOwn(b,'motion'))return {};
 if(!validCover(b.cover)||b.photo||typeof b.motion!=='boolean')return null;
 return {cover:b.cover,motion:b.motion}
}
