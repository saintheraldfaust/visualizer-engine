import {drawing,paintCanvas} from '../../proofs/src/drawing.mjs';
import {drawAsset} from './assets.mjs';

export function proofImage(a){
  const sheet=document.createElement('canvas');
  sheet.width=900;sheet.height=364;
  const ctx=sheet.getContext('2d');
  const background=a.environment==='workshop'?'#f5fbff':'#151515';
  ctx.fillStyle=background;
  ctx.fillRect(0,0,sheet.width,sheet.height);
  const tile=document.createElement('canvas');
  tile.width=500;tile.height=300;
  for(const [i,time] of [0,.62,1.42,1.8].entries()){
    const d=drawing(500,300);
    d.rect(0,0,500,300,background);
    const wide=a.kind==='narrative';
    drawAsset(d,a,...(wide?[40,70,420,160]:[26,26,448,248]),time,'#70d7ff','A small change makes a big difference.');
    paintCanvas(tile,d);
    if(i===0)ctx.drawImage(tile,0,32);
    else if(i===3)ctx.drawImage(tile,645,270,110,66);
    else ctx.drawImage(tile,590,10+(i-1)*130,220,132);
  }
  return sheet.toDataURL('image/png').split(',')[1];
}
