export const drawing={keys:"M8 27h48v25H8z M14 33h4m4 0h4m4 0h4m4 0h4m4 0h4 M14 39h4m4 0h4m4 0h4m4 0h4m4 0h4 M23 46h18 M40 25v-6q0-5 7-5h6",
 pot:"M15 28h31v7q0 16-14 17H27Q15 52 15 38z M16 33L6 28l9 17 M46 31q16-8 12 4q-2 8-13 8 M19 24h23l-6-5h-9z M30 18v-4",
 paper:"M13 8h29l10 10v38H13z M41 8v12h11 M20 30l6-6 9 10 6-3 4 6H20z M20 42h23 M20 48h14",
 wave:"M8 22v20m8-27v33m8-21v9m8-29v49m8-38v27m8-34v42m8-28v14",
 box:"M6 28l14-10 12 6 12-6 14 10-13 7-13-6-13 6z M12 33v15l20 9 20-9V33 M32 29v27 M25 21v-9l6 5 7-5v10",
 dial:"M12 31a20 20 0 1 0 40 0 20 20 0 0 0-40 0z M32 15v3m14 13h-3m-11 14v3m-14-17h3 M32 23v9l7 5 M20 55l-4 4m28-4 4 4"};
// Re-render the six original language-neutral share tickets with Python Playwright, Chromium and Pillow.
// Text-free artwork remains legible as a small crop and never embeds a decision.
import {spawnSync} from "node:child_process";
import {mkdirSync} from "node:fs";
import {fileURLToPath} from "node:url";
const dir=fileURLToPath(new URL("../public/case-invites/v1/",import.meta.url));mkdirSync(dir,{recursive:true});
const tint=["#D9A7F8","#F3A69D","#FACA6B","#A7DCDA","#B0DB93","#B6C9FA"];
for(const [i,[name,d]] of Object.entries(drawing).entries()){
 const ink="#302448",accent=tint[i],cream="#FFFAE8";
 const cuts=[0,1,2,3,4,5,6,7].map(k=>`<rect x="${188+k*118}" y="63" width="38" height="10" rx="5" fill="${ink}"/>`).join("");
 const marks=[0,1,2,3,4,5].map(k=>`<circle cx="${215+k*28}" cy="470" r="8" fill="${k===i?ink:cream}" stroke="${ink}" stroke-width="3"/>`).join("");
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="${accent}"/><path d="M0 550L365 0M990 630l210-345M0 600L397 0M1030 630l170-277" fill="none" stroke="${ink}" stroke-width="3" opacity=".28"/><g transform="rotate(-4 600 315)"><rect x="115" y="98" width="970" height="467" rx="27" fill="${ink}"/><rect x="104" y="82" width="970" height="467" rx="27" fill="${cream}" stroke="${ink}" stroke-width="9"/><path d="M824 88v455" stroke="${ink}" stroke-width="4" stroke-dasharray="10 14"/><circle cx="100" cy="310" r="30" fill="${accent}" stroke="${ink}" stroke-width="7"/><circle cx="1075" cy="310" r="30" fill="${accent}" stroke="${ink}" stroke-width="7"/><g transform="translate(175 165) scale(4.4)"><path d="${d}" fill="none" stroke="${ink}" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/></g><g stroke="${ink}" stroke-width="7"><path d="M562 305q74-112 172-12q-72 108-172 12z" fill="${accent}"/><circle cx="638" cy="302" r="27" fill="${ink}"/><circle cx="629" cy="291" r="6" fill="${cream}" stroke="none"/><path d="M576 239l-12-23m46 2-3-25m47 31 7-22m51 42 16-15" fill="none" stroke-linecap="round"/></g><path d="M893 315h80m-35-34 36 34-36 34" stroke="${ink}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>${marks}</g>${cuts}</svg>`;
 const render=`import os,sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
 page=b.new_page(viewport={"width":1200,"height":630},device_scale_factor=1)
 page.set_content('<style>*{margin:0}svg{display:block}</style>'+sys.stdin.read())
 page.screenshot(path=sys.argv[1],animations="disabled")
 b.close()
from PIL import Image
with Image.open(sys.argv[1]) as im:
 im.convert("RGB").quantize(colors=96,dither=Image.Dither.NONE).save(sys.argv[1],optimize=True)`;
 const cp=spawnSync("python3",["-c",render,dir+name+".png"],{input:svg});if(cp.status!==0)throw Error(cp.error||cp.stderr.toString());
}
