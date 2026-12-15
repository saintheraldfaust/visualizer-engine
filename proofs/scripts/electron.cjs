const {app,BrowserWindow}=require('electron');
const readline=require('node:readline');
const target = process.argv.find(arg=>arg.startsWith('http://127.0.0.1:'));
const emit=value=>process.stdout.write(JSON.stringify(value)+'\n');
app.whenReady().then(async()=>{
  const start=performance.now();
  const window = new BrowserWindow({
    width:1080,height:1920,show:false,
    webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,backgroundThrottling:false},
  });
  const web = window.webContents;
  web.session.webRequest.onBeforeRequest((details,callback)=>{
    const allowed=details.url.startsWith(new URL(target).origin+'/');
    callback({cancel:!allowed});
  });
  web.setWindowOpenHandler(()=>({action:'deny'}));
  await window.loadURL(target);
  await web.executeJavaScript('window.proofReady.then(()=>true)');
  emit({ready:true,version:`Electron ${process.versions.electron} / Chromium ${process.versions.chrome}`,bootMs:performance.now()-start});
  for await (const line of readline.createInterface({input:process.stdin,terminal:false})){
    try {
      const data=JSON.parse(line);
      emit(await web.executeJavaScript(`window.runProof(${JSON.stringify(data)})`));
    } catch(err){emit({error:err.message});}
  }
  app.quit();
}).catch(err=>{emit({error:err.message});app.exit(1);});
