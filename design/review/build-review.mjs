import {readFile,writeFile} from 'node:fs/promises';

const read=name=>readFile(new URL(name,import.meta.url),'utf8');
const [page,style,script]=await Promise.all(['studio-options.html','studio-options.css','studio-options.mjs'].map(read));
await writeFile(new URL('review.html',import.meta.url),page
  .replace('<link rel="stylesheet" href="studio-options.css">',()=>`<style>${style}</style>`)
  .replace('<script type="module" src="studio-options.mjs"></script>',()=>`<script type="module">${script}</script>`));
