// The role only offers a writing angle. The reader chooses the situation and limit.
// A copied sentence is exactly what is shown. Public exercise URLs carry no role or limit.
import {editionFor} from './role-index.js';
import {promptFor,choicePath} from './everyday-choices.js';
const pair=(zh,en)=>[zh,en];
const minute=(n,i)=>i?n+' min':n+' 分钟';
const scenes=[
 {id:'queue',edition:'pals',name:pair('约朋友吃饭','Dinner with friends'),ask:pair('等位多久，就该换一家？','How long before you try another place?'),values:[10,20,40],unit:minute,
  sentences:[
   pair('我先问能不能取号离开。要站着等超过 @ 分钟，我就找家附近的备选，你们看呢？','I’ll ask if we can leave after taking a number. If we’d be standing for over @ minutes, shall I find a place nearby?'),
   pair('我最多愿意等 @ 分钟。有人饿了就直说，咱们换一家，不用陪我硬等。','I’m up for waiting @ minutes. If anyone’s hungry, say so and we’ll move on. No need to wait on my account.'),
   pair('给这碗面 @ 分钟的面子？过点还没桌，咱们就去隔壁给下一家面试。','Give these noodles a @-minute audition? If there’s still no table, let’s try the place next door.'),
   pair('我想先去排号。要等超过 @ 分钟，咱们就拐进旁边那条街，找一家都没吃过的？','Let’s try for a table. If it’s more than @ minutes, shall we take the side street and try somewhere new?')
  ]},
 {id:'sunrise',edition:'pals',name:pair('约老友看日出','Catch sunrise together'),ask:pair('为了这次日出，单程愿意走多久？','How far would you walk each way?'),values:[10,20,30],unit:minute,
  sentences:[
   pair('一起看日出吗？我找条单程 @ 分钟以内的路线。谁起不来就改约早餐，不用赶。','Sunrise together? I’ll find a walk of @ minutes or less each way. If we sleep in, let’s do breakfast instead.'),
   pair('想约你看看日出，走路单程不超过 @ 分钟。你更想多睡会儿的话，我们晚点吃早餐也行。','Fancy sunrise? No more than @ minutes on foot each way. If you’d rather sleep in, I’d be just as happy with breakfast.'),
   pair('要不要让太阳负责叫早？步行单程封顶 @ 分钟。要是起晚，就给这个局改名叫早餐。','Let the sun do the wake-up call? @ minutes of walking each way, max. If we oversleep we’ll rename it breakfast.'),
   pair('想试个新地方看日出，单程走路不超过 @ 分钟。你挑方向，我看看哪条路走得通？','New sunrise spot? Let’s keep the walk to @ minutes each way. You pick a direction and I’ll check the route.')
  ]},
 {id:'sweater',edition:'joy',name:pair('修一件常穿的衣服','Mend a favourite'),ask:pair('你自己愿意花多少？不是市场估价。','What’s your own limit, not a market price?'),values:[30,80,150],unit:(n,i)=>i?'¥'+n:n+' 元',
  sentences:[
   pair('我的修补上限是 @ 元。先问要跑几趟、哪天能取；要来回折腾，就算没超预算也先缓缓。','My repair limit is ¥@. I’ll ask how many visits it takes and when it’ll be ready. Too many trips? I’ll wait, even if it’s cheap.'),
   pair('这件衣服我想留，上限 @ 元。先看看补完是什么样子；喜欢那道补痕，再请师傅动针。','I’d spend up to ¥@ to keep this piece. First I want to see what the patch will look like. I’ll go ahead if I like that mark.'),
   pair('我愿意花到 @ 元修它。先问袖口补完还会不会磨手；舒服、还会常穿，这笔钱才算值。','I’d spend up to ¥@ on the repair. Will the cuff still feel good? It’s worth it only if I’ll keep reaching for it.'),
   pair('我的上限是 @ 元。先拍下破损处，问问那个懂针线的朋友这个修法耐不耐穿，再决定送不送修。','My cap is ¥@. I’ll show the worn spot to the friend who sews and ask if this fix will hold before I book it.')
  ]},
 {id:'coast',edition:'joy',name:pair('为风景绕点路','Take the scenic way'),ask:pair('为了看海，你愿意晚到多久？','How much later can you arrive for the sea view?'),values:[15,30,60],unit:minute,
  sentences:[
   pair('我可以为看海晚到 @ 分钟，不能再多。先看实际哪段有海景，别把等换乘也算成看海。','I can arrive @ minutes later for the sea view, no more. I’ll check which stretch is by the water; transfer time isn’t scenery.'),
   pair('为了第一次沿海坐一程，我愿意晚到 @ 分钟。先确认哪段能看见海，窗外真有看头才绕路。','I’d arrive @ minutes later for a first ride along the coast. I’ll check where the water is actually visible before taking the detour.'),
   pair('晚到 @ 分钟是我的上限。先核对座位和换乘；如果全程拎着包站着，再美也不选这班。','I can arrive up to @ minutes later. I’ll check seats and transfers first: even a great view isn’t worth standing with my bags the whole way.'),
   pair('为了跟你一起看海，我最多可以晚到 @ 分钟。你赶不赶时间？我们按两个人都舒服的时间选车。','I can arrive @ minutes later to see the coast together. Are you in a rush? Let’s pick a train that works for both of us.')
  ]}
];
export const situations=id=>scenes.filter(s=>s.edition===id);
export function pocket(id,role,scene,value,locale){
 const q=editionFor(id),s=situations(id).find(s=>s.id===scene);
 if(!q||!q.roles.includes(role)||!s||!s.values.includes(value)||!['zh-CN','en'].includes(locale))return null;
 const i=Number(locale==='en'),prompt=promptFor(s.id);
 if(!prompt)return null;
 return {sentence:s.sentences[q.roles.indexOf(role)][i].replace('@',String(value)),question:prompt.title[i],url:choicePath(s.id,locale)};
}
