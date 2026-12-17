import {badIdeas} from '../examples/bad-ideas.mjs';
import {creativeThief} from '../examples/creative-thief.mjs';
import {clockStudy} from '../examples/clock-study.mjs';
import {cp, mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const dir = fileURLToPath(new URL('../', import.meta.url));
const root = resolve(dir,'..');
const resources = resolve(dir, 'src-tauri/resources');
const runtime = resolve(resources,'runtime');
const creative = resolve(resources,'creative');
const dist = resolve(dir,'dist');
for (const path of [runtime, creative, dist]) await mkdir(path,{recursive:true});
await writeFile(resolve(resources,'bad-ideas.scene.json'),JSON.stringify(badIdeas,null,2));
await writeFile(resolve(resources,'creative-thief.scene.json'),JSON.stringify(creativeThief,null,2));
await cp(resolve(dir,'worker/sound.mjs'),resolve(runtime,'sound.mjs'));
await writeFile(resolve(resources,'clock-study.scene.json'),JSON.stringify(clockStudy,null,2));
for (const source of ['index.html','studio.css']) await cp(resolve(dir,'src',source),resolve(dist,source));
await build({loader:{'.png':'dataurl','.svg':'text'},entryPoints:[resolve(dir,'src/studio.mjs')],bundle:true,format:'esm',outfile:resolve(dist,'studio.js'),logLevel:'warning'});
const browser = await build({loader:{'.wasm':'binary','.png':'dataurl','.svg':'text'},entryPoints:[resolve(dir,'worker/stage.ts')],bundle:true,format:'esm',write:false,logLevel:'warning'});
let fonts = await readFile(resolve(root,'proofs/src/fonts.css'),'utf8');
await cp(resolve(root,'proofs/fonts'),resolve(dist,'fonts'),{recursive:true});
await writeFile(resolve(dist,'fonts.css'),fonts.replaceAll('../fonts/','./fonts/'));
for (const match of fonts.matchAll(/url\(\.\.\/fonts\/([^)]*)\)/g)) {
  const font=await readFile(resolve(root,'proofs/fonts',match[1]));
  fonts=fonts.replace(match[0],`url(data:font/ttf;base64,${font.toString('base64')})`);
}
await writeFile(resolve(runtime,'stage.html'),`<!doctype html><html><meta charset="utf-8"><title>Visualizer composition worker</title><style>${fonts}</style><canvas></canvas><script type="module">${browser.outputFiles[0].text}</script></html>`);
await cp(resolve(dir,'worker/proof.mjs'),resolve(runtime,'proof.mjs'));
await cp(resolve(dir,'worker/editorial.mjs'),resolve(runtime,'editorial.mjs'));
await cp(resolve(dir,'node_modules/playwright-core'),resolve(runtime,'node_modules/playwright-core'),{recursive:true});
await cp(resolve(root,'proofs/fonts'),resolve(runtime,'fonts'),{recursive:true});
await cp(resolve(dir,'CREATIVE-BRIEF.md'),resolve(creative,'CREATIVE-BRIEF.md'));
const docs=['visual-constitution.md','motion-grammar.md','typography-and-color.md','environment-catalog.md','owner-decisions.md','anti-ai-art-direction.md'];
for (const doc of docs) {
  await cp(resolve(root,'design',doc),resolve(creative,doc));
}
for(const version of ['r0.1','r0.2']){
  const prior=resolve(creative,'previous',version);
  await mkdir(prior,{recursive:true});
  for(const doc of docs.slice(0,-1)){
    await cp(resolve(root,'design/versions',version,doc),resolve(prior,doc));
  }
}
for(const pkg of ['three','@jitl/quickjs-wasmfile-release-sync','quickjs-emscripten-core','@phosphor-icons/core','svgpath','svg-path-properties']){
  const folder=resolve(dir,'node_modules',pkg);
  const file=(await readdir(folder)).find(f=>/^license/i.test(f));
  await cp(resolve(folder,file),resolve(runtime,pkg.split('/').pop()+'-LICENSE.txt'));
}
