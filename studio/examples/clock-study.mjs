// The function body is serialized into the editable scene. Studio evaluates it
// in QuickJS with display dimensions, elapsed time and the player's palette.
function storyboard(){
  const tall=H>W, K='#191531', cream='#fff4d7', gold='#ffcf19', pink='#ff518b',
    sky='#50bdff', mint='#61edc0', orange='#ef733b', violet='#8351cf', white='#ffffff';
  const layer=(id,name)=>send('layer',id,name);
  const at=(x,y,s=1)=>send('place',x,y,s);
  const box=(x,y,w,h,c,r=0,line=0,edge=K)=>send('rect',x,y,w,h,c,edge,line,r);
  const dot=(x,y,r,c,line=0,edge=K)=>send('circle',x,y,r,c,edge,line);
  const path=(d,c='none',w=5,edge=K)=>send('path',d,edge,w,c);
  const line=(x,y,a,b,c,w)=>path('M'+x+' '+y+'L'+a+' '+b,'none',w,c);
  const label=(txt,x,y,size,color,font='Pixelify',width=600)=>send('label',txt,x,y,size,color,font,'middle',width);
  const T=30*u, f=(start,len)=>ease((T-start)/len);
  const pop=x=>1+2.7*(x-1)**3+1.7*(x-1)**2;
  function sparks(x,y,k){
    for(let i=0;i<3;i++){
      const a=-1.2+i*.49;
      line(x+cos(a)*12,y+sin(a)*12,x+cos(a)*(14+21*k),y+sin(a)*(14+21*k),gold,5);
    }
  }
  function hands(hour,minute){
    const angle=(hour+minute/60)*TAU/12,b=minute*TAU/60;
    line(0,0,39*sin(angle),-39*cos(angle),K,10);
    line(0,0,63*sin(b),-63*cos(b),K,7);
    dot(0,0,9,pink,3);
  }
  function clock(i,age){
    const progress=ease(age/.68);
    if(i===0){
      path('M-54 68L-81 111L-72 113L-38 81M54 68L81 111L72 113L38 81',gold,6);

      path('M-67 -66Q-70 -134 0 -125Q70 -134 67 -66','none',7,cream);
      path('M-111 -68Q-110 -116 -78 -122Q-53 -127 -34 -111Z M111 -68Q110 -116 78 -122Q53 -127 34 -111Z',gold,6);
      box(-8,-119,16,27,cream,4,4);
      dot(0,0,105,orange,6);
      dot(0,-5,101,gold,5);
      dot(0,0,82,cream,5);
    }else if(i===1){
      box(-112,-105,224,219,'#1370b8',32,6);
      box(-112,-113,224,218,sky,32,6);
      box(-95,-96,190,185,cream,23,5);
      for(const x of [-1,1])for(const y of [-1,1])dot(x*84,y*81,4,K);
    }else{
      path('M-121 67Q-80 3 -91 -64Q-107 -143 -24 -98Q9 -84 64 -117Q122 -142 97 -53Q78 -15 118 37Q154 96 61 86Q19 80 -25 111Q-93 148 -66 84Q-165 125 -121 67Z',pink,7);
      path('M-78 -39Q-53 -79 2 -73Q80 -105 77 0Q105 62 18 69Q-83 112 -78 -39Z',cream,5);
    }
    for(let n=0;n<12*progress;n++){
      const a=n*TAU/12,r=i===2?58:i===1?71:69;
      if(i===1)label(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][n],r*sin(a),-r*cos(a)+9,24,K,'Anton');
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
      sparks(108,-85,sin(age*PI));
    }
  }
  function lamp(q){
    const light=q>.5?gold:sky;
    if(q>.01)path('M-100 -17L-153 97H40L3 -17Z','#ffce263a',0);
    box(-69,94,176,20,K,8);
    box(-74,82,177,20,pink,9,6);
    path('M36 80L89 -26L-8 -91','none',25,K);
    path('M36 80L89 -26L-8 -91','none',13,cream);
    dot(88,-26,20,pink,5);dot(88,-26,6,K);
    dot(-49,-22,27,light,6);
    path('M-117 -30L-75 -100Q-53 -120 -22 -99L16 -30Z',light,7);
    path('M-98 -42L-68 -91','none',7,white);
    box(-124,-40,147,17,light,6,5);
    box(61,72,24,11,light,4,4);
    if(q>.1)for(let a=-1;a<=1;a++)line(-49+a*26,15,-49+a*49,15+q*(a?21:34),gold,7);
  }
  function office(q){
    box(-147,-112,294,225,cream,9,6);
    box(-131,-96,262,189,'#365183',2,4);
    box(-110,-76,108,82,q>.55?violet:sky,2,5);
    dot(-84,-52+29*q,13,gold);
    path('M-107 -7V-31H-84V-19H-62V-44H-40V-27H-6V2H-107Z',K,0);
    line(-57,-74,-57,2,cream,4);
    box(-81,38,12,55,orange,1,4);box(46,38,12,55,orange,1,4);
    box(-93,24,162,17,gold,3,5);
    box(-28,-30,71,45,cream,4,5);box(-19,-22,53,27,q>.6?K:sky);
    box(-1,14,16,10,cream);
    box(-70,4,23,19,pink,4,3);
    path('M90 57Q40 -21 92 16Q100 -51 113 -5Q148 6 90 57Z',mint,4);
    path('M71 54H118L111 91H79Z',orange,4);
    const y=-92+179*q;
    box(-133,-98,266,6+179*q,sky,1,4);
    for(let i=-79;i<y-3;i+=18)line(-129,i,129,i,'#1471a7',4);
    box(-135,y-3,270,14,cream,2,4);
    if(q>.76){box(-69,-27,138,54,pink,6,5);label('CLOSED',0,14,38,K,'Barlow');}
  }
  function employee(age){
    const coat=ease((age-1.2)/.78),walk=ease((age-2.3)/2.35);
    const x=-49+158*walk,y=walk>0?abs(sin(age*10))*5:0;
    box(-177,-118,354,209,cream,14,7);
    box(-162,-103,324,165,'#405591',4,4);
    box(-162,-103,324,17,sky,3);
    for(let j=0;j<3;j++)dot(-150+13*j,-95,4,[pink,gold,mint][j]);
    box(-36,89,72,18,cream,1,4);box(-74,104,148,12,cream,4,4);
    box(78,-74,68,129,K,2,4);
    box(84,-68,56,123,gold,2);
    line(-160,55,160,55,K,6);
    box(-148,2,76,10,orange,2,3);box(-139,10,8,44,cream);box(-87,10,8,44,cream);
    box(-129,-33,41,28,cream,3,4);box(-123,-27,29,15,age>1?K:sky);
    box(-112,-5,8,8,cream);
    if(walk<.99){
      const stride=walk?sin(age*10)*16:1;
      for(const a of [-1,1]){
        const foot=x+a*(11+stride);
        line(x+a*9,18-y,foot,48-y,K,14);
        box(foot-6,43-y,22,10,cream,4,2);
      }
      box(x-20,-25-y,40,52,white,7,4);
      line(x,-19-y,x,16-y,pink,6);
      for(const a of [-1,1]){
        const reach=sin(coat*PI)*25;
        line(x+a*16,-16-y,x+a*(23+reach)+stride*.65,10-y-reach,coat>.4?orange:cream,12);
        dot(x+a*(23+reach)+stride*.65,11-y-reach,7,'#ffad70',2);
      }
      if(coat>.01){
        const left=x-25-30*(1-coat);
        box(left,-26-y,50*coat,60,orange,6,3);
        path('M'+(x-20)+' '+(-25-y)+'l20 31 18 -31',gold,3);
        dot(x,15-y,3,K);dot(x,24-y,3,K);
      }
      dot(x,-43-y,22,'#ffb472',4);
      dot(x+20,-41-y,6,'#ffb472');
      dot(x+11,-46-y,3,K);
      path('M'+(x+6)+' '+(-35-y)+'q4 4 9 0','none',2);
      path('M'+(x-21)+' '+(-34-y)+'q-16 -38 16 -36q36 -6 28 17h-31v17Z',K,1);
    }
    const close=ease((age-4.53)/.33);
    if(close>0){box(84,-68,56*close,123,orange,0,3);dot(90,-6,4,gold);}
  }
  const titles=['YELLOW','NUMERALS','SHAPE'],colors=[gold,sky,pink];
  function idea(i,age){
    if(i===0)lamp(ease((age-1.4)/.35));
    if(i===1)office(ease((age-.6)/2.5));
    if(i===2)employee(age);
  }
  if(T<7){
    layer('question','The assignment');
    at(W/2,tall?171:77);
    label('DESIGN AN INTERESTING CLOCK',0,0,tall?61:62,ink,'Barlow',W*.88);
    for(let i=0;i<3;i++){
      const age=T-[0,2.05,4.1][i];
      if(age<0)continue;
      const selected=age<2.05&&T<6.2;
      const enter=i?pop(min(1,age/.5)):1;
      const pair=f(1.57,.52),trio=f(3.62,.52);
      const x=tall?[mix(436,252,pair),620,436][i]
        :W*[.5-pair/6-trio/12,2/3-trio/6,.75][i];
      const y=tall?(i===2?778:mix(571,421,trio)):272;
      const scale=tall?mix(1.88,1.04,pair):mix(1.14,1.03,trio);
      layer('design-'+i,titles[i]+' clock');
      at(x,y+36*(1-enter),scale*max(.01,enter)*(selected?1.04:1));
      clock(i,age);
      label(titles[i],0,169,34,colors[i]);
    }
  }else if(T<10.5){
    layer('question','Replace the assignment');
    const flip=f(7.72,.68), old=flip<.5;
    at(W/2,H/2,max(.02,abs(cos(flip*PI)))*(tall?.83:1));
    label(old?'THE BRIEF':'THE REAL QUESTION',0,-116,45,old?gold:pink);
    if(old){
      label('A BETTER CLOCK',0,64,170,ink,'Anton',930);
      line(-490,20,-490+980*f(7.15,.47),-34,pink,17);
    }else{
      label('HOW DO I STOP',0,13,121,ink,'Anton',890);
      label('WORKING AT SIX?',0,153,129,gold,'Anton',930);
    }
  }else if(T<25.5){
    const i=T<14.5?0:T<19?1:2,age=T-[10.5,14.5,19][i];
    const six=age>=[1.55,3,1.2][i];
    layer('time','End of the workday');
    at(tall?W/2:W*.253,tall?275:245,tall?1.16:1);
    label(['01   LAMP','02   OFFICE','03   EMPLOYEE'][i],0,-95,46,colors[i]);
    label(six?'6:00':'5:59',0,76,180,six?gold:ink,'Anton');
    label('P M',0,147,43,ink);
    layer(['lamp','office','employee'][i],['Colour signal','Office shutters','Quitting time'][i]);
    const entrance=pop(min(1,age/.46));
    at(tall?W/2:W*.699,(tall?730:255)+55*(1-entrance),(tall?1.95:1.55)*max(.02,entrance));
    idea(i,age);
  }else{
    const close=f(28.2,.6);
    layer('question','Problem finding');
    at(W/2,tall?135:77);
    label(close>.5?'WHAT IS THE BETTER QUESTION?':'PROBLEM FINDING',0,0,tall?68:65,close>.5?gold:ink,'Barlow',W*.89);
    for(let i=0;i<3;i++){
      const x=tall?W/2:W*(i+1)/4,y=tall?305+i*283:0;
      layer('design-'+i,titles[i]+' clock');
      at(tall?x-199:x,tall?y:188,tall?.84:.65);
      clock(i,5);
      layer('arrow-'+i,'New direction');
      at(x,tall?y:296);
      const v=f(25.6+i*.24,.36);
      if(v>0){
        if(tall)path('M-42 0H'+(-42+84*v)+'l-19 -19m19 19l-19 19','none',8,colors[i]);
        else path('M0 -20V'+(-20+40*v)+'l-16 -16m16 16l16 -16','none',7,colors[i]);
        layer('idea-'+i,['Lamp','Office','Employee'][i]);
        at(tall?x+196:x,tall?y:405,(tall?.86:.64)*max(.01,pop(v)));
        idea(i,i===2?2.1:4);
      }
    }
  }
}

