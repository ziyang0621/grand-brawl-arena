// Hit reactions: which one the simulation picks, how the pose driver plays it, and what the baked clips look like.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/addons/GLTFLoader.js';
import {instantiate} from '../arena-glb.js';
import {TRIPO_CHARS,configureTripo,tripoStride} from '../arena-tripo.js';
import {STEP,createWorld,step,attack,heavy,grab} from '../arena-core.js';
import {CHARACTER_IDS} from '../arena-roster.js';
import {updateGuard,wearGuard,disposeGuard} from '../arena-guards.js';
import {FLINCH,GUARD,hitReaction,flinchPose,guardPose} from '../arena-flinch.js';
import {guardSteps,bodyWay} from '../arena-gait.js';

const ANSWERS=['high','low','left','right','back','stagger'];
const duel=(a='swordsman',b='guardian')=>{const w=createWorld({chars:[a,b]});w.training=true;w.crates=[];w.pieces=[];const [p,q]=w.fighters;Object.assign(p,{x:0,z:3,fx:1,fz:0});Object.assign(q,{x:1.6,z:3,fx:-1,fz:0});return {w,p,q};};
const until=(w,f,max=3)=>{let t=0;while(!f()&&t<max){step(w,{});t+=STEP;}assert.ok(t<max,'never happened');};
const jab=(p,n=0)=>Object.assign(p,{attackType:'light',attackTime:.24,combo:n,hitDone:false,attackCD:.3});

test('the reaction follows the blow: three jabs of a string give three answers, sides and back by direction',()=>{
  const q={fx:-1,fz:0};
  for(const char of CHARACTER_IDS)for(const kind of ['light','air']){
    const got=[0,1,2].map(n=>hitReaction({char,combo:n,airCombo:n},q,1,0,{kind}));
    assert.equal(new Set(got).size,3,char+' '+kind+' '+got);assert.ok(got.every(r=>ANSWERS.includes(r)));
  }
  const p={char:'swordsman',combo:0};
  assert.equal(hitReaction(p,q,-1,0,{kind:'light'}),'back');
  assert.equal(hitReaction(p,q,-1,0,{kind:'light',broke:true}),'back','struck from behind he cannot reel backwards');
  assert.equal(hitReaction(p,q,1,0,{kind:'light',broke:true}),'stagger');
  // Facing -x his own left is +z (towards the audience): a blow travelling that way throws him there.
  assert.equal(hitReaction(p,q,0,1,{kind:'light'}),'left');assert.equal(hitReaction(p,q,0,-1,{kind:'light'}),'right');
  assert.equal(hitReaction({char:'cook'},q,1,0,{kind:'light'}),'low','a front kick in the belly');
  assert.equal(new Set([0,1,2].map(n=>hitReaction({char:'cook',multiHit:n},q,1,0,{kind:'heavy'}))).size,2);
});
test('shots, bombs and hazards all have an answer, whatever they carry',()=>{
  const q={fx:-1,fz:0};
  for(const kind of ['bomb','spring','flameKick','mimicChest','crush','clash','monster','snowball','rock','cannon','vent','wave','shieldBash','prop','whirlwind','thunder',undefined])
    for(const force of [2,7])assert.ok(ANSWERS.includes(hitReaction({owner:-1,x:0,z:0},q,1,0,{kind,force})),kind);
  assert.equal(hitReaction({owner:0,style:'ball',rider:{stun:.25},char:'gunner'},q,1,0,{kind:'shot'}),'stagger');
  assert.notEqual(hitReaction({owner:0,style:'ball',id:1},q,1,0,{kind:'shot'}),hitReaction({owner:0,style:'ball',id:2},q,1,0,{kind:'shot'}));
  assert.equal(hitReaction({owner:0,style:'groundslash',char:'swordsman'},q,1,0,{kind:'shot'}),'low');
});
test('every clean hit counts up, also the same one twice; guard, grab and poison do not',()=>{
  const {w,p,q}=duel();const seen=[];
  for(let n=0;n<2;n++){Object.assign(p,{x:0});Object.assign(q,{x:1.6,invuln:0});jab(p,0);const was=q.flinchN;until(w,()=>q.flinchN!==was);assert.equal(q.flinchN,was+1);seen.push(q.flinch);until(w,()=>q.hurtTime<=0);}
  assert.deepEqual(seen,['left','left']);assert.deepEqual([q.flinchX,q.flinchZ],[1,0]);
  assert.deepEqual(JSON.parse(JSON.stringify(q)),structuredClone(q),'plain data, safe in a snapshot');
  const n=q.flinchN;q.poisonTime=1.5;until(w,()=>q.hurtKind==='poison'&&q.hurtTime>0);assert.equal(q.flinchN,n);q.poisonTime=0;
  w.online=true;w.remoteInput={x:0,z:0,guard:true};for(let t=0;t<.5;t+=STEP)step(w,{});Object.assign(p,{x:0});Object.assign(q,{x:1.6,fx:-1,fz:0,invuln:0});jab(p);until(w,()=>q.hurtKind==='guard');assert.equal(q.flinchN,n,'blocked');
  const g=duel();g.q.x=1.1;grab(g.w,g.p);until(g.w,()=>g.q.grabbedBy===g.p.id);assert.equal(g.q.flinchN,0,'held, not struck');
});
test('a parried attacker reels away from the guard',()=>{
  const {w,p,q}=duel();w.online=true;w.remoteInput={x:0,z:0};step(w,{});jab(p);p.attackTime=.26;w.remoteInput={x:0,z:0,guard:true};until(w,()=>p.stun>.4);
  assert.equal(p.flinch,'stagger');assert.ok(p.flinchX<-.9);assert.equal(q.flinchN,0);
  const s={n:0},d=flinchPose(s,p,{dt:1/60});assert.equal(d.clip,'stagger');
});

