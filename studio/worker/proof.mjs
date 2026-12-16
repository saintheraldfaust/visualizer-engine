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
