import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/addons/GLTFLoader.js';
import {instantiate} from '../arena-glb.js';
import {poseCannonCrew} from '../arena-crew.js';
// arena-glb.js set()/update(): the game names a clip and a time in every frame, the blend between clips is made here.
async function load(name){
  const input=fs.readFileSync(new URL('../models/'+name+'.glb',import.meta.url)),size=input.readUInt32LE(12),json=JSON.parse(input.subarray(20,20+size));
  json.materials=json.materials.map(m=>({name:m.name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1]}}));
  const text=Buffer.from(JSON.stringify(json)),padded=Buffer.alloc(Math.ceil(text.length/4)*4,32);text.copy(padded);
  const tail=input.subarray(20+size),buffer=Buffer.alloc(20+padded.length+tail.length);
  input.copy(buffer,0,0,20);buffer.writeUInt32LE(buffer.length,8);buffer.writeUInt32LE(padded.length,12);padded.copy(buffer,20);tail.copy(buffer,20+padded.length);
  const parsed=await new Promise((res,rej)=>new GLTFLoader().parse(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'',res,rej));
  return instantiate({scene:parsed.scene,clips:parsed.animations},{ink:0,preserveMaterials:true});
}
const shown=g=>Object.entries(g.actions).filter(([,a])=>a.isScheduled()&&a.enabled&&a.getEffectiveWeight()>0).map(([n,a])=>[n,a.getEffectiveWeight()]),sum=g=>shown(g).reduce((n,[,w])=>n+w,0);
test('a blend starts from what is on screen: the weights always add up to one, also when a third clip comes in half-way',async()=>{
  const g=await load('tripo-cook-animated-lite'),dt=1/60;g.set('idle',0);g.update(dt);
  // clip, frames it is asked for, fade
  for(const [name,n,fade] of [['walk',3,.12],['guard',2,.12],['walk',1,.12],['guard',20,.12],['heavy',1,.045],['idle',1,.12],['heavy',4,.045],['guard_parry',2,.06],['idle',30,.12],['run',1,0],['idle',2,.12]]){
    const before=Object.fromEntries(shown(g));g.set(name,.1,{fade});
    for(const [clip,w] of shown(g))assert.ok(Math.abs(w-(before[clip]||0))<1e-6,`${clip} jumps from ${before[clip]||0} to ${w} when ${name} comes in`);
    for(let i=0;i<n;i++){g.update(i===1?0:dt);assert.ok(Math.abs(sum(g)-1)<1e-6,`${name} ${i}: ${JSON.stringify(shown(g))}`);}
    if(n*dt>fade+dt||!fade)assert.deepEqual(shown(g).map(([c])=>c),[name],'nothing is left behind');
  }
  g.set('walk',.1);g.update(dt);g.pose('walk',.2);assert.deepEqual(shown(g),[['walk',1]],'a film shows its clip alone, also when it was still fading in');
  g.set('idle',0);for(let i=0;i<20;i++)g.update(dt);assert.deepEqual(shown(g),[['idle',1]]);
});
test('clips shown together share the weight: always one in all, coming in, changing shares, leaving, and cut off by a film',async()=>{
  const g=await load('tripo-cook-animated-lite'),dt=1/60,one=what=>assert.ok(Math.abs(sum(g)-1)<1e-6,`${what}: ${JSON.stringify(shown(g))}`);g.set('guard',.5);g.update(dt);
  for(let i=0;i<30;i++){const side=i/29*.8;g.set('guard_walk',.1,{along:[['guard_side',.2,side],['guard',.5,.1]]});g.update(dt);one('steps '+i);}
  assert.deepEqual(Object.fromEntries(shown(g).map(([n,w])=>[n,+w.toFixed(3)])),{guard_walk:.1,guard_side:.8,guard:.1});
  g.set('guard',.5);let was=Object.fromEntries(shown(g));assert.ok(Math.abs(was.guard_side-.8)<1e-6,'nothing jumps when he stops');for(let i=0;i<20;i++){g.update(dt);one('stops '+i);}assert.deepEqual(shown(g),[['guard',1]]);
  g.set('guard_walk',.1,{along:[['guard_side',.2,.5]]});g.update(dt);one('again');g.set('heavy',.1,{fade:.045});for(let i=0;i<6;i++){g.update(dt);one('strikes '+i);}assert.deepEqual(shown(g),[['heavy',1]]);
  g.set('guard_walk',.1,{along:[['guard_side',.2,.5]]});for(let i=0;i<20;i++)g.update(dt);g.set('guard_walk',.1);g.update(dt);assert.deepEqual(shown(g),[['guard_walk',1]],'alone again');
  g.set('guard_walk',.1,{along:[['guard_side',.2,.5]]});g.update(dt);g.pose('ult',.2);g.update(0);assert.deepEqual(shown(g),[['ult',1]]);
});
test('the onlookers really change their pose: the gunner reaches for the fuse, then cheers',async()=>{
  const glb=await load('tripo-crowd-sailor'),c=new THREE.Group();c.add(glb.root);c.userData={glb,torch:new THREE.Group(),flame:new THREE.Group(),legs:[]};glb.set('idle',0);glb.update(0);
  const wait=ms=>new Promise(ok=>setTimeout(ok,ms)),play=async(fired)=>{for(let i=0;i<16;i++){poseCannonCrew(c,.5,1,fired,.2);await wait(20);}return shown(glb);};
  assert.deepEqual((await play(false)).map(([n])=>n),['reach']);assert.deepEqual((await play(true)).map(([n])=>n),['cheer']);
});
