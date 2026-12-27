import {ROUTE,tourOptions,prepareLeg,legLevel,settleLeg,saveRun,loadRun,voyage,money,timeText,hasBadge} from './arena-tour.js';
import {seaChart,routeDetails,legendPoster} from './arena-chart.js';
import {swing,icePrism,styles as strokeColors} from './arena-strikes.js';
import {cargo,shadowDisk} from './arena-paint.js';
import {battleFrame} from './arena-framing.js';
import {cineK,cineHeld,cineClock,cinePlan,cineWarm,cineView,castAt,foeAt} from './arena-cine.js';
import {FILMS} from './arena-films.js';
import {placeActor,turnBody,partOf,bladeOf,createProps,headOf} from './arena-film.js';
import {createFx} from './arena-fx.js';
import * as THREE from './vendor/three.module.js';
import {portraitMood,hitLean,bootContact,bodyCue} from './arena-feedback.js';
import {groundGait,leaveGait,guardSteps,bodyWay} from './arena-gait.js';
import {downPose} from './arena-down.js';
import {flinchPose,guardPose,acting,GUARD} from './arena-flinch.js';
import {createCloudVisual,updateCloudVisual} from './arena-clouds.js';
import {floorUnder,CPU_LEVELS,STEP,EDGE,battleInput,FINISHERS,ASSIST_ROLES,manualRush,duoPartner,createWorld,prepareFullPractice,step,jump,grab,bomb,skill,dodge,sprint,toggleAim,predictBomb} from './arena-core.js';
import {moveName,CHARACTERS,CHARACTER_IDS,STAGES,STAGE_IDS,SLOT_COLORS,SLOT_LABELS,characterOf,formatBounty,fighterLine} from './arena-roster.js';
import {createTouchControls,isTouchDevice} from './arena-touch.js';
import {readPad,rumble,ConnectionAttempt,InputLease,LinkHold,LinkWatch,admitGuest,cleanInput,neutralInput,readTicket,retryDelay,sameRound,voteRematch} from './arena-session.js';
import {mesh,box,sphere,cylinder,cone,fxMesh,label,ink,starSprite,sfxSprite,isSharedMaterial} from './arena-gfx.js';
import {buildFighter,disposeFighter,renderPortraits,STATURE} from './arena-models.js';
import {createAudio} from './arena-audio.js';
import {crewMate,poseCannonCrew,poseSnowCrew,poseAssistCrew} from './arena-crew.js';
import {freezeSkinnedGeometry} from './arena-tailoring.js';
import {poseCombat,poseStance,attackPhase} from './arena-posing.js';
import {loadGlbModel,instantiate,principalAxis} from './arena-glb.js';
import {createMonsterModel,poseMonster} from './arena-monsters.js';
import {RUSH,RUSH_MISS} from './arena-core.js';
import {holdState,throwFrame,throwFall,isFlung,throwClock,rigHips,poseHolder,poseVictim,carryOver,thrownPose} from './arena-throws.js';
import {windedPose,updateSway,lookAt,releaseLook,configureTripo,TRIPO_CHARS,tripoUrl,tossFrame,tripoExpression,tripoCarryHeight,ceremonyPose} from './arena-tripo.js';
import {updateGuard,wearGuard,guardLook} from './arena-guards.js';
import {buildStage,disposeStage,THEMES} from './arena-stage.js';
import {buildPiece,updatePiece,disposePiece} from './arena-pieces.js';
import {createRecorder,createTrade} from './arena-tape.js';
import {createStudio} from './arena-studio.js';

// While 奥义录像 draws a recorded ultimate (`rolling`, see the end of this file), the page, the timers and the clock that this file sees are
// stand-ins: the same code paints the film, and neither the match nor its HUD notices.
let rolling=null;
const $=id=>rolling?rolling.el(id):document.getElementById(id);
const performance={now:()=>rolling?rolling.now():globalThis.performance.now()};
const setTimeout=(fn,ms)=>rolling?rolling.later(fn,ms):globalThis.setTimeout(fn,ms),clearTimeout=t=>rolling?rolling.cancel(t):globalThis.clearTimeout(t);
const combatNumber=value=>Number(value.toFixed(1));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const scene=new THREE.Scene();scene.background=new THREE.Color('#7fc6ec');scene.fog=new THREE.Fog('#b9e4f7',60,170);
// Perspective, low three-quarter camera like PS2 arena brawlers; it frames both fighters.
const camera=new THREE.PerspectiveCamera(34,innerWidth/innerHeight,.1,400);
camera.position.set(0,9,20);camera.lookAt(0,1.2,0);
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true});}
catch(e){$('loading').textContent='3D 显示未能启动，请在支持 WebGL 的浏览器中打开。';throw e;}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;
$('arena').appendChild(renderer.domElement);
const hemi=new THREE.HemisphereLight('#fff6dc','#5f8aa0',1.5);scene.add(hemi);
const cineLight=new THREE.PointLight('#fff1d6',0,16,1.6);scene.add(cineLight);   // the spotlight of a special-move cinematic; always in the scene (intensity 0) so switching it on never recompiles shaders
const sun=new THREE.DirectionalLight('#fff3d6',2.1);sun.position.set(-10,22,14);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-18,right:18,top:14,bottom:-14});sun.shadow.normalBias=.035;scene.add(sun);

const portraits={};
const selection=(()=>{const fallback={p1:'swordsman',p2:'guardian',p3:'brawler',p4:'gunner',stage:'port',level:1,partners:['auto','auto','auto','auto']};try{const s=JSON.parse(localStorage.getItem('gb-selection')||'{}');const pick=k=>CHARACTERS[s[k]]?s[k]:fallback[k];return {partners:fallback.partners.map((_,i)=>ASSIST_ROLES.includes(s.partners?.[i])?s.partners[i]:'auto'),p1:pick('p1'),p2:pick('p2'),p3:pick('p3'),p4:pick('p4'),stage:STAGES[s.stage]?s.stage:fallback.stage,level:CPU_LEVELS[s.level]?Number(s.level):fallback.level};}catch(_){return fallback;}})();
function saveSelection(){try{localStorage.setItem('gb-selection',JSON.stringify(selection));}catch(_){}}
let guestChar='guardian',guestPartner='auto';

// ---- Stage and fighter models follow the authoritative world (also on the guest). ----
let stage=null;
const waveMesh=new THREE.Mesh(new THREE.BoxGeometry(40,1.4,22.8),new THREE.MeshBasicMaterial({color:'#77dded',transparent:true,opacity:0,depthWrite:false}));waveMesh.position.y=.25;waveMesh.visible=false;scene.add(waveMesh);
function dressStage(id){
  const t=THEMES[id];scene.background.set(t.skyBottom);scene.fog.color.set(t.fog);hemi.color.set(t.hemiSky);hemi.groundColor.set(t.hemiGround);sun.color.set(t.sun);waveMesh.material.color.set(t.wave);
}
function ensureStage(){
  const id=STAGES[world.stage]?world.stage:'port';if(stage?.id===id)return;
  if(stage)disposeStage(stage);stage=buildStage(id);stage.id=id;scene.add(stage.group);dressStage(id);
  for(const m of cannonModels.values())scene.remove(m);cannonModels.clear();
  clearPieceModels();
}
const pieceModels=new Map();
function clearPieceModels(){for(const m of pieceModels.values())disposePiece(m,scene);pieceModels.clear();}
function syncPieces(){
  const live=new Set();
  for(const pc of world.pieces||[]){
    live.add(pc.id);let m=pieceModels.get(pc.id);
    if(!m||m.kind!==pc.kind){if(m)disposePiece(m,scene);m=buildPiece(pc);scene.add(m.root);pieceModels.set(pc.id,m);}
    updatePiece(m,pc,world.tick);
  }
  for(const [id,m] of pieceModels)if(!live.has(id)){disposePiece(m,scene);pieceModels.delete(id);}
}
const TEAM_COLORS=['#ff6a4a','#4aa8ff'],TEAM_NAMES=['红队','蓝队'];
const teamColorOf=p=>world.teamMode?TEAM_COLORS[p.team]||null:null;
const models=[null,null,null,null];
// Characters authored in Blender (models/<id>.glb, see tools/blender/) replace the procedural bodies. The header button (or ?glb=0 / ?glb=1) switches back.
// Blender characters are modelled big; this keeps them in proportion with the arena.
const GLB_SCALE=.84;
const GLB_CHARS=Object.fromEntries(['swordsman','guardian','brawler','gunner','cook','stormcaller'].map(id=>[id,`models/${id}.glb`]));
// Tripo models are the default look; ?tripo=0 (or the header button) switches to the older Blender/procedural bodies.
const TRIPO_PREVIEW=(()=>{const q=new URLSearchParams(location.search).get('tripo');if(q!==null)return q!=='0';try{return localStorage.getItem('gb-tripo')!=='0';}catch{return true;}})();
// Tripo mode shows the Tripo models' own busts (tools/render-portraits.mjs) in the HUD, cards, VS screen and cut-ins.
if(TRIPO_PREVIEW)for(const id of Object.keys(TRIPO_CHARS))portraits[id]=`models/portraits/tripo-${id==='swordsman'?'pirate':id}.png`;
else Object.assign(portraits,renderPortraits());
const useGlb=(()=>{const q=new URLSearchParams(location.search).get('glb');if(q!==null)return q!=='0';try{return localStorage.getItem('gb-glb')!=='0';}catch{return true;}})();
function attachGlb(m,charId){
  const tripoCfg=TRIPO_PREVIEW?TRIPO_CHARS[charId]:null,tripo=Boolean(tripoCfg),url=tripo?tripoUrl(tripoCfg):GLB_CHARS[charId];if((!useGlb&&!tripo)||!url)return;
  loadGlbModel(url).then(model=>{
    if(m.root.parent===null||m.glb)return;
    const g=instantiate(model,{ink:tripo?.0034:.022,preserveMaterials:tripo,inkSkip:n=>/^Tripo(Eyes|Blush|Brow|Mouth|Tear)/.test(n)}),st=STATURE[charId]||[1,1,1];g.root.scale.set(st[0]*GLB_SCALE,st[1]*GLB_SCALE,st[2]*GLB_SCALE);if(tripo)configureTripo(g,tripoCfg);m.body.add(g.root);if(tripo)rigHips(g,charId);m.tag.position.y=tripo?4.05:m.tag.position.y*(GLB_SCALE+.06);g.state='';g.t=0;g.blinkAt=2+Math.random()*3;g.blink=0;
    for(const child of m.silhouette.children)if(child!==m.guard.root)child.visible=false;
    // weapon effects ride on the new weapon: glow, trail and sparks are re-created in a frame aligned with its long axis
    const weapon=[];g.root.traverse(o=>{if(o.isSkinnedMesh&&(o.name==='Weapon'||tripo&&/^Tripo(Steel|Gunmetal|Wood)$/.test(o.material?.name)))weapon.push(o);});
    for(const old of [m.weaponGlow,m.swordTrail,...m.swordSparks])old.visible=false;
    if(weapon[0]&&tripo){
      // Glow and trail are inflated copies of the steel blade skinned to the same skeleton, so they
      // can never drift off the sword the way a separately placed box did.
      const steel=weapon[0],shell=(inflate,color)=>{const geo=steel.geometry.clone(),pos=geo.attributes.position,nor=geo.attributes.normal;
        for(let i=0;i<pos.count;i++)pos.setXYZ(i,pos.getX(i)+nor.getX(i)*inflate,pos.getY(i)+nor.getY(i)*inflate,pos.getZ(i)+nor.getZ(i)*inflate);
        const s=new THREE.SkinnedMesh(geo,new THREE.MeshBasicMaterial({color,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
        s.bind(steel.skeleton,steel.bindMatrix);s.frustumCulled=false;s.renderOrder=2;steel.parent.add(s);return s;};
      m.weaponGlow=shell(.007,'#ffd84e');m.swordTrail=shell(.02,'#ffae28');m.swordSparks=[];
    }
    else if(weapon[0]){
      const w=weapon[0],pa=principalAxis(w),bone=tripo?Object.values(g.bones).find(b=>b.name.endsWith('0_Right_Limb_2')):g.bones['handR']||g.bones['hand.R'];g.root.updateMatrixWorld(true);
      const up=pa.axis.clone();if(up.y<0&&Math.abs(up.y)>Math.abs(up.x))up.negate();
      const base=pa.center.clone().addScaledVector(pa.axis,pa.min),holder=new THREE.Group();
      const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),pa.axis);holder.quaternion.copy(q);holder.position.copy(base);holder.scale.setScalar(pa.length/1.45);
      const inv=new THREE.Matrix4().copy(bone.matrixWorld).invert(),hm=new THREE.Matrix4().compose(holder.position,holder.quaternion,holder.scale);if(tripo)hm.premultiply(w.matrixWorld);hm.premultiply(inv);
      hm.decompose(holder.position,holder.quaternion,holder.scale);bone.add(holder);
      const glow=fxMesh(new THREE.BoxGeometry(.32,1.6,.16),'#ffd84e',holder,0,.86,.01,0),trail=fxMesh(new THREE.PlaneGeometry(.7,1.9),'#ffbf28',holder,-.1,.86,-.08,0);
      const sparks=[];for(let i=0;i<5;i++){const s=fxMesh(new THREE.SphereGeometry(.055+(i%2)*.025,8,6),i%2?'#fff3a0':'#ffbe2e',holder,0,.25+i*.25,.12,0);s.userData={phase:i*.23};sparks.push(s);}
      m.weaponGlow=glow;m.swordTrail=trail;m.swordSparks=sparks;
    }
    // The Tripo clips guard with the real shield, blade, fists or staff: no second set of them floating in front.
    if(tripo){g.tripoMarks=Object.fromEntries(['anger','sweat','star'].map(k=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:markTexture(k),transparent:true,depthTest:false}));s.renderOrder=12;s.visible=false;m.body.add(s);return [k,s];}));
      g.tripoFace=true;}
    if(tripo&&m.guard)wearGuard(m.guard,g);
    m.glb=g;
  }).catch(err=>console.warn('glb load failed',err));
}

