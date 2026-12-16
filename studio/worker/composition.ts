import {labelFont} from '../../proofs/src/drawing.mjs';
import {strokes} from './routes.mjs';
import type {Program,ProgramMark,ProgramStyle} from './contract';

const fonts={condensed:'Anton',grotesk:'Barlow',pixel:'Pixelify',mono:'SpaceMono'};
const ctx=document.createElement('canvas').getContext('2d')!;
export type Placed=ProgramMark & {font:string,points:number,centered?:boolean,rule?:boolean,figures?:boolean};
const numbered=(m:ProgramMark)=>/^0\d\s/.test(m.text);
const numeric=(m:Placed)=>/^[+−=\-~≈]?\s*\p{Sc}?\s*\d/u.test(m.text)&&!numbered(m);
const route=(m:Placed)=>m.kind==='arrow'||m.kind==='connector';
const grid=(v:number)=>Math.round(v/8)*8;

// Use the same font resolver as the painter. Ink determines visible clearances,
// advance width determines whether canvas would shrink the label a second time.
function measure(m:Placed){
  ctx.font=labelFont(m,m.points);
  const t=ctx.measureText(m.text);
  const width=t.actualBoundingBoxRight+t.actualBoundingBoxLeft;
  const left=m.x-(m.centered?t.width/2:0)-t.actualBoundingBoxLeft;
  const top=m.y-t.actualBoundingBoxAscent,bottom=m.y+t.actualBoundingBoxDescent;
  return {left,right:left+width,top,bottom,width,advance:t.width};
}

function fit(m:Placed,maxWidth:number){
  const box=measure(m);
  return Math.min(m.points,m.points*maxWidth/Math.max(1,box.width,box.advance));
}

function box(m:Placed,x:number,y:number,width:number,height:number){
  Object.assign(m,{x,y,width,height});
}

function centered(items:Placed[],centers:number[],baseline:number,width:number,points:number,font:string){
  for(const m of items)Object.assign(m,{points,font,width,centered:true,y:baseline});
  const shared=Math.floor(Math.min(...items.map(m=>fit(m,width-2))));
  items.forEach((m,i)=>{
    m.points=shared;
    m.x=centers[i];
    const ink=measure(m);
    m.x+=centers[i]-(ink.left+ink.right)/2;
  });
}

// Recognize a single two-stop comparison from its drawing order. Use the
// landscape identities in both layouts, even when portrait coordinates drift.
function comparison(cut:Placed[],order:Map<string,number>,w:number,h:number,style?:ProgramStyle){
  const objects=cut.slice().sort((a,b)=>(order.get(a.id)??0)-(order.get(b.id)??0));
  const links=objects.filter(route);
  const hosts=objects.filter(m=>m.kind==='astronaut');
  if(links.length!==1||hosts.length>1)return false;
  const labels=objects.filter(m=>m.kind==='type');
  const symbols=objects.filter(m=>['artifact','sprite','earth','mars'].includes(m.kind));
  const rules=objects.filter(m=>(m.kind==='line'||m.kind==='rectangle')&&m.height<=12&&m.width>=40);
  if(rules.length>1||objects.some(m=>!['type','cue','astronaut','speech'].includes(m.kind)&&
    !symbols.includes(m)&&!rules.includes(m)&&!route(m)))return false;

  const illustrated=symbols.length===2;
  if(symbols.length&&!illustrated)return false;
  const values=illustrated?symbols:labels.filter(numeric);
  const words=labels.filter(m=>!values.includes(m));
  if(values.length!==2||words.length<2||words.length>4)return false;
  const captions=words.slice(-2),titles=words.slice(0,-2);
  // A pair of different planets may encode a physical scale comparison.
  if(illustrated&&values.some(m=>m.kind==='earth'||m.kind==='mars'))return false;
  const tall=w<h,host=hosts[0],speech=objects.filter(m=>m.kind==='speech');
  const left=host&&!tall?640:48,right=w-48;
  const span=right-left;
  const mid=(left+right)/2;
  const centers=[mid-grid(span*.24),mid+grid(span*.24)];
  const column=Math.min(span*.38,360);
  const main=style?fonts[style.displayFont]:'Barlow';
  const detail=style?fonts[style.detailFont]:'Pixelify';
  const height=host&&tall?520:h;
  const scale=tall&&!host?1.42:1;
  const offset=(height-504*scale)/2;
  const at=(y:number)=>grid(offset+y*scale);
  if(speech.length&&!host)return false;
  if(host){
    if(tall){
      box(host,(w-416)/2,h-448,416,416);
      for(const line of speech)box(line,48,504,w-96,112);
    }else{
      box(host,144,164,312,312);
      for(const line of speech)box(line,40,24,520,128);
    }
  }
  if(titles.length===2)centered([titles[0]],[mid],at(72),span,44*scale,detail);
  if(titles.length){
    const title=titles.at(-1)!;
    const small=numbered(title);
    centered([title],[mid],at(titles.length===2?176:116),span,(small?50:96)*scale,small?detail:main);
  }
  const shift=(2-titles.length)*48;
  const baseline=at((illustrated?244:268)-shift);
  centered(captions,centers,baseline,column,48*scale,detail);
  if(illustrated){
    const side=Math.min(column,grid((height-baseline-64)));
    values.forEach((m,i)=>box(m,centers[i]-side/2,baseline+24,side,side));
  }else{
    centered(values,centers,at(416-shift),Math.min(column,centers[1]-centers[0]-136),136*scale,main);
  }
  const [from,to]=values.map(m=>illustrated
    ?{left:m.x,right:m.x+m.width,top:m.y,bottom:m.y+m.height}
    :measure(m));
  const gap=to.left-from.right;
  const indent=Math.max(24,Math.min(64,gap*.18));
  const y=(from.top+from.bottom+to.top+to.bottom)/4;
  box(links[0],from.right+indent,y,gap-2*indent,0);
  if(rules.length){
    const rule=rules[0];
    box(rule,to.left,to.bottom+16,to.right-to.left,strokes.primary);
    rule.rule=true;
  }
  return true;
}

