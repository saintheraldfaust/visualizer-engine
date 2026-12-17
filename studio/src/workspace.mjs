const $=id=>document.getElementById(id);
const paths={
  assets:'M3 3h7v7H3z M14 6.5l3.5-4 4 4-4 4z M3 21l4-7 4 7z M21 17.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0z',
  'new-toggle':'M12 4v16M4 12h16',
  'toggle-layers':'M2 8l10-5 10 5-10 5z M2 12l10 5 10-5 M2 16l10 5 10-5',
  files:'M2 6q0-2 2-2h6l2 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z',
  source:'M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  'show-examples':'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  focus:'M2 4h20v16H2z M8 4v16m8-16v16',
  filter:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
  collapse:'M4 6h9M4 12h6M4 18h9M15 9l3-3 3 3M15 15l3 3 3-3',
  move:'M4 3l17 8-8 2-3 8z',
  hand:'M7 12V6a1.5 1.5 0 0 1 3 0v5-7.5a1.5 1.5 0 0 1 3 0V11 5a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7q0 7-6 7-4 0-6-3l-4-7q0-3 3-1l1 2',
  rectangle:'M4 4h16v16H4z',ellipse:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  text:'M4 7V4h16v3 M12 4v16m-4 0h8',line:'M4 20L20 4',
  undo:'M8 4L3 9l5 5 M3 9h12a5 5 0 0 1 0 10H9',
  redo:'M16 4l5 5-5 5 M21 9H9a5 5 0 0 0 0 10h6',
  left:'M4 3v18M8 8h12M8 16h7',middle:'M12 3v18M3 8h18M7 16h10',right:'M20 3v18M4 8h12M9 16h7',
  group:'M8 3L6 21M18 3l-2 18M3 8h18M3 16h18',
  eye:'M2 12Q12-2 22 12Q12 26 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  off:'M2 2l20 20 M4 9l-2 3q6 8 14 6 M9 6q7-2 13 6l-3 3',
  arrow:'M9 6l6 6-6 6',
  start:'M6 5v14M18 6l-9 6 9 6z',previous:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',
};
export function icon(key){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('viewBox','0 0 24 24');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',paths[key]);
  svg.append(path);
  return svg;
}
export function panel(files){
  $('file-panel').hidden=!files;
  $('layers-panel').hidden=files;
  $('toggle-layers').setAttribute('aria-pressed',!files);
  $('files').setAttribute('aria-pressed',files);
}
export function workspace(editor){
  for(const id of Object.keys(paths)){
    if(!$(id))continue;
    if(['previous','next','start'].includes(id))$(id).textContent='';
    $(id).prepend(icon(id));
    if($(id).title)$(id).setAttribute('aria-label',$(id).title);
  }
  $('files').onclick=()=>{document.body.classList.remove('minimal');panel(true);};
  $('toggle-layers').onclick=()=>{document.body.classList.remove('minimal');panel(false);};
  $('focus').onclick=()=>document.body.classList.toggle('minimal');
  const picture=$('picture'), stage=$('stage'),zoom=$('zoom');
  let dx=0,dy=0,pan;
  function transform(){
    picture.style.transform='translate('+dx+'px,'+dy+'px) scale('+zoom.value+')';
    editor.drawOutline();
  }
  zoom.onchange=()=>{dx=dy=0;transform();};
  stage.addEventListener('wheel',e=>{
    if(stage.dataset.empty==='true'||stage.dataset.phone==='true')return;
    e.preventDefault();
    if(e.ctrlKey||e.metaKey){
      zoom.selectedIndex=Math.max(0,Math.min(zoom.length-1,zoom.selectedIndex-Math.sign(e.deltaY)));
    }else{
      dx-=e.deltaX;
      dy-=e.deltaY;
    }
    transform();
  },{passive:false});
  $('fit').onclick=()=>{zoom.value='1';zoom.onchange();};
  for(const button of document.querySelectorAll('[data-tool]')){
    const kind=button.dataset.tool;
    button.setAttribute('aria-label',button.title);
    button.append(icon(kind));
    button.onclick=()=>{
      const hand=kind==='hand';
      stage.dataset.hand=String(hand);
      for(const tool of document.querySelectorAll('[data-tool]'))tool.setAttribute('aria-pressed',tool.dataset.tool===(hand?'hand':'move'));
      if(!hand&&kind!=='move')editor.add(kind);
    };
  }
  stage.addEventListener('pointerdown',e=>{
    if(stage.dataset.hand!=='true'||stage.dataset.empty==='true')return;
    pan={x:e.clientX-dx,y:e.clientY-dy};
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove',e=>{
    if(!pan)return;
    dx=e.clientX-pan.x;dy=e.clientY-pan.y;transform();
  });
  stage.addEventListener('lostpointercapture',()=>pan=null);
}
