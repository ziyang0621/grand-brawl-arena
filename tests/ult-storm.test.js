// 云雀's film 「龙卷落天雷」: the paths, the pictures, the clips, and the set that draws it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/addons/GLTFLoader.js';
import {instantiate} from '../arena-glb.js';
import {TRIPO_CHARS,configureTripo} from '../arena-tripo.js';
import {STEP,CAST,createWorld,step,skill,floorUnder} from '../arena-core.js';
import {FINAL,cineK,cineU,cineHeld,cinePlan,cineView,subjects,toScreen} from '../arena-cine.js';
import film from '../arena-ult-storm.js';

const WIDE=16/9,TALL=9/16,LEN=CAST.thunder.film,SPOTS=[[0,4],[-9,0],[9,6],[13,-5],[-14,7],[3,-7]],SIDES=[[-1,0],[1,0],[0,1],[0,-1]];
function frozen(stage,x,z,dx,dz){
  const w=createWorld({chars:['stormcaller','guardian'],stage}),[p,q]=w.fighters,top=(a,b)=>Math.max(0,floorUnder(stage,a,b,9)),r=5;
  const px=Math.max(-17,Math.min(17,x+dx*r)),pz=Math.max(-9.8,Math.min(9.8,z+dz*r));
  Object.assign(q,{x,z,y:top(x,z)});Object.assign(p,{x:px,z:pz,y:top(px,pz)});w.crates=[];w.pieces=[];
  w.cinema={id:0,char:'stormcaller',kind:'thunder',level:3,mate:null,targets:[1],t:0,T:LEN,x:p.x,z:p.z,tx:x,ty:q.y,tz:z,end:{x,y:q.y+4.5,z}};return w;
}
const everywhere=function*(){for(const stage of ['port','desert','snow'])for(const [x,z] of SPOTS)for(const [dx,dz] of SIDES)yield [stage,x,z,dx,dz];};

test('played by the real simulation: the film has its full length, hits on its beats and leaves him in the air',()=>{
  const w=createWorld({chars:['stormcaller','guardian'],stage:'port'}),[p,q]=w.fighters;w.crates=[];w.pieces=[];w.pickups=[];w.training=true;w.intro=0;
  Object.assign(p,{x:-3,z:3,y:0,fx:1,fz:0,energy:3});Object.assign(q,{x:2,z:3,y:0,fx:-1,fz:0});
  skill(w,p,3);let t=0;while(!w.cinema&&t<4){step(w,{});t+=STEP;}
  assert.equal(w.cinema?.kind,'thunder');assert.equal(w.cinema.T,LEN);assert.ok(Math.abs(w.cinema.end.x-q.x)<.01&&w.cinema.end.y>q.y+4);
  t=0;while(w.cinema&&t<9){step(w,{});t+=STEP;}
  assert.ok(Math.abs(t-LEN)<.1);assert.ok(q.y>3.5,'he falls from the sky');assert.ok(q.hp<100);
});
test('both paths are continuous, above the floor and end where the fight goes on',()=>{
  for(const [stage,x,z,dx,dz] of everywhere()){
    const g=cinePlan(frozen(stage,x,z,dx,dz),WIDE);for(let i=0;i<7;i++)cineView(g,g.shots[i].u0+1e-4);
    const cuts=g.shots.map(s=>s.u0);let was=null;
    for(let i=0;i<=LEN*120;i++){
      const u=Math.min(1,i/120/LEN),k=cineK('thunder',u),a=film.caster(g,k),f=film.foe(g,k),l=film.look(g,k);
      for(const q of [a,f,l])for(const key of ['x','y','z','yaw'])assert.ok(Number.isFinite(q[key]),key+' at '+u);
      assert.ok(a.y>=g.S.y-1e-6&&f.y>=g.T.y-1e-6,'below the floor');assert.ok(Math.abs(f.x)<17.5+3&&Math.abs(f.z)<10.3+3);
      if(was){const cut=cuts.some(c=>c>was.u&&c<=u);for(const [n,p,q] of [['caster',a,was.a],['foe',f,was.f]]){
        assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.45,n+' jumps at '+u.toFixed(3));if(!cut){const d=p.yaw-q.yaw;assert.ok(Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<.75,n+' snaps round at '+u.toFixed(3));}}}
      was={u,a,f};
    }
    const a=film.caster(g,0),b=film.caster(g,.93),e=film.foe(g,.93);
    for(const q of [a,b])assert.ok(Math.hypot(q.x-g.S.x,q.y-g.S.y,q.z-g.S.z)<.01);assert.ok(Math.hypot(e.x-g.E.x,e.y-g.E.y,e.z-g.E.z)<.01);
  }
});
test('every shot shows whom it promises, upright and wide, on all three stages',()=>{
  for(const [stage,x,z,dx,dz] of everywhere())for(const aspect of [WIDE,TALL]){
    const g=cinePlan(frozen(stage,x,z,dx,dz),aspect);assert.equal(g.shots.length,7);
    g.shots.forEach((s,i)=>{for(const f of [.02,.3,.6,.98]){const v=cineView(g,s.u0+(s.u1-s.u0)*f);assert.equal(v.shot,i);
      for(const p of subjects(g,s.shot,v.k,f)){const q=toScreen(v,p,aspect);assert.ok(q.depth>.3&&Math.abs(q.x)<.97&&Math.abs(q.y)<.86,`${stage} ${x},${z} ${dx},${dz} shot ${i} at ${f}: ${q.x.toFixed(2)},${q.y.toFixed(2)}`);}}});
  }
});
test('the two never stand in one line with the lens when the bolt comes down',()=>{
  for(const [stage,x,z,dx,dz] of everywhere()){
    const g=cinePlan(frozen(stage,x,z,dx,dz),WIDE),v=cineView(g,cineU('thunder',FINAL)+.02),A=film.caster(g,v.k),B=film.foe(g,v.k);
    const a=toScreen(v,{...A,y:A.y+2.6},WIDE),b=toScreen(v,{...B,y:B.y+1.4},WIDE);assert.ok(Math.hypot((a.x-b.x)*WIDE,a.y-b.y)>.22,`${stage} ${x},${z} ${dx},${dz}: ${Math.hypot((a.x-b.x)*WIDE,a.y-b.y).toFixed(2)}`);
  }
});
test('the pacing: silence before the bolt, no strobe of small bolts, a still picture for those who want one',()=>{
  const at=k=>cineU('thunder',k)*LEN;
  assert.ok(at(FINAL)-at(.80)>.25,'the silence');assert.ok(at(FINAL)-at(film.beats.at(-1))>.8,'nothing strikes in it');
  film.beats.forEach((k,i)=>{if(i)assert.ok(at(k)-at(film.beats[i-1])>.1);});
  const g=cinePlan(frozen('port',0,3,-1,0),WIDE,true);assert.equal(g.shots.length,1);
  for(const k of [0,.4,.7,.82,.93]){const v=cineView(g,cineU('thunder',Math.min(k,.9299))),f=film.foe(g,k),q=toScreen(v,{...f,y:f.y+1.4},WIDE);assert.ok(Math.abs(q.x)<.9&&Math.abs(q.y)<.8,'he stays in it at '+k);}
});

