// The whole knockdown: how long the simulation keeps a fighter down, how the pose driver walks the clips, and what the clips look like.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/addons/GLTFLoader.js';
import {instantiate} from '../arena-glb.js';
import {TRIPO_CHARS,configureTripo} from '../arena-tripo.js';
import {STEP,DOWN_TIME,RISE_TIME,EDGE,createWorld,step,attack,heavy,jump,grab,floorUnder} from '../arena-core.js';
import {downPose,DOWN} from '../arena-down.js';

const duel=()=>{const w=createWorld({chars:['swordsman','guardian']});w.training=true;w.crates=[];w.pieces=[];const [p,q]=w.fighters;Object.assign(p,{x:0,z:3,fx:1,fz:0});Object.assign(q,{x:1.6,z:3,fx:-1,fz:0});return {w,p,q};};
const advance=(w,s)=>{for(let t=0;t<s;t+=STEP)step(w,{});};
const until=(w,f,max=3)=>{let t=0;while(!f()&&t<max){step(w,{});t+=STEP;}assert.ok(t<max,'never happened');return t;};

test('every knockdown leaves time on the floor, and nothing can hit the get-up',()=>{
  for(const input of [undefined,{z:-1}]){   // a plain heavy, and an uppercut that used to land and wake in the same instant
    const {w,p,q}=duel();heavy(w,p,input);until(w,()=>q.knocked>0);until(w,()=>q.grounded);
    assert.ok(q.knocked>=DOWN_TIME-.02,'time left on landing '+q.knocked);
    Object.assign(p,{x:-8,attackCD:0});const floor=until(w,()=>q.knocked<=0);assert.ok(Math.abs(floor-DOWN_TIME)<.05,'floor '+floor);
    assert.ok(q.invuln>0);
  }
  const {w,p,q}=duel();heavy(w,p);until(w,()=>q.knocked>0);until(w,()=>q.grounded);until(w,()=>q.knocked<RISE_TIME-.02);
  const hp=q.hp;Object.assign(p,{x:q.x-1.2,z:q.z,attackCD:0,attackTime:0});attack(w,p);until(w,()=>q.knocked<=0);assert.equal(q.hp,hp);
});
test('a floored fighter takes one follow-up, not an endless chain',()=>{
  const {w,p,q}=duel();heavy(w,p);until(w,()=>q.knocked>0);let falls=0,was=false,t=0;
  while(q.knocked>0&&t<8){Object.assign(p,{x:q.x-1.2,z:q.z,y:0,fx:1,fz:0,stun:0});if(p.attackTime<=0){p.attackCD=0;heavy(w,p);}step(w,{});t+=STEP;q.hp=100;if(q.grounded&&!was)falls++;was=q.grounded;}
  assert.ok(falls<=2&&t<3,`${falls} landings in ${t.toFixed(1)} s`);
});
test('grabbing him off the floor does not restart the count: the throw is the follow-up',()=>{
  const {w,p,q}=duel();heavy(w,p);until(w,()=>q.knocked>0);until(w,()=>q.grounded);
  Object.assign(p,{x:q.x-1.1,z:q.z,fx:1,fz:0,attackCD:0,attackTime:0});grab(w,p);until(w,()=>q.grabbedBy===p.id);
  assert.equal(downPose({on:true},q),null,'held, not falling');heavy(w,p);until(w,()=>q.grabbedBy===null);until(w,()=>q.grounded);
  assert.equal(q.floored,2);const hp=q.hp;Object.assign(p,{x:q.x-1.1,z:q.z,attackCD:0,attackTime:0,throwTime:0});grab(w,p);until(w,()=>q.knocked<=0);
  assert.equal(q.hp,hp);assert.equal(q.grabbedBy,null);
  // Back on his feet, the next knockdown is a fresh one and can be followed up again.
  advance(w,1);Object.assign(p,{x:q.x-1.6,z:q.z,attackCD:0,attackTime:0});heavy(w,p);until(w,()=>q.knocked>0);until(w,()=>q.grounded);
  assert.equal(q.floored,1);assert.ok(q.invuln<.1,'open to one follow-up');
});
test('the cook cannot spin through the get-up',()=>{
  const {w,p,q}=duel();p.char='cook';heavy(w,p);until(w,()=>q.knocked>0&&q.grounded&&q.floored);until(w,()=>q.knocked<RISE_TIME-.01);
  const hp=q.hp;Object.assign(p,{x:q.x-1,z:q.z,fx:1,fz:0,attackCD:0,attackTime:0});heavy(w,p);
  while(q.knocked>0){step(w,{});if(q.knocked>0)assert.equal(q.hp,hp);}
});
test('breaking a grab and saving oneself at the edge end on the feet',()=>{
  const {w,p,q}=duel();Object.assign(q,{x:1.1});grab(w,p);until(w,()=>q.grabbedBy===p.id);for(let i=0;i<3;i++)attack(w,q);
  assert.equal(q.grabbedBy,null);assert.ok(q.freed);assert.equal(downPose({},q),null);until(w,()=>q.grounded);step(w,{});step(w,{});assert.equal(q.knocked,0);assert.ok(q.invuln>.2);assert.equal(q.freed,false);
  const e=createWorld({stage:'port'}),r=e.fighters[1];e.training=true;e.rails=[];Object.assign(r,{x:EDGE.x+.6,y:.2,z:0,vx:3,vy:0,knocked:.8,grounded:false});jump(r);assert.ok(r.edgeSave&&r.freed);
  until(e,()=>r.grounded);step(e,{});step(e,{});assert.equal(r.knocked,0);assert.ok(Math.abs(r.x)<EDGE.x);
});
test('with lives left the beaten fighter still flies and lands before he returns',()=>{
  const seq=run((w,p,q)=>{w.training=false;w.stock=true;p.lives=q.lives=3;q.hp=1;q.stun=.5;heavy(w,p);},{time:1.2});
  const last=seq.at(-1);assert.ok(last.x>2.6,'flew to '+last.x);assert.equal(last.y,0);assert.ok(seq.some(d=>d.landed));assert.equal(last.frame,DOWN.still);
});
test('a life lost past the edge comes back whole, without old juggle flags',()=>{
  for(let vy=-2;vy<=8;vy+=1)for(const y of [.2,1,2]){
    const w=createWorld({stage:'port'});w.stock=true;w.crates=[];const [p,q]=w.fighters;p.lives=q.lives=3;p.invuln=9;w.rails=[];
    Object.assign(q,{x:EDGE.x+.6,y,z:0,vx:6,vy,hp:0,knocked:.6,grounded:false,support:null,spiked:true,juggle:3});until(w,()=>q.hp>0);
    assert.equal(q.hp,100,`vy ${vy} y ${y}`);assert.equal(q.spiked,false);assert.equal(q.juggle,0);step(w,{});assert.equal(q.hp,100);
  }
});
test('a net throws a knocked fighter back into the fight, in control',()=>{
  const w=createWorld({stage:'port'});w.crates=[];const q=w.fighters[1];w.training=true;Object.assign(q,{x:9.5,y:2,z:7.2,vx:0,vz:0,vy:0,knocked:.82,grounded:false,support:null});
  until(w,()=>q.vy>10);assert.equal(q.knocked,0);assert.ok(q.invuln>.2);
});
test('a lethal grab lets go: the loser falls and the winner is free',()=>{
  const {w,p,q}=duel();w.training=false;w.bestOf=1;q.x=1.1;q.hp=3;q.stun=.5;grab(w,p);until(w,()=>w.ended);assert.equal(p.grabbedTarget,null);assert.equal(q.grabbedBy,null);
  const s={};let d;for(let t=0;t<1.5;t+=STEP){step(w,{});d=downPose(s,q,{dt:STEP});}assert.ok(d&&d.frame>=DOWN.still);
});
test('knocked over the open edge he stays curled up while he falls out of sight',()=>{
  const w=createWorld({stage:'port'});w.crates=[];w.rails=[];w.training=true;const q=w.fighters[1];Object.assign(q,{x:EDGE.x-.6,y:.3,z:0,vx:9,vy:4,fx:-1,knocked:.82,hurtTime:.4,grounded:false,support:null});
  const s={};let last=0,n=0;while(q.y>-3&&n++<400){step(w,{});const d=downPose(s,q,{dt:STEP,floorAt:(x,z,y)=>floorUnder('port',x,z,y)});if(!d)break;assert.ok(d.frame<=8.01&&d.frame>=last-2.1,`frame ${d.frame} after ${last}`);assert.equal(d.pitch,0);last=d.frame;}
  assert.ok(q.y<-1||q.hp<100);
});
test('the winner of a double blow finishes his own fall',()=>{
  const {w,p,q}=duel();w.training=false;w.bestOf=1;q.hp=0;Object.assign(p,{y:1,vy:5,vx:-5,grounded:false,knocked:.6,stun:.2});step(w,{});step(w,{});assert.ok(w.ended);
  let low=9;for(let t=0;t<3;t+=STEP){step(w,{});if(p.grounded)low=Math.min(low,p.knocked);}
  assert.ok(p.grounded&&p.y===0&&p.knocked===0&&p.hp===100);
});
test('a paused match holds the pose instead of getting up',()=>{
  const {w,p,q}=duel();heavy(w,p);until(w,()=>q.floored>0);until(w,()=>q.knocked<.45);const s={};let d;
  for(let t=0;t<3;t+=1/60)d=downPose(s,q,{dt:1/60});assert.ok(d.frame<=DOWN.still+3,'frame '+d.frame);
});
test('a fighter knocked off a deck unfolds only when the floor is near',()=>{
  const w=createWorld({stage:'classic'}),q=w.fighters[1];w.training=true;w.crates=[];Object.assign(q,{x:7.2,y:1.6,z:-3,vx:0,vz:0,support:'deck-right',grounded:true});
  const s={},frames=[];downPose(s,q,{dt:STEP});Object.assign(q,{knocked:.82,hurtTime:.45,vx:9,vy:4.5,grounded:false,support:null});
  for(let t=0;t<1.2;t+=STEP){step(w,{});const d=downPose(s,q,{dt:STEP,floorAt:(x,z,y)=>floorUnder(w.stage,x,z,y)});if(d){frames.push(d.frame);if(!q.grounded&&!d.landed&&s.floor===0)assert.ok(d.frame<=12.01);}if(q.grounded&&t>.2)break;}
  assert.equal(q.y,0);for(let i=1;i<frames.length;i++)assert.ok(frames[i]>=frames[i-1]-.3,'folds back up at '+i);
});
test('a landing roll still skips the floor entirely',()=>{
  const {w,p,q}=duel();heavy(w,p,{z:-1});until(w,()=>q.knocked>0);until(w,()=>q.vy<-7);jump(q,{x:1});until(w,()=>q.grounded);
  assert.equal(q.knocked,0);assert.ok(q.recoveryTime>0);assert.equal(downPose({on:true},q),null);
});

