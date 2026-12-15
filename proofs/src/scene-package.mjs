const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export function parseProofPackage(source) {
  if(typeof source!=='string' || source.length>16000)throw new Error('The proof package must be JSON under 16 KB.');
  const data=JSON.parse(source);
  if(!record(data) || data.schemaVersion!==1 || data.activity!=='shuffle')throw new Error('This gallery imports version 1 shuffle studies.');
  if(!['arcade','workshop','exhibit'].includes(data.environment))throw new Error('Choose an available shuffle environment.');
  if(!Number.isSafeInteger(data.seed)||data.seed<0||data.seed>0xffffffff)throw new Error('Use a seed from 0 through 4294967295.');
  if(!record(data.heading))throw new Error('Supply authored portrait and landscape headings.');
  for(const [aspect,count,max] of [['portrait',2,14],['landscape',3,10]]){
    const lines=data.heading[aspect];
    if(!Array.isArray(lines)||lines.length!==count||lines.some(s=>typeof s!=='string'||s.length>max||!/^[-A-Z0-9 ?!]+$/.test(s)))
      throw new Error(`Supply ${count} short uppercase lines for ${aspect}.`);
  }
  const brief=data.brief;
  if(!record(brief)||!['projectId','scriptSegmentId'].every(key=>typeof brief[key]==='string'&&/^[a-z0-9][a-z0-9-]{0,63}$/.test(brief[key]))||
    typeof brief.narration!=='string'||brief.narration.length>1500)throw new Error('Supply project ID, segment ID and narration.');
  return {family:data.environment,seed:data.seed,heading:data.heading,brief:{
    projectId:brief.projectId,scriptSegmentId:brief.scriptSegmentId,narration:brief.narration,
  }};
}
