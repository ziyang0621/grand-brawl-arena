import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,step,attack,heavy,STEP,CINEMA_TIME,skill} from '../arena-core.js';

function pair(chars=['swordsman','brawler']){
  const w=createWorld({chars,bestOf:3});w.rngState=42;w.online=true;w.crates=[];
  const [a,b]=w.fighters;
  Object.assign(a,{x:-.9,z:5,fx:1,fz:0});
  Object.assign(b,{x:.9,z:5,fx:-1,fz:0});
  return {w,a,b};
}
function run(w,t){for(let i=0;i<Math.round(t/STEP);i++)step(w,{});}
test('simultaneous jabs recoil without damage in either seat order',()=>{
  for(const tick of [0,1]){
    const {w,a,b}=pair();w.tick=tick;attack(w,a);attack(w,b);run(w,.15);
    assert.ok(a.vx<0&&b.vx>0);assert.equal(a.hp+b.hp,200);
    assert.ok(w.events.some(e=>e.type==='clash'&&!e.duel));
  }
});
test('heavy contest survives snapshots, limits repeated packets and awards either seat',()=>{
  for(const id of [0,1]){
    const {w,a,b}=pair();heavy(w,a);heavy(w,b);run(w,.24);
    assert.ok(w.clash);
    const copy=JSON.parse(JSON.stringify(w)),p=copy.fighters[id],q=copy.fighters[1-id];
    for(let i=0;i<10;i++)attack(copy,p);
    assert.equal(Math.abs(copy.clash.score),1);
    run(copy,1.2);
    assert.equal(copy.clash,null);assert.equal(q.hp,86);assert.equal(p.hp,100);assert.ok(q.knocked>0);
    assert.equal(copy.shots.length,0);
  }
});
test('a tied clash releases both players, ranged shots do not lock',()=>{
  const {w,a,b}=pair();heavy(w,a);heavy(w,b);run(w,1.4);
  assert.equal(w.clash,null);assert.equal(a.hp+b.hp,200);
  const r=pair(['gunner','brawler']);heavy(r.w,r.a);heavy(r.w,r.b);run(r.w,.3);
  assert.ok(!r.w.events.some(e=>e.type==='clash'));
});
test('a parry lets the defender counter once while holding guard, or let the window expire',()=>{
  for(const key of [attack,heavy,null]){
    const {w,a,b}=pair();w.remoteInput.guard=true;attack(w,a);run(w,.18);
    assert.ok(b.counterWindow>0);assert.equal(b.hp,100);
    if(!key){run(w,.5);assert.equal(b.counterWindow,0);continue;}
    key(w,b);key(w,b);assert.equal(b.counterWindow,0);assert.ok(a.hp<100&&a.knocked>0);
    assert.equal(w.events.filter(e=>e.type==='counter').length,1);
    if(key===heavy)assert.equal(a.vy,11);
  }
});
test('low HP awakens once, heavy absorbs one jab and the timer expires',()=>{
  const {w,a,b}=pair();a.hp=35;step(w);assert.equal(a.rushTime,8);
  b.vx=0;heavy(w,a);attack(w,b);run(w,.15);
  assert.ok(a.hp<35&&a.attackTime>0&&!a.armor);
  assert.ok(w.events.some(e=>e.type==='armor'));
  run(w,9);assert.equal(a.rushTime,0);assert.equal(w.events.filter(e=>e.type==='awaken').length,1);
});
test('awakening cancels a landed jab into heavy, with tiered special timing',()=>{
  const {w,a}=pair();a.hp=30;step(w);w.fighters[1].vx=0;attack(w,a);run(w,.14);
  assert.ok(a.attackConnected);heavy(w,a);assert.equal(a.attackType,'heavy');
  const afterJ=w.fighters[1].hp;
  run(w,.34);assert.ok(w.fighters[1].hp<afterJ,'heavy follow-up damages the same target');
  assert.deepEqual(CINEMA_TIME,[0,.5,1.5,2.75]);
  const c=pair();c.a.energy=3;skill(c.w,c.a,2);run(c.w,.7);assert.equal(c.w.cinema.T,1.5);
});
test('a lethal special finishes the cinematic before a single round award',()=>{
  const {w,a,b}=pair();b.hp=12;skill(w,a,1);run(w,.48);
  assert.ok(w.cinema);assert.equal(w.roundOver,0);
  run(w,.55);assert.ok(w.roundOver>0);assert.deepEqual(w.wins,[1,0]);
  assert.equal(w.events.filter(e=>e.type==='ko').length,1);
  assert.ok(w.events.findIndex(e=>e.type==='cinemaEnd')<w.events.findIndex(e=>e.type==='ko'));
});
test('a pinned CPU gets another attempt after retreating',()=>{
  const {w,a,b}=pair(['swordsman','guardian']);
  w.online=false;w.autoplay=true;w.rngState=6;
  let used=false;
  for(let i=0;i<960;i++){
    Object.assign(a,{x:-2.9,z:0,vx:0,vz:0});
    Object.assign(b,{x:0,z:0,hp:100,vx:0,vz:0,attackTime:0});
    step(w);
    if(a.attackType==='heavy'&&a.attackTime>.45)used=true;
  }
  assert.ok(used);
});
test('a heavy round finisher emits one star launch, losing a stock does not',()=>{
  for(const stock of [false,true]){
    const {w,a,b}=pair(['brawler','swordsman']);w.stock=stock;b.lives=stock?2:1;b.hp=3;
    heavy(w,a);run(w,.5);
    assert.equal(w.events.filter(e=>e.type==='skyKO').length,stock?0:1);
  }
});
