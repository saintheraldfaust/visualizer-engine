import {performanceAt} from './player-motion.mjs';
import {drawSketch} from './sketch.mjs';
import {simulate} from './simulation';
import {solar} from './solar.mjs';
import {isPortrait,portrait as drawPortrait,narrative,defaultNarrative,defaultPresenter} from './presenters.mjs';
import {compose,type Placed} from './composition';
import {ruleWeight} from './routes.mjs';
import {arrive} from './performance.mjs';
import {drawAsset,categories} from './assets.mjs';
import {flatGlobe,ball,globe,sky,rust} from './illustration';
import {cabinet,displaySize,readable} from './arcade';
import {drawing} from '../../proofs/src/drawing.mjs';
import {phase, glide, snap} from '../../proofs/src/motion.mjs';
import type {Asset,Program,ProgramStyle,Environment} from './contract';

type DrawTarget = ReturnType<typeof drawing>;
type Rect = [number,number,number,number];


export function evaluateProgram(program:Program, environment:Environment, width:number, height:number, elapsed:number,duration=8,artwork:'dimensional'|'flat'='flat',assets:Asset[]=[]) {
  const designs=new Map(assets.filter(a=>a.environment===(['crt','handheld','circuit','systems-dark'].includes(environment)?'arcade':environment)).map(a=>[a.kind,a]));
  const dimensional=artwork==='dimensional';
  const graph=environment==='workshop';
  const portrait=width<height;
  const d=portrait?drawing(1080,1920):drawing(1920,1080);
  const style=program.style;
  // Resolve the active cast before computing cues, layout, highlights or hit targets.
  const [vw,vh]=displaySize(portrait);
  const marks=compose(program,vw,vh).filter(m=>elapsed>=m.enter&&(m.exit==null||elapsed<m.exit));
  const latest=(kind:string,role?:string)=>marks.filter(m=>m.kind===kind&&(!role||m.role===role)).sort((a,b)=>b.enter-a.enter)[0];
  const cue=latest('cue');
  const dialogue=latest('speech');
  const focus=dialogue?.role;
  const highlight=focus==='signal'?rust:sky;
  const seconds=Math.min(elapsed,.98)*duration;
  // Section names belong to navigation. Keep the cabinet readout functional.
  const clock=(seconds:number)=>[Math.floor(seconds/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,'0')).join(':');
  const caption=cue?.id.startsWith('section-')?clock(elapsed*duration)+'  /  '+clock(duration):
    cue?.text??'';
  const viewport=cabinet(d,program.title,Math.min(1,elapsed/(cue?.exit!=null?1:.92)),caption,
    cue?'cue-'+cue.id:'caption',environment,
    performanceAt(program,environment,elapsed*duration,duration,portrait?'portrait':'landscape'));
  const roles={...viewport.paint};
  if(style)for(const key of Object.keys(roles) as (keyof typeof roles)[]){
    roles[key]=readable(style[key],viewport.screen,roles[key]);
  }
  const {left,top}=viewport;
  const unit=Math.min(vw,vh);
  // Resolve detail colors against underlying solid artwork in paint order.
  const fills:{x:number,y:number,w:number,h:number,round:boolean,color:string}[]=[];
  function groundAt(x:number,y:number){
    for(let i=fills.length-1;i>=0;i--){
      const f=fills[i],dx=Math.abs(x-f.x),dy=Math.abs(y-f.y);
      if(f.round?Math.hypot(dx,dy)<=Math.min(f.w,f.h)/2:dx<=f.w/2&&dy<=f.h/2)return f.color;
    }
    return viewport.screen;
  }
  for(const object of marks){
    if(object.kind==='cue')continue;
    const moving=['orbit','fall','travel'].includes(object.motion);
    const span=object.settle-object.enter;
    const tracing=object.kind==='arrow'||object.kind==='connector';
    const traceTime=Math.min(.52,.24+Math.hypot(object.width,object.height)/1100);
    const entrance=moving?span:Math.min(span,(tracing?traceTime:.36)/duration);
    const time=entrance>0?phase(elapsed,object.enter,entrance):1;
    const [x,w,h]=[left+object.x,object.width,object.height];
    const lift=object.motion==='slide'||(object.kind==='type'&&object.motion==='snap')
      ?(1-glide(time))*Math.min(unit*.05,object.kind==='type'?object.points*.22:32):0;
    const y=top+object.y+lift;
    const growth=object.motion==='snap'?snap(time):1;
    const values:Rect=[x,y,w,h];
    const cx=x+w/2,cy=y+h/2;
    const kind=object.kind==='astronaut'?'character':object.kind==='speech'?'narrative':object.kind;
    const design=designs.get(kind)??(kind==='character'?defaultPresenter:undefined);
    const routed=tracing;
    const layer=(fn:()=>void)=>d.layer('program/'+object.id,design?.name??object.id.replaceAll('-',' '),fn,{elements:false});
    if(kind==='sketch'){
      const source=program.portrait.find(mark=>mark.id===object.id)!.text;
      drawSketch(d,source,elapsed*duration,duration,viewport,graph,program.hair);
      continue;
    }
    if(kind==='simulation'){
      const source=program.portrait.find(mark=>mark.id===object.id)!.text;
      const image=simulate(source,w,h,(elapsed-object.enter)*duration,((object.exit??1)-object.enter)*duration,roles,!dimensional,graph);
      layer(()=>d.bitmap(image,[0,0,image.width,image.height],x,y,w,h));
      continue;
    }
    if(kind==='solarSystem'){
      if(w>0&&h>0)d.layer('program/'+object.id,'Solar system',()=>{
        const age=elapsed-object.enter;
        solar(d,x,y,w,h,age*duration,age/((object.exit??1)-object.enter),dimensional,graph);
      },{elements:false});
      continue;
    }
    if(kind==='wave'){
      // A short train of wavefronts travels from the edge nearest the source.
      const direction=object.text.trim().toLowerCase()==='left'?-1:1;
      const age=Math.max(0,(elapsed-object.enter)*duration);
      const length=(span>0?span:1-object.enter)*duration;
      const travel=Math.min(1.08,length);
      if(w>0&&h>0&&travel>0&&age<travel+length)layer(()=>{
        for(let i=0;i<3;i++){
          const beat=age/travel-i*.26;
          const p=beat-Math.floor(beat/1.45)*1.45;
          if(beat<0||p>=1||age+(1-p)*travel>length+.0001)continue;
          const line=Math.min(w*.08,h*.07)*Math.min(1,p*8,(1-p)*6);
          if(line<=0)continue;
          const center=x+w*(direction>0?p:1-p);
          const half=h*(.15+p*.31);
          const bend=Math.min(w*.14,half*.32,w*p);
          d.path(`M${center-direction*bend} ${cy-half}q${direction*bend*2} ${half} 0 ${2*half}`,roles[object.role],line);
        }
      });
      continue;
    }
    if(kind==='narrative'){
      if(object!==dialogue)continue;
      const speaker=latest('astronaut');
      let baseline=top+object.y;
      // A grounded presenter can sit below its original box. Keep the words
      // close by in that column without moving side-by-side text.
      if(speaker&&designs.get('character')?.form===7&&
        object.x<speaker.x+speaker.width&&object.x+object.width>speaker.x){
        const head=top+vh-4-Math.min(speaker.height,speaker.width*1034/868);
        baseline=Math.max(top+5,head-h-10);
      }
      const featured=object.exit!=null;
      const treatment=design??(featured
        ?{...defaultNarrative,environment,form:1,color:5,motion:2,weight:4,detail:portrait?0:1}
        :{...defaultNarrative,environment,form:object.figures?1:defaultNarrative.form});
      layer(()=>narrative(d,treatment,x,baseline,w,h,
        Math.max(0,elapsed-object.enter)*duration,highlight,object.text,featured?1.8:1));
      continue;
    }
    if(isPortrait(design)){
      const floor=top+vh-3;
      const scale=object.motion==='snap'?Math.min(1,arrive(time)):1;
      const W=w*scale,H=h*scale;
      const start=Math.max(top+3,Math.min(floor-H,cy-H/2));
      layer(()=>drawPortrait(d,design,cx-W/2,start,W,H,Math.max(0,seconds-object.enter*duration),
        design.form===7?floor:start+H));
      continue;
    }
    if((design&&!moving)||['artifact','arrow','connector','pointer'].includes(kind)){
      const form=kind==='artifact'?Math.max(0,categories.artifact.slice(1).findIndex(v=>v.toLowerCase()===object.text.toLowerCase().trim())):0;
      const asset=design??{kind,form,color:0,weight:2,detail:0,motion:kind==='artifact'&&form>=6?0:1,shapes:[],environment};
      const subject=kind==='character'?highlight:roles[object.role];
      const scale=routed||object.motion!=='snap'?1:arrive(time);
      const localTime=Math.max(0,seconds-object.enter*duration);
      const reveal=routed&&object.motion!=='cut'?glide(time):1;
      layer(()=>drawAsset(d,asset,cx-w*scale/2,cy-h*scale/2-(routed?lift:0),w*scale,h*scale,localTime,subject,object.text,reveal));
      continue;
    }
    if(object.kind==='earth'||object.kind==='mars'){
      const mars=object.kind==='mars';
      const radius=Math.min(w,h)*growth/2;
      const active=focus===(mars?'signal':'surface');
      if(radius>0)layer(()=>dimensional
        ?globe(d,cx,cy,radius,mars,seconds,active)
        :flatGlobe(d,cx,cy,radius,mars,seconds,active,graph));
      continue;
    }
    if(object.kind==='metric'){
      if(object===latest('metric',object.role)){
        const size=Math.min(h*.94,object.size*1080)*(.85+.15*growth);
        const color=readable(dialogue?roles.ink:roles[object.role],groundAt(cx,cy),viewport.screen);
        layer(()=>d.label(object.text,cx,cy+size*.33,size,color,'Barlow','middle',w));
      }
      continue;
    }
    if(moving){
      const body=(x:number,y:number,r:number,color:string,stroke='none',sw=0)=>design
        ?drawAsset(d,design,x-r,y-r,r*2,r*2,seconds,color)
        :ball(d,x,y,r,color,dimensional,stroke,sw);
      d.layer('program/'+object.id,design?.name??object.motion,()=>{
        const radius=Math.min(Math.max(unit*.012,object.size*unit/2),object.motion==='orbit'?Math.min(w,h)*.22:unit*.25);
        if(object.motion==='orbit'){
          const cx=x+w/2,cy=y+h/2,r=Math.min(w,h)/2-radius;
          if(r<=0)return;
          // Show the complete trajectory immediately. The moving body carries the action.
          const turns=Math.max(1,Math.round(span*duration/4));
          const angle=time*turns*Math.PI*2-Math.PI/2;
          const px=cx+r*Math.cos(angle),py=cy+r*Math.sin(angle);
          d.layer('path','Orbit path',()=>{
            for(let i=0;i<48;i++){
              const a=i*Math.PI/24;
              d.circle(cx+r*Math.cos(a),cy+r*Math.sin(a),unit*.005,roles[object.role]);
            }
          },{elements:false});
          d.layer('body','Orbiting body',()=>{
            for(let i=5;i>=1;i--){
              const a=angle-i*.083;
              d.circle(cx+r*Math.cos(a),cy+r*Math.sin(a),radius*(6-i)*.13,roles[object.role]);
            }
            body(px,py,radius,roles[object.role],viewport.screen,3);
          },{elements:false});
        }else{
          const fall=object.motion==='fall';
          // Repeat long drop demonstrations with a short landing hold.
          const cycles=Math.max(1,Math.round(span*duration/2.6));
          const beat=time===1?1:(time*cycles)%1;
          const color=roles[object.role];
          if(fall){
            // Free fall, a brief impact, then two progressively shorter ballistic arcs.
            const contact=phase(beat,.59,.055);
            const squash=.17*Math.sin(contact*Math.PI);
            const bounce=(start:number,span:number)=>{
              const p=phase(beat,start,span);
              return 4*p*(1-p);
            };
            const drop=phase(beat,.04,.55)**2-.13*bounce(.645,.21)-.022*bounce(.855,.09);
            const cy=y+radius+Math.max(0,h-2*radius)*drop;
            body(x+w/2,cy+radius*squash,radius*(1-squash),color);
            if(contact>0&&contact<1)for(const side of [-1,1]){
              const u=x+w/2+side*radius*(1+contact);
              d.path(`M${u} ${y+h-5}h${side*radius*(1-contact)}`,color,5);
            }
          }else{
            // Constant velocity along the centerline of narrow travel lanes.
            const dx=Math.max(0,w-2*radius),dy=Math.max(0,h-2*radius);
            const px=x+w/2+dx*(time-.5),py=y+h/2+dy*(time-.5);
            const tail=Math.min(time,.14,1-time);
            if(tail>0)d.path(`M${px-tail*dx} ${py-tail*dy}L${px} ${py}`,color,radius*.55);
            body(px,py,radius,color,viewport.screen,3);
          }
        }
      },{elements:false});
      continue;
    }
    const name=object.kind==='type'?'Text':object.id.replaceAll('-',' ');
    let color=roles[object.role];
    const label=object.kind==='type';
    const ground=groundAt(cx,label?y-h/2:cy);
    if(label||object.kind==='line'||(graph&&object.kind==='rectangle'&&object.role==='ink'&&ground!==color)){
      color=readable(style?.[object.role]??color,ground,ground===viewport.screen?roles[object.role]:viewport.screen);
    }
    if(object.kind==='dot'||object.kind==='rectangle'){
      const round=object.kind==='dot';
      fills.push({x:round?cx:x+w*growth/2,y:cy,w:w*growth,h:round?h*growth:h,round,color});
    }
    d.layer(`program/${object.id}`,name,()=>drawObject(d,object,values,color,roles,growth,dimensional,style),{elements:false});
  }
  return d;
}

