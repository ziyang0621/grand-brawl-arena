import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/addons/GLTFLoader.js';
import {instantiate} from '../arena-glb.js';
import {TRIPO_CHARS,configureTripo} from '../arena-tripo.js';
import {createWorld,floorUnder,step,skill,EDGE,RUSH} from '../arena-core.js';
import {cineK,cineU,cineHeld,cinePlan,cineWarm,cineView,castAt,foeAt,subjects,toScreen} from '../arena-cine.js';
import film,{T as LENGTH,HIT,FREE,EDGES,HITS,sec,prog,disc,places,lensYaw} from '../arena-ult-shield.js';

const LIMIT=.8;   // units per half-frame, for any joint; only the fingertips of the throwing arm may be faster
const KIND='shieldQuake',WIDE=16/9,PHONE=9/16;
// The real thing: he presses the button, throws, hits; the world the film starts from.
function landed(stage,x,z,dx,dz,{foe='brawler',d=6.5}={}){
  const w=createWorld({chars:['guardian',foe],stage}),[p,q]=w.fighters,top=(a,b)=>Math.max(0,floorUnder(stage,a,b,9));
  Object.assign(w,{training:true,online:true,crates:[],zones:[],nextCannonTick:1e9,nextWaveTick:1e9,nextMonsterTick:1e9,nextSupplyTick:1e9});w.remoteInput={x:0,z:0};
  Object.assign(q,{x,z,y:top(x,z),energy:0,rushUsed:true});Object.assign(p,{x:x+dx*d,z:z+dz*d,energy:3});p.y=top(p.x,p.z);skill(w,p,3);
  for(let i=0;i<360&&!w.cinema;i++)step(w,{});
  assert.ok(w.cinema,`the shield reaches him: ${stage} ${x},${z}`);return w;
}
const PLACES=[['port',3,4,-1,0],['port',-3,4,1,0],['port',2,2,0,1],['port',2,5,0,-1],['port',16.5,9,-1,0],['port',-16.5,8,1,0],['port',3,-7.4,1,0],
  ['snow',0,4,-1,0],['snow',4,5,1,0],['snow',-3,2,0,1],['desert',-4,5,1,0],['desert',2,2,0,1],['desert',14,6,-1,0]];
const name=(p,a='')=>p.join(' ')+' '+(a&&a.toFixed(2)),gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const plans=function*(list=PLACES,aspects=[WIDE,PHONE]){for(const p of list)for(const a of aspects){const w=landed(...p),g=cinePlan(w,a);while(cineWarm(g));yield {p,a,w,g,at:name(p,a)};}};

test('the clock: seconds and progress are inverse to each other, the slam is held, silence comes before it',()=>{
  assert.equal(RUSH[KIND].film,LENGTH);
  for(let s=0;s<=LENGTH;s+=.05)if(s<HIT||s>FREE+.01)assert.ok(Math.abs(sec(prog(s))-s)<1e-9,'at '+s);
  assert.ok((FREE-HIT)>=.25);assert.ok(cineHeld(KIND,(HIT+.2)/LENGTH));assert.ok(!cineHeld(KIND,(FREE+.05)/LENGTH));
  assert.ok(HIT-Math.max(...HITS)>1,'a good second without a blow before the last one');
  for(let i=1;i<HITS.length;i++)assert.ok(HITS[i]>HITS[i-1]);
  assert.deepEqual(film.beats.slice(1),HITS.slice(1).map(prog));
});

test('the web: every ricochet starts where the last one ended, and the finished star has seven different edges',()=>{
  for(let i=1;i<EDGES.length;i++){assert.equal(EDGES[i][0],EDGES[i-1][1]);assert.equal(EDGES[i][2],EDGES[i-1][3]);}
  const star=new Set(EDGES.filter(([a,b])=>typeof a==='number'&&typeof b==='number').map(([a,b])=>[a,b].sort().join('-')));
  assert.equal(star.size,7);
});

