import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,prepareFullPractice,step,skill,manualRush} from '../arena-core.js';
import {CHARACTER_IDS,STAGE_IDS} from '../arena-roster.js';

function practice(char='swordsman',stage='port'){
  const w=createWorld({chars:[char,'guardian'],stage});
  w.training=true;prepareFullPractice(w);
  return w;
}
test('full practice opens with a reachable dummy and keeps practice items on all stages',()=>{
  for(const char of CHARACTER_IDS)for(const stage of STAGE_IDS){
    const w=practice(char,stage),[p,q]=w.fighters;
    assert.equal(p.energy,p.energyMax);assert.equal(p.item,'assist');
    assert.deepEqual(w.pickups.map(h=>h.type),['spicyMeat','springBoots']);
    skill(w,p,3);assert.equal(p.energy,0);
    for(let i=0;i<300&&!w.cinema;i++)step(w);
    assert.equal(w.cinema?.level,3,char+' on '+stage);
    assert.ok(w.cinema.targets.includes(q.id));
    assert.equal(p.hp,100);assert.equal(w.crates[0].hp,1);
  }
});
test('practice refills after cooldown even on a miss, preserving cooldown and the dummy gauge',()=>{
  const w=practice(),[p,q]=w.fighters;q.x=12;
  for(const lvl of [3,1,2,3]){
    Object.assign(p,{x:0,z:0});skill(w,p,lvl);assert.equal(p.energy,3-lvl);
    for(let i=0;i<500&&(w.card||p.skillCD>0);i++){assert.ok(p.energy<3);step(w);}
    assert.equal(p.energy,3);assert.equal(p.skillCD,0);
  }
  assert.equal(q.energy,1);assert.equal(w.time,w.roundTime);
  manualRush(w,p);step(w);assert.equal(p.energy,3);assert.equal(p.rushUsed,true);
});
test('AI, regular training, stock and network games keep their energy rules',()=>{
  for(const options of [{},{training:true,stock:true},{training:true,online:true},{training:true}]){
    const w=Object.assign(createWorld(),options);
    if(!w.training||w.online||w.stock)prepareFullPractice(w);
    for(let i=0;i<12;i++)step(w);
    assert.equal(w.fighters[0].energy,1);assert.ok(!w.fullPractice);
  }
});
