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
