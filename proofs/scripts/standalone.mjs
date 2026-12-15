import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';

const result=await build({entryPoints:['src/gallery.mjs'],bundle:true,format:'esm',write:false,legalComments:'none'});
let html=await readFile('index.html','utf8');
let fonts=await readFile('src/fonts.css','utf8');
for(const match of fonts.matchAll(/url\(\.\.\/fonts\/([^)]*)\)/g)){
  const font=await readFile(`fonts/${match[1]}`);
  fonts=fonts.replace(match[0],`url(data:font/ttf;base64,${font.toString('base64')})`);
}
const styles=await readFile('src/gallery.css','utf8');
html=html.replace('<link rel="stylesheet" href="./src/fonts.css"><link rel="stylesheet" href="./src/gallery.css">',()=>`<style>${fonts}\n${styles}</style>`);
html=html.replace('<script type="module" src="./src/gallery.mjs"></script>',()=>`<script type="module">${result.outputFiles[0].text}</script>`);
await writeFile('review.html',html);
