import {equip} from './arena-arms.js';
import {preparePortrait,inkPortrait} from './arena-portrait.js';
import * as THREE from './vendor/three.module.js';
// Shared by the game and the isolated motion viewer. The scan faces +X;
// gameplay and the other characters face +Z. Keep this calibration in one place.
export const TRIPO_SCALE=3.7;
export const TRIPO_STRIDE={walk:2*.18*TRIPO_SCALE/.6,run:.48*TRIPO_SCALE/.34,carry_walk:2*.18*TRIPO_SCALE/.6};
// The projectile spawns the instant the throw button is pressed (see throw/propThrow in arena-core.js),
// but the throw clip releases at frame 8 of 18. Playing the clip from a few frames in puts the visible
// release a few hundredths of a second after the press, so hand and projectile leave together.
export const TOSS_DURATION=.32,TOSS_RELEASE_FRAME=8,TOSS_FIRST_FRAME=6,TOSS_LAST_FRAME=18;
export function tossFrame(timeLeft){const k=Math.min(1,Math.max(0,1-timeLeft/TOSS_DURATION));return TOSS_FIRST_FRAME+k*(TOSS_LAST_FRAME-TOSS_FIRST_FRAME);}
// A crate/barrel carried overhead rests on the head. Heights are in the rig's armature space (z, metres of
// the source scan) and are turned into game units with the model's own root scale.
export const TRIPO_CARRY_BOTTOM=.44,TRIPO_MESH_OFFSET=.499;
export function tripoCarryHeight(rootScale,bottom=TRIPO_CARRY_BOTTOM){return (bottom+TRIPO_MESH_OFFSET)*rootScale;}
// Every Tripo character: its model, game scale, where its hips sit in the rig (so they land on the gameplay origin),
// its stride (from tools/blender/animate_tripo_char.py: amplitude = .18 x leg scale; the run's differs per style, see GAITS in tripo_gait.py) and the rig-space height
// at which a carried load rests. The scan faces +X; the root turns it to game +Z.
const LEG=(r,reach,duty)=>({walk:{amp:.18*r,duty:.6},run:{amp:reach/2*r,duty}});   // reach, duty: how far a boot travels on the deck in a run, and for what share of the cycle
// scale: the root scale that makes the 1-unit-tall scan the character's game height (the pirate, 3.7, stands ~3.1 tall);
// hipX: where the hips sit in the rig along the forward axis (the root is shifted so they land on the gameplay origin).
// walk/run amplitudes come from tools/blender/animate_tripo_char.py (models/tripo-<id>-animated.json).
export const TRIPO_CHARS={
  swordsman:{url:'models/tripo-pirate.glb',scale:3.7,hipX:-.19,...LEG(1,.48,.34),carryBottom:.44,look:{head:'Head_2',neck:'Head_1',neckShare:.45},sway:{hair:.45,cloth:.8}},
  brawler:{url:'models/tripo-brawler-animated.glb',scale:3.4,hipX:.026,...LEG(.5545,.42,.27),carryBottom:.3,look:{head:'bone_5',neck:'bone_4',neckShare:.45},sway:{hair:.9,cloth:.7,hairMax:.05}},
  guardian:{url:'models/tripo-guardian-animated.glb',scale:3.7,hipX:-.007,...LEG(1.0334,.43,.36),carryBottom:.52,look:{head:'Head_1',neck:'Head_0',neckShare:.45},sway:{hair:.8,cloth:1.2}},
  gunner:{url:'models/tripo-gunner-animated.glb',scale:3.5,hipX:.061,...LEG(.8436,.48,.34),carryBottom:.4,look:{head:'Head_3',neck:'Head_2',neckShare:.45},sway:{hair:.7,cloth:.8}},
  cook:{url:'models/tripo-cook-animated.glb',scale:3.8,hipX:.014,...LEG(1.0986,.49,.32),carryBottom:.58,look:{head:'Head_0',neck:'Spine_1',neckShare:.2},sway:{hair:.6,cloth:.9}},
  stormcaller:{url:'models/tripo-stormcaller-animated.glb',scale:3.7,hipX:.033,...LEG(.985,.43,.32),carryBottom:.45,look:{head:'Head_1',neck:'Head_0',neckShare:.45},sway:{hair:1.2,cloth:.9,hairMax:.045}},
};
export function tripoStride(cfg){
  const w=2*cfg.walk.amp*cfg.scale/cfg.walk.duty,unit=cfg.walk.amp/.18*cfg.scale,hops=cfg===TRIPO_CHARS.cook;   // guard_*: REACH, SIDE and HOP of tools/blender/tripo_guard.py
  return {walk:w,carry_walk:w,guard_walk:hops?2*.036*unit/.5:2*.075*unit/.6,guard_side:hops?2*.036*unit/.5:2*.07*unit/.6,guardDuty:hops?.5:.6,run:2*cfg.run.amp*cfg.scale/cfg.run.duty};
}

