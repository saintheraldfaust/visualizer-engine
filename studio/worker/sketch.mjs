import {prop} from './props.mjs';
import {commuter} from './commuter.mjs';
import svgpath from 'svgpath';
import {evaluate} from './simulation';

// A sketch can emit only bounded drawing data, never canvas or DOM calls.
export function drawSketch(d,source,t,D,viewport,graph){
  const {left,top,width:W,height:H,paint}=viewport;
  const commands=evaluate(source,{W,H,t,D,u:t/D,...paint,graph});
  if(!Array.isArray(commands)||commands.length>320)throw Error('Invalid sketch');
  const groups=new Map();
  let layer,x=left,y=top,scale=1;
  const num=x=>Number.isFinite(x)&&Math.abs(x)<=20000;
  const positive=x=>num(x)&&x>=0;
  const color=c=>typeof c==='string'&&/^(none|#[0-9a-f]{6}([0-9a-f]{2})?)$/i.test(c);
  for(const command of commands){
    if(!Array.isArray(command))throw Error('Expected a sketch command');
    const [kind,...args]=command;
    const [a,b,c,e,f,g,h,i]=args;
    if(kind==='layer'&&typeof a==='string'&&/^[a-z0-9-]{1,64}$/.test(a)&&typeof b==='string'&&b.length<=80&&!groups.has(a)){
      layer={name:b,items:[]};
      groups.set(a,layer);
      continue;
    }
    if(kind==='place'&&num(a)&&num(b)&&positive(c)&&c<=10){
      x=left+a;y=top+b;scale=c;
      continue;
    }
    if(kind==='prop'&&layer&&args.length===5&&typeof a==='string'&&num(b)&&num(c)&&positive(e)&&num(f)){
      const px=x+b*scale,py=y+c*scale,width=e*scale;
      layer.items.push(()=>prop(d,a,px,py,width,f));
      continue;
    }
    if(kind==='commuter'&&layer&&args.length===5&&args.every(num)&&
      [a,c,f].every(v=>v>=0&&v<=1)&&Math.abs(e)<=1){
      const origin=[x,y,scale];
      layer.items.push(()=>commuter(d,...origin,...args));
      continue;
    }
    const valid=kind==='rect'&&args.length===8&&num(a)&&num(b)&&positive(c)&&positive(e)&&color(f)&&color(g)&&positive(h)&&positive(i)
      ||kind==='circle'&&args.length===6&&num(a)&&num(b)&&positive(c)&&color(e)&&color(f)&&positive(g)
      ||kind==='path'&&args.length===4&&typeof a==='string'&&a.length<=16000&&color(b)&&positive(c)&&color(e)
      ||kind==='label'&&args.length===8&&typeof a==='string'&&a.length<=160&&num(b)&&num(c)&&positive(e)&&color(f)
        &&['Barlow','Anton','SpaceMono','Pixelify'].includes(g)&&['start','middle','end'].includes(h)&&positive(i);
    if(!layer||!valid)throw Error('Invalid sketch command: '+String(kind).slice(0,40));
    const X=v=>x+v*scale,Y=v=>y+v*scale,S=v=>v*scale;
    const values=kind==='rect'?[X(a),Y(b),S(c),S(e),f,g,S(h),S(i)]:
      kind==='circle'?[X(a),Y(b),S(c),e,f,S(g)]:
      kind==='label'?[a,X(b),Y(c),S(e),f,g,h,S(i)]:
      [svgpath(a).scale(scale).translate(x,y).round(2).toString(),b,S(c),e];
    layer.items.push(()=>d[kind](...values));
  }
  const first=d.marks.length;
  for(const [id,{name,items}] of groups)d.layer('program/'+id,name,()=>items.forEach(draw=>draw()),{elements:false});
  const clip=left===0&&top===0?[0,0,W,H,0]:[left+3,top+3,W-6,H-6,15];
  for(const mark of d.marks.slice(first))mark.clip=clip;
}
