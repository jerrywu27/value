// Stable, self-selected facets. Never derived from a device or its behaviour.
export const facets=Object.freeze({
 food:['吃点好的','Food finds','interest'],outdoors:['走走户外','Outdoors','interest'],
 tech:['数码日用','Everyday tech','interest'],culture:['逛展与文化','Arts & culture','interest'],
 home:['居家灵感','At home','interest'],secondhand:['二手好物','Secondhand','interest'],
 budget:['精打细算','On a budget','lens'],time:['时间值不值','Time well spent','lens'],
 convenience:['少费心','Less hassle','lens'],durability:['长期耐用','Built to last','lens'],
 'first-try':['第一次尝试','First-timer','lens'],repair:['修还是换','Repair or replace','lens']
});
export const isFacet=k=>typeof k==='string'&&Object.hasOwn(facets,k);
export const tagList=v=>Array.isArray(v)&&v.length<=3&&v.every(isFacet)&&new Set(v).size===v.length?[...v]:null;
export const tagUrl=(tag,loc)=>'/?lang='+(loc==='en'?'en':'zh-CN')+'&tag='+encodeURIComponent(tag)+'#home';
