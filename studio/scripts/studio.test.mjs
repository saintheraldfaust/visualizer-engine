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
              ...startingScene,activity:'brief',heading:{portrait:[],landscape:[]},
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
              ...animation,brief:prepared.scene.brief,resolution:2160,directingNote:'Hold the result.',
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
