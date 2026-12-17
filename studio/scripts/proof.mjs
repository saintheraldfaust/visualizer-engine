// Run from the project folder or pass a scene path to the repository copy.
import {execFileSync} from 'node:child_process';
import {copyFile, mkdtemp, readFile} from 'node:fs/promises';
import {homedir,tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const projectCopy=process.argv[2]===undefined;
const source=projectCopy?fileURLToPath(new URL('scene.json',import.meta.url)):resolve(process.argv[2]);
const runtime=projectCopy
  ?JSON.parse(await readFile(join(homedir(),'Library/Application Support/studio.heraldfaust.visualizer/runtime.json'),'utf8'))
  :fileURLToPath(new URL('../src-tauri/resources/runtime/',import.meta.url));
const scene=JSON.parse(await readFile(source,'utf8'));
if(scene.activity!=='custom'||!scene.program)throw Error('Proof sheets require a custom composition.');
const cwd=await mkdtemp(join(tmpdir(),'studio-proof-'));
await copyFile(source,join(cwd,'proof-scene.json'));
try{
  execFileSync(process.execPath,[join(runtime,'editorial.mjs'),'proof','[]'],{cwd,stdio:'inherit'});
}catch(e){
  throw Error(await readFile(join(cwd,'proof-error.txt'),'utf8').catch(()=>e.message));
}
console.log(join(cwd,'proof.jpg'));
console.log((await readFile(join(cwd,'proof-edges.txt'),'utf8'))||'No edge or label contacts in sampled frames.');
console.log(join(cwd,'phone.jpg'));
const review=await readFile(join(cwd,'phone-review.txt'),'utf8');
if(review)console.log(review);
