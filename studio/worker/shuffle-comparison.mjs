import {drawing} from '../../proofs/src/drawing.mjs';
import {shuffled, spaced, inspectOrder} from '../../proofs/src/models.mjs';
import {glide, lerp, phase} from '../../proofs/src/motion.mjs';

export const comparisonDuration = 22;
const ink = '#130f0c', yellow = '#ffd229', paper = '#fff0b2';
const colors = ['#e64942','#1467dd','#a456df','#269d59'];
const glyphs = [
  ['01110','11111','11111','11111','01110'],
  ['11111','11111','11111','11111','11111'],
  ['00100','01110','11111','01110','00100'],
  ['00100','00100','11111','00100','00100'],
];
const listener = [
  '00011111000','00100000100','01011111010','11011111011',
  '11010101011','11011111011','01011011010','00011111000',
  '00001110000','00111111100','01111111110',
];
const tracks = colors.flatMap((_,artist)=>Array.from({length:9},(_,i)=>({
  id:`${'ABCD'[artist]}${String(i+1).padStart(2,'0')}`, artist,
})));

const layouts = {
  portrait:{
    view:[1080,1920], left:85, heading:[340,114], headingGap:105,
    rack:[80,525,920,670,6,6], banks:[
      [80,550,425,275,3,3],[575,550,425,275,3,3],
      [80,895,425,275,3,3],[575,895,425,275,3,3]],
    comparisons:[[85,375,910,329,9,4],[85,825,910,329,9,4]],
    status:[85,1300], key:[85,1490,600,110], head:[710,1395,13], reply:[704,1568],
    title:['PLAYLIST_001'], conclusion:[85,1340,100,104],
    endLines:['WHAT FEELS RANDOM','ISN’T ALWAYS','PURELY RANDOM.'],
  },
  landscape:{
    view:[1920,1080], left:100, heading:[280,100], headingGap:96,
    rack:[630,225,1170,495,9,4], banks:[
      [630,260,250,415,3,3],[936,260,250,415,3,3],
      [1242,260,250,415,3,3],[1548,260,250,415,3,3]],
    comparisons:[[635,275,1160,220,12,3],[635,635,1160,220,12,3]],
    status:[635,829], key:[100,735,430,94], head:[100,508,12], reply:[263,570],
    title:['PLAYLIST','001'], conclusion:[100,354,79,85],
    endLines:['WHAT FEELS','RANDOM ISN’T','ALWAYS PURELY','RANDOM.'],
  },
};

export function comparisonOrders(seed) {
  const random = shuffled(tracks,seed);
  const constrained = spaced(random);
  return {tracks,random,constrained,randomStats:inspectOrder(random),constrainedStats:inspectOrder(constrained)};
}

function slot([x,y,w,h,columns,rows], index, snake=true) {
  const row=Math.floor(index/columns), step=index%columns;
  const column=snake && row%2 ? columns-step-1 : step;
  const width=w/columns,height=h/rows;
  return [x+(column+.5)*width,y+(row+.5)*height,width*.82,height*.79];
}

function bitmap(d,pattern,x,y,unit,color) {
  pattern.forEach((row,j)=>[...row].forEach((bit,i)=>{
    if(bit==='1')d.rect(x+i*unit,y+j*unit,unit,unit,color);
  }));
}

function tile(d,track,[x,y,w,h],large,highlight=false) {
  const inset=large?6:3;
  d.layer('track-'+track.id.toLowerCase(),track.id,()=>{
    if(highlight)d.layer('highlight','Highlight',()=>d.rect(x-w/2-6,y-h/2-6,w+13,h+13,'#fe8d34',ink,2),{elements:false});
    d.layer('tile','Tile',()=>{
      d.rect(x-w/2+inset,y-h/2+inset,w,h,ink);
      d.rect(x-w/2,y-h/2,w,h,paper,ink,large?3:2);
    });
    const pixel=Math.max(2,Math.floor(large?Math.min(w*.064,h/9):Math.min(w,h)/7));
    const left=large?x-w/2+Math.max(8,w*.14):x-2.5*pixel;
    d.layer('symbol','Artist symbol',()=>bitmap(d,glyphs[track.artist],left,y-2.5*pixel,pixel,colors[track.artist]),{elements:false});
    if(large)d.layer('label','Track label',()=>d.label(track.id,x+w*.40,y+7,Math.min(24,w*.23),ink,'SpaceMono','end'),{elements:false});
  });
}

function rail(d,box,snake=false) {
  const [x,y,w,h,columns,rows]=box;
  d.rect(x-8,y-9,w+16,h+18,'#f4ba21',ink,3);
  for(let row=1;row<rows;row++)d.rect(x,y+row*h/rows,w,1,'#7a542b');
  for(let col=1;col<columns;col++)d.rect(x+col*w/columns,y,1,h,'#7a542b');
  if(snake){
    for(let row=1;row<rows;row++){
      const edge=x+(row%2?w:0), joint=y+row*h/rows;
      d.path(`M${edge} ${joint-13} V${joint+12} m-6 -6 l6 6 l6 -6`,ink,3);
    }
  }
}

function readback(d,box,order,caption,stats,highlight) {
  const [x,y,w]=box;
  d.layer('captions','Captions',()=>{
    d.label(caption,x,y-33,32,ink,'Pixelify');
    d.label(`${stats.pairs.length} ADJACENT REPEATS`,x+w,y-33,25,ink,'SpaceMono','end');
  });
  d.layer('rack','Rack',()=>rail(d,box,true),{elements:false});
  for(const [i,track] of order.entries())tile(d,track,slot(box,i),false,highlight.has(i));
}

