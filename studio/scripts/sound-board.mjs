// Build an offline audition page and a set of 24-bit mono PCM stems.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {patches,sampleRate,synth,track,families} from '../worker/sound.mjs';

function wav(samples){
  const bytes=new Uint8Array(44+3*samples.length+(samples.length%2));
  const view=new DataView(bytes.buffer);
  const put=(offset,text)=>bytes.set(new TextEncoder().encode(text),offset);
  put(0,'RIFF');put(8,'WAVEfmt ');put(36,'data');
  for(const [offset,value] of [[4,bytes.length-8],[16,16],[24,sampleRate],[28,3*sampleRate],[40,3*samples.length]])view.setUint32(offset,value,true);
  for(const [offset,value] of [[20,1],[22,1],[32,3],[34,24]])view.setUint16(offset,value,true);
  samples.forEach((s,i)=>{
    const n=Math.round(8388607*Math.max(-1,Math.min(1,s)));
    bytes[44+i*3]=n;bytes[45+i*3]=n>>8;bytes[46+i*3]=n>>16;
  });
  return bytes;
}
function board(){
  const el=id=>document.getElementById(id);
  let selected='bop',audio,voice,samples;
  function settings(){
    return {name:selected,pitch:+el('pitch').value,tail:+el('tail').value,gain:+el('gain').value};
  }
  const keys='ASDFGHJKLZXCVBNMQWERTYUIOP12';
  const colors=['#ffce21','#52deb5','#ff6188','#86b6ff'];
  function draw(){
    const p=settings();
    samples=synth(p);
    el('name').textContent=selected;
    el('length').textContent=Math.round(samples.length/48)+' ms';
    el('event').textContent=JSON.stringify({at:0,...p});
    for(const key of ['pitch','tail','gain'])el(key+'Value').textContent=p[key]+({pitch:' st',tail:'×',gain:''})[key];
    const ctx=el('wave').getContext('2d');
    ctx.clearRect(0,0,940,180);
    for(let i=0;i<235;i++){
      const x=Math.floor(i*samples.length/235),y=Math.floor((i+1)*samples.length/235);
      let peak=0;
      for(let n=x;n<y;n++)peak=Math.max(peak,Math.abs(samples[n]));
      ctx.fillStyle='#ffce21';
      ctx.fillRect(4*i,89-155*peak,3,2+310*peak);
    }
    for(const pad of el('pads').querySelectorAll('button'))pad.setAttribute('aria-pressed',pad.dataset.id===selected);
  }
  function play(){
    audio??=new AudioContext();
    audio.resume();voice?.stop();voice=audio.createBufferSource();
    voice.buffer=audio.createBuffer(1,samples.length,sampleRate);
    voice.buffer.copyToChannel(samples,0);
    voice.connect(audio.destination);voice.start();
  }
  Object.values(families).flat().forEach((name,i)=>{
    if(i%4===0){
      const label=document.createElement('b');
      label.textContent=Object.keys(families)[i/4];
      el('pads').append(label);
    }
    const pad=document.createElement('button');
    pad.innerHTML='<small>'+keys[i]+'</small>'+name;
    pad.dataset.id=name;pad.style.background=colors[Math.floor(i/4)%4];
    pad.onclick=()=>{selected=name;draw();play();};
    el('pads').append(pad);
  });
  document.onkeydown=e=>{
    if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    const n=keys.indexOf(e.key.toUpperCase());
    if(n>=0)el('pads').querySelectorAll('button')[n]?.click();
  };
  for(const slider of document.querySelectorAll('input')){
    slider.oninput=draw;slider.onchange=play;
  }
  el('play').onclick=play;
  el('reset').onclick=()=>{for(const s of document.querySelectorAll('input'))s.value=s.defaultValue;draw();};
  el('save').onclick=()=>{
    const link=document.createElement('a');
    link.download=selected+'.wav';
    link.href=URL.createObjectURL(new Blob([wav(samples)],{type:'audio/wav'}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
  };
  draw();
}
const out=new URL('../evidence/sounds/',import.meta.url);
await mkdir(new URL('wav/',out),{recursive:true});
for(const name of Object.keys(patches))await writeFile(new URL('wav/'+name+'.wav',out),wav(synth({name})));
const effects=Object.values(families).flat().map((name,i)=>({at:i*1.1+Math.floor(i/4)*.4,name}));
await writeFile(new URL('audition.wav',out),wav(track({effects},0,36)));
const engine=await readFile(new URL('../worker/sound.mjs',import.meta.url),'utf8');
await writeFile(new URL('index.html',out),`<!doctype html>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>H.F. / Pocket sounds</title>
<style>
*{box-sizing:border-box}body{background:#ffda00;background-image:linear-gradient(#deaa2744 1px,transparent 1px),linear-gradient(90deg,#deaa2744 1px,transparent 1px);background-size:42px 42px;color:#191326;font:16px system-ui;margin:0;padding:4vh 4vw}
main{margin:auto;max-width:800px;background:#652abe;border:5px solid;border-radius:28px;padding:clamp(12px,3vw,28px);box-shadow:9px 11px #191326}
header,nav,label{display:flex;justify-content:space-between;gap:10px;align-items:center}
header{color:white;font:bold 16px monospace;letter-spacing:1px;margin-bottom:18px}
section{background:#161622;border:4px solid #191326;border-radius:14px;padding:18px;color:#fff6dd}h1{font:bold 38px system-ui;margin:0;text-transform:capitalize}canvas{display:block;width:100%}
#pads{display:grid;grid-template-columns:1.1fr repeat(4,1fr);align-items:center;gap:13px;margin:22px 0}
button{background:#fff4d9;border:3px solid #191326;color:#191326;border-radius:12px;font:bold 17px system-ui;padding:12px;box-shadow:0 5px #191326;cursor:pointer;text-transform:capitalize}
#pads b{color:white;font-size:14px}small{float:left;font:12px monospace}button:active,[aria-pressed=true]{transform:translateY(4px);box-shadow:inset 0 0 0 3px #fff4d9}
aside{background:#fff4d9;padding:18px;border-radius:15px;border:3px solid}
label{font:bold 15px monospace;margin:8px 0}input{accent-color:#652abe;width:63%}output{min-width:72px;text-align:right}
nav{margin:16px 0}#save{background:#ffce21}#play{background:#ff6188}code{display:block;font-size:12px;overflow-wrap:anywhere}
@media(max-width:600px){#pads b{grid-column:1/-1;font-size:12px;margin-top:6px}#pads{grid-template-columns:repeat(4,1fr);gap:7px}button{font-size:12px;padding:10px 2px}small{display:none}header{font-size:12px}input{width:42%}}
</style>
<main><header>H.F. / POCKET SOUNDS <span>01 — ARCADE</span></header>
<section><nav><h1 id="name"></h1><strong id="length"></strong></nav><canvas id="wave" width="940" height="180"></canvas></section>
<div id="pads"></div><aside>
${[['Pitch','-12','12','1','0'],['Tail','.25','2','.05','1'],['Gain','0','1','.05','1']].map(([title,min,max,step,value])=>`<label>${title}<input id="${title.toLowerCase()}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"><output id="${title.toLowerCase()}Value"></output></label>`).join('')}
<nav><button id="play">▶ Replay</button><button id="reset">Reset</button><button id="save">Save WAV</button></nav>
<code id="event"></code></aside></main>
<script type="module">${engine}\n${wav.toString()}\n(${board.toString()})();</script>`);
