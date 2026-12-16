export const transformDefaults={x:0,y:0,scale:1,rotation:0,opacity:1,hidden:false};
const animated=['x','y','scale','rotation','opacity'];

export function layerValue(edit,time) {
  if(!edit)return {};
  const {keys=[],...base}=edit;
  const next=keys.findIndex(key=>key.at>time+1e-8);
  const before=keys[next<0?keys.length-1:next-1];
  const after=keys[next];
  if(!before)return base;
  const {at,...held}=before;
  const value={...base,...held};
  if(after){
    const blend=Math.max(0,Math.min(1,(time-at)/(after.at-at)));
    for(const field of animated){
      if(after[field]===undefined)continue;
      const from=value[field]??transformDefaults[field];
      value[field]=from+(after[field]-from)*blend;
    }
  }
  return value;
}
