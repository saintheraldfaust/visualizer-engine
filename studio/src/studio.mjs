import {pocket,sampleRate} from '../worker/sound.mjs';
import {phoneReview} from '../worker/proof.mjs';
import {assetStudio} from './assets.mjs';
import {artworkFor} from '../worker/artwork.mjs';
import {workspace,panel} from './workspace.mjs';
import {invoke} from '@tauri-apps/api/core';
import {open as choose,save as chooseSave} from '@tauri-apps/plugin-dialog';
import {acousticDuration,acousticEndingStart} from '../worker/acoustic-terminal.mjs';
import {createLayerEditor} from './layers.mjs';
const $ = id => document.getElementById(id);
const status = (text, bad=false) => {$('status').textContent=text;$('status').classList.toggle('error',bad);};
const error = message => status(String(message),true);
const clone = value => structuredClone(value);
let activeExport;
let snapshot, draft, frame=0, playing=false, animation, inFlight=false, queued=false, dirty=false, epoch=0;
const rate = () => draft.fps.numerator/draft.fps.denominator;
const maxFrame = () => Math.max(0,Math.floor(draft.durationSeconds*rate()+1e-9)-1);
const profile = () => draft.aspect==='9:16'?'portrait':'landscape';
const time = f => (f/rate()).toFixed(2)+' s';
const playerEnvironments={arcade:'Arcade Model Lab · Player',workshop:'Blue Graph Paper · Player'};
const subjects = {
  brief:{title:'Script brief',environments:playerEnvironments,beats:[]},
  shuffle:{title:'Shuffle experiment', environments:playerEnvironments,
    beats:[['Playlist',0],['Shuffle',1.35],['Cluster',3.5],['Spread',5.8]]},
  'shuffle-comparison':{title:'Shuffle comparison',duration:22,environments:{arcade:'Arcade Experiment Lab'},
    beats:[['Playlist',0],['Random',4],['Listener',9],['Constrained',12],['Comparison',17]]},
  bank:{title:'Interbank transfer', environments:{'transfer-relay':'Transfer Relay'},
    beats:[['Send',0],['Route',.55],['Post',3.6],['Settle',6.15]]},
  voice:{title:'Recorded voice', environments:{workshop:'Graph-Paper Workshop'},
    beats:[['Speak',0],['Air',.55],['Both paths',2.4],['Playback',5.2]]},
  text:{title:'Editorial typography', duration:5,environments:{editorial:'Editorial Stage'},beats:[['Words',0],['Highlight',1.2],['Color cut',2.8]]},
  character:{title:'Stickman reaction',duration:6,environments:{workshop:'Graph-Paper Workshop'},beats:[['Pose',0],['Listen',1.55],['React',2.86]]},
  network:{title:'Relationship map',environments:{'systems-light':'Systems Canvas'},beats:[['Gather',0],['Verify',.8],['Publish',1.6],['Dark plane',6]]},
  custom:{title:'Custom composition', environments:{...playerEnvironments,'systems-dark':'Systems Canvas · Dark'},beats:[['Opening',0],['Reveal',2],['Hold',6.5]]},
  anc:{title:'Noise cancellation', environments:{terminal:'Public Information Terminal'},
    beats:[['Noise',0],['Oppose',1.5],['Mismatch',5]]},
  'anc-explainer':{title:'Acoustic test terminal',duration:acousticDuration,environments:{terminal:'Public Information Terminal'},
    beats:[['Incoming noise',0],['Anti-noise',4],['Interference',9],['Inside the earcup',14],['Ending',acousticEndingStart]]},
};
function studyControls(){
  library.menus();
  const subject=subjects[draft.activity];
  $('composition-title').textContent=draft.activity==='custom'?draft.program.title:subject.title;
  $('artwork-field').hidden=!['custom','brief'].includes(draft.activity);
  $('artwork').value=artworkFor(draft);
  const environments=Object.entries(subject.environments);
  if(draft.activity==='custom'&&!draft.program.portrait.some(m=>m.kind==='sketch')){
    environments.splice(environments.findIndex(([id])=>id==='systems-dark'),1);
  }
  if(draft.activity==='bank' && !(draft.environment in subject.environments)) {
    const edition=draft.environment==='systems-light'?'Light':'Dark';
    environments.push([draft.environment,`Archived Systems Canvas · ${edition}`]);
  }
  $('environment').replaceChildren(...environments.map(([id,label])=>new Option(label,id)));
  $('environment').value=draft.environment==='exhibit'?'arcade':draft.environment;
  for(const field of ['seed-field','heading-field','heading-hint']) $(field).hidden=!['shuffle','shuffle-comparison'].includes(draft.activity);

  $('alpha-option').disabled=draft.activity!=='shuffle';
  if($('alpha-option').disabled && $('codec').value==='prores-alpha')$('codec').value='h264';
  $('word-field').hidden=draft.activity!=='text';
  $('word').value=draft.lastWord??'METHOD.';
  const acoustic=draft.activity==='anc-explainer';
  $('phase-field').hidden=!acoustic&&draft.activity!=='anc';
  $('phase-label').textContent=acoustic?'Target phase · degrees':'Mismatch · degrees';
  $('phase').value=draft.mismatch??135;
  $('acoustic-fields').hidden=!acoustic;
  if(acoustic){
    $('acoustic-frequency').value=draft.acoustic?.frequency??2;
    $('noise-gain').value=draft.acoustic?.noiseGain??1;
    $('anti-noise-gain').value=draft.acoustic?.antiNoiseGain??1;
  }
  const readouts=draft.program?.[profile()]?.filter(mark=>mark.kind==='cue').sort((a,b)=>a.enter-b.enter);
  const beats=readouts?.length?readouts.map((mark,index)=>{
    const label=mark.id.startsWith('section-')?String(index+1).padStart(2,'0'):mark.exit==null?'Cue '+(index+1):
      draft.program[profile()].some(m=>m.kind==='astronaut'&&m.enter===mark.enter)?'Presenter':'Graphic';
    return [label,mark.enter*8];
  }):subject.beats;
  $('beats').replaceChildren(...beats.map(([name,value],index)=>{
    const button=document.createElement('button');
    const sourceDuration=subject.duration??8;
    const cueTime=value*draft.durationSeconds/sourceDuration;
    const tick=document.createElement('time');
    tick.textContent=cueTime.toFixed(1);
    button.append(tick,document.createTextNode(name));
    button.title=(readouts?.[index]?.text??name)+' · '+cueTime.toFixed(2)+' s';
    if(readouts?.[index]?.id.startsWith('section-')){
      button.setAttribute('aria-label',button.title);
      tick.hidden=true;
    }
    button.dataset.frame=Math.ceil(cueTime*rate()-1e-8);
    button.style.flexGrow=(beats[index+1]?.[1]??sourceDuration)-value;
    button.onclick=()=>seek(Number(button.dataset.frame));
    return button;
  }));
}
const stage = $('picture');
const layerEditor=createLayerEditor({
  getScene:()=>draft,getFrame:()=>frame,getRate:rate,pause,seek,changed,
});
workspace(layerEditor);
const library=assetStudio({scene:()=>draft,pause,changed});
const undo=[],redo=[];
let checkpoint;
function historyButtons(){
  $('undo').disabled=!undo.length;
  $('redo').disabled=!redo.length;
}
function restore(from,to){
  if(!from.length)return;
  pause();
  to.push(clone(draft));
  draft=from.pop();
  checkpoint=clone(draft);
  historyButtons();
  layerEditor.pending();
  populate(false);
  changed(false);
}
$('undo').onclick=()=>restore(undo,redo);
$('redo').onclick=()=>restore(redo,undo);


