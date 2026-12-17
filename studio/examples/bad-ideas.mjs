export const sections=[
  [0,'Have more bad ideas'],[3.5,'First attempts'],[9,'The long pause'],
  [15,'One circle'],[20,'One'],[22,'Two'],[24,'Three'],[27,'A fourth try'],
  [32,'Coffee break'],[37,'The creative cliff illusion'],[42,'Prediction'],[48,'Rated creativity'],
  [55,'Familiar shapes'],[60,'A pufferfish'],[64,'A diving helmet'],[68,'Bowling ball'],
  [73,'Contact sheet'],[78,'Ten more minutes'],[82,'One more drawing']
];
const durationSeconds=86;
function draw(cuts){
  const T=u*86,i=cuts.findLastIndex(n=>T+1e-6>=n),a=max(0,T-cuts[i]);
  const K='#191931',C='#fff1c9',Y='#ffca21',P='#ff5179',M='#4de0bd',B='#53b4fc',O='#ef732d';
  const wide=W>H,s=min(W,H)/1080,w=W/s,h=H/s;
  const at=(x=0,y=0,r=1)=>send('place',W/2+x*s,H/2+y*s,s*r);
  const layer=(id,name)=>send('layer',id,name);
  const line=(x,y,r,b,c=K,sw=11)=>send('path','M'+x+' '+y+'L'+r+' '+b,c,sw,'none');
  const box=(x,y,r,b,c,rad=0,edge=0,col=K)=>send('rect',x,y,r,b,c,col,edge,rad);
  const dot=(x,y,r,c,edge=0,col=K)=>send('circle',x,y,r,c,col,edge);
  const path=(d,c=K,width=14,fill='none')=>send('path',d,c,width,fill);
  const type=(v,x,y,size,c=K,maxWidth=920,font='Anton')=>send('label',v,x,y,size,c,font,'middle',maxWidth);
  const q=(start,len=.4)=>ease((a-start)/len);
  function arc(x,y,r,f,c,sw,start=-PI/2){
    if(f<=0)return;
    const b=start+min(.99995,f)*TAU;
    path('M'+(x+r*cos(start))+' '+(y+r*sin(start))+'A'+r+' '+r+' 0 '+(f>.5?1:0)+' 1 '+(x+r*cos(b))+' '+(y+r*sin(b)),c,sw);
  }
  function pencil(x,y){
    path('M'+x+' '+y+'l31 -83 49 50Z',K,8,'#efb477');
    path('M'+x+' '+y+'l12 -33 20 19Z',K,3,K);
    path('M'+(x+31)+' '+(y-83)+'l190 -190 49 50-190 190Z',K,9,Y);
    line(x+61,y-71,x+239,y-248,C,11);
    path('M'+(x+221)+' '+(y-273)+'l26 -26q16 -16 32 0l18 18q16 16 0 32l-27 26Z',K,9,P);
  }
  function number(n){
    at();type('0'+n,0,wide?474:523,71,K,300,'SpaceMono');
  }
  function face(n,f=1){
    const r=305;
    if(f>=.99)dot(0,0,r,[Y,M,P][n],16);
    else arc(0,0,r,f,K,16);
    if(f<.99)return;
    arc(0,0,274,.149,C,13,PI*1.08);
    if(n===0){
      for(const side of [-1,1])box(97*side-20,-108,40,100,K,19);
      path('M-142 67Q0 244 142 67',K,21);
    }else if(n===1){
      for(const side of [-1,1]){
        dot(86*side,-37,87,C,14);
        dot(86*side+34*sin(T*3),-28,38,K);
      }
      dot(0,128,38,K);
    }else{
      path('M-209 -103L-50 -52M209 -103L50 -52',K,25);
      for(const side of [-1,1])dot(side*103,-9,24,K);
      path('M-112 146Q0 43 112 146',K,24);
    }
  }
  // Four variations on one circle. The eyes share the same spacing and
  // blink rhythm. Only the outer ring, expression and gesture change.
  function portrait(n,time,scale=1,x=0,y=-39,still=false){
    const beat=still?0:sin(time*PI*2);
    const blink=!still&&time%2.34>2.21;
    const look=still?0:sin(time*2.1);
    at(x,y+(n===2?look*26:0)*scale,scale*(n===1?1+.07*beat:1));
    const outer=[Y,O,B,'#9864ed'][n];
    dot(0,0,333,outer,17);
    if(n===0){
      // A sleepy moon. A single, offset disc cuts out the crescent.
      path('M-62 -327A333 333 0 0 1 332 24Q-55 82 -62 -327Z',K,16,C);
      arc(0,0,297,.19,C,12,2.35);
      for(const side of [-1,1]){
        const dx=-90+side*68;
        path('M'+(dx-32)+' 113q32 35 64 0',K,15);
      }
      dot(-90,206,25+beat*12,K);
      return;
    }
    if(n===1){
      for(const side of [-1,1]){
        const fin=side*298;
        path('M'+fin+' -60q'+(-side*117)+' '+(74+beat*44)+' 0 139',K,13,Y);
      }
      for(const side of [-1,1]){
        const x=side*91;
        line(x-29*side,-108,x+43*side,-144,K,16);
        box(x-15,-69,30,blink?12:58,K,15);
      }
      dot(0,88,53+beat*7,Y,13);dot(0,88,18+beat*6,K);
      return;
    }
    if(n===2){
      dot(0,0,268,C,15);dot(0,0,234,K);
      for(let j=0;j<8;j++)dot(298*sin(j*PI/4),298*cos(j*PI/4),12,K);
      arc(0,0,201,.127,B,15,3.67);
      for(const side of [-1,1])box(side*76+26*look-15,-44,30,blink?10:64,C,15);
      path('M-38 80Q0 115 38 80',C,14);
      if(!still)for(let j=0;j<3;j++){
        const t=(time*.49+j/3)%1;
        dot(314+sin(t*PI)*68,-105-292*t,10+16*t,C,8,K);
      }
      return;
    }
    // The three finger holes double as a face. The ball rocks to a stop,
    // then the eyes look back towards the lane.
    const tilt=still?-.14:-.14+1.78*Math.exp(-2.7*time)*cos(7*time);
    const gaze=still?-14:18-36*ease((time-1.35)/.27)+17*ease((time-3.3)/.38);
    arc(0,0,297,.29,'#632cb2',43,.14);
    arc(0,0,282,.123,C,21,3.69);
    dot(-106,-265,12,C);
    for(const side of [-1,1,0]){
      const u=side*93,v=side?-80:90;
      const cx=u*cos(tilt)-v*sin(tilt),cy=u*sin(tilt)+v*cos(tilt);
      const r=side?63:51;
      dot(cx,cy+7,r+6,'#c39bff');
      dot(cx,cy,r+4,K);
      if(side){
        if(blink)line(cx-25,cy,cx+25,cy,C,10);
        else dot(cx+gaze,cy-5,26,C);
      }
    }
  }
  const chart=i===10||i===11;
  layer('paper','Drawing surface');at();
  const dark=i===0||i===9||chart||i===17;
  box(-w/2,-h/2,w,h,dark?K:C);
  if(!dark)for(let k=-14;k<=14;k++)line(-w/2,k*94,w/2,k*94,'#e7cfaa',2);
  layer('idea-'+i,'Drawing '+(i+1));at();
  if(i===0){
    type('HAVE MORE',0,-218,163,C);
    box(-440,-156,880,330,Y,12);
    type('BAD',0,127,305,K,760);
    if(a>.47)type('IDEAS.',0,421,238,C);
    line(-339,462,mix(-339,344,q(.85,.47)),451,P,14);
  }else if(i===1||i===2){
    for(let n=0;n<3;n++){
      const f=i===1?q(-.21+n*1.17,.46):1;
      at((n-1)*318,-49,.432);
      if(n===2){
        arc(0,0,305,f,K,29);
        if(i===2&&a<5.3){
          const blink=Math.floor(a*2)%2;
          if(blink)line(0,-122,0,122,K,30);
        }
      }else face(n,f);
    }
  }else if(i===3||i===7){
    const f=i===3?q(.37,1.54):1;
    arc(0,-32,300,f,K,16);
    if(i===7){
      number(4);
      pencil(-79+17*sin(2*a),-20+6*sin(a*6));
    }else if(a<2.5){
      pencil(300*sin(TAU*f),-32-300*cos(TAU*f));
    }
  }else if(i>=4&&i<=6){
    at(0,-53,1.13);face(i-4,q(-.08,.37));number(i-3);
  }else if(i===8){
    // The same outline becomes the rim of a cup viewed from above.
    box(192,-84,251,168,C,82,17);
    box(241,-33,150,66,K,31);
    dot(0,0,301,C,17);dot(0,0,250,'#945339',12);
    dot(0,0,214,'#542e2a');
    arc(0,0,186,.17,C,13,3.41);
    if(a>1.55){
      for(const side of [-1,1])dot(side*63,-32,21,C);
      path('M-71 54Q0 120 71 54',C,16);
    }
    number(4);
  }else if(i===9){
    type('THE CREATIVE',0,-202,150,C);
    type('CLIFF',0,62,261,Y);
    type('ILLUSION',0,270,185,C);
    type('Lucas & Nordgren, 2020',0,403,46,M,880,'SpaceMono');
  }else if(chart){
    // Qualitative summary of Lucas & Nordgren (2020), no invented scores.
    type('Creativity',0,-352,83,C,880,'Barlow');
    line(-437,-269,-437,323,C,6);line(-437,323,446,323,C,6);
    type('Time spent brainstorming',0,442,57,C,902,'Barlow');
    const trace=(actual,f)=>{
      if(!f)return;
      const color=actual?M:P;
      let d='M-426 -77',x=-426,y=-77;
      for(let n=1;n<=48;n++){
        const v=n*f/48;
        x=-426+836*v;
        y=actual?-77-54*ease((v-.29)/.71):-77+321*v*v;
        d+='L'+x+' '+y;
      }
      path(d,color,15);dot(x,y,17,color);
      if(f>.57)type(actual?'Rated':'Expected',actual?233:-127,actual?-194:209,79,color,357,'Barlow');
    };
    trace(false,i===10?q(.4,3.3):1);
    if(i===11)trace(true,q(.42,3.3));
  }else if(i===12){
    at(0,-28,1.1);
    face(0);
    if(a>1.75){
      const f=q(1.75,.55);
      dot(0,0,300*f,Y);
      if(f===1)portrait(0,a-2.3);
    }
    number(a>2.3?5:1);
  }else if(i<=15){
    portrait(i-12,a);
    number(i-7);
  }else if(i===16){
    for(let n=0;n<8;n++){
      const f=q(n*.29,.34);
      if(!f)continue;
      const x=wide?(n%4-1.5)*485:(n%2-.5)*425;
      const y=wide?(Math.floor(n/4)-.5)*455:(Math.floor(n/2)-1.5)*283;
      at(x,y,(wide ? .52 : .344)*f);
      if(n<3)face(n);
      else if(n===3){dot(0,0,305,C,18);dot(0,0,251,'#542e2a');for(const side of [-1,1])dot(side*80,0,26,C);path('M-71 76Q0 146 71 76',C,19);}
      else portrait(n-4,0,(wide ? .52 : .344)*f,x,y,true);
    }
  }else if(i===17){
    arc(0,0,404,1,Y,23);
    const time=a<1?'10:00':a<2?'09:59':a<3?'09:58':'09:57';
    type(time,0,81,233,C,681,'Pixelify');
    dot(404*sin(a*TAU/60),-404*cos(a*TAU/60),34,P);
  }else{
    // The last blank circle opens one eye.
    dot(0,-40,322,C,18);
    const f=q(.63,.24)*(1-q(2.42,.11)+q(2.53,.14));
    path('M-280 -40q280 '+(-458*f)+' 560 0q-280 '+(458*f)+' -560 0Z',K,16,'#fff9e5');
    if(f>.12){
      at(78*sin(3*a)*q(1.3),-40,f);
      dot(0,0,173,B,14);dot(0,0,99,K);dot(-40,-54,28,C);
    }
    number(9);
  }
}
function layout(text){
  const mark={id:'drawing',kind:'sketch',role:'ink',text,x:0,y:0,width:1,height:1,size:0,enter:0,settle:0,motion:'cut'};
  return [mark,...sections.map(([time,text],index)=>({...mark,id:'section-'+index,kind:'cue',size:.04,text,enter:time/durationSeconds,settle:time/durationSeconds}))];
}
const effects=[
  [3.55,'bop',0],[4.73,'bop',4],[5.89,'key'],[15.4,'ink'],[16.2,'ink',-4],
  [20.3,'bop'],[22.3,'bop',4],[24.3,'bop',7],[32,'latch'],[33.55,'bubble',-5],
  [37,'swipe'],[42.44,'key'],[48.4,'key',5],[51.7,'bloom'],[57.3,'tuck'],
  [60,'bubble'],[64,'latch',-3],[68,'drop'],[73,'windup'],[74.2,'windup',5],
  [78,'key'],[79,'key'],[80,'key'],[81,'key'],[82.65,'resolve'],[84.53,'cursor',-7]
].map(([at,name,pitch=0])=>({at,name,pitch,gain:.52,tail:name==='bop'?1.35:1}));
export const badIdeas={
  schemaVersion:1,activity:'custom',environment:'arcade',artifactStyle:'flat',seed:9,
  brief:{projectId:'have-more-bad-ideas',scriptSegmentId:'circle',title:'Have More Bad Ideas',
    narration:`Here's why you should have more bad ideas.

Here's a rather annoying thing about trying to come up with a good idea. You get a couple of ideas quite easily, then it gets progressively harder until you begin to question whether you're a particularly creative person at all.

So let's try something. I'm going to design a little character using nothing but a circle.

These came to me quite easily. Now I'm having to think a little bit harder. And this is usually around the time I'd consider doing something else.

But in 2020, two researchers investigated something they called the creative cliff illusion. They found that people generally expected their ideas to get worse the longer they spent brainstorming. Except the creativity of their ideas tended to remain consistent or actually improve.

When you first start thinking about something, you're probably going to think of the things that are most familiar to you. Eventually, you have to start making less obvious connections. And that takes a little more work.

So the next time you think you've run out of good ideas, give yourself another ten minutes. You might have simply run out of the obvious ones.`},
  heading:{portrait:[],landscape:[]},aspect:'9:16',durationSeconds,fps:{numerator:24,denominator:1},
  program:{title:'Bad ideas',sound:'pocket',effects,portrait:layout('('+draw.toString()+')('+JSON.stringify(sections.map(([time])=>time))+')'),landscape:layout('')}
};
