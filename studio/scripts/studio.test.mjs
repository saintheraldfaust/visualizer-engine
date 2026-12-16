import assert from 'node:assert/strict';
import {test} from 'node:test';
import {execFileSync, spawn} from 'node:child_process';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {chromium} from 'playwright-core';
import {comparisonOrders} from '../worker/shuffle-comparison.mjs';
import {acousticState,evaluateAcousticTerminal} from '../worker/acoustic-terminal.mjs';

const runtime=fileURLToPath(new URL('../src-tauri/resources/runtime/editorial.mjs',import.meta.url));
const sample=JSON.parse(await readFile(new URL('../../proofs/packages/shuffle-experiment.json',import.meta.url),'utf8'));
const scene={...sample,durationSeconds:3,aspect:'16:9',fps:{numerator:24000,denominator:1001}};

test('acoustic terminal sums its signals and holds the final beat in both orientations',()=>{
  const sum=acousticState(12,180);
  assert.equal(sum.target,180);
  assert.ok(sum.samples.every(({a,b,sum})=>sum===a+b&&Math.abs(sum)<1e-12));
  const mismatched=acousticState(12,180,{noiseGain:1,antiNoiseGain:.5});
  assert.equal(mismatched.sumAmplitude,.5);
  assert.ok(acousticState(7,180).target>0&&acousticState(7,180).target<180);
  for(const [width,height] of [[1080,1920],[1920,1080]]){
    const drawing=t=>evaluateAcousticTerminal(width,height,t,180).marks;
    assert.notDeepEqual(drawing(9),drawing(12));
    assert.notDeepEqual(drawing(12),drawing(18));
    assert.deepEqual(drawing(23),drawing(24.9));
    const settings={ending:{world:'THE MACHINE KEEPS RUNNING',listener:''}};
    const edited=t=>evaluateAcousticTerminal(width,height,t,180,settings).marks;
    assert.deepEqual(edited(18),drawing(18));
    const labels=edited(23).filter(mark=>mark.kind==='label').map(mark=>mark.content);
    assert.ok(labels.includes('THE MACHINE KEEPS RUNNING'));
    assert.ok(!labels.includes('WORLD: STILL LOUD')&&!labels.includes('IDIOT: AT PEACE'));
  }
});

test('the layer editor can edit different beats, add keyframes, and reopen a saved change',async()=>{
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage();
    await page.addInitScript(startingScene=>{
      let saved={project:'acoustic-test',revision:'r-1',scene:startingScene};
      window.lastPreview=null;
      window.__TAURI_INTERNALS__={invoke:async (command,args)=>{
        switch(command){
          case 'projects':return [saved.project];
          case 'open_project':return saved;
          case 'project_revisions':return ['r-1'];
          case 'render_preview':
            window.lastPreview=args;
            {
              const atEnding=args.frame>=1260;
              const id=atEnding?'ending-panel/world':'intro-title/0';
              const text=args.scene.layerEdits?.shared?.[id]?.text??(atEnding?'WORLD: STILL LOUD':'INCOMING');
              const parts=[{id,name:'Text',text,color:'#ff3322',bounds:[.1,.2,.5,.3]}];
              return {parts:args.inspect?parts:undefined,image:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'};
            }
          case 'save_revision':
            if(args.project!==saved.project||args.expected!==saved.revision)throw new Error('Wrong revision');
            saved={...saved,revision:'r-2',scene:args.scene};
            return saved;
          default:throw new Error(`Unexpected native command ${command}`);
        }
      }};
    },{...scene,activity:'anc-explainer',environment:'terminal',aspect:'9:16',durationSeconds:25,
      fps:{numerator:60,denominator:1},mismatch:180,acoustic:{frequency:2,noiseGain:1,antiNoiseGain:1}});
    await page.route('http://studio.test/**',async route=>{
      const name=new URL(route.request().url()).pathname.slice(1)||'index.html';
      await route.fulfill({path:fileURLToPath(new URL(`../dist/${name}`,import.meta.url))});
    });
    await page.goto('http://studio.test/');
    await page.locator('[data-id="intro-title/0"]').click();
    const text=page.getByRole('textbox',{name:'Text',exact:true});
    await page.waitForFunction(()=>document.getElementById('layer-text').value==='INCOMING');
    await text.fill('STREET NOISE');
    await page.getByRole('button',{name:/Ending/}).click();
    assert.equal(await page.locator('#position').textContent(),'21.00 s / 25.00 s');
    await page.locator('[data-id="ending-panel/world"]').click();
    assert.equal(await text.inputValue(),'WORLD: STILL LOUD');
    await text.fill('THE MACHINE KEEPS RUNNING');
    await page.getByLabel('Apply to').selectOption('key');
    const offset=page.getByLabel('X offset (%)');
    await offset.fill('5');
    await offset.press('Tab');
    await page.waitForFunction(()=>window.lastPreview?.scene.layerEdits?.shared?.['ending-panel/world']?.keys?.[0]?.x===.05);
    assert.equal(await page.evaluate(()=>window.lastPreview.frame),1260);
    await page.getByRole('button',{name:'Save revision'}).click();
    await page.getByText('Revision saved',{exact:true}).waitFor();
    await page.locator('#files').click();
    await page.getByRole('button',{name:'acoustic-test',exact:true}).click();
    await page.locator('[data-id="intro-title/0"]').click();
    await page.waitForFunction(()=>document.getElementById('layer-text').value==='STREET NOISE');
    await page.getByRole('button',{name:/Ending/}).click();
    await page.locator('[data-id="ending-panel/world"]').click();
    assert.equal(await text.inputValue(),'THE MACHINE KEEPS RUNNING');
    assert.equal(await offset.inputValue(),'5');
  }finally{await browser.close();}
});

