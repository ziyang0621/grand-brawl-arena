// 灶火's ultimate 「烈焰飞轮脚」 as a film: paths, places, lens, clips.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/addons/GLTFLoader.js';
import {instantiate} from '../arena-glb.js';
import {TRIPO_CHARS,configureTripo} from '../arena-tripo.js';
import {STEP,EDGE,RUSH,RUSH_MISS,createWorld,step,skill,floorUnder} from '../arena-core.js';
import {FINAL,cinePlan,cineView,cineK,cineU,cineHeld,castAt,foeAt,subjects,toScreen} from '../arena-cine.js';
import film,{angles,castPose,foePose} from '../arena-ult-kick.js';

const WIDE=16/9,PHONE=9/16,DIRS={L:[1,0],R:[-1,0],F:[0,-1],B:[0,1]},FOES=['swordsman','guardian','brawler','gunner','cook','stormcaller'];
// A real rush until it connects: the world as the film finds it.
function hit({stage='port',x=3,z=4,side='L',foe='brawler',extra=[],d=6}={}){
  const w=createWorld({chars:['cook',foe,...extra],stage}),[p,q]=w.fighters,[dx,dz]=DIRS[side],top=(a,b)=>Math.max(0,floorUnder(stage,a,b,9));
  Object.assign(w,{training:true,online:true,crates:[],pieces:[],zones:[],nextCannonTick:1e9,nextWaveTick:1e9,nextMonsterTick:1e9,nextSupplyTick:1e9});w.remoteInput={x:0,z:0};
  Object.assign(q,{x,z,y:top(x,z),energy:0,rushUsed:true});Object.assign(p,{x:x-dx*d,z:z-dz*d,energy:3,fx:dx,fz:dz});p.y=top(p.x,p.z);
  for(const [i,r] of w.fighters.slice(2).entries())Object.assign(r,{x:x+dx*(1.2+i),z:z+dz*1.2+1,y:0});
  skill(w,p,3);for(let i=0;i<600&&!w.cinema;i++)step(w,{});return w;
}
const PLACES=[{},{side:'R',x:-3},{side:'F',x:5,z:1},{side:'B',x:3,z:-1},{x:14,z:9},{side:'R',x:-13,z:9.6},{stage:'snow',x:4,z:-3},{stage:'snow',side:'R',x:-2,z:3},{stage:'snow',side:'F',x:-9,z:4},
  {stage:'desert',side:'R',x:-9,z:6},{stage:'desert',side:'B',x:3,z:-1},{stage:'desert',x:12,z:8},{stage:'classic',x:2,z:3},{stage:'classic',side:'F',x:0,z:0}];
const name=o=>JSON.stringify(o);

