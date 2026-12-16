import {chromium} from 'playwright-core';
import {access,readFile,rename,unlink,writeFile} from 'node:fs/promises';
import {execFileSync,spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {pipeline} from 'node:stream/promises';
import {Readable} from 'node:stream';
import {randomUUID,createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';

const workerHtml = await readFile(new URL('./stage.html',import.meta.url),'utf8');
const emit = result => process.stdout.write(JSON.stringify(result)+'\n');

async function openStage() {
  const browser = await chromium.launch({chromiumSandbox:true});
  try {
    const page = await browser.newPage({deviceScaleFactor:1});
    await page.route('**/*', route=>route.abort());
    await page.setContent(workerHtml);
    await page.waitForFunction(()=>!!window.prepareStage,null,{timeout:10000});
    await page.evaluate(()=>window.prepareStage);
    return {page,browser};
  } catch (error) {
    await browser.close();
    throw error;
  }
}

function dimensions(aspect,preview,resolution=1080) {
  const [short,long]=preview?[486,864]:[resolution,resolution*16/9];
  return aspect==='9:16'?[short,long]:[long,short];
}
async function cancelled(control){
  if(!control)return false;
  try{await access(control+'/cancel');return true;}catch(error){if(error.code==='ENOENT')return false;throw error;}
}
async function progress(control,count,total) {
  if(!control)return;
  const temporary=control+'/progress.pending';
  await writeFile(temporary,JSON.stringify({count,total}));
  await rename(temporary,control+'/progress.json');
}


async function draw(page,{scene,frame,preview=false,resolution=1080,alpha=false,inspect=false}) {
  const [width,height]=dimensions(scene.aspect,preview,resolution);
  return page.evaluate(args=>window.renderStudioFrame(args),{scene,width,height,frame,fps:scene.fps,preview,alpha,inspect});
}

function finiteFrames(scene) {
  return Math.floor(scene.durationSeconds * scene.fps.numerator / scene.fps.denominator + 1e-9);
}

function probe(ffprobe, path) {
  return JSON.parse(execFileSync(ffprobe,['-v','error','-show_streams','-of','json',path],{encoding:'utf8'})).streams[0];
}

async function checksum(file) {
  const hash=createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

async function renderExport(request) {
  const {scene,output,codec,ffmpeg,ffprobe,control,resolution=1080}=request;
  const [width,height]=dimensions(scene.aspect,false,resolution);
  const count=finiteFrames(scene);
  const isMov=codec!=='h264';
  const alpha=codec==='prores-alpha';
  const partial=`${output}.${randomUUID()}.partial.${isMov?'mov':'mp4'}`;
  const {page,browser}=await openStage();
  try {
    const rec709=output=>'scale=out_color_matrix=bt709:out_range=tv,format=yuv444p10le,colorspace=ispace=bt709:iprimaries=bt709:itrc=srgb:irange=tv:all=bt709:range=tv:format='+output;
    const conversion=alpha
      ? `split=2[color][alpha];[alpha]alphaextract,format=gray10le[matte];[color]${rec709('yuv444p10')}[opaque];[opaque][matte]alphamerge,format=yuva444p10le`
      : rec709(isMov?'yuv422p10':'yuv420p');
    const encoder=isMov
      ? ['-c:v','prores_ks','-profile:v',alpha?'4':'3',...(alpha?['-alpha_bits','16']:[])]
      : ['-c:v','libx264','-preset','veryfast','-crf','16','-movflags','+faststart'];
    const args=['-loglevel','error','-n','-f','image2pipe','-c:v','png','-framerate',`${scene.fps.numerator}/${scene.fps.denominator}`,
      '-i','pipe:0','-an','-vf',conversion,...encoder,'-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',partial];
    const process=spawn(ffmpeg,args,{stdio:['pipe','ignore','pipe']});
    const closed=once(process,'close');
    let stderr='';
    process.stderr.on('data',chunk=>{stderr=(stderr+chunk).slice(-4000);});
    async function* pngFrames(){
      for(let frame=0;frame<count;frame++){
        if(await cancelled(control))throw new Error('Export cancelled.');
        if(frame%12===0)await progress(control,frame,count);
        yield Buffer.from(await draw(page,{scene,frame,resolution,alpha}),'base64');
      }
      await progress(control,count,count);
    }
    try {
      await pipeline(Readable.from(pngFrames()),process.stdin);
    } catch (error) {
      process.kill();
      await closed;
      throw new Error(await cancelled(control)?'Export cancelled.':stderr || error.message);
    }
    const [code]=await closed;
    if(code!==0)throw new Error(stderr || 'Encoder returned an error.');
    const info=probe(ffprobe,partial);
    if(info.width!==width||info.height!==height||Number(info.nb_frames)!==count)throw new Error('The exported stream did not match the requested frame count and dimensions.');
    if(await cancelled(control))throw new Error('Export cancelled.');
    const hash=await checksum(partial);
    if(await cancelled(control))throw new Error('Export cancelled.');
    await rename(partial,output);
    return {file:output,width,height,frameCount:count,fps:scene.fps,durationSeconds:count*scene.fps.denominator/scene.fps.numerator,
      codec:info.codec_name,pixelFormat:info.pix_fmt,colorSpace:info.color_space,alpha:alpha?'straight':'none',checksum:hash,browser:browser.version()};
  } finally {
    await browser.close();
    await unlink(partial).catch(()=>{});
  }
}

async function proof(scene){
  const {page,browser}=await openStage();
  try{
    const marks=scene.program.portrait;
    const shots=marks.filter(m=>m.kind==='simulation'||m.id.startsWith('graphic-cue-'));
    const times=new Set([.04,.35,.68,.95]);
    for(const m of shots)times.add((m.enter+(m.exit??1))/2);
    // Show each cutaway even if fixed sample times land on presenter shots.
    const cuts=shots.filter(m=>m.id.startsWith('graphic-cue-'));
    const selected=cuts.length ? new Set([.04,.95,...cuts.map(m=>(m.enter+m.exit)/2)]) : times;
    const samples=[...times].sort((a,b)=>a-b);
    const frames=[];
    for(const aspect of ['9:16','16:9']){
      for(const time of samples){
        const frame=Math.floor(time*scene.durationSeconds*scene.fps.numerator/scene.fps.denominator);
        const image=await draw(page,{scene:{...scene,aspect},frame,preview:true});
        if(selected.has(time)&&(selected.size<=6||[.04,.35,.68,.95].includes(time)))frames.push(image);
      }
    }
    const sheet=await page.evaluate(async images=>{
      const canvas=document.createElement('canvas'),n=images.length/2;
      canvas.width=n*480;canvas.height=810;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#252233';ctx.fillRect(0,0,canvas.width,canvas.height);
      for(const [i,data] of images.entries()){
        const image=new Image();image.src='data:image/jpeg;base64,'+data;await image.decode();
        if(i<n)ctx.drawImage(image,i*480+90,0,300,533);
        else ctx.drawImage(image,(i-n)*480,540,480,270);
      }
      return canvas.toDataURL('image/jpeg',.94).split(',')[1];
    },frames);
    await writeFile('proof.jpg',Buffer.from(sheet,'base64'));
  }finally{await browser.close()}
}

if(process.argv[2]==='proof'){
  try{await proof(JSON.parse(await readFile('proof-scene.json','utf8')))}
  catch(error){await writeFile('proof-error.txt',error.message.slice(0,600));process.exitCode=1}
}else if(process.argv[2]==='export'){
  let data='';
  for await(const chunk of process.stdin) data+=chunk;
  try {emit({ok:true,value:await renderExport(JSON.parse(data))});}
  catch(error){emit({ok:false,error:error.message});process.exitCode=1;}
}else{
  let stage;
  try{
    for await (const line of createInterface({input:process.stdin,terminal:false})){
      try{
        stage??=await openStage();
        const request=JSON.parse(line);
        const result=await draw(stage.page,{...request,preview:true});
        const {image,parts}=typeof result==='string'?{image:result}:result;
        emit({ok:true,value:{image:'data:image/jpeg;base64,'+image,parts,browser:stage.browser.version()}});
      } catch(error){
        emit({ok:false,error:error.message});
        if(stage&&!stage.browser.isConnected())stage=null;
      }
    }
  }finally{await stage?.browser.close();}
}