test('shuffle comparison keeps every track through both orderings and renders stable final frames',async()=>{
  const sample=JSON.parse(await readFile(new URL('../examples/shuffle-comparison.scene.json',import.meta.url),'utf8'));
  const {tracks,random,constrained,randomStats,constrainedStats}=comparisonOrders(sample.seed);
  const ids=order=>order.map(track=>track.id).sort();
  assert.equal(new Set(ids(tracks)).size,36);
  assert.deepEqual(ids(random),ids(tracks));
  assert.deepEqual(ids(constrained),ids(tracks));
  assert.equal(randomStats.longest.length,3);
  assert.equal(randomStats.pairs.length,7);
  assert.equal(constrainedStats.pairs.length,0);
  const worker=spawn(process.execPath,[runtime],{stdio:['pipe','pipe','inherit']});
  const closed=once(worker,'close');
  const replies=createInterface({input:worker.stdout})[Symbol.asyncIterator]();
  async function frame(at,aspect){
    worker.stdin.write(JSON.stringify({scene:{...sample,aspect},frame:at*60})+'\n');
    const result=JSON.parse((await replies.next()).value);
    assert.ok(result.ok,result.error);
    return result.value.image;
  }
  try{
    for(const ratio of ['9:16','16:9']){
      const start=await frame(2,ratio);
      const clustered=await frame(7,ratio);
      const reaction=await frame(10,ratio);
      const constraint=await frame(16,ratio);
      const end=await frame(19,ratio);
      assert.equal(new Set([start,clustered,reaction,constraint,end]).size,5);
      assert.equal(await frame(21,ratio),end);
      assert.equal(await frame(7,ratio),clustered);
    }
  }finally{worker.stdin.end();await closed;}
});

test('a commission keeps its script and reference image across retries and a revision',async()=>{
  const script=process.env.VISUALIZER_SCRIPT_FIXTURE
    ? await readFile(process.env.VISUALIZER_SCRIPT_FIXTURE,'utf8')
    : '# Playlist test\n'+ 'Show four artists and then reorder the same tiles. '.repeat(150);
  const animation=JSON.parse(await readFile(new URL('../examples/graphic-sequence.scene.json',import.meta.url),'utf8'));
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage();
    await page.addInitScript(({startingScene,animation})=>{
      const example={project:'old-example',revision:'r-1',scene:startingScene};
      let prepared, attempt=0;
      window.studioCalls=[];
      const callbacks=new Map();
      window.__TAURI_INTERNALS__={
        transformCallback:fn=>{const id=callbacks.size+1;callbacks.set(id,fn);return id;},
        unregisterCallback:id=>callbacks.delete(id),
        invoke:async (command,args)=>{
        window.studioCalls.push({command,args});
        switch(command){
          case 'projects':return prepared?[example.project,prepared.project]:[example.project];
          case 'project_revisions':return ['r-1'];
          case 'open_project':return example;
          case 'codex_connection':return {path:'/mock/codex',label:'VS Code extension',account:'Signed in with ChatGPT'};
          case 'import_reference':return {id:(args.upload.name==='Colour study.png'?'a':'b').repeat(64),name:args.upload.name,format:'png',
            width:args.upload.width,height:args.upload.height};
          case 'reference_thumbnail':return 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
          case 'render_preview':return {image:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'};
          case 'prepare_generation':
            prepared={project:'new-shot',revision:`r-${attempt+2}`,scene:{
              ...startingScene,artifactStyle:args.artifactStyle,activity:'brief',heading:{portrait:[],landscape:[]},
              brief:{projectId:'new-shot',scriptSegmentId:'shot-01',title:'Playlist test',
                narration:args.script,direction:args.direction,references:args.references},
            }};
            return prepared;
          case 'generate_shot':{
            const progress=callbacks.get(args.progress.id);
            progress({index:0,message:{stage:'connecting',path:'/mock/codex',label:'VS Code extension'}});
            progress({index:1,message:{stage:'turn-started'}});
            await new Promise(resolve=>{window.finishGeneration=resolve;});
            progress({index:2,end:true});
            if(++attempt===1)throw 'Provider unavailable';
            if(attempt===2)throw 'Generation stopped. Your script is saved.';
            return {snapshot:{...prepared,revision:'r-4',scene:{
              ...animation,artifactStyle:prepared.scene.artifactStyle,brief:prepared.scene.brief,resolution:2160,directingNote:'Hold the result.',
            }}};
          }
          case 'stop_generation':
            setTimeout(()=>window.finishGeneration(),50);
            return true;
          default:throw new Error(`Unexpected native command ${command}`);
        }
      }};
    },{startingScene:scene,animation});
    await page.route('http://studio.test/**',async route=>{
      const name=new URL(route.request().url()).pathname.slice(1)||'index.html';
      await route.fulfill({path:fileURLToPath(new URL(`../dist/${name}`,import.meta.url))});
    });
    await page.goto('http://studio.test/');
    await page.locator('#picture[src]').waitFor();
    await page.getByRole('button',{name:'New shot…'}).click();
    await page.getByText('VS Code extension · Signed in with ChatGPT').waitFor();
    assert.deepEqual(await page.locator('#shot-environment option').evaluateAll(opts=>opts.map(o=>o.value)),['arcade','workshop']);
    assert.equal(await page.locator('#shot-environment').inputValue(),'arcade');
    assert.equal(await page.locator('#shot-artwork').inputValue(),'dimensional');
    await page.locator('#shot-artwork').selectOption('flat');
    await page.locator('#script').fill('**Environment:** Graph-Paper Workshop');
    assert.equal(await page.locator('#shot-environment').inputValue(),'workshop');
    await page.getByRole('textbox',{name:'Script',exact:true}).fill(script);
    await page.getByRole('textbox',{name:'Visual direction (optional)'}).fill('Use a dotted grid and pixel tiles.');
    const png=await page.evaluate(()=>{
      const canvas=document.createElement('canvas');
      canvas.width=30;canvas.height=20;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#386a63';ctx.fillRect(0,0,30,20);
      return canvas.toDataURL().split(',')[1];
    });
    await page.locator('#generate-references input[type=file]').setInputFiles({
      name:'Colour study.png',mimeType:'image/png',buffer:Buffer.from(png,'base64'),
    });
    await page.getByRole('textbox',{name:'Direction for Colour study.png (optional)'}).fill('Follow this green and cream palette.');
    await page.locator('#direction').evaluate((field,png)=>{
      const data=new DataTransfer();
      const bytes=Uint8Array.from(atob(png),byte=>byte.charCodeAt(0));
      data.items.add(new File([bytes],'Clipboard study.png',{type:'image/png'}));
      field.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}));
    },png);
    await page.getByRole('button',{name:'Remove Clipboard study.png'}).click();
    const viewing=page.getByText('Codex is using the attached references to design the shot.');
    await page.getByRole('button',{name:'Generate',exact:true}).click();
    await viewing.waitFor();
    assert.equal(await page.locator('#generation-steps [aria-current=step]').textContent(),'Generate with Codex');
    await page.evaluate(()=>window.finishGeneration());
    await page.getByText('Provider unavailable').waitFor();
    assert.equal(await page.locator('#script').inputValue(),script);
    await page.getByRole('button',{name:'Retry generation'}).click();
    await viewing.waitFor();
    await page.getByRole('button',{name:'Stop generation'}).click();
    await page.getByText('Generation stopped. Your script is saved.').waitFor();
    assert.equal(await page.locator('#script').inputValue(),script);
    await page.getByRole('button',{name:'Retry generation'}).click();
    await viewing.waitFor();
    await page.evaluate(()=>window.finishGeneration());
    await page.getByText('Shot generated and saved').waitFor();
    await page.locator('#picture[src]').waitFor();
    assert.deepEqual(await page.evaluate(()=>{
      return window.studioCalls.filter(item=>item.command==='prepare_generation').map(({args})=>args.source);
    }),[null,['new-shot','r-2'],['new-shot','r-3']]);
    assert.deepEqual(await page.evaluate(()=>{
      return window.studioCalls.filter(item=>item.command==='prepare_generation').map(({args})=>args.references.map(ref=>ref.note));
    }),Array(3).fill(['Follow this green and cream palette.']));
    assert.equal(await page.locator('#artwork').inputValue(),'flat');
    await page.locator('#artwork').selectOption('dimensional',{timeout:3000});
    await page.waitForFunction(()=>window.studioCalls.filter(c=>c.command==='render_preview').at(-1).args.scene.artifactStyle==='dimensional',null,{timeout:3000});
    await page.locator('#undo').click({timeout:3000});
    assert.equal(await page.locator('#artwork').inputValue(),'flat');
    assert.deepEqual(await page.evaluate(()=>window.studioCalls.filter(c=>c.command==='prepare_generation').map(c=>c.args.artifactStyle)),Array(3).fill('flat'));
    await page.getByRole('button',{name:'Revise…'}).click();
    await page.getByRole('button',{name:'Review before sending…'}).click();
    await page.getByText('Colour study.png · Follow this green and cream palette.').waitFor();
    await page.locator('#authorize').getByRole('button',{name:'Cancel'}).click();
    assert.equal(await page.getByRole('button',{name:'Export…'}).isEnabled(),true);
    await page.getByRole('button',{name:'Export…'}).click();
    assert.equal(await page.getByLabel('Resolution').inputValue(),'2160');
  }finally{await browser.close();}
});

