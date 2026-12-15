import {transferModel} from './models.mjs';
import {glide, phase, snap} from './motion.mjs';

const black = '#000000';
const paper = '#f8f4e6';
const signal = '#ffdc22';
const track = '#4f4c3d';
const dots = '#272727';
const glyphs = {
  '₦': ['100001','110001','101001','111111','100101','111111','100011','100001'],
  0: ['01110','11001','10011','10101','11001','10001','10011','01110'],
  1: ['00100','01100','00100','00100','00100','00100','00100','01110'],
  2: ['01110','11011','00001','00010','00100','01000','10000','11111'],
  3: ['11110','00001','00001','01110','00001','00001','00001','11110'],
  4: ['00010','00110','01010','10010','11111','00010','00010','00010'],
  5: ['11111','10000','10000','11110','00011','00001','11011','01110'],
  6: ['00110','01000','10000','11110','10001','10001','10001','01110'],
  7: ['11111','00001','00010','00010','00100','00100','01000','01000'],
  8: ['01110','10001','10001','01110','10001','10001','10001','01110'],
  9: ['01110','10001','10001','10001','01111','00001','00010','01100'],
  ',': ['00','00','00','00','00','00','01','10'],
};

const layouts = {
  portrait: {
    title: [84, 320, 498, 142, 156],
    rule: [84, 572, 972],
    registerTitle: [84, 651],
    ledgers: [[84,749],[84,1116]],
    rail: {x: 826, y: 819, end: 1204, vertical: true},
    status: [84,1402,888],
    foot: [84,1694],
  },
  landscape: {
    title: [96, 342, 500, 128, 146],
    rule: [96, 572, 654],
    registerTitle: [760, 240],
    ledgers: [[760,355],[1360,355]],
    rail: {x: 876, y: 654, end: 1516, vertical: false},
    status: [96,680,558],
    foot: [96,968],
  },
};

export const transferBeats = {dispatch: 0.55, post: 3.6, settle: 6.15};

function display(d, value, x, y, unit, color) {
  const digits = `₦${value.toLocaleString('en-NG')}`;
  for (const digit of digits) {
    const glyph = glyphs[digit];
    glyph.forEach((row, i) => {
      for (const run of row.matchAll(/1+/g)) {
        d.rect(x + run.index * unit, y + i * unit, run[0].length * unit, unit, color);
      }
    });
    x += (glyph[0].length + 1) * unit;
  }
}

function railMarks(d, rail) {
  const {x,y,end,vertical} = rail;
  const length = end - (vertical ? y : x);
  for(let offset=0;offset<=length;offset+=20) {
    const cx = vertical ? x : x+offset;
    const cy = vertical ? y+offset : y;
    if (vertical) d.rect(cx-24,cy,54,5,track);
    else d.rect(cx,cy-24,5,54,track);
  }
  for(const [cx,cy] of vertical ? [[x,y],[x,end]] : [[x,y],[end,y]]) {
    d.rect(cx-36,cy-12,72,24,signal);
    d.rect(cx-12,cy-6,24,12,black);
  }
}

function ticket(d,x,y) {
  // Six-pixel corner cuts and two perforations make a readable physical token.
  d.rect(x-96,y-38,192,76,signal);
  d.rect(x-102,y-32,204,64,signal);
  d.rect(x-105,y-9,18,18,black);
  d.rect(x+87,y-9,18,18,black);
  d.label('MSG',x,y+14,40,black,'Pixelify','middle');
}

function ledger(d,x,y,name,amount,delta,showDelta,postTime) {
  d.label(name,x,y,43,paper,'Barlow');
  display(d,amount,x,y+32,12,paper);
  if (showDelta && postTime<1) {
    // A short block wipe reveals the posted balance in place.
    const covered=Math.round(440*(1-snap(postTime))/8)*8;
    d.rect(x+440-covered,y+32,covered,96,signal);
  }
  if (showDelta) d.label(delta,x,y+177,38,signal,'SpaceMono');
}

function status(d,t,model,[x,y,width]) {
  const posted=t>=transferBeats.post, settled=t>=transferBeats.settle;
  const label=settled?'BANKS SETTLE LATER':posted?'RECIPIENT CREDITED':'A MESSAGE GOES FIRST';
  const caption = settled
    ? `Bank A settles ₦${model.obligation} with Bank B.`
    : posted ? 'The banks still have to settle.' : 'Bank A sends a payment instruction.';
  const rule=settled?width:10;
  d.rect(x,y,rule,69,signal);
  d.label(label,x+26,y+50,48,settled?black:signal,'Barlow');
  d.label(caption,x,y+129,44,paper,'Barlow');
}

export function drawTransferRelay(d,t) {
  const tall=d.w<d.h;
  const layout=layouts[tall?'portrait':'landscape'];
  const model=transferModel();
  const posted=t>=transferBeats.post;
  const live=t>=transferBeats.dispatch&&!posted;
  const changes=posted?model.after:model.before;
  const postTime=phase(t,transferBeats.post,.27);
  d.rect(0,0,d.w,d.h,black);
  for(let y=24;y<d.h;y+=36) {
    for(let x=24;x<d.w;x+=36) d.rect(x,y,4,4,dots);
  }
  const [tx,top,bottom,titleSize,amountSize]=layout.title;
  d.label('INTERBANK TRANSFER',tx,tall?151:136,32,signal,'SpaceMono');
  d.label('WHERE DOES',tx,top,titleSize,paper,'Anton');
  d.label(`₦${model.amount} GO?`,tx,bottom,amountSize,signal,'Anton');
  const [left,y,right]=layout.rule;
  d.rect(left,y,right-left,4,signal);
  d.label('CUSTOMER DEPOSITS',...layout.registerTitle,34,paper,'SpaceMono');
  ledger(d,...layout.ledgers[0],'BANK A / SENDER',changes[0],`−₦${model.amount}`,posted,postTime);
  ledger(d,...layout.ledgers[1],'BANK B / RECIPIENT',changes[1],`+₦${model.amount}`,posted,postTime);
  railMarks(d,layout.rail);
  if(live) {
    const {x,y,end,vertical}=layout.rail;
    const move=glide(phase(t,transferBeats.dispatch+.12,2.45));
    const length=end-(vertical?y:x);
    const offset=Math.round(move*length/8)*8;
    ticket(d,vertical?x:x+offset,vertical?y+offset:y);
  }
  status(d,t,model,layout.status);
  d.label('SIMPLIFIED MODEL / NO FEES',...layout.foot,28,paper,'SpaceMono');
}
