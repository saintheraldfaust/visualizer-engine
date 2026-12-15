import {writeFile} from 'node:fs/promises';
import {makeClip} from './render.mjs';
import {browserStage} from './browser.mjs';
import {studies} from '../src/scene.mjs';

const results=[];
const out=process.env.PROOF_MEDIA_DIR ?? 'output';
const subjects = [
  ['shuffle','arcade'],['shuffle','workshop'],['shuffle','exhibit'],
  ['bank'],['voice'],['anc'],['text'],['character'],['network'],
];
for(const orientation of ['portrait','landscape']){
  const width=orientation==='portrait'?540:960;
  const height=orientation==='portrait'?960:540;
  const stage=await browserStage({width,height});
  try {
    for(const [study,family] of subjects){
      const base=[study==='bank'?'transfer-relay':study,family,orientation].filter(Boolean).join('-');
      const common={study,family,orientation,resolution:540,stage,numerator:24};
      results.push(await makeClip({...common,file:`${out}/${base}.png`,start:studies[study].key}));
      results.push(await makeClip({...common,file:`${out}/${base}.mp4`}));
      process.stdout.write(`Rendered ${base}\n`);
    }
  } finally {await stage.close();}
}
await writeFile(`${out}/review-media.json`,JSON.stringify(results,null,2)+'\n');
