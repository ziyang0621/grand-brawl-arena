import test from 'node:test';
import assert from 'node:assert/strict';
import {STEP,CPU_LEVELS,createWorld,step} from '../arena-core.js';
import {CHARACTER_IDS,STAGE_IDS} from '../arena-roster.js';
// Crates and hazards use Math.random; a fixed seed keeps these simulations repeatable.
function seeded(fn,seed=12345){const real=Math.random;let s=seed;Math.random=()=>((s=(s*1664525+1013904223)>>>0)/4294967296);try{return fn();}finally{Math.random=real;}}
const play=(chars,stage,limit=130)=>{const w=createWorld({chars,stage,roundTime:chars.length>2?120:99});w.autoplay=true;let t=0;while(!w.ended&&t<limit){step(w);t+=STEP;}return w;};

test('autoplay CPUs have no seat advantage in mirror matches',()=>seeded(()=>{
  let first=0,games=0;
  for(const id of CHARACTER_IDS)for(const stage of STAGE_IDS)for(let k=0;k<3;k++){const w=play([id,id],stage,110);games++;if(w.winner===0)first++;else if(w.winner===null)first+=.5;}
  assert.ok(first/games>.25&&first/games<.75,`seat 0 won ${first}/${games}`);
}));
test('two CPUs fight instead of hopping at each other forever',()=>seeded(()=>{
  const w=createWorld({chars:['swordsman','guardian'],stage:'port'});w.autoplay=true;w.crates=[];w.nextCannonTick=1e9;w.nextWaveTick=1e9;
  let air=0,ticks=0;while(!w.ended&&ticks<120*40){step(w);ticks++;if(w.tick>240&&w.fighters.every(p=>!p.grounded&&p.knocked<=0&&p.stun<=0))air++;}
  assert.ok(air<ticks*.1,`both airborne for ${air}/${ticks} ticks`);
  assert.ok(w.fighters.some(p=>p.hp<100),'nobody landed a hit in 40 seconds');
}));
test('every character wins between a third and two thirds of the duels',()=>seeded(()=>{
  const wins=Object.fromEntries(CHARACTER_IDS.map(i=>[i,0])),games=Object.fromEntries(CHARACTER_IDS.map(i=>[i,0]));
  for(const a of CHARACTER_IDS)for(const b of CHARACTER_IDS){if(a>=b)continue;for(const stage of STAGE_IDS)for(let k=0;k<4;k++)for(const order of [[a,b],[b,a]]){
    const w=play(order,stage,110);games[a]++;games[b]++;if(w.winner!==null)wins[order[w.winner]]++;}}
  for(const id of CHARACTER_IDS){const rate=wins[id]/games[id];assert.ok(rate>.35&&rate<.65,`${id} wins ${(rate*100).toFixed(0)}%`);}
}));
test('no fighter dominates a four-way brawl',()=>seeded(()=>{
  const wins=Object.fromEntries(CHARACTER_IDS.map(i=>[i,0])),seen=Object.fromEntries(CHARACTER_IDS.map(i=>[i,0]));
  let games=0,s=1;const rand=()=>((s=(s*1664525+1013904223)>>>0)/4294967296);
  for(let n=0;n<108;n++){
    const pool=[...CHARACTER_IDS].sort(()=>rand()-.5).slice(0,4),w=play(pool,STAGE_IDS[n%3]);games++;
    pool.forEach(c=>seen[c]++);if(w.winner!==null)wins[pool[w.winner]]++;
  }
  for(const id of CHARACTER_IDS){const rate=wins[id]/seen[id];assert.ok(rate<.5&&rate>.05,`${id} wins ${wins[id]}/${seen[id]}`);}
}));
test('a CPU that raises its guard against a shot keeps it up until the shot lands',()=>seeded(()=>{
  // Single shots at a CPU who stands free: it guards against some of them, and nearly every one it guards against is really stopped.
  for(const foe of ['guardian','brawler','swordsman','cook']){
    let raised=0,blocked=0,shots=0;
    for(let k=0;k<30;k++){
      const w=createWorld({chars:['stormcaller',foe],stage:'port'}),[q,p]=w.fighters;w.crates=[];w.nextCannonTick=w.nextWaveTick=1e9;w.nextShot=k+1;
      Object.assign(q,{x:-3,z:5,fx:1,fz:0});Object.assign(p,{x:2.2,z:5,fx:-1,fz:0});for(let i=0;i<4;i++)step(w,{});
      Object.assign(q,{x:-3,z:5});Object.assign(p,{x:2.2,z:5,vx:0,vz:0});
      w.shots.push({id:w.nextShot++,owner:q.id,x:-2.6,y:p.y+1.15,z:5,vx:12,vz:0,fx:1,fz:0,life:1,damage:9,boost:1,force:4,style:'bolt'});shots++;
      const hp=p.hp;let up=false;for(let i=0;i<120&&p.hp===hp&&w.shots.length;i++){step(w,{});up||=p.blocking;}
      if(up){raised++;if(hp-p.hp<9*.5)blocked++;}
    }
    assert.ok(raised>=shots*.3&&raised<=shots*.8,`${foe} raises his guard against ${raised} of ${shots}`);
    assert.ok(blocked>=raised*.9,`${foe} stops ${blocked} of ${raised}`);
  }
}));
test('a CPU needs its reaction time to see a shot, and does not hold its guard up against the thrown shield',()=>seeded(()=>{
  // The steps from the moment a shot appears until each CPU raises its guard (it raises none against a shot that breaks every guard).
  const raises=(level,extra)=>{
    const steps=[];
    for(const foe of ['guardian','brawler','swordsman','gunner'])for(let k=0;k<10;k++){
      const w=createWorld({chars:['stormcaller',foe],stage:'port',cpuLevel:level}),[q,p]=w.fighters;w.crates=[];w.nextCannonTick=w.nextWaveTick=1e9;w.nextShot=k+1;
      for(let i=0;i<4;i++)step(w,{});
      Object.assign(q,{x:-2.8,z:5});Object.assign(p,{x:2.2,z:5,fx:-1,fz:0,vx:0,vz:0});
      w.shots.push({id:w.nextShot++,owner:q.id,x:-2.4,y:p.y+1.15,z:5,vx:12,vz:0,fx:1,fz:0,life:1,damage:9,boost:1,force:4,style:'bolt',...extra});
      const hp=p.hp;for(let i=1;i<=120&&p.hp===hp&&w.shots.length;i++){step(w,{});if(p.blocking){steps.push(i);break;}}
    }
    return steps;
  };
  for(const level of [0,1,2]){
    const steps=raises(level,{});assert.ok(steps.length>=8,`level ${level} raises its guard only ${steps.length} times`);
    assert.ok(Math.min(...steps)>CPU_LEVELS[level].react[1],`level ${level} guards after ${Math.min(...steps)} steps`);
    assert.deepEqual(raises(level,{style:'shield',guardBreak:true}),[],`level ${level} guards against the thrown shield`);
  }
}));
