import {drawing} from '../../proofs/src/drawing.mjs';
import {signals} from '../../proofs/src/models.mjs';
import {glide, lerp, linePath, phase, pointOn} from '../../proofs/src/motion.mjs';

export const acousticDuration = 25;
export const acousticEndingStart = 21;
const yellow='#f6cf29', black='#121411', dark='#1a201d';
const white='#f7eed5', quiet='#a6b5a7';
const red='#ff6250', blue='#6bc3ff', green='#b6f86b';

const layouts={
  portrait:{
    view:[1080,1920], x:82, w:916, titleY:292, titleSize:112, titleGap:102,
    actors:[117,622,1.13], intro:[82,1080,916,394], deck:[82,568,916,930],
    knob:[82,1518,916], schematic:[82,566,916,927], caption:[82,1625],
  },
  landscape:{
    view:[1920,1080], x:94, w:1732, titleY:279, titleSize:111, titleGap:111,
    actors:[637,242,1.28], intro:[658,640,1168,285], deck:[658,201,1168,694],
    knob:[94,608,478], schematic:[658,201,1168,694], caption:[94,746],
  },
};

export function acousticState(t, degrees=180, settings={}) {
  const target=degrees*glide(phase(t,4.55,5));
  const {frequency=2, noiseGain=1, antiNoiseGain=1}=settings;
  const offsetCycles=-Math.min(t,11.9)*.31;
  const samples=signals({
    phase:target, frequency, offsetCycles,
    noiseAmplitude:noiseGain, amplitude:antiNoiseGain,
  });
  const sumAmplitude=Math.sqrt(Math.max(0,noiseGain**2+antiNoiseGain**2+
    2*noiseGain*antiNoiseGain*Math.cos(target*Math.PI/180)));
  return {target,samples,sumAmplitude,cancelled:sumAmplitude<1e-6,quieter:sumAmplitude<noiseGain-1e-6};
}

export function acousticEndingText(state,ending) {
  return {
    world:ending?.world??'WORLD: STILL LOUD',
    listener:ending?.listener??(state.cancelled?'IDIOT: AT PEACE':state.quieter?'IDIOT: LESS NOISE':'IDIOT: STILL ANNOYED'),
  };
}

function labels(d,lines,x,y,size,gap) {
  lines.forEach((line,index)=>d.label(line,x,y+index*gap,size,black,'Anton'));
}

function trace(d,samples,key,[x,y,width,height],color) {
  const baseline=y+height*.53;
  d.path(`M${x} ${baseline}h${width}`,'#57615a',2,'none',[4,8]);
  d.path(linePath(samples.map(point=>[x+point.t*width,baseline-point[key]*height*.145])),color,5);
}

function grid(d,x,y,w,h,columns,rows) {
  d.rect(x,y,w,h,dark);
  for(let i=1;i<columns;i++)d.rect(x+w*i/columns,y,1,h,'#3d4941');
  for(let i=1;i<rows;i++)d.rect(x,y+h*i/rows,w,1,'#3d4941');
}

function waveformDeck(d,box,state,t) {
  const [x,y,w,h]=box;
  const rows=[
    ['01   INCOMING NOISE','a',red],
    ['02   ANTI-NOISE','b',blue],
    ['03   SUM AT ONE POINT','sum',green],
  ];
  d.layer('housing','Scope housing',()=>{
    d.rect(x+11,y+11,w,h,black);
    d.rect(x,y,w,h,black);
  });
  const pad=31, rowHeight=(h-2*pad)/3;
  rows.forEach(([name,key,color],i)=>{
    const row=y+pad+i*rowHeight;
    d.layer(key,['Incoming noise','Anti-noise','Combined signal'][i],()=>{
      d.layer('label','Trace label',()=>d.label(name,x+pad,row+26,29,color,'Pixelify'));
      const bx=x+pad, by=row+43, bw=w-2*pad, bh=rowHeight-60;
      d.layer('grid','Screen grid',()=>grid(d,bx,by,bw,bh,12,4),{elements:false});
      if(i<2||t>=9)d.layer('trace','Waveform',()=>trace(d,state.samples,key,[bx,by,bw,bh],color));
    });
  });
}

