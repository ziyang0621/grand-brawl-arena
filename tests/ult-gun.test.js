// 火哨's level-3 film: both paths, every shot in a wide and in an upright picture, and the clips in the model files.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/addons/GLTFLoader.js';
import {instantiate} from '../arena-glb.js';
import {TRIPO_CHARS,configureTripo} from '../arena-tripo.js';
import {STEP,EDGE,CAST,createWorld,step,skill,floorUnder} from '../arena-core.js';
import {FINAL,cinePlan,cineK,cineU,cineView,subjects,toScreen} from '../arena-cine.js';
import film,{FILM} from '../arena-ult-gun.js';

const WIDE=16/9,PHONE=9/16,STAGES=['port','desert','snow'],SPOTS=[[0,4,-1,0],[0,4,1,0],[3,1,0,1],[-3,5,0,-1],[-14,6,1,0],[14.5,3,-1,0],[4,-7,-1,0]];   // target, and on which side of him she stands
// The real thing: she aims, the card runs, the circle closes on him, the simulation starts the film.
function strike(stage,[x,z,dx,dz]=SPOTS[0],foe='brawler',extra=[]){
  const w=createWorld({chars:['gunner',foe,...extra],stage}),[p,q]=w.fighters,top=(a,b)=>Math.max(0,floorUnder(stage,a,b,9)),far=4.8;
  Object.assign(w,{training:true,online:true,crates:[],pieces:[],zones:[],nextCannonTick:1e9,nextWaveTick:1e9,nextMonsterTick:1e9,nextSupplyTick:1e9});w.remoteInput={x:0,z:0};
  Object.assign(q,{x,z,y:top(x,z),energy:0,rushUsed:true});Object.assign(p,{x:x+dx*far,z:z+dz*far,y:top(x+dx*far,z+dz*far),energy:3});
  for(const f of w.fighters.slice(2))Object.assign(f,{x:x+.8,z:z+.6,y:q.y,rushUsed:true});
  skill(w,p,3);for(let t=0;t<4&&!w.cinema;t+=STEP)step(w,{});
  return {w,p,q,c:w.cinema};
}
const each=(f,spots=SPOTS)=>{for(const stage of STAGES)for(const spot of spots)for(const aspect of [WIDE,PHONE]){const s=strike(stage,spot);assert.ok(s.c,[stage,spot]+' hit');f(cinePlan(s.w,aspect),s,[stage,...spot,aspect.toFixed(2)].join(' '));}};
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

test('she begins and ends where the fight has her, and he ends where the fight takes him over, at the same speed',()=>{
  each((g,{c,p},name)=>{
    assert.equal(c.T,CAST.barrage.film);assert.equal(c.T,FILM);
    const end=cineK('barrage',1),a=film.caster(g,0),z=film.caster(g,end);
    assert.ok(Math.hypot(a.x-p.x,a.z-p.z)<.05,name+' jumps off at the start');assert.ok(gap(z,g.S)<.35,name+' ends '+gap(z,g.S).toFixed(2)+' from her place');
    assert.ok(gap(film.foe(g,0),g.T)<.05,name);assert.ok(gap(film.foe(g,end),c.end)<.02,name+' hands him over '+gap(film.foe(g,end),c.end));
    const e=1e-3,b=film.foe(g,cineK('barrage',1-e/FILM)),v=film.foe(g,end);
    for(const [n,s] of [['x','vx'],['z','vz']])assert.ok(Math.abs((v[n]-b[n])/e-c.end[s])<1.2,`${name} ${n}: ${((v[n]-b[n])/e).toFixed(1)} instead of ${c.end[s].toFixed(1)}`);
  });
});

test('nobody jumps inside a shot, leaves the stage or sinks into the floor',()=>{
  each((g,{w},name)=>{
    const cuts=g.shots.map(s=>s.u0),N=Math.round(FILM*120);let was=null;
    for(let i=0;i<=N;i++){const u=i/N,k=cineK('barrage',u),now=[film.caster(g,k),film.foe(g,k)];
      now.forEach((p,j)=>{assert.ok([p.x,p.y,p.z,p.yaw,p.frame].every(Number.isFinite),name);
        if(!j)assert.ok(Math.abs(p.x)<=EDGE.x&&p.z<=EDGE.zFront&&p.z>=-10.7,`${name} she leaves the stage at ${u.toFixed(2)}`);
        assert.ok(p.y>=Math.max(0,floorUnder(w.stage,p.x,p.z,p.y+.3))-.06,`${name} ${j?'he':'she'} is under the floor at ${u.toFixed(2)}`);
        if(was&&!p.hide&&!was[j].hide&&!cuts.some(c=>c>(i-1)/N-1e-9&&c<=u+1e-9))assert.ok(gap(p,was[j])<1.2,`${name} ${j?'he':'she'} jumps ${gap(p,was[j]).toFixed(2)} at ${(u*FILM).toFixed(2)} s`);});
      was=now;}
  });
});

