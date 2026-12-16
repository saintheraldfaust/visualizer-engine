import {portraitsReady,isPortrait} from '../worker/presenters.mjs';
import {proofImage} from '../worker/study.mjs';
import studies from './player-studies.json';
import {invoke} from '@tauri-apps/api/core';
import {drawing,paintCanvas} from '../../proofs/src/drawing.mjs';
import {categories,colors,drawAsset} from '../worker/assets.mjs';

const $=id=>document.getElementById(id);
const dialog=$('asset-lab');
const kinds=['character','narrative'];
const labels=['Character','Narrative'];
const builtins=['arcade','workshop'].flatMap(environment=>studies.map(a=>({...a,environment})));
const key=a=>a.environment+'/'+a.kind;
const same=(a,b)=>key(a)===key(b)&&a.name===b.name;
const message=(s,bad=false)=>{$('lab-status').textContent=s;$('lab-status').classList.toggle('error',bad);};
const button=(text,click)=>{
  const el=document.createElement('button');
  el.type='button';el.textContent=text;el.onclick=click;
  return el;
};
function options(id,values,offset=0){
  $(id).replaceChildren(...values.map((label,i)=>new Option(label,i+offset)));
}
function startingCards(environment,kind){
  return structuredClone(builtins.filter(a=>a.environment===environment&&a.kind===kind));
}
function variants(base){
  return Array.from({length:isPortrait(base)?3:4},(_,i)=>{
    const a={...base};
    if(isPortrait(a)){
      a.motion=(a.motion+i+1)%3;
      a.name=categories.character[a.form+1]+' · '+['Still','Gentle','Lively'][a.motion];
    }else{
      a.color=(a.color+1+i)%6;
      a.detail=(a.detail+i+1)%(a.kind==='character'?4:3);
      a.weight=1+(a.weight+i)%4;
      a.motion=(i+1)%(a.kind==='character'?3:4);
      if(a.kind==='narrative')a.form=(a.form+i)%4;
      a.name=(a.shapes.length?base.name:categories[a.kind][a.form+1]).slice(0,39)+' '+(i+1);
    }
    return a;
  });
}