// Idle art direction, in upright actor coordinates. Rotate a chain in the
// first frame's parent basis; apply the same offset to every quaternion key
// so the breathing loop and the mixer's attack transitions stay continuous.
const stance={
  brawler:[['tripo0_Right_Limb_2',-39,18,0],['tripo0_Left_Limb_2',-22,-19,0]],
  stormcaller:[['bone_37',66,-16,-5],['bone_39',22,0,0],['bone_16',0,14,0]],
  cook:[['tripo0_Right_Limb_0',0,0,-11],['tripo1_Left_Limb_0',0,0,10]],
  guardian:[['bone_32',-17,-8,0]],
  gunner:[['tripo0_Right_Limb_1',-18,10,0]]
};
function readyPose(g,id){
  const offsets=stance[id],old=g.actions.idle;
  if(!offsets||!old)return;
  const clip=old.getClip().clone(),deg=THREE.MathUtils.DEG2RAD;
  old.play();g.mixer.update(0);g.root.updateMatrixWorld(true);
  for(const [bone,x,y,z] of offsets){
    const track=clip.tracks.find(t=>t.name===bone+'.quaternion');
    if(!track||!g.bones[bone])continue;
    const q=g.bones[bone].parent.getWorldQuaternion(new THREE.Quaternion());
    const delta=new THREE.Quaternion().setFromEuler(new THREE.Euler(x*deg,y*deg,z*deg));
    delta.premultiply(q.clone().invert()).multiply(q);
    const key=new THREE.Quaternion();
    for(let i=0;i<track.values.length;i+=4)key.fromArray(track.values,i).premultiply(delta).normalize().toArray(track.values,i);
  }
  old.stop();g.mixer.uncacheAction(old.getClip());g.actions.idle=g.mixer.clipAction(clip);
}
export function configureTripo(g,cfg=TRIPO_CHARS.swordsman){
  g.root.scale.setScalar(cfg.scale);
  g.root.rotation.y=-Math.PI/2;
  // Center the scan's hips over the gameplay origin (pirate: source X=-.19).
  g.root.position.z=-cfg.hipX*cfg.scale;
  g.tripo=true;g.tripoCfg=cfg;g.stride=tripoStride(cfg);
  attachSway(g,cfg);
  equip(g,cfg);
  readyPose(g,Object.keys(TRIPO_CHARS).find(k=>TRIPO_CHARS[k].url===cfg.url));
  g.tripoSwordMaterials=[];g.tripoAuraMaterials=[];
  // The power-up glows on whatever this character holds (cutlass blade, pistol barrel, staff). A bare-handed fighter
  // (brawler, cook) glows all over, softly, instead.
  let armed=false;
  for(const name of ['TripoCutlass','TripoPistol','TripoStaff'])g.root.getObjectByName(name)?.traverse(o=>{
    if(!o.isMesh||o.userData.ink)return;
    o.material=o.material.clone();armed=true;
    const mat=o.material;
    if(/^Tripo(Steel|Gunmetal|Gold)$/.test(mat.name)){
      mat.metalness=.22;mat.roughness=.32;
    }

    if(/^Tripo(Steel|Gunmetal)$/.test(mat.name)||name==='TripoStaff')g.tripoSwordMaterials.push(mat);
  });
  if(!armed)g.root.traverse(o=>{
    if(!o.isMesh||o.userData.ink||/^Tripo/.test(o.name)||!o.material?.emissive)return;
    // The body already has its own material. Cloning again drops onBeforeCompile.
    if(o!==g.tripoSway?.body)o.material=o.material.clone();
    g.tripoAuraMaterials.push(o.material);
  });
  // Where the comic symbols (anger, sweat, star) float: just above this model's head.
  g.markY=Math.max(3.45,cfg.scale*.97);
}