test('every shot shows whom it promises, in a wide and in an upright picture',()=>{
  each((g,s,name)=>{for(const {shot,u0,u1} of g.shots)for(const f of [.02,.25,.5,.75,.98]){const v=cineView(g,u0+(u1-u0)*f);
    for(const p of subjects(g,shot,v.k,f)){const q=toScreen(v,p,g.aspect);assert.ok(q.depth>.3&&Math.abs(q.x)<.95&&Math.abs(q.y)<.83,`${name} shot ${v.shot} loses the cast at ${q.x.toFixed(2)},${q.y.toFixed(2)}`);}}});
});

test('at the big shot she, the cannon and the enemy are in one picture, side by side',()=>{
  each((g,s,name)=>{
    const v=cineView(g,cineU('barrage',FINAL)+.01),A=film.caster(g,FINAL),B=film.foe(g,FINAL),a=toScreen(v,{...A,y:A.y+1.4},g.aspect),b=toScreen(v,{...B,y:B.y+1},g.aspect),d=Math.hypot(B.x-A.x,B.z-A.z);
    assert.ok(Math.abs(a.x)<.9&&Math.abs(a.y)<.8,`${name} she is at ${a.x.toFixed(2)},${a.y.toFixed(2)}`);assert.ok(Math.abs(b.x)<1.05,`${name} he is at ${b.x.toFixed(2)}`);
    assert.ok(Math.abs(a.x-b.x)>.35,`${name} one stands in front of the other`);assert.ok(d>4.5&&d<8,name+' '+d);   // room for the barrel, and he is right in front of it
  },SPOTS.slice(0,4));
});

test('explosions quicken, all of them before the big one',()=>{
  const n=film.beats.length;assert.ok(n>=9);for(let i=1;i<n;i++)assert.ok(film.beats[i]>film.beats[i-1]);
  assert.ok(film.beats[n-1]-film.beats[n-2]<(film.beats[1]-film.beats[0]));assert.ok(film.beats[n-1]<FINAL-.1,'silence before the shot');
});

test('the film leaves the simulation alone; two victims and a deck are no trouble',()=>{
  const {w,c,q}=strike('port',SPOTS[0],'guardian',['cook','stormcaller']),before=JSON.stringify(w);assert.ok(c.targets.length>1);
  const g=cinePlan(w,WIDE);for(let u=0;u<=1;u+=.02){cineView(g,u);film.caster(g,cineK('barrage',u));film.foe(g,cineK('barrage',u));}
  assert.equal(JSON.stringify(w),before);while(w.cinema)step(w,{});for(let i=0;i<360;i++)step(w,{});assert.ok(q.grounded||q.fell);assert.ok(q.hp>0);
});

test('the server hands out both files',()=>{
  const s=fs.readFileSync(new URL('../serve.js',import.meta.url),'utf8');for(const f of ['arena-ult-gun.js','arena-ult-gun-kit.js'])assert.ok(s.includes(`['/${f}','${f}']`),f);
});

async function load(lite){
  const input=fs.readFileSync(new URL(`../models/tripo-gunner-animated${lite?'-lite':''}.glb`,import.meta.url)),size=input.readUInt32LE(12),json=JSON.parse(input.subarray(20,20+size));
  json.materials=json.materials.map(m=>({name:m.name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1]}}));   // no pictures in Node
  const text=Buffer.from(JSON.stringify(json)),padded=Buffer.alloc(Math.ceil(text.length/4)*4,32);text.copy(padded);
  const tail=input.subarray(20+size),buffer=Buffer.alloc(20+padded.length+tail.length);
  input.copy(buffer,0,0,20);buffer.writeUInt32LE(buffer.length,8);buffer.writeUInt32LE(padded.length,12);padded.copy(buffer,20);tail.copy(buffer,20+padded.length);
  const parsed=await new Promise((res,rej)=>new GLTFLoader().parse(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'',res,rej));
  const g=instantiate({scene:parsed.scene,clips:parsed.animations},{ink:0,preserveMaterials:true});configureTripo(g,TRIPO_CHARS.gunner);return g;
}
for(const lite of [false,true])test('her clips are in the '+(lite?'light':'full')+' model and no limb snaps',async()=>{
  const g=await load(lite),limbs=g.tripoSway.body.skeleton.bones,P=new THREE.Vector3(),Q=new THREE.Quaternion(),cuts=[14,59,78,83];   // the frames the film cuts at
  assert.ok(g.actions.ult&&g.actions.ult_ready);assert.ok(Math.abs(g.actions.ult.getClip().duration-film.frames/24)<.05,'ult lasts '+g.actions.ult.getClip().duration);
  for(const [clip,last] of [['ult',film.frames],['ult_ready',20]]){let was=null;for(let f=0;f<=last;f+=.5){g.pose(clip,f/24);g.root.updateMatrixWorld(true);
    const now=limbs.map(o=>[o.getWorldPosition(P.clone()),o.getWorldQuaternion(Q.clone())]);
    if(was&&!cuts.some(c=>f>c&&f<=c+(c===78?5:.5)))now.forEach((n,i)=>{assert.ok(n[0].distanceTo(was[i][0])<.75,`${clip} ${f} ${limbs[i].name} jumps ${n[0].distanceTo(was[i][0]).toFixed(2)}`);assert.ok(n[1].angleTo(was[i][1])<1.15,`${clip} ${f} ${limbs[i].name} flips ${n[1].angleTo(was[i][1]).toFixed(2)}`);});was=now;}}
});
