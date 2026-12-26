import test from 'node:test';
import assert from 'node:assert/strict';
import {battleInput,createWorld,step,sprint,jump,skill,STEP,FINISHERS,EDGE} from '../arena-core.js';
import {readPad,rumble} from '../arena-session.js';

function setup(char='swordsman',stage='port'){
  const w=createWorld({chars:[char,'guardian'],stage});w.training=true;w.online=true;
  w.crates=[];w.pieces=[];
  const [p,q]=w.fighters;
  Object.assign(p,{x:-1,z:3,fx:1,energy:3});
  Object.assign(q,{x:.5,z:3,fx:-1});
  return {w,p,q};
}
function frames(w,n,input={}){for(let i=0;i<n;i++)step(w,input,STEP);}
function keys(w,p,seq){
  for(const k of seq){
    battleInput(w,p,k==='U'?'HeavyDown':'KeyJ');
    if(k==='U')battleInput(w,p,'HeavyUp');
  }
}
const hits=w=>w.events.filter(e=>e.type==='hit');
for(const char of Object.keys(FINISHERS)){
  test(char+' can buffer mixed routes and still perform the original jab chain',()=>{
    for(const seq of ['JJU','JUJ','JJJ']){
      const {w,p}=setup(char);
      keys(w,p,seq);frames(w,178);
      assert.equal(hits(w).length,3,seq);
      assert.equal(w.events.find(e=>e.type==='technique')?.name,
        seq==='JJU'?FINISHERS[char].name:seq==='JUJ'?'反身截击':undefined);
    }
  });
  test(char+' can jump, scoop a grounded target and spike into a bounce',()=>{
    const {w,p}=setup(char);jump(p);frames(w,10);keys(w,p,'JJU');frames(w,180);
    assert.deepEqual(hits(w).map(e=>e.kind),['air','air','slam']);
    assert.ok(w.events.some(e=>e.type==='groundBounce'));
    assert.ok(w.events.some(e=>e.type==='fracture'));
  });
}
test('player two can chain from a snapshot in the middle of the first jab',()=>{
  const {w,q}=setup();keys(w,q,'JJ');frames(w,18);
  const copy=JSON.parse(JSON.stringify(w));keys(copy,copy.fighters[1],'U');frames(copy,152);
  assert.equal(hits(copy).length,3);assert.ok(hits(copy).every(e=>e.attacker===1));
  assert.ok(copy.events.some(e=>e.type==='technique'&&e.name===FINISHERS.guardian.name));
});
test('a parry cancels the rest of the buffered route',()=>{
  const {w,p}=setup();w.remoteInput={guard:true};
  keys(w,p,'JJU');frames(w,185);
  assert.ok(w.events.some(e=>e.type==='parry'));assert.equal(hits(w).length,0);
  assert.deepEqual(p.nextMoves,[]);
});
test('release distinguishes a tap, a held guard breaker and cancellation',()=>{
  const {w,p,q}=setup();
  battleInput(w,p,'HeavyDown');frames(w,15);battleInput(w,p,'HeavyUp');
  assert.equal(p.attackType,'heavy');assert.equal(p.charge,null);
  const match=setup();match.w.remoteInput={guard:true};
  battleInput(match.w,match.p,'HeavyDown');frames(match.w,72);
  assert.equal(match.q.hp,100);battleInput(match.w,match.p,'HeavyUp');frames(match.w,35);
  assert.equal(match.p.tech,'power');assert.equal(match.q.hp,77);
  assert.ok(match.w.events.some(e=>e.type==='guardBreak'));
  const other=setup();
  battleInput(other.w,other.p,'HeavyDown');frames(other.w,34);battleInput(other.w,other.p,'CancelHold');
  frames(other.w,190);battleInput(other.w,other.p,'HeavyUp');assert.equal(other.q.hp,100);
});
test('a sprint overrides charge, while a tap up + heavy launches',()=>{
  const {w,p}=setup();sprint(p);keys(w,p,'U');assert.equal(p.tech,'run');
  frames(w,42);assert.equal(hits(w).length,1);
  const n=setup();battleInput(n.w,n.p,'HeavyDown',{z:-1});frames(n.w,51);
  jump(n.p);frames(n.w,10);keys(n.w,n.p,'JJU');frames(n.w,179);
  assert.deepEqual(hits(n.w).map(e=>e.kind),['upper','air','air','slam']);
});
test('taunting never forces a lockout, never deals damage and has a cooldown',()=>{
  const {w,p,q}=setup();battleInput(w,p,'KeyT');frames(w,15);assert.ok(p.tauntTime>0);
  frames(w,12,{x:-1});assert.equal(p.tauntTime,0);assert.equal(q.hp,100);
  battleInput(w,p,'KeyT');assert.equal(p.tauntTime,0);keys(w,p,'J');assert.ok(p.attackTime>0);
});
for(const stage of ['port','snow','desert']){
  test(stage+' rear wall hits persist until a new round and only collapse once',()=>{
    const {w,q}=setup('swordsman',stage);
    const crash=()=>{
      Object.assign(q,{x:w.walls[0].x,z:EDGE.zBack+.018,vz:-12,knocked:.85,y:1,grounded:false});
      w.hitStop=0;frames(w,1);
    };
    crash();assert.equal(w.walls[0].hp,1);crash();crash();
    assert.equal(w.walls[0].hp,0);assert.equal(w.events.filter(e=>e.type==='collapse').length,1);
    w.roundOver=STEP;frames(w,10);assert.ok(w.walls.every(m=>m.hp===2&&m.brokenAt===null));
  });
  test(stage+' only a landed level three can flatten a building in one strike',()=>{
    for(const level of [2,3]){
      const {w,p}=setup('swordsman',stage);
      skill(w,p,level);frames(w,840);   // the wall falls when the film ends: his now runs 5 s
      assert.equal(w.walls.filter(m=>!m.hp).length,level===3?1:0);
    }
  });
}
const pad=(axes,...n)=>({axes,buttons:Array.from({length:16},(_,i)=>({pressed:n.includes(i)}))});
test('pad handles stick drift, analog intensity, d-pad and menu edges',()=>{
  assert.equal(readPad(pad([.1,.09])).x,0);
  const half=readPad(pad([.61,0]));assert.ok(Math.abs(half.x-.5)<.001);
  const a=readPad(pad([0,0],14,8));assert.equal(a.direction,'ArrowLeft');assert.equal(a.help,true);
  const held=readPad(pad([0,0],14,8),a);assert.equal(held.direction,'');assert.ok(!held.help);
});
test('pad buttons are one-shot and simultaneous chords suppress dodge',()=>{
  const a=readPad(pad([],3));assert.deepEqual(a.commands,['HeavyDown']);
  assert.deepEqual(readPad(pad([],3),a).commands,[]);
  assert.deepEqual(readPad(null,a).commands,['CancelHold']);
  assert.deepEqual(readPad(pad([]),a).commands,['HeavyUp']);
  assert.deepEqual(readPad(pad([],5,7)).commands,['KeyL']);
  assert.deepEqual(readPad(pad([],4,5)).commands,['Awaken']);
  assert.deepEqual(readPad(pad([],4,7)).commands,['KeyL']);
});
test('unsupported or disconnected motors are optional',()=>{
  rumble(null);rumble({vibrationActuator:{playEffect(){throw Error('device lost');}}});
  let pulse;rumble({vibrationActuator:{playEffect:(kind,opts)=>{pulse=[kind,opts.duration];}}},.8,124);
  assert.deepEqual(pulse,['dual-rumble',124]);
});