// Pure: which decals show for a fighter state. Eyes, brows and mouth are chosen independently.
export function tripoExpression(s){
  const e={eyes:null,brows:null,mouth:null,tear:false,blush:s.flush,mark:null};   // mark: big comic symbol beside the head, readable at the default camera distance
  if(s.dead){e.eyes='closed';e.brows='sad';e.mouth='frown';}
  else if(s.hurt){e.eyes='hurt';e.mouth='shout';e.mark='sweat';}
  else if(s.striking){e.brows='angry';e.mouth=s.attackTime>0?'shout':'grit';if(s.skill)e.mark='anger';}
  else if(s.guarding){e.brows='angry';e.mouth='grit';}
  else if(s.straining){e.brows='angry';e.mouth='grit';e.mark='sweat';}
  else if(s.won){e.eyes='closed';e.mouth='grin';e.mark='star';}
  else if(s.intro){e.mouth='grin';}
  else if(s.lowHp){e.brows='sad';e.mouth='frown';e.tear=true;e.mark='sweat';}
  if(!e.eyes&&s.blink)e.eyes='closed';
  return e;
}

// Pure: pre-fight intro flourish (`u` in 0..1 across the arena intro window) and post-K.O. victory celebration (`t` in seconds).
// Returns {clip, frame} on a 24-fps timeline using only clips already baked on the character.
export function ceremonyPose(charId,kind,t,{tripo=true,hasUlt=true}={}){
  const clamp01=x=>Math.max(0,Math.min(1,x));
  if(kind==='intro'){
    const u=clamp01(t);
    if(charId==='guardian'){
      const f=u<.42?u/.42*10:u<.72?10:u<.95?(1-(u-.72)/.23)*10:0;
      return u<.95?{clip:'guard',frame:f}:{clip:'idle',frame:0};
    }
    if(charId==='brawler'){
      if(u<.42)return {clip:'attack_a',frame:u/.42*15};
      if(u<.84)return {clip:'attack_b',frame:4+(u-.42)/.42*18};
      return {clip:'idle',frame:0};
    }
    if(charId==='gunner')return u<.82?{clip:'shoot',frame:u/.82*22}:{clip:'idle',frame:0};
    if(charId==='cook')return u<.82?{clip:'attack_a',frame:u/.82*22}:{clip:'idle',frame:0};
    if(charId==='stormcaller'&&tripo){
      const f=u<.42?u/.42*8:u<.72?8:u<.95?(1-(u-.72)/.23)*8:0;
      return u<.95?{clip:'skill',frame:f}:{clip:'idle',frame:0};
    }
    return u<.8?{clip:'attack_a',frame:u/.8*22}:{clip:'idle',frame:0};
  }
  // Victory celebration (`t` >= 0 seconds)
  const s=Math.max(0,t);
  if(charId==='guardian'&&hasUlt)return {clip:'ult',frame:s<.5?110+s/.5*18:128+1.4*Math.sin((s-.5)*3.2)};
  if(charId==='guardian')return {clip:'guard',frame:Math.min(1,s/.35)*10};
  if(charId==='brawler')return {clip:'carry',frame:s<.35?s/.35*10:9.6+2*Math.sin((s-.35)*6.5)};
  if(charId==='gunner'&&hasUlt)return {clip:'ult',frame:s<1.3?84+s/1.3*16:100+3*(1-Math.cos((s-1.3)*1.6))};   // blows the smoke off the muzzle, then the pistol goes on the shoulder
  if(charId==='gunner')return {clip:'shoot',frame:s<.35?s/.35*9:9};
  if(charId==='cook')return s<.55?{clip:'attack_b',frame:s/.55*22}:{clip:'idle',frame:((s-.55)*24)%96};
  if(charId==='stormcaller'&&hasUlt)return {clip:'ult_call',frame:s<1.2?20+s/1.2*26:46+4*(1-Math.cos((s-1.2)*1.5))};   // she twirls the staff and shoulders it, as at the end of her film
  if(charId==='stormcaller')return {clip:'skill',frame:Math.min(1,s/.35)*8};
  // Red Sail (`swordsman`): brisk victory slash into blade-high triumph pose
  if(s<.42)return {clip:'attack_b',frame:4+s/.42*18};
  return tripo?{clip:'skill',frame:Math.min(1,(s-.42)/.28)*8+.5*Math.sin(s*3.6)}:{clip:'carry',frame:Math.min(1,(s-.42)/.3)*10};
}

