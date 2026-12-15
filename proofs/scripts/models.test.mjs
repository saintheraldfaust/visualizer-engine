import {test} from 'node:test';
import assert from 'node:assert/strict';
import {counts,tracks,shuffled,spaced,inspectOrder,transferModel,voiceModel,signals} from '../src/models.mjs';
import {evaluate} from '../src/scene.mjs';

test('seeded orders preserve all 36 track identities and category counts',()=>{
  const ids = tracks.map(track=>track.id).sort();
  for(const seed of [0,1,27,180,2**32-1]){
    const order=shuffled(tracks,seed);
    assert.deepEqual(order,shuffled(tracks,seed));
    assert.deepEqual(order.map(track=>track.id).sort(),ids);
    assert.deepEqual(counts.map((_,artist)=>order.filter(track=>track.artist===artist).length),counts);
  }
  assert.notDeepEqual(shuffled(tracks,1),shuffled(tracks,27));
  assert.equal(inspectOrder(shuffled(tracks,27)).pairs.length,11);
  assert.equal(inspectOrder(shuffled(tracks,27)).longest.length,4);
  assert.equal(inspectOrder(spaced(tracks)).pairs.length,0);
  assert.deepEqual(spaced(tracks).map(track=>track.id).sort(),ids);
});
test('the two deposits and eventual settlement reconcile without double counting',()=>{
  const model=transferModel();
  assert.deepEqual(model.after,[700,750]);
  assert.equal(model.before[0]+model.before[1],model.after[0]+model.after[1]);
  assert.equal(model.settlement[0]+model.settlement[1],0);
  assert.deepEqual(model.events,['instruction','customer-postings','interbank-settlement']);
});
test('voice routes preserve two distinct speaking paths and one playback path',()=>{
  assert.deepEqual(voiceModel.speaking.filter(r=>r.to==='ear').map(r=>r.through),['air','bone and tissue']);
  assert.equal(voiceModel.speaking.find(r=>r.to==='microphone').through,'air');
  assert.deepEqual(voiceModel.playback,[{from:'speaker',through:'air',to:'ear'}]);
});
test('ideal wave sum cancels, phase and amplitude mismatches produce a residual',()=>{
  const peak=dataset=>Math.max(...dataset.map(sample=>Math.abs(sample.sum)));
  assert.ok(peak(signals())<1e-12);
  assert.ok(peak(signals({phase:135}))>.5);
  assert.ok(peak(signals({amplitude:.8}))>.19);
  const digital=[.00,.125,-.25,.5,-.25,0];
  assert.deepEqual(digital.map(x=>x+(-x)),Array(digital.length).fill(0));
});
test('pure arbitrary-frame draw survives backward and cross-format scrubbing',()=>{
  for(const study of ['shuffle','bank','voice','anc','text','character','network','bench']){
    const portrait={study,width:1080,height:1920,frame:120,numerator:24000,denominator:1001};
    const baseline=evaluate(portrait);
    const landscape=evaluate({...portrait,width:1920,height:1080});
    assert.notDeepEqual(baseline.marks,landscape.marks);
    for (const frame of [32,76,12,0,91])evaluate({...portrait,frame});
    assert.deepEqual(evaluate(portrait).marks,baseline.marks);
  }
});

test('Transfer Relay moves one instruction and holds the separate settlement result',()=>{
  for(const [width,height] of [[1080,1920],[1920,1080]]){
    const frameAt=seconds=>evaluate({study:'bank',width,height,frame:Math.ceil(seconds*30)});
    const label=(drawing,name)=>drawing.marks.find(mark=>mark.content===name);
    const first=frameAt(0);
    const moving=frameAt(1.3);
    const later=frameAt(2.6);
    const posted=frameAt(4.9);
    const settled=frameAt(6.2);
    assert.equal(first.marks[0].fill,'#000000');
    assert.equal(label(first,'MSG'),undefined);
    assert.ok(label(moving,'MSG'));
    assert.notEqual(label(moving,'MSG')[width<height?'y':'x'],label(later,'MSG')[width<height?'y':'x']);
    assert.equal(label(posted,'MSG'),undefined);
    assert.ok(label(posted,'RECIPIENT CREDITED'));
    assert.equal(label(posted,'BANKS SETTLE LATER'),undefined);
    assert.ok(label(settled,'BANKS SETTLE LATER'));
    assert.deepEqual(settled.marks,frameAt(7.9).marks);
  }
});
