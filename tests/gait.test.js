// Running, starting, stopping and turning back: which clip the pose driver picks over the real simulation, and what the baked clips look like.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/addons/GLTFLoader.js';
import {instantiate} from '../arena-glb.js';
import {TRIPO_CHARS,configureTripo,tripoStride} from '../arena-tripo.js';
import {STEP,createWorld,step,sprint} from '../arena-core.js';
import {STAGES} from '../arena-roster.js';
import {groundGait,leaveGait,GAIT} from '../arena-gait.js';
import {bootContact} from '../arena-feedback.js';

const stride=tripoStride(TRIPO_CHARS.swordsman);
// Plays `script(t,p,w)` -> input through the core and records what the driver answers at 60 pictures a second.
function play(script,time,{stage='port',x=-8,z=3,frozen,guest,late=()=>false,blocked=()=>false}={}){
  const w=createWorld({chars:['swordsman','guardian'],stage});w.training=true;w.crates=[];w.pieces=[];w.nextCannonTick=w.nextWaveTick=w.nextMonsterTick=w.nextSupplyTick=1e9;
  const p=w.fighters[0];Object.assign(p,{x,z,fx:1,fz:0,aimAssist:false});Object.assign(w.fighters[1],{x:12,z:-6});
  const s={mode:''},out=[];let was=[p.x,p.z],phase=0,n=0,seen=structuredClone(p);
  for(let t=0;t<time;t+=1/60){
    for(let i=0;i<2;i++)step(w,script(t,p,w)||{});
    if(!guest||n%3===0&&!late(t))seen=structuredClone(p);n++;
    const q=guest?seen:p,speed=Math.hypot(q.vx,q.vz),travelled=guest?speed/60:Math.hypot(p.x-was[0],p.z-was[1]),still=frozen?.(t);was=[p.x,p.z];
    const g=groundGait(s,q,{dt:still?0:1/60,travelled:still?0:travelled,stride,phase,walking:q.grounded&&speed>1,blocked:blocked(t)});
    if(g)phase=g.phase;else leaveGait(s,1/60);
    out.push({t,clip:g?.clip||'idle',...g,x:p.x,speed,running:p.running});
  }
  return out;
}
const run=(p,dir=1)=>{if(!p.running)sprint(p);return {x:dir};};
const spans=seq=>seq.reduce((a,d)=>{if(a.at(-1)!==d.clip)a.push(d.clip);return a;},[]);

