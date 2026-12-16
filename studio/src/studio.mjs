import {assetStudio} from './assets.mjs';
import {artworkFor} from '../worker/artwork.mjs';
import {workspace,panel} from './workspace.mjs';
import {Channel,invoke} from '@tauri-apps/api/core';
import {open as choose,save as chooseSave} from '@tauri-apps/plugin-dialog';
import {acousticDuration,acousticEndingStart} from '../worker/acoustic-terminal.mjs';
import {createLayerEditor} from './layers.mjs';
import {referencePicker} from './references.mjs';

const $ = id => document.getElementById(id);
const status = (text, bad=false) => {$('status').textContent=text;$('status').classList.toggle('error',bad);};
const error = message => status(String(message),true);
const clone = value => structuredClone(value);
const generateReferences=referencePicker($('generate-references'),$('generate-dialog'));
const revisionReferences=referencePicker($('revision-references'),$('commission-dialog'));
let activeExport, generationSource, generating=false;
let snapshot, draft, priorProposal, frame=0, playing=false, animation, inFlight=false, queued=false, dirty=false, epoch=0;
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
  custom:{title:'Custom composition', environments:playerEnvironments,beats:[['Opening',0],['Reveal',2],['Hold',6.5]]},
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
  if(draft.activity==='bank' && !(draft.environment in subject.environments)) {
    const edition=draft.environment==='systems-light'?'Light':'Dark';
    environments.push([draft.environment,`Archived Systems Canvas · ${edition}`]);
  }
  $('environment').replaceChildren(...environments.map(([id,label])=>new Option(label,id)));
  $('environment').value=draft.environment==='exhibit'?'arcade':draft.environment;
  for(const field of ['seed-field','heading-field','heading-hint']) $(field).hidden=!['shuffle','shuffle-comparison'].includes(draft.activity);
  $('commission-panel').hidden=!['shuffle','custom'].includes(draft.activity);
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
    const label=mark.exit==null?'Cue '+(index+1):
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
    button.dataset.frame=Math.ceil(cueTime*rate());
    button.style.flexGrow=(beats[index+1]?.[1]??sourceDuration)-value;
    button.onclick=()=>seek(Math.ceil(cueTime*rate()));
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
  const hasNarration=Boolean(draft.brief.narration.trim());
  $('project-tools').hidden=false;
  $('revision-tools').hidden=false;
  $('generation-note').hidden=!draft.directingNote;
  $('directing-note').textContent=draft.directingNote??'';
  $('aspect-controls').hidden=isBrief;
  $('stage-start').hidden=!isBrief;
  $('stage').dataset.empty=String(isBrief);
  $('header-context').textContent=isBrief?'Brief':'Composition';
  for(const id of ['timeline','tools','tabs','show-script','toggle-layers'])$(id).hidden=isBrief;
  if(isBrief){
    if(layerEditor.isOpen())layerEditor.close(true);
    stage.removeAttribute('src');
    $('stage-message').hidden=true;
    $('start-title').textContent=hasNarration?'Your script is saved':'Start with a script';
    $('start-description').textContent=hasNarration?'Reopen the script to generate a preview.':'Paste the narration or full visual commission you want to turn into a shot.';
    $('start-primary').textContent=hasNarration?'Open script…':'Write or paste a script…';
  }else{
    if(!stage.hasAttribute('src')){
      $('stage-message').textContent='Preparing preview…';
      $('stage-message').hidden=false;
    }
  }
}
function clearProposal(){
  priorProposal=null;
  $('proposal-bar').hidden=true;
  $('proposal').textContent='';
}
function mark(isDirty=true){
  dirty=isDirty;
  $('revision').textContent=dirty?'Unsaved changes':'';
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
  const inspect=layerEditor.isOpen()&&!playing;
  try {
    const result=await invoke('render_preview',{scene:clone(draft),frame:requestedFrame,inspect});
    if(requestEpoch===epoch&&(playing||requestedFrame===frame)){
      stage.src=result.image;
      $('stage-message').hidden=true;
      if(inspect)layerEditor.receive(result.parts,requestedFrame);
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
function pause(){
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
  clearProposal();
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
  status(draft.activity==='brief'?'':'Project opened');
  await show();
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
    clearProposal();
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
    clearProposal();
    draft=result;
    frame=0;
    populate();
    changed();
    status(kind==='import_brief'?'Brief imported. Commission or attach a composition.':'Composition imported. Save a revision to export.');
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
    const result=await invoke('export_revision',{project:snapshot.project,revision:snapshot.revision,directory,codec:$('codec').value,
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
function beginCommission(){
  if(!draft||$('commission-panel').disabled)return;
  $('commission-error').textContent='';
  revisionReferences.set(draft.brief.references);
  $('commission-dialog').showModal();
}
function propose(){
  if(!draft)return;
  if(revisionReferences.busy()){
    $('commission-error').textContent='Wait for the reference images to finish attaching.';
    return;
  }
  const references=revisionReferences.get();
  if(!$('request').value.trim()&&!references.length){
    $('commission-error').textContent='Enter a visual direction or add a reference image.';
    return;
  }
  $('shared-brief').value=draft.brief.narration;
  $('shared-direction').value=$('request').value;
  $('shared-references').hidden=!references.length;
  $('shared-reference-list').replaceChildren(...references.map(reference=>{
    const item=document.createElement('li');
    item.textContent=reference.note?`${reference.name} · ${reference.note}`:reference.name;
    return item;
  }));
  $('commission-dialog').close();
  $('authorize').returnValue='';
  $('authorize').showModal();
}
$('authorize').addEventListener('close',async()=>{
  if($('authorize').returnValue!=='send')return;
  const source=clone(draft), project=snapshot.project;
  try{
    $('commission-panel').disabled=true;
    status('Codex is preparing a proposal…');
    const result=await invoke('commission',{
      scene:source,request:$('request').value,references:revisionReferences.get(),confirmed:true,
    });
    if(snapshot.project!==project||JSON.stringify(source)!==JSON.stringify(draft)){
      status('Proposal saved in the agent run folder. The current draft has changed.');
      return;
    }
    priorProposal={scene:source,dirty};
    draft=result.scene;
    $('proposal').textContent=result.note;
    $('proposal-bar').hidden=false;
    populate();
    changed();
    status('Proposal loaded as a draft. Save a revision to keep it.');
  }catch(message){error(message);}
  finally{$('commission-panel').disabled=false;}
});
$('reject').onclick=()=>{
  if(!priorProposal)return;
  const previous=priorProposal;
  draft=previous.scene;
  clearProposal();
  mark(previous.dirty);
  epoch++;
  populate();
  void show();
  status('Proposal discarded');
};
function generationStatus(message,failed=false){
  $('generate-status').textContent=message;
  $('generate-status').classList.toggle('error',failed);
}
function markRunStep(step,message){
  [...$('generation-steps').children].forEach((item,index)=>{
    item.toggleAttribute('data-complete',index<step);
    if(index===step)item.setAttribute('aria-current','step');
    else item.removeAttribute('aria-current');
  });
  generationStatus(message);
}
async function showCodexConnection(){
  $('codex-source').textContent='Checking Codex connection…';
  $('codex-path').textContent='';
  try{
    const connection=await invoke('codex_connection');
    $('codex-source').textContent=`${connection.label} · ${connection.account}`;
    $('codex-path').textContent=connection.path;
  }catch(message){
    $('codex-source').textContent='Codex connection unavailable';
    $('codex-path').textContent=String(message);
  }
}
function openScript(useCurrent=false){
  if(generating)return;
  const brief=useCurrent?draft?.brief:null;
  generationSource=useCurrent&&draft?.activity==='brief'?snapshot:null;
  $('generate-title').textContent=generationSource?'Generate this shot':brief?'New shot from this script':'New shot';
  $('script').value=brief?.narration??'';
  $('direction').value=brief?.direction??'';
  $('shot-artwork').value=brief?artworkFor(draft):'dimensional';
  const mode=$('shot-environment');
  const initial=brief&&draft.environment==='workshop'?'workshop':'arcade';
  mode.value=initial;
  let selected=false;
  library.prepare(brief?draft:null);
  mode.onchange=()=>{selected=true;library.menus();};
  $('script').oninput=()=>{
    if(selected)return;
    const field=$('script').value.replaceAll('*','').match(/^\s*Environment:\s*(.+)$/im)?.[1];
    mode.value=field?(/^(blue )?graph[ -]paper/i.test(field)?'workshop':'arcade'):initial;
    library.menus();
  };
  generateReferences.set(brief?.references);
  $('generate').textContent='Generate';
  $('codex-connection').hidden=false;
  $('codex-connection').open=false;
  generationStatus('');
  $('generate-dialog').showModal();
  $('script').focus();
  void showCodexConnection();
}
$('new-toggle').onclick=()=>openScript();
$('show-script').onclick=()=>openScript(true);
$('start-primary').onclick=()=>openScript(true);
$('close-generate').onclick=()=>$('generate-dialog').close();
$('stop-generation').onclick=async()=>{
  $('stop-generation').disabled=true;
  try{
    if(await invoke('stop_generation'))generationStatus('Stopping Codex…');
  }catch(message){
    generationStatus(String(message),true);
    $('stop-generation').disabled=false;
  }
};
$('generate-dialog').addEventListener('cancel',event=>{if(generating)event.preventDefault();});
$('generate-form').onsubmit=async event=>{
  event.preventDefault();
  if(generating)return;
  const script=$('script').value, direction=$('direction').value;
  if(!script.trim()){generationStatus('Enter a script to generate a shot.',true);return;}
  if(generateReferences.busy()){generationStatus('Wait for the reference images to finish attaching.',true);return;}
  if(!mayReplace())return;
  generating=true;
  pause();
  $('generate').hidden=$('close-generate').hidden=$('script-fields').hidden=true;
  $('generation-progress').hidden=$('stop-generation').hidden=false;
  $('stop-generation').disabled=true;
  const start=performance.now();
  const updateTime=()=>{
    const seconds=Math.floor((performance.now()-start)/1000);
    $('generation-time').textContent=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
  };
  updateTime();
  const timer=setInterval(updateTime,1000);
  markRunStep(0,'Saving your script…');
  let receivedTurn=false,reviewing=false;
  try{
    const source=generationSource?[generationSource.project,generationSource.revision]:null;
    const references=generateReferences.get();
    const saved=await invoke('prepare_generation',{script,direction,references,source,assets:await library.selection(script+' '+direction),artifactStyle:$('shot-artwork').value,environment:$('shot-environment').value||null});
    generationSource=saved;
    await acceptProject(saved);
    $('generation-method').textContent='Build the shot';
    markRunStep(1,'Choosing the scene method…');
    const progress=new Channel();
    progress.onmessage=({stage,path,label})=>{
      switch(stage){
        case 'connecting':
          $('generation-method').textContent='Generate with Codex';
          markRunStep(1,'Opening the Codex connection…');
          if($('codex-path').textContent!==path)$('codex-source').textContent=label;
          $('codex-path').textContent=path;
          $('stop-generation').disabled=false;
          break;
        case 'proofing':
          $('stop-generation').disabled=false;
          markRunStep(2,'Rendering portrait and landscape frames for review…');
          break;
        case 'reviewing':
          reviewing=true;
          markRunStep(2,'Checking the draft against your brief…');
          break;
        case 'request-sent':
          if(!receivedTurn)markRunStep(1,'Request handed to the CLI. Waiting for Codex to start.');
          break;
        case 'turn-started':
          receivedTurn=true;
          if(reviewing){markRunStep(2,'Codex is reviewing the render and correcting the scene…');break;}
          markRunStep(1,references.length?'Codex is using the attached references to design the shot.':
            'Codex started the generation turn. Waiting for the drawing program.');
          break;
        case 'connection-warning':
          generationStatus('Codex reported a connection or provider issue. Waiting for the run to settle.');
          break;
        case 'turn-failed':
          generationStatus('The Codex turn failed. Waiting for the CLI to exit.',true);
          break;
        case 'turn-completed':
          $('stop-generation').disabled=true;
          markRunStep(2,'Codex returned its response.');
          break;
        case 'validating':
          $('stop-generation').disabled=true;
          markRunStep(2,'Checking the scene and both layouts…');
          break;
        case 'saving':
          markRunStep(2,'Saving the validated scene…');
          break;
      }
    };
    const result=await invoke('generate_shot',{project:saved.project,revision:saved.revision,progress});
    markRunStep(3,'Rendering the first frame…');
    await acceptProject(result.snapshot);
    $('generate-dialog').close();
    if(!$('status').classList.contains('error'))status('Shot generated and saved');
  }catch(message){
    if(!$('generate-dialog').open){error(message);return;}
    generationStatus(String(message),true);
    $('generate').textContent='Retry generation';
  }finally{
    clearInterval(timer);
    generating=false;
    $('generate').hidden=$('close-generate').hidden=$('script-fields').hidden=false;
    $('generation-progress').hidden=$('stop-generation').hidden=true;
  }
};
$('commission-panel').onclick=beginCommission;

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
$('portrait').onclick=()=>setAspect('9:16');
$('landscape').onclick=()=>setAspect('16:9');
$('start').onclick=()=>seek(0);
$('previous').onclick=()=>seek(frame-1);
$('next').onclick=()=>seek(frame+1);
$('seek').oninput=()=>seek(Number($('seek').value));
$('play').onclick=play;
$('save').onclick=save;
$('export').onclick=()=>{
  if(activeExport){void renderExport();return;}
  if(!draft||dirty||draft.activity==='brief')return;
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
$('propose').onclick=propose;
$('restore').onclick=async()=>{
  if(!mayReplace()||!$('revisions').value)return;
  try{
    draft=(await invoke('read_revision',{project:snapshot.project,revision:$('revisions').value})).scene;
    pause();
    clearProposal();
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
  if(entries.length)await openProject(entries.includes(recent)?recent:entries[0]);
  else {
    panel(true);
    $('toggle-layers').hidden=true;
    $('current-project').textContent='Projects';
    $('project-tools').hidden=false;
    $('revision-tools').hidden=true;
    status('');
    openScript();
  }
}catch(message){error(message);}