function transport(){
  const beats=Array.from($('beats').children);
  const active=beats.findLast(button=>Number(button.dataset.frame)<=frame);
  for(const button of beats)button.setAttribute('aria-current',button===active);
  $('seek').max=maxFrame();
  $('seek').value=frame;
  $('position').value=`${time(frame)} / ${draft.durationSeconds.toFixed(2)} s`;
  layerEditor.drawOutline();
}
function refreshProfile(){
  if(draft.aspect!=='9:16'||draft.activity!=='custom')phoneMode(false);
  $('shorts').hidden=draft.activity!=='custom';
  $('stage').dataset.aspect=profile();
  $('portrait').setAttribute('aria-pressed',draft.aspect==='9:16');
  $('landscape').setAttribute('aria-pressed',draft.aspect==='16:9');
  $('heading').value=draft.heading[profile()].join('\n');
}
function populate(reset=true){
  if(reset){
    document.body.classList.remove("minimal");
    checkpoint=clone(draft);
    undo.length=redo.length=0;
    historyButtons();
    layerEditor.close();
    panel(draft.activity==='brief');
    $('fit').click();
    $('stage').dataset.hand='false';
    document.querySelector('[data-tool=move]').click();
  }
  studyControls();
  $('duration').value=draft.durationSeconds;
  $('fps').value=`${draft.fps.numerator}/${draft.fps.denominator}`;
  $('seed').value=draft.seed;
  refreshProfile();
  transport();
  updateStage();
}
function updateStage() {
  const isBrief=draft.activity==='brief';
  $('source').hidden=false;
  $('source').disabled=!sourcePath;
  $('project-tools').hidden=false;
  $('revision-tools').hidden=false;
  $('generation-note').hidden=!draft.directingNote;
  $('directing-note').textContent=draft.directingNote??'';
  $('aspect-controls').hidden=isBrief;
  $('stage-start').hidden=!isBrief;
  $('stage').dataset.empty=String(isBrief);
  $('header-context').textContent=isBrief?'Brief':'Composition';
  for(const id of ['timeline','tools','tabs','toggle-layers'])$(id).hidden=isBrief;
  if(isBrief){
    if(layerEditor.isOpen())layerEditor.close(true);
    stage.removeAttribute('src');
    $('stage-message').hidden=true;
    $('start-title').textContent='Open your project source';
    $('start-description').textContent='Ask your coding agent to turn the saved brief into a custom composition in scene.json.';
    $('start-primary').textContent='Project source…';
  }else{
    if(!stage.hasAttribute('src')){
      $('stage-message').textContent='Preparing preview…';
      $('stage-message').hidden=false;
    }
  }
}
function mark(isDirty=true){
  dirty=isDirty;
  $('revision').textContent=dirty?'Unsaved changes · Source reload paused':'';
  const hasComposition=draft.activity!=='brief';
  $('export').disabled=(!hasComposition||dirty)&&!activeExport;
  $('save').disabled=!dirty;
  $('save').textContent=hasComposition?'Save revision':'Save brief';
  $('save-package').hidden=!hasComposition;
}
async function show(){
  if(!draft||draft.activity==='brief')return;
  if(inFlight){queued=true;return;}
  inFlight=true;
  const requestEpoch=epoch, requestedFrame=frame;
  const inspect=(layerEditor.isOpen()||phone)&&!playing;
  try {
    const result=await invoke('render_preview',{scene:clone(draft),frame:requestedFrame,inspect});
    if(requestEpoch===epoch&&(playing||requestedFrame===frame)){
      stage.src=result.image;
      $('stage-message').hidden=true;
      if(inspect&&layerEditor.isOpen())layerEditor.receive(result.parts,requestedFrame);
      if(phone) $('phone-note').textContent=inspect
        ?phoneReview(result.parts??[])||'Check the action at a glance'
        :'Pause to check subject size';
    }
  } catch(message){
    if(requestEpoch===epoch){
      pause();
      if(!stage.hasAttribute('src')){
        $('stage-message').hidden=false;
        $('stage-message').textContent='Preview unavailable';
      }
      error(message);
    }
  }finally{
    inFlight=false;
    if(queued){queued=false;void show();}
  }
}
function changed(record=true,continuing=false){
  if(record&&JSON.stringify(checkpoint)!==JSON.stringify(draft)){
    if(!continuing)undo.push(checkpoint);
    if(undo.length>100)undo.shift();
    redo.length=0;
    checkpoint=clone(draft);
    historyButtons();
  }
  mark(JSON.stringify(snapshot.scene)!==JSON.stringify(draft));
  epoch++;
  frame=Math.min(frame,maxFrame());
  transport();
  updateStage();
  void show();
}
let audio,ident;
function pause(){
  ident?.stop();ident=null;
  playing=false;
  cancelAnimationFrame(animation);
  $('play').textContent='▶';
  $('play').setAttribute('aria-label','Play');
}
function seek(to){
  pause();
  layerEditor.pending();
  frame=Math.max(0,Math.min(maxFrame(),to));
  transport();
  void show();
}
function setAspect(aspect){
  if(!draft || aspect===draft.aspect)return;
  pause();
  layerEditor.pending();
  $('fit').click();
  draft.aspect=aspect;
  studyControls();
  refreshProfile();
  changed();
}
function play(){
  if(playing){pause();void show();return;}
  if(!draft||draft.activity==='brief')return;
  if(frame===maxFrame())frame=0;
  if(draft.program?.sound==='pocket'&&frame/rate()<2){
    audio??=new AudioContext();
    void audio.resume();
    const samples=pocket();
    ident=audio.createBufferSource();
    ident.buffer=audio.createBuffer(1,samples.length,sampleRate);
    ident.buffer.copyToChannel(samples,0);
    ident.connect(audio.destination);
    ident.start(0,frame/rate());
  }
  const origin=performance.now()-1000*frame/rate();
  layerEditor.pending();
  playing=true;
  $('play').textContent='❚❚';
  $('play').setAttribute('aria-label','Pause');
  const tick=now=>{
    const next=Math.min(maxFrame(),Math.floor((now-origin)*rate()/1000));
    if(next!==frame){frame=next;transport();void show();}
    if(frame<maxFrame())animation=requestAnimationFrame(tick);
    else{pause();void show();}
  };
  animation=requestAnimationFrame(tick);
}
function mayReplace(){
  return !dirty || window.confirm('Open a different draft and discard unsaved changes?');
}
async function showProjects(){
  const entries=await invoke('projects');
  $('projects').replaceChildren(...entries.map(name=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=name;
    button.title=name;
    button.setAttribute('aria-current',name===snapshot?.project);
    button.onclick=async()=>{if(mayReplace())await openProject(name).catch(error);};
    return button;
  }));
  return entries;
}
async function showRevisions(){
  const names=await invoke('project_revisions',{project:snapshot.project});
  const asDate=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'});
  $('revisions').replaceChildren(...names.map((name,i)=>{
    const created=Number(name.split('-')[1])/1000;
    const date=new Date(created);
    const time=Number.isFinite(date.getTime())? ` · ${asDate.format(date)}`:'';
    return new Option(`Revision ${names.length-i}${time}`,name);
  }));
}
async function acceptProject(result){
  snapshot=result;
  phoneMode(false);
  sourcePath=null;
  sourceError='';
  draft=clone(snapshot.scene);

  stage.removeAttribute('src');
  frame=0;
  epoch++;
  $('current-project').textContent=draft.brief.title || snapshot.project;
  localStorage.setItem('visualizer:last-project', snapshot.project);
  mark(false);
  populate();
  await showProjects();
  await showRevisions();
  status('Project opened');
  void show();
  const path=await invoke('project_source',{project:result.project});
  if(snapshot.project===result.project){
    sourcePath=path;
    $('source').disabled=false;
    await refreshSource();
  }
}
async function openProject(project){pause();await acceptProject(await invoke('open_project',{project}));}
async function save(){
  if(!draft)return;
  try{
    const saving=clone(draft);
    const expected=snapshot.revision;
    const current=snapshot.project;
    const result=await invoke('save_revision',{project:current,expected,scene:saving});
    if(snapshot.project!==current)return;
    snapshot=result;
    mark(JSON.stringify(saving)!==JSON.stringify(draft));
    await showRevisions();
    status('Revision saved');
  }catch(message){error(message);}
}
async function importFile(kind){
  const attachingToBrief=kind==='import_package' && draft?.activity==='brief';
  if(!attachingToBrief && !mayReplace())return;
  try{
    const path=await choose({multiple:false,filters:[{name:'JSON',extensions:['json']}]});
    if(!path)return;
    if(!draft){
      await acceptProject(await invoke('import_project_file',{path,kind}));
      return;
    }
    const result=await invoke(kind,{path,scene:draft});
    pause();
    draft=result;
    frame=0;
    populate();
    changed();
    status(kind==='import_brief'?'Save the brief to edit it in your source folder.':'Composition imported. Save a revision to export.');
  }catch(message){error(message);}
}
async function renderExport(){
  if(activeExport){
    try{
      await invoke('cancel_export',{job:activeExport});
      $('export').disabled=true;
      status('Stopping the render…');
    }catch(message){error(message);}
    return;
  }
  if(dirty||!snapshot||draft.activity==='brief')return;
  let meter;
  try{
    const {project,revision}=snapshot;
    const startFrame=$('first-frame').valueAsNumber,endFrame=$('last-frame').valueAsNumber+1;
    const directory=await choose({directory:true,multiple:false,title:'Choose an export folder'});
    if(!directory)return;
    const job='job-'+Date.now().toString(36)+'-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    activeExport=job;
    $('export').textContent='Cancel render';
    status('Rendering the saved revision…');
    meter=setInterval(async()=>{
      try{
        if(activeExport!==job || $('export').disabled)return;
        const data=await invoke('export_progress',{job});
        if(data && activeExport===job && !$('export').disabled)status(`Rendering ${data.count} of ${data.total} frames`);
      }catch{}
    },450);
    const result=await invoke('export_revision',{project,revision,startFrame,endFrame,directory,codec:$('codec').value,
      resolution:Number($('resolution').value),job});
    status(`Exported ${result.frameCount} frames · ${result.file}`);
  }catch(message){error(message);}
  finally{
    clearInterval(meter);
    activeExport=null;
    $('export').textContent='Export…';
    $('export').disabled=dirty||draft.activity==='brief';
  }
}
let workspaceFolder=null, sourcePath=null, checking=false, sourceError='';
function newProject(){
  pause();
  $('new-form').reset();
  workspaceFolder=null;
  $('workspace-location').textContent='Studio projects folder';
  $('new-error').textContent='';
  library.prepare();
  $('new-dialog').showModal();
  $('project-name').focus();
}
$('choose-workspace').onclick=async()=>{
  try{
    const folder=await choose({directory:true,multiple:false,title:'Create a project folder inside…'});
    if(!folder)return;
    workspaceFolder=folder;
    $('workspace-location').textContent='New subfolder in '+folder;
  }catch(e){$('new-error').textContent=String(e);}
};
$('new-toggle').onclick=newProject;
$('cancel-new').onclick=()=>$('new-dialog').close();
$('shot-environment').onchange=library.menus;
$('new-form').onsubmit=async event=>{
  event.preventDefault();
  if(!mayReplace())return;
  $('create-project').disabled=true;
  try{
    const result=await invoke('new_project',{name:$('project-name').value,
      workspace:workspaceFolder,environment:$('shot-environment').value,assets:await library.selection()});
    $('new-dialog').close();
    await acceptProject(result);
    showSource();
  }catch(e){
    if($('new-dialog').open)$('new-error').textContent=String(e);
    else error(e);
  }finally{$('create-project').disabled=false;}
};
function showSource(){
  pause();
  $('source-path').value=sourcePath||'';
  $('source-info').textContent=dirty?'Save your visual changes before editing the source.':sourceError;
  $('source-dialog').showModal();
}
$('editor').value=localStorage.getItem('studio:editor')||'Visual Studio Code';
$('source').onclick=showSource;
$('start-primary').onclick=()=>snapshot?showSource():newProject();
$('source-path').onclick=()=>$('source-path').select();
$('close-source').onclick=()=>$('source-dialog').close();
$('open-source').onclick=async()=>{
  const editor=$('editor').value;
  try{
    await invoke('open_source',{project:snapshot.project,editor});
    localStorage.setItem('studio:editor',editor);
    $('source-dialog').close();
  }catch(e){$('source-info').textContent=String(e);}
};
$('reload-source').onclick=()=>{if(mayReplace())void refreshSource(true);};

