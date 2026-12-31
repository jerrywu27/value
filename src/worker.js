import {fieldPage,isField} from './field-page.js';
import {entryId} from './life-opening.js';
import {productionFetch} from "./release-router.js";
import {isLife,lifePage} from './life-page.js';
import {isMuseum,renderMuseum} from "./museum-page.js";
import {isCaseShare,renderCaseShare} from "./case-share.js";
import app,{json} from "./index.js";
import migrations from "./preview-schema.js";

// Only the preview binding can enter this path. Never fall back to a real DB
// when a sandbox is misconfigured, even if an extra binding is present.
export default {
  async fetch(request, env) {
    if (!env.PREVIEW_COMMUNITY && !env.COMMUNITY_MODE) return productionFetch(request, env);
    if (!env.PREVIEW_COMMUNITY || env.COMMUNITY_MODE !== "sandbox") {
      return Response.json({error:"PREVIEW_CONFIGURATION"}, {status:503});
    }
    // Editorial-only shares must never initialize a Durable Object or persist a view.
    if(isLife(new URL(request.url).pathname)&&!entryId(new URL(request.url).pathname)&&!isField(new URL(request.url).pathname))return lifePage(request,true);
    if(isMuseum(new URL(request.url).pathname))return renderMuseum(request,true);
    if(isCaseShare(new URL(request.url).pathname))return renderCaseShare(request,true);
    const ns = env.PREVIEW_COMMUNITY;
    const url=new URL(request.url),demo=url.pathname.startsWith("/api/practice-demo/"),duelDemo=url.pathname.startsWith("/api/practice-duel-demo/");
    let response;
    if(demo){
      // Isolated, immutable factory walkthrough. Never import ordinary preview rows,
      // route mutations or forward a visitor identity to this distinct object.
      const kind=url.pathname.slice("/api/practice-demo/".length);
      if(request.method!=="GET"||!["deck","card","reveal"].includes(kind))return json({error:"NOT_FOUND"},404);
      url.pathname="/api/practice/"+kind;
      response=await ns.get(ns.idFromName("readonly-price-practice-fixtures-v1")).fetch(new Request(url.toString()));
    }else if(duelDemo){
      // Synthetic duel object has separate fixtures and ephemeral duel storage.
      // Only the narrow practice/duel routes are forwarded; ordinary writes,
      // owner/voter cookies and outside identity headers never enter.
      const kind=url.pathname.slice("/api/practice-duel-demo/".length),m=kind.match(/^duels\/([a-f0-9]{32})(\/join)?$/);
      const allowed=(request.method==="GET"&&["deck","card"].includes(kind))||(request.method==="POST"&&kind==="duels")||
        !!(m&&(m[2]?request.method==="POST":["GET","DELETE"].includes(request.method)));
      if(!allowed)return json({error:"NOT_FOUND"},404);
      url.pathname="/api/practice/"+kind;
      const headers=new Headers();
      for(const name of ["Content-Type","CF-Connecting-IP"]){const value=request.headers.get(name);if(value)headers.set(name,value);}
      if(m){const cookie=(request.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("value_duel_"+m[1]+"="));if(cookie)headers.set("Cookie",cookie);}
      response=await ns.get(ns.idFromName("synthetic-friendly-duels-v1")).fetch(new Request(url.toString(),{method:request.method,headers,...(request.method==="POST"?{body:request.body}:{})}));
    }else response=await ns.get(ns.idFromName("community")).fetch(request);
    const result = new Response(response.body, response);
    if(demo)result.headers.set("X-Practice-Fixture","synthetic-walkthrough");
    if(duelDemo){
      result.headers.set("X-Duel-Fixture","synthetic-duel");
      const cookie=result.headers.get("Set-Cookie");
      if(cookie)result.headers.set("Set-Cookie",cookie.replace("Path=/api/practice/duels/","Path=/api/practice-duel-demo/duels/"));
    }
    result.headers.set("X-Robots-Tag", "noindex, nofollow");
    result.headers.set("X-Community-Mode", "sandbox");
    return result;
  }
};

// Minimal adapter for the SQL operations used by this application.
function database(storage) {
  function prepare(sql, args = []) {
    function run() {
      const cursor = storage.sql.exec(sql, ...args);
      const results = cursor.toArray();
      const changes = storage.sql.exec("SELECT changes() AS n").one().n;
      return {success:true, results, meta:{changes}};
    }
    return {
      bind: (...values) => prepare(sql, values),
      first: () => run().results[0] ?? null,
      run, all:run
    };
  }
  return {prepare, batch: statements => storage.transactionSync(() => statements.map(s => s.run()))};
}

function initialize(storage) {
  const sql = storage.sql;
  storage.transactionSync(() => {
    sql.exec("CREATE TABLE IF NOT EXISTS preview_history (name TEXT PRIMARY KEY)");
    const done = new Set(sql.exec("SELECT name FROM preview_history").toArray().map(row => row.name));
    for (const [name, script] of migrations) {
      if (done.has(name)) continue;
      sql.exec(script);
      sql.exec("INSERT INTO preview_history VALUES (?)", name);
    }
    if (done.size) return;
    // Explicit, one-time fixtures only inside this preview's own namespace.
    for (const [title, category, price, amounts] of [
      ["【示例】九成新机械键盘，茶轴无线版", "闲置好物", 260, [180,220,260,300]],
      ["【示例】一小时人像摄影，含 6 张精修", "技能服务", 450, [300,350,400,480,520]],
      ["【示例】为猫咪设计一座纸箱城堡", "奇怪需求", 120, []],
      ["【示例】通勤折叠自行车，使用半年", "闲置好物", 860, [650,790,820,850,900,980]]
    ]) {
      const id = crypto.randomUUID();
      sql.exec("INSERT INTO posts (id,title,category,currency,ask,ask_minor,votes) VALUES (?,?,?,'CNY',?,?,?)",
        id,title,category,price,price*100,amounts.length);
      for (const amount of amounts) {
        sql.exec("INSERT INTO bids (id,post_id,voter_id,amount,amount_minor) VALUES (?,?,?,?,?)",
          crypto.randomUUID(),id,crypto.randomUUID(),amount,amount*100);
      }
    }
  });
}

export class PreviewCommunity {
  constructor(ctx, env) {
    initialize(ctx.storage);
    this.resources = {DB:database(ctx.storage), ASSETS:env.ASSETS, TURNSTILE_REQUIRED:"false", sandbox:true};
  }
  fetch(request) {
    return app.fetch(request, this.resources);
  }
}