// Align nearly coincident baselines and left edges. Work with complete rows
// before playback, so a late entrance cannot resize an earlier word.
function typeset(cut:Placed[],w:number,h:number){
  const labels=cut.filter(m=>m.kind==='type').sort((a,b)=>a.y-b.y||a.x-b.x);
  const settled:{x:number,ink:ReturnType<typeof measure>}[]=[];
  while(labels.length){
    const first=labels.shift()!;
    const row=[first];
    while(labels.length&&labels[0].y-first.y<=12)row.push(labels.shift()!);
    row.sort((a,b)=>a.x-b.x);
    const baseline=Math.min(h-16,Math.max(24,first.y));
    for(const [i,m] of row.entries()){
      const edge=settled.find(p=>Math.abs(p.x-m.x)<=10);
      m.x=Math.max(12,edge?.x??m.x);
      m.y=baseline;
      const limit=row[i+1]?row[i+1].x-24:w-12;
      m.width=Math.max(1,Math.min(m.width||w,limit-m.x));
      m.points=fit(m,m.width);
      const ink=measure(m);
      let ceiling=12;
      for(const prev of settled){
        const other=prev.ink;
        if(other.right+8>ink.left&&other.left<ink.right+8)ceiling=Math.max(ceiling,other.bottom+12);
      }
      const room=m.y-ceiling;
      if(room<.7*(m.y-ink.top))m.y=Math.min(h-20,ceiling+m.y-ink.top);
      m.points*=Math.min(1,Math.max(1,m.y-ceiling)/Math.max(1,baseline-ink.top));
    }
    for(const m of row){
      const peers=row.filter(p=>p.font===m.font&&p.role===m.role&&Math.abs(p.size-m.size)<.012);
      m.points=Math.min(...peers.map(p=>p.points));
    }
    for(const m of row)settled.push({x:m.x,ink:measure(m)});
  }
}

export function compose(program:Program,w:number,h:number){
  const {style}=program;
  const order=new Map(program.landscape.map((m,i)=>[m.id,i]));
  const groups=new Map<number|undefined,Placed[]>();
  const all=(w<h?program.portrait:program.landscape).map(m=>{
    const display=m.size>=.06;
    const font=numbered(m)?'Pixelify':style
      ?fonts[display?style.displayFont:style.detailFont]:display?'Barlow':'Pixelify';
    const item:Placed={...m,font,points:m.size*1080,x:m.x*w,y:m.y*h,width:m.width*w,height:m.height*h};
    if(!groups.has(m.exit))groups.set(m.exit,[]);
    groups.get(m.exit)!.push(item);
    return item;
  });
  for(const cut of groups.values()){
    if(cut.some(m=>m.kind==='speech'&&/\p{Sc}\s*\d/u.test(m.text))){
      for(const m of cut)if(m.kind==='speech')m.figures=true;
    }
    if(comparison(cut,order,w,h,style))continue;
    typeset(cut,w,h);
    for(const m of cut){
      if(route(m)){
        if(m.height<=m.width*.2){m.y+=m.height/2;m.height=0;}
        else if(m.width<=m.height*.2){m.x+=m.width/2;m.width=0;}
      }
      if(m.kind==='rectangle'&&m.width>48&&m.height>0&&m.height<=10&&m.width>=m.height*10){
        const height=m.height<=5?strokes.divider:strokes.primary;
        m.y+=(m.height-height)/2;
        m.height=height;
      }
    }
  }
  return all;
}
