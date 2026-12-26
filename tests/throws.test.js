// Holding and throwing an opponent: the committed throw in the simulation, the path of the victim, and the clips with the hands on him.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/addons/GLTFLoader.js';
import {instantiate} from '../arena-glb.js';
import {TRIPO_CHARS,configureTripo} from '../arena-tripo.js';
import {CHARACTERS,characterOf,STAGES} from '../arena-roster.js';
import {STEP,EDGE,createWorld,step,attack,heavy,jump,grab,dodge,skill,stepFighter,battleInput} from '../arena-core.js';
import {HOLD_TIME,BODY,holdState,heldPlace,holderBody,throwTimes,throwFrame,throwFall,isFlung,rigHips,poseHolder,poseVictim,carryOver,thrownPose,throwClock} from '../arena-throws.js';
import {downPose} from '../arena-down.js';

const IDS=Object.keys(CHARACTERS);
const held=(char='swordsman',victim='guardian',{dir=1,stage='classic',x=0,z=3,wait=.4}={})=>{
  const w=createWorld({chars:[char,victim],stage});w.training=true;w.online=true;w.remoteInput={};w.crates=[];w.pieces=[];w.intro=0;w.nextCannonTick=w.nextWaveTick=w.nextMonsterTick=w.nextSupplyTick=1e9;
  const [p,q]=w.fighters;Object.assign(p,{x,z,fx:dir,fz:0,aimAssist:false});Object.assign(q,{x:x+1.4*dir,z,fx:-dir,fz:0});
  grab(w,p);until(w,()=>q.grabbedBy===p.id);advance(w,wait);w.events.length=0;return {w,p,q};
};
const until=(w,f,max=3,input={})=>{let t=0;while(!f()&&t<max){step(w,input);t+=STEP;}assert.ok(t<max,'never happened');return t;};
const advance=(w,s,input={})=>{for(let t=0;t<s;t+=STEP)step(w,input);};
const press=(high,w,p)=>high?heavy(w,p):attack(w,p);