export function assetStudio({scene,pause,changed}){
  let saved=[...builtins],libraryError='',environment='arcade',kind='character',state,mode='browse';
  let newAssets=[],playing=true,busy=false,clock=0,frame=0;
  const defaults=JSON.parse(localStorage.getItem('asset-defaults')||'{}');
  const env=()=>$('shot-environment').value;
  const current=()=>state.cards[state.index];
  const cacheKey=()=>'asset-drafts-2/'+environment+'/'+kind;
  function persist(){
    state.prompt=$('lab-prompt').value;
    try{localStorage.setItem(cacheKey(),JSON.stringify(state));}
    catch{message('Draft storage is full. Resolve a design to keep it.',true);}
  }
  function remember(){
    const design=current();
    if(JSON.stringify(state.history[0])!==JSON.stringify(design))state.history.unshift(structuredClone(design));
    state.history.length=Math.min(state.history.length,30);
  }
  function branch(a){
    remember();
    state.cards[state.index]=structuredClone(a);
    refresh();
  }
  function assigned(a){
    const group=key(a);
    if(busy)return;
    if(mode==='shot'){
      const draft=scene();
      draft.assets=[...(draft.assets||[]).filter(b=>key(b)!==group),a];
      changed();
    }else if(mode==='new'){
      newAssets=[...newAssets.filter(b=>key(b)!==group),a];
    }else{
      defaults[group]=a.name;
      localStorage.setItem('asset-defaults',JSON.stringify(defaults));
    }
    menus();
    message(a.name+' selected for '+(mode==='browse'?'new shots.':'this shot.'));
    renderSaved();
  }
  function choose(type){
    if(busy)return;
    kind=type;
    state=JSON.parse(localStorage.getItem(cacheKey())||'null');
    if(!state){
      const old=kind==='character'&&JSON.parse(localStorage.getItem('asset-drafts-1/'+environment+'/character')||'null');
      const history=old?[...old.cards,...old.history].slice(0,30):[];
      state={index:0,cards:startingCards(environment,kind),history,prompt:old?.prompt??''};
    }
    $('lab-prompt').value=state.prompt;
    const typeStyle=kind==='narrative';
    $('lab-form-name').textContent=typeStyle?'Typeface':'Character';
    $('lab-weight-name').textContent=typeStyle?'Size':'Stroke';
    $('lab-detail-name').textContent=typeStyle?'Alignment':'Expression';
    options('lab-detail',typeStyle?['Center','Left','Right']:['Smile','Wink','Focused','Surprise']);
    options('lab-weight',typeStyle?['Small','Medium','Large','Extra large']:['Light','Regular','Bold','Heavy'],1);
    options('lab-motion',typeStyle?['Still','Typewriter','Rise','Word by word']:['Still','Gentle','Lively']);
    message(libraryError,!!libraryError);
    renderSaved();
    refresh();
  }
  function thumb(a){
    const c=document.createElement('canvas');c.width=300;c.height=180;
    preview(c,a,1,false);
    return c;
  }
  function preview(canvas,a,t,pair){
    const thumbnail=!pair&&a.kind==='narrative';
    const d=thumbnail?drawing(360,216):drawing(1000,600),graph=a.environment==='workshop';
    const subject=t%6<3?'#70d7ff':'#ff996c';
    d.rect(0,0,1000,600,graph?'#f5fbff':'#151515');
    if(graph)for(let i=0;i<1000;i+=40){
      d.path('M'+i+' 0V600','#d5e9f9',2);
      if(i<600)d.path('M0 '+i+'H1000','#d5e9f9',2);
    }
    const sample=$('lab-sample').value.trim()||'Hello!';
    if(thumbnail)drawAsset(d,a,18,22,324,172,1,subject,'LEVEL 01');
    else if(pair&&$('lab-pair').checked){
      const other=a.kind==='narrative'?'character':'narrative';
      const partner=selected().find(b=>b.environment===a.environment&&b.kind===other)??draftPartner(other);
      const character=a.kind==='character'?a:partner,style=a.kind==='narrative'?a:partner;
      drawAsset(d,style,100,38,800,162,t,subject,sample);
      drawAsset(d,character,310,character.form===7?220:202,380,380,t,subject);
    }else if(a.kind==='narrative')drawAsset(d,a,60,100,880,400,t,subject,sample);
    else drawAsset(d,a,255,a.form===7?110:55,490,490,t,subject);
    paintCanvas(canvas,d);
  }
  function draftPartner(other){
    const cached=JSON.parse(localStorage.getItem('asset-drafts-2/'+environment+'/'+other)||'null');
    return cached?.cards[cached.index]??startingCards(environment,other)[0];
  }
  function selected(){
    if(mode==='new')return newAssets;
    if(mode==='shot')return scene()?.assets||[];
    return saved.filter(a=>defaults[key(a)]===a.name);
  }
  function renderSaved(){
    $('lab-types').replaceChildren(...kinds.map(type=>{
      const el=button(categories[type][0],()=>choose(type));
      const count=document.createElement('span');
      count.textContent=saved.filter(a=>a.environment===environment&&a.kind===type).length;
      el.setAttribute('aria-pressed',type===kind);
      el.append(count);return el;
    }));
    const list=$('lab-saved');
    list.replaceChildren();
    for(const a of saved.filter(a=>a.environment===environment&&a.kind===kind)){
      const item=button('',()=>{
        if(busy)return;
        branch(a);
        message('Editing a copy. Give it a new name to resolve another version.');
      });
      const label=document.createElement('span');label.textContent=a.name;
      item.append(thumb(a),label);item.title='Refine '+a.name;
      const used=selected().some(b=>same(b,a));
      const use=button(used?'✓ Selected':mode==='browse'?'Use for new shots':'Use in this shot',()=>{
        if(used&&mode==='browse'){
          delete defaults[key(a)];
          localStorage.setItem('asset-defaults',JSON.stringify(defaults));renderSaved();
        }else assigned(a);
      });
      use.className='asset-use';
      use.disabled=used&&mode!=='browse';
      list.append(item,use);
    }
    if(!list.childElementCount)list.textContent='Resolve a design to keep it here.';
  }
  function refresh(){
    const a=current();
    if(kind==='narrative')seek(playing?.04:1);
    $('lab-title').textContent=a.name+' · '+categories[kind][0];
    $('lab-name').value=a.name;
    options('lab-form',[...categories[kind].slice(1),...(a.shapes.length?['Custom vector']:[])]);
    for(const field of ['form','color','weight','detail','motion'])$('lab-'+field).value=field==='form'&&a.shapes.length?categories[kind].length-1:a[field];
    const photo=isPortrait(a);
    $('lab-prompt').placeholder=photo?'Describe the motion or request a different arcade character.':kind==='narrative'?'Describe the lettering, color and reveal.':'Describe an arcade character or pose.';
    for(const id of ['color','weight','detail'])$('lab-'+id).closest('label').hidden=photo;
    $('lab-anchor').hidden=!photo;
    $('lab-anchor').textContent=a.form===7?'Anchored to the lower display edge.':'Floating head · position anywhere in the display.';
    $('lab-detail').disabled=!!a.shapes.length;
    $('lab-cards').replaceChildren(...state.cards.map((design,i)=>{
      const el=button(design.name||'Draft',()=>{if(!busy){state.index=i;refresh();message('');}});
      el.prepend(thumb(design));el.setAttribute('aria-pressed',i===state.index);
      return el;
    }));
    $('lab-history').replaceChildren(...state.history.map(old=>{
      const el=button(old.name||'Draft',()=>{if(!busy)branch(old);});el.prepend(thumb(old));return el;
    }));
    if(!state.history.length)$('lab-history').textContent='Your previous versions will appear here.';
    preview($('lab-preview'),a,clock,true);
    persist();
  }
  for(const field of ['form','color','weight','detail','motion']){
    $('lab-'+field).onchange=event=>{
      const value=+event.target.value;
      if(field==='form'&&value===categories[kind].length-1)return;
      const formChange=field==='form'?{shapes:[],name:categories[kind][value+1]}:{};
      branch({...current(),[field]:value,...formChange});
      message('');
    };
  }
  options('lab-color',colors);
  $('lab-name').oninput=()=>{
    current().name=$('lab-name').value;
    $('lab-title').textContent=(current().name||'Draft')+' · '+categories[kind][0];
    $('lab-cards').children[state.index].lastChild.textContent=current().name||'Draft';
    persist();
  };
  $('lab-pair').onchange=()=>preview($('lab-preview'),current(),clock,true);
  $('lab-prompt').oninput=persist;
  $('lab-sample').oninput=()=>preview($('lab-preview'),current(),clock,true);
  $('lab-env').onchange=()=>{environment=$('lab-env').value;choose(kind);};
  $('lab-studies').onclick=()=>{
    if(busy)return;
    state.history=[...state.cards,...state.history].slice(0,30);
    state.cards=startingCards(environment,kind);
    state.index=0;
    refresh();
    message('Your previous drafts are in Earlier designs.');
  };
  $('lab-more').onclick=()=>{
    const base=current();
    for(const card of state.cards.filter(a=>a!==base))state.history.unshift(card);
    remember();state.cards=variants(base);state.index=0;refresh();
    message('Your previous designs are below.');
  };
  function lock(value){
    busy=value;
    for(const el of dialog.querySelectorAll('input,select,textarea,#lab-more,#lab-save,#lab-done'))el.disabled=value;
    $('lab-ai').textContent=value?'Stop generation':'Generate with Codex';
    if(!value)$('lab-detail').disabled=!!current().shapes.length;
  }
  let cancelled=false;
  $('lab-ai').onclick=async()=>{
    if(busy){cancelled=true;await invoke('stop_generation').catch(err=>message(String(err),true));return;}
    const direction=$('lab-prompt').value.trim();
    if(!direction){$('lab-prompt').focus();message('Describe what you want to change.',true);return;}
    cancelled=false;lock(true);message('Codex is designing a new version…');
    try{
      const next=await invoke('design_asset',{base:{...current(),name:current().name.trim()||'Draft'},direction});
      if(cancelled)return message('Generation stopped.');
      branch(next);
      if(!$('lab-review').checked)return message('New draft ready.');
      message('Checking proportions, contrast and motion at player size…');
      try{
        const revised=await invoke('design_asset',{base:next,direction,proof:proofImage(next)});
        if(cancelled)return message('Review stopped. First draft kept.');
        if(JSON.stringify(next)!==JSON.stringify(revised))branch(revised);
        message('Review complete. Compare your drafts below.');
      }catch(err){message('First draft kept. Review stopped. '+String(err),true);}
    }catch(err){message(String(err),true);}
    finally{lock(false);}
  };
  $('lab-save').onclick=async()=>{
    const asset=structuredClone(current());
    asset.name=$('lab-name').value.trim();
    if(!asset.name){message('Give this design a name.',true);return;}
    $('lab-save').disabled=true;
    try{
      if(saved.some(b=>key(b)===key(asset)&&b.name.toLowerCase()===asset.name.toLowerCase()))throw 'Choose a new name to save this version.';
      await invoke('resolve_asset',{asset});
      saved.push(asset);renderSaved();menus();
      message(asset.name+' saved. Select it on the left to use it.');
    }catch(err){message(String(err),true);}
    finally{$('lab-save').disabled=false;}
  };
  function seek(t){
    clock=t;
    $('lab-seek').value=String(t);
    $('lab-time').textContent=t.toFixed(2)+' s';
    preview($('lab-preview'),current(),clock,true);
  }
  $('lab-seek').oninput=()=>{
    playing=false;
    $('lab-play').textContent='Play';
    seek(Number($('lab-seek').value));
  };
  $('lab-start').onclick=()=>seek(0);
  $('lab-play').onclick=()=>{playing=!playing;$('lab-play').textContent=playing?'Pause':'Play';};
  $('lab-done').onclick=()=>dialog.close();
  dialog.oncancel=e=>{if(busy)e.preventDefault();};
  dialog.onclose=()=>{cancelAnimationFrame(frame);persist();};
  function open(context,type='character'){
    pause();mode=context;
    environment=context==='new'?env():scene()?.environment==='workshop'?'workshop':'arcade';
    $('lab-env').value=environment;
    $('lab-env').hidden=context!=='browse';
    choose(type);dialog.showModal();
    let last=performance.now();
    function animate(now){
      if(now-last>40){
        if(playing){seek((clock+(now-last)/1000)%3.6);}
        last=now;
      }
      frame=requestAnimationFrame(animate);
    }
    frame=requestAnimationFrame(animate);
  }
  $('assets').onclick=()=>open('browse');
  function menu(context,environment,items){
    const container=$(context+'-designs');
    const relevant=items.filter(a=>a.environment===environment&&kinds.includes(a.kind));
    $(context+'-library').querySelector('summary').textContent='Library assets'+(relevant.length?' · '+relevant.length:'');
    container.replaceChildren();
    for(const [i,type] of kinds.entries()){
      const choices=saved.filter(a=>a.environment===environment&&a.kind===type);
      const active=relevant.find(a=>a.kind===type);
      if(active&&!choices.some(a=>same(a,active)))choices.push(active);
      if(!choices.length)continue;
      const label=document.createElement('label');label.textContent=labels[i];
      const select=document.createElement('select');
      select.append(new Option('Studio default',''),...choices.map(a=>new Option(a.name,a.name)));
      select.value=active?.name??'';
      select.onchange=()=>{
        const updated=items.filter(a=>a.environment!==environment||a.kind!==type);
        const picked=choices.find(a=>a.name===select.value);
        if(picked)updated.push(picked);
        if(context==='shot'){scene().assets=updated;pause();changed();}
        else newAssets=updated;
        menus();
      };
      label.append(select);container.append(label);
    }
    const action=button('Open asset playground…',()=>open(context));
    action.className='open-playground';container.append(action);
  }
  function menus(){
    const draft=scene();
    $('shot-library').hidden=draft?.activity!=='custom';
    if(draft?.activity==='custom')menu('shot',draft.environment,draft.assets||[]);
    menu('new',env(),newAssets);
  }
  let awaitingDefaults=false;
  Promise.all([portraitsReady,...['400 40px Pixelify','400 40px Anton','400 40px SpaceMono','700 40px Barlow'].map(f=>document.fonts.load(f))]).then(()=>{
    if(dialog.open){renderSaved();refresh();}
  });
  const ready=invoke('asset_library').then(items=>{
    saved=[...builtins,...items.filter(a=>kinds.includes(a.kind)&&!builtins.some(b=>same(a,b)))];
    if(awaitingDefaults)newAssets=saved.filter(a=>defaults[key(a)]===a.name);
    menus();
    if(dialog.open)renderSaved();
  }).catch(err=>{libraryError=String(err);});
  return {menus,prepare(source){
    awaitingDefaults=!source?.assets;
    newAssets=source?.assets?.filter(a=>kinds.includes(a.kind))??saved.filter(a=>defaults[key(a)]===a.name);
    menus();
  },async selection(brief){
    await ready;
    const assets=newAssets.filter(a=>a.environment===env());
    // An explicit library choice wins. Resolve a named speaker only when
    // the script unambiguously identifies one character in this player.
    if(!assets.some(a=>a.kind==='character')){
      const text=' '+brief.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ')+' ';
      const matches=saved.filter(a=>{
        if(a.kind!=='character'||a.environment!==env())return false;
        const name=a.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
        return name&&['character in','character','character called','character named','presenter','host','use','with','featuring'].some(prefix=>text.includes(' '+prefix+' '+name+' '));
      });
      if(matches.length===1)assets.push(matches[0]);
    }
    return assets;
  }};
}