test('nobody jumps except on a cut, everybody stays on the stage and above the floor, and all numbers are finite',()=>{
  for(const {p,w,g,at} of plans()){
    const cuts=g.shots.map(q=>q.u0),cut=(a,b)=>cuts.some(c=>c>a-1e-9&&c<=b+1e-9),du=1/(120*LENGTH),free=FREE/LENGTH;let was=null,u0=0;
    for(let u=0;u<=1;u+=du){
      const k=cineK(KIND,u),now={caster:castAt(g,k),foe:foeAt(g,k),shield:disc(g,Math.min(k,prog(2.57)))};
      for(const [who,a] of Object.entries(now)){
        const y=Math.max(0,floorUnder(p[0],a.x,a.z,a.y+.6));
        for(const f of ['x','y','z','yaw','pitch','roll','frame'])if(a[f]!==undefined)assert.ok(Number.isFinite(a[f]),`${at} ${who}.${f} at ${u.toFixed(3)}`);
        assert.ok(Math.abs(a.x)<=EDGE.x+.5&&a.z<=EDGE.zFront+.5&&a.z>-11,`${at} ${who} leaves the stage at ${a.x.toFixed(1)},${a.z.toFixed(1)}`);
        assert.ok(a.y>=Math.min(y,g.T.y,g.S.y)-.02,`${at} ${who} is under the floor at ${u.toFixed(3)}: ${a.y.toFixed(2)}`);
        // the shield is the fast one: it may cover a little more, it is a disc of two units with a tail
        if(was&&!cut(u0,u)&&!(u0<free&&u>=free))assert.ok(gap(a,was[who])<(who==='shield'?1.7:1.2),`${at} ${who} jumps ${gap(a,was[who]).toFixed(2)} at ${(u*LENGTH).toFixed(2)} s`);
      }
      was=now;u0=u;
    }
    const end=castAt(g,cineK(KIND,1)),last=foeAt(g,cineK(KIND,1)),first=castAt(g,0),victim=foeAt(g,0);
    assert.ok(gap(end,g.S)<1e-6,at+' the fight goes on where he stands');assert.ok(gap(last,g.E)<1e-6,at+' and where the target is falling');
    assert.ok(gap(first,g.H)<1e-6,at+' the film starts where he threw');assert.ok(gap(victim,g.T)<.6,at);
    assert.ok(Math.abs(g.E.x)<=EDGE.x&&g.E.z<=EDGE.zFront,at+' he lands on the stage');
  }
});

test('every shot shows whom it promises, in 16:9 and 9:16',()=>{
  for(const {a,g,at} of plans()){
    g.shots.forEach(({shot,u0,u1},i)=>{for(const f of [.05,.35,.65,.95]){
      const u=u0+(u1-u0)*f,v=cineView(g,u),A=castAt(g,v.k),on=(q,x=.98,y=.86)=>{const s=toScreen(v,q,a);return s.depth>.2&&Math.abs(s.x)<x&&Math.abs(s.y)<y;},where=`${at} shot ${i} at ${f}`;
      for(const q of subjects(g,shot,v.k,f))assert.ok(on(q),where+' loses the cast');
      if(i===2){const hip={...A,y:A.y+1.6},head={...A,y:A.y+3,x:A.x+Math.sin(A.yaw)*.4,z:A.z+Math.cos(A.yaw)*.4};assert.ok(on(hip)&&on(head,.95,.8),where+': the sprinter is cut off');   // no promise in the list: the backdrop hides the stage, so nothing can stand in the way
        const turn=Math.abs(Math.atan2(Math.sin(Math.atan2(v.pos.x-A.x,v.pos.z-A.z)-A.yaw),Math.cos(Math.atan2(v.pos.x-A.x,v.pos.z-A.z)-A.yaw)));assert.ok(turn<1.75,where+' films his back');}
      if(i===4&&f>.6)assert.ok(on({...A,y:A.y+2.4},1,1),where+': he does not reach the lens');
      if(i===4)assert.ok(v.pos.y>A.y+3.6,where+': he jumps through the lens');
      if(i===6)assert.ok(on({...A,y:A.y+1.2},1.05,1.05),where+': the diver is out of the picture');
      if(i===1)assert.ok(on(disc(g,v.k),1.15,.95),where+': the shield flies out of the picture');
      if(i===7||i===8)assert.ok(on({...A,y:A.y+1.4},.8,.7),where+': he is not in the middle of the key picture');
    }});
    // the water of the last two pictures rises behind him, whichever side the lens has been moved to
    for(const i of [7,8]){const q=g.shots[i],v=cineView(g,q.u0+(q.u1-q.u0)*.05),yaw=Math.atan2(v.pos.x-v.look.x,v.pos.z-v.look.z),off=Math.abs(Math.atan2(Math.sin(yaw-lensYaw(g,i)),Math.cos(yaw-lensYaw(g,i))));assert.ok(off<.12,`${at} shot ${i} is seen from ${off.toFixed(2)} beside`);}
  }
});

