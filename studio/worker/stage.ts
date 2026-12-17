import {edgeContacts,copyReview} from './proof.mjs';
import {simulationReady} from './simulation';
import {propsReady} from './props.mjs';
import {portraitsReady} from './presenters.mjs';
import {artworkFor} from './artwork.mjs';
import {evaluate, studies} from '../../proofs/src/scene.mjs';
import {evaluateProgram} from './program';
import type {FrameRequest} from './contract';
import {labelFont,paintCanvas} from '../../proofs/src/drawing.mjs';
import {comparisonDuration, evaluateComparison} from './shuffle-comparison.mjs';
import {acousticDuration, evaluateAcousticTerminal} from './acoustic-terminal.mjs';
import {renderLayers} from './layer-render.mjs';

const canvas = document.querySelector('canvas');
window.prepareStage = Promise.all([simulationReady,portraitsReady,propsReady,
  document.fonts.load('400 40px Anton','₦A'),
  document.fonts.load('700 40px Barlow','A₦声音振动'),
  document.fonts.load('400 40px SpaceMono','A'),
  document.fonts.load('400 40px Pixelify','MSG'),
]);
window.renderStudioFrame = ({scene, width, height, frame, fps, preview, alpha, inspect, proof}: FrameRequest) => {
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const durationByActivity = {
    custom:8, 'shuffle-comparison':comparisonDuration, 'anc-explainer':acousticDuration,
  };
  const sourceDuration = durationByActivity[scene.activity] ?? studies[scene.activity].duration;
  const sourceTime = frame * fps.denominator / fps.numerator * sourceDuration / scene.durationSeconds;
  // A 1 µs quantization avoids relinking presentation time to a display clock.
  const config = {
    study: scene.activity, alpha, text:scene.lastWord, family: scene.environment, seed: scene.seed, heading: scene.heading,
    revision: scene.activity==='bank' && scene.environment!=='transfer-relay'?2:undefined,
    variant: scene.environment === 'systems-light' ? 'light' : 'dark', mismatch: scene.mismatch ?? 135,
    frame: Math.round(sourceTime * 1e6), numerator: 1e6, denominator: 1, width, height,
  };
  const render = {
    'shuffle-comparison':()=>evaluateComparison(width,height,sourceTime,scene.seed,scene.heading),
    'anc-explainer':()=>evaluateAcousticTerminal(width,height,sourceTime,scene.mismatch,scene.acoustic),
    custom:()=>evaluateProgram(scene.program,scene.environment,width,height,sourceTime/8,scene.durationSeconds,artworkFor(scene),scene.assets),
  };
  const original=render[scene.activity]?.()??evaluate(config);
  const position=frame*fps.denominator/fps.numerator/scene.durationSeconds;
  const result=renderLayers(original,canvas.getContext('2d',{alpha:true,colorSpace:'srgb'}),scene.layerEdits,scene.aspect,position,frame,inspect);
  paintCanvas(canvas,result.drawing);
  const image=canvas.toDataURL(preview ? 'image/jpeg' : 'image/png', .88).split(',')[1];
  if(proof){
    const labels=result.drawing.marks.filter(m=>m.kind==='label'&&
      (m.layer?.startsWith('program/')||m.layer?.startsWith('cue-'))&&
      !/^\d+:\d+\s+\/\s+\d+:\d+$/.test(m.content)).map(m=>m.content);
    return {image,parts:result.parts,contacts:proofContacts(result.drawing.marks),copy:copyReview(labels)};
  }
  return inspect?{image,parts:result.parts}:image;
};

// Read simulation pixels only during commissioning, before the player background
// or captions can mask edge contact. Keep playback and export free of readbacks.
function proofContacts(marks){
  const contacts=[];
  const type=canvas.getContext('2d');
  for(const mark of marks){
    if(mark.kind==='label'&&mark.clip&&type){
      const [x,y,w,h]=mark.clip;
      type.font=labelFont(mark);
      type.textAlign=mark.anchor==='middle'?'center':mark.anchor==='end'?'right':'left';
      const width=type.measureText(mark.content).width;
      if(mark.maxWidth&&width>mark.maxWidth)type.font=labelFont(mark,mark.size*mark.maxWidth/width);
      const ink=type.measureText(mark.content);
      const transform=new DOMMatrix(mark.matrix);
      const corners=[-ink.actualBoundingBoxLeft,ink.actualBoundingBoxRight].flatMap(dx=>
        [-ink.actualBoundingBoxAscent,ink.actualBoundingBoxDescent].map(dy=>
          transform.transformPoint({x:mark.x+dx,y:mark.y+dy})));
      if(corners.some(p=>p.x<x+6||p.y<y+6||p.x>x+w-6||p.y>y+h-6))
        contacts.push('text at display edge · '+mark.content);
    }
    if(mark.kind!=='bitmap'||!(mark.image instanceof HTMLCanvasElement))continue;
    contacts.push(...edgeContacts(mark.image));
    const ctx=mark.image.getContext('2d');
    if(!ctx)continue;
    for(const label of marks){
      if(label.kind!=='label'||!label.layer?.startsWith('program/'))continue;
      ctx.font=labelFont(label);
      ctx.textAlign=label.anchor==='middle'?'center':'left';
      const ink=ctx.measureText(label.content);
      const x=label.x-mark.x-ink.actualBoundingBoxLeft;
      const y=label.y-mark.y-ink.actualBoundingBoxAscent;
      const w=ink.actualBoundingBoxLeft+ink.actualBoundingBoxRight;
      const h=ink.actualBoundingBoxAscent+ink.actualBoundingBoxDescent;
      if(w<=0||h<=0||x+w<0||y+h<0||x>mark.w||y>mark.h)continue;
      const pixels=ctx.getImageData(x-10,y-10,w+20,h+20).data;
      if(pixels.some((v,i)=>i%4===3&&v>=128))contacts.push('near '+label.layer);
    }
  }
  return [...new Set(contacts)];
}