async function refreshSource(manual=false){
  if(!sourcePath||checking||activeExport||(!manual&&(dirty||document.querySelector('dialog[open]'))))return;
  const base=snapshot;
  checking=true;
  try{
    const result=await invoke('sync_source',{project:base.project,expected:base.revision});
    if(snapshot!==base||(!manual&&dirty))return;
    if(sourceError)status('Source connected');
    sourceError='';
    if(!result&&!manual)return;
    if(manual)$('source-dialog').close();
    pause();
    snapshot=result??base;
    draft=clone(snapshot.scene);
    frame=Math.min(frame,maxFrame());
    epoch++;
    $('current-project').textContent=draft.brief.title||snapshot.project;
    mark(false);
    populate();
    status('Source reloaded');
    await showRevisions();
    await show();
  }catch(e){
    if(snapshot!==base)return;
    sourceError='scene.json · '+String(e);
    $('source-info').textContent=sourceError;
    error(sourceError);
  }finally{checking=false;}
}
setInterval(()=>void refreshSource(),900);

$('show-examples').onclick=async()=>{
  try{
    const examples=await invoke('examples');
    $('example-list').replaceChildren(...examples.map(({id,title})=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=title;
      button.onclick=async()=>{
        if(!mayReplace())return;
        button.disabled=true;
        try{
          const project=await invoke('open_example',{id});
          $('examples-dialog').close();
          pause();
          await acceptProject(project);
        }catch(message){error(message);}
        finally{button.disabled=false;}
      };
      return button;
    }));
    $('examples-dialog').showModal();
  }catch(message){error(message);}
};
let phone=false;
function phoneMode(on){
  phone=on;
  $('zoom').disabled=on;
  $('stage').dataset.phone=String(on);
  $('shorts').setAttribute('aria-pressed',String(on));
  $('phone-note').hidden=!on;
}
$('shorts').onclick=()=>{
  pause();
  setAspect('9:16');
  $('fit').click();
  phoneMode(!phone);
  epoch++;
  void show();
};
for(const [id,aspect] of [['portrait','9:16'],['landscape','16:9']]){
  $(id).onclick=()=>{phoneMode(false);setAspect(aspect);layerEditor.drawOutline();};
}
$('start').onclick=()=>seek(0);
$('previous').onclick=()=>seek(frame-1);
$('next').onclick=()=>seek(frame+1);
$('seek').oninput=()=>seek(Number($('seek').value));
$('play').onclick=play;
$('save').onclick=save;
const rangeMenu=$('export-range'),first=$('first-frame'),last=$('last-frame');
function rangeSummary(){
  const a=first.valueAsNumber,b=last.valueAsNumber;
  last.setCustomValidity(b<a?'Choose a last frame at or after the first.':'');
  $('range-time').textContent=first.validity.valid&&last.validity.valid
    ?time(a)+' – '+time(b+1)+' · '+(b-a+1)+' frames · '+time(b-a+1)
    :'Choose frames from 0 to '+maxFrame()+'.';
}
function chooseRange(){
  const custom=rangeMenu.value==='custom';
  const named=!custom&&rangeMenu.selectedIndex>0;
  $('through-field').hidden=!named;
  if(named){
    const choices=[...rangeMenu.options].slice(rangeMenu.selectedIndex,-1);
    $('through').replaceChildren(...choices.map(o=>new Option(o.text,o.value.split(',')[1])));
  }
  if(!custom){
    const [a,b]=rangeMenu.value.split(',').map(Number);
    first.value=a;last.value=b;
  }
  first.readOnly=last.readOnly=!custom;
  rangeSummary();
}
first.oninput=last.oninput=rangeSummary;
rangeMenu.onchange=chooseRange;
$('through').onchange=()=>{
  last.value=$('through').value;
  rangeSummary();
};
function exportRanges(){
  first.max=last.max=maxFrame();
  rangeMenu.replaceChildren(new Option('Whole video','0,'+maxFrame()));
  const beats=[...$('beats').children];
  for(const [i,beat] of beats.entries()){
    const a=Number(beat.dataset.frame),b=Math.min(maxFrame(),Number(beats[i+1]?.dataset.frame??maxFrame()+1)-1);
    if(a<=b)rangeMenu.add(new Option((i+1)+' · '+beat.title,a+','+b));
  }
  rangeMenu.add(new Option('Custom frames','custom'));
  rangeMenu.selectedIndex=0;
  chooseRange();
}
$('export').onclick=()=>{
  if(activeExport){void renderExport();return;}
  if(!draft||dirty||draft.activity==='brief')return;
  pause();exportRanges();
  $('delivery-profile').textContent=`${draft.aspect} · ${Number(rate().toFixed(3))} fps · Rec.709`;
  $('resolution').value=draft.resolution??1080;
  $('delivery').returnValue='';
  $('delivery').showModal();
};
$('delivery').addEventListener('close',()=>{
  if($('delivery').returnValue==='save')void renderExport();
});
$('import').onclick=()=>importFile('import_package');
$('save-package').onclick=async()=>{
  if(!draft)return;
  try{
    const path=await chooseSave({defaultPath:`${snapshot.project}.scene.json`,filters:[{name:'Scene JSON',extensions:['json']}]});
    if(path){
      await invoke('save_package',{path,scene:draft});
      status(`Saved portable scene · ${path}`);
    }
  }catch(message){error(message);}
};
$('import-brief').onclick=()=>importFile('import_brief');

