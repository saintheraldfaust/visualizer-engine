// All bodies share a moving origin. Distances and periods are compressed for readability.
const tau=Math.PI*2;
const planets=[
  ['Mercury',.265,8,4.5,.4,'#cbb6ac'],
  ['Venus',.345,12,6.7,2.6,'#ffbf65'],
  ['Earth',.43,15,9,4.9,'#28a6ff'],
  ['Mars',.51,10,12,1.2,'#ff643e'],
  ['Jupiter',.63,32,18,3.3,'#f5ae78'],
  ['Saturn',.77,24,24,.35,'#ffda86'],
  ['Uranus',.9,17,32,4.2,'#61efff'],
  ['Neptune',1,18,39,2.1,'#4976ff']
];
const random=i=>{const v=Math.sin(i*723.1+11)*39124.79;return v-Math.floor(v);};
function ramp(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);}
function canvas(w,h){
  const c=document.createElement('canvas');
  c.width=Math.ceil(w);c.height=Math.ceil(h);
  return c.getContext('2d');
}
function disc(c,x,y,r,fill){
  c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function halo(c,r,colors){
  const g=c.createRadialGradient(0,0,0,0,0,r);
  for(const [p,color] of colors)g.addColorStop(p,color);
  disc(c,0,0,r,g);
}

// Tileable fractal noise in solar longitude and latitude.
const values=Float32Array.from({length:65536},(_,i)=>random(i));
function noise(x,y,n){
  const u=x*n,v=y*n,i=Math.floor(u),j=Math.floor(v),a=ramp(u-i),b=ramp(v-j);
  const row=k=>{
    const base=(k&255)*256;
    return values[base+(i&(n-1))]*(1-a)+values[base+((i+1)&(n-1))]*a;
  };
  return row(j)*(1-b)+row(j+1)*b;
}
let texture;
function photosphere(){
  const size=1024,tex=new Float32Array(size*512);
  for(let k=0;k<tex.length;k++){
    const x=(k%size)/size,y=Math.floor(k/size)/size;
    const u=x+.045*noise(x,y,16)+.009*noise(x,y,64);
    const v=y+.055*noise(x+.2,y,16)+.009*noise(x,y+.1,64);
    const field=.47*noise(u,v,8)+.28*noise(u,v,32)+.16*noise(u,v,128)+.09*noise(u,v,256);
    const spot=Math.max(0,.31-field);
    tex[k]=.39+field*.91+.16*Math.sin(field*31)+.24*(random(k)-.5)-spot*2.8;
  }
  return tex;
}
function sun(c,r,time,dimensional){
  c.translate(c.canvas.width/2,c.canvas.height/2);
  halo(c,2.5*r,[[0,'#fffa73'],[.39,'#ffad0bff'],[.48,'#ff6404a0'],[.64,'#ff390630'],[1,'#ff4b0000']]);
  c.save();
  c.globalCompositeOperation='lighter';
  for(let i=0;i<220;i++){
    const a=tau*i/220,reach=r*(1.05+random(i)*.25*(.7+.3*Math.sin(time*3+i)));
    c.strokeStyle='#ff590038';c.lineWidth=r*.025;
    c.beginPath();c.moveTo(Math.cos(a)*r,Math.sin(a)*r);
    c.lineTo(Math.cos(a)*reach,Math.sin(a)*reach);c.stroke();
  }
  const sites=[-.96,-.68,.4,1.87,2.2,2.46,3.55,4.7];
  for(const [j,site] of sites.entries()){
    c.save();c.rotate(site+time*.04);
    const phase=(time/(4+random(j)*4)+random(j+4))%1,life=Math.sin(phase*Math.PI);
    c.scale(r*(.27+.7*random(j+30)),r);
    for(let k=0;k<10;k++){
      const height=1+(.04+.8*life**4)*(.45+.7*random(j+9))*(1-.048*k);
      c.strokeStyle=k===0?'#ff5e00b0':k===1?'#fff397cc':'#ff530271';
      c.lineWidth=k===0?.053:k===1?.016:.009;
      c.beginPath();c.moveTo(-.18,-.93);
      c.bezierCurveTo(-.47+.21*Math.sin(time+k*.31+j),-height,.24+.35*Math.cos(k*.42+time),-height-.06,.16,-.92);
      c.stroke();
    }
    for(let i=0;i<60;i++){
      const u=(random(i+28)+time*.47)%1;
      const h=u*.68*life**3;
      c.globalAlpha=(1-u)*life*.86;
      disc(c,.12+Math.sin(u*5+j)*h*.35+(random(i)-.5)*(.04+h*.31),-1-h,r<100?.014:.009,'#ff9308');
    }
    c.restore();
  }
  c.restore();
  disc(c,0,0,r*1.02,'#ffeb75');
  if(!dimensional){disc(c,0,0,r,'#ffb000');return;}
  texture??=photosphere();
  const d=Math.ceil(r*2),f=c.createImageData(d,d);
  for(let y=0;y<d;y++)for(let x=0;x<d;x++){
    const u=(x+.5)/r-1,v=(y+.5)/r-1,q=1-u*u-v*v;
    if(q<0)continue;
    const z=Math.sqrt(q),lon=Math.atan2(u,z)/tau+.5+time*.014,lat=Math.asin(v)/tau+.25;
    const idx=((lat*1024|0)<<10)+((lon*1024|0)&1023);
    const energy=texture[idx]*(.53+.57*z)+.05*Math.sin(time*3+texture[(idx+13)%texture.length]*14);
    const i=(y*d+x)*4;
    f.data[i]=165+energy*150;f.data[i+1]=energy*208-25;f.data[i+2]=energy*192-135;f.data[i+3]=255;
  }
  const sphere=canvas(d,d);
  sphere.putImageData(f,0,0);
  c.drawImage(sphere.canvas,-r,-r);
}

function planet(c,i,r,t,lit,angle){
  const color=planets[i][5];
  c.translate(c.canvas.width/2,c.canvas.height/2);
  c.rotate(i===5?-.38:.14);
  function ring(start){
    c.strokeStyle='#ffe1aa';c.lineWidth=r*.25;c.beginPath();c.ellipse(0,0,r*1.84,r*.5,0,start,start+Math.PI);c.stroke();
  }
  if(i===5)ring(Math.PI);
  disc(c,0,0,r,color);
  c.save();c.clip();
  if(i===2){
    for(let j=0;j<5;j++)disc(c,((j*.78+t*.32)%2.6-1.3)*r,Math.sin(j*5)*r*.57,r*.37, j%2?'#8adc58':'#fff9d6');
  }else if([1,4,5,7].includes(i)){
    for(let j=0;j<8;j++){
      c.fillStyle=j%2?'#70271e65':'#fff7df99';
      c.fillRect(-r,(j*.25-1)*r,2*r,r*(.06+.12*random(j)));
    }
    if(i===4)disc(c,r*.35,r*.26,r*.18,'#be542d');
  }else for(let j=0;j<6;j++)disc(c,Math.sin(j*24)*r*.72,Math.cos(j*32)*r*.65,r*.16,'#6d30313b');
  if(lit){
    const x=-Math.cos(angle)*r*.62,y=-Math.sin(angle)*r*.62;
    const g=c.createRadialGradient(x,y,0,x,y,1.65*r);
    g.addColorStop(0,'#fff5ce88');g.addColorStop(.48,'#28193900');g.addColorStop(1,'#070923ed');
    disc(c,0,0,r,g);
  }
  c.restore();if(i===5)ring(0);
}

export function solar(d,x,y,w,h,t,progress,dimensional,graph){
  const tall=h>w,zoom=1+1.32*(1-ramp(progress/.24))+.18*Math.sin(progress*Math.PI)**2;
  const radius=(tall?w*.45:w*.334)*zoom;
  const tilt=tall?-.54:-.105,flatten=tall?.62:.34;
  const cx=w*(tall?.43+.14*progress:.30+.4*progress),cy=h*(tall?.69-.38*progress:.56-.12*progress);
  function paint(name,label,X,Y,c){
    const a=Math.max(0,-X),b=Math.max(0,-Y);
    const W=Math.min(w-X,c.canvas.width)-a,H=Math.min(h-Y,c.canvas.height)-b;
    if(W<=0||H<=0)return;
    d.layer(name,label,()=>d.bitmap(c.canvas,[a,b,W,H],x+X+a,y+Y+b,W,H),{elements:false});
  }
  const sky=canvas(w,h);
  sky.fillStyle=graph?'#e1f2ff':'#09091d';sky.fillRect(0,0,w,h);
  sky.save();sky.translate(w*.5,h*.5);sky.rotate(-.68);
  for(let i=0;i<26;i++){
    sky.save();sky.translate((i/26-.5)*w*1.7+Math.sin(t*.11)*50,Math.sin(i*8)*h*.085);
    halo(sky,h*.35,[[0,graph?'#3482eb24':i%3?'#674eff37':'#ee429632'],[1,'#563ae000']]);sky.restore();
  }
  sky.restore();
  for(let i=0;i<720;i++){
    const speed=12+random(i+7)**4*125;
    const X=(random(i)*w-t*speed*(tall?.45:1)%w+w)%w;
    const Y=(random(i+826)*h+t*speed*(tall?1:.28))%h;
    const r=.6+2.1*random(i+114)**5;
    sky.globalAlpha=.32+.54*random(i+201);
    disc(sky,X,Y,r,graph?'#1e4a92':i%4?'#fffaff':'#72d3ff');
    if(i%39===0){sky.fillRect(X-6,Y-1,12,2);sky.fillRect(X-1,Y-6,2,12);}
  }
  sky.globalAlpha=1;
  paint('stars','Milky Way',0,0,sky);
  const paths=canvas(w,h);paths.translate(cx,cy);paths.rotate(tilt);
  const bodies=planets.map(([name,a,size,period,phase],i)=>{
    const f=t*tau/period+phase,R=radius*a;
    paths.strokeStyle=graph?'#11397146':'#acd7ff47';paths.lineWidth=1.5;
    paths.beginPath();paths.ellipse(0,0,R,R*flatten,0,0,tau);paths.stroke();
    const u=R*Math.cos(f),v=R*Math.sin(f)*flatten;
    return {i,name,X:u*Math.cos(tilt)-v*Math.sin(tilt),Y:u*Math.sin(tilt)+v*Math.cos(tilt),z:Math.sin(f)*a,size};
  });
  paint('orbits','Orbital plane',0,0,paths);
  bodies.push({i:-1,name:'Sun',X:0,Y:0,z:0,size:67});
  for(const {i,name,X,Y,size} of bodies.sort((a,b)=>a.z-b.z)){
    const r=size*zoom*(tall?1:.89),margin=Math.ceil(r*(i===-1?2.5:i===5?2.2:1.1));
    const c=canvas(2*margin,2*margin);
    if(i===-1)sun(c,r,t,dimensional);else planet(c,i,r,t,dimensional,Math.atan2(Y,X));
    paint(name.toLowerCase(),name,cx+X-margin,cy+Y-margin,c);
  }
}
