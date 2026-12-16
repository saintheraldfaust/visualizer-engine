import {geoOrthographic,geoPath,geoCircle} from 'd3-geo';
import land from './land.json';
import type {drawing} from '../../proofs/src/drawing.mjs';
type Draw=ReturnType<typeof drawing>;
const ink='#101933',white='#fffdf1';
export const sky='#70d7ff',rust='#ff996c';

// Natural Earth 1:110m land polygons. Project on every frame so coastlines
// foreshorten at the limb and disappear behind the globe.
const caps=[90,-90].map(lat=>geoCircle().center([0,lat]).radius(12)());
const craters=Array.from({length:42},(_,i)=>{
  const center:[number,number]=[(i*137.5)%360-180,57*Math.sin(i*8.1)];
  return geoCircle().center(center).radius(2+i%8).precision(15)();
});
const cloudBands=Array.from({length:22},(_,i)=>{
  const lon=i*137%360-180,lat=Math.sin(4.1*i)*59;
  const points=Array.from({length:12},(_,j)=>{
    const a=j*Math.PI/6;
    return [lon+(8+i%9)*Math.cos(a),lat+2*Math.sin(a)-3*Math.cos(a)];
  });
  return {type:'Polygon',coordinates:[[...points.reverse(),points[0]]]};
});
export function globe(d:Draw,x:number,y:number,r:number,mars:boolean,seconds:number,active:boolean){
  const turn=seconds*360/14*(mars?23.934/24.623:1);
  const project=geoOrthographic().translate([x,y]).scale(r).rotate([turn-20,-11,mars?-25:-23]).precision(.45);
  const path=geoPath(project).digits(1);
  const paint=(shape,color:string)=>{
    const outline=path(shape);
    if(outline)d.path(outline,'none',0,color);
  };
  if(active)d.circle(x,y,r+12,'none',mars?rust:sky,4);
  d.circle(x,y,r,mars?'#ff743e':'#168af4');
  if(mars){
    for(const [i,shape] of craters.entries()){
      paint(shape,i%3?'#c34328':'#ffae69');
    }
    const canyon=path({type:'LineString',coordinates:[[-92,-7],[-76,-12],[-68,-10],[-58,-15],[-47,-13]]});
    if(canyon)d.path(canyon,'#943227',r*.055);
  }else{
    paint(land,'#8ae465');
    for(const band of cloudBands)paint(band,'#ffffffda');
  }
  for(const cap of caps)paint(cap,white);
  // Constant light direction, with a soft band along the terminator.
  for(const k of [.18,.34,.48]){
    const a=Math.PI*.12,u=r*Math.sin(a),v=r*Math.cos(a);
    d.path(`M${x+u} ${y-v}A${r} ${r} 0 0 1 ${x-u} ${y+v}A${r*k} ${r} ${a*180/Math.PI} 0 0 ${x+u} ${y-v}Z`,'none',0,'#13103844');
  }
  d.circle(x,y,r,'none',ink,4);
}

// Slide bands through the visible chord, keeping hard horizontal edges.
export function flatGlobe(d:Draw,x:number,y:number,r:number,mars:boolean,t:number,active:boolean,graph:boolean){
  if(r<=0)return;
  const color=mars?'#ff743e':'#39a9ff';
  if(active)d.circle(x,y,r+12,'none',graph?ink:color,4);
  d.circle(x,y,r,color,graph?ink:'none',graph?4:0);
  const rows=mars
    ?[[-4,-4,4],[-3,-5,6],[2,-1,4],[3,0,4],[4,1,2],[4,-4,1]]
    :[[-5,-3,4],[-4,-5,7],[-3,-5,5],[-2,-3,2],[-3,3,2],[2,1,4],[3,0,4],[4,1,2],[5,1,1]];
  const step=r/6.65;
  const drift=t*13.3/14*(mars?23.934/24.623:1);
  for(const [row,start,length] of rows){
    const edge=Math.sqrt(6.65**2-Math.max(row**2,(row+1)**2));
    const offset=(start+drift+6.65)%13.3-6.65;
    for(const u of [offset,offset-13.3]){
      const l=Math.max(-edge,u),right=Math.min(edge,u+length);
      if(right>l)d.rect(x+l*step,y+row*step,(right-l)*step,step+.45,mars?'#972934':'#fffbed');
    }
  }
}

export function ball(d:Draw,x:number,y:number,r:number,color:string,dimensional:boolean,stroke='none',sw=0){
  if(r<=0)return;
  d.circle(x,y,r,color,stroke,sw);
  if(!dimensional||r<10)return;
  d.path(`M${x+r} ${y}A${r} ${r} 0 0 1 ${x-r} ${y}Q${x+r*.34} ${y+r*1.3} ${x+r} ${y}`,'none',0,'#12102c47');
  d.circle(x-r*.36,y-r*.38,r*.14,'#ffffffb0');
}