test('a throw takes its time: held to the release, then away, and all over within .6 s',()=>{
  for(const id of IDS)for(const high of [false,true]){
    const {w,p,q}=held(id),hp=q.hp,g=characterOf(p).grab;press(high,w,p);
    assert.equal(w.events.at(-1).type,'throwStart');assert.equal(q.hp,hp,'nothing happens on the button');assert.equal(p.grabbedTarget,q.id);
    const seq=[];const t=until(w,()=>{seq.push([q.x-p.x,q.y]);return q.grabbedBy===null;});
    assert.ok(t>.29&&t<.46,`${id} releases after ${t.toFixed(2)} s`);assert.equal(q.hp,hp-g.throwDamage);
    const hit=w.events.find(e=>e.type==='throwHit');assert.equal(hit.char,id);assert.equal(hit.high,high);
    for(let i=2;i<seq.length;i++)assert.ok(Math.hypot(seq[i][0]-seq[i-1][0],seq[i][1]-seq[i-1][1])<.09,`${id} carries him smoothly`);
    assert.ok(Math.abs(Math.hypot(q.vx,q.vz)-(high?4.5:10)*g.speed)<.8);assert.ok(q.vy>(high?11:7));assert.ok(q.knocked>.8);assert.ok(q.vx>0&&q.fx<0,'flies away, facing the thrower');
    const rest=until(w,()=>!p.throwing);assert.ok(t+rest<=.6+g.stop[high?1:0]+.02,`${id} is free after ${(t+rest).toFixed(2)} s`);assert.ok(p.throwTime>=0);
  }
});
test('he lands where the old instant throw put him, within 15 %',()=>{
  const old=(g,high,char)=>{const f=createWorld().fighters[1];Object.assign(f,{char,x:.72,z:3,y:1.2,vx:(high?4.5:10)*g.speed,vz:0,vy:high?12:7.8,knocked:.85,grounded:false});let t=0;while(!f.grounded&&t<3){stepFighter(f,{x:0,z:0},STEP,STAGES.classic);t+=STEP;}return f.x;};
  for(const id of IDS)for(const high of [false,true])for(const dir of [1,-1]){
    const {w,p,q}=held(id,'guardian',{dir,x:-4*dir});press(high,w,p);until(w,()=>q.grabbedBy===null);until(w,()=>q.grounded);
    const now=Math.abs(q.x-p.x),was=old(characterOf(p).grab,high,'guardian');assert.ok(Math.abs(now/was-1)<.15,`${id} ${high?'high':'forward'} ${now.toFixed(2)} instead of ${was.toFixed(2)}`);
  }
});
test('the thrower is committed, and the victim cannot break free any more',()=>{
  const {w,p,q}=held('brawler');attack(w,p);const at={x:p.x,z:p.z,fx:p.fx};
  for(let i=0;q.grabbedBy!==null&&i<200;i++){attack(w,q);attack(w,p);heavy(w,p);jump(p);dodge(p);skill(w,p,1);grab(w,p);battleInput(w,p,'KeyJ');step(w,{x:-1,z:1,guard:true});}
  assert.deepEqual({x:p.x,z:p.z,fx:p.fx},at);assert.ok(p.grounded&&!p.blocking);assert.equal(w.events.filter(e=>e.type==='throwStart').length,1);assert.equal(w.events.filter(e=>e.type==='grabEscape').length,0);
  assert.equal(p.throwing.high,false,'the second button does not change the throw');
  until(w,()=>!p.throwing);const x=p.x;advance(w,.3,{x:-1});assert.ok(p.x<x-.3,'then he walks again');
});
test('mashing before the throw still breaks the hold, and time running out throws by itself',()=>{
  const a=held('guardian');for(let i=0;i<3;i++)attack(a.w,a.q);assert.equal(a.q.grabbedBy,null);assert.ok(a.q.freed);assert.equal(a.p.throwing,null);
  const b=held('cook','gunner'),t=until(b.w,()=>b.p.throwing,3);assert.ok(Math.abs(t+.4-HOLD_TIME)<.12);until(b.w,()=>b.q.grabbedBy===null);assert.ok(b.w.events.some(e=>e.type==='throwHit'));
});
test('a blow or a fall during the throw drops him unharmed',()=>{
  const w=createWorld({chars:['swordsman','guardian','brawler'],stage:'classic'}),[p,q,r]=w.fighters;w.training=true;w.online=true;w.remoteInput={};w.crates=[];w.pieces=[];w.intro=0;
  Object.assign(p,{x:0,z:3,fx:1,fz:0,aimAssist:false,invuln:0});Object.assign(q,{x:1.4,z:3,invuln:0});Object.assign(r,{x:-1.3,z:3,fx:1,fz:0,aimAssist:false,invuln:0});
  grab(w,p);until(w,()=>q.grabbedBy===p.id);Object.assign(r,{x:p.x-1.3,z:3,fx:1,fz:0,knocked:0,stun:0,attackCD:0});const hp=q.hp,mine=p.hp;attack(w,p);advance(w,.05);attack(w,r);   // the third man hits the thrower from behind
  until(w,()=>q.grabbedBy===null,1);assert.ok(p.hp<mine,'the thrower was hit');assert.equal(p.throwing,null);assert.equal(q.hp,hp);assert.ok(!w.events.some(e=>e.type==='throwHit'));
  const d=held('gunner');attack(d.w,d.p);advance(d.w,.1);d.p.hp=0;step(d.w,{});step(d.w,{});assert.equal(d.q.grabbedBy,null);assert.equal(d.p.throwing,null);
});
test('the throw itself can end a match, and the winner is left in no half-finished throw',()=>{
  for(const id of ['brawler','cook']){
    const {w,p,q}=held(id);w.training=false;w.bestOf=1;q.hp=1;attack(w,p);until(w,()=>w.ended,2);assert.equal(w.winner,p.id);advance(w,1.2);assert.equal(p.throwing,null);assert.equal(q.y,0);
  }
  const {w,p,q}=held('stormcaller');w.training=false;w.bestOf=3;w.time=.1;attack(w,p);until(w,()=>w.roundOver>0,2);until(w,()=>w.roundOver<=0&&!w.intro,8);
  assert.equal(p.throwing,null);assert.equal(p.grabbedTarget,null);assert.equal(q.grabbedBy,null);
});
test('walls, open edges and higher decks: he is never put inside one',()=>{
  for(const stage of Object.keys(STAGES)){
    const P=STAGES[stage].platforms;
    for(const id of ['guardian','swordsman'])for(const dir of [1,-1])for(const x of [-9.3,0,9.3,...P.filter(k=>k.w).map(k=>k.x-dir*(k.w/2+.12)),...P.filter(k=>k.w).map(k=>k.x)]){
      const {w,p,q}=held(id,'cook',{stage,dir,x,z:P.find(k=>k.w&&Math.abs(Math.abs(k.x-x)-k.w/2-.12)<.01)?.z??3,wait:.1});if(q.grabbedBy===null)continue;attack(w,p);
      for(let i=0;i<100&&q.grabbedBy!==null;i++){step(w,{});for(const k of P)if(k.w&&k.top>.4&&q.grabbedBy!==null&&p.y<k.top-.4)
        assert.ok(!(Math.abs(q.x-k.x)<k.w/2-.25&&Math.abs(q.z-k.z)<k.d/2-.25&&q.y>.3&&q.y<k.top-.3&&!(Math.abs(p.x-k.x)<k.w/2&&Math.abs(p.z-k.z)<k.d/2)),`${stage}: inside a deck at ${q.x.toFixed(1)}`);}
      assert.ok(Number.isFinite(q.x+q.y+q.z));
    }
  }
  assert.ok(EDGE.x>0);
});
test('one state, one picture: an online copy of the thrower gives the same place',()=>{
  const {w,p}=held('swordsman');attack(w,p);advance(w,.2);const copy=JSON.parse(JSON.stringify(p));
  assert.deepEqual(heldPlace('swordsman','cook',holdState(copy)),heldPlace('swordsman','cook',holdState(p)));
  // Between two snapshots a guest runs on by himself, but never far, and not through a freeze.
  const mem={};throwClock(mem,copy,1/60,false);for(let i=0;i<3;i++)throwClock(mem,copy,1/60,false);assert.ok(Math.abs(mem.extra-3/60)<1e-9);for(let i=0;i<30;i++)throwClock(mem,copy,1/60,false);assert.equal(mem.extra,.1);
  copy.throwing.t+=.05;assert.ok(Math.abs(throwClock(mem,copy,1/60,false)-.05)<1e-9);   // what was drawn ahead is waited out, never taken back
  throwClock(mem,copy,1/60,true);assert.ok(Math.abs(mem.extra-.05)<1e-9);copy.throwing.t+=.06;assert.equal(throwClock(mem,copy,1/60,false),0);
  // The K.O. slows the fight to .3 while frames keep coming: the drawn throw still never runs backwards.
  const slow={};copy.throwing.t=0;for(let i=0,acc=0,was=0;i<90;i++){acc+=.3/60;while(acc>=STEP){copy.throwing.t+=STEP;acc-=STEP;}const at=copy.throwing.t+throwClock(slow,copy,1/60,false);assert.ok(at>=was-1e-9);was=at;}
});
test('the path runs evenly for every pair, and the turn never moves the simulated position',()=>{
  for(const id of IDS)for(const v of IDS)for(const high of [false,true]){
    const tt=throwTimes(id,characterOf({char:id}).grab,high);let was=null;
    for(let t=0;t<=tt.release;t+=1/120){const a=heldPlace(id,v,{held:.6+t,t,...tt,high});assert.ok(a.x>.1&&a.x<1.45&&a.y>=0&&a.y<=2);
      if(was){assert.ok(Math.hypot(a.f-was.f,a.s-was.s,a.h-was.h)<.45,`${id} ${high} jumps at ${t.toFixed(2)}`);assert.ok(Math.abs(a.tilt-was.tilt)<.25);}was=a;}
    const end=holderBody(id,{held:2,t:tt.T,...tt,high});assert.ok(Math.abs(end.f)+Math.abs(end.h)+Math.abs(end.tilt)<.01&&end.spin%1===0,id+' ends where he stands');
    assert.equal(throwFrame(tt.release,tt.release,tt.T),10);assert.equal(throwFrame(tt.T,tt.release,tt.T),16);
  }
});
test('CPU fighters still throw, and still break holds',()=>{
  let thrown=0,broken=0;
  for(let seed=1;seed<=30;seed++)for(const cpuHolds of [true,false]){   // once the CPU is the one holding, once a player who just stands there with him
    const w=createWorld({chars:['guardian','cook'],stage:'classic',seed,ai:2});w.training=false;w.crates=[];w.pieces=[];w.intro=0;w.nextCannonTick=w.nextWaveTick=w.nextMonsterTick=w.nextSupplyTick=1e9;w.rngState=seed*7919;
    const p=w.fighters[cpuHolds?1:0],q=w.fighters[cpuHolds?0:1];Object.assign(p,{x:0,z:3,fx:1,fz:0,aimAssist:false,attackCD:0});Object.assign(q,{x:1.3,z:3,invuln:0});grab(w,p);
    for(let t=0;t<3.2;t+=STEP){step(w,{});for(const e of w.events.splice(0)){if(cpuHolds&&e.type==='throwHit'&&e.holder===p.id&&t<1.6)thrown++;if(!cpuHolds&&e.type==='grabEscape')broken++;}}
  }
  assert.ok(thrown>20,thrown+' throws');assert.ok(broken>3&&broken<30,broken+' escapes');
});

