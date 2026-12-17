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
