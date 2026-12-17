import {families,sampleRate,synth} from '../worker/sound.mjs';

export function soundLibrary({program,position,pause,jump,changed,context}){
  const el=id=>document.getElementById('sound-'+id);
  const dialog=el('library'),list=el('list');
  let name='bop',voice;
  const controls={};
  const settings=()=>({name,...Object.fromEntries(Object.entries(controls).map(([id,input])=>[id,input.valueAsNumber]))});
  const events=()=>program().effects??[];
  const selected=()=>events()[list.value];
  function audition(){
    voice?.stop();
    const audio=context(),samples=synth(settings());
    void audio.resume();
    voice=audio.createBufferSource();
    voice.buffer=audio.createBuffer(1,samples.length,sampleRate);
    voice.buffer.copyToChannel(samples,0);
    voice.connect(audio.destination);
    voice.start();
  }
  function highlight(){
    for(const pad of el('bank').querySelectorAll('button'))pad.setAttribute('aria-pressed',pad.textContent===name);
    el('hear').textContent='Play '+name;
  }
  for(const [family,names] of Object.entries(families)){
    const title=document.createElement('strong');
    title.textContent=family;
    el('bank').append(title);
    for(const preset of names){
      const button=document.createElement('button');
      button.textContent=preset;
      button.onclick=()=>{name=preset;highlight();audition();};
      el('bank').append(button);
    }
  }
  for(const [id,min,max,step,initial] of [['pitch',-12,12,1,0],['tail',.25,2,.05,1],['gain',0,1,.01,.5]]){
    const input=document.createElement('input'),output=document.createElement('output'),label=document.createElement('label');
    Object.assign(input,{type:'range',min,max,step,defaultValue:initial,value:initial});
    input.setAttribute('aria-label',id);
    input.oninput=()=>{output.value=input.value+({pitch:' st',tail:'×',gain:''})[id];};
    input.onchange=audition;
    controls[id]=input;
    label.append(id,input,output);el('controls').append(label);
  }
  function load(event){
    name=event.name;
    for(const [key,input] of Object.entries(controls)){
      input.value=event[key]??(key==='gain'?1:input.defaultValue);
      input.oninput();
    }
    highlight();
  }
  function refresh(index){
    el('position').textContent='Playhead '+position().toFixed(3)+' s';
    list.replaceChildren(new Option('Choose an event…',''));
    events().forEach((event,i)=>list.add(new Option(event.at.toFixed(3)+' s · '+event.name,String(i))));
    list.value=index==null?'':String(index);
    el('delete').disabled=el('update').disabled=el('go').disabled=!selected();
    el('add').disabled=events().length>=512;
  }
  function commit(items,pick){
    program().effects=items.sort((a,b)=>a.at-b.at);
    changed();
    refresh(pick?items.indexOf(pick):null);
  }
  el('open').onclick=()=>{
    pause();refresh();load({name:'bop',gain:.5});dialog.showModal();
  };
  el('reset').onclick=()=>load({name,gain:.5});
  el('hear').onclick=audition;
  el('add').onclick=()=>{
    const item={at:position(),...settings()};
    commit([...events(),item],item);
  };
  list.onchange=()=>{
    if(selected()){load(selected());audition();}
    el('delete').disabled=el('update').disabled=el('go').disabled=!selected();
  };
  el('update').onclick=()=>{
    const item={at:selected().at,...settings()};
    commit(events().map(e=>e===selected()?item:e),item);
  };
  el('delete').onclick=()=>commit(events().filter(e=>e!==selected()));
  el('go').onclick=()=>{const at=selected().at;dialog.close();jump(at);};
  el('close').onclick=()=>dialog.close();
  dialog.onclose=()=>{voice?.stop();voice=null;};
}