const file=(id,lite)=>new URL('../models/tripo-'+(id==='swordsman'?'pirate':id)+'-animated'+(lite?'-lite':'')+'.glb',import.meta.url);
const missing=!Object.keys(TRIPO_CHARS).every(id=>fs.existsSync(file(id))),CLIPS={hold:24,hold_walk:24,throw_fwd:16,throw_high:16,held:24,flung:8};
async function load(id,lite){
  const input=fs.readFileSync(file(id,lite)),size=input.readUInt32LE(12),json=JSON.parse(input.subarray(20,20+size));
  json.materials=json.materials.map(m=>({name:m.name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1]}}));
  const text=Buffer.from(JSON.stringify(json)),padded=Buffer.alloc(Math.ceil(text.length/4)*4,32);text.copy(padded);
  const tail=input.subarray(20+size),buffer=Buffer.alloc(20+padded.length+tail.length);
  input.copy(buffer,0,0,20);buffer.writeUInt32LE(buffer.length,8);buffer.writeUInt32LE(padded.length,12);padded.copy(buffer,20);tail.copy(buffer,20+padded.length);
  const parsed=await new Promise((res,rej)=>new GLTFLoader().parse(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'',res,rej));
  const g=instantiate({scene:parsed.scene,clips:parsed.animations},{ink:0,preserveMaterials:true});configureTripo(g,TRIPO_CHARS[id]);return g;
}
const at=o=>o.getWorldPosition(new THREE.Vector3()),kids=o=>o.children.filter(c=>c.isBone);
// The model as arena.js hangs it: root (place in the world) > body (turned by the drivers) > the skinned rig. Hands are the outermost bones with fingers.
let cast_;const cast=()=>cast_??=(async()=>{const all={};for(const id of IDS){
  const g=await load(id,false),body=new THREE.Group(),root=new THREE.Group();body.add(g.root);root.add(body);rigHips(g,id);g.pose('idle',0);root.updateMatrixWorld(true);
  const bones=g.tripoSway.body.skeleton.bones,hands=bones.filter(b=>kids(b).length>=2).sort((a,b)=>at(a).x-at(b).x),toes=bones.filter(b=>at(b).y<.4&&!kids(b).length&&at(b).x>.15).sort((a,b)=>at(b).z-at(a).z);
  all[id]={g,glb:g,body,root,bones,L:hands[0],R:hands.at(-1),kick:toes[0],mesh:g.tripoSway.body};}return all;})();
