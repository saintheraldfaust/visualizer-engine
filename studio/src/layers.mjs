import {icon,panel} from './workspace.mjs';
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

export function createLayerEditor({getScene,getFrame,getRate,pause,seek,changed}) {
  const inspector=$('layer-inspector'), list=$('layer-list'), picture=$('picture');
  const stage=$('stage'), outline=$('layer-outline');
  let parts=[], selected='', shownAt=-1, drag;
  const isOpen=()=>scene()&&scene().activity!=='brief';
  const collapsed=new Set();
  let settings=true;
  function tab(shot){
    const program=scene()?.program;
    const hasHair=program&&[...program.portrait,...program.landscape].some(m=>m.kind==='sketch'&&m.text?.includes('commuter'));
    $('hair-field').hidden=!hasHair;
    if(hasHair)$('hair').value=program.hair??'twists';
    settings=shot||(!current()&&!hasHair);
    inspector.hidden=settings;
    $('inspector').hidden=!isOpen()||!settings;
    $('design').disabled=!current()&&!hasHair;
    $('design').setAttribute('aria-pressed',!settings);
    $('toggle-settings').setAttribute('aria-pressed',settings);
    drawOutline();
  }
  $('hair').onchange=()=>{
    pause();
    scene().program.hair=$('hair').value;
    changed();
  };
  $('design').onclick=()=>tab(false);
  $('toggle-settings').onclick=()=>tab(true);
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
  const effective=(id=selected)=>({...transformDefaults,...layerValue(edits()?.shared?.[id],position()),
    ...layerValue(edits()?.[orientation()]?.[id],position())});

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
    if(!part||settings||!isOpen()||shownAt!==getFrame()||!picture.hasAttribute('src'))return;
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
    if(!part){$('keys').replaceChildren();drawOutline();return;}
    $('layer-name').textContent=part.name;
    $('layer-frame-only').hidden=!part.frameOnly;
    $('layer-parent').hidden=!part.parent;
    $('layer-text-field').hidden=part.text===undefined;
    $('layer-mode').disabled=part.frameOnly;
    $('layer-key-controls').hidden=!keyMode()||part.frameOnly;
    $('layer-time').hidden=!added;
    $('remove-layer').hidden=!added;

    const value=effective();
    for(const [field,limits] of Object.entries(numeric)){
      writeField('layer-'+field,compact(value[field]*limits.factor));
    }
    writeField('layer-text',part.text??'');
    $('layer-hidden').checked=value.hidden;
    const color=value.color??part.color;
    $('layer-color').value=/^#[a-f\d]{6}$/i.test(color??'')?color:'#222222';
    writeField('hex',$('layer-color').value.slice(1).toUpperCase());
    const keys=item?.keys??[];
    $('keys').replaceChildren(...keys.map(key=>{
      const button=document.createElement('button');
      button.style.left=key.at*100+'%';
      button.title='Keyframe at '+compact(key.at*scene().durationSeconds)+' s';
      button.onclick=()=>seek(Math.round(key.at*getRate()*scene().durationSeconds));
      return button;
    }));
    $('previous-key').disabled=!keys.some(key=>key.at<position()-1e-7);
    $('next-key').disabled=!keys.some(key=>key.at>position()+1e-7);
    const atKey=keyIndex(item)>=0;
    $('set-key').textContent=atKey?'Remove keyframe':'Add keyframe';
    $('reset-layer').disabled=!item;
    $('layer-hint').textContent=keyMode()&&!part.frameOnly
      ?`Edits apply at ${(getFrame()/getRate()).toFixed(2)} s.`
      :keys.length?'Keyframes can override the whole-layer settings.':'';
    if(added){
      writeField('layer-in',compact(added.start*scene().durationSeconds));
      writeField('layer-out',compact(added.end*scene().durationSeconds));
    }
    drawOutline();
  }

  function tree(){
    const filter=$('search').value.trim().toLowerCase();
    const children=new Map(),rows=[];
    const ordered=[...parts].reverse();
    for(const part of ordered){
      const parent=part.parent||'';
      if(!children.has(parent))children.set(parent,[]);
      children.get(parent).push(part);
    }
    function row(part,depth){
      const group=children.has(part.id);
      const name=part.text||part.name;
      if(!filter||(part.name+' '+name).toLowerCase().includes(filter)){
        const node=document.createElement('div');
        node.className='layer-row';
        node.style.paddingLeft=(filter?0:depth*12)+'px';
        node.dataset.selected=String(part.id===selected);
        const fold=document.createElement('button');
        fold.className='fold';
        if(group&&!filter){
          fold.append(icon('arrow'));
          fold.setAttribute('aria-expanded',!collapsed.has(part.id));
          fold.title='Toggle '+part.name;
          fold.onclick=()=>{
            if(collapsed.has(part.id))collapsed.delete(part.id);else collapsed.add(part.id);
            tree();
          };
        }else fold.disabled=true;
        const pick=document.createElement('button');
        pick.title=part.name+(part.text?' · '+part.text:'');
        pick.dataset.id=part.id;
        const label=document.createElement('span');
        label.textContent=name;
        pick.append(icon(group?'group':part.text!==undefined?'text':/circle|ellipse/i.test(part.name)?'ellipse':/line|path/i.test(part.name)?'line':'rectangle'),label);
        pick.onclick=()=>select(part.id);
        const eye=document.createElement('button');
        const hidden=effective(part.id).hidden;
        eye.className='eye';
        node.dataset.hidden=String(hidden);
        eye.title=(hidden?'Show ':'Hide ')+name;
        eye.append(icon(hidden?'off':'eye'));
        eye.onclick=()=>{select(part.id);update({hidden:!hidden});};
        node.append(fold,pick,eye);
        rows.push(node);
      }
      if(filter||!collapsed.has(part.id))for(const child of children.get(part.id)??[])row(child,depth+1);
    }
    for(const part of children.get('')??[])row(part,0);
    const focus=list.contains(document.activeElement)?document.activeElement.dataset.id:null;
    list.replaceChildren(...rows);
    if(focus)rows.find(row=>row.children[1].dataset.id===focus)?.children[1].focus({preventScroll:true});
    $('layer-pick').textContent=rows.length?'':filter?'No matching layers':'No layers at this frame';
  }
  $('collapse').onclick=()=>{
    if(collapsed.size)collapsed.clear();
    else for(const part of parts)if(part.parent)collapsed.add(part.parent);
    tree();
  };
  $('filter').onclick=()=>{
    const input=$('search');
    input.hidden=!input.hidden;
    input.value='';
    if(!input.hidden)input.focus();
    tree();
  };
  $('search').oninput=tree;

  function select(id){
    if(id!==selected)$('layer-mode').value='whole';
    selected=id;
    if(id){
      panel(false);
      for(let parent=current()?.parent;parent;parent=parts.find(p=>p.id===parent)?.parent)collapsed.delete(parent);
    }
    tree();
    list.querySelector('[data-selected=true]')?.scrollIntoView({block:'nearest'});
    tab(!id);
    refresh();
    inspector.scrollTop=0;
  }
  function pending(){
    shownAt=-1;
    list.inert=inspector.inert=true;
    $('tools').classList.add('pending');
    outline.hidden=true;
  }
  function receive(next,frame){
    if(!isOpen()||frame!==getFrame())return;
    parts=next??[];
    shownAt=frame;
    list.inert=inspector.inert=false;
    $('tools').classList.remove('pending');
    if(!current())selected='';
    if(current()&&current().frameOnly)$('layer-mode').value='whole';
    tree();
    tab(settings);
    refresh();
  }
  function close(){
    parts=[];
    selected='';
    settings=true;
    collapsed.clear();
    $('search').value='';
    $('search').hidden=true;
    $('layer-mode').value='whole';
    $('layer-scope').value='shared';
    $('keys').replaceChildren();
    list.replaceChildren();
    drag=undefined;
    pending();
    tab(true);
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
    if(!part||shownAt!==getFrame())return;
    const item=writable();
    if(keyMode()&&!part.frameOnly){
      if(!newKey(item,patch))return;
    }else Object.assign(item,patch);
    pause();
    changed(true,drag?.recorded);
    if(drag)drag.recorded=true;
    refresh();
  }

  $('hex').onchange=()=>{
    const value=$('hex').value.replace(/^#/,'');
    if(/^[a-f0-9]{6}$/i.test(value))update({color:'#'+value});
    else $('hex').value=$('layer-color').value.slice(1);
  };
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
  function add(kind){
    if(!isOpen()||shownAt!==getFrame())return;
    panel(false);
    settings=false;
    $('search').value='';
    const state=scene().layerEdits??={};
    const added=state.added??=[];
    if(added.length>=64){$('layer-pick').textContent='This shot already has 64 added layers.';return;}
    const id=Array.from(crypto.getRandomValues(new Uint32Array(4)),value=>value.toString(16).padStart(8,'0')).join('');
    added.push({id,kind,scope:scope(),start:position(),end:1});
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
  stage.addEventListener('pointerdown',event=>{
    if(!isOpen()||stage.dataset.hand==='true'||shownAt!==getFrame()||event.button!==0)return;
    document.activeElement.blur();
    const box=frameBox();
    if(event.target.parentNode===outline&&current()){
      const rect=outline.getBoundingClientRect();
      drag={pointer:event.pointerId,left:event.clientX,top:event.clientY,
        centerX:rect.left+rect.width/2,centerY:rect.top+rect.height/2,scale:effective().scale};
      stage.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }
    const x=(event.clientX-box.x)/box.width, y=(event.clientY-box.y)/box.height;
    if(x<0||x>1||y<0||y>1)return select('');
    const contains=({bounds:[a,b,c,d]})=>x>=a&&x<=c&&y>=b&&y<=d;
    const within=parts.filter(part=>part.drawn!==false&&contains(part));
    if(!within.length)return select('');
    const leaves=within.filter(p=>!within.some(child=>child.parent===p.id));
    let hit=leaves.at(-1);
    if(!event.metaKey&&!event.ctrlKey&&current()&&!settings&&within.includes(current())){
      for(let parent=hit.parent;parent;parent=parts.find(p=>p.id===parent)?.parent){
        if(parent===selected){hit=current();break;}
      }
    }
    $('search').value='';
    select(hit.id);
    if(event.detail===2&&hit.text!==undefined)$('layer-text').select();
    const {x:offsetX,y:offsetY}=effective();
    drag={pointer:event.pointerId,left:event.clientX,top:event.clientY,width:box.width,height:box.height,
      offsetX,offsetY,moved:false};
    stage.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  stage.addEventListener('pointermove',event=>{
    if(drag?.pointer!==event.pointerId)return;
    const dx=event.clientX-drag.left, dy=event.clientY-drag.top;
    if(!drag.moved&&Math.hypot(dx,dy)<4)return;
    drag.moved=true;
    stage.dataset.drag='true';
    const clamp=value=>Math.max(-2,Math.min(2,value));
    if(drag.scale){
      const initial=Math.hypot(drag.left-drag.centerX,drag.top-drag.centerY)||1;
      const distance=Math.hypot(event.clientX-drag.centerX,event.clientY-drag.centerY);
      update({scale:Math.min(10,Math.max(.01,drag.scale*distance/initial))});
      return;
    }
    const delta=localDelta(dx,dy,drag);
    update({x:clamp(drag.offsetX+delta.x),y:clamp(drag.offsetY+delta.y)});
  });
  stage.addEventListener('lostpointercapture',()=>{
    drag=undefined;
    delete stage.dataset.drag;
  });
  picture.addEventListener('load',drawOutline);
  new ResizeObserver(drawOutline).observe(stage);
  stage.ondblclick=()=>{if(!settings&&current()?.text!==undefined)$('layer-text').select();};
  function localDelta(x,y,box){
    for(let parent=current()?.parent;parent;parent=parts.find(p=>p.id===parent)?.parent){
      const {rotation,scale}=effective(parent);
      const a=-rotation*Math.PI/180;
      [x,y]=[(x*Math.cos(a)-y*Math.sin(a))/scale,(x*Math.sin(a)+y*Math.cos(a))/scale];
    }
    return {x:x/box.width,y:y/box.height};
  }
  for(const [index,label] of ['left','horizontal center','right','top','vertical center','bottom'].entries()){
    const button=document.createElement('button');
    button.title='Align '+label+' to frame';
    button.setAttribute('aria-label',button.title);
    button.append(icon(['left','middle','right'][index%3]));
    button.onclick=()=>{
      if(!current()||shownAt!==getFrame())return;
      const [x,y,r,b]=current().bounds;
      const offset=[-x,(1-x-r)/2,1-r,-y,(1-y-b)/2,1-b][index];
      const box=frameBox();
      translate(index<3?offset*box.width:0,index>=3?offset*box.height:0,box);
    };
    $('alignment').append(button);
  }
  function translate(dx,dy,box){
    const delta=localDelta(dx,dy,box);
    const value=effective();
    const clamp=n=>Math.max(-2,Math.min(2,n));
    update({x:clamp(value.x+delta.x),y:clamp(value.y+delta.y)});
  }
  function nudge(dx,dy){
    if(settings||!current()||shownAt!==getFrame())return false;
    const side=scene().resolution||1080;
    translate(dx,dy,orientation()==='portrait'?{width:side,height:side*16/9}:{width:side*16/9,height:side});
    return true;
  }
  function remove(){
    if(!settings&&current()&&shownAt===getFrame()&&getAdded())$('remove-layer').click();
  }
  return {isOpen,receive,close,drawOutline,add,select,pending,nudge,remove};
}