test('the numbers fit together: the house falls on the final blow, which is held long enough for a picture',()=>{
  const T=RUSH.flameKick.film;assert.ok(T>=4.5&&T<=5.5);
  assert.ok(Math.abs(cineU('flameKick',FINAL)-RUSH.flameKick.wallAt)<.002);
  let held=0;for(let u=0;u<=1;u+=.001)if(cineHeld('flameKick',u))held+=.001*T;assert.ok(held>=.25&&held<.5,'held '+held);
  assert.ok(cineK('flameKick',1)<1);
});
test('angles() turns a head and a face direction into the angles of the model',()=>{
  for(const [u,f] of [[[0,1,0],[0,0,1]],[[0,1,0],[1,0,0]],[[0,-1,0],[0,0,1]],[[1,0,0],[0,.3,1]],[[.2,.7,-.4],[.5,.1,.6]]]){
    const a=angles(u,f),q=new THREE.Quaternion().setFromEuler(new THREE.Euler(a.pitch,a.yaw,a.roll,'YXZ')),F=new THREE.Vector3(...f).normalize(),U=new THREE.Vector3(...u);U.addScaledVector(F,-U.dot(F)).normalize();
    assert.ok(new THREE.Vector3(0,0,1).applyQuaternion(q).distanceTo(F)<1e-6);assert.ok(new THREE.Vector3(0,1,0).applyQuaternion(q).distanceTo(U)<1e-6);
  }
});
test('both bodies move without a jump, stay on the stage and above the floor, start and end where the simulation has them',()=>{
  const T=RUSH.flameKick.film,cuts=film.shots.map(s=>s.k);
  for(const o of PLACES)for(const aspect of [WIDE,PHONE]){
    const w=hit(o);assert.ok(w.cinema,name(o)+' never connected');const g=cinePlan(w,aspect),p=w.fighters[0];
    assert.ok(Math.hypot(g.S.x-p.x,g.S.z-p.z)<.06,name(o)+': he ends beside the spot the fight gives him');
    let was=null;
    for(let t=0;t<=T;t+=1/120){
      const k=cineK('flameKick',Math.min(1,t/T)),A=castAt(g,k),B=foeAt(g,k),shot=cuts.filter(c=>c<=k+1e-9).length;
      for(const b of [A,B]){
        assert.ok([b.x,b.y,b.z,b.yaw,b.pitch,b.roll,b.frame].every(Number.isFinite),name(o)+' at '+t);
        assert.ok(b.y+b.pivot>g.T.y+.5,`${name(o)} ${t.toFixed(2)}: hips at ${(b.y+b.pivot).toFixed(2)}`);
      }
      assert.ok(Math.abs(A.x)<=EDGE.x+.3&&Math.abs(A.z)<=EDGE.zFront+.3,`${name(o)} ${t.toFixed(2)}: he leaves the stage`);
      if(was&&was.shot===shot)for(const [a,b,who] of [[was.A,A,'cook'],[was.B,B,'enemy']])assert.ok(Math.hypot(a.x-b.x,a.y+a.pivot-b.y-b.pivot,a.z-b.z)<1.2,`${name(o)} ${who} jumps at ${t.toFixed(2)}`);
      was={A,B,shot};
    }
    const A=castAt(g,1),B=foeAt(g,1);assert.ok(Math.hypot(A.x-g.S.x,A.y-g.S.y,A.z-g.S.z)<.05);assert.ok(Math.hypot(B.x-g.E.x,B.y-g.E.y,B.z-g.E.z)<.05,name(o)+' the enemy is not where the fight takes over');
    const first=castAt(g,0);assert.ok(Math.hypot(first.x-g.H.x,first.y-g.H.y,first.z-g.H.z)<.7,name(o)+' the film does not start on the rush');
  }
});
test('every shot shows whom it promises, wide and upright, from all four sides on every stage',()=>{
  for(const o of PLACES)for(const aspect of [WIDE,PHONE,844/390]){
    const g=cinePlan(hit(o),aspect);
    for(const [i,{shot,u0,u1}] of g.shots.entries())for(const f of [.02,.3,.5,.75,.98]){
      const v=cineView(g,u0+(u1-u0)*f);assert.equal(v.shot,i);
      for(const p of subjects(g,shot,v.k,f)){const q=toScreen(v,p,aspect);assert.ok(q.depth>.3&&Math.abs(q.x)<1&&Math.abs(q.y)<.86,`${name(o)} ${aspect.toFixed(2)} shot ${i} at ${f}: ${q.x.toFixed(2)},${q.y.toFixed(2)}`);}
      assert.ok(v.pos.y>.25&&v.fov>20&&v.fov<=72);
    }
  }
});
test('on the last picture the cook is large and the broken house stands clear of him',()=>{
  for(const o of PLACES)for(const aspect of [WIDE,PHONE]){
    const g=cinePlan(hit(o),aspect),v=cineView(g,cineU('flameKick',FINAL)+.002),A=castAt(g,v.k);if(!g.E.wall)continue;
    const top=toScreen(v,{x:A.x,y:A.y+3.6,z:A.z},aspect),foot=toScreen(v,{x:A.x,y:A.y,z:A.z},aspect),wall=toScreen(v,{x:g.E.x,y:g.E.y+1,z:g.E.z-1.5},aspect);
    assert.ok(top.y-foot.y>.75,`${name(o)} ${aspect.toFixed(2)}: he fills only ${(top.y-foot.y).toFixed(2)}`);
    assert.ok(Math.abs(wall.x)<1&&Math.abs(wall.x-foot.x)>.3,`${name(o)} ${aspect.toFixed(2)}: house ${wall.x.toFixed(2)}, cook ${foot.x.toFixed(2)}`);
  }
});
test('reduced motion plays the same story lower down, and in the air he hits every time',()=>{
  const g=cinePlan(hit(),WIDE,true);assert.equal(g.shots.length,1);
  let high=0;for(let s=0;s<5;s+=.02)high=Math.max(high,foePose(g,s).p[1]);assert.ok(high<6.5,'flies to '+high);
  const h=cinePlan(hit(),WIDE);let touches=0;
  for(let s=.98;s<1.95;s+=1/120){const a=castPose(h,s),b=foePose(h,s),foot=a.p.map((v,i)=>v+(a.frame<=21&&a.frame>=16?[0,1,0][i]:a.f[i])*1.9);if(Math.hypot(...foot.map((v,i)=>v-b.p[i]))<1.3)touches++;}
  assert.ok(touches>45,'foot on the enemy during '+touches+' of 116 frames');
});
test('a miss and a second victim start no error; against every opponent the film can be planned',()=>{
  for(const foe of FOES){const g=cinePlan(hit({foe}),WIDE);assert.ok(cineView(g,.5));}
  const w=hit({foe:'guardian',extra:['gunner']});assert.ok(cinePlan(w,WIDE).shots.length===film.shots.length);
  assert.ok(RUSH_MISS>0&&STEP>0);
  assert.equal(film.body({fx:1,fz:0},{phase:'miss',t:0}),null);assert.equal(film.body({fx:1,fz:0},null),null);
  for(let t=0;t<.4;t+=.02){const b=film.body({fx:-1,fz:0},{phase:'go',t});assert.ok([b.pitch,b.yaw,b.roll,b.pivot].every(Number.isFinite));}
});

