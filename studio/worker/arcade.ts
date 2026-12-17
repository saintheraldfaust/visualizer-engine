import {reflection} from './player-motion.mjs';
import {drawing} from '../../proofs/src/drawing.mjs';
import {isHardware,hardware} from './hardware';
import {grid} from '../../proofs/src/shuffle.mjs';

type Drawing = ReturnType<typeof drawing>;
const yellow='#ffda00',pink='#ff4687',blue='#39a9ff',green='#a5db39';
const arcadePaint={ink:'#fffbed',surface:blue,accent:yellow,signal:pink};

const graphPaint={ink:'#0d2144',surface:'#125dc9',accent:'#b33500',signal:'#ab1267'};

function luminance(hex:string){
  const [r,g,b]=[1,3,5].map(i=>{
    const v=parseInt(hex.slice(i,i+2),16)/255;
    return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  });
  return .2126*r+.7152*g+.0722*b;
}

export function readable(color:string,ground:string,fallback:string){
  const b=luminance(ground)+.05;
  for(const candidate of [color,fallback]){
    const a=luminance(candidate)+.05;
    if(Math.max(a,b)/Math.min(a,b)>=4.5)return candidate;
  }
  return b*b>=1.05*.05?'#000000':'#ffffff';
}

// Coordinates in an authored program are local to the display, in both formats.
export const displaySize=(tall:boolean)=>tall?[872,1080] as const:[1548,508] as const;

export function cabinet(d:Drawing,title:string,progress:number,caption:string,id:string,environment:string,motion:ReturnType<typeof import('./player-motion.mjs').performanceAt>){
  const graph=environment==='workshop';
  const black=graph?'#092046':'#101010';
  const paper=graph?'#cceaff':yellow,screen=graph?'#f5fbff':'#151515';
  const paint=graph?graphPaint:arcadePaint;
  const tall=d.w<d.h;
  const [x,y,w,h]=tall?[56,145,948,1598]:[118,70,1660,918];
  const pad=tall?38:56;
  const left=x+pad,top=y+(tall?122:112),[width,height]=displaySize(tall);
  if(isHardware(environment)){
    const view={left,top,width,height,screen,paint};
    hardware(d,environment,title,progress,caption,id,view,motion);
    return view;
  }
  const controls=top+height+(tall?40:34),bottom=y+h-pad;
  const button=tall?188:328,gap=tall?24:34;
  const panelX=left+button+gap,panelW=width-button-gap;
  const panelH=bottom-controls;
  const line=10;
  d.layer('background',graph?'Blue graph paper':'Yellow paper',()=>d.rect(0,0,d.w,d.h,paper),{elements:false});
  d.layer('grid','Square grid',()=>grid(d,graph?'#92c5ed':'#eabe00',tall?74:88),{elements:false});
  d.layer('cabinet',graph?'Graph player':'Arcade player',()=>{
    d.rect(x+28,y+28,w,h,black,null,0,44);
    d.rect(x,y,w,h,graph?'#144ac2':'#6021b9',black,line,44);
    d.layer('title','Console title',()=>d.label('H.F. / '+title.toUpperCase(),left,top-38,tall?44:48,'#ffffff','Pixelify','start',width-195),{elements:false});
    for(const [i,color] of [pink,yellow,blue,green].entries()){
      const power=motion.pulse(i);
      d.rect(left+width-146+i*40,top-70-power*5,26,34+power*10,color,power>.1?'#fffbd2':null,power*5,5);
    }
    d.rect(left,top,width,height,screen,black,7,18);
    if(graph)d.layer('paper','Display grid',()=>{
      for(let i=1;i*48<width-6;i++){
        const u=left+i*48;
        d.path(`M${u} ${top+5}v${height-10}`,i%4?'#e0eef9':'#c5def5',2);
      }
      for(let i=1;i*48<height-6;i++){
        const v=top+i*48;
        d.path(`M${left+5} ${v}h${width-10}`,i%4?'#e0eef9':'#c5def5',2);
      }
    },{elements:false});
    const depth=motion.press*14;
    d.rect(left,controls+depth,button,panelH-depth,yellow,black,line,20);
    const cx=left+button/2,cy=controls+panelH*.39+depth,r=(tall?68:64)-depth*.26;
    d.circle(cx,cy,r,black);
    d.path(`M${cx-19} ${cy-32}l54 32-54 32Z`,yellow,2,yellow);
    d.label('PLAY',cx,cy+r+42,34,black,'SpaceMono','middle');
    d.rect(panelX,controls,panelW,panelH,graph?'#eff8ff':'#ebe6d9',black,line,20);
    const start=panelX+64,end=left+width-64,rail=controls+panelH*(tall ? .64 : .59);
    if(caption)d.layer(id,'Readout',()=>d.label(caption,start,controls+panelH*(tall ? .34 : .30),tall?51:49,black,'Barlow','start',end-start),{elements:false});
    d.rect(start,rail-9,end-start,18,black);
    for(let i=0;i<=8;i++)d.rect(start+(end-start)*i/8-2,rail+19,4,14,black);
    const click=motion.enabled('secondary')?motion.pressure(.075)*11:0;
    d.layer('playhead','Sequence position',()=>d.rect(start+(end-start)*progress-31,rail-40+click,62,80-click,graph?'#ff6934':pink,black,9,10),{elements:false});
    d.label('START',start, bottom-14,26,black,'SpaceMono');
    d.label('END',end,bottom-14,26,black,'SpaceMono','end');
    d.layer('response','Panel response',()=>{
      if(motion.enabled('signal')){
        const t=motion.ambient?motion.rest/1.15:motion.phase(.07,.58);
        for(let i=0;i<=8;i++){
          const power=Math.max(0,1-Math.abs(t*11-i-1))*motion.gain;
          if(power>0)d.rect(start+(end-start)*i/8-3,rail+19,6,14+power*13,graph?'#ff6934':pink);
        }
      }
      if(depth>0)d.rect(left+10,controls+3,button-20,depth,black,null,0,5);
      reflection(d,motion,left,y+12,width,15);
      reflection(d,motion,left,controls-26,width,13);
    },{elements:false});
  });
  return {left,top,width,height,screen,paint};
}
