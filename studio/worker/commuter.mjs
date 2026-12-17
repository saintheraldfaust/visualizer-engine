import svgpath from 'svgpath';

// Local stage is 400 units high, with the floor at +190. One cycle is
// two steps. Keep the planted shoe moving backwards relative to the hip.
export function commuter(d,x,y,s,coat,cycles,energy,look,blink){
  const dark='#161329',hair='#332855',skin='#ffad74',shade='#e26143',paper='#fff3cc',
    jacket='#ff622e',fold='#be342b',gold='#ffcf32',pants='#5e58c8';
  const phase=cycles*2*Math.PI, swing=Math.sin(phase)*energy;
  const bob=-Math.abs(swing)*7,reach=Math.sin(Math.PI*coat);
  function shape(data,fill,stroke=dark,width=4,angle=0,cx=0,cy=0,dx=0,dy=0){
    const p=svgpath(data).rotate(angle,cx,cy).translate(dx,dy).scale(s).translate(x,y).round(2);
    d.path(p.toString(),stroke,width*s,fill);
  }
  const oval=(a,b,w,h,c,stroke='none',width=0)=>shape(
    `M${a-w} ${b}a${w} ${h} 0 1 0 ${2*w} 0a${w} ${h} 0 1 0 ${-2*w} 0`,c,stroke,width);
  const line=(p,c,w)=>shape(p,'none',c,w);
  for(const side of [1,-1]){
    // Linear stance speed matches a 240-unit stride. Ease the free
    // foot through its return while it is off the ground.
    const step=((cycles+(side===1 ? .75 : .25))%1+1)%1;
    const advance=step<.5?60-240*step:-60*Math.cos((step-.5)*2*Math.PI);
    const hip=side*17,foot=hip+energy*advance;
    const lift=step<.5?0:energy*Math.sin((step-.5)*2*Math.PI);
    const ankle=159-lift*37, knee=(hip+foot)/2+lift*43+7;
    const leg=`M${hip} ${41+bob} Q${knee} 104 ${foot} ${ankle}`;
    line(leg,dark,49);line(leg,side===1?hair:pants,39);
    shape('M-23 -12H12Q23 0 43 4Q56 10 50 27H-27Z',paper,dark,5,lift*21,0,0,foot,ankle);
    shape('M-22 -9H8L22 3H-22Z',side===1?fold:jacket,'none',0,lift*21,0,0,foot,ankle);
    shape('M-24 17H49','none',dark,4,lift*21,0,0,foot,ankle);
  }
  function sleeve(side){
    const a=side*(swing*49+reach*52)+side*12+(side===-1?96*Math.sin(2*Math.PI*coat):0);
    const arm=(p,fill)=>shape(p,fill,dark,5,a,0,0,side*42,bob-21);
    arm('M-13 68Q-25 97 -8 102Q19 109 16 77L10 66Z',skin);
    arm('M-21 0Q-16 -21 4 -20Q24 -19 24 3L22 78H-23Z',coat>.38?side===1?fold:jacket:paper);
    shape('M-22 63H21','none',dark,4,a,0,0,side*42,bob-21);
  }
  sleeve(1);
  // The back panel swings around the shoulders before the lapel settles.
  if(coat>.02)shape('M-47 -41Q-65 7 -110 65L41 74L60 -38Z',fold,dark,5,
    35*(1-coat)+energy*(4+3*swing),-36,-35,-25*(1-coat),bob+65*(1-coat));
  shape('M-47 -42Q-4 -61 41 -38L61 50Q4 69 -57 49Z',paper,dark,5,0,0,0,0,bob);
  shape('M19 -37L40 -32L33 -18L47 22L37 36L22 27L26 -16Z',pants,dark,3,0,0,0,0,bob);
  if(coat>.16){
    const turn=24*(1-coat);
    shape('M-48 -43L18 -49L41 -31L58 13L72 75Q1 92 -85 69L-56 -21Z',jacket,dark,5,turn,-41,-32,-69*(1-coat),bob+27*(1-coat));
    shape('M-38 -35L10 -53L43 6L-20 -11L-9 -23Z',gold,dark,4,turn,-41,-32,-69*(1-coat),bob+27*(1-coat));
    shape('M41 7L49 78M-15 27L-38 43','none',fold,5,turn,-41,-32,-69*(1-coat),bob+27*(1-coat));
    if(coat>.85)for(const v of [19,45])oval(29,v+bob,5,5,dark);
  }
  sleeve(-1);
  const h=bob-4*reach;
  function head(p,c,edge=dark,w=5){shape(p,c,edge,w,0,0,0,0,h);}
  head('M-23 -75L-18 -39Q-6 -20 19 -37L24 -63Z',shade);
  head('M-57 -119Q-51 -163 17 -158Q63 -159 66 -114L83 -99Q93 -89 69 -84Q66 -42 20 -45Q-31 -47 -47 -81Z',skin);
  head('M-47 -68Q-87 -81 -78 -119Q-106 -162 -49 -174Q-29 -208 16 -183Q79 -202 86 -164Q93 -131 49 -128L5 -128Q-14 -125 -12 -87L-31 -74Z',dark,hair,4);
  head('M-69 -145Q-54 -175 -22 -163Q-4 -185 29 -165Q49 -176 69 -158Q39 -162 20 -150Q-23 -160 -69 -145Z',hair,'none',0);
  oval(-37,h-88,21,22,skin,dark,5);
  line(`M-45 ${h-91}q9 -8 16 5`,shade,5);
  const eye=h-103;
  if(blink>.75)line(`M15 ${eye}h23`,dark,5);
  else{
    oval(28,eye,13,16*(1-blink),paper);
    oval(31+look*6,eye,6,10*(1-blink),dark);
  }
  line(`M13 ${eye-19}q11 -7 22 -3`,dark,5);
  head('M35 -76Q48 -62 60 -78','none',dark,5);
  oval(9,h-81,11,6,'#f6815a');
}
