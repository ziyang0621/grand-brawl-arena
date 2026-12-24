import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,step,attack,grab,STEP} from '../arena-core.js';
import {CHARACTER_IDS,CHARACTERS} from '../arena-roster.js';
import {ROUTE,prepareLeg,tourOptions,settleLeg,voyage,saveRun,loadRun,hasBadge,trackHit} from '../arena-tour.js';

function attempt(run){
  const w=createWorld(tourOptions(run));
  prepareLeg(w,run);w.intro=0;
  return w;
}
function play(w,time){
  for(let i=0;i<Math.round(time/STEP);i++)step(w);
}
function leg(n){
  const run=voyage('swordsman');run.leg=n;
  return attempt(run);
}

test('each hero meets distinct opponents, with a solo bonus and an allied crew',()=>{
  for(const hero of CHARACTER_IDS){
    const run=voyage(hero);
    for(run.leg=0;run.leg<ROUTE.length;run.leg++){
      const w=attempt(run);
      assert.equal(w.fighters[0].char,hero);
      assert.equal(new Set(w.fighters.map(p=>p.char)).size,w.fighters.length);
      assert.equal(w.fighters.length,[2,2,1,4,2][run.leg]);
      assert.equal(w.bestOf,run.leg===4?3:1);
    }
  }
});
test('a loss and a draw are retryable and clearing the same world never pays twice',()=>{
  const run=voyage('cook'),start=run.bounty;
  for(const draw of [false,true]){
    const w=attempt(run);w.fighters[0].hp=0;if(draw)w.fighters[1].hp=0;step(w);
    assert.equal(settleLeg(run,w).won,false);
    assert.equal(run.leg,0);assert.equal(run.bounty,start);
  }
  const w=attempt(run);w.fighters[1].hp=0;step(w);
  assert.equal(settleLeg(run,w).gain,10e6);assert.equal(settleLeg(run,w),null);
  assert.equal(run.bounty,start+10e6);assert.equal(run.leg,1);
});
test('item brawl uses quicker returns than the ordinary arena',()=>{
  for(const quick of [true,false]){
    const w=quick?leg(1):createWorld({stage:'desert'}),p=w.fighters[0];
    w.crates=[{id:0,kind:'barrel',x:p.x+1,z:p.z,y:.48,hp:1,heldBy:null}];
    attack(w,p);play(w,.35);
    assert.equal(w.crates[0].hp,0);
    assert.equal(w.crates[0].respawnTick<5/STEP,quick);
  }
});
test('timed bonus pays for barrels and gold, restocks by air, no hazards or opponents',()=>{
  const run=voyage('guardian');run.leg=2;
  const w=attempt(run),p=w.fighters[0],c=w.crates[2];
  Object.assign(w.crates[1],{x:p.x+1,z:p.z});
  attack(w,p);play(w,.4);
  assert.equal(w.record.treasure,4e6);assert.equal(w.record.broken,2);
  assert.equal(w.pickups.length,0);
  play(w,1);assert.ok(c.falling&&c.y>1);
  play(w,1);assert.equal(c.falling,false);
  play(w,27.5);assert.equal(w.ended,false);
  play(w,.1);assert.equal(w.ended,true);assert.equal(w.time,0);
  assert.equal(w.events.some(e=>['supply','monster','waveWarning','cannonWarn'].includes(e.type)),false);
  assert.equal(settleLeg(run,w).gain,9e6);
});
test('throwing a bonus barrel credits only the impact and restocks its slot',()=>{
  const w=leg(2),p=w.fighters[0],c=w.crates[2];c.x=p.x+.7;
  grab(w,p);attack(w,p);assert.equal(w.record.broken,0);
  play(w,3);assert.equal(w.record.broken,1);assert.equal(w.record.treasure,1e6);
  assert.equal(c.hp,1);assert.equal(w.props.length,0);
});
test('a surviving teammate can clear the fourth leg after player elimination',()=>{
  const run=voyage('stormcaller');run.leg=3;const w=attempt(run);
  for(const p of w.fighters)if(p.id!==2)p.hp=0;
  step(w);assert.equal(w.winner,2);assert.equal(settleLeg(run,w).won,true);
});
test('captain keeps 120 max HP after food and between rounds, first win is insufficient',()=>{
  const run=voyage('gunner');run.leg=4;
  const w=attempt(run),boss=w.fighters[1];assert.equal(boss.hp,120);
  boss.hp=109;w.pickups=[{type:'meat',x:boss.x,z:boss.z,y:0,life:10}];step(w);assert.equal(boss.hp,120);
  boss.hp=0;step(w);assert.equal(settleLeg(run,w),null);play(w,3);
  assert.equal(w.roundNo,2);assert.equal(w.fighters[1].hp,120);
  w.intro=0;w.fighters[1].hp=0;play(w,3);
  assert.deepEqual(w.wins,[2,0]);assert.equal(settleLeg(run,w).complete,true);
});
test('only unguarded hits by the player build a record and damage interrupts it',()=>{
  const w=leg(3),hit={id:1,attacker:0};
  trackHit(w,hit);trackHit(w,{...hit,guarded:true});trackHit(w,{...hit,attacker:2});
  assert.equal(w.record.combo,1);trackHit(w,hit);
  trackHit(w,{attacker:1,id:0});trackHit(w,hit);w.tick+=200;trackHit(w,hit);
  assert.equal(w.record.combo,2);assert.equal(w.record.chain,1);
});
test('saved legs are per hero, completion retains badges, corrupt data safely ignored',()=>{
  const storage=new Map();
  globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  try{
    for(const hero of CHARACTER_IDS){
      const run=voyage(hero);run.leg=2;run.bounty=CHARACTERS[hero].bounty+25e6;
      assert.equal(saveRun(run),true);assert.deepEqual(loadRun(hero),run);
      run.leg=5;saveRun(run);assert.equal(loadRun(hero),null);assert.ok(hasBadge(hero));
    }
    storage.set('gb-voyage-guardian','{bad');assert.equal(loadRun('guardian'),null);
  }finally{delete globalThis.localStorage;}
});