const run=(setup,o={},after)=>{const {w,p,q}=duel();setup(w,p,q);const s={},out=[];let t=0;
  while(t<(o.time??3)){step(w,{});const d=downPose(s,q,{dt:STEP,frozen:w.hitStop>0&&!w.ended,still:o.still,floorAt:(x,z,y)=>floorUnder(w.stage,x,z,y)});if(d)out.push({...d,ground:q.grounded,k:q.knocked,t,x:q.x,y:q.y});else if(out.length)break;t+=STEP;after?.(w,p,q);}
  return out;};
test('the fall follows the blow: on to the back from the front, on to the face from behind',()=>{
  const front=run((w,p)=>heavy(w,p)),behind=run((w,p,q)=>{q.fx=1;heavy(w,p);});
  assert.ok(front.every(d=>d.clip==='down_back')&&behind.every(d=>d.clip==='down_front'));
  for(const seq of [front,behind]){
    assert.ok(seq[0].frame<2&&seq.at(-1).frame>38,'starts upright and ends on his feet');
    assert.equal(seq.filter(d=>d.landed).length,1);
    // Blown towards +x: on to the back he faces the attacker, on to the face he looks away from him.
    assert.ok(Math.abs(seq.find(d=>d.landed).yaw-(seq===front?-1:1)*Math.PI/2)<.05,'turned along the blow');
    for(let i=1;i<seq.length;i++){assert.ok(seq[i].frame>=seq[i-1].frame-1e-9,'never plays backwards');assert.ok(seq[i].frame-seq[i-1].frame<1.2,'never jumps');}
    assert.ok(seq.some(d=>Math.abs(d.frame-DOWN.still)<.3),'lies still for a moment');
    assert.ok(seq.filter(d=>!d.ground).every(d=>d.frame<=DOWN.contact+.01));
  }
});
test('a long flight somersaults once, lands the right way up, and not with reduced motion',()=>{
  const up=(w,p)=>heavy(w,p,{z:-1}),seq=run(up);
  assert.ok(Math.min(...seq.map(d=>d.pitch))<-5);const land=seq.find(d=>d.landed);assert.ok(land&&land.pitch===0);
  assert.ok(run(up,{still:true}).every(d=>d.pitch===0));
});
test('a beaten fighter stays down; a punch topples him back, poison folds his knees',()=>{
  const ko=run((w,p,q)=>{q.hp=1;w.training=false;w.bestOf=3;w.fighters[1].cpuLevel=0;q.stun=.5;attack(w,p);},{time:1.5});
  assert.equal(ko[0].clip,'down_back');assert.ok(ko.findIndex(d=>d.frame>=DOWN.contact)*STEP>.3,'topples, does not snap');assert.equal(ko.at(-1).frame,DOWN.still);
  const p={hp:0,knocked:0,grabbedBy:null,grounded:true,x:0,y:0,z:0,vx:0,vy:0,vz:0,fx:1,fz:0,hurtTime:.3},s={};let d;
  for(let t=0;t<1.5;t+=1/60)d=downPose(s,p,{dt:1/60});assert.equal(d.clip,'collapse');assert.equal(d.frame,DOWN.collapse);
});
test('the final blow of a single-round match still sends him flying and down',()=>{
  const seq=run((w,p,q)=>{q.hp=1;w.training=false;w.bestOf=1;w.fighters[1].cpuLevel=0;q.stun=.5;heavy(w,p);},{time:2.5});
  const end=seq.at(-1);assert.equal(end.frame,DOWN.still);assert.ok(end.x>2.8,'carried to '+end.x);assert.equal(end.y,0);assert.equal(seq.filter(d=>d.landed).length,1);
  assert.ok(Math.max(...seq.map(d=>d.y))>.3);
});
test('a fighter knocked to the horizon stays curled up and raises no dust',()=>{
  const p={hp:0,knocked:.5,grabbedBy:null,grounded:false,x:0,y:.4,z:0,vx:6,vy:3,vz:0,fx:-1,fz:0,hurtTime:.4},s={};
  for(let t=0;t<1.5;t+=1/60){const d=downPose(s,p,{dt:1/60,sky:t>.03});assert.ok(!d.landed);if(t>.1){assert.ok(Math.abs(d.frame-6)<.01);assert.equal(d.pitch,0);}}
});
test('an online guest with 20 snapshots a second sees the same smooth motion',()=>{
  const {w,p,q}=duel();heavy(w,p);let snap=null,n=0;const s={},frames=[];
  for(let t=0;t<2.2;t+=1/60){step(w,{});step(w,{});if(n++%3===0)snap=structuredClone(q);const d=downPose(s,snap,{dt:1/60,frozen:w.hitStop>0});if(d)frames.push(d.frame);}
  assert.ok(frames.length>50&&frames.at(-1)>36);let rest=0;
  for(let i=1;i<frames.length;i++){assert.ok(frames[i]-frames[i-1]<2.1&&frames[i]-frames[i-1]>-1.2,'step '+(frames[i]-frames[i-1]));if(frames[i]>24&&frames[i]===frames[i-1])rest++;}
  assert.ok(rest<4,'the get-up does not stutter');
});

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
for(const id of Object.keys(TRIPO_CHARS))test(id+' lies on the deck, not in it or above it, and stands up where it began',async()=>{
  const lite=await load(id,true);for(const c of ['down_back','down_front','collapse'])assert.ok(lite.actions[c],'lite '+c);
  const g=await load(id,false),body=g.tripoSway.body,n=body.geometry.attributes.position.count,v=new THREE.Vector3();
  for(const [c,f] of [['down_back',DOWN.up],['down_front',DOWN.up],['collapse',DOWN.collapse]])assert.ok(Math.abs(g.actions[c].getClip().duration-f/24)<.001);
  const box=(clip,frame)=>{g.pose(clip,frame/24);g.root.updateMatrixWorld(true);body.skeleton.update();const y=[],z=[];
    for(let i=0;i<n;i+=7){body.getVertexPosition(i,v).applyMatrix4(body.matrixWorld);y.push(v.y);z.push(v.z);}
    y.sort((a,b)=>a-b);z.sort((a,b)=>a-b);const at=(a,k)=>a[Math.floor(k*(a.length-1))];return {low:at(y,.02),mid:at(y,.5),top:at(y,.99),back:at(z,.02),front:at(z,.98)};};
  const stand=box('idle',0),deck=box('idle',0).low;
  for(const [clip,frame] of [['down_back',22],['down_front',22],['collapse',28]]){
    const b=box(clip,frame);
    assert.ok(Math.abs(b.low-deck)<.17,`${clip} rests ${(b.low-deck).toFixed(2)} from the deck`);
    assert.ok(b.mid-deck<(stand.mid-deck)*.5,clip+' is down');assert.ok(b.front-b.back>stand.top*.62,clip+' is stretched out');
  }
  for(const clip of ['down_back','down_front']){const b=box(clip,40);assert.ok(Math.abs(b.top-stand.top)<.25&&Math.abs(b.mid-stand.mid)<.2,clip+' ends standing');}
  // No snapping: the middle of the body moves evenly from one half-frame to the next, also where he meets and leaves the deck.
  for(const [clip,last] of [['down_back',40],['down_front',40],['collapse',28]]){let was=box(clip,0).mid,step1=0;
    for(let f=.5;f<=last;f+=.5){const mid=box(clip,f).mid;assert.ok(Math.abs(mid-was)<.3,`${clip} ${f} jumps ${(mid-was).toFixed(2)}`);assert.ok(Math.abs(mid-was-step1)<.18,`${clip} ${f} jerks`);step1=mid-was;was=mid;}}
  // Arms swing, they never flip: no limb bone jumps or whips round between two half-frames.
  const limbs=body.skeleton.bones,P=new THREE.Vector3(),Q=new THREE.Quaternion();
  for(const [clip,last] of [['down_back',40],['down_front',40],['collapse',28]]){let was=null;for(let f=0;f<=last;f+=.5){g.pose(clip,f/24);g.root.updateMatrixWorld(true);
    const now=limbs.map(o=>[o.getWorldPosition(P.clone()),o.getWorldQuaternion(Q.clone())]);
    if(was)now.forEach((n,k)=>{assert.ok(n[0].distanceTo(was[k][0])<.75,`${clip} ${f} ${limbs[k].name} jumps`);assert.ok(n[1].angleTo(was[k][1])<1.15,`${clip} ${f} ${limbs[k].name} flips`);});was=now;}}
  // The weapon lies along the deck with him.
  g.root.traverse(o=>{if(!o.isSkinnedMesh||!/^Tripo(Cutlass|Pistol|Staff|Buckler)/.test(o.name))return;
    for(const [clip,f] of [['down_back',16],['down_back',22],['down_front',22],['collapse',28]]){g.pose(clip,f/24);g.root.updateMatrixWorld(true);o.skeleton.update();let lo=9,hi=-9;
      for(let i=0;i<o.geometry.attributes.position.count;i++){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);lo=Math.min(lo,v.y);hi=Math.max(hi,v.y);}
      assert.ok(lo>deck-.25&&hi<deck+1.25,`${o.name} ${clip} ${f}: ${(lo-deck).toFixed(2)}..${(hi-deck).toFixed(2)}`);}});
  for(const clip of ['down_back','down_front','collapse'])for(let f=0;f<=(clip==='collapse'?28:40);f+=2)assert.ok(box(clip,f).low>deck-.24,`${clip} ${f} sinks ${(deck-box(clip,f).low).toFixed(2)}`);
});
