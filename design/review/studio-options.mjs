const themes={
  light:'Recommended. A pale working surface, blue selection marks and a large dark viewing bay. Shot settings open on demand.',
  signal:'An instrument desk. A slim action rail and an always-visible beat strip give frequent timing checks a permanent home.',
  cut:'The brief and its cue sheet sit beside the composition. The shot reads in narration order, with settings grouped under review.',
};
const root=document.querySelector('#window');
const announce=document.querySelector('#theme-note');
const originalNarration='A transfer instruction and the bank settlement are different events.';
const cues=[['00:00','Send'],['00:01','Route'],['00:04','Post'],['00:06','Settle']];
const cueTimes=[0,.6,3.6,6.2];
let state='review',theme='light',aspect='portrait',cue=2,mediaSeconds=cueTimes[cue],narration='';
const media=(extension)=>`../../proofs/output/transfer-relay-${aspect}.${extension}`;

function menu(){
  return `<div class="window-bar">
    <div><strong class="document-name">${state==='review'?'Where does ₦500 go?':'Untitled shot'}</strong>
    <p class="studio-name">Visualizer Engine · ${state==='review'?'Review':'Brief'}</p></div>
    <div class="actions">
      <button type="button" data-action="new">New</button><button type="button" data-action="examples">Examples</button>
      ${state==='review'?'<button type="button" class="primary" data-action="delivery">Export…</button>':''}
    </div>
  </div>`;
}

function details(){
  return `<aside class="detail"><h3>Shot settings</h3>
    <dl><dt>Duration</dt><dd>8 s</dd><dt>Frame rate</dt><dd>30 fps</dd><dt>Environment</dt><dd>Relay</dd></dl>
    <p class="data-note">Customer balances update before banks settle.</p>
    <div class="graphic-tools"><button type="button" data-action="brief">View brief</button></div>
  </aside>`;
}

function startSheet(){
  return `<section class="start-sheet">
     <h2>Start with a brief</h2>
     <p>Enter the script moment or bring in a brief from Content Engine.</p>
     <label for="prototype-brief">Narration</label>
     <textarea id="prototype-brief" rows="4" placeholder="Paste the line this shot will illustrate."></textarea>
     <div class="entry-actions"><button type="button" class="primary" data-action="request">Review commission…</button>
       <button type="button" data-action="import-brief">Import brief…</button>
       <button type="button" data-action="import-scene">Import scene…</button></div>
  </section>`;
}

function preview(){
  return `<section class="review-stage">
    <div class="work-top"><strong>Composition</strong>
      <div class="actions"><button type="button" data-aspect="portrait" aria-pressed="${aspect==='portrait'}">9:16</button>
        <button type="button" data-aspect="landscape" aria-pressed="${aspect==='landscape'}">16:9</button>
        ${theme==='light'?'<button type="button" data-action="details">Settings</button>':''}</div></div>
    <div class="view"><video preload="auto" muted playsinline src="${media('mp4')}" poster="${media('png')}" aria-label="Interbank transfer preview"></video>
      ${theme==='signal'?'<span class="view-caption">TRANSFER RELAY</span>':''}</div>
    <div class="transport"><button type="button" data-action="play">Play</button><output>00:00.00 / 00:08.00</output></div>
    <div class="ruler" aria-label="Beat markers">${cues.map(([time,label],i)=>`<button type="button" data-cue="${i}" aria-pressed="${i===cue}">${time} · ${label}</button>`).join('')}</div>
  </section>`;
}

function sidebar(){
  if(theme==='signal') return `<nav class="rail" aria-label="Shot stages"><button type="button" data-action="brief" class="${state==='blank'?'selected':''}">Brief</button>
    <button type="button" data-action="review" class="${state==='review'?'selected':''}">Review</button><button type="button" data-action="delivery">Export</button></nav>`;
  if(theme==='cut'&&state==='review') return `<aside class="brief-sheet"><h2>Script and cues</h2>
    <p class="read-note">“${originalNarration}”</p>
    <div class="cue-list">
      <p><time>00:00</time><span>A payment instruction leaves Bank A.</span></p>
      <p><time>00:04</time><span>The sender and recipient see their balances change.</span></p>
      <p><time>00:06</time><span>The banks settle later.</span></p>
    </div>
    <div class="graphic-tools"><button type="button" data-action="brief">Edit brief</button><button type="button" data-action="details">Shot settings</button></div>
  </aside>`;
  if(theme==='cut')return '';
  return `<aside class="rail"><h3>Project</h3><button type="button" data-action="${state==='review'?'review':'new'}" class="selected">${state==='review'?'Interbank transfer':'Untitled shot'}</button>
    ${state==='review'?'<p>A payment instruction travels first. The banks settle later.</p><button type="button" data-action="brief">View brief</button>':''}</aside>`;
}