// Plays a hit at 60 fps and records what the renderer would show.
function play(setup,{time=.7,each}={}){
  const {w,p,q}=duel();const s={},out=[];flinchPose(s,q);setup(w,p,q);
  for(let t=0;t<time+1;t+=1/60){step(w,{});step(w,{});each?.(w,p,q,t);const d=flinchPose(s,q,{dt:1/60,frozen:w.hitStop>0,height:q.y});if(d)out.push({...d,frozen:w.hitStop>0,stun:q.stun,hurt:q.hurtTime});else if(out.length&&t>time)break;}
  return out;
}
test('the extreme pose is there on contact, stands through the freeze, and the recovery ends with the stun',()=>{
  const seq=play((w,p)=>jab(p));
  assert.equal(seq[0].frame,FLINCH.extreme);assert.ok(seq[0].fresh);assert.equal(seq.filter(d=>d.fresh).length,1);assert.equal(seq[0].clip,'flinch_left');
  assert.ok(seq.filter(d=>d.frozen).length>2);assert.ok(seq.filter(d=>d.frozen).every(d=>d.frame===FLINCH.extreme),'time stands still in the freeze');
  for(let i=1;i<seq.length;i++){const v=seq[i].frame-seq[i-1].frame;assert.ok(v>=-1e-9&&v<1.05,'step '+v);}
  assert.ok(seq.filter(d=>d.stun>.18).every(d=>d.frame<=FLINCH.hold),'held first');
  const free=seq.find(d=>d.stun<=0);assert.ok(free.frame>=FLINCH.last-2.6,'nearly upright when he can act again: '+free.frame);
  assert.ok(seq.at(-1).frame>=FLINCH.last-.5&&Math.abs(seq.at(-1).yaw)<.02);
  assert.ok(seq[0].push[0]>.1&&Math.abs(seq[0].push[1])<.02,'gives along the blow');
});
test('a second jab whips him round again instead of running on',()=>{
  let hits=0;const seq=play((w,p)=>jab(p),{time:.9,each:(w,p,q)=>{if(q.stun>0&&q.stun<.1&&hits++===0){q.invuln=0;p.x=q.x-1.5;p.fx=1;jab(p);}}});
  const fresh=seq.map((d,i)=>d.fresh?i:-1).filter(i=>i>=0);assert.equal(fresh.length,2);
  assert.ok(seq[fresh[1]-1].frame>8&&seq[fresh[1]].frame===FLINCH.extreme);assert.equal(seq[fresh[1]].clip,seq[0].clip);
  assert.notEqual(seq[fresh[1]].yaw,seq[0].yaw,'not the very same picture');
});
test('knockdowns, grabs and rolls keep their own clips, and an action shakes the rest off',()=>{
  const {w,p,q}=duel();const s={};flinchPose(s,q);heavy(w,p);until(w,()=>q.knocked>0);assert.equal(flinchPose(s,q,{dt:STEP}),null);
  until(w,()=>q.knocked<=0);assert.equal(flinchPose(s,q,{dt:STEP}),null,'the blow that floored him is not replayed when he stands up');
  const base={hp:90,flinch:'low',flinchN:1,flinchX:1,flinchZ:0,stun:.28,hurtTime:.45,knocked:0,grabbedBy:null,grabbedTarget:null,grounded:true,vx:0,vy:0,vz:0,fx:-1,fz:0,x:0,z:0};
  assert.equal(flinchPose({n:0},{...base,grabbedBy:0}),null);assert.equal(flinchPose({n:0},{...base,recoveryTime:.1}),null);assert.equal(flinchPose({n:0},{...base,hp:0}),null);
  for(const act of [{attackTime:.2},{blocking:true},{running:true},{vy:9,grounded:false,jumps:1},{vx:-5}]){
    const m={n:0};assert.ok(flinchPose(m,base,{dt:1/60}));assert.equal(flinchPose(m,{...base,stun:0,hurtTime:.17,...act},{dt:1/60}),null,JSON.stringify(act));
  }
  const slide={n:0};flinchPose(slide,{...base,vx:5},{dt:1/60});assert.ok(flinchPose(slide,{...base,vx:4.9,stun:0,hurtTime:.17},{dt:1/60}),'sliding on from the blow is not walking');
  assert.equal(flinchPose({n:7},{...base,flinchN:0,stun:0,hurtTime:0},{dt:1/60}),null,'a new match starts clean');
  assert.equal(flinchPose({},{...base,flinch:undefined,flinchN:undefined}),null,'an older host');
});
test('a long stun holds the pose, and a paused match does not finish it',()=>{
  const p={hp:90,flinch:'high',flinchN:1,flinchX:1,flinchZ:0,stun:.9,hurtTime:.45,knocked:0,grabbedBy:null,grabbedTarget:null,grounded:true,vx:0,vy:0,vz:0,fx:-1,fz:0,x:0,z:0},s={n:0};let d;
  for(let t=0;t<.7;t+=1/60){p.stun-=1/60;p.hurtTime=Math.max(0,p.hurtTime-1/60);d=flinchPose(s,p,{dt:1/60});if(t>.12)assert.ok(d.frame>3.9&&d.frame<=5,'frame '+d.frame);}
  const h={n:0},still={...p,stun:.28,hurtTime:.45};for(let t=0;t<3;t+=1/60)d=flinchPose(h,still,{dt:1/60});assert.ok(d&&d.frame<9,'frame '+d.frame);
});
test('an online guest with 20 snapshots a second sees the same reaction',()=>{
  const {w,p,q}=duel();jab(p);let snap=structuredClone(q),n=0;const s={},seq=[];flinchPose(s,snap);
  for(let t=0;t<.8;t+=1/60){step(w,{});step(w,{});if(n++%3===0)snap=structuredClone(q);const d=flinchPose(s,snap,{dt:1/60,frozen:w.hitStop>0});if(d)seq.push(d.frame);}
  assert.equal(seq[0],FLINCH.extreme);assert.ok(seq.at(-1)>FLINCH.last-1);for(let i=1;i<seq.length;i++)assert.ok(seq[i]-seq[i-1]<1.05&&seq[i]-seq[i-1]>-.7,'step '+(seq[i]-seq[i-1]));
});
const guarding=()=>({hp:90,hurtKind:'guard',hurtTime:0,blocking:true,knocked:0,grabbedBy:null,attackTime:0,skillTime:0,dodgeTime:0});
const blocked=(p,lost)=>{p.hp-=lost;p.hurtTime=.16;},pass=(s,p,seconds,extra={})=>{const seq=[];for(let t=0;t<seconds;t+=1/60){p.hurtTime=Math.max(0,p.hurtTime-1/60);seq.push(guardPose(s,p,{dt:1/60,...extra}));}return seq;};
test('a blow on the guard shows once per blow, light or heavy by what it cost, and never while he strikes back',()=>{
  for(const [lost,clip,last] of [[2,'guard_hit',8],[GUARD.heavy,'guard_heavy',16]]){
    const p=guarding(),s={};assert.equal(guardPose(s,p,{dt:1/60}).clip,null);
    blocked(p,lost);const first=guardPose(s,p,{dt:1/60});assert.deepEqual([first.clip,first.frame,first.fresh],[clip,GUARD.peak,true]);
    for(let i=0;i<5;i++){const f=guardPose(s,p,{dt:1/60,frozen:true});assert.deepEqual([f.clip,f.frame,f.fresh],[clip,GUARD.peak,false],'the freeze holds the extreme pose');}
    const seq=pass(s,p,.8),end=seq.findIndex(f=>!f.clip);assert.ok(end>8&&end<36&&seq.slice(end).every(f=>!f.clip),clip+' ends '+end);
    for(let i=1;i<end;i++)assert.ok(seq[i].frame>=seq[i-1].frame);assert.ok(seq[end-1].frame>last-1,'plays to the end');
    blocked(p,2);assert.equal(guardPose(s,p,{dt:1/60}).frame,GUARD.peak,'the next blow starts again');
    assert.equal(guardPose(s,{...p,attackTime:.2},{dt:1/60}).clip,null);
  }
  const p=guarding();p.hurtKind='light';const s={};guardPose(s,p);blocked(p,9);assert.equal(guardPose(s,p,{dt:1/60}).clip,null);
});
test('a heavy blow drives him back over the deck and he comes back; a perfect guard goes forward; with no floor behind him he stays',()=>{
  const slides=(set,extra)=>{const p=guarding(),s={};guardPose(s,p);set(p);const all=[guardPose(s,p,{dt:1/60,...extra,parried:Boolean(extra?.parried)}),...pass(s,p,.9,{...extra,parried:false})].map(f=>f.slide);
    for(let i=1;i<all.length;i++)assert.ok(Math.abs(all[i]-all[i-1])<.13,'never jumps');assert.ok(Math.abs(all.at(-1))<.001,'home again');return all;};
  assert.ok(Math.max(...slides(p=>blocked(p,5)))>.45);assert.ok(Math.max(...slides(p=>blocked(p,1)))<.15);
  assert.ok(Math.min(...slides(()=>{},{parried:true}))<-.2);assert.equal(Math.max(...slides(p=>blocked(p,5),{room:false})),0);
  // An answer cuts the reaction short: the body is back under him within a tenth of a second or two.
  const p=guarding(),s={};guardPose(s,p);blocked(p,5);pass(s,p,.15);p.attackTime=.3;const back=pass(s,p,.25);assert.ok(back.every(f=>!f.clip)&&Math.abs(back.at(-1).slide)<.001);
});

