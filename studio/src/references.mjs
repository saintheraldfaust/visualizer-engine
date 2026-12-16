import {invoke} from '@tauri-apps/api/core';

const imageLimit=8;
const fileLimit=12*1024*1024;

async function uploadData(file){
  if(file.size>fileLimit)throw new Error('Choose an image under 12 MB.');
  const url=URL.createObjectURL(file);
  try{
    const image=new Image();
    image.src=url;
    await image.decode();
    const width=image.naturalWidth, height=image.naturalHeight;
    if(!width||!height||width*height>80_000_000)throw new Error('Choose a smaller reference image.');
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,240/Math.max(width,height));
    canvas.width=Math.max(1,Math.round(width*scale));
    canvas.height=Math.max(1,Math.round(height*scale));
    const ctx=canvas.getContext('2d',{alpha:false});
    ctx.fillStyle='#eee9dd';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const thumbnail=canvas.toDataURL('image/jpeg',.82).split(',')[1];
    const base64=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result.split(',')[1]);
      reader.onerror=()=>reject(reader.error);
      reader.readAsDataURL(file);
    });
    return {name:file.name||'Pasted reference',width,height,image:base64,thumbnail};
  }finally{
    URL.revokeObjectURL(url);
  }
}

export function referencePicker(container,dialog){
  container.append(document.getElementById('reference-picker-template').content.cloneNode(true));
  const fileInput=container.querySelector('input[type=file]');
  const add=container.querySelector('button');
  const status=container.querySelector('[role=status]');
  const entries=container.querySelector('ul');
  const thumbnails=new Map();
  let images=[], generation=0, busy=false;

  function render(){
    add.disabled=busy||images.length>=imageLimit;
    entries.hidden=!images.length;
    entries.replaceChildren(...images.map(reference=>{
      const row=document.createElement('li');
      const figure=document.createElement('span');
      figure.className='reference-thumb';
      const img=document.createElement('img');
      img.alt='';
      figure.append(img);
      let thumb=thumbnails.get(reference.id);
      if(!thumb){
        thumb=invoke('reference_thumbnail',{id:reference.id}).catch(()=>null);
        thumbnails.set(reference.id,thumb);
      }
      void thumb.then(data=>{
        if(data)img.src=data;
        else figure.textContent='No preview';
      });
      const details=document.createElement('div');
      const name=document.createElement('strong');
      name.textContent=reference.name;
      name.title=reference.name;
      const note=document.createElement('input');
      note.type='text';
      note.value=reference.note??'';
      note.maxLength=180;
      note.placeholder='What to follow in this image';
      note.setAttribute('aria-label',`Direction for ${reference.name} (optional)`);
      note.oninput=()=>{
        reference.note=note.value.replace(/[\x00-\x1f\x7f-\x9f]/g,' ');
      };
      details.append(name,note);
      const remove=document.createElement('button');
      remove.type='button';
      remove.textContent='Remove';
      remove.setAttribute('aria-label',`Remove ${reference.name}`);
      remove.onclick=()=>{
        images=images.filter(image=>image.id!==reference.id);
        status.textContent='';
        render();
      };
      row.append(figure,details,remove);
      return row;
    }));
  }

  async function attach(files){
    if(busy||!files.length)return;
    const version=generation, errors=[];
    busy=true;
    add.disabled=true;
    status.textContent='Adding images…';
    status.classList.remove('error');
    try{
      for(const file of files){
        if(version!==generation)break;
        if(images.length>=imageLimit){
          errors.push('Attach up to eight images.');
          break;
        }
        try{
          const upload=await uploadData(file);
          if(version!==generation)break;
          const reference=await invoke('import_reference',{upload});
          if(version===generation&&!images.some(image=>image.id===reference.id)){
            thumbnails.set(reference.id,Promise.resolve('data:image/jpeg;base64,'+upload.thumbnail));
            images.push(reference);
          }
        }catch(message){
          errors.push(`${file.name||'Pasted image'} could not be attached. ${message instanceof Error?message.message:message}`);
        }
      }
    }finally{
      if(version===generation){
        busy=false;
        status.textContent=errors.join(' ');
        status.classList.toggle('error',errors.length>0);
        render();
      }
    }
  }

  add.onclick=()=>fileInput.click();
  fileInput.onchange=()=>{
    const files=Array.from(fileInput.files);
    fileInput.value='';
    void attach(files);
  };
  dialog.addEventListener('paste',event=>{
    const files=Array.from(event.clipboardData?.files??[]).filter(file=>file.type.startsWith('image/'));
    if(!files.length)return;
    event.preventDefault();
    void attach(files);
  });
  return {
    set(references){
      generation++;
      busy=false;
      images=structuredClone(references??[]);
      status.textContent='';
      status.classList.remove('error');
      render();
    },
    get:()=>structuredClone(images),
    busy:()=>busy,
  };
}
