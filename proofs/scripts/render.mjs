import {stat,mkdir,writeFile,readFile} from 'node:fs/promises';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {pipeline} from 'node:stream/promises';
import {Readable} from 'node:stream';
import {dirname,extname} from 'node:path';
import {parseArgs} from 'node:util';
import {createHash} from 'node:crypto';
import {Resvg} from '@resvg/resvg-js';
import {browserStage,browserFrame} from './browser.mjs';
import {evaluate,studies} from '../src/scene.mjs';
import {parseProofPackage} from '../src/scene-package.mjs';
import {toSVG} from '../src/drawing.mjs';

const fontURL=new URL('../fonts/',import.meta.url);
const nativeFontNames={
  Anton:'Anton, Noto Sans SC Thin',Barlow:'Barlow Condensed, Anton, Noto Sans SC Thin',
  BarlowMedium:'Barlow Condensed, Anton, Noto Sans SC Thin',SpaceMono:'Space Mono, Noto Sans SC Thin',Pixelify:'Pixelify Sans, Anton',
};
const files=['Anton.ttf','BarlowCondensed-Bold.ttf','BarlowCondensed-Medium.ttf','SpaceMono.ttf','PixelifySans.ttf','NotoSansSC-Proof.ttf'];
export function nativeFrame(options) {
  const svg=toSVG(evaluate(options),{fontNames:nativeFontNames});
  return new Resvg(svg,{
    fitTo:{mode:'width',value:options.width},
    font:{loadSystemFonts:false,fontFiles:files.map(file=>decodeURIComponent(new URL(file,fontURL).pathname)),defaultFontFamily:'Anton'},
  }).render().asPng();
}
export const probe = file => JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file],{encoding:'utf8'}));

export async function encodeFrames({file,numerator=30,denominator=1,codec='h264',frames}) {
  await mkdir(dirname(file),{recursive:true});
  const mp4 = codec==='h264';
  const alpha = codec==='4444';
  // Convert the color planes and preserve the straight alpha plane separately.
  const rec709 = output => 'scale=out_color_matrix=bt709:out_range=tv,format=yuv444p10le,colorspace=ispace=bt709:iprimaries=bt709:itrc=srgb:irange=tv:all=bt709:range=tv:format='+output;
  const conversion = alpha
    ? `split=2[color][alpha];[alpha]alphaextract,format=gray10le[matte];[color]${rec709('yuv444p10')}[opaque];[opaque][matte]alphamerge,format=yuva444p10le`
    : rec709(mp4?'yuv420p':'yuv422p10');
  const encode = mp4
    ? ['-c:v','libx264','-preset','veryfast','-crf','16','-movflags','+faststart']
    : ['-c:v','prores_ks','-profile:v',alpha?'4':'3',...(alpha?['-alpha_bits','16']:[])];
  const args=['-hide_banner','-loglevel','error','-n','-f','image2pipe','-c:v','png','-framerate',`${numerator}/${denominator}`,'-i','pipe:0','-an','-vf',conversion,...encode,'-colorspace','bt709','-color_range','tv','-color_trc','bt709','-color_primaries','bt709',file];
  const child=spawn('ffmpeg',args,{stdio:['pipe','ignore','inherit']});
  const closed=once(child,'close');
  try {
    await pipeline(Readable.from(frames),child.stdin);
  } catch(e) {
    child.kill();
    await closed;
    throw e;
  }
  const [code]=await closed;
  if(code!==0) throw new Error(`FFmpeg returned ${code}`);
  return probe(file);
}

export async function makeClip({file,study='shuffle',family='arcade',orientation='portrait',target='canvas',resolution=1080,numerator=30,denominator=1,codec='h264',duration,start=0,alpha=false,stage,...params}) {
  const short=resolution,long=Math.round(resolution*16/9);
  const width=orientation==='portrait'?short:long,height=orientation==='portrait'?long:short;
  const count=Math.floor((duration??studies[study].duration)*numerator/denominator+1e-9);
  const config={study,family,width,height,numerator,denominator,target,alpha,...params};
  const first=Math.floor(start*numerator/denominator);
  const ownStage=!stage && target!=='native';
  const web=ownStage?await browserStage({width,height}):stage;
  const render=target==='native'?nativeFrame:opts=>browserFrame(web.page,opts);
  const clock=performance.now();
  try {
    if(extname(file)==='.png') {
      await mkdir(dirname(file),{recursive:true});
      await writeFile(file,await render({...config,frame:first}),{flag:'wx'});
      return {file,width,height,frame:first,ms:performance.now()-clock};
    }
    const frames=async function*(){
      for(let i=0;i<count;i++)yield await render({...config,frame:first+i});
    };
    const verified=await encodeFrames({file,numerator,denominator,codec,frames:frames()});
    const video=verified.streams[0];
    if(video.width!==width||video.height!==height||Number(video.nb_frames)!==count)throw new Error(`Unexpected stream shape for ${file}`);
    return {file,count,width,height,bytes:(await stat(file)).size,ms:performance.now()-clock,browser:web?.version??null,
      codec:video.codec_name,pixelFormat:video.pix_fmt,frameRate:video.r_frame_rate,transfer:video.color_transfer,primaries:video.color_primaries};
  } finally { if(ownStage) await web.close(); }
}
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');
if(import.meta.url===new URL(`file:${process.argv[1]?.replaceAll(' ','%20')}`).href){
  const {values}=parseArgs({options:{
    package:{type:'string'},file:{type:'string'},study:{type:'string'},family:{type:'string'},target:{type:'string'},orientation:{type:'string'},resolution:{type:'string'},
    fps:{type:'string'},duration:{type:'string'},start:{type:'string'},codec:{type:'string'},alpha:{type:'boolean'},revision:{type:'string'},
  }});
  if(!values.file) throw new Error('Pass --file <path.png|path.mp4|path.mov>');
  const [numerator,denominator=1]=(values.fps??'30').split('/').map(Number);
  for(const arg of ['resolution','duration','start','revision']) if(values[arg]!==undefined) values[arg]=Number(values[arg]);
  delete values.fps;
  const imported=values.package?parseProofPackage(await readFile(values.package,'utf8')):{};
  delete values.package;
  process.stdout.write(JSON.stringify(await makeClip({...values,...imported,numerator,denominator}),null,2)+'\n');
}