const skin=(o,every=2)=>{o.skeleton.update();const out=[];for(let i=0;i<o.geometry.attributes.position.count;i+=every)out.push(o.getVertexPosition(i,new THREE.Vector3()).applyMatrix4(o.matrixWorld));return out;};
const palm=o=>{const s=new THREE.Vector3();for(const k of kids(o))s.add(at(k));return s.multiplyScalar(1/kids(o).length);};
const gap=(p,points)=>Math.sqrt(points.reduce((m,v)=>Math.min(m,v.distanceToSquared(p)),99));
function stage(all,h,v,s){
  const H=all[h],V=all[v],p={char:h,x:0,y:0,z:0,fx:0,fz:1};for(const m of [H,V]){m.root.position.set(0,0,0);m.body.position.set(0,0,0);m.body.quaternion.identity();}
  if(s.t!==null)poseHolder(H.body,h,s,0);H.g.pose(s.t===null?'hold':s.high?'throw_high':'throw_fwd',(s.t===null?0:throwFrame(s.t,s.release,s.T))/24);
  V.g.pose(isFlung(h,s)?'flung':'held',0);poseVictim(V,{char:v},p,s,0);H.root.updateMatrixWorld(true);V.root.updateMatrixWorld(true);return {H,V,skin:skin(V.mesh)};
}
const moment=(id,high,u)=>{const tt=throwTimes(id,characterOf({char:id}).grab,high);return {held:1+u*tt.release,t:u*tt.release-1e-6,...tt,high};};