test('the pinned Chromium preview renders the same frame after a backward seek',async()=>{
  const worker=spawn(process.execPath,[runtime],{stdio:['pipe','pipe','inherit']});
  const closed=once(worker,'close');
  const replies=createInterface({input:worker.stdout})[Symbol.asyncIterator]();
  async function make(frame,aspect='16:9'){
    worker.stdin.write(JSON.stringify({scene:{...scene,aspect},frame})+'\n');
    const result=JSON.parse((await replies.next()).value);
    assert.ok(result.ok,result.error);
    assert.equal(result.value.browser,'159.0.8154.6');
    return result.value.image;
  }
  try{
    const before=await make(36);
    assert.notEqual(await make(3),before);
    assert.notEqual(await make(36,'9:16'),before);
    assert.equal(await make(36),before);
  }finally{worker.stdin.end();await closed;}
});
test('offline export is a verified full-size rational-rate clip',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'visualizer-export-'));
  try {
    const output=join(folder,'studio.mp4');
    const result=execFileSync(process.execPath,[runtime,'export'],{
      input:JSON.stringify({scene,output,codec:'h264',ffmpeg:'ffmpeg',ffprobe:'ffprobe'}),
      encoding:'utf8',timeout:45000,
    });
    const parsed=JSON.parse(result);
    assert.ok(parsed.ok,parsed.error);
    const exported=parsed.value;
    assert.deepEqual([exported.width,exported.height,exported.frameCount],[1920,1080,71]);
    assert.equal(exported.codec,'h264');
    assert.equal(exported.colorSpace,'bt709');
    assert.match(exported.checksum,/^[a-f0-9]{64}$/);
  }finally{await rm(folder,{recursive:true,force:true});}
});

test('a source-authored custom program produces different deterministic poses and layouts',async()=>{
  const program=JSON.parse(await readFile(new URL('../examples/graphic-sequence.scene.json',import.meta.url),'utf8'));
  const worker=spawn(process.execPath,[runtime],{stdio:['pipe','pipe','inherit']});
  const closed=once(worker,'close');
  const replies=createInterface({input:worker.stdout})[Symbol.asyncIterator]();
  async function image(frame,aspect){
    worker.stdin.write(JSON.stringify({scene:{...program,aspect},frame})+'\n');
    const result=JSON.parse((await replies.next()).value);
    assert.ok(result.ok,result.error);
    return result.value.image;
  }
  try {
    const initial=await image(0,'9:16');
    const reveal=await image(148,'9:16');
    assert.notEqual(initial,reveal);
    assert.notEqual(await image(148,'16:9'),reveal);
    assert.equal(await image(148,'9:16'),reveal);
  } finally {
    worker.stdin.end();
    await closed;
  }
});

