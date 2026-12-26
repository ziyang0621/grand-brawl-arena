import test from 'node:test';
import assert from 'node:assert/strict';
import {STEP,createWorld,step,attack,heavy,skill} from '../arena-core.js';
import {CHARACTERS,CHARACTER_IDS,STAGE_IDS} from '../arena-roster.js';
const advance=(w,seconds,input={})=>{for(let t=0;t<seconds;t+=STEP)step(w,input);};
const duel=(chars,options={})=>{const w=createWorld({chars,...options});w.training=true;w.crates=[];return w;};

test('roster has six distinct characters and three stages',()=>{
  assert.equal(CHARACTER_IDS.length,6);assert.equal(STAGE_IDS.length,3);
  assert.equal(new Set(CHARACTER_IDS.map(id=>CHARACTERS[id].skill)).size,6);
  assert.equal(new Set(CHARACTER_IDS.map(id=>CHARACTERS[id].name)).size,6);
  assert.equal(new Set(CHARACTER_IDS.map(id=>CHARACTERS[id].moveAttack)).size,3,'three move+J styles (dash, shield bash, rush); nobody has a ranged J');
});
test('default world keeps the original swordsman vs guardian pairing',()=>{
  const w=createWorld();assert.deepEqual(w.fighters.map(p=>p.char),['swordsman','guardian']);assert.equal(w.bestOf,1);assert.equal(w.intro,0);
});
test('brawler rush lunges forward and hits harder than a first jab',()=>{
  const w=duel(['brawler','guardian']);const [p,q]=w.fighters;Object.assign(p,{x:0,z:2,fx:1,fz:0});Object.assign(q,{x:2.4,z:2});
  attack(w,p,{x:1});assert.equal(p.attackType,'rush');assert.ok(p.vx>8);advance(w,.3,{x:1});assert.ok(100-q.hp>=13);
});
test('move+U is the same U as plain U for everybody (the guardian throws his shield either way); his shield bash is move+J',()=>{
  for(const char of ['guardian','brawler','gunner','swordsman']){
    const w=duel([char,'swordsman']);heavy(w,w.fighters[0],{x:1});assert.equal(w.fighters[0].attackType,'heavy',char);
  }
  const w=duel(['guardian','swordsman']);attack(w,w.fighters[0],{x:1});assert.equal(w.fighters[0].attackType,'shieldBash');
});
test('brawler special lands ahead of the caster, gunner barrage lands on the target',()=>{
  const w=duel(['brawler','guardian']);const [p,q]=w.fighters;Object.assign(p,{x:0,z:2,fx:1,fz:0});Object.assign(q,{x:1.6,z:2});
  skill(w,p,1);assert.ok(Math.abs(p.pendingSkill.cx-1.6)<.01);advance(w,.5);assert.ok(q.hp<=76);
  const g=duel(['gunner','guardian']);const [a,b]=g.fighters;Object.assign(a,{x:-5,z:2,fx:1,fz:0});Object.assign(b,{x:3,z:2});
  skill(g,a,1);assert.ok(Math.abs(g.fighters[0].pendingSkill.cx-3)<.01);advance(g,.6);assert.ok(b.hp<100);
});
test('barrage can be dodged by leaving the marked target circle',()=>{
  const g=duel(['gunner','guardian']);const [a,b]=g.fighters;Object.assign(a,{x:-5,z:2,fx:1,fz:0});Object.assign(b,{x:3,z:2});
  skill(g,a,1);b.x=8;advance(g,.6);assert.equal(b.hp,100);
});
test('best-of-three: K.O. awards a round, freezes, then restarts with an intro',()=>{
  const w=createWorld({bestOf:3,roundTime:99});w.crates=[];const [p,q]=w.fighters;q.hp=1;Object.assign(p,{x:0,z:2,fx:1});Object.assign(q,{x:1.5,z:2,stun:.5});   // stunned: the CPU may otherwise parry even this first strike
  attack(w,p);advance(w,.3);assert.equal(w.ended,false);assert.deepEqual(w.wins,[1,0]);assert.ok(w.roundOver>0);
  assert.ok(w.events.some(e=>e.type==='ko'&&e.winner===0));
  advance(w,3);assert.equal(w.roundNo,2);assert.equal(w.fighters[1].hp,100);assert.ok(w.intro>0);assert.equal(w.time,99);
  const beforeIntro=w.fighters[0].attackTime;attack(w,w.fighters[0]);assert.equal(w.fighters[0].attackTime,beforeIntro);
  advance(w,2);assert.equal(w.intro,0);assert.ok(w.events.some(e=>e.type==='fight'));
  // The CPU now fights back in round two, so shield the player from it, and keep it from guarding or hopping away, for the instant of this scripted strike.
  w.fighters[1].hp=1;Object.assign(w.fighters[0],{x:0,z:2,fx:1,invuln:1,stun:0,knocked:0,attackCD:0});Object.assign(w.fighters[1],{x:1.5,y:0,vy:0,z:2,vx:0,vz:0,grounded:true,attackTime:0,blocking:false,invuln:0,dodgeTime:0,stun:.5});attack(w,w.fighters[0]);advance(w,.3);
  assert.deepEqual(w.wins,[2,0]);assert.equal(w.ended,false);advance(w,2.6);assert.equal(w.ended,true);assert.equal(w.winner,0);
});
test('time-up awards the round to the healthier fighter',()=>{
  const w=createWorld({bestOf:3,roundTime:1});w.crates=[];w.fighters[0].hp=60;w.fighters[1].hp=70;w.nextCannonTick=1e9;w.nextWaveTick=1e9;
  advance(w,1.1);assert.deepEqual(w.wins,[0,1]);assert.ok(w.events.some(e=>e.type==='ko'&&e.timeUp));
});