function waveformIntro(d,box,state) {
  const [x,y,w,h]=box;
  d.layer('housing','Scope housing',()=>{
    d.rect(x+10,y+10,w,h,black);
    d.rect(x,y,w,h,black);
  });
  d.layer('label','Trace label',()=>d.label('AIR PRESSURE OVER TIME',x+27,y+43,30,red,'Pixelify'));
  d.layer('grid','Screen grid',()=>grid(d,x+25,y+66,w-50,h-92,12,5),{elements:false});
  d.layer('trace','Waveform',()=>trace(d,state.samples,'a',[x+25,y+65,w-50,h-91],red));
}

function actorScene(d,[x,y,s],t,wearing) {
  const step=(px,py)=>[x+px*s,y+py*s];
  const drawRect=(px,py,w,h,fill,stroke)=>d.rect(...step(px,py),w*s,h*s,fill,stroke,stroke?5*s:0);
  const path=(points,color=black,width=6)=>d.path(linePath(points.map(([px,py])=>step(px,py))),color,width*s);
  const activated=t>=.65;
  if(activated){
    const arrive=phase(t,.65,.55);
    const offset=(1-arrive)*35;
    d.layer('floor','Floor line',()=>drawRect(-12,235,735,7,black));
    d.layer('rattle-box','Rattle box',()=>{
      drawRect(14+offset,55,212,161,black);
      drawRect(4+offset,43,212,161,black);
      drawRect(20+offset,57,139,130,'#352f20');
      d.circle(...step(89+offset,122),51*s,'#2b2920',red,9*s);
      d.circle(...step(89+offset,122),29*s,black);
      drawRect(173+offset,65,25,12,green);
      drawRect(173+offset,94,25,12,white);
      drawRect(173+offset,123,25,12,white);
      d.layer('label','Rattle box label',()=>d.label('RATTLE BOX',...step(11+offset,274),25*s,black,'Pixelify'));
    });
    d.layer('waves','Sound pulses',()=>{
      const movement=wearing?Math.min(22.65,t):t;
      for(let i=0;i<3;i++){
        const shift=Math.floor((movement*14+i*2)%14);
        const sx=248+i*61+shift;
        path([[sx,78],[sx+18,78],[sx+18,100],[sx+36,100],[sx+36,138],[sx+18,138],[sx+18,161],[sx,161]],red,7);
      }
    });
  }
  const fx=550, fy=95;
  d.layer('listener','Listener',()=>{
    d.circle(...step(fx,fy),43*s,yellow,black,7*s);
    path([[fx,fy+46],[fx,fy+97],[fx-35,226]]);
    path([[fx,fy+97],[fx+37,226]]);
    path([[fx-42,fy+72],[fx,fy+61],[fx+42,fy+72]]);
    d.layer('expression','Expression',()=>{
      const annoyed=activated&&!wearing;
      path([[fx-19,fy-9],[fx-9,annoyed?fy-4:fy-9]],black,5);
      path([[fx+8,annoyed?fy-4:fy-9],[fx+18,fy-9]],black,5);
      path(annoyed?[[fx-14,fy+21],[fx-4,fy+15],[fx+13,fy+19]]:[[fx-13,fy+13],[fx,fy+22],[fx+14,fy+13]],black,5);
    });
    if(wearing)d.layer('headphones','Headphones',()=>{
      path([[fx-50,fy+1],[fx-50,fy-26],[fx-29,fy-58],[fx+29,fy-58],[fx+50,fy-26],[fx+50,fy+1]],black,9);
      drawRect(fx-57,fy-4,17,38,black);
      drawRect(fx+40,fy-4,17,38,black);
    });
  });
}

function phaseInstrument(d,[x,y,w],state,t) {
  if(t>=9)return;
  d.rect(x,y,w,95,black);
  d.label('PHASE DIFFERENCE',x+22,y+40,29,white,'Pixelify');
  d.label(`${Math.round(state.target).toString().padStart(3,'0')}°`,x+w-23,y+64,54,blue,'SpaceMono','end');
  d.rect(x+23,y+64,(w-194)*state.target/180,8,blue);
}

