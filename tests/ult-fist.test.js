// 「长臂冲天拳」: the paths of the film, what the lens promises to show, the arms that are drawn, and the clips the film scrubs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/addons/GLTFLoader.js';
import {instantiate} from '../arena-glb.js';
import {TRIPO_CHARS,configureTripo} from '../arena-tripo.js';
import {createWorld,step,skill,floorUnder,EDGE,RUSH} from '../arena-core.js';
import {cineK,cineU,cineHeld,cinePlan,cineWarm,cineView,castAt,foeAt,subjects,toScreen} from '../arena-cine.js';
import film from '../arena-ult-fist.js';

const T=RUSH.fistStorm.film,WIDE=16/9,TALL=9/16;
// Film the real thing: button, wind-up, rush, contact. dx, dz: the side the attacker comes from.
function shoot(stage,x,z,dx,dz,far=7,extra=[]){
  const w=createWorld({chars:['brawler','guardian',...extra],stage}),[p,q]=w.fighters,top=(a,b)=>Math.max(0,floorUnder(stage,a,b,9));
  w.training=true;w.crates=[];w.pieces=[];w.intro=0;w.nextCannonTick=w.nextWaveTick=w.nextMonsterTick=w.nextSupplyTick=1e9;
  Object.assign(p,{x:x+dx*far,z:z+dz*far,fx:-dx,fz:-dz,energy:3});Object.assign(q,{x,z,fx:dx,fz:dz,rushUsed:true,attackCD:9,energy:0});p.y=top(p.x,p.z);q.y=top(q.x,q.z);
  skill(w,p,3);for(let i=0;i<600&&!w.cinema;i++)step(w,{});
  assert.ok(w.cinema,'the fist arrives: '+[stage,x,z,dx,dz]);return w;
}
const PLACES=[['port',0,4,-1,0],['port',3,4,1,0],['port',0,2,0,1],['port',0,3,0,-1],['port',15.5,5,-1,0],['port',-4,-7.6,-1,0,6],['snow',0,3,-1,0],['snow',4,5,1,0,3],['desert',-14,7,1,0,6],['desert',-2,5,0,-1,6],['classic',2,4,-1,0],['port',0,4,-1,0,2.6]];

test('the film: rhythm, held blow, eleven cuts, plain data',()=>{
  assert.equal(film.kind,'fistStorm');assert.ok(film.draw&&film.flight&&film.caster&&film.foe);
  let held=0;for(let u=0;u<1;u+=.001)if(cineHeld('fistStorm',u))held+=T/1000;assert.ok(held>=.25&&held<.6,'blow held '+held);
  assert.ok(cineK('fistStorm',1)<1);assert.equal(film.shots.length,12);
  for(const s of film.shots)assert.ok(s.rel||s.k<1);
  // silence: no beat between the grab and the final blow
  assert.ok(film.beats.every(k=>k<=.52));
});

test('both paths are continuous, over the floor, inside the stage, and end where the fight goes on',()=>{
  for(const place of PLACES)for(const aspect of [WIDE,TALL]){
    const w=shoot(...place),g=cinePlan(w,aspect),name=place.join(' '),edges=g.shots.map(s=>s.u0),c=w.cinema,p=w.fighters[0];
    let a=castAt(g,0),b=foeAt(g,0);
    assert.ok(Math.hypot(a.x-c.hx,a.z-c.hz)<.05,name+' starts where he threw the fist');assert.ok(Math.hypot(b.x-c.tx,b.z-c.tz)<.2,name+' the enemy starts where he was hit');
    const du=1/120/T;
    for(let u=du;u<=1;u+=du){
      const k=cineK('fistStorm',u),A=castAt(g,k),B=foeAt(g,k),cut=edges.some(e=>e>u-du-1e-9&&e<=u+1e-9);
      for(const [n,q,was] of [['caster',A,a],['enemy',B,b]]){
        assert.ok([q.x,q.y,q.z,q.yaw,q.pitch??0,q.roll??0,q.frame].every(Number.isFinite),name+' '+n+' at '+k);
        if(!cut)assert.ok(Math.hypot(q.x-was.x,q.y-was.y,q.z-was.z)<1.2,`${name} ${n} jumps ${Math.hypot(q.x-was.x,q.y-was.y,q.z-was.z).toFixed(2)} at k ${k.toFixed(3)}`);
        assert.ok(q.y>=Math.min(c.ty,g.S.y)-.02,name+' '+n+' sinks');
        assert.ok(Math.abs(q.x)<EDGE.x+4&&q.z<EDGE.zFront+4&&q.z>-14,name+' '+n+' leaves the stage at '+JSON.stringify(q));
        assert.ok(q.frame>=0&&(n==='enemy'||q.frame<=film.frames));
      }
      a=A;b=B;
    }
    assert.ok(Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z)<.05,name+' ends at his place in the fight');
    assert.ok(Math.hypot(b.x-c.end.x,b.y-c.end.y,b.z-c.end.z)<.05,name+' the enemy ends where the fight picks him up: '+[b.x-c.end.x,b.y-c.end.y,b.z-c.end.z]);
    assert.ok(Math.abs(c.end.x)<=EDGE.x&&c.end.y>c.ty+6);
  }
});

