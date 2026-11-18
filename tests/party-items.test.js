import test from 'node:test';
import assert from 'node:assert/strict';
import {STEP,createWorld,step,attack,heavy,bomb,summonAssist,ASSIST_ROLES} from '../arena-core.js';

const quiet=(stage='port',chars=['swordsman','guardian'])=>{
  const w=createWorld({stage,chars});
  w.online=true;w.remoteInput={x:0,z:0,guard:false};
  w.crates=[];w.pieces=[];w.intro=0;
  w.nextCannonTick=w.nextWaveTick=w.nextMonsterTick=w.nextSupplyTick=1e9;
  return w;
};
const advance=(w,sec,input={})=>{for(let t=0;t<sec;t+=STEP)step(w,input);};

test('sticky bomb sticks to a rival on hit, passes back on melee contact, and explodes on the final carrier',()=>{
  const w=quiet();const [p,q]=w.fighters;
  Object.assign(p,{x:-2,z:2,fx:1,fz:0,item:'sticky'});
  Object.assign(q,{x:2.2,z:2,fx:-1,fz:0});
  bomb(w,p);
  for(let t=0;t<1.2&&!q.stickyBomb;t+=STEP)step(w,{});
  assert.ok(q.stickyBomb,'sticky bomb attached to the rival');
  assert.equal(p.stickyBomb,null);

  // Wait out the short pass cooldown, then let q hit p in melee: the bomb transfers back to p!
  advance(w,.5);
  Object.assign(p,{x:1.0,z:2,fx:1,fz:0,blocking:false});
  Object.assign(q,{x:2.4,z:2,fx:-1,fz:0});
  attack(w,q,{});
  advance(w,.35);
  assert.ok(p.stickyBomb,'melee hit passed the sticky bomb onto p');
  assert.equal(q.stickyBomb,null);
  assert.ok(w.events.some(e=>e.type==='stickyPass'&&e.from===q.id&&e.to===p.id));

  // Move p away so only p is caught in the explosion when the timer expires.
  Object.assign(p,{x:-8,z:2,hp:100});Object.assign(q,{x:8,z:2,hp:100});
  advance(w,4.8);
  assert.equal(p.stickyBomb,null);
  assert.ok(p.hp<=76,`carrier took unblockable sticky blast (${p.hp})`);
  assert.equal(q.hp,100,'distant rival stayed unharmed');
});

test('guarding blocks a light sticky-bomb tag, while a heavy guard-break still passes it',()=>{
  const w=quiet();const [p,q]=w.fighters;
  Object.assign(p,{x:0,z:2,fx:1,fz:0,stickyBomb:{timer:3.5,owner:1,passCD:0}});
  Object.assign(q,{x:1.5,z:2,fx:-1,fz:0,guardPrev:true});
  w.remoteInput={x:0,z:0,guard:true};
  attack(w,p,{});advance(w,.35);
  assert.ok(p.stickyBomb,'normal guard blocked the light tag');
  assert.equal(q.stickyBomb,null);

  advance(w,.3);
  Object.assign(p,{x:0,z:2,fx:1,fz:0});Object.assign(q,{x:1.6,z:2,fx:-1,fz:0});
  heavy(w,p,{});advance(w,.45);
  assert.equal(p.stickyBomb,null,'heavy guard-break passed the sticky bomb');
  assert.ok(q.stickyBomb);
});

test('a missed sticky bomb plants on the floor and latches onto the next fighter who steps near it',()=>{
  const w=quiet();const [p,q]=w.fighters;
  Object.assign(p,{x:-8,z:2,fx:1,fz:0,aimAssist:false,item:'sticky'});
  Object.assign(q,{x:10,z:2,fx:-1,fz:0});
  bomb(w,p);
  advance(w,1.1);
  const planted=w.bombs.find(b=>b.kind==='sticky'&&b.planted);
  assert.ok(planted,'missed sticky bomb planted on the floor');
  Object.assign(q,{x:planted.x+.4,z:planted.z});
  advance(w,.1);
  assert.ok(q.stickyBomb,'stepping near the planted bomb attached it');
  assert.equal(w.bombs.length,0);
});

test('CPU tagged with a sticky bomb chases to pass it, and untagged CPU backs away from a ticking rival',()=>{
  const w=createWorld({stage:'port',chars:['swordsman','brawler']});
  w.crates=[];w.pieces=[];w.intro=0;w.nextCannonTick=w.nextWaveTick=w.nextMonsterTick=w.nextSupplyTick=1e9;
  const [human,cpu]=w.fighters;
  Object.assign(human,{x:-4,z:2});Object.assign(cpu,{x:2,z:2,stickyBomb:{timer:3.5,owner:0,passCD:0}});
  advance(w,.4);
  assert.ok(cpu.x<1.2,'tagged CPU rushed toward the rival to pass the bomb');

  const w2=createWorld({stage:'port',chars:['swordsman','brawler']});
  w2.crates=[];w2.pieces=[];w2.intro=0;w2.nextCannonTick=w2.nextWaveTick=w2.nextMonsterTick=w2.nextSupplyTick=1e9;
  Object.assign(w2.fighters[0],{x:0,z:2,stickyBomb:{timer:3.2,owner:1,passCD:0}});
  Object.assign(w2.fighters[1],{x:3,z:2});
  advance(w2,.45);
  assert.ok(w2.fighters[1].x>3.6,'untagged CPU backed away from a ticking rival');
});

test('partner assist whistle supports all three crew roles: cookCrew heals & drops meat, bombard shells foes safely, vanguard charges & breaks guard',()=>{
  assert.deepEqual(ASSIST_ROLES,['cookCrew','bombard','vanguard']);

  // 1. cookCrew
  const wc=quiet();const [pc,qc]=wc.fighters;
  Object.assign(pc,{x:-4,z:2,hp:65});Object.assign(qc,{x:8,z:2});
  summonAssist(wc,pc,'cookCrew');
  assert.equal(pc.hp,75,'cookCrew immediately restores 10 HP');
  advance(wc,1.7);
  assert.equal(wc.assists.length,0,'crewmate hopped away after finishing');
  assert.ok(pc.hp>75||wc.pickups.filter(k=>k.type==='meat').length>=1,'cookCrew tossed meat onto the floor');

  // 2. bombard
  const wb=quiet();const [pb,qb]=wb.fighters;
  Object.assign(pb,{x:-5,z:2,hp:100});Object.assign(qb,{x:3,z:2,hp:100});
  summonAssist(wb,pb,'bombard');
  advance(wb,2.1);
  assert.equal(pb.hp,100,'summoner is never hurt by friendly bombard shells');
  assert.ok(qb.hp<100,`rival was hit by crew mortar barrage (${qb.hp})`);

  // 3. vanguard
  const wv=quiet();const [pv,qv]=wv.fighters;
  Object.assign(pv,{x:-3,z:2,fx:1,fz:0});Object.assign(qv,{x:2.5,z:2,fx:-1,fz:0,guardPrev:true});
  wv.remoteInput={x:0,z:0,guard:true};
  summonAssist(wv,pv,'vanguard');
  advance(wv,1.65);
  assert.ok(qv.hp<=82&&qv.knocked>0,'vanguard crewmate broke guard and launched the rival');
  assert.equal(wv.assists.length,0);
});