test('4K transparent export preserves frame count and alpha',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'visualizer-alpha-'));
  try {
    const output=join(folder,'overlay.mov');
    const result=execFileSync(process.execPath,[runtime,'export'],{
      input:JSON.stringify({scene:{...scene,durationSeconds:.25},output,codec:'prores-alpha',ffmpeg:'ffmpeg',ffprobe:'ffprobe',resolution:2160}),
      encoding:'utf8',timeout:45000,
    });
    const parsed=JSON.parse(result);
    assert.ok(parsed.ok,parsed.error);
    const exported=parsed.value;
    assert.deepEqual([exported.width,exported.height,exported.frameCount],[3840,2160,5]);
    assert.equal(exported.alpha,'straight');
    assert.match(exported.pixelFormat,/^yuva/);
  }finally{await rm(folder,{recursive:true,force:true});}
});

test('cancellation removes unverified media from the export folder',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'visualizer-cancel-'));
  try {
    const output=join(folder,'cancelled.mp4');
    const worker=spawn(process.execPath,[runtime,'export'],{stdio:['pipe','pipe','inherit']});
    const closed=once(worker,'close');
    const reply=createInterface({input:worker.stdout})[Symbol.asyncIterator]();
    worker.stdin.end(JSON.stringify({scene:{...scene,durationSeconds:8},output,codec:'h264',ffmpeg:'ffmpeg',ffprobe:'ffprobe',control:folder}));
    const deadline=Date.now()+10000;
    try{
      while(Date.now()<deadline){
        if((await readdir(folder)).includes('progress.json'))break;
        await new Promise(resolve=>setTimeout(resolve,60));
      }
      assert.ok((await readdir(folder)).includes('progress.json'));
      await writeFile(join(folder,'cancel'),'');
      const result=JSON.parse((await reply.next()).value);
      assert.equal(result.ok,false);
      assert.match(result.error,/cancelled/i);
      await closed;
      assert.equal((await readdir(folder)).some(name=>name.endsWith('.mp4')),false);
    }finally{worker.kill();}
  }finally{await rm(folder,{recursive:true,force:true});}
});

test('canvas and tree share selection across real rendered frames, drag history and added layers',{timeout:20000},async()=>{
  const worker=spawn(process.execPath,[runtime],{stdio:['pipe','pipe','inherit']});
  const replies=createInterface({input:worker.stdout})[Symbol.asyncIterator]();
  const scene={...JSON.parse(await readFile(new URL('../examples/anc.scene.json',import.meta.url))),activity:'anc-explainer',durationSeconds:25,fps:{numerator:60,denominator:1},mismatch:180,acoustic:{frequency:2,noiseGain:1,antiNoiseGain:1}};
  scene.brief.title='Fighting Noise With Noise';
  const browser=await chromium.launch();
  try{
  const page=await browser.newPage({viewport:{width:1300,height:810}});
  page.on('pageerror',console.error);
  await page.exposeFunction('render',async args=>{
   worker.stdin.write(JSON.stringify({...args,preview:true})+'\n');
   const r=JSON.parse((await replies.next()).value);
   if(!r.ok)throw Error(r.error);
   return r.value;
  });
  await page.addInitScript(scene=>{window.__TAURI_INTERNALS__={invoke:async (c,a)=>c==='projects'?['noise']:c==='open_project'?{project:'noise',scene,revision:'1'}:c==='render_preview'?window.render(a):['1']};},scene);
  await page.route('http://studio.test/**',route=>route.fulfill({path:fileURLToPath(new URL('../dist/'+(new URL(route.request().url()).pathname.slice(1)||'index.html'),import.meta.url))}));
  await page.goto('http://studio.test/');
  await page.locator('#beats button').last().click();

  const world=page.locator('[data-id]').filter({hasText:'WORLD: STILL LOUD'}).first();
  await world.click();
  const bounds=await page.locator('#layer-outline').boundingBox();
  assert.ok(bounds.width>20);
  await page.mouse.click(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  assert.equal(await page.locator('#layer-text').inputValue(),'WORLD: STILL LOUD');
  await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  await page.mouse.down();
  await page.mouse.move(bounds.x+bounds.width/2+20,bounds.y+bounds.height/2,{steps:6});
  await page.mouse.up();
  assert.ok(Number(await page.locator('#layer-x').inputValue())>0);
  await page.locator('#undo').click();
  await page.waitForFunction(()=>document.querySelector('#layer-x').value==='0'&&!document.querySelector('#layer-list').inert);
  await page.locator('#redo').click();
  await page.waitForFunction(()=>Number(document.querySelector('#layer-x').value)>0);
  await page.locator('#filter').click();
  await page.locator('#search').fill('idiot');
  assert.equal(await page.locator('[data-id]').count(),1);
  await page.locator('[data-id]').click();
  assert.equal(await page.locator('#layer-text').inputValue(),'IDIOT: AT PEACE');
  await page.locator('#filter').click();
  await page.setViewportSize({width:950,height:650});
  await page.locator('#landscape').click();
  await page.waitForFunction(()=>!document.querySelector('#layer-list').inert);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),950);
  await page.locator('[data-tool=text]').click();
  await page.waitForFunction(()=>document.querySelector('#layer-text').value==='New text');
  await page.keyboard.press('Backspace');
  await page.locator('#inspector').waitFor();
  await page.locator('#beats button').first().click();
  await page.locator('[data-id]').filter({hasText:'WORLD: STILL LOUD'}).waitFor({state:'detached'});
  }finally{
    await browser.close();
    worker.stdin.end();
  }
});

