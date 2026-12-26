import test from 'node:test';
import assert from 'node:assert/strict';
import {STEP,CPU_LEVELS,createWorld,step,attack,heavy,grab} from '../arena-core.js';
import {legLevel} from '../arena-tour.js';
import {bodyCue} from '../arena-feedback.js';
function seeded(fn,seed=4242){const real=Math.random;let s=seed;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);try{return fn();}finally{Math.random=real;}}
function duel(level,chars=['swordsman','guardian']){
  const w=createWorld({chars,cpuLevel:level});w.crates=[];w.nextCannonTick=w.nextWaveTick=w.nextMonsterTick=w.nextSupplyTick=1e9;w.tick=400;
  const [p,q]=w.fighters;Object.assign(p,{x:0,z:3,fx:1,fz:0});Object.assign(q,{x:1.6,z:3,fx:-1,fz:0});return {w,p,q};
}
// The same opening move, many times: what does the CPU do about it?
function answers(level,move,seconds=.5,runs=150){
  const n={guard:0,parry:0,dodge:0,hit:0};
  for(let i=0;i<runs;i++){const {w,p,q}=duel(level);q.attackCD=.5;move(w,p);let rolled=false;
    for(let t=0;t<seconds;t+=STEP){step(w,{});if(q.dodgeTime>0)rolled=true;}
    if(rolled)n.dodge++;
    for(const type of ['guard','parry'])if(w.events.some(e=>e.type===type&&e.id===1))n[type]++;
    if(w.events.some(e=>e.type==='hit'&&e.id===1&&!e.guarded))n.hit++;}
  return n;
}
test('a CPU blocks punches, and more often on each level',()=>seeded(()=>{
  const [easy,normal,hard]=[0,1,2].map(l=>answers(l,attack));
  assert.ok(easy.guard<35,`easy ${easy.guard}`);
  assert.ok(normal.guard>easy.guard+15&&hard.guard+hard.parry>normal.guard+normal.parry+10,JSON.stringify([easy,normal,hard]));
  assert.ok(hard.hit>10,'even hard lets punches through');
  assert.equal(easy.parry,0);assert.ok(hard.parry<hard.guard/2,'exact parries stay rare');
}));
test('a CPU rolls away from grabs more often than it blocks them',()=>seeded(()=>{
  const [easy,normal,hard]=[0,1,2].map(l=>answers(l,grab));
  assert.ok(hard.dodge>normal.dodge&&normal.dodge>easy.dodge,JSON.stringify([easy,normal,hard]));
  assert.ok(hard.dodge<130,'a grab still works on hard');
}));
test('a held CPU struggles free, sooner on harder levels; a quick throw beats them all',()=>seeded(()=>{
  const held=level=>{let free=0,time=0;for(let i=0;i<60;i++){const {w,p,q}=duel(level);
    Object.assign(p,{grabbedTarget:1,grabHoldTime:2.2});Object.assign(q,{grabbed:2.2,grabbedBy:0,grabEscape:0});
    let t=0,early=false;for(;t<2.1&&q.grabbedBy===0;t+=STEP){step(w,{});if(t<.3&&q.grabbedBy!==0)early=true;}
    assert.ok(!early,'nobody escapes at once');if(w.events.some(e=>e.type==='grabEscape')){free++;time+=t;}}return {free,time:time/free};};
  const easy=held(0),normal=held(1),hard=held(2);
  assert.ok(easy.free<35&&normal.free>30&&hard.free===60,JSON.stringify([easy,normal,hard]));assert.ok(hard.time<normal.time);
}));
test('a knocked CPU can roll on landing, and hops back at an open edge',()=>seeded(()=>{
  const count=[0,2].map(level=>{let rolls=0;for(let i=0;i<60;i++){const {w,q}=duel(level);Object.assign(q,{x:5,y:2,vy:3,grounded:false,knocked:1.2});
    for(let t=0;t<1.2;t+=STEP)step(w,{});if(w.events.some(e=>e.type==='recovery'&&e.id===1))rolls++;}return rolls;});
  assert.ok(count[1]>30&&count[0]<20,count.join());
  let saved=0;for(let i=0;i<20;i++){const w=createWorld({stage:'port',cpuLevel:2});w.crates=[];w.nextCannonTick=w.nextWaveTick=1e9;const q=w.fighters[1];
    Object.assign(q,{x:17.9,y:0,z:0,vx:3,vy:2,grounded:false,support:null,knocked:1});for(let t=0;t<1;t+=STEP)step(w,{});if(q.edgeSaved)saved++;}
  assert.ok(saved>=15,`saved ${saved}/20`);
}));
test('levels change behaviour only, and never touch practice or online play',()=>{
  assert.equal(CPU_LEVELS.length,3);
  assert.equal(createWorld().cpuLevel,1);assert.equal(createWorld({cpuLevel:9}).cpuLevel,1);assert.equal(createWorld({cpuLevel:0}).cpuLevel,0);
  for(const L of CPU_LEVELS)for(const k of ['damage','hp','speed'])assert.equal(L[k],undefined);
  for(const mode of ['training','online']){for(let i=0;i<20;i++){const {w,p,q}=duel(2);w[mode]=true;attack(w,p);for(let t=0;t<.3;t+=STEP){step(w,{});assert.equal(q.blocking,false);}}}
  assert.deepEqual([0,1,2].map(l=>[0,1,2,3,4].map(leg=>legLevel(leg,l))),[[0,0,0,0,1],[0,1,1,1,2],[0,2,2,2,2]]);
});
test('a hit pops white once and a string only glints; immunity lights the outline outside cinematics',()=>{
  const s={},hurt={hurtTime:.45,hurtKind:'light'},ok={hurtTime:0};
  const first=bodyCue(s,hurt,{immune:true,frozen:true,dt:.016});assert.ok(first.hit>.6);assert.equal(first.guard,0,'no immunity light after a hit');
  assert.equal(bodyCue(s,hurt,{frozen:true,dt:.016}).hit,first.hit,'held while the game is frozen');
  for(let i=0;i<10;i++)bodyCue(s,{...hurt,hurtTime:.44-i*.016},{dt:.016});
  assert.equal(s.pop,0);assert.ok(bodyCue(s,hurt,{dt:.016}).hit<.4,'the next blow of a string is softer');
  assert.deepEqual(bodyCue({},hurt,{cinema:true,immune:true}),{hit:0,guard:0});
  assert.equal(bodyCue({},hurt,{still:true}).hit,0,'reduced motion: no flash');
  assert.equal(bodyCue({},{hurtTime:.16,hurtKind:'guard'}).hit,0);
  assert.ok(bodyCue({},ok,{immune:true}).guard>.3);assert.equal(bodyCue({},ok).guard,0);
});
test('a CPU keeps its guard through a string, and answers when the string stops',()=>seeded(()=>{
  let two=0,one=0,answered=0;
  for(let i=0;i<120;i++){const {w,p,q}=duel(2);q.attackCD=.15;let blocked=0;
    for(let t=0;t<.75;t+=STEP){if(p.attackCD<=0&&p.attackTime<=0)attack(w,p);step(w,{});}
    blocked=w.events.filter(e=>e.type==='guard'&&e.id===1).length;if(blocked)one++;if(blocked>1)two++;if(blocked&&q.swing)answered++;}
  assert.ok(two>one*.15&&answered>one*.4,`${one} blocked: ${two} held on, ${answered} struck back`);
}));
test('a hard CPU finishes its J J U strings',()=>seeded(()=>{
  let started=0,ended=0;
  for(let i=0;i<120;i++){const {w,p,q}=duel(2,['guardian','swordsman']);let was='';
    for(let t=0;t<6;t+=STEP){step(w,{});p.hp=100;if(q.route!==was){if(q.route==='J')started++;if(q.route==='JJU')ended++;was=q.route;}}}
  assert.ok(started>10&&ended>started*.3,`${ended} finishers from ${started} strings`);
}));
test('a CPU never attacks out of a roll, nor rolls into open water',()=>seeded(()=>{
  let rolls=0;
  for(let i=0;i<150;i++){const w=createWorld({stage:'port',chars:['brawler','swordsman'],cpuLevel:2});w.crates=[];w.nextCannonTick=w.nextWaveTick=w.nextMonsterTick=w.nextSupplyTick=1e9;w.tick=400;w.pieces=[];
    w.zones=[{id:'hole',kind:'water',x:0,z:3,w:8,d:3}];
    const [p,q]=w.fighters;Object.assign(q,{x:0,z:5.6,fx:-1,fz:0});Object.assign(p,{x:-1.5,z:5.6,fx:1,fz:0});
    i%2?grab(w,p):heavy(w,p);let rolled=false;
    for(let t=0;t<.6;t+=STEP){step(w,{});if(q.dodgeTime>0&&!q.recoveryTime){rolled=true;assert.equal(q.attackTime,0);}assert.notEqual(q.fell,'water');}
    if(rolled)rolls++;}
  assert.ok(rolls>30,`${rolls} rolls`);
}));
test('dodging one repeated move never becomes certain, and is forgotten',()=>seeded(()=>{
  let landed=0;for(let i=0;i<120;i++){const {w,p,q}=duel(2);q.attackCD=.5;q.cpu={seen:{},last:'grab',lastTick:w.tick,repeat:5};grab(w,p);for(let t=0;t<.4;t+=STEP)step(w,{});if(q.grabbedBy===0||w.events.some(e=>e.type==='hit'&&e.id===1))landed++;}
  assert.ok(landed>8,`${landed}/120 landed`);
  const {w,p,q}=duel(2);q.cpu={seen:{},last:'grab',lastTick:w.tick-600,repeat:5};grab(w,p);step(w,{});assert.equal(q.cpu.repeat,0);
}));
test('the losing fighter is not left white when a single-round match ends on the killing hit',()=>{
  const {w,p,q}=duel(1);w.autoplay=false;w.online=true;w.remoteInput={};q.hp=1;const s={};let peak=0;   // nobody steers him: a CPU walks away now and then
  for(let t=0;t<3;t+=1/60){if(!w.ended&&p.attackTime<=0)attack(w,p);step(w,{});step(w,{});
    peak=Math.max(peak,bodyCue(s,q,{frozen:w.hitStop>0&&!w.ended,dt:1/60}).hit);}
  assert.equal(w.ended,true);assert.ok(peak>.5);assert.equal(s.pop,0);
});