test('flame kick burns and knocks back whoever stands in front of the cook',()=>{
  const w=duel(['cook','guardian']);const [p,q]=w.fighters;
  Object.assign(p,{x:0,z:3,fx:1,fz:0,energy:3});Object.assign(q,{x:1.8,z:3});
  skill(w,p,1);advance(w,.8);
  assert.ok(q.hp<100);assert.ok(q.burnTime>0||w.events.some(e=>e.type==='hit'&&e.id===q.id));
  assert.ok(w.events.some(e=>e.type==='skillCharge'&&e.kind==='flameKick'));
});
test('thunder strikes the targeted area and slows opponents that are not guarding',()=>{
  const w=duel(['stormcaller','swordsman']);const [p,q]=w.fighters;
  Object.assign(p,{x:0,z:3,fx:1,fz:0,energy:3});Object.assign(q,{x:5,z:3});
  skill(w,p,1);advance(w,.9);
  assert.ok(q.hp<100);assert.ok(q.slowTime>0);
  const g=duel(['stormcaller','swordsman']);Object.assign(g.fighters[0],{x:0,z:3,fx:1,fz:0,energy:3});Object.assign(g.fighters[1],{x:5,z:3});
  skill(g,g.fighters[0],1);advance(g,.6,{});g.fighters[1].blocking=false;
});
test('every pairing of the six fighters finishes a match without invalid state',()=>{
  for(const a of CHARACTER_IDS)for(const b of CHARACTER_IDS){
    const w=createWorld({chars:[a,b],stage:'port'});w.autoplay=true;let t=0;while(!w.ended&&t<150){step(w);t+=STEP;}
    assert.ok(w.ended,`${a} vs ${b}`);for(const p of w.fighters)assert.ok(Number.isFinite(p.hp+p.x+p.z),`${a} vs ${b}`);
  }
});

