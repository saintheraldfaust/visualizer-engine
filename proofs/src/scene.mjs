import {drawing} from './drawing.mjs';
import {drawShuffle, grid} from './shuffle.mjs';
import {drawBank, drawVoice, drawAnc} from './commissions.mjs';
import {randomStream} from './models.mjs';
import {glide, phase, linePath, lerp, pointOn} from './motion.mjs';

const typeWords = ['THE', 'MESS', 'IS THE', 'METHOD.'];
const segments = text => [...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text)].map(item=>item.segment);
const ink='#202019';

function editorial(d,t,{motion='hybrid', text='METHOD.'}={}) {
  const tall=d.w<d.h, changed=t>=2.8;
  const background=changed?'#fa572d':'#bfbdc3';
  d.rect(0,0,d.w,d.h,background);
  const words=[...typeWords.slice(0,3),text];
  const places=tall?[[92,399],[90,735],[92,1010],[92,1303]]:[[105,390],[446,390],[106,743],[545,743]];
  words.forEach((word,i)=>{
    if(t<i*.38) return;
    const characters=segments(word);
    const selected=motion==='stepped' ? characters.slice(0,Math.ceil(Math.max(0,t-i*.38)*12)).join('') : word;
    const [x,y]=places[i];
    const sizes=tall?[228,307,197,198]:[280,327,222,235];
    const size=i===3?Math.min(sizes[i],Math.floor((d.w-x-80)/(characters.length*.55))):sizes[i];
    if(i===1 && !changed) d.rect(x-15,y-size*.8,tall?800:890,size*.95,'#dbff58');
    d.label(selected,x,y,size,changed?'#fff6e1':ink,'Anton');
  });
}

function stickman(d,t) {
  const tall=d.w<d.h;
  d.rect(0,0,d.w,d.h,'#d9effb');
  grid(d,'#c5e0ef',62);
  const x=tall?570:1170,y=tall?910:538;
  const blink=t>=3.8&&t<4;
  const bend=glide(phase(t,1.1,.45));
  const react=glide(phase(t,2.86,.29));
  const faceY=y+react*22;
  const handX=lerp(x-223,x-157,bend), handY=lerp(y+160,y+48,bend);
  d.path(`M${x-272} ${y+400}h545`,'#456578',4);
  d.path(`M${x} ${faceY+100}L${x-36} ${y+252}L${x-140} ${y+399}M${x-36} ${y+252}L${x+119} ${y+399}M${x-13} ${y+144}L${handX} ${handY}M${x-13} ${y+144}l172 88`,ink,17);
  d.circle(x+10,faceY+7,108,'#9abdd0');
  d.circle(x,faceY,108,'#fff7e5',ink,7);
  for(const dx of [-49,27]) {
    if(blink)d.path(`M${x+dx-9} ${faceY-15}h18`,ink,7);
    else d.circle(x+dx,faceY-15,9,ink);
  }
  d.path(react>.6?`M${x-37} ${faceY+44}h58`:`M${x-37} ${faceY+36}q28 26 58 0`,ink,7);
  if (t>=1.55) {
    d.rect(handX-38,handY-41,76,64,'#ee633f',ink,6,2);
    d.path(`M${handX-18} ${handY-7}q20 -30 36 0`,ink,5);
  }
  d.label(t<2.86?'Recording.':'That was me?',86,tall?373:340,tall?118:135,ink,'Anton');
}

function relationships(d,t) {
  const tall=d.w<d.h, dark=t>=6;
  const fg=dark?'#fcf1d6':'#231c26', bg=dark?'#201c2a':'#f9f1e0';
  const node=dark?'#3a3248':'#fffaf0';
  const active=dark?'#b8a7ff':'#633ab9';
  d.rect(0,0,d.w,d.h,bg);
  grid(d,dark?'#3e374d':'#e3d8c7',52,26,true);
  const locations=tall?[[94,510],[325,875],[145,1250]]:[[109,505],[738,612],[1360,463]];
  const w=tall?560:430,h=150;
  const stages=['Gather','Verify','Publish'];
  d.label('From idea to cut',88,tall?324:306,tall?115:147,fg,'Barlow');
  for(let i=0;i<locations.length;i++) {
    if(t<i*.8) continue;
    const [x,y]=locations[i];
    if(i) {
      const [a,b]=locations[i-1];
      const p=tall?[[a+w/2,b+h],[a+w/2,y-67],[x+w/2,y-67],[x+w/2,y]]:
        [[a+w,b+h/2],[(a+w+x)/2,b+h/2],[(a+w+x)/2,y+h/2],[x,y+h/2]];
      d.path(linePath(p),active,6);
      if(t>= 1.2+i*.8 && t<2.5+i*.8) d.circle(...pointOn(p,phase(t,1.2+i*.8,1.3)),15,active,bg,4);
    }
    d.rect(x,y,w,h,node,fg,3,15);
    d.label(stages[i],x+35,y+100,61,fg,'Barlow');
  }
}

export const studies = {
  shuffle:{title:'Does this look random?', duration:8, draw:drawShuffle, key:4.65},
  bank:{title:'Send ₦500', duration:8, draw:drawBank, key:4.9},
  voice:{title:'Hearing yourself', duration:8, draw:drawVoice, key:4.55},
  anc:{title:'Cancel the noise', duration:8, draw:drawAnc, key:4.35},
  text:{title:'The mess is the method', duration:5, draw:editorial, key:2.5},
  character:{title:'That was me?', duration:6, draw:stickman, key:4.3},
  network:{title:'From idea to cut',duration:8,draw:relationships,key:6.7},
  bench:{title:'Common rendering fixture',duration:5,draw:benchmark,key:4.4},
};

function benchmark(d,t,options) {
  drawShuffle(d,t*1.6,{...options,alpha:options.alpha});
  const prng=randomStream(84);
  const tall=d.w<d.h, y=tall?1810:1002;
  for(let i=0;i<(options.density??720);i++){
    const x=89+(prng()%1000)/1000*(d.w-180);
    const rise=12*Math.sin(t*2+i*.038)+(prng()%24);
    d.circle(x,y+rise,1.35,i%3===0?'#6632cb':'#834122');
  }
  const trace=Array.from({length:160},(_,i)=>[90+i*4.4,y-30+13*Math.sin(i*.15+t)]);
  d.path(linePath(trace),'#26568d',3);
  d.label('₦500, 声音振动',tall?976:1800,y-25,39,'#272147','Barlow','end');
}

export function evaluate({study='shuffle',width=1080,height=1920,frame=0,numerator=30,denominator=1,...options}) {
  const tall=width<height;
  const out=drawing(tall?1080:1920,tall?1920:1080);
  const clip=studies[study];
  if (!clip) throw new Error(`Unknown proof: ${study}`);
  clip.draw(out,Math.min(clip.duration,frame*denominator/numerator),options);
  return out;
}
