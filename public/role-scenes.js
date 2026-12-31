// Each row supplies four concrete actions in role order. The UI varies their positions.
const scene=(beat,question,zh,en)=>({beat,question,actions:zh.map((v,k)=>[v,en[k]])});
const role=(name,signal,line,gift,edge)=>({name,signal,line,gift,edge});

export const pals={
 scenes:[
  scene(['14:05 · 取蛋糕','14:05 · The cake'],['盒子一歪，蛋糕上的「生日快乐」只剩一个「快」。你先干嘛？','The cake slid sideways. “Happy Birthday” now just says “Ha”. First move?'],
   ['问店员借把刮刀，试着抢救一下','跟订蛋糕的人说「别急，我来」','发群里「蛋糕催你快许愿」','去隔壁买一盒泡芙，叠成生日塔'],
   ['Ask for a spatula. Try a repair','Tell the friend who ordered it “I’ve got you”','Send a photo captioned “Ha. Exactly.”','Stack cream puffs into a birthday tower']),
  scene(['15:10 · 到店','15:10 · Check-in'],['到店才发现，六人包厢订成了明天。寿星看着你。','Six of you arrive. Your private room is booked for tomorrow. Everyone looks at you.'],
   ['打两通电话，找步行能到的空桌','悄悄问寿星，还想热闹还是想安静','举手宣布「好消息，明天也有局」','提议买点吃的，去河边办场野餐'],
   ['Call around for a table within walking distance','Quietly check if they want a crowd or some peace','Announce “Great news, we’re going out tomorrow too”','Pitch a riverside picnic with takeaway']),
  scene(['16:20 · 刚坐下','16:20 · Settling in'],['寿星带来一位新朋友。大家都在聊大学糗事，只有对方在剥橘子。','A new friend is peeling an orange while everyone else swaps college stories.'],
   ['递过菜单，请对方和我一起选饮料','挪过去聊聊刚才看到的同款手机壳','把自己的糗事讲成一道真假竞猜题','问大家要不要玩一轮现场拍照寻宝'],
   ['Split the job of picking drinks with them','Go over and compare our matching phone cases','Turn my worst story into a true-or-false game','Suggest a quick photo scavenger hunt']),
  scene(['18:00 · 许愿前','18:00 · Make a wish'],['寿星小声说「千万别让全店给我唱歌」。你把蜡烛拿过来……','“Please don’t let the whole place sing.” You pick up the candles and…'],
   ['先去门口拦住拿音响的店员','问一句「要不就咱俩在这儿许愿？」','带头表演一场完全静音的生日歌','提议出门找个能看到夕阳的地方许愿'],
   ['Catch the server before the speaker comes out','Ask if they’d like a quiet wish with just me','Conduct a completely silent birthday song','Find a sunset spot outside for the wish']),
  scene(['20:40 · 散场前','20:40 · Nearly over'],['还有半小时就得走了。寿星说「今天总觉得少了点什么」。','Half an hour left. “It feels like we’re still missing something.”'],
   ['翻出之前说好要拍的六人合照清单','拉到一旁问「在等谁的消息吗？」','颁发今日大奖「最坚强的蛋糕」','带大家钻进街角那台复古大头贴机'],
   ['Check the list of group photos we promised to take','Ask privately “Waiting to hear from someone?”','Present today’s award for Most Resilient Cake','Take everyone into the vintage photo booth']),
  scene(['23:12 · 到家','23:12 · Home'],['群里弹出一句「今天真亏有你」。你最可能怎么回？','A message pops up. “We couldn’t have done today without you.” Your reply?'],
   ['「人齐了没？到家的扣个 1」','私聊寿星「今天有玩开心吗？」','把那个「快」字做成群表情包','「下次要不要坐夜班船去看日出？」'],
   ['“Roll call. Send a 1 if you’re home”','Text the birthday friend “Did you enjoy it?”','Turn the surviving “Ha” into a group sticker','“Night ferry for sunrise next time?”'])
 ],
 tie:scene(['加映 · 一年后','Encore · A year later'],['翻到那天的合照，你最想听朋友提起哪件事？','Looking back at the group photo, what would you love friends to remember?'],
  ['那天出那么多状况，居然一件都没耽误','你记得我不爱被围着唱生日歌','那个梗我们到现在还在用','要不是你，我们哪会发现那个地方'],
  ['So many mishaps and we still pulled it off','You remembered I hate being sung to','We still use that joke','We’d never have found that place without you']),
 roles:[
  role(['兜底水獭','The Fixer Otter'],['先解决麻烦','Fix the problem'],['我的 Plan B，也有 Plan B。','Even my backup plan has a backup.'],
   ['你给朋友的安全感很具体。桌子没订上时，别人还在互相道歉，你已经找到了下一家。','Your care looks like a confirmed booking. While the others are still apologising, you can see a way forward.'],
   ['下次先把找车这件事交出去。局是大家的，你也得吃上第一口热菜。','Hand off the ride home next time. You deserve to eat while the food is hot.']),
  role(['接话小兔','The Listener Bunny'],['先照顾感受','Check in first'],['你刚才那句话，是不是没说完？','Were you about to say something?'],
   ['一桌人笑得正响，你还能听见旁边那句没说完的话。和你出门，朋友可以临时改口。','Even in a noisy room you catch the unfinished sentence. Friends can change their minds around you.'],
   ['轮到你想早点走时，直接说出来。别等别人也读懂你的眼神。','If you want to leave early, say so. Your friends may miss a look you would have caught.']),
  role(['造梗小狗','The Comic Pup'],['把尴尬变笑点','Find the funny side'],['先别收拾，这张能当群头像。','Wait. That’s our next group photo.'],
   ['你知道怎么让一场意外变成只有这群人才懂的笑话。下次群聊冷掉，一张老图就能把大家叫回来。','You turn a mishap into an inside joke. One old photo from you can bring a quiet group chat back to life.'],
   ['如果当事人还没笑，先把梗留在草稿箱。等对方自己提起再发也来得及。','If the person involved isn’t laughing yet, keep that meme in drafts until they bring it up.']),
  role(['探路狐狸','The Scout Fox'],['临时换个玩法','Try a new route'],['来都来了，拐进去看看？','We’re here. Shall we take the side street?'],
   ['你看到计划落空，会先想到突然空出来的两小时。朋友跟着你，常常记住了计划表上没有的那一站。','A cancelled plan gives you two free hours. Friends remember the stop that never made the itinerary.'],
   ['临时加一站前，问问大家的脚还行不行。也给想直接回家的人留个出口。','Check for tired feet before the next detour. Give people a comfortable way to head home.'])
 ],
 pairs:{
 '00':['双保险','Two backups','一人订位，一人管交通。两个人都别再做一份完整攻略。','One books the table, one handles transport. Skip the duplicate plans.'],
 '01':['靠谱后援团','The support crew','一个确认还有没有位置，一个确认大家还想不想去。先问人，再订位。','One checks tables, one checks moods. Ask first, book second.'],
 '02':['救场双人组','The rescue act','一个修蛋糕，一个给事故起名。记得给修蛋糕的人也留张合照。','One repairs the cake, one names the disaster. Get the fixer into the photo too.'],
 '03':['有退路的冒险家','The safe detour','一个敢拐进小巷，一个知道末班车几点开。约好返程时间，中间随便逛。','One finds the alley, one knows the last train. Set a return time and roam.'],
 '11':['互相等开口','After you, after you','两个人都在问对方想吃什么。今天每人先报一家，猜拳决定。','You both ask what the other wants. Name one place each and toss a coin.'],
 '12':['笑点和分寸','Comic timing','一个接梗，一个看脸色。对方递来橘子的时候，就知道该换话题了。','One has the joke, one reads the room. Pass an orange to call for a new topic.'],
 '13':['小众路线定制','A custom detour','一个发现新店，一个记得对方不吃辣。下次互换任务，看看谁猜得更准。','One spots a new place, one remembers who skips chilli. Swap jobs next time.'],
 '22':['人形弹幕','Live commentary','你俩能把等位排成脱口秀。下回给这场演出取个只有你们懂的名字。','Your queue is a comedy show. Give the next one a title only you two get.'],
 '23':['番外制造机','Bonus episode','一个提议去怪地方，一个能把经历讲成段子。回家前互相选一张封面照。','One finds a strange place, one tells the story. Pick a cover shot for each other.'],
 '33':['永远在转角','One more corner','都想再走一条街。出发前先约好，谁喊累就在哪儿坐下。','You both want one more street. Agree to sit down the moment either asks.']
 }
};