// Face rig: runs in Node with a stub DOM-free three.js scene.
import {buildFighter} from '../arena-models.js';
import * as THREE from '../vendor/three.module.js';
test('roster stature survives animated squash and keeps costume and equipment in one space',()=>{
  globalThis.document??={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true}),width:0,height:0,style:{}})};
  const models=Object.fromEntries(CHARACTER_IDS.map(id=>[id,buildFighter(id,0,null)]));
  assert.ok(models.brawler.silhouette.scale.x>models.cook.silhouette.scale.x*1.25);
  assert.ok(models.cook.silhouette.scale.y>models.gunner.silhouette.scale.y*1.12);
  for(const m of Object.values(models)){
    const original=m.silhouette.scale.clone();m.body.scale.set(1.03,.96,1.03);m.syncSurface();m.root.updateMatrixWorld(true);
    assert.ok(m.silhouette.scale.equals(original),'animation does not overwrite authored stature');
    assert.deepEqual(m.root.scale.toArray(),[1,1,1],'gameplay root stays unchanged');
    for(const part of [m.head,m.weapon,...m.arms,...m.legs]){
      let ancestor=part;while(ancestor&&ancestor!==m.silhouette)ancestor=ancestor.parent;
      assert.equal(ancestor,m.silhouette,'head, held gear and bones share the same proportions');
    }
    m.root.traverse(o=>{if(o.isSkinnedMesh){o.skeleton.update();const vertex=new THREE.Vector3().fromBufferAttribute(o.geometry.attributes.position,0);o.applyBoneTransform(0,vertex);assert.ok(vertex.toArray().every(Number.isFinite));}});
    assert.ok(m.tag.position.y>=3.85*original.y-.0001,'player label clears the scaled head');
  }
});
test('guardian shoulder caps follow the arms and clear the sleeve crowns',()=>{
  globalThis.document??={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true}),width:0,height:0,style:{}})};
  const m=buildFighter('guardian',0,null);
  for(const arm of m.arms){
    const pad=arm.children.find(o=>o.userData.epaulette);assert.ok(pad,'shoulder armor follows its joint');
    const shell=new THREE.Mesh(pad.geometry,new THREE.MeshBasicMaterial()),sleeve=new THREE.Mesh(arm.costumeSurface.surface.geometry,new THREE.MeshBasicMaterial());
    shell.updateMatrixWorld();sleeve.updateMatrixWorld();
    for(const [x,z] of [[.10,0],[-.10,0],[0,.10],[0,-.10]]){
      const ray=new THREE.Raycaster(new THREE.Vector3(x,1,z),new THREE.Vector3(0,-1,0));
      const a=ray.intersectObject(shell)[0],b=ray.intersectObject(sleeve)[0];assert.ok(a&&b);
      assert.ok(a.point.y>b.point.y+.01,'gold crown remains above blue sleeve');
    }
    shell.material.dispose();sleeve.material.dispose();
  }
});
test('every character has a face whose mouth is visible on the first frame',()=>{
  globalThis.document??={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true}),width:0,height:0,style:{}})};
  for(const id of CHARACTER_IDS){
    const m=buildFighter(id,0,null);
    const visible=Object.entries(m.face.mouths).filter(([,g])=>g.visible).map(([k])=>k);
    assert.equal(visible.length,1,`${id}: ${visible}`);
    assert.equal(m.face.eyes.length,2);
  }
});
test('expressions swap eyes and mouths and never show two mouths at once',()=>{
  globalThis.document??={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true}),width:0,height:0,style:{}})};
  const m=buildFighter('swordsman',0,null);
  for(const [eyes,mouth] of [['happy','open'],['hurt','shout'],['ko','tongue'],['daze','o'],['wide','grit'],['open','frown']]){
    for(let i=0;i<20;i++)m.face.update({lid:0,tilt:.5,raise:0,gx:0,gy:0,eyes,mouth},1/60);
    assert.equal(Object.values(m.face.mouths).filter(g=>g.visible).length,1);
    assert.equal(m.face.mouths[mouth].visible,true,mouth);
    const e=m.face.eyes[0];
    assert.equal(e.happy.visible,eyes==='happy');assert.equal(e.hurt.visible,eyes==='hurt');assert.equal(e.ko.visible,eyes==='ko');assert.equal(e.daze.visible,eyes==='daze');
    assert.equal(e.white.visible,eyes==='open'||eyes==='wide'||eyes==='daze');
  }
});

import {updateGuard} from '../arena-guards.js';
test('each character has its own guard that only shows while blocking and flashes on a hit',()=>{
  globalThis.document??={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true}),width:0,height:0,style:{}})};
  const looks=new Set();
  for(const id of CHARACTER_IDS){
    const m=buildFighter(id,0,null),g=m.guard;
    assert.equal(g.root.visible,false,`${id} hidden by default`);
    for(let i=0;i<30;i++)updateGuard(g,true,i/60,1/60);
    assert.equal(g.root.visible,true);assert.ok(g.on>.9);
    updateGuard(g,true,1,1/60,true);assert.ok(g.flash>.9,'flash on hit');
    for(let i=0;i<120;i++)updateGuard(g,false,2+i/60,1/60);
    assert.equal(g.root.visible,false,`${id} hidden after release`);
    let meshes=0;g.root.traverse(o=>{if(o.isMesh)meshes++;});looks.add(g.pose+':'+Object.keys(g.parts).sort().join());
    assert.ok(meshes>=8,`${id} guard has real geometry (${meshes})`);
    g.root.traverse(o=>{if(o.isMesh&&o.material.transparent&&o.material.opacity<.5&&o.material.opacity>0&&!o.userData.ink)assert.fail(`${id} guard has a glass-like part`);});
  }
  assert.equal(looks.size,CHARACTER_IDS.length,'no two guards share a build');
});