// Phones and tablets (or ?lite=1) load the lite builds: the same models with halved textures. ?lite=0 forces the full ones.
export const TRIPO_LITE=(()=>{try{const q=new URLSearchParams(location.search).get('lite');if(q!==null)return q!=='0';return (navigator.maxTouchPoints||0)>0&&matchMedia('(pointer:coarse)').matches;}catch{return false;}})();
export const tripoUrl=cfg=>TRIPO_LITE?cfg.url.replace(/(-animated)?\.glb$/,'-animated-lite.glb'):cfg.url;


// ---- Secondary motion and the head look-at (render only; nothing here touches the simulation) ----
// Hair and loose cloth are moved in the vertex shader: the body mesh carries two weights per vertex (`_hair`, `_cloth`, painted by tools/blender/tripo_sway.py) and
// a spring-damper 'follower' point trails each anchor (the head bone for hair, the root bone for cloth). Every vertex is pushed by (follower - anchor) x weight,
// so hair streams behind a running fighter and swings on after a stop, a hit or a turn. The outline shell is patched the same way so the ink line follows.
// `hairMax` in TRIPO_CHARS caps the swing for a head whose strands tear open (black gaps of the ink shell) when they are pushed further.
const FOLLOW={hair:{k:150,c:14,max:.16,drag:.008},cloth:{k:90,c:10,max:.26,drag:.022}};
function patchSway(material,uniforms,previous,portrait){
  material.onBeforeCompile=(shader,renderer)=>{
    previous?.(shader,renderer);
    shader.uniforms.uSwayHair=uniforms.hair;shader.uniforms.uSwayCloth=uniforms.cloth;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float _hair;\nattribute float _cloth;\nuniform vec3 uSwayHair;\nuniform vec3 uSwayCloth;\nvarying vec3 vRest;')
      .replace('#include <skinning_vertex>','#include <skinning_vertex>\n vRest = position;\n transformed += uSwayHair * (_hair * _hair) + uSwayCloth * (_cloth * _cloth);   // squared: strands stay rooted at the scalp and swing most at the tips');
    if(material.isMeshStandardMaterial){
      shader.vertexShader='varying float vHairWeight;\n'+shader.vertexShader.replace('vRest = position;', 'vRest = position; vHairWeight = _hair;');
      shader.fragmentShader='varying float vHairWeight;\n'+shader.fragmentShader;
      if(portrait)inkPortrait(shader,portrait,uniforms);
    }
  };
  material.customProgramCacheKey=()=>portrait?'painted-roster':'tripo-cel';
}
const boneByName=(g,name)=>name?Object.values(g.bones).find(b=>b.name.endsWith(name)):null;
export function attachSway(g,cfg){
  let body=null;g.root.traverse(o=>{if(o.isSkinnedMesh&&!o.userData.ink&&o.geometry.attributes._hair&&(!body||o.geometry.attributes.position.count>body.geometry.attributes.position.count))body=o;});
  g.tripoLook={spine:boneByName(g,'Spine_0'),head:boneByName(g,cfg.look?.head),neck:boneByName(g,cfg.look?.neck),neckShare:cfg.look?.neckShare??.45,w:0,yaw:0,pitch:0};
  if(!body){g.tripoSway=null;return;}
  const uniforms={hair:{value:new THREE.Vector3()},cloth:{value:new THREE.Vector3()},hit:{value:0},guard:{value:0}};
  // Legacy decal meshes are kept in the source files for Blender inspection.
  g.root.traverse(o=>{if(/^Tripo(Eyes|Blush|Brow|Mouth|Tear)/.test(o.name))o.visible=false;});
  const shell=body.parent.children.find(o=>o.userData.ink&&o.geometry===body.geometry);
  const id=Object.keys(TRIPO_CHARS).find(k=>TRIPO_CHARS[k].url===cfg.url);
  const portrait=preparePortrait(g,body,shell,id);
  body.material=body.material.clone();patchSway(body.material,uniforms,null,portrait);
  if(shell){const old=shell.material,m=new THREE.MeshBasicMaterial({color:old.color.clone(),side:THREE.BackSide}),oldKey=old.customProgramCacheKey?.();   // the shared outline material cannot carry per-fighter uniforms, so this fighter gets its own
    patchSway(m,uniforms,shader=>{
      old.onBeforeCompile(shader);
      shader.vertexShader='attribute float faceSkin;\n'+shader.vertexShader.replace(/normalize\(objectNormal\) \*/, 'normalize(objectNormal) * (1.0-1.35*faceSkin) *');
    });
    m.customProgramCacheKey=()=>'ink-face'+(oldKey||'');shell.material=m;}
  g.tripoSway={body,eyeX:0,eyeY:0,uniforms,anchors:{hair:g.tripoLook.head,cloth:boneByName(g,'Root')},amp:{hair:cfg.sway?.hair??1,cloth:cfg.sway?.cloth??1},max:{hair:cfg.sway?.hairMax??FOLLOW.hair.max,cloth:FOLLOW.cloth.max},
    f:{hair:{p:new THREE.Vector3(),v:new THREE.Vector3(),on:false},cloth:{p:new THREE.Vector3(),v:new THREE.Vector3(),on:false}},tmp:new THREE.Vector3(),m3:new THREE.Matrix3(),inv:new THREE.Matrix4()};
}
export function updateSway(g,dt,time){
  const s=g.tripoSway;if(!s)return;
  dt=Math.min(dt,1/30);if(dt<=0)return;
  s.body.updateWorldMatrix(true,false);s.inv.copy(s.body.matrixWorld).invert();s.m3.setFromMatrix4(s.inv);
  for(const kind of ['hair','cloth']){
    const a=s.anchors[kind],f=s.f[kind],P=FOLLOW[kind];if(!a)continue;
    a.getWorldPosition(s.tmp);
    f.a??=new THREE.Vector3();f.av??=new THREE.Vector3();
    if(!f.on||f.p.distanceToSquared(s.tmp)>9){f.p.copy(s.tmp);f.a.copy(s.tmp);f.v.set(0,0,0);f.av.set(0,0,0);f.on=true;}   // first frame, a respawn or a teleport
    // The follower is damped against the anchor's own (smoothed) velocity, so steady running does not drag the hair behind the head as one lump:
    // only starts, stops, jumps and hits make it swing. A small share of the speed is added back below as a gentle trailing lean.
    const ka=1-Math.exp(-dt*14);f.av.x+=((s.tmp.x-f.a.x)/dt-f.av.x)*ka;f.av.y+=((s.tmp.y-f.a.y)/dt-f.av.y)*ka;f.av.z+=((s.tmp.z-f.a.z)/dt-f.av.z)*ka;f.a.copy(s.tmp);
    for(let t=0;t<dt;t+=1/120){const h=Math.min(1/120,dt-t);
      f.v.x+=(P.k*(s.tmp.x-f.p.x)-P.c*(f.v.x-f.av.x))*h;f.v.y+=(P.k*(s.tmp.y-f.p.y)-P.c*(f.v.y-f.av.y))*h;f.v.z+=(P.k*(s.tmp.z-f.p.z)-P.c*(f.v.z-f.av.z))*h;
      f.p.addScaledVector(f.v,h);}
    // the offset the vertices get (world units): the follower's lag, a slight lean against the motion, a little idle drift, capped
    const o=s.uniforms[kind].value;o.copy(f.p).sub(s.tmp).addScaledVector(f.av,-P.drag).multiplyScalar(s.amp[kind]);
    o.x+=Math.sin(time*2.1+(kind==='hair'?0:1.7))*.012*s.amp[kind];o.z+=Math.cos(time*1.7)*.012*s.amp[kind];
    if(o.length()>s.max[kind])o.setLength(s.max[kind]);
    o.applyMatrix3(s.m3);
  }
}
const UP=new THREE.Vector3(0,1,0),_q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_v=new THREE.Vector3(),_f=new THREE.Vector3(),_r=new THREE.Vector3();
// Turn the head (and a share of the neck) towards a world point. `facing` is the fighter's yaw; `weight` 0..1 eases the whole effect in and out.
// Undo last frame's turn. Clips leave bones they do not animate (often the neck and head) alone, so without this the turn piles up frame after
// frame and the head spins like a fan. Call before the mixer updates.
export function releaseLook(g){
  const L=g.tripoLook;if(!L?.saved)return;
  for(const [bone,q] of L.saved)bone.quaternion.copy(q);
  L.saved.length=0;
}
// World-axis chest pitch after the mixer, restored by releaseLook before
// the next frame. The hips and IK feet stay planted on the deck.
export function windedPose(g,yaw,breath){
  const L=g.tripoLook,bone=L?.spine;
  if(!bone?.parent)return;
  L.saved??=[];L.saved.push([bone,bone.quaternion.clone()]);
  _r.set(Math.cos(yaw),0,-Math.sin(yaw));
  _q.setFromAxisAngle(_r,.11+.13*breath);
  bone.parent.getWorldQuaternion(_q2);
  _q.multiply(_q2).premultiply(_q2.invert());
  bone.quaternion.premultiply(_q);
  bone.updateWorldMatrix(true,true);
}
export function lookAt(g,dt,target,facing,weight){
  const L=g.tripoLook;if(!L?.head)return;
  L.saved??=[];L.saved.length=0;
  L.w+=(weight-L.w)*(1-Math.exp(-dt*7));
  if(L.w<.01||!target){if(g.tripoSway){g.tripoSway.eyeX*=.8;g.tripoSway.eyeY*=.8;}return;}
  L.head.getWorldPosition(_v);
  const dx=target.x-_v.x,dz=target.z-_v.z,dy=target.y-_v.y,flat=Math.hypot(dx,dz)||1;
  let yaw=Math.atan2(dx,dz)-facing;yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));
  const yawFull=yaw,pitchFull=Math.atan2(dy,flat);
  yaw=Math.max(-.85,Math.min(.85,yaw));const pitch=Math.max(-.3,Math.min(.3,pitchFull));
  const k=1-Math.exp(-dt*9);L.yaw+=(yaw-L.yaw)*k;L.pitch+=(pitch-L.pitch)*k;
  _f.set(Math.sin(facing),0,Math.cos(facing));_r.set(Math.cos(facing),0,-Math.sin(facing));
  // the eyes cover what the head does not: the rest of the angle, quickly
  const S=g.tripoSway;if(S){
    const resY=Math.max(-1,Math.min(1,(yawFull-L.yaw*L.w)/.55)),resP=Math.max(-1,Math.min(1,(pitchFull-L.pitch*L.w)/.4)),k2=1-Math.exp(-dt*20);
    S.eyeX+=(resY-S.eyeX)*k2;S.eyeY+=(resP-S.eyeY)*k2;

  }
  for(const [bone,share] of [[L.neck,L.neckShare],[L.head,1-L.neckShare]]){
    if(!bone||!bone.parent)continue;
    L.saved.push([bone,bone.quaternion.clone()]);
    _q.setFromAxisAngle(UP,L.yaw*L.w*share);
    _q2.setFromAxisAngle(_r,-L.pitch*L.w*share);if(_f.clone().applyQuaternion(_q2).y*L.pitch<0)_q2.invert();
    bone.parent.updateWorldMatrix(true,false);bone.updateWorldMatrix(false,false);
    const world=bone.getWorldQuaternion(new THREE.Quaternion());
    world.premultiply(_q2).premultiply(_q);
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
    bone.updateWorldMatrix(false,true);
  }
}
