import {grid} from './shuffle.mjs';
import {drawTransferRelay} from './transfer-relay.mjs';
import {signals, transferModel} from './models.mjs';
import {glide, phase, lerp, linePath, pointOn} from './motion.mjs';

const ink = '#15253e';
const caps = (d,label,x,y,color,size=32) => d.label(label,x,y,size,color,'SpaceMono');
const lines = (d,parts,x,y,size,color,font='Barlow') =>
  parts.forEach((part,i) => d.label(part,x,y+i*size*1.02,size,color,font));

function note(d, text, y, color, left=86) {
  d.label(text,left,y,37,color,'Barlow');
}

export function drawBank(d,t,{revision=3,variant='dark'}={}) {
  if(revision>=3) return drawTransferRelay(d,t);
  drawBankPrevious(d,t,revision,variant);
}

function drawBankPrevious(d,t,revision,variant) {
  const tall=d.w<d.h;
  const light=variant==='light';
  const bg=light?'#f4f2e8':'#15182a';
  const surface=light?'#ffffff':'#242940';
  const fg=light?'#181e32':'#fff4df';
  const subtle=light?'#63677a':'#b4b8cb';
  const instruction=light?'#5932a3':'#d2a7ff';
  const settlement=light?'#226142':'#bde285';
  const model=transferModel();
  const posted=t>=3.6;
  const settled=t>=6.15;
  const cardW=tall?720:425, cardH=tall?205:239;
  const x1=tall?96:792, x2=tall?96:1346, y1=tall?536:247, y2=tall?983:247;
  const split=tall?1361:683;
  d.rect(0,0,d.w,d.h,bg);
  grid(d,light?'#ded7ca':'#373b51',52,26,true);
  caps(d,'INTERBANK TRANSFER',86,tall?154:133,instruction);
  lines(d,tall?['SEND','₦500']:['SEND','₦500'],86,tall?311:335,tall?140:156,fg,'Anton');
  const route = tall
    ? [[455,y1+cardH],[455,y1+cardH+55],[812,y1+cardH+55],[812,y2-54],[455,y2-54],[455,y2]]
    : [[x1+cardW,y1+117],[x1+cardW+39,y1+117],[x1+cardW+39,y1-35],[x2-39,y1-35],[x2-39,y1+117],[x2,y1+117]];
  d.path(linePath(route),instruction,5,'none',[12,12]);
  if (t>=.55 && t<3.6) {
    const [x,y]=pointOn(route,glide(phase(t,.55,2.55)));
    d.rect(x-16,y-16,32,32,instruction,bg,4,4);
  }
  if (tall) {
    caps(d,'PAYMENT',98,855,instruction);
    caps(d,'INSTRUCTION',98,897,instruction);
  } else caps(d,'PAYMENT INSTRUCTION',x1+110,170,instruction);
  for (const [i,x,y] of [[0,x1,y1],[1,x2,y2]]) {
    d.rect(x,y,cardW,cardH,surface,subtle,2,18);
    const [portX,portY] = i===0 ? route[0] : route.at(-1);
    d.circle(portX,portY,11,bg,instruction,4);
    const amount = posted ? model.after[i] : model.before[i];
    caps(d,i===0?'SENDER DEPOSIT':'RECIPIENT DEPOSIT',x+33,y+58,subtle,30);
    d.label(`₦${amount.toLocaleString('en-NG')}`,x+33,y+155,tall?83:84,fg,'Barlow');
    if(posted) d.label(i===0?'−₦500':'+₦500',x+cardW-32,y+cardH-26,41,settlement,'Barlow','end');
  }
  const sx=tall?96:792;
  d.path(`M${sx} ${split-50}H${tall?924:1771}`,settlement,3);
  caps(d,revision===1?'SETTLEMENT':(settled?'LATER • BANKS SETTLE':'CUSTOMER BALANCE ≠ SETTLEMENT'),sx,split,settlement,tall?30:33);
  const settleText = settled ? 'Bank A settles ₦500 with Bank B.' : posted ? 'Recipient credited. Settlement is pending.' : 'The instruction travels between banks.';
  note(d,settleText,split+70,fg,sx);
  const y=tall?1694:960;
  caps(d,'SIMPLIFIED MODEL • NO FEES',86,y,subtle,tall?27:31);
}