export function evaluateComparison(width,height,t,seed,heading) {
  const portrait=width<height;
  const layout=layouts[portrait?'portrait':'landscape'];
  const d=drawing(...layout.view);
  const {random,constrained,randomStats,constrainedStats}=comparisonOrders(seed);
  const cluster=new Set(randomStats.longest.length>1?randomStats.longest:[]);
  d.layer('background','Background',()=>d.rect(0,0,d.w,d.h,yellow));
  d.layer('dot-grid','Dot grid',()=>{
    for(let y=37;y<d.h;y+=36)for(let x=37;x<d.w;x+=36)d.rect(x,y,2,2,'#815c2a');
  },{elements:false});
  d.layer('header','Shuffle header',()=>{
    d.rect(layout.left,110,d.w-2*layout.left,4,ink);
    d.label('SHUFFLE LAB / PLAYBACK TEST',layout.left,93,33,ink,'Pixelify');
    d.label(`SEED ${seed.toString().padStart(4,'0')}`,d.w-layout.left,93,25,ink,'SpaceMono','end');
  });
  if(t>=17){
    d.layer('uniform','Uniform readback',()=>readback(d,layout.comparisons[0],random,'UNIFORM RANDOM SHUFFLE',randomStats,cluster));
    d.layer('constrained','Constrained readback',()=>readback(d,layout.comparisons[1],constrained,'CONSTRAINED SHUFFLE',constrainedStats,new Set()));
    const [x,y,size,gap]=layout.conclusion;
    d.layer('conclusion','Conclusion',()=>layout.endLines.forEach((line,i)=>d.label(line,x,y+i*gap,size,ink,'Anton')));
    return d;
  }
  const [base,size]=layout.heading;
  const title=t<4?layout.title:heading[portrait?'portrait':'landscape'];
  d.layer(t<4?'playlist-title':'shuffle-title','Headline',()=>title.forEach((line,i)=>d.label(line,layout.left,base+i*layout.headingGap,size,ink,'Anton')));
  if(t<4){
    layout.banks.forEach((box,artist)=>{
      d.layer('bank-'+artist,`Artist ${'ABCD'[artist]} rack`,()=>{
        d.label(`ARTIST ${'ABCD'[artist]}`,box[0],box[1]-19,31,ink,'Pixelify');
        d.layer('rack','Rack',()=>rail(d,box),{elements:false});
      });
    });
  }else{
    d.layer('rack','Playback rack',()=>rail(d,layout.rack,true),{elements:false});
    const [x,y]=layout.rack;
    d.layer(t<12?'uniform-label':'constrained-label','Rack label',()=>d.label(t<12?'PLAYBACK ORDER  /  UNIFORM':'PLAYBACK ORDER  /  CONSTRAINED',x,y-24,30,ink,'Pixelify'));
  }
  tracks.forEach((track,index)=>{
    const randomIndex=random.indexOf(track);
    const constrainedIndex=constrained.indexOf(track);
    const bank=slot(layout.banks[track.artist],index%9,false);
    const first=slot(layout.rack,randomIndex);
    const last=slot(layout.rack,constrainedIndex);
    const delay=(index%9)*.045;
    if(t<4){
      if(t<delay)return;
      const arrive=glide(phase(t,delay,.75));
      tile(d,track,[bank[0],bank[1]+65*(1-arrive),bank[2],bank[3]],true);
    }else if(t<12){
      const progress=glide(phase(t,4+delay,1.75));
      tile(d,track,bank.map((n,i)=>lerp(n,first[i],progress)),true,t>=6.25&&cluster.has(randomIndex));
    }else{
      const progress=glide(phase(t,12+delay,2.50));
      tile(d,track,first.map((n,i)=>lerp(n,last[i],progress)),true);
    }
  });
  const [x,y]=layout.status;
  const line=t<4?'36 SONGS / 4 ARTISTS':t<12?'RANDOM ≠ EVENLY DISTRIBUTED':'REDUCE ARTIST REPETITION';
  const mode=t<4?'playlist':t<12?'uniform':'constrained';
  d.layer(`${mode}-message`,'Explanation',()=>d.label(line,x,y,portrait?57:55,ink,'Barlow'));
  if(t>=6.25&&t<12){
    d.layer('cluster-count','Cluster count',()=>d.label(`${randomStats.longest.length} IN A ROW  /  ONE SEEDED EXAMPLE`,x,y+54,27,ink,'SpaceMono'));
  }else if(t>=15){
    d.layer('repeats','Repeat count',()=>d.label(`${constrainedStats.pairs.length} ADJACENT REPEATS`,x,y+54,27,ink,'SpaceMono'));
  }
  const [bx,by,bw,bh]=layout.key;
  const key=t<4?'SHUFFLE':t<12?'UNIFORM SHUFFLE':'CONSTRAINT ENABLED';
  d.layer(`${mode}-switch`,'Shuffle switch',()=>{
    d.rect(bx+9,by+9,bw,bh,ink);
    d.rect(bx,by,bw,bh,t>=12?'#f1f378':paper,ink,4);
    d.label(key,bx+bw/2,by+bh*.65,portrait?42:35,ink,'Pixelify','middle');
  });
  if(t>=9&&t<12){
    d.layer('listener','Listener',()=>bitmap(d,listener,...layout.head,ink),{elements:false});
    const [rx,ry]=layout.reply;
    d.layer('reaction','Reaction',()=>d.label('again??',rx,ry,42,ink,'Pixelify'));
  }
  return d;
}
