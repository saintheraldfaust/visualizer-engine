import {labelFont} from '../../proofs/src/drawing.mjs';
import {layerValue} from './layer-values.mjs';

const svgNs='http://www.w3.org/2000/svg';
const markNames={bitmap:'Character',rect:'Rectangle',circle:'Ellipse',path:'Path',label:'Text'};
const none = paint => !paint||paint==='none';

function union(a,b) {
  return a?[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]:b;
}

function boundsFor(mark,ctx,path) {
  const {x,y,w,h,radius=0,sw=0}=mark;
  const stroke=sw/2;
  if(mark.kind==='rect'||mark.kind==='bitmap')return [x-stroke,y-stroke,x+w+stroke,y+h+stroke];
  if(mark.kind==='circle')return [x-radius-stroke,y-radius-stroke,x+radius+stroke,y+radius+stroke];
  if(mark.kind==='label'){
    ctx.font=labelFont(mark);
    const measured=ctx.measureText(mark.content);
    const scale=mark.maxWidth?Math.min(1,mark.maxWidth/Math.max(measured.width,1)):1;
    const width=Math.max(8,measured.width*scale);
    const left=x-width*({start:0,middle:.5,end:1}[mark.anchor]??0);
    return [left,y-mark.size*.86*scale,left+width,y+mark.size*.24*scale];
  }
  path.setAttribute('d',mark.d);
  const box=path.getBBox();
  return [box.x-stroke,box.y-stroke,box.x+box.width+stroke,box.y+box.height+stroke];
}

function mappedBounds(box,matrix) {
  if(!matrix)return box;
  const [x,y,r,b]=box;
  return [[x,y],[r,y],[r,b],[x,b]].reduce((result,[px,py])=>{
    const p=matrix.transformPoint({x:px,y:py});
    return union(result,[p.x,p.y,p.x,p.y]);
  },null);
}

function addedMarks(layer,d) {
  const {id,kind}=layer;
  const name=`${{text:'Text',rectangle:'Rectangle',ellipse:'Ellipse',line:'Line'}[kind]} layer`;
  const x=d.w*.5,y=d.h*.5;
  d.layer(`added/${id}`,name,()=>{
    switch(kind){
      case 'text':d.label('New text',x,y,Math.min(d.w,d.h)*.06,'#ffffff','Barlow','middle',d.w*.8);break;
      case 'rectangle':d.rect(x-d.w*.12,y-d.h*.05,d.w*.24,d.h*.1,'#ffffff');break;
      case 'ellipse':d.circle(x,y,Math.min(d.w,d.h)*.065,'#ffffff');break;
      case 'line':d.path(`M${x-d.w*.12} ${y}H${x+d.w*.12}`,'#ffffff',5);break;
    }
  },{elements:false});
}