test('a sprint pushes off at once, lands in the run and stops in a skid',()=>{
  const seq=play((t,p)=>t<.1?{}:t<1?run(p):{},2);
  assert.deepEqual(spans(seq),['idle','run_start','run','brake','idle']);
  assert.equal(seq.find(d=>d.running).clip,'run_start','no picture is lost before the start shows');
  const start=seq.filter(d=>d.clip==='run_start');
  assert.ok(start.length>8&&start.length<22,'the start takes '+start.length+' pictures');
  for(let i=1;i<start.length;i++)assert.ok(start[i].frame>=start[i-1].frame&&start[i].frame-start[i-1].frame<1.6);
  assert.ok(seq.find(d=>d.clip==='run').frame<1.6,'the run takes over on the landing');
  const brake=seq.filter(d=>d.clip==='brake');
  assert.ok(brake[0].frame<1&&brake[0].skid>0&&brake.at(-1).frame>12&&brake.at(-1).skid===0);
});
test('the start continues a walk from the foot that is on the deck',()=>{
  const variants=new Set();
  for(const wait of [.3,.36,.42,.48,.54]){
    const seq=play((t,p)=>t<wait?{x:1}:run(p),wait+.8),i=seq.findIndex(d=>/run/.test(d.clip)),before=seq[i-1],now=seq[i];
    variants.add(now.clip);assert.match(now.clip,/^run_start/);
    assert.equal(now.phase<.5,before.phase<.5,'the same leg swings through');
    const land=seq.find(d=>d.clip==='run');assert.ok(Math.abs(land.phase-(now.clip==='run_start_b'?.5:0))<.1,'lands on the other foot '+land.phase);
  }
  assert.equal(variants.size,2);
});
test('a short gap in the input neither restarts nor stops for long',()=>{
  const seq=play((t,p)=>t<.7||t>.76?run(p):{},1.4),after=seq.filter(d=>d.t>.8);
  assert.ok(after.every(d=>d.clip==='run'),spans(seq).join());
});
test('a tap of the sprint ends without a skid; moving on cancels a skid at once',()=>{
  assert.ok(!spans(play((t,p)=>t<.07?run(p):{},.6)).includes('brake'));
  const seq=play((t,p)=>t<.8?run(p):t<.95?{}:{x:1},1.4);
  assert.ok(seq.some(d=>d.clip==='brake'));assert.ok(seq.filter(d=>d.t>.99).every(d=>d.clip==='walk'));
});
test('turning back while running braces, then pushes off the other way',()=>{
  const seq=play((t,p)=>run(p,t<.9?1:-1),1.8),turn=seq.filter(d=>d.clip==='turn_skid');
  assert.deepEqual(spans(seq).slice(-3),['run','turn_skid','run']);
  assert.ok(turn[0].t<.92&&turn[0].yaw>.9&&turn[0].skid>0,'on the picture of the turn');
  assert.ok(turn.length*1/60<.45);for(let i=1;i<turn.length;i++)assert.ok(turn[i].frame>=turn[i-1].frame&&turn[i].yaw<=turn[i-1].yaw);
  // A curve is not a turn.
  assert.ok(!spans(play((t,p)=>{if(!p.running)sprint(p);const a=t*4;return {x:Math.cos(a),z:Math.sin(a)};},1.2)).includes('turn_skid'));
});
test('strides follow the ground: slowed in sand he walks, against a wall he runs on the spot',()=>{
  const sand=STAGES.desert.zones[0],wade=play((t,p)=>run(p),1.2,{stage:'desert',x:sand.x-1.2,z:sand.z}).filter(d=>d.t>.6&&d.speed<6);
  assert.ok(wade.length>5&&wade.some(d=>d.clip==='walk'));
  const wall=play((t,p)=>run(p),1.6,{x:7.5}).filter(d=>d.t>1.3);
  assert.ok(wall.every(d=>d.clip==='run'));assert.ok(Math.abs(wall.at(-1).x-wall[0].x)<.01);
  assert.ok(new Set(wall.map(d=>d.frame.toFixed(1))).size>6,'the legs keep going');
});
test('the chili sprint runs without a flag, without flicker',()=>{
  // The fire drives him on whatever the stick does; when it burns out he skids, or walks on if the stick is held.
  for(const [hold,guest] of [[false,false],[true,false],[true,true]]){
    const seq=play((t,p)=>{p.spicyTime=t<1?3:0;return hold||t<.3?{x:1}:{};},1.7,{guest});
    assert.deepEqual(spans(seq),['run_start','run',...hold?['walk']:['brake','idle']],spans(seq).join());
  }
});
test('no skid on ice, and a frozen picture holds the pose',()=>{
  const ice=STAGES.snow.zones.find(z=>z.kind==='ice'||z.type==='ice')||STAGES.snow.zones[0];
  assert.ok(!spans(play((t,p)=>{if(t<.4)return run(p);p.terrain='ice';return {};},.6,{stage:'snow',x:ice.x-1,z:ice.z})).includes('brake'));
  const seq=play((t,p)=>run(p),1,{frozen:t=>t>.6&&t<.8}).filter(d=>d.t>.62&&d.t<.79);
  assert.equal(new Set(seq.map(d=>d.frame)).size,1);
});
test('an online guest with 20 snapshots a second sees the same sequence',()=>{
  const seq=play((t,p)=>t<1?run(p):t<1.7?{}:run(p,-1),2.6,{guest:true});
  assert.deepEqual(spans(seq),['run_start','run','brake','idle','run_start','run'],spans(seq).join());
  const back=play((t,p)=>run(p,t<.9?1:-1),1.8,{guest:true});assert.deepEqual(spans(back),['run_start','run','turn_skid','run'],spans(back).join());
});
test('a boot raises dust when it lands, once a step',()=>{
  const seq=play((t,p)=>run(p),1.2).filter(d=>d.clip==='run'),state={},p={x:0,z:0,fx:1,fz:0,y:0,hp:100,support:'ground',grounded:true};
  const hits=seq.flatMap((d,i)=>bootContact(state,p,d.phase,true,.7)&&i?[d.phase%.5]:[]);
  assert.ok(hits.length>=3&&hits.every(x=>x<.08),hits.join());
  assert.equal(bootContact({},p,.1,true,.7).x,.7);
});

