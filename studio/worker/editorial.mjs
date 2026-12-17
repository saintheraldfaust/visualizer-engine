import {pocket,sampleRate} from './sound.mjs';
import {reviewFrames,phoneReview} from './proof.mjs';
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


async function draw(page,{scene,frame,preview=false,resolution=1080,alpha=false,inspect=false,proof=false}) {
  const [width,height]=dimensions(scene.aspect,preview,resolution);
  return page.evaluate(args=>window.renderStudioFrame(args),{scene,width,height,frame,fps:scene.fps,preview,alpha,inspect,proof});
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
  const total=finiteFrames(scene);
  const {startFrame=0,endFrame=total}=request;
  if(!Number.isInteger(startFrame)||!Number.isInteger(endFrame)||startFrame<0||startFrame>=endFrame||endFrame>total)
    throw Error('Invalid export frame range');
  const count=endFrame-startFrame;
  const isMov=codec!=='h264';
  const alpha=codec==='prores-alpha';
  const sound=scene.program?.sound==='pocket';
  const partial=`${output}.${randomUUID()}.partial.${isMov?'mov':'mp4'}`;
  const pcm=partial+'.pcm';
  const {page,browser}=await openStage();
  try {
    const rec709=output=>'scale=out_color_matrix=bt709:out_range=tv,format=yuv444p10le,colorspace=ispace=bt709:iprimaries=bt709:itrc=srgb:irange=tv:all=bt709:range=tv:format='+output;
    const conversion=alpha
      ? `split=2[color][alpha];[alpha]alphaextract,format=gray10le[matte];[color]${rec709('yuv444p10')}[opaque];[opaque][matte]alphamerge,format=yuva444p10le`
      : rec709(isMov?'yuv422p10':'yuv420p');
    const encoder=isMov
      ? ['-c:v','prores_ks','-profile:v',alpha?'4':'3',...(alpha?['-alpha_bits','16']:[])]
      : ['-c:v','libx264','-preset','veryfast','-crf','16','-movflags','+faststart'];
    const audio=['-an'];
    if(sound){
      const hz=scene.fps.numerator/scene.fps.denominator;
      const offset=Math.round(startFrame*sampleRate/hz);
      const samples=pocket().subarray(offset,offset+Math.round(count*sampleRate/hz));
      if(samples.length){
        await writeFile(pcm,samples);
        audio.splice(0,1,'-f','f32le','-ar',String(sampleRate),'-ac','1','-i',pcm,
          '-af','apad=whole_len='+Math.round(count*sampleRate/hz),'-c:a',isMov?'pcm_s16le':'aac');
      }
    }
    const args=['-loglevel','error','-n','-f','image2pipe','-c:v','png','-framerate',`${scene.fps.numerator}/${scene.fps.denominator}`,
      '-i','pipe:0',...audio,'-vf',conversion,...encoder,'-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',partial];
    const process=spawn(ffmpeg,args,{stdio:['pipe','ignore','pipe']});
    const closed=once(process,'close');
    let stderr='';
    process.stderr.on('data',chunk=>{stderr=(stderr+chunk).slice(-4000);});
    async function* pngFrames(){
      for(let frame=0;frame<count;frame++){
        if(await cancelled(control))throw new Error('Export cancelled.');
        if(frame%12===0)await progress(control,frame,count);
        yield Buffer.from(await draw(page,{scene,frame:startFrame+frame,resolution,alpha}),'base64');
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
    return {file:output,width,height,frameCount:count,startFrame,endFrame,fps:scene.fps,durationSeconds:count*scene.fps.denominator/scene.fps.numerator,
      codec:info.codec_name,pixelFormat:info.pix_fmt,colorSpace:info.color_space,alpha:alpha?'straight':'none',checksum:hash,browser:browser.version()};
  } finally {
    await browser.close();
    if(sound)await unlink(pcm).catch(()=>{});
    await unlink(partial).catch(()=>{});
  }
}

async function proof(scene,checkpoints){
  const {page,browser}=await openStage();
  try{
    const samples=reviewFrames(scene,checkpoints);
    const frames=[],contacts=[],notes=[];
    for(const aspect of ['9:16','16:9']){
      for(const frame of samples){
        const {image,contacts:edges,parts}=await draw(page,{scene:{...scene,aspect},frame,preview:true,proof:true,inspect:aspect==='9:16'});
        if(parts){
          const note=phoneReview(parts);
          if(note)notes.push((frame*scene.fps.denominator/scene.fps.numerator).toFixed(2)+'s · '+note);
        }
        if(edges.length)contacts.push(`${aspect} at ${(frame*scene.fps.denominator/scene.fps.numerator).toFixed(2)}s ${edges.join(' + ')}`);
        frames.push({image,time:(frame*scene.fps.denominator/scene.fps.numerator).toFixed(2)});
      }
    }
    // Pair each portrait with the same landscape pose. Crop the stationary
    // housing in the wide view and preserve its actual caption strip.
    const [sheet,phone]=await page.evaluate(async images=>{
      const canvas=document.createElement('canvas'),n=images.length/2;
      const mobile=document.createElement('canvas');
      mobile.width=3*360;mobile.height=Math.ceil(n/3)*640;
      const phone=mobile.getContext('2d');
      canvas.width=3*754;canvas.height=Math.ceil(n/3)*433;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#24232b';ctx.fillRect(0,0,canvas.width,canvas.height);
      for(const [i,{image:data,time}] of images.entries()){
        const image=new Image();image.src='data:image/jpeg;base64,'+data;await image.decode();
        const x=i%n%3*754,y=Math.floor((i%n)/3)*433;
        if(i<n){
          phone.drawImage(image,i%3*360,Math.floor(i/3)*640,360,640);
          ctx.drawImage(image,x,y,236,420);
          ctx.fillStyle='#ffffff';ctx.font='bold 20px monospace';
          ctx.fillText(time+' s',x+248,y+37);
        }else ctx.drawImage(image,50,30,750,414,x+244,y+62,500,276);
      }
      return [canvas,mobile].map(c=>c.toDataURL('image/jpeg',.95).split(',')[1]);
    },frames);
    await writeFile('phone.jpg',Buffer.from(phone,'base64'));
    await writeFile('phone-review.txt',notes.join('\n'));
    await writeFile('proof-edges.txt',contacts.join(', '));
    await writeFile('proof.jpg',Buffer.from(sheet,'base64'));
  }finally{await browser.close()}
}
if(process.argv[2]==='proof'){
  try{await proof(JSON.parse(await readFile('proof-scene.json','utf8')),JSON.parse(process.argv[3]??'[]'))}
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
