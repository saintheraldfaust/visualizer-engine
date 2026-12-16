import {svgPathProperties} from 'svg-path-properties';

// Physical design pixels at a 1080 short edge. A connector and its destination
// rule use the same stock, independent of direction, length and output scale.
export const strokes={divider:4,primary:8,heavy:10};
export function ruleWeight(size){
  return size<=5?strokes.divider:size<=9?strokes.primary:strokes.heavy;
}

export function drawRoute(d,a,x,y,w,h,color,progress){
  if(progress<=0||(!w&&!h))return;
  const endX=x+w,endY=y+h,mid=x+w/2;
  const form=w&&h?a.form:0;
  const commands=[
    `L${endX} ${endY}`,
    `H${mid}V${endY}H${endX}`,
    `C${mid} ${y} ${mid} ${endY} ${endX} ${endY}`,
    `H${mid+w*.1}L${mid-w*.1} ${endY}H${endX}`,
    `H${mid-w*.16}V${y+h/2}H${mid+w*.16}V${endY}H${endX}`,
    `Q${x} ${endY} ${endX} ${endY}`,
  ];
  const curve=new svgPathProperties(`M${x} ${y}${commands[form]}`);
  const length=curve.getTotalLength();
  if(length<1)return;
  const shaft=Math.min([0,5,strokes.primary,strokes.heavy,12][a.weight],length/4);
  const distance=Math.min(1,progress)*length;
  const arrow=a.kind==='arrow';
  const head=arrow?Math.min(shaft*3.5,length*.36,distance*.7):0;
  const stop=distance-head*.76;
  const tip=curve.getPointAtLength(distance);
  const base=curve.getPointAtLength(distance-head);
  // Trim the shaft under the arrowhead. Sample the same path for reveal and hold.
  if(stop>shaft*.5){
    const steps=form?Math.ceil(stop/3):1;
    let path=`M${x} ${y}`;
    for(let i=1;i<=steps;i++){
      const p=curve.getPointAtLength(stop*i/steps);
      path+=`L${p.x} ${p.y}`;
    }
    const dash=[[],[shaft*2,shaft*1.7],[.1,shaft*1.9],[shaft*4,shaft*2]][a.detail];
    d.path(path,color,shaft,'none',dash);
  }
  if(arrow){
    const angle=Math.atan2(tip.y-base.y,tip.x-base.x);
    const dx=Math.sin(angle)*head*.48,dy=Math.cos(angle)*head*.48;
    d.path(`M${tip.x} ${tip.y}L${base.x+dx} ${base.y-dy}L${base.x-dx} ${base.y+dy}Z`,'none',0,color);
  }else{
    const r=Math.min(shaft*1.25,distance/2);
    d.circle(x,y,r,color);
    d.circle(tip.x,tip.y,r,color);
  }
}
