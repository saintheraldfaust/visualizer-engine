import {layerValue,transformDefaults} from '../worker/layer-values.mjs';

const $ = id => document.getElementById(id);
const numeric={
  x:{factor:100,min:-200,max:200}, y:{factor:100,min:-200,max:200},
  scale:{factor:100,min:1,max:1000}, rotation:{factor:1,min:-360,max:360},
  opacity:{factor:100,min:0,max:100},
};
const closeTo=(a,b)=>Math.abs(a-b)<1e-7;
const compact=n=>String(Math.round(n*1000)/1000);
const scopes=['shared','portrait','landscape'];

export function createLayerEditor({getScene,getFrame,getRate,pause,seek,preview,changed,closeSettings}) {
  const inspector=$('layer-inspector'), list=$('layer-list'), picture=$('picture');
  const stage=$('stage'), outline=$('layer-outline');
  let parts=[], selected='', shownAt=-1;
  const isOpen=()=>!inspector.hidden;
  const scene=()=>getScene();
  const position=()=>Math.round(getFrame()/getRate()/scene().durationSeconds*1e8)/1e8;
  const orientation=()=>scene().aspect==='9:16'?'portrait':'landscape';
  const scope=()=>$('layer-scope').value==='current'?orientation():'shared';
  const edits=()=>scene()?.layerEdits;
  const current=()=>parts.find(part=>part.id===selected);
  const keyMode=()=>$('layer-mode').value==='key';
  const edit=()=>edits()?.[scope()]?.[selected];
  const getAdded=()=>edits()?.added?.find(layer=>'added/'+layer.id===selected);
  const keyIndex=item=>item?.keys?.findIndex(key=>closeTo(key.at,position()))??-1;

  function frameBox(){
    const rect=picture.getBoundingClientRect();
    const style=getComputedStyle(picture);
    const px=Number.parseFloat(style.paddingLeft)||0, py=Number.parseFloat(style.paddingTop)||0;
    const w=rect.width-px-(Number.parseFloat(style.paddingRight)||0);
    const h=rect.height-py-(Number.parseFloat(style.paddingBottom)||0);
    const ratio=scene().aspect==='9:16'?9/16:16/9;
    const width=Math.min(w,h*ratio), height=width/ratio;
    return {x:rect.left+px+(w-width)/2,y:rect.top+py+(h-height)/2,width,height};
  }

  function drawOutline(){
    const part=current();
    outline.hidden=true;
    if(!part||!isOpen()||shownAt!==getFrame()||!picture.hasAttribute('src'))return;
    const box=frameBox(), origin=stage.getBoundingClientRect();
    const [x,y,r,b]=part.bounds.map(value=>Math.max(0,Math.min(1,value)));
    if(x>=r||y>=b)return;
    outline.style.left=`${box.x-origin.left+x*box.width}px`;
    outline.style.top=`${box.y-origin.top+y*box.height}px`;
    outline.style.width=`${(r-x)*box.width}px`;
    outline.style.height=`${(b-y)*box.height}px`;
    outline.hidden=false;
  }

  function writeField(id,value){
    const field=$(id);
    if(document.activeElement!==field)field.value=value;
  }

  function refresh(){
    const part=current(), item=edit(), added=getAdded();
    $('layer-properties').hidden=!part;
    if(!part){drawOutline();return;}
    $('layer-name').textContent=part.name;
    $('layer-frame-only').hidden=!part.frameOnly;
    $('layer-parent').hidden=!part.parent;
    $('layer-text-field').hidden=part.text===undefined;
    $('layer-mode').disabled=part.frameOnly;
    $('layer-key-controls').hidden=!keyMode()||part.frameOnly;
    $('layer-time').hidden=!added;
    $('remove-layer').hidden=!added;
    list.value=selected;
    const value={...transformDefaults,...layerValue(edits()?.shared?.[selected],position()),
      ...layerValue(edits()?.[orientation()]?.[selected],position())};
    for(const [field,limits] of Object.entries(numeric)){
      writeField('layer-'+field,compact(value[field]*limits.factor));
    }
    writeField('layer-text',part.text??'');
    $('layer-hidden').checked=value.hidden;
    const color=value.color??part.color;
    $('layer-color').value=/^#[a-f\d]{6}$/i.test(color??'')?color:'#222222';
    const keys=item?.keys??[];
    $('previous-key').disabled=!keys.some(key=>key.at<position()-1e-7);
    $('next-key').disabled=!keys.some(key=>key.at>position()+1e-7);
    const atKey=keyIndex(item)>=0;
    $('set-key').textContent=atKey?'Remove keyframe':'Add keyframe';
    $('reset-layer').disabled=!item;
    $('layer-hint').textContent=keyMode()&&!part.frameOnly
      ?`Edits apply at ${(getFrame()/getRate()).toFixed(2)} s.`
      :'';
    if(added){
      writeField('layer-in',compact(added.start*scene().durationSeconds));
      writeField('layer-out',compact(added.end*scene().durationSeconds));
    }
    drawOutline();
  }

  function select(id){
    selected=id;
    if(current()?.frameOnly)$('layer-mode').value='whole';
    refresh();
  }

  function receive(next,frame){
    if(!isOpen()||!Array.isArray(next)||frame!==getFrame())return;
    const options=next.map(part=>{
      const depth=part.id.split('/').length-1;
      const name=part.text?part.text.slice(0,40):part.name;
      return new Option('\u00a0\u00a0'.repeat(depth)+name,part.id);
    });
    const previous=parts;
    parts=next;
    shownAt=frame;
    if(previous.length!==parts.length||previous.some((part,index)=>part.id!==parts[index].id)){
      list.replaceChildren(...options);
    }else{
      options.forEach((option,index)=>{if(list.options[index])list.options[index].text=option.text;});
    }
    if(!selected)selected=parts.find(part=>!part.parent&&part.id!=='background')?.id??parts[0]?.id??'';
    if(!current())list.selectedIndex=-1;
    refresh();
  }

  function open(){
    if(!scene()||scene().activity==='brief')return;
    closeSettings();
    pause();
    inspector.hidden=false;
    stage.dataset.pick='true';
    $('toggle-layers').setAttribute('aria-expanded','true');
    preview();
    list.focus();
  }

  function close(reset=false){
    inspector.hidden=true;
    outline.hidden=true;
    delete stage.dataset.pick;
    $('toggle-layers').setAttribute('aria-expanded','false');
    if(reset){
      parts=[];
      selected='';
      shownAt=-1;
      list.replaceChildren();
      $('layer-properties').hidden=true;
      $('layer-mode').value='whole';
      $('layer-scope').value='shared';
    }
  }

  function writable(){
    const state=scene().layerEdits??={};
    return (state[scope()]??={})[selected]??={};
  }

  function newKey(item,patch){
    const keys=item.keys??=[];
    const index=keyIndex(item);
    if(index>=0)Object.assign(keys[index],patch);
    else if(keys.length<90){
      keys.push({at:position(),...transformDefaults,...layerValue(item,position()),...patch});
      keys.sort((a,b)=>a.at-b.at);
    }else{
      $('layer-hint').textContent='This layer has 90 keyframes.';
      return false;
    }
    return true;
  }

  function update(patch){
    const part=current();
    if(!part)return;
    const item=writable();
    if(keyMode()&&!part.frameOnly){
      if(!newKey(item,patch))return;
    }else Object.assign(item,patch);
    pause();
    changed();
    refresh();
  }

  $('toggle-layers').onclick=()=>isOpen()?close():open();
  $('close-layers').onclick=()=>{close();$('toggle-layers').focus();};
  list.onchange=()=>select(list.value);
  $('layer-parent').onclick=()=>{if(current()?.parent)select(current().parent);};
  $('layer-scope').onchange=refresh;
  $('layer-mode').onchange=refresh;
  $('set-key').onclick=()=>{
    if(!current()||current().frameOnly)return;
    const item=writable();
    const index=keyIndex(item);
    if(index>=0)item.keys.splice(index,1);
    else if(!newKey(item,{}))return;
    changed();
    refresh();
  };
  for(const direction of ['previous','next']){
    $(direction+'-key').onclick=()=>{
      const keys=edit()?.keys??[];
      const key=direction==='previous'
        ?keys.findLast(key=>key.at<position()-1e-7)
        :keys.find(key=>key.at>position()+1e-7);
      if(key)seek(Math.round(key.at*getRate()*scene().durationSeconds));
    };
  }
  for(const [field,{factor,min,max}] of Object.entries(numeric)){
    const input=$('layer-'+field);
    input.onchange=()=>{
      if(input.value==='')return refresh();
      const value=Math.max(min,Math.min(max,Number(input.value)));
      input.value=String(value);
      update({[field]:value/factor});
    };
  }
  $('layer-text').oninput=event=>{
    const field=event.target;
    const text=field.value.replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/g,' ');
    if(text!==field.value)field.value=text;
    update({text});
  };
  $('layer-color').oninput=event=>update({color:event.target.value});
  $('layer-hidden').onchange=event=>update({hidden:event.target.checked});
  $('reset-layer').onclick=()=>{
    if(!edit())return;
    delete edits()[scope()][selected];
    changed();
    refresh();
  };
  $('add-layer').onclick=()=>{
    const state=scene().layerEdits??={};
    const added=state.added??=[];
    if(added.length>=64){$('layer-pick').textContent='This shot already has 64 added layers.';return;}
    const id=crypto.randomUUID();
    added.push({id,kind:$('layer-kind').value,scope:scope(),start:position(),end:1});
    selected='added/'+id;
    $('layer-mode').value='whole';
    changed();
  };
  for(const [side,field] of [['in','start'],['out','end']]){
    const input=$('layer-'+side);
    input.onchange=()=>{
      const layer=getAdded();
      if(!layer||input.value==='')return refresh();
      const value=Math.max(0,Math.min(1,Number(input.value)/scene().durationSeconds));
      if((field==='start'&&value>=layer.end)||(field==='end'&&value<=layer.start)){
        $('layer-hint').textContent='The out point must come after the in point.';
        input.value=compact(layer[field]*scene().durationSeconds);
        return;
      }
      layer[field]=value;
      if(position()<layer.start||position()>=layer.end)seek(Math.ceil(layer.start*scene().durationSeconds*getRate()));
      changed();
    };
  }
  $('remove-layer').onclick=()=>{
    const state=edits();
    if(!getAdded())return;
    state.added=state.added.filter(layer=>'added/'+layer.id!==selected);
    for(const scope of scopes)if(state[scope])delete state[scope][selected];
    selected='';
    changed();
  };
  stage.addEventListener('click',event=>{
    if(!isOpen()||shownAt!==getFrame())return;
    const box=frameBox();
    const x=(event.clientX-box.x)/box.width, y=(event.clientY-box.y)/box.height;
    if(x<0||x>1||y<0||y>1)return;
    const within=parts.filter(({bounds:[a,b,c,d]})=>x>=a&&x<=c&&y>=b&&y<=d);
    const area=({bounds:[a,b,c,d]})=>(c-a)*(d-b);
    within.sort((a,b)=>area(a)-area(b)||b.id.length-a.id.length);
    if(within.length)select(within[0].id);
  });
  picture.addEventListener('load',drawOutline);
  new ResizeObserver(drawOutline).observe(stage);
  return {isOpen,receive,close,drawOutline};
}
