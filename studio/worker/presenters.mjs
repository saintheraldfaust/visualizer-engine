import beanie from '../images/characters/beanie.png';
import glasses from '../images/characters/glasses.png';
import {glide,clamp} from '../../proofs/src/motion.mjs';
import {readable} from './arcade';

// Source windows exclude the transparent margins, including the asymmetrical
// space to the right of the sweater. The JPG originals remain untouched.
const portraits = [ [beanie,229,197,796,800], [glasses,88,220,868,1034] ].map(([src,...crop])=>{
  const image=new Image();
  image.src=src;
  return {image,crop};
});
export const portraitsReady=Promise.all(portraits.map(p=>p.image.decode()));
export const isPortrait=a=>a?.kind==='character' && [6,7].includes(a.form);
export const defaultPresenter={kind:'character',form:6,motion:1,name:'Beanie'};
export const defaultNarrative={kind:'narrative',form:0,color:0,weight:3,detail:0,motion:1,name:'Arcade'};

export function portrait(d,a,x,y,w,h,time,floor=y+h){
  const {image,crop}=portraits[a.form-6];
  if(!image.complete||!image.naturalWidth||w<=0||h<=0)return;
  const grounded=a.form===7;
  const phase=time*Math.PI*2/3.6;
  const amount=a.motion===0?0:a.motion===1?1:2;
  const beat=amount*Math.sin(phase*(amount===2?2:1));
  const scale=Math.min(w/crop[2],h/crop[3])*(grounded?1-.012*(amount+beat):1-.035*amount);
  const width=crop[2]*scale,height=crop[3]*scale;
  const top=grounded?floor-height:y+(h-height)/2+beat*height*.029;
  d.bitmap(image,crop,x+(w-width)/2,top,width,height,grounded);
}

const families=['Pixelify','Barlow','Anton','SpaceMono'];
const colors=['','#ffda00','#ff4687','#39a9ff','#a5db39','#fffbed'];
const dark=['','#844c00','#a31054','#154ec0','#28590b','#112441'];
const measure=document.createElement('canvas').getContext('2d');
function fit(text,font,w,h,max){
  measure.font=(font==='Barlow'?'700 ':'400 ')+'100px '+font;
  const words=text.trim().split(/\s+/);
  let best={size:0,lines:[]};
  // Measure the complete phrase once per candidate, independent of the reveal.
  for(let n=1;n<=Math.min(words.length,4);n++){
    const lines=[],rest=[...words];
    for(let i=n;i>0;i--){
      let line=rest.shift();
      const target=measure.measureText([line,...rest].join(' ')).width/i;
      while(rest.length>=i){
        const next=line+' '+rest[0];
        if(i>1&&Math.abs(measure.measureText(line).width-target)<Math.abs(measure.measureText(next).width-target))break;
        line=next;rest.shift();
      }
      lines.push(line);
    }
    const width=Math.max(...lines.map(l=>measure.measureText(l).width),1);
    const size=Math.min(max,w*98/width,h/(1.18*n));
    if(size>best.size)best={size,lines};
  }
  return best;
}

export function narrative(d,a,x,y,w,h,t,subject,text,scale=1){
  if(!text.trim()||w<=0||h<=0)return;
  const graph=a.environment==='workshop',screen=graph?'#f5fbff':'#151515';
  const palette=graph?dark:colors;
  const ink=readable(palette[a.color]||subject,screen,graph?'#113763':'#fffbed');
  const font=families[a.form],align=['middle','start','end'][a.detail];
  const cx=x+w*({start:.02,end:.98,middle:.5}[align]);
  const {size,lines}=fit(text,font,w*.96,h*.94,[0,36,46,58,72][a.weight]*scale);
  const elapsed=Math.max(0,t);
  const duration=Math.min(.85,.025*text.length);
  const progress=clamp(elapsed/duration);
  const total=lines.join(' ').length;
  let offset=0;
  lines.forEach((line,i)=>{
    const lift=a.motion===2?(1-glide(clamp((elapsed-i*.065)/.26)))*size*.24:0;
    const baseline=y+h/2+(i-(lines.length-1)/2)*size*1.18+size*.33+lift;
    let count=line.length;
    if(a.motion===1)count=Math.max(0,Math.ceil(total*progress)-offset);
    if(a.motion===3){
      const end=Math.max(0,Math.floor(total*progress)-offset);
      count=end>=line.length?line.length:line.indexOf(' ',end);
      if(count<0)count=line.length;
      if(total*progress<offset)count=0;
    }
    d.layer('line-'+i,'Dialogue',()=>{
      d.label(line,cx,baseline,size,ink,font,align,w*.96);
      if(count<line.length)d.marks.at(-1).reveal=count;
    },{elements:false});
    offset+=line.length+1;
  });
}
