// Hit reactions: which one the simulation picks, how the pose driver plays it, and what the baked clips look like.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/addons/GLTFLoader.js';
import {instantiate} from '../arena-glb.js';
import {TRIPO_CHARS,configureTripo} from '../arena-tripo.js';
import {STEP,createWorld,step,attack,heavy,grab} from '../arena-core.js';
import {CHARACTER_IDS} from '../arena-roster.js';
import {FLINCH,hitReaction,flinchPose,guardJolt} from '../arena-flinch.js';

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
test('a blow on the guard jolts it, once per blow, and never while he strikes back',()=>{
  const p={hp:90,hurtKind:'guard',hurtTime:.16,blocking:true,knocked:0,grabbedBy:null,attackTime:0,skillTime:0,dodgeTime:0},s={};
  assert.equal(guardJolt(s,p,{dt:1/60}),FLINCH.extreme);for(let i=0;i<5;i++)assert.equal(guardJolt(s,p,{dt:1/60,frozen:true}),FLINCH.extreme);
  const seq=[];for(let i=0;i<20;i++){p.hurtTime=Math.max(0,p.hurtTime-1/60);seq.push(guardJolt(s,p,{dt:1/60}));}
  const end=seq.indexOf(null);assert.ok(end>8&&end<14&&seq.slice(end).every(f=>f===null));for(let i=1;i<end;i++)assert.ok(seq[i]>seq[i-1]);
  p.hurtTime=.16;assert.equal(guardJolt(s,p,{dt:1/60}),FLINCH.extreme);assert.equal(guardJolt(s,{...p,attackTime:.2},{dt:1/60}),null);
  assert.equal(guardJolt({},{...p,hurtKind:'light'},{dt:1/60}),null);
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
const CLIPS={flinch_high:FLINCH.last,flinch_low:FLINCH.last,flinch_left:FLINCH.last,flinch_right:FLINCH.last,flinch_back:FLINCH.last,stagger:FLINCH.stagger,guard_hit:FLINCH.guard};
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
    const home=at(clip==='guard_hit'?'guard':'idle',0);const end=at(clip,last);assert.ok(Math.hypot(end.x-home.x,end.y-home.y,end.z-home.z)<.16,clip+' ends in the stance');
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