function drawObject(d:DrawTarget, object:Placed, rect:Rect, role:string, roles:Record<string,string>,growth:number,dimensional:boolean,style?:ProgramStyle){
  const [x,y,w,h]=rect;
  const size=object.size*Math.min(d.w,d.h);
  if(object.rule){d.rect(x,y,w*growth,h,role);return;}
  switch(object.kind){
    case 'rectangle': {
      // Keep rules, grid marks and small details in the same plane.
      const depth=dimensional&&Math.min(w*growth,h)>=36?Math.min(12,Math.min(w*growth,h)*.12):0;
      if(depth)d.rect(x+depth,y+depth,w*growth-depth,h-depth,'#000000',undefined,0,6);
      d.rect(x,y,w*growth-depth,h-depth,role,roles.ink,style?.outline??0,Math.min(style?.cornerRadius??10,w*.5,h*.5));
      break;
    }
    case 'dot':
      ball(d,x+w/2,y+h/2,Math.min(w,h)*growth/2,role,dimensional,roles.ink,style?.outline??0);
      break;
    case 'sprite': {
      const colors=['',roles.ink,roles.surface,roles.accent,roles.signal];
      const cell=Math.min(w,h)*growth/8;
      if(cell>0)object.text.split('/').forEach((row,j)=>[...row].forEach((value,i)=>{
        if(value!=='0')d.rect(x+w/2+(i-4)*cell,y+h/2+(j-4)*cell,cell,cell,colors[Number(value)]);
      }));
      break;
    }
    case 'type': {
      const scale=.84+.16*growth;
      d.label(object.text,x,y,object.points*scale,role,object.font,object.centered?'middle':'start',w*scale);
      break;
    }
    case 'line':
      d.path(`M${x} ${y}L${x+w*growth} ${y+h*growth}`,role,ruleWeight(size));
      break;
  }
}