function render(){
  root.dataset.theme=theme;
  root.dataset.state=state;
  root.innerHTML=menu()+`<div class="workspace">${sidebar()}${state==='review'?preview()+((theme==='signal')?details():''):startSheet()}</div>`;
  announce.textContent=themes[theme];
  for(const control of document.querySelectorAll('[data-theme]')){
    if(control.tagName==='BUTTON')control.setAttribute('aria-pressed',control.dataset.theme===theme);
  }
  for(const control of document.querySelectorAll('button[data-state]'))control.setAttribute('aria-pressed',control.dataset.state===state);
  const video=root.querySelector('video');
  if(video){
    video.addEventListener('loadedmetadata',()=>{video.currentTime=mediaSeconds;},{once:true});
    video.addEventListener('timeupdate',()=>{
      mediaSeconds=video.currentTime;
      root.querySelector('output').value=`00:${mediaSeconds.toFixed(2).padStart(5,'0')} / 00:08.00`;
    });
    video.addEventListener('ended',()=>{root.querySelector('[data-action=play]').textContent='Play';});
  } else {
    const area=root.querySelector('textarea');
    area.value=narration;
    area.addEventListener('input',()=>{narration=area.value;});
  }
}

function showDialog(title,content){
  const dialog=document.createElement('dialog');
  dialog.innerHTML=`<h2>${title}</h2>${content}<form method="dialog"><button>Done</button></form>`;
  dialog.style.cssText='width:min(430px,90vw);padding:24px;border:1px solid #555;background:#f4f0e5;color:#222';
  document.body.append(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.showModal();
}

document.addEventListener('click',async event=>{
  const button=event.target.closest('button');
  if(!button)return;
  if(button.dataset.theme){theme=button.dataset.theme;render();return;}
  if(button.dataset.state){state=button.dataset.state;render();return;}
  if(!root.contains(button))return;
  if(button.dataset.aspect){aspect=button.dataset.aspect;render();return;}
  if(button.dataset.cue!==undefined){
    cue=Number(button.dataset.cue);
    const video=root.querySelector('video');
    video.currentTime=cueTimes[cue];
    for(const item of root.querySelectorAll('[data-cue]'))item.setAttribute('aria-pressed',item===button);
    return;
  }
  const action=button.dataset.action;
  if(action==='new'||action==='brief'||action==='review'){
    if(action==='new')narration='';
    if(action==='brief'&&state==='review')narration=originalNarration;
    state=action==='review'?'review':'blank';
    render();
  }
  if(action==='play'){
    const video=root.querySelector('video');
    if(video.paused){if(video.ended)video.currentTime=0;await video.play();button.textContent='Pause';}
    else {video.pause();button.textContent='Play';}
  }
  if(action==='details')showDialog('Shot settings','<p>8 seconds · 30 fps<br>Transfer Relay environment</p>');
  if(action==='examples')showDialog('Example projects','<p>Shuffle experiment<br>Interbank transfer<br>Recorded voice<br>Noise cancellation</p><p>Each example opens as its own editable copy.</p>');
  if(action==='delivery')showDialog('Export shot','<p>Choose an aspect, then an editorial format.</p><label>Format <select><option>ProRes 422 HQ</option><option>H.264 MP4</option></select></label>');
  if(action==='import-brief')showDialog('Import Content Engine brief','<p>In the app, choose a brief JSON file. The brief opens before any composition is added.</p>');
  if(action==='import-scene')showDialog('Import scene package','<p>In the app, choose a scene JSON file to attach it to the shot.</p>');
  if(action==='request')showDialog('Review commission','<p>The app shows the brief and directing notes before sending anything to the configured provider.</p>');
});

const icons=[
  ['Split Frame','A registration frame split into two interlocking shapes.','#f2c734','#201a10',ctx=>{
    polygon(ctx,[[6,7],[23,7],[23,12],[13,12],[13,19],[6,19]]);
    polygon(ctx,[[10,25],[10,20],[19,20],[19,14],[26,14],[26,25]]);
  }],
  ['Film Gate','A strip with the current frame punched through the middle.','#263640','#f8ecbd',ctx=>{
    polygon(ctx,[[7,6],[25,6],[25,9],[23,9],[23,12],[25,12],[25,20],[23,20],[23,23],[25,23],[25,26],[7,26],[7,23],[9,23],[9,20],[7,20],[7,12],[9,12],[9,9],[7,9]]);
    ctx.clearRect(12,11,8,10);
  }],
  ['Step Mark','A stepped motion cue stops on one held frame.','#a33a2f','#ffeac8',ctx=>{
    polygon(ctx,[[5,24],[5,19],[11,19],[11,15],[17,15],[17,11],[27,11],[27,16],[21,16],[21,20],[15,20],[15,24]]);
  }],
];
function polygon(ctx,points){
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for(const point of points.slice(1))ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}
const iconGrid=document.querySelector('#icon-grid');
for(const [name,description,background,ink,draw] of icons){
  const tile=document.createElement('article');
  tile.className='icon-option';
  tile.innerHTML=`<h3>${name}</h3><p>${description}</p><div class="samples"></div>`;
  for(const size of [96,32,16]){
    const canvas=document.createElement('canvas');
    canvas.width=size;canvas.height=size;
    const context=canvas.getContext('2d');
    context.scale(size/32,size/32);
    context.fillStyle=ink;
    draw(context);
    context.globalCompositeOperation='destination-over';
    context.fillStyle=background;
    context.beginPath();
    context.roundRect(0,0,32,32,7);
    context.fill();
    const image=new Image(size,size);
    image.src=canvas.toDataURL('image/png');
    image.alt=`${name}, ${size} pixels`;
    if(size===16){const box=document.createElement('span');box.className='minimum';box.append(image);tile.querySelector('.samples').append(box);}
    else tile.querySelector('.samples').append(image);
  }
  iconGrid.append(tile);
}
render();