export function renderLayers(d,ctx,edits,aspect,time,frame,inspect) {
  const orientation=aspect==='9:16'?'portrait':'landscape';
  const shared=edits?.shared??{};
  const format=edits?.[orientation]??{};
  const added=edits?.added??[];
  if(!inspect&&!added.length&&!Object.keys(shared).length&&!Object.keys(format).length)return {drawing:d};

  for(const layer of added){
    if((layer.scope==='shared'||layer.scope===orientation)&&time>=layer.start-1e-8&&time<layer.end-1e-8){
      addedMarks(layer,d);
    }
  }
  const layers=new Map();
  const svg=document.createElementNS(svgNs,'svg');
  svg.setAttribute('width','0');
  svg.setAttribute('height','0');
  const path=document.createElementNS(svgNs,'path');
  svg.append(path);
  document.body.append(svg);
  function record(id,name,parent=null,frameOnly=false){
    if(!layers.has(id)){
      const base=layerValue(shared[id],time);
      const local=layerValue(format[id],time);
      layers.set(id,{id,name,parent,base,local,state:{...base,...local},frameOnly,count:0});
    }
    return layers.get(id);
  }
  try{
    const entries=d.marks.map((mark,index)=>{
      const box=mappedBounds(boundsFor(mark,ctx,path),mark.matrix&&new DOMMatrix(mark.matrix));
      const parent=mark.layer;
      const id=mark.id??`frame/${frame}/${index}`;
      const chain=[];
      for(let key=parent;key;key=d.layers[key]?.parent){
        const group=d.layers[key];
        const entry=record(key,group.name,group.parent);
        entry.union=union(entry.union,box);
        entry.count++;
        entry.single=mark;
        chain.unshift(entry);
      }
      if(!parent||d.layers[parent].elements){
        const display=mark.kind==='label'?'Text':markNames[mark.kind];
        const entry=record(id,display,parent,!parent);
        entry.count=1;
        entry.single=mark;
        entry.union=box;
        chain.push(entry);
      }
      return {mark,box,chain};
    });
    const output=[];
    for(const {mark,box,chain} of entries){
      let matrix, opacity, hidden=false, color, text;
      for(const item of chain){
        const value=item.state;
        if(!item.ready){
          item.ready=true;
          if(value.x||value.y||value.rotation||value.scale!==undefined&&value.scale!==1){
            const [x,y,r,b]=item.union;
            const pivotX=(x+r)/2, pivotY=(y+b)/2;
            item.matrix=new DOMMatrix().translate((value.x??0)*d.w+pivotX,(value.y??0)*d.h+pivotY)
              .rotate(value.rotation??0).scale(value.scale??1).translate(-pivotX,-pivotY);
          }
        }
        if(item.matrix)matrix=matrix?matrix.multiply(item.matrix):item.matrix;
        if(value.opacity!==undefined)opacity=(opacity??1)*value.opacity;
        hidden ||= value.hidden===true;
        color=value.color??color;
        if(item.count===1)text=value.text??text;
      }
      if(mark.grounded&&matrix){
        // Keep a cropped portrait flush even when a shot has scale or drag edits.
        const floor=mark.y+mark.h,center=mark.x+mark.w/2;
        const scale=Math.hypot(matrix.a,matrix.b);
        const moved=matrix.transformPoint({x:center,y:floor});
        matrix=new DOMMatrix().translate(moved.x,floor).scale(scale).translate(-center,-floor);
      }
      const editedText=mark.kind==='label'&&text!==undefined;
      const paint=editedText?{...mark,content:text}:mark;
      const drawn=!hidden&&opacity!==0&&(paint.kind!=='label'||paint.content.trim()!=='');
      if(inspect){
        const adjusted=editedText?boundsFor(paint,ctx,path):box;
        const mapped=mappedBounds(adjusted,matrix);
        for(const item of chain){
          item.visible=union(item.visible,mapped);
          item.drawn ||= drawn;
        }
      }
      if(hidden||opacity===0)continue;
      if(matrix||opacity!==undefined||color||text!==undefined){
        // Apply inspector transforms outside the prop's animated pivot.
        if(mark.matrix)matrix=(matrix??new DOMMatrix()).multiply(new DOMMatrix(mark.matrix));
        const styled={...paint,matrix:matrix?[matrix.a,matrix.b,matrix.c,matrix.d,matrix.e,matrix.f]:undefined,opacity};
        if(color){
          if(!none(styled.fill))styled.fill=color;
          if(!none(styled.stroke))styled.stroke=color;
        }
        output.push(styled);
      }else output.push(mark);
    }
    const parts=inspect?[...layers.values()].map(item=>{
      const bounding=item.visible??item.union;
      const mark=item.count===1?item.single:null;
      const color=item.state.color??(mark?(none(mark.fill)?mark.stroke:mark.fill):undefined);
      return {
        id:item.id,name:item.name,parent:item.parent,frameOnly:item.frameOnly,drawn:item.drawn,
        bounds:bounding.map((n,i)=>n/(i%2?d.h:d.w)),
        text:mark?.kind==='label'?item.state.text??mark.content:undefined,
        color,
      };
    }):undefined;
    return {drawing:{...d,marks:output},parts};
  }finally{svg.remove();}
}