function headphone(d,[x,y,w,h],t,quieter) {
  const px=(u,v)=>[x+w*u,y+h*v];
  const line=(points,color,width=5,dash=[])=>d.path(linePath(points.map(([u,v])=>px(u,v))),color,width,'none',dash);
  const part=(a,b,c,e,fill,stroke=quiet)=>d.rect(...px(a,b),w*c,h*e,fill,stroke,3);
  const caption=(text,a,b,color=white)=>d.label(text,...px(a,b),29,color,'Pixelify');
  d.layer('grid','Earcup display',()=>{
    d.rect(x+10,y+11,w,h,black);
    grid(d,x,y,w,h,15,11);
  },{elements:false});
  const reveal=glide(phase(t,14,.8));
  const shift=.085*(1-reveal);
  // Ear cup section, with the vented shell, speaker, cushion and the ear drawn separately.
  d.layer('shell','Earcup shell',()=>{
    part(.36-shift,.24,.47,.53,'#34362c');
    part(.42-shift,.29,.33,.43,black);
    part(.59,.28,.11,.46,'#a39b76',white);
    part(.62,.33,.06,.36,'#484a3b');
    part(.73+shift,.30,.10,.43,'#585c51');
  });
  const ear=[[.92,.33],[.86,.34],[.82,.42],[.82,.55],[.86,.60],[.87,.70],[.91,.74],
    [.94,.68],[.94,.58],[.91,.55],[.88,.55],[.88,.46],[.91,.42]];
  d.layer('ear','Ear',()=>line(ear,white,9));
  d.layer('microphone','Microphone',()=>{
    part(.25,.41,.07,.13,'#443a24',yellow);
    d.circle(...px(.285,.475),w*.018,yellow);
  });
  d.layer('processor','Processor',()=>part(.43,.48,.13,.13,'#233c4c',blue));
  d.layer('speaker','Speaker',()=>part(.63,.49,.035,.11,blue));
  d.layer('ambient','Ambient sound path',()=>line([[.10,.75],[.44,.75],[.72,.57],[.83,.57]],red,6,[12,10]));
  const electrical=[[.285,.41],[.285,.36],[.495,.36],[.495,.48],[.495,.64],[.645,.64],[.645,.60]];
  const antiNoise=[[.67,.55],[.71,.55],[.765,.55],[.83,.57]];
  d.layer('control','Electronic control path',()=>line(electrical,blue,5));
  d.layer('anti-noise','Anti-noise path',()=>line(antiNoise,blue,6,[9,7]));
  const electronic=pointOn(electrical.map(([u,v])=>px(u,v)),glide(phase(t,15,2.3)));
  const output=pointOn(antiNoise.map(([u,v])=>px(u,v)),glide(phase(t,17.2,1.9)));
  if(t>=15&&t<17.4)d.layer('control-pulse','Electronic pulse',()=>d.rect(electronic[0]-9,electronic[1]-9,18,18,blue));
  if(t>=17.2&&t<19.2)d.layer('anti-noise-pulse','Anti-noise pulse',()=>d.circle(...output,9,blue));
  if(t>=19)d.layer('result-point','Cancellation point',()=>d.circle(...px(.83,.57),12,quieter?green:red));
  d.layer('mic-label','Microphone callout',()=>{
    caption('01 MIC',.08,.23,yellow);
    line([[.17,.25],[.285,.34],[.285,.39]],yellow,2);
  });
  d.layer('processor-label','Processor callout',()=>{
    caption('02 PROCESSOR',.35,.13,blue);
    line([[.49,.16],[.49,.34]],blue,2,[7,7]);
  });
  d.layer('speaker-label','Speaker callout',()=>{
    caption('03 SPEAKER',.65,.20,blue);
    line([[.73,.22],[.648,.46]],blue,2,[7,7]);
  });
  d.layer('outside-label','Outside noise label',()=>caption('OUTSIDE NOISE',.075,.82,red));
  d.layer('ear-label','Ear callout',()=>{
    caption('EAR',.865,.86,white);
    line([[.9,.81],[.9,.75]],white,2);
  });
}

