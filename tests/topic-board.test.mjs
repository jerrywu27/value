import test from "node:test";import assert from "node:assert/strict";
import {topicLens,topicId,chooseTopicLanes,TOPIC_LIMITS} from "../src/topic-board.js";
import {boardRoute,topicRoute,parseTopicRoute,exactPrompt,promptFor} from "../public/topic-prompts.js";
import {validBoard} from "../public/topics.js";
const row=(id,category,count,n=0,multi=0,title="a clue")=>({id,category,title,currency:"CNY",subcategory:"",created_at:"2026-01-01 00:00:00",bid_count:count,activity:JSON.stringify({n,multi,latest:"2026-01-01 00:00:00"}),author_hash:"private",ask_minor:333333,content:"private",owner_hash:"private"});
test("scope is bounded/canonical; reject duplicate or arbitrary query fields",()=>{
  for(const [q,want] of [["","all"],["lens=goods","goods"],["lens=ideas","ideas"],["lens=__proto__",null],["lens=goods&lens=ideas",null],["q=other",null]])assert.equal(topicLens(new URLSearchParams(q)),want);
  assert.equal(topicId(new URLSearchParams("id=a-B_1")),"a-B_1");for(const q of ["id=.","id=x&id=y","id=x&guess=5",""])assert.equal(topicId(new URLSearchParams(q)),null);
});
test("lane selection is actual reveal threshold, visible multi-identity observation, diverse and no raw data",()=>{
 const rows=[
  row("g1","闲置好物",5,2,1),row("g2","闲置好物",5,5,1),row("s1","技能服务",5,20,1),row("i1","奇怪需求",5,2,1),
  row("p1","奇怪需求",4,20,1),row("price","奇怪需求",0,0,0,"售价 888 元"),
  row("o1","闲置好物",5,20,0),row("o2","技能服务",5,0,0)];
 const lanes=chooseTopicLanes(rows);
 assert.deepEqual(new Set(lanes.discussing.map(x=>x.category)),new Set(["闲置好物","技能服务","奇怪需求"]));
 assert.equal(lanes.discussing.find(x=>x.id==="s1").capped,true);
 assert.deepEqual(lanes.pending,[{id:"p1",title:"a clue",category:"奇怪需求",subcategory:"",currency:"CNY",state:"pending",bidCount:4}]);
 assert.equal(lanes.opening.find(x=>x.id==="o1").multipleVoices,false);
 assert.ok(!/author_hash|ask_minor|333333|owner_hash|private|content/.test(JSON.stringify(lanes)));
 assert.equal(validBoard({lens:"all",windowDays:7,checkedAt:"2026-01-01T00:00:00Z",limits:TOPIC_LIMITS,lanes},"all"),true);
 assert.equal(validBoard({lens:"goods",windowDays:7,checkedAt:"2026-01-01T00:00:00Z",limits:TOPIC_LIMITS,lanes},"goods"),false);
 assert.equal(validBoard({lens:"all",windowDays:7,checkedAt:"2026-01-01T00:00:00Z",limits:TOPIC_LIMITS,lanes:{...lanes,pending:[{...lanes.pending[0],commentCount:2}]}},"all"),false);
});
test("topic links and exact category prompts cannot carry arbitrary user text or overwrite cross-category instructions",()=>{
 assert.deepEqual(parseTopicRoute(boardRoute("ideas")),{kind:"board",lens:"ideas"});
 assert.deepEqual(parseTopicRoute(topicRoute("a-b","idea-first","ideas")),{kind:"post",id:"a-b",prompt:"idea-first",lens:"ideas"});
 assert.equal(parseTopicRoute("#topics?lens=goods&lens=ideas"),null);
 assert.equal(parseTopicRoute("#topic=a&prompt=evil"),null);
 assert.equal(parseTopicRoute("#topic=a&lens=all&private=x"),null);
 assert.equal(exactPrompt("闲置好物","idea-first"),null);
 assert.equal(promptFor("闲置好物","idea-first")[0],"goods-condition");
 assert.throws(()=>topicRoute("a/b","idea-first","ideas"));
});