// ---- the baked clips
const file=(id,lite)=>new URL('../models/tripo-'+(id==='swordsman'?'pirate':id)+'-animated'+(lite?'-lite':'')+'.glb',import.meta.url);
async function load(id,lite){
  const input=fs.readFileSync(file(id,lite)),size=input.readUInt32LE(12),json=JSON.parse(input.subarray(20,20+size));
  json.materials=json.materials.map(m=>({name:m.name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1]}}));
  const text=Buffer.from(JSON.stringify(json)),padded=Buffer.alloc(Math.ceil(text.length/4)*4,32);text.copy(padded);
  const tail=input.subarray(20+size),buffer=Buffer.alloc(20+padded.length+tail.length);
  input.copy(buffer,0,0,20);buffer.writeUInt32LE(buffer.length,8);buffer.writeUInt32LE(padded.length,12);padded.copy(buffer,20);tail.copy(buffer,20+padded.length);
  const parsed=await new Promise((res,rej)=>new GLTFLoader().parse(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'',res,rej));
  const g=instantiate({scene:parsed.scene,clips:parsed.animations},{ink:0,preserveMaterials:true});configureTripo(g,TRIPO_CHARS[id]);return g;
}
const CLIPS={run:16,run_start:GAIT.start,run_start_b:GAIT.start,brake:GAIT.brake,turn_skid:GAIT.turn};
for(const id of Object.keys(TRIPO_CHARS))test(id+' runs on the deck: a flight between the steps, no sliding boot, no snap from clip to clip',async()=>{
  const lite=await load(id,true);for(const c in CLIPS)assert.ok(lite.actions[c],'lite '+c);
  const g=await load(id),cfg=TRIPO_CHARS[id],body=g.tripoSway.body,v=new THREE.Vector3(),deg=THREE.MathUtils.radToDeg;
  for(const c in CLIPS)assert.ok(Math.abs(g.actions[c].getClip().duration-CLIPS[c]/24)<.001,c);
  if(id!=='swordsman'){const meta=JSON.parse(fs.readFileSync(new URL(`../models/tripo-${id}-animated.json`,import.meta.url)));
    assert.ok(Math.abs(meta.run.amp-cfg.run.amp)<.002&&meta.run.duty===cfg.run.duty,'game and export agree on the stride');}
  const at=(clip,f)=>{g.pose(clip,f/24);g.root.updateMatrixWorld(true);body.skeleton.update();},P=i=>body.getVertexPosition(i,v).applyMatrix4(body.matrixWorld);
  at('idle',0);
  // Each boot is the lowest slice of the standing model, left and right; its sole is told apart by height.
  const boots=[[],[]];for(let i=0;i<body.geometry.attributes.position.count;i++){P(i);if(v.y<.3&&Math.abs(v.x)<1.2)boots[v.x>0?0:1].push(i);}
  const low=b=>{const y=boots[b].map(i=>P(i).y).sort((a,c)=>a-c),n=Math.max(3,y.length*.03|0);return y.slice(0,n).reduce((a,c)=>a+c,0)/n;};
  const deck=[low(0),low(1)],height=()=>[0,1].map(b=>low(b)-deck[b]);
  // The front third of each sole: the part that carries him from the landing to the push-off.
  const balls=boots.map((list,b)=>{const sole=list.filter(i=>P(i).y<deck[b]+.09).map(i=>[i,P(i).z]).sort((a,c)=>a[1]-c[1]);return sole.slice(sole.length*.6|0,sole.length*.9|0).map(q=>q[0]);});
  const ball=b=>balls[b].reduce((a,i)=>a+P(i).z,0)/balls[b].length;

  let air=0;const perFrame=g.stride.run/16;
  for(const b of [0,1]){let marks=[];
    for(let f=0;f<=cfg.run.duty*16-1e-6;f++){at('run',(f+b*8)%16);assert.ok(Math.abs(height()[b])<.09,`boot ${b} stands on the deck at ${f}: ${height()[b].toFixed(2)}`);marks.push(ball(b)+perFrame*f);}
    assert.ok(Math.max(...marks)-Math.min(...marks)<.16,`boot ${b} slides ${(Math.max(...marks)-Math.min(...marks)).toFixed(2)}`);}
  for(let f=0;f<16;f+=.5){at('run',f);const h=height();if(Math.min(...h)>.05)air++;}
  assert.ok(air>=6,'both boots leave the deck ('+air+' half-frames)');
  for(const c in CLIPS)for(let f=0;f<=CLIPS[c];f++){at(c,f);assert.ok(Math.min(...height())>-.1,`${c} ${f}: boot ${Math.min(...height()).toFixed(2)} in the deck`);}

  // The clips meet: the last picture of one is the first of the next.
  const bones=body.skeleton.bones,snap=(c,f)=>{at(c,f);return bones.map(o=>[o.getWorldPosition(new THREE.Vector3()),o.getWorldQuaternion(new THREE.Quaternion())]);};
  const gap=(a,b)=>Math.max(...a.map((q,i)=>q[0].distanceTo(b[i][0])));
  assert.ok(gap(snap('run_start',9),snap('run',0))<.12);assert.ok(gap(snap('run_start_b',9),snap('run',8))<.12);
  assert.ok(gap(snap('turn_skid',12),snap('run',0))<.12);assert.ok(gap(snap('run',16),snap('run',0))<.01);
  for(const c in CLIPS){let was=null;for(let f=0;f<=CLIPS[c];f+=.5){const now=snap(c,f);
    if(was)now.forEach((q,k)=>{assert.ok(q[0].distanceTo(was[k][0])<.75,`${c} ${f} ${bones[k].name} jumps`);assert.ok(q[1].angleTo(was[k][1])<1.15,`${c} ${f} ${bones[k].name} flips ${deg(q[1].angleTo(was[k][1])).toFixed(0)}`);});was=now;}}
  // It reads from the stands: the head leads the hips in a run and trails them in the skid, heels dug in ahead.
  const point=n=>n.getWorldPosition(new THREE.Vector3()),lead=()=>point(g.tripoLook.head).z-(point(bones.find(b=>b.name.endsWith('Root'))||bones[0]).z);
  at('idle',0);const stand=lead();at('run',2);assert.ok(lead()-stand>.25,'leans into the run '+(lead()-stand).toFixed(2));
  at('brake',2);assert.ok(lead()-stand<-.12,'leans back against it '+(lead()-stand).toFixed(2));assert.ok(ball(0)-ball(1)>.12*cfg.walk.amp/.18*cfg.scale,'one heel far ahead');
});

test('a guest whose snapshots come late keeps running, and still brakes when the stick is let go',()=>{
  const seq=play((t,p)=>t<1.6?run(p):{},2.6,{guest:true,x:-12,late:t=>t>.8&&t<.95||t>1.1&&t<1.25});
  assert.ok(seq.filter(d=>d.t>.7&&d.t<1.6).every(d=>d.clip==='run'),'no skid flashes up');
  assert.ok(seq.some(d=>d.t>1.6&&d.clip==='brake'));
});
test('against a standing body he pushes upright, and runs on when the way is free',()=>{
  const seq=play((t,p)=>run(p),2,{x:-12,blocked:t=>t>.8&&t<1.3});
  assert.ok(seq.filter(d=>d.t>.85&&d.t<1.28).every(d=>d.clip==='walk'));assert.equal(seq.at(-1).clip,'run');
  assert.ok(play((t,p)=>run(p),.6,{blocked:()=>true}).every(d=>d.clip!=='run_start'),'no push-off into him');
});
