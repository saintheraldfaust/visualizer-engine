import variant from '@jitl/quickjs-wasmfile-release-sync';
import wasm from '../node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm';
import {newQuickJSWASMModuleFromVariant,newVariant} from 'quickjs-emscripten-core';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const engine=newQuickJSWASMModuleFromVariant(newVariant(variant,{wasmBinary:wasm.buffer,locateFile:file=>file}));
let runtime;
export const simulationReady=engine.then(module=>{runtime=module});

// Each seek starts with a fresh heap. Only JSON crosses the WASM boundary.
export function evaluate(source:string, inputs:object){
  const vm=runtime.newContext();
  let budget=350;
  vm.runtime.setMemoryLimit(12*1024*1024);
  vm.runtime.setMaxStackSize(384*1024);
  vm.runtime.setInterruptHandler(()=>--budget<=0);
  try{
    const result=vm.evalCode(`
      globalThis.Date=undefined;
      let seed=117;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      JSON.stringify((()=>{
        const out=[],send=(...v)=>{if(out.length>=320)throw Error("Too many objects");out.push(v)};
        const {W,H,t,u,D,ink,surface,accent,signal,flat,graph}=${JSON.stringify(inputs)};
        const {sin,cos,PI,sqrt,abs,min,max,pow}=Math, TAU=2*PI;
        const ease=x=>(x=max(0,min(1,x)),x*x*(3-2*x)),mix=(a,b,f)=>a+(b-a)*f;
        const mesh=(shape,p,s,c,r=[0,0,0],m='enamel')=>send(shape,p,s,c,r,m);
        const tube=(points,radius,c,m='enamel')=>send('tube',points,radius,c,null,m);
        const solid=(outline,depth,c,p=[0,0,0],r=[0,0,0],m='enamel')=>send('solid',p,depth,c,r,m,outline);
        const group=(p,r,draw)=>{send('push',p,r);draw();send('pop')};
        (function(){'use strict';${source}\n})();
        return out;
      })())`);
    const handle=result.error??result.value;
    try{
      if(result.error)throw Error('Simulation failed: '+vm.getString(handle).slice(0,200));
      if(vm.typeof(handle)!=='string')throw Error('Invalid simulation result');
      const data=vm.getString(handle);
      if(data.length>100000)throw Error('Simulation output too large');
      return JSON.parse(data);
    }finally{handle.dispose()}
  }finally{vm.dispose()}
}

function studio(){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const room=new RoomEnvironment(),generator=new T.PMREMGenerator(renderer);
  const environment=generator.fromScene(room,.04).texture;
  room.dispose();generator.dispose();
  const shapes=new Map([
    ['box',new RoundedBoxGeometry(1,1,1,2,.09)],['block',new T.BoxGeometry()],
    ['sphere',new T.SphereGeometry(.5,40,24)],['cylinder',new T.CylinderGeometry(.5,.5,1,48)],
    ['cone',new T.ConeGeometry(.5,1,40)],['ring',new T.TorusGeometry(.43,.07,12,64)],
    ['gem',new T.IcosahedronGeometry(.5,0)]
  ]);
  const grain=new Uint8Array(128*128*4);
  let seed=113;
  for(let i=0;i<grain.length;i+=4){
    seed=Math.imul(seed,16807)>>>0;
    grain.fill(158+(seed%98),i,i+3);grain[i+3]=255;
  }
  const texture=new T.DataTexture(grain,128,128);
  texture.needsUpdate=true;
  return {renderer,shapes,environment,texture,materials:new Map<string,T.Material>()};
}

let rig:ReturnType<typeof studio>;
function vector(v:number[]):[number,number,number]{
  if(!Array.isArray(v)||v.length!==3||!v.every(n=>Number.isFinite(n)&&Math.abs(n)<=1000))
    throw Error('Expected bounded [x,y,z] vectors');
  return [v[0],v[1],v[2]];
}