test('Arcade draws the whole route, moves its body continuously and holds the result',async()=>{
  const worker=spawn(process.execPath,[runtime],{stdio:['pipe','pipe','inherit']});
  const closed=once(worker,'close');
  const replies=createInterface({input:worker.stdout})[Symbol.asyncIterator]();
  const route={id:'sat',kind:'dot',motion:'orbit',x:.2,y:.2,width:.6,height:.6,size:.06,
    enter:0,settle:.92,role:'signal',text:''};
  const program={title:'Orbit',presentation:'environment',portrait:[route],landscape:[route]};
  async function inspect(aspect,frame,environment='arcade'){
    const shot={...scene,activity:'custom',durationSeconds:30,fps:{numerator:30,denominator:1},aspect,environment,program};
    worker.stdin.write(JSON.stringify({scene:shot,frame,inspect:true})+'\n');
    const result=JSON.parse((await replies.next()).value);
    assert.ok(result.ok,result.error);
    return result.value;
  }
  try{
    for(const aspect of ['9:16','16:9']){
      const first=await inspect(aspect,0);
      const next=await inspect(aspect,1);
      const box=(value,name)=>value.parts.find(part=>part.id==='program/sat/'+name).bounds;
      assert.equal(first.parts.find(p=>p.id==='background').color,'#ffda00');
      assert.deepEqual(box(first,'path'),box(next,'path'));
      assert.notDeepEqual(box(first,'body'),box(next,'body'));
      assert.ok(first.image===(await inspect(aspect,0)).image);
      assert.ok((await inspect(aspect,840)).image===(await inspect(aspect,899)).image);
      const graph=await inspect(aspect,0,'workshop');
      assert.ok(graph.parts.some(p=>p.id==='cabinet'));
      assert.equal(graph.parts.find(p=>p.id==='background').color,'#cceaff');
      assert.deepEqual(box(graph,'path'),box(first,'path'));
      program.presentation='reference';
      program.style={background:'#ffda00',signal:'#ffffff',accent:'#ffda00',ink:'#ffffff',surface:'#3399ff'};
      const guided=await inspect(aspect,0,'workshop');
      assert.equal(guided.image,graph.image);
      program.style.signal='#007234';
      assert.notEqual((await inspect(aspect,0,'workshop')).image,graph.image);
      assert.ok((await inspect(aspect,0)).parts.some(p=>p.id==='cabinet'));
      const sprite={...route,id:'badge',kind:'sprite',motion:'cut',text:Array(8).fill('01234321').join('/')};
      const layout=aspect==='9:16'?'portrait':'landscape';
      program[layout]=[sprite];
      const artwork=await inspect(aspect,0);
      assert.ok(artwork.parts.some(p=>p.id==='program/badge'));
      assert.notEqual(artwork.image,first.image);
      program[layout]=[route];
      delete program.style;
      program.presentation='environment';
    }
  }finally{worker.stdin.end();await closed;}
});

test('minute comparison keeps all twelve narrative turns inside their text bounds',async()=>{
  const shot=JSON.parse(await readFile(new URL('../examples/earth-mars.scene.json',import.meta.url),'utf8'));
  const worker=spawn(process.execPath,[runtime],{stdio:['pipe','pipe','inherit']});
  const closed=once(worker,'close');
  const replies=createInterface({input:worker.stdout})[Symbol.asyncIterator]();
  try{
    for(const aspect of ['9:16','16:9']){
      const tall=aspect==='9:16';
      for(let i=0;i<12;i++){
        const frame=i*150+30;
        worker.stdin.write(JSON.stringify({scene:{...shot,aspect},frame,inspect:true})+'\n');
        const result=JSON.parse((await replies.next()).value);
        assert.ok(result.ok,result.error);
        const {parts}=result.value;
        const lines=parts.filter(p=>p.name==='Dialogue');
        const bubble=shot.program[tall?'portrait':'landscape'].filter(m=>m.kind==='speech')[i];
        assert.equal(lines.map(p=>p.text).join(' '),bubble.text);
        assert.equal(parts.filter(p=>p.id.includes('-value-')).length,2);
        for(const {bounds:[l,t,r,b]} of lines){
          const [x,y,w,h,W,H]=tall?[94,267,872,1080,1080,1920]:[174,182,1548,508,1920,1080];
          assert.ok(l*W>x+bubble.x*w && r*W<x+(bubble.x+bubble.width)*w);
          assert.ok(t*H>y+bubble.y*h && b*H<y+(bubble.y+bubble.height)*h);
        }
      }
    }
  }finally{worker.stdin.end();await closed;}
});

test('object style changes the globe and preserves composition, text contrast and timing',async()=>{
  const shot=JSON.parse(await readFile(new URL('../examples/earth-mars.scene.json',import.meta.url),'utf8'));
  const worker=spawn(process.execPath,[runtime],{stdio:['pipe','pipe','inherit']});
  const closed=once(worker,'close');
  const replies=createInterface({input:worker.stdout})[Symbol.asyncIterator]();
  async function inspect(artifactStyle){
    worker.stdin.write(JSON.stringify({scene:{...shot,artifactStyle},frame:30,inspect:true})+'\n');
    const result=JSON.parse((await replies.next()).value);
    assert.ok(result.ok,result.error);
    return result.value;
  }
  try{
    for(const environment of ['arcade','workshop']){
      shot.environment=environment;
      const flat=await inspect('flat'),dimensional=await inspect('dimensional');
      assert.notEqual(flat.image,dimensional.image);
      assert.equal((await inspect(undefined)).image,dimensional.image);
      for(const id of ['cabinet/playhead','program/astronaut','program/earth-value-0']){
        assert.deepEqual(flat.parts.find(p=>p.id===id),dimensional.parts.find(p=>p.id===id));
      }
    }
    const base={x:.1,y:.1,width:.6,height:.5,size:.05,enter:0,settle:0,motion:'cut',role:'ink',text:''};
    shot.program.landscape=[{...base,id:'base',kind:'rectangle'},{...base,id:'label',kind:'type',text:'READ ME',y:.35,height:.1}];
    const result=await inspect('flat');
    assert.equal(result.parts.find(p=>p.id==='program/label').color,'#f5fbff');
  }finally{worker.stdin.end();await closed;}
});