export function drawVoice(d,t,{revision=2}={}) {
  const tall=d.w<d.h;
  const background='#dbf0fc';
  const paper='#fffaf0';
  const air='#1d52ce';
  const internal='#a13622';
  const playback=t>=5.2;
  const both=t>=2.4&&!playback;
  const x=tall?426:1320, y=tall?811:476;
  d.rect(0,0,d.w,d.h,background);
  grid(d,'#c4dfee',tall?64:52);
  caps(d,'HOW YOU HEAR YOUR VOICE',86,tall?141:130,ink,tall?30:32);
  lines(d,playback?['HEARING','PLAYBACK']:['HEARING','YOURSELF'],86,tall?302:351,tall?126:143,ink,'Anton');
  const path = (a,b,coords) => coords.map((v,i)=>v+(i%2?b:a));
  const [h0,h1,h2,h3,h4,h5,h6,h7,h8,h9,h10,h11]=path(x,y,[-208,288,-162,70,-208,-160,18,-233,174,-106,194,94]);
  d.path(`M${h0} ${h1} L${h2} ${h3} C${h4} ${h5} ${h6} ${h7} ${h8} ${h9} L${x+208} ${y-42} L${x+245} ${y+23} L${x+192} ${y+36} L${h10} ${h11} Q${x+188} ${y+160} ${x+88} ${y+144} L${x+46} ${y+290} Z`,ink,6,paper);
  d.path(`M${x-28} ${y+5}q-22 -39 -52 -14q-24 24 2 53q15 13 23 -8`,ink,6);
  d.circle(x+154,y-59,8,ink);
  d.path(`M${x+169} ${y+97}h25`,ink,6);
  const ear=[x-50,y+28], voice=[x+92,y+150], mouth=[x+196,y+79];
  const mic=[x+340,y+163];
  const originalAirRoute=[mouth,[x+276,y+64],[x+276,y-224],[x-82,y-224],[x-82,y-27],ear];
  const revisedAirRoute=[mouth,[x+249,y+64],[x+279,y+12],[x+297,y-46],[x+295,y-112],[x+266,y-170],[x+215,y-216],[x+153,y-247],[x+83,y-258],[x+6,y-246],[x-64,y-214],[x-116,y-163],[x-135,y-96],[x-117,y-36],[x-86,y-3],ear];
  const airRoute = revision === 1 ? originalAirRoute : revisedAirRoute;
  const boneRoute=[voice,[x+31,y+137],[x-26,y+107],ear];
  const recordRoute=[mouth,[x+270,y+112],mic];
  const playbackRoute=[mic,[x+302,y+105],...airRoute.slice(2)];
  const routes=playback ? [[playbackRoute,air,5.2]] :
    [[airRoute,air,.52],[recordRoute,air,1.12],...(both?[[boneRoute,internal,2.4]]:[])];
  routes.forEach(([points,c,start])=>{
    d.path(linePath(points),c,7,'none',c===internal?[]:[12,12]);
    const u=glide(phase(t,start,1));
    if(u<1 && t>=start) {
      const [bx,by]=pointOn(points,u);
      d.circle(bx,by,12,c,paper,3);
    }
  });
  d.circle(...ear,11,paper,ink,4);
  if (!playback) d.circle(...voice,10,internal);
  if (playback) {
    d.rect(mic[0]-39,mic[1]-34,54,68,paper,ink,5,4);
    d.path(`M${mic[0]+15} ${mic[1]-20}l32 -20v80l-32 -20Z`,ink,5,paper);
  } else {
    d.rect(mic[0]-17,mic[1]-44,34,62,paper,ink,5,17);
    d.path(`M${mic[0]-28} ${mic[1]-9}v18a28 28 0 0 0 56 0v-18m-28 44v29m-27 0h54`,ink,5);
  }
  d.label(playback?'Speaker':'Mic',mic[0],mic[1]+106,42,ink,'Barlow','middle');
  const ly=tall?1295:832;
  const rx=tall?86:975;
  d.path(`M${rx} ${ly-13}h74`,air,7,'none',[11,10]);
  d.label('Air',rx+99,ly,52,air,'Barlow');
  if (both || revision===1) {
    d.path(`M${rx} ${ly+58}h74`,internal,7);
    d.label('Bone and tissue',rx+99,ly+71,52,internal,'Barlow');
  }
  const foot=tall?1533:826;
  const explanation=playback
    ? ['Playback reaches your ear','through the air.']
    : both ? ['Two paths reach your ear','while you speak.'] : ['Air carries your voice','to your ear and the mic.'];
  lines(d,explanation,86,foot,45,ink);
  caps(d,'SCHEMATIC PATHS',86,tall?1720:989,ink,29);
}

