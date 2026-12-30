// Stable editorial scenarios. Keep ids, order of options and the two situations
// stable for old invitations. Publish a new id for a materially different choice.
export const prompts=[
 {
  id:'queue',ink:'#91411e',paper:'#ffe7ca',lane:'eat',tag:'time',
  theme:['一碗面的时间','The lunch queue'],
  title:['为一碗招牌面，等 40 分钟值得吗？','Would you wait 40 minutes for these noodles?'],
  setup:['隔壁就是你想逛的书店。面馆只认现场排队，离开就要重排。','There’s a bookshop next door you’d love to visit. Leave the line and you lose your place.'],
  twist:['还是等 40 分钟。现在可以先取号去逛书店，快到号再回来。','Still 40 minutes. Now you can take a number and browse the bookshop until it’s your turn.'],
  conditions:[['站在门口','In line'],['取号逛书店','At the bookshop']],
  options:[['等这一碗','I’ll wait'],['换一家','Go elsewhere']],
  rethink:['如果只能离开 20 分钟，你会留下来等吗？','Would 20 minutes away from the line be enough?'],
  together:['换你们一起去，一个排队，一个逛书店，谁留下？','If you went together, who would hold the spot and who would browse?'],
  tip:['下次可以先问，取了号能不能离开？','Next time, ask if you can leave after taking a number.'],
  starter:['为了一碗招牌面，你最多愿意等多久？','How long would you wait for the house special?'],
  heading:['那次排队，到底值不值？','Was the wait worth it?'],
  story:['等了多久？这段时间怎么过的？吃完以后，下次还愿意等吗？','How long did you wait? How did you spend the time? Would you wait again?']
 },
 {
  id:'coast',ink:'#175462',paper:'#d9eee9',lane:'roam',tag:'budget',
  theme:['靠窗的风景','A window seat'],
  title:['为了看海，多花 80 元坐慢车吗？','Pay ¥80 more for the train by the sea?'],
  setup:['同一天出发，慢车晚到一小时，能沿着海岸看足 50 分钟。','Same departure day. You arrive an hour later but get 50 minutes of ocean views.'],
  twist:['路线改了。车票和到达时间没变，只有 5 分钟能看到海。','The route changes. Same price, same arrival time, just five minutes of sea views.'],
  conditions:[['看海 50 分钟','50 min of sea'],['看海 5 分钟','5 min of sea']],
  options:[['坐慢车','Scenic train'],['早点到','Arrive earlier']],
  rethink:['看多久的海，才值得多花这 80 元？','How many minutes of sea views would make the extra ¥80 worth it?'],
  together:['要是一起出门，这 80 元留给海景，还是留给下车后的一顿饭？','On a trip together, would you spend the ¥80 on the view or on dinner?'],
  tip:['订票前，看看列车哪一段真能看见海。','Check which stretch of the route actually runs along the water.'],
  starter:['换一段海景车程，你愿意多花多少钱？','What would you pay for a coastal train ride?'],
  heading:['那段绕远的旅程','Taking the scenic route'],
  story:['多花了多少时间？哪一段风景让你觉得值，或不值？','How long was the detour? Which stretch would you repeat or skip?']
 },
 {
  id:'sweater',ink:'#913c48',paper:'#ffe3df',lane:'play',tag:'repair',
  theme:['穿旧的喜欢','A well-loved sweater'],
  title:['最爱的毛衣破了，花 80 元补吗？','Spend ¥80 to mend a favourite sweater?'],
  setup:['袖口破了一个洞。师傅说，可以用同色的线补到几乎看不出来。','There’s a hole in the cuff. The tailor can use matching thread for an almost invisible repair.'],
  twist:['同色线用完了。同样的价格，师傅能把洞补成一颗小橘子。','The matching thread runs out. For the same price, the tailor can embroider a tiny orange over the hole.'],
  conditions:[['同色织补','Matching yarn'],['绣一颗橘子','An orange patch']],
  options:[['补好继续穿','Mend it'],['先不补','Leave it']],
  rethink:['如果图案由你来挑，你愿意把什么绣在袖口？','If you could choose, what would you embroider on the cuff?'],
  together:['猜猜对方最舍不得扔的是哪件衣服？','Can you name the one piece of clothing your friend would never throw away?'],
  tip:['把修补后的样子也算进去，你更想留住原样，还是这段故事？','Think about the finished piece. Would you rather keep the original look or a story?'],
  starter:['衣服破了，你更喜欢无痕修补还是留个图案？','Visible or invisible mending?'],
  heading:['那件舍不得扔的旧衣服','A piece worth keeping'],
  story:['哪里破了？怎么补的？后来你穿它的次数多了吗？','What wore out? How did you fix it? Do you wear it more now?']
 },
 {
  id:'sunrise',ink:'#594278',paper:'#eee6fa',lane:'roam',tag:'time',
  theme:['清晨的约定','Before sunrise'],
  title:['周日早起两小时，去看日出吗？','Get up two hours early for sunrise?'],
  setup:['天气不错，走到河边只要十分钟。这一次，只有你自己去。','Clear skies and a ten-minute walk to the river. This Sunday you’d be going alone.'],
  twist:['时间和地点都没变。一个很久没见的朋友说，想和你一起去。','Same time, same place. A friend you haven’t seen in ages would like to join you.'],
  conditions:[['一个人去','On your own'],['和老友去','With a friend']],
  options:[['定闹钟','Set the alarm'],['睡到自然醒','Sleep in']],
  rethink:['是想见这个人，还是有人作伴就愿意去？','Would any company do, or does it matter who’s coming?'],
  together:['下个晴天，谁负责叫醒谁？','Next clear morning, who’s waking whom up?'],
  tip:['日出和见面，哪件事更值得你早起？','Is it the sunrise or the company that gets you out of bed?'],
  starter:['你愿意为哪次约会特意早起？','Who or what would you get up early for?'],
  heading:['那次天没亮就出门','Out before dawn'],
  story:['为什么早起？你至今记得的是风景，还是一起去的人？','What got you up early? Was it the view or the company you remember?']
 },
 {
  id:'flowers',ink:'#435e30',paper:'#e5efcf',lane:'play',tag:'home',
  theme:['今天的花','Flowers for today'],
  title:['花 39 元，给自己买束花吗？','Spend ¥39 on flowers for yourself?'],
  setup:['窗台正好空着一个花瓶。店主估计，这束花能开一个星期。','There’s an empty vase on your sill. The florist thinks these flowers will last a week.'],
  twist:['还是这束花，同样的价钱。仔细一看花已经开满，可能只剩两天。','Same bouquet and price. A closer look shows it’s in full bloom and may last only two days.'],
  conditions:[['大约一周','About a week'],['只剩两天','Two days left']],
  options:[['带回家','Take them home'],['下次再买','Maybe next time']],
  rethink:['只开两天的花，要是刚好赶上生日呢？','What if those two days fell on your birthday?'],
  together:['要送给对方的话，你会挑什么花？','Which flowers would you choose for each other?'],
  tip:['你更想要今晚的好心情，还是每天看它慢慢开？','Would you rather enjoy tonight’s bloom or watch it unfold all week?'],
  starter:['你会为只能开两天的花买单吗？','Would you buy flowers that last just two days?'],
  heading:['给自己买花的那天','Flowers for yourself'],
  story:['花开了几天？你最喜欢哪一刻？还想再买吗？','How long did they last? Which moment would you buy them for again?']
 }
];
export const promptFor=id=>prompts.find(p=>p.id===id);
export function dailyPrompt(now=Date.now()){
 const day=Math.floor((now-Date.UTC(2026,11,29,16))/86400000);
 return prompts[((day%prompts.length)+prompts.length)%prompts.length];
}
// A clean link never serialises the input URL, answers, tags or local history.
// A deliberately shared comparison is readable in the URL fragment, not secret.
export function choicePath(id,lang,answers=null){
 if(!promptFor(id))throw Error('Unknown choice');
 const url='/life/choose/'+id+'?lang='+(lang==='en'?'en':'zh-CN');
 if(answers===null)return url;
 if(!Array.isArray(answers)||answers.length!==2||![answers[0],answers[1]].every(x=>x===0||x===1))throw Error('Invalid pair');
 return url+'#pair='+id+'.'+answers.join('');
}
export function readInvitation(url){
 const ids=url.searchParams.getAll('choice');
 const path=url.pathname.match(/^\/life\/choose\/([a-z]+)\/?$/);
 if(path){
  if(ids.length||url.searchParams.has('pair'))return {invalid:true};
  ids.push(path[1]);
 }else if(url.pathname!=='/')return null;
 if(!ids.length)return url.hash.startsWith('#home?pair=')?{invalid:true}:null;
 const prompt=ids.length===1&&promptFor(ids[0]);
 if(!prompt)return {invalid:true};
 if(!url.hash||(!path&&url.hash==='#home'))return {prompt};
 const pattern=path?/^#pair=([a-z]+)\.([01])([01])$/:/^#home\?pair=([a-z]+)\.([01])([01])$/;
 const match=pattern.exec(url.hash);
 if(!match||match[1]!==prompt.id)return {invalid:true};
 return {prompt,peer:[Number(match[2]),Number(match[3])]};
}
