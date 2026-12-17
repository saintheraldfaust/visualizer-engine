// All times are absolute composition seconds. Seek and range export need no
// history. A cue with dialogue suspends the mechanism until the next section.
export const players={
  arcade:['Coin Up','Indicator chase','Enamel pass','Light bank','Slider detent'],
  workshop:['Drawing Desk','Registration lights','Blue enamel pass','Ruler sweep','Marker compression'],
  handheld:['Live Circuit','Power contacts','Crystal pass','Internal current','Action keys','D-pad tilt'],
  crt:['Warm Boot','Drive activity','Bezel reflection','Rainbow sweep','Eject key'],
  circuit:['Signal Path','Chip activity','Copper glint','Trace current','Rocker switches']
};
export const levels={still:0,subtle:.56,balanced:.8,expressive:1,showcase:1.18};
// Contact time, release time, recoil, illumination speed.
export const styles={
  precision:[.055,.18,0,.68],soft:[.115,.38,.03,1.14],arcade:[.06,.27,.18,.84],
  mechanical:[.085,.31,.04,1],anime:[.065,.34,.22,.88],vintage:[.105,.36,.05,1.3],
  glassy:[.09,.32,.07,1.46],minimal:[.07,.2,0,.75]
};
export const defaults={arcade:'arcade',workshop:'precision',handheld:'anime',crt:'vintage',circuit:'mechanical'};
export function settings(program,key){
  return {level:'balanced',style:defaults[key]??'precision',off:[],volume:.22,...program?.motion?.[key]};
}
const clamp=x=>Math.max(0,Math.min(1,x));
function smooth(x){const v=clamp(x);return v*v*(3-2*v)}
export function schedule(program,duration,profile='portrait'){
  const events=[{at:0,type:'start'}];
  for(const m of program[profile]??[])if(m.kind==='cue')
    events.push({at:m.enter*duration,type:m.id.startsWith('section-')?'section':'hold',id:m.id});
  for(const e of program.reactions??[])events.push(e);
  events.sort((a,b)=>a.at-b.at);
  return events.filter((e,i)=>e.at<duration&&e.at!==events[i+1]?.at);
}
export function active(event,p){
  return event.type!=='hold'&&p.level!=='still'&&!p.off.includes(event.type==='start'?'section':event.type);
}
export function performanceAt(program,key,time,duration,profile){
  const p=settings(program,key),[contact,release,recoil,speed]=styles[p.style];
  const events=schedule(program,duration,profile);
  const i=Math.max(0,events.findLastIndex(e=>e.at<=time+1e-9));
  const e=events[i],age=Math.max(0,time-e.at);
  const quiet=e.type==='hold'||p.level==='still';
  const gain=quiet?0:levels[p.level];
  const enabled=name=>gain>0&&!p.off.includes(name);
  const animated=active(e,p);
  const force=animated?gain*(e.type==='reveal'?1.15:1):0;
  const frame=t=>p.style==='anime'?Math.floor(t*12+1e-8)/12:t;
  const pressure=(delay=0)=>{
    const t=age-delay;
    if(t<=0||t>=release+.185||!force)return 0;
    const v=smooth(t/contact)*(1-smooth((t-contact-.075)/(release-contact)));
    const bounce=Math.sin(Math.PI*clamp((t-release-.075)/.11));
    return force*(v-recoil*bounce);
  };
  // Stagger the rest intervals. Keep ambient gestures clear of contacts
  // and stop before the next cut, including the end of the composition.
  const period=p.level==='showcase'?4.2:p.level==='subtle'?10.8:7.3;
  const local=time%period;
  const rest=local-(1.3+.53*((Math.floor(time/period)*7+3)%5));
  const ambient=enabled('ambient')&&age>1&&rest>=0&&rest<1.45&&
    (events[i+1]?.at??duration)-time>1.45-rest;
  const phase=(delay=0,length=.56)=>animated?clamp((frame(age)-delay)/(speed*length)):1;
  const flash=(delay=0,length=.16)=>force*Math.sin(Math.PI*clamp((age-delay)/(speed*length)))**2;
  const pulse=(n=0)=>enabled('lights')?Math.min(1,flash(contact+n*.068,.21)+
    (ambient?gain*.72*Math.sin(Math.PI*clamp((rest-.07*n)/.26))**2:0)):0;
  const shine=enabled('shine')?(ambient?clamp((rest-.25)/1.1):phase(.18,.79)):1;
  return {gain,enabled,pressure,phase,flash,pulse,shine,index:i,ambient,rest,
    press:enabled('press')?pressure():0,contact};
}

// Draw a pulse by distance along the same polyline as its insulated wire.
// Shorten the tail at both terminals instead of teleporting it to the start.
export function current(d,points,t,color,width,power){
  if(t<=0||t>=1||!power)return;
  const lengths=points.slice(1).map(([x,y],i)=>Math.hypot(x-points[i][0],y-points[i][1]));
  const total=lengths.reduce((a,b)=>a+b,0),head=t*1.27*total;
  for(const [tail,ink,size] of [[.27,color,width],[.08,'#fffada',width*.48]]){
    let dist=0;
    for(const [i,len] of lengths.entries()){
      const [x,y]=points[i],[u,v]=points[i+1];
      const a=clamp((head-tail*total-dist)/len),b=clamp((head-dist)/len);
      if(b>a)d.path(`M${x+(u-x)*a} ${y+(v-y)*a}L${x+(u-x)*b} ${y+(v-y)*b}`,ink,size*power);
      dist+=len;
    }
  }
}

// A broad reflection and a thin following catchlight stay inside one rail.
// Clip the strips geometrically so paths never extend across the artwork.
export function reflection(d,m,x,y,w,h){
  if(m.shine<=0||m.shine>=1)return;
  const center=(w+240)*m.shine-110;
  for(const [offset,width,opacity] of [[0,77,.31],[-27,13,.6]]){
    const a=center+offset,b=a+width,skew=h*.55;
    const fit=n=>x+Math.max(0,Math.min(w,n));
    const alpha=Math.round(255*opacity*m.gain).toString(16).padStart(2,'0');
    d.path(`M${fit(a)} ${y}H${fit(b)}L${fit(b-skew)} ${y+h}H${fit(a-skew)}Z`,'none',0,'#ffffff'+alpha);
  }
}
