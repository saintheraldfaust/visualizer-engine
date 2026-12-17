// Short, original pocket-synth ident. All offsets are in master time.
export const sampleRate=48000;
export function pocket(){
  const samples=new Float32Array(sampleRate*2);
  for(const [start,hz,length,level] of [[0,130.81,.29,.36],[.045,523.25,.18,.2],[.175,659.25,.2,.18],[.31,783.99,.35,.2],[.56,1046.5,.67,.19],[.56,261.63,.83,.26],[.81,1567.98,.62,.07]]){
    for(let i=0;i<length*sampleRate;i++){
      const t=i/sampleRate,phase=2*Math.PI*hz*t;
      const env=Math.min(1,t*250)*(1-t/length)**3;
      samples[Math.round(start*sampleRate)+i]+=level*env*(Math.sin(phase)+.18*Math.sin(3*phase));
    }
  }
  return samples;
}

// Each voice is [delay, start Hz, sustain Hz, decay seconds, gain, timbre].
// Pitch settles in the attack. The body can ring without dragging the transient.
export const families={
  Touch:['key','cursor','hover','click'],
  Bounce:['bop','bubble','spring','drop'],
  Motion:['swipe','tuck','flick','ribbon'],
  Hardware:['latch','dial','eject','switch'],
  Desk:['ink','stamp','knock','paper'],
  Arcade:['windup','rewind','coin','jump'],
  Melody:['bloom','resolve','glass','boot']
};
export const patches={
  bop:[[0,820,207,.37,.42],[.012,500,414,.51,.09],[.112,310,207,.35,.065]],
  bubble:[[0,238,659,.26,.36],[.078,415,988,.43,.17],[.22,659,988,.33,.035]],
  swipe:[[0,340,3100,.24,.29,'air'],[.072,392,784,.18,.12],[.158,784,392,.29,.19]],
  tuck:[[0,3100,250,.21,.29,'air'],[.037,659,164.81,.23,.33]],
  key:[[0,3650,630,.044,.27,'air'],[.004,1175,392,.12,.24,'chip']],
  latch:[[0,2100,530,.05,.3,'air'],[.026,520,196,.15,.3,'chip'],[.076,980,490,.08,.17]],
  cursor:[[0,1480,1046.5,.11,.22,'chip'],[.027,1046.5,523.25,.15,.08]],
  ink:[[0,1250,4900,.34,.21,'air'],[.065,4000,730,.32,.15,'air'],[.287,980,330,.07,.13]],
  windup:[[0,196,293.66,.23,.19,'chip'],[.096,294,392,.26,.18,'chip'],[.192,392,587.33,.32,.17,'chip']],
  rewind:[[0,988,493.88,.12,.19,'chip'],[.067,659,329.63,.15,.17,'chip'],[.145,494,246.94,.23,.21,'chip']],
  bloom:[[0,490,392,.67,.22],[.093,618,587.33,.76,.18],[.175,785,783.99,.93,.14],[.341,1160,1174.66,.71,.055]],
  hover:[[0,660,880,.18,.14],[.029,880,1318.51,.21,.052]],
  click:[[0,1950,520,.042,.22,'chip'],[.007,600,220,.06,.21]],
  spring:[[0,176,415,.21,.32],[.091,520,277,.3,.23],[.19,240,330,.47,.13]],
  drop:[[0,1100,164,.21,.23],[.11,320,110,.52,.38],[.28,430,220,.21,.1]],
  flick:[[0,4500,350,.081,.29,'air'],[.045,320,1100,.091,.17]],
  ribbon:[[0,295,2900,.53,.22,'air'],[.055,261,392,.4,.1],[.154,392,660,.62,.12]],
  dial:Array.from({length:6},(_,i)=>[.034*i,1860-i*80,480-i*20,.048,.16,'chip']),
  eject:[[0,220,121,.19,.32],[.035,2400,402,.28,.32,'air'],[.164,840,311,.082,.29,'chip'],[.198,810,196,.18,.23]],
  switch:[[0,3950,580,.019,.28,'air'],[.006,321,196,.09,.28],[.047,2200,660,.053,.22,'chip']],
  stamp:[[0,214,85,.31,.48],[.005,1800,330,.138,.37,'air'],[.071,346,135,.21,.14]],
  knock:[[0,430,233,.15,.39],[.001,840,620,.105,.19],[.012,1480,1290,.051,.08]],
  paper:[[0,870,4100,.165,.23,'air'],[.09,1470,590,.36,.29,'air'],[.24,4200,910,.12,.13,'air']],
  coin:[[0,988,988,.15,.16,'chip'],[.073,1318.5,1318.5,.47,.24,'chip'],[.076,2637,2637,.31,.053]],
  jump:[[0,175,698,.33,.27,'chip'],[.031,349,1396,.28,.07]],
  glass:[[0,659,659,.97,.19],[.002,1740,1740,.42,.082],[.005,3113,3113,.18,.042],[.119,659,659,.73,.046]],
  boot:[[0,164.81,164.81,.47,.23],[.081,328,329.63,.54,.19,'chip'],[.156,489,493.88,.57,.15],[.244,780,783.99,.8,.15],[.25,980,987.77,.89,.09]],
  resolve:[[0,784,523.25,.43,.26,'chip'],[.126,980,783.99,.5,.2],[.233,1318,1046.5,.7,.16],[.233,392,261.63,.89,.2]]
};
export function synth({name,pitch=0,tail=1,gain=1}){
  if(!Object.hasOwn(patches,name)||![pitch,tail,gain].every(Number.isFinite)||
    Math.abs(pitch)>12||tail<.25||tail>2||gain<0||gain>1)throw Error('Invalid sound effect');
  const voices=patches[name],ratio=2**(pitch/12);
  const out=new Float32Array(Math.ceil(sampleRate*Math.max(...voices.map(([at,,,len])=>at+len*tail)))+1);
  let seed=27;
  for(const [delay,from,to,decay,level,tone] of voices){
    const start=Math.round(delay*sampleRate),length=decay*tail;
    let phase=0,lp=0,low=0;
    for(let i=0;i<length*sampleRate;i++){
      const t=i/sampleRate,x=t/length;
      const hz=ratio*(to+(from-to)*Math.exp(-(tone==='air'?3:12)*x));
      phase+=2*Math.PI*hz/sampleRate;
      const envelope=Math.min(1,t/.003)*(1-x)**2.4;
      let v=Math.sin(phase);
      if(tone==='chip')v=.76*v+.18*Math.sin(3*phase)+.06*Math.sin(5*phase);
      if(tone==='air'){
        seed=(Math.imul(1664525,seed)+1013904223)>>>0;
        lp+=(seed/2147483648-1-lp)*(1-Math.exp(-6.28*hz/sampleRate));
        low+=(lp-low)*.046;
        v=(lp-low)*1.6*Math.min(1,x*11);
      }
      out[start+i]+=v*envelope*level*gain;
    }
  }
  return out;
}

// Bound allocations to the selected interval. Seeking through a tail keeps
// phase and noise identical to playback from the beginning.
export function track(program,start,end){
  const events=program?.effects??[];
  const from=Math.round(start*sampleRate),to=Math.round(end*sampleRate);
  const clips=[];
  function add(at,data){
    const offset=Math.round(at*sampleRate)-from;
    if(offset<to-from&&offset+data.length>0)clips.push({offset,data});
  }
  if(program?.sound==='pocket'&&start<2)add(0,pocket());
  for(const event of events)if(event.at<end&&event.at+3>start)add(event.at,synth(event));
  const length=Math.min(to-from,Math.max(0,...clips.map(c=>c.offset+c.data.length)));
  const output=new Float32Array(length);
  for(const {offset,data} of clips){
    for(let i=Math.max(0,-offset);i<data.length&&i+offset<length;i++)output[i+offset]+=data[i];
  }
  for(let i=0;i<length;i++)output[i]=Math.min(.94,Math.max(-.94,output[i]));
  return output;
}