// Comic symbols drawn on a canvas, shown as sprites beside a Tripo fighter's head (see tripoExpression().mark).
function markTexture(kind){
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.lineCap='round';x.lineJoin='round';
  const outline=(w,color,draw)=>{x.lineWidth=w;x.strokeStyle=color;draw();x.stroke();};
  if(kind==='anger'){   // four curved wedges around a gap, the manga "cross-popped vein"
    for(const [dx,dy] of [[1,1],[-1,1],[1,-1],[-1,-1]]){const p=()=>{x.beginPath();x.moveTo(64+dx*12,64+dy*50);x.quadraticCurveTo(64+dx*12,64+dy*12,64+dx*50,64+dy*12);};outline(22,'#15171c',p);outline(11,'#ff3b2a',p);}
  }else if(kind==='sweat'){
    const drop=()=>{x.beginPath();x.moveTo(64,10);x.bezierCurveTo(96,52,104,70,64,114);x.bezierCurveTo(24,70,32,52,64,10);x.closePath();};
    drop();x.fillStyle='#7fd6ff';x.fill();outline(9,'#15171c',drop);x.beginPath();x.ellipse(52,74,6,14,.3,0,Math.PI*2);x.fillStyle='#fff';x.fill();
  }else{
    const star=()=>{x.beginPath();for(let i=0;i<8;i++){const r=i%2?16:56,a=i*Math.PI/4-Math.PI/2;x.lineTo(64+Math.cos(a)*r,64+Math.sin(a)*r);}x.closePath();};
    star();x.fillStyle='#ffe14a';x.fill();outline(8,'#15171c',star);
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
const HELD_BODY_CENTRE=1.55,HELD_BODY_THICKNESS=.9;   // a fighter's middle above his feet, and how deep he is lying down
const FR24=1/24,WALK_DUR=24*FR24,RUN_DUR=16*FR24;const CLIMB_RISE=2.2;
const ATTACK_CLIP=a=>['heavy','upper','slam'].includes(a)?'heavy':['dash','rush','shieldBash'].includes(a)?'dash':a==='shot'?'shoot':a==='grab'?'grab':null;
// Progress 0..1 across the visible arena pre-fight intro (after any full-screen VS splash), or -1 outside it.
function introWindow(w){
  if(!started||!selectHidden()||w.training||!(w.intro>0))return -1;
  if(!w.brawl&&w.roundNo===1)return w.intro>1.9?-1:clamp(1-w.intro/1.9,0,1);
  if(w.brawl)return w.intro>2.2?-1:clamp(1-w.intro/2.2,0,1);
  return clamp(1-w.intro/1.8,0,1);
}
function fighterWon(w,p){
  if(!p||p.hp<=0)return false;
  const winId=w.roundOver>0?w.roundWinner:w.ended?w.winner:null;
  if(winId===null||winId===undefined)return false;
  return w.teamMode?p.team===w.fighters[winId]?.team:p.id===winId;
}
// A runner leans his head far ahead of his feet: against a standing body he pushes upright, at a walk, or his face would vanish inside it.
function facesBody(p){return world.fighters.some(q=>{if(q===p||q.hp<=0||q.knocked>0||q.grabbedBy!==null||Math.abs(p.y-q.y)>1.5)return false;const x=q.x-p.x,z=q.z-p.z,d=Math.hypot(x,z);return d<2&&x*p.fx+z*p.fz>d*.7&&q.vx*p.fx+q.vz*p.fz<6;});}
const rushPhase=p=>p.pendingSkill?.level===3&&FILMS[p.pendingSkill.kind]?'ready':p.ult?.phase||null;
const stanceFrame=f=>f<GUARD.loop?f:GUARD.loop+(f-GUARD.loop)%(GUARD.last-GUARD.loop);
function driveGlb(m,p,dt,walking){
  const g=m.glb;if(!g)return;
  g.skid=0;   // the early returns below must not leave the last skid running: its dust would pour through a whole film
  if(world.clash){g.jolt=null;g.drawFace?.({brows:'angry',mouth:'grit'});return;}
  if(world.cinema&&(p.id===world.cinema.id||p.id===world.cinema.mate||world.cinema.targets.includes(p.id))){
    const c=world.cinema;g.jolt=null;   // nor a slide on the guard
    if(g.tripoMarks)for(const mark of Object.values(g.tripoMarks)){mark.visible=false;mark.userData.t=0;}
    if(g.down)g.down.on=false;
    g.drawFace?.(c.id===p.id||c.mate===p.id?FILMS[c.kind]?.face?.(cineK(c.kind,c.t/c.T))||{brows:'angry',mouth:c.t<c.T*.35?'grit':'shout'}:{eyes:'hurt',mouth:'shout'});
    return;
  }   // a cinematic poses its cast itself (runCinema)
  // Guests only receive 20 Hz snapshots, so positions arrive in jumps; advancing the stride from
  // velocity keeps the legs smooth instead of stepping 20 times a second.
  const travelled=netRole==='guest'?Math.hypot(p.vx||0,p.vz||0)*dt:g.lastXZ?Math.hypot(p.x-g.lastXZ[0],p.z-g.lastXZ[1]):0;
  const came=netRole==='guest'||!g.lastXZ||p.terrain==='quicksand'?[p.vx||0,p.vz||0]:[p.x-g.lastXZ[0],p.z-g.lastXZ[1]];   // the way he really went; in quicksand, where the pull all but cancels it, the way he wants to go
  g.lastXZ=[p.x,p.z];
  let name='idle',time=0,gait=null,steps=null,along;
  const still=world.hitStop>0||Boolean(world.cinema||world.card||world.clash)||hold.active||connectionAttempt.pending;   // the fight stands: a runner holds his stride instead of braking
  const down=g.tripo&&g.actions.down_back?downPose(g.down??={},p,{dt,frozen:(world.hitStop>0||hold.active||connectionAttempt.pending)&&!world.ended,still:reduceMotion,sky:skyKO?.id===p.id,floorAt:(x,z,y)=>floorUnder(world.stage,x,z,y)}):null;
  if(down&&m.fall){m.flight=thrownPose(g.down,down,m.fall);m.fall=null;}   // the throw goes over into the fall
  const freed=g.tripo&&p.freed&&!p.grounded&&p.hp>0;   // broke loose or saved himself: an upright hop, not a fall
  const enter=n=>{if(g.state!==n){g.state=n;g.t=0;}g.t+=dt;return g.t;};
  const hurtish=!freed&&(p.grabbedBy!==null||p.knocked>0||p.stun>0||(p.hurtTime>0&&!(p.blocking&&p.hurtKind==='guard')));
  // Hit reactions: `limp` is what an older model shows (the hurt clip for the whole hurt timer); with the flinch clips he answers to the controls
  // again as soon as the stun is over.
  const frozen=(world.hitStop>0||hold.active||connectionAttempt.pending)&&!world.ended,reacts=g.tripo&&Boolean(g.actions.flinch_high);
  const height=reacts&&!p.grounded?p.y-floorUnder(world.stage,p.x,p.z,p.y):0,flinch=reacts?flinchPose(g.flinch??={},p,{dt,frozen,height}):null,blow=reacts&&g.actions.guard_hit?guardPose(g.jolt??={},p,{dt,frozen,parried:m.guardNews==='parry',
    room:p.grounded&&[.6,1.3].every(d=>Math.abs(floorUnder(world.stage,p.x-p.fx*d,p.z-p.fz*d,99)-p.y)<.3)&&![...world.pieces.filter(o=>o.state==='standing'),...world.crates.filter(o=>o.hp>0&&!o.falling&&o.heldBy===null&&Math.abs(o.y-p.y)<.6)].some(o=>Math.hypot(o.x-p.x+p.fx*.55,o.z-p.z+p.fz*.55)<(o.r||.5)+.45)}):null;   // neither a drop nor a crate behind him
  const limp=hurtish&&!(reacts&&p.stun<=0&&p.knocked<=0&&p.grabbedBy===null&&(walking||acting(p)||!['poison','virus'].includes(p.hurtKind)));
  // Velocity decays for several frames after sprint input stops.
  if(!g.actions.run_start&&g.state==='run'&&p.grounded&&!p.running&&p.terrain!=='ice')g.brake=.21;
  else if(g.state!=='brake'||p.running||!p.grounded)g.brake=0;
  const introU=introWindow(world),won=fighterWon(world,p),breath=.5+.5*Math.sin(world.tick*STEP*8.2+p.id);
  if(down){name=down.clip;enter(name);time=down.frame*FR24;}
  else if(p.hp<=0){name='hurt';enter(name);time=10*FR24;}
  else if(g.tripo&&p.knocked>0&&!p.grounded&&p.grabbedBy===null&&!freed){name='knock';time=enter(name)%(16*FR24);}   // blown through the air: flail
  else if(g.actions.held&&p.grabbedBy!==null){const h=world.fighters.find(f=>f.id===p.grabbedBy);name=h&&isFlung(h.char,holdState(h))?'flung':'held';time=enter(name)%((name==='held'?24:8)*FR24);}
  else if(flinch){name=flinch.clip;enter(name);time=flinch.frame*FR24;}
  else if(blow?.clip){name=g.actions[blow.clip]?blow.clip:'guard_hit';enter(name);time=blow.frame*FR24;}
  else if(limp){
    const hard=['heavy','slam','bomb','shieldBash','upper','clash'].includes(p.hurtKind);
    name=hard&&g.actions.stagger?'stagger':'hurt';
    time=name==='stagger'?Math.min(enter(name)*1.2,12*FR24):Math.min(enter(name)*2,10*FR24);
  }
  else if(g.tripo&&p.mantle&&g.actions.climbTop){   // ledge pull-up
    name='climbTop';enter(name);time=Math.min(1,1-p.mantle.t/p.mantle.T)*12*FR24;}
  else if(g.tripo&&p.climbing&&g.actions.climbTop&&Math.min(p.y,(p.ladderTop||9)-p.y)<.55){
    // stepping on at the bottom or off at the top: the same clip, played by distance to the nearest end (frame 12 = standing)
    name='climbTop';enter(name);time=Math.min(1,Math.max(0,1-Math.min(p.y,(p.ladderTop||9)-p.y)/.55))*12*FR24;}
  else if(g.tripo&&p.climbing&&g.actions.climb){   // one cycle (two steps) per CLIMB_RISE of height, so climbing down plays it backwards
    name='climb';enter(name);const ph=((p.y/CLIMB_RISE)%1+1)%1;time=ph*24*FR24;}
  else if(p.throwing&&g.actions.throw_fwd){name=p.throwing.high?'throw_high':'throw_fwd';enter(name);const s=holdState(p,m.throwTime.extra);time=throwFrame(s.t,s.release,s.T)*FR24;}
  else if(p.grabbedTarget!==null&&g.actions.hold){   // each fighter has his own grip (arena-throws.js); crates stay overhead
    if(walking){name='hold_walk';enter(name);g.stridePhase=((g.stridePhase||0)+(travelled<2?travelled:0)/g.stride[name])%1;time=g.stridePhase*WALK_DUR;}
    else{name='hold';time=enter(name)%(24*FR24);}
  }
  else if(g.tripo&&p.tossTime>0){name=p.tossTwo?'toss':'throw';enter(name);time=tossFrame(p.tossTime)*FR24;}   // item / crate throw
  else if(p.charge!=null&&!won){
    name='heavy';enter('charge');time=Math.min(1,p.charge/.55)*6*FR24;
  }
  else if(p.tauntTime>0&&!won){
    const u=1-p.tauntTime/1.65;
    const cp=ceremonyPose(p.char,'intro',Math.min(.99,u*.92),{tripo:Boolean(g.tripo),hasUlt:Boolean(g.actions.ult)});
    enter('taunt');
    if(g.actions[cp.clip]){name=cp.clip;time=cp.frame*FR24;}
  }
  else if(rushPhase(p)&&g.actions['ult_'+rushPhase(p)]){
    const phase=rushPhase(p);name='ult_'+phase;const T=g.actions[name].getClip().duration-1e-3,run=enter(name),ps=p.pendingSkill;
    time=phase==='ready'?T*(1-p.skillWindup/ps.windup):phase==='miss'?T*clamp(1-p.ult.m/RUSH_MISS,0,1):netRole==='guest'?run:p.ult.t;
    if(phase==='go')time=FILMS[p.ult.kind]?.loop?time%T:Math.min(time,T);
  }
  else if(p.pendingSkill||p.skillTime>.4){name='skill';const held=enter(name);
    // Tripo: crouch and raise the blade over the first quarter second, then hold the charge pose.
    time=g.tripo?Math.min(held/.25,1)*8*FR24:0;}
  else if(p.skillTime>0&&!(p.skillLevel===3&&g.actions.ult_ready)){name='skill';const held=enter(name);   // a level-3 film has just ended: no old release pose after that
    if(g.tripo){const k=clamp(1-p.skillTime/.4,0,1);time=(k<.8?11+k/.8*10:21+(k-.8)/.2*7)*FR24;}   // release -> spin pose -> settle
    else time=(held*30*FR24)%(g.actions.skill.getClip().duration||.33);}
  else if(p.attackTime>0){
    name=(p.attackType==='heavy'&&CHARACTERS[p.char].heavy?.projectile&&['gunner','stormcaller'].includes(p.char)?'shoot':ATTACK_CLIP(p.attackType))||(p.combo%2===1?'attack_b':'attack_a');
    if(g.actions[p.attackType]&&['upper','slam'].includes(p.attackType))name=p.attackType;
    if(p.attackType==='light'&&p.combo===2&&g.actions.attack_c)name='attack_c';
    if(p.tech==='JUJ'&&g.actions.attack_c)name='attack_c';
    if(p.tech==='power'&&g.actions.heavy)name='heavy';
    if(p.tech==='JJU'&&p.char==='gunner'&&g.actions.shoot)name='shoot';
    if(p.attackType==='air')name=p.airCombo===2&&g.actions.slam?'slam':p.airCombo===1?'attack_b':'attack_a';
    enter(name);
    const mu=g.tripo&&p.char==='cook'&&p.attackType==='heavy'?CHARACTERS.cook.heavy.multi:null;
    if(mu){const k=clamp(1-p.attackTime/mu.duration,0,1);time=(k<.14?9*k/.14:k<.82?9:9+13*(k-.82)/.18)*FR24;}   // chamber the leg, hold it out through the spin, recover
    else{
      const {phase,contact}=attackPhase(p),start=p.tech==='power'?6:0;
      time=(phase<contact?start+(9-start)*phase/contact:9+13*(phase-contact)/(1-contact))*FR24;
    }
  }
  else if(p.blocking){
    const v=Math.hypot(p.vx,p.vz),braced=/^guard/.test(g.state||'');   // from a blow or a shuffle he is in the stance already
    g.slowT=v>.3?0:(g.slowT||0)+dt;   // turning right about he stands for a moment: that is no new start
    if((v>.3||g.state==='guard_walk'&&g.slowT<.1)&&p.grounded&&g.actions.guard_walk&&(g.state!=='guard'||g.t>GUARD.braced*FR24)){   // boots that step instead of sliding along in a lunge
      name='guard_walk';steps={fresh:g.state!==name&&!['guard_walk','guard_side'].some(n=>g.actions[n]?.isScheduled()&&g.actions[n].getEffectiveWeight()>.02)};if(g.state!==name)g.stanceT=g.state==='guard'?g.guardT:GUARD.loop*FR24;enter(name);   // which way the boots go follows below, when the body has been turned
    }else{
      const fading=g.guardT>=GUARD.braced*FR24&&g.actions.guard.isScheduled()&&g.actions.guard.getEffectiveWeight()>.02;   // R again before the last guard has faded: go on from there
      name='guard';if(g.state!==name&&(braced||fading)){g.state=name;g.t=braced?GUARD.loop*FR24:g.guardT;}
      const f=enter(name)/FR24;g.guardT=g.t;time=stanceFrame(f)*FR24;
    }
  }
  else if(p.carrying||p.grabbedTarget!==null){
    if(g.tripo&&walking){   // legs keep walking while the load (or the opponent) stays overhead
      name='carry_walk';enter(name);g.stridePhase=((g.stridePhase||0)+(travelled<2?travelled:0)/g.stride[name])%1;time=g.stridePhase*WALK_DUR;
    }else{name='carry';time=Math.min(enter(name)*1.5,12*FR24);}
  }
  else if(!p.grounded){
    if(p.jumps!==g.lastJumps&&p.jumps>=2){g.state='';}
    if(p.vy>2||g.state==='jump'&&g.t<.3){name='jump';const jt=enter(name);time=Math.min((jt/.34)*18*FR24,18*FR24);}
    else{name='fall';time=enter(name)%(22*FR24);}
  }
  else if((p.landTime||0)>0){name='land';enter(name);time=Math.min((.2-p.landTime)*80,16)*FR24;}
  else if(g.tripo&&g.actions.run_start&&(gait=groundGait(g.gait??={mode:''},p,{dt:still?0:dt,travelled:still?0:travelled,stride:g.stride,phase:g.stridePhase,walking,blocked:facesBody(p)}))){
    name=gait.clip;enter(name);time=gait.frame*FR24;g.stridePhase=gait.phase;}
  else if(g.brake>0&&g.actions.brake&&!p.running){name='brake';time=Math.min(enter(name)*2,10*FR24);g.brake-=dt;}
  else if(walking){name=p.running||p.spicyTime>0?'run':'walk';enter(name);const dur=name==='run'?RUN_DUR:WALK_DUR;if(g.tripo){g.stridePhase=((g.stridePhase||0)+(travelled<2?travelled:0)/g.stride[name])%1;time=g.stridePhase*dur;}else time=(((p.walk/(Math.PI*2))%1)+1)%1*dur;}
  else if(won){const wt=enter('win'),cp=ceremonyPose(p.char,'win',wt,{tripo:Boolean(g.tripo),hasUlt:Boolean(g.actions.ult)});if(g.actions[cp.clip]){name=cp.clip;time=cp.frame*FR24;}else time=wt%(96*FR24);}
  else if(introU>=0){enter('intro');const cp=ceremonyPose(p.char,'intro',introU,{tripo:Boolean(g.tripo),hasUlt:Boolean(g.actions.ult)});if(g.actions[cp.clip]){name=cp.clip;time=cp.frame*FR24;}}
  else{enter(name);time=g.t%(96*FR24);}
  if(g.gait&&!gait)leaveGait(g.gait,dt);
  g.skid=still?0:gait?.skid||0;
  // Open the idle silhouette towards the audience. Feet and hips return to
  // the attack line on movement, and this never changes simulation facing.
  if(g.tripo){
    const ready=name==='idle'&&!walking&&!hurtish&&!p.blocking&&!won&&introU<0&&p.grounded;
    const target=ready||gait?.opens?-.72*p.fx*Math.max(0,1-Math.abs(p.fz)):/^guard/.test(name)?-guardLook(p.char).open*p.fx*Math.max(0,1-Math.abs(p.fz)):0;   // a skid also turns its chest to the audience, a guard its shield
    g.openYaw=target+((g.openYaw??0)-target)*Math.exp(-dt*(ready?8:36));
    m.body.rotation.y+=g.openYaw-(gait?.yaw||0)*(p.fx<0?-1:1);   // turning back, he swings round on the audience's side
  }
  if(steps){
    const [x,z]=came,l=Math.hypot(x,z),go=l>1e-6&&!still?Math.min(travelled<2?travelled:0,2.4*dt)/l:0,way=bodyWay(go*x,go*z,m.body.rotation.y);
    const s=guardSteps(g.steps??={},{...way,stride:g.stride,dt,fresh:steps.fresh});
    time=s.walk.frame*FR24;
    along=[['guard_side',s.side.frame*FR24,s.side.share],['guard',stanceFrame((g.stanceT+g.t)/FR24)*FR24,s.rest]];
  }
  if(down){   // the clip carries the whole fall; the body only turns along the blow and, on a long flight, somersaults about its middle
    const h=down.pivot*g.tripoCfg.scale,a=down.pitch,s=h*Math.sin(a),jolt=m.body.position.x;
    m.body.rotation.set(a,down.yaw,0,'YXZ');m.body.scale.set(1,1,1);
    m.body.position.set(jolt-s*Math.sin(down.yaw),h-h*Math.cos(a)-(p.sink||0)*.45,-s*Math.cos(down.yaw));
    if(down.landed&&p.terrain!=='quicksand')dust(p.x,p.y,p.z,p.hp>0?7:10,1.1);
  }
  if(flinch){   // the clip does the bending; the body only turns with the blow, gives a little along it, and keeps its boots on the deck through the small hop of a hit
    m.body.rotation.set(0,m.body.rotation.y+flinch.yaw,0,'YXZ');m.body.scale.set(1,1,1);
    m.body.position.x+=flinch.push[0];m.body.position.z+=flinch.push[1];m.body.position.y=-(p.sink||0)*.45-height*flinch.lower;
  }
  if(blow?.fresh){if(g.slideDir&&p.fx*g.slideDir[0]+p.fz*g.slideDir[1]<.5)g.jolt.slide=blow.slide=0;g.slideDir=[p.fx,p.fz];}   // he may turn round before he is home again; struck from another side he starts anew
  if(blow?.slide){   // driven back over the deck, then forward again; the dust comes from the rear boot
    const [dx,dz]=g.slideDir||[p.fx,p.fz];m.body.position.x-=dx*blow.slide;m.body.position.z-=dz*blow.slide;
    if(blow.clip==='guard_heavy'&&blow.speed>1&&p.grounded)digIn(g,p,dt,blow.slide);
  }
  g.lastJumps=p.jumps;
  if(!g.tripo&&name==='idle'&&p.hp>0&&p.hp<=25&&!won&&!walking&&introU<0){
    m.body.rotation.x+=.075+.053*breath;
    m.body.position.y-=.044*breath;
  }
  if(won&&g.t<.5)m.body.rotation.y+=Math.sin(g.t*Math.PI*2)*.4;
  g.set(name,time,{fade:flinch?.fresh||blow?.fresh?(blow?.fresh&&blow.clip==='guard_parry'?.06:.02):gait?gait.fade:/^hold/.test(name)?.13:name==='flung'?.09:p.throwing?.06:g.tripo&&(p.attackTime>0||hurtish||name==='brake')?.045:.12,along});
  // face: blink now and then; shout when striking, grit when guarding, wince when hit, grin when the round is won
  g.blinkAt-=dt;if(g.blinkAt<=0){g.blink=.14;g.blinkAt=2.4+Math.random()*3.2;}g.blink=Math.max(0,g.blink-dt);
  const f={blink:g.blink>0?1:0};
  if(p.hp<=0){f.blink=1;f.sad=.6;f.open=.3;}
  else if(hurtish){f.sad=1;f.squint=.8;f.open=1;f.blink=0;}
  else if(p.attackTime>0||p.skillTime>0||p.pendingSkill){f.angry=1;f.open=.7;f.wide=.4;}
  else if(p.blocking){f.angry=.7;f.grit=1;}
  else if(won){f.squint=.85;f.open=.7;f.up=1;f.blink=0;}
  else if(introU>=0&&introU<.85){f.wide=.45;f.up=.6;}
  else if(p.hp<25){f.sad=.5;}
  g.setFace(f,dt);
  if(g.tripoFace){
    const e=tripoExpression({dead:p.hp<=0,hurt:hurtish,striking:p.attackTime>0||p.skillTime>0||Boolean(p.pendingSkill)||Boolean(p.throwing),skill:p.skillTime>0||Boolean(p.pendingSkill),attackTime:p.attackTime,guarding:p.blocking,straining:p.carrying||p.grabbedTarget!==null&&!['cook','stormcaller'].includes(p.char)||Boolean(p.stickyBomb),won,intro:introU>=0&&introU<.85,lowHp:p.hp<25,blink:f.blink>.5,flush:p.spicyTime>0||p.attackBoostTime>0&&p.weapon!=='sword'});
    if(!hurtish&&p.hp>0){
      if(p.tauntTime>0&&!won)Object.assign(e,{mouth:'grin',brows:'angry',mark:'star',tear:false});
      else if(p.charge!=null)Object.assign(e,{mouth:'grit',brows:'angry',mark:p.charge>=.55?'anger':null});
      else if(p.hp<=25&&name==='idle'&&!won&&introU<0)e.mouth=breath>.47?'pant':'frown';
      else if(won&&g.t<.46)Object.assign(e,{mouth:'shout',eyes:null,brows:'angry'});
    }else if(p.hp>0&&p.hurtTime>0&&p.hurtTime<.25){e.mouth='grit';e.brows='sad';}
    if(p.spicyTime>0)e.mouth='shout';
    if(down)e.mark=null;   // the symbols float over a standing head and would cover the lying body
    g.drawFace?.(e,g.tripoSway.eyeX-(g.openYaw||0)*1.3,g.tripoSway.eyeY);
    for(const [k,s] of Object.entries(g.tripoMarks)){   // pop in, float, vanish
      const on=k===e.mark;s.userData.t=on?Math.min(1,(s.userData.t||0)+dt*7):Math.max(0,(s.userData.t||0)-dt*10);
      s.visible=s.userData.t>0;const pop=s.userData.t<1?1.35-.35*s.userData.t:1;
      s.scale.setScalar(1.05*s.userData.t*pop*(1+.06*Math.sin(world.tick*.25)));s.position.set(.62,g.markY+.05*Math.sin(world.tick*.18),.1);
    }
  }
  if(g.tripo)releaseLook(g);
  g.update(dt);
  if(g.tripo){   // the head follows the nearest living enemy (or glances toward the camera when celebrating); hair and cloth trail behind
    const cast=world.cinema&&(p.id===world.cinema.id||p.id===world.cinema.mate||world.cinema.targets.includes(p.id));
    let foe=null,best=1e9;for(const q of world.fighters){if(q===p||q.hp<=0||q.team===p.team)continue;const d=Math.hypot(q.x-p.x,q.z-p.z);if(d<best){best=d;foe=q;}}
    const calm=p.hp>0&&p.knocked<=0&&p.stun<=0&&p.hurtTime<=0&&p.grabbedBy===null&&p.skillTime<=0&&!p.pendingSkill&&!p.climbing&&!p.mantle&&!cast&&!p.throwing;
    g.lookTarget??={x:0,y:0,z:0};
    if(won&&g.t>.35||p.tauntTime>.4){g.lookTarget.x=camera.position.x;g.lookTarget.y=p.y+2.4;g.lookTarget.z=camera.position.z;lookAt(g,dt,g.lookTarget,Math.atan2(p.fx,p.fz),.68);}
    else{if(foe){g.lookTarget.x=foe.x;g.lookTarget.z=foe.z;g.lookTarget.y=foe.y+g.root.scale.y*.8+Math.abs(g.openYaw||0)*Math.sqrt(best)*.25;}lookAt(g,dt,foe?g.lookTarget:null,Math.atan2(p.fx,p.fz),foe&&calm?(p.attackTime>0?.4:p.blocking?.7:1):0);}
    if(calm&&name==='idle'&&!walking&&!won&&introU<0&&p.hp<=25)windedPose(g,m.body.rotation.y,breath);
    updateSway(g,dt,performance.now()/1000);
  }
}
function ensureModels(){
  world.fighters.forEach((p,i)=>{
    const key=p.char+'|'+(teamColorOf(p)||'');
    if(models[i]?.key===key)return;
    if(models[i])disposeFighter(models[i]);models[i]=buildFighter(p.char,i,scene,teamColorOf(p));models[i].key=key;models[i].body.rotation.order='YXZ';attachGlb(models[i],p.char);
    const c=CHARACTERS[p.char];
    if(i<2){const k=i?'p2':'p1';$(k+'Name').textContent=c.name;$(k+'Portrait').src=portraits[p.char]||'';}
  });
  // Leaving brawl mode: drop the extra fighters' models.
  for(let i=world.fighters.length;i<models.length;i++)if(models[i]){disposeFighter(models[i]);models[i]=null;}
}
const PIECE_FALL_TIME=.7;
const CHARGE_TEXT={duo:'合体蓄力！快撤',whirlwind:'旋风蓄力！快离开',shieldQuake:'震盾蓄力！跳起来',fistStorm:'连打蓄力！拉开距离',barrage:'弹幕锁定！离开红圈',flameKick:'烈焰蓄力！拉开距离',thunder:'雷云聚集！离开红圈',rush:'奥义要来了！翻滚或跳开'};
const CHARGE_COLORS=['#ffb448','#69dfff','#ff8fd0','#9dff8a'];
const chargeModels=[0,1,2,3].map(i=>{
  const root=new THREE.Group();scene.add(root);
  const color=CHARGE_COLORS[i];
  const edge=fxMesh(new THREE.RingGeometry(.94,1,64),color,root,0,.09,0,.9,false);edge.rotation.x=-Math.PI/2;edge.material.side=THREE.DoubleSide;
  const fill=fxMesh(new THREE.CircleGeometry(1,64),color,root,0,.08,0,.2,false);fill.rotation.x=-Math.PI/2;fill.material.side=THREE.DoubleSide;
  const tags={};for(const [kind,text] of Object.entries(CHARGE_TEXT)){const tag=label(text,kind==='barrage'?'#ff8a6a':kind==='thunder'?'#ffe27a':color,42);tag.position.y=3.8;tag.scale.set(3.8,.65,1);tag.visible=false;root.add(tag);tags[kind]=tag;}
  // The line of an ultimate that crosses the stage: one unit wide and long, scaled to its reach; the fill runs along it with the wind-up.
  const lane=new THREE.Group();root.add(lane);
  const laneBed=fxMesh(new THREE.PlaneGeometry(1,1),'#1a0f16',lane,0,.07,.5,.3,false),laneFill=fxMesh(new THREE.PlaneGeometry(1,1),color,lane,0,.09,.5,.3,false);
  for(const m of [laneBed,laneFill]){m.rotation.x=-Math.PI/2;m.material.side=THREE.DoubleSide;m.userData.noInk=true;}
  for(const x of [-.5,.5]){const m=fxMesh(new THREE.PlaneGeometry(.06,1),color,lane,x,.1,.5,.95,false);m.rotation.x=-Math.PI/2;m.material.side=THREE.DoubleSide;}
  for(let j=0;j<4;j++){const arrow=new THREE.Shape();arrow.moveTo(0,.055);arrow.lineTo(.34,-.03);arrow.lineTo(.34,-.075);arrow.lineTo(0,.012);arrow.lineTo(-.34,-.075);arrow.lineTo(-.34,-.03);const m=fxMesh(new THREE.ShapeGeometry(arrow),'#fff6d8',lane,0,.11,.2+j*.22,.9,false);m.rotation.x=Math.PI/2;m.material.side=THREE.DoubleSide;}
  lane.visible=false;
  root.visible=false;return {root,edge,fill,tags,lane,laneFill};
});

let world=createWorld({chars:[selection.p1,selection.p2],stage:selection.stage}),started=false,netRole='solo',netPeer=null,netConn=null,netRoom='',localPlayerId=0,netSendAcc=0,netBroadcastAcc=0,netEvents=[];
let peerLibPromise=null;
const NETWORK_INPUT_RATE=1/30,NETWORK_STATE_RATE=1/20;
const guestInput=new InputLease();
const connectionAttempt=new ConnectionAttempt();
let connectionTimer=null;
// Reconnecting: `linkKey` is the host's secret for the second seat, `seat` the guest's copy of it.
const hold=new LinkHold(),watch=new LinkWatch(),TICKET='gb-seat';
let guestFilming=false;   // the guest has the video panel open: a rematch waits for him
let linkKey='',seat=null,seatTries=0,seatTimer=null,dialledAt=0,revivedAt=0,hostHold='';
function beginConnection(){
  const token=connectionAttempt.begin();if(token===null)return null;
  started=false;keys.clear();acc=0;
  $('host3d').disabled=true;$('join3d').disabled=true;$('leave3d').classList.remove('hide');
  connectionTimer=setTimeout(()=>{if(connectionAttempt.current(token))closeNetwork('连接超时，请重试或检查网络',true);},20000);
  return token;
}
function finishConnection(token){
  if(!connectionAttempt.current(token))return;
  connectionAttempt.finish(token);clearTimeout(connectionTimer);connectionTimer=null;
}
function roomCode(){const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';return Array.from({length:4},()=>chars[Math.floor(Math.random()*chars.length)]).join('');}
function loadPeerJS(){
  if(window.Peer)return Promise.resolve();
  if(peerLibPromise)return peerLibPromise;
  const urls=['https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js','https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js'];
  peerLibPromise=new Promise((resolve,reject)=>{let i=0;const next=()=>{if(i>=urls.length){reject(new Error('PeerJS unavailable'));return;}const s=document.createElement('script');s.src=urls[i++];let done=false;const settle=ok=>{if(done)return;done=true;clearTimeout(timer);s.onload=s.onerror=null;if(ok&&window.Peer)resolve();else{s.remove();next();}};const timer=setTimeout(()=>settle(false),6000);s.onload=()=>settle(true);s.onerror=()=>settle(false);document.head.appendChild(s);};next();}).catch(error=>{peerLibPromise=null;throw error;});
  return peerLibPromise;
}
function networkStatus(text,error=false){$('netStatus').textContent=text;$('netStatus').style.color=error?'#ffad9d':'#ffd77f';}
function sendNet(data){if(netConn?.open)try{netConn.send(data);}catch(_){networkStatus('连接发送失败',true);}}
function snapshot(){return {t:'state',state:{...world,events:netEvents.splice(0)},started,paused:document.hidden,hold:hold.phase};}
function sendSnapshot(){if(netRole==='host'&&netConn?.open)sendNet(snapshot());}
// Leaving on purpose says so, or the other side would wait for us to come back.
function farewell(conn,peer){
  try{if(conn?.open)conn.send({t:'bye'});}catch{}
  setTimeout(()=>{try{conn?.close();}catch{}try{peer?.destroy();}catch{}},250);
}
function closeNetwork(message='单人练习',error=false){
  connectionAttempt.cancel();clearTimeout(connectionTimer);connectionTimer=null;
  $('host3d').disabled=false;$('join3d').disabled=false;
  const conn=netConn,peer=netPeer;netConn=null;netPeer=null;netRole='solo';netRoom='';localPlayerId=0;
  hold.clear();linkKey='';seat=null;hostHold='';seatTries=0;receivedState=false;clearTimeout(seatTimer);try{sessionStorage.removeItem(TICKET);}catch{}
  farewell(conn,peer);
  guestInput.clear();world.remoteInput=neutralInput();world.online=false;started=false;acc=0;netSendAcc=0;netBroadcastAcc=0;netEvents.length=0;
  networkStatus(message,error);$('room3dLabel').textContent='';$('host3d').classList.remove('hide');$('join3d').classList.remove('hide');$('room3d').classList.remove('hide');$('leave3d').classList.add('hide');
  refreshSelect();
}
let padState=readPad(null),activePad=null,padSuspended=false;
function serialInput(){
  const x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
  const z=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
  if(guide.open)return neutralInput();
  return {x:x||z?x:padState.x,z:x||z?z:padState.z,guard:keys.has('KeyR')||!!padState.b[4]};
}
function pollPad(){
  if(document.hidden||padSuspended||document.activeElement?.matches('input,textarea,select')){
    if(activePad)release();
    return;
  }
  let device;
  try{device=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected&&p.mapping==='standard');}catch{return;}
  if(!device&&!activePad)return;
  if(activePad&&device?.index!==activePad.index)release();
  activePad=device||null;padState=readPad(device,padState);
  const s=padState;
  if(!device)return;
  if(s.commands.length||s.start||s.help||s.direction)unlockAudio();
  if(studio.open){studio.pad(s);return;}
  if(guide.open){
    if(s.help||s.back||s.start)guide.close();
    else if(s.direction==='ArrowLeft'||s.direction==='ArrowRight'){
      const pages=['keyboard','touch','pad','manual'];
      guidePage(pages[(pages.indexOf(guide.dataset.page)+(s.x>0?1:3))%4]);
    }else guideScroll.scrollTop+=s.z*11;
    return;
  }
  if(legend.open){if(s.back)$('legendBack').click();return;}
  if(chart.open){if(s.confirm||s.start)$('sail').click();else if(s.back)$('chartBack').click();return;}
  if($('result').open){if(s.start||s.confirm)$('playAgain').click();else if(s.back)$('resultMenu').click();return;}
  if(s.help||s.start&&selectHidden()){openGuide();padState=s;activePad=device;guidePage('pad');return;}
  if(!selectHidden()){
    if(s.commands.includes('HeavyDown')){$('itemPractice').click();return;}
    const code=s.direction||(s.start||s.confirm?'Enter':'');
    if(code)selectKey({code,target:document.body,preventDefault(){}});
    return;
  }
  if((s.x||s.z)&&world.training)started=true;
  for(const cmd of s.commands)action(cmd);
}
function applyAction(p,code,data={}){if(world.intro>0||world.roundOver>0||world.cinema||world.card||world.clash&&code!=='KeyJ')return;const input=data.input||serialInput();if(code==='Awaken')manualRush(world,p);if(code==='KeyQ')toggleAim(p);if(code==='Space')jump(p,input);if(['KeyJ','KeyU','HeavyDown','HeavyUp','CancelHold','KeyT'].includes(code))battleInput(world,p,code,input);if(code==='KeyI')grab(world,p,input);if(code==='KeyK')bomb(world,p);if(code==='KeyL')skill(world,p,data.level||1);if(code==='ShiftLeft'||code==='ShiftRight')dodge(p);if(code==='Sprint')sprint(p);}
// The second seat fell silent: freeze the match and keep the seat, instead of ending the game over a network hiccup.
function guestDropped(conn){
  if(netRole!=='host'||netConn!==conn)return;
  netConn=null;try{conn.close();}catch{}
  guestInput.clear();world.remoteInput=neutralInput();battleInput(world,world.fighters[1],'CancelHold');
  hold.begin(performance.now());release();networkStatus('朋友掉线了 · 正在等待重连',true);
}
function guestLeft(message='朋友已离开，等待重新加入'){
  const conn=netConn;netConn=null;hold.clear();linkKey='';if(conn)farewell(conn);
  guestInput.clear();world.remoteInput=neutralInput();world.online=false;started=false;networkStatus(message);
  $('room3dLabel').textContent='房间 '+netRoom+' · 发给朋友';
  if(!world.ended)showSelect();else refreshSelect();
}
function bindHostConnection(conn){
  let seated=false;
  conn.on('data',data=>{
    if(!data||typeof data!=='object')return;
    if(!seated){
      if(data.t!=='hello')return;
      const verdict=admitGuest({linked:!!netConn,held:hold.active,key:linkKey},data);
      if(verdict==='reject'){conn.send({t:'reject',reason:'房间已有玩家'});setTimeout(()=>conn.close(),250);return;}
      const old=netConn;seated=true;netConn=conn;watch.start(performance.now());guestInput.clear();
      if(old)try{old.close();}catch{}
      if(verdict==='join')linkKey=Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('');
      conn.send({t:'welcome',you:1,room:netRoom,key:linkKey});$('room3dLabel').textContent='房间 '+netRoom;
      if(verdict==='resume'){
        hold.begin(performance.now());hold.resume(performance.now());   // also when the old channel had not been declared dead yet
        world.remoteInput=neutralInput();networkStatus('朋友已重连 · 联机对战');sendSnapshot();return;
      }
      guestPartner=ASSIST_ROLES.includes(data.partner)?data.partner:'auto';guestChar=CHARACTERS[data.char]?data.char:'guardian';world.online=true;world.training=false;networkStatus('朋友已加入 · 联机对战');hideSelect();reset();return;
    }
    if(netConn!==conn)return;
    watch.heard(performance.now());
    if(data.t==='bye'){guestLeft();return;}
    if(!sameRound(world,data))return;
    if(data.t==='input'){guestFilming=data.filming===true;guestInput.receive(data.input,performance.now());world.remoteInput=guestInput.read(performance.now());}
    else if(data.t==='action'&&data.code&&!world.ended&&!document.hidden&&!hold.active)applyAction(world.fighters[1],data.code,{...data,input:cleanInput(data.input)});
    else if(data.t==='rematch'){voteRematch(world,1,data.round);if(agreed())reset();else sendSnapshot();}
  });
  conn.on('close',()=>guestDropped(conn));conn.on('error',()=>guestDropped(conn));
}
async function create3DRoom(){
  if(netRole!=='solo')return;
  const token=beginConnection();if(token===null)return;
  networkStatus('正在创建房间…');
  try{
    await loadPeerJS();if(!connectionAttempt.current(token))return;
    netRole='host';netRoom=roomCode();
    const peer=new Peer('gb3d-room-'+netRoom,{host:'0.peerjs.com',port:443,path:'/',secure:true,debug:0});netPeer=peer;
    let listed=false;   // 'open' fires again after the signalling socket reconnects
    peer.on('open',()=>{if(netPeer!==peer||listed)return;listed=true;finishConnection(token);networkStatus('等待朋友加入');$('room3dLabel').textContent='房间 '+netRoom+' · 发给朋友';$('host3d').classList.add('hide');$('join3d').classList.add('hide');$('room3d').classList.add('hide');refreshSelect();});
    peer.on('connection',conn=>{if(netPeer===peer)bindHostConnection(conn);else conn.close();});
    peer.on('error',()=>{if(netPeer===peer&&!listed)closeNetwork('房间创建失败，请重试',true);});   // later errors are the signalling socket's: the match itself runs peer to peer, and linkTick() re-registers the room
  }catch(_){if(connectionAttempt.current(token))closeNetwork('联机组件加载失败，请重试',true);}
}
async function join3DRoom(){
  if(netRole!=='solo')return;
  const room=$('room3d').value.trim().toUpperCase();if(!/^[A-Z2-9]{4}$/.test(room)){networkStatus('请输入四位房间码',true);return;}
  const token=beginConnection();if(token===null)return;
  networkStatus('正在加入 '+room+'…');
  try{
    await loadPeerJS();if(!connectionAttempt.current(token))return;netRole='guest';netRoom=room;localPlayerId=1;acc=0;refreshSelect();
    dialHost(token);
  }catch(_){if(connectionAttempt.current(token))closeNetwork('联机组件加载失败，请重试',true);}
}
// One attempt to reach the host. Without a seat a failure ends the join; with one, hostLost() tries again until the hold runs out.
let receivedState=false;
function dialHost(token=null){
  const peer=new Peer(undefined,{host:'0.peerjs.com',port:443,path:'/',secure:true,debug:0});netPeer=peer;dialledAt=performance.now();
  let conn=null;
  const fail=message=>{if(netPeer!==peer)return;if(seat)hostLost();else closeNetwork(message,true);};
  peer.on('open',()=>{
    if(netPeer!==peer||conn)return;
    conn=peer.connect('gb3d-room-'+netRoom,{reliable:true});
    conn.on('open',()=>{if(netPeer!==peer)return;netConn=conn;watch.start(performance.now());conn.send({t:'hello',char:selection.p1,partner:selection.partners[0],resume:seat?.key});});
    conn.on('data',data=>{
      if(netConn!==conn||!data||typeof data!=='object')return;
      watch.heard(performance.now());
      if(data.t==='reject'){const playing=receivedState;closeNetwork(data.reason||'房间无法加入',true);if(playing)leaveMatch();return;}
      if(data.t==='bye'){const ended=world.ended;closeNetwork('房主已离开，可重新加入房间',true);if(!ended)leaveMatch();return;}
      if(data.t==='welcome'){
        if(typeof data.key==='string')seat={room:netRoom,key:data.key};
        world.online=true;networkStatus('联机 · 等待同步');$('room3dLabel').textContent='已加入房间 '+netRoom;$('host3d').classList.add('hide');$('join3d').classList.add('hide');$('room3d').classList.add('hide');$('leave3d').classList.remove('hide');
      }
      else if(data.t==='state'&&data.state)receiveState(data,token);
    });
    conn.on('close',()=>{if(netConn===conn)fail('房主已离开，可重新加入房间');});
    conn.on('error',()=>fail('连接异常，请重新加入'));
  });
  peer.on('error',()=>{if(conn?.open)return;fail('找不到房间，请检查房间码');});   // with the channel open, only the signalling socket failed: play on
}
function receiveState(data,token){
  if(token!==null)finishConnection(token);
  const first=!receivedState,returning=hold.active,nextRound=data.state.round||0,oldRound=world.round||0;
  if(!first&&(nextRound<oldRound||(nextRound===oldRound&&data.state.tick<world.tick)))return;
  const newRound=first||nextRound!==oldRound,queued=newRound?[]:world.events;
  world=data.state;world.events=[...queued,...(data.state.events||[])];world.online=true;started=Boolean(data.started);receivedState=true;
  hold.clear();seatTries=0;hostHold=data.hold||'idle';
  if(newRound){const cut=studio.open;studio.close();clearVisualEffects();if(cut){announce('朋友开了新一局 · 视频打完再生成');calloutTime=3.4;}$('result').close();endHold=0;pendingEndWinner=null;keys.clear();acc=0;hideSelect();sendNet({t:'input',round:nextRound,input:neutralInput()});}
  // The 'end' event may have been lost with the old channel, or with the old page.
  if((first||returning)&&world.ended&&!$('result').open&&!world.events.some(e=>e.type==='end'))showResult(world.winner);
  networkStatus(data.paused?'房主切到后台 · 对局暂停':'联机 · 已连接');
}
function hostLost(){
  const conn=netConn,peer=netPeer;netConn=null;netPeer=null;try{conn?.close();}catch{}try{peer?.destroy();}catch{}
  hold.begin(performance.now());dialledAt=0;release();hostHold='';networkStatus('连接中断 · 正在重连',true);
  clearTimeout(seatTimer);seatTimer=setTimeout(()=>{if(netRole==='guest'&&seat&&!netPeer)dialHost();},retryDelay(seatTries++));
}
function leaveMatch(){keys.clear();clearVisualEffects();showSelect();}
// Reloaded (or discarded by the phone) in the middle of a match: take the seat back without typing the room code.
async function resumeSeat(){
  let ticket=null;try{ticket=readTicket(sessionStorage.getItem(TICKET),Date.now());}catch{}
  if(!ticket)return;
  const token=beginConnection();if(token===null)return;
  connectionAttempt.finish(token);clearTimeout(connectionTimer);connectionTimer=null;
  netRole='guest';netRoom=ticket.room;localPlayerId=1;seat=ticket;refreshSelect();hold.begin(performance.now());networkStatus('正在回到房间 '+ticket.room+'…');
  try{await loadPeerJS();if(seat===ticket)dialHost();}catch{if(seat===ticket)closeNetwork('联机组件加载失败，请重试',true);}
}
// Runs on a timer, not on frames: a page in the background draws nothing but still has to answer.
function linkTick(){
  if(netRole==='solo')return;
  const now=performance.now();
  if(netConn?.open){
    sendNet({t:'ping'});
    if(watch.lost(now)){if(netRole==='host')guestDropped(netConn);else if(seat)hostLost();}
    else if(seat)try{sessionStorage.setItem(TICKET,JSON.stringify({...seat,at:Date.now()}));}catch{}
  }else if(netRole==='guest'&&seat&&netPeer&&dialledAt&&now-dialledAt>9000)hostLost();   // this attempt hangs: start another
  if(netRole==='host'&&netPeer?.disconnected&&!netPeer.destroyed&&now-revivedAt>3000){revivedAt=now;try{netPeer.reconnect();}catch{}}   // stay reachable under the room code
  if(hold.tick(now)==='expired'){
    if(netRole==='host')guestLeft('朋友没有回来，房间仍然开着');
    else{closeNetwork('重连超时，可以重新加入房间',true);leaveMatch();}
  }
}
setInterval(linkTick,1000);
addEventListener('pagehide',()=>{if(netRole==='host'&&netConn?.open)try{netConn.send({t:'bye'});}catch{}});
let holdKey='';
function drawHold(){
  const now=performance.now(),mine=hold.active,waiting=mine?hold.phase==='waiting':hostHold==='waiting',on=netRole!=='solo'&&(mine||hostHold==='waiting'||hostHold==='resuming');
  const key=on?(waiting?'w'+hold.seconds(now):'r')+netRole:'';if(key===holdKey)return;holdKey=key;
  $('netHold').hidden=!on;if(!on)return;
  $('netHold').dataset.phase=waiting?'waiting':'resuming';
  $('netHoldTitle').textContent=waiting?(netRole==='host'?'朋友掉线了':'连接中断'):'已重连！';
  $('netHoldText').textContent=waiting?`${netRole==='host'?'对局已暂停，正在等朋友回来':'对局已暂停，正在自动重连'} · ${hold.seconds(now)} 秒`:'准备，马上继续';
}
$('netHoldLeave').onclick=()=>{if(netRole==='host')guestLeft('已结束等待，房间仍然开着');else{closeNetwork('已退出房间');leaveMatch();}};
function networkAction(code,data){if(netRole==='guest'){sendNet({t:'action',round:world.round||0,code,...data});return false;}return true;}
$('host3d').onclick=create3DRoom;$('join3d').onclick=join3DRoom;$('leave3d').onclick=()=>{closeNetwork();reset();};

// ---- Props, effects and sound ----
function bonusArt(g){
  const spicy=new THREE.Group(),boots=new THREE.Group();g.add(spicy,boots);
  sphere(.32,'#ea3c20',spicy,-.07,.47,0).scale.set(1.2,.95,1);
  cylinder(.065,.065,.62,'#fff7cc',spicy,.29,.58,0).rotation.z=-1.15;
  for(const s of [-1,1]){
    sphere(.097,'#fff7cc',spicy,.57,.69+s*.06,0);
    box(.042,.4,.04,'#70212b',spicy,.13*s,.49,.27).rotation.z=-.52;
    const boot=new THREE.Group();boots.add(boot);boot.position.set(.22*s,0,0);
    cylinder(.15,.13,.36,'#1cbaba',boot,0,.58,0,8);
    cylinder(.176,.176,.09,'#fce465',boot,0,.76,0,8);
    box(.32,.2,.48,'#155483',boot,0,.34,.09);
    for(let i=0;i<3;i++)cylinder(.13,.13,.045,'#fce465',boot,0,.09+i*.065,.06,8).rotation.x=.14;
  }
  for(let i=-1;i<=1;i++)cone(.12,i?.28:.48,'#ffb12b',spicy,i*.16,.86,0,6).rotation.z=-.35;
  ink(spicy,.025);ink(boots,.02);
  return {spicy,boots};
}
function punchTrap(e){
  const glove=new THREE.Group();glove.position.set(e.x,e.y,e.z);
  glove.rotation.y=Math.atan2(e.fx,e.fz);
  for(let i=0;i<6;i++)cylinder(.19,.19,.08,'#c0cdda',glove,0,.18,.26*i,10).rotation.x=1.4;
  cylinder(.39,.39,.3,'#ffd553',glove,0,.17,1.47,12).rotation.x=Math.PI/2;
  sphere(.6,'#ec283b',glove,0,.22,2.06).scale.set(1,.96,1.16);
  sphere(.31,'#b71b34',glove,.41,.02,1.92);
  ink(glove,.035);scene.add(glove);
  effects.push({m:glove,life:.42,max:.42,glove:true});
}
function bonusFx(p,m,dt){
  if(p.hp<=0||world.cinema||world.ended||world.roundOver)return;
  if(p.bootTime>0&&p.y>=0){
    m.bootTick=(m.bootTick||0)-dt;
    if(m.bootTick<=0){
      m.bootTick=reduceMotion?.55:.25;
      for(const s of [-1,1])starBurst({x:p.x+p.fz*s*.35,y:p.y+.23,z:p.z-p.fx*s*.35},.26,'#5afaff',0,.23);
    }
  }
  if(p.spicyTime<=0)return;
  m.fireTick=(m.fireTick||0)-dt;
  if(m.fireTick>0)return;
  m.fireTick=reduceMotion?.085:.028;
  const mouth=m.mouthPos??=new THREE.Vector3();
  const scan=m.glb?.tripoSway?.body;
  if(scan&&m.glb.lipIndex!==undefined){
    // Refresh both the bones and the skinned mesh inverse bind matrix
    // before sampling. The render pass (normally doing this) runs later.
    m.root.updateMatrixWorld(true);
    scan.getVertexPosition(m.glb.lipIndex,mouth).applyMatrix4(scan.matrixWorld);
  }else mouth.set(p.x+p.fx*.35,p.y+2.35,p.z+p.fz*.35);
  const {x,y,z}=mouth;
  for(let j=0;j<3;j++){
    const offset=(j-1)*.22;
    const a=fxMesh(smokeGeo,['#fd3d16','#ff8219','#ffea71'][j],scene,x,y,z,.93,false);
    const r=j===1?.2:.12;
    a.scale.setScalar(r);
    effects.push({m:a,jet:r,life:.26,max:.26,keepGeo:true,
      v:new THREE.Vector3(p.fx*20-p.fz*offset*3,(j-1)*1.55,p.fz*20+p.fx*offset*3)});
  }
  const puff=fxMesh(smokeGeo,'#554153',scene,p.x,y+.55,p.z,.56,false);
  effects.push({m:puff,smoke:.23,life:.44,max:.44,keepGeo:true,v:new THREE.Vector3(-p.fx,1.8,-p.fz)});
}
function containerModel(){const g=new THREE.Group(),crate=new THREE.Group(),barrel=new THREE.Group(),chest=new THREE.Group(),keg=new THREE.Group();const anchor=new THREE.Group();g.add(crate,barrel,chest,keg,anchor);{const iron='#4a5360',rope='#c9a96a';cylinder(.09,.1,1.5,iron,anchor,0,.78,0,8);cylinder(.07,.07,.9,iron,anchor,0,1.3,0,8).rotation.z=Math.PI/2;const ring=new THREE.Mesh(new THREE.TorusGeometry(.16,.04,6,12),new THREE.MeshToonMaterial({color:rope}));ring.position.set(0,1.58,0);anchor.add(ring);const arms=new THREE.Mesh(new THREE.TorusGeometry(.55,.09,8,18,Math.PI),new THREE.MeshToonMaterial({color:iron}));arms.position.set(0,.2,0);arms.rotation.z=Math.PI;anchor.add(arms);cone(.14,.3,iron,anchor,-.55,.18,0,5).rotation.z=.4;cone(.14,.3,iron,anchor,.55,.18,0,5).rotation.z=-.4;sphere(.2,iron,anchor,0,.05,0,8);}cylinder(.46,.5,.95,'#a4352a',keg,0,.48,0);for(const y of [.14,.82])cylinder(.52,.52,.1,'#2c2f36',keg,y,y,0).position.set(0,y,0);sphere(.2,'#f4efe0',keg,0,.5,.44,8).scale.set(1,1.1,.3);sphere(.05,'#2c2f36',keg,-.07,.52,.55,5);sphere(.05,'#2c2f36',keg,.07,.52,.55,5);cylinder(.025,.025,.3,'#6a4a2a',keg,0,1.08,0,5);const fuse=sphere(.07,'#ffb347',keg,0,1.26,0,6);fuse.userData.fuse=true;box(.95,.95,.95,'#c08a50',crate,0,.48,0);for(const y of [.1,.85])box(1.02,.11,1.02,'#5e4636',crate,0,y,0);const slat=box(1.13,.12,.06,'#ecc080',crate,0,.5,.5);slat.rotation.z=.7;cargo(crate);cylinder(.43,.48,.95,'#a86a3c',barrel,0,.48,0);for(const y of [.16,.78])cylinder(.48,.48,.09,'#3d4650',barrel,0,y,0);box(1.14,.64,.84,'#8f4c22',chest,0,.34,0);box(1.18,.1,.88,'#f0b83a',chest,0,.64,0);const dome=cylinder(.43,.43,1.14,'#e8ab32',chest,0,.68,0,12);dome.rotation.z=Math.PI/2;dome.scale.set(1,1,.88);for(const sx of [-.38,.38]){box(.11,.68,.88,'#ffd866',chest,sx,.36,0);const arch=cylinder(.455,.455,.11,'#ffd866',chest,sx,.69,0,12);arch.rotation.z=Math.PI/2;arch.scale.set(1,1,.88);}box(.24,.3,.1,'#fff2a6',chest,0,.58,.44);sphere(.045,'#2c2218',chest,0,.56,.49,6);const eyes=new THREE.Group();chest.add(eyes);
  for(const s of [-1,1]){
    box(.22,.082,.06,'#48153a',eyes,.24*s,.83,.39).rotation.z=s*.42;
    box(.095,.065,.06,'#ff3030',eyes,.25*s,.806,.417);
  }
  ink(g,.035);g.userData={crate,barrel,chest,eyes,keg,anchor,kind:''};return g;}
function setContainerKind(g,kind){if(g.userData.kind===kind)return;g.userData.kind=kind;g.userData.crate.visible=kind==='crate';g.userData.barrel.visible=kind==='barrel';g.userData.chest.visible=kind==='chest'||kind==='mimicChest';g.userData.eyes.visible=kind==='mimicChest';g.userData.keg.visible=kind==='keg';g.userData.anchor.visible=kind==='anchor';}
const crateModels=world.crates.map(c=>{const g=containerModel();g.position.set(c.x,0,c.z);setContainerKind(g,c.kind);scene.add(g);return g;});
const bombModels=new Map(),cloudModels=new Map(),propModels=new Map(),cannonModels=new Map(),shotModels=new Map(),assistModels=new Map(),effects=[],pickupModels=[];
function makeStickyVisual(){
  const g=new THREE.Group();
  sphere(.27,'#c92a22',g,0,0,0,14);
  const band=cylinder(.285,.285,.11,'#ffd24a',g,0,0,0,14);band.rotation.z=.18;
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2,sp=cone(.065,.18,'#2c2f38',g,Math.cos(a)*.25,0,Math.sin(a)*.25,6);sp.rotation.z=-Math.cos(a)*Math.PI/2;sp.rotation.x=Math.sin(a)*Math.PI/2;}
  cylinder(.07,.09,.12,'#2c2f38',g,0,.26,0,8);
  const beacon=fxMesh(new THREE.SphereGeometry(.12,10,8),'#ff4a3a',g,0,.38,0,.95,true);
  ink(g,.028);g.userData={beacon,beep:0,spark:0};return g;
}
const stickyHeads=[0,1,2,3].map(()=>{const g=makeStickyVisual();g.visible=false;scene.add(g);return g;});
const particleGeo=new THREE.IcosahedronGeometry(.1,0);
function particles(e,color,count=18){for(let i=0;i<count;i++){const m=mesh(particleGeo,color,scene,e.x,e.y,e.z);const v=new THREE.Vector3((Math.random()-.5)*8,Math.random()*6,(Math.random()-.5)*8);effects.push({m,life:.45,max:.45,v,shared:true});}}
function ringEffect(e,color,radius=2.8,life=.4,delay=0){const m=new THREE.Mesh(new THREE.RingGeometry(radius*.8,radius,48),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.85,side:THREE.DoubleSide,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(e.x,e.y,e.z);m.visible=delay<=0;scene.add(m);effects.push({m,life,max:life,grow:true,delay});}
// Comic star burst: the signature PS2-anime hit spark.
function starBurst(e,size=1.5,color='#ffffff',delay=0,life=.2){const s=starSprite(color);s.position.set(e.x+(Math.random()-.5)*.2,e.y,e.z+(Math.random()-.5)*.2);s.material.rotation=Math.random()*Math.PI;s.visible=delay<=0;scene.add(s);effects.push({m:s,life,max:life,star:size,delay});}
const dustGeo=new THREE.SphereGeometry(.22,8,6),streakGeo=new THREE.BoxGeometry(.07,.07,1.3);
function dust(x,y,z,count=6,spread=1){const color='#fff8ec';for(let i=0;i<count;i++){const m=fxMesh(dustGeo,color,scene,x+(Math.random()-.5)*spread*.6,y+.15,z+(Math.random()-.5)*spread*.6,.85,false);const a=Math.random()*Math.PI*2,sp=1.2+Math.random()*2*spread;effects.push({m,life:.45,max:.45,v:new THREE.Vector3(Math.cos(a)*sp,.8+Math.random()*1.4,Math.sin(a)*sp),puff:true,keepGeo:true});}}
// Speed lines trailing a fighter who was knocked flying.
function streak(p){for(let i=0;i<2;i++){const m=fxMesh(streakGeo,'#ffffff',scene,p.x+(Math.random()-.5)*.6,p.y+.6+Math.random()*1.2,p.z+(Math.random()-.5)*.6,.8,false);m.lookAt(m.position.x+p.vx,m.position.y+p.vy*.3,m.position.z+p.vz);effects.push({m,life:.2,max:.2,keepGeo:true});}}
// Two-layer crescent (color + white edge) that sweeps open; vertical for launchers and slams.
function slashArc(e,color,inner,outer,life=.2){const rot=-Math.atan2(e.fz,e.fx),vertical=e.attackType==='upper'||e.attackType==='slam';for(const [a,b,c,o] of [[inner,outer,color,.85],[outer-.14,outer+.06,'#ffffff',.95]]){const m=new THREE.Mesh(new THREE.RingGeometry(a,b,32,1,-1.25,2.5),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,side:THREE.DoubleSide,depthWrite:false}));if(vertical)m.rotation.set(0,rot,0);else m.rotation.set(-Math.PI/2,0,rot);m.position.set(e.x,e.y+(vertical?-.3:0),e.z);scene.add(m);effects.push({m,life,max:life,sweep:true});}}
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
// Reuse ten small canvases near a possible finish. Capture only the local
// WebGL image, never replay inputs, network messages or audio.
const leadIn=[],highlights=[];
let leadTimer=0;
let sampleAt=-1,playback=null;
function clearHighlight(){
  leadIn.length=highlights.length=0;leadTimer=0;sampleAt=-1;
  clearInterval(playback);playback=null;
  $('replay').hidden=$('replayScreen').hidden=true;
}
function drawBattle(dt){
  renderer.render(scene,camera);
  const before=sampleAt<0;
  if(before){
    if(reduceMotion||!started||world.bonus||world.training||world.ended||world.intro||world.roundOver)return;
    if(!world.fighters.some(p=>p.hp>0&&p.hp<=45&&p.lives<=1)){
      leadIn.length=0;leadTimer=0;return;
    }
    if((leadTimer-=dt)>0)return;
    leadTimer=1/12;
  }else if((sampleAt-=dt)>0)return;
  const src=renderer.domElement,frame=before&&leadIn.length===10?leadIn.shift():document.createElement('canvas');
  if(frame.width!==480){frame.width=480;frame.height=270;}
  const g=frame.getContext('2d'),scale=Math.min(frame.width/src.width,frame.height/src.height);
  const w=src.width*scale,h=src.height*scale;
  g.fillStyle='#1e1209';g.fillRect(0,0,480,270);
  g.drawImage(src,(480-w)/2,(270-h)/2,w,h);
  if(before){leadIn.push(frame);return;}
  highlights.push(frame);
  sampleAt=highlights.length<leadIn.length+14?1/15:-1;
}
$('replay').onclick=()=>{
  if(!highlights.length)return;
  audio.play('ui');
  const screen=$('replayScreen'),g=screen.getContext('2d');
  clearInterval(playback);
  let i=0;
  screen.hidden=false;
  g.drawImage(highlights[i++],0,0);
  playback=setInterval(()=>{
    if(i===highlights.length||!$('result').open){
      clearInterval(playback);playback=null;screen.hidden=true;return;
    }
    g.drawImage(highlights[i++],0,0);
  },115);
};
// Impacts pulse the frame edges, leaving the camera and stage stationary.
function impactPulse(amount){
  if(reduceMotion||amount<.18)return;
  const edge=$('impactEdge');edge.style.opacity=String(Math.min(.55,amount));
  edgeTimer=.065;
}
let edgeTimer=0;
const comboState=[{count:0,tick:-1e9},{count:0,tick:-1e9}];
function resetCombos(){
  comboState.forEach((s,i)=>{s.count=0;s.tick=-1e9;$('combo'+i).classList.remove('show');});
}
function comboHit(e){
  if(world.brawl||e.guarded||e.attacker!==1-e.id)return;
  const a=e.attacker,s=comboState[a];
  comboState[e.id].count=0;$('combo'+e.id).classList.remove('show');
  s.count=world.tick-s.tick<130?s.count+1:1;s.tick=world.tick;
  if(s.count<2)return;
  const el=$('combo'+a);el.querySelector('b').textContent=s.count;
  el.querySelector('span').textContent=s.count>=7?'GRAND!!':s.count>=5?'GREAT!':s.count>=3?'NICE!':'HITS!';
  el.classList.remove('pop');void el.offsetWidth;el.classList.add('show','pop');
}
const sole=new THREE.CircleGeometry(1,12),drop=new THREE.SphereGeometry(.055,6,4);
function bootFx(at,p,yaw){
  if(world.stage==='snow'){
    const m=fxMesh(sole,'#395886',scene,at.x,at.y,at.z,.48,false);
    m.rotation.set(-Math.PI/2,yaw,0,'YXZ');m.scale.set(.145,.285,1);
    effects.push({m,keepGeo:true,fadeSlow:true,op:.48,life:1.8,max:1.8});
  }else if(world.stage==='port'&&(p.running||world.waveTime>0)){
    for(const side of [-1,1]){
      const m=fxMesh(drop,'#b5f3ff',scene,at.x,at.y,at.z,.85);
      m.scale.y=1.6;
      const v=new THREE.Vector3(side*p.fz-p.fx,1.9,-side*p.fx-p.fz);
      effects.push({m,v,keepGeo:true,life:.23,max:.23});
    }
  }else if(world.stage==='desert'||p.running)dust(at.x,at.y,at.z,p.running?3:1,.44);
}
// Heels dragged over the deck: puffs from under the leading boot, thrown the way he slides.
function skidFx(g,p,dt){
  g.skidT=(g.skidT||0)-dt;if(g.skidT>0)return;g.skidT=reduceMotion?.1:.03;
  const v=Math.hypot(p.vx,p.vz),dx=v>.5?p.vx/v:p.fx,dz=v>.5?p.vz/v:p.fz,reach=.27*g.tripoCfg.scale;
  dust(p.x+dx*reach,p.y,p.z+dz*reach,2,.5);
  for(const e of effects.slice(-2))if(e.v){e.v.x=e.v.x*.5+dx*2.6*g.skid;e.v.z=e.v.z*.5+dz*2.6*g.skid;}
}
// A heavy blow on the guard: the rear heel ploughs low tails of dust out of the deck and throws them backwards, clear of the shoe.
function digIn(g,p,dt,slide){
  g.digT=(g.digT||0)-dt;if(g.digT>0)return;g.digT=reduceMotion?.1:.033;
  const [dx,dz]=g.slideDir||[p.fx,p.fz],at=new THREE.Vector3(p.x-dx*(slide+.9),p.y,p.z-dz*(slide+.9)),b=new THREE.Vector3();let far=Infinity;
  g.root.updateWorldMatrix(true,true);   // the rear ankle is the hindmost bone close above the deck
  for(const bone of Object.values(g.bones)){b.setFromMatrixPosition(bone.matrixWorld);const d=b.x*dx+b.z*dz,up=b.y-p.y;if(up>.12&&up<.42&&d<far){far=d;at.copy(b);}}
  // one tail: a flat drop lying on the deck, thin at the heel (0), round and lumpy behind
  const tail=digIn.tail??=new THREE.LatheGeometry([[0,0],[.028,.05],[.046,.11],[.05,.16],[.075,.21],[.084,.26],[.078,.30],[.094,.35],[.088,.40],[.056,.44],[0,.46]].map(v=>new THREE.Vector2(...v)),10).rotateZ(-Math.PI/2).scale(1,.7,1);
  const side=(g.digSide=-(g.digSide||1))*(.04+Math.random()*.24),turn=Math.atan2(dz,-dx)+side,cos=Math.cos(turn),sin=-Math.sin(turn),v=2+Math.random()*1.6;
  const m=fxMesh(tail,'#fff8ec',scene,at.x-dx*.04,p.y+.02,at.z-dz*.04,.5,false);m.rotation.y=turn;m.renderOrder=1;   // over the ring at his feet
  effects.push({m,life:.34,max:.45,v:new THREE.Vector3(cos*v,0,sin*v),puff:true,keepGeo:true});
}
// What just landed on somebody's guard; his model shows it on the next frame.
function onShield(e,id){const p=world.fighters[id],[ahead,up]=guardLook(p?.char).spot,d=ahead+(e.type==='parry'?.95:0);return p?{...e,x:e.x+p.fx*d,y:p.y+up,z:e.z+p.fz*d}:e;}
function noteGuard(e,kind){const m=models[e.id];if(m)m.guardNews=kind;stopStroke(e.id);}
// The stroke of a blocked blow dies at the guard; at full length it would run on through the body behind it.
function stopStroke(id){const p=world.fighters[id];if(!p)return;let mine=null,near=3.4;   // the nearest stroke that comes at him: others close by may be hitting somebody else
  for(const e of effects)if(e.stroke&&!e.spin&&e.owner!==id&&e.life>.06){const m=e.m,dx=p.x-m.position.x,dz=p.z-m.position.z,d=Math.hypot(dx,dz);if(d<near&&dx*Math.cos(m.rotation.y)-dz*Math.sin(m.rotation.y)>.3*d){near=d;mine=e;}}
  if(mine)mine.life=.06;
}
const fxState=[0,1,2,3].map(()=>({grounded:true,t:0}));
const audio=createAudio();
// Legacy beeps are replaced by the synthesised effects in eventSound(); tone() stays so old call sites are harmless.
function tone(){}
function unlockAudio(){audio.unlock();}
const SOUND_ZOOM=new Set(['skillCharge']);
function c_stageCheer(){stage?.crowd?.cheer(1,2);}
function crowdReact(e){
  const c=stage?.crowd;if(!c)return;
  switch(e.type){
    case 'hit':if(!e.guarded){if(e.damage>=18)c.cheer(.7,1.2);else if((e.id===0||e.id===1)&&comboState[1-e.id].count>=3)c.cheer(.5+Math.min(.3,comboState[1-e.id].count*.04),1.4);}break;
    case 'parry':c.cheer(.6,1);break;
    case 'skill':c.cheer(e.level>=3?1:.8,e.level>=3?2.4:1.6);break;
    case 'spike':case 'launch':c.cheer(.55,1);break;
    case 'explosion':case 'pieceCrash':case 'assistCall':c.cheer(.65,1.2);break;
    case 'stickyPass':c.cheer(.55,1);break;
    case 'lifeLost':case 'eliminated':c.cheer(.9,2);break;
    case 'ko':c.cheer(1,3.2);break;
  }
}
const P2=(n,e)=>audio.play(n,{x:e.x});
function eventSound(e){
  crowdReact(e);
  const P=(n,o)=>audio.play(n,{x:e.x,...o});
  switch(e.type){
    case 'hit':{if(e.guarded)break;const lv=e.damage>=18?2:e.damage>=10?1:0,a=(e.id===0||e.id===1)?comboState[1-e.id]:null;P('hit',{level:lv,combo:a?.count||0});break;}
    case 'guard':P('block');break;
    case 'parry':P('parry');audio.dip(.5);break;
    case 'guardBreak':P('guardBreak');break;
    case 'slash':if(e.attackType==='light'||e.attackType==='air')P('jabSwing',{char:e.char});else P('whoosh',{heavy:['slam','heavy','upper'].includes(e.attackType)});break;
    case 'heavy':P(({swordsman:'slashWave',guardian:'shieldThrow',brawler:'rubber',gunner:'whoosh',cook:'whirl',stormcaller:'whoosh'})[e.char]||'whoosh',{heavy:true});break;
    case 'shieldBash':P('whoosh',{heavy:true});break;
    case 'launch':P('launch');break;
    case 'spike':P('spike');break;
    case 'groundBounce':P('land',{power:.9});break;
    case 'spring':P('bounce');break;
    case 'rockWarn':case 'hazardWarn':case 'waveWarning':P('warn',{k:1});break;
    case 'rockImpact':P('rock');break;
    case 'snowBurst':P('ice');break;
    case 'shotFire':if(e.style==='wind')P('whirl');else if(e.style==='slash'||e.style==='groundslash')P('slashWave');else if(e.style==='shield')P('shieldThrow');else if(e.char==='gunner'||e.heavy)P('sniper');else P(e.style==='bolt'?'zap':'shot',{bolt:e.style==='bolt'});break;
    case 'shieldCatch':P('shieldCatch');particles(e,'#8fc7ff',8);break;
    case 'shotHit':P('hit',{level:0});break;
    case 'grab':case 'lift':P('grab');break;
    case 'throwStart':P({swordsman:e.high?'whoosh':'whirl',brawler:e.high?'whirl':'whoosh',stormcaller:'zap'}[e.char]||'throw',{heavy:true});break;
    case 'throwHit':P('hit',{level:2});P({guardian:e.high?'block':'crash',brawler:e.high?'throw':'crash',gunner:'sniper',cook:'whoosh',stormcaller:'zap'}[e.char]||'throw',{heavy:true});break;
    case 'grabEscape':P('ui');break;
    case 'propThrow':P('throw');break;
    case 'explosion':P('explosion',{big:e.kind==='cannon'});break;
    case 'cannon':P('cannon');break;
    case 'waveStart':P('splash');break;
    case 'ventWarn':P('warn',{k:2});break;
    case 'ventBurst':P('flame');break;
    case 'skillCharge':P('charge',{level:e.level});break;
    case 'skill':if(e.rush){P('hit',{level:2});break;}P('skill',{level:e.level});audio.dip(e.level>=3?1.4:.6);break;
    case 'ultGo':P({whirlwind:'slashWave',shieldQuake:'shieldThrow',fistStorm:'rubber',flameKick:'whirl'}[e.kind]||'whoosh',{heavy:true});P('skill',{level:3});audio.dip(1.2);break;
    case 'ultMiss':P('whoosh',{heavy:true});break;
    case 'wallBounce':case 'bodyCrash':case 'propBreak':case 'break':if(e.kind==='chest')P('chestOpen');P('wood');break;
    case 'assistCall':P('whistle');break;
    case 'assistAct':if(e.role==='bombard')P('cannon');else if(e.role==='vanguard')P('whoosh',{heavy:true});else P('throw');break;
    case 'stickyAttach':case 'stickyPass':P('stickyStick');break;
    case 'pieceHit':P(e.kind==='ice'?'ice':'wood');break;
    case 'pieceFall':P('warn',{k:2});break;
    case 'pieceCrash':P('crash');break;
    case 'crateLand':P('land',{power:.5});break;
    case 'pickup':case 'heal':P('pickup');break;
    case 'ready':case 'power':P('power');break;
    case 'lifeLost':case 'eliminated':P('ko');audio.dip(1);break;
    case 'recovery':P('whoosh');break;
    case 'fight':P('fight');break;
    case 'ko':P('ko');audio.dip(2.2);setTimeout(()=>audio.play('cheer'),500);break;
  }
}
// ---- Presentation layer: banners, cut-ins, flashes, slow motion and camera focus ----
let calloutTime=0,timeScale=1,slowLeft=0,focusShot=null,bannerKey='',endHold=0,pendingEndWinner=null;
function announce(s){$('callout').textContent=s;calloutTime=1.1;}
function banner(html,kind='',duration=1.1){rolling?.tell('banner',html,kind,duration);const b=$('banner');b.innerHTML=html;b.className='';b.style.setProperty('--dur',duration+'s');void b.offsetWidth;b.className='show '+kind;}
function flash(strength=.25){rolling?.tell('flash',strength);const f=$('flash');f.style.transition='none';f.style.opacity=String(strength);void f.offsetWidth;f.style.transition='opacity .25s';f.style.opacity='0';}
// Manga speed lines burst from the middle of the screen (skipped when the player prefers reduced motion).
function speedLines(strength=.5,seconds=.32){
  if(reduceMotion)return;rolling?.tell('lines',strength,seconds);const el=$('speedlines');el.classList.remove('show');el.style.setProperty('--peak',String(strength));el.style.setProperty('--dur',seconds+'s');void el.offsetWidth;el.classList.add('show');
}
// A comic sound-effect word pops out of the impact and drifts up; at most three at a time keeps big fights readable.
const SFX_COLORS=['#ffe14a','#ffb03a','#ff6a3a','#7fe0ff'];
function sfx(e,word,color=SFX_COLORS[0],size=1){
  if(effects.filter(x=>x.pop).length>=3)return;
  const s=sfxSprite(word,color);s.material.rotation=(Math.random()-.5)*.5;
  if(world.cinema?.level===3){
    // The cinematic supplies a world-space impact height already.
    s.position.set(e.x,world.cinema.ty+3.1,e.z);size*=.7;
  }else s.position.set(e.x+(e.fx??.55)*1.78,e.y+2.22,e.z+.25);
  scene.add(s);
  effects.push({m:s,life:.62,max:.62,pop:[2.45*size,.98*size],v:new THREE.Vector3((Math.random()-.5)*.6,1.1,0),sprite:true,sfx:true});
}
const pick=list=>list[Math.floor(Math.random()*list.length)];
const GUARD_SPARK={swordsman:'#ff8a5a',guardian:'#9fdcff',brawler:'#ffb03a',gunner:'#f0c040',cook:'#ff9a3a',stormcaller:'#ffe27a'};
// ---- Ground effects for thrown and broken things: real debris, fireballs, splashes, scorch marks ----
const debrisGeo=new THREE.BoxGeometry(1,1,1),shardGeo=new THREE.TetrahedronGeometry(1,0),dropGeo=new THREE.SphereGeometry(1,6,5),smokeGeo=new THREE.SphereGeometry(1,10,8);
// Chunks that fly out, spin, hit the floor, bounce once and fade.
function debris(e,colors,count=10,{size=.2,speed=6,geo=debrisGeo,life=1.1,flat=false}={}){
  for(let i=0;i<count;i++){
    const m=fxMesh(geo,pick(colors),scene,e.x,e.y+.2,e.z,1,false);m.material.side=THREE.DoubleSide;
    const s=size*(.6+Math.random()*.9);m.scale.set(flat?s*2.4:s,flat?s*.5:s,s);
    const a=Math.random()*Math.PI*2,sp=speed*(.4+Math.random()*.8);
    effects.push({m,life,max:life,chunk:true,keepGeo:true,v:new THREE.Vector3(Math.cos(a)*sp,2+Math.random()*speed*.7,Math.sin(a)*sp),spin:new THREE.Vector3((Math.random()-.5)*14,(Math.random()-.5)*14,(Math.random()-.5)*14),floor:Math.max(0,e.y-.6)+.08});
  }
}
// Glass, liquid drops and a splat for a bottle that just shattered.
function splash(e,color,glow){
  debris(e,['#dff6ff','#ffffff',glow],7,{size:.11,speed:5.5,geo:shardGeo,life:.9});
  for(let i=0;i<14;i++){
    const m=fxMesh(dropGeo,color,scene,e.x,e.y+.15,e.z,.9,false);const s=.06+Math.random()*.08;m.scale.setScalar(s);
    const a=Math.random()*Math.PI*2,sp=2+Math.random()*4.5;
    effects.push({m,life:.8,max:.8,chunk:true,keepGeo:true,v:new THREE.Vector3(Math.cos(a)*sp,3+Math.random()*4,Math.sin(a)*sp),spin:new THREE.Vector3(),floor:Math.max(0,e.y-.6)+.05});
  }
}
// Small trail left by a thrown item in flight: fuse sparks and smoke, drips, spores or frost.
const coinGeo=new THREE.CylinderGeometry(.13,.13,.04,10),chestLidGeo=new THREE.BoxGeometry(1.16,.28,.86);
// Golden treasure chest jackpot burst: open hoard base, flipping golden lid, skyward light beam and bouncing gold coins!
function chestPopFx(e){
  const fy=Math.max(0,(e.y||.7)-.7);
  const beam=fxMesh(new THREE.CylinderGeometry(.22,.78,4.2,14,1,true),'#ffe26a',scene,e.x,fy+2.1,e.z,.72,true);
  beam.material.side=THREE.DoubleSide;effects.push({m:beam,life:.68,max:.68,op:.72});
  const base=fxMesh(new THREE.BoxGeometry(1.12,.56,.82),'#8f4c22',scene,e.x,fy+.28,e.z,.95,false);
  effects.push({m:base,life:1.15,max:1.15,op:.95,fadeSlow:true});
  const hoard=fxMesh(new THREE.BoxGeometry(.98,.18,.68),'#ffe875',scene,e.x,fy+.56,e.z,.95,true);
  effects.push({m:hoard,life:1.15,max:1.15,op:.95,fadeSlow:true});
  const lid=fxMesh(chestLidGeo,'#f0b83a',scene,e.x,fy+.74,e.z,1,false);
  effects.push({m:lid,life:1.1,max:1.1,chunk:true,keepGeo:true,v:new THREE.Vector3((Math.random()-.5)*2.6,6.8,-1.8+(Math.random()-.5)*1.4),spin:new THREE.Vector3(-9,(Math.random()-.5)*6,(Math.random()-.5)*5),floor:fy+.12});
  for(let i=0;i<14;i++){
    const coin=fxMesh(coinGeo,i%3===0?'#fff4a8':'#ffd447',scene,e.x+(Math.random()-.5)*.45,fy+.62,e.z+(Math.random()-.5)*.35,1,false);
    const a=i/14*Math.PI*2+Math.random()*.3,sp=1.8+Math.random()*3.4;
    effects.push({m:coin,life:1.15,max:1.15,chunk:true,keepGeo:true,v:new THREE.Vector3(Math.cos(a)*sp,4.8+Math.random()*4.2,Math.sin(a)*sp),spin:new THREE.Vector3(10+Math.random()*8,8,12),floor:fy+.06});
  }
  ringEffect({x:e.x,y:fy+.14,z:e.z},'#ffe168',2.6,.42);
  starBurst({x:e.x,y:fy+1.05,z:e.z},2.3,'#fff4a8');
  sfx({x:e.x,y:fy+.7,z:e.z},'开箱!!','#ffe14a',1.1);
}
function trailBit(b){
  const kind=b.kind,spark=kind==='bomb'||kind==='sticky'||kind==='mortar';
  const color=kind==='sticky'?pick(['#ff3b2a','#ffd24a','#ffffff']):spark?pick(['#ffd066','#ff8a2a','#fff2b0']):kind==='poison'?pick(['#72e889','#c6ffa8']):kind==='virus'?pick(['#b66cff','#efcfff']):pick(['#ffffff','#bfe6ff']);
  const m=fxMesh(spark||kind==='virus'?shardGeo:dropGeo,color,scene,b.x+(Math.random()-.5)*.15,b.y+(spark?.35:.05),b.z+(Math.random()-.5)*.15,.95,spark||kind==='slow');
  m.scale.setScalar(spark?.09+Math.random()*.06:.06+Math.random()*.06);
  effects.push({m,life:spark?.32:.5,max:spark?.32:.5,chunk:true,keepGeo:true,v:new THREE.Vector3((Math.random()-.5)*1.2,spark?1.2+Math.random():.4,(Math.random()-.5)*1.2),spin:new THREE.Vector3(5,7,3),floor:-5});
  if(spark&&Math.random()<.5){const puff=fxMesh(smokeGeo,'#5a5c66',scene,b.x,b.y+.25,b.z,.5,false);effects.push({m:puff,life:.6,max:.6,smoke:.3,keepGeo:true,v:new THREE.Vector3(0,.6,0)});}
}
// Each kind of loot gives off its own little effect while it waits on the floor.
function pickupAmbient(m,p,dt){
  const u=m.userData;u.emit-=dt;if(u.emit>0)return;u.emit=.16+Math.random()*.12;
  const x=p.x+(Math.random()-.5)*.5,z=p.z+(Math.random()-.5)*.5,y=(p.y||0)+.3;
  const bit=(geo,color,size,vel,life,additive=false,gravity=false)=>{const b=fxMesh(geo,color,scene,x,y,z,.9,additive);b.scale.setScalar(size);effects.push({m:b,life,max:life,chunk:gravity,smoke:gravity?0:size*1.2,keepGeo:true,v:vel,spin:new THREE.Vector3(3,4,2),floor:-5});};
  const t=p.type;
  if(t==='spicyMeat')bit(smokeGeo,'#ff5838',.12,new THREE.Vector3(0,1,0),.5);
  else if(t==='meat')bit(smokeGeo,'#ffffff',.14,new THREE.Vector3(0,.9,0),.9);
  else if(t==='beer')bit(dropGeo,'#fff0bd',.07+Math.random()*.05,new THREE.Vector3((Math.random()-.5)*.3,1.1,0),.8,false);
  else if(t==='sword')starBurst({x,y:y+.5+Math.random()*.4,z},.55,'#fffbe0',0,.28);
  else if(t==='bomb')bit(shardGeo,'#ffb03a',.08,new THREE.Vector3((Math.random()-.5)*.8,1.6,(Math.random()-.5)*.8),.4,true,true);
  else if(t==='sticky')bit(shardGeo,'#ff3b2a',.09,new THREE.Vector3((Math.random()-.5)*1.1,1.8,(Math.random()-.5)*1.1),.38,true,true);
  else if(t==='assist')starBurst({x,y:y+.55+Math.random()*.35,z},.6,'#ffe168',0,.28);
  else if(t==='poison')bit(dropGeo,'#7ee98f',.09,new THREE.Vector3(0,.9,0),.9);
  else if(t==='virus')bit(shardGeo,'#c084ff',.09,new THREE.Vector3((Math.random()-.5)*.6,.6,(Math.random()-.5)*.6),.9,true);
  else if(t==='slow')bit(shardGeo,'#ffffff',.08,new THREE.Vector3((Math.random()-.5)*.4,-.2,(Math.random()-.5)*.4),1,true);
}
// A flat mark burned into the floor that fades slowly.
const scorchGeo=(()=>{const s=new THREE.Shape(),n=34;for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,r=.75+.25*Math.sin(a*5)+.12*Math.sin(a*9+1);const x=Math.cos(a)*r,y=Math.sin(a)*r;i?s.lineTo(x,y):s.moveTo(x,y);}const g=new THREE.ShapeGeometry(s);g.rotateX(-Math.PI/2);return g;})();
function scorch(e,radius=1.7,life=7){
  const m=new THREE.Mesh(scorchGeo,new THREE.MeshBasicMaterial({color:'#15161a',transparent:true,opacity:.6,depthWrite:false,side:THREE.DoubleSide}));
  m.scale.set(radius,1,radius);m.rotation.y=Math.random()*6;m.position.set(e.x,Math.max(.045,e.y-.65+.045),e.z);scene.add(m);effects.push({m,life,max:life,op:.6,keepGeo:true,fadeSlow:true});
}
// Fireball, rising flames, a column of smoke and flying scrap.
function blast(e,scale=1,dark=false){
  const fire=fxMesh(new THREE.SphereGeometry(1,16,12),'#ff8a2a',scene,e.x,e.y+.2,e.z,.95,false);
  effects.push({m:fire,life:.36,max:.36,fireball:1.9*scale});
  const core=fxMesh(new THREE.SphereGeometry(1,12,10),'#fff2b0',scene,e.x,e.y+.2,e.z,1,false);effects.push({m:core,life:.22,max:.22,fireball:1.1*scale});
  for(let i=0;i<9;i++){
    const a=i/9*Math.PI*2+Math.random(),cone=fxMesh(new THREE.ConeGeometry(.35,1.4,6),i%2?'#ffb03a':'#ff5a1f',scene,e.x+Math.cos(a)*.7*scale,e.y+.1,e.z+Math.sin(a)*.7*scale,.9,false);
    cone.visible=false;effects.push({m:cone,life:.5,max:.5,flame:scale,delay:.02+Math.random()*.08});
  }
  for(let i=0;i<7;i++){
    const puff=fxMesh(smokeGeo,dark?'#22242b':'#4a4c56',scene,e.x+(Math.random()-.5)*.8*scale,e.y+.3,e.z+(Math.random()-.5)*.8*scale,.65,false);
    effects.push({m:puff,life:1.3,max:1.3,smoke:(.5+Math.random()*.5)*scale,delay:i*.05,keepGeo:true,v:new THREE.Vector3((Math.random()-.5)*.8,1.4+Math.random()*.8,(Math.random()-.5)*.8)});puff.visible=false;
  }
  debris(e,dark?['#2b2e36','#4a4d58']:['#3a2f2a','#5a4638','#ff8a2a'],10,{size:.16,speed:8,life:1.2});
  scorch(e,1.6*scale);
}
// ---- Special moves: a charge aura that grows with the level, a letterbox for the level-3 ultimate, and one signature flourish per move ----
function letterbox(seconds){const el=$('letterbox');if(!el)return;el.classList.add('on');clearTimeout(letterbox.t);letterbox.t=setTimeout(()=>el.classList.remove('on'),seconds*1000);}
const AURA={whirlwind:'#ffd24a',shieldQuake:'#80dfff',fistStorm:'#ffcf5a',barrage:'#ff8a3c',flameKick:'#ff8a2a',thunder:'#ffe27a'};
function skillAura(p,m,dt){
  if(p.rushTime>0&&p.hp>0&&!world.cinema&&!world.ended&&!world.roundOver&&!reduceMotion){
    m.rushFx=(m.rushFx||0)-dt;
    if(m.rushFx<=0){
      m.rushFx=.09;
      const a=p.rushTime*21,color=characterOf(p).accent||'#ffe671';
      const spark=fxMesh(streakGeo,color,scene,p.x+Math.sin(a)*.69,p.y+.45,p.z+Math.cos(a)*.69,.9);
      spark.rotation.x=-Math.PI/2;spark.scale.set(.65,.65,.38);
      effects.push({m:spark,life:.36,max:.36,keepGeo:true,v:new THREE.Vector3(0,6,0)});
    }
  }
  const ps=p.pendingSkill;if(!ps){m.auraT=0;return;}
  m.auraT=(m.auraT||0)+dt;if(ps.level===3&&FILMS[ps.kind]?.flight)return;   // the film files draw their own wind-up
  const color=AURA[ps.kind]||'#ffe6a1',lvl=ps.level,at={x:p.x,y:p.y+.1,z:p.z};
  if(m.auraT>.12/(1+lvl*.4)){m.auraT=0;ringEffect(at,color,1.2+lvl*.5,.28);particles({x:p.x,y:p.y+.4+Math.random()*1.6,z:p.z},color,2+lvl);}
  if(ps.kind==='thunder'&&Math.random()<.12*lvl){const b=fxMesh(new THREE.CylinderGeometry(.03,.06,6,5),'#fff6b0',scene,p.x+(Math.random()-.5)*2,3,p.z+(Math.random()-.5)*2,.8);effects.push({m:b,life:.1,max:.1});}
  if(ps.kind==='flameKick'&&Math.random()<.5)particles({x:p.x+(Math.random()-.5)*.8,y:p.y+.2,z:p.z+(Math.random()-.5)*.8},'#ff7a2a',1);
}
function skillFinale(e,color){
  const lv=e.level,at={x:e.x,y:.15,z:e.z};
  if(e.kind==='whirlwind'){for(let j=0;j<3+lv;j++)ringEffect({...at,y:.3+j*.45},j%2?'#ffffff':'#ffd24a',e.radius*(.5+j*.18),.4+j*.06,j*.05);}
  else if(e.kind==='shieldQuake'){   // cracks run out of the shield's impact point
    const n=8+lv*3;for(let j=0;j<n;j++){const a=j/n*Math.PI*2+Math.random()*.2,len=e.radius*(.7+Math.random()*.4);const m=fxMesh(new THREE.BoxGeometry(.14,.05,len),'#e9fbff',scene,e.x+Math.cos(a)*len/2,.12,e.z+Math.sin(a)*len/2,.9);m.rotation.y=-a+Math.PI/2;effects.push({m,life:.7,max:.7});}
    impactPulse(.2+lv*.05);dust(e.x,.1,e.z,10,e.radius*.5);}
  else if(e.kind==='fistStorm'){impactPulse(.18+lv*.06);for(let j=0;j<2+lv;j++)ringEffect({...at,y:.2+j*.3},'#ff8a3c',e.radius*(.4+j*.2),.3,j*.08);}
  else if(e.kind==='barrage'){   // shells fall from the sky onto the target area
    for(let j=0;j<5+lv*3;j++){const a=Math.random()*Math.PI*2,r=Math.random()*e.radius,x=e.x+Math.cos(a)*r,z=e.z+Math.sin(a)*r;const m=fxMesh(new THREE.CylinderGeometry(.05,.18,3.2,6),'#ffb35a',scene,x,7,z,.9);effects.push({m,life:.25,max:.25,delay:(j+1)*.04,v:new THREE.Vector3(0,-26,0)});m.visible=false;}
    impactPulse(.12+lv*.04);}
  else if(e.kind==='flameKick'){for(let j=0;j<4+lv*2;j++){const a=Math.random()*Math.PI*2,r=Math.random()*e.radius*.8,x=e.x+Math.cos(a)*r,z=e.z+Math.sin(a)*r;const m=fxMesh(new THREE.CylinderGeometry(.35,.6,3+Math.random()*2,10),j%2?'#ffd34a':'#ff6a1a',scene,x,1.6,z,.7);effects.push({m,life:.5,max:.5,delay:(j+1)*.05});m.visible=false;}impactPulse(.1+lv*.04);}
  else if(e.kind==='thunder'){flash(.3);impactPulse(.2+lv*.05);for(let j=0;j<3;j++)ringEffect({...at,y:.1+j*.1},'#bff4ff',e.radius*(.5+j*.25),.35,j*.07);}
}
// A warning for a coming stage change: a flashing patch with cracks over the area that is about to change (or rings on every pit that will spread).
function stageWarnFx(e){
  announce(e.text||'场地要变化了！');tone(150,.3,'triangle');
  if(e.op==='growKind'){for(const z of world.zones)if(z.kind===e.kind)ringEffect({x:z.x,y:.14,z:z.z},'#ff9a3c',z.r*1.3,e.delay*.9);return;}
  const w=e.w||e.r*2,d=e.d||e.r*2,grp=new THREE.Group();grp.position.set(e.x,.16,e.z);
  const fill=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({color:'#ff5a3c',transparent:true,opacity:.3,depthWrite:false}));fill.rotation.x=-Math.PI/2;fill.userData.noInk=true;grp.add(fill);
  for(let i=0;i<9;i++){const a=i*2.1+e.x,len=Math.min(w,d)*(.35+(i%3)*.15),c=fxMesh(new THREE.BoxGeometry(len,.03,.07),'#2a1a14',grp,Math.cos(a)*w*.28,.02,Math.sin(a)*d*.28,.9);c.rotation.y=a;}
  for(const [bw,bd,bx,bz] of [[w,.12,0,d/2],[w,.12,0,-d/2],[.12,d,w/2,0],[.12,d,-w/2,0]])fxMesh(new THREE.BoxGeometry(bw,.05,bd),'#ffd24a',grp,bx,.03,bz,.9);
  scene.add(grp);effects.push({m:grp,life:e.delay,max:e.delay,strip:true});
}
const monsterModels=new Map();
function updateMonsters(){
  const live=new Set();
  for(const m of world.monsters||[]){live.add(m.id);let mm=monsterModels.get(m.id);if(!mm){mm=createMonsterModel(m.kind,m.r);ink(mm.group,.04,'#1a1d24',.2);scene.add(mm.group);monsterModels.set(m.id,mm);}poseMonster(mm,m,performance.now()/1000);}
  for(const [id,mm] of monsterModels)if(!live.has(id)){scene.remove(mm.group);mm.group.traverse(o=>{if(o.isMesh&&!o.userData.ink)o.geometry.dispose();});monsterModels.delete(id);}
}
// ---- Special-move cinematics: when an L special connects the core freezes the fight (world.cinema) and this plays a few seconds of
// choreography: the attacker is moved and posed around the target, effects fire on beats, the camera cuts between shots. The rhythm, the paths and
// the shot lists live in arena-cine.js. Purely visual. ----
let cine=null,cineCam=null,cineHold=false,cineDim=0,cineBars=false;
function cineMood(dt){   // dim the stage and put a spotlight on the fighters while a cinematic plays
  const c=world.cinema,solo=!c&&world.fighters.find(p=>p.hp>0&&(p.pendingSkill?.level===3||p.ult)),goal=c?.level===3?1:c?.level===2?.48:solo?.62:0;cineDim+=(goal-cineDim)*(1-Math.exp(-dt*9));if(cineDim<.004)cineDim=0;
  hemi.intensity=1.5*(1-.62*cineDim);sun.intensity=2.1*(1-.7*cineDim);cineLight.intensity=cineDim*(world.stage==='snow'?34:70);   // snow would burn out
  if(c)cineLight.position.set(c.tx,c.ty+4.2,c.tz+1.5);else if(solo)cineLight.position.set(solo.x,solo.y+4.2,solo.z+1.5);
  if(c?.level===3||solo&&!world.ended)$('letterbox').classList.add('on');else if(cineBars&&!world.cinema)$('letterbox').classList.remove('on');
  cineBars=Boolean(solo);   // from the state, so the bars stay for the whole film even if a timer or an event is late
  $('cinedim').classList.toggle('on',c?.level===3);$('cinedim').classList.toggle('bare',Boolean(FILMS[c?.kind]));   // the film files light their own pictures, inside the canvas; only the hit counter stays
  document.body.classList.toggle('cinematic',c?.level===3);
}
// The splash card stops the world before a level-3 special: shown from the state, so a late or missed event cannot lose it.
let cardShown=null,cardClock=null;const warmed=new Set();
function runCard(dt){
  const c=world.card,el=$('splash');
  if(!c){if(cardShown){cardShown=null;cardClock=null;el.classList.remove('panel');}return;}
  const key=c.id+c.kind+world.tick;if(cardShown!==key){cardShown=key;cardClock=null;splashCard(c);$('cutin').classList.remove('show');if(!rolling)studio.offer(false);
    if(FILMS[c.kind]&&!warmed.has(c.kind)){warmed.add(c.kind);fx.warm(renderer,FILMS[c.kind].glyphs||[]);}}   // behind the card: every effect once, so the film itself never waits for the driver
  cardClock=cineClock(cardClock,c.t,dt,netRole==='guest');
  const p=clamp(cardClock/c.T,0,1);el.classList.toggle('panel',p<1);
  el.style.setProperty('--slide',reduceMotion?0:Math.pow(1-p,4));el.style.setProperty('--fade',Math.min(1,(1-p)*8));
}
// The toolbox of the film files (see arena-film.js).
const newFx=()=>createFx({scene,camera,reduceMotion,low:isTouchDevice()});
let fx=newFx();
const filmTools={get fx(){return fx;},THREE,at:partOf,blade:bladeOf,say:(n,o)=>{if(!hush.on)audio.play(n,o);},word:(at,text,color,size)=>sfx(at,text,color,size),pulse:impactPulse,calm:reduceMotion,low:isTouchDevice(),
  ghost:(m,color)=>{const p=world.fighters[models.indexOf(m)];if(p&&!reduceMotion)ghost(m,p,color);},
  show:(m,part,on)=>{const o=m?.glb?.root.getObjectByName(part);if(o)o.visible=on;}};
