import {drawing} from '../../proofs/src/drawing.mjs';
import {grid, palettes} from '../../proofs/src/shuffle.mjs';
import {phase, glide, snap} from '../../proofs/src/motion.mjs';
import type {Program,Environment} from './contract';

type DrawTarget = ReturnType<typeof drawing>;
type Rect = [number,number,number,number];

export function evaluateProgram(program:Program, environment:Environment, width:number, height:number, elapsed:number) {
  const portrait=width<height;
  const d=portrait?drawing(1080,1920):drawing(1920,1080);
  const palette=palettes[environment]??palettes.exhibit;
  d.layer('background','Background',()=>d.rect(0,0,d.w,d.h,palette.ground));
  d.layer('grid','Grid',()=>grid(d,palette.grid,portrait?67:64),{elements:false});
  const roles = {ink:palette.ink,surface:palette.panel,accent:palette.focus,signal:palette.track[0]};
  for(const object of program[portrait?'portrait':'landscape']){
    if(elapsed<object.enter)continue;
    const time=object.settle>object.enter?phase(elapsed,object.enter,object.settle-object.enter):1;
    const [x,w,h]=[object.x*d.w,object.width*d.w,object.height*d.h];
    const lift=object.motion==='slide'?(1-glide(time))*Math.min(d.w,d.h)*.065:0;
    const y=object.y*d.h+lift;
    const growth=object.motion==='snap'?snap(time):1;
    const values:Rect=[x,y,w,h];
    const name=object.kind==='type'?'Text':object.kind.charAt(0).toUpperCase()+object.kind.slice(1);
    d.layer('object-'+object.id,name,()=>drawObject(d,object,values,roles[object.role],growth),{elements:false});
  }
  return d;
}

function drawObject(d:DrawTarget, object:Program['portrait'][number], rect:Rect, role:string, growth:number){
  const [x,y,w,h]=rect;
  const size=object.size*Math.min(d.w,d.h);
  switch(object.kind){
    case 'rectangle':
      d.rect(x,y,w*growth,h,role);
      break;
    case 'dot':
      if(growth>0)d.circle(x+w/2,y+h/2,Math.min(w,h)*growth/2,role);
      break;
    case 'type':
      if(growth>0)d.label(object.text,x,y,Math.min(size*growth,w/Math.max(1,[...object.text].length*.61)),role,'Barlow');
      break;
    case 'line':
      d.path(`M${x} ${y}L${x+w*growth} ${y+h*growth}`,role,Math.max(2,size));
      break;
  }
}
