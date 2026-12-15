import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {extname, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';

const root=fileURLToPath(new URL('../',import.meta.url)).replace(/\/$/,'');
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.ttf':'font/ttf','.png':'image/png','.mp4':'video/mp4','.mov':'video/quicktime','.json':'application/json'};
export async function serve(port=0) {
  const server=http.createServer(async(req,res)=>{
    try {
      const url=new URL(req.url,'http://127.0.0.1');
      const requested=decodeURIComponent(url.pathname);
      const file=resolve(root,`.${requested==='/'?'/index.html':requested}`);
      if(!file.startsWith(root+sep)) throw new Error('Path outside gallery');
      const info=await stat(file);
      const type=types[extname(file)];
      if(!info.isFile() || !type || file.includes(sep+'node_modules'+sep)) throw new Error('Resource unavailable');
      res.setHeader('Content-Type',type);
      res.setHeader('Accept-Ranges','bytes');
      const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range??'');
      if(range) {
        const start=Number(range[1]),end=Math.min(info.size-1,range[2]?Number(range[2]):info.size-1);
        if(start>end){res.writeHead(416,{'Content-Range':`bytes */${info.size}`});res.end();return;}
        res.writeHead(206,{'Content-Range':`bytes ${start}-${end}/${info.size}`,'Content-Length':end-start+1});
        if(req.method==='HEAD')res.end();
        else createReadStream(file,{start,end}).pipe(res);
      } else {
        res.writeHead(200,{'Content-Length':info.size});
        if(req.method==='HEAD')res.end();
        else createReadStream(file).pipe(res);
      }
    } catch {
      res.writeHead(404);res.end();
    }
  });
  server.listen(port,'127.0.0.1');
  await once(server,'listening');
  return {url:`http://127.0.0.1:${server.address().port}`,close:()=>server.close()};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const server=await serve(Number(process.env.PROOF_PORT??4177));
  process.stdout.write(`Proof gallery ${server.url}\n`);
}