// Beats that were over before we came in (a guest who joins in the middle, a tab that slept) are still played, for the state they leave, but without their sounds.
const hush={on:false},late=(old,fn,x)=>{hush.on=old;try{fn(x);}finally{hush.on=false;}};
function beats(fired,k,since=-1){return {once:(name,at,fn)=>{if(k>=at&&!fired.has(name)){fired.add(name);late(at<since,fn);}},every:(name,from,to,step,fn)=>{for(let x=from;x<=Math.min(k,to)+1e-6;x+=step){const n=name+x.toFixed(3);if(!fired.has(n)){fired.add(n);late(x<since,fn,x);}}}};}
// Wind-up, rush and recovery of the ultimates that cross the stage.
function runRush(p,m,dt){
  const phase=p.hp>0&&!world.cinema&&!world.ended?rushPhase(p):null;
  if(!phase){if(m.rush){m.rush.props.clear();m.rush=null;}return;}
  const kind=p.pendingSkill?.kind||p.ult.kind,film=FILMS[kind];if(!film)return;
  const r=m.rush??={props:createProps(scene),fired:new Set(),phase:null,t:0};if(r.phase!==phase){r.phase=phase;r.t=0;}else r.t+=world.card||world.hitStop>0||hold.active?0:dt;
  const u=p.ult||null,t=phase==='ready'?p.pendingSkill.windup-p.skillWindup:netRole==='guest'?r.t:phase==='go'?u.t:RUSH_MISS-u.m;
  const v={...filmTools,...beats(r.fired,t),phase,p,m,u,t,dt,head:headOf(p),prop:r.props.get};
  const b=film.body?.(p,u,v);if(b){turnBody(m.body,b.pitch,m.body.rotation.y+(b.yaw||0),b.roll,b.pivot,b.lift);if(b.hide)m.body.visible=false;}
  film.flight?.(v);
}
const lerp=(a,b,t)=>a+(b-a)*t;
function cineClip(m,name,frame){if(m?.glb?.tripo)releaseLook(m.glb);m?.glb?.pose(name,frame/24);}
function slashLine(at,color,len=2.8,thick=.12,life=.35){const s=fxMesh(new THREE.BoxGeometry(len,thick,thick),color,scene,at.x,at.y,at.z,.95);s.rotation.set(Math.random()*Math.PI,Math.random()*Math.PI,Math.random()*Math.PI);effects.push({m:s,life,max:life});return s;}
function runCinema(dt){
  while(cineOff.length)cineOff.pop().visible=true;
  const c=world.cinema;cineMood(dt);if(!c){if(cine?.plan)$('letterbox').classList.remove('on');stepBack(dt);cine?.props?.clear();cine=null;cineCam=null;cineHold=false;return;}
  const key=c.id+':'+c.kind+':'+c.T+':'+c.tx.toFixed(2)+c.tz.toFixed(2);
  if(!cine||cine.key!==key||cine.lastTime>c.t){cine?.props?.clear();cine={key,fired:new Set(),props:createProps(scene)};}
  if(c.level===3&&c.t-(cine.lastTime??0)>.3)cine.from=cineK(c.kind,clamp((c.t-.15)/c.T,0,1));   // seen from the middle on: what is over is over
  cine.lastTime=c.t;cine.t=cineClock(cine.t,c.t,dt,netRole==='guest');
  const u=clamp(cine.t/c.T,0,1),T={x:c.tx,y:c.ty,z:c.tz},ai=world.fighters.findIndex(f=>f.id===c.id),A=models[ai];
  const Bs=c.targets.map(id=>models[world.fighters.findIndex(f=>f.id===id)]).filter(Boolean);
  if(c.kind==='duo'){
    cineCam=null;cineHold=false;
    for(const [i,idx] of [c.id,c.mate].entries()){
      const actor=models[idx],f=world.fighters[idx];if(!actor)continue;
      const side=i?1:-1,phase=clamp((u-.18*i)/.75,0,1),weight=reduceMotion?0:Math.sin(Math.PI*phase)**.8;
      const x=f.x+(T.x+side*1.84-f.x)*weight,z=f.z+(T.z+.03-f.z)*weight;
      actor.root.position.set(x,f.y+(T.y-f.y)*weight,z);
      actor.body.rotation.set(0,Math.atan2(T.x-x,T.z-z),0);
      cineClip(actor,actor.glb?.actions.attack_c?'attack_c':'heavy',phase*22);
      if(phase>.4&&!cine.fired.has(idx)){
        cine.fired.add(idx);P2('hit',T);
        const pos={...T,y:T.y+1.4};
        slashLine(pos,characterOf(f).color,4.5,.23,.35);starBurst(pos,2.5,'#fff6bd');
      }
    }
    for(const m of Bs){
      m.body.visible=true;m.body.rotation.z=-.22;
      cineClip(m,'hurt',Math.min(9,2+u*10));
    }
    return;
  }
  if(c.level<3){
    cineCam=null;cineHold=false;
    if(A){A.body.visible=true;cineClip(A,'skill',11+16*u);}
    for(const B of Bs){B.body.visible=true;cineClip(B,'hurt',Math.min(9,2+u*10));}
    if(c.level===2&&u>.48&&!cine.fired.has('close')){
      cine.fired.add('close');starBurst({...T,y:T.y+1.2},2.5,'#fff1a8');speedLines(.45,.24);
    }
    return;
  }
  const film=FILMS[c.kind];if(!film)return;
  if(!cine.plan||cine.aspect!==camera.aspect){cine.aspect=camera.aspect;cine.plan=cinePlan(world,camera.aspect,reduceMotion);}else cineWarm(cine.plan);
  const plan=cine.plan,k=cineK(c.kind,u),{a0,S}=plan;
  const {once,every}=beats(cine.fired,k,cine.from);
  comicBeat(c,k);
  const fin=k>=.82;
  cineHold=cineHeld(c.kind,u);   // the impact frame: the final blow's effects hang in the air
  for(const m of models)if(m)m.ring.visible=false;   // slot rings are for the fight; here they would fly along with the leap
  if(A)A.body.visible=true;for(const B of Bs)B.body.visible=true;   // the frozen world keeps their hit invulnerability, whose blink would hide them for the whole cinematic
  // every target reels straight back from the caster, then hangs in a knocked pose; the film itself moves the first one (foe) and may move the others in draw()
  for(const B of Bs){B.body.rotation.set(fin?-.5:-.24,a0,0);cineClip(B,fin?'knock':'hurt',fin?6:4+3*Math.abs(Math.sin(c.t*12)));}
  const cast=castAt(plan,k),foe=foeAt(plan,k);
  for(const m of [A,...Bs])if(m)m.body.position.y=0;   // out of the quicksand while the film runs
  for(const [m,pose,clip,frame] of [[A,cast,'ult',k*(film.frames||72)],[Bs[0],foe,fin?'knock':'hurt',fin?6:4+3*Math.abs(Math.sin(c.t*12))]]){placeActor(m,pose,T.y);cineClip(m,m?.glb?.actions?.[pose.clip||clip]?pose.clip||clip:'skill',pose.frame??frame);m?.glb?.root.updateMatrixWorld(true);}
  cine.cast={...cast,yaw:cast.yaw};
  film.draw({...filmTools,once,every,prop:cine.props.get,c,k,u,t:cine.t,dt,g:plan,T,S,cast,foe,A,B:Bs[0],others:Bs.slice(1),held:cineHold});
  cineCam=cineView(plan,u);
  for(const id of cineCam.hide){   // a mast or a bystander that no camera position can avoid leaves the set for this one shot (crates: see updateVisuals)
    const o=id.startsWith('piece')?pieceModels.get(+id.slice(5))?.root:id.startsWith('fighter')?models[+id.slice(7)]?.root:null;
    if(o){o.visible=false;cineOff.push(o);}
    if(id.startsWith('fighter')&&stickyHeads[+id.slice(7)])stickyHeads[+id.slice(7)].visible=false;   // his bomb goes with him; updateStickyHeads shows it again next frame
  }
}
const cineOff=[];
// When the fight resumes the caster is back at his place in the simulation. If the last pose was elsewhere, let him glide home in a blink instead of jumping.
let homing=null;
function stepBack(dt){
  if(cine?.cast)homing={id:world.fighters.findIndex(f=>f.id===+cine.key.split(':')[0]),from:cine.cast,t:0};
  if(!homing)return;
  const m=models[homing.id],p=world.fighters[homing.id];homing.t+=dt/.16;
  if(homing.t>=1||reduceMotion||!m||!p||p.hp<=0||p.knocked>0||Math.hypot(p.x-homing.from.x,p.z-homing.from.z)>4){homing=null;return;}
  const e=1-homing.t*homing.t*(3-2*homing.t),dy=homing.from.yaw-m.body.rotation.y;
  m.root.position.lerp(homing.from,e);m.body.rotation.y+=Math.atan2(Math.sin(dy),Math.cos(dy))*e;
}

