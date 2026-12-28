// Same Worker + synthetic Durable Object data for both static bundles. Never target remote URLs.
import {buildSync} from 'esbuild';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const temp=await mkdtemp(join(tmpdir(),'worther-route-benchmark-'));
const ref=process.env.BASE_REF||'';
const repeats=Number(process.env.BENCH_REPEATS||3);
if(!Number.isInteger(repeats)||repeats<1||repeats>8) throw Error('BENCH_REPEATS must be 1..8');
const script=buildSync({entryPoints:['src/worker.js'],bundle:true,format:'esm',loader:{'.sql':'text'},write:false}).outputFiles[0].text;
try {
  const variants=[];
  if(ref) {
    if(!/^[a-f0-9]{7,40}$/.test(ref))throw Error('BASE_REF must be a local commit SHA');
    const old=spawnSync('git',['archive',ref,'public'],{maxBuffer:16*1024*1024});
    if(old.status!==0)throw Error('Requested baseline unavailable in local history');
    if(spawnSync('tar',['-xf','-','-C',temp],{input:old.stdout}).status!==0)throw Error('Cannot read baseline assets');
    variants.push(['baseline-'+ref.slice(0,7),join(temp,'public')]);
  }
  variants.push(['candidate',resolve('public')]);
  for(const [label,directory] of (process.env.BENCH_REVERSE==="1"?variants.reverse():variants)){
    const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script,compatibilityDate:'2025-01-01',
      durableObjects:{PREVIEW_COMMUNITY:{className:'PreviewCommunity',useSQLite:true}},bindings:{COMMUNITY_MODE:'sandbox'},
      host:'127.0.0.1',port:0,assets:{directory,binding:'ASSETS',routerConfig:{has_user_worker:true,static_routing:{user_worker:['/api/*','/play/case','/play/case/*','/museum','/museum/*']}}}}));
    try{
      const data=await (await mf.dispatchFetch('http://localhost/api/community?mode=all')).json();
      const id=data.items[0]?.id;if(!id)throw Error('Missing local fixture');
      const proc=spawn('python3',[process.env.BENCH_KIND==='first-visit'?'scripts/first-visit-benchmark.py':process.env.BENCH_KIND==='delivery'?'scripts/delivery-benchmark.py':'scripts/route-benchmark.py',String(await mf.ready),id,label,String(repeats)],{stdio:'inherit'});
      if(await new Promise((r,j)=>{proc.once('close',r);proc.once('error',j)})!==0)throw Error('Route benchmark failed');
    }finally{await mf.dispose();}
  }
}finally{await rm(temp,{recursive:true,force:true});}