for(const id of IDS)test(id+': the six clips exist in both models, loop or end cleanly, and no limb jumps',{skip:missing},async()=>{
  const lite=await load(id,true);for(const c in CLIPS)assert.ok(lite.actions[c],'lite '+c);
  const {g,root,body,bones}=(await cast())[id];root.position.set(0,0,0);body.position.set(0,0,0);body.quaternion.identity();
  const pose=(c,f)=>{g.pose(c,f/24);root.updateMatrixWorld(true);return bones.map(o=>[at(o),o.getWorldQuaternion(new THREE.Quaternion())]);};
  // The cook throws with his boot: a kick to head height and back within a dozen frames has to be faster than any arm.
  for(const [c,last] of Object.entries(CLIPS)){assert.ok(Math.abs(g.actions[c].getClip().duration-last/24)<.001);let was=null;
    for(let f=0;f<=last;f+=.5){const now=pose(c,f);if(was)now.forEach((n,k)=>{assert.ok(n[0].distanceTo(was[k][0])<(id==='cook'&&c.startsWith('throw')?1:.75),`${c} ${f} ${bones[k].name} jumps ${n[0].distanceTo(was[k][0]).toFixed(2)}`);assert.ok(n[1].angleTo(was[k][1])<1.15,`${c} ${f} ${bones[k].name} flips ${n[1].angleTo(was[k][1]).toFixed(2)}`);});was=now;}}
  for(const [a,b] of [[['hold',0],['hold',24]],[['held',0],['held',24]],[['hold_walk',0],['hold_walk',24]],[['flung',0],['flung',8]],[['hold',0],['throw_fwd',0]],[['hold',0],['throw_high',0]]]){
    const x=pose(...a),y=pose(...b);x.forEach((n,k)=>assert.ok(n[0].distanceTo(y[k][0])<.12,`${a} and ${b}: ${bones[k].name} is ${n[0].distanceTo(y[k][0]).toFixed(2)} apart`));}
  const body_=g.tripoSway.body;for(const c of ['hold','hold_walk','throw_fwd','throw_high'])for(let f=0;f<=CLIPS[c];f+=2){pose(c,f);const low=skin(body_,3).reduce((m,v)=>Math.min(m,v.y),9);assert.ok(low>-.12,`${c} ${f} goes ${low.toFixed(2)} into the deck`);}
});
test('hands on him: every fighter really holds every other one',{skip:missing},async()=>{
  const all=await cast(),near=(m,k,s)=>gap(palm(m[k]),s);
  for(const h of IDS)for(const v of IDS){if(h===v||h==='stormcaller')continue;
    const say=(what,d)=>`${h} ${what} ${v}: ${d.toFixed(2)} off`,hold=stage(all,h,v,{held:1,t:null});
    if(h==='cook'){const d=gap(at(hold.H.kick),hold.skin);assert.ok(d<.32,say('balances',d));}
    else{const d=near(hold.H,'L',hold.skin);assert.ok(d<.32,say('holds',d));if(h==='swordsman'||h==='brawler'){const r=near(hold.H,'R',hold.skin);assert.ok(r<.45,say('holds',r));}}
    if(h==='swordsman')for(const u of [.5,.7,.9]){const {H,skin:s}=stage(all,h,v,moment(h,false,u));for(const k of ['L','R']){const d=near(H,k,s);assert.ok(d<.25,say('swings',d));}}
    if(h==='brawler')for(const u of [.3,.6,.9,1]){const {H,skin:s}=stage(all,h,v,moment(h,false,u)),d=Math.min(near(H,'L',s),near(H,'R',s));assert.ok(d<.25,say('hugs',d));}
    if(h==='guardian')for(const high of [false,true]){const {H,skin:s}=stage(all,h,v,moment(h,high,1)),d=near(H,'L',s);assert.ok(d<.4,say('slams',d));}
    if(h==='gunner'){const {H,skin:s}=stage(all,h,v,moment(h,false,.7)),d=near(H,'L',s);assert.ok(d<.35,say('has by the collar',d));}
    if(h==='cook')for(const high of [false,true]){const {H,skin:s}=stage(all,h,v,moment(h,high,1)),d=gap(at(H.kick),s);assert.ok(d<.35,say('kicks',d));}
  }
});
test('the storm caller touches nobody, and a slam ends on the deck, not in it',{skip:missing},async()=>{
  const all=await cast();
  for(const v of IDS){if(v!=='stormcaller'){const {H,skin:s}=stage(all,'stormcaller',v,{held:1,t:null});for(const k of ['L','R'])assert.ok(gap(palm(H[k]),s)>.3,v);}
    for(const h of ['guardian','brawler'])if(v!==h){const low=stage(all,h,v,moment(h,false,1)).skin.reduce((m,q)=>Math.min(m,q.y),9);assert.ok(low>-.3&&low<.45,`${h} slams ${v} to ${low.toFixed(2)}`);}}
});
test('no pop from standing to held to flying: the hips go on from where they were',{skip:missing},async()=>{
  const all=await cast();
  for(const h of IDS)for(const high of [false,true]){
    const v=IDS[(IDS.indexOf(h)+(high?2:1))%6],{w,p,q}=held(h,v,{wait:0}),V=all[v],down={},mem={};V.g.down=null;V.handover=null;V.fall=null;V.flight=0;let was=null,wasStep=0,n=0,gone0=null,far=0;
    for(let i=0;i<150;i++){
      if(i===45)press(high,w,p);step(w,{});step(w,{});V.root.position.set(q.x,q.y,q.z);V.body.position.set(0,0,0);V.body.scale.set(1,1,1);
      const d=downPose(mem,q,{dt:1/60,frozen:w.hitStop>0});if(d&&V.fall){V.flight=thrownPose(mem,d,V.fall);V.fall=null;}
      const s=holdState(p),gone=q.grabbedBy===null;
      if(!gone){V.g.pose(isFlung(h,s)?'flung':'held',0);poseVictim(V,q,p,s,0);V.fall=p.throwing?throwFall(h,high):null;}
      else if(d){V.g.pose(d.clip,d.frame/24);V.body.rotation.set(d.pitch,d.yaw,0,'YXZ');}else break;
      carryOver(V,!gone,w.hitStop>0?0:1/60,{place:V.flight||.42,turn:.24,even:gone});V.root.updateMatrixWorld(true);
      const now=V.g.hips.bone.localToWorld(V.g.hips.local.clone()),st=was?now.distanceTo(was):0;
      if(gone&&n++<8)assert.ok(st<Math.max(.5,wasStep+.3),`${h} ${high?'high':'forward'}: ${v} jumps ${st.toFixed(2)} after the release`);
      if(i>2&&i<45)assert.ok(st<.36,`${h} lifts ${v} in a jump of ${st.toFixed(2)}`);
      if(gone&&!w.hitStop){gone0??={x:now.x,i};if(i===gone0.i+24)far=now.x-gone0.x;}
      assert.ok(now.y>-.1,`${h} ${high}: ${v} is ${now.y.toFixed(2)} below the deck`);was=now;wasStep=st;
    }
    assert.ok(n>8);if(!high)assert.ok(far>1.7,`${h} throws ${v}: only ${far.toFixed(2)} units in the first .4 s`);   // he must be seen to fly, not to hang in the air
  }
});
test('the new clips cost little',{skip:missing},()=>{
  for(const id of IDS){const input=fs.readFileSync(file(id,false)),json=JSON.parse(input.subarray(20,20+input.readUInt32LE(12)));
    const views=new Set(),clips=json.animations.filter(a=>a.name in CLIPS);assert.equal(clips.length,6);let size=JSON.stringify(clips).length;
    for(const a of clips)for(const s of a.samplers)for(const k of [s.input,s.output])views.add(k);for(const k of views){const a=json.accessors[k];size+=a.count*4*({SCALAR:1,VEC3:3,VEC4:4})[a.type]+230;}
    assert.ok(size<150e3,`${id} ${(size/1e3).toFixed(0)} KB`);}
});

