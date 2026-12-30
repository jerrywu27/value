// Only public display copy belongs here. The longer editorial and its citations stay off the home JS path.
export const guides=[
 {id:'secondhand-phone',tag:['二手数码','Secondhand tech'],title:['换过电池的二手 iPhone，还值得买吗？','A used iPhone with a replaced battery: still worth buying?'],hook:['外观像新机，不代表你能接手用。见面先核对什么？','A spotless phone can still be unusable to its next owner. What should you check in person?'],starter:['二手手机换过电池，你会当面检查哪些东西？','Which checks matter on a used phone?'],short:['二手手机验机','Check a used phone']},
 {id:'one-painting',tag:['周末去处','A day out'],title:['只为《清明上河图》，值得专程跑一趟吗？','Travel for one painting, or explore the scroll from home?'],hook:['馆藏、数字高清和当天展出的原作，是三件不同的事。','In the collection, online in detail, and on the wall today are three different things.'],starter:['你会为了哪一幅画专程去看展？','Would you travel to see just one painting?'],short:['为一幅画出门','Travel for a painting']},
 {id:'tent-fit',tag:['初次露营','First camp'],title:['双人帐篷，真能住下你们俩和两只背包吗？','A two-person tent: space for two people and two packs?'],hook:['先别争租还是买。地垫怎么摆、包放哪里，会直接改变选法。','Before you rent or buy, check where the sleeping pads and packs actually fit.'],starter:['两个人第一次露营，帐篷的空间怎么选？','How much tent space did two of you need?'],short:['两个人选帐篷','Fit a tent for two']}
];
export const guideUrl=(id,lang)=>guides.some(g=>g.id===id)?'/life/check/'+id+'?lang='+(lang==='en'?'en':'zh-CN'):null;

// A hypothetical shared prompt, never a source, vote or firsthand account.
export const queuePrompt={id:'queue',starter:['为了一碗招牌面，你最多愿意等多久？','How long would you wait for the house special?']};