$('restore').onclick=async()=>{
  if(!mayReplace()||!$('revisions').value)return;
  try{
    draft=(await invoke('read_revision',{project:snapshot.project,revision:$('revisions').value})).scene;
    pause();
    populate();
    changed();
    status('Revision opened as a draft');
  }catch(message){error(message);}
};
const controls={
  artwork:()=>{draft.artifactStyle=$('artwork').value;},
  environment:()=>{
    const choice=$('environment').value;
    draft.environment=choice;
    library.menus();
    if(draft.program)draft.program.presentation='environment';
  },
  duration:()=>{draft.durationSeconds=Number($('duration').value);},
  fps:()=>{const [numerator,denominator]=$('fps').value.split('/').map(Number);draft.fps={numerator,denominator};},
  seed:()=>{draft.seed=Number($('seed').value);},
  phase:()=>{draft.mismatch=Number($('phase').value);},
  'acoustic-frequency':()=>{draft.acoustic={...draft.acoustic,frequency:Number($('acoustic-frequency').value)};},
  'noise-gain':()=>{draft.acoustic={...draft.acoustic,noiseGain:Number($('noise-gain').value)};},
  'anti-noise-gain':()=>{draft.acoustic={...draft.acoustic,antiNoiseGain:Number($('anti-noise-gain').value)};},
  word:()=>{draft.lastWord=$('word').value.trim();},
  heading:()=>{draft.heading[profile()]=$('heading').value.trim().split('\n');},
};
for(const [name,update] of Object.entries(controls)){
  $(name).addEventListener('change',()=>{
    if(!draft)return;
    update();
    if(name==="duration"||name==="fps")studyControls();
    pause();
    changed();
  });
}
document.addEventListener('keydown',event=>{
  if(document.querySelector('dialog[open]')||event.isComposing)return;
  const cmd=event.metaKey||event.ctrlKey;
  const key=event.key.toLowerCase();
  if(cmd&&key==='s'){
    event.preventDefault();
    document.activeElement.blur();
    if(dirty)void save();
    return;
  }
  if(event.target.closest('input:not([type=range]),textarea,select')||!layerEditor.isOpen())return;
  if(cmd){
    if(key==='z'){event.preventDefault();$(event.shiftKey?'redo':'undo').click();}
    if(event.shiftKey&&event.code==='Backslash')$('focus').click();
    return;
  }
  if(key==='backspace'||key==='delete')layerEditor.remove();
  if(key==='escape'){
    document.querySelector('[data-tool=move]').click();
    layerEditor.select('');
    document.body.classList.remove('minimal');
  }
  if(key===' '){event.preventDefault();if(!event.repeat)play();}
  if(event.shiftKey&&event.code==='Digit1')$('fit').click();
  const tool={v:'move',h:'hand',r:'rectangle',t:'text',l:'line',o:'ellipse'}[key];
  if(tool&&!event.repeat)document.querySelector('[data-tool='+tool+']').click();
  const direction={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[key];
  if(direction&&event.target.id!=='seek'){
    event.preventDefault();
    if(!layerEditor.nudge(...direction.map(n=>n*(event.shiftKey?10:1)))&&direction[0])seek(frame+direction[0]);
  }
});
try{
  const entries=await showProjects();
  const recent=localStorage.getItem('visualizer:last-project');
  const example=await invoke('launch_example');
  if(example){
    await acceptProject(await invoke('open_example',{id:example}));
    play();
  }else if(entries.length)await openProject(entries.includes(recent)?recent:entries[0]);
  else {
    panel(true);
    $('toggle-layers').hidden=true;
    $('current-project').textContent='Projects';
    $('project-tools').hidden=false;
    $('revision-tools').hidden=true;
    status('');
    newProject();
  }
}catch(message){error(message);}
