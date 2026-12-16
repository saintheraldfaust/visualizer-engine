import {drawRoute} from './routes.mjs';
import {illustrator,performanceAt} from './performance.mjs';
import {instrument} from './instruments.mjs';
import svgpath from 'svgpath';
import {readable} from './arcade';
import {isPortrait,portrait,narrative} from './presenters.mjs';

export const categories={
  character:['Characters','Tape deck','Bolt','Invader','Ghost','Cat','Star','Beanie','Glasses'],
  narrative:['Narrative','Arcade','Condensed','Poster','Terminal'],
  artifact:['Artifacts','Record','Cartridge','Crystal','Battery','Envelope','Sun','Camera','Headphones','Game controller','Rocket launch','Alarm','Magnet','Planet','Lightbulb','Radio','Binoculars','Microphone','Bicycle'],
  arrow:['Arrows','Straight','Elbow','Curve','Zigzag','Stairs','Arc'],
  connector:['Connectors','Straight','Elbow','Curve','Zigzag','Stairs','Arc'],
  pointer:['Pointers','Cursor','Pin','Hand','Crosshair','Flag','Chevron'],
  dot:['Dots','Disc','Ring','Square','Diamond','Cross','Star'],
};
export const colors=['Subject','Yellow','Pink','Sky','Lime','Cream'];
const black='#101016',cream='#fffbed';
const star=(n,inner,outer,x=50,y=50)=>Array.from({length:n*2},(_,i)=>{
  const a=i*Math.PI/n-Math.PI/2,r=i%2?inner:outer;
  return [x+Math.cos(a)*r,y+Math.sin(a)*r];
}).flat();

export function drawAsset(d,a,x,y,w,h,t,subject,text='',progress=1){

  const graph=a.environment==='workshop';
  const palette=[subject,'#ffda00','#ff4687','#39a9ff','#a5db39',cream];
  const {kind,form,weight,detail,motion}=a;
  const raw=palette[a.color];
  const screen=graph?'#f5fbff':'#151515';
  const c=kind==='character'||kind==='artifact'
    ?readable(raw,black,palette[1])
    :graph&&['dot','pointer'].includes(kind)&&[1,4].includes(form)
      ?readable(raw,screen,'#144ac2'):raw;
  if(kind==='arrow'||kind==='connector')return drawRoute(d,a,x,y,w,h,readable(c,screen,graph?black:cream),progress);
  if(w<=0||h<=0)return;
  const u=Math.min(w,h)/100;
  const pose=performanceAt(t,motion);
  const beat=pose.action*(motion===2?2:1);
  const outline=graph?black:cream;
  const sw=kind==='artifact'?Math.min(u*6,Math.max(4,Math.min(10,u*(1.6+weight*.95)))):u*(1.6+weight*.95);
  if(isPortrait(a))return portrait(d,a,x,y,w,h,t);
  if(kind==='narrative')return narrative(d,a,x,y,w,h,t,subject,text);
  const size=u*(1+(kind==='dot'?beat*.045:0));
  const X=v=>x+w/2+(v-50)*size,Y=v=>y+h/2+(v-50+(kind==='dot'?0:beat*1.6))*size;
  const circle=(l,b,r,fill=c,s=sw,stroke=black)=>d.circle(X(l),Y(b),r*size,fill,stroke,s);
  const rect=(l,b,W,H,fill=c,k=0,s=sw)=>d.rect(X(l),Y(b),W*size,H*size,fill,black,s,k*size);
  const poly=(points,fill=c,s=sw,stroke=black,close=true)=>{
    let path='';
    for(let i=0;i<points.length;i+=2)path+=(i?'L':'M')+X(points[i])+' '+Y(points[i+1]);
    d.path(path+(close?'Z':''),stroke,s,fill);
  };
  const line=(points,color=black,s=sw)=>poly(points,'none',s,color,false);
  if(a.shapes.length||kind==='character'){
    illustrator(d,a,x+w/2,y+h/2,u,c,sw,pose);
  }else if(kind==='artifact'){
    const secondary=[cream,palette[2],palette[1],palette[4]][detail];
    const alt=secondary===c?(c===cream?palette[2]:cream):secondary;
    if(form>=6)return instrument(d,form-6,X(50),Y(50),u,-beat*6,c,alt,graph?black:c===cream?'#39a9ff':outline,sw*.5);
    switch(form){
      case 0:circle(50,50,43,black,sw,outline);circle(50,50,31,'none',u,alt);circle(50,50,18);circle(50,50,5,alt);
        for(const sign of [-1,1]){
          const angle=pose.t*Math.PI*2/3.6*2;
          circle(50+sign*25*Math.cos(angle),50+sign*25*Math.sin(angle),2,alt,0);
        }
        break;
      case 1:rect(14,9,72,82,c,5);rect(23,15,54,40,alt);for(let j=0;j<3;j++)line([30,65+7*j,70,65+7*j]);break;
      case 2:poly([50,4,86,38,50,96,14,38]);poly([50,4,65,38,50,96,35,38],alt);line([14,38,86,38]);break;
      case 3:rect(38,5,24,10,alt);rect(25,15,50,76,c,6);for(let j=0;j<3;j++)rect(33,25+20*j,34,14,alt,0,0);break;
      case 4:rect(6,20,88,60,c,5);poly([7,22,50,55,93,22],alt);break;
      case 5:poly(star(12,32,46));circle(50,50,21,alt);break;
    }
  }else if(kind==='pointer'){
    switch(form){
      case 0:poly([17,6,85,55,58,58,73,85,57,94,42,64,22,83]);break;
      case 1:{
        const pin=svgpath('M50 94C42 82 19 57 19 36A31 31 0 1 1 81 36C81 57 58 82 50 94Z');
        d.path(pin.scale(size).translate(X(0),Y(0)).toString(),black,sw,c);
        circle(50,35,11,cream);break;
      }
      case 2:poly([30,88,9,52,20,45,32,55,32,10,46,10,46,38,59,38,59,43,72,43,72,48,85,48,78,88]);break;
      case 3:circle(50,50,30,'none',sw,c);line([50,5,50,95],c);line([5,50,95,50],c);break;
      case 4:line([20,91,20,9],outline);poly([20,9,90,28,20,52]);break;
      case 5:poly([15,15,47,15,85,50,47,85,15,85,53,50]);break;
    }
    if(detail)circle(14,12,detail*2,cream,sw*.6);
  }else{
    const r=37+detail*2;
    if(form===0)circle(50,50,r);
    if(form===1)circle(50,50,r,'none',sw*3,c);
    if(form===2)rect(50-r,50-r,2*r,2*r);
    if(form===3)poly([50,5,95,50,50,95,5,50]);
    if(form===4){line([50,10,50,90],c,sw*3);line([10,50,90,50],c,sw*3);}
    if(form===5)poly(star(6,20,r));
  }
}