test('asset playground keeps experiments separate from named designs and embeds selected versions in shots',async()=>{
  const shot=JSON.parse(await readFile(new URL('../examples/earth-mars.scene.json',import.meta.url),'utf8'));
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1360,height:900}});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(shot=>{
      window.actions=[];
      window.__TAURI_INTERNALS__={
        transformCallback:()=>1,unregisterCallback:()=>{},
        invoke:async(command,args)=>{
          window.actions.push({command,args:structuredClone(args)});
          const library=JSON.parse(localStorage.getItem('test-library')||'[]');
          switch(command){
            case 'projects':return ['comparison'];
            case 'open_project':return {project:'comparison',revision:'r-1',scene:shot};
            case 'project_revisions':return ['r-1'];
            case 'asset_library':return library;
            case 'resolve_asset':localStorage.setItem('test-library',JSON.stringify([...library,args.asset]));return;
            case 'design_asset':return {...args.base,name:'Comet',form:5};
            case 'codex_connection':return {path:'/mock',label:'Test',account:'Ready'};
            case 'render_preview':return {image:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',parts:[]};
            case 'prepare_generation':throw 'Captured test brief';
            default:throw new Error(command);
          }
        }
      };
    },shot);
    await page.route('http://studio.test/**',route=>route.fulfill({path:fileURLToPath(new URL('../dist/'+(new URL(route.request().url()).pathname.slice(1)||'index.html'),import.meta.url))}));
    await page.goto('http://studio.test/');
    await page.locator('#picture[src]').waitFor();
    await page.click('#assets');
    if(process.env.ASSET_FIRST_SCREENSHOT)await page.screenshot({path:process.env.ASSET_FIRST_SCREENSHOT});
    await page.click('#lab-studies');
    await page.locator('#lab-cards').getByRole('button',{name:'Glasses',exact:true}).click();
    const pose=async time=>page.evaluate(time=>{
      const seek=document.querySelector('#lab-seek');
      seek.value=time;seek.dispatchEvent(new Event('input'));
      return document.querySelector('#lab-preview').toDataURL();
    },time);
    const start=await pose(0);
    assert.ok(start!==await pose(1.42));
    assert.ok(start===await pose(0));
    await page.click('#lab-more');
    await page.locator('#lab-history button').first().click();
    await page.selectOption('#lab-form','4');
    await page.fill('#lab-prompt','Try a star');
    await page.click('#lab-ai');
    await page.waitForFunction(()=>document.querySelector('#lab-name').value==='Comet');
    assert.deepEqual(await page.evaluate(()=>window.actions.filter(c=>c.command==='design_asset')
      .map(c=>c.args.proof?.slice(0,8)??'')),['','iVBORw0K']);
    const save=async name=>{
      await page.fill('#lab-name',name);
      await page.click('#lab-save');
      await page.locator('#lab-saved span').filter({hasText:name}).first().waitFor();
    };
    await save('Comet');
    await page.selectOption('#lab-form','0');
    await save('Tape');
    await page.locator('#lab-saved .asset-use').last().click();
    await page.locator('#lab-types button').nth(1).click();
    await page.selectOption('#lab-form','2');
    await save('Pixel');
    await page.locator('#lab-saved .asset-use').last().click();
    if(process.env.ASSET_SCREENSHOT)await page.screenshot({path:process.env.ASSET_SCREENSHOT});
    await page.selectOption('#lab-env','workshop');
    assert.equal(await page.locator('#lab-saved span').filter({hasText:'Pixel'}).count(),0);
    assert.equal(await page.locator('#lab-types button').count(),2);
    for(const category of await page.locator('#lab-types button').all()){
      await category.click();
      const forms=await page.locator('#lab-form option').count();
      assert.ok(forms===4||forms===8);
      for(let i=0;i<forms;i++)await page.selectOption('#lab-form',String(i));
    }
    await page.click('#lab-done');
    await page.reload();
    await page.locator('#picture[src]').waitFor();
    await page.click('#new-toggle');
    await page.click('#new-library summary');
    assert.deepEqual(await page.locator('#new-designs select').evaluateAll(els=>els.map(e=>e.value)),['Tape','Pixel']);
    await page.selectOption('#shot-environment','workshop');
    assert.deepEqual(await page.locator('#new-designs select').evaluateAll(els=>els.map(e=>e.value)),['','']);
    await page.selectOption('#shot-environment','arcade');
    await page.fill('#script','Explain a day on Mars.');
    await page.click('#generate');
    await page.waitForFunction(()=>window.actions.some(c=>c.command==='prepare_generation'));
    const chosen=await page.evaluate(()=>window.actions.find(c=>c.command==='prepare_generation').args.assets);
    assert.deepEqual(chosen.map(a=>a.name),['Tape','Pixel']);
    await page.selectOption('#shot-environment','workshop');
    await page.fill('#script','Generate a video of our character in glasses explaining what GDP is in 30 seconds.');
    await page.click('#generate');
    await page.waitForFunction(()=>window.actions.filter(c=>c.command==='prepare_generation').length===2);
    const auto=await page.evaluate(()=>window.actions.filter(c=>c.command==='prepare_generation').at(-1).args.assets);
    assert.deepEqual(auto.map(a=>[a.environment,a.name]),[['workshop','Glasses']]);
    assert.deepEqual(errors,[]);
    const worker=spawn(process.execPath,[runtime],{stdio:['pipe','pipe','inherit']});
    const closed=once(worker,'close');
    const replies=createInterface({input:worker.stdout})[Symbol.asyncIterator]();
    try{
      for(const environment of ['arcade','workshop']){
        worker.stdin.write(JSON.stringify({scene:{...shot,environment,assets:chosen},frame:60,inspect:true})+'\n');
        const response=JSON.parse((await replies.next()).value);
        assert.ok(response.ok,response.error);
        for(const a of chosen)assert.equal(response.value.parts.some(p=>p.name===a.name),environment==='arcade');
      }
    }finally{worker.stdin.end();await closed;}
  }finally{await browser.close();}
});