export const joy={
 scenes:[
  scene(['周五晚 · 60 元','Friday · ¥60'],['忙了一周，多出 60 元犒劳自己。你想怎么花？','You have ¥60 left for a Friday treat. Where does it go?'],
   ['打车回家，早四十分钟躺下','去看一场只放今晚的露天电影','换掉那把一开就卡的伞','买两份夜宵，去找最近加班的朋友'],
   ['A taxi and 40 more minutes on the sofa','A one-night outdoor movie','Replace the umbrella that always jams','Bring dinner for two to a friend working late']),
  scene(['周六早 · 100 元','Saturday · ¥100'],['出门玩一天。下面四笔钱只能批一笔，你批哪笔？','A day out. You can approve one ¥100 extra. Which one?'],
   ['直达车票，省下一趟换乘','船票，去一座没上过的小岛','一只不磨肩的轻便背包','替来找我的朋友出路费'],
   ['A direct train to skip a transfer','A boat to an island I’ve never visited','A shoulder-friendly daypack','Pay for my friend’s trip to meet me']),
  scene(['午后 · 80 元','Afternoon · ¥80'],['市集送了你一张 80 元的券，日落前用掉。你在哪儿停下？','An ¥80 market voucher expires at sunset. Where do you stop?'],
   ['跑腿寄存处，两手空空逛到晚上','吹玻璃体验摊，做出来歪点也行','手作摊，挑只每天喝水的杯子','老字号，买盒家里人爱吃的点心'],
   ['Bag delivery, so my hands are free','Try glassblowing, even if it turns out wonky','Pick a cup I’ll use every morning','Take home my family’s favourite pastries']),
  scene(['傍晚 · 40 元','Dusk · ¥40'],['小吃街四家都卖 40 元一份的面。你会走进哪家？','Four noodle shops charge ¥40. Which gets your order?'],
   ['能提前下单，到店刚好出锅','菜单只有「老板今天想吃的」','尝过很多次，汤底从没失手','两只小碗，可以跟朋友换着吃'],
   ['The one that cooks while I’m on my way','The menu just says “Chef’s craving”','My regular spot with reliably good broth','Two small bowls for swapping with a friend']),
  scene(['周日 · 200 元','Sunday · ¥200'],['抽到 200 元周末大奖，只能从这四样里挑一件。','You win one ¥200 weekend prize. Which do you take?'],
   ['两小时保洁，周日下午归我了','一张即兴喜剧首演票','试躺过三次的那只枕头','一套能约朋友来家里玩的桌游'],
   ['Two hours of cleaning and my afternoon back','A seat at an improv premiere','The pillow I’ve tried three times','A board game for hosting friends']),
  scene(['月底 · 翻账单','Month’s end · Receipts'],['都是 120 元，下面哪张小票你最不可能后悔？','Four receipts for ¥120 each. Which would you regret least?'],
   ['帮我省掉一个周末的搬家打包费','第一次在海上看日出的船费','穿了两年还很舒服的帆布鞋','老朋友难得聚齐时加的那盘菜'],
   ['Movers who saved me a weekend of packing','My first sunrise at sea','Canvas shoes still comfy after two years','An extra dish at a rare reunion'])
 ],
 tie:scene(['最后一票 · 只能续一项','Last vote · Keep just one'],['明年的快乐预算，只留一类不打折扣。你保哪类？','Next year, only one treat keeps its full budget. Pick it.'],
  ['把麻烦交给别人，换回自己的时间','给没试过的事留张门票','天天用的东西，买个真正顺手的','和在乎的人，多见一次面'],
  ['Pay to get time back','Keep a ticket for something new','Make an everyday object a joy to use','See my favourite people more often']),
 roles:[
  role(['时间买手','Time Buyer'],['换回空闲','Buy back time'],['花钱买到的周日，谁也别安排。','Nobody gets to book the Sunday I just bought.'],
   ['你会把价签换算成少等的分钟数、少拎的袋子。对你来说，早一点到家就能多过一小段自己的生活。','You read price tags in minutes saved and bags left behind. Arriving home early buys you a small stretch of life to yourself.'],
   ['别让省下的半小时又被琐事填满。下次给这段时间起个名字，比如「阳台发呆」。','Give that saved half hour a name like “watching the clouds” before chores swallow it up.']),
  role(['回忆富翁','Memory Collector'],['买一次经历','Collect experiences'],['这钱花完，够我讲三年。','That bought me three years of stories.'],
   ['你更愿意为一段以后能讲出来的经历留预算。看完就散场也没关系，你喜欢那句「我头一回」。','You make room for a story you can tell later. The event can end in an hour and you still get a first to remember.'],
   ['抢票前想一想，如果不能拍照也不能发动态，你还想去吗？','Before booking, ask if you would still go without photos or posts.']),
  role(['日常升级派','Everyday Curator'],['改善日常','Improve daily life'],['用到第一百次，还得夸自己会买。','On use number 100 I’ll still be glad.'],
   ['你很在意日常生活里那一点摩擦。伞不卡、包不勒、枕头高度刚刚好，才是会天天兑现的快乐。','You notice tiny daily snags. A smooth umbrella, easy straps and the right pillow pay you back every morning.'],
   ['要是已经翻了三晚测评，先写下最想改善的一件事。其他参数可以先放过。','After three nights of reviews, name the one annoyance you want gone. Let the other specs wait.']),
  role(['快乐投喂员','Joy Bringer'],['和人分享','Share the moment'],['好吃的东西，我脑子里自带收件人。','Every good snack has a name on it.'],
   ['同样一份快乐，你愿意为多一双筷子付钱。你给一次见面找理由的本事，可能就藏在一盒点心里。','You’ll pay for another pair of chopsticks at the table. A box of pastries can be your way of making a reunion happen.'],
   ['下一份先挑自己最爱的口味。一起吃，当然也要算上你。','Choose your own favourite flavour next time. You belong at that table too.'])
 ],
 pairs:{
 '00':['不排队联盟','No queues','你们都想把时间省下来。提前点好菜，空下来的半小时就一起发呆。','Preorder dinner and spend the saved half hour doing nothing together.'],
 '01':['快进到精彩','Skip to the good part','一个想省时间，一个想多体验。选直达车，把省下的时间留给没去过的夜市。','Take the direct line and put the spare time into a new night market.'],
 '02':['省心合伙人','An easier everyday','一个嫌麻烦，一个看重顺手。合买常用的东西前，先各说一件最烦的家务。','Name your most annoying chore before shopping for something you’ll both use.'],
 '03':['见面优先','Meet halfway','一个要省路程，一个要多见面。下次约在两人通勤线的交点。','One values time, one values company. Meet where your routes cross.'],
 '11':['故事批发商','Two storytellers','你俩容易把周末排满。每人报一个第一次，剩下的下次再约。','Pick one first each. Keep the rest for another weekend.'],
 '12':['玩过还带走','Bring it home','一个要经历，一个要好用。一起学做杯子，以后每杯水都能提起这一天。','Make cups together. You get an experience and a souvenir you can use.'],
 '13':['回忆拼桌','Shared stories','一个想试新鲜，一个想找人分享。轮流选一家都没去过的小店。','Take turns picking a place neither of you has tried.'],
 '22':['试用搭档','Test partners','都在乎能用多久。下次互借一件最满意的日用品，看看谁先被种草。','Swap a favourite everyday item and see who gets won over first.'],
 '23':['合用刚刚好','Made for two','一个会挑东西，一个会找人一起用。把挑了很久的锅变成一次饭局。','One picks the pan, one gathers the people. Cook together.'],
 '33':['互相投喂','Treat exchange','都习惯先替别人想。下次各带一样自己最爱吃的，交换一半。','Bring your own favourite treats and trade half.']
 }
};
export const stories={pals,joy};