export function simulate(source:string,w:number,h:number,t:number,D:number,paint:object,flat:boolean,graph:boolean){
  const unit=Math.min(w,h)/100,W=w/unit,H=h/unit;
  const commands=evaluate(source,{W,H,t,D,u:t/D,...paint,flat,graph});
  if(!Array.isArray(commands)||commands.length>320)throw Error('Invalid scene list');
  rig??=studio();
  const {renderer,shapes,environment,texture,materials}=rig;
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-W/2,W/2,H/2,-H/2,1,2000);
  cam.position.z=900;
  scene.environment=environment;
  scene.environmentIntensity=.62;
  const key=new T.DirectionalLight(0xfff1d9,2.1),rim=new T.DirectionalLight(0xbde6ff,2.6);
  key.position.set(-90,145,180);rim.position.set(95,60,-110);
  key.castShadow=!flat;
  Object.assign(key.shadow.camera,{left:-100,right:100,top:100,bottom:-100});
  key.shadow.normalBias=.16; key.shadow.mapSize.set(1024,1024);
  scene.add(key,rim,new T.HemisphereLight(0xfffaff,0x897aca,.68));
  const temporary=new Set<T.BufferGeometry|T.Material>();
  const stack:T.Object3D[]=[scene];
  let vertices=0;
  try{
    for(const cmd of commands){
      if(!Array.isArray(cmd))throw Error('Invalid simulation command');
      const [kind,p,s,c,r,m]=cmd;
      const parent=stack.at(-1)!;
      if(kind==='push'){
        if(stack.length>16)throw Error('Group nesting exceeds 16');
        const group=new T.Group();
        group.position.set(...vector(p));group.rotation.set(...vector(s));
        parent.add(group);stack.push(group);continue;
      }
      if(kind==='pop'){
        if(stack.length===1)throw Error('Unexpected group end');
        stack.pop();continue;
      }
      if(typeof c!=='string'||!/^#[0-9a-f]{6}$/i.test(c)||
        !['metal','enamel','matte','grain','light'].includes(m))throw Error('Use #RRGGBB and a supported finish');
      let geometry=shapes.get(kind);
      if(kind==='tube'){
        if(!Array.isArray(p)||p.length<2||p.length>96||!Number.isFinite(s)||s<=0||s>100)throw Error('Invalid tube path or radius');
        const curve=new T.CatmullRomCurve3(p.map(v=>new T.Vector3(...vector(v))));
        geometry=new T.TubeGeometry(curve,Math.max(12,p.length*3),s,10);
        temporary.add(geometry);
      }
      if(kind==='solid'){
        const points=cmd[6];
        if(!Array.isArray(points)||points.length<3||points.length>96||!Number.isFinite(s)||s<=0||s>100)
          throw Error('Invalid solid contour or depth');
        const shape=new T.Shape(points.map(v=>{
          if(!Array.isArray(v)||v.length!==2)throw Error('Expected XY contour points');
          const [x,y]=vector([v[0],v[1],0]);
          return new T.Vector2(x,y);
        }));
        const bevel=Math.min(.25,s*.08);
        geometry=new T.ExtrudeGeometry(shape,{depth:s-2*bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2});
        geometry.translate(0,0,bevel-s/2);
        temporary.add(geometry);
      }
      if(!geometry)throw Error('Unknown mesh shape');
      vertices+=geometry.attributes.position.count;
      if(vertices>220000)throw Error('Reduce scene geometry');
      const id=(flat?'light':m)+c;
      let material=materials.get(id);
      if(!material){
        material=flat||m==='light'?new T.MeshBasicMaterial({color:c}):
        new T.MeshStandardMaterial({color:c,metalness:m==='metal'?.83:.05,
          roughness:m==='metal'?.26:m==='enamel'?.3:.78,
          map:m==='grain'?texture:null,bumpMap:m==='grain'?texture:null,bumpScale:.12});
        if(materials.size<128)materials.set(id,material);
        else temporary.add(material);
      }
      const mesh=new T.Mesh(geometry,material);
      mesh.castShadow=mesh.receiveShadow=!flat&&m!=='light';
      if(kind!=='tube'){
        mesh.position.set(...vector(p));
        if(kind!=='solid')mesh.scale.set(...vector(s));
        mesh.rotation.set(...vector(r));
      }
      parent.add(mesh);
    }
    if(stack.length!==1)throw Error('Unclosed group');
    const width=Math.ceil(w),height=Math.ceil(h);
    if(renderer.domElement.width!==width||renderer.domElement.height!==height)renderer.setSize(width,height,false);
    renderer.render(scene,cam);
    const image=document.createElement('canvas');
    image.width=width;image.height=height;
    image.getContext('2d')!.drawImage(renderer.domElement,0,0);
    return image;
  }finally{
    key.shadow.dispose();
    temporary.forEach(item=>item.dispose());
  }
}