test('portrait anchors, legacy speech and narrative timing are stable at both aspect ratios',async()=>{
  const shot=JSON.parse(await readFile(new URL('../examples/earth-mars.scene.json',import.meta.url),'utf8'));
  const presets=JSON.parse(await readFile(new URL('../src/player-studies.json',import.meta.url),'utf8'));
  const worker=spawn(process.execPath,[runtime],{stdio:['pipe','pipe','inherit']});
  const replies=createInterface({input:worker.stdout})[Symbol.asyncIterator]();
  const closed=once(worker,'close');
  async function at(aspect,character,narration,frame){
    const assets=[character,narration].map(a=>({...a,environment:'arcade'}));
    worker.stdin.write(JSON.stringify({scene:{...shot,aspect,assets},frame,inspect:true})+'\n');
    const result=JSON.parse((await replies.next()).value);
    assert.ok(result.ok,result.error);
    const {image,parts}=result.value;
    return {image,body:parts.find(p=>p.id==='program/astronaut'),words:parts.filter(p=>p.name==='Dialogue')};
  }
  try{
    for(const aspect of ['9:16','16:9']){
      const edge=aspect==='9:16'?(267+1080-3)/1920:(182+508-3)/1080;
      const first=await at(aspect,presets[1],presets[4],3);
      const second=await at(aspect,presets[1],presets[4],39);
      for(const f of [first,second]){
        assert.ok(Math.abs(f.body.bounds[3]-edge)<1e-6);
        assert.ok(f.words.length&&f.words.every(p=>p.bounds[3]<f.body.bounds[1]));
      }
      assert.deepEqual(first.words.map(w=>w.bounds),second.words.map(w=>w.bounds));
      assert.ok(first.image!==(await at(aspect,presets[1],{...presets[4],motion:0},3)).image);
      const floating=await at(aspect,presets[0],presets[4],39);
      assert.ok(floating.body.bounds[3]<edge);
      const legacy=await at(aspect,presets[0],{...presets[4],kind:'bubble'},39);
      assert.ok(legacy.image===floating.image);
    }
  }finally{worker.stdin.end();await closed;}
});

test('presenter cuts clear artwork, lettering and layer targets on the exact frame',async()=>{
  const shot=JSON.parse(await readFile(new URL('../examples/gdp.scene.json',import.meta.url),'utf8'));
  const worker=spawn(process.execPath,[runtime],{stdio:['pipe','pipe','inherit']});
  const replies=createInterface({input:worker.stdout})[Symbol.asyncIterator]();
  const closed=once(worker,'close');
  try{
    for(const aspect of ['9:16','16:9']){
      const tall=aspect==='9:16';
      let reference;
      for(const frame of [0,149,150,374,375,524,525,749,750,899,149]){
        worker.stdin.write(JSON.stringify({scene:{...shot,aspect},frame,inspect:true})+'\n');
        const response=JSON.parse((await replies.next()).value);
        assert.ok(response.ok,response.error);
        const {image,parts}=response.value;
        const presenter=frame<150||(frame>=375&&frame<525)||frame>=750;
        const body=parts.find(p=>p.name==='Glasses');
        const text=parts.filter(p=>p.name==='Dialogue');
        assert.equal(!!body,presenter);
        assert.equal(!!text.length,presenter);
        const art=parts.filter(p=>p.id.startsWith('program/g'));
        assert.equal(!!art.length,!presenter);
        if(presenter){
          const edge=tall?(267+1080-3)/1920:(182+508-3)/1080;
          assert.ok(Math.abs(body.bounds[3]-edge)<1e-6);
          assert.ok((body.bounds[3]-body.bounds[1])*(tall?1920:1080)>(tall?680:450));
          for(const {bounds:b} of text)assert.ok(tall?b[3]<body.bounds[1]:b[0]>body.bounds[2]);
        }else{
          assert.ok(art.every(p=>p.id.startsWith(frame<375?'program/g0-':'program/g1-')));
        }
        if(frame===149){
          if(reference)assert.ok(reference===image);
          reference=image;
        }
      }
    }
  }finally{worker.stdin.end();await closed;}
});

test('arrow strokes stay consistent on short, long, vertical and diagonal routes',async()=>{
  const {drawRoute}=await import('../worker/routes.mjs');
  const {drawing}=await import('../../proofs/src/drawing.mjs');
  for(const [w,h] of [[72,0],[0,130],[160,34],[440,0]]){
    const d=drawing(1080,1920);
    const a={kind:'arrow',form:0,weight:2,detail:0};
    drawRoute(d,a,0,0,w,h,'#ff4687',0);
    assert.equal(d.marks.length,0);
    drawRoute(d,a,0,0,w,h,'#ff4687',1);
    const [shaft,tip]=d.marks;
    assert.equal(shaft.sw,8);
    assert.equal(tip.fill,shaft.stroke);
    assert.ok(tip.d.startsWith('M'+w+' '+h+'L'));
    assert.ok(!tip.d.includes('NaN'));
  }
});

