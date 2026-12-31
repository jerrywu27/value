import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const html=readFileSync(new URL("../src/ui/index.source.html",import.meta.url),"utf8"),js=readFileSync(new URL("../public/site-atlas.js",import.meta.url),"utf8");
const nav=html.slice(html.indexOf('<nav id="primary-navigation"'),html.indexOf("</nav>",html.indexOf('<nav id="primary-navigation"')));
test("stable canonical destinations kept exactly once, independent of display order, linked shortcuts point to canonical routes",()=>{
 const pages=[...nav.matchAll(/data-page="([^"]+)" data-go="([^"]+)"/g)].map(m=>{assert.equal(m[1],m[2]);return m[1]});
 assert.deepEqual(new Set(pages),new Set(["home","discover","topics","playground","rank","market","compare","publish","space","estimates","discussions","subscriptions","contribute","valuation"]));assert.equal(pages.length,14);
 for(const m of nav.matchAll(/data-atlas-go="([^"]+)"/g))assert.ok(pages.includes(m[1]));
 for(const id of ["estimate-unread","discussion-unread","nav-compare-count","nav-notification-unread"])assert.equal(nav.split('id="'+id+'"').length,2);
});
test("directory is local, no permission bypass, no identity or private query retention",()=>{
 assert.doesNotMatch(js,/fetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|innerHTML|\/api\//);
 assert.match(js,/!by\.get\(k\)\.hidden/);assert.match(js,/if\(!enabled\(k\)\|\|b\.hasAttribute\("data-atlas-off"\)\)/);assert.match(js,/by\.get\(k\)\.click\(\)/);
 assert.match(html,/if\s*\(catalogOnly\) return renderCatalog\(\)/);
});
test("native disclosure fallback and destination focus do not replace the deep-link hash",()=>{
 assert.match(nav,/<details id="site-atlas">/);assert.match(nav,/<summary aria-controls="atlas-panel" id="atlas-toggle">/);assert.match(html,/<main id="app" tabindex="-1"><noscript>[\s\S]*?<\/noscript><\/main>/);assert.match(js,/skip\.onclick=e=>\{e\.preventDefault\(\)/);
 assert.match(js,/toggle\.setAttribute\("aria-expanded"/);assert.match(js,/e\.key==="Escape"/);assert.match(js,/!menu\.contains\(e\.relatedTarget\)/);
});