// Private interpretations of two recurrent tendencies within ONE attempt.
// These lines do not go on the public role card or the two-person comparison.
export const blends={
 pals:{
  '01':['你会把「大家都方便吗」问两遍。一次问时间地点，另一次，是想给那个勉强说行的人留个改口的机会。','You check twice. First for a time and place, then to give a hesitant friend room to change their mind.'],
  '02':['你的拿手戏是手上没停，嘴上还能接个梗。大家笑完一轮才发现，你连麻烦也顺手解决了。','Your hands keep working while you crack a joke. The table finishes laughing and finds the problem solved.'],
  '03':['你喜欢临时起意，也舍得花力气让它成行。最像你的两句话可能是「要不试试？」和「我查过了，能去」。','You like a spontaneous idea with a route to make it happen. “What if?” can quickly turn into “I checked. We can.”'],
  '12':['你会在两种声音之间切换。人多时把尴尬接成一个梗，安静下来又会单独问朋友「刚才还好吗？」','You can switch between a joke for the whole table and a quiet “How was that for you?” afterwards.'],
  '13':['你会因为一个人的小愿望，临时给整群人换条路线。你的好点子常常是从听别人说话开始的。','One small wish can make you reroute a whole afternoon. Your ideas often start with listening.'],
  '23':['你是那种会说「这主意有点离谱，所以更要去」的人。出门前负责起意，回来还能把故事讲出续集。','You can pitch an unlikely detour and come back with a story that keeps getting sequels.']
 },
 joy:{
  '01':['你愿意省掉赶路的时间，再把整晚花在一件没试过的事上。对你来说，值得等的得是正片，别是排队。','You’d shorten the commute to spend all night trying something new. Save the waiting for the main event.'],
  '02':['你的两种快乐都在消灭日常的小麻烦。一种让事情少占半小时，一种让天天碰到的东西顺手一点。','Your treats fix two everyday frictions. One frees up time and one makes familiar objects easier to live with.'],
  '03':['你愿意给自己买一点空闲，也愿意把空闲留给重要的人。有时候，花钱省事是为了腾出一顿饭的时间。','You buy time back and make room for people. Sometimes convenience buys a whole dinner together.'],
  '12':['你既想带走一段故事，也希望它以后用得上。亲手做一只天天喝水的杯子，大概能让你快乐两次。','You like a story and something useful to take home. Making a cup you drink from daily might delight you twice.'],
  '13':['一张新鲜体验的门票很诱人。要是旁边还能多留一个座位，这笔钱在你心里又值了一点。','A ticket to something new appeals to you. A spare seat for a friend makes it even better.'],
  '23':['你会留意什么东西用着舒服，接着想到谁也用得上。你的礼物清单很可能来自自己的回购记录。','You notice what works, then who else could use it. Your own repeat orders could double as a gift list.']
 }
};
