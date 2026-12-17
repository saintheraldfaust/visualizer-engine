const weights = {Anton: 400, Barlow: 700, BarlowMedium: 500, SpaceMono: 400, Pixelify: 400};

export function drawing(w, h) {
  const marks = [];
  const layers = {};
  const stack = [];
  const indexes = new Map();
  const add = mark => {
    if(stack.length){
      const parent=stack.at(-1);
      const index=indexes.get(parent)??0;
      indexes.set(parent,index+1);
      mark.layer=parent;
      mark.id=parent+'/'+index;
    }
    marks.push(mark);
  };
  const target = {
    w, h, marks,
    layers,
    layer(id,name,draw,{elements=true}={}){
      const parent=stack.at(-1);
      const key=parent?parent+'/'+id:id;
      layers[key]={name,parent,elements};
      stack.push(key);
      try{draw();}finally{stack.pop();}
    },
    bitmap: (image,crop,x,y,w,h,grounded=false) => add({kind:'bitmap',image,crop,x,y,w,h,grounded}),
    rect: (x, y, w, h, fill, stroke, sw = 0, radius = 0) => add({kind:'rect', x,y,w,h,fill,stroke,sw,radius}),
    circle: (x, y, radius, fill, stroke, sw = 0) => add({kind:'circle', x,y,radius,fill,stroke,sw}),
    path: (d, stroke, sw, fill = 'none', dash = []) => add({kind:'path', d,stroke,sw,fill,dash}),
    label: (content,x,y,size,fill,font='Barlow',anchor='start',maxWidth) => add({kind:'label', content,x,y,size,fill,font,anchor,maxWidth}),
  };
  return target;
}

export const escapeMarkup = value => String(value).replace(/[&<>"']/g, ch => ({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
}[ch]));

export function toSVG({w,h,marks}, {fontNames = {}} = {}) {
  const render = {
    bitmap: m => `<svg x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" viewBox="${m.crop.join(' ')}"><image width="${m.image.naturalWidth}" height="${m.image.naturalHeight}" href="${m.image.src}"/></svg>`,
    rect: m => `<rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" rx="${m.radius}" ${paint(m)}/>`,
    circle: m => `<circle cx="${m.x}" cy="${m.y}" r="${m.radius}" ${paint(m)}/>`,
    path: m => `<path d="${m.d}" ${paint(m)} stroke-linecap="round" stroke-linejoin="round"${m.dash.length ? ` stroke-dasharray="${m.dash.join(' ')}"` : ''}/>`,
    label: m => `<text x="${m.x}" y="${m.y}" text-anchor="${m.anchor}" font-family="${fontNames[m.font] ?? (m.font + ', Hiragino Sans GB, sans-serif')}" font-weight="${weights[m.font]}" font-size="${m.size}" fill="${m.fill}">${escapeMarkup(m.content)}</text>`,
  };
  const paint = m => `fill="${m.fill}"${m.stroke ? ` stroke="${m.stroke}" stroke-width="${m.sw}"` : ''}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${marks.map(mark => render[mark.kind](mark)).join('')}</svg>`;
}

export function paintCanvas(canvas, {w,h,marks}) {
  const ctx = canvas.getContext('2d', {alpha:true, colorSpace:'srgb'});
  paintContext(ctx,{w,h,marks});
}

export function labelFont(mark,size=mark.size){
  return `${weights[mark.font]} ${size}px ${mark.font}, "Hiragino Sans GB", sans-serif`;
}

export function paintContext(ctx,{w,h,marks}) {
  ctx.setTransform(ctx.canvas.width/w,0,0,ctx.canvas.height/h,0,0);
  ctx.clearRect(0,0,w,h);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const m of marks) {
    const styled=m.clip||m.matrix||m.opacity!==undefined;
    if(styled){
      ctx.save();
      if(m.clip){
        const mask=new Path2D();
        mask.roundRect(...m.clip);
        ctx.clip(mask);
      }
      if(m.matrix)ctx.transform(...m.matrix);
      ctx.globalAlpha=m.opacity??1;
    }
    if(m.kind==='bitmap'){
      ctx.drawImage(m.image,...m.crop,m.x,m.y,m.w,m.h);
    }else if (m.kind === 'label') {
      ctx.textAlign = {start:'left',middle:'center',end:'right'}[m.anchor];
      ctx.font = labelFont(m);
      if(m.maxWidth){
        const width=ctx.measureText(m.content).width;
        if(width>m.maxWidth)ctx.font=labelFont(m,m.size*m.maxWidth/width);
      }
      ctx.fillStyle = m.fill;
      if(m.reveal===undefined)ctx.fillText(m.content,m.x,m.y);
      else{
        const left=m.x-ctx.measureText(m.content).width*({start:0,middle:.5,end:1}[m.anchor]??0);
        ctx.textAlign='left';
        ctx.fillText(Array.from(m.content).slice(0,m.reveal).join(''),left,m.y);
      }
    }else{
      const path = new Path2D(m.d);
      if (m.kind === 'rect') path.roundRect(m.x,m.y,m.w,m.h,m.radius);
      if (m.kind === 'circle') path.arc(m.x,m.y,m.radius,0,2*Math.PI);
      if (m.fill !== 'none') {ctx.fillStyle = m.fill;ctx.fill(path);}
      if (m.stroke && m.sw) {
        ctx.strokeStyle = m.stroke;
        ctx.lineWidth = m.sw;
        ctx.setLineDash(m.dash ?? []);
        ctx.stroke(path);
      }
    }
    if(styled)ctx.restore();
  }
}
