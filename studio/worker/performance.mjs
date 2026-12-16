import svgpath from 'svgpath';
import {clamp,glide} from '../../proofs/src/motion.mjs';

// Pose curves have separate anticipation, action, recovery and rest intervals.
function pose(t,keys){
  for(let i=1;i<keys.length;i++){
    const [a,v]=keys[i-1],[b,w]=keys[i];
    if(t<=b)return v+(w-v)*glide(clamp((t-a)/(b-a)));
  }
  return keys.at(-1)[1];
}
export const arrive=t=>pose(t,[[0,0],[.57,1.045],[.81,.986],[1,1]]);
export function performanceAt(time,motion){
  const t=motion?(time*(motion===2?2:1))%3.6:0;
  const action=pose(t,[[0,0],[.24,0],[.4,-.28],[.62,1],[.92,-.09],[1.14,0],[2.15,0],[2.35,.26],[2.57,0]]);
  const glance=pose(t,[[0,0],[.27,0],[.37,-1],[1.38,-1],[1.51,.74],[2.7,.74],[2.84,0]]);
  const blink=pose(t,[[0,0],[1.34,0],[1.42,1],[1.5,0],[2.67,0],[2.73,1],[2.82,0]]);
  const speak=motion&&t<2.45?Math.max(0,Math.sin(t*16)*.66+Math.sin(t*8)*.34):0;
  return {action,glance,blink,speak,t};
}