const durationSeconds=30;
const cues=[
  [0,'What makes a clock interesting?'],[.85,'Make it yellow.'],[2.05,'Change the numbers.'],
  [4.1,'Try a different shape.'],[6.2,"They’re alright."],[7,'But I work from home.'],
  [8.1,'I never know when to stop.'],[10.5,'A lamp that changes colour at six.'],
  [14.5,'An office that slowly closes.'],[19,'A little man on my computer.'],
  [20.2,'At six, he puts on his coat.'],[21.45,'And leaves.'],[24.2,'Good for him.'],
  [25.5,'Design a clock, or help me stop?'],[26.9,'The question changes the ideas.'],
  [28.5,'What problem is worth solving?']
];
function layout(source){
  const mark={kind:'sketch',id:'story',role:'ink',x:0,y:0,width:1,height:1,size:0,motion:'cut',enter:0,settle:0,text:source};
  return [mark,...cues.map(([time,text],i)=>({...mark,id:'cue-'+i,kind:'cue',size:.04,text,
    enter:time/durationSeconds,settle:time/durationSeconds}))];
}
export const clockStudy={
  schemaVersion:1,activity:'custom',environment:'arcade',artifactStyle:'flat',seed:6,
  brief:{projectId:'clock-study',scriptSegmentId:'clock-sketches',title:'Problem finding',
    narration:'Three clock designs lead to a new question. What could help me stop working at six?'},
  heading:{portrait:[],landscape:[]},aspect:'16:9',durationSeconds,fps:{numerator:24,denominator:1},
  program:{title:'Clock studies',portrait:layout('('+storyboard.toString()+')()'),landscape:layout('')}
};