test('all six opponents, a fight on the reduced-motion shot, and he stays in that picture',()=>{
  for(const foe of ['swordsman','guardian','brawler','gunner','cook','stormcaller'].filter(c=>c))for(const a of [WIDE,PHONE]){
    let w;try{w=landed('port',3,4,-1,0,{foe});}catch(e){assert.fail(foe+': '+e.message);}
    const g=cinePlan(w,a,true);while(cineWarm(g));assert.equal(g.shots.length,1);
    for(let u=0;u<=1;u+=.02){const v=cineView(g,u),A=castAt(g,v.k);assert.ok(A.hide||Math.abs(toScreen(v,{...A,y:A.y+3},a).y)<1,`${foe} ${a.toFixed(2)} jumps out of the still picture at ${u.toFixed(2)}`);}
  }
});

test('draw and flight run through at 30, 60 and 120 frames, start every effect that exists, ask for real sounds and tidy up',()=>{
  const fxSource=readFileSync(new URL('../arena-fx.js',import.meta.url),'utf8'),audio=readFileSync(new URL('../arena-audio.js',import.meta.url),'utf8');
  const known=new Set(fxSource.match(/return \{trail,[^}]*/)[0].match(/\w+/g));
  for(const fps of [30,60,120])for(const calm of [false,true])for(const [p,a] of [[PLACES[0],WIDE],[PLACES[4],PHONE]]){
    const w=landed(...p),g=cinePlan(w,a,calm);while(cineWarm(g));
    const live=new Set(),trails=new Map(),used={},sounds=[],fired=new Set(),props=new Map(),shown={};
    const handle=kind=>{const h={kind,dead:false,kill(){h.dead=true;live.delete(h);},end(){h.dead=true;live.delete(h);},move(q){assert.ok(Number.isFinite(q.x+q.y+q.z),kind+' moves to nowhere');},push(x,y){assert.ok(Number.isFinite(x.x+y.y));},size(){}};live.add(h);return h;};
    const fx=new Proxy({},{get:(_,n)=>{assert.ok(known.has(n),'no such effect: '+String(n));return (...args)=>{used[n]=(used[n]||0)+1;const at=args[0]?.at;if(at&&typeof at==='object')assert.ok(Number.isFinite(at.x+at.y+at.z),n+' starts nowhere');if(n==='front')return;if(n==='shield'){const o=new THREE.Group();o.kill=()=>{};return o;}if(n==='trail'){const old=trails.get(args[0]);if(old&&!old.dead)return old;const h=handle(n);trails.set(args[0],h);return h;}return handle(n);};}});
    const bone=()=>{const b=new THREE.Bone();b.position.set(3,2,4);b.updateMatrixWorld(true);return b;};
    const model=()=>({root:new THREE.Group(),body:new THREE.Group(),glb:{bones:{bone_33:bone(),bone_32:bone(),tripo0_Left_Limb_5:bone()}}});
    const A=model(),B=model(),C=model(),show=(m,part,on)=>{if(m===A)shown[part]=on;},prop=(n,make)=>{if(!props.has(n))props.set(n,make());return props.get(n);};
    const tools=(k,set)=>({fx,prop,show,say:(n,o)=>sounds.push(n),pulse(){},word(){},calm,low:false,once:(n,x,fn)=>{if(k>=x&&!set.has(n)){set.add(n);fn();}},
      every:(n,from,to,by,fn)=>{for(let x=from;x<=Math.min(k,to)+1e-6;x+=by){const id=n+x.toFixed(5);if(!set.has(id)){set.add(id);fn(x);}}}});
    // the throw
    const caster={x:g.H.x,y:g.H.y,z:g.H.z,fx:g.dir.x,fz:g.dir.z},flightSet=new Set();
    for(let t=0;t<.55;t+=1/fps)film.flight({...tools(t,flightSet),phase:'ready',p:caster,m:A,u:null,t,dt:1/fps,head:null});
    flightSet.clear();for(let t=0;t<.25;t+=1/fps)film.flight({...tools(t,flightSet),phase:'go',p:caster,m:A,u:{dx:g.dir.x,dz:g.dir.z,s:t*26},t,dt:1/fps,head:{x:caster.x+g.dir.x*t*26,y:1.35,z:caster.z}});
    flightSet.clear();for(let t=0;t<.7;t+=1/fps)film.flight({...tools(t,flightSet),phase:'miss',p:caster,m:A,u:{dx:g.dir.x,dz:g.dir.z,s:9.5},t,dt:1/fps,head:{x:caster.x+g.dir.x*9.5,y:1.35,z:caster.z}});
    for(const o of props.values())o.kill?.();props.clear();assert.deepEqual([...live].filter(h=>['spin','trail'].includes(h.kind)).map(h=>h.kind),[],'the throw leaves nothing turning');live.clear();
    // the film
    const count=n=>used[n]||0,before=count('glyph');
    for(let t=0;t<LENGTH;t+=1/fps){const u=t/LENGTH,k=cineK(KIND,u);film.draw({...tools(k,fired),k,u,t,dt:1/fps,g,T:g.T,S:g.S,cast:castAt(g,k),foe:foeAt(g,k),A,B,others:[C],held:cineHeld(KIND,u),c:w.cinema});}
    assert.equal(count('glyph')-before,1,'one signature picture');assert.ok(used.backdrop<=3,'backdrops only for the three key moments');assert.ok((used.flash||0)+(used.invert||0)+used.impact<=3);
    assert.ok(!('burst' in used)||used.burst<=2);
    for(const o of props.values())o.kill?.();
    assert.ok(![...live].some(h=>h.kind==='spin'),'nothing keeps turning after the film');assert.equal(shown.TripoCutlass,true);assert.equal(shown.TripoBuckler,true);
    for(const n of new Set(sounds))assert.match(audio,new RegExp('\\b'+n+'\\('),'no sound called '+n);
    assert.ok(sounds.length>20&&sounds.includes('explosion'));
  }
});

