import {evaluate,studies} from './scene.mjs';
import {paintCanvas} from './drawing.mjs';
import {gates} from './questions.mjs';
import {parseProofPackage} from './scene-package.mjs';

const descriptions={
  shuffle:['A uniform permutation can group tracks by one artist. See a deliberately spaced ordering of the same tracks at the end.','A–D are artist groups. The seed was selected to show a cluster. Spotify’s reported Fewer Repeats strategy uses listening history. The spacing comparison is illustrative.',[['Playlist',0],['Shuffle',1.35],['Cluster',3.5],['Space',5.8]]],
  bank:['Follow the transfer instruction, watch the two deposits update, then see when the banks settle.','The example is fee-free and assumes one transfer in the settlement batch.',[['Send',0],['Route',.6],['Post',3.6],['Settle',6.15]]],
  voice:['Follow the path through air, then the additional contribution from bone and tissue while speaking.','The geometry is schematic. The playback signal also depends on the microphone, room and device.',[['Speak',0],['Air',.55],['Both paths',2.4],['Playback',5.2]]],
  anc:['Three traces share a time axis. Opposing signals sum near zero in the ideal case. Move away from 180° to see the residual.','The model shows two equal-frequency signals at one point. Practical ANC adapts in response to incoming sound.',[['Noise',0],['Oppose',1.5],['Mismatch',5]]],
  text:['The highlight moves from typographic emphasis to a full-frame color cut.','Switch motion to Stepped / typed to compare the grapheme-based reveal.',[['Words',0],['Highlight',1.2],['Cut',2.8]]],
  character:['A held pose makes the small expression change carry the reaction.','An original study for reviewing the reaction timing and cutout style.',[['Pose',0],['Listen',1.55],['React',2.86]]],
  network:['Watch three steps connect in order. Routes reflow between portrait and landscape.','The final cut into a dark plane preserves node positions and route identity.',[['Gather',0],['Verify',.8],['Publish',1.6],['Dark plane',6]]],
};

const el=id=>document.getElementById(id);
const controls=['format','style','motion','revision','seed','phase','word'].map(el);
const [format,style,motion,revision,seed,phase,word]=controls;
const play=el('play'), scrub=el('scrub'), preview=el('preview');
let study='shuffle',frame=0,playing=false,latest=0,base=0;
let imported=null;
const rate=30;
await Promise.all([
  ['400','Anton','A'],['700','Barlow','A₦'],['400','SpaceMono','A'],['400','Pixelify','A'],
].map(([weight,font,char])=>document.fonts.load(`${weight} 40px ${font}`,char)));

function render(){
  const portrait=format.value==='portrait';
  const [width,height]=portrait?[540,960]:[960,540];
  if(preview.width!==width||preview.height!==height){preview.width=width;preview.height=height;}
  el('frame').classList.toggle('landscape',!portrait);
  paintCanvas(preview,evaluate({study,width,height,frame,numerator:rate,family:style.value,motion:motion.value,revision:Number(revision.value),seed:Math.min(4294967295,Math.max(0,Number(seed.value)))>>>0,mismatch:Math.min(180,Math.max(0,Number(phase.value))),text:word.value || 'METHOD.',heading:imported?.heading}));
  scrub.value=frame;
  el('time').value=`${(frame/rate).toFixed(2)} / ${studies[study].duration}s`;
}
function pause(){
  cancelAnimationFrame(latest);
  playing=false;
  play.textContent='Play';
}
function seek(target){
  pause();
  frame=Math.max(0,Math.min(Number(scrub.max),target));
  render();
}
function tick(now){
  frame=Math.min(Number(scrub.max),Math.floor((now-base)*rate/1000));
  render();
  if(frame<Number(scrub.max))latest=requestAnimationFrame(tick);
  else pause();
}
function toggle(){
  if(playing){pause();return;}
  if(frame>=Number(scrub.max))frame=0;
  playing=true;
  play.textContent='Pause';
  base=performance.now()-frame*1000/rate;
  latest=requestAnimationFrame(tick);
}
function clipLink(){
  const family=study==='shuffle'?`-${style.value}`:'';
  const name=study==='bank' && revision.value==='3'?'transfer-relay':study+family;
  el('clip').href=`./output/${name}-${format.value}.mp4`;
}
function select(id){
  imported=null;
  el('package-status').textContent='';
  study=id;
  const [summary,note,cues]=descriptions[id];
  el('study-title').textContent=studies[id].title;
  el('study-summary').textContent=summary;
  el('study-note').textContent=note;
  el('cues').replaceChildren(...cues.map(([name,t])=>button(name,()=>seek(Math.round(t*rate)))));
  el('style-row').hidden=id!=='shuffle';
  el('motion-row').hidden=!['shuffle','text'].includes(id);
  el('revision-row').hidden=!['shuffle','bank','voice','anc'].includes(id);
  const passes=id==='bank'?[[3,'Transfer Relay'],[2,'Previous direction']]:[[2,'Revised'],[1,'First study']];
  revision.replaceChildren(...passes.map(([value,label])=>new Option(label,value)));
  el('seed-row').hidden=id!=='shuffle';
  el('phase-row').hidden=id!=='anc';
  el('word-row').hidden=id!=='text';
  for(const item of document.querySelectorAll('[data-study]')) item.setAttribute('aria-pressed',item.dataset.study===study);
  scrub.max=Math.round(studies[id].duration*rate)-1;
  clipLink();
  seek(0);
}
function button(text,handler){
  const b=document.createElement('button');
  b.type='button';b.textContent=text;b.onclick=handler;
  return b;
}
for(const [id,data] of Object.entries(studies)){
  if(id==='bench')continue;
  const b=button(data.title,()=>select(id));
  b.dataset.study=id;
  el(['shuffle','bank','voice','anc'].includes(id)?'commissions':'extras').append(b);
}
for(const [name,family] of [['Arcade Experiment Lab','arcade'],['Graph-Paper Workshop','workshop'],['Quiet Exhibit','exhibit']]){
  const b=button('',()=>{style.value=family;select('shuffle');seek(Math.round(studies.shuffle.key*rate));el('studies').scrollIntoView();});
  const tile=document.createElement('canvas');
  tile.width=360;tile.height=640;
  tile.setAttribute('aria-label',`${name} at the cluster reveal`);
  paintCanvas(tile,evaluate({family,width:360,height:640,frame:Math.round(studies.shuffle.key*rate)}));
  const caption=document.createElement('span');caption.textContent=name;
  b.append(tile,caption);el('triptych').append(b);
}
controls.forEach(control=>control.addEventListener('input',()=>{clipLink();render();}));
play.addEventListener('click',toggle);
el('back').addEventListener('click',()=>seek(frame-1));
el('forward').addEventListener('click',()=>seek(frame+1));
scrub.addEventListener('input',()=>seek(Number(scrub.value)));

