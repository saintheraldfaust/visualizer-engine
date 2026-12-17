// The function body is serialized into the editable scene. Studio evaluates it
// in QuickJS with display dimensions, elapsed time and the player's palette.
function storyboard(){
  const tall=H>W, K='#191531', cream='#fff4d7', gold='#ffcf19', pink='#ff518b',
    sky='#50bdff', orange='#ef733b';
  const layer=(id,name)=>send('layer',id,name);
  const at=(x,y,s=1)=>send('place',x,y,s);
  const box=(x,y,w,h,c,r=0,line=0,edge=K)=>send('rect',x,y,w,h,c,edge,line,r);
  const dot=(x,y,r,c,line=0,edge=K)=>send('circle',x,y,r,c,edge,line);
  const path=(d,c='none',w=5,edge=K)=>send('path',d,edge,w,c);
  const line=(x,y,a,b,c,w)=>path('M'+x+' '+y+'L'+a+' '+b,'none',w,c);
  const label=(txt,x,y,size,color,font='Pixelify',width=600)=>send('label',txt,x,y,size,color,font,'middle',width);
  const T=30*u, f=(start,len)=>ease((T-start)/len);
  const pop=x=>1+2.7*(x-1)**3+1.7*(x-1)**2;
  function hands(hour,minute){
    const angle=(hour+minute/60)*TAU/12,b=minute*TAU/60;
    line(0,0,34*sin(angle),-34*cos(angle),K,10);
    line(0,0,44*sin(b),-44*cos(b),K,7);
    dot(0,0,9,pink,3);
  }
  function clock(i,age){
    const progress=ease(age/.58);
    const swing=(1-progress)*sin(age*TAU*(i===0?6:2))*[7,5,12][i];
    send('prop',['alarm','kitchen','atomic'][i],0,0,[218,238,270][i],swing);
    for(let n=0;n<12*progress;n++){
      const a=n*TAU/12,r=i===2?59:i===1?64:58;
      if(i===1)label(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][n],r*sin(a),-r*cos(a)+8,22,K,'Anton');
      else if(i===0&&n%3===0)label(String(n||12),r*sin(a),-r*cos(a)+9,27,K,'Anton');
      else line(r*sin(a),-r*cos(a),(r-8)*sin(a),-(r-8)*cos(a),K,4);
    }
    hands(10,10+32*(1-progress));
    if(age<1){
      const a=TAU*progress;
      if(age<.68){
        const x=69*sin(a),y=-69*cos(a);
        line(x,y,x+44,y-44,orange,12);
        line(x+44,y-44,x+53,y-53,pink,12);
        line(x,y,x+7,y-7,K,6);
      }
    }
  }
  const unit=min(W,H),size=unit/480;
  function lamp(age){
    const q=ease((age-1.52)/.24),on=q>.48;
    layer('lamp','Shift lamp');
    at(W/2,H/2,size);
    if(on){
      // Extend through the display mask even on tall full-frame stages.
      const bottom=H/(2*size)+4;
      function beam(left,right,spreadL,spreadR,color){
        path('M'+left+' -9L'+(left-bottom*spreadL)+' '+bottom+'H'+(right+bottom*spreadR)+'L'+right+' -9Z',color,0);
      }
      beam(-124,-14,.78,.62,'#ffbf2240');
      beam(-111,-27,.55,.37,'#ffbd2538');
      beam(-95,-65,.22,-.085,'#fff1a83b');
    }
    send('prop',on?'lamp':'lamp-cool',-69,-14,408,0);
  }
  function office(age){
    const q=ease((age-.52)/2.6);
    layer('office','Last light');
    at(0,0);
    box(0,0,W,H,'#5846ab');
    box(0,H*.27,W,H*.73,'#fc6291');
    box(0,H*.52,W,H*.48,'#ff9355');
    dot(W*.5,H*(.46+.38*q),unit*.32,gold);
    const step=W/(tall?7:13);
    for(let i=0;i<W/step;i++){
      const y=(.44+abs(sin(i*4))*.25)*H;
      box(step*i,y,step+1,H-y,'#362868');
      box(step*i+step*.32,y-32,step*.42,34,'#362868');
    }
    box(0,H*.73,W,H*.27,K);
    for(const side of [-1,1])box(W*(.5+side*.36)-9,0,18,H,K);
    at(W/2,H*.56,size);
    box(-159,-112,318,189,K,15,7,cream);
    box(-143,-95,286,144,'#342778',8);
    label('5:59',0,16,101,cream,'Anton');
    box(-21,77,42,50,K);box(-81,114,162,16,K,7);
    box(-W/size*.5,128,W/size,130,K);
    layer('shutter','End of day');
    at(0,0);
    const bottom=H*q;
    box(0,0,W,bottom,sky);
    for(let y=bottom;y>0;y-=H/7){
      box(0,y-13,W,14,'#2562ae');
      box(0,y-20,W,7,'#a9e7ff');
    }
    box(0,bottom-14,W,19,K);
    if(q>.74){
      at(W/2,bottom-H*.5,size);
      box(-190,-80,380,178,K,18);
      box(-190,-96,380,178,cream,18,8);
      label('CLOSED',0,48,129,K,'Anton',344);
    }
  }
  function six(age){
    const change=ease((age-.25)/.24);
    const kick=sin(PI*ease((age-.37)/.4));
    at(W/2,H/2,size*(1+.11*kick));
    label(change<.5?'5:59':'6:00',0,tall?86:117,tall?234:346,change<.5?ink:gold,'Anton',tall?418:850);
  }
  if(T<7){
    const i=T<2.05?0:T<4.1?1:2,age=T-[0,2.05,4.1][i];
    const punch=sin(PI*ease(age/.42));
    layer('design-'+i,['Sunburst','Roman dial','Soft clock'][i]);
    at(W/2-(i===2?20:0)*size,H/2+[24,6,-2][i]*size*1.5,size*((i===2?1.38:1.48)+.08*punch));
    clock(i,age);
  }else if(T<10.5){
    layer('question','Overtime');
    at(W/2,H/2,size);
    // Six passes while the typing continues. The same keys are still moving at night.
    const age=T-7,late=f(8.28,1.67);
    const minutes=age<.5?359:360+Math.floor(late*163);
    const time=Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0');
    const horizon=-166+late*217;
    box(-W/size/2,-H/size/2,W/size,H/size,'#28264b');
    dot(116,horizon,75,gold);
    box(-W/size/2,-165,W/size,H/size/2+165,'#19172b');
    box(-210,-160,420,165,K,24,5,'#8174be');
    label(time,0,-27,132,age<.5?cream:late>.6?pink:gold,'Anton',375);
    box(-205,64,410,122,'#383361',15,5);
    for(let j=0;j<5;j++){
      const x=-190+j*78;
      const down=Math.floor(age*6)%5===[2,0,4,1,3][j];
      const y=down?96:77;
      box(x,94,68,78,'#7867b1',11,4);
      box(x,y,68,72,down?pink:cream,11,4);
      label('ASDFG'[j],x+34,y+49,39,K,'SpaceMono',55);
    }
  }else if(T<14.5){
    lamp(T-10.5);
  }else if(T<19){
    office(T-14.5);
  }else if(T<20.2){
    layer('time','Six o’clock');
    six(T-19);
  }else if(T<25.5){
    const age=T-20.2;
    const wave=ease((age-.38)/.94);
    const actorSize=size*(tall ? 1.24 : 1.06);
    const steps=max(0,age-1.5)*(tall ? .53 : 1.39);
    const stride=ease(steps*4);
    const x=W/2+actorSize*(steps*240*stride);
    if(x<W+154*actorSize){
      layer('employee','The commuter');
      at(x,H/2,actorSize);
      send('commuter',wave,steps,stride,2*ease(age/.5)-1,sin(PI*ease((age-.23)/.17)));
    }
  }else{
    layer('question','Problem finding');
    at(W/2,H/2,size);
    if(T>28.48){
      at(W/2,H/2,1);
      label('PROBLEM',0,-24,tall?226:169,ink,'Anton',W*.84);
      label('FINDING',0,tall?217:166,tall?247:187,gold,'Anton',W*.84);
    }else{
      // Uncurl the dial into a question mark. Its pink pin becomes the dot.
      const q=f(25.86,.76);
      const dial=[-165,0, -165,-220,165,-220,165,0, 165,220,-165,220,-165,0];
      const hook=[-100,-86, -105,-219,111,-221,104,-86, 99,-5,0,-31,0,58];
      const curve=dial.map((v,i)=>mix(v,hook[i],q));
      path('M'+curve.slice(0,2).join(' ')+'C'+curve.slice(2).join(' '),'none',38+30*q,gold);
      const hand=1-f(25.76,.36);
      if(hand>0){
        line(0,0,0,-116*hand,ink,17*hand);
        line(0,0,0,79*hand,ink,23*hand);
      }
      dot(0,153*pop(f(26.08,.6)),18+20*q,pink);
    }
  }
}

