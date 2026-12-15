import {tracks, shuffled, spaced, inspectOrder} from './models.mjs';
import {phase, glide, snap, quantize} from './motion.mjs';

export const palettes = {
  arcade: {ground:'#ffda20', ink:'#201448', panel:'#fff4a9', grid:'#edc922', track:['#a998ff','#fa866f','#82d4f0','#bde749'], focus:'#7423cb', tag:'#201448', tagInk:'#fff4a9'},
  workshop: {ground:'#d9f0fc', ink:'#132a43', panel:'#eef9ff', grid:'#c5e1f2', track:['#b5c7fb','#febea8','#78dced','#eddb8b'], focus:'#184ece', tag:'#184ece', tagInk:'#ffffff'},
  exhibit: {ground:'#f8f2e6', ink:'#201d1a', panel:'#fffaf0', grid:null, track:['#f8f2e6','#f8f2e6','#f8f2e6','#f8f2e6'], focus:'#a62c20', tag:'#a62c20', tagInk:'#ffffff'},
};

export function grid(d, color, step, inset = 0, dots = false) {
  if (!color) return;
  for (let x = inset; x < d.w-inset; x += step) {
    if (dots) {
      for (let y = inset; y < d.h-inset; y+=step) d.circle(x,y,1.8,color);
    } else d.path(`M${x} ${inset}V${d.h-inset}`,color,2);
  }
  if (!dots) for (let y = inset; y<d.h-inset; y+=step) d.path(`M${inset} ${y}H${d.w-inset}`,color,2);
}

export function token(d, track, x, y, r, p, family, ring = false) {
  const exhibit = family === 'exhibit';
  if (ring) d.circle(x,y,r+10,'none',p.focus,5);
  if (family === 'arcade') d.rect(x-r+4,y-r+7,2*r,2*r,p.ink,null,0,r*0.37);
  if (family === 'workshop') d.circle(x+4,y+6,r,'#9abdd0');
  if (family === 'arcade') d.rect(x-r,y-r,2*r,2*r,p.track[track.artist],p.ink,3.4,r*0.37);
  else d.circle(x,y,r,p.track[track.artist],p.ink,exhibit?2.2:3.4);
  d.label(track.id,x,y+r*.21,r*.77,p.ink,exhibit?'Barlow':'SpaceMono','middle');
}

const beatTitle = {
  original:'The playlist',
  random:'A random order',
  cluster:'Random can clump',
  spread:'Spread on purpose',
};