// Panels and contact beats are scrubbed from the same clock as the actors.
// They never apply a second round of damage on a replayed room snapshot.
const COMIC={
  swordsman:['#d92425','#ffcf58',-28],
  guardian:['#1b6dc3','#91f8ff',64],
  brawler:['#c64218','#ffe786',10],
  gunner:['#8e3022','#ffae39',-65],
  cook:['#e4350e','#ffce35',36],
  stormcaller:['#5244aa','#affcff',104]
};
function panelArt(id,mood){
  const url=portraits[id]||'';
  return url.includes('tripo-')?url.replace('.png','-'+mood+'.png'):url;
}
function splashColors(c){
  const color=COMIC[c.char];
  for(const layer of [$('splash'),$('cinedim')]){
    layer.style.setProperty('--c',color[0]);layer.style.setProperty('--a',color[1]);layer.style.setProperty('--tilt',color[2]+'deg');
    layer.dataset.fighter=c.char;
  }
}
function splashCard(c){
  const ch=CHARACTERS[c.char];splashColors(c);
  $('splashArt').src=panelArt(c.char,'fierce');
  $('splash').querySelector('.foe').hidden=!c.foe;if(c.foe)$('splashRival').src=panelArt(c.foe,'sweat');   // he sees it coming ('hurt' looks as if he were laughing)
  $('splashName').textContent=moveName(c.char,3);
  $('splashLv').textContent=ch.name+'  /  '+ch.epithet;
  $('splashTag').textContent=(c.id+1)+'P  •  奥义  III';
}
function comicBeat(c,k){
  if(!cine.card){splashColors(c);cine.card=true;}
  const {beats}=FILMS[c.kind],fin=k>=.82;
  const n=fin?beats.length+1:beats.filter(t=>k>=t).length;
  if(n!==cine.beat){
    cine.beat=n;
    $('cineChain').textContent=n?(fin?'终击  ':'')+String(n).padStart(2,'0')+' HIT':'';
    $('cineChain').classList.toggle('finish',fin);
    if(fin&&(c.id===localPlayerId||c.targets.includes(localPlayerId)))rumble(activePad,.95,210);
  }
}
const ASSIST_INFO={
  cookCrew:{title:'炊事班 · 烤肉补给！',call:'炊事班赶到！恢复体力并丢出两块烤肉',sfx:'开饭!!',color:'#ff9a3c'},
  bombard:{title:'炮兵队 · 支援炮击！',call:'炮兵队就位！三连支援炮锁定对手',sfx:'支援炮!!',color:'#ff5a3a'},
  vanguard:{title:'护卫队 · 盾阵突击！',call:'护卫队冲锋！正面破防撞飞对手',sfx:'突击!!',color:'#4aa8ff'},
};
function cutin(e){const c=$('cutin'),ch=CHARACTERS[e.char]||characterOf(world.fighters[e.id]);c.className='';void c.offsetWidth;c.style.setProperty('--cut',ch.color);$('cutinPortrait').src=portraits[e.char]||'';const mate=world.fighters[e.mate];$('cutinMate').hidden=!mate;
  if(mate)$('cutinMate').src=portraits[mate.char]||'';
  $('cutinName').textContent=mate?'双星破浪':moveName(e.char,e.level);$('cutinLevel').textContent=mate?ch.name+' × '+characterOf(mate).name+' · 合体奥义':e.level===3?'LV 3 · 奥义':`LV ${e.level} · 必杀`;c.className='show'+(e.id%2===1?' right':'')+(e.level===3?' lv3':'');}
function assistCutin(e){$('cutinMate').hidden=true;const c=$('cutin'),ch=CHARACTERS[e.char]||characterOf(world.fighters[e.owner]),info=ASSIST_INFO[e.role]||ASSIST_INFO.cookCrew;c.className='';void c.offsetWidth;c.style.setProperty('--cut',info.color);$('cutinPortrait').src=portraits[e.char]||'';$('cutinName').textContent=info.title;$('cutinLevel').textContent=`${ch?.name||''} · 伙伴支援！`;c.className='show'+(e.owner%2===1?' right':'');}
function slowMotion(scale,seconds){timeScale=scale;slowLeft=seconds;}
function focusOn(x,y,z,dist,seconds){if(reduceMotion)return;focusShot={x,y,z,dist,left:seconds};}
const nameOf=id=>characterOf(world.fighters[id]).name;
function stageText(key){return STAGES[world.stage]?.[key]||STAGES.port[key];}

let skyKO=null,impactTimer=0;
function impactFrame(ms){
  if(reduceMotion)return;
  clearTimeout(impactTimer);
  $('arena').classList.add('impact');
  impactTimer=setTimeout(()=>$('arena').classList.remove('impact'),ms);
}
function battleFeedback(dt){
  const c=world.clash,el=$('clashMeter');
  el.hidden=!c||!selectHidden();
  if(c){
    el.style.setProperty('--score',50+c.score*6.7+'%');
    el.querySelector('span').textContent=(touchControls?'连点「攻」':'连按 J')+'  ·  '+Math.max(0,c.left).toFixed(1)+' s';
    const [p,q]=world.fighters;
    for(const f of [p,q]){
      const model=models[f.id];
      model.body.visible=true;
      cineClip(model,ATTACK_CLIP(f.attackType)||'heavy',9+Math.sin(c.elapsed*25+f.id*Math.PI)*.55);
    }
    if(!reduceMotion&&Math.floor(c.elapsed*14)!==el.spark){
      el.spark=Math.floor(c.elapsed*14);
      const at={x:(p.x+q.x)/2,y:p.y+1.35,z:(p.z+q.z)/2};
      starBurst(at,1.35,'#ffdc58');particles(at,'#fff3a2',4);
    }
  }
  if(!skyKO)return;
  const f=skyKO,m=models[f.id];
  if(!m||world.fighters[f.id].hp>0){skyKO=null;return;}
  f.t+=dt;
  const u=clamp((f.t-.09)/.68,0,1);
  m.root.position.set(lerp(f.x,f.sx??f.x,u)+f.dir*2.5*u,lerp(f.y,Math.max(f.y,f.sy??f.y),u)+4.6*u-1.2*u*u,lerp(f.z,f.sz??f.z,u)-5*u);
  m.body.rotation.z=u*Math.PI*2*f.dir;
  m.body.scale.setScalar(1-u*.97);
  if(u>=1){
    m.body.visible=false;
    if(!f.star){f.star=true;starBurst(m.root.position,3.3,'#fff8ae',0,.55);P2('tick',f);}
  }
}
function impactExtras(e){
  if(e.type==='hit'&&(e.id===localPlayerId||e.attacker===localPlayerId)){
    const heavy=e.damage>=14;
    rumble(activePad,heavy?.84:.28,heavy?125:55);
  }
  if(e.type==='explosion'&&Math.hypot(e.x-world.fighters[localPlayerId].x,e.z-world.fighters[localPlayerId].z)<6)rumble(activePad,.85,150);
  if(e.type==='end'||e.type==='ko'||e.type==='clash')rumble(activePad,.9,235);
  if(e.type==='charged'){
    starBurst(e,1.9,'#ffe77a');
    if(e.id===localPlayerId)rumble(activePad,.38,65);
  }
  if(e.type==='technique'){
    const color=CHARACTERS[e.char].accent||'#ffe16a';
    starBurst(e,2.1,color);announce(e.name);P2('hit',e);
    if(e.char==='gunner'||e.char==='cook')particles(e,'#ff9c30',14);
    if(e.char==='stormcaller')slashLine(e,'#c2fbff',3,.22).rotation.set(0,0,1.45);
  }
  if(['wallCrack','collapse','fracture'].includes(e.type)){
    const falling=e.type==='collapse',floor=e.type==='fracture';
    const colors=world.stage==='snow'?['#bde6fa','#f4fbff','#7499bc']:world.stage==='desert'?['#eece94','#b08055','#efb347']:['#743f2e','#bc7543','#e1ae6a'];
    debris(e,colors,reduceMotion?4:falling?24:10,{size:falling?.56:.28,speed:falling?8:5,flat:world.stage==='port'});
    dust(e.x,.15,e.z,falling?18:7,falling?3:1.6);
    if(falling){P2('crash',e);sfx(e,'轰隆!!','#ffdd76',1.4);}
    if(floor){
      for(let i=0;i<7;i++){
        let x=e.x,z=e.z;
        for(let j=0;j<3;j++){
          const a=i*.898+(j===1?.45:-.14),l=.3+(i%3)*.12;
          const dx=Math.cos(a)*l,dz=Math.sin(a)*l;
          const m=fxMesh(new THREE.BoxGeometry(l+.06,.018,.12-j*.039),'#281d29',scene,x+dx/2,e.y,z+dz/2,.85,false);
          m.rotation.y=-a;effects.push({m,life:4,max:4});x+=dx;z+=dz;
        }
      }
    }
  }
}
// The moment of a throw: the slam, the shot, the kick or the bolt, at the place where the victim was last seen.
function throwFx(e){
  const m=models[world.fighters.findIndex(f=>f.id===e.id)],h=world.fighters.find(f=>f.id===e.holder),seen=m?.handover?.at?.p,c=e.char,back=c==='gunner'?.95:c==='cook'||c==='stormcaller'?.3:0;
  const at=seen&&h?{x:seen.x-(e.high?0:e.fx*back),y:seen.y-(e.high&&c!=='swordsman'?.45:0),z:seen.z-(e.high?0:e.fz*back)}:{x:e.x,y:e.y,z:e.z};
  if(!e.high&&(c==='guardian'||c==='brawler')){   // flat on the deck
    const floor={x:at.x,y:(h?.y??0)+.12,z:at.z},big=c==='brawler'?1.25:1;
    impactPulse(.2*big);dust(floor.x,floor.y,floor.z,Math.round(12*big),2.2);ringEffect(floor,'#fff1c9',2.6*big,.3);ringEffect(floor,'#ffcf72',1.7*big,.36,.04);starBurst({...floor,y:floor.y+.35},2.1*big,'#ffe9a8');
    debris(floor,world.stage==='snow'?['#bde6fa','#f4fbff']:world.stage==='desert'?['#eece94','#b08055']:['#743f2e','#bc7543'],reduceMotion?3:Math.round(7*big),{size:.17,speed:4.5,flat:true});
  }else if(c==='gunner'){flash(.1);impactPulse(.2);starBurst(at,2.3,'#ffe08a');starBurst(at,1.2,'#ffffff');particles(at,'#ff8a3c',12);dust(at.x,at.y-.2,at.z,5,.8);}
  else if(c==='cook'){impactPulse(.18);starBurst(at,2.2,'#ffd24a');particles(at,'#ff9c30',10);ringEffect({x:h?.x??at.x,y:(h?.y??0)+.1,z:h?.z??at.z},'#ffd9a0',1.3,.25);}
  else if(c==='stormcaller'){
    flash(.12);const b=fxMesh(new THREE.CylinderGeometry(.05,.13,7,6),'#fff6b0',scene,at.x,at.y+3.4,at.z,.95);b.rotation.z=(Math.random()-.5)*.25;effects.push({m:b,life:.16,max:.16});
    starBurst(at,2.2,'#dff6ff');particles(at,'#8fe0ff',14);ringEffect({...at,y:(h?.y??0)+.1},'#8fe0ff',1.9,.3);
  }else if(c==='guardian'){impactPulse(.18);starBurst(at,2.1,'#cfe6ff');ringEffect(at,'#8fc7ff',1.7,.26);particles(at,'#8fc7ff',8);}
  else{ringEffect({x:h?.x??at.x,y:(h?.y??0)+.1,z:h?.z??at.z},'#ffcf72',1.7,.28);dust(h?.x??at.x,h?.y??0,h?.z??at.z,6,1.4);starBurst(at,1.3);}
}
function events(){const batch=world.events.splice(0);if(!rolling)tape.note(batch);if(netRole==='host')netEvents.push(...batch);let shield=null;for(const raw of batch){
  if(raw.type==='guard'||raw.type==='parry')shield=raw.id;
  const e=shield!==null&&(raw.type==='guard'||raw.type==='parry'||raw.kind==='guard'||raw.guarded)?onShield(raw,raw.id??shield):raw;
  eventSound(e);impactExtras(e);
  if(e.type==='clash'){
    P2('clash',e);starBurst(e,3,'#ffe65d');particles(e,'#ffd341',18);
    if(!e.duel)sfx(e,'锵!!','#fff17b',1.1);
    if(e.duel)audio.dip(.38);
  }
  if(e.type==='clashEnd'){
    impactFrame(72);P2('clash',e);starBurst(e,3,'#fff');
    announce(e.winner===null?'势均力敌！':nameOf(e.winner)+' 拼刀胜出！');
  }
  if(e.type==='counter'){
    sfx(e,'一闪!!','#8fe6ff',1.45);slashArc(e,'#a7f6ff',1.4,2,.28);
    speedLines(.45,.23);P2('parry',e);
  }
  if(e.type==='railHit'){
    const palette=world.stage==='snow'?['#d2fdff','#619cce']:world.stage==='desert'?['#ffdd9a','#dd9b54']:['#9e592b','#edb868'];
    debris(e,palette,e.hp?9:23,{size:.24,speed:7,life:1,flat:true});
    P2(world.stage==='snow'?'ice':'wood',e);sfx({...e,y:2.2},e.hp?'咔嚓!':'撞断!!','#ffce61',1.3);
    announce(e.hp?'护栏开裂 · 再撞一次就会断':'护栏已断 · 小心缺口！');
  }
  if(e.type==='springPunch'){
    punchTrap(e);tone(180,.15,'square',.045);sfx({...e,y:e.y+1.5},'上当啦!','#ff5542',.8);
  }
  if(e.type==='springLand'){
    ringEffect(e,'#66ffff',2.45,.32);ringEffect(e,'#ffffff',1.55,.25);
    dust(e.x,e.y,e.z,6,1.4);P2('jump',e);
  }
  if(e.type==='bonus'){
    const hot=e.item==='spicyMeat';
    starBurst(e,2.1,hot?'#ff6135':'#7effff');
    announce(nameOf(e.id)+(hot?' · 超辣烤肉！方向键转弯':' · 弹簧靴！跳起落地震开对手'));
    tone(hot?270:850,.22,'triangle');
  }
  if(e.type==='awaken'){
    P2('awaken',e);
    ringEffect(e,'#ffd43e',2.6,.3);particles(e,'#ffb024',16);
    announce(nameOf(e.id)+' · 热血觉醒 8 秒！');
  }
  if(e.type==='armor')sfx(e,'霸体!','#ffda50');
  if(e.type==='skyKO'&&!reduceMotion)skyKO={...e,t:0};
  if(e.type==='ko'&&!e.timeUp||e.type==='end'&&!world.training&&world.time>0&&
     (world.stock||world.brawl||world.bestOf<=1)&&world.fighters.some(p=>p.hp<=0)){
    if(!reduceMotion&&e.winner!=null&&(e.type==='end'||e.matchOver)){
      highlights.push(...leadIn);sampleAt=0;
    }
    impactFrame(95);audio.play('finish');
  }
  if(e.type==='skillCharge'){if(!world.card)cutin(e);if(e.level===1)$('cutin').classList.add('quick');announce(e.kind==='duo'?'合体蓄力！打断任意一人可阻止':e.id===localPlayerId?(e.rush?'奥义蓄力！看准对手再出手':e.level===3?'奥义蓄力！落点就是地上的圈':`${e.level}级必杀蓄力！`):e.rush?'奥义要冲过来了！翻滚或跳开':'对手正在蓄力！可闪避或抢先打断');tone(620,.18,'triangle');if(e.level===3&&!e.rush){focusOn(e.x,1.4,e.z,11,.7);}}   // a rush needs both in the picture
  if(e.type==='ultGo'){dust(e.x,Math.max(0,e.y-1),e.z,14,1.8);ringEffect({x:e.x,y:Math.max(.12,e.y-.9),z:e.z},AURA[e.kind]||'#fff1c0',2.6,.3);speedLines(.55,.35);announce(`${moveName(e.char,3)}！`);}
  if(e.type==='ultMiss'){dust(e.x,e.y,e.z,10,1.6);sfx({x:e.x,y:e.y+.7,z:e.z},'落空!','#dfe6f0',1.1);announce(e.id===localPlayerId?'奥义落空！小心反击':'躲开了！趁现在反击！');}
  if(e.type==='skillCancel'){announce('必杀被打断！');starBurst(e,1.3,'#bfe6ff');particles(e,'#fff0bd',8);tone(130,.15,'triangle');}
  if(e.type==='flank'){announce(e.id===localPlayerId?'侧后方受击！转身再防御':'绕过防御！');}
  if(e.type==='shock'){particles(e,'#8fe0ff',14);starBurst(e,1.8,'#bff4ff');ringEffect(e,'#7fd0ff',2.2,.25);P2('zap',e);announce(e.id===localPlayerId?'触电！下一击伤害 +25%':'触电！下一击伤害 +25%');}
  if(e.type==='cinemaStart'){$('cutin').classList.remove('show');if(e.level>=2)letterbox(world.cinema?.T||1.5);if(e.level===2&&world.cinema){const c=world.cinema;focusOn((c.x+c.tx)/2,e.y,(c.z+c.tz)/2,Math.max(11.5,(Math.hypot(c.x-c.tx,c.z-c.tz)+3.4)*1.15/Math.min(1,camera.aspect)),1.35);}announce(e.kind==='duo'?'合体奥义 · 双星破浪！':`${moveName(e.char,e.level)}！`);audio.dip(world.cinema?.T||2);}
  if(e.type==='cinemaEnd'){$('letterbox').classList.remove('on');c_stageCheer();if(e.level>1)flash(.22);}
  if(e.type==='stageBreak'){   // the ultimate split the floor: a jagged crack flashes along the scar, planks or slabs fly, dust
    const sandy=e.kind==='quicksand',long=Math.max(e.w,e.d),at={x:e.x,y:.3,z:e.z};
    for(let j=0;j<7;j++){const t=(j/6-.5)*long*1.5,cx=e.alongX?(Math.random()-.5)*.8:t,cz=e.alongX?t:(Math.random()-.5)*.8,seg=fxMesh(new THREE.BoxGeometry(e.alongX?.16:long*.3,.05,e.alongX?long*.3:.16),'#fff6d8',scene,e.x+cx,.14,e.z+cz,.95);seg.rotation.y=(Math.random()-.5)*.7;effects.push({m:seg,life:.6,max:.6});}
    debris(at,sandy?['#e2b774','#c9964f','#a76a3c']:world.stage==='snow'?['#dff6ff','#b4e4ff','#ffffff']:['#c08a50','#a06a36','#5e4636'],22,{size:.3,speed:9,flat:true});
    dust(e.x,.1,e.z,18,long*.6);ringEffect({x:e.x,y:.15,z:e.z},sandy?'#e2b774':'#dff6ff',long,.5);impactPulse(.55);
    if(!sandy)splash(at,'#7fd0ff','#ffffff');P2('crash',e);
    announce(sandy?'奥义震塌了地面！流沙坑出现':world.stage==='snow'?'奥义劈裂了冰面！小心冰窟窿':'奥义劈开了甲板！小心掉进海里');
  }
  if(e.type==='ringOut'){
    const sand=e.kind==='sand';splash(e,sand?'#e2b774':'#7fd0ff',sand?'#fff0c8':'#ffffff');if(sand)dust(e.x,.1,e.z,10,1.2);ringEffect({...e,y:e.kind==='edge'?-1.3:.15},sand?'#e2b774':'#dff6ff',2.4,.5);
    impactPulse(.15);P2(sand?'land':'splash',e);speedLines(.3,.25);
    announce(`${nameOf(e.id)}${sand?'被流沙吞没':e.kind==='water'?'掉进了洞里':'被打出场外'}！-25`);
  }
  if(e.type==='stageWarn')stageWarnFx(e);
  if(e.type==='stageChange'){
    impactPulse(.3);flash(.15);if(e.x!==undefined){if(e.kind==='water'){splash({x:e.x,y:.2,z:e.z},'#7fd0ff','#ffffff');debris({x:e.x,y:.3,z:e.z},['#c08a50','#a06a36','#5e4636','#e6f2ff'],12,{size:.22,speed:6,flat:true});}else dust(e.x,.1,e.z,12,1.6);}
    announce(e.text||'场地变化！');P2('crash',{x:e.x||0});
  }
  if(e.type==='monsterWarn'){announce({tentacle:'海怪的触手要拍下来了！离开红圈',sandworm:'沙虫要从沙坑里钻出来了！离开红圈',yeti:'雪怪的巨拳要砸下来了！离开红圈'}[e.kind]||'小心脚下');tone(90,.3,'sawtooth');}
  if(e.type==='monsterStrike'){impactPulse(.35);flash(.12);dust(e.x,.1,e.z,14,e.r*.6);ringEffect({x:e.x,y:.15,z:e.z},e.kind==='yeti'?'#dff6ff':e.kind==='sandworm'?'#e2b774':'#c8a6f0',e.r*1.1,.4);starBurst({x:e.x,y:1,z:e.z},2.4,'#ffffff');P2('rock',e);}
  if(e.type==='anchorSlam'){impactPulse(.3);ringEffect(e,'#a0b4c8',3.2,.4);dust(e.x,.1,e.z,12,1.4);P2('crash',e);}
  if(e.type==='trapZone'){dust(e.x,.1,e.z,10,e.r*.6);particles({x:e.x,y:.3,z:e.z},'#e2b774',14);ringEffect({x:e.x,y:.12,z:e.z},'#e2b774',e.r,.4);announce('流沙瓶：脚下出现流沙坑！');}
  if(e.type==='supply'){announce('观众扔来了补给！');tone(520,.12,'triangle');}
  if(e.type==='rollThrow'){P2('throw',e);}
  if(e.type==='freeze'){const p=world.fighters[e.id];if(p)icePrism(scene,effects,p);starBurst(e,2.4,'#dff6ff');particles(e,'#cdefff',22);ringEffect(e,'#9fdcff',3,.35);P2('ice',e);announce('冰面导电：整个人被冻住！');}
  if(e.type==='electrify'){starBurst(e,2.4,'#fff6a0');particles(e,'#bff4ff',20);ringEffect(e,'#7fd0ff',3.2,.35);P2('zap',e);impactPulse(.1);announce('温泉导电：额外伤害！');}
  if(e.type==='pull'){speedLines(.6,.25);particles(e,'#ffb35a',10);ringEffect(e,'#ffb35a',2,.2);P2('rubber',e);}
  if(e.type==='hit'&&!e.guarded&&e.by){   // signature-move hit feel
    if(e.damage>=14)stage?.crowd.cheer(.83,.85);
    if(e.kind==='heavy'&&e.by==='brawler'){impactPulse(.22);flash(.2);starBurst(e,2.6,'#ffd266');ringEffect(e,'#ff8a3c',3,.25);speedLines(.7,.3);}
    else if(e.kind==='heavy'&&e.by==='cook'){impactPulse(.14);ringEffect(e,'#ffcf3a',3.2,.3);particles(e,'#ffcf3a',16);}
    else if(e.kind==='heavy'&&e.by==='swordsman'){starBurst(e,1.9,'#fff4c0');ringEffect(e,'#ffae3c',2,.18);}
    else if(e.kind==='shot'&&e.by==='cook'){particles(e,'#dff1ff',12);ringEffect(e,'#bfe6ff',2.2,.22);}
    else if(e.kind==='shot'&&e.by==='swordsman'){particles(e,'#fff4c0',14);starBurst(e,1.5,'#ffd24a');}
    else if(e.kind==='shot'&&e.by==='guardian'){ringEffect(e,'#8fc7ff',2.4,.22);particles(e,'#8fc7ff',10);}
    else if(e.kind==='shot'&&e.by==='gunner'){impactPulse(.12);flash(.1);starBurst(e,2,'#ffe08a');particles(e,'#ff8a3c',12);}
    else if(e.kind==='shot'&&e.by==='stormcaller'){particles(e,'#8fe0ff',16);starBurst(e,1.6,'#bff4ff');ringEffect(e,'#7fd0ff',2,.2);}
  }
  if(e.type==='hit'){comboHit(e);if(world.cinema?.level===3&&FILMS[world.cinema.kind])continue;   // a film draws its own blows (only this event is done with: 'skill' and 'cinemaStart' follow in the same batch)
    const contact=strokeColors[e.by]&&Number.isFinite(e.fx)?{...e,x:e.x-e.fx*.41,y:e.y+.53,z:e.z-e.fz*.41}:e;
    const accent=strokeColors[e.by]?.[1]||'#ffe898';
    if(e.damage>=18){impactPulse(.14);speedLines(.5,.3);}if(e.guarded)sfx(e,'铛!','#bfe6ff',.8);else sfx(e,e.damage>=18?pick(['轰!!','嘭嘭!!','砰!!!']):e.damage>=10?pick(['砰!!','嘭!','哐!']):pick(['啪!','咚!','砰!']),e.damage>=18?SFX_COLORS[2]:pick(SFX_COLORS.slice(0,2)),e.damage>=18?1.25:e.damage>=10?1:.8);starBurst(contact,e.damage>=18?1.91:1.14);particles(contact,accent,8);const tag=label(String(Math.round(e.damage)),e.damage>=18?'#ff6a3a':'#ffe14a',72);tag.position.set(e.x+.3,e.y+1,e.z);tag.scale.set(1.3,.5,1);scene.add(tag);effects.push({m:tag,life:.6,max:.6,v:new THREE.Vector3(0,2.2,0),sprite:true});tone(e.damage>=18?85:120,.1,'sawtooth');}
  if(e.type==='impact'){particles(e,e.kind==='bomb'?'#ff7048':e.force>=8?'#ffd266':'#fff0a6',e.force>=8?22:12);ringEffect(e,e.kind==='bomb'?'#ff7048':e.force>=8?'#ffd266':'#fff0a6',e.force>=8?2.2:1.5,.18);if(e.force>=10){flash(.18);impactPulse(.1);}}
  if(e.type==='slash'){
    tone(e.attackType==='slam'?150:310,.06,'triangle');
    if(e.id===localPlayerId)announce(e.attackType==='slam'?'坠落重击！':e.attackType==='air'?'空中攻击！':e.attackType==='dash'?'冲刺斩！':e.attackType==='rush'?'突进铁拳！':e.attackType==='upper'?'上挑！':['一击！','二连！','三连终结！'][e.combo]);
    if(e.attackType==='air'&&e.airCombo)announce(e.airCombo===2?'空中终结！':'空中追击！');
  }
  if(e.type==='launch'){sfx(e,'嗖!','#fff2a0',1.1);speedLines(.45,.3);starBurst(e,2,'#fff6c0');ringEffect({...e,y:e.y-.9},'#ffe39a',1.4,.25);dust(e.x,e.y-1,e.z,6,1);announce('浮空！跳起连按 J 追击');tone(520,.12,'triangle');}
  if(e.type==='spike'){sfx(e,'轰隆!','#ff6a3a',1.35);speedLines(.65,.36);starBurst(e,2.6,'#ffffff');flash(.2);impactPulse(.2);announce('砸地！');tone(90,.2,'sawtooth');}
  if(e.type==='groundBounce'){sfx(e,'咚!','#ffb03a',1);dust(e.x,e.y,e.z,12,1.6);ringEffect(e,'#ffd27a',1.8,.3);starBurst({...e,y:e.y+.4},1.8,'#ffdc8a');impactPulse(.16);tone(70,.18,'triangle');}
  if(e.type==='spring'){dust(e.x,e.y,e.z,6,1);stage?.bounce(e.x,e.z);if(e.id===localPlayerId)announce('弹跳网！');tone(300,.2,'triangle');}
  if(e.type==='rockWarn'){ringEffect(e,'#ff4a2a',1.7,1.85);ringEffect({...e,y:.15},'#ff9a6a',1.1,1.85);announce('落石！快离开红圈');tone(200,.25,'square',.03);}
  if(e.type==='rockImpact'){dust(e.x,e.y,e.z,14,1.8);debris(e,['#8a6a48','#6f5238','#a3835c'],12,{size:.26,speed:7.5});scorch(e,1.3,6);starBurst({...e,y:.9},2.2,'#ffcf8a');impactPulse(.18);tone(55,.3,'sawtooth',.06);}
  if(e.type==='snowBurst'){debris(e,['#ffffff','#dff4ff','#c3e6ff'],14,{size:.2,speed:6.5,geo:dropGeo,life:.9});particles(e,'#ffffff',10);starBurst(e,1.6,'#e8f6ff');tone(160,.15,'triangle');}
  if(e.type==='shieldBash'){ringEffect(e,'#72dbff',1.6,.2);tone(200,.08,'triangle');}
  if(e.type==='shotFire'){if(e.char==='gunner')dust(e.x+e.fx*.5,e.y+.54,e.z+e.fz*.5,4,.6);const bolt=e.style==='bolt';starBurst({x:e.x+e.fx*.5,y:e.y,z:e.z+e.fz*.5},bolt?1.1:.8,bolt?'#bfeaff':'#ffcf6a',0,.1);tone(bolt?1300:900,.05,bolt?'sawtooth':'square',.03);}
  if(e.type==='shotHit'){const bolt=e.style==='bolt';sfx(e,bolt?'滋啦!':'砰!',bolt?'#7fe0ff':'#ffe14a',.75);starBurst(e,bolt?1.5:1.1,bolt?'#d8f4ff':'#ffd08a');particles(e,bolt?'#9fe0ff':'#ffb35a',6);}
  if(e.type==='heavy'){ringEffect(e,'#ffb45c',2.2,.22);particles(e,'#ffe19a',12);announce('重击！');tone(180,.12,'sawtooth');}
  if(e.type==='grab'){announce('擒抱！J 前投 / U 高投；被抓连按攻击挣脱');tone(260,.09,'square');}
  if(e.type==='throwStart'&&['swordsman','brawler'].includes(e.char)){dust(e.x,e.y-1.4,e.z,5,1.2);}
  if(e.type==='throwHit'){throwFx(e);announce('抓取投摔！');}
  if(e.type==='grabEscape'){ringEffect(e,'#8ff3e7',1.4,.24);announce('挣脱擒抱！');tone(360,.1,'triangle');}
  if(e.type==='dropHeld'){particles(e,'#d6a564',8);announce('受击松手！');tone(180,.08,'triangle');}
  if(e.type==='explosion'&&e.kind==='keg'){debris(e,['#a4352a','#5e3a2a','#3d4650'],12,{size:.22,speed:7,flat:true});announce('火药桶爆炸！');}
  if(e.type==='explosion'){sfx(e,'轰!!','#ff6a3a',1.3);speedLines(.4,.28);blast(e,e.kind==='cannon'?.85:1,e.kind==='cannon');dust(e.x,Math.max(0,e.y-.5),e.z,10,2.4);starBurst(e,2.6,'#ffcf6a');flash(.15);tone(70,.24,'sawtooth',.06);}
  if(e.type==='ventWarn'){announce('地面发烫！喷火口马上喷发');for(let j=0;j<5;j++)particles({x:e.x+(Math.random()-.5)*e.r,y:.3,z:e.z+(Math.random()-.5)*e.r},'#ffb347',1);}
  if(e.type==='ventBurst'){ringEffect({x:e.x,y:.15,z:e.z},'#ff7a1c',e.r*1.6,.35);ringEffect({x:e.x,y:.2,z:e.z},'#fff1a0',e.r*.9,.25);particles({x:e.x,y:.6,z:e.z},'#ff8a2a',16);starBurst({x:e.x,y:1,z:e.z},2.2,'#ffd34a');dust(e.x,0,e.z,6,1.4);impactPulse(.12);}
  if(e.type==='cloud'){const color=e.kind==='slow'?'#8ab8ff':e.kind==='virus'?'#c084ff':'#83f09a',glow=e.kind==='slow'?'#ffffff':e.kind==='virus'?'#efcfff':'#c6ffa8';splash(e,color,glow);dust(e.x,e.y,e.z,5,1.4);announce(e.kind==='slow'?'冰雾扩散！':e.kind==='virus'?'病毒云扩散！':'毒雾扩散！');tone(e.kind==='virus'?150:190,.18,'sawtooth');}
  if(e.type==='skill'&&(e.rush||e.level===3&&FILMS[e.kind]&&world.cinema)){impactFrame(70);if(!world.cinema)starBurst(e,2.6,'#fff6bd');impactPulse(.4);}
  else if(e.type==='skill'){
    const c=CHARACTERS[e.char]||characterOf(world.fighters[e.id]),kind=e.kind,color=kind==='shieldQuake'?'#80dfff':kind==='thunder'?'#ffe27a':kind==='flameKick'?'#ff8a2a':kind==='barrage'?'#ff8a3c':kind==='fistStorm'?'#ffcf5a':e.level===3?'#ffd84f':'#ffe6a1';
    if(kind==='shieldQuake'){ringEffect(e,color,e.radius,.5+e.level*.12);ringEffect({...e,y:e.y-.5},'#d4f6ff',e.radius*.6,.65);particles(e,color,24);}
    else if(kind==='fistStorm'){for(let j=0;j<6+e.level*3;j++){const a=Math.random()*Math.PI*2,r=Math.random()*e.radius*.8;starBurst({x:e.x+Math.cos(a)*r,y:e.y+.3+Math.random()*1.4,z:e.z+Math.sin(a)*r},1.2+Math.random()*.6,'#ffffff',j*.035,.16);}ringEffect(e,color,e.radius,.4);}
    else if(kind==='flameKick'){ringEffect(e,'#ff8a2a',e.radius,.45);for(let j=0;j<7+e.level*3;j++){const a=Math.random()*Math.PI*2,r=Math.random()*e.radius*.85;const p={x:e.x+Math.cos(a)*r,y:e.y+.2+Math.random()*1.2,z:e.z+Math.sin(a)*r};starBurst(p,1.2+Math.random()*.7,j%2?'#ffd34a':'#ff7a2a',j*.03,.18);particles(p,'#ff8a2a',3);}}
    else if(kind==='thunder'){for(let j=0;j<5+e.level*3;j++){const a=Math.random()*Math.PI*2,r=Math.random()*e.radius,p={x:e.x+Math.cos(a)*r,y:.4,z:e.z+Math.sin(a)*r};ringEffect(p,'#ffe27a',1.2,.25,j*.05);const bolt=fxMesh(new THREE.CylinderGeometry(.06,.14,9,6),'#fff6b0',scene,p.x,4.6,p.z,.95);effects.push({m:bolt,life:.16,max:.16,delay:j*.05});bolt.visible=false;starBurst({...p,y:.9},1.8,'#dff6ff',j*.05,.18);}ringEffect(e,'#8fe0ff',e.radius,.5);flash(.25);}
    else if(kind==='barrage'){for(let j=0;j<5+e.level*3;j++){const a=Math.random()*Math.PI*2,r=Math.random()*e.radius,p={x:e.x+Math.cos(a)*r,y:.4,z:e.z+Math.sin(a)*r};ringEffect(p,'#ff8a3c',1.1,.25,j*.05);starBurst({...p,y:.8},1.6,'#ffcf6a',j*.05,.18);}ringEffect(e,color,e.radius,.5);}
    else{for(let j=0;j<3;j++)ringEffect({...e,y:e.y+j*.6},color,e.radius*(1-j*.15),.35+j*.12);particles(e,color,18);}
    sfx({x:e.x,y:e.y+.6,z:e.z},e.level===3?'轰轰轰!':'轰!!',e.level===3?'#ffe14a':'#ff8a3a',e.level===3?1.6:1.3);if(e.level>=2)speedLines(.35+e.level*.1,.4);
    announce(e.kind==='duo'?'双星破浪！':`${e.level}级 · ${c.skillName}！`);tone(kind==='shieldQuake'?100:500,.3+e.level*.08,kind==='shieldQuake'?'sawtooth':'triangle');
    if(e.level>=2){flash(.2+e.level*.08);focusOn(e.x,1.2,e.z,12,.55);}
    skillFinale(e,color);
    if(e.level===3){letterbox(1.3);impactPulse(.3);}
  }
  if(e.type==='wallBounce'||e.type==='bodyCrash'){sfx(e,e.type==='wallBounce'?'哐!':'哗啦!','#ffb03a',1);particles(e,'#d6a564',16);starBurst(e,1.5,'#ffdc8a');announce(e.type==='wallBounce'?'撞栏反弹！':'撞碎箱子！');tone(85,.14,'triangle');}
  if(e.type==='lift'){announce(e.kind==='anchor'?'举起船锚！太重，走得很慢 · J前投 / U高投，砸中伤害极大':`举起${e.kind==='barrel'?'木桶':e.kind==='keg'?'火药桶（别让它碎在自己脚边！）':e.kind==='chest'?'宝箱':'木箱'} · J前投 / U高投`);tone(250,.1,'square');}
  if(e.type==='propThrow'){announce(e.high?'高抛！':'向前投掷！');tone(180,.1,'sawtooth');}
  if(e.type==='propBreak'){if(e.kind==='chest')chestPopFx(e);else debris(e,e.kind==='barrel'?['#a86a3c','#7a4a2a','#3d4650']:['#c08a50','#a06a36','#5e4636'],13,{size:.24,speed:7,flat:true});dust(e.x,Math.max(0,e.y-.5),e.z,6,1.4);starBurst(e,1.4,'#fff2b0');}
  if(e.type==='hazardWarn')startHazardWarning(e);
  if(e.type==='cannon'){announce(e.kind==='snowball'?'滚地雪球来了！跳起来躲':`${stageText('cannon')}！注意两侧`);tone(80,.28,'sawtooth');}
  if(e.type==='waveWarning'){announce(`${stageText('wave')}将从${e.dir>0?'左':'右'}侧袭来！`);tone(140,.35,'triangle');}
  if(e.type==='waveStart'){announce(e.kind==='sandstorm'?'沙暴来袭！空中也会被吹走':`${stageText('wave')}来袭！跳上高台！`);tone(65,.45,'sawtooth');}
  if(e.type==='guard'){noteGuard(e,e.damage>=GUARD.heavy?'heavy':'light');ringEffect(e,GUARD_SPARK[world.fighters[e.id]?.char]||'#8bd8ff',1.5,.18);starBurst(e,1.2,'#ffffff');announce('挡住了！');tone(220,.08,'triangle');}
  if(e.type==='parry'){impactFrame(56);noteGuard(e,'parry');sfx(e,'锵!','#fff2a0',1.1);ringEffect(e,'#fff1a0',1.7,.28);starBurst(e,1.6,'#fff6c0');announce(world.fighters[e.id]?.counterWindow>0?'精准格挡！ J / U 一闪':'精准格挡！');tone(760,.16,'triangle');}
  if(e.type==='guardBreak'){sfx(e,'咔嚓!','#ff6a3a',1.1);ringEffect(e,'#ff8b72',1.8,.3);starBurst(e,2,'#ffb0a0');announce('防御崩溃！');tone(90,.2,'sawtooth');}
  if(e.type==='knockdown'){ringEffect(e,'#ffb477',1.35,.25);}
  if(e.type==='wakeup'){ringEffect(e,'#b5f5ff',1.1,.25);}
  if(e.type==='recovery'){ringEffect(e,'#b5f5ff',1.1,.22);particles(e,'#e6faff',8);announce(e.id===localPlayerId?'受身成功！':'对手翻滚受身');tone(420,.1,'triangle');}
  if(e.type==='energy'&&e.id===localPlayerId)tone(500,.05,'triangle');
  if(e.type==='break'&&e.gold){
    if(e.kind==='chest')chestPopFx(e);else debris(e,['#a86a3c','#7a4a2a','#ffe574'],8,{size:.2,speed:5,flat:true});
    sfx(e,'+'+e.gold/1e6+'M','#ffda48',1.4);audio.play('pickup');
  }
  if(e.type==='break'&&!e.gold){if(e.kind==='chest')chestPopFx(e);else debris(e,e.kind==='barrel'?['#a86a3c','#7a4a2a','#3d4650']:['#c08a50','#a06a36'],9,{size:.2,speed:5.5,flat:true});announce(`${e.kind==='chest'?'金色宝箱开启':'箱子打开'}：${ITEM_NAMES[e.item]||'道具'}出现`);}
  if(e.type==='stickyAttach'){sfx(e,'啪嗒!','#ff5a3a',1.15);ringEffect(e,'#ff4a3a',1.8,.28);starBurst(e,1.7,'#ffd24a');announce(e.id===localPlayerId?'不好！黏着炸弹粘头上了！快砍中对手传出去！':`${nameOf(e.id)} 被粘上了定时炸弹！离他远点！`);}
  if(e.type==='stickyPass'){sfx(e,'甩锅!!','#ffe14a',1.35);speedLines(.55,.28);ringEffect(e,'#ffd24a',2.2,.3);starBurst(e,2.1,'#ffffff');announce(e.to===localPlayerId?'炸弹被传给你了！快打回去！':`${nameOf(e.from)} 把炸弹甩锅给了 ${nameOf(e.to)}！`);}
  if(e.type==='stickyPlant'){ringEffect(e,'#ff4a3a',1.3,.25);announce('黏着炸弹落在地上，靠近就会粘上！');}
  if(e.type==='assistCall'){const info=ASSIST_INFO[e.role]||ASSIST_INFO.cookCrew;assistCutin(e);dust(e.x,e.y,e.z,10,1.5);ringEffect({x:e.x,y:e.y+.12,z:e.z},info.color,2.4,.38);starBurst({x:e.x,y:e.y+1.2,z:e.z},2,'#fff4b0');sfx({x:e.x,y:e.y+.9,z:e.z},info.sfx,info.color,1.25);announce(info.call);}
  if(e.type==='assistAct'){const info=ASSIST_INFO[e.role]||ASSIST_INFO.cookCrew;particles(e,info.color,10);if(e.role==='vanguard')speedLines(.45,.25);}
  if(e.type==='assistLeave'){dust(e.x,e.y,e.z,7,1.1);}
  if(e.type==='pickup'){announce(`捡到 ${ITEM_NAMES[e.item]||'道具'} · 按 K 使用`);tone(620,.12,'triangle');}
  if(e.type==='ready'){announce(`战意水晶：${WEAPON_NAMES[world.fighters[e.id]?.char]||'武器'}发光，攻击 +35%，持续 10 秒（不占道具栏）`);if(e.x!==undefined)ringEffect(e,'#ffd66e',1.5,.45);tone(520,.16,'triangle');}
  if(e.type==='power'){announce('啤酒增幅：攻击 +55%，持续 8 秒！');ringEffect(e,'#ffd66e',1.4,.45);tone(700,.16,'triangle');}
  if(e.type==='poison'){announce('中毒！持续掉血');particles(e,'#8dffac',12);}
  if(e.type==='slow'){announce('减速！');particles(e,'#8ab8ff',12);}
  if(e.type==='dot'){const tag=label(String(e.damage),'#9dffb0',58);tag.position.set(e.x,e.y+1,e.z);tag.scale.set(.9,.35,1);scene.add(tag);effects.push({m:tag,life:.45,max:.45,v:new THREE.Vector3(0,1,0),sprite:true});}
  if(e.type==='crateDrop'){announce('空投箱来了！');tone(180,.12,'triangle');}
  if(e.type==='crateLand'){particles(e,'#d6a564',10);tone(110,.12,'square');}
  if(e.type==='heal'){announce('恢复 +20');particles(e,'#98f8b5');}
  if(e.type==='lifeLost'){resetCombos();announce(`失去一条命！剩余 ${e.lives} 命`);ringEffect(e,'#ff9b78',1.8,.35);tone(120,.18,'sawtooth');}
  if(e.type==='respawn'){announce('重新登场！');ringEffect(e,'#9df5ff',1.6,.35);}
  if(e.type==='pieceHit'){const c=e.kind==='ice'?'#d6f4ff':e.kind==='pillar'?'#e6c98f':'#c08a50';particles(e,e.kind==='ice'?'#d6f4ff':e.kind==='pillar'?'#e6c98f':'#c08a50',8);starBurst(e,1.3,'#ffffff');tone(e.kind==='ice'?520:110,.09,e.kind==='ice'?'triangle':'square',.04);}
  if(e.type==='pieceFall'){
    announce(e.kind==='mast'?'桅杆要倒了！快离开倒塌方向':e.kind==='pillar'?'石柱要塌了！快离开':'冰柱要炸了！快离开');tone(160,.4,'sawtooth',.05);
    if(e.fall==='burst')ringEffect({x:e.x,y:.12,z:e.z},'#7fd6ff',e.length,PIECE_FALL_TIME);
    else{const strip=new THREE.PlaneGeometry(2.5,e.length),m=new THREE.Mesh(strip,new THREE.MeshBasicMaterial({color:'#ff4a2a',transparent:true,opacity:.4,side:THREE.DoubleSide,depthWrite:false}));m.rotation.x=-Math.PI/2;const g=new THREE.Group();g.add(m);m.position.z=e.length/2;g.rotation.y=Math.atan2(e.dir.x,e.dir.z);g.position.set(e.x,.13,e.z);scene.add(g);effects.push({m:g,life:PIECE_FALL_TIME,max:PIECE_FALL_TIME,strip:true,keepGeo:false});}
  }
  if(e.type==='pieceCrash'){sfx({x:e.x,y:e.y+.6,z:e.z},e.fall==='burst'?'咔啦!':'轰隆隆!','#ffb03a',1.5);speedLines(.55,.4);
    const heavy=e.fall!=='burst',color=e.kind==='ice'?'#d6f4ff':e.kind==='pillar'?'#e6c98f':'#c08a50';
    particles(e,color,heavy?30:34);dust(e.x,0,e.z,heavy?14:10,heavy?2.4:2);ringEffect({...e,y:.15},color,heavy?2.6:e.length,.4);starBurst({...e,y:1},3,'#ffffff');
    for(let j=0;j<4&&heavy;j++)dust(e.baseX+e.dir.x*e.length*(j+1)/4,0,e.baseZ+e.dir.z*e.length*(j+1)/4,4,1.4);
    flash(.25);impactPulse(.3);announce(e.kind==='mast'?'桅杆倒下！':e.kind==='pillar'?'石柱崩塌！':'冰柱炸裂！');tone(55,.4,'sawtooth',.07);
  }
  if(e.type==='roundStart'){clearHighlight();bannerKey='';resetCombos();skyKO=null;if(takeWaits&&!rolling){takeWaits=false;studio.offer(true);}}
  if(e.type==='eliminated'){starBurst(e,3,'#ffffff');flash(.3);impactPulse(.2);announce(e.left>1?`${nameOf(e.id)} 被淘汰！还剩 ${e.left} 人`:`${nameOf(e.id)} 被淘汰！`);tone(70,.4,'sawtooth',.06);if(e.left<=1){slowMotion(.35,1);focusOn(e.x,e.y,e.z,10,1.2);}}
  if(e.type==='fight'){banner(world.bonus?'GO!':'FIGHT!','fight',.9);tone(880,.25,'square',.05);}
  if(e.type==='ko'){
    if(e.timeUp)banner('TIME UP','ko',2);else{banner('K.O.','ko',2);speedLines(.8,.6);slowMotion(.3,1.1);const k=skyKO?.sx===undefined?null:skyKO;if(k)focusOn(k.sx+1.2*k.dir,Math.max(k.y,k.sy)+1.6,k.sz-2,15,1.15);else focusOn(e.x,e.y+1.15,e.z,15,1.15);starBurst(e,3.4,'#ffffff');}
    const who=e.winner===null?'平局':`${nameOf(e.winner)} 拿下第 ${e.roundNo} 回合`;announce(who);tone(60,.6,'sawtooth',.07);
  }
  if(e.type==='end'){
    release();
    if(run){
      legResult=settleLeg(run,world);
      legResult.saved=saveRun(run);
    }
    const oneRound=world.brawl||world.stock||world.bestOf<=1;
    if(world.bonus){banner('TIME UP','ko',1);endHold=1.1;pendingEndWinner=0;}
    else if(oneRound&&(!world.training||tape.rolling)){
      banner(e.winner===null?'DRAW':'K.O.','ko',1.6);if(e.winner!==null){speedLines(.7,.5);flash(.4);c_stageCheer();}
      endHold=1.65;pendingEndWinner=e.winner;
    }else showResult(e.winner);
  }
}}
const WEAPON_NAMES={swordsman:'长剑',guardian:'盾牌',brawler:'拳套',gunner:'火枪',cook:'战靴',stormcaller:'法杖'};
const itemIcon={spicyMeat:'🌶',springBoots:'🥾',bomb:'💣',sticky:'🧨',assist:'📯',poison:'☠',virus:'🦠',meat:'🍖',beer:'🍺',slow:'❄',sword:'💎',trap:'⏳',rollball:'☃'};
const stateIcon={shock:'⚡',poison:'☠',ice:'❄',virus:'🦠',burn:'🔥',beer:'🍺',sword:'✦',charge:'⚔',sand:'⏳'};
const ITEM_NAMES={spicyMeat:'超辣烤肉',springBoots:'弹簧靴',bomb:'炸弹',sticky:'黏着炸弹',assist:'伙伴支援哨',poison:'毒瓶',virus:'病毒瓶',meat:'肉块',beer:'啤酒',slow:'冰冻瓶',sword:'战意水晶',trap:'流沙瓶',rollball:'雪球'};
function showResult(winner){
  if(rolling)return;
  tape.cut();studio.close();studio.offer(false);
  guide.close();
  endHold=0;pendingEndWinner=null;
  const multi=world.bestOf>1&&!world.stock&&!world.training;
  $('resultSub').textContent=world.teamMode?`${STAGES[world.stage]?.name||''} · 2v2 组队战`:world.brawl?`${STAGES[world.stage]?.name||''} · 四人乱斗`:multi?`${STAGES[world.stage]?.name||''} · 三局两胜`:STAGES[world.stage]?.name||'';
  $('resultTitle').textContent=winner===null?'DRAW':world.teamMode?`${TEAM_NAMES[world.winnerTeam]??''}获胜！`:`${nameOf(winner)} WIN!`;
  const frame=$('resultFrame'),stamp=$('resultStamp'),bountyEl=$('resultBounty');
  if(winner===null){
    frame.hidden=true;$('resultPortrait').removeAttribute('src');stamp.hidden=true;bountyEl.textContent='';
    $('resultQuote').textContent='';
  }else{
    const wf=world.fighters[winner],wc=CHARACTERS[wf.char],humanWon=world.teamMode?world.winnerTeam===world.fighters[localPlayerId].team:winner===localPlayerId;
    const bonus=world.brawl?20000000:multi?15000000:10000000;
    frame.hidden=false;frame.style.setProperty('--c',wc.color);
    $('resultPortrait').src=portraits[wf.char]||'';
    stamp.hidden=false;stamp.dataset.tone=humanWon?'win':'rival';stamp.textContent=humanWon?'悬赏达成！':'头号通缉！';
    bountyEl.innerHTML=`BOUNTY ★ ${formatBounty(wc.bounty+bonus)} <b>+${Math.round(bonus/1e6)}M UP!</b>`;
    $('resultQuote').textContent=`「${wc.quote}」`;
  }
  $('resultScore').textContent=(winner===null?'平局！':(world.teamMode?world.winnerTeam===world.fighters[localPlayerId].team:winner===localPlayerId)?'你赢了！':'再来挑战！')+(multi?` 回合比分 ${world.wins[0]} - ${world.wins[1]}`:'');
  const rank=$('resultRank');
  if(!run&&world.brawl&&world.ranking){rank.hidden=false;rank.innerHTML='';world.ranking.forEach((id,i)=>{const f=world.fighters[id],c=CHARACTERS[f.char],li=document.createElement('li');li.style.setProperty('--c',(teamColorOf(f)||SLOT_COLORS[id]));li.innerHTML=`<b>${i+1}</b><img alt="" src="${portraits[f.char]||''}"><span></span><em></em>`;li.querySelector('span').textContent=`${c.name} · ${formatBounty(c.bounty)}`;li.querySelector('em').textContent=id===localPlayerId?'YOU':world.teamMode&&f.team===world.fighters[localPlayerId].team?'ALLY':'CPU';rank.append(li);});}else rank.hidden=true;
  if(run)resultTour();
  sampleAt=-1;$('replay').hidden=highlights.length<3;$('studioResult').hidden=!tape.takes.length;
  if(!$('result').open)$('result').showModal();
}
function fighterStatus(p){const states=[];let kind='';const add=(active,text,tone)=>{if(active){states.push(text);if(!kind)kind=tone;}};add(p.counterWindow>0,'一闪 J / U','charge');add(p.spicyTime>0,'喷火 '+p.spicyTime.toFixed(1)+'s','burn');add(p.bootTime>0,'弹簧靴 '+p.bootTime.toFixed(1)+'s','charge');add(p.rushTime>0&&p.hp>0,'觉醒 '+p.rushTime.toFixed(1)+'s','sword');add(Boolean(p.stickyBomb),`定时炸弹 ${Math.max(0,p.stickyBomb?.timer||0).toFixed(1)}s · 快打人传出去！`,'burn');add(p.poisonTime>0,`中毒 ${p.poisonTime.toFixed(1)}s`,'poison');add(p.virusTime>0,`病毒感染 ${p.virusTime.toFixed(1)}s`,'virus');add(p.slowTime>0,`冻伤减速 ${p.slowTime.toFixed(1)}s`,'ice');add(p.burnTime>0,`炸伤 ${p.burnTime.toFixed(1)}s`,'burn');add((p.sinkTime||0)>.9,`下陷！快跳出去 ${Math.max(0,2.1-p.sinkTime).toFixed(1)}s`,'sand');add(p.vulnTime>0,`触电 ${(p.vulnTime||0).toFixed(1)}s`,'shock');add(p.weapon==='sword',`战意水晶 ${p.attackBoostTime.toFixed(1)}s`,'sword');add(p.attackBoostTime>0&&p.weapon!=='sword',`啤酒强化 ${p.attackBoostTime.toFixed(1)}s`,'beer');return {text:states.join(' · '),kind};}
function updateStatusBadge(id,p){const el=$(id),status=fighterStatus(p);if(p.pendingSkill){status.text=`${p.skillLevel}级必杀蓄力 ${p.skillWindup.toFixed(1)}s${status.text?' · '+status.text:''}`;status.kind='charge';}if(p.respawnProtection>0){status.text=`重生保护 ${p.respawnProtection.toFixed(1)}s${status.text?' · '+status.text:''}`;}if(status.text&&stateIcon[status.kind])status.text=stateIcon[status.kind]+' '+status.text;if(el.textContent!==status.text)el.textContent=status.text;el.hidden=!status.text;el.dataset.kind=status.kind;}

