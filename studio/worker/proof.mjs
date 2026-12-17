// Reserve time for every presenter cut, explicit action pose and both endpoints.
// Fill the remaining slots by bisecting the largest gap on the frame timeline.
export function proofFrames(scene,checkpoints=[]){
  const {durationSeconds:seconds,fps,program}=scene;
  const count=Math.floor(seconds*fps.numerator/fps.denominator+1e-9);
  const frames=new Set([0,count-1]);
  function add(time){
    if(Number.isFinite(time)&&time>=0&&time<=1&&frames.size<12)
      frames.add(Math.min(count-1,Math.floor(time*count)));
  }
  for(const m of program.portrait)
    if(m.id.startsWith('graphic-cue-'))add((m.enter+m.exit)/2);
  for(const time of checkpoints.slice(0,6))add(time);
  for(const m of program.portrait)
    if(m.kind==='simulation')add((m.enter+(m.exit??1))/2);
  // Replacement text can disappear between checkpoints. Cover the shortest
  // unsampled reading windows before filling gaps in the timeline.
  const windows=[];
  for(const marks of [program.portrait,program.landscape??[]]){
    for(const m of marks){
      if(!['speech','metric','cue'].includes(m.kind))continue;
      let end=m.exit??1;
      for(const other of marks){
        if(other.kind===m.kind&&other.enter>m.enter&&
          (m.kind!=='metric'||m.role===other.role))end=Math.min(end,other.enter);
      }
      const start=m.settle<end?m.settle:m.enter;
      const first=Math.ceil(start*count),last=Math.ceil(end*count)-1;
      if(first<=last)windows.push({first,last,length:last-first+1});
    }
  }
  for(const {first,last} of windows.sort((a,b)=>a.length-b.length)){
    if(frames.size>=12)break;
    if(![...frames].some(f=>f>=first&&f<=last))frames.add(Math.floor((first+last)/2));
  }
  const sorted=()=>[...frames].sort((a,b)=>a-b);
  while(frames.size<Math.min(count,12)){
    const list=sorted();
    let start=0,gap=0;
    for(let i=1;i<list.length;i++){
      const distance=list[i]-list[i-1];
      if(distance>gap){gap=distance;start=list[i-1]}
    }
    frames.add(start+Math.floor(gap/2));
  }
  return sorted();
}

// Inspect the transparent simulation canvas before the player background is
// composited. Edge contact can be deliberate, so report it for visual review.
export function edgeContacts(canvas){
  const {width:w,height:h}=canvas,ctx=canvas.getContext('2d');
  const edges={left:[0,0,1,h],right:[w-1,0,1,h],top:[0,0,w,1],bottom:[0,h-1,w,1]};
  return Object.keys(edges).filter(side=>{
    const pixels=ctx.getImageData(...edges[side]).data;
    return pixels.some((value,i)=>i%4===3&&value>=128);
  });
}

// Measure visible program groups against the 872 × 1080 portrait display.
// Group bounds estimate visual scale. A large background can still hide a
// small subject, so the phone sheet remains the final review surface.
export function phoneReview(parts){
  const [left,top,width,height]=[94,267,872,1080];
  const groups=parts.filter(p=>p.drawn&&p.id.startsWith('program/')&&!p.parent);
  const sizes=groups.map(({bounds:[x,y,right,bottom]})=>{
    const w=Math.min(left+width,right*1080)-Math.max(left,x*1080);
    const h=Math.min(top+height,bottom*1920)-Math.max(top,y*1920);
    return w>0&&h>0?Math.max(w/width,h/height):0;
  }).filter(n=>n>0);
  if(!sizes.length)return 'Empty display';
  if(Math.max(...sizes)<.65)return 'Small subject · try a closer view';
  if(sizes.filter(n=>n>.25).length>=3)return 'Several large layers · check the focal point';
  if(groups.some(p=>p.text&&(p.bounds[3]-p.bounds[1])*640<14))return 'Small type · check legibility';
  return '';
}

// The editor can afford more frames than the provider's contact sheet.
// Cover missing cue windows and show both sides of longer actions.
export function reviewFrames(scene,checkpoints=[]){
  const frames=new Set(proofFrames(scene,checkpoints));
  const fps=scene.fps.numerator/scene.fps.denominator;
  const count=Math.floor(scene.durationSeconds*fps+1e-9);
  const cues=scene.program.portrait.filter(m=>m.kind==='cue').sort((a,b)=>a.enter-b.enter);
  const windows=cues.map((m,i)=>({
    first:Math.ceil(m.enter*count),
    end:Math.ceil(Math.min(m.exit??1,cues[i+1]?.enter??1)*count)
  })).filter(w=>w.end>w.first).sort((a,b)=>(b.end-b.first)-(a.end-a.first));
  // Named sections need a representative pose even in a long master.
  if(cues.some(m=>m.id.startsWith('section-'))){
    for(const {first,end} of windows){
      if(frames.size>=24)break;
      if(![...frames].some(f=>f>=first+1&&f<end))frames.add(Math.floor((first+end)/2));
    }
  }
  for(const {first,end} of windows){
    const span=end-first;
    const splits=span>=3*fps?2:1;
    for(let i=0;i<splits&&frames.size<24;i++){
      const start=first+Math.floor(i*span/splits),limit=first+Math.floor((i+1)*span/splits);
      // A frame at the action midpoint can miss both resting poses.
      const margin=splits>1?Math.floor((limit-start)/5):0;
      if(![...frames].some(f=>f>=start+margin&&f<limit-margin))
        frames.add(Math.floor((start+limit-1)/2));
    }
  }
  return [...frames].sort((a,b)=>a-b);
}

// Editorial suggestions are advisory. Quoted speech can be intentional.
export function copyReview(labels){
  const lines=labels.map(v=>v.trim()).filter(Boolean);
  const normalized=lines.map(v=>v.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim());
  if(new Set(normalized).size<lines.length)return 'Repeated copy · check the readout and display';
  if(lines.filter(v=>/\p{L}/u.test(v)).length>1&&lines.some(v=>v.endsWith('?')))return 'Question and answer · can the action carry this beat?';
  if(lines.join(' ').split(/\s+/).length>18)return 'Dense copy · check what the voice already says';
  return '';
}