async function load(file){                                             // the model without its pictures, which Node cannot decode
  const input=readFileSync(new URL('../models/'+file,import.meta.url)),size=input.readUInt32LE(12),json=JSON.parse(input.subarray(20,20+size));
  json.materials=json.materials.map(m=>({name:m.name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1]}}));
  const text=Buffer.from(JSON.stringify(json)),padded=Buffer.alloc(Math.ceil(text.length/4)*4,32);text.copy(padded);
  const tail=input.subarray(20+size),buffer=Buffer.alloc(20+padded.length+tail.length);
  input.copy(buffer,0,0,20);buffer.writeUInt32LE(buffer.length,8);buffer.writeUInt32LE(padded.length,12);padded.copy(buffer,20);tail.copy(buffer,20+padded.length);
  const parsed=await new Promise((res,rej)=>new GLTFLoader().parse(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'',res,rej));
  const g=instantiate({scene:parsed.scene,clips:parsed.animations},{ink:0,preserveMaterials:true});configureTripo(g,TRIPO_CHARS.guardian);return g;
}
for(const file of ['tripo-guardian-animated.glb','tripo-guardian-animated-lite.glb'])test('his clips are as long as the film needs, the joints move without a snap and his boots stay on the floor: '+file,async()=>{
  const g=await load(file),bones=g.tripoSway.body.skeleton.bones,P=new THREE.Vector3(),toe=bones.filter(b=>/Right_Limb_3|1_Left_Limb_3/.test(b.name));
  for(const n of ['bone_33','bone_32'])assert.ok(g.bones[n],'the film holds the shield at '+n);
  assert.ok(Object.keys(g.bones).some(n=>/Left_Limb_5/.test(n)));
  g.pose('idle',0);g.root.updateMatrixWorld(true);const floor=Math.min(...toe.map(b=>b.getWorldPosition(P.clone()).y));
  for(const [clip,frames] of [['ult_ready',14],['ult_go',12],['ult_miss',17],['ult',film.frames]]){
    assert.ok(g.actions[clip],file+' has '+clip);assert.ok(Math.abs(g.actions[clip].getClip().duration*24-frames)<.1,clip+' is '+g.actions[clip].getClip().duration*24+' frames long');
    let was=null,worst=[0];
    for(let f=0;f<=frames;f+=.5){
      if(clip==='ult'&&f>107&&f<108){was=null;continue;}                 // the cut between the slam and the kneeling pose
      g.pose(clip,f/24);g.root.updateMatrixWorld(true);const now=bones.map(b=>b.getWorldPosition(P.clone()));
      if(was)now.forEach((q,i)=>{const d=q.distanceTo(was[i]);if(d>worst[0])worst=[d,bones[i].name,f];});was=now;
      for(const b of toe)assert.ok(b.getWorldPosition(P.clone()).y>floor-.3,`${clip} ${f}: a boot sinks into the floor`);
    }
    if(process.env.SHOW)console.log(file,clip,worst.join(' '));
    assert.ok(worst[0]<(clip==='ult_go'?1.1:LIMIT),`${clip}: ${worst[1]} snaps ${worst[0].toFixed(2)} at ${worst[2]}`);
  }
});
test('the film never shows the frames between two poses that belong to different pictures',()=>{
  const g=cinePlan(landed(...PLACES[0]),WIDE);while(cineWarm(g));
  for(let u=0;u<=1;u+=1/600){const {clip,frame}=castAt(g,cineK(KIND,u));assert.ok(clip==='ult'&&frame>=0&&frame<=film.frames&&!(frame>107&&frame<108),'frame '+frame);}
});