// ---- Input ----
const keys=new Set();
// Each move has a keyboard and touch equivalent. Keep the two layouts in the same order.
const padMoves=[
  ['移动与对战 · PS / Xbox',[
    ['移动 / 换角色与场地','左摇杆或十字键'],
    ['奔跑 / 跳跃','移动中按 L3 / ✕ 或 A'],
    ['轻击 / 重击','□ / △ 或 X / Y'],
    ['抓投 / 道具','○ / L2 或 B / LT'],
    ['防御 / 闪避','L1 / R1 或 LB / RB'],
    ['挑衅','R3']
  ]],
  ['必杀与菜单',[
    ['一级必杀','R2 或 RT'],
    ['二级必杀','R1 + R2 或 RB + RT'],
    ['主动觉醒','L1 + R1 或 LB + RB'],
    ['确认 / 返回','✕ / ○ 或 A / B'],
    ['按键表 / 翻页','分享或 View / ← →'],
    ['选人页进入满气练习','△ / Y'],
    ['开始 / 对战中看按键','Options 或 Menu']
  ]]
];
function moveGroups(page){
  const id=selectHidden()?world.fighters[localPlayerId].char:selection.p1;
  const pad=page==='pad';
  const rows=[
    [FINISHERS[id].name,'J J U','攻 攻 重','□ □ △ / X X Y'],
    ['反身截击','J U J','攻 重 攻','□ △ □ / X Y X'],
    ['疾冲破阵','奔跑中 U','奔跑中点重','跑动中 △ / Y'],
    ['空中追坠','空中 J J U','空中 攻 攻 重','空中 □ □ △ / X X Y'],
    ['蓄力破防','原地按住 U 约 0.6 秒','按住重约 0.6 秒','按住 △ / Y 约 0.6 秒']
  ];
  if(!pad)rows.push(['挑衅','T','长按朝向后松开']);
  const routes=['角色连招 · '+CHARACTERS[id].name,rows.map(([n,k,t,b])=>[n,pad?b:k,t])];
  return pad?[...padMoves,routes]:[moves[0],routes,...moves.slice(1)];
}
const moves=[
  ['必杀与觉醒',[
    ['一级必杀 · 1 格气','L','技'],
    ['二级必杀 · 2 格气','Shift + L','闪 + 技'],
    ['合体奥义 · 2v2 各 2 格','靠近队友按 L','靠近队友点技'],
    ['主动觉醒 · 1 格气','R + Shift','防 + 闪'],
    ['觉醒后轻击命中','接 U 或 L','接重或技']
  ]],
  ['移动与跳跃',[
    ['移动','W A S D / 方向键','推摇杆'],
    ['奔跑','同方向连按两次','轻点摇杆再推住'],
    ['跳跃 / 二段跳','空格 / 再按一次','跳 / 再点一次'],
    ['上下梯子','朝梯子走 / 反向走','朝梯子推 / 反向推'],
    ['攀上平台','跳起朝台边移动','跳起朝台边移动'],
    ['切换朝向辅助','Q','朝向']
  ]],
  ['攻击与连招',[
    ['三段连击','连按 J','连点攻'],
    ['突进攻击','移动 + J','移动 + 攻'],
    ['重击 / 破防','U','重'],
    ['上挑','↑ + U 或 W + U','摇杆向上 + 重'],
    ['空中追击','跳起连按 J','跳起连点攻'],
    ['空中下砸','空中按 U','空中点重'],
    ['拼刀角力','连按 J','连点攻']
  ]],
  ['防御与脱身',[
    ['正面防御','按住 R','按住防'],
    ['精准格挡','命中前按 R','命中前点防'],
    ['格挡后反击 / 挑飞','精准后按 J / U','精准后点攻 / 重'],
    ['闪避','Shift','闪'],
    ['落地前翻滚受身','方向 + 空格','摇杆 + 跳'],
    ['刚被击出场时自救','空格','跳']
  ]],
  ['抓投与道具',[
    ['抓人 / 举物','靠近按 I','靠近点抓'],
    ['举起后移动','方向键 / WASD','推摇杆'],
    ['前投','J 或 I','攻或抓'],
    ['高投','U 或 ↑ + I','重或向上 + 抓'],
    ['被抓时挣脱','连按 J / U / I','连点攻 / 重 / 抓'],
    ['开箱 / 拾取','J 打开，走近拾取','攻打开，走近拾取'],
    ['用道具 / 吹支援哨','K','道具']
  ]],
  ['选人与菜单',[
    ['切换角色','← → 或 A / D','点角色头像'],
    ['切换场地','↑ ↓ 或 W / S','点场地'],
    ['开始对战','Enter','点开始对战'],
    ['满气练习模式','选人页按 P','点满气练习模式'],
    ['开关声音','M','点声音'],
    ['打开 / 关闭按键表','H / Esc','全部按键 / ×']
  ]]
];
const guide=$('controlHelp'),guideScroll=guide.querySelector('.guide-scroll');
function guidePage(page){
  const manual=page==='manual',touch=page==='touch';
  guide.dataset.page=page;
  for(const button of guide.querySelectorAll('[data-guide]')){
    button.setAttribute('aria-pressed',String(button.dataset.guide===page));
  }
  guide.querySelector('.help-content').hidden=!manual;
  $('moveList').hidden=manual;
  if(!manual){
    $('moveGroups').replaceChildren(...moveGroups(page).map(([title,rows])=>{
      const group=document.createElement('section'),heading=document.createElement('h3');
      heading.textContent=title;group.append(heading);
      for(const [name,key,tap] of rows){
        const row=document.createElement('div'),input=document.createElement('b');
        input.textContent=touch?tap:key;
        row.append(name,input);group.append(row);
      }
      return group;
    }));
  }
  guideScroll.scrollTop=0;
}
function openGuide(){
  if(guide.open||$('result').open)return;
  if(selectHidden())release();
  lastTap.time=0;
  $('guideState').textContent=netRole!=='solo'?'联机对战继续中':selectHidden()?'单机已暂停':'';
  $('studioGuide').hidden=netRole!=='solo'||!tape.takes.length;
  guidePage(activePad?'pad':touchControls?'touch':'keyboard');
  guide.showModal();
}
for(const button of document.querySelectorAll('[aria-controls="controlHelp"]'))button.onclick=openGuide;
for(const button of guide.querySelectorAll('[data-guide]'))button.onclick=()=>guidePage(button.dataset.guide);
$('guideClose').onclick=()=>guide.close();
guide.addEventListener('click',event=>{
  if(event.target!==guide)return;
  const box=guide.getBoundingClientRect();
  if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)guide.close();
});
const guidePaused=()=>guide.open&&netRole==='solo';

const moveCodes=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
const DIRECTION={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'},lastTap={dir:'',time:0};
function action(code){
  if(studio.open||guide.open||chart.open||legend.open||$('result').open)return;
  if((code==='ShiftLeft'||code==='ShiftRight')&&serialInput().guard)code='Awaken';
  const p=world.fighters[localPlayerId];if(!selectHidden()||connectionAttempt.pending||hold.active||world.ended||world.intro>0||world.roundOver>0||(netRole!=='solo'&&(!netConn?.open||!world.online)))return;if(netRole!=='guest'&&[...moveCodes,'Space','KeyJ','KeyU','KeyI','KeyK','KeyL','ShiftLeft','ShiftRight','Sprint','Awaken','KeyT','KeyR','HeavyDown','HeavyUp'].includes(code))started=true;const data={input:serialInput(),level:code==='KeyL'?(serialInput().guard?3:padState.b[5]||keys.has('ShiftLeft')||keys.has('ShiftRight')?2:1):1};if(!networkAction(code,data))return;applyAction(p,code,data);}
addEventListener('keydown',e=>{
  if(studio.open||chart.open||legend.open||e.target.closest('input,textarea,select')||$('result').open||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.code==='KeyH'){
    e.preventDefault();
    if(!e.repeat)guide.open?guide.close():openGuide();
    return;
  }
  if(guide.open)return;
  if(!selectHidden()){selectKey(e);return;}
  if([...moveCodes,'Space','KeyJ','KeyU','KeyI','KeyK','KeyL','KeyR','KeyT','ShiftLeft','ShiftRight'].includes(e.code))e.preventDefault();unlockAudio();keys.add(e.code);if(!e.repeat)action(e.code==='KeyU'?'HeavyDown':e.code);
  // Double-tapping a direction starts a run, as in Grand Battle.
  if(!e.repeat&&moveCodes.includes(e.code)){const dir=DIRECTION[e.code],now=performance.now();if(lastTap.dir===dir&&now-lastTap.time<260){action('Sprint');lastTap.time=0;}else{lastTap.dir=dir;lastTap.time=now;}}
});
addEventListener('keyup',e=>{if(keys.delete(e.code)&&e.code==='KeyU')action('HeavyUp');});
let touchControls=null;if(isTouchDevice())touchControls=createTouchControls({keys,action,unlock:unlockAudio});
function release(){if(rolling)return;if(keys.has('KeyU')||padState.b[3]||world.fighters[localPlayerId]?.charge!=null||touchControls)action('CancelHold');padState=readPad(null);activePad=null;touchControls?.release();keys.clear();world.fighters[localPlayerId].jumpBuffer=0;if(netRole==='guest')sendNet({t:'input',round:world.round||0,input:neutralInput()});else if(netRole==='host')sendSnapshot();}
addEventListener('blur',()=>{padSuspended=true;release();});
addEventListener('focus',()=>{padSuspended=false;});
document.addEventListener('visibilitychange',()=>{release();last=performance.now();acc=0;});
for(const [id,code] of [['jumpButton','Space'],['attackButton','KeyJ'],['heavyButton','KeyU'],['grabButton','KeyI'],['bombButton','KeyK'],['skillButton','KeyL']])$(id).onclick=()=>{unlockAudio();action(code);$(id).blur();};
renderer.domElement.addEventListener('pointerdown',()=>{unlockAudio();document.activeElement?.blur();});
function removeEffect(e){scene.remove(e.m);if(e.glove){e.m.traverse(o=>{if(o.geometry&&!o.userData.ink)o.geometry.dispose();});return;}if(e.sfx){e.m.material.dispose();return;}if(e.strip){e.m.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});return;}if(e.sprite)e.m.material.map.dispose();if(e.star){e.m.material.dispose();return;}if(!e.shared){if(!e.keepGeo)e.m.geometry?.dispose();e.m.material.dispose();}}
function clearVisualEffects(){
  clearHighlight();resetCombos();skyKO=null;
  $('cutin').classList.remove('show');$('letterbox').classList.remove('on');
  $('splash').classList.remove('panel');document.body.classList.remove('cinematic');cardShown=null;
  fx.clear();cine?.props?.clear();for(const m of models)if(m?.rush){m.rush.props.clear();m.rush=null;}
  for(const st of fxState)st.swing={};
  clearGhosts();clearWarnings();
  clearPieceModels();
  for(const h of stickyHeads)h.visible=false;
  for(const m of assistModels.values()){scene.remove(m.root);}assistModels.clear();
  for(const map of [bombModels,cloudModels,propModels,cannonModels,shotModels]){for(const m of map.values()){scene.remove(m);m.traverse(o=>{if(!o.userData.ink)o.geometry?.dispose();if(!o.userData.shared&&o.material&&!isSharedMaterial(o.material)&&o.material.side!==THREE.BackSide)o.material.dispose();});}map.clear();}
  for(const e of effects)removeEffect(e);effects.length=0;
}

// ---- Match flow and select screen ----
// Brawl fills the four slots with the two picks plus the roster members not yet chosen.
function brawlRoster(){return [selection.p1,selection.p2,selection.p3,selection.p4];}
let brawlMode='',itemPractice=null;
function matchOptions(){if(run)return tourOptions(run);const {training,stock,online}=world;if(brawlMode&&!training&&!stock&&!online)return {chars:brawlRoster(),teams:brawlMode==='team'?[0,1,0,1]:undefined,stage:selection.stage,bestOf:1,roundTime:120,intro:3.6};return {chars:[selection.p1,world.online?guestChar:selection.p2],stage:selection.stage,bestOf:training||stock?1:3,roundTime:training?120:99,intro:training?0:3.6};}
function reset(){
  if(netRole==='guest')return;
  studio.close();studio.offer(false);takeWaits=false;
  const {training,online,stock}=world,round=(world.round||0)+1;world=createWorld({cpuLevel:run?legLevel(run.leg,selection.level):selection.level,...matchOptions(),partners:online?[selection.partners[0],guestPartner]:selection.partners});Object.assign(world,{training,online,stock,round,rematchVotes:[false,false]});
  legResult=null;
  if(run)prepareLeg(world,run);
  else{world.bestOf=world.brawl||training||stock?1:3;world.intro=training?0:3.6;}
  guestInput.clear();netEvents.length=0;acc=0;netSendAcc=0;netBroadcastAcc=0;bannerKey='';timeScale=1;slowLeft=0;focusShot=null;endHold=0;pendingEndWinner=null;
  if(stock)world.fighters.forEach(p=>p.lives=3);started=online||(selectHidden()&&!training);if(training)world.fighters[1].x=-1.6;
  if(itemPractice)prepareFullPractice(world);
  keys.clear();$('result').close();clearVisualEffects();if(selectHidden())announce(world.fullPractice?'满气练习 · 必杀冷却后自动回满':stock?'三命模式 · 还有三条命':training?'按 J / U / I 测试攻击':'');sendSnapshot();
}
function requestRematch(){
  if(run){advanceTour();return;}
  if(netRole==='solo'){reset();return;}
  if(!world.ended)return;
  if(netRole==='guest'){sendNet({t:'rematch',round:world.round||0});return;}
  voteRematch(world,0,world.round||0);if(agreed())reset();else sendSnapshot();
}
// Both want another match, and neither is in the middle of a video.
const agreed=()=>Boolean(netRole==='host'&&world.online&&!hold.active&&world.ended&&world.rematchVotes?.every(Boolean)&&!studio.open&&!guestFilming);
const selectHidden=()=>$('select').hidden;
function hideSelect(){guide.close();$('select').hidden=true;document.activeElement?.blur();}
function showSelect(){
  if(run)leaveTour();
  if(itemPractice){
    const {training,stock,mode}=itemPractice;
    itemPractice=null;brawlMode=mode;Object.assign(world,{training,stock});
    $('training').textContent=training?'对手：静止练习':'对手：战斗 AI';
    $('select').hidden=false;reset();
  }
  endHold=0;pendingEndWinner=null;$('result').close();$('select').hidden=false;if(netRole==='solo')started=false;if(!started)world.card=null;refreshSelect();$('startMatch').focus();}
