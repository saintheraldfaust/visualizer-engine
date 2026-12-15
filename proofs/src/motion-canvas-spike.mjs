import {
  Logger,PlaybackManager,PlaybackStatus,SharedWebGLContext,Stage,Vector2,waitFor,
} from '@motion-canvas/core';
import {EditableTimeEvents} from '@motion-canvas/core/lib/scenes/timeEvents/index.js';
import {Node,makeScene2D} from '@motion-canvas/2d';
import {paintContext} from './drawing.mjs';
import {evaluate} from './scene.mjs';

let instance;
let options;
class SharedProof extends Node {
  draw(context){
    const frame=instance.playback.frame;
    paintContext(context,evaluate({...options,frame}));
  }
}

async function configure(config){
  const size=new Vector2(config.width,config.height);
  const logger=new Logger();
  const playback=new PlaybackManager();
  playback.fps=config.numerator/config.denominator;
  const description=makeScene2D(function*(view){
    view.add(new SharedProof({}));
    yield* waitFor(5);
  });
  const scene=new description.klass({
    ...description,name:'Common proof',logger,size,resolutionScale:1,playback:new PlaybackStatus(playback),
    timeEventsClass:EditableTimeEvents,sharedWebGLContext:new SharedWebGLContext(logger),
  });
  playback.setup([scene]);
  await playback.recalculate();
  await playback.reset();
  const stage=new Stage();
  stage.configure({size});
  document.querySelector('main').replaceChildren(stage.finalBuffer);
  return {playback,stage,width:config.width,height:config.height};
}
window.renderFrame=async config=>{
  options=config;
  if(!instance || config.width!==instance.width || config.height!==instance.height) instance=await configure(config);
  await instance.playback.seek(config.frame);
  await instance.stage.render(instance.playback.currentScene,instance.playback.previousScene);
};
window.proofReady=Promise.all([
  document.fonts.load('400 40px Anton','A'),
  document.fonts.load('700 40px Barlow','₦声音振动'),
  document.fonts.load('400 40px SpaceMono','A'),
]);