async function load(lite){   // the model without its textures: node has no images
  const input=fs.readFileSync(new URL('../models/tripo-cook-animated'+(lite?'-lite':'')+'.glb',import.meta.url)),size=input.readUInt32LE(12),json=JSON.parse(input.subarray(20,20+size));
  json.materials=json.materials.map(m=>({name:m.name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1]}}));
  const text=Buffer.from(JSON.stringify(json)),padded=Buffer.alloc(Math.ceil(text.length/4)*4,32);text.copy(padded);
  const tail=input.subarray(20+size),buffer=Buffer.alloc(20+padded.length+tail.length);
  input.copy(buffer,0,0,20);buffer.writeUInt32LE(buffer.length,8);buffer.writeUInt32LE(padded.length,12);padded.copy(buffer,20);tail.copy(buffer,20+padded.length);
  const parsed=await new Promise((res,rej)=>new GLTFLoader().parse(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'',res,rej));
  const g=instantiate({scene:parsed.scene,clips:parsed.animations},{ink:0,preserveMaterials:true});configureTripo(g,TRIPO_CHARS.cook);return g;
}
test('his clips are in both models, long enough for every pose the film asks for, and no limb flips',async()=>{
  let last=0;const g0=cinePlan(hit(),WIDE);for(let k=0;k<=1;k+=.002)last=Math.max(last,castAt(g0,k).frame);assert.ok(last<=film.frames);
  for(const lite of [true,false]){
    const g=await load(lite),body=g.tripoSway.body,limbs=body.skeleton.bones,P=new THREE.Vector3(),Q=new THREE.Quaternion();
    for(const [clip,end] of [['ult_ready',13],['ult_go',8],['ult_miss',17],['ult',128]]){
      assert.ok(g.actions[clip],(lite?'lite ':'')+clip);assert.ok(Math.abs(g.actions[clip].getClip().duration-end/24)<.002,clip+' lasts '+g.actions[clip].getClip().duration*24);
      let was=null;for(let f=0;f<=end;f+=.5){g.pose(clip,f/24);g.root.updateMatrixWorld(true);
        const now=limbs.map(o=>[o.getWorldPosition(P.clone()),o.getWorldQuaternion(Q.clone())]);
        if(was)now.forEach((n,k)=>{assert.ok(n[0].distanceTo(was[k][0])<.75,`${clip} ${f} ${limbs[k].name} moves ${n[0].distanceTo(was[k][0]).toFixed(2)}`);assert.ok(n[1].angleTo(was[k][1])<1.15,`${clip} ${f} ${limbs[k].name} turns ${n[1].angleTo(was[k][1]).toFixed(2)}`);});was=now;}
    }
    // the kicks are kicks: the foot is far from the hip and at the height the pose promises
    const at=(frame,bone)=>{g.pose('ult',frame/24);g.root.updateMatrixWorld(true);return g.bones[bone].getWorldPosition(new THREE.Vector3());};
    for(const [frame,ankle,low,high] of [[18,'tripo0_Left_Limb_2',3.2,5],[35,'tripo0_Left_Limb_2',1.6,3.2],[50,'tripo1_Right_Limb_2',1.6,3.2],[88,'tripo0_Left_Limb_2',1.8,3.4],[102,'tripo0_Left_Limb_2',2.4,4.2]]){
      const y=at(frame,ankle).y;assert.ok(y>low&&y<high,`frame ${frame}: ${ankle} at ${y.toFixed(2)}`);
    }
  }
});
