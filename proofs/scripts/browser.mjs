import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import {serve} from './serve.mjs';

export async function browserStage({width,height, app='chromium', urlPath='stage.html'}) {
  const server=await serve();
  const pinned=chromium.executablePath();
  const useChrome=app==='chrome' || !existsSync(pinned);
  let browser;
  try {
    browser=await chromium.launch(useChrome?{channel:'chrome'}:{executablePath:pinned});
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
    await page.route('**/*', route => route.request().url().startsWith(server.url+'/') ? route.continue() : route.abort());
    page.on('pageerror',e=>process.stderr.write(`${e.message}\n`));
    const boot=performance.now();
    await page.goto(`${server.url}/${urlPath}`);
    await page.waitForFunction(()=>!!window.proofReady,null,{timeout:10000});
    await page.evaluate(()=>window.proofReady);
    return {browser,page,version:browser.version(),bootMs:performance.now()-boot,
      close:async()=>{try { await browser.close(); } finally { server.close(); }}};
  } catch(e) {
    await browser?.close();
    server.close();
    throw e;
  }
}
export async function browserFrame(page,options) {
  if(options.target==='svg'){
    await page.evaluate(options=>window.renderFrame(options),options);
    return page.screenshot({omitBackground:!!options.alpha,scale:'css'});
  }
  const encoded=await page.evaluate(async options=>{
    await window.renderFrame(options);
    return document.querySelector('canvas').toDataURL('image/png').split(',')[1];
  },options);
  return Buffer.from(encoded,'base64');
}
