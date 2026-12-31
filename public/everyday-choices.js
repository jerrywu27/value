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
 },
 {
  id:'mystery',lane:'eat',tag:'food',
  theme:['打烊前的面包','The bakery bag'],
  title:['花 19 元，买面包盲袋吗？','Spend ¥19 on a mystery bag of bread?'],
  setup:['烘焙店快打烊了。袋里有三款当天的面包，看不到是哪三款。你最怕吃到肉桂。','Three fresh bakes, just before closing. The bag is sealed. You really dislike cinnamon.'],
  twist:['店员翻了下清单，确认今天没做肉桂口味。其他口味依然保密。','The baker checks the list. No cinnamon today. The three flavours are still a surprise.'],
  conditions:[['可能有肉桂','Might have cinnamon'],['确定没肉桂','No cinnamon']],
  options:[['试试手气','Try my luck'],['自己挑','Pick my own']],
  rethink:['如果只能排除一种口味，你会划掉什么？','Which flavour would you rule out if you could pick one?'],
  together:['把最不想抽到的口味告诉对方。你俩能互相兜底吗？','What flavour would each of you hope to avoid? Could you swap?'],
  tip:['想吃的那一款和开袋时的惊喜，你今天更想要哪个？','Are you here for a favourite bake or the surprise?'],
  starter:['面包盲袋里，抽到什么你会当场想换？','Which mystery bake would you swap on the spot?'],
  heading:['那袋打烊前的面包','Just before closing'],
  story:['打开袋子有什么？哪一款比你自己挑的还好吃？','What was in the bag? Would you have picked it yourself?']
 },
 {
  id:'camera',lane:'roam',tag:'first-try',
  theme:['只剩一张底片','One frame left'],
  title:['最后一张底片，拍眼前的海吗？','Use your last frame on this view of the sea?'],
  setup:['手里只剩一张胶片。傍晚要和朋友合影，大家说到时可以用手机。','You have one film exposure left. You can use a phone for the group photo tonight.'],
  twist:['手机依然能拍。你刚得知，今晚是朋友搬去外地前最后一次聚齐。','Phones still work. You learn this is your last night together before one friend moves away.'],
  conditions:[['平常聚会','A regular meetup'],['搬家前一晚','A farewell']],
  options:[['拍海','The sea'],['留给合影','The group']],
  rethink:['照片洗出来，你会先寄给谁？','Who would you send the print to first?'],
  together:['你们最近一张合照是什么时候拍的？找出来看看。','When was your last photo together? Can you find it?'],
  tip:['翻翻最近的相册，你更常点开风景还是朋友的脸？','Which photos do you reopen more often, views or faces?'],
  starter:['只剩一张胶片，留给风景还是一起旅行的人？','One frame left. A view or the people you are with?'],
  heading:['旅行里最后一张照片','The last photo of the trip'],
  story:['那天你把镜头对准了谁？现在还会翻出来看吗？','What did you point your camera at? Do you revisit the photo?']
 },
 {
  id:'live',lane:'play',tag:'culture',
  theme:['只有一首歌','One song live'],
  title:['只为一首歌，去听现场吗？','Go to a gig for just one song?'],
  setup:['小场地，票价 120 元，离家步行十分钟。整晚的歌，你只听过一首，但特别喜欢。','A small gig ten minutes away, ¥120 a ticket. You know just one song and love it.'],
  twist:['票价没变。乐队说今晚整场都要重新编曲，那首歌也会换成慢版。','Same ticket. The band is rearranging the whole set, including a slow version of your favourite.'],
  conditions:[['熟悉的版本','Familiar version'],['全新慢版','New slow version']],
  options:[['买票','Go'],['在家听','Stay home']],
  rethink:['听现场的时候，你最期待跟唱还是被惊到？','Do you go to sing along or to be surprised?'],
  together:['有哪首歌，你愿意陪对方去听一次现场？','Which song would you go hear live together?'],
  tip:['下次买票前，先找一段这个场地的现场录音听听。','Try a live recording from this venue before booking.'],
  starter:['哪首歌值得你为它单独买一张票？','Which one song could sell you a concert ticket?'],
  heading:['我为一首歌去看了场演出','I went for one song'],
  story:['等到那首歌时，现场和耳机里有什么不同？','When the song came on, what felt different from listening at home?']
 },
 {
  id:'lamp',lane:'play',tag:'home',
  theme:['搬家的纸箱','Moving boxes'],
  title:['搬家多花 60 元，带走旧台灯吗？','Pay ¥60 extra to move your old lamp?'],
  setup:['新住处有灯。这盏也好好的，只是要单独打包。楼下邻居正好愿意接手。','The new place has a lamp. Yours works but needs a separate box. A neighbour would gladly take it.'],
  twist:['准备打包时，发现灯底写着你第一次租房的日期，是当年室友的字。','Under the base you spot the date of your first lease, written by your old flatmate.'],
  conditions:[['普通旧灯','An old lamp'],['室友的字迹','A handwritten date']],
  options:[['带走','Pack it'],['送邻居','Give it away']],
  rethink:['拍下那行字，再送走灯，你会舍得吗？','Would a photo of the date make it easier to let go?'],
  together:['要是只能替对方留一件旧东西，你会挑哪件？','If you could save one thing for each other, what would it be?'],
  tip:['搬家时，什么东西总能占到最后一点空位？','What always gets the last bit of space in your moving box?'],
  starter:['搬过好几次家，你还带着哪件不贵的旧东西？','What small thing has moved with you every time?'],
  heading:['每次搬家都带着的东西','The thing I always take along'],
  story:['从哪里带到哪里？它在新家有了什么位置？','Where did it travel from, and where is it now?']
 },
 {
  id:'pot',lane:'eat',tag:'convenience',
  theme:['火锅的最后一口','The last bite'],
  title:['最后一颗虾滑，再加一份吗？','One shrimp ball left. Order another plate?'],
  setup:['两个人吃火锅，都想再吃两口。加一份要 32 元，有八颗。','You both want a few more bites. Another plate costs ¥32 for eight shrimp balls.'],
  twist:['店员说现在也能点半份，四颗 16 元。你们的胃口没变。','The waiter offers half a plate, four for ¥16. You are just as full as before.'],
  conditions:[['只能点八颗','Eight only'],['能点四颗','Four available']],
  options:[['再加一份','Order more'],['就吃到这','Stop here']],
  rethink:['如果能自己写数量，你会点几颗？','How many would you order if you could pick the number?'],
  together:['最后这一颗，谁负责把它分成两半？','Who gets to split the last one in two?'],
  tip:['下次点单时，哪道菜最希望有半份？','Which dish would you love to order by the half plate?'],
  starter:['两个人吃火锅，最希望哪道菜能点半份？','Which hotpot dish needs a half portion?'],
  heading:['那顿刚好吃完的火锅','Just enough hotpot'],
  story:['你们怎么点的？最后加的那份吃完了吗？','What did you order? Did you finish that last plate?']
 },
 {
  id:'detour',lane:'roam',tag:'outdoors',
  theme:['拐进小巷','A side street'],
  title:['多走二十分钟，去看一棵树吗？','Walk 20 extra minutes to see one tree?'],
  setup:['巷子深处有棵很大的银杏。今天时间充裕，路过的人说叶子刚开始变黄。','A huge ginkgo stands down a side street. You have time. Its leaves are only just turning yellow.'],
  twist:['朋友刚从树下发来一张照片。整棵树已经金黄，绕路时间还是二十分钟。','A friend sends a photo from under the tree. It is already bright gold. Still a 20-minute detour.'],
  conditions:[['刚泛黄','Just turning'],['满树金黄','Golden canopy']],
  options:[['绕过去','Take a look'],['走原路','Keep going']],
  rethink:['只差几天的风景，值得再跑一趟吗？','Would you come back a few days later for the colours?'],
  together:['你知道哪条绕点路也值得走的小街？带对方去一次吧。','Which side street is worth a detour? Take each other there.'],
  tip:['绕路的那二十分钟本身，你会喜欢吗？','Would you enjoy the extra walk itself?'],
  starter:['你曾为了看什么，故意绕过一段路？','What was worth a detour on foot?'],
  heading:['我专门绕过去看的风景','Worth the detour'],
  story:['多走了多久？路上有没有比目的地更好的发现？','How far out of the way was it? Did anything on the walk surprise you?']
 },
 {
  id:'clay',lane:'play',tag:'first-try',
  theme:['歪歪的杯子','A wonky cup'],
  title:['第一次做陶杯，让老师帮忙吗？','Let a teacher fix your first clay cup?'],
  setup:['杯口有点歪，照样能用。老师可以在烧制前帮你修圆，只能烧这一个。','The rim is crooked but usable. The teacher can round it out before firing. You only get one cup.'],
  twist:['手感和用途都没变。这次你打算把它当作生日礼物送给最好的朋友。','Same cup and same feel. This time it will be a birthday gift for your best friend.'],
  conditions:[['自己用','For yourself'],['送给朋友','For a friend']],
  options:[['修圆一点','Round it'],['留点歪','Keep the wobble']],
  rethink:['收到礼物的人，会和你选的一样吗？','Would the recipient make the same choice?'],
  together:['猜猜对方想收到哪只杯子。你猜对了吗？','Which cup did you think your friend would want? Were you right?'],
  tip:['你最想保留在手作里的，是哪一道痕迹？','What trace of the making would you keep?'],
  starter:['送人的手作有点歪，要不要请老师修一下？','Would you fix a handmade gift with a crooked rim?'],
  heading:['第一次做的那只杯子','My first handmade cup'],
  story:['做的时候出了什么小意外？后来谁在用它？','What surprised you as you made it? Who uses the cup now?']
 }
];
export const promptFor=id=>prompts.find(p=>p.id===id);
export function rotationIndex(size,now){
 const day=Math.floor((now-Date.UTC(2026,11,29,16))/86400000);
 return ((day%size)+size)%size;
}
export function dailyPrompt(now=Date.now()){
 return prompts[rotationIndex(prompts.length,now)];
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