test('whoever lets go of R and walks or jumps off leaves the stance at once',()=>{
  for(const [set,parried] of [[p=>blocked(p,5),false],[()=>{},true]])for(const away of [{vx:4,vz:0},{grounded:false}]){
    const p={...guarding(),grounded:true,vx:0,vz:0},s={};guardPose(s,p);set(p);assert.ok(guardPose(s,p,{dt:1/60,parried}).clip);
    assert.ok(pass(s,p,.05).at(-1).clip,'still in it while R is down');Object.assign(p,away,{blocking:false});assert.equal(guardPose(s,p,{dt:1/60}).clip,null);
  }
  const p={...guarding(),blocking:false,grounded:true,vx:0,vz:0},s={};guardPose(s,p);guardPose(s,p,{dt:1/60,parried:true});assert.ok(pass(s,p,.2).at(-1).clip,'standing still he plays the thrust to its end');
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
const CLIPS={flinch_high:FLINCH.last,flinch_low:FLINCH.last,flinch_left:FLINCH.last,flinch_right:FLINCH.last,flinch_back:FLINCH.last,stagger:FLINCH.stagger,guard_hit:8,guard_heavy:16,guard_parry:12};
for(const id of Object.keys(TRIPO_CHARS))test(id+' shows where he was struck, with his boots on the deck',async()=>{
  const lite=await load(id,true),g=await load(id,false),body=g.tripoSway.body,n=body.geometry.attributes.position.count,v=new THREE.Vector3();
  for(const [c,f] of Object.entries(CLIPS)){assert.ok(lite.actions[c],'lite '+c);assert.ok(Math.abs(g.actions[c].getClip().duration-f/24)<.001,c);}
  const head=Object.values(g.bones).find(b=>b.name.endsWith(TRIPO_CHARS[id].look.head)),at=(clip,frame)=>{g.pose(clip,frame/24);g.root.updateMatrixWorld(true);body.skeleton.update();
    const crown=head.localToWorld(new THREE.Vector3(0,.12,0)),y=[];for(let i=0;i<n;i+=3){body.getVertexPosition(i,v).applyMatrix4(body.matrixWorld);y.push(v.y);}y.sort((a,b)=>a-b);
    return {x:crown.x,y:crown.y,z:crown.z,low:y[Math.floor(y.length*.01)],top:y[Math.floor(y.length*.99)]};};
  // The model faces +z here, so +x is his own left.
  const idle=at('idle',0),high=at('flinch_high',2),low=at('flinch_low',2),left=at('flinch_left',2),right=at('flinch_right',2),back=at('flinch_back',5),reel=at('stagger',2);
  assert.ok(high.z<idle.z-.55,`high: head ${(high.z-idle.z).toFixed(2)}`);assert.ok(reel.z<idle.z-.6,'stagger');
  assert.ok(low.top<idle.top-.33&&low.y<idle.y-.3,`low: ${(low.top-idle.top).toFixed(2)}`);
  assert.ok(left.x>idle.x+.25&&right.x<idle.x-.25,`sides ${(left.x-idle.x).toFixed(2)} ${(right.x-idle.x).toFixed(2)}`);
  assert.ok(back.z>idle.z+.3,`back: thrown forward ${(back.z-idle.z).toFixed(2)}`);
  for(const [clip,last] of Object.entries(CLIPS)){
    const home=at(...(/^guard/.test(clip)?['guard',GUARD.loop]:['idle',0]));const end=at(clip,last);assert.ok(Math.hypot(end.x-home.x,end.y-home.y,end.z-home.z)<.16,`${clip} ends in the stance: ${['x','y','z'].map(k=>(end[k]-home[k]).toFixed(2))}`);
    for(let f=0;f<=last;f++){const p=at(clip,f);assert.ok(p.low>Math.min(idle.low,home.low)-.12&&p.low<idle.low+.12,`${clip} ${f} soles ${(p.low-idle.low).toFixed(2)}`);}
  }
  // Limbs swing, they never flip.
  const limbs=body.skeleton.bones,P=new THREE.Vector3(),Q=new THREE.Quaternion();
  for(const [clip,last] of Object.entries(CLIPS)){let was=null;for(let f=0;f<=last;f+=.5){g.pose(clip,f/24);g.root.updateMatrixWorld(true);
    const now=limbs.map(o=>[o.getWorldPosition(P.clone()),o.getWorldQuaternion(Q.clone())]);
    if(was)now.forEach((k,i)=>{assert.ok(k[0].distanceTo(was[i][0])<.75,`${clip} ${f} ${limbs[i].name} jumps ${k[0].distanceTo(was[i][0]).toFixed(2)}`);assert.ok(k[1].angleTo(was[i][1])<1.15,`${clip} ${f} ${limbs[i].name} flips ${k[1].angleTo(was[i][1]).toFixed(2)}`);});was=now;}}
  // The weapon does not dig into the planks while it is flung about.
  g.root.traverse(o=>{if(!o.isSkinnedMesh||!/^Tripo(Cutlass|Pistol|Staff|Buckler)/.test(o.name))return;
    for(const [clip,last] of Object.entries(CLIPS))for(let f=2;f<=last;f+=1.5){g.pose(clip,f/24);g.root.updateMatrixWorld(true);o.skeleton.update();let lo=9;
      for(let i=0;i<o.geometry.attributes.position.count;i+=3){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);lo=Math.min(lo,v.y);}assert.ok(lo>idle.low-.06,`${o.name} ${clip} ${f}: ${(lo-idle.low).toFixed(2)}`);}});
});
// Everybody braces in a way of his own (tools/blender/tripo_guard.py): the hips drop, the boots stand apart along the line of the fight and what he guards
// with is held in both hands. The cook has one leg up instead. In guard_walk a boot on the deck goes back as fast as the body goes forward.
test('the light on the guard hangs on every scanned fighter: out of sight at first, faint while he holds, bright at a blow, gone again',async()=>{
  for(const id of Object.keys(TRIPO_CHARS)){
    const g=await load(id,true),guard={pose:id,on:0,flash:0,parts:{},root:new THREE.Group()},body=new THREE.Group();body.add(g.root);g.pose('guard',.5);body.updateMatrixWorld(true);wearGuard(guard,g);
    assert.ok(guard.worn,id+' has a light of his own');let on=guard.worn.group.parent;while(on&&on!==body)on=on.parent;assert.equal(on,body,id+' wears it');assert.equal(guard.root.visible,false,id+' holds up no prop');
    const lit=()=>guard.worn.group.visible?guard.worn.lights.filter(m=>m.visible).reduce((n,m)=>n+m.material.opacity,0):0;
    assert.equal(lit(),0,id);for(let i=0;i<40;i++)updateGuard(guard,true,i/60,1/60);const held=lit();
    updateGuard(guard,true,.7,1/60,'heavy');const struck=lit();assert.ok(held>0&&struck>held*1.5,`${id} held ${held.toFixed(2)}, struck ${struck.toFixed(2)}`);
    assert.ok(guard.worn.lights.every(m=>m.visible===m.material.opacity>.01),id+' draws nothing unseen');
    for(let i=0;i<120;i++)updateGuard(guard,false,1+i/60,1/60);assert.equal(lit(),0,id+' lets go');disposeGuard(guard);
  }
});
const BOTH={swordsman:['TripoCutlass','tripo0_Left_Limb_2',.24],gunner:['TripoPistol','tripo0_Left_Limb_2',.24],stormcaller:['TripoStaff','bone_40',.34]};
for(const id of Object.keys(TRIPO_CHARS))test(id+' guards braced, in a stance that can be held for ever, and steps instead of sliding in it',async()=>{
  const g=await load(id,true),body=g.tripoSway.body,limbs=body.skeleton.bones,v=new THREE.Vector3(),where=b=>b.getWorldPosition(new THREE.Vector3());
  const pose=(clip,f)=>{g.pose(clip,f/24);g.root.updateMatrixWorld(true);body.skeleton.update();},skin=(o=body,step=2)=>{const all=[];for(let i=0;i<o.geometry.attributes.position.count;i+=step)all.push(o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).clone());return all;};
  const head=limbs.find(b=>b.name.endsWith(TRIPO_CHARS[id].look.head));pose('idle',0);
  const stand=where(head).y,deck=Math.min(...skin().map(p=>p.y)),toe=()=>Math.max(...skin().filter(p=>p.y<deck+.1).map(p=>p.z)),apart=()=>{const z=skin().filter(p=>p.y<deck+.16).map(p=>p.z);return Math.max(...z)-Math.min(...z);};
  pose('guard',GUARD.loop);assert.ok(where(head).y<stand-.4,`he sinks ${(stand-where(head).y).toFixed(2)}`);
  if(id==='cook')assert.ok(apart()<.8,'one foot down');else assert.ok(apart()>1.6,`boots apart ${apart().toFixed(2)}`);
  if(BOTH[id]){let weapon;g.root.traverse(o=>{if(o.isSkinnedMesh&&o.name.startsWith(BOTH[id][0]))weapon??=o;});const steel=skin(weapon,1);let near=9;
    limbs.find(b=>b.name.endsWith(BOTH[id][1])).traverse(b=>{near=Math.min(near,...steel.map(p=>p.distanceTo(where(b))));});assert.ok(near<BOTH[id][2],`off hand ${near.toFixed(2)} from the weapon`);}
  // Shield and fists are up before the chest and ahead of the head, not hanging at his side.
  const ARMS={guardian:['bone_33'],brawler:['tripo0_Left_Limb_3','tripo0_Right_Limb_3']}[id]||[],bone=n=>limbs.find(b=>b.name===n),up=n=>where(bone(n)).y-where(head).y;
  for(const n of ARMS){assert.ok(up(n)>-.6,`${n} ${up(n).toFixed(2)} below his head`);const out=where(bone(n)).z-where(head).z;assert.ok(out>.05,`${n} ${out.toFixed(2)} ahead of his head`);}
  const same=(a,b)=>{pose(...a);const one=limbs.map(where);pose(...b);limbs.forEach((o,i)=>assert.ok(where(o).distanceTo(one[i])<.02,`${a} is not ${b}: ${o.name}`));},stance=['guard',GUARD.loop];
  same(['guard',GUARD.last],stance);same(['guard_hit',8],stance);same(['guard_heavy',16],stance);same(['guard_parry',12],stance);same(['guard_walk',0],['guard_walk',16]);same(['guard_side',0],['guard_side',16]);
  const pace=tripoStride(TRIPO_CHARS[id]).guard_walk/16;pose('guard_walk',1);let was=toe();
  for(let f=2;f<=7;f++){pose('guard_walk',f);const now=toe();assert.ok(Math.abs(was-now-pace)<.02,`frame ${f}: the boot goes ${(was-now).toFixed(3)}, the body ${pace.toFixed(3)}`);was=now;}
});
// He may go any way while he guards, also sideways and slantwise, and a guard turns his body to the audience: guard_walk and guard_side are mixed
// by guardSteps() so that the boot on the deck stays where it was put down.
for(const id of Object.keys(TRIPO_CHARS))test(id+' steps in his guard whichever way he goes: the boot on the deck stays where it is',async()=>{
  const g=await load(id,true),body=g.tripoSway.body,stride=tripoStride(TRIPO_CHARS[id]),v=new THREE.Vector3(),show=()=>{g.root.updateMatrixWorld(true);body.skeleton.update();},at=i=>body.getVertexPosition(i,v).applyMatrix4(body.matrixWorld);
  g.pose('guard',GUARD.loop/24);show();
  const all=[];for(let i=0;i<body.geometry.attributes.position.count;i++){at(i);all.push([i,v.y,v.z]);}
  const deck=Math.min(...all.map(a=>a[1])),low=all.filter(a=>a[1]<deck+.12),mid=low.reduce((n,a)=>n+a[2],0)/low.length;
  const soles=[low.filter(a=>a[2]>=mid),low.filter(a=>a[2]<mid)].filter(l=>l.length>12).map(l=>l.filter((_,i)=>i%Math.ceil(l.length/30)===0).map(a=>a[0]));
  const boots=()=>soles.map(l=>{let x=0,z=0,y=9;for(const i of l){at(i);x+=v.x;z+=v.z;y=Math.min(y,v.y);}return [x/l.length,z/l.length,y];}),floor=Math.min(...boots().map(b=>b[2]));   // as the sampled soles stand in the stance
  // ahead is +z, his weapon side +x (the model looks along +z)
  for(const [ahead,across] of [[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,-.7],[.7,-.7],[-.7,.7]]){
    const s={},pace=1.2/60;let was=null,slip=0,way=0,lift=0;
    for(let i=0;i<70;i++){
      const n=guardSteps(s,{ahead:ahead*pace,across:across*pace,stride,dt:1/60,fresh:!i});assert.ok(n.walk.share+n.side.share+n.rest<1+1e-9);
      g.set('guard_walk',n.walk.frame/24,{along:[['guard_side',n.side.frame/24,n.side.share],['guard',GUARD.loop/24,n.rest]]});g.update(1/60);show();const now=boots();
      if(i>14){const k=now.length>1&&now[1][2]<now[0][2]?1:0;lift=Math.max(lift,...now.map(b=>b[2]-floor));
        if(now[k][2]<floor+.04&&was[k][2]<floor+.04){slip+=Math.hypot(now[k][0]-was[k][0]+across*pace,now[k][1]-was[k][1]+ahead*pace);way+=pace;}}
      was=now;
    }
    const share=slip/way;assert.ok(way>.4&&share<.25,`${[ahead,across]}: slides ${(share*100).toFixed(0)}% of the way`);assert.ok(lift>.05,`${[ahead,across]}: lifts ${lift.toFixed(2)}`);
  }
});
test('in a guard he changes his mind without a jump: the shares move over the stance, a clip turns round only while it is not shown',()=>{
  const stride=tripoStride(TRIPO_CHARS.guardian),s={},pace=1.2/60;let was=null;
  for(let i=0;i<160;i++){
    const [a,b]=i<40?[1,0]:i<80?[-1,0]:i<120?[0,1]:[-.7,-.7],n=guardSteps(s,{ahead:a*pace,across:b*pace,stride,dt:1/60,fresh:!i});
    if(was)for(const k of ['walk','side']){const d=Math.abs(n[k].frame-was[k].frame),jump=Math.min(d,16-d);assert.ok(jump<1||n[k].share<.12&&was[k].share<.28,`${k} jumps ${jump.toFixed(1)} frames at a share of ${was[k].share.toFixed(2)}`);assert.ok(Math.abs(n[k].share-was[k].share)<.5);}
    was=n;
  }
  const still=guardSteps(s,{ahead:0,across:0,stride,dt:1/60});assert.equal(still.walk.frame,was.walk.frame,'pushed against a wall he does not tread on the spot');
});
test('a step over the deck is told apart by the drawn body, whichever way it is turned; the driver uses that and passes the second clip on',()=>{
  for(let yaw=-3;yaw<=3.1;yaw+=.5)for(const [ahead,across] of [[1,0],[0,1],[-.6,.8]]){
    const o=new THREE.Object3D();o.rotation.y=yaw;const v=new THREE.Vector3(across,0,ahead).applyEuler(o.rotation),n=bodyWay(v.x,v.z,yaw);   // on the model ahead is +z, his weapon side +x
    assert.ok(Math.hypot(n.ahead-ahead,n.across-across)<1e-9,`${yaw}: ${JSON.stringify(n)}`);
  }
  const src=fs.readFileSync(new URL('../arena.js',import.meta.url),'utf8'),drive=src.slice(src.indexOf('function driveGlb'),src.indexOf('const NETWORK_INPUT_RATE'));
  assert.ok(drive.indexOf('bodyWay(')>drive.indexOf('m.body.rotation.y+=g.openYaw'),'after the body has been turned to the audience');
  assert.match(drive,/g\.set\(name,time,\{[^\n]*along\}\);/);assert.match(drive,/came=netRole==='guest'/);
});
test('right about in a guard: the boots go back from where they are',()=>{
  const stride=tripoStride(TRIPO_CHARS.swordsman),pace=1.2/60;
  for(const [a,b] of [[1,0],[0,1],[.7,.7],[-.7,.7]])for(let n=20;n<40;n++){
    const s={};let was;for(let i=0;i<n;i++)was=guardSteps(s,{ahead:a*pace,across:b*pace,stride,dt:1/60,fresh:!i});
    const now=guardSteps(s,{ahead:-a*pace,across:-b*pace,stride,dt:1/60});
    for(const k of ['walk','side'])if(was[k].share>.02){const d=Math.abs(now[k].frame-was[k].frame);assert.ok(Math.min(d,16-d)<1&&Math.abs(now[k].share-was[k].share)<.02,`${[a,b]} ${n} ${k}`);}
  }
});
