import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';
import {browserStage,browserFrame} from './browser.mjs';
import {encodeFrames,nativeFrame,sha} from './render.mjs';
import {evaluate} from '../src/scene.mjs';
import {toSVG} from '../src/drawing.mjs';

const target=process.argv[2]??'canvas';
const lab=process.argv[3]??'.cache/bench';
const output=`${lab}/${target}`;
await mkdir(lab,{recursive:true});
const self=process.pid;
const percentile=(arr,p)=>[...arr].sort((a,b)=>a-b)[Math.ceil((arr.length-1)*p)];
const metric=arr=>({p50:percentile(arr,.5),p95:percentile(arr,.95)});
function sampleTreeRSS() {
  const data=execFileSync('ps',['-axo','pid=,ppid=,rss='],{encoding:'utf8'}).trim().split('\n').map(line=>line.trim().split(/\s+/).map(Number));
  const running=new Set([self]);
  let count=0;
  while(count!==running.size){
    count=running.size;
    for(const [pid,parent] of data)if(running.has(parent))running.add(pid);
  }
  return data.reduce((total,[pid,,rss])=>total+(running.has(pid)?rss/1024:0),0);
}

async function hostStage(target){
  const server=await serve();
  const url=`${server.url}/stage.html`;
  const dirname=url=>fileURLToPath(new URL(url,import.meta.url));
  const isElectron=target==='electron';
  const launch=isElectron?dirname('../node_modules/.bin/electron'):dirname('../.cache/webkit-spike');
  const args=isElectron?[dirname('./electron.cjs'),url]:[url];
  const start=performance.now();
  const environment={...process.env};
  delete environment.ELECTRON_RUN_AS_NODE;
  const child=spawn(launch,args,{env:environment,stdio:['pipe','pipe','inherit']});
  const closed=once(child,'close');
  const replies=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  async function next(){
    const result=await replies.next();
    if(result.done)throw new Error(`${target} ended before response`);
    const data=JSON.parse(result.value);
    if(data.error)throw new Error(data.error);
    return data;
  }
  async function close(){
    child.stdin.end();
    try{await closed;}finally{server.close();}
  }
  try{
    const ready=await next();
    return {version:ready.version,bootMs:performance.now()-start,initMs:ready.bootMs,call:async config=>{
      child.stdin.write(JSON.stringify(config)+'\n');
      return next();
    }, close};
  }catch(e){await close();throw e;}
}

const started=performance.now();
const host=['webkit','electron'].includes(target);
if(target==='motion')execFileSync('./node_modules/.bin/esbuild',['src/motion-canvas-spike.mjs','--bundle','--format=esm','--outfile=.cache/motion-bundle.mjs']);
const stage=host?await hostStage(target):target==='native'?null:await browserStage({
  width:1080,height:1920,urlPath:target==='motion'?'motion-stage.html':'stage.html',
});
const startup=performance.now()-started;
let rss=0;
const timer=setInterval(()=>{rss=Math.max(rss,sampleTreeRSS());},450);
const results={
  target,
  startupMs:startup, documentBootMs:stage?.bootMs??null, version:stage?.version??'@resvg/resvg-js 2.6.2',
  captures:[], previews:[],
};
const config={study:'bench',width:1080,height:1920,numerator:30,denominator:1,alpha:false,target,density:720};
async function frame(config,frame) {
  const opts={...config,frame};
  if(host) return Buffer.from((await stage.call(opts)).encoded,'base64');
  if(target==='native')return nativeFrame(opts);
  return browserFrame(stage.page,opts);
}
try{
  const a=await frame(config,117);
  await frame(config,26);
  const b=await frame(config,117);
  results.reseekPngMatch=sha(a)===sha(b);
  results.displayListDigest=sha(toSVG(evaluate({...config,frame:117})));
  await writeFile(`${output}-portrait.png`,a);
  await writeFile(`${output}-landscape-alpha.png`,await frame({...config,width:1920,height:1080,alpha:true},117));
  if(target==='canvas' || target==='svg' || target==='motion'){
    const preview = await stage.page.evaluate(async config=>{
      const draw=[],intervals=[];
      let lastTime=0;
      for(let i=0;i<44;i++){
        const now=await new Promise(resolve=>requestAnimationFrame(resolve));
        const entered=performance.now();
        await window.renderFrame({...config,frame:i});
        const canvas=document.querySelector('canvas');
        if(canvas)canvas.getContext('2d').getImageData(24,24,1,1);
        else document.querySelector('svg').getBoundingClientRect();
        if(i>=4){draw.push(performance.now()-entered);intervals.push(now-lastTime);}
        lastTime=now;
      }
      return {draw,intervals};
    },{...config,width:540,height:960});
    results.previews.push({resolution:'540×960',sample:'visible tab RAF, 40 sample frames',drawMs:metric(preview.draw),rafHz:1000/(preview.intervals.reduce((a,b)=>a+b)/preview.intervals.length)});
  }
  if(target==='electron'){
    const preview=await stage.call({...config,width:540,height:960,preview:true});
    results.previews.push({resolution:'540×960',sample:'hidden BrowserWindow RAF, 40 sample frames',drawMs:metric(preview.draw),rafHz:1000/(preview.intervals.reduce((a,b)=>a+b)/preview.intervals.length)});
  }
  const captures=[
    ['1080p-p30',1080,1920,150,30,1],
    ['4k-l23976',3840,2160,48,24000,1001],
  ];
  for(const [id,width,height,count,numerator,denominator] of captures){
    if(target==='svg')await stage.page.setViewportSize({width,height});
    const opts={...config,width,height,numerator,denominator};
    const encoded=`${output}-${id}.mp4`;
    const draw=[];
    const start=performance.now();
    async function* frames(){
      for(let i=0;i<count;i++){
        const begin=performance.now();
        const buffer=await frame(opts,i);
        draw.push(performance.now()-begin);
        yield buffer;
      }
    }
    const probe=await encodeFrames({file:encoded,numerator,denominator,frames:frames()});
    const video=probe.streams[0];
    if(Number(video.nb_frames)!==count || video.width!==width || video.height!==height)throw new Error('Bad benchmark stream');
    results.captures.push({id,width,height,count,wallMs:performance.now()-start,captureMs:metric(draw),duration:video.duration,
      rate:video.r_frame_rate,bytes:Number(probe.format.size)});
  }
}finally{
  clearInterval(timer);
  results.peakProcessTreeRSSMiB=Math.max(rss,sampleTreeRSS());
  await stage?.close();
  await writeFile(`${output}.json`,JSON.stringify(results,null,2)+'\n');
  console.log(JSON.stringify(results));
}