test('a thrown man cannot be grabbed again before he has landed, one launched by a blow can',()=>{
  for(const ch of IDS)for(const high of [false,true]){
    const {w,p,q}=held(ch,'cook',{x:-6});q.hp=1e6;press(high,w,p);until(w,()=>q.grabbedBy===null);
    for(let i=0;i<300&&!q.grounded;i++){p.x=q.x-.6;p.z=q.z;p.y=Math.max(0,q.y-.5);if(i%12===0)grab(w,p);step(w,{});assert.equal(q.grabbedBy,null,`${ch} caught him in the air`);}
    assert.ok(q.grounded);
  }
  const {w,p,q}=held('swordsman','cook');jump(w,q);p.grabbedTarget=null;q.grabbedBy=null;Object.assign(p,{throwing:null,attackTime:0,attackCD:0,grabHoldTime:0});
  Object.assign(q,{x:p.x+1,z:p.z,y:.8,vy:3,knocked:.8,grounded:false,flung:false,invuln:0,thrownTime:0,hp:100});grab(w,p);until(w,()=>q.grabbedBy===p.id,.4);
});

test('a CPU thrower does not turn to a third fighter',()=>{
  const random=Math.random;Math.random=()=>.5;try{
    const w=createWorld({chars:['cook','guardian','gunner'],stage:'classic'});w.crates=[];w.pieces=[];w.intro=0;w.tick=200;const [a,p,q]=w.fighters;
    Object.assign(p,{x:0,z:3,fx:1,fz:0,aimAssist:false});Object.assign(q,{x:1.3,z:3,cpuLevel:0,cpu:{seen:{},save:false}});Object.assign(a,{x:2.2,z:1.2});
    grab(w,p);until(w,()=>q.grabbedBy===p.id,.5);p.aggro=0;p.aggroTick=w.tick;let n=0;
    for(let i=0;i<300;i++){const fx=p.fx,fz=p.fz,was=p.throwing;step(w,{x:-1,z:0});if(was&&p.throwing){n++;assert.ok(Math.abs(p.fx-fx)+Math.abs(p.fz-fz)<1e-9);}}
    assert.ok(n>20);
  }finally{Math.random=random;}
});

