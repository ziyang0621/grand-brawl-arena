// 红帆's level-3 film 「赤潮十字斩」: where the two of them go, what the lens shows, that everything it builds is taken away again, and the clips in the models.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/addons/GLTFLoader.js';
import {instantiate} from '../arena-glb.js';
import {TRIPO_CHARS,configureTripo} from '../arena-tripo.js';
import {STEP,EDGE,RUSH,createWorld,step,skill,floorUnder} from '../arena-core.js';
import {STAGES} from '../arena-roster.js';
import {FINAL,cinePlan,cineView,cineK,cineU,cineHeld,castAt,foeAt,subjects,toScreen} from '../arena-cine.js';
import film from '../arena-ult-sword.js';

const WIDE=16/9,PHONE=9/16,{K,POSE}=film,CHARS=Object.keys(TRIPO_CHARS);
// A real rush from `reach` away that connects; the world stands at the first moment of the film.
function hit(stage='port',x=3,z=4,dx=1,dz=0,{foe='guardian',reach=6,extra=[],before}={}){
  const w=createWorld({chars:['swordsman',foe,...extra],stage}),[p,q]=w.fighters,n=Math.hypot(dx,dz);dx/=n;dz/=n;
  Object.assign(w,{training:true,online:true,crates:[],pieces:[],monsters:[],nextCannonTick:1e9,nextWaveTick:1e9,nextMonsterTick:1e9,nextSupplyTick:1e9});w.remoteInput={x:0,z:0};
  const top=(a,b)=>Math.max(0,floorUnder(stage,a,b,9)),ax=x-dx*reach,az=z-dz*reach;
  Object.assign(p,{x:ax,z:az,y:top(ax,az),fx:dx,fz:dz,energy:3});Object.assign(q,{x,z,y:top(x,z),fx:-dx,fz:-dz,energy:0,rushUsed:true,attackCD:99});before?.(w);
  skill(w,p,3);for(let t=0;t<4&&!w.cinema;t+=STEP)step(w,{});
  assert.ok(w.cinema,['the rush misses at',stage,x,z,dx,dz].join(' '));return w;
}
const PLACES=[['port',3,4,1,0],['port',-3,3,-1,0],['port',0,4,0,-1],['port',-2,3,0,1],['port',14.5,5,1,0],['port',-15,2,-1,0],['port',5,1,.7,-.7],['snow',-3,2,-1,0],['snow',4,3,1,0],['snow',0,4,-.7,.7],['snow',-13,-3,-1,0,2.6],
  ['desert',3,4,1,0],['desert',-6,3,-1,0],['desert',4,4,0,-1],['desert',14,6,1,0],['classic',4,3,1,0],['classic',-3,3,-1,0]];
const each=(f,aspects=[WIDE,PHONE])=>{for(const [stage,x,z,dx,dz,reach] of PLACES)for(const aspect of aspects){const w=hit(stage,x,z,dx,dz,reach?{reach}:{});f(cinePlan(w,aspect),w,[stage,x,z,dx,dz,aspect.toFixed(2)].join(' '));}};

test('the rhythm: three freezes, a silence without a single beat, and the blow in its window',()=>{
  const T=RUSH.whirlwind.film,seconds=(a,b)=>(cineU('whirlwind',b)-cineU('whirlwind',a))*T;
  assert.ok(seconds(K.pass,K.freeze)>.3,'the level cut freezes');assert.ok(seconds(K.split,K.stay)>.3,'the upright cut freezes');assert.ok(seconds(K.hang,K.split)<.15,'he falls in a few frames');
  assert.ok(seconds(K.land,K.flick)>.7&&seconds(K.flick,K.hush)>.2,'time to breathe before the last blow');
  let held=0;for(let i=0;i<1000;i++)if(Math.abs(cineK('whirlwind',i/1000)-FINAL)<1e-9)held++;assert.ok(held/1000*T>.4);
  const hitAt=cineU('whirlwind',FINAL);assert.ok(hitAt>.6&&hitAt<.72);assert.equal(cineHeld('whirlwind',hitAt+.05),true);
  for(let i=1;i<POSE.length;i++)assert.ok(POSE[i][0]>=POSE[i-1][0]&&POSE[i][1]>=POSE[i-1][1]);assert.equal(POSE.at(-1)[1],film.frames);
  // the enemy hangs together with the scars: no beat of the counter falls into the silence
  assert.ok(film.beats.every(k=>k<K.stay));
});

