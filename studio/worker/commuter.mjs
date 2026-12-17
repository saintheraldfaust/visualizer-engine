import svgpath from 'svgpath';

// Local stage is 400 units high, with the floor at +190. One cycle is
// two steps. Keep the planted shoe moving backwards relative to the hip.
export function commuter(d,x,y,s,wave,cycles,energy,look,blink,style='twists'){
  const dark='#161329',hair='#393359',skin='#a04e37',shade='#672e2a',paper='#fff3cc',
    orange='#ff622e',brick='#be342b',gold='#ffda16',pants='#5e58c8';
  const phase=cycles*2*Math.PI, swing=Math.sin(phase)*energy;
  const bob=-Math.abs(swing)*7;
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
    shape('M-22 -9H8L22 3H-22Z',side===1?brick:orange,'none',0,lift*21,0,0,foot,ankle);
    shape('M-24 17H49','none',dark,4,lift*21,0,0,foot,ankle);
  }
  // Rotate each segment about its own joint. Passing through the wave
  // always brings the hand back to rest before the first step.
  const salute=Math.sin(Math.PI*wave);
  const body=(p,c,edge=dark,w=5)=>shape(p,c,edge,w,0,0,0,0,bob);
  const blue='#21baff',seam='#0777c1';
  function arm(side){
    const near=side<0,raise=near?salute:0;
    const a=side*(swing*29-9)+raise*58;
    const b=a-(near?12:11)+raise*(108+16*Math.sin(wave*4*Math.PI));
    const sx=side*(near?43:47),sy=bob-17;
    const ex=sx-40*Math.sin(a*Math.PI/180),ey=sy+40*Math.cos(a*Math.PI/180);
    const hx=ex-47*Math.sin(b*Math.PI/180),hy=ey+47*Math.cos(b*Math.PI/180);
    const forearm=`M${ex} ${ey}L${ex+(hx-ex)*.53} ${ey+(hy-ey)*.53}`;
    line(forearm,dark,32);line(forearm,near?skin:shade,23);
    shape('M-21 0Q-20 -20 0 -21Q21 -20 21 0L23 34H-23Z',near?blue:seam,dark,5,a,0,0,sx,sy);
    shape('M-20 25H20','none',near?seam:'#084b8e',4,a,0,0,sx,sy);
    // The socket and open grip rotate together, with the gap away from the wrist.
    shape('M-17 15A23 23 0 1 1 17 15L8 6A10 10 0 1 0 -8 6Z',near?'#b85e40':skin,dark,4,b,0,0,hx,hy);
    shape('M-16 -7Q-13 -15 -5 -16','none','#de8760',3,b,0,0,hx,hy);
  }
  arm(1);
  body('M-49 -27Q-30 -45 -15 -43H26Q58 -41 58 -11L61 56Q16 69 -55 57Z',blue);
  body('M-51 52L-44 -15L-20 28L-27 41L12 57Z',seam,'none',0);
  body('M-46 47Q12 56 57 46','none',seam,3);
  body('M-27 -38Q1 -5 36 -37','none',seam,7);
  arm(-1);

  // Three-quarter portrait. Keep the rims fixed while the pupils lead the turn.
  const h=bob-3*salute;
  const head=(p,c,edge=dark,w=5)=>shape(p,c,edge,w,0,0,0,0,h);
  body('M-19 -76L-17 -37Q1 -20 25 -36L27 -68Z',shade);
  head('M-60 -119Q-52 -172 11 -164Q71 -164 69 -111L64 -79Q59 -48 26 -44Q-13 -41 -42 -70Z',skin);
  head('M-44 -77Q-25 -53 27 -50L50 -56Q37 -41 10 -45Q-30 -49 -44 -77Z',shade,'none',0);
  const rim='#62528c';
  if(style==='fade'){
    head('M-50 -96Q-80 -153 -43 -165Q-6 -182 50 -166Q67 -161 63 -137L-25 -136L-34 -96Z',dark,rim,4);
    head('M-60 -126Q-51 -111 -35 -116L-38 -96L-51 -94Z',hair,'none',0);
    head('M-51 -141L-32 -149','none',hair,4);
  }else if(style==='afro'){
    head('M-53 -89C-83 -91 -94 -120 -85 -137Q-89 -163 -59 -173Q-45 -194 -17 -188Q7 -201 31 -186Q61 -190 73 -163Q91 -143 68 -127Q34 -143 -20 -132L-37 -92Z',dark,rim,4);
    head('M-68 -143Q-67 -156 -52 -157Q-43 -174 -23 -170','none',hair,8);
  }else if(style==='locs'){
    head('M-55 -82Q-83 -165 -28 -170Q9 -192 57 -163L61 -138L-24 -132L-41 -88Z',dark,rim,4);
    for(const path of ['M-56 -136Q-63 -92 -79 -83','M-40 -153Q-47 -101 -65 -75','M-21 -156Q-21 -123 -37 -115','M0 -169Q6 -140 -8 -132','M19 -164Q32 -145 19 -134','M39 -162Q57 -157 48 -136','M52 -156Q75 -154 68 -130']){
      head(path,'none',rim,21);head(path,'none',dark,14);
    }
    head('M-71 -109l13 5M-68 -96l13 5','none',gold,5);
  }else{
    head('M-51 -82Q-82 -119 -55 -153Q-29 -187 33 -169Q68 -164 65 -131Q29 -145 -17 -133L-36 -93Z',dark,hair,3);
    // Staggered, tapered twists break the crown silhouette.
    const twists=[[-49,-117,-78,32],[-44,-136,-67,40],[-31,-147,-41,37],[-23,-151,-16,39],[-7,-153,-33,28],[3,-155,7,41],[15,-151,29,35],[29,-148,12,31],[41,-144,41,37],[53,-142,64,29],[53,-136,89,23],[-41,-134,15,30],[-20,-144,40,29],[2,-145,54,28],[26,-145,68,25]];
    for(const rim of [true,false])for(const [a,b,r,len] of twists){
      shape(`M-9 4Q-13 -9 -7 -14Q-9 -21 -5 ${6-len}Q-7 ${-len-4} 2 ${-len}Q7 ${3-len} 6 ${11-len}Q13 -9 9 4Z`,dark,rim?'#67579d':'none',rim?5:0,r,0,0,a,h+b);
    }
    head('M-55 -143l-11 -8M-34 -164l-4 -12M-4 -169l-4 -9M20 -161l5 -11M46 -153l9 -9M-28 -141l7 -9M8 -145l8 -5','none',hair,5);
  }
  oval(-47,h-91,17,19,skin,dark,4);
  head('M-54 -94Q-48 -101 -41 -90','none',shade,4);
  head('M-15 -124Q-6 -130 6 -126M43 -126Q53 -131 61 -125','none',dark,5);
  head('M30 -100L39 -86L30 -83','none',shade,4);
  head('M15 -69Q32 -65 43 -73','none',dark,4);
  head('M-49 -103L-23 -102M24 -104Q30 -108 36 -104','none',gold,7);
  for(const [cx,r] of [[0,25],[54,21]]){
    const cy=h-102;
    if(blink>.8)line(`M${cx-10} ${cy}h20`,dark,4);
    else{
      oval(cx,cy,11,9*(1-blink),paper);
      oval(cx+5*look,cy-salute,6,7.5*(1-blink),dark);
    }
    oval(cx,cy,r,24,'none',gold,6);
  }
}