el('package-file').addEventListener('change',async event=>{
  const file=event.target.files?.[0];
  if(!file)return;
  try{
    if(file.size>16000)throw new Error('The proof package must be under 16 KB.');
    const candidate=parseProofPackage(await file.text());
    select('shuffle');
    imported=candidate;
    style.value=candidate.family;
    seed.value=candidate.seed;
    clipLink();
    render();
    el('package-status').textContent=`Loaded ${candidate.brief.projectId} / ${candidate.brief.scriptSegmentId}`;
  }catch(error){
    el('package-status').textContent=error.message;
  }finally{
    event.target.value='';
  }
});

const form=el('questionnaire');
for(const [id,title,questions] of gates){
  const gate=document.createElement('section');gate.className='gate';
  const titleEl=document.createElement('h3');titleEl.textContent=title;gate.append(titleEl);
  const approved={A:'Approved: Arcade for experiments, Graph Paper for mechanisms, and Systems for relationships.',B:'Approved: measured glide, crisp arrivals and stable holds.',C:'Approved: Tauri with a pinned Chromium worker, offline package import and an opt-in Codex adapter.'}[id];
  const approval=document.createElement('p');approval.textContent=approved;gate.append(approval);
  for(const [code,label,why,multiple,choices] of questions){
    if(['A1','B1','C1','C3'].includes(code))continue;
    const field=document.createElement('fieldset');
    const legend=document.createElement('legend');legend.textContent=label;
    const recommendation=document.createElement('p');recommendation.textContent=why;
    field.append(legend,recommendation);
    for(const [value,content] of [...choices,['defer','Defer / ask for another example']]){
      const option=document.createElement('label'), input=document.createElement('input');
      input.type=multiple?'checkbox':'radio';
      input.name=code;
      input.value=value;
      option.append(input,document.createTextNode(content));
      field.append(option);
    }
    gate.append(field);
  }
  form.append(gate);
}
function response(){
  const codes=[];
  for(const [code,,] of gates.flatMap(gate=>gate[2])){
    const selected=new FormData(form).getAll(code);
    if(selected.length)codes.push(`${code}=${selected.join('+')}`);
  }
  const note=el('notes').value.trim();
  return [...codes,note].filter(Boolean).join(', ');
}
form.addEventListener('change',()=>{el('response').value=response();});
el('notes').addEventListener('input',()=>{el('response').value=response();});
el('copy').addEventListener('click',async()=>{
  const text=response();
  if(!text){el('copy-status').textContent='Choose options or enter a note.';return;}
  el('response').value=text;
  try{
    await navigator.clipboard.writeText(text);
    el('copy-status').textContent='Copied. Paste your answers into the conversation.';
  }catch{
    el('response').select();
    el('copy-status').textContent='Copy the selected text and paste it into the conversation.';
  }
});
select(location.hash==='#transfer-relay'?'bank':'shuffle');
