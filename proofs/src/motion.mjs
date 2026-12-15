export const clamp = x => Math.min(1, Math.max(0, x));
export const lerp = (a,b,x) => a + (b-a)*x;
export const phase = (t,start,duration) => clamp((t-start)/duration);
export const glide = x => x*x*(3-2*x);
export const snap = x => 1-(1-x)**3;
export const quantize = (x, steps = 4) => Math.floor(x*steps)/steps;
export const pointOn = (points, fraction) => {
  const lengths = points.slice(1).map(([x,y],i) => Math.hypot(x-points[i][0],y-points[i][1]));
  let remaining = clamp(fraction)*lengths.reduce((a,b) => a+b,0);
  for (let i=0;i<lengths.length;i++) {
    if (remaining <= lengths[i] || i === lengths.length-1) return points[i].map((v,j) => lerp(v,points[i+1][j],clamp(remaining / lengths[i])));
    remaining -= lengths[i];
  }
  return points[0];
};
export const linePath = points => points.map(([x,y],i) => `${i ? 'L':'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('');