const ink='#101016',paper='#fffbed';
export function illustrator(d,a,cx,cy,u,color,sw,pose){
  const {action,glance,blink,speak,t}=pose;
  const graph=a.environment==='workshop',edge=graph?ink:paper;
  const paint=[color,ink,paper,'#ff4687','#39a9ff','#ffda00'];
  const pen=sw/u;
  const draw=(path,fill,stroke=ink,size=pen)=>{
    const data=svgpath(path).translate(-50,-50).scale(u).translate(cx,cy).round(3);
    d.path(data.toString(),stroke,size*u,fill);
  };
  if(a.shapes.length){
    // Bind pupils and highlights to the containing eye instead of scaling
    // around independent centers. Small details disappear inside the lid.
    const pivots=a.shapes.map(({points:p})=>{
      const xs=p.filter((_,i)=>!(i%2)),ys=p.filter((_,i)=>i%2);
      const l=Math.min(...xs),r=Math.max(...xs),b=Math.min(...ys),h=Math.max(...ys);
      return {l,r,b,h,x:(l+r)/2,y:(b+h)/2};
    });
    for(const [index,shape] of a.shapes.entries()){
      const {points:p,geometry,part}=shape;
      const own=pivots[index];
      const parent=pivots.find((v,i)=>i<index && a.shapes[i].part===part &&
        v.l<=own.l && v.r>=own.r && v.b<=own.b && v.h>=own.h);
      const {x,y}=parent??own;
      const [l,b,r,h]=p,rx=(r-l)/2,ry=(h-b)/2;
      let path;
      if(geometry==='oval')path=`M${l} ${own.y}a${rx} ${ry} 0 1 0 ${2*rx} 0a${rx} ${ry} 0 1 0 ${-2*rx} 0Z`;
      else if(geometry==='box')path=`M${l} ${b}H${r}V${h}H${l}Z`;
      else path='M'+l+' '+b+(geometry==='curve'?'Q':'L')+p.slice(2).join(' ')+'Z';
      const m=svgpath(path).translate(-x,-y);
      if(part==='eye')m.scale(1,1-blink*.84).translate(glance,0);
      if(part==='mouth')m.scale(1,1+speak*.45);
      if(part==='dial')m.rotate(t*100);
      if(part==='hand')m.rotate(action*(x<50?-18:18)).translate(0,-action*4);
      if(part!=='foot')m.translate(0,-action*1.2);
      const line=geometry?0:shape.paint===1?0:pen*.48;
      draw(m.translate(x,y).toString(),paint[shape.paint],ink,line);
    }
    return;
  }

  if(a.form===4){
    // Arcade cat. Preserve the angular ears, whiskers and small square eyes.
    for(const side of [-1,1]){
      const x=50+side*16;
      draw(`M${x} 66V89h${side*10}`,'none',edge,pen*1.5);
    }
    const face=(path,fill=ink,width=pen)=>draw(svgpath(path).translate(0,-action*2).toString(),fill,ink,width);
    face('M13 12L35 27H65L87 12V62L74 75H26L13 62Z',color);
    face('M5 54L23 56M77 56L95 54','none');
    for(const s of [-1,1]){
      const x=50+s*13+glance;
      if(blink>.5||a.detail===1&&s>0)face(`M${x-4} 42h8`,'none');
      else if(a.detail===2)face(`M${x-4} ${40-s*3}l8 ${6*s}`,'none');
      else face(`M${x-3.5} 35h7v12h-7Z`,ink,0);
    }
    face(a.detail===3?'M46 50h8v8h-8Z':`M45 52L50 ${a.detail===2?52:55+speak}L55 52`,a.detail===3?ink:'none',pen*.72);
    return;
  }
  // Feet stay planted. Bend the knees before lifting the body.
  const lift=action*3,f=a.form;
  for(const side of [-1,1]){
    if(f===1||f===3)break;
    const foot=50+side*13;
    draw(`M${foot} ${61-lift}Q${foot+side*(3-lift)} 76 ${foot} 86`,'none',edge,5);
    const shoe=svgpath('M-6 0Q-6 -7 0 -7H4Q13 -7 14 2V4H-6Z').scale(side,1).translate(foot,87);
    draw(shoe.toString(),paper,ink,2);
  }
  const body=(p,fill,stroke=ink,width=pen)=>draw(svgpath(p).translate(0,-lift).toString(),fill,stroke,width);
  const faces=[
    'M17 16H83Q92 16 92 25V64Q92 72 84 72H16Q8 72 8 64V25Q8 16 17 16Z',
    'M38 6H79L65 28H89L34 81L39 61H11Z',
    'M13 30H23V20H32V10H40V20H60V10H68V20H77V30H87V40H94V62H86V53H79V71H21V53H14V62H6V40H13Z',
    'M14 73V44C14 -5 86 -5 86 44V73Q77 61 68 73Q59 61 50 73Q41 61 32 73Q23 61 14 73Z',
    'M14 43L17 11Q18 7 22 10L38 22Q50 19 62 22L78 10Q82 7 83 11L86 43Q89 73 50 73Q11 73 14 43Z',
    'M50 5L60 17L76 12L78 28L93 34L84 47L91 61L75 64L68 77L50 70L32 77L25 64L9 61L16 47L7 34L22 28L24 12L40 17Z',
  ];
  if(f===1||f===3)draw('M28 90Q50 87 72 90Q50 93 28 90Z',edge,edge,1);
  body(faces[f],color);
  if(f===0){
    body('M27 71L32 60H68L73 71Z',ink,ink,1);
    body('M36 67H64','none',paper,3);
    body('M17 25H83','none',ink,2);
    for(const k of [17,83])body('M'+k+' 64h.2','none',ink,3);
  }
  if(f===5&&!a.detail){
    body('M20 34H80L76 49Q65 59 54 49L50 41L46 49Q35 59 24 49Z',ink,ink,1);
    for(const k of [31,59])body('M'+(k+glance*2)+' 45l6 -7','none',paper,2.8);
    body('M45 56Q50 62 55 56','none',ink,2.5);
    return;
  }
  if(f===2&&!a.detail){
    body('M25 33H75V56H25Z',ink,ink,1);
    for(const k of [37,63])body('M'+(k-4+glance*3)+' 40h8v'+(blink>.5?2:10)+'h-8Z',paper,ink,0);
    body('M44 62h12','none',ink,speak>0.5?5:2);
    return;
  }
  if(f===1&&!a.detail){
    body('M36 32l9 3 -11 4M61 35l-8 3 7 3','none',ink,3);
    body('M40 46Q47 50 54 46Q46 59 40 46Z',ink,ink,1);
    return;
  }
  const x=f===1?47:50,y=f===1?38:42,space=f===0?18:f===1?10:13;
  for(const side of [-1,1]){
    const k=x+side*space;
    if(a.detail===2||a.detail===1&&side===1){
      body(`M${k-4} ${y-2*side}l8 ${4*side}`,'none',ink,3);
    }else{
      const eye=svgpath('M-7 0C-7 -13 7 -13 7 0C7 13 -7 13 -7 0Z')
        .scale(1,1-blink*.9).translate(k+glance*1.8,y);
      body(eye.toString(),ink,ink,0);
      if(blink<.6)body(`M${k-2+glance*2} ${y-4}h2`,'none',paper,2.6);
    }
  }
  const mouth=svgpath('M-5 0Q0 4 5 0Q0 10 -5 0Z').scale(1,a.detail===2?.12:1+speak*.58).translate(x,y+6);
  body(a.detail===3?`M${x-3} ${y+9}a3 4 0 1 0 6 0a3 4 0 1 0 -6 0Z`:mouth.toString(),ink,ink,1.6);
}