test('guard held through a throw is no fresh parry, and blocks again right after it',()=>{
  const {w,p}=held('brawler','cook');advance(w,.25,{guard:true});attack(w,p);assert.ok(p.throwing);
  for(let i=0;i<120;i++){step(w,{guard:true});assert.ok(p.parryWindow<.15,'the held button counts as no new press');}
  assert.ok(p.blocking);
});

test('breaking free he turns his back and hops clear, thrown he looks at the thrower',()=>{
  for(const id of IDS){
    const a=held(id);for(let i=0;i<3;i++)attack(a.w,a.q);
    assert.equal(a.q.grabbedBy,null);assert.equal(a.p.throwing,null);assert.ok(a.q.fx*a.p.fx>.9,`${id}: he hops away from the holder`);
    const b=held(id);press(false,b.w,b.p);until(b.w,()=>b.q.grabbedBy===null);assert.ok(b.q.fx*b.p.fx<-.9);
  }
});

test('a slam in front of a low deck lands on it instead of stopping at its side',()=>{
  for(const [stage,id,least] of [['snow','igloo',4.5],['snow','ice-step',2],['desert','ruin-low',4.5]])for(const ch of ['guardian','brawler']){
    const k=STAGES[stage].platforms.find(k=>k.id===id),side=id==='ruin-low',fx=side?1:0,fz=side?0:-1;   // from its left, or from the front of the stage
    const {w,p,q}=held(ch,'cook',{stage,x:side?k.x-k.w/2-2:k.x,z:side?k.z:k.z+k.d/2+2});Object.assign(p,{x:side?k.x-k.w/2-.35:k.x,z:side?k.z:k.z+k.d/2+.35,fx,fz});step(w,{});
    const along=()=>(q.x-p.x)*fx+(q.z-p.z)*fz;let was=along(),most=0;press(false,w,p);
    for(let t=0;t<2;t+=STEP){step(w,{});most=Math.max(most,Math.abs(along()-was));was=along();if(q.grabbedBy===null&&q.grounded)break;}
    assert.ok(along()>least,`${ch} at ${id}: ${along().toFixed(2)}`);assert.ok(most<.2,`${ch} at ${id} jerks ${most.toFixed(2)}`);
  }
});

test('one grab holds one man, also when two stand in reach',()=>{
  const w=createWorld({chars:['swordsman','guardian','cook'],stage:'classic'});w.training=w.online=true;w.crates=[];w.pieces=[];const [p,a,b]=w.fighters;
  Object.assign(p,{x:0,z:3,fx:1,fz:0});Object.assign(a,{x:1.2,z:2.6});Object.assign(b,{x:1.2,z:3.5});grab(w,p);until(w,()=>p.grabbedTarget!==null,.5);
  assert.equal([a,b].filter(q=>q.grabbedBy!==null).length,1);assert.equal(w.fighters[p.grabbedTarget].grabbedBy,p.id);assert.equal([a,b].filter(q=>q.hp<100).length,1);
});