test('both paths are continuous, on the stage, above the floor, and end where the fight goes on',()=>each((g,w,name)=>{
  const X=EDGE.x+.01,Z=EDGE.zFront+.01,edge=STAGES[g.stage].edge,n=RUSH.whirlwind.film*120;let a0=null,b0=null;
  for(let i=0;i<=n;i++){
    const k=cineK('whirlwind',i/n),a=castAt(g,k),b=foeAt(g,k);
    for(const [who,p,was] of [['caster',a,a0],['target',b,b0]]){
      for(const c of ['x','y','z','yaw','frame'])assert.ok(Number.isFinite(p[c]),`${name} ${who} ${c} at ${k}`);
      for(const c of ['pitch','roll','pivot'])assert.ok(p[c]===undefined||Number.isFinite(p[c]));
      if(was)assert.ok(Math.hypot(p.x-was.x,p.y-was.y,p.z-was.z)<1.2,`${name} ${who} jumps ${Math.hypot(p.x-was.x,p.y-was.y,p.z-was.z).toFixed(2)} at ${k.toFixed(3)}`);
      if(edge)assert.ok(Math.abs(p.x)<=X&&p.z<=Z&&p.z>=-10.7,`${name} ${who} leaves the stage at ${k.toFixed(3)}: ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
      assert.ok(p.y>=g.T.y-.01,`${name} ${who} below the floor at ${k.toFixed(3)}`);
    }
    a0=a;b0=b;
  }
  const c=w.cinema,first=castAt(g,0),end=foeAt(g,.93),last=castAt(g,.93);
  assert.ok(Math.hypot(first.x-g.H.x,first.z-g.H.z,first.y-g.H.y)<.05,name+' starts where the rush arrived');
  assert.ok(Math.hypot(last.x-c.x,last.z-c.z,last.y-g.S.y)<.05,name+' ends in his place');
  assert.ok(Math.hypot(end.x-c.end.x,end.y-c.end.y,end.z-c.end.z)<.05,name+' the target ends where the fight takes him over');
  const past=(g.S.x-g.T.x)*g.dir.x+(g.S.z-g.T.z)*g.dir.z;if(Math.abs(g.T.x)<10)assert.ok(past>1.5,name+' he has gone through him: '+past.toFixed(2));
},[WIDE]));

test('nobody spins faster than the eye follows, except on a cut',()=>each((g,w,name)=>{
  const back=(g.S.x-g.T.x)*g.dir.x+(g.S.z-g.T.z)*g.dir.z<0;   // no floor behind the target: he cuts in a spin and springs back the way he came
  const cuts=g.shots.map(s=>s.u0),n=RUSH.whirlwind.film*120;let was=null;
  for(let i=0;i<=n;i++){const u=i/n,k=cineK('whirlwind',u),a=castAt(g,k);
    if(was&&!cuts.some(c=>Math.abs(c-u)<1.5/n))assert.ok(Math.abs(Math.atan2(Math.sin(a.yaw-was.yaw),Math.cos(a.yaw-was.yaw)))<(back&&k<=K.pass?.9:.35)&&Math.abs((a.pitch||0)-(was.pitch||0))%(Math.PI*2)<.5,`${name} whips round at ${k.toFixed(3)}`);was=a;}
},[WIDE]));

test('every shot shows whom it promises, wide and upright, on all stages',()=>each((g,w,name)=>{
  for(const {shot,u0,u1} of g.shots)for(const f of shot.last?[.999]:[.02,.25,.5,.75,.98]){
    const v=cineView(g,u0+(u1-u0)*f),at=`${name} shot ${v.shot} at ${f}`;
    assert.ok(Math.abs(Math.atan2(v.pos.x-v.look.x,v.pos.z-v.look.z))<1.2&&v.pos.y>.25,at+' the lens leaves the audience side');
    for(const p of subjects(g,shot,v.k,f)){const q=toScreen(v,p,g.aspect);assert.ok(q.depth>.3&&Math.abs(q.x)<.95&&Math.abs(q.y)<.83,`${at} loses the cast: ${q.x.toFixed(2)}, ${q.y.toFixed(2)}`);}
  }
}));

test('nobody is a speck: he fills at least a third of the picture in every shot of his own',()=>each((g,w,name)=>{
  for(const {u0,u1} of g.shots){const u=u0+(u1-u0)*.8,v=cineView(g,u),a=castAt(g,v.k),q=toScreen(v,{x:a.x,y:a.y+1.5,z:a.z},g.aspect),tall=3/(2*q.depth*Math.tan(v.fov*Math.PI/360));
    assert.ok(tall>(g.aspect<1?.22:.33),`${name} shot ${v.shot}: ${(tall*100).toFixed(0)} % of the height`);}
}));

test('the thumbnail: at the final blow both are in the picture and he does not cover the face of his victim',()=>{
  for(const foe of CHARS)for(const [x,z,dx,dz] of [[3,4,1,0],[-3,4,-1,0],[0,3,0,1]])for(const aspect of [WIDE,PHONE]){
    const g=cinePlan(hit('port',x,z,dx,dz,{foe}),aspect),v=cineView(g,cineU('whirlwind',FINAL)+.03),a=castAt(g,v.k),b=foeAt(g,v.k);
    const A=toScreen(v,{x:a.x,y:a.y+2.6,z:a.z},aspect),B=toScreen(v,{x:b.x,y:b.y+2.4,z:b.z},aspect);
    assert.ok(Math.abs(A.x)<.85&&Math.abs(B.x)<.85&&Math.abs(A.y)<.8&&Math.abs(B.y)<.9,[foe,x,dx,dz,aspect.toFixed(2)].join(' '));
    assert.ok(B.depth<A.depth||Math.abs(A.x-B.x)*aspect*v.fov/50>.22,`${foe} ${dx},${dz} ${aspect.toFixed(2)}: his head covers the other one (${Math.abs(A.x-B.x).toFixed(2)})`);
  }
});

test('reduced motion: the leap stays inside the one still picture',()=>{
  for(const [stage,x,z,dx,dz] of PLACES.slice(0,4)){const g=cinePlan(hit(stage,x,z,dx,dz),WIDE,true);assert.equal(g.shots.length,1);
    for(let i=0;i<=100;i++){const v=cineView(g,i/100),a=castAt(g,v.k),q=toScreen(v,{x:a.x,y:a.y+2.4,z:a.z},WIDE);assert.ok(Math.abs(q.x)<.95&&Math.abs(q.y)<.9,`${stage} ${v.k.toFixed(2)}: ${q.y.toFixed(2)}`);}}
});

// ---- The drawing code against a toolbox that only counts.
function toolbox(g,{calm=false,two=false}={}){
  const log=[],said=[],kept=new Map(),fired=new Set(),front=new Set(),live=new Set();
  const model=()=>({root:new THREE.Group(),glb:{drawFace(){},pose(){},tripoMarks:{anger:{visible:true}},tripoSway:{body:new THREE.Object3D(),uniforms:{hair:{value:new THREE.Vector3()},cloth:{value:new THREE.Vector3()}}}}});
  const handle=name=>{const h={dead:false,mesh:{id:live.size,material:{depthTest:false}},uniforms:Object.fromEntries(['uA','uB','uColor'].map(n=>[n,{value:new THREE.Vector3()}])),kill(){h.dead=true;live.delete(h);},push(a,b){for(const p of [a,b])for(const c of 'xyz')assert.ok(Number.isFinite(p[c]),name);return h;},move(p){assert.ok(Number.isFinite(p.x));},end(){}};h.uniforms.uL={value:0};live.add(h);return h;};
  const camera=new THREE.PerspectiveCamera(50,1.7,.1,100);camera.position.set(4,2,9);camera.updateMatrixWorld();
  const fx={camera,front:(o,on=true)=>on?front.add(o):front.delete(o)};
  for(const n of ['trail','cut','burst','glow','sparks','rocks','shock','cracks','lines','backdrop','impact','vignette','glyph'])fx[n]=(...a)=>{const o=a.at(-1)||{};for(const p of [o.at,o.from,o.to])if(p)for(const c of 'xyz')assert.ok(Number.isFinite(p[c]),n);log.push([n,a,v.k]);return handle(n);};
  const A=model(),B=model(),others=two?[model()]:[];
  const v={fx,g,T:g.T,S:g.S,A,B,others,calm,low:false,k:0,t:0,dt:1/60,
    once(n,at,f){if(v.k>=at&&!fired.has(n)){fired.add(n);f();}},every(n,from,to,stepK,f){if(v.k>=from&&v.k<to)f(v.k);},prop(n,make){if(!kept.has(n))kept.set(n,make());return kept.get(n);},
    at:()=>({...v.cast,y:v.cast.y+.2}),blade:()=>({base:{x:v.cast.x,y:v.cast.y+1,z:v.cast.z},tip:{x:v.cast.x+1,y:v.cast.y+2,z:v.cast.z}}),show(){},ghost(){},pulse(){},word(){},say:(n)=>said.push([n,v.k])};
  const run=()=>{const T=RUSH.whirlwind.film;for(let i=0;i<=T*60;i++){const u=i/(T*60);v.t=u*T;v.k=cineK('whirlwind',u);v.cast=castAt(g,v.k);v.foe=foeAt(g,v.k);film.draw(v);}};
  const clear=()=>{for(const p of kept.values())p?.kill?.();};
  return {v,log,said,front,live,run,clear};
}
test('draw: the pictures, the sounds and the silence are where the storyboard wants them, and the cast is given back',()=>{
  for(const opt of [{},{calm:true},{two:true}]){
    const g=cinePlan(hit(),WIDE,Boolean(opt.calm)),box=toolbox(g,opt),faces=[box.v.A,box.v.B,...box.v.others].map(m=>m.glb.drawFace);while(!opt.calm&&g.shots.some(s=>!s.fix))cineView(g,g.shots.find(s=>!s.fix).u0+.001);
    box.run();
    const count=n=>box.log.filter(e=>e[0]===n).length;
    assert.equal(count('backdrop'),3,'the scenery is replaced for three moments only');assert.equal(count('glyph'),1);assert.equal(count('impact'),1);assert.equal(count('cut'),6);
    const glyph=box.log.find(e=>e[0]==='glyph');assert.equal(glyph[1][0],'斩');assert.ok(Math.abs(glyph[2]-FINAL)<.002);
    assert.ok(box.said.some(([,k])=>k<.1)&&box.said.some(([n,k])=>n==='explosion'&&Math.abs(k-FINAL)<.002));
    assert.ok(!box.said.some(([,k])=>k>K.flick+.002&&k<FINAL-.002),'silence before the blow');
    assert.ok(box.front.size>=2+(opt.two?1:0));box.clear();assert.equal(box.front.size,0,'nobody stays marked as foreground');
    [box.v.A,box.v.B,...box.v.others].forEach((m,i)=>assert.equal(m.glb.drawFace,faces[i],'the face goes back to the game'));
  }
});

// ---- The clips
const file=lite=>new URL('../models/tripo-pirate-animated'+(lite?'-lite':'')+'.glb',import.meta.url);
async function load(lite){
  const input=fs.readFileSync(file(lite)),size=input.readUInt32LE(12),json=JSON.parse(input.subarray(20,20+size));
  json.materials=json.materials.map(m=>({name:m.name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1]}}));
  const text=Buffer.from(JSON.stringify(json)),padded=Buffer.alloc(Math.ceil(text.length/4)*4,32);text.copy(padded);
  const tail=input.subarray(20+size),buffer=Buffer.alloc(20+padded.length+tail.length);
  input.copy(buffer,0,0,20);buffer.writeUInt32LE(buffer.length,8);buffer.writeUInt32LE(padded.length,12);padded.copy(buffer,20);tail.copy(buffer,20+padded.length);
  const parsed=await new Promise((res,rej)=>new GLTFLoader().parse(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'',res,rej));
  const g=instantiate({scene:parsed.scene,clips:parsed.animations},{ink:0,preserveMaterials:true});configureTripo(g,TRIPO_CHARS.swordsman);return g;
}
for(const lite of [false,true])test('the clips are in the '+(lite?'lite':'full')+' model, no limb flips, and no boot goes through the deck',async()=>{
  const g=await load(lite),body=g.tripoSway.body,limbs=body.skeleton.bones,n=body.geometry.attributes.position.count,P=new THREE.Vector3(),Q=new THREE.Quaternion(),v=new THREE.Vector3();
  const low=(c,f)=>{g.pose(c,f/24);g.root.updateMatrixWorld(true);body.skeleton.update();const y=[];for(let i=0;i<n;i+=7){body.getVertexPosition(i,v).applyMatrix4(body.matrixWorld);y.push(v.y);}y.sort((a,b)=>a-b);return y[Math.floor(y.length*.004)];};
  const deck=low('idle',0);
  for(const [clip,last] of [['ult_ready',14],['ult_go',8],['ult_miss',17],['ult',film.frames]]){
    assert.ok(g.actions[clip],clip);assert.ok(Math.abs(g.actions[clip].getClip().duration-last/24)<.001,clip+' is '+g.actions[clip].getClip().duration*24+' frames long');
    let was=null;for(let f=0;f<=last;f+=.5){g.pose(clip,f/24);g.root.updateMatrixWorld(true);
      const now=limbs.map(o=>[o.getWorldPosition(P.clone()),o.getWorldQuaternion(Q.clone())]);
      if(was)now.forEach((q,i)=>{assert.ok(q[0].distanceTo(was[i][0])<.75,`${clip} ${f} ${limbs[i].name} jumps ${q[0].distanceTo(was[i][0]).toFixed(2)}`);assert.ok(q[1].angleTo(was[i][1])<1.15,`${clip} ${f} ${limbs[i].name} flips ${q[1].angleTo(was[i][1]).toFixed(2)}`);});was=now;}
    for(let f=0;f<=last;f+=2){const d=low(clip,f)-deck;assert.ok(d>-.2,`${clip} ${f} sinks ${(-d).toFixed(2)} into the deck`);}
  }
});