test('every shot shows whom it promises, upright and wide, and never from behind the houses',()=>{
  for(const place of PLACES)for(const aspect of [WIDE,TALL]){
    const g=cinePlan(shoot(...place),aspect);while(cineWarm(g));
    g.shots.forEach(({shot,u0,u1},i)=>{for(const f of shot.last?[.999]:[.02,.5,.98]){
      const v=cineView(g,u0+(u1-u0)*f),name=[...place,aspect.toFixed(2),'shot',i].join(' ');
      assert.ok(v.pos.y>.25&&v.pos.z>-10.7,name);assert.ok(v.fov<=72&&[...Object.values(v.pos),v.roll].every(Number.isFinite));
      for(const p of subjects(g,shot,v.k,f)){const q=toScreen(v,p,aspect);assert.ok(q.depth>.3&&Math.abs(q.x)<.97&&Math.abs(q.y)<.85,`${name} loses the cast at ${q.x.toFixed(2)},${q.y.toFixed(2)}`);}
    }});
  }
});

test('the thumbnail: at the blow the enemy hangs over the fist, the caster is under him to the left, both in the picture',()=>{
  for(const place of PLACES)for(const aspect of [WIDE,TALL]){
    const g=cinePlan(shoot(...place),aspect),u=cineU('fistStorm',.82)+.02,v=cineView(g,u),A=castAt(g,.82),B=foeAt(g,.82);
    const a=toScreen(v,{x:A.x,y:A.y+2.6,z:A.z},aspect),b=toScreen(v,{x:B.x,y:B.y+1.5,z:B.z},aspect);
    assert.ok(b.y>a.y+.15&&b.x>a.x,place.join(' ')+' enemy over and right of the caster');for(const q of [a,b])assert.ok(Math.abs(q.x)<.8&&Math.abs(q.y)<.8);
  }
});

test('reduced motion keeps one picture and stays lower',()=>{
  const g=cinePlan(shoot('port',0,4,-1,0),WIDE,true),h=cinePlan(shoot('port',0,4,-1,0),WIDE);
  assert.equal(g.shots.length,1);assert.ok(castAt(g,.88).y<castAt(h,.88).y-2);
});

