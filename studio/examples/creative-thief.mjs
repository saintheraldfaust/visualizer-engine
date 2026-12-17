// Section start times in seconds. The serialized sketch and the timeline share this edit.
export const sections=[
  [0,'The creative thief'],[4,'Reference hunt'],[9,'Playback'],[13,'Side B'],
  [18,'Look elsewhere'],[21,'Virtual pet'],[25,'Someone inside'],[30,'Game behaviour'],
  [36,'Extract the properties'],[41,'Mechanical assembly'],[45,'Meet Pip'],
  [49,'Dance'],[54,'Favourite song'],[59,'Three hours on repeat'],[65,'Analogical reasoning'],
  [70,'Borrow the behaviour'],[76,'Dance lesson']
];
const durationSeconds=84;
function film(cuts){
  const T=u*84,i=cuts.findLastIndex(v=>v<=T+1e-6),a=max(0,T-cuts[i]);
  const tall=H>W,s=min(W,H)/1080,Y=H/2;let X=W/2;
  const K='#111322',C='#fff3cc',YEL='#ffce21',P='#ff477e',M='#46e6bf',B='#73acff',V='#ad8cff';
  const txt=(v,x,y,h,c=C,w=914,font='Anton')=>send('label',v,x,y,h,c,font,'middle',w);
  const rect=(x,y,w,h,c,r=0,b=0,e=K)=>send('rect',x,y,w,h,c,e,b,r);
  const dot=(x,y,r,c,b=0,e=K)=>send('circle',x,y,r,c,e,b);
  const path=(d,c,w=0,fill='none')=>send('path',d,c,w,fill);
  const line=(x,y,r,b,c,w)=>path('M'+x+' '+y+'L'+r+' '+b,c,w);
  const art=(id,x,y,w,deg=0)=>send('prop',id,x,y,w,deg);
  const at=(x=0,y=0,z=1)=>send('place',X+x*s,Y+y*s,s*z);
  const layer=(id,label)=>send('layer',id,label);
  const q=(t,len=.45)=>ease((a-t)/len),beat=sin(T*TAU*2);
  const pop=(t=.0)=>1+.08*sin(PI*q(t,.4));
  function tag(v,x,y,c,w=380){
    rect(x-w/2,y-48,w,96,c,22);
    txt(v,x,y+23,64,K,w-42);
  }
  function route(x,y,endX,endY,p,c){
    const b=mix(y,endY,.5);
    path('M'+x+' '+y+'V'+b+'H'+endX+'V'+endY,'#353854',12);
    const j=mix(y,b,min(1,p*3)),k=mix(x,endX,ease(3*p-1)),l=mix(b,endY,ease(3*p-2));
    if(p>0){
      path('M'+x+' '+y+'V'+j+'H'+k+'V'+(p<.33334?j:l),c,10);
      dot(k,p<.33334?j:l,14,C,6,c);
    }
  }
  // Pip is a little vinyl record. Legs alternate support on half beats.
  function pip(x,y,z,mode){
    const dance=mode==='dance',love=mode==='love',worry=mode==='worry';
    const wave=sin(T*TAU),bounce=abs(wave);
    const dx=dance?wave*29:0,dy=dance?-bounce*38:5*sin(T*5);
    at(x,y,z);
    rect(-96,109,192,18,'#36174229',9);
    for(const side of [-1,1]){
      const kick=dance?max(0,side*wave):0;
      const foot=side*(49+51*kick),ankle=95-52*kick;
      path('M'+(dx+side*40)+' '+(dy+47)+'Q'+(foot+side*12)+' '+(ankle-37)+' '+foot+' '+ankle,K,17);
      rect(foot-34,ankle-10,68,32,P,15,7);
      line(foot-21,ankle+10,foot+21,ankle+10,C,6);
      const hand=side*(dance?132:117)+dx;
      const v=(worry?-6:dance?-18+side*wave*78:mode==='wave'&&side===1?-82+20*beat:47)+dy;
      path('M'+(dx+side*64)+' '+dy+'Q'+(side*118+dx)+' '+(v+30)+' '+hand+' '+v,K,16);
      dot(hand,v,21,C,8);
    }
    at(x+dx*z,y+dy*z,z);
    dot(0,-10,89,K,4,C);
    path('M-73 -24Q-61 -82 0 -82','#555279',6);
    path('M-96 -17C-100 -144 100 -144 96 -17',K,24);
    path('M-96 -17C-100 -144 100 -144 96 -17',YEL,11);
    for(const side of [-1,1]){
      rect(side*91-17,-41,34,70,YEL,15,8);
      const h=side*32;
      if(love||dance||sin(4*T)>.987)path('M'+(h-13)+' -11q13 -23 26 0',C,9);
      else{
        dot(h,-18,16,C);
        dot(h+4*side*sin(2*T),-18,8,K);
        if(worry)line(h-side*14,-46,h+side*9,-37,C,7);
      }
      line(h*1.55,8,h*1.55+side*8,8,P,8);
    }
    path(worry?'M-19 39Q0 11 19 39':'M-18 21Q0 47 18 21',C,8);
    if(worry)path('M68 -109Q40 -65 68 -65Q98 -65 68 -109',K,5,B);
  }
  function player(y,w,mode,label){
    const r=w/1086;
    at(0,y,r);
    rect(-430,-340,860,680,C,103);
    art('mango',0,0,1086);
    if(label)txt(label,0,-214,74,K,680,'Pixelify');
    for(let j=-6;j<=6;j++){
      const h=mode==='worry'?14:24+42*abs(sin(T*6+j*.43));
      rect(j*48-14,267-h,28,h,j%2?P:K,9);
    }
    if(mode)pip(0,y+9*r,r*1.28,mode);
  }
  const objects=['tape','pet','pad'],names=['PLAYBACK','ATTACHMENT','BEHAVIOUR'],colors=[YEL,M,V];
  layer('board','Assembly surface');
  at();
  const w=W/s/2,h=H/s/2;
  for(let x=-9;x<=9;x++)line(x*104,-h,x*104,h,'#202537',2);
  for(let y=-9;y<=9;y++)line(-w,y*104,w,y*104,'#202537',2);
  for(const x of [-w+70,w-70])for(const y of [-h+120,h-120]){
    line(x-15,y,x+15,y,C,4);line(x,y-15,x,y+15,C,4);
  }
  layer('shot-'+i,'Shot '+(i+1));
  if(i===0){
    at(0,0,tall?1:.85);
    txt('HOW TO',0,-322,124,C);
    rect(-471,-268,942,292,YEL,29);
    txt('STEAL AN IDEA',0,-31,230,K,862);
    if(a>.52)txt('WITHOUT',0,178,154,C);
    if(a>1.04)txt('STEALING IT.',0,380,190,P);
    if(a>1.49)line(-420,424, mix(-420,415,q(1.49)),384,M,16);
  }else if(i===1){
    const j=a<2.25?0:1,age=a-j*2.25;
    art(j?'disc':'tape',0,0,830*pop(j*2.25),sin(age*2)*5);
  }else if(i===2){
    for(let n=-7;n<=7;n++){
      const v=40+255*abs(sin(n*.46+T*5))*abs(cos(n*.13));
      rect(n*59-20,-v,40,2*v,n===0?P:YEL,20);
    }
  }else if(i===3){
    // A mix made for someone. Peel back one corner of the paper label.
    at(0,0,1+.09*q(0,4));
    art('tape',0,0,835);
    const strip=q(.48,.49);
    if(strip>0){
      rect(-301,-225,602*strip,101,C,5);
      if(strip===1){
        path('M257 -124L301 -168V-124Z',YEL,0,YEL);
        path('M257 -124V-168H301Z','#ddcca4',0,'#ddcca4');
        txt('FOR JO  /  SIDE B',-14,-155,55,K,503,'SpaceMono');
      }
    }
    for(const x of [-115,165])for(let j=0;j<3;j++){
      const v=a*3+j*TAU/3;
      dot(x+23*sin(v),39+23*cos(v),6,C);
    }
  }else if(i===4){
    const f=q(.58,.61);
    art('tape',-W/s*f,0,790,-8*f);
    art('pet',W/s*(1-f),0,744,8*(1-f));
  }else if(i===5){
    const z=744*pop(),b=sin(a*3)*14;
    art('pet',0,b,z);
    pip(0,b,z/527*.68,'wave');
  }else if(i===6){
    const r=q(.2,.85);
    const z=mix(744,3000,r);
    art('pet',0,0,z);
    pip(0,0,mix(744/527*.68,2.53,r),'wave');
  }else if(i===7){
    const hit=max(0,sin(a*PI));
    at(0,0,tall?1:.85);
    art('pad',0,192,815,0);
    dot(210,137,28,hit>.01?P:YEL,4);
    pip(0,-156-hit*227,1.07,'wave');
  }else if(i===8){
    for(let n=0;n<3;n++){
      const f=q(n*.96-.34,.46);
      if(!f)continue;
      const y=(n-1)*(tall?353:292);
      at(0,y,1);
      art(objects[n],-302,0,(n===1?218:269)*f,6*(1-f));
      line(-145,0,-66,0,colors[n],9);
      if(f>.55)tag(names[n],185,0,colors[n],508);
    }
  }else if(i===9){
    const lock=q(2.6,.55);
    for(let n=0;n<3;n++){
      const x=(n-1)*313,y=tall?-425:-308;
      route(x,y,0,0,q(.34+n*.47,.61),colors[n]);
      if(lock<.1)tag(names[n],x,y,colors[n],289);
    }
    at(0,0,1-.4*lock);
    for(let j=0;j<12;j++){
      const v=j*PI/6+a*.62;
      line(127*sin(v),127*cos(v),151*sin(v),151*cos(v),C,28);
    }
    dot(0,0,128,K,23,C);dot(0,0,73,P,9,K);
    path('M-18 -35L35 0L-18 35Z',C,2,C);
    if(a>2.6)player(-142*lock,735*lock,'wave','PIP');
  }else if(i===10||i===11||i===12||i===13||i===16){
    const end=i===16;
    const dance=i===11||end&&a>1.1;
    const worried=i===13&&a>2.5;
    const like=i===12&&a>1.3;
    const mode=worried?'worry':like?'love':dance?'dance':'wave';
    if(i===11||i===12||i===13){
      // Match cut into the LCD so the facial reaction reads on a phone.
      const elapsed=Math.floor(10800*min(1,max(0,a/2.5)));
      const timer=[Math.floor(elapsed/3600),Math.floor(elapsed/60)%60,elapsed%60].map(v=>String(v).padStart(2,'0')).join(':');
      const caption=i===13?timer:i===12?(like?'ON REPEAT':'TRACK 02'):'120 BPM';
      rect(-w,-h,2*w,2*h,C);
      for(let j=-13;j<=13;j++){
        const v=worried?10:20+abs(sin(T*6+j*.51))*88;
        rect(j*47-15,(worried?338:420)-v,30,v,j%2?P:K,12);
      }
      txt(caption,0,-360,101,K,840,'Pixelify');
      pip(0,-6,2.08,mode);
      at();
      if(worried)txt('You okay?',0,464,91,K,730,'Pixelify');
    }else{
      const y=end?-173:-142;
      const width=end?622:735;
      const jump=end&&a>2?abs(sin(T*TAU)):0;
      const dx=end&&a>2?sin(T*TAU)*54:0;
      if(end&&a>2){
        for(const side of [-1,1]){
          const k=max(0,side*sin(T*TAU));
          const px=side*(146+104*k),base=435;
          line(side*149+dx,base-168-76*jump,px,base-k*72,YEL,43);
          rect(px-65,base-22-k*72,130,61,P,29,9);
        }
      }
      X+=dx*s;
      player(y-jump*(tall?77:62),width,mode,dance?'NOW PLAYING':end?'PIP':'PIP / CONCEPT');
      X-=dx*s;

    }
  }else if(i===14){
    at(0,0,tall?1:.9);
    txt('ANALOGICAL',0,-66,192,C);
    txt('REASONING',0,159,199,YEL);
    route(-352,231,352,342,q(.24,1.2),M);
    dot(-352,231,18,M);dot(352,342,18,M);
  }else{
    const f=q(.95,2.6);
    const side=tall?0:482,b=tall?297:0;
    const r=tall?397:532;
    art('pet',-side,-b,r);
    rect(side-r*.36,b-r*.29,r*.72,r*.58,C,40);
    art('mango',side,b,r);
    const px=mix(-side,side,f),py=mix(-b,b,f);
    pip(px,py,r*.00123+.67*sin(f*PI),f===1?'dance':'wave');
  }

}
function layout(text){
  const shot={id:'animation',kind:'sketch',role:'ink',text,x:0,y:0,width:1,height:1,size:0,enter:0,settle:0,motion:'cut'};
  return [shot,...sections.map(([time,text],index)=>({...shot,id:'section-'+index,kind:'cue',size:.04,text,enter:time/durationSeconds,settle:time/durationSeconds}))];
}
const code='('+film.toString()+')('+JSON.stringify(sections.map(([time])=>time))+')';
export const creativeThief={
  schemaVersion:1,activity:'custom',environment:'arcade',artifactStyle:'flat',seed:42,
  brief:{projectId:'creative-thief',scriptSegmentId:'pocket-player',title:'Creative Thief',
    narration:`Here's how to steal an idea without stealing an idea.

If I'm having trouble coming up with an interesting design for a music player, the sensible thing to do would be to look at other music players. Which is usually quite helpful.

But for this particular music player, I'd like to have something I can develop a little bit of an attachment to.

So let's look at something else. A Tamagotchi.

There's something rather lovely about having a little character living inside an electronic device. And there's a lot I could learn from video games about making that character behave in interesting ways.

So what happens if we put a little guy inside a music player? Perhaps he could dance to whatever I'm listening to. Perhaps he develops favourite songs of his own. Perhaps he gets a little concerned when I've listened to the same song for three hours.

There's a method in design called analogical reasoning, where we take principles from one thing and investigate how they might work in another. You can borrow the behaviour of an object without borrowing its appearance.

I've now given myself the rather unfortunate task of teaching a music player how to dance.`},
  heading:{portrait:[],landscape:[]},aspect:'9:16',durationSeconds,fps:{numerator:24,denominator:1},
  program:{title:'Creative thief',sound:'pocket',portrait:layout(code),landscape:layout('')}
};
