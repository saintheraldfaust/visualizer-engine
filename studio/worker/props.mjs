import catalog from '../images/props/catalog.json';

// Atlas coordinates in source pixels. Register the dial axle or lamp bulb
// independently of the silhouette so ornaments don't shift the mechanism.
const props=new Map();
function register(name,image,crop,px,py){
  const [x,y,w,h]=crop;
  if(!/^[a-z0-9-]{1,64}$/.test(name)||props.has(name)||crop.length!==4||
    ![x,y,w,h,px,py].every(Number.isInteger)||w<=0||h<=0||x<0||y<0||x+w>image.width||y+h>image.height||px<x||px>x+w||py<y||py>y+h)
    throw Error('Invalid prop registration: '+name);
  props.set(name,{image,crop,dx:px-x,dy:py-y});
}

// The bundler resolves this import to local PNGs. A scene can only name
// registered items and never supplies paths or image data.
export const propsReady=Promise.all(Object.entries(catalog).map(async ([sheet,items])=>{
  const atlas=new Image();
  atlas.src=(await import(`../images/props/${sheet}.png`)).default;
  await atlas.decode();
  for(const [name,{crop,pivot,cool}] of Object.entries(items)){
    register(name,atlas,crop,...pivot);
    if(cool)await coolVariant(atlas,crop,pivot,cool);
  }
}));

async function coolVariant(atlas,crop,[px,py],{name,region}){
  // Cache a second lighting state. Keep the original enamel highlights,
  // halftone shading, ink and alpha. Only the shade and bulb change hue.
  const [x,y,w,h]=crop;
  const [left,top,width,height]=region;
  if(region.length!==4||!region.every(Number.isInteger)||left<0||top<0||
    width<=0||height<=0||left+width>w||top+height>h)throw Error('Invalid lighting region: '+name);
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(atlas,...crop,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h);
  const data=pixels.data;
  for(let j=top;j<top+height;j++)for(let i=left;i<left+width;i++){
    const n=(j*w+i)*4;
    const [r,g,b]=[data[n],data[n+1],data[n+2]];
    if(r<=b||g<b)continue;
    data[n]=b*.76;
    data[n+1]=g*.86;
    data[n+2]=r;
  }
  ctx.putImageData(pixels,0,0);
  register(name,await createImageBitmap(canvas),[0,0,w,h],px-x,py-y);
}

export function prop(d,name,x,y,width,angle){
  const entry=props.get(name);
  if(!entry)throw Error('Unknown prop: '+String(name).slice(0,40));
  const {image,crop,dx,dy}=entry;
  const scale=width/crop[2];
  d.bitmap(image,crop,x-dx*scale,y-dy*scale,width,crop[3]*scale);
  if(angle){
    const m=new DOMMatrix().translate(x,y).rotate(angle).translate(-x,-y);
    d.marks.at(-1).matrix=[m.a,m.b,m.c,m.d,m.e,m.f];
  }
}