const durationSeconds=30;
export const cues=[
  [0,'Alarm'],[2.05,'Roman numerals'],[4.1,'New shape'],[7,'Overtime'],
  [10.5,'Lamp'],[14.5,'Shutter'],[19,'Six'],[20.2,'Wave'],[21.7,'Exit'],
  [24.25,'Good for him.'],[25.5,'Dial'],[26.7,'Question'],[28.5,'Problem finding']
];
const effects=[
  [0,'windup'],[2.05,'key'],[4.1,'bop'],[7.5,'cursor'],[10.5,'tuck'],[12.14,'latch'],
  [15.04,'swipe'],[17.60,'latch'],[19.37,'bubble'],[20.82,'flick'],[25.86,'bloom'],
  ...Array.from({length:21},(_,k)=>[7+k/6,'key',-6+(k*7)%9,.22]),
  ...Array.from({length:6},(_,k)=>[21.79+k*.39,'bop',-10+k%2,.26])
].map(([at,name,pitch=0,gain=.5])=>({at,name,pitch,gain}));
function layout(source){
  const mark={kind:'sketch',id:'story',role:'ink',x:0,y:0,width:1,height:1,size:0,motion:'cut',enter:0,settle:0,text:source};
  return [mark,...cues.map(([time,text],i)=>({...mark,id:(time===24.25?'cue-':'section-')+i,kind:'cue',size:.04,text,
    enter:time/durationSeconds,settle:time/durationSeconds}))];
}
export const clockStudy={
  schemaVersion:1,activity:'custom',environment:'arcade',artifactStyle:'flat',seed:6,
  brief:{projectId:'problem-finding',scriptSegmentId:'clock-sketches',title:'Problem Finding',
    narration:'Three clock designs lead to a new question. What could help me stop working at six?'},
  heading:{portrait:[],landscape:[]},aspect:'9:16',durationSeconds,fps:{numerator:24,denominator:1},
  program:{title:'Clock studies',effects,portrait:layout('('+storyboard.toString()+')()'),landscape:layout('')}
};