// Walk the drawing code itself with a recording toolbox: every arm it sets must be finite, start at a shoulder and be put away again.
function stage(g,o={}){
  const log=[],arms=new Map(),props=new Map(),fired=new Set(),handle=()=>({kill(){},end(){},move(){},aim(){},size(){}});
  const fx=new Proxy({arm:()=>{const a={on:false,set(s,h,q){a.s={...s};a.h={...h};a.o=q;return a;},show(on){a.on=on;return a;},kill(){a.dead=true;a.on=false;}};arms.set(arms.size,a);return a;},front:(m,on)=>log.push(['front',on])},
    {get:(t,k)=>t[k]??((...q)=>{log.push([k,...q]);return handle();})});
  const at=(m,part)=>({x:m.p.x,y:m.p.y+(part==='head'?2.5:part==='chest'?1.6:1.9),z:m.p.z}),A={root:{},p:{}},B={root:{},p:{}},others=o.others?[{root:{},p:{x:g.T.x+1,y:g.T.y,z:g.T.z+1}}]:[];
  const v={fx,g,T:g.T,S:g.S,A,B,others,calm:Boolean(o.calm),low:Boolean(o.low),at,say:n=>log.push(['say',n]),pulse(){},ghost(){},word(){},show(){},prop:(n,make)=>{if(!props.has(n))props.set(n,make());return props.get(n);},
    once:(n,k,f)=>{if(v.k>=k&&!fired.has(n)){fired.add(n);f();}},every:(n,a,b,s,f)=>{for(let x=a;x<=Math.min(b,v.k);x+=s){const id=n+x.toFixed(4);if(!fired.has(id)){fired.add(id);f(x);}}}};
  return {v,log,arms,props};
}
test('the drawing: arms are finite and end hidden, the backdrops let go of the cast, silence before the blow',()=>{
  for(const place of PLACES.slice(0,6))for(const o of [{},{low:true},{calm:true},{others:true}]){
    const g=cinePlan(shoot(...place),TALL,o.calm),{v,log,arms,props}=stage(g,o);let quiet=[];
    for(let i=0;i<=T*60;i++){const u=Math.min(1,i/60/T);Object.assign(v,{u,k:cineK('fistStorm',u),t:i/60,dt:1/60,held:cineHeld('fistStorm',u)});
      v.cast=castAt(g,v.k);v.foe=foeAt(g,v.k);v.A.p=v.cast;v.B.p=v.foe;const n=log.length;film.draw(v);
      if(v.k>.72&&v.k<.80)quiet.push(...log.slice(n).filter(e=>e[0]==='say'));
      for(const a of arms.values())if(a.on)for(const q of [a.s,a.h])assert.ok(Object.values(q).every(Number.isFinite)&&Math.hypot(q.x-g.T.x,q.y-g.T.y,q.z-g.T.z)<20,'arm at '+JSON.stringify(q));
    }
    assert.deepEqual(quiet,[],'not a sound before the blow');
    assert.ok([...arms.values()].every(a=>!a.on),'no long arm is left over');
    assert.equal(log.filter(e=>e[0]==='front').at(-1)[1],false);assert.ok(log.some(e=>e[0]==='glyph'&&e[1]==='冲天'));
    assert.ok(log.filter(e=>e[0]==='impact').length<=2);
    for(const p of props.values())p.kill();
  }
});

// ---- clips ----
async function load(lite){
  const input=fs.readFileSync(new URL('../models/tripo-brawler-animated'+(lite?'-lite':'')+'.glb',import.meta.url)),size=input.readUInt32LE(12),json=JSON.parse(input.subarray(20,20+size));
  json.materials=json.materials.map(m=>({name:m.name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1]}}));
  const text=Buffer.from(JSON.stringify(json)),padded=Buffer.alloc(Math.ceil(text.length/4)*4,32);text.copy(padded);
  const tail=input.subarray(20+size),buffer=Buffer.alloc(20+padded.length+tail.length);
  input.copy(buffer,0,0,20);buffer.writeUInt32LE(buffer.length,8);buffer.writeUInt32LE(padded.length,12);padded.copy(buffer,20);tail.copy(buffer,20+padded.length);
  const parsed=await new Promise((res,rej)=>new GLTFLoader().parse(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'',res,rej));
  const g=instantiate({scene:parsed.scene,clips:parsed.animations},{ink:0,preserveMaterials:true});configureTripo(g,TRIPO_CHARS.brawler);return g;
}
test('both models carry the clips, and no limb jumps or whips round in them',async()=>{
  const LAST={ult_ready:14,ult_go:8,ult_miss:18,ult:132};
  for(const lite of [false,true]){
    const g=await load(lite);for(const [c,f] of Object.entries(LAST)){assert.ok(g.actions[c],c);assert.ok(Math.abs(g.actions[c].getClip().duration-f/24)<.001,c+' lasts '+g.actions[c].getClip().duration*24);}
    if(lite)continue;
    const bones=g.tripoSway.body.skeleton.bones,P=new THREE.Vector3(),Q=new THREE.Quaternion();
    for(const [c,last] of Object.entries(LAST)){let was=null;for(let f=0;f<=last;f+=.5){g.pose(c,f/24);g.root.updateMatrixWorld(true);
      const now=bones.map(o=>[o.getWorldPosition(P.clone()),o.getWorldQuaternion(Q.clone())]);
      if(was)now.forEach((n,i)=>{assert.ok(n[0].distanceTo(was[i][0])<.75,`${c} ${f} ${bones[i].name} jumps ${n[0].distanceTo(was[i][0]).toFixed(2)}`);assert.ok(n[1].angleTo(was[i][1])<1.15,`${c} ${f} ${bones[i].name} flips ${n[1].angleTo(was[i][1]).toFixed(2)}`);});was=now;}}
  }
});