test('two-stage layouts pair labels with amounts before the second stage enters',async()=>{
  const worker=spawn(process.execPath,[runtime],{stdio:['pipe','pipe','inherit']});
  const replies=createInterface({input:worker.stdout})[Symbol.asyncIterator]();
  const closed=once(worker,'close');
  const label=(id,text,x,y,enter=0)=>({id,text,kind:'type',role:'ink',x,y,width:.17,height:.08,size:.06,enter,settle:enter,motion:'cut'});
  const landscape=[label('a','INPUT',.15,.2),label('b','$12',.16,.35),
    {...label('path','',.34,.33,.3),kind:'arrow',role:'signal',height:.035},
    label('c','OUTPUT',.53,.24,.5),label('d','$31',.53,.42,.5),
    {...label('rule','',.53,.46,.6),kind:'rectangle',height:.008,role:'signal'}];
  const portrait=landscape.map(m=>m.id==='c'?{...m,x:.05,y:.41}:m);
  const program={title:'Costs',portrait,landscape};
  try{
    for(const [aspect,environment] of [['9:16','workshop'],['16:9','arcade']]){
      const inspect=async frame=>{
        worker.stdin.write(JSON.stringify({scene:{...scene,activity:'custom',aspect,environment,program},frame,inspect:true})+'\n');
        const result=JSON.parse((await replies.next()).value);
        assert.ok(result.ok,result.error);
        return Object.fromEntries(result.value.parts.map(p=>[p.id.slice(8),p.bounds]));
      };
      const early=await inspect(2),late=await inspect(60);
      assert.deepEqual(early.b,late.b);
      assert.equal(early.d,undefined);
      assert.equal(late.b[1],late.d[1]);
      assert.equal(late.a[3],late.c[3]);
      assert.ok(late.path[0]>late.b[2]&&late.path[2]<late.d[0]);
      const center=b=>(b[0]+b[2])/2;
      assert.ok(Math.abs(center(late.c)-center(late.d))<.005);
      assert.ok(Math.abs(center(late.rule)-center(late.d))<.005);
    }
  }finally{worker.stdin.end();await closed;}
});

test('traveling system tracks its shared focus in both layouts and replays after seeking',async()=>{
  const shot=JSON.parse(await readFile(new URL('../examples/solar-system.scene.json',import.meta.url),'utf8'));
  const worker=spawn(process.execPath,[runtime],{stdio:['pipe','pipe','inherit']});
  const replies=createInterface({input:worker.stdout})[Symbol.asyncIterator]();
  const closed=once(worker,'close');
  async function at(aspect,frame,artifactStyle='dimensional'){
    worker.stdin.write(JSON.stringify({scene:{...shot,aspect,artifactStyle},frame,inspect:true})+'\n');
    const result=JSON.parse((await replies.next()).value);
    assert.ok(result.ok,result.error);
    return result.value;
  }
  try{
    for(const aspect of ['16:9','9:16']){
      const a=await at(aspect,300),b=await at(aspect,500);
      const sun=v=>v.parts.find(p=>p.id==='program/system/sun').bounds;
      assert.ok(sun(a)[0]<sun(b)[0]&&sun(a)[1]>sun(b)[1]);
      assert.ok(a.parts.some(p=>p.name==='Earth'));
      assert.ok(a.parts.some(p=>p.name==='Saturn'));
      assert.ok(a.image!==(await at(aspect,300,'flat')).image);
      assert.ok(a.image===(await at(aspect,300)).image);
    }
  }finally{worker.stdin.end();await closed;}
});

test('simulations share geometry across formats, isolate scripts and replay seeks',async()=>{
  const shot=JSON.parse(await readFile(new URL('../examples/solar-system.scene.json',import.meta.url),'utf8'));
  const worker=spawn(process.execPath,[runtime],{stdio:['pipe','pipe','inherit']});
  const replies=createInterface({input:worker.stdout})[Symbol.asyncIterator]();
  const closed=once(worker,'close');
  const source=`if(typeof window!=='undefined'||typeof fetch!=='undefined'||typeof Date!=='undefined')throw Error('host leaked');
    group([0,0,0],[0,0,t],()=>{
      mesh('box',[10,0,0],[45,12,8],signal);
      mesh('sphere',[22,0,6],[12,12,12],accent,[0,0,0],'metal');
      solid([[0,0],[-15,-9],[-11,-16]],3,ink);
      tube([[-32,-12,0],[-20,0,0],[-12,0,0]],2,surface,'grain');
    })`;
  async function frame(text,aspect='16:9',artifactStyle='dimensional',frame=15){
    const mark={id:'drive',kind:'simulation',x:0,y:0,width:1,height:1,size:0,enter:0,settle:0,role:'ink',motion:'cut',text};
    const program={title:'Drive',portrait:[mark],landscape:[{...mark,text:''}]};
    worker.stdin.write(JSON.stringify({scene:{...shot,program,aspect,artifactStyle},frame,inspect:true})+'\n');
    return JSON.parse((await replies.next()).value);
  }
  try{
    for(const aspect of ['16:9','9:16']){
      const a=await frame(source,aspect);
      assert.ok(a.ok,a.error);
      assert.ok(a.value.parts.some(p=>p.id==='program/drive'));
      assert.ok(a.value.image!==(await frame(source,aspect,'flat')).value.image);
      assert.ok(a.value.image!==(await frame(source,aspect,'dimensional',42)).value.image);
      assert.ok(a.value.image===(await frame(source,aspect)).value.image);
    }
    assert.match((await frame('while(true){}')).error,/interrupted/);
    assert.match((await frame("mesh('sphere',[NaN,0,0],[1,1,1],ink)")).error,/bounded/);
    assert.ok((await frame(source)).ok);
  }finally{worker.stdin.end();await closed;}
});

test('proof schedule covers endpoints, transition poses and every presenter cutaway',async()=>{
  const {proofFrames}=await import('../worker/proof.mjs');
  const cuts=[0,1,2,3].map(i=>({id:'graphic-cue-'+i,enter:i/4,exit:i/4+.125}));
  const spec={durationSeconds:8,fps:{numerator:30,denominator:1},program:{portrait:cuts}};
  const samples=proofFrames(spec,[.65,.70,.75,.80,.85,.90]);
  assert.deepEqual(samples,[0,15,75,135,156,168,180,192,195,204,216,239]);
  const other=proofFrames({...spec,fps:{numerator:24000,denominator:1001}},[.5,.5,1,0]);
  assert.equal(other.length,12);
  assert.equal(other.at(-1),190);
  assert.deepEqual(other,[...new Set(other)].sort((a,b)=>a-b));
});
