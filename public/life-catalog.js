// Original editorial questions. No invented posts, rankings, venues or user metrics.
import {editionBy} from './life-editions.js';
export const lanes={eat:['吃点什么','Food'],roam:['出门乱逛','Outside'],play:['在家也有戏','At home']};
export const moods={again:['下次还来','Would repeat'],twist:['我改了一招','My remix'],skip:['这次翻车','It flopped']};
const raw=[
['crunch','eat','脆','外卖盒里的薯条，如何保住最后一声咔嚓？','Can takeaway fries keep their last crunch?','把同一份分到两个盘子：一边摊开，一边堆起。先别争，听第一口。','One batch, two plates: spread some fries out and pile the others up. Listen to the first bite.','我家最管用的不是神器，是……','My unexpected trick was…'],
['colour-walk','roam','橙','不按导航，今天跟着橘色散步','Take a walk using orange as your compass','从橘子、旧招牌、夕阳里任选一个当开头。在公共步道找三个同色但完全不搭的东西。','Start with an orange, a sign or sunset. Find three things in that colour that have nothing else in common, staying on public paths.','最离谱的同色组合','The strangest colour match'],
['sound-stage','play','响','不给电影画面，只给朋友听三秒钟','Make a three-second movie without a camera','钥匙碰杯底、纸袋揉一下、抽屉慢慢关。挑两种日常声音，让朋友猜一段剧情。','Keys against a cup, a paper bag crinkling, a drawer sliding shut. Pick two everyday sounds and let a friend guess the plot.','音效道具竟然是……','The sound effect was actually…'],
['fridge-encore','eat','拼','给冰箱边角料办一场谢幕宴','Give the odds and ends in your fridge an encore','挑两样还新鲜的食材，给它们起个夸张菜名。菜名和口感谁先露馅？','Pick two fresh ingredients you already have and give the dish an over-the-top name. Which gives it away first: the name or the taste?','菜名：很贵。吃完：……','Menu name: fancy. Verdict: …'],
['bench-radio','roam','坐','一张长椅，能不能听出整条街？','Can one bench tell the story of a street?','找个能停留的公共位置，记下三种环境声，不拍人也不录别人说话。把它们排成一份街头歌单。','From a public seat, notice three ambient sounds without recording people. Give this street its own three-track playlist.','第一首叫……','Track one is called…'],
['house-olympics','play','叠','家里最冷门的比赛：哪只袜子最会站？','The least official sport: standing up a sock','卷一只袜子，让它不靠外物站起来。可以改折法，不能改重力。','Roll a sock and stand it upright without props. You can change the fold, not gravity.','我的土办法','My low-tech method'],
['snack-cut','eat','切','同一个苹果，切法能不能换个口感？','Can the cut change how an apple feels?','同一个苹果，一份薄片一份小块，盲选第一口。说一个具体感受，不用写美食作文。','Use slices and small chunks from the same apple. Try one of each. One real texture detail beats a glowing review.','这口更像……','This bite felt more like…'],
['micro-holiday','roam','游','下楼十分钟，给平常路寄张明信片','Send a postcard from ten minutes away','挑一个经常路过却没认真看过的小细节。只描述它，不写住址和精确定位。','Find one small detail you usually walk past. Describe it without sharing an address or precise location.','如果旁边有一块景区牌……','If this had a tourist plaque…'],
['one-prop','play','演','一张白纸，演一个不露脸的小剧场','Give one sheet of paper a leading role','用一张纸折、卷或揉出一个角色，让它和桌上的另一件东西发生一点误会。','Fold, roll or scrunch a sheet of paper into a character. Give it a disagreement with something else on your desk.','下一幕会怎样','What happens in act two?']];
export const topics=raw.map(([id,lane,mark,z,e,az,ae,qz,qe])=>({id,lane,mark,title:[z,e],lead:[az,ae],pitch:[qz,qe]}));
export const openTopics=Object.entries(lanes).map(([lane,l])=>({id:'open-'+lane,lane,mark:'✷',title:({eat:['随手吃记','Food notebook'],roam:['出门随手记','Outside notebook'],play:['室内随手玩','At-home notebook']})[lane],lead:['自由话题。不用跟题，说说你刚试过的东西。','Open notebook. No challenge required: tell us about something you just tried.'],pitch:['你的版本会是什么？','What is your version?']}));
export const topicBy=id=>[...topics,...openTopics].find(x=>x.id===id)||editionBy(id);
export const lang=s=>s==='en'?'en':'zh-CN';
export const urlFor=(id,loc)=>'/life/'+(id||'')+'?lang='+lang(loc);
export const flagReasons={privacy:['隐私或联系方式','Privacy or contact details'],abuse:['骚扰或伤害','Abuse or harm'],spam:['广告或误导','Spam or misleading'],other:['其他问题','Other concern']};
export const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
export const safeText=(s,max,min=0)=>{if(typeof s!=='string')return null;const v=s.normalize('NFC').trim();return v.length<min||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v)||/(?:https?:\/\/|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:微信|wechat|手机号|电话)\s*[:：]|(?:^|\D)1[3-9]\d{9}(?:\D|$))/i.test(v.normalize('NFKC'))?null:v;};