export function evaluateAcousticTerminal(width,height,t,degrees,settings) {
  const tall=width<height;
  const layout=layouts[tall?'portrait':'landscape'];
  const d=drawing(...layout.view);
  const state=acousticState(t,degrees,settings);
  const {cancelled,quieter}=state;
  const ending=t>=acousticEndingStart;
  d.layer('background','Background',()=>d.rect(0,0,d.w,d.h,yellow));
  d.layer('dot-grid','Dot grid',()=>{
    for(let y=31;y<d.h;y+=38)for(let x=31;x<d.w;x+=38)d.rect(x,y,2,2,'#9f782b');
  },{elements:false});
  d.layer('header','Terminal header',()=>{
    d.label('ACOUSTIC TEST TERMINAL',layout.x,94,35,black,'Pixelify');
    d.label('HERALD FAUST',layout.x+layout.w,94,24,black,'SpaceMono','end');
    d.rect(layout.x,114,layout.w,4,black);
  });
  const title=t<4?['INCOMING','NOISE']:
    t<9?['MAKE THE','OPPOSITE']:
    t<14?['DESTRUCTIVE','INTERFERENCE']:
    !ending?['INSIDE THE','EARCUP']:['FIGHTING NOISE','WITH NOISE'];
  const size=tall?layout.titleSize:(t>=9&&t<14||ending)?69:layout.titleSize;
  const beat=t<4?'intro':t<9?'opposition':t<14?'interference':ending?'ending':'earcup';
  d.layer(`${beat}-title`,'Headline',()=>labels(d,title,layout.x,layout.titleY,size,layout.titleGap));
  if(t<4 || ending){
    d.layer(`${beat}-illustration`,'Illustration',()=>actorScene(d,layout.actors,t,ending));
    if(t>=1.5&&t<4)d.layer('intro-scope','Incoming waveform display',()=>waveformIntro(d,layout.intro,state));
    if(ending){
      const [x,y,w]=layout.intro;
      const {world,listener}=acousticEndingText(state,settings?.ending);
      d.layer('ending-panel','Ending panel',()=>{
        if(world.trim()||listener.trim())d.layer('plate','Panel background',()=>d.rect(x,y,w,176,black));
        d.layer('world','World line',()=>d.label(world,x+32,y+66,43,red,'Pixelify','start',w-64),{elements:false});
        d.layer('listener','Listener line',()=>d.label(listener,x+32,y+133,43,quieter?green:white,'Pixelify','start',w-64),{elements:false});
      });
    }
  }else if(t<14){
    d.layer(`${beat}-scope`,'Waveform display',()=>waveformDeck(d,layout.deck,state,t));
    if(t<9)d.layer('phase-meter','Phase meter',()=>phaseInstrument(d,layout.knob,state,t));
    if(t>=9){
      const [x,y]=layout.caption;
      const settled=t>=10.4;
      const message=!settled?'ADDING THE WAVES':cancelled?'SIGNAL CANCELLED':'RESIDUAL SOUND';
      d.layer('interference-readout','Interference readout',()=>{
        d.label(message,x,y,tall?66:49,black,'Barlow');
        d.label(`SUM AMPLITUDE ${state.sumAmplitude.toFixed(2)}`,x,y+53,29,black,'SpaceMono');
        if(settled)d.label('IDEALIZED AT ONE POINT',x,y+100,31,black,'Pixelify');
      });
    }
  }else{
    d.layer('earcup-schematic','Earcup diagram',()=>headphone(d,layout.schematic,t,quieter));
    const [x,y]=layout.caption;
    d.layer('earcup-legend','Earcup legend',()=>{
      d.label(t>=19?(quieter?'QUIETER AT THE EAR':'SOUND AT THE EAR'):'FOLLOW THE SIGNAL',x,y,tall?62:47,black,'Barlow');
      d.label('ACOUSTIC PATH',x,y+57,27,black,'SpaceMono');
      d.rect(x,y+69,155,6,red);
      const next=tall?305:0, row=tall?0:54;
      d.label('ELECTRONIC CONTROL',x+next,y+57+row,27,black,'SpaceMono');
      d.rect(x+next,y+69+row,155,6,'#1453ae');
    });
  }
  return d;
}