const file=lite=>new URL('../models/tripo-stormcaller-animated'+(lite?'-lite':'')+'.glb',import.meta.url);
async function load(lite){
  const input=fs.readFileSync(file(lite)),size=input.readUInt32LE(12),json=JSON.parse(input.subarray(20,20+size));
  json.materials=json.materials.map(m=>({name:m.name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1]}}));
  const text=Buffer.from(JSON.stringify(json)),padded=Buffer.alloc(Math.ceil(text.length/4)*4,32);text.copy(padded);
  const tail=input.subarray(20+size),buffer=Buffer.alloc(20+padded.length+tail.length);
  input.copy(buffer,0,0,20);buffer.writeUInt32LE(buffer.length,8);buffer.writeUInt32LE(padded.length,12);padded.copy(buffer,20);tail.copy(buffer,20+padded.length);
  const parsed=await new Promise((res,rej)=>new GLTFLoader().parse(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'',res,rej));
  const g=instantiate({scene:parsed.scene,clips:parsed.animations},{ink:0,preserveMaterials:true});configureTripo(g,TRIPO_CHARS.stormcaller);return g;
}
test('her clips are in both files, long enough, and no limb flips between two half-frames',async()=>{
  const LAST={ult_ready:20,ult:72,ult_call:54};
  for(const lite of [true,false]){const g=await load(lite);for(const [c,n] of Object.entries(LAST)){assert.ok(g.actions[c],c);assert.ok(Math.abs(g.actions[c].getClip().duration-n/24)<.05,c+' '+g.actions[c].getClip().duration*24);}
    if(lite)continue;
    const limbs=g.tripoSway.body.skeleton.bones,P=new THREE.Vector3(),Q=new THREE.Quaternion();
    for(const [clip,last] of Object.entries(LAST)){let was=null;for(let f=0;f<=last;f+=.5){g.pose(clip,f/24);g.root.updateMatrixWorld(true);
      const now=limbs.map(o=>[o.getWorldPosition(P.clone()),o.getWorldQuaternion(Q.clone())]);
      if(was)now.forEach((n,k)=>{assert.ok(n[0].distanceTo(was[k][0])<.75,`${clip} ${f} ${limbs[k].name} jumps ${n[0].distanceTo(was[k][0]).toFixed(2)}`);assert.ok(n[1].angleTo(was[k][1])<1.15,`${clip} ${f} ${limbs[k].name} flips ${n[1].angleTo(was[k][1]).toFixed(2)}`);});was=now;}}}
});
// Plays the whole film on a bare scene with a toolkit that only takes notes.
function play({calm=false,low=false,stage='port',extra=0,scene=new THREE.Scene()}={}){
  const calls=[],g=cinePlan(frozen(stage,2,3,-1,0),WIDE);
  const handle=()=>({kill(){},end(){},move(){},push(){},mesh:new THREE.Object3D(),uniforms:{uSize:{value:1}}}),front=new Map();
  const fx=new Proxy({},{get:(_,k)=>k==='front'?(o,on=true)=>front.set(o,on):(...a)=>{calls.push([k,...a]);return handle();}});
  const model=()=>{const root=new THREE.Group();scene.add(root);return {root,glb:null};},A=model(),B=model(),others=Array.from({length:extra},model);
  for(const L of [new THREE.HemisphereLight(),new THREE.DirectionalLight(),new THREE.PointLight('#fff1d6')])scene.add(L);
  const sun=new THREE.Sprite();sun.renderOrder=-9;scene.add(sun);
  const props=new Map(),fired=new Set(),said=[];let last=-1;
  const prop=(n,make)=>{if(!props.has(n))props.set(n,make());return props.get(n);};
  for(let i=0;i<=LEN*60;i++){const t=i/60,u=Math.min(1,t/LEN),k=cineK('thunder',u);
    film.draw({THREE,fx,c:{kind:'thunder'},k,u,t,dt:1/60,g,T:g.T,S:g.S,cast:film.caster(g,k),foe:film.foe(g,k),A,B,others,held:cineHeld('thunder',u),calm,low,prop,at:()=>null,blade:()=>null,say:n=>said.push([t,n]),pulse(){},word(){},show(){},ghost(){},every(){},once:(n,at,fn)=>{if(k>=at&&!fired.has(n)){fired.add(n);fn();}}});last=k;}
  for(const p of props.values())p.kill?.();
  return {scene,calls,front,said,sun,last};
}
test('the set plays through on every stage and leaves nothing behind',()=>{
  for(const o of [{},{low:true,stage:'snow'},{calm:true,stage:'desert'},{extra:2}]){
    const {scene,calls,front,said,sun}=play(o),names=calls.map(c=>c[0]);
    scene.traverse(m=>{if(m.name.startsWith('storm-'))assert.equal(m.visible,false,m.name+' is still there');for(const u of Object.values(m.material?.uniforms||{})){const v=u.value;for(const n of typeof v==='number'?[v]:v?.toArray?.()||[])assert.ok(Number.isFinite(n),m.name);}
      if(m.name==='storm-bolt'&&m.geometry.attributes.position)assert.ok([...m.geometry.attributes.position.array].every(Number.isFinite));});
    assert.ok([...front.values()].every(on=>!on),'everybody is off the front row again');assert.equal(sun.visible,true);
    assert.equal(names.includes('impact'),!o.calm);if(o.calm)assert.ok(calls.filter(c=>c[0]==='flash').every(c=>c[1].alpha<.5)&&!names.includes('invert')&&!names.includes('lines'));
    assert.ok(names.filter(n=>n==='flash'||n==='impact'||n==='invert').length<=2);assert.ok(names.includes('glyph'));
    const blow=cineU('thunder',FINAL)*LEN,quiet=said.filter(([t])=>t>blow-.3&&t<blow-.02);assert.deepEqual(quiet,[],'silence before the blow');
    assert.ok(said.some(([t,n])=>n==='explosion'&&Math.abs(t-blow)<.03));
  }
});

test('the storm also shows in a replay, whose stage has a list of things of its own',()=>{
  const scene=new THREE.Scene(),names=()=>scene.children.filter(o=>/^storm/.test(o.name)).map(o=>o.name).sort();
  play({scene});const live=names(),match=scene.children;assert.ok(live.length>=2,live.join());
  scene.children=[];play({scene});assert.deepEqual(names(),live,'on the set of the studio');
  scene.children=match;play({scene});assert.deepEqual(names(),live,'back in the match, and nothing twice');
});