function startMatch(){if(netRole==='guest')return;unlockAudio();saveSelection();hideSelect();reset();}
function posterCard(slotLabel,id,c,portrait){
  const b=document.createElement('button');b.className='card';b.dataset.id=id;b.style.setProperty('--c',c.color);
  b.innerHTML=`<span class="w-top"><span class="w-wanted">WANTED</span><span class="w-ep"></span></span><span class="face">${portrait?`<img alt="" src="${portrait}">`:''}<i class="w-pin"></i></span><span class="w-name"><b></b><em class="w-role"></em></span><span class="w-bounty"></span><small></small>`;
  b.querySelector('.w-ep').textContent=c.epithet;b.querySelector('.w-pin').textContent=slotLabel;b.querySelector('b').textContent=c.name;b.querySelector('.w-role').textContent=c.title;
  b.querySelector('.w-bounty').textContent=`★ ${formatBounty(c.bounty)}`;b.querySelector('small').textContent=c.blurb;return b;
}
function stageCard(id,s){
  const b=document.createElement('button');b.className='card stage-card';b.dataset.id=id;
  b.innerHTML='<span class="w-top"><span class="w-wanted">SEA CHART</span><span class="w-ep">决战海域</span></span><span class="face"><i class="w-pin">STAGE</i></span><b></b><small></small>';
  b.querySelector('b').textContent=s.name;b.querySelector('small').textContent=s.sub;return b;
}
function buildSelect(){
  ['p1','p2','p3','p4'].forEach((slot,i)=>{
    const tag=document.createElement('label'),pick=document.createElement('select');
    tag.className='partner';tag.textContent='支援哨';pick.id=slot+'Partner';
    for(const [value,label] of Object.entries({auto:'随机搭档',cookCrew:'炊事班 · 补血',bombard:'炮兵队 · 轰炸',vanguard:'护卫队 · 破防'}))pick.add(new Option(label,value));
    pick.value=selection.partners[i];
    pick.onchange=()=>{selection.partners[i]=pick.value;saveSelection();previewSelection();pick.blur();};
    tag.appendChild(pick);$(slot+'Roster').previousElementSibling.appendChild(tag);
  });
  for(const [slot,label,list] of [['p1','1P',$('p1Roster')],['p2','2P',$('p2Roster')],['p3','3P',$('p3Roster')],['p4','4P',$('p4Roster')]])for(const id of CHARACTER_IDS){const c=CHARACTERS[id],b=posterCard(label,id,c,portraits[id]);b.onclick=()=>{selection[slot]=id;saveSelection();previewSelection();};list.appendChild(b);}
  for(const id of STAGE_IDS){const t=THEMES[id],s=STAGES[id],b=stageCard(id,s);b.querySelector('.face').style.setProperty('--bg',`linear-gradient(180deg,${t.skyTop},${t.skyBottom} 55%,${t.floor} 56%,${t.deckTop})`);b.onclick=()=>{selection.stage=id;saveSelection();previewSelection();};$('stageList').appendChild(b);}
}
function refreshSelect(){
  $('inspectFighter').href='glb-study.html?m=tripo-'+(selection.p1==='swordsman'?'pirate':selection.p1)+'&zoom=1';
  for(const [slot,list] of [['p1',$('p1Roster')],['p2',$('p2Roster')],['p3',$('p3Roster')],['p4',$('p4Roster')]])for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.id===selection[slot]));
  for(const row of document.querySelectorAll('.pick-row.extra'))row.hidden=!world.brawl;
  $('p3Hint').textContent=world.teamMode?'（你的队友）':'（对手）';$('p4Hint').textContent=world.teamMode?'（对手）':'';
  for(const id of ['p3Roster','p4Roster'])for(const b of $(id).children)b.disabled=netRole==='guest'||world.online;
  for(const b of $('stageList').children)b.setAttribute('aria-pressed',String(b.dataset.id===selection.stage));
  const guest=netRole==='guest';
  document.querySelectorAll('.partner select').forEach((sel,i)=>{sel.disabled=guest||(i>0&&world.online);});
  for(const b of [...$('p2Roster').children,...$('stageList').children,$('randomRival')])b.disabled=guest||world.online;
  for(const b of $('p1Roster').children)b.disabled=guest;
  $('startMatch').disabled=guest;$('startMatch').textContent=guest?'等待房主开始…':world.online?'开始联机对战 ▶':'开始对战 ▶';
  $('ruleLabel').textContent=world.teamMode?'2v2 组队战 · 队友不会误伤 · 消灭对方全队获胜 · 120 秒':world.brawl?'四人乱斗 · 最后站着的人获胜 · 120 秒':world.training?'练习模式 · 不限时间':world.stock?'三命制 · 一局定胜负':'三局两胜 · 每局 99 秒';
}
// While browsing the menu the arena behind shows the current picks.
function previewSelection(){refreshSelect();if(netRole==='solo'&&!selectHidden())reset();}
function selectKey(e){
  if(e.code==='KeyP'&&!e.repeat){e.preventDefault();$('itemPractice').click();return;}
  const cycle=(list,value,dir)=>list[(list.indexOf(value)+dir+list.length)%list.length];
  if(['ArrowLeft','KeyA','ArrowRight','KeyD'].includes(e.code)&&netRole!=='guest'){e.preventDefault();selection.p1=cycle(CHARACTER_IDS,selection.p1,e.code==='ArrowLeft'||e.code==='KeyA'?-1:1);previewSelection();}
  else if(['ArrowUp','KeyW','ArrowDown','KeyS'].includes(e.code)&&netRole==='solo'){e.preventDefault();selection.stage=cycle(STAGE_IDS,selection.stage,e.code==='ArrowUp'||e.code==='KeyW'?-1:1);previewSelection();}
  else if(e.code==='Enter'&&e.target===document.body){e.preventDefault();startMatch();}
}
buildSelect();
// Campaign state stays outside the shared match and PeerJS snapshots.
let run=null,previousMode=null,legResult=null;
const chart=$('chart'),legend=$('legend');
function badges(){
  for(const card of $('p1Roster').children){
    const done=hasBadge(card.dataset.id);
    card.classList.toggle('legendary',done);
    card.querySelector('.w-pin').textContent=done?'★ 通关':'1P';
  }
}
function chartScreen(){
  const leg=ROUTE[run.leg],hero=CHARACTERS[run.hero];
  $('chartBounty').textContent=hero.name+'　★ '+money(run.bounty);
  $('legTitle').textContent='第 '+(run.leg+1)+' 关　'+leg.name;
  $('legRule').textContent=leg.rule+(run.leg===2?'':' · 电脑'+CPU_LEVELS[legLevel(run.leg,selection.level)].name);
  $('legRivals').textContent=routeDetails(run);
  $('sail').textContent=run.leg?'继续航行 ▶':'出航 ▶';
  seaChart($('seaChart'),run);
  chart.showModal();
}
function openTour(){
  if(netRole!=='solo'||connectionAttempt.pending||selectHidden()||chart.open)return;
  if(navigator.userActivation?.isActive)unlockAudio();
  saveSelection();release();
  previousMode={training:world.training,stock:world.stock,mode:brawlMode};
  run=loadRun(selection.p1)||voyage(selection.p1);
  chartScreen();
}
function leaveTour(){
  chart.close();legend.close();
  const {training,stock,mode}=previousMode;
  run=legResult=previousMode=null;
  brawlMode=mode;Object.assign(world,{training,stock});
  $('select').hidden=false;reset();badges();
}
function resultTour(){
  if(!legResult)return;
  const {won,complete,gain}=legResult;
  const leg=ROUTE[world.tourLeg],record=world.record,hero=CHARACTERS[run.hero];
  const saved=legResult.saved;
  $('resultRank').hidden=true;
  $('resultSub').textContent='悬赏航线　'+(world.tourLeg+1)+' / 5　'+leg.name;
  $('resultTitle').textContent=complete?'新晋传奇':won?'悬赏达成':'再试一次';
  $('resultFrame').hidden=false;
  $('resultFrame').style.setProperty('--c',hero.color);
  $('resultPortrait').src=portraits[run.hero];
  $('resultStamp').hidden=false;
  $('resultStamp').dataset.tone=won?'win':'rival';
  $('resultStamp').textContent=world.bonus?'击破 '+record.broken:won?'过关！':'挑战失败';
  $('resultBounty').textContent=money(run.bounty)+(won?'　+'+gain/1e6+'M':'');
  $('resultQuote').textContent=!won?'保留已获得的赏金，从本关重试。':complete?'五关全通！你的传奇悬赏令已签发。':'下一站　'+ROUTE[run.leg].name;
  $('resultScore').textContent=(world.bestOf>1?world.wins.join(' : ')+'　':'')+'总用时 '+timeText(run.elapsed)+'　最高 '+run.combo+' 连击'+(saved?'':'　浏览器未保存进度');
  if(won){audio.dip(1.3);audio.play(complete?'legend':'clearLeg');}
}
function advanceTour(){
  if(!legResult)return;
  if(legResult.complete){
    if(legend.open)return;
    const canvas=$('posterArt');
    $('savePoster').hidden=true;
    legend.showModal();
    legendPoster(canvas,run,portraits[run.hero]).then(()=>{
      $('savePoster').href=canvas.toDataURL('image/png');
      $('savePoster').hidden=false;
    });
    return;
  }
  $('result').close();
  if(legResult.won)chartScreen();else reset();
}
$('openTour').onclick=openTour;
$('chartBack').onclick=showSelect;
chart.oncancel=e=>{e.preventDefault();showSelect();};
$('result').oncancel=e=>{if(run){e.preventDefault();showSelect();}};
$('legendBack').onclick=()=>legend.close();
$('sail').onclick=()=>{
  unlockAudio();chart.close();hideSelect();brawlMode='';
  world.training=world.stock=false;
  reset();audio.play(world.tourLeg===4?'boss':'sail');
};
badges();

$('startMatch').onclick=startMatch;
$('randomRival').onclick=()=>{selection.p2=CHARACTER_IDS[Math.floor(Math.random()*CHARACTER_IDS.length)];previewSelection();};
 $('glbButton').textContent=TRIPO_PREVIEW?'角色模型：Tripo':useGlb?'角色模型：Blender':'角色模型：程序生成';
 $('glbButton').onclick=()=>{if(TRIPO_PREVIEW){try{localStorage.setItem('gb-tripo','0');}catch{}const u=new URL(location.href);u.searchParams.set('tripo','0');location.href=u.toString();return;}try{localStorage.setItem('gb-tripo','1');}catch{}const u=new URL(location.href);u.searchParams.set('tripo','1');location.href=u.toString();};
const muteLabel=()=>{$('muteButton').textContent=audio.muted?'声音：关':'声音：开';};
$('muteButton').onclick=()=>{audio.unlock();audio.setMuted(!audio.muted);muteLabel();$('muteButton').blur();};muteLabel();
addEventListener('keydown',e=>{if(e.code==='KeyM'&&!e.repeat&&!guide.open&&!studio.open&&!e.target.closest('input,textarea,select')&&!e.metaKey&&!e.ctrlKey&&!e.altKey){audio.unlock();audio.setMuted(!audio.muted);muteLabel();}});
$('menuButton').onclick=()=>{showSelect();$('menuButton').blur();};$('resultMenu').onclick=showSelect;
$('restart').onclick=()=>{if(world.ended&&netRole!=='solo')requestRematch();else reset();$('restart').blur();};$('playAgain').onclick=requestRematch;
$('keyToggle').onclick=()=>{
  const open=document.querySelector('footer').classList.toggle('expanded');
  $('keyToggle').setAttribute('aria-expanded',String(open));
  $('keyToggle').textContent=open?'收起快捷栏':'快捷栏';
  $('keyToggle').blur();
};
$('aimButton').onclick=()=>{action('KeyQ');$('aimButton').blur();};
$('training').onclick=()=>{if(netRole!=='solo')return;brawlMode='';world.training=!world.training;$('training').textContent=world.training?'对手：静止练习':'对手：战斗 AI';reset();refreshSelect();};
$('cpuLevel').onclick=()=>{if(netRole!=='solo')return;selection.level=(selection.level+1)%CPU_LEVELS.length;saveSelection();reset();refreshSelect();};
$('livesMode').onclick=()=>{if(netRole==='guest')return;brawlMode='';world.stock=!world.stock;reset();refreshSelect();};
const pickBrawl=kind=>()=>{if(netRole!=='solo')return;brawlMode=brawlMode===kind?'':kind;if(brawlMode){world.training=false;world.stock=false;$('training').textContent='对手：战斗 AI';}reset();refreshSelect();};
$('brawlMode').onclick=pickBrawl('ffa');$('teamMode').onclick=pickBrawl('team');
$('itemPractice').onclick=()=>{
  if(netRole!=='solo'||connectionAttempt.pending||selectHidden())return;
  itemPractice={training:world.training,stock:world.stock,mode:brawlMode};
  brawlMode='';world.training=true;world.stock=false;
  $('training').textContent='对手：静止练习';
  if(navigator.userActivation?.isActive)unlockAudio();
  hideSelect();reset();
};
$('platformPractice').onclick=()=>{if(netRole!=='solo')return;brawlMode='';world.training=true;$('training').textContent='对手：静止练习';hideSelect();reset();Object.assign(world.fighters[0],{x:0,z:-2.2});Object.assign(world.fighters[1],{x:6,z:3});announce('按空格 · 跳上中央高台');};

// ---- HUD ----
const hudCache=new Map();
let brawlCards=null;
function buildBrawlHud(){
  const root=$('brawlHud');root.innerHTML='';brawlCards=[];
  for(let i=0;i<4;i++){
    const el=document.createElement('div');el.className='bcard';el.style.setProperty('--c',SLOT_COLORS[i]);el.style.gridColumn=i<2?String(i+1):String(i+2);
    el.innerHTML=`<img alt=""><div class="bbody"><div class="bplate"><span></span><b></b></div><div class="bhp"><i class="blag"></i><i class="bfill"></i></div><div class="bfoot"><span class="bpips"><i></i><i></i><i></i></span><small></small></div></div>`;
    root.append(el);
    const q=s=>el.querySelector(s);
    brawlCards.push({el,img:q('img'),name:q('b'),tag:q('.bplate span'),fill:q('.bfill'),lag:q('.blag'),pips:[...q('.bpips').children],sub:q('small'),char:''});
  }
}
function updateBust(img,p){
  if(!TRIPO_PREVIEW||!TRIPO_CHARS[p.char])return;
  const mood=portraitMood(p,fighterWon(world,p),world.cinema);
  const base=portraits[p.char],src=mood==='normal'?base:base.replace('.png','-'+mood+'.png');
  if(img.getAttribute('src')!==src){
    img.src=src;
    img.dataset.mood=mood;
  }
}
function updateBrawlHud(){
  if(!brawlCards)buildBrawlHud();
  world.fighters.forEach((p,i)=>{
    const c=brawlCards[i];if(!c)return;
    if(c.char!==p.char){c.char=p.char;c.name.textContent=CHARACTERS[p.char].name;c.img.src=portraits[p.char]||'';}
    updateBust(c.img,p);
    const hp=clamp(p.hp,0,100),key='bc'+i;
    if(hudCache.get(key)!==hp){hudCache.set(key,hp);c.fill.style.width=hp+'%';c.lag.style.width=hp+'%';c.el.classList.toggle('low',hp>0&&hp<=30);c.el.classList.toggle('out',hp<=0);}
    const mate=world.teamMode&&p.team===world.fighters[localPlayerId].team,tag=i===localPlayerId?'YOU':mate?'ALLY':'CPU';if(c.tag.textContent!==tag)c.tag.textContent=tag;
    // Team mode groups each team on its own side of the clock.
    const color=teamColorOf(p)||SLOT_COLORS[i],col=world.teamMode?(p.team===0?1:4)+world.fighters.filter(f=>f.team===p.team&&f.id<p.id).length:(i<2?i+1:i+2),layout=color+col;
    if(c.layout!==layout){c.layout=layout;c.el.style.setProperty('--c',color);c.el.style.gridColumn=String(col);}
    c.pips.forEach((pip,j)=>pip.classList.toggle('on',p.energy>=j+1));
    const fs=fighterStatus(p),sub=hp<=0?'淘汰':p.pendingSkill?'蓄力中':fs.text?fs.text.split(' · ')[0]:p.item?itemIcon[p.item]+' '+ITEM_NAMES[p.item]:'';
    if(c.sub.textContent!==sub)c.sub.textContent=sub;
  });
}
function setHud(el,prop,value){const key=el.id+prop;if(hudCache.get(key)===value)return;hudCache.set(key,value);if(prop==='text')el.textContent=value;else if(prop==='html')el.innerHTML=value;else el.style.setProperty(prop,value);}
function updateHud(){
  const multi=world.bestOf>1&&!world.stock&&!world.training,need=Math.ceil((world.bestOf||1)/2);
  if(world.brawl)updateBrawlHud();
  else world.fighters.forEach((p,i)=>{
    const k=i?'p2':'p1',max=p.maxHp||100,hp=clamp(p.hp,0,max),pct=100*hp/max;
    const meter=$(i?'rivalHP':'playerHP');
    if(meter.getAttribute('aria-valuemax')!==String(max))meter.setAttribute('aria-valuemax',String(max));
    if(meter.getAttribute('aria-valuenow')!==String(combatNumber(hp)))meter.setAttribute('aria-valuenow',String(combatNumber(hp)));
    updateBust($(k+'Portrait'),p);
    setHud($(k+'Fill'),'width',pct+'%');setHud($(k+'Lag'),'width',pct+'%');$(i?'rivalHP':'playerHP').toggleAttribute('data-low',hp>0&&hp<=30);
    const marks=multi?Array.from({length:need},(_,j)=>`<i class="${world.wins[i]>j?'on':''}"></i>`).join(''):world.stock?Array.from({length:3},(_,j)=>`<i class="${p.lives>j?'on':''}"></i>`).join(''):'';
    setHud($(k+'Wins'),'html',marks);
    setHud($(i?'rivalInfo':'playerInfo'),'text',`${combatNumber(hp)} HP${p.item?'  ·  '+itemIcon[p.item]+' '+ITEM_NAMES[p.item]:''}`);
    const cells=$(k+'Gauge').children;for(let j=0;j<3;j++){const f=clamp(p.energy-j,0,1);cells[j].style.setProperty('--f',(f*100).toFixed(0)+'%');cells[j].classList.toggle('full',f>=1);}
    setHud($(k+'Lv'),'text',String(Math.floor(p.energy)));
  });
  if(!world.brawl){updateStatusBadge('playerStatus',world.fighters[0]);if(!world.bonus)updateStatusBadge('rivalStatus',world.fighters[1]);}
  document.body.classList.toggle('brawl',Boolean(world.brawl));$('brawlHud').hidden=!world.brawl;
  document.body.classList.toggle('bonus',!!world.bonus);
  $('openTour').disabled=netRole!=='solo'||connectionAttempt.pending;
  $('tourScore').hidden=!run||!world.record||world.ended||world.intro>0;
  if(!$('tourScore').hidden)setHud($('tourScore'),'text',world.bonus?'击破 '+world.record.broken+'　+'+money(world.record.treasure):'第 '+(run.leg+1)+' 关 · '+ROUTE[run.leg].name+'　★ '+run.bounty/1e6+'M');
  if(run){
    setHud($('restart'),'text','重试本关');
  }else setHud($('restart'),'text','重新开局');
  const t=$('time');setHud(t,'text',world.training?'∞':String(Math.ceil(world.time)));t.toggleAttribute('data-low',!world.training&&world.time<=10);
  const final=multi&&world.wins[0]===need-1&&world.wins[1]===need-1;
  setHud($('roundLabel'),'text',world.bonus?'BONUS':world.teamMode?'TEAM BATTLE':world.brawl?'FREE-FOR-ALL':world.training?(world.fullPractice?'满气练习':'TRAINING'):world.stock?'STOCK ×3':multi?(final?'FINAL ROUND':`ROUND ${world.roundNo}`):'1 ROUND');
  setHud($('p1Tag'),'text',localPlayerId===0?'YOU':'HOST');setHud($('p2Tag'),'text',world.tourLeg===4?'BOSS':localPlayerId===1?'YOU':world.online?'FRIEND':world.training?'DUMMY':'CPU');
  const local=world.fighters[localPlayerId],c=characterOf(local);
  const paired=duoPartner(world,local);
  const ultimate=local.energy>=3&&local.blocking&&!local.skillCD&&!world.cinema;
  const hint=activePad&&ultimate?'终极奥义 · R2 / RT'+(!local.rushUsed?'　觉醒 · R1 / RB':''):ultimate?(touchControls?'终极奥义 · 点「技」':'终极奥义 · 按 L')+(!local.rushUsed?(touchControls?'　觉醒 · 点「闪」':'　觉醒 · 按 Shift'):''):world.fullPractice&&!started?'终极奥义 · '+(activePad?'L1 + R2 / LB + RT':touchControls?'按住「防」再点「技」':'按住 R 再按 L'):paired?'合体奥义 · '+(touchControls?'点「技」':'按 L'):local.blocking&&!local.rushUsed&&local.energy>=1&&!world.cinema?'主动觉醒 · '+(touchControls?'点「闪」':'按 Shift')+'  −1 气':'';
  setHud($('powerHint'),'text',hint);$('powerHint').hidden=!hint;
  setHud($('attackLabel'),'text',world.clash?'拼刀 · 连按！':local.counterWindow>0?'一闪反击！':`连击 / 移动+J ${c.moveAttack==='shot'?'射击':c.moveAttack==='rush'?'突进拳':c.moveAttack==='shieldBash'?'盾冲':'冲刺斩'}`);
  setHud($('bombLabel'),'text',local.item?(local.item==='sword'?'装备战意水晶':`使用${ITEM_NAMES[local.item]}`):local.carrying?'正举着容器':'先打碎箱子');
  setHud($('skillLabel'),'text',ultimate?'终极奥义':paired?'双人合体':local.pendingSkill?`蓄力 ${local.skillWindup.toFixed(1)}s`:local.energy<1&&!world.fullPractice?'能量不足':local.skillCD>0?`${local.skillCD.toFixed(1)}s`:c.skillName);
  $('skillButton').title=`${c.skillName}：L 一级 · Shift+L 二级 · R+L 三级`;
  const status=world.clash?'拼刀 · 连按 J':local.counterWindow>0?'一闪 · J / U':local.grabbedBy!==null?'被擒抱 · 连按 J/U/I 挣脱':local.grabbedTarget!==null?'已抱住对手 · J 前投 / U 高投':local.carrying?'举着容器 · J前投 / U高投':local.knocked>0?'倒地中':local.blocking?'防御中':local.climbing?'爬梯中':local.poisonTime>0?'中毒 · 禁止闪避':local.virusTime>0?'病毒感染 · 禁止闪避':local.slowTime>0?'冰冻减速 · 禁止闪避':local.terrain==='quicksand'?'陷入流沙 · 减速、跳不高':local.terrain==='ice'?'冰面 · 加速但会打滑':'';
  setHud($('movement'),'text',`${local.climbing?'梯子':local.grounded?(local.support==='ground'?'地面':'高台'):'空中'} · 二段跳 ${local.jumps}/2${status?' · '+status:''}`);
  setHud($('aimButton'),'text',`Q · 朝向辅助：${local.aimAssist===false?'关':'开'}`);
  touchControls?.setState({item:local.item?ITEM_NAMES[local.item]:local.carrying?'投掷':'',aimOn:local.aimAssist!==false,skill:ultimate?'终极奥义':paired?'合体！':local.pendingSkill?'蓄力中':local.energy<1&&!world.fullPractice?'能量不足':local.skillCD>0?'冷却中':'必杀'});
  const voted=world.rematchVotes?.[localPlayerId],otherVoted=world.rematchVotes?.[1-localPlayerId];
  $('playAgain').disabled=netRole!=='solo'&&Boolean(voted);
  setHud($('playAgain'),'text',legResult?(legResult.complete?'领取悬赏令':legResult.won?'下一关 ▶':'重试本关'):netRole==='solo'?'再战':voted?'已准备 · 等待朋友':otherVoted?'朋友已准备 · 再战':'准备再战');
  $('restart').disabled=netRole==='guest'&&!world.ended||Boolean(run&&world.ended);
  setHud($('cpuLevel'),'text','电脑难度：'+CPU_LEVELS[selection.level].name);$('cpuLevel').disabled=netRole!=='solo'||world.training;
  setHud($('livesMode'),'text',world.stock?'三命模式：开':'三命模式：关');setHud($('brawlMode'),'text',world.brawl&&!world.teamMode?'四人乱斗：开':'四人乱斗：关');setHud($('teamMode'),'text',world.teamMode?'2v2 组队：开':'2v2 组队：关');$('brawlMode').disabled=$('teamMode').disabled=netRole!=='solo';$('livesMode').disabled=netRole==='guest';$('training').disabled=netRole!=='solo';$('itemPractice').disabled=$('platformPractice').disabled=netRole!=='solo'||connectionAttempt.pending;
  // "ROUND n" is derived from state so the guest sees the same banner from snapshots.
  const vsOn=!world.bonus&&world.roundNo===1&&world.intro>1.9&&started&&selectHidden()&&!world.training&&!world.brawl,vs=$('vs');
  if(vsOn&&!vs.classList.contains('show')){
    const [a,b]=world.fighters;vs.style.setProperty('--c1',CHARACTERS[a.char].color+'d9');vs.style.setProperty('--c2',CHARACTERS[b.char].color+'d9');
    world.fighters.forEach((p,i)=>{const c=CHARACTERS[p.char],k=i+1;$('vsCard'+k)?.style.setProperty('--c',c.color);$('vsP'+k).src=portraits[p.char]||'';$('vsName'+k).textContent=c.name;$('vsTitle'+k).textContent=`${c.epithet} · ${c.title}`;$('vsBounty'+k).textContent=`BOUNTY ★ ${formatBounty(c.bounty)}`;});
    $('vsStage').textContent=world.tourLeg===4?'FINAL · 头号通缉':`STAGE · ${STAGES[world.stage]?.name||''}`;vs.classList.add('show');tone(330,.3,'square',.04);
  }
  else if(!vsOn&&vs.classList.contains('show'))vs.classList.remove('show');
  comboState.forEach((c,i)=>{if(world.tick-c.tick>150||world.tick<c.tick)$('combo'+i).classList.remove('show');});
  const key=`${world.round}-${world.roundNo}`;
  if(world.intro>0&&world.intro<=1.85&&started&&selectHidden()&&bannerKey!==key){bannerKey=key;banner(world.bonus?'BONUS<small>30 秒 · 砸桶抢宝</small>':world.teamMode?'TEAM BATTLE<small>READY…</small>':world.brawl?'BRAWL<small>READY…</small>':final?'FINAL ROUND<small>READY…</small>':`ROUND ${world.roundNo}<small>READY…</small>`,'',1.6);tone(440,.2,'triangle');}
}

