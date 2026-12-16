import p0 from '@phosphor-icons/core/assets/duotone/camera-duotone.svg';
import p1 from '@phosphor-icons/core/assets/duotone/headphones-duotone.svg';
import p2 from '@phosphor-icons/core/assets/duotone/game-controller-duotone.svg';
import p3 from '@phosphor-icons/core/assets/duotone/rocket-launch-duotone.svg';
import p4 from '@phosphor-icons/core/assets/duotone/alarm-duotone.svg';
import p5 from '@phosphor-icons/core/assets/duotone/magnet-duotone.svg';
import p6 from '@phosphor-icons/core/assets/duotone/planet-duotone.svg';
import p7 from '@phosphor-icons/core/assets/duotone/lightbulb-duotone.svg';
import p8 from '@phosphor-icons/core/assets/duotone/radio-duotone.svg';
import p9 from '@phosphor-icons/core/assets/duotone/binoculars-duotone.svg';
import p10 from '@phosphor-icons/core/assets/duotone/microphone-duotone.svg';
import p11 from '@phosphor-icons/core/assets/duotone/bicycle-duotone.svg';
const models=[p0,p1,p2,p3,p4,p5,p6,p7,p8,p9,p10,p11];
import svgpath from 'svgpath';

// Phosphor duotones have a solid underlay and a separate ink plate.
// Use geometry from the installed package only. Never parse model markup.
const plates=models.map(svg=>{
  const paths=[...svg.matchAll(/<path d="([^"]+)"/g)].map(m=>m[1]);
  if(paths.length!==2)throw Error('Expected a two-plate illustration');
  return paths;
});
export function instrument(d,index,x,y,u,turn,color,accent,ink,sw){
  const [base,lines]=plates[index];
  const path=(v,dx=0,dy=0)=>svgpath(v).translate(-128,-128).rotate(turn)
    .scale(u*.37).translate(x+dx,y+dy).round(3).toString();
  d.path(path(base,u*3,u*4),'#101016',sw,accent);
  d.path(path(base),ink,sw,color);
  // Preserve internal detail when light paint meets the dark player.
  if(ink!=='#101016')d.path(path(lines),'#101016',sw*1.85,'#101016');
  d.path(path(lines),ink,sw*.2,ink);
}
