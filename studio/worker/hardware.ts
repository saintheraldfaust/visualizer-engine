import {current,performanceAt,reflection} from './player-motion.mjs';
import {drawing} from '../../proofs/src/drawing.mjs';
import {grid} from '../../proofs/src/shuffle.mjs';

const finishes={
  crt:['Retro Computer','#c5abff','#aa87e5','#ffecc5','#b69878','#fff9e8'],
  handheld:['Crystal Handheld','#ffda00','#e9b800','#9744cc','#522185','#e4a6ff'],
  circuit:['Circuit Board','#ff93c9','#e96aa8','#007552','#043d39','#4bbf87']
};
type Finish=keyof typeof finishes;
export function isHardware(key:string):key is Finish{return Object.hasOwn(finishes,key);}

// Keep the stage and layer addresses shared with Arcade. All depth is drawn
// outside the artwork window, so a change of housing leaves the film intact.
export function hardware(d:ReturnType<typeof drawing>,kind:Finish,title:string,
  progress:number,caption:string,id:string,view:{left:number,top:number,width:number,height:number,screen:string},m:ReturnType<typeof performanceAt>){
  const [name,bg,rule,face,side,lit]=finishes[kind];
  const {left:L,top:T,width:W,height:H}=view,R=L+W,B=T+H;
  const pad=kind==='handheld',pcb=kind==='circuit',tall=d.w<d.h;
  const ink='#171329',white='#fff6dc',gold='#ffcb32',red='#ff3748';
  const x=L-(tall?43:64),y=T-(tall?152:133),w=d.w-2*x-20,h=d.h-2*y-20;
  const mid=L+W/2,base=y+h,round=pcb?36:68;
  const box=(a:number,b:number,u:number,v:number,c:string,r=0,s=0,k=ink)=>d.rect(a,b,u,v,c,k,s,r);
  const dot=(a:number,b:number,r:number,c:string,s=0,k=ink)=>d.circle(a,b,r,c,k,s);
  const line=(path:string,c:string,n:number)=>d.path(path,c,n);
  function screw(a:number,b:number){
    dot(a,b,23,side,4,ink);dot(a,b-3,17,pcb?gold:lit);
    dot(a,b-3,11,pcb?ink:face);
    if(!pcb)line(`M${a-5} ${b+2}l10 -10`,side,4);
  }
  function drive(cx:number,cy:number){
    const width=tall?238:368,a=cx-width/2;
    box(a,cy-59,width,120,lit,15);
    box(a,cy-64,width,120,'#e3c99f',15,4,side);
    box(a+13,cy-39,width-26,34,white,8);
    box(a+13,cy-44,width-26,33,ink,8);
    line(`M${a+24} ${cy-31}h${width-48}`,'#534658',5);
    box(a+width-91,cy+3,77,39,ink,8);
    const push=m.enabled('secondary')?m.pressure(.11)*7:0;
    box(a+width-86,cy+6+push,67,25-push*.45,face,6,3,side);
    line(`M${a+width-76} ${cy+12+push}h47`,lit,4);
    box(a+17,cy+11,46,21,ink,7);
    const activity=Math.max(m.pulse(),m.pulse(4),m.pulse(6));
    box(a+22,cy+15,36,12,activity>.25?'#9dff64':'#389f62',4);
    if(activity>.01)box(a+25,cy+16,29*activity,5,white,2);
  }
  function chip(a:number,b:number){
    for(let i=-3;i<=3;i++)box(a+18*i-5,b-39,10,78,gold,3,2);
    box(a-78,b-27,156,58,ink,9);box(a-72,b-24,144,46,'#383646',6);
    line(`M${a-60} ${b-18}h116`,'#656477',4);dot(a-53,b+6,6,ink);
    for(let i=-3;i<=3;i++){
      const power=m.pulse(i+3);
      if(power>.02)box(a+18*i-5,b-39,10,12,white,2);
    }
    dot(a-53,b+6,4+m.pulse(6)*5,m.pulse(6)>.25?'#77ff81':'#15583c');
  }
  function trace(a:number,b:number,dir:number,len:number,lane:number){
    const path=`M${a} ${b}h${dir*len}l${dir*26} -26h${dir*42}`;
    line(path,side,11);line(path,gold,5);
    if(m.enabled('signal')){
      const points=[[a,b],[a+dir*len,b],[a+dir*(len+26),b-26],[a+dir*(len+68),b-26]];
      const t=m.ambient?(m.rest-lane*.09)/.63:m.phase(.07+lane*.095,.46);
      current(d,lane===2?points.reverse():points,t,['#ff534b','#ffec35','#77ff81'][lane],12,m.gain);
    }
    dot(a+dir*(len+68),b-26,10,gold);dot(a+dir*(len+68),b-26,5,side);
  }
  d.layer('background',name+' paper',()=>box(0,0,d.w,d.h,bg),{elements:false});
  d.layer('grid','Square grid',()=>grid(d,rule,tall?68:80),{elements:false});
  d.layer('cabinet',name,()=>{
    box(x+21,y+27,w,h,ink,round);
    box(x,y,w,h,side,round,10);
    box(x+4,y+3,w-8,h-21,face,round,6);
    box(x+13,y+12,w-26,h-41,'none',round-9,5,lit);
    const header=(y+T)/2;
    if(pad){
      // Feed the button bank into two side channels beneath the shell.
      // Run the third conductor across the lower contact strip.
      for(const [i,color] of ['#ff475e','#ffdf26','#59ff9b'].entries()){
        const edge=i===0?L-31:R+30;
        const ground=base-(tall?185:153);
        const path=i===2
          ? [[mid+85,ground],[mid+119,ground],[mid+159,ground-40],[mid+159,B+118],[mid+193,B+84],[R-55,B+84]]
          : [[mid+(i?1:-1)*(tall?275:450),ground],[edge+(i?-32:32),ground],
             [edge,ground-32],[edge,T+50],[edge+(i?-55:55),T-5],[mid,T-5]];
        const route='M'+path.map(p=>p.join(' ')).join('L');
        line(route,side,13);
        line(route,color+'88',8);
        if(m.enabled('signal'))current(d,path,m.ambient?(m.rest-i*.09)/.92:m.phase(.08+i*.07,i===2?.34:.67),color,12,m.gain);
      }
      // Parallel rim reflections and the cavity between the screw posts.
      for(const a of [L-39,R+37])box(a,T+46,4,H-92,'#f5ccff88',2);
      for(const a of [L+103,R-164]){
        box(a,B+17,61,24,'#50237399',5,3,lit);
        box(a+8,B+18,43,6,'#e9b9ff',3);
      }
      box(mid-113,base-44,226,20,'#d696ff88',6,3,side);
    }
    if(pcb){
      for(const sign of [-1,1]){
        const edge=sign<0?L-31:R+31;
        for(const f of [.15,.77]){
          line(`M${edge} ${T+f*H-65}v59l${sign*8} 14v90`,gold,5);
          for(const off of [-65,104]){
            const a=edge+(off>0?sign*8:0);
            dot(a,T+f*H+off,8,gold);dot(a,T+f*H+off,4,side);
          }
        }
      }
    }
    if(pad){
      // Moulded bosses and ribs under the violet shell.
      for(const a of [L+40,R-40]){
        box(a-32,y+10,64,h-40,'#59129355',27,4,'#e6a4ff88');
        for(const b of [header,base-75]){
          dot(a,b,37,'#50217388',4,lit);screw(a,b);
        }
      }
      for(let i=-2;i<=2;i++)box(mid+125*i-7,y+14,14,h-45,'#fcd9ff37',6);
      for(let i=0;i<3;i++){
        const u=mid-32+i*32;
        dot(u,header+47,8,ink);
        dot(u,header+47,4+4*m.pulse(i),['#ff475e','#ffdd26','#59ff9b'][i]);
      }
      box(L+117,header-35,W-234,70,'#50237399',18,4,lit);
    }else if(pcb){
      screw(L+22,header);screw(R-22,header);
      chip(R-190,header);
      for(let i=0;i<3;i++)trace(R-270,header+28-i*16,-1,45+i*15,i);
    }else{
      for(const [i,c] of ['#ff3748','#ff821c',gold,'#25af76','#2483ef'].entries())
        line(`M${x+17} ${header+7+12*i}l38 -38h${tall?149:285}`,c,12);
      // Countersunk vents and a two-tone lip on the CRT recess.
      if(m.enabled('signal'))for(let i=0;i<5;i++){
        const flash=m.flash(.07+i*.08,.22);
        if(flash>.01)line(`M${x+55} ${header-31+12*i}h${tall?149:285}`,white,11*flash);
      }
      for(let i=0;i<7;i++){
        const a=R-167+25*i;
        box(a,header-31,14,65,white,7,5,lit);
        box(a,header-35,14,65,ink,7,4,side);
      }
      box(L-31,T-31,W+62,H+62,'#987961',53,4,lit);
      box(L-28,T-23,W+56,H+51,'#fffbdf',49);
      for(const sign of [-1,1]){
        const a=sign<0?x+12:x+w-15;
        line(`M${a} ${B+43}h${sign*-15}v${base-B-110}`,side,4);
      }

    }
    const tx=pad?mid:pcb?L+78:L+(tall?195:345);
    d.layer('title','Console title',()=>d.label('H.F. / '+title.toUpperCase(),tx,header+13,39,
      pad||pcb?white:ink,'Pixelify',pad?'middle':'start',W-(pad?282:pcb?550:tall?400:555)),{elements:false});
    box(L-22,T-22,W+44,H+44,side,42,5,lit);
    if(!pad&&!pcb){
      d.path(`M${L-16} ${B-20}l30 -21h${W-28}l30 21v23q0 15 -18 15H${L+2}q-18 0 -18 -15Z`,white,2,white);
      line(`M${L+20} ${T-16}h${W-40}`,'#7f5c4b',7);
    }
    box(L-11,T-11,W+22,H+22,ink,30,5,ink);
    box(L,T,W,H,view.screen,18);
    const rail=B+(tall?80:61),cy=(base+rail)/2-(tall?15:kind==='crt'?24:17);
    const start=L+56,end=R-56;
    box(start-28,rail-24,end-start+56,52,side,26,5,lit);
    box(start-20,rail-17,end-start+40,35,ink,18);
    const pos=start+(end-start)*progress;
    d.layer('playhead','Sequence position',()=>{
      box(start-9,rail-9,pos-start+18,18,'#ff5296',9);
      dot(pos,rail+6,34,ink);dot(pos,rail,32,'#ce2468',5);
      dot(pos,rail-5,27,'#ff5296');line(`M${pos-17} ${rail-14}q11 -16 30 -6`,'#ffa5cb',5);
    },{elements:false});
    const spread=tall?273:453,controlY=cy+(tall?0:kind==='crt'?28:21);
    if(pad){
      const a=mid-spread;
      dot(a,controlY,95,'#51226aa6',5,lit);
      const tilt=m.enabled('tilt')?m.pressure(.055)*(m.index%2?1:-1):0;
      const plus=`M${a-32} ${controlY-77+tilt*6}h64v45h45v64h-45v45h-64v-45h-45v-64h45Z`;
      const first=d.marks.length;
      d.path(plus,ink,15,'#383549');line(`M${a-26} ${controlY-71}h52M${a-70} ${controlY-26}h52`,'#85819b',6);
      dot(a,controlY,21,'#242134');
      for(const mark of d.marks.slice(first)){
        const shear=tilt*.105;
        mark.matrix=[1,shear,0,1,0,-a*shear];
      }
      for(const sign of [-1,1]){
        const u=mid+spread+sign*50,v=controlY-sign*37;
        dot(u,v,58,side,4,lit);dot(u,v+5,48,ink);
        const travel=m.enabled('secondary')?m.pressure((m.index%2?1:-1)===sign?0:.14)*12:0;
        dot(u,v-3+travel*.4,46,'#e28a05',5);dot(u,v-9+travel,40-travel*.14,gold);
        line(`M${u-28} ${v-21+travel}q9 -21 37 -18`,white,6);
      }
    }else if(pcb){
      for(const sign of [-1,1]){
        const a=mid+spread*sign;
        for(let i=0;i<3;i++)trace(a-44*sign,controlY+24-i*22,-sign,29+13*i,i);
        box(a-53,controlY-80,106,160,'#c19960',12,6);
        box(a-41,controlY-65,82,130,ink,9);
        box(a-34,controlY-58,68,116,'#a81938',6);
        const dip=m.enabled('secondary')?m.pressure(sign<0?0:.12):0;
        box(a-34,controlY-58+32*dip,68,72+8*dip,red,6,4);
        line(`M${a-26} ${controlY-49+32*dip}h52`,'#ff9d90',6);
        screw(sign<0?L+20:R-20,base-74);
      }
    }else{
      const offset=tall?287:494;
      const span=tall?205:328;
      for(let i=-2;i<=2;i++){
        const a=mid-offset-span/2,b=controlY+i*28;
        box(a,b+4,span,17,lit,9,4,lit);
        box(a,b,span,16,ink,8,4,side);
      }
      drive(mid+offset,controlY);
      for(const sign of [-1,1]){
        const a=sign<0?L+44:R-44;
        screw(a,base-68);
        if(!tall)screw(a,controlY-37);
      }
      box(mid-(tall?93:72),cy-(tall?94:65),tall?186:144,tall?192:136,'#cfaf86',29,5,lit);

    }
    const key=tall?148:108;
    box(mid-key/2-8,cy-key/2-6,key+16,key+20,ink,29);
    const travel=m.press*13;
    box(mid-key/2,cy-key/2,key,key,'#af1536',23);
    box(mid-key/2,cy-key/2-5+travel,key,key-11-travel*.3,red,21,4);
    line(`M${mid-key/2+14} ${cy-key/2+13+travel}q3 -8 14 -8h${key-47}`,'#ff918a',6);
    d.path(`M${mid-20} ${cy-46+travel*.8}l60 38-60 38Z`,ink,5,white);
    reflection(d,m,L+18,y+17,W-36,tall?17:12);
    reflection(d,m,L+34,B+26,W-68,tall?19:8);
    if(caption){
      const v=base-(tall?61:52),cw=caption.length<=15?312:Math.min(560,W-240);
      box(mid-cw/2,v-26,cw,50,ink,14,3,lit);
      d.layer(id,'Readout',()=>d.label(caption,mid,v+12,36,white,'Barlow','middle',cw-34),{elements:false});
    }
  },{elements:false});
}