export function drawShuffle(d, t, options) {
  const {family='arcade', motion='hybrid', seed=27, alpha=false, revision=2, heading} = options;
  const p = palettes[family] ?? palettes.arcade;
  const portrait = d.w < d.h;
  const original = tracks;
  const random = shuffled(original,seed);
  const spread = spaced(original);
  const index = inspectOrder(random);
  const stage = t < 1.35 ? 'original' : t < 3.5 ? 'random' : t < 5.8 ? 'cluster' : 'spread';
  const current = stage === 'original' ? original : stage === 'spread' ? spread : random;
  const previous = stage === 'spread' ? random : original;
  const wait = stage === 'spread' ? 5.8 : 1.35;
  const exhibit = family === 'exhibit';
  const arcade = family === 'arcade';
  const face = arcade ? 'Anton' : 'Barlow';
  const margin = portrait ? 84 : 108;
  if (!alpha) {
    d.rect(0,0,d.w,d.h,p.ground);
    grid(d,p.grid,portrait ? 67 : 64,0);
  }
  const px = portrait ? 84 : 862;
  const py = portrait ? 626 : 171;
  const bw = portrait ? 900 : 940;
  const bh = portrait ? 760 : 735;
  const cols = portrait ? 6 : 9;
  const lanes = portrait ? 6 : 4;
  const dx = portrait ? 133 : 94;
  const dy = portrait ? (revision === 1 ? 104 : 98) : 116;
  const gx = px + (bw - (cols-1)*dx)/2;
  const gy = py + (portrait ? (revision === 1 ? 144 : 141) : 168);
  if (!exhibit) {
    if (arcade) d.rect(px+13,py+14,bw,bh,p.ink,null,0,21);
    d.rect(px,py,bw,bh,p.panel,p.ink,arcade ? 5:3,arcade?21:3);
    d.path(`M${px+25} ${py+86}H${px+bw-25}`,p.ink,2);
  } else {
    d.path(`M${px} ${py+86}H${px+bw}M${px} ${py+bh-28}H${px+bw}`,p.ink,2);
  }

  d.path(`M${margin} ${portrait?154:161}H${portrait?982:760}`,p.ink,3);
  d.label('SHUFFLE EXPERIMENT',margin,portrait?131:134,portrait?35:34,p.ink,'SpaceMono');
  if (portrait) {
    d.label(heading?.portrait[0] ?? 'DOES THIS LOOK',margin,328,115,p.ink,face);
    d.label(heading?.portrait[1] ?? 'RANDOM?',margin,490,149,p.ink,face);
  } else {
    d.label(heading?.landscape[0] ?? 'DOES THIS',margin,357,118,p.ink,face);
    d.label(heading?.landscape[1] ?? 'LOOK',margin,493,117,p.ink,face);
    d.label(heading?.landscape[2] ?? 'RANDOM?',margin,638,134,p.ink,face);
  }
  d.label(beatTitle[stage],px+30,py+61,43,p.ink,'Barlow');
  d.label('36 TRACKS',px+bw-30,py+59,30,p.ink,'SpaceMono','end');
  const r = portrait ? 37 : 35;
  // Close the whole old order before revealing the new one. Stable IDs and
  // mutually exclusive orders keep a track from appearing twice mid-beat.
  for (let cell=0;cell<cols*lanes;cell++) {
    const col = cell % cols;
    const row = Math.floor(cell/cols);
    const old = stage !== 'original' && t < wait + .39;
    const offset = (col+row)*.014;
    const progress = old ? phase(t,wait+offset,.21) : phase(t,wait+.39+offset,.33);
    const step = motion === 'stepped' ? quantize(progress,4) : progress;
    const hit = stage === 'cluster' && index.longest.includes(cell);
    const shrink = stage === 'original' ? 1 : old ? 1-glide(step) : snap(step);
    if (shrink > .028) token(d,old?previous[cell]:current[cell],gx+col*dx,gy+row*dy,r*shrink,p,family,hit);
  }
  const fy = py + bh - 45;
  const stat = stage === 'cluster' ? `${index.pairs.length} same-artist neighbors`
    : stage === 'spread' ? `${inspectOrder(spread).pairs.length} same-artist neighbors`
    : 'A–D = artists';
  d.label(stat,px+30,fy,portrait?36:38,stage==='cluster'?p.focus:p.ink,'Barlow');
  if (stage==='cluster') d.label(`${index.longest.length} in a row`,px+bw-30,fy,36,p.focus,'Barlow','end');
  const caption = {
    original:['Same 36 tracks.','Four different artists.'],
    random:['Every track appears','exactly once.'],
    cluster:['An unbiased shuffle','can put artists together.'],
    spread:['Artist spacing is a rule.','An illustrative comparison.'],
  }[stage];
  const cy = portrait ? 1500 : 748;
  d.rect(margin,cy-47,10,121,p.tag);
  d.label(caption[0],margin+30,cy,portrait?49:44,p.ink,'Barlow');
  d.label(caption[1],margin+30,cy+59,portrait?49:44,p.ink,'Barlow');
  if (stage === 'cluster' || stage === 'spread') {
    const y = portrait ? 1692 : 954;
    d.label(stage === 'cluster' ? 'ILLUSTRATIVE SEED' : 'ILLUSTRATIVE SPACING RULE',margin,y,32,p.ink,'SpaceMono');
  }
  if (revision === 1 && stage === 'cluster') {
    // Archived high-density pass. Its persistent verdict competed with the data.
    const y = portrait ? 1780 : 1030;
    d.rect(margin,y-53,530,67,p.tag);
    d.label('RANDOMNESS INSPECTOR',margin+22,y-5,34,p.tagInk,'SpaceMono');
  }
}