// ---- Per-frame visuals ----
const tmpFocus=new THREE.Vector3(0,1.2,0);let camDist=20,camOrbit=0,cineExit=null;
const viewAspect=()=>rolling?camera.aspect:innerWidth/innerHeight,baseFov=()=>viewAspect()<1?48:34;
function setFov(v){if(camera.fov!==v){camera.fov=v;camera.updateProjectionMatrix();}}
const shotPos=new THREE.Vector3();
function updateCamera(dt){
  if(world.cinema&&cineCam){   // the shot list is already smooth inside a shot; easing here would blur its cuts
    camera.position.copy(cineCam.pos);camera.lookAt(cineCam.look.x,cineCam.look.y,cineCam.look.z);camera.rotateZ(cineCam.roll);setFov(cineCam.fov);
    if(!cineExit)focusShot=null;   // the push-in of the release belongs to the moment before
    cineExit={pos:camera.position.clone(),turn:camera.quaternion.clone(),fov:cineCam.fov,t:0};return;
  }
  // Frame every fighter still standing (both in a duel).
  const aspect=viewAspect(),live=world.fighters.filter(p=>p.hp>0&&(!rolling||rolling.cast.includes(p.id))),framed=live.length?live:world.fighters;
  const duel=!world.brawl&&!world.bonus&&aspect>1.25;
  let {x:fx,y:fy,z:fz,d:dist}=battleFrame(framed,aspect,baseFov(),duel);
  if(rolling){   // a video has no HUD to leave room for; in an upright picture two who are far apart would shrink to dots: stay with the hero
    dist=Math.min(dist*(aspect<1?.8:.9),aspect<1?30:25);const room=Math.max(0,.92*Math.tan(baseFov()*Math.PI/360)*aspect*dist-1.3),hero=world.fighters[rolling.cast[0]];
    if(hero?.hp>0)fx=clamp(fx,hero.x-room,hero.x+room);
  }
  if(world.bonus){dist=Math.max(dist,Math.min(40,14/aspect+15));fx*=.74;fz=fz*.65+1;}
  const intro=world.roundNo===1&&world.intro>1.8&&started?Math.min(1,(world.intro-1.8)/1.8):0;dist+=intro*9;fy+=intro*1.5;
  let closeUp=false;
  if(focusShot){focusShot.left-=dt;if(focusShot.left>0){fx=focusShot.x;fy=focusShot.y;fz=focusShot.z;dist=focusShot.dist*(rolling&&aspect<1?1.35:1);closeUp=true;}else focusShot=null;}
  // Once the K.O. hit freeze ends, glide in on the round winner striking a victory pose with his quote bubble.
  if(!closeUp){
    const winId=world.roundOver>0&&world.roundOver<(world.matchOver?1.65:1.95)?world.roundWinner:endHold>0&&endHold<1.25?pendingEndWinner:null;
    const wp=winId!==null&&winId!==undefined?world.fighters[winId]:null;
    if(wp&&wp.hp>0){fx=wp.x;fy=wp.y+1.45;fz=wp.z;dist=11.4;closeUp=true;}
  }
  if(cineExit&&!cineExit.t){tmpFocus.set(fx,fy,fz);camDist=dist;}   // the fight view starts where it belongs; only the lens travels
  // Ease back in slowly. A dead zone keeps tiny repeated knocks from
  // pumping the lens. Never shift the arena for an ordinary impact.
  tmpFocus.x+=(fx-tmpFocus.x)*(1-Math.exp(-dt*5));
  tmpFocus.z+=(fz-tmpFocus.z)*(1-Math.exp(-dt*5));
  tmpFocus.y+=(fy-tmpFocus.y)*(1-Math.exp(-dt*3));
  if(Math.abs(dist-camDist)>.18||closeUp)camDist+=(dist-camDist)*(1-Math.exp(-dt*(closeUp?5:dist>camDist?7:2.1)));
  camOrbit+=((reduceMotion?0:intro*.48)-camOrbit)*(1-Math.exp(-dt*4));
  const elevation=duel||rolling?.264:.45,plane=Math.sqrt(1-elevation*elevation);
  shotPos.set(tmpFocus.x+Math.sin(camOrbit)*camDist*plane,tmpFocus.y+camDist*elevation,tmpFocus.z+Math.cos(camOrbit)*camDist*plane);
  camera.position.copy(shotPos);camera.lookAt(tmpFocus);
  if(cineExit){   // glide from the last shot to the fight view: position, turn (with its tilt) and lens arrive together, exactly
    const t=cineExit.t=Math.min(1,cineExit.t+dt/.55),e=1-(1-t)**3;
    if(t>=1||reduceMotion){cineExit=null;setFov(baseFov());}
    else{camera.position.lerpVectors(cineExit.pos,shotPos,e);camera.quaternion.slerpQuaternions(cineExit.turn,camera.quaternion.clone(),e);setFov(lerp(cineExit.fov,baseFov(),e));
      for(const m of crateModels){const a=m.position,q=camera.position;if(Math.hypot(q.x-a.x,q.z-a.z)<1.4&&q.y>a.y-.4&&q.y<a.y+2.4)m.visible=false;}}   // the lens may fly through one: not seen from inside (set anew every frame)
  }else setFov(baseFov());   // a video may have another shape than the window
}
function animateFighter(p,i,m,dt){
  const reacts=Boolean(m.glb?.tripo&&m.glb.actions.flinch_high);   // has the flinch clips: they bend him, so the body is not tipped or squashed as a whole
  const c=p.char,facing=Math.atan2(p.fx,p.fz),t=world.tick*STEP;
  const mu=c==='cook'&&p.attackTime>0&&p.attackType==='heavy'?CHARACTERS.cook.heavy.multi:null;
  const hover=mu?mu.hover*Math.sin(Math.PI*clamp(1-p.attackTime/mu.duration,0,1)):0;   // the spinning kick lifts him off the ground
  const standoff=p.climbing?.4:0;   // the climber hangs a little away from the wall so the body does not sink into the deck
  m.root.position.set(p.x-p.fx*standoff,p.y+hover,p.z-p.fz*standoff);
  let spin=p.skillTime>0&&p.skillTime<=.4&&!p.pendingSkill&&p.skillLevel!==3&&c==='swordsman'?(1-p.skillTime/.4)*Math.PI*4:0;
  // Tripo cook's U is a whirlwind kick: the WHOLE model turns once (the clip keeps the leg out and the torso square), because
  // spinning only the spine inside the clip twists the chest apart.
  if(m.glb?.tripo&&c==='cook'&&p.attackTime>0&&p.attackType==='heavy'){
    const mu=CHARACTERS.cook.heavy.multi,k=clamp(1-p.attackTime/mu.duration,0,1),e=clamp((k-.06)/.8,0,1);   // three fast turns while the kick is out
    spin=Math.PI*2*mu.turns*(e*e*(3-2*e));}
  if(p.tech==='JUJ'&&p.attackTime>0){
    const turn=clamp((1-p.attackTime/.38)/.44,0,1);
    spin+=Math.PI*2*turn*turn*(3-2*turn);
  }
  m.body.rotation.set(0,facing+spin,0);
  const walking=p.grounded&&Math.hypot(p.vx,p.vz)>1;
  m.legs.forEach((leg,j)=>leg.rotation.set(walking?Math.sin(p.walk+j*Math.PI)*.6:!p.grounded?-.4:-.045,0,p.grounded?(j?1:-1)*(walking?.025:c==='brawler'?.105:.065):0));
  const bend=(k,e)=>{m.legs.forEach((leg,j)=>{if(leg.userData.knee)leg.userData.knee.rotation.x=k[j];});m.arms.forEach((arm,j)=>{if(arm.userData.elbow)arm.userData.elbow.rotation.x=e[j];});};
  {const run0=p.running?1.5:.9;bend(walking?[0,1].map(j=>Math.max(0,-Math.cos(p.walk+j*Math.PI))*run0+.08):[.085,.085],walking?[0,1].map(j=>-(p.running?.95:.3)-Math.max(0,Math.sin(p.walk+j*Math.PI))*.25):[-.3,-.38]);}
  m.arms[0].rotation.set(walking?-Math.sin(p.walk)*.5:-.16,0,-.13);
  const ranged=CHARACTERS[c].moveAttack==='shot';
  m.arms[1].rotation.set(c==='brawler'?-.9:-.34,0,.14);
  if(c==='brawler'&&!walking){m.arms[0].rotation.x=-1;m.arms[0].rotation.z=.35;m.arms[1].rotation.z=-.35;}
  if(ranged&&!walking)m.arms[1].rotation.set(c==='gunner'?-1.1:-.8,0,-.1);
  if(p.running&&walking&&p.attackTime<=0){m.arms[0].rotation.set(.95,0,.25);m.arms[1].rotation.set(.95,0,-.25);m.legs.forEach((leg,j)=>leg.rotation.x=Math.sin(p.walk+j*Math.PI)*1.05);}
  if(!walking&&p.grounded&&p.knocked<=0&&p.hp>0)poseStance(m,c);
  poseCombat(m,p,world.tick);
  let bodyY=walking?Math.abs(Math.sin(p.walk))*.07:Math.sin(t*2.5+i)*.02,lean=walking?(p.running?-.4:-.12):0,roll=0,pitch=0,squash=1;
  if(p.grabbedBy!==null){const s=Math.sin(world.tick*.2)*.18;m.arms[0].rotation.x=-1.9+s;m.arms[1].rotation.x=-1.9-s;m.legs.forEach((leg,j)=>leg.rotation.x=(j===0?-.65:.65)+s);roll=1.15;}
  else{
    roll=p.freed&&!p.grounded?0:p.knocked>0?-.9:reacts?0:p.hurtTime>0?-.2:p.stun>0?-.24:0;pitch=p.knocked>0?0:lean+(!p.grounded?-.08:0);
    squash=p.hurtTime>0&&!reacts?1.04+Math.sin(world.tick*.8)*.025:(p.landTime||0)>0?1-(p.landTime/.2)*.12:1;
    const air=(m.air??={pose:null,flip:0,jumps:0});
    if(p.jumps===2&&air.jumps!==2&&!p.grounded){air.flip=.001;ringEffect({x:p.x,y:p.y+.08,z:p.z},'#ffffff',1.15,.3);ringEffect({x:p.x,y:p.y+.14,z:p.z},'#bfe8ff',.7,.22);dust(p.x,p.y-.15,p.z,6,.9);}
    air.jumps=p.jumps;
    if(!p.grounded&&!p.attackTime&&!p.skillTime){
      // Pose targets per phase: takeoff stretch -> rising tuck -> apex float -> falling brace. Values are eased so nothing snaps.
      const vy=p.vy,rise=clamp(vy/9,-1,1),side=Math.sin(i*1.7)>0?1:-1;
      let T;
      if(vy>7)T=[-.25,.35,.15,.1,-.6*side,.3,-.6*side,-.3,-.25,-.25];             // stretch off the ground, arms swing up
      else if(vy>1.5)T=[-.95*side,.25*side,1.25,.7,-2.1,.55,-1.5,-.5,-.55,-.7];   // knee drive, one arm reaching up
      else if(vy>-2.5)T=[-.75,-.55,1.35,1.2,-.45,1.15,-.45,-1.15,-.7,-.7];        // apex: tucked, arms spread for balance
      else T=[-.3*side,.2*side,.25,.45,-.3,.95+Math.min(.5,-vy*.03),-.3,-.95-Math.min(.5,-vy*.03),-.35,-.35]; // falling: legs brace for the landing
      air.pose??=T.slice();
      const k=1-Math.exp(-dt*(vy>7?22:12));for(let n=0;n<T.length;n++)air.pose[n]+=(T[n]-air.pose[n])*k;
      const q=air.pose;
      m.legs[0].rotation.x=q[0];m.legs[1].rotation.x=q[1];
      m.arms[0].rotation.set(q[4],0,-q[5]);m.arms[1].rotation.set(q[6],0,-q[7]);
      bend([q[2],q[3]],[q[8],q[9]]);
      pitch+=rise*-.12;
    }else if(p.grounded){air.pose=null;air.flip=0;}
    // double jump: no somersault, just a second push off thin air - legs kick down then tuck, arms sweep down and back up
    if(air.flip>0&&!p.grounded&&p.knocked<=0){air.flip+=dt;const f=Math.min(1,air.flip/.32),push=Math.sin(Math.min(1,f*1.6)*Math.PI);if(!p.attackTime&&!p.skillTime){bend([.3+push*.9,.9-push*.5],[-.5,-.5]);m.legs[0].rotation.x=-.2-push*.5;m.legs[1].rotation.x=.25+push*.35;m.arms[0].rotation.set(.5-f*2.4,0,-.6);m.arms[1].rotation.set(.5-f*2.2,0,.6);}pitch+=Math.sin(f*Math.PI)*.12;if(air.flip>.32)air.flip=0;}
    // landing: absorb with the knees, drop the hips, arms come forward, then straighten
    if(p.grounded&&(p.landTime||0)>0&&!p.attackTime&&!p.skillTime&&!p.blocking){const k=Math.sin(clamp(p.landTime/.2,0,1)*Math.PI*.5);bend([1.2*k,1.05*k],[-.5*k,-.5*k]);m.legs[0].rotation.x=-.65*k;m.legs[1].rotation.x=-.5*k;m.arms[0].rotation.set(-.6*k,0,-.3*k);m.arms[1].rotation.set(-.5*k,0,.3*k);bodyY-=.34*k;pitch+=.16*k;}
  }
  if(p.throwTime>0){const follow=1-p.throwTime/.3;m.arms[0].rotation.x=m.arms[1].rotation.x=-2.65+follow*(p.throwHigh?1.1:2.3);roll=-Math.sin(follow*Math.PI)*.25;}
  if(p.pendingSkill){squash=.88;bodyY=-.04;m.arms[0].rotation.set(c==='guardian'?-1.5:-.9,0,.3);m.arms[1].rotation.set(-2.5,0,-.35);if(c==='gunner'||c==='stormcaller'){m.arms[1].rotation.set(-2.9,0,-.1);}}
  if(p.thrownTime>0&&!p.grounded&&p.grabbedBy===null){roll=-.9-(.65-p.thrownTime)*Math.PI*2;m.legs[0].rotation.x=-.8;m.legs[1].rotation.x=.7;}
  const beerActive=p.attackBoostTime>0&&p.weapon!=='sword';if(beerActive&&!p.recoveryTime)pitch+=Math.sin(t*3.4+i)*.035;
  // Round outcome and intro poses for the procedural fallback rig: loser lies on the deck, winner raises a fist, intro flourishes an arm.
  const introU=introWindow(world);
  if(p.hp<=0&&p.grounded){pitch=-1.45;roll=0;bodyY=.25;}
  else if(fighterWon(world,p)&&p.grounded&&p.knocked<=0){m.arms[1].rotation.set(-2.9,0,-.25);m.arms[0].rotation.set(-.2,0,.5);bodyY=Math.abs(Math.sin(t*6))*.12;roll=0;pitch=0;}
  else if(introU>=0&&introU<.85&&p.grounded){const k=Math.sin(introU/.85*Math.PI);m.arms[1].rotation.set(-.34-2.1*k,0,-.25*k);}
  // ---- Life in the pose: breathing, wind-up and follow-through, jump stretch, trailing hair and cloth ----
  const speedNow=Math.hypot(p.vx,p.vz),calm=p.grounded&&p.attackTime<=0&&!p.blocking&&p.skillTime<=0&&!p.pendingSkill&&p.knocked<=0&&p.stun<=0&&p.grabbedBy===null&&!p.carrying&&p.grabbedTarget===null&&p.hp>0;
  if(calm&&!walking){
    const br=Math.sin(t*2.3+i*1.3);
    squash*=1+br*.013;m.arms[0].rotation.x+=br*.05;m.arms[1].rotation.x+=Math.sin(t*2.3+i*1.3+.6)*.05;m.arms[0].rotation.z+=Math.sin(t*1.7+i)*.03;
    roll+=Math.sin(t*.9+i*2)*.018;      // slow weight shift
  }
  let leanZ=0;
  if(p.attackTime>0&&['light','dash','air','rush','heavy','upper','slam','shieldBash'].includes(p.attackType)){
    const total=['heavy','slam','upper','shieldBash'].includes(p.attackType)?.5:p.attackType==='rush'?.4:p.attackType==='dash'?.38:.34,sw2=clamp(1-p.attackTime/total,0,1);
    // wind up (crouch back), snap forward, then hold the recovery a beat
    // The articulated waist supplies most of the strike motion. Keep grounded
    // feet steady instead of tipping the whole rig around its floor origin.
    const whole=p.grounded?.18:1;
    if(sw2<.3){const k=sw2/.3;pitch-=k*.16*whole;leanZ=-k*.16;squash*=1-k*.015;}
    else if(sw2<.62){const k=(sw2-.3)/.32;pitch+=Math.sin(k*Math.PI)*.3*whole;leanZ=-.16+k*.42;squash*=.985+k*.025;}
    else{const k=(sw2-.62)/.38;pitch+=(1-k)*.12*whole;leanZ=(1-k)*.26;}
  }
  if(!p.grounded&&p.knocked<=0&&p.grabbedBy===null){const st2=clamp(Math.abs(p.vy)*.0075,0,.09);squash*=p.vy>0?1+st2:1-st2*.4;}
  const xz=1/Math.sqrt(Math.max(.5,squash));
  const tremble=world.hitStop>0&&(p.hurtTime>0||p.knocked>0)&&p.hp>0?.05:0;
  m.body.rotation.x=pitch;m.body.rotation.z=roll;m.body.scale.set(xz,squash,xz);
  if(leanZ&&!p.recoveryTime)m.body.position.z=leanZ*.55;
  {
    const back=clamp(speedNow*.045,0,.55)+(!p.grounded?(p.vy>2?-.22:p.vy<-2?.3:0):0);
    for(const w of m.sway||[])w.o.rotation[w.ax]=w.base+Math.sin(t*(3+w.ph)+w.ph*2)*w.amp*(.55+Math.min(1,speedNow/6))+(w.ax==='x'?back*w.drag:0);
  }
  if(p.recoveryTime>0){const a=(1-p.recoveryTime/.22)*Math.PI*2;m.body.rotation.x=a;m.body.rotation.z=0;m.body.position.set(0,1.3*(1-Math.cos(a)),-1.3*Math.sin(a));}else m.body.position.set(tremble?(Math.random()-.5)*tremble*2:0,bodyY-(p.sink||0)*.45,tremble?(Math.random()-.5)*tremble*2:0);
  driveGlb(m,p,dt,walking);
  const impulse=reacts?null:hitLean(m,p,facing);
  if(impulse&&!world.cinema&&!p.recoveryTime&&p.grabbedBy===null){
    // Local pitch/roll follow the actual knockback vector, also on rear hits.
    m.body.rotation.set(impulse.pitch,facing,impulse.roll,'YXZ');
  }
  if(m.glb?.tripo){
    // IK already supplies hip compression and planted feet. Procedural whole-
    // body bobbing/squash would move those planted boots through the deck.
    if(p.grounded&&p.hp>0&&p.knocked<=0&&(p.hurtTime<=0||reacts)&&!p.recoveryTime){
      m.body.position.y=-(p.sink||0)*.45;m.body.scale.set(1,1,1);
      m.body.rotation.x=0;m.body.rotation.z=0;
    }
    // Picking the power-up up already warms the blade (pulsing); equipping it turns the whole blade molten gold.
    const swordEquipped=p.weapon==='sword',swordHeld=p.item==='sword',pulse=.5+.5*Math.sin(world.tick*.12);
    for(const material of m.glb.tripoSwordMaterials){material.emissive.set(swordEquipped?'#ffad12':swordHeld?'#ffd27a':'#000000');material.emissiveIntensity=swordEquipped?.75+.25*pulse:swordHeld?.25+.3*pulse:0;}
    const buckler=m.glb.root.getObjectByName('TripoBuckler');if(buckler)buckler.visible=!(world.shots||[]).some(sh=>sh.owner===p.id&&sh.style==='shield')&&!(p.ult&&p.ult.kind==='shieldQuake');   // the shield is in the air
    for(const material of m.glb.tripoAuraMaterials){material.emissive.set(swordEquipped||swordHeld?'#ff9a10':'#000000');material.emissiveIntensity=swordEquipped?.22+.08*pulse:swordHeld?.1+.1*pulse:0;}
  }
  // Held by a Tripo fighter: lie on his back across the holder's shoulders, resting on the head, like the
  // crate. The core keeps the opponent chest-high in front of the holder; this is a visual-only override.
  // The blend eases in when picked up and, importantly, eases OUT when thrown: the core launches the
  // opponent from chest height, so without it he would pop from the head to the chest as he flies off.
  const holderIndex=p.grabbedBy!==null&&p.hp>0?world.fighters.findIndex(q=>q.id===p.grabbedBy):-1;
  if(holderIndex>=0&&models[holderIndex]?.glb?.tripo)m.heldBy=holderIndex;
  const holderModel=m.heldBy!==undefined?models[m.heldBy]:null,own=Boolean(holderModel?.glb?.hips&&m.glb?.hips);   // both have the personal grips
  if(p.throwing&&m.glb?.hips)poseHolder(m.body,c,holdState(p,m.throwTime.extra),facing,(p.sink||0)*.45);
  if(holderIndex>=0&&own){
    const h=world.fighters[holderIndex];poseVictim(m,p,h,holdState(h,holderModel.throwTime.extra),reduceMotion?0:t);
    if(h.char==='stormcaller'&&!reduceMotion&&!world.hitStop&&Math.random()<dt*22){   // held by nothing but the storm: small sparks jump around him
      const a=Math.random()*Math.PI*2,at=m.handover?.at?.p;if(at){const s=fxMesh(new THREE.BoxGeometry(.05,.05,.5+Math.random()*.4),Math.random()<.5?'#fff6b0':'#8fe0ff',scene,at.x+Math.cos(a)*.75,at.y+(Math.random()-.4)*1.8,at.z+Math.sin(a)*.6,.95);s.rotation.set(Math.random()*3,Math.random()*3,0);effects.push({m:s,life:.1,max:.1});}
    }
    m.fall=h.throwing?throwFall(h.char,h.throwing.high):null;
  }else if(!(p.knocked>0))m.fall=null;
  m.heldBlend=own?0:holderIndex>=0&&holderModel?.glb?.tripo?Math.min(1,(m.heldBlend||0)+dt/.1):Math.max(0,(m.heldBlend||0)-dt/.22);
  if(m.heldBlend>0&&holderModel?.glb?.tripo){
    const h=world.fighters[m.heldBy],k=m.heldBlend*m.heldBlend*(3-2*m.heldBlend);
    const lying=new THREE.Euler(-Math.PI/2+Math.sin(world.tick*.2)*.05,Math.atan2(h.fx,h.fz)+Math.PI/2,Math.sin(world.tick*.17)*.06,'YXZ');
    const from=m.body.rotation.clone();
    const turn=Math.atan2(Math.sin(lying.y-from.y),Math.cos(lying.y-from.y));
    m.body.rotation.set(from.x+(lying.x-from.x)*k,from.y+turn*k,from.z+(lying.z-from.z)*k);
    const centre=new THREE.Vector3(0,HELD_BODY_CENTRE,0).applyQuaternion(new THREE.Quaternion().setFromEuler(lying));
    const over=new THREE.Vector3(h.x-centre.x,h.y+tripoCarryHeight(holderModel.glb.root.scale.y,holderModel.glb.tripoCfg.carryBottom)+HELD_BODY_THICKNESS/2-centre.y,h.z-centre.z);
    m.root.position.lerp(over,k);
    m.body.position.multiplyScalar(1-k);
  }
  carryOver(m,holderIndex>=0,world.hitStop>0&&!world.ended?0:dt,{skip:Boolean(world.cinema)||p.respawnTimer>0||skyKO?.id===p.id,place:holderIndex>=0?.2:p.freed?.18:m.flight||.42,turn:.24,even:holderIndex<0});
  m.syncSurface();
  updateGuard(m.guard,p.blocking&&p.hp>0&&!world.cinema,t,dt,m.guardNews);m.guardNews=null;
  // The hit pose and face must survive the freeze frame, and the costume keeps its own colours:
  // a hit is one short white pop, immunity is a light on the outline only.
  const protectedNow=p.invuln>0&&p.hp>0&&p.grabbedBy===null;
  const skin=m.glb?.tripoSway?.body.material,film=world.cinema?.level===3&&Boolean(FILMS[world.cinema.kind]);
  m.body.visible=!!skin||!protectedNow||Math.floor(world.tick/6)%2!==0;
  if(skin){
    // In a film everybody keeps the colours of the costume; only a burnt target comes out of the last blow black.
    const c=world.cinema,tint=!film||c.targets.includes(p.id)&&cineK(c.kind,(cine?.t??c.t)/c.T)>.8201;   // the held picture still shows him clean
    const soot=tint?Math.min(1,p.burnTime*1.8):0,ice=film?0:Math.min(1,p.slowTime*2),shock=!film&&p.vulnTime>0&&!reduceMotion?.12*(1+Math.cos(t*19)):0;
    const hot=!film&&p.spicyTime>0?.19:0;
    skin.color.setRGB(1-soot*.69-ice*.34+shock+hot,1-soot*.73+shock-hot,1-soot*.66+ice*.36-hot);
    const cue=bodyCue(m.cue??={},p,{immune:protectedNow||p.respawnProtection>0&&p.hp>0,cinema:!!world.cinema,frozen:world.hitStop>0&&!world.ended,still:reduceMotion,time:t,dt}),lights=m.glb.tripoSway.uniforms;
    lights.hit.value=cue.hit*(film?.45:1);lights.guard.value=cue.guard;
  }
  m.poisonFx.visible=!film&&p.poisonTime>0;m.poisonBubbles.forEach((b,j)=>{b.position.x=Math.cos(b.userData.a+t*(1.5+j*.08))*b.userData.r;b.position.z=Math.sin(b.userData.a+t*(1.5+j*.08))*b.userData.r;b.position.y=.35+((b.userData.y+t*(.55+j*.04))%2.25);b.scale.setScalar(.8+Math.sin(t*7+j)*.25);});
  m.virusFx.visible=!film&&p.virusTime>0;m.virusFx.rotation.y=-t*2.2;m.virusNodes.forEach((n,j)=>{n.position.y=n.userData.y+Math.sin(t*9+j)*.13;n.rotation.x+=dt*(2+j*.2);n.rotation.y+=dt*3;n.scale.setScalar(.8+Math.abs(Math.sin(t*8+j))*.65);});
  m.iceFx.visible=!film&&p.slowTime>0;m.iceShards.forEach((s,j)=>{s.material.opacity=.55+Math.sin(t*6+j)*.2;s.scale.setScalar(.92+Math.sin(t*5+j)*.08);});
  m.faceFlush.material.opacity=beerActive?.15+Math.sin(t*5)*.035:0;m.blushCheeks.forEach((b,j)=>{b.material.opacity=beerActive?.48+Math.sin(t*6+j)*.1:0;});
  m.burnFx.visible=!film&&p.burnTime>0;m.smoke.forEach((s,j)=>{s.position.y=s.userData.y+((1.25-p.burnTime)*(.65+j*.05))%1.4;s.position.x=Math.cos(s.userData.a+t*1.8)*(.4+j*.025);s.material.opacity=Math.min(.8,p.burnTime*.65)*(j%2?.55:1);});
  const armed=p.item==='sword'||p.weapon==='sword',swordActive=p.weapon==='sword';m.weaponGlow.material.opacity=armed?(swordActive?.9:.3):0;m.swordTrail.material.opacity=swordActive?.34+Math.abs(Math.sin(t*10))*.24:0;m.swordSparks.forEach((s,j)=>{const travel=(t*.9+s.userData.phase)%1;s.position.y=.18+travel*1.25;s.position.x=Math.sin(t*12+j)*.13;s.material.opacity=swordActive?(1-travel)*.95:0;});
  bonusFx(p,m,dt);
  const shade=m.contactShade??=shadowDisk(m.root);
  shade.visible=p.hp>0&&p.grounded&&p.grabbedBy===null;
  shade.position.y=p.support==='ground'?(p.terrain==='ice'?.15:.085):.075;
  m.ring.position.y=shade.position.y+.007;
  m.ring.visible=p.hp>0&&p.grabbedBy===null;m.ring.scale.setScalar(1+Math.sin(t*6+i)*.05);m.tag.visible=p.hp>0;
  const st=fxState[i],speed=Math.hypot(p.vx,p.vz);
  if(!world.cinema&&!world.clash)swing(scene,effects,st.swing??={},p,reduceMotion);
  const gait=m.glb?.tripo?['walk','run','carry_walk','hold_walk','run_start','run_start_b','turn_skid'].includes(m.glb.state):walking;
  const phase=m.glb?.tripo?m.glb.stridePhase:p.walk/(2*Math.PI);
  const contact=bootContact(m,p,phase,gait&&!world.cinema&&walking,/run/.test(m.glb?.state)&&m.glb.tripo?.68*m.glb.tripoCfg.run.amp*m.glb.tripoCfg.scale:undefined);
  if(contact)bootFx(contact,p,facing);
  if(m.glb?.skid>0)skidFx(m.glb,p,dt);
  if(m.wasRunning&&(speed<2||!p.running)&&p.grounded&&!p.hurtTime&&!world.cinema)dust(p.x,p.y,p.z,4,.85);
  m.wasRunning=!!p.running&&speed>6&&p.grounded&&!world.cinema;
  if(p.grounded&&!st.grounded&&(p.landVy||0)<-7)dust(p.x,p.y,p.z,7,1.1);
  if(p.grounded&&!st.grounded&&(p.landVy||0)<-3.5&&p.hp>0)audio.play('land',{x:p.x,power:Math.min(1,-(p.landVy||0)/16)});
  if(!p.grounded&&st.grounded&&p.vy>4&&p.knocked<=0&&p.grabbedBy===null)audio.play(p.jumps>=2?'airJump':'jump',{x:p.x});
  st.grounded=p.grounded;st.t-=dt;
  if(p.terrain==='hotspring'&&p.hp>0&&p.hp<100){st.spa=(st.spa||0)-dt;if(st.spa<=0){st.spa=.3;particles({x:p.x+(Math.random()-.5)*.6,y:p.y+.4,z:p.z+(Math.random()-.5)*.6},'#9dffb0',1);}}
  if(st.t<=0){if(p.terrain==='quicksand'&&walking){dust(p.x,p.y,p.z,1,.4);st.t=.18;}else if(p.terrain==='ice'&&speed>4){particles({x:p.x,y:p.y+.1,z:p.z},'#e8f8ff',2);st.t=.07;}else if(p.knocked>0&&!p.grounded&&!world.cinema&&speed+Math.abs(p.vy)>7){streak(p);st.t=.04;}}
  // Afterimages while dashing, sprinting, dodging or being spiked: a fading silhouette of the current pose every few frames.
  st.ghost=(st.ghost||0)-dt;
  const rushing=(p.running&&p.grounded&&speed>6)||(p.attackTime>0&&['dash','rush','shieldBash'].includes(p.attackType)&&speed>7)||p.dodgeTime>0||p.spiked||(p.recoveryTime>0);
  if(rushing&&st.ghost<=0&&p.hp>0){st.ghost=m.glb?.gait?.mode?.105:.045;ghost(m,p);}   // sparser behind a runner: his legs must stay readable
  updateFace(p,i,m,dt);
  const warning=chargeModels[i];warning.root.visible=Boolean(p.pendingSkill)&&!world.ended;
  if(p.pendingSkill){const s=p.pendingSkill;warning.lane.visible=Boolean(s.rush);warning.edge.visible=warning.fill.visible=!s.rush;for(const tag of Object.values(warning.tags))tag.visible=false;
    if(s.rush){const k=1-p.skillWindup/s.windup;warning.root.position.set(p.x,p.y,p.z);warning.lane.rotation.y=Math.atan2(s.dx,s.dz);warning.lane.scale.set(s.radius*2,1,s.len);warning.laneFill.scale.z=Math.max(.04,k);warning.laneFill.position.z=Math.max(.04,k)/2;warning.laneFill.material.opacity=.22+.28*k;warning.tags.rush.visible=!world.card&&p.team!==world.fighters[localPlayerId]?.team;}}
  if(p.pendingSkill&&!p.pendingSkill.rush){const s=p.pendingSkill,progress=1-p.skillWindup/s.windup,cx=s.cx??p.x,cz=s.cz??p.z,self=s.kind==='whirlwind'||s.kind==='shieldQuake';warning.root.position.set(self?p.x:cx,p.y,self?p.z:cz);warning.edge.scale.setScalar(s.radius);warning.fill.scale.setScalar(s.radius*Math.max(.05,progress));warning.fill.material.opacity=.12+progress*.16;for(const [kind,tag] of Object.entries(warning.tags))tag.visible=kind===s.kind;}
}
// ---- Telegraphing: lane warnings, visible launchers and edge alerts for shots that come from outside the arena ----
const warnings=[],alertsEl=()=>$('alerts');
const laneTextures=new Map();
function laneTexture(kind){
  if(laneTextures.has(kind))return laneTextures.get(kind);
  const c=document.createElement('canvas');c.width=128;c.height=64;const g=c.getContext('2d');
  g.strokeStyle=kind==='snowball'?'#ffffff':'#fff3a0';g.lineWidth=11;g.lineJoin='miter';g.beginPath();g.moveTo(88,8);g.lineTo(38,32);g.lineTo(88,56);g.stroke();
  const t=new THREE.CanvasTexture(c);t.wrapS=THREE.RepeatWrapping;t.repeat.set(9,1);t.colorSpace=THREE.SRGBColorSpace;laneTextures.set(kind,t);return t;
}
const stageEdgeX=()=>STAGES[world.stage]?.edge?EDGE.x:14.5;
function cannonLauncher(side,z){
  const edgeX=stageEdgeX();
  const g=new THREE.Group();g.position.set(side*(edgeX+1.2),.95,z);g.rotation.y=side>0?-Math.PI/2:Math.PI/2;
  const barrel=cylinder(.4,.5,2.1,'#2b2f36',g,0,.1,.5);barrel.rotation.x=Math.PI/2;
  cylinder(.55,.55,.22,'#3a3f48',g,0,.1,-.55).rotation.x=Math.PI/2;
  for(const wx of [-.6,.6]){const wheel=cylinder(.55,.55,.18,'#6b4128',g,wx,-.35,0,14);wheel.rotation.z=Math.PI/2;}
  box(1.1,.3,1.6,'#5a3622',g,0,-.4,0);
  const glow=new THREE.Mesh(new THREE.SphereGeometry(.42,12,10),new THREE.MeshBasicMaterial({color:'#ff7a2a',transparent:true,opacity:0,depthWrite:false}));glow.position.set(0,.1,1.6);g.add(glow);
  ink(g,.05);scene.add(g);
  const crew=crewMate('sailor');crew.position.set(side*(edgeX+.4),.15,z+2);crew.rotation.y=g.rotation.y;scene.add(crew);
  return {g,glow,barrel,crew};
}
function snowmanLauncher(side,z){
  const edgeX=stageEdgeX();
  const g=new THREE.Group();g.position.set(side*(edgeX+.6),0,z);g.rotation.y=side>0?-Math.PI/2:Math.PI/2;
  const crew=crewMate('islander');crew.position.set(0,0,0);g.add(crew);
  const ball=sphere(1,'#ffffff',g,0,.75,1.5,14);
  ink(g,.05);scene.add(g);return {g,crew,lean:crew,ball};
}
function removeLauncher(l){
  for(const root of [l.g,l.crew])if(root&&root.parent===scene){scene.remove(root);root.traverse(o=>{if(!o.userData.ink){o.geometry?.dispose();}if(o.material&&!isSharedMaterial(o.material)&&o.material.side!==THREE.BackSide)o.material.dispose();});}
}
function startHazardWarning(e){
  const cannon=e.kind==='cannon',side=e.side,dir=-side,span=stageEdgeX()*2+2;
  const lane=new THREE.Group();lane.position.set(0,.12,e.z);
  const base=new THREE.Mesh(new THREE.PlaneGeometry(span,2.5),new THREE.MeshBasicMaterial({color:cannon?'#ff4a2a':'#ff3b3b',transparent:true,opacity:.2,depthWrite:false,side:THREE.DoubleSide}));base.rotation.x=-Math.PI/2;lane.add(base);
  const tex=laneTexture(e.kind).clone();tex.needsUpdate=true;tex.wrapS=THREE.RepeatWrapping;tex.repeat.set(dir<0?11:-11,1);
  const chev=new THREE.Mesh(new THREE.PlaneGeometry(span,2.3),new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity:.75,depthWrite:false,side:THREE.DoubleSide}));chev.rotation.x=-Math.PI/2;chev.position.y=.01;lane.add(chev);
  for(const dz of [-1.25,1.25]){const edge=new THREE.Mesh(new THREE.PlaneGeometry(span,.09),new THREE.MeshBasicMaterial({color:'#ff3b2a',transparent:true,opacity:.9,depthWrite:false}));edge.rotation.x=-Math.PI/2;edge.position.set(0,.02,dz);lane.add(edge);}
  scene.add(lane);
  const launcher=cannon?cannonLauncher(side,e.z):snowmanLauncher(side,e.z);
  const el=document.createElement('div');el.className='alert '+(cannon?'':'snow ')+(side>0?'right':'left');el.innerHTML=`<b>!</b><span class="arrow">${side>0?'◀':'▶'}</span><span class="bar"><i></i></span>`;alertsEl().append(el);
  warnings.push({id:e.id,kind:e.kind,side,z:e.z,delay:e.delay,t:0,lane,base,chev,tex,launcher,el,beeps:0,fired:false,after:0,spark:0});
  announce(cannon?'船员点燃了大炮！这一条线要中弹，横向躲开或跳起来':'岛民在搓雪球要扔了！横向躲开或跳起来');tone(760,.12,'square',.05);
}
function updateWarnings(dt){
  const edgeX=stageEdgeX();
  for(let i=warnings.length-1;i>=0;i--){
    const w=warnings[i];w.t+=dt;const k=Math.min(1,w.t/w.delay),left=w.delay-w.t,cannon=w.kind==='cannon';
    // Fired: either the shot has left (event) or the timer ran out. The launcher hangs around a moment for its recoil.
    if(!w.fired&&(left<=0||!(world.cannonballs||[]).some(c=>c.id===w.id&&c.delay>0))){w.fired=true;w.after=0;w.el.remove();w.lane.visible=false;
      if(cannon){starBurst({x:w.side*(edgeX-.3),y:1.2,z:w.z},2,'#ffe27a',0,.2);for(let j=0;j<5;j++){const puff=fxMesh(smokeGeo,'#6a6c76',scene,w.side*(edgeX-.5)+(Math.random()-.5)*.6,1.1,w.z+(Math.random()-.5)*.6,.6,false);effects.push({m:puff,life:.8,max:.8,smoke:.5,keepGeo:true,v:new THREE.Vector3(-w.side*1.5,.5,(Math.random()-.5)*.6)});}impactPulse(.12);}
      else{dust(w.side*(edgeX+.1),0,w.z,8,1.6);particles({x:w.side*(edgeX+.1),y:.8,z:w.z},'#ffffff',10);}}
    if(w.fired){
      w.after+=dt;const r=Math.min(1,w.after/.5);
      if(cannon){w.launcher.g.position.x=w.side*(edgeX+1.2+Math.sin(r*Math.PI)*.7);poseCannonCrew(w.launcher.crew,1,world.tick*STEP,true,w.after);}
      else{w.launcher.ball.visible=false;poseSnowCrew(w.launcher.crew,1,world.tick*STEP,true,w.after);}
      if(w.after>1.5){removeLauncher(w.launcher);scene.remove(w.lane);w.lane.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});w.tex.dispose();warnings.splice(i,1);}
      continue;
    }
    // Lane: pulses faster as the shot gets close, chevrons run the way the shot will travel.
    w.tex.offset.x+=dt*(.8+k*2.2);
    w.base.material.opacity=.16+.16*Math.abs(Math.sin(w.t*(4+k*10)));w.chev.material.opacity=.45+.4*k;
    // Launcher winds up: cannon glows and trembles, the snowman leans back and rocks the ball.
    if(cannon){poseCannonCrew(w.launcher.crew,k,w.t,false,0);const shake=Math.sin(w.t*40)*.03*k;w.launcher.g.position.z=w.z+shake;w.launcher.glow.material.opacity=.25+.7*k*Math.abs(Math.sin(w.t*(6+k*14)));w.launcher.glow.scale.setScalar(.6+k*.7);
      w.spark-=dt;if(w.spark<=0){w.spark=.07;const m=fxMesh(shardGeo,'#ffd066',scene,w.side*(edgeX+1.9),1.4,w.z+(Math.random()-.5)*.3,1,true);m.scale.setScalar(.09);effects.push({m,life:.35,max:.35,chunk:true,keepGeo:true,v:new THREE.Vector3(-w.side*.6,1.6+Math.random(),(Math.random()-.5)),spin:new THREE.Vector3(4,6,2),floor:-5});}}
    else{poseSnowCrew(w.launcher.crew,k,w.t,false,0);w.launcher.ball.scale.setScalar(.3+.5*k);w.launcher.ball.rotation.z-=dt*6*(1+k*3);const lift=Math.max(0,(k-.7)/.3);w.launcher.ball.position.set(0,.3+.4*k+lift*1.9,1.5-lift*.9);}
    // Beeps quicken toward the launch.
    const marks=[.35,.6,.78,.9];while(w.beeps<marks.length&&k>=marks[w.beeps]){audio.play('warn',{k:w.beeps+1.5,x:w.side*(edgeX-.5)});w.beeps++;}
    // Edge alert follows the launcher on screen.
    const v=new THREE.Vector3(w.side*(edgeX+.1),1.4,w.z).project(camera);
    let x=(v.x*.5+.5)*innerWidth,y=(-v.y*.5+.5)*innerHeight;
    x=clamp(x,58,innerWidth-58);y=clamp(y,110,innerHeight-Math.min(200,innerHeight*.3));
    const pulse=1+.12*Math.sin(w.t*(6+k*12));w.el.style.transform=`translate(${x.toFixed(0)}px,${y.toFixed(0)}px) scale(${(pulse*(1+k*.3)).toFixed(2)})`;
    w.el.classList.toggle('soon',left<.6);w.el.querySelector('.bar i').style.setProperty('--w',(100*(1-k)).toFixed(0)+'%');
  }
}
function clearWarnings(){for(const w of warnings){w.el.remove();removeLauncher(w.launcher);scene.remove(w.lane);}warnings.length=0;}
// ---- Where a thrown bomb or bottle is going to land: corner brackets shrink onto the spot ----
const landMarks=new Map();
function landMarker(kind){
  const g=new THREE.Group(),color=kind==='sticky'?'#ff2e2e':kind==='mortar'?'#ff8a2a':kind==='bomb'?'#ff5a3a':kind==='poison'?'#5fe07a':kind==='virus'?'#b66cff':'#6db9ff';
  const mat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,depthWrite:false,side:THREE.DoubleSide});
  for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,corner=new THREE.Group();corner.position.set(Math.cos(a),0,Math.sin(a));corner.rotation.y=-a+Math.PI/4;
    const h=new THREE.Mesh(new THREE.PlaneGeometry(.55,.12),mat),v=h.clone();h.rotation.x=v.rotation.x=-Math.PI/2;h.position.set(-.2,0,0);v.rotation.z=Math.PI/2;v.position.set(0,0,.2);corner.add(h);g.add(corner);}
  const cross=new THREE.Mesh(new THREE.PlaneGeometry(.75,.12),mat),cross2=cross.clone();cross.rotation.x=cross2.rotation.x=-Math.PI/2;cross.rotation.z=Math.PI/4;cross2.rotation.z=-Math.PI/4;g.add(cross,cross2);
  g.userData={mat};scene.add(g);return g;
}
function updateLandMarks(dt){
  const live=new Set();
  for(const b of world.bombs||[]){
    live.add(b.id);let g=landMarks.get(b.id);if(!g){g=landMarker(b.kind);landMarks.set(b.id,g);}
    const hit=predictBomb(world,b),radius=b.kind==='sticky'?(b.planted?1.35:1.6):b.kind==='mortar'?2.7:b.kind==='bomb'?3:b.kind==='virus'?2.8:b.kind==='slow'?2.4:2.2;
    g.position.set(hit.x,hit.y+.14,hit.z);const near=Math.max(0,Math.min(1,hit.time/1.2));g.scale.setScalar(radius*(.62+.38*near));g.rotation.y+=dt*1.6;
    g.userData.mat.opacity=.55+.4*Math.abs(Math.sin(world.tick*.25));
  }
  for(const [id,g] of landMarks)if(!live.has(id)){scene.remove(g);g.traverse(o=>{if(o.isMesh)o.geometry.dispose();});g.userData.mat.dispose();landMarks.delete(id);}
}
// ---- Facial expressions: each state of the fight picks eyes, brows and mouth; eyes blink and follow the nearest rival ----
const faceStates=[0,1,2,3].map(()=>({blinkT:1+Math.random()*3,blinking:0}));
function updateFace(p,i,m,dt){
  if(!m.face)return;const fs=faceStates[i],base=m.expr||{};
  let eyes='open',mouth=base.mouth||'smile',lid=0,tilt=0,raise=0,sweat=false,vein=false,calm=false;
  const sick=p.poisonTime>0||p.virusTime>0||p.slowTime>0,winner=(world.roundOver>0&&world.roundWinner===i)||(world.ended&&world.winner===i&&world.winner!==null);
  const loser=((world.roundOver>0&&world.roundWinner!==null&&world.roundWinner!==i)||(world.ended&&world.winner!==null&&world.winner!==i))&&p.hp>0;
  if(p.hp<=0){eyes='ko';mouth='tongue';tilt=-.6;}
  else if(winner){eyes='happy';mouth='open';raise=1;}
  else if(p.grabbedBy!==null){eyes='hurt';mouth='shout';tilt=-.8;sweat=true;}
  else if(p.knocked>0&&!p.grounded){eyes='hurt';mouth='shout';tilt=-.7;}
  else if(p.knocked>0){eyes='daze';mouth='o';tilt=-.4;sweat=true;}
  else if(p.stickyBomb){eyes='hurt';mouth='shout';tilt=-.65;sweat=true;}
  else if(p.hurtTime>0||p.stun>.1){eyes='hurt';mouth=p.hurtKind==='bomb'||p.burnTime>0?'o':'shout';tilt=-.5;}
  else if(p.pendingSkill||p.skillTime>0){eyes='wide';mouth='grit';tilt=1;vein=true;}
  else if(p.blocking){lid=.28;mouth='grit';tilt=1;}
  else if(p.attackTime>0){lid=.3;tilt=1;mouth=p.attackTime<.2?'shout':'grit';}
  else if(p.dodgeTime>0||p.running){lid=.22;tilt=.5;mouth='flat';}
  else if(p.carrying||p.grabbedTarget!==null){lid=.2;tilt=.9;mouth='grit';}
  else if(sick){lid=.45;tilt=-.6;mouth='frown';sweat=true;}
  else if(loser){lid=.35;tilt=-.8;mouth='frown';sweat=true;}
  else if(p.hp<=30){tilt=-.5;mouth='frown';sweat=true;lid=.1;}
  else if(p.attackBoostTime>0&&p.weapon!=='sword'){lid=.4;mouth='open';raise=.4;}
  else{calm=true;raise=.15*Math.sin(world.tick*STEP*.6+i);}
  // blink now and then while the eyes are open
  fs.blinkT-=dt;if(fs.blinkT<=0&&fs.blinking<=0&&eyes==='open'){fs.blinking=.15;fs.blinkT=2+Math.random()*3.2;}
  if(fs.blinking>0){fs.blinking=Math.max(0,fs.blinking-dt);if(eyes==='open')lid=Math.max(lid,Math.sin(Math.PI*(1-fs.blinking/.15)));}
  // eyes follow the closest rival
  let gx=0,gy=0;
  if(calm||lid<.5){
    let foe=null,bd=1e9;for(const q of world.fighters){if(q===p||q.hp<=0||(world.teamMode&&q.team===p.team))continue;const d=Math.hypot(q.x-p.x,q.z-p.z);if(d<bd){bd=d;foe=q;}}
    if(foe&&bd>.01){const th=Math.atan2(p.fx,p.fz),dx=foe.x-p.x,dz=foe.z-p.z,rx=dx*Math.cos(th)-dz*Math.sin(th);gx=clamp(rx/Math.max(1.5,bd)*1.6,-1,1);gy=clamp((foe.y-p.y)/Math.max(1.5,bd)*2,-1,1);}
  }
  m.face.update({lid,tilt,raise,gx,gy,eyes,mouth,sweat,vein},dt);
}
// ---- Afterimage silhouettes ----
const ghosts=[];
function ghost(m,p,tint){
  if(ghosts.length>=26)return;
  const color=tint||CHARACTERS[p.char].accent,wrap=new THREE.Group();
  wrap.position.copy(m.root.position);
  // The light on his guard is no part of his silhouette: in one flat paint its unseen rings would turn solid.
  const worn=m.guard?.worn?.group,lit=worn?.visible;if(worn)worn.visible=false;
  const body=m.body.clone(true);if(worn)worn.visible=lit;
  const material=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.5,depthWrite:false});
  // A silhouette must keep the captured pose instead of sharing live limb bones.
  m.body.updateWorldMatrix(true,true);
  const sources=[],copies=[],baked=[];
  m.body.traverse(o=>{if(o.isSkinnedMesh&&!o.userData.ink)sources.push(o);});
  body.traverse(o=>{if(o.isSkinnedMesh&&!o.userData.ink)copies.push(o);});
  for(let i=0;i<sources.length;i++){
    const source=sources[i],copy=copies[i],geometry=freezeSkinnedGeometry(source);
    const fixed=new THREE.Mesh(geometry,material);fixed.position.copy(copy.position);fixed.quaternion.copy(copy.quaternion);fixed.scale.copy(copy.scale);copy.parent.add(fixed);copy.parent.remove(copy);baked.push(geometry);
  }
  body.traverse(o=>{if(o.isMesh){if(o.userData.ink||(o.material&&o.material.side===THREE.BackSide)){o.visible=false;return;}o.material=material;o.castShadow=false;}});
  body.visible=true;wrap.add(body);wrap.visible=false;scene.add(wrap);ghosts.push({wrap,material,baked,life:.28,max:.28});
}
function updateGhosts(dt){
  for(let i=ghosts.length-1;i>=0;i--){const g=ghosts[i];g.life-=dt;if(g.life<=0){scene.remove(g.wrap);g.material.dispose();g.baked.forEach(x=>x.dispose());ghosts.splice(i,1);continue;}g.wrap.visible=g.life<g.max-.03;g.material.opacity=.42*g.life/g.max;g.wrap.scale.setScalar(1+(1-g.life/g.max)*.05);}
}
function clearGhosts(){for(const g of ghosts){scene.remove(g.wrap);g.material.dispose();g.baked.forEach(x=>x.dispose());}ghosts.length=0;}
function buildAssistActor(role){
  const crewKind=world.stage==='desert'?'desert':world.stage==='snow'?'islander':'sailor';
  const root=new THREE.Group(),crew=crewMate(crewKind);crew.scale.setScalar(.96);root.add(crew);
  const ring=new THREE.Mesh(new THREE.RingGeometry(.55,.72,24),new THREE.MeshBasicMaterial({color:(ASSIST_INFO[role]||ASSIST_INFO.cookCrew).color,transparent:true,opacity:.75,side:THREE.DoubleSide,depthWrite:false}));
  ring.rotation.x=-Math.PI/2;ring.position.y=.08;root.add(ring);
  if(role==='vanguard'){
    const shield=new THREE.Group();shield.position.set(0,1.25,.65);
    cylinder(.56,.56,.1,'#2f7fb4',shield,0,0,0,18).rotation.x=Math.PI/2;
    const rim=new THREE.Mesh(new THREE.TorusGeometry(.56,.065,8,22),new THREE.MeshToonMaterial({color:'#ffd24a'}));shield.add(rim);
    sphere(.14,'#fff4c0',shield,0,0,.07,8);ink(shield,.03);root.add(shield);
  }else if(role==='cookCrew'){
    const tray=new THREE.Group();tray.position.set(0,1.45,.58);
    cylinder(.38,.34,.06,'#d8dee8',tray,0,0,0,14);sphere(.18,'#b9542e',tray,0,.14,0,10).scale.set(1.3,.9,1);
    cylinder(.04,.04,.46,'#fff4e0',tray,0,.14,0,6).rotation.z=Math.PI/2;ink(tray,.025);root.add(tray);
  }
  scene.add(root);return {root,crew,ring,dustT:0};
}
function updateAssistsVisual(dt){
  const live=new Set();
  for(const a of world.assists||[]){
    live.add(a.id);let m=assistModels.get(a.id);
    if(!m){m=buildAssistActor(a.role);assistModels.set(a.id,m);}
    const hop=a.t<.22?Math.sin(a.t/.22*Math.PI)*.9:a.dur-a.t<.22?Math.sin((a.dur-a.t)/.22*Math.PI)*.8:0;
    m.root.position.set(a.x,a.y+hop,a.z);m.root.rotation.y=Math.atan2(a.fx,a.fz);
    m.ring.material.opacity=.45+.3*Math.abs(Math.sin(a.t*12));
    poseAssistCrew(m.crew,a.role,a.t,a.phase);
    if(a.role==='vanguard'&&a.phase==='charge'){m.dustT-=dt;if(m.dustT<=0){m.dustT=.07;dust(a.x,a.y,a.z,2,.7);}}
  }
  for(const [id,m] of assistModels)if(!live.has(id)){scene.remove(m.root);assistModels.delete(id);}
}
function updateStickyHeads(dt){
  for(let i=0;i<stickyHeads.length;i++){
    const g=stickyHeads[i],p=world.fighters[i],sb=p?.stickyBomb;
    if(!p||p.hp<=0||!sb||cineCam?.hide.has('fighter'+p.id)){g.visible=false;continue;}
    g.visible=true;const urgency=clamp(1-sb.timer/4.4,0,1),pulse=Math.sin(world.tick*STEP*(10+urgency*22));
    g.position.set(p.x,p.y+2.52+Math.abs(pulse)*.1,p.z);g.rotation.y+=dt*(3+urgency*7);
    const sc=.88+urgency*.22+Math.max(0,pulse)*.14;g.scale.setScalar(sc);
    g.userData.beacon.material.color.set(pulse>0?'#fff6b0':'#ff2a1f');
    g.userData.beacon.scale.setScalar(1+Math.max(0,pulse)*.55);
    g.userData.spark-=dt;if(g.userData.spark<=0){g.userData.spark=.09-.05*urgency;const sp=fxMesh(shardGeo,pulse>0?'#ffd24a':'#ff4a3a',scene,g.position.x+(Math.random()-.5)*.2,g.position.y+.3,g.position.z+(Math.random()-.5)*.2,.95,true);sp.scale.setScalar(.08);effects.push({m:sp,life:.26,max:.26,chunk:true,keepGeo:true,v:new THREE.Vector3((Math.random()-.5)*2.2,1.8+Math.random()*1.4,(Math.random()-.5)*2.2),spin:new THREE.Vector3(6,8,4),floor:-5});}
    g.userData.beep-=dt;if(g.userData.beep<=0){g.userData.beep=clamp(.5-.38*urgency,.11,.5);audio.play('stickyBeep',{x:p.x,k:urgency});}
  }
}
function updateVisuals(dt){
  ensureStage();audio.music((started||world.training&&selectHidden())&&stage?stage.id:'menu');{const low=Math.min(...world.fighters.filter(f=>f.hp>0).map(f=>f.hp),100),clock=!world.training&&world.time<=15?(15-world.time)/15:0;audio.setTension(started&&!world.ended?Math.max(clock*.8,low<30?(30-low)/30*.9:0):0);}ensureModels();syncPieces();updateGhosts(dt);updateWarnings(dt);updateLandMarks(dt);
  world.fighters.forEach((p,i)=>throwClock(models[i].throwTime??={extra:0},p,netRole==='guest'?dt:dt*timeScale,world.hitStop>0||hold.active));   // before anyone is posed: holder and victim read the same clock
  world.fighters.forEach((p,i)=>animateFighter(p,i,models[i],dt));
  world.fighters.forEach((p,i)=>skillAura(p,models[i],dt));
  updateStickyHeads(dt);updateAssistsVisual(dt);
  runCard(dt);world.fighters.forEach((p,i)=>runRush(p,models[i],dt));
  runCinema(dt);fx.update(world.card||hold.active?0:dt,cineHold);
  battleFeedback(dt);
  {const c=world.cinema;stage?.syncWalls?.(world.walls,world.tick+(c?.wallT!==undefined?Math.round((c.t-c.wallT)/STEP):0));}   // houses go on falling while a film stops the clock
  stage?.syncRails?.(world.rails);stage?.syncZones?.(world.zones);updateMonsters();
  for(const b of world.bombs){let g=bombModels.get(b.id);if(!g){if(b.kind==='sticky')g=makeStickyVisual();else{g=new THREE.Group();const bottle=b.kind==='poison'||b.kind==='virus'||b.kind==='slow'||b.kind==='trap';if(bottle){const color=b.kind==='virus'?'#8d55bd':b.kind==='slow'?'#4c9ee8':b.kind==='trap'?'#c98c45':'#55a866';const glow=b.kind==='virus'?'#d19aff':b.kind==='slow'?'#bde8ff':b.kind==='trap'?'#f3d38a':'#a7f58c';cylinder(.18,.23,.48,color,g,0,0,0);sphere(.16,glow,g,0,.3,0);box(.16,.08,.16,'#e7d1a7',g,0,.28,0);}else{sphere(b.kind==='mortar'?.31:.26,b.kind==='mortar'?'#3b2a22':'#29394b',g,0,0,0);if(b.kind==='mortar')cylinder(.32,.32,.09,'#ff8a2a',g,0,0,0,12);const fuse=box(.055,.23,.055,'#ffd366',g,.06,.3,0);fuse.rotation.z=-.3;sphere(.07,'#fff1a2',g,.1,.42,0);}ink(g,.03);}scene.add(g);bombModels.set(b.id,g);}g.position.set(b.x,b.y,b.z);if(!b.planted)g.rotation.z+=dt*(b.kind==='bomb'||b.kind==='sticky'?6:3);else if(g.userData.beacon)g.userData.beacon.scale.setScalar(1+.4*Math.abs(Math.sin(world.tick*.3)));g.userData.trail=(g.userData.trail||0)-dt;if(g.userData.trail<=0&&(!b.planted||Math.random()<.35)){g.userData.trail=.04;trailBit(b);}}
  for(const [id,m] of bombModels)if(!world.bombs.some(b=>b.id===id)){scene.remove(m);bombModels.delete(id);}
  for(const s of world.shots||[]){let g=shotModels.get(s.id);if(!g&&s.style==='groundslash'){g=new THREE.Group();   // a shark fin of red wind cutting along the floor: narrow, leaning back, with a wake behind it
    const fin=new THREE.Shape();fin.moveTo(1.1,0);fin.quadraticCurveTo(.4,.5,-.45,1.0);fin.quadraticCurveTo(-.5,.35,-1.2,0);fin.lineTo(1.1,0);
    const body=new THREE.Mesh(new THREE.ExtrudeGeometry(fin,{depth:.12,bevelEnabled:false}),new THREE.MeshBasicMaterial({color:'#d9261c'}));body.position.z=-.06;body.userData.noInk=true;g.add(body);
    const core=new THREE.Mesh(new THREE.ExtrudeGeometry(fin,{depth:.2,bevelEnabled:false}),new THREE.MeshBasicMaterial({color:'#ff7a5c',transparent:true,opacity:.55}));core.scale.set(.82,.82,1);core.position.set(.05,0,-.1);core.userData.noInk=true;g.add(core);
    fxMesh(new THREE.BoxGeometry(2.6,.04,.5),'#ffd9d0',g,-.1,.03,0,.55);
    scene.add(g);shotModels.set(s.id,g);}
  else if(!g&&s.style==='wind'){g=new THREE.Group();   // the cook's leg wind: a wide, pale crescent that spins as it flies
    const arc=(r,tube,color,op)=>{const m=fxMesh(new THREE.TorusGeometry(r,tube,6,28,Math.PI*1.1),color,g,0,0,0,op);m.rotation.x=Math.PI/2;return m;};arc(1.15,.12,'#ffffff',.85);arc(1.3,.3,'#bfe6ff',.38);arc(.9,.06,'#fff2a0',.8);scene.add(g);shotModels.set(s.id,g);}
  else if(!g&&s.style==='slash'){g=new THREE.Group();   // Red Sail's flying slash: a bright crescent lying forward with a wider glow behind it
    const arc=(r,tube,color,op)=>{const m=fxMesh(new THREE.TorusGeometry(r,tube,6,28,Math.PI),color,g,0,0,0,op);m.rotation.x=Math.PI/2;return m;};arc(.95,.1,'#fff4c0',.95);arc(1.05,.22,'#ffae3c',.5);arc(.8,.05,'#ffffff',.9);scene.add(g);shotModels.set(s.id,g);}
  else if(!g&&s.style==='shield'){g=new THREE.Group();   // the guardian's boomerang shield: a spinning blue disc with a gold rim
    const disc=fxMesh(new THREE.CylinderGeometry(.62,.62,.12,24),'#4a86c8',g,0,0,0,1,false),rim=fxMesh(new THREE.TorusGeometry(.62,.07,8,28),'#e8d38e',g,0,0,0,1,false);rim.rotation.x=Math.PI/2;fxMesh(new THREE.SphereGeometry(.14,10,8),'#fff4c0',g,0,.1,0,1,false);disc.userData.spin=true;scene.add(g);shotModels.set(s.id,g);}
  if(!g){g=new THREE.Group();const bolt=s.style==='bolt';fxMesh(new THREE.SphereGeometry(bolt?.26:.18,10,8),bolt?'#fff6a0':'#ffe08a',g,0,0,0,1);if(bolt)fxMesh(new THREE.IcosahedronGeometry(.4,0),'#8fe0ff',g,0,0,0,.5);const trail=fxMesh(new THREE.CylinderGeometry(.02,.16,1.2,8),bolt?'#7fd0ff':'#ff8a3c',g,0,0,0,.7);trail.rotation.x=Math.PI/2;trail.position.z=-.6;scene.add(g);shotModels.set(s.id,g);}g.position.set(s.x,s.y,s.z);if(s.style==='groundslash'){g.rotation.y=Math.atan2(-s.vz,s.vx);g.position.y+=.05;g.userData.trail=(g.userData.trail||0)-dt;if(g.userData.trail<=0){g.userData.trail=.04;const scar=fxMesh(new THREE.BoxGeometry(1.0,.03,.16),'#a3140f',scene,s.x-Math.cos(g.rotation.y)*.4,.06,s.z+Math.sin(g.rotation.y)*.4,.85);scar.rotation.y=g.rotation.y;effects.push({m:scar,life:.7,max:.7});}}if(s.style==='shield'){g.rotation.y=world.tick*.5;g.rotation.x=.25;}else if(s.style!=='groundslash')g.rotation.y=Math.atan2(s.vx,s.vz);}
  for(const [id,g] of shotModels)if(!(world.shots||[]).some(s=>s.id===id)){scene.remove(g);g.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});shotModels.delete(id);}
  for(const c of world.clouds){let g=cloudModels.get(c.id);if(!g){g=createCloudVisual(c.kind);scene.add(g);cloudModels.set(c.id,g);}updateCloudVisual(g,c,world.tick*STEP);}
  for(const [id,m] of cloudModels)if(!world.clouds.some(c=>c.id===id)){scene.remove(m);m.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});cloudModels.delete(id);}
  while(crateModels.length<world.crates.length){const g=containerModel();scene.add(g);crateModels.push(g);}
  // A Tripo fighter holds the load overhead, resting on the head; everyone else keeps the core's chest-height spot.
  const carryOverhead=id=>{const f=world.fighters.findIndex(q=>q.id===id);return f>=0&&models[f]?.glb?.tripo?{p:world.fighters[f],h:tripoCarryHeight(models[f].glb.root.scale.y,models[f].glb.tripoCfg.carryBottom)}:null;};
  crateModels.forEach((m,i)=>{const c=world.crates[i];if(!c){m.visible=false;return;}m.visible=(c.hp>0||c.falling||c.heldBy!==null)&&!cineCam?.hide.has('crate'+c.id)&&!(c.heldBy!==null&&cineCam?.hide.has('fighter'+c.heldBy));setContainerKind(m,c.kind);const over=c.heldBy!==null?carryOverhead(c.heldBy):null;if(over)m.position.set(over.p.x,over.p.y+over.h,over.p.z);else m.position.set(c.x,c.y||0,c.z);m.rotation.z=c.falling?Math.sin(world.tick*.12+i):c.kind==='mimicChest'&&!over&&!reduceMotion?.075*Math.sin(world.tick*.22)*Math.max(0,Math.cos(world.tick*.026)):0;});
  for(const p of world.props||[]){let g=propModels.get(p.id);if(!g){g=containerModel();scene.add(g);propModels.set(p.id,g);}setContainerKind(g,p.kind);g.visible=!(p.heldBy!==null&&cineCam?.hide.has('fighter'+p.heldBy));const over=p.heldBy!==null?carryOverhead(p.heldBy):null;if(over){g.position.set(over.p.x,over.p.y+over.h,over.p.z);g.rotation.set(0,0,0);}else{g.position.set(p.x,p.y-.45,p.z);g.rotation.x+=dt*4;g.rotation.z+=dt*5;}}for(const [id,g] of propModels)if(!(world.props||[]).some(p=>p.id===id)){scene.remove(g);propModels.delete(id);}
  const theme=THEMES[stage.id];
  for(const c of world.cannonballs||[]){let g=cannonModels.get(c.id);if(!g){g=c.kind==='rock'?mesh(new THREE.DodecahedronGeometry(.8,0),'#8a6a48',scene,0,0,0):(c.kind==='snowball'||c.kind==='rollball')?sphere(.72,'#f6fbff',scene,0,0,0):sphere(.36,theme.cannon,scene,0,0,0);ink(g,.04);cannonModels.set(c.id,g);}g.visible=!(c.delay>0);g.position.set(c.x,c.y,c.z);if(c.kind==='rollball'){g.scale.setScalar((c.size||.5)/.72);g.rotation.x+=dt*(c.vz||0)/Math.max(.4,c.size||.5);g.rotation.z-=dt*(c.vx||0)/Math.max(.4,c.size||.5);}else if(c.kind==='snowball')g.rotation.z-=dt*(c.vx||0)/.72;else g.rotation.x+=dt*(c.kind==='rock'?3:7);}for(const [id,g] of cannonModels)if(!(world.cannonballs||[]).some(c=>c.id===id)){scene.remove(g);cannonModels.delete(id);}
  waveMesh.visible=(world.waveTime||0)>0;const sandstorm=stage.id==='desert';waveMesh.scale.set(sandstorm?1.2:1,sandstorm?4:stage.id==='snow'?1.7:1,1);document.body.classList.toggle('sandstorm',waveMesh.visible&&sandstorm);if(waveMesh.visible){waveMesh.material.opacity=(sandstorm?.18:.3)+Math.sin(world.tick*.2)*.06;waveMesh.position.x=-(world.waveDir||1)*12.5+(2.2-world.waveTime)*(world.waveDir||1)*12.5;}
  while(pickupModels.length<world.pickups.length){const g=new THREE.Group();
    const core=sphere(.28,'#29394b',g,0,.4,0);core.scale.x=1.25;
    const band=new THREE.Group();g.add(band);const flesh=sphere(.27,'#b9542e',band,-.1,.42,0);flesh.scale.set(1.25,1,1);cylinder(.05,.05,.5,'#fff4e0',band,.28,.42,0).rotation.z=Math.PI/2;sphere(.08,'#fff4e0',band,.52,.47,0);sphere(.08,'#fff4e0',band,.52,.37,0);
    const fuse=box(.055,.23,.055,'#ffd366',g,.06,.72,0);fuse.rotation.z=-.3;
    const poison=cylinder(.18,.23,.48,'#73d890',g,0,.42,0);poison.rotation.z=.12;
    const bubbles=sphere(.1,'#c9ffad',g,.2,.72,0);bubbles.scale.set(.8,1,.8);
    const virus=cylinder(.18,.23,.48,'#8d55bd',g,0,.42,0);virus.rotation.z=-.12;
    const virusGlow=sphere(.1,'#d19aff',g,.2,.72,0);virusGlow.scale.set(.8,1,.8);
    // Power-up crystal: generic on purpose, every fighter's own weapon (blade, fists, buckler, gun, boot, staff) gets the boost.
    const blade=new THREE.Mesh(new THREE.OctahedronGeometry(.34),new THREE.MeshToonMaterial({color:'#ffd84e'}));blade.scale.set(.8,1.35,.8);blade.position.y=.62;g.add(blade);
    const hilt=new THREE.Mesh(new THREE.TorusGeometry(.32,.045,8,20),new THREE.MeshToonMaterial({color:'#fff3a0'}));hilt.rotation.x=Math.PI/2.4;hilt.position.y=.62;g.add(hilt);
    const beer=cylinder(.2,.2,.5,'#d79a3b',g,0,.43,0);const foam=sphere(.22,'#fff0bd',g,0,.72,0);
    const slow=cylinder(.2,.2,.48,'#7faee8',g,0,.42,0);slow.rotation.z=-.12;const snow=sphere(.1,'#d9f2ff',g,.18,.72,0);
    const trap=cylinder(.2,.2,.48,'#c98c45',g,0,.42,0);trap.rotation.z=.1;const sand=sphere(.1,'#f3d38a',g,.18,.72,0);const rollball=sphere(.36,'#f6fbff',g,0,.45,0);
    const sticky=new THREE.Group();g.add(sticky);sphere(.26,'#c92a22',sticky,0,.44,0,12);cylinder(.275,.275,.09,'#ffd24a',sticky,0,.44,0,12).rotation.z=.2;for(let k=0;k<4;k++){const a=k*Math.PI/2,sp=cone(.06,.16,'#2c2f38',sticky,Math.cos(a)*.24,.44,Math.sin(a)*.24,5);sp.rotation.z=-Math.cos(a)*Math.PI/2;sp.rotation.x=Math.sin(a)*Math.PI/2;}sphere(.1,'#ff5a3a',sticky,0,.74,0,8);
    const assist=new THREE.Group();g.add(assist);cylinder(.14,.22,.42,'#ffd24a',assist,0,.52,0,12).rotation.z=-.55;sphere(.19,'#f0a824',assist,-.14,.44,0,12);const cord=new THREE.Mesh(new THREE.TorusGeometry(.16,.035,6,16),new THREE.MeshToonMaterial({color:'#d9362b'}));cord.position.set(-.3,.36,0);assist.add(cord);
    ink(g,.03);
    const ring=new THREE.Mesh(new THREE.RingGeometry(.36,.44,24),new THREE.MeshBasicMaterial({color:'#ffe17d',transparent:true,opacity:.65,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.08;ring.visible=false;g.add(ring);
    // A faint column of light marks loot from far away instead of a ring on the floor.
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(.14,.4,2.6,10,1,true),new THREE.MeshBasicMaterial({color:'#ffe17d',transparent:true,opacity:.2,side:THREE.DoubleSide,depthWrite:false}));beam.position.y=1.3;g.add(beam);
    g.userData={...bonusArt(g),core,band,fuse,poison,bubbles,virus,virusGlow,blade,hilt,beer,foam,slow,snow,trap,sand,rollball,sticky,assist,ring,beam,type:'',emit:0};scene.add(g);pickupModels.push(g);
  }
  pickupModels.forEach((m,i)=>{const p=world.pickups[i];m.visible=!!p;if(p){const u=m.userData;if(u.type!==p.type){u.type=p.type;u.core.visible=p.type==='bomb';u.spicy.visible=p.type==='spicyMeat';u.boots.visible=p.type==='springBoots';u.band.visible=p.type==='meat';u.fuse.visible=p.type==='bomb';u.poison.visible=p.type==='poison';u.bubbles.visible=p.type==='poison';u.virus.visible=p.type==='virus';u.virusGlow.visible=p.type==='virus';u.blade.visible=p.type==='sword';u.hilt.visible=p.type==='sword';u.beer.visible=p.type==='beer';u.foam.visible=p.type==='beer';u.slow.visible=p.type==='slow';u.snow.visible=p.type==='slow';u.trap.visible=p.type==='trap';u.sand.visible=p.type==='trap';u.rollball.visible=p.type==='rollball';u.sticky.visible=p.type==='sticky';u.assist.visible=p.type==='assist';u.ring.material.color.set(p.type==='spicyMeat'?'#ff4924':p.type==='springBoots'?'#2bf2ff':p.type==='sticky'?'#ff4a3a':p.type==='assist'?'#ffe14a':p.type==='poison'?'#8dffac':p.type==='virus'?'#c084ff':p.type==='bomb'?'#ffcf68':p.type==='meat'?'#ff9b6b':p.type==='beer'?'#ffd66e':p.type==='slow'?'#8ab8ff':p.type==='trap'?'#e8b45a':p.type==='rollball'?'#e6f6ff':'#fff0a5');u.beam.material.color.copy(u.ring.material.color);}
    pickupAmbient(m,p,dt);m.position.set(p.x,(p.y||0)+.1+Math.sin(world.tick*.05)*.1,p.z);m.rotation.y+=dt;}});
  if(!cineHold)for(let i=effects.length-1;i>=0;i--){const e=effects[i];if(e.delay>0){e.delay-=dt;if(e.delay<=0)e.m.visible=true;continue;}e.life-=dt;if(e.life<=0){removeEffect(e);effects.splice(i,1);continue;}const k=e.life/e.max;if(e.strip){e.m.children[0].material.opacity=.15+.3*Math.abs(Math.sin(k*18));continue;}if(e.v){e.m.position.addScaledVector(e.v,dt);if(e.puff)e.v.multiplyScalar(Math.exp(-dt*4));else if(!e.sprite)e.v.y-=dt*16;}if(e.chunk){e.v.y-=dt*22;e.m.position.addScaledVector(e.v,dt);e.m.rotation.x+=e.spin.x*dt;e.m.rotation.y+=e.spin.y*dt;e.m.rotation.z+=e.spin.z*dt;
      if(e.m.position.y<e.floor){e.m.position.y=e.floor;if(Math.abs(e.v.y)>2){e.v.y*=-.35;e.v.x*=.6;e.v.z*=.6;}else{e.v.set(0,0,0);e.spin.set(0,0,0);}}
      e.m.material.opacity=Math.min(1,k*2.5);continue;}
    if(e.jet){
      e.m.scale.setScalar(e.jet*(1+1.4*(1-k)));e.m.material.opacity=Math.min(.9,k*1.6);continue;
    }
    if(e.glove){e.m.scale.z=.15+Math.sin(Math.PI*k)**.5;continue;}
    if(e.stroke){
      const f=1-k;
      if(e.spin)e.m.rotation.y-=dt*17;
      e.m.scale.setScalar(.83+.24*Math.sin(f*Math.PI*.66));
      e.m.material.opacity=e.op*Math.min(1,k*1.9);continue;
    }
    if(e.fireball){const t=1-k;e.m.scale.setScalar(e.fireball*(.35+t*.9));e.m.material.opacity=Math.min(1,k*1.8);continue;}
    if(e.flame){const t=1-k;e.m.scale.set(1-t*.4,.4+t*2.2*e.flame,1-t*.4);e.m.position.y+=dt*2.2;e.m.material.opacity=Math.min(.9,k*2);continue;}
    if(e.smoke){const t=1-k;e.m.scale.setScalar(e.smoke*(.5+t*1.6));e.m.position.addScaledVector(e.v,dt);e.v.multiplyScalar(Math.exp(-dt*1.2));e.m.material.opacity=.65*Math.min(1,k*1.6)*(t<.12?t/.12:1);continue;}
    if(e.fadeSlow){e.m.material.opacity=e.op*Math.min(1,k*2.5);continue;}
    if(e.pop){const t=1-k,sc=t<.16?.35+t/.16*.95:1.3-(t-.16)*.3;e.m.scale.set(e.pop[0]*sc,e.pop[1]*sc,1);e.m.material.opacity=Math.min(1,k*3.2);continue;}if(e.puff){e.m.scale.setScalar(1+(1-k)*1.8);e.m.material.opacity=k*.8;continue;}if(e.sweep){e.m.scale.setScalar(.8+(1-k)*.4);e.m.material.opacity=k;continue;}if(e.star){e.m.scale.setScalar(e.star*(.45+(1-k)*.9));e.m.material.opacity=Math.min(1,k*1.6);continue;}if(e.grow)e.m.scale.setScalar(.5+(1-k)*.8);if(!e.shared)e.m.material.opacity=k*(e.op??1);else e.m.scale.setScalar(k);}
  if(edgeTimer>0&&(edgeTimer-=dt)<=0)$('impactEdge').style.opacity='0';
  calloutTime-=dt;$('callout').style.opacity=calloutTime>0?'1':'0';
  if(endHold>0){endHold-=dt;if(endHold<=0)showResult(pendingEndWinner);}
  stage.update(performance.now()/1000,dt);stage.ventFx?.(world.tick,performance.now()/1000);
  if(!rolling)updateHud();updateCamera(dt);if(!rolling)updateBubbles(dt);
}
// ---- Manga speech bubbles: projected above fighters during round intro and post-K.O. victory celebration ----
const bubbleProj=new THREE.Vector3(),bubbleEls=[0,1,2,3].map(()=>{
  const el=document.createElement('div');el.className='speech-bubble';el.hidden=true;
  el.innerHTML='<span class="sb-name"></span><p class="sb-text"></p><i class="sb-tail"></i>';
  $('bubbles')?.appendChild(el);
  return {el,name:el.querySelector('.sb-name'),text:el.querySelector('.sb-text'),t:0,key:''};
});
function desiredBubble(i){
  const p=world.fighters[i];
  if(!p||p.hp<=0||!started||!selectHidden()||world.cinema||$('result').open)return null;
  if(!world.ended&&!world.roundOver&&p.tauntTime>0)return {text:FINISHERS[p.char].line,win:false};
  if(!world.ended&&!world.roundOver&&p.charge!=null&&p.charge>.22)return {text:p.charge>=.55?'蓄满！松开破防':'蓄力中…',win:false};
  if(world.training)return null;
  const u=introWindow(world);
  if(u>=0&&world.intro>.14){
    if(world.tourLeg===4&&i===1&&u>=.18)return {text:'这片海只容得下一位传奇！',win:false};
    if(!world.brawl){
      if(i===0&&u>=.02||i===1&&u>=.18)return {text:fighterLine(p.char,'intro',(world.roundNo||1)-1+i),win:false};
    }else{
      const local=world.fighters[localPlayerId],rival=world.fighters.find(q=>q.hp>0&&q.team!==local?.team);
      if(i===localPlayerId&&u>=.04||rival&&i===rival.id&&u>=.22)return {text:fighterLine(p.char,'intro',(world.roundNo||1)-1+i),win:false};
    }
    return null;
  }
  const winId=world.roundOver>0&&world.roundOver<=(world.matchOver?2.05:2.4)&&world.roundOver>.08?world.roundWinner:endHold>0&&endHold<=1.4&&endHold>.06?pendingEndWinner:null;
  if(winId!==null&&winId!==undefined&&i===winId)return {text:fighterLine(p.char,'win',(world.roundNo||1)-1+(world.wins?.[i]||0)),win:true};
  return null;
}
function updateBubbles(dt){
  camera.updateMatrixWorld();
  for(let i=0;i<bubbleEls.length;i++){
    const b=bubbleEls[i],p=world.fighters[i],want=i<world.fighters.length?desiredBubble(i):null;
    b.t=want?Math.min(1,b.t+dt*6.5):Math.max(0,b.t-dt*11);
    if(models[i])models[i].tag.visible=Boolean(!world.cinema&&p&&p.hp>0&&b.t<.06);
    if(b.t<=.01||!p){b.el.hidden=true;continue;}
    if(want){
      const c=CHARACTERS[p.char],key=p.char+'|'+(want.win?'w':'i')+'|'+want.text;
      if(b.key!==key){b.key=key;b.name.textContent=(want.win?'★ ':'')+c.name;b.text.textContent=want.text;b.el.style.setProperty('--c',c.color);b.el.classList.toggle('win',want.win);}
    }
    const winBubble=b.el.classList.contains('win');
    bubbleProj.set(p.x,p.y+(winBubble?3.05:3.35),p.z).project(camera);
    if(bubbleProj.z>1){b.el.hidden=true;continue;}
    b.el.hidden=false;
    const onRight=winBubble?bubbleProj.x<=.25:bubbleProj.x>.02||(Math.abs(bubbleProj.x)<=.02&&i%2===1);
    let sx=(bubbleProj.x*.5+.5)*innerWidth+(onRight?(winBubble?118:30):(winBubble?-118:-30)),sy=(-bubbleProj.y*.5+.5)*innerHeight-(winBubble?-6:10);
    sx=clamp(sx,132,Math.max(132,innerWidth-132));sy=clamp(sy,116,Math.max(116,innerHeight-132));
    const pop=b.t<1?1+.16*Math.sin(b.t*Math.PI):1,sc=(.55+.45*b.t)*pop;
    b.el.classList.toggle('right',onRight);
    b.el.style.opacity=String(Math.min(1,b.t*2.2));
    b.el.style.transform=`translate(${sx.toFixed(0)}px,${sy.toFixed(0)}px) translate(-50%,-100%) scale(${sc.toFixed(3)})`;
  }
}
function resize(){if(studio.open)return;camera.aspect=innerWidth/innerHeight;camera.fov=baseFov();camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
let last=performance.now(),acc=0;
function simulate(dt){
  const input=serialInput();
  if(netRole==='guest'){
    acc=0;netSendAcc+=dt;if(netSendAcc>=NETWORK_INPUT_RATE){netSendAcc=0;sendNet({t:'input',round:world.round||0,input,filming:studio.open});}
  }else{
    if(netRole==='host')world.remoteInput=guestInput.read(performance.now());
    if(hold.phase==='resuming')hold.tick(performance.now());   // expiry of the wait itself belongs to linkTick()
    if(slowLeft>0){slowLeft-=dt;if(slowLeft<=0)timeScale=1;}
    acc=Math.min(acc+dt*timeScale,.1);while(acc>=STEP){if(started&&!connectionAttempt.pending&&(netRole==='solo'||world.online&&!hold.active))step(world,input);acc-=STEP;}
    if(netRole==='host'){netBroadcastAcc+=dt;if(netBroadcastAcc>=NETWORK_STATE_RATE){netBroadcastAcc=0;sendSnapshot();}}
  }
}
function frame(now){
  requestAnimationFrame(frame);const dt=clamp((now-last)/1000,0,.1);last=now;pollPad();if(document.hidden||guidePaused())return;
  if(studio.open){if(netRole!=='solo')simulate(dt);studio.friend(Boolean(world.online&&world.rematchVotes?.[1-localPlayerId]));return;}   // alone, the match waits; online, the room stays in touch behind the panel
  if(agreed())reset();
  simulate(dt);events();tape.frame(world,hold.active||hostHold==='resuming'||hostHold==='waiting'?0:dt,netRole==='guest');updateVisuals(dt);drawBattle(dt);drawHold();
}

// ---- 奥义录像 (arena-studio.js): a recorded ultimate is drawn by the very functions above. For the length of one such frame everything they
// remember between frames is exchanged for the recording's own set, and put back right after it, so the match can go on (or even be restarted
// from the other side of the network) at any time. Whatever new state the picture gets has to be listed here too. ----
let takeWaits=false;   // the round is over: the button would sit on the winner's face, so it comes with the next round
const tape=createRecorder({onTake(){if(netRole!=='solo'||$('result').open||world.ended||world.card)return;if(world.roundOver>0)takeWaits=true;else studio.offer(true);}});
const trade=createTrade({
  read:()=>({world,stage,started,netRole,localPlayerId,run,activePad,leadTimer,sampleAt,playback,edgeTimer,calloutTime,timeScale,slowLeft,focusShot,bannerKey,endHold,pendingEndWinner,
    cine,cineCam,cineHold,cineDim,cineBars,cardShown,cardClock,fx,homing,skyKO,impactTimer,camDist,camOrbit,cineExit,bars:letterbox.t,focus:tmpFocus.clone(),children:scene.children,view:camera.clone(),phase:hold.phase,joining:connectionAttempt.pending,page:document.body.className,lamps:[hemi.intensity,sun.intensity,cineLight.intensity,cineLight.position.clone()]}),
  write(s){
    ({world,stage,started,netRole,localPlayerId,run,activePad,leadTimer,sampleAt,playback,edgeTimer,calloutTime,timeScale,slowLeft,focusShot,bannerKey,endHold,pendingEndWinner,
      cine,cineCam,cineHold,cineDim,cineBars,cardShown,cardClock,fx,homing,skyKO,impactTimer,camDist,camOrbit,cineExit}=s);
    letterbox.t=s.bars;tmpFocus.copy(s.focus);scene.children=s.children;camera.copy(s.view);hold.phase=s.phase;connectionAttempt.pending=s.joining;
    if(document.body.className!==s.page)document.body.className=s.page;
    if(stage)dressStage(stage.id);
    [hemi.intensity,sun.intensity,cineLight.intensity]=s.lamps;cineLight.position.copy(s.lamps[3]);
  },
  boxes:[models,effects,crateModels,pickupModels,ghosts,warnings,comboState,fxState,faceStates,cineOff,leadIn,highlights,
    pieceModels,bombModels,cloudModels,propModels,cannonModels,shotModels,assistModels,monsterModels,landMarks]
});
const studio=createStudio({tape,audio,renderer,scene,camera,trade,reduceMotion,touch:Boolean(touchControls),
  roll(stand){rolling=stand;},
  // Everything the picture starts a match with, for this tape. The fighters, the stage and all that stands on it are the recording's own; shared are
  // only the lights, the sea and the glow of charged moves, whose look is worked out anew in every frame.
  blank:take=>({vars:{world:null,stage:null,started:true,netRole:'solo',localPlayerId:take.by,run:null,activePad:null,leadTimer:0,sampleAt:-1,playback:null,edgeTimer:0,calloutTime:0,timeScale:1,slowLeft:0,
      focusShot:null,bannerKey:'',endHold:0,pendingEndWinner:null,cine:null,cineCam:null,cineHold:false,cineDim:0,cineBars:false,cardShown:null,cardClock:null,fx:null,homing:null,skyKO:null,impactTimer:0,camDist:20,camOrbit:0,cineExit:null,bars:0,focus:new THREE.Vector3(0,1.2,0),
      children:[hemi,cineLight,sun,waveMesh,...chargeModels.map(m=>m.root),...stickyHeads],view:camera.clone(),phase:'idle',joining:false,page:document.body.className,lamps:[1.5,2.1,0,new THREE.Vector3()]},
    boxes:[[null,null,null,null],[],[],[],[],[],[{count:0,tick:-1e9},{count:0,tick:-1e9}],[0,1,2,3].map(()=>({grounded:true,t:0})),[0,1,2,3].map(()=>({blinkT:2,blinking:0}))]}),
  // The three below run while the recording's set is in place.
  step(w,dt){
    world=w;if(slowLeft>0&&(slowLeft-=dt)<=0)timeScale=1;events();updateVisuals(dt);
    for(const m of models)if(m)m.tag.visible=false;for(const m of chargeModels)for(const t of Object.values(m.tags))t.visible=false;   // "1P" and the hints are for players, not for an audience
  },
  settle(w){fx??=newFx();world=w;updateCamera(60);for(const m of models)if(m){m.throwTime={extra:0};m.heldBlend=0;}},
  wipe(all){
    fx??=newFx();clearVisualEffects();for(const m of chargeModels)m.root.visible=false;waveMesh.visible=false;cine=null;cineCam=null;cineHold=false;cineDim=0;cineExit=null;focusShot=null;homing=null;camOrbit=0;timeScale=1;slowLeft=0;
    if(!all)return;
    fx.dispose?.();
    for(const g of [...crateModels,...pickupModels,...landMarks.values(),...[...monsterModels.values()].map(m=>m.group)]){scene.remove(g);g.traverse(o=>{if(!o.userData.ink)o.geometry?.dispose();});}
  },
  dim:()=>cineDim,
  ready:()=>world.fighters.every((p,i)=>models[i]?.glb),
  models:()=>models,stage:()=>stage,dispose:{fighter:disposeFighter,stage:disposeStage},
  art:(id,mood)=>panelArt(id,mood),
  pause(){release();$('studioToast').hidden=true;},
  resume(){last=performance.now();resize();if(guidePaused()){updateVisuals(0);renderer.render(scene,camera);}}
});
$('studioResult').onclick=$('studioGuide').onclick=()=>studio.show();
addEventListener('resize',resize);resize();
refreshSelect();reset();resumeSeat();
if(new URLSearchParams(location.search).get('tour')==='1')openTour();
else if(new URLSearchParams(location.search).get('practice')==='items')$('itemPractice').click();
$('loading').remove();requestAnimationFrame(frame);
// Headless verification hook (?debug): drive frames without requestAnimationFrame.
if(new URLSearchParams(location.search).has('debug'))window.__brawl={audio,get net(){return {role:netRole,room:netRoom,conn:netConn,peer:netPeer,phase:hold.phase,hostHold,seat,started};},get stage(){return stage;},get world(){return world;},get ghostCount(){return ghosts.length;},get models(){return models;},get cam(){return [tmpFocus.toArray(),camDist,focusShot];},camera,scene,renderer,selection,startMatch,showResult,action,keys,pollPad,serialInput,tape,studio,get picture(){return {timeScale,slowLeft,endHold,camDist,camOrbit,cineDim,effects:effects.length,children:scene.children.map(o=>o.uuid),models:models.map(m=>m?.root.uuid),clock:acc,rolling};},
  run(seconds,fps=60,draw=true){for(let t=0;t<seconds;t+=1/fps){if(guidePaused())break;simulate(1/fps);events();tape.frame(world,1/fps,netRole==='guest');updateVisuals(1/fps);}if(draw)drawBattle(seconds);}};