import {lockGeometry,headGeometry} from '../arena-face.js';
test('hair locks taper to a point and heads narrow toward the chin',()=>{
  const g=lockGeometry([[0,0,0],[0,.3,-.1],[0,.6,-.3]],.12,0),p=g.attributes.position;
  const ring=i=>{let m=0;for(let j=0;j<9;j++){const k=i*9+j;m=Math.max(m,Math.hypot(p.getX(k)-p.getX(i*9),p.getZ(k)-p.getZ(i*9)));}return m;};
  assert.ok(ring(18)<ring(3)*.3,'tip is much thinner than the root');
  const h=headGeometry(.45),q=h.attributes.position;let chin=0,cheek=0;
  for(let i=0;i<q.count;i++){const y=q.getY(i),x=Math.abs(q.getX(i));if(y<-.4)chin=Math.max(chin,x);if(Math.abs(y)<.05)cheek=Math.max(cheek,x);}
  assert.ok(chin<cheek*.6,'pointed chin');
});
import {readFileSync} from 'node:fs';
test('each character has its own eye, brow and nose style',()=>{
  const src=readFileSync(new URL('../arena-models.js',import.meta.url),'utf8');
  const calls=[...src.matchAll(/makeHead\(hd,c,\{([^}]*)\}\)/g)].map(m=>m[1]);
  assert.equal(calls.length,6);
  const pick=(k)=>calls.map(c=>(c.match(new RegExp(k+":'(\\w+)'"))||[])[1]);
  assert.equal(new Set(pick('eyeStyle')).size,6,'six eye styles');
  assert.ok(new Set(pick('browStyle')).size>=5,'brows differ');
  assert.ok(new Set(pick('noseStyle')).size>=5,'noses differ');
});

test('move+J is a close-range lunge for every character, including the gunner and the storm caller',()=>{
  for(const id of CHARACTER_IDS){
    const w=duel([id,'guardian']);const [p,q]=w.fighters;Object.assign(p,{x:0,z:2,fx:1,fz:0});Object.assign(q,{x:8,z:2});
    attack(w,p,{x:1});assert.notEqual(p.attackType,'shot',id);advance(w,.5);assert.equal(w.shots.length,0,id+' fires nothing');
  }
});

import {formatBounty,fighterLine} from '../arena-roster.js';
import {ceremonyPose,tripoExpression} from '../arena-tripo.js';
test('every character has a distinct wanted-poster epithet, bounty and deterministic intro/win lines',()=>{
  assert.equal(new Set(CHARACTER_IDS.map(id=>CHARACTERS[id].epithet)).size,6);
  assert.equal(new Set(CHARACTER_IDS.map(id=>CHARACTERS[id].bounty)).size,6);
  assert.equal(formatBounty(180000000),'180,000,000 G');
  for(const id of CHARACTER_IDS){
    const c=CHARACTERS[id];
    assert.ok(c.bounty>=1e8&&c.epithet.length>=2,id);
    assert.ok(Array.isArray(c.introLines)&&c.introLines.length>=2,id+' introLines');
    assert.ok(Array.isArray(c.winLines)&&c.winLines.length>=2,id+' winLines');
    assert.notEqual(fighterLine(id,'intro',0),fighterLine(id,'intro',1),id+' mirror-match intro lines differ');
    assert.notEqual(fighterLine(id,'win',0),fighterLine(id,'win',1),id+' win lines cycle deterministically');
    for(const line of [...c.introLines,...c.winLines,c.epithet,formatBounty(c.bounty)]){
      assert.ok(!/贝利|BERRY|MARINE|฿/i.test(line),`${id} stays original: ${line}`);
    }
  }
});
test('intro and victory ceremony poses use valid clips and settle cleanly for Tripo and Blender rigs',()=>{
  const tripoClips=new Set(['idle','attack_a','attack_b','heavy','shoot','skill','guard','carry','ult']);
  const blenderClips=new Set(['idle','attack_a','attack_b','heavy','shoot','skill','guard','carry']);
  for(const id of CHARACTER_IDS){
    for(const u of [0,.25,.5,.75,1]){
      const tp=ceremonyPose(id,'intro',u,{tripo:true,hasUlt:true});
      const bp=ceremonyPose(id,'intro',u,{tripo:false,hasUlt:false});
      assert.ok(tripoClips.has(tp.clip)&&Number.isFinite(tp.frame)&&tp.frame>=0,`${id} tripo intro @${u}`);
      assert.ok(blenderClips.has(bp.clip)&&Number.isFinite(bp.frame)&&bp.frame>=0,`${id} blender intro @${u}`);
    }
    assert.equal(ceremonyPose(id,'intro',1,{tripo:true,hasUlt:true}).clip,'idle',`${id} settles to idle before FIGHT`);
    for(const t of [0,.3,.8,1.6]){
      const tw=ceremonyPose(id,'win',t,{tripo:true,hasUlt:true});
      const bw=ceremonyPose(id,'win',t,{tripo:false,hasUlt:false});
      assert.ok((tripoClips.has(tw.clip)||id==='stormcaller'&&tw.clip==='ult_call')&&Number.isFinite(tw.frame)&&tw.frame>=0,`${id} tripo win @${t}`);
      assert.ok(blenderClips.has(bw.clip)&&Number.isFinite(bw.frame)&&bw.frame>=0,`${id} blender win @${t}`);
    }
  }
  assert.equal(tripoExpression({intro:true}).mouth,'grin');
  assert.equal(tripoExpression({won:true}).mark,'star');
});