export function drawAnc(d,t,{revision=2, mismatch=135, amplitude=1, frequency=2}={}) {
  const tall=d.w<d.h;
  const bg='#f4d423', black='#191918', panel='#1d2525';
  const noise='#f4d423', control='#88def2', sum='#eff7ec';
  const active=t>=1.5;
  const comparison=t>=5.0;
  const amount = active ? 1 : 0;
  const angle=lerp(180,mismatch,glide(phase(t,5.0,1.08)));
  const data=signals({phase:angle, amplitude:amount*amplitude, frequency});
  const x=tall?90:800, y=tall?534:151, w=tall?900:1008, h=tall?811:784;
  d.rect(0,0,d.w,d.h,bg);
  d.path(`M86 ${tall?177:164}H${tall?986:711}`,black,4);
  caps(d,'SIGNAL TEST',86,tall?142:135,black,33);
  lines(d,tall?['CANCEL','THE NOISE']:['CANCEL','THE','NOISE'],86,tall?323:348,tall?116:151,black,'Anton');
  d.rect(x+10,y+14,w,h,black,null,0,30);
  d.rect(x,y,w,h,panel,black,4,29);
  const ax=x+37, end=x+w-41;
  const labels=['Noise','Opposing signal','Sum at the ear'];
  const colors=[noise,control,sum];
  const vals=['a','b','sum'];
  for(let i=0;i<3;i++) {
    const row=y+39+i*235;
    const baseline=row+139;
    d.label(labels[i],ax,row+47,45,colors[i],'Barlow');
    d.path(`M${ax} ${baseline}H${end}`, '#65736e',2,'none',[7,10]);
    const trace=data.map(({t,...sample})=>[lerp(ax,end,t),baseline-sample[vals[i]]*42]);
    if(i!==1 || active) d.path(linePath(trace),colors[i],6);
  }
  d.path(`M${ax} ${y+h-57}H${end-2}l-10 -6m10 6l-10 6`,sum,3);
  d.label('Time',end,y+h-21,32,sum,'Barlow','end');
  const captionY=tall?1481:855;
  const state=!active?'One wave':comparison && mismatch!==180?'Phase mismatch':'Opposite phase';
  d.label(state,86,captionY,63,black,'Barlow');
  const detail=!active ? 'Noise reaches the ear.' : comparison && mismatch!==180 ? `${Math.round(angle)}° • some noise remains` : `180° • ${amplitude===1 ? 'ideal cancellation' : 'amplitude mismatch'}`;
  d.label(detail,86,captionY+62,tall?46:40,black,'Barlow');
  caps(d,revision===1?'SOLUTION: MORE NOISE':'IDEALIZED AT ONE POINT',86,tall?1690:1014,black,tall?30:28);
}
