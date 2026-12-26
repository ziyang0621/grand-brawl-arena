// Deterministic gameplay shared by the browser and headless regression tests.
import {ventState,CHARACTERS,DEFAULT_CHARS,characterOf,STAGES,stageOf,laddersOf,zoneAt} from './arena-roster.js';
import {HOLD_TIME,holdState,heldPlace,throwTimes,releaseAt} from './arena-throws.js';
import {treasureSpots,boostCaptain,trackHit} from './arena-tour.js';
import {hitReaction,setFlinch} from './arena-flinch.js';
export const STEP = 1 / 120;
export const GRAVITY = 22;
// A knocked-down fighter stays on the floor at least DOWN_TIME; the last RISE_TIME of it is the get-up, which nothing can hit.
export const DOWN_TIME=.55,RISE_TIME=.34;
// `floored` counts the landings of one knockdown (a floor grab and throw belongs to the same one). The get-up, and everything after the second
// landing, is safe from every attack, also from multi-hit moves that ignore the ordinary immunity after a hit.
const downSafe=p=>p.hp>0&&p.knocked>0&&p.grounded&&(p.floored>1||p.floored>0&&p.knocked<=RISE_TIME);
function landDown(p,dt){
  if(p.freed){p.freed=false;p.knocked=Math.min(p.knocked,dt);return;}   // broke a grab or saved himself at the edge: lands on his feet
  p.knocked=Math.max(p.knocked,DOWN_TIME);p.floored=Math.min(2,(p.floored||0)+1);
}
// Height of the floor or deck a body falling from `y` would land on.
export function floorUnder(stageId,x,z,y){let top=stageOf(stageId).edge&&(Math.abs(x)>EDGE.x+.28||z>EDGE.zFront+.28)?-99:0;for(const d of stageOf(stageId).platforms)if(supported(x,z,d,.28)&&d.top<=y+.45&&d.top>top)top=d.top;return top;}
export const JUMP_SPEED = 12.5;
// Port decks stay the default layout; other stages bring their own (see arena-roster.js).
export const PLATFORMS=STAGES.classic.platforms;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Four-fighter free-for-all starts from the corners of the open floor, clear of decks and terrain zones.
const CLASSIC_DUEL_SPAWNS=[[-3.4,2],[3.4,2]],CLASSIC_BRAWL_SPAWNS=[[-4.5,2.5],[4.5,2.5],[-4.5,-3],[4.5,-3]];
const WIDE_DUEL_SPAWNS=[[-8.6,2.4],[8.6,2.4]],WIDE_BRAWL_SPAWNS=[[-9.8,3.6],[9.8,3.6],[-9.8,-3.2],[9.8,-3.2]];
const CRATE_SPAWNS=[[-13.6,-6.2],[-11.4,4.2],[-7,-4],[-2,3],[4,-4],[8,4],[11.4,4.2],[13.6,-6.2],[0,6],[-4,-6]];
export function supported(x,z,p,r=0){return Math.abs(x-p.x)<=p.w/2+r&&Math.abs(z-p.z)<=p.d/2+r;}
export function createFighter(id,x,z,char=DEFAULT_CHARS[id===1?1:0]){return {id,team:id,char:CHARACTERS[char]?char:DEFAULT_CHARS[id===1?1:0],x,y:0,z,spawnX:x,spawnZ:z,vx:0,vy:0,vz:0,respawnTimer:0,lives:1,climbing:false,floored:0,freed:false,vulnTime:0,fx:x<=0?1:-1,fz:0,hp:100,grounded:true,jumps:0,jumpBuffer:0,coyote:0,attackTime:0,attackCD:0,attackType:'light',combo:0,comboWindow:0,comboQueued:false,comboInput:null,hitDone:false,landTime:0,skillTime:0,skillLevel:1,skillCD:0,energy:1,energyMax:3,bombCD:0,dodgeCD:0,dodgeTime:0,stun:0,invuln:0,hurtTime:0,hurtKind:'melee',flinch:null,flinchN:0,burnTime:0,virusTime:0,blocking:false,guardPrev:false,parryWindow:0,counterWindow:0,counterId:null,rushTime:0,rushUsed:false,spicyTime:0,spicyHits:[],bootTime:0,assistRole:'auto',armor:false,knocked:0,grabbed:0,grabbedBy:null,grabbedTarget:null,grabEscape:0,grabThrow:'forward',grabHoldTime:0,flung:false,throwing:null,carrying:null,item:null,stickyBomb:null,weapon:null,attackBoost:1,attackBoostTime:0,poisonTime:0,poisonTick:0,slowTime:0,walk:0,support:'ground'};}
// Terrain zones are world state (a copy of the stage's), so the stage can change during a match: holes open, quicksand spreads, thrown traps appear.
const initialZones=id=>stageOf(id).zones.map((z,i)=>{const o={...z,id:z.id??'z'+i};if(z.r!==undefined)o.r0=z.r;if(z.w!==undefined){o.w0=z.w;o.d0=z.d;}return o;});
// The stage as the simulation sees it right now: the static decks and rules plus this world's live zones.
function dynStage(w){const b=stageOf(w.stage);b._ladders??=laddersOf(b);const d=Object.create(b);d.zones=w.zones||b.zones;return d;}
export const SWALLOW_TIME=2.1;
export const EDGE={x:17.5,zFront:10.3,zBack:-10.3,fall:-3.4,damage:25};
const outside=(x,z)=>Math.abs(x)>EDGE.x+.05||z>EDGE.zFront+.05;
const stageBounds=w=>stageOf(w.stage).edge?{x:EDGE.x,z:EDGE.zFront}:{x:14.5,z:8.5};
const spawnsFor=(stageId,brawl)=>stageOf(stageId).edge?(brawl?WIDE_BRAWL_SPAWNS:WIDE_DUEL_SPAWNS):(brawl?CLASSIC_BRAWL_SPAWNS:CLASSIC_DUEL_SPAWNS);
// Seven independently breakable sections. The back wall always reflects.
export const RAILS=[
  ...[-1,1].flatMap(side=>[-1,1].map(half=>({side,x:side*17.95,z:half*5.35,length:10.7}))),
  ...[-12,0,12].map(x=>({side:0,x,z:10.75,length:12}))
];
const freshRails=stage=>stageOf(stage).edge?RAILS.map(()=>({hp:2})):[];
function deflect(w,p,x,z){
  if(!w.rails?.length||p.hp<=0||p.y<0||p.knocked<=0||outside(x,z))return;
  const side=Math.abs(p.x)>EDGE.x?Math.sign(p.x):0;
  const front=p.z>EDGE.zFront;
  if(!side&&!front)return;
  const id=side?(side<0?0:2)+(z>=0?1:0):x<-6?4:x<6?5:6;
  const rail=w.rails[id],speed=side?p.vx*side:p.vz;
  if(!rail?.hp||speed<=0)return;
  if(side&&front)p.z=EDGE.zFront;
  if(side){p.x=side*(EDGE.x-.12);p.vx=-side*speed*.56;}
  else{p.z=EDGE.zFront-.12;p.vz=-speed*.56;}
  if(speed<4)return;
  rail.hp--;p.vy=Math.max(p.vy,3.4);p.grounded=false;p.support=null;
  w.hitStop=Math.max(w.hitStop,.055);
  emit(w,'railHit',{id,hp:rail.hp,x:p.x,y:.78,z:p.z,side});
}
export function manualRush(w,p){
  if(p.rushUsed||p.energy<1||!p.grounded||p.throwing||p.grabbedBy!==null||p.grabbedTarget!==null||
    p.carrying||p.spicyTime||p.attackTime||p.knocked||p.skillTime||w.cinema||w.card||
    w.ended||w.roundOver||w.intro||w.clash||p.hp<=0||p.respawnTimer)return;
  p.energy--;p.stun=p.dodgeTime=p.hurtTime=0;p.invuln=Math.max(p.invuln,.28);p.parryWindow=0;
  emit(w,'energy',{id:p.id,energy:p.energy,max:p.energyMax});
  awaken(w,p,true);
}

function springLand(w,p){
  emit(w,'springLand',{id:p.id,x:p.x,y:p.y+.12,z:p.z});
  for(const q of w.fighters)if(q.team!==p.team&&distance(p,q)<2.45&&Math.abs(q.y-p.y)<1.05)
    hit(w,{owner:p.id,x:p.x,z:p.z},q,6,6,{kind:'spring'});
}
function steerFlame(p,control,dt){
  const x=control.x||0,z=control.z||0;
  const a=Math.atan2(p.fz,p.fx),turn=Math.atan2(z,x)-a;
  const dir=Math.hypot(x,z)>.1?a+clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-8*dt,8*dt):a;
  return {x:Math.cos(dir),z:Math.sin(dir),guard:false};
}
function breatheFire(w,p){
  for(const q of w.fighters){
    if(q.team===p.team||q.hp<=0||p.spicyHits.includes(q.id)||Math.abs(q.y-p.y)>1.55)continue;
    const x=q.x-p.x,z=q.z-p.z,forward=x*p.fx+z*p.fz;
    if(forward<-.2||forward>2.9||Math.abs(z*p.fx-x*p.fz)>1.1)continue;
    if(hit(w,{owner:p.id,x:p.x,z:p.z,fx:p.fx,fz:p.fz},q,13,9,{kind:'flameKick'}))p.spicyHits.push(q.id);
  }
}
function springPunch(w,c,opener,owner=-1){
  const near=q=>q.hp>0&&q.id!==owner&&q.team!==w.fighters[owner]?.team&&distance(q,c)<2.75&&Math.abs(q.y+1.2-c.y)<2.1;
  const q=opener&&near(opener)?opener:w.fighters.filter(near).sort((a,b)=>distance(a,c)-distance(b,c))[0];
  const d=q?distance(q,c):0,fx=d>.01?(q.x-c.x)/d:0,fz=d>.01?(q.z-c.z)/d:1;
  emit(w,'springPunch',{x:c.x,y:c.y+.5,z:c.z,fx,fz});
  if(q)hit(w,{owner,x:c.x,z:c.z,fx,fz},q,16,12,{kind:'mimicChest'});
}
export function createWorld(options={}){const chars=options.chars||DEFAULT_CHARS,brawl=chars.length>2,teams=options.teams||chars.map((_,i)=>i),bestOf=options.bestOf||1,roundTime=options.roundTime||120,stageId=options.stage||'classic',spawns=spawnsFor(stageId,brawl);return {rngState:(Math.random()*4294967296)>>>0,brawl,teamMode:brawl&&new Set(teams).size<chars.length,teams,time:roundTime,roundTime,tick:0,hitStop:0,clash:null,training:false,online:false,stock:false,cpuLevel:CPU_LEVELS[options.cpuLevel]?options.cpuLevel:1,ended:false,winner:null,stage:stageId,walls:freshWalls(stageId),rails:freshRails(stageId),bestOf,roundNo:1,wins:chars.map(()=>0),intro:options.intro||0,roundOver:0,roundWinner:null,remoteInput:{x:0,z:0,guard:false},fighters:chars.slice(0,4).map((c,i)=>Object.assign(createFighter(i,...spawns[i],c),{team:teams[i],assistRole:ASSIST_ROLES.includes(options.partners?.[i])?options.partners[i]:'auto'})),bombs:[],shots:[],nextShot:0,clouds:[],props:[],cannonballs:[],assists:[],nextAssist:0,events:[],pickups:[],pieces:makePieces(stageOf(stageId)),crates:makeCrates(stageOf(stageId)),zones:initialZones(stageId),monsters:[],nextMonster:0,nextMonsterTick:3600,nextSupply:0,nextSupplyTick:3600,stageStep:0,nextBomb:0,nextCloud:0,nextProp:0,nextCannon:0,nextCannonTick:900,nextWaveTick:2400,waveWarning:0,waveTime:0,waveDir:1,wavePending:false};}
// Also used by the legacy ?practice=items entry point. Keep the dummy in
// range of all six ultimates and the mimic away from the opening strike.
export function prepareFullPractice(w){
  if(w.online||!w.training||w.brawl||w.stock||w.fighters.length!==2)return;
  w.fullPractice=true;
  const [p,q]=w.fighters;
  Object.assign(p,{x:-1.65,z:1,fx:1,fz:0,item:'assist',energy:p.energyMax});
  Object.assign(q,{x:1.65,z:1,fx:-1,fz:0});
  w.pickups=[{type:'spicyMeat',x:-5.4,z:3.6,y:0,life:3600},{type:'springBoots',x:-1.65,z:5.7,y:0,life:3600}];
  w.crates=[{id:0,kind:'mimicChest',x:6,z:2.7,y:0,hp:1,heldBy:null,falling:false}];
}
function emit(w,type,data){if(type==='hit'&&w.record)trackHit(w,data);w.events.push({type,...data});}
// ---- Destructible set pieces: masts, pillars and ice columns block movement until they are broken. ----
export const CANNON_WARN=1.5,SNOWBALL_WARN=1.6;
const PIECE_FALL=.7,PIECE_DAMAGE={light:6,dash:9,air:7,heavy:14,slam:16,upper:10,rush:10,shieldBash:12};
// Ground containers plus the chests sitting on top of decks (the reward for climbing).
export function makeCrates(stage){
  const ground=stage.crates.map(([x,z],id)=>({id,kind:['barrel','crate','chest'][id%3],x,z,y:0,hp:1,falling:false,heldBy:null,respawnTick:0}));
  const high=(stage.topLoot||[]).map((t,i)=>{const d=stage.platforms.find(p=>p.id===t.deck);return {id:ground.length+i,kind:t.kind||'chest',x:d.x+(t.dx||0),z:d.z+(t.dz||0),y:d.top+.48,floor:d.top+.48,home:{x:d.x+(t.dx||0),z:d.z+(t.dz||0)},deck:d.id,hp:1,falling:false,heldBy:null,respawnTick:0};});
  const kegs=(stage.kegs||[]).map(([x,z],i)=>({id:ground.length+high.length+i,kind:'keg',x,z,y:0,hp:1,home:{x,z},falling:false,heldBy:null,respawnTick:0}));
  const base=ground.length+high.length+kegs.length;
  const anchors=(stage.anchors||[]).map(([x,z],i)=>({id:base+i,kind:'anchor',x,z,y:0,hp:9999,home:{x,z},falling:false,heldBy:null,respawnTick:0}));   // a ship's anchor: too heavy to break, only to carry and throw
  return [...ground,...high,...kegs,...anchors];
}
export function makePieces(stage){return (stage.pieces||[]).map((d,id)=>({id,...d,maxHp:d.hp,state:'standing',hurt:0,dir:{x:1,z:0},fallT:0,owner:-1}));}
const ownerOf=src=>src?(src.owner!==undefined?src.owner:src.id):-1;
function hurtPiece(w,pc,damage,src){
  if(pc.state!=='standing'||!(damage>0))return;
  pc.hp=Math.max(0,pc.hp-damage);pc.hurt=.2;
  emit(w,'pieceHit',{id:pc.id,kind:pc.kind,x:pc.x,y:1.4,z:pc.z,left:pc.hp/pc.maxHp});
  if(pc.hp>0)return;
  const dx=src&&src.x!==undefined?pc.x-src.x:Math.random()-.5,dz=src&&src.z!==undefined?pc.z-src.z:Math.random()-.5,l=Math.hypot(dx,dz)||1;
  Object.assign(pc,{state:'falling',fallT:0,dir:{x:dx/l,z:dz/l},owner:ownerOf(src)});
  emit(w,'pieceFall',{id:pc.id,kind:pc.kind,x:pc.x,z:pc.z,dir:pc.dir,length:pc.length,fall:pc.fall,owner:pc.owner});
}
function crushZone(pc,q){
  const rx=q.x-pc.x,rz=q.z-pc.z;
  if(pc.fall==='burst')return Math.hypot(rx,rz)<pc.length;
  const along=rx*pc.dir.x+rz*pc.dir.z,side=Math.abs(rx*pc.dir.z-rz*pc.dir.x);
  return along>-.4&&along<pc.length&&side<1.25;
}
function updatePieces(w,dt){
  for(const pc of w.pieces){
    pc.hurt=Math.max(0,pc.hurt-dt);
    if(pc.state!=='falling')continue;
    pc.fallT+=dt;if(pc.fallT<(pc.fall==='burst'?PIECE_FALL*.5:PIECE_FALL))continue;
    pc.state='down';
    const from={owner:pc.owner,x:pc.x-pc.dir.x,z:pc.z-pc.dir.z,fx:pc.dir.x,fz:pc.dir.z};
    for(const q of w.fighters){
      if(q.hp<=0||q.y>3||!crushZone(pc,q))continue;
      if(hit(w,pc.fall==='burst'?{owner:pc.owner,x:pc.x,z:pc.z,fx:0,fz:1}:from,q,pc.fall==='burst'?16:22,pc.fall==='burst'?9:8,{kind:'crush'})&&pc.fall==='burst'&&!q.blocking){q.slowTime=2.5;emit(w,'slow',{id:q.id,x:q.x,y:q.y+1,z:q.z});}
    }
    for(const c of w.crates)if(c.hp>0&&!c.falling&&c.heldBy===null&&crushZone(pc,c))breakCrate(w,c,2);
    const tip=pc.fall==='burst'?{x:pc.x,z:pc.z}:{x:pc.x+pc.dir.x*pc.length*.6,z:pc.z+pc.dir.z*pc.length*.6};
    emit(w,'pieceCrash',{id:pc.id,kind:pc.kind,fall:pc.fall,x:tip.x,y:.4,z:tip.z,baseX:pc.x,baseZ:pc.z,dir:pc.dir,length:pc.length});
    dropLoot(w,pc.fall==='burst'?'crate':'chest',pc.x,pc.z);
    w.hitStop=Math.max(w.hitStop,.06);
  }
}
// Fighters cannot walk through a standing piece; a hard body slam damages it.
function collidePieces(w){
  for(const pc of w.pieces){
    if(pc.state!=='standing')continue;
    for(const p of w.fighters){
      if(p.hp<=0||p.y>=pc.h-.3)continue;
      const dx=p.x-pc.x,dz=p.z-pc.z,d=Math.hypot(dx,dz),min=pc.r+.45;
      if(d>=min)continue;
      const nx=d>.001?dx/d:1,nz=d>.001?dz/d:0;
      const speed=Math.hypot(p.vx,p.vz);
      p.x=pc.x+nx*min;p.z=pc.z+nz*min;
      if(p.knocked>0&&speed>5){hurtPiece(w,pc,speed*1.6,{owner:p.id,x:pc.x-nx,z:pc.z-nz});p.vx=nx*speed*.4;p.vz=nz*speed*.4;p.wallImpact={x:p.x,y:p.y+1,z:p.z};}
      else{const into=p.vx*nx+p.vz*nz;if(into<0){p.vx-=nx*into;p.vz-=nz*into;}}
    }
  }
}
// Where a thrown bomb or bottle will land, for the on-screen marker (same physics as the update loop).
export function predictBomb(w,b){
  if(b.planted)return {x:b.x,z:b.z,y:Math.max(0,b.y-.22),time:0};
  const stage=stageOf(w.stage);let {x,y,z,vx,vy,vz,life}=b;const dt=1/60;
  for(let t=0;t<3;t+=dt){
    const oldY=y;life-=dt;vy-=16*dt;x+=vx*dt;y+=vy*dt;z+=vz*dt;
    if(y<.22||stage.platforms.some(p=>supported(x,z,p)&&vy<0&&oldY>=p.top+.22&&y<=p.top+.22)||life<=0)return {x,z,y:Math.max(0,y),time:t};
  }
  return {x,z,y:Math.max(0,y),time:3};
}
export function jump(p,input={}){
  if(p.spicyTime)return;
  if(p.hp<=0||p.throwing||p.grabbedBy!==null||p.grabbedTarget!==null||p.carrying||p.skillTime>0)return;
  if(p.knocked>0&&!p.grounded&&!p.edgeSave&&p.hp>0&&p.y>-2.6&&(Math.abs(p.x)>EDGE.x||p.z>EDGE.zFront)){
    // Over the edge but not yet gone: one emergency hop back toward the floor.
    p.edgeSave=true;p.vy=11.5;p.vx=Math.abs(p.x)>EDGE.x?-Math.sign(p.x)*7:p.vx;p.vz=p.z>EDGE.zFront?-7:p.vz;p.knocked=Math.max(p.knocked,.5);p.freed=true;p.edgeSaved=(p.edgeSaved||0)+1;return;
  }
  if(p.knocked>0){
    if(!p.grounded&&p.vy<0&&p.poisonTime<=0&&p.virusTime<=0&&p.slowTime<=0){
      const x=Number.isFinite(input.x)?input.x:0,z=Number.isFinite(input.z)?input.z:0,len=Math.hypot(x,z);
      p.recoveryBuffer=.16;p.recoveryDirection=len>0?{x:x/len,z:z/len}:{x:p.fx,z:p.fz};
    }
    return;
  }
  if(p.stun>0)return;p.jumpBuffer=.14;
}
// Nearest fighter still in the match; a duel always resolves to the other player.
function nearestFoe(w,p,maxY=Infinity){let best=null,bd=Infinity;for(const q of w.fighters){if(q===p||q.team===p.team||q.hp<=0||q.respawnTimer>0||Math.abs(p.y-q.y)>=maxY)continue;const d=distance(p,q);if(d<bd){bd=d;best=q;}}return best;}
// A CPU that was just hurt turns on whoever hit it, so ranged fighters cannot pick off a melee brawl for free.
// Otherwise it picks the closest foe, leaning toward healthy ones so nobody wins by dodging the crowd, and keeps that pick for a moment.
function aiTarget(w,p){
  const ok=f=>f&&f!==p&&f.team!==p.team&&f.hp>0&&f.respawnTimer<=0;
  const a=p.aggro!==undefined&&w.tick-(p.aggroTick||0)<420?w.fighters.find(f=>f.id===p.aggro):null;if(ok(a))return a;
  const kept=p.aiFoe!==undefined&&w.tick<p.aiFoeUntil?w.fighters.find(f=>f.id===p.aiFoe):null;if(ok(kept))return kept;
  let best=null,bs=Infinity;for(const f of w.fighters){if(!ok(f))continue;const sc=distance(p,f)-f.hp*.12;if(sc<bs){bs=sc;best=f;}}
  if(best){p.aiFoe=best.id;p.aiFoeUntil=w.tick+150+p.id*13;}return best;
}
function faceTarget(p,q){const d=distance(p,q);if(d>0.001){p.fx=(q.x-p.x)/d;p.fz=(q.z-p.z)/d;}}
// Aim only at a nearby, reachable rival; a closer container remains a valid target.
function assistAim(w,p,range=4.2){
  if(p.aimAssist===false)return;
  const q=nearestFoe(w,p,2.5);
  if(!q||distance(p,q)>range)return;
  const nearerCrate=w.crates.some(c=>c.hp>0&&!c.falling&&c.heldBy===null&&Math.abs(c.y-p.y)<1.4&&distance(p,c)<Math.min(2.5,distance(p,q)));
  if(!nearerCrate)faceTarget(p,q);
}
export function toggleAim(p){p.aimAssist=p.aimAssist===false;}
function gainEnergy(w,p,amount){if(!p||!Number.isFinite(p.energy)||!Number.isFinite(p.energyMax))return;const before=p.energy;p.energy=Math.min(p.energyMax,p.energy+amount);if(p.energy!==before)emit(w,'energy',{id:p.id,energy:p.energy,max:p.energyMax});}
function cancelRecovery(p){p.recoveryBuffer=0;p.recoveryDirection=null;p.recoveryTime=0;p.dodgeTime=0;}
// A shock mark, and what it does on the stage's terrain: on ice the target freezes solid, in the hot spring the water conducts it (extra damage and a stun).
function shockTarget(w,q,secs){
  q.vulnTime=Math.max(q.vulnTime||0,secs);emit(w,'shock',{id:q.id,x:q.x,y:q.y+1.2,z:q.z});
  if(q.terrain==='ice'&&!q.blocking){q.stun=Math.max(q.stun,.9);q.slowTime=Math.max(q.slowTime||0,2.2);q.vx=q.vz=0;emit(w,'freeze',{id:q.id,x:q.x,y:q.y+1.2,z:q.z});}
  else if(q.terrain==='hotspring'){q.hp=Math.max(1,q.hp-8);q.stun=Math.max(q.stun,.6);emit(w,'electrify',{id:q.id,x:q.x,y:q.y+1.2,z:q.z});}
}
// Rider effects of a signature move, applied after a hit lands: slow, stun, a shock mark (the next hit on a shocked target does +25%) and a pull
// (the target is dragged toward the attacker and popped up, so the attacker can follow with an air combo).
function riders(w,src,q,spec,returning){
  if(!spec||q.hp<=0)return;
  const r=spec.projectile||spec;
  if(r.slow&&!q.blocking)q.slowTime=Math.max(q.slowTime||0,r.slow);
  if(r.stun)q.stun=Math.max(q.stun,r.stun);
  if(r.shock)shockTarget(w,q,r.shock);
  if(r.pull||(returning&&r.pullBack)){
    const dx=src.x-q.x,dz=src.z-q.z,d=Math.hypot(dx,dz);
    if(d>1.5){const v=(d-1.3)/.45;q.vx=dx/d*v;q.vz=dz/d*v;q.vy=Math.max(q.vy,8.5);q.knocked=Math.max(q.knocked,.75);q.grounded=false;q.juggle=Math.max(q.juggle||0,1);emit(w,'pull',{id:q.id,x:q.x,y:q.y+1.2,z:q.z,fx:dx/d,fz:dz/d});}
  }
}
// Each signature move has its own hit-stop (frames the game freezes on contact); the renderer adds the matching shake and sparks from the 'hit' event's kind/by.
function hitFeel(p,options){
  const by=p.char||(p.owner>=0?null:null),k=options.kind;
  if(k==='heavy'&&by==='brawler')return {stop:.13};      // rocket punch: a long, heavy freeze
  if(k==='heavy'&&by==='cook')return {stop:.1};
  if(k==='shot'&&by==='gunner')return {stop:.1};         // heavy round
  if(k==='shot'&&by==='guardian')return {stop:.06};
  return null;
}
function hit(w,p,q,damage,force,options={}){
  if(q.hp<=0||(q.invuln>0&&!options.multi)||q.respawnProtection>0||downSafe(q))return false;
  // Teammates are immune to each other's attacks, bombs and specials (but not their own).
  const striker=p.owner===undefined?p:(p.owner>=0?w.fighters[p.owner]:null);
  if(striker&&striker!==q&&striker.team!==undefined&&striker.team===q.team)return false;
  const melee=['light','dash','air','heavy','upper','slam','shieldBash','rush'].includes(options.kind);
  const separation=distance(p,q),front=separation<.3||((p.x-q.x)*q.fx+(p.z-q.z)*q.fz)/separation>=.25;
  const guarded=q.blocking&&(!melee||front);
  if(guarded&&q.parryWindow>0&&!options.grab&&!options.guardBreak){w.hitStop=Math.max(w.hitStop,.035);p.stun=.48;p.vx*=-.35;p.vz*=-.35;q.invuln=.18;if(melee&&w.fighters.includes(p)){setFlinch(p,'stagger',-p.fx,-p.fz);q.counterWindow=.45;q.counterId=p.id;p.attackTime=0;p.hitDone=true;p.comboQueued=false;}emit(w,'parry',{x:q.x,y:q.y+1.4,z:q.z,id:q.id});return true;}
  if(guarded&&!options.guardBreak&&!options.grab){const reducedDamage=Math.max(1,Math.round(damage*.25));q.hp=Math.max(0,q.hp-reducedDamage);q.hurtTime=.16;q.hurtKind='guard';w.hitStop=Math.max(w.hitStop,.025);q.vx*=.2;q.vz*=.2;q.stun=.04;q.invuln=.08;emit(w,'guard',{x:q.x,y:q.y+1.4,z:q.z,id:q.id,damage:reducedDamage});emit(w,'impact',{x:q.x,y:q.y+1.1,z:q.z,force:1,kind:'guard'});emit(w,'hit',{x:q.x,y:q.y+1.2,z:q.z,damage:reducedDamage,id:q.id,guarded:true});return true;}
  const d=Math.max(.01,distance(p,q));const fx=d>.02?(q.x-p.x)/d:p.fx||1,fz=d>.02?(q.z-p.z)/d:p.fz||0;
  const brokeGuard=Boolean(guarded&&options.guardBreak);if(brokeGuard)emit(w,'guardBreak',{x:q.x,y:q.y+1.4,z:q.z,id:q.id});
  if(q.blocking&&melee&&!front)emit(w,'flank',{x:q.x,y:q.y+1.4,z:q.z,id:q.id});
  q.blocking=false;q.counterWindow=0;
  if(damage<q.hp&&q.armor&&q.rushTime>0&&q.attackTime>0&&q.attackType==='heavy'&&options.kind==='light'&&!options.guardBreak){
    q.armor=false;q.hp=Math.max(0,q.hp-damage);
    emit(w,'armor',{id:q.id,x:q.x,y:q.y+1,z:q.z});
    emit(w,'hit',{id:q.id,x:q.x,y:q.y+1,z:q.z,attacker:striker?.id,damage,kind:'light'});

    return false; // no stagger or secondary riders
  }
  // PS2 hot-potato sticky bomb: a clean melee hit or grab passes the ticking bomb onto the target!
  if(p.owner===undefined&&(melee||options.grab)&&p.stickyBomb&&p.stickyBomb.passCD<=0&&!q.stickyBomb){
    const timer=Math.max(p.stickyBomb.timer,1.35);
    q.stickyBomb={timer,owner:p.id,passCD:.45};p.stickyBomb=null;
    emit(w,'stickyPass',{from:p.id,to:q.id,timer,x:q.x,y:q.y+2.1,z:q.z});
  }
  dropHeld(w,q);q.throwing=null;q.flung=false;
  clearRoute(q);q.tauntTime=0;q.spicyTime=0;q.springJump=false;
  cancelRecovery(q);
  cancelSkill(w,q);
  if(q.grabbedBy!==null){const holder=w.fighters.find(f=>f.id===q.grabbedBy);if(holder)releaseGrab(w,holder,q,false,true);}
  q.freed=false;q.attackTime=0;q.skillTime=0;q.hitDone=true;q.jumpBuffer=0;q.comboQueued=false;q.running=false;
  const wasAirborne=!q.grounded&&q.y>.3;
  // Juggle damage scaling keeps a full launcher combo around a third of the bar.
  if(wasAirborne&&(q.juggle||0)>0&&!options.grab)damage*=Math.max(.45,1-.17*q.juggle);
  if(q.vulnTime>0){damage*=1.25;q.vulnTime=Math.max(0,q.vulnTime-.3);}   // a shocked fighter takes more
  const kbForce=!options.grab&&stageOf(w.stage).edge&&!w.training&&(force>=8||damage>=18)?force*1.18:force;
  q.hp=Math.max(0,q.hp-damage);q.hurtTime=.45;q.hurtKind=options.kind||'melee';if(options.kind==='bomb'||options.kind==='flameKick')q.burnTime=1.25;q.vx=fx*kbForce;q.vz=fz*kbForce;q.vy=force*.45;q.grounded=false;q.support=null;q.stun=brokeGuard?.52:.28;q.invuln=.25;
  if(!options.grab)setFlinch(q,hitReaction(p,q,fx,fz,{kind:options.kind,force,broke:brokeGuard}),fx,fz);   // render only: where he was struck
  w.hitStop=Math.max(w.hitStop,options.grab?.08:force>=8?.075:.055,hitFeel(p,options)?.stop||0);emit(w,'impact',{x:q.x,y:q.y+1.1,z:q.z,force,kind:options.kind||'melee'});
  if(options.grab){q.grabbed=HOLD_TIME;q.grabbedBy=p.id;q.grabEscape=0;q.knocked=0;q.stun=0;q.vx=0;q.vz=0;q.vy=0;p.grabbedTarget=q.id;p.grabHoldTime=HOLD_TIME;p.grabThrow='forward';}
  else if(force>=8||damage>=18){q.knocked=.82;emit(w,'knockdown',{x:q.x,y:q.y+1.1,z:q.z,id:q.id});}
  // Launcher and air juggle: an upper pops the target straight up, air/light hits keep it
  // floating near the attacker, and the third air hit spikes it into a ground bounce.
  if(!options.grab&&options.kind==='upper'){q.vy=11;q.vx=fx*.7;q.vz=fz*.7;q.knocked=Math.max(q.knocked,.9);q.juggle=1;emit(w,'launch',{id:q.id,x:q.x,y:q.y+1,z:q.z});}
  else if(!options.grab&&wasAirborne&&(q.juggle||0)>0&&q.juggle<5&&['air','light'].includes(options.kind)){
    q.juggle++;const finisher=options.kind==='air'&&p.airCombo>=2;q.knocked=Math.max(q.knocked,.7);q.invuln=.12;
    if(finisher){q.vy=-14;q.vx=fx*3;q.vz=fz*3;q.spiked=true;emit(w,'spike',{id:q.id,x:q.x,y:q.y+1,z:q.z});}
    else{q.vy=5.2;q.vx=fx*.35;q.vz=fz*.35;}
    if(p.owner===undefined&&!p.grounded)p.vy=Math.max(p.vy,finisher?2:4.6);
  }
  const attacker=p.owner===undefined?p:w.fighters.find(f=>f.id===p.owner);if(attacker&&attacker!==q){gainEnergy(w,attacker,.22);gainEnergy(w,q,.08);q.aggro=attacker.id;q.aggroTick=w.tick;}
  if(p.attackType&&['light','dash','air','upper'].includes(p.attackType))p.attackConnected=true;
  // Scoop a standing target into a short juggle on an early jumping jab.
  if(options.kind==='air'&&p.route==='A'&&!wasAirborne&&!q.juggle&&q.hp>0){
    q.vx=fx*.55;q.vz=fz*.55;q.vy=9;q.juggle=1;q.knocked=.78;
    p.vy=Math.min(5,p.vy);
  }
  if(p.rushTime>0&&options.kind==='light'&&q.knocked<=0){
    // A cancelled U reaches contact in 0.21 s, before ordinary jab immunity ends.
    q.invuln=Math.min(q.invuln,.17);
  }
  emit(w,'hit',{x:q.x,y:q.y+1.2,z:q.z,damage,id:q.id,attacker:attacker?.id,kind:options.kind,by:p.char,fx,fz});return true;
}
function contactThreshold(p){
  const multi=p.attackType==='heavy'?characterOf(p).heavy?.multi:null;
  if(multi)return p.multiAt??multi.duration-.1;
  return ({heavy:.29,upper:.29,shieldBash:.29,slam:.27,grab:.25,rush:.26,shot:.2,air:.24,dash:.24})[p.attackType]??.22;
}

function counter(w,p,launch){
  if(!(p.counterWindow>0)||unableToAct(w,p)||p.carrying||p.grabbedTarget!==null||p.grabbedBy!==null||p.dodgeTime>0)return false;
  const q=w.fighters[p.counterId];
  if(!q||q.hp<=0||q.invuln>0||q.respawnProtection>0||distance(p,q)>3.6||Math.abs(p.y-q.y)>1.6)return false;
  faceTarget(p,q);
  p.counterWindow=p.parryWindow=0;p.blocking=false;p.comboQueued=false;p.comboWindow=0;
  p.attackType=launch?'upper':'dash';p.attackTime=launch?.29:.24;
  p.hitDone=true;p.attackCD=.38;p.invuln=.18;p.attackConnected=false;
  hit(w,p,q,launch?12:14,9,{kind:p.attackType,guardBreak:true});
  gainEnergy(w,p,.08);
  emit(w,'counter',{id:p.id,x:q.x,y:q.y+1.2,z:q.z,fx:p.fx,fz:p.fz,attackType:p.attackType});
  return true;
}

function awaken(w,p,manual=false){
  p.rushUsed=true;p.rushTime=8;
  for(const q of w.fighters){
    if(q===p||q.team===p.team||q.hp<=0||q.invuln>0||q.grabbedBy!==null||q.grabbedTarget!==null||q.knocked>0||Math.abs(q.y-p.y)>1.3)continue;
    const d=distance(p,q);if(d>=2.6||d<.01)continue;
    const force=manual?10:7;
    q.vx=(q.x-p.x)*force/d;q.vz=(q.z-p.z)*force/d;
    if(manual&&!q.blocking&&!q.armor&&!q.respawnProtection){
      q.attackTime=0;q.comboQueued=false;q.stun=Math.max(q.stun,.22);setFlinch(q,'stagger',(q.x-p.x)/d,(q.z-p.z)/d);
    }
  }
  emit(w,'awaken',{id:p.id,x:p.x,y:p.y+.3,z:p.z});
}

// Resolve a pair before seat-ordered damage. At least one strike must connect
// this tick, with the other within 50 ms of its first active frame.
function clashReady(p){
  return p.attackTime>0&&!p.hitDone&&!p.multiHit&&p.hp>0&&!p.stun&&!p.knocked&&!p.invuln&&!p.respawnProtection&&
    p.grounded&&p.grabbedBy===null&&(['light','dash','rush','shieldBash'].includes(p.attackType)||
    p.attackType==='heavy'&&characterOf(p).heavy?.melee!==false);
}
function repel(p,q){
  const d=distance(p,q)||1;
  p.vx=6.5*(p.x-q.x)/d;p.vz=6.5*(p.z-q.z)/d;p.stun=.19;setFlinch(p,'high',(p.x-q.x)/d,(p.z-q.z)/d);
  p.attackTime=0;p.hitDone=true;p.attackCD=.24;p.comboWindow=0;p.comboQueued=false;p.armor=false;
}
function checkClash(w,dt){
  for(let i=0;i<w.fighters.length;i++){
    const a=w.fighters[i];if(!clashReady(a))continue;
    for(const b of w.fighters.slice(i+1)){
      if(a.team===b.team||!clashReady(b)||Math.abs(a.y-b.y)>1)continue;
      const ta=a.attackTime-contactThreshold(a),tb=b.attackTime-contactThreshold(b);
      if(Math.min(ta,tb)>=dt||Math.max(ta,tb)>dt+.05)continue;
      const d=distance(a,b),dx=b.x-a.x,dz=b.z-a.z;
      const hard=a.attackType!=='light'&&b.attackType!=='light';
      if(d<.01||d>(hard?2.8:2.1)||dx*a.fx+dz*a.fz<.5*d||dx*b.fx+dz*b.fz>-.5*d)continue;
      const duel=hard&&!w.brawl;
      emit(w,'clash',{duel,x:(a.x+b.x)/2,y:a.y+1.4,z:(a.z+b.z)/2});
      if(duel){
        w.clash={left:1.15,score:0,next:[0,0],elapsed:0};
        for(const p of [a,b]){clearRoute(p);p.attackTime=contactThreshold(p);p.hitDone=true;p.comboQueued=false;p.armor=false;}
      }else{
        repel(a,b);repel(b,a);gainEnergy(w,a,.12);gainEnergy(w,b,.12);w.hitStop=.08;
      }
      return true;
    }
  }
  return false;
}
function pressClash(w,p){
  const c=w.clash;
  if(c.elapsed<c.next[p.id])return;
  c.next[p.id]=c.elapsed+.065;
  c.score+=p.id===0?1:-1;
}
function stepClash(w,dt){
  const c=w.clash;c.elapsed+=dt;c.left-=dt;
  for(const p of w.fighters){
    if((w.autoplay||p.id===1&&!w.online&&!w.training)&&c.elapsed>=c.next[p.id]){
      pressClash(w,p);c.next[p.id]=c.elapsed+.145+rnd(w)*.095;
    }
  }
  if(c.left>0&&Math.abs(c.score)<7)return;
  w.clash=null;
  const a=w.fighters[c.score<0?1:0],b=w.fighters[1-a.id];
  repel(a,b);repel(b,a);
  if(c.score){
    a.stun=0;a.vx=a.vz=0;
    hit(w,a,b,14,11,{kind:'clash',guardBreak:true});gainEnergy(w,a,.13);
  }else w.hitStop=.08;
  emit(w,'clashEnd',{winner:c.score?a.id:null,x:b.x,y:b.y+1,z:b.z});
  if(b.hp<=0)resolveDefeat(w);
}

// Player-only command buffer. Keep the AI jab queue and existing one-button moves intact.
// The host measures charge time, and never trusts a charge value sent by a guest.
export const FINISHERS={
  swordsman:{name:'逆潮拔刀',move:'upper',damage:16,force:9,reach:3.8,line:'刀还没出鞘呢！'},
  guardian:{name:'铁壁崩山',move:'shieldBash',damage:17,force:14,reach:3.4,line:'攻得破这面盾吗？'},
  brawler:{name:'碎礁重锤',move:'slam',damage:20,force:10,reach:3.3,line:'再来一拳！'},
  gunner:{name:'贴身爆破',move:'dash',damage:15,force:15,reach:4.2,line:'你已经在准星里了！'},
  cook:{name:'赤焰升龙踢',move:'upper',damage:17,force:9,reach:3.6,line:'还差一点火候！'},
  stormcaller:{name:'惊雷落',move:'slam',damage:14,force:8,reach:4.1,line:'当心晴天霹雳！'}
};
const ROUTES={J:['JJ','JU'],JJ:['JJU','JJJ'],JU:['JUJ'],A:['AA'],AA:['AAU','AAA']};
function clearRoute(p){
  p.route='';p.nextMoves=[];p.routeTime=0;p.charge=null;
}
function performRoute(w,p,key){
  const fin=FINISHERS[p.char];
  const move=({JJ:'light',JJJ:'light',AAA:'air',JU:'rush',JUJ:'dash',JJU:fin.move,AA:'air',AAU:'slam',run:'dash',power:'shieldBash'})[key];
  if(!move)return;
  const queue=p.nextMoves||[];
  if(key==='AAU'&&p.grounded){clearRoute(p);heavy(w,p);return;}
  if(!beginAttack(w,p,move))return;
  p.route=key;p.routeTime=p.attackTime+.24;p.nextMoves=queue;
  if(['JJ','AA','JJJ','AAA'].includes(key)){
    if(key==='JJ'||key==='JJJ'){p.vx=p.fx*7;p.vz=p.fz*7;}
    return;
  }
  p.tech=key;
  if(key==='AAU')p.vy=-17;
  if(key==='run'||key==='power'){
    const speed=key==='run'?21:11;
    p.vx=p.fx*speed;p.vz=p.fz*speed;
  }
  if(key==='power')p.attackCD=.78;
}
export function battleInput(w,p,code,input={}){
  if(code==='CancelHold'){p.charge=null;return;}
  if(code==='KeyT'){
    if(!unableToAct(w,p)&&p.grounded&&!p.attackTime&&!p.dodgeTime&&!p.blocking&&
      !p.carrying&&p.grabbedBy===null&&p.grabbedTarget===null&&!(p.tauntCD>0)&&p.charge==null){
      p.tauntTime=1.65;p.tauntCD=4;clearRoute(p);
    }
    return;
  }
  if(code==='HeavyUp'){
    if(p.charge==null)return;
    const held=p.charge;p.charge=null;
    if(unableToAct(w,p)||p.blocking||p.dodgeTime>0||p.grabbedBy!==null)return;
    if(held>=.55&&p.grounded)performRoute(w,p,'power');
    else heavy(w,p,input);
    return;
  }
  if(!['KeyJ','KeyU','HeavyDown'].includes(code))return;
  const light=code==='KeyJ',normal=()=>light?attack(w,p,input):heavy(w,p,input);
  p.tauntTime=0;
  if(w.clash||p.carrying||p.grabbedBy!==null||p.grabbedTarget!==null||p.counterWindow>0){
    clearRoute(p);normal();return;
  }
  if(unableToAct(w,p)||p.blocking||p.dodgeTime>0)return;
  // A successful launcher opens aerial pursuit before recovery ends.
  if(light&&!p.grounded&&p.attackType==='upper'&&p.attackConnected&&p.attackTime>0&&p.attackTime<.23){
    p.attackCD=p.attackTime=0;p.comboWindow=0;clearRoute(p);
  }
  if(!light&&p.rushTime>0&&p.attackType==='light'&&p.attackConnected&&p.attackTime>0&&!p.nextMoves?.length&&p.route!=='JJ'){
    normal();return;
  }
  if(p.charge!=null){
    if(!light)return;
    p.charge=null;
  }
  if(p.routeTime>0&&!p.comboQueued&&!((p.route==='J'||p.route==='JJ')&&!p.grounded)){
    const last=p.nextMoves.at(-1)||p.route;
    const next=ROUTES[last]?.find(s=>light?!s.endsWith('U'):s.endsWith('U'));
    if(next){
      if(p.attackTime>0)p.nextMoves.push(next);
      else{p.attackCD=0;performRoute(w,p,next);}
      return;
    }
    if(p.nextMoves.length||p.attackTime>0&&ROUTES[p.route])return;
  }
  if(!light&&p.running&&p.grounded){performRoute(w,p,'run');return;}
  if(code==='HeavyDown'&&p.grounded&&(input.z||0)>=-.5&&p.attackCD<=0&&p.attackTime<=0){
    clearRoute(p);p.charge=0;return;
  }
  const idle=p.attackTime<=0;
  if(idle&&light&&p.comboWindow>0&&['light','air'].includes(p.attackType)&&!ROUTES[p.route])p.comboWindow=0;
  normal();
  if(idle&&p.attackTime>0&&light&&['light','air'].includes(p.attackType)){
    p.route=p.attackType==='air'?'A':'J';p.routeTime=.58;
  }
}
function routeContact(w,p){
  const key=p.tech,fin=FINISHERS[p.char];
  const [name,damage,force,reach]=({
    JU:['回身',7,2,3.25],JUJ:['反身截击',15,11,3.6],
    JJU:[fin.name,fin.damage,fin.force,fin.reach],AAU:['空中追坠',19,10,3.4],
    run:['疾冲破阵',16,11,3.15],power:['蓄力破防',23,14,3.9]
  })[key];
  const signature=key==='JJU';
  const ground=p.y<.45&&(key==='power'||signature&&fin.move==='slam');
  if(ground)fracture(w,p.x+p.fx*1.3,p.z+p.fz*1.3);
  let shown=false;
  for(const q of w.fighters){
    if(p===q||Math.abs(p.y-q.y)>(key==='AAU'?3:2.4))continue;
    const d=distance(p,q);
    if(d>reach||d>.8&&key!=='JUJ'&&((q.x-p.x)*p.fx+(q.z-p.z)*p.fz)/d<-.15)continue;
    const smash=key==='power'||signature&&['guardian','brawler'].includes(p.char);
    if(!hit(w,p,q,damage*p.attackBoost,force,{kind:p.attackType,guardBreak:smash})||q.blocking||p.stun>0)continue;
    if(key==='AAU'||signature&&p.char==='brawler'){q.spiked=true;q.vy=-15;}
    if(signature&&p.char==='stormcaller')shockTarget(w,q,1.8);
    if(signature&&p.char==='cook')q.burnTime=1.4;
    if(!shown&&key!=='JU')emit(w,'technique',{id:p.id,char:p.char,name,x:q.x,y:q.y+1,z:q.z});
    shown=true;
  }
}
function updateCommands(w,p,dt){
  const busy=unableToAct(w,p)||p.mantle||p.tossTime>0||p.throwTime>0||p.blocking||p.dodgeTime>0||p.grabbedBy!==null||p.grabbedTarget!==null||p.carrying||p.climbing;
  if(busy&&(p.route||p.charge!=null))clearRoute(p);
  if(p.routeTime>0&&(p.routeTime-=dt)<=0)clearRoute(p);
  if(p.tech&&p.attackTime<=0)p.tech=null;
  if(p.tauntCD>0)p.tauntCD=Math.max(0,p.tauntCD-dt);
  if(p.tauntTime>0)p.tauntTime=busy||p.attackTime>0||!p.grounded||Math.hypot(p.vx,p.vz)>1?0:Math.max(0,p.tauntTime-dt);
  if(p.charge!=null){
    if(!p.grounded||p.attackTime>0)p.charge=null;
    else{
      p.charge+=dt;
      if(p.charge>=.55&&p.charge-dt<.55)emit(w,'charged',{id:p.id,x:p.x,y:p.y+1,z:p.z});
      if(p.charge>=1.5)battleInput(w,p,'HeavyUp');
    }
  }
}

function beginAttack(w,p,type){
  if(w.clash||w.cinema||w.card||w.ended||w.intro>0||w.roundOver>0||p.hp<=0||p.knocked>0||p.stun>0||p.blocking||p.throwing||p.attackCD>0||p.skillTime>0)return;
  clearRoute(p);p.tech=null;p.tauntTime=0;
  assistAim(w,p,type==='shot'?9:4.2);
  const actual=!p.grounded&&type==='heavy'?'slam':!p.grounded&&['light','rush','shot'].includes(type)?'air':type;const chained=p.comboWindow>0&&p.attackType==='air';p.attackType=actual;p.combo=actual==='light'?(p.comboWindow>0?(p.combo+1)%3:0):0;p.airCombo=actual==='air'?(chained?Math.min(2,(p.airCombo||0)+1):0):0;p.comboWindow=actual==='light'?.9:actual==='air'?.55:0;
  p.attackTime=['slam','heavy','upper','shieldBash'].includes(actual)?.5:actual==='grab'?.42:actual==='rush'?.4:actual==='dash'?.38:actual==='shot'?.32:.34;
  p.attackCD=actual==='slam'?.55:actual==='grab'?.65:['upper','shieldBash'].includes(actual)?.5:actual==='shot'?.45:actual==='rush'?.42:p.char==='swordsman'?.24:p.char==='brawler'?.22:p.char==='cook'?.26:.3;
  if(actual==='heavy'&&characterOf(p).heavy?.cd)p.attackCD=characterOf(p).heavy.cd;   // every U has its own recovery: ranged ones are slow to repeat, close ones are quick
  {const jb=actual==='light'?characterOf(p).jab:null;if(jb)p.attackCD=jb.cd[p.combo]??p.attackCD;}
  p.armor=p.rushTime>0&&actual==='heavy';p.hitDone=false;p.attackConnected=false;p.multiHit=0;p.multiAt=undefined;
  {const m=actual==='heavy'?characterOf(p).heavy?.multi:null;if(m)p.attackTime=m.duration;}   // a multi-hit U (the cook's spinning kick) lasts longer
  if(actual==='slam')p.vy=Math.min(p.vy,-14);
  if(actual==='upper')p.vy=5.5;
  const jabLunge=actual==='light'?characterOf(p).jab?.lunge?.[p.combo]||0:0;
  const lunge=(jabLunge||(actual==='dash'?12:actual==='rush'?9.5:actual==='shieldBash'?7:actual==='heavy'?characterOf(p).heavy?.lunge||0:0))*(p.running?1.25:1);if(lunge){p.vx=p.fx*lunge;p.vz=p.fz*lunge;}p.running=false;
  p.swing=(p.swing||0)+1;
  emit(w,['light','air','slam','dash','upper','rush'].includes(actual)?'slash':actual,{id:p.id,char:p.char,x:p.x,y:p.y+1.1,z:p.z,fx:p.fx,fz:p.fz,combo:p.combo,airCombo:p.airCombo,attackType:actual,weapon:p.weapon});
  return true;
}
function carriedObject(w,p){if(!p.carrying)return null;return p.carrying.kind==='crate'?w.crates.find(c=>c.id===p.carrying.id):w.props.find(c=>c.id===p.carrying.id);}
function throwCarried(w,p,high=false){const held=carriedObject(w,p);if(!held){p.carrying=null;return false;}let prop=held;if(p.carrying.kind==='crate'){held.hp=0;held.heldBy=null;held.respawnTick=crateReturn(w);prop={id:w.nextProp++,kind:held.kind,owner:p.id,x:p.x+p.fx*.8,y:p.y+2,z:p.z+p.fz*.8,vx:0,vy:0,vz:0,life:3,heldBy:null};w.props.push(prop);}else prop.heldBy=null;prop.owner=p.id;prop.life=3;prop.x=p.x+p.fx*.8;prop.y=p.y+2;prop.z=p.z+p.fz*.8;prop.hitIds=[];prop.vx=p.fx*(high?4.5:10);prop.vz=p.fz*(high?4.5:10);prop.vy=high?12:5;p.carrying=null;p.tossTime=.32;p.tossTwo=true;emit(w,'propThrow',{id:p.id,kind:prop.kind,x:prop.x,y:prop.y,z:prop.z,high});return true;}
function releaseGrab(w,holder,target,high=false,escaped=false){
  if(!holder||!target)return;
  holder.grabbedTarget=null;holder.grabHoldTime=0;
  target.grabbed=0;target.grabbedBy=null;target.grabEscape=0;
  target.freed=escaped;target.knocked=escaped?.2:.95;target.stun=escaped?0:.25;target.grounded=false;
  const length=Math.hypot(holder.fx,holder.fz),fx=length>.001?holder.fx/length:1,fz=length>.001?holder.fz/length:0;
  const gp=characterOf(holder).grab;
  const speed=escaped?-4:(high?4.5:10)*(gp?.speed||1);
  target.vx=fx*speed;target.vz=fz*speed;target.vy=escaped?3:high?12:7.8;target.fx=escaped?fx:-fx;target.fz=escaped?fz:-fz;   // thrown, he looks at the thrower and lands on his back; breaking free, he turns away: the hop carries his body forward, clear of the holder
  target.thrownTime=escaped?0:.65;target.flung=!escaped;   // nobody can catch him again before he has landed
  if(escaped)holder.throwing=null;
  if(!escaped){holder.throwTime=.3;holder.throwHigh=high;holder.attackTime=0;holder.attackCD=Math.max(holder.attackCD,.3);}
  if(!escaped&&gp){   // each character's grab ends differently: damage on release, and the stormcaller leaves a shock
    if(gp.throwDamage&&target.hp>0){target.hp=Math.max(0,target.hp-gp.throwDamage*(holder.attackBoost||1));emit(w,'hit',{x:target.x,y:target.y+1.2,z:target.z,damage:gp.throwDamage,id:target.id});}
    if(gp.shock)target.slowTime=Math.max(target.slowTime||0,gp.shock);
  }
  if(!escaped)w.hitStop=Math.max(w.hitStop,gp?.stop?.[high?1:0]||0);
  emit(w,escaped?'grabEscape':'throwHit',{x:target.x,y:target.y+1.1,z:target.z,id:target.id,holder:holder.id,char:holder.char,high,fx,fz});
}
// Shared cleanup for being hit, losing a life, or an invalid holder/target pair.
function dropHeld(w,p){
  if(p.grabbedTarget!==null){const target=w.fighters.find(q=>q.id===p.grabbedTarget);if(target)releaseGrab(w,p,target,false,true);else{p.grabbedTarget=null;p.grabHoldTime=0;}}
  const held=carriedObject(w,p);
  if(held){const B=stageBounds(w);held.heldBy=null;held.x=clamp(p.x,-B.x+.5,B.x-.5);held.z=clamp(p.z,-B.z+.5,B.z-.5);held.y=p.y+1;
    if(p.carrying.kind==='crate'){held.falling=true;held.dropSpeed=0;}else{held.vx=0;held.vz=0;held.vy=0;held.life=3;}
    emit(w,'dropHeld',{id:p.id,x:held.x,y:held.y,z:held.z});}
  p.carrying=null;
}
function unableToAct(w,p){return p.spicyTime>0||Boolean(p.throwing)||w.clash||w.cinema||w.card||w.ended||w.intro>0||w.roundOver>0||p.hp<=0||p.respawnTimer>0||p.knocked>0||p.stun>0||p.skillTime>0;}
// The button starts a short throw the holder is committed to: he stands still, the victim is carried along the character's own path (arena-throws.js)
// and flies at `release`. From here on he cannot break free; only a blow to one of the two (or a fall) ends it early.
function throwGrabbed(w,p,high=false){
  if(p.throwing)return true;
  const target=w.fighters.find(q=>q.id===p.grabbedTarget);if(!target)return false;
  high=Boolean(high);p.throwing={t:0,held:HOLD_TIME-p.grabHoldTime,high,...throwTimes(p.char,characterOf(p).grab,high)};
  p.vx=p.vz=0;p.running=false;p.attackTime=0;p.comboQueued=false;p.jumpBuffer=0;
  emit(w,'throwStart',{id:p.id,target:target.id,char:p.char,high,x:p.x,y:p.y+1.4,z:p.z,fx:p.fx,fz:p.fz});return true;
}
function stepThrow(p,dt){
  p.throwing.t+=dt;p.jumpBuffer=0;
  if(p.hp<=0||p.respawnTimer>0||p.knocked>0||p.stun>0||p.throwing.t>=p.throwing.T&&p.grabbedTarget===null)p.throwing=null;
}
// Where the holder has him. Walls, the back of the stage and the sides of higher decks are solid for him too.
function placeHeld(w,holder,p){
  const at=heldPlace(holder.char,p.char,holdState(holder)),stage=stageOf(w.stage),B=stageBounds(w);let x=at.x,y=holder.y+at.y;
  // A slam in front of a low deck lands on top of it: down at the floor its side would stop him.
  if(holder.throwing){const r=releaseAt(holder.char,holder.throwing.high).x;for(const k of stage.platforms)if(k.top>y&&k.top<=holder.y+1.45&&!supported(holder.x,holder.z,k,.08)&&supported(holder.x+holder.fx*r,holder.z+holder.fz*r,k,.08))y=k.top;}
  const inside=d=>stage.platforms.some(k=>y<k.top-.25&&!supported(holder.x,holder.z,k,.08)&&supported(holder.x+holder.fx*d,holder.z+holder.fz*d,k,.08));
  while(x>.05&&inside(x))x-=.2;
  x=Math.max(0,x);p.x=holder.x+holder.fx*x;p.z=holder.z+holder.fz*x;p.y=y;p.fx=-holder.fx;p.fz=-holder.fz;
  if(!stage.edge)p.x=clamp(p.x,-B.x,B.x);p.z=clamp(p.z,-B.z,stage.edge?18:B.z);
}
function struggle(w,p){if(p.grabbedBy===null)return false;const holder=w.fighters.find(f=>f.id===p.grabbedBy);if(holder?.throwing)return true;p.grabEscape=(p.grabEscape||0)+1;if(p.grabEscape>=3)releaseGrab(w,holder,p,false,true);return true;}
export function attack(w,p,input={}){
  if(w.clash){pressClash(w,p);return;}
  if(p.spicyTime||w.cinema||w.card||counter(w,p,false))return;
  if(p.grabbedBy!==null){struggle(w,p);return;}if(p.grabbedTarget!==null){throwGrabbed(w,p,false);return;}if(p.carrying){throwCarried(w,p,false);return;}if(p.comboWindow>0&&['light','dash','air'].includes(p.attackType)){p.comboQueued=true;p.comboInput={...input};return;}const moving=Math.hypot(input.x||0,input.z||0)>.5;beginAttack(w,p,p.grounded&&moving?characterOf(p).moveAttack:'light');}
export function heavy(w,p,input={}){
  if(p.spicyTime||w.clash||w.cinema||w.card||counter(w,p,true))return;
  if(p.rushTime>0&&p.attackType==='light'&&p.attackConnected&&p.attackTime>0){
    p.attackCD=0;p.comboQueued=false;
  }
  if(p.grabbedBy!==null){struggle(w,p);return;}if(p.grabbedTarget!==null){throwGrabbed(w,p,true);return;}if(p.carrying){throwCarried(w,p,true);return;}beginAttack(w,p,p.grounded&&(input.z||0)<-.5?'upper':'heavy');}   // U is the same move with or without a direction; the guardian's shield bash is move+J
export function grab(w,p,input={}){
  if(w.ended||p.hp<=0||p.respawnTimer>0)return;
  if(p.grabbedBy!==null){struggle(w,p);return;}
  if(unableToAct(w,p))return;
  if(p.grabbedTarget!==null){throwGrabbed(w,p,(input.z||0)<-.2);return;}
  if(p.carrying){throwCarried(w,p,(input.z||0)<-.2);return;}
  if(p.blocking||p.attackTime>0||p.attackCD>0)return;
  const prop=w.props.find(o=>o.heldBy===null&&distance(p,o)<1.6&&Math.abs(p.y+1-o.y)<1.5);
  if(prop){prop.heldBy=p.id;prop.vx=prop.vy=prop.vz=0;p.carrying={kind:'prop',id:prop.id};emit(w,'lift',{id:p.id,kind:prop.kind,x:p.x,y:p.y+2,z:p.z});return;}
  const c=w.crates.find(c=>c.hp>0&&!c.falling&&c.heldBy===null&&distance(p,c)<1.65&&Math.abs(p.y-c.y)<1.4);
  if(c){c.heldBy=p.id;p.carrying={kind:'crate',id:c.id};p.carryHeavy=c.kind==='anchor';emit(w,'lift',{id:p.id,kind:c.kind,x:p.x,y:p.y+2,z:p.z});return;}
  p.grabThrow=(input.z||0)<-.5?'high':'forward';beginAttack(w,p,'grab');
}
export const ASSIST_ROLES=['cookCrew','bombard','vanguard'];
function attachSticky(w,target,ownerId,timer=4.4){
  if(!target||target.hp<=0)return false;
  target.stickyBomb={timer,owner:ownerId,passCD:.45};
  emit(w,'stickyAttach',{id:target.id,owner:ownerId,timer,x:target.x,y:target.y+2.1,z:target.z});
  return true;
}
export function summonAssist(w,p,forcedRole=p?.assistRole){
  if(!p||p.hp<=0)return null;
  const B=stageBounds(w),q=nearestFoe(w,p)||p;
  const role=ASSIST_ROLES.includes(forcedRole)?forcedRole:(p.hp<=62&&rnd(w)<.55?'cookCrew':ASSIST_ROLES[Math.floor(rnd(w)*ASSIST_ROLES.length)]);
  const dx=q.x-p.x,dz=q.z-p.z,dl=Math.hypot(dx,dz)||1,fx=q===p?p.fx:dx/dl,fz=q===p?p.fz:dz/dl;
  const x=clamp(p.x-fx*1.25-fz*.85,-B.x+1.4,B.x-1.4),z=clamp(p.z-fz*1.25+fx*.85,-B.z+1.4,B.z-1.4),y=floorAt(stageOf(w.stage),x,z,p.y+.6);
  const a={id:(w.nextAssist??=0),owner:p.id,team:p.team,char:p.char,role,x,y,z,fx,fz,t:0,dur:role==='vanguard'?1.45:1.55,step:0,hits:[],phase:role==='vanguard'?'windup':'act'};
  w.nextAssist++;(w.assists??=[]).push(a);
  if(role==='cookCrew'&&p.hp<(p.maxHp||100)){p.hp=Math.min(p.maxHp||100,p.hp+10);emit(w,'heal',{id:p.id,x:p.x,y:p.y+1,z:p.z});}
  emit(w,'assistCall',{id:a.id,owner:p.id,char:p.char,role,x,y,z,fx,fz});
  return a;
}
export function bomb(w,p){
  if(unableToAct(w,p)||p.grabbedBy!==null||p.grabbedTarget!==null||p.carrying||!p.item)return;
  if(p.item==='meat'){p.hp=Math.min(p.maxHp||100,p.hp+20);emit(w,'heal',{id:p.id,x:p.x,y:p.y+1,z:p.z});p.item=null;return;}
  if(p.item==='beer'){p.attackBoost=1.55;p.attackBoostTime=8;emit(w,'power',{id:p.id,item:p.item,x:p.x,y:p.y+1,z:p.z});p.item=null;return;}
  if(p.item==='sword'){p.attackBoost=1.35;p.attackBoostTime=10;p.weapon='sword';emit(w,'ready',{id:p.id,item:p.item});p.item=null;return;}
  if(p.item==='assist'){p.item=null;p.tossTime=.28;p.tossTwo=false;summonAssist(w,p);return;}
  if(p.item==='rollball'){   // a snowball that grows as it rolls
    p.item=null;w.cannonballs.push({id:w.nextCannon++,owner:p.id,kind:'rollball',x:p.x+p.fx*1.1,y:.55,z:p.z+p.fz*1.1,vx:p.fx*7.6,vz:p.fz*7.6,vy:0,life:3.6,delay:0,size:.5,hits:[]});
    emit(w,'rollThrow',{id:p.id,x:p.x+p.fx,y:p.y+1,z:p.z+p.fz});return;
  }
  const kind=p.item;p.item=null;
  if(kind==='sticky')assistAim(w,p,9.5);
  const bottle=kind==='poison'||kind==='virus'||kind==='slow'||kind==='trap',sticky=kind==='sticky',speed=sticky?8.8:kind==='slow'?6.2:bottle?5.8:7.5,arc=sticky?5.2:kind==='slow'?5.2:bottle?4.6:6.5;
  w.bombs.push({id:w.nextBomb++,owner:p.id,kind,x:p.x+p.fx*.8,y:p.y+1.3,z:p.z+p.fz*.8,vx:p.fx*speed,vy:arc,vz:p.fz*speed,life:sticky?1.35:bottle?1.05:1.2});
  p.tossTime=.32;p.tossTwo=false;emit(w,'throw',{id:p.id,kind});
}
// Each roster member keeps the shared 3-level gauge but owns a different area shape.
function skillSpec(w,p,level){
  const kind=characterOf(p).skill,l=level-1;
  if(kind==='shieldQuake')return {radius:4.1+l*.8,damage:18+l*10,force:15+l*2,height:1.2};
  if(kind==='fistStorm')return {radius:2.4+l*.5,damage:24+l*10,force:12+l*2,height:2,ahead:1.6};
  if(kind==='barrage')return {radius:2+l*.5,damage:15+l*9,force:9+l*2,height:3,targeted:true};
  if(kind==='flameKick')return {radius:2.5+l*.5,damage:18+l*9,force:12+l*2,height:2,ahead:1.8};
  if(kind==='thunder')return {radius:2.3+l*.45,damage:11+l*7,force:8+l*2,height:4,targeted:true};
  return {radius:3.4+l*.8,damage:22+l*10,force:10+l*2,height:2.5};
}
function skillCenter(w,p,spec,far=10){
  if(spec.ahead)return {cx:p.x+p.fx*spec.ahead,cz:p.z+p.fz*spec.ahead};
  if(spec.targeted){const B=stageBounds(w),q=nearestFoe(w,p);return q&&distance(p,q)<far?{cx:q.x,cz:q.z}:{cx:clamp(p.x+p.fx*4,-B.x+.5,B.x-.5),cz:clamp(p.z+p.fz*4,-B.z+.5,B.z-.5)};}
  return {cx:p.x,cz:p.z};
}
// Level one becomes a paired finisher when both allies are ready.
// Only the human can spend a human teammate's energy.
export function duoPartner(w,p){
  if(!w.teamMode||w.ended||w.intro||w.roundOver||w.cinema||w.card||w.clash)return null;
  const ready=f=>f.hp>0&&f.energy>=2&&f.grounded&&!f.knocked&&!f.stun&&!f.spicyTime&&
    !f.skillCD&&!f.skillTime&&!f.attackTime&&!f.carrying&&!f.mantle&&!f.dodgeTime&&
    f.grabbedTarget===null&&f.grabbedBy===null;
  if(!ready(p))return null;
  return w.fighters.find(f=>f!==p&&f.team===p.team&&ready(f)&&distance(f,p)<5&&Math.abs(f.y-p.y)<1.5)||null;
}
function chargePair(w,p,mate){
  const windup=.6,cx=(p.x+mate.x)/2,cz=(p.z+mate.z)/2;
  for(const f of [p,mate]){
    f.energy-=2;f.skillTime=windup+.4;f.skillLevel=2;f.skillCD=2.5;
    f.vx=f.vz=f.jumpBuffer=f.parryWindow=f.invuln=0;
    f.running=f.blocking=f.comboQueued=false;
    emit(w,'energy',{id:f.id,energy:f.energy,max:f.energyMax});
  }
  p.skillWindup=windup;
  p.pendingSkill={kind:'duo',mate:mate.id,level:2,cx,cz,windup,radius:5.8,damage:42,force:18,height:3.5};
  emit(w,'skillCharge',{id:p.id,char:p.char,x:cx,y:p.y+.1,z:cz,...p.pendingSkill});
}
export function skill(w,p,requestedLevel=1){
  if(p.spicyTime||p.skillTime>0)return;
  const ally=requestedLevel===1?duoPartner(w,p):null;
  if(ally&&(p.id===0||ally.id!==0))return chargePair(w,p,ally);
  if(w.clash||w.cinema||w.card)return;
  const level=clamp(Math.floor(requestedLevel)||1,1,3);if(w.ended||w.intro>0||w.roundOver>0||p.hp<=0||p.knocked>0||p.stun>0||p.throwing||p.grabbedBy!==null||p.grabbedTarget!==null||p.carrying||p.skillCD>0||p.energy<level)return;
  const kind=characterOf(p).skill,spec=skillSpec(w,p,level),rush=level===3?RUSH[kind]:null;
  assistAim(w,p,rush?rush.len+2:6);
  const rushCancel=p.rushTime>0&&p.attackConnected&&p.attackType==='light'&&p.attackTime>0;
  const windup=(rush?.55:(spec.targeted?.35:.25)+level*.15)-(rushCancel?.12:0);
  p.pendingSkill={level,radius:spec.radius,damage:spec.damage,force:spec.force,height:spec.height,kind,windup,...(rush?{rush:true,radius:rush.width,height:rush.height,len:rush.len}:skillCenter(w,p,spec,level===3?11:10))};
  if(rush)aimLane(w,p);
  p.energy-=level;p.skillLevel=level;p.skillCD=(kind==='shieldQuake'?1.45:1.1)+level*.25;
  p.skillWindup=windup;p.skillTime=windup+.4;p.invuln=0;p.dodgeTime=0;p.vx=0;p.vz=0;
  p.attackTime=0;p.comboWindow=0;p.comboQueued=false;p.jumpBuffer=0;p.blocking=false;p.parryWindow=0;
  emit(w,'energy',{id:p.id,energy:p.energy,max:p.energyMax});
  emit(w,'skillCharge',{id:p.id,char:p.char,x:p.x,y:p.y+.1,z:p.z,...p.pendingSkill});
  // Level 3 stops the world for its splash card, before the wind-up: everybody sees it coming, and nothing interrupts the blow itself.
  if(level===3&&!w.autoplay)w.card={id:p.id,char:p.char,kind,foe:nearestFoe(w,p)?.char||null,t:0,T:CARD_TIME};
}
function cancelSkill(w,p){
  if(p.ult){p.ult=null;p.skillTime=0;}
  if(!p.pendingSkill)return;
  if(p.pendingSkill.kind==='duo')w.fighters[p.pendingSkill.mate].skillTime=0;
  p.pendingSkill=null;p.skillWindup=0;p.skillTime=0;
  emit(w,'skillCancel',{id:p.id,x:p.x,y:p.y+1,z:p.z});
}
// Cinematic length per special level (s). The world is frozen meanwhile; at the end every target takes a little extra and is launched.
export const CARD_TIME=.8;   // the full-screen splash card of a level-3 special
export const CINEMA_TIME=[0,.5,1.5,2.75];
export const filmTime=(kind,level)=>level===3&&(RUSH[kind]||CAST[kind])?.film||CINEMA_TIME[level];
function stepCinema(w,dt){
  const c=w.cinema,e=c.end;c.t+=dt;
  if(e?.wall&&c.wallT===undefined&&c.t>=RUSH[c.kind].wallAt*c.T){c.wallT=c.t;wallDamage(w,e.x,2);}   // the body goes through the houses while the film still runs
  if(c.t<c.T)return;
  w.cinema=null;w.hitStop=0;
  // The world clock stood still meanwhile; date the collapse back, or it would play a second time.
  if(c.wallT!==undefined)for(const wall of w.walls)if(wall.brokenAt===w.tick)wall.brokenAt-=Math.round((c.T-c.wallT)/STEP);
  const p=w.fighters.find(f=>f.id===c.id);
  for(const id of c.targets){const q=w.fighters.find(f=>f.id===id);if(!q)continue;   // the dead as well: his last flight begins where the film left him
    q.hp=Math.max(0,q.hp-c.level*3);   // the special's own knockback (set when it hit) plays out after the cinematic
    if(e&&id===c.targets[0]){q.x=e.x;q.y=e.y;q.z=e.z;q.vx=e.vx;q.vy=e.vy;q.vz=e.vz;}else q.vy=Math.max(q.vy,6);   // he goes on from where the film left him
    q.grounded=false;q.support=null;q.knocked=Math.max(q.knocked,.9);q.invuln=Math.max(q.invuln,.4);}
  if(c.level===3&&!e?.wall)breakStage(w,c,p);
  emit(w,'cinemaEnd',{id:c.id,kind:c.kind,level:c.level,x:c.tx,y:c.ty+1,z:c.tz});
}
// A level-3 ultimate that connects also breaks the stage where it landed: the port deck and the snow island's ice split open (a water hole),
// the desert floor caves in (a quicksand pit). The scar lies across the attack line, never under the attacker, and closes after 12 seconds.
export const STAGE_SCAR_TIME=12;
// Persistent scenery damage belongs to the round, debris is cosmetic.
const BLOCKS={port:[-11,-3.8,3.8,11],snow:[-10,-3,4.5,11.5],desert:[-8.5,8.5,0]};
function freshWalls(stage){return (BLOCKS[stage]||[]).map(x=>({x,hp:2,brokenAt:null}));}
function wallDamage(w,x,amount){
  if(!w.walls.length)return;
  const wall=w.walls.reduce((a,b)=>Math.abs(b.x-x)<Math.abs(a.x-x)?b:a);
  if(!wall.hp)return;
  wall.hp=Math.max(0,wall.hp-amount);
  if(!wall.hp)wall.brokenAt=w.tick;
  emit(w,wall.hp?'wallCrack':'collapse',{x:wall.x,y:2,z:EDGE.zBack});
}
function fracture(w,x,z){
  if(!w.walls.length||Math.abs(x)>EDGE.x-.5||Math.abs(z)>10)return;
  emit(w,'fracture',{x,y:w.stage==='snow'?.15:.083,z});
}
function breakStage(w,c,p){
  wallDamage(w,c.tx,2);
  const stage=stageOf(w.stage);if(!stage.edge||c.ty>.6)return;                       // real stages, ground level only
  const ax=p?p.x:c.x,az=p?p.z:c.z,alongX=Math.abs(c.tx-ax)>=Math.abs(c.tz-az);
  const sand=stage.look==='stone',hw=sand?1.7:alongX?.75:1.9,hd=sand?1.7:alongX?1.9:.75;
  let x=clamp(c.tx,-EDGE.x+2,EDGE.x-2),z=clamp(c.tz,-EDGE.zFront+2,EDGE.zFront-2);
  // keep the attacker (and anyone else still standing nearby who is not a target) on solid ground: slide the scar away along the attack line
  const dirX=alongX?Math.sign(c.tx-ax)||1:0,dirZ=alongX?0:Math.sign(c.tz-az)||1;
  for(let i=0;i<12&&Math.abs(ax-x)<hw+.6&&Math.abs(az-z)<hd+.6;i++){x+=dirX*.3;z+=dirZ*.3;}
  if(stage.platforms.some(d=>Math.abs(x-d.x)<d.w/2+hw&&Math.abs(z-d.z)<d.d/2+hd))return;   // not into a deck
  const id='scar'+w.nextCloud++;
  const zone=sand?{kind:'quicksand',x,z,r:hw,r0:hw,id,dyn:true,life:STAGE_SCAR_TIME}:{kind:'water',x,z,w:hw*2,d:hd*2,w0:hw*2,d0:hd*2,id,dyn:true,life:STAGE_SCAR_TIME};
  w.zones.unshift(zone);
  for(const cr of w.crates)if(cr.hp>0&&cr.hp<100&&!cr.falling&&cr.heldBy===null&&cr.y<1&&distance(cr,zone)<3.2)breakCrate(w,cr,2);
  for(const pc of w.pieces)if(pc.state==='standing'&&distance(pc,zone)<3.2+pc.r)hurtPiece(w,pc,60,{owner:c.id,x:ax,z:az});
  emit(w,'stageBreak',{kind:zone.kind,x,z,w:hw*2,d:hd*2,alongX,id});
}
// ---- Level-3 rushes: four of the six ultimates cross the stage first. He dashes or flies himself, or his shield or fist does (`thrown`); whoever it
// touches starts the film, so a roll, a jump or a sidestep beats it, and a miss leaves him open. p.ult is plain state: guests draw it as they receive it.
// speed, len: how fast and how far; width, height: how close the target must be to the line; hand: how high the thrown thing flies; film: seconds;
// stand: where he is when the film ends, measured from the target (negative: past him); wallAt: when in the film the target hits the houses. ----
export const RUSH={
  whirlwind:{speed:30,len:9,width:1.15,height:1.7,stand:-3,film:5},
  shieldQuake:{speed:26,len:9.5,width:1.05,height:1.6,stand:2.8,film:5,thrown:true,hand:1.35},
  fistStorm:{speed:32,len:9,width:1,height:1.6,stand:2.7,film:5.4,thrown:true,hand:1.45},
  flameKick:{speed:22,len:9,width:1.25,height:1.8,stand:2.4,film:5,lift:.9,wallAt:3.46/5}
};
// The two that strike from where they stand, at a marked spot; near, far: how close to and how far from the target the film can have the caster.
export const CAST={barrage:{film:5.6,near:4.2,far:5.8},thunder:{film:5.4,near:4.2,far:5.4}};
export const RUSH_LOCK=.15,RUSH_MISS=.7;
// He follows the nearest enemy with his eyes until just before he goes; from then on the line stands.
function aimLane(w,p){
  const s=p.pendingSkill,len=RUSH[s.kind].len,q=p.aimAssist===false?null:nearestFoe(w,p,2.8),d=q?distance(p,q):99,near=d<len+2;
  if(near&&d>.05)faceTarget(p,q);
  Object.assign(s,{len:near?clamp(d,len,len+1.2):len,dx:p.fx,dz:p.fz,dy:near&&q.grounded?q.y-p.y:0});   // whoever he turns to is within reach: no sliding to a stop with the blade in a foe it `missed`
}
// Is he on the line of this rush, or about to be?
export function onLane(p,f,s,extra=0){
  const x=p.x-f.x,z=p.z-f.z,along=x*s.dx+z*s.dz;
  return along>-1&&along<(s.len||RUSH[s.kind].len)+1&&Math.abs(x*s.dz-z*s.dx)<RUSH[s.kind].width+extra;
}
const rushHeight=u=>{const k=clamp(u.s/(u.len*.5),0,1);return u.y0+u.dy*k*k*(3-2*k);};   // up onto a deck early enough to clear its edge
export function rushHead(u){const y=rushHeight(u)+(RUSH[u.kind].hand||1);return {x:u.x0+u.dx*u.s,y,z:u.z0+u.dz*u.s};}
function launchRush(w,p){
  const s=p.pendingSkill,R=RUSH[s.kind];
  p.pendingSkill=null;p.skillWindup=0;p.fx=s.dx;p.fz=s.dz;
  p.ult={kind:s.kind,phase:'go',s:0,len:s.len,t:0,x0:p.x,y0:p.y,z0:p.z,dx:s.dx,dz:s.dz,dy:s.dy,damage:s.damage,force:s.force};
  p.skillTime=s.len/R.speed+RUSH_MISS;
  if(!R.thrown){p.vx=s.dx*R.speed;p.vz=s.dz*R.speed;}
  emit(w,'ultGo',{id:p.id,char:p.char,kind:s.kind,x:p.x,y:p.y+1,z:p.z,dx:s.dx,dz:s.dz});
}
// Free floor for the caster after the film: near the wanted distance, not in a hole, a mast or the side of a deck.
function standSpot(w,p,q,u,y,stand=RUSH[u.kind].stand){
  const r=Math.abs(stand),past=stand<0?0:Math.PI,a0=Math.atan2(u.dx,u.dz)+past,B=stageBounds(w),stage=dynStage(w);
  for(const turn of [0,.35,-.35,.7,-.7,1.1,-1.1,1.6,-1.6,2.2,-2.2,Math.PI])for(const d of [r,r*.8]){
    const x=q.x+Math.sin(a0+turn)*d,z=q.z+Math.cos(a0+turn)*d;
    if(Math.abs(x)>B.x-.5||Math.abs(z)>B.z-.5||y<.05&&['water','quicksand'].includes(zoneAt(stage,x,z)?.kind))continue;
    if(Math.abs(floorUnder(w.stage,x,z,y)-y)>.3||stage.platforms.some(k=>supported(x,z,k,.3)&&k.top>y+.4))continue;
    if(w.pieces.some(k=>k.state==='standing'&&distance(k,{x,z})<k.r+.6))continue;
    return {x,y,z};
  }
  return {x:p.x,y:p.y,z:p.z};
}
// Where the film leaves the target, and how he flies on from there.
function filmEnd(w,q,u,S,y){
  const d=Math.max(.01,distance(S,q)),ax=(q.x-S.x)/d,az=(q.z-S.z)/d;
  if(u.kind==='fistStorm'){const B=stageBounds(w);return {x:clamp(q.x+u.dx*1.8,-B.x+.6,B.x-.6),y:y+6.5,z:clamp(q.z+u.dz*1.8,-B.z+.6,B.z-.6),vx:u.dx*2,vy:0,vz:u.dz*2};}      // up in the sky, a little behind the spot he left
  if(u.kind==='shieldQuake'){const B=stageBounds(w);return {x:clamp(q.x+u.dx*1.4,-B.x+.6,B.x-.6),y:y+2.4,z:clamp(q.z+u.dz*1.4,-B.z+.6,B.z-.6),vx:u.dx*4.5,vy:-1,vz:u.dz*4.5};}   // over the crest of the geyser, on the way down
  if(u.kind==='flameKick'){
    // rather not into a house that a high deck hides from the audience (the pyramid of the desert)
    const unseen=h=>stageOf(w.stage).platforms.some(k=>k.top>1.5&&Math.abs(h.x-k.x)<k.w/2&&k.z-k.d/2>EDGE.zBack+1.5);
    const houses=[...w.walls].sort((a,b)=>unseen(a)-unseen(b)||(b.hp>0)-(a.hp>0)||Math.abs(a.x-q.x)-Math.abs(b.x-q.x))[0];
    if(houses)return {wall:true,x:houses.x,y:Math.max(0,floorUnder(w.stage,houses.x,EDGE.zBack+1,9))+1.5,z:EDGE.zBack+.9,vx:0,vy:2,vz:3};        // across the stage, into the houses
    const B=stageBounds(w);return {x:clamp(q.x+u.dx*2,-B.x+.6,B.x-.6),y:y+1.2,z:clamp(q.z+u.dz*2,-B.z+.6,B.z-.6),vx:u.dx*17,vy:6,vz:u.dz*17};
  }
  if(u.kind==='thunder')return {x:q.x,y:y+4.5,z:q.z,vx:ax*2,vy:0,vz:az*2};            // out of the storm
  if(u.kind==='barrage'){const B=stageBounds(w);return {x:clamp(q.x+ax*2,-B.x+.6,B.x-.6),y:y+4.2,z:clamp(q.z+az*2,-B.z+.6,B.z-.6),vx:ax*8.8,vy:-3,vz:az*8.8};}   // high up behind the smoke
  if(u.kind==='whirlwind'){const B=stageBounds(w);return {x:clamp(q.x+ax*1.5,-B.x+.5,B.x-.5),y:y+1.9,z:clamp(q.z+az*1.5,-B.z+.5,B.z-.5),vx:ax*9,vy:5,vz:az*9};}   // thrown back by the burst, already in the air
  const [v,vy]=[5,9];
  return {x:q.x,y:y+.2,z:q.z,vx:ax*v,vy,vz:az*v};
}
function rushContact(w,p,q,y){
  const u=p.ult,{kind,damage,force}=u,landed=[];
  for(const f of [q,...w.fighters.filter(f=>f!==q&&f!==p&&f.hp>0&&distance(f,q)<2.3&&Math.abs(f.y-q.y)<1.8)])
    if(hit(w,{owner:p.id,x:f.x-u.dx,z:f.z-u.dz,fx:u.dx,fz:u.dz},f,damage,force,{guardBreak:true,kind}))landed.push(f);
    else if(f===q)return false;                                                         // rolled through it: the rush goes on
  p.ult=null;p.skillTime=.4;p.invuln=.3;p.vx=p.vz=p.vy=0;
  w.hitStop=Math.max(w.hitStop,.12);
  emit(w,'skill',{id:p.id,char:p.char,x:q.x,y:q.y+.7,z:q.z,casterX:p.x,casterZ:p.z,level:3,radius:2.3,kind,rush:true});
  if(!w.autoplay){
    const under=floorUnder(w.stage,q.x,q.z,q.y),ty=under<0?Math.max(0,q.y):under,S=standSpot(w,p,q,u,ty);
    w.cinema={id:p.id,char:p.char,kind,level:3,targets:landed.map(f=>f.id),t:0,T:filmTime(kind,3),x:S.x,z:S.z,tx:q.x,ty,tz:q.z,ox:u.x0,oy:u.y0,oz:u.z0,hx:p.x,hy:p.y,hz:p.z,dx:u.dx,dz:u.dz,end:filmEnd(w,q,u,S,ty)};
    Object.assign(p,{x:S.x,y:S.y,z:S.z,grounded:true,support:S.y>.05?p.support:'ground'});faceTarget(p,q);
    emit(w,'cinemaStart',{id:p.id,char:p.char,kind,level:3,x:q.x,y:q.y+1,z:q.z});
  }
  return true;
}
function stepRush(w,p,dt){
  const u=p.ult,R=RUSH[u.kind];u.t+=dt;
  if(u.phase==='miss'){if((u.m-=dt)<=0||p.skillTime<=0){p.ult=null;p.skillTime=0;}return;}
  p.invuln=Math.max(p.invuln,dt*3);                                                      // nothing small stops him on the way
  u.s=Math.min(u.len,u.s+R.speed*dt);
  const y=rushHeight(u);
  if(!R.thrown){
    p.vx=u.dx*R.speed;p.vz=u.dz*R.speed;p.vy=0;p.sprung=false;
    p.y=Math.max(y+(R.lift||0)*Math.sin(Math.PI*Math.min(1,u.s/u.len*1.15+.08)),floorUnder(w.stage,p.x,p.z,p.y),.06);p.grounded=false;p.support=null;   // just off the floor: he crosses holes and quicksand
  }
  const at=R.thrown?rushHead(u):p,along=f=>(f.x-u.x0)*u.dx+(f.z-u.z0)*u.dz,here=R.thrown?u.s:along(p);
  for(const c of w.crates)if(c.hp>0&&c.heldBy===null&&!c.falling&&distance(at,c)<1.3&&Math.abs(y-c.y)<1.9)breakCrate(w,c,2);
  for(const k of w.pieces)if(k.state==='standing'&&distance(at,k)<k.r+1.1&&y<k.h)hurtPiece(w,k,60,{owner:p.id,x:u.x0,z:u.z0});
  const near=w.fighters.filter(f=>f!==p&&f.team!==p.team&&f.hp>0&&f.respawnTimer<=0&&Math.abs(here-along(f))<1.2&&Math.abs((f.x-u.x0)*u.dz-(f.z-u.z0)*u.dx)<R.width&&Math.abs(f.y-y)<R.height).sort((a,b)=>along(a)-along(b));
  for(const q of near)if(rushContact(w,p,q,y))return;
  if(u.s>=u.len){
    u.phase='miss';u.m=RUSH_MISS;p.skillTime=RUSH_MISS;p.vx*=.12;p.vz*=.12;
    emit(w,'ultMiss',{id:p.id,char:p.char,kind:u.kind,x:at.x,y:p.y+.2,z:at.z});
  }
}
function releaseSkill(w,p){
  if(p.pendingSkill.rush)return launchRush(w,p);
  const {level,radius,damage,force,kind,height,mate}=p.pendingSkill,self=kind==='whirlwind'||kind==='shieldQuake';
  const center=self?{x:p.x,z:p.z}:{x:p.pendingSkill.cx,z:p.pendingSkill.cz},from=self?p:{...center,owner:p.id,fx:p.fx,fz:p.fz};
  p.pendingSkill=null;p.skillWindup=0;p.skillTime=.4;p.invuln=.18;
  if(!w.bonus)w.hitStop=Math.max(w.hitStop,.05+level*.04);   // a beat of freeze on release, longer for the higher levels
  emit(w,'skill',{id:p.id,char:p.char,x:center.x,y:p.y+.7,z:center.z,casterX:p.x,casterZ:p.z,level,radius,kind,mate});
  const landed=[];
  for(const q of w.fighters)if(q!==p&&distance(center,q)<radius&&Math.abs(p.y-q.y)<height){const blocked=q.blocking;const ok=hit(w,from,q,damage,force,{guardBreak:level===3,kind});if(ok&&(!blocked||level===3))landed.push(q);if(ok&&kind==='thunder'&&(!blocked||level===3)){q.slowTime=Math.max(q.slowTime,2.2);emit(w,'slow',{id:q.id,x:q.x,y:q.y+1,z:q.z});}}
  // A special that connects plays its own short cinematic (see stepCinema / arena.js runCinema). CPU-only simulations skip it.
  if(landed.length&&!w.autoplay){
    const T=filmTime(kind,level),t0=landed[0];
    w.cinema={id:p.id,char:p.char,kind,level,mate,targets:landed.map(q=>q.id),t:0,T,x:p.x,z:p.z,tx:t0.x,ty:t0.y,tz:t0.z};
    if(level===3&&CAST[kind]){   // the same bookkeeping as for a rush: solid ground under both, a line between them, and a place where the target comes down
      const c=w.cinema,d=distance(p,t0),u={kind,dx:d>.05?(t0.x-p.x)/d:p.fx,dz:d>.05?(t0.z-p.z)/d:p.fz},under=floorUnder(w.stage,t0.x,t0.z,t0.y),ty=under<0?Math.max(0,t0.y):under,{near,far}=CAST[kind];
      Object.assign(c,{ty,ox:p.x,oy:p.y,oz:p.z,hx:p.x,hy:p.y,hz:p.z,dx:u.dx,dz:u.dz});
      if(d<near||d>far){const S=standSpot(w,p,t0,u,ty,clamp(d,near,far));Object.assign(p,{x:S.x,y:S.y,z:S.z});c.x=S.x;c.z=S.z;}
      p.vx=p.vz=0;faceTarget(p,t0);c.end=filmEnd(w,t0,u,p,ty);
    }
    emit(w,'cinemaStart',{id:p.id,char:p.char,kind,level,x:t0.x,y:t0.y+1,z:t0.z});
  }
  for(const c of w.crates)if(c.hp>0&&distance(center,c)<radius&&Math.abs(p.y-c.y)<2.5)breakCrate(w,c,2);
  for(const pc of w.pieces)if(pc.state==='standing'&&distance(center,pc)<radius+pc.r&&p.y<pc.h)hurtPiece(w,pc,damage*1.3,{owner:p.id,x:center.x,z:center.z});
}
export function sprint(p){if(p.spicyTime||p.hp<=0||!p.grounded||p.knocked>0||p.stun>0||p.blocking||p.carrying||p.throwing||p.grabbedTarget!==null||p.grabbedBy!==null||p.skillTime>0)return;p.running=true;}
export function dodge(p){if(p.spicyTime||p.dodgeCD>0||p.knocked>0||p.stun>0||p.hp<=0||p.throwing||p.grabbedBy!==null||p.grabbedTarget!==null||p.carrying||p.skillTime>0||p.poisonTime>0||p.virusTime>0||p.slowTime>0)return;const burst=p.terrain==='quicksand'?7:12;p.dodgeCD=1.2;p.dodgeTime=.18;p.invuln=.24;p.vx=p.fx*burst;p.vz=p.fz*burst;}
const LOOT={barrel:['bomb','bomb','sticky','poison','virus','slow'],crate:['meat','meat','beer','bomb','sticky'],chest:['sword','assist','beer','meat','assist']};
// Loot lands on whatever floor is under the break: a deck top if the container was up there.
function floorAt(stage,x,z,y){let top=0;for(const d of stage.platforms)if(supported(x,z,d,-.1)&&d.top<=y+.5&&d.top>top)top=d.top;return top;}
// Powder keg: no loot, it just goes off. Neighbouring crates and kegs are caught in the blast, so they chain.
function kegBlast(w,x,y,z){
  const src={owner:-1,x,y,z,kind:'bomb'};emit(w,'explosion',{x,y:y+.4,z,kind:'keg'});
  for(const p of w.fighters)if(p.hp>0&&distance(p,src)<3&&Math.abs(p.y+1-y)<2.8)hit(w,src,p,18,10,{kind:'bomb'});
  for(const c of w.crates)if(c.hp>0&&!c.falling&&c.heldBy===null&&distance(c,src)<3.2)breakCrate(w,c,2);
  for(const pc of w.pieces)if(pc.state==='standing'&&distance(pc,src)<3+pc.r)hurtPiece(w,pc,40,{owner:-1,x,z});
}
const STAGE_ITEM={desert:'trap',snow:'rollball'};   // each of these stages' barrels and chests also drop their own item
function crateReturn(w){
  const delay=w.bonus?1.1:w.tourLeg===1?3+rnd(w)*1.5:9.5+rnd(w)*3.5;
  return w.tick+Math.round(delay/STEP);
}
function dropLoot(w,kind,x,z,fromY=0){
  if(w.bonus){
    const gold=kind==='chest'?3e6:1e6;
    w.record.broken++;w.record.treasure+=gold;
    emit(w,'break',{kind,x,y:.8,z,gold});
    return null;
  }
  if(kind==='anchor')return null;
  if(kind==='keg'){kegBlast(w,x,fromY,z);return null;}
  const extra=w.tourLeg===1?{crate:['sticky'],barrel:['sticky'],chest:['assist','assist']}[kind]:null;
  const pool=stageOf(w.stage).edge&&kind==='crate'?[...LOOT.crate,'spicyMeat','springBoots']:LOOT[kind]||LOOT.crate;
  const base=extra?[...pool,...extra]:pool;
  const own=(kind==='barrel'||kind==='chest')?STAGE_ITEM[w.stage]:null,types=own?[...base,own,own]:base,item=types[Math.floor(rnd(w)*types.length)],y=floorAt(stageOf(w.stage),x,z,fromY);emit(w,'break',{x,y:y+.7,z,item,kind});w.pickups.push({type:item,x,y,z,life:24});return item;}
function breakCrate(w,c,n,opener){if(c.hp<=0||c.falling||c.heldBy!==null)return;c.hp=Math.max(0,c.hp-n);if(c.hp<=0){if(c.kind==='mimicChest')springPunch(w,c,opener);else dropLoot(w,c.kind,c.x,c.z,c.y);c.respawnTick=crateReturn(w);}}
function updateCrates(w,dt){
  const B=stageBounds(w);
  if(w.crates.some(c=>c.supply&&c.hp<=0&&c.heldBy===null))w.crates=w.crates.filter(c=>!(c.supply&&c.hp<=0&&c.heldBy===null));
  for(const c of w.crates){
    if(c.heldBy!==null){
      const p=w.fighters[c.heldBy];
      if(p){c.x=p.x+p.fx*.3;c.z=p.z+p.fz*.3;c.y=p.y+2.15;}
      continue;
    }
    if(c.hp<=0&&!c.falling&&c.respawnTick&&w.tick>=c.respawnTick){
      const open=w.bonus?treasureSpots.filter(([x,z])=>!w.crates.some(o=>o.hp>0&&distance(o,{x,z})<2)):CRATE_SPAWNS.filter(([x,z])=>Math.abs(x)<B.x-1&&Math.abs(z)<B.z-1&&!stageOf(w.stage).platforms.some(d=>supported(x,z,d,.6)));
      const [x,z]=c.home?[c.home.x,c.home.z]:(open[Math.floor(rnd(w)*open.length)]||[0,5]);
      c.x=x;c.z=z;c.y=(c.floor??.48)+8.5;
      if(w.bonus)c.kind=rnd(w)<.25?'chest':'barrel';
      else if(!c.home)c.kind=stageOf(w.stage).edge&&rnd(w)<.10?'mimicChest':['barrel','crate','chest'][Math.floor(rnd(w)*3)];
      c.hp=1;c.falling=true;c.dropSpeed=0;emit(w,'crateDrop',{id:c.id,x,z,kind:c.kind});
    }
    if(c.falling){
      c.dropSpeed=(c.dropSpeed||0)+24*dt;c.y-=c.dropSpeed*dt;
      if(c.y<=(c.floor??.48)){c.y=c.floor??.48;c.falling=false;emit(w,'crateLand',{id:c.id,x:c.x,y:c.y,z:c.z,kind:c.kind});}
    }
  }
}
// CPU decisions fire on their own jittered timers (from a seeded stream) rather than a shared global beat,
// so no seat gets to act first in every exchange.
function rnd(w){w.rngState=(Math.imul(w.rngState||12345,1664525)+1013904223)>>>0;return w.rngState/4294967296;}
function due(w,p,period,pace=1){
  p.aiClock??={};const k=period;
  if(p.aiClock[k]===undefined)p.aiClock[k]=w.tick+Math.floor(rnd(w)*period);
  if(w.tick<p.aiClock[k])return false;
  p.aiClock[k]=w.tick+Math.round(period*pace*(.6+rnd(w)*.8));return true;
}
// ---- CPU vertical navigation: reach a deck by ladder or by (double) jumping at its edge ----
function deckUnder(stage,x,z,y){let best=null;for(const d of stage.platforms)if(supported(x,z,d,-.1)&&d.top<=y+.5&&(!best||d.top>best.top))best=d;return best;}
function edgeOf(d,x,z){return {x:clamp(x,d.x-d.w/2,d.x+d.w/2),z:clamp(z,d.z-d.d/2,d.z+d.d/2)};}
const onLadder=p=>p.climbing||String(p.support).startsWith('ladder');
// A deck too tall to jump onto directly is reached through a lower stepping deck (ground -> ziggurat tier -> top tier).
const STEP_UP=2.9;
function routeDeck(stage,p,D){
  if(D.top-p.y<=STEP_UP)return D;
  let best=D,bs=Infinity;
  for(const E of stage.platforms){
    if(E===D||E.top<=p.y+.4||E.top-p.y>STEP_UP||D.top-E.top>STEP_UP)continue;
    const e=edgeOf(E,p.x,p.z),sc=Math.hypot(e.x-p.x,e.z-p.z)+Math.hypot(E.x-D.x,E.z-D.z)*.5;
    if(sc<bs){bs=sc;best=E;}
  }
  return best;
}
// Returns a movement input toward deck D (and presses jump when a jump is the way up), or null when already there.
function climbTo(w,p,goal){
  const stage=stageOf(w.stage);stage._ladders??=laddersOf(stage);
  const D=routeDeck(stage,p,goal);
  if(p.y>=goal.top-.25&&supported(p.x,p.z,goal,.1))return null;
  const ladders=stage._ladders.filter(l=>l.deck===D.id);
  // Already on a ladder: finish a climb that began at its foot when it leads toward the goal; a CPU that stepped onto it from the deck rides it back down.
  if(!onLadder(p))p.aiLadderFrom=undefined;
  else{
    p.aiLadderFrom??=p.y;
    const l=stage._ladders.filter(l=>Math.hypot(l.x-p.x,l.z-p.z)<2).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
    if(l){const fromFoot=p.aiLadderFrom<l.top*.5,up=l.deck===D.id||l.deck===goal.id||(fromFoot&&D.top>l.top-.3);return up?{x:l.dx,z:l.dz}:{x:-l.dx,z:-l.dz};}
  }
  // Ladders for high decks (half the CPUs' choice, so they do not all take the same route); otherwise jump at the nearest edge.
  if(ladders.length&&D.top-p.y>2.4&&p.grounded&&p.id%2===0){
    const l=ladders.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0],dx=l.x-p.x,dz=l.z-p.z,d=Math.hypot(dx,dz);
    if(d>.5)return {x:dx/d,z:dz/d};return {x:l.dx,z:l.dz};
  }
  const e=edgeOf(D,p.x,p.z),dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz),rise=D.top-p.y;
  if(rise>.3){
    if(p.grounded&&d<1.5)jump(p);
    else if(!p.grounded&&p.vy<3&&p.jumps<2&&p.y<D.top-.2&&d<2.2)jump(p);
  }
  // Over the edge, aim at the deck's middle so the landing is on it.
  const cx=D.x-p.x,cz=D.z-p.z,cd=Math.hypot(cx,cz)||1;
  if(d<1.8)return {x:cx/cd,z:cz/cd};
  return {x:dx/(d||1),z:dz/(d||1)};
}
// The deck a CPU should run to when a wave is coming: the nearest one it can get onto.
function refuge(w,p){const stage=stageOf(w.stage);let best=null,bd=Infinity;for(const d of stage.platforms){if(d.top<1||d.top>4)continue;const e=edgeOf(d,p.x,p.z),dd=Math.hypot(e.x-p.x,e.z-p.z);if(dd<bd){bd=dd;best=d;}}return bd<11?best:null;}
// A kiter's U is a fast ranged shot (gunner, storm caller): the CPU keeps its distance and fires it, instead of walking into melee.
const isKiter=p=>{const h=characterOf(p).heavy;return Boolean(h?.melee===false&&h.projectile&&h.projectile.speed>=12&&!h.projectile.boomerang);};
// ---- CPU difficulty. The levels differ in behaviour only: damage, health and speed are the same for everyone. ----
// shots: how many more of every five shots it blocks; guard: raise the guard against a swing; keep: hold it for the next one; parry: time it exactly; evade: roll out of a guard breaker, grab or special;
// punish: strike back in the gap after a block; scramble: share of those odds left right after being hurt (so combos stay possible); mash: seconds between presses in a hold, and will: whether it struggles at all;
// tech: landing roll; hop: emergency hop at the edge; read: extra guard for every repeat of the same move; pace: time between attacks; rest: length of its retreats.
export const CPU_LEVELS=[
  {name:'简单',shots:-1,guard:.10,keep:.35,parry:0,evade:.05,ult:.3,scramble:0,punish:0,will:.35,mash:.55,tech:.10,hop:.35,read:0,pace:1.5,rest:1.25,string:0,react:[9,18]},
  {name:'普通',shots:0,guard:.45,keep:.70,parry:.06,evade:.30,ult:.55,scramble:.45,punish:.3,will:.75,mash:.34,tech:.40,hop:.7,read:.08,pace:1,rest:1,string:0,react:[6,14]},
  {name:'困难',shots:0,guard:.74,keep:.92,parry:.13,evade:.55,ult:.6,scramble:.95,punish:.55,will:1,mash:.2,tech:.75,hop:.95,read:.09,pace:.75,rest:.6,string:.45,react:[3,9]}
];
const cpuLevel=(w,p)=>CPU_LEVELS[p.cpuLevel??w.cpuLevel]||CPU_LEVELS[1];
const isCpu=(w,p)=>!w.online&&!w.training&&(p.id!==0||w.autoplay);
const ticks=s=>Math.round(s/STEP);
// How far a swing can still connect, including the attacker's own lunge.
function swingReach(f){
  const hv=f.attackType==='heavy'?characterOf(f).heavy:null;
  if(hv)return hv.melee===false?0:(hv.reach||2.85)+.5;
  if(f.tech)return 3.9;
  return ({light:f.weapon==='sword'?3.3:2.5,dash:4.2,rush:3.8,grab:2.2,upper:2.9,shieldBash:3.6,slam:3.2,air:3})[f.attackType]??2.8;
}
// From how far its movement attack still arrives: a lunge from further away only stops the chaser on the spot.
const lungeReach=p=>({dash:3.9,rush:3.5,shieldBash:3.3})[characterOf(p).moveAttack]??3.3;
const breaksGuard=f=>['heavy','slam','shieldBash','grab'].includes(f.attackType)||f.attackType==='light'&&characterOf(f).jab?.breakGuard===f.combo;
// A roll covers about 2.6 units: it must stay inside the arena and clear of open water and quicksand.
function clearRoll(w,p,x,z){
  const B=stageBounds(w),stage=dynStage(w);
  if(Math.abs(p.x+x*2.6)>B.x-.4||Math.abs(p.z+z*2.6)>B.z-.4)return false;
  return [.7,1.4,2.1,2.8].every(k=>!['water','quicksand'].includes(zoneAt(stage,p.x+x*k,p.z+z*k)?.kind));
}
// Past the threat to either side, else straight back, else through it. Null when every way is worse than staying.
function rollAway(w,p,from,backFirst=false){
  const d=distance(p,from)||1,ax=(p.x-from.x)/d||0,az=(p.z-from.z)/d||0,side=rnd(w)<.5?1:-1,back=[ax,az],sides=[[-az*side,ax*side],[az*side,-ax*side]];
  return [...(backFirst?[back,...sides]:[...sides,back]),[-ax,-az]].find(([x,z])=>(x||z)&&clearRoll(w,p,x,z))||null;
}
function cpuDodge(w,p,from){
  const way=p.dodgeCD>0?null:rollAway(w,p,from);if(!way)return false;
  const before=[p.fx,p.fz];[p.fx,p.fz]=way;dodge(p);
  if(p.dodgeTime>0)return true;
  [p.fx,p.fz]=before;return false;
}
// One decision per swing, taken when it starts and carried out a few ticks later: a guess like a person's, not a reaction to the exact contact frame.
function defend(w,p){
  const L=cpuLevel(w,p),c=p.cpu??={seen:{}};
  if(c.plan?.act==='guard'&&p.hurtKind==='guard'&&p.hurtTime>.1){   // it just blocked: stay behind the guard for the next blow of the string
    const plan=c.plan;
    if(p.hurtTime>.15){if(!plan.fresh)plan.blocks=(plan.blocks||0)+1;plan.fresh=true;plan.end=w.tick+26;}
    if(p.stun>0)return {x:0,z:0,guard:true};
    if(plan.fresh){   // the gap after a block: strike into it, or wait for the next blow. The longer the string, the less patience.
      plan.fresh=false;
      if(rnd(w)<Math.min(.9,L.punish+L.punish*.35*(plan.blocks-1))){c.strike=w.tick+12;c.plan=null;return {x:0,z:0};}
    }
  }
  if(c.strike){
    const f=nearestFoe(w,p,1.4),late=w.tick>c.strike;
    if(late||p.stun>0||p.knocked>0)c.strike=0;
    else if(!p.blocking&&p.attackCD<=0&&p.attackTime<=0&&f&&distance(p,f)<2.4){
      c.strike=0;faceTarget(p,f);
      if(rnd(w)<L.string)battleInput(w,p,'KeyJ');else attack(w,p);
      return {x:0,z:0};
    }
  }
  if(p.attackTime>0||p.carrying||p.grabbedTarget!==null||p.stickyBomb||p.y>.6&&!p.grounded||p.dodgeTime>0||p.stun>0){c.plan=null;return null;}
  for(const f of w.fighters){
    if(f.team===p.team||f.hp<=0)continue;
    const spec=f.pendingSkill;
    if(!spec)c.seen['s'+f.id]=undefined;
    else if(c.seen['s'+f.id]===undefined)c.seen['s'+f.id]=rnd(w)<L.evade;
    else if(c.seen['s'+f.id]&&f.skillWindup<.13&&(spec.rush?onLane(p,f,spec,.5):distance(p,{x:spec.cx??f.x,z:spec.cz??f.z})<spec.radius+.3)){
      c.seen['s'+f.id]=false;
      if(cpuDodge(w,p,{x:spec.cx??f.x,z:spec.cz??f.z}))return {x:0,z:0};
    }
    if(!(f.attackTime>0)||f.hitDone||c.seen[f.id]===f.swing)continue;
    const d=distance(p,f);
    if(d>swingReach(f)||Math.abs(p.y-f.y)>1.6||d>.8&&((p.x-f.x)*f.fx+(p.z-f.z)*f.fz)/d<.2)continue;
    c.seen[f.id]=f.swing;
    // Repeating one move teaches the CPU to expect it.
    c.repeat=c.last===f.attackType&&w.tick-c.lastTick<ticks(4)?Math.min(5,(c.repeat||0)+1):0;c.last=f.attackType;c.lastTick=w.tick;
    const odds=(p.hurtTime>0&&p.hurtKind!=='guard'?L.scramble:1)*(w.brawl?.8:1),holding=c.plan?.act==='guard',strong=breaksGuard(f);
    const at=w.tick+Math.round(L.react[0]+rnd(w)*(L.react[1]-L.react[0])),end=w.tick+ticks(Math.max(0,f.attackTime-contactThreshold(f)))+16;
    if(strong){
      if(rnd(w)<Math.min(.8,L.evade+L.read*c.repeat)*odds)c.plan={act:'dodge',foe:f.id,at,end};
      else if(!holding&&rnd(w)<L.guard*.4*odds)c.plan={act:'guard',foe:f.id,at,end};   // the wrong guess: a guard breaker goes through
    }else{
      const chance=Math.min(.85,holding?L.keep:L.guard+L.read*c.repeat)*odds;
      if(rnd(w)<chance)c.plan={act:'guard',foe:f.id,at:holding?w.tick:at,end:end+8,parry:!holding&&rnd(w)<L.parry};
      else if(holding)c.plan=null;
    }
  }
  const plan=c.plan;if(!plan)return null;
  if(w.tick>plan.end){
    c.plan=null;
    if(plan.blocks&&rnd(w)<L.punish)c.strike=w.tick+12;
    return null;
  }
  if(w.tick<plan.at)return null;
  const f=w.fighters[plan.foe];
  if(plan.act==='dodge'){c.plan=null;return cpuDodge(w,p,f)?{x:0,z:0}:null;}
  if(!plan.parry)p.guardPrev=true;   // an ordinary block: no parry window
  faceTarget(p,f);
  return {x:0,z:0,guard:true};
}
// Held: press attack to break free, as a player does. A quick throw still beats every level.
function cpuStruggle(w,p){
  const L=cpuLevel(w,p),c=p.cpu??={seen:{}};c.plan=null;
  c.hold??={will:rnd(w)<L.will,next:w.tick+ticks(L.mash*(.8+rnd(w)*.6))};
  if(c.hold.will&&w.tick>=c.hold.next){c.hold.next=w.tick+ticks(L.mash*(.7+rnd(w)*.6));struggle(w,p);}
}
// Knocked down: hop back at the edge, or roll as the ground arrives.
function cpuTumble(w,p){
  const L=cpuLevel(w,p),c=p.cpu??={seen:{}};c.plan=null;
  c.fall??={tech:rnd(w)<L.tech,hop:rnd(w)<L.hop};
  if(p.grounded||p.hp<=0)return;
  if(Math.abs(p.x)>EDGE.x||p.z>EDGE.zFront){if(c.fall.hop&&p.vy<0&&p.y<-.3)jump(p);return;}
  if(!c.fall.tech||p.vy>=0||p.recoveryBuffer>0||p.spiked)return;
  const gap=p.y-floorAt(stageOf(w.stage),p.x,p.z,p.y);
  if(gap>-p.vy*.12)return;
  const way=rollAway(w,p,nearestFoe(w,p)||{x:0,z:0},true);
  if(way)jump(p,{x:way[0],z:way[1]});
}
function ai(w,p,q){
  if(p.cpu)p.cpu.hold=p.cpu.fall=null;   // on its feet again: the next hold or fall is a new decision
  // The first opponent telegraphs an opening and leaves a regular recovery window.
  if(w.tourLeg===0&&p.id===1&&w.tick%330<105&&!p.spicyTime)return {x:0,z:0};
  if(w.training)return {x:0,z:0};
  if(p.spicyTime>0)return {x:q.x-p.x,z:q.z-p.z};
  if(p.skillTime>0)return {x:0,z:0};
  if(p.counterWindow>0&&p.counterWindow<.27&&counter(w,p,false))return {x:0,z:0};
  const L=cpuLevel(w,p),block=defend(w,p);if(block)return block;
  if(p.dodgeTime>0)return {x:0,z:0};   // a roll is committed, for a CPU as for a player
  const B=stageBounds(w);
  const d=distance(p,q);faceTarget(p,q);
  const isRanged=isKiter(p),foeKiter=isKiter(q),hv=characterOf(p).heavy||{},jReach=2.1;   // kiters (gunner, storm caller) fight with their ranged U; everyone else works the range between J and U
  const thrower=Boolean(hv.projectile&&!hv.projectile.boomerang);   // a shield that turns back after a few steps is no reason to retreat to shooting distance
  // PS2 Grand Battle rhythm: engage -> reset to midrange / scramble for crates & items -> re-engage, instead of gluing chest-to-chest forever.
  // Against a ranged kiter who is already running away, melee fighters stay on them once they close the gap rather than backing into bullet range.
  if(q.knocked>0&&!p.sawKnock){p.sawKnock=true;if(!foeKiter&&d<5.5)p.breatherUntil=w.tick+Math.round((1.5+rnd(w)*1.1)*L.rest/STEP);}else if(q.knocked<=0)p.sawKnock=false;
  // Being pinned against a wall while retreating must not queue another retreat.
  if((p.breatherUntil||0)>w.tick)p.closeTicks=0;
  else if(!foeKiter&&d<3.1&&Math.abs(p.y-q.y)<1.4&&q.hp>0){p.closeTicks=(p.closeTicks||0)+1;if(p.closeTicks>=210){p.closeTicks=0;p.breatherUntil=w.tick+Math.round(((thrower?1.5:1.0)+rnd(w)*(thrower?1.0:.5))*L.rest/STEP);}}
  else p.closeTicks=Math.max(0,(p.closeTicks||0)-2);
  if(!foeKiter&&p.combo===2&&p.attackConnected&&p.attackTime>0&&p.attackTime<.07&&!p.comboBacked){p.comboBacked=true;if(rnd(w)<(thrower?.65:.45))p.breatherUntil=Math.max(p.breatherUntil||0,w.tick+Math.round(((thrower?1.1:.8)+rnd(w)*.6)*L.rest/STEP));}
  else if(p.attackTime<=0)p.comboBacked=false;
  const breather=p.y<.5&&(p.breatherUntil||0)>w.tick&&!q.pendingSkill;
  const hazards=[...w.clouds.filter(c=>c.life>0&&Math.abs(p.y+1-c.y)<2.8),
    ...w.bombs.filter(b=>(b.kind==='bomb'||b.kind==='mortar'||b.kind==='sticky')&&b.life<.65&&Math.abs(p.y+1-b.y)<2.8).map(b=>({...b,radius:b.planted?1.7:3})),
    ...(w.assists||[]).filter(a=>a.role==='vanguard'&&a.team!==p.team&&Math.abs(p.y-a.y)<1.5).map(a=>({x:a.x+a.fx*1.4,z:a.z+a.fz*1.4,radius:2})),
    ...w.cannonballs.filter(c=>c.kind==='rock').map(c=>({x:c.x,z:c.z,radius:1.8})),
    ...(w.zones||[]).filter(z=>z.kind==='water').map(z=>({x:z.x,z:z.z,radius:Math.max(z.w||0,z.d||0)/2*.8+.4,y:0,life:1})),
    ...(stageOf(w.stage).vents||[]).filter(v=>ventState(v,w.tick).phase!=='idle'&&p.y<1.4).map(v=>({x:v.x,z:v.z,radius:v.r})),
    ...w.pieces.filter(pc=>pc.state==='falling').flatMap(pc=>pc.fall==='burst'?[{x:pc.x,z:pc.z,radius:pc.length}]:[.25,.55,.85].map(k=>({x:pc.x+pc.dir.x*pc.length*k,z:pc.z+pc.dir.z*pc.length*k,radius:1.9})))];
  const danger=hazards.some(h=>distance(p,h)<h.radius+.6);
  if(!danger)p.aiDangerSince=null;
  else{
    p.running=false;
    p.aiDangerSince??=w.tick;
    if(w.tick-p.aiDangerSince>=22){
      // Evaluate reachable directions, so an escape near the rail does not push into it.
      let best=null;
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4,x=Math.cos(angle),z=Math.sin(angle);
        const target={x:clamp(p.x+x*2,-B.x+.2,B.x-.2),z:clamp(p.z+z*2,-B.z+.2,B.z-.2)};
        const score=Math.min(...hazards.map(h=>distance(target,h)-h.radius))-.01*distance(target,q);
        if(!best||score>best.score)best={x,z,score};
      }
      return {x:best.x,z:best.z};
    }
  }
  // Wade out of quicksand unless the opponent is already in reach.
  const sand=p.terrain==='quicksand'?zoneAt(dynStage(w),p.x,p.z):null;
  if(sand&&(d>2.4||p.sinkTime>.8)){if(p.sinkTime>1.1&&p.grounded&&due(w,p,30))jump(p);const dx=p.x-sand.x,dz=p.z-sand.z,l=Math.hypot(dx,dz)||1;return {x:dx/l,z:dz/l};}
  const stageDef=stageOf(w.stage);
  // Stage knowledge a human would use. Hot spring: retreat there to heal when hurt and nobody is on top of us.
  const spa=stageDef.zones.find(z=>z.kind==='hotspring');
  if(spa&&p.y<.5&&p.grounded&&p.attackTime<=0&&!p.blocking){
    const inSpa=p.terrain==='hotspring',dx=spa.x-p.x,dz=spa.z-p.z,sd=Math.hypot(dx,dz)||1;
    const beatingHim=q.hp<30&&q.hp<p.hp;
    if(p.hp<(inSpa?82:42)&&d>(inSpa?1.8:2.6)&&!beatingHim&&!(q.pendingSkill)){
      if(sd>spa.r*.45)return {x:dx/sd,z:dz/sd,running:p.hp<30&&sd>5};
      return {x:0,z:0};
    }
  }
  // Flame vents: keep clear while they glow, and do not chase a rival into one.
  const vents=(stageDef.vents||[]).filter(v=>ventState(v,w.tick).phase!=='idle');
  for(const v of vents){
    const dv=Math.hypot(p.x-v.x,p.z-v.z);
    if(p.y<1.4&&dv<v.r+.35){const l=dv||1;return {x:(p.x-v.x)/l||1,z:(p.z-v.z)/l};}
    if(q.y<1.4&&Math.hypot(q.x-v.x,q.z-v.z)<v.r+.4&&d>2.4&&d<7)return {x:0,z:0};
  }
  // Powder kegs: shoot or bomb one when the rival stands next to it and we are clear of the blast; never melee beside one.
  const kegs=w.crates.filter(k=>k.kind==='keg'&&k.hp>0&&!k.falling&&k.heldBy===null&&k.y<1);
  for(const k of kegs){
    const ownD=distance(p,k),foeD=distance(q,k);
    if(foeD<2.8&&ownD>3.5&&ownD<10&&Math.abs(p.y-k.y)<1.4&&Math.abs(q.y-k.y)<1.4){
      faceTarget(p,k);
      if(isRanged&&p.grounded&&due(w,p,40)){heavy(w,p,{});}
      else if(p.item&&p.item!=='meat'&&p.item!=='beer'&&p.item!=='sword'&&due(w,p,40))bomb(w,p);
    }
    if(ownD<2.2&&foeD>=2.8&&p.grounded&&d>1.8){const l=ownD||1;return {x:(p.x-k.x)/l,z:(p.z-k.z)/l};}
  }
  // A wound-up cannon or snowball has told us its lane: step out of it (after a human-like beat) or hop the snowball as it arrives.
  const lane=w.cannonballs.find(c=>(c.kind==='cannon'||c.kind==='snowball')&&Math.abs(c.z-p.z)<1.5&&p.y<1.5&&(c.delay>0?c.delay<(c.kind==='cannon'?CANNON_WARN:SNOWBALL_WARN)-.4:false));
  if(lane&&!p.blocking){const away=p.z>=lane.z?1:-1,tz=clamp(lane.z+away*2.4,-B.z+.3,B.z-.3);if(Math.abs(tz-p.z)>.3&&Math.abs(tz)<B.z-.2)return {x:0,z:Math.sign(tz-p.z)};}
  // Roll or leap over a ground-level snowball heading our way.
  const ball=w.cannonballs.find(c=>c.kind==='snowball'&&Math.abs(c.z-p.z)<1.1&&Math.abs(c.x-p.x)<3.2&&(p.x-c.x)*c.vx>0);
  if(ball&&p.grounded&&p.y<.3)jump(p);
  // Tides and avalanches only reach the floor: climb to the nearest deck and wait there.
  if(stageDef.waveKind!=='sandstorm'&&(w.wavePending||w.waveTime>0)){
    if(p.y<.7){const D=refuge(w,p);if(D){const mv=climbTo(w,p,D);if(mv)return mv;}}
    else if(d>2.6)return {x:0,z:0};
  }
  // React to the same visible charge state as a human, after a short reaction delay.
  if(q.pendingSkill?.rush){   // off the line, to the nearer side
    const s=q.pendingSkill;
    if(s.windup-q.skillWindup>.18&&onLane(p,q,s,.7)){const side=Math.sign((p.x-q.x)*s.dz-(p.z-q.z)*s.dx)||(p.id%2?1:-1);return {x:s.dz*side,z:-s.dx*side};}
  }else if(q.pendingSkill&&q.pendingSkill.windup-q.skillWindup>.18&&distance(p,{x:q.pendingSkill.cx??q.x,z:q.pendingSkill.cz??q.z})<q.pendingSkill.radius+.5){
    if(q.pendingSkill.kind==='shieldQuake'&&p.grounded)jump(p);
    const cx=q.pendingSkill.cx??q.x,cz=q.pendingSkill.cz??q.z,away=Math.max(.01,Math.hypot(p.x-cx,p.z-cz));
    return away>.05?{x:(p.x-cx)/away,z:(p.z-cz)/away}:{x:-p.fx,z:-p.fz};
  }
  // Raise the guard against some incoming shots (not all: a CPU should still be worth shooting) and hold it until the shot lands: lowered a step early,
  // it stopped next to nothing. An ordinary block: no parry window. The CPU needs its reaction time to see the shot, so one fired from close up gets
  // through; it never guards against a shot that breaks guards, nor against a team mate's.
  const incoming=w.shots.find(sh=>w.fighters[sh.owner]?.team!==p.team&&!sh.guardBreak&&(sh.age||0)>L.react[1]*STEP&&(sh.id+p.id)%5<(hv.projectile?2:3)+L.shots&&Math.abs(sh.y-(p.y+1.1))<1.2&&distance(sh,p)<5.5&&((p.x-sh.x)*sh.vx+(p.z-sh.z)*sh.vz)>0);
  if(incoming&&p.grounded&&p.attackTime<=0){p.guardPrev=true;return {x:0,z:0,guard:true};}
  // Decisions use visible fighters/items only, and share the player's action rules.
  if(p.grabbedTarget!==null){if(p.grabHoldTime<1.6)attack(w,p);return {x:p.fx*.5,z:p.fz*.5};}
  if(p.carrying){
    faceTarget(p,q);
    if(d<9.2&&Math.abs(p.y-q.y)<2&&due(w,p,24)){if(d<4.8)heavy(w,p);else attack(w,p);return {x:0,z:0};}
    return d>8.2?{x:p.fx,z:p.fz}:{x:0,z:0};
  }
  if(p.item==='sword'||p.item==='beer'||(p.item==='meat'&&p.hp<80))bomb(w,p);
  if(p.item==='assist'&&w.tick>140&&due(w,p,42))bomb(w,p);
  // Hot-potato sticky bomb panic: a tagged CPU sprints straight at its rival to pass the bomb, while an untagged CPU keeps away from a ticking rival!
  if(p.stickyBomb){
    p.breatherUntil=0;faceTarget(p,q);
    if(d>2.4&&p.grounded&&!p.running)sprint(p);
    if(d<2.35&&Math.abs(p.y-q.y)<1.5&&due(w,p,16)){if(q.blocking)heavy(w,p);else attack(w,p);}
    else if(d>=2.35&&d<5.6&&p.grounded&&Math.abs(p.y-q.y)<1.4&&due(w,p,52))attack(w,p,{x:p.fx,z:p.fz});
    return d>1.5?{x:p.fx,z:p.fz}:{x:0,z:0};
  }
  if(q.stickyBomb&&d<6.8&&Math.abs(p.y-q.y)<1.8){
    const side=p.id%2?1:-1;if(d>4.5&&isRanged&&due(w,p,120))heavy(w,p,{});
    return {x:-p.fx*.92-p.fz*.38*side,z:-p.fz*.92+p.fx*.38*side};
  }
  const opening=w.tick<320&&d>(foeKiter&&!isRanged?10.5:5);
  if(d>2.6||p.hp<55||breather||opening){
    const loot=w.pickups.filter(h=>h.life>0&&distance(p,h)<12.5&&
      (h.type==='meat'?p.hp<80:h.type==='springBoots'||h.type==='spicyMeat'||h.type==='beer'||h.type==='sword'||!p.item))
      .sort((a,b)=>(distance(p,a)-(a.type==='meat'&&p.hp<45?3:0))-(distance(p,b)-(b.type==='meat'&&p.hp<45?3:0)))[0];
    if(loot&&Math.abs(p.y-(loot.y||0))<1.2){faceTarget(p,loot);return {x:p.fx,z:p.fz};}
    // Loot or a chest sitting on a deck: climb for it when nobody is on top of us.
    const highLoot=!isRanged&&!foeKiter&&!p.item&&d>6&&(loot&&(loot.y||0)>1?loot:w.crates.find(c=>c.kind!=='keg'&&c.kind!=='anchor'&&c.hp>0&&!c.falling&&c.heldBy===null&&c.floor&&c.y>p.y+1&&distance(p,c)<10));
    if(highLoot){const D=deckUnder(stageDef,highLoot.x,highLoot.z,(highLoot.y||0)+.6);if(D){const mv=climbTo(w,p,D);if(mv)return mv;}}
    const crateRange=opening?(foeKiter&&!isRanged?6.5:13.5):breather?11.5:foeKiter&&!isRanged?5.2:9.5;
    const crate=!p.item&&(d>3.8||breather||opening)&&w.crates.filter(c=>c.kind!=='keg'&&c.kind!=='anchor'&&c.hp>0&&!c.falling&&c.heldBy===null&&Math.abs(p.y-c.y)<1.4&&distance(p,c)<crateRange&&(distance(p,c)<6.5||distance(p,c)<distance(q,c)+1.5))
      .sort((a,b)=>distance(p,a)-distance(p,b))[0];
    if(crate){
      faceTarget(p,crate);const cd=distance(p,crate);
      if(cd<1.65){if(d>4.8&&d<9.8&&(p.id+crate.id+(w.roundNo||1))%3===0)grab(w,p);else if(due(w,p,28))attack(w,p);}
      return cd>1.2?{x:p.fx,z:p.fz}:{x:0,z:0};
    }
  }
  // Throw a collected bomb/bottle/snowball cleanly from midrange instead of hoarding it in melee forever.
  if(p.item&&p.item!=='meat'){
    if(d>3.4&&d<9.2&&Math.abs(p.y-q.y)<2.2&&due(w,p,85)){faceTarget(p,q);bomb(w,p);}
    else if(!isRanged&&!foeKiter&&p.y<.5&&d<3.4&&d>1.4&&((w.tick+p.id*53)%180)<75){const side=p.id%2?1:-1;return {x:-p.fx*.85-p.fz*.4*side,z:-p.fz*.85+p.fx*.4*side};}
  }
  if(breather){p.running=false;const minD=thrower?5.8:4.3,maxD=thrower?7.6:5.6,back=d<minD?-1:d>maxD?.35:0,side=p.id%2?1:-1;return {x:p.fx*back-p.fz*.65*side,z:p.fz*back+p.fx*.65*side};}   // reset to midrange & circle
  // A full gauge reaches across half the stage: use it on somebody who stands in the open.
  if(p.energy>=3&&RUSH[characterOf(p).skill]&&p.grounded&&w.tick>300&&d>2.4&&d<8&&Math.abs(p.y-q.y)<1.4&&q.knocked<=0&&!(q.invuln>0)&&q.dodgeTime<=0&&due(w,p,200,L.pace)){skill(w,p,3);return {x:0,z:0};}
  // Some gauges are saved up for the big one, unless there may be no later.
  const c=p.cpu??={seen:{}};if(p.energy<1)c.save=undefined;else if(c.save===undefined)c.save=rnd(w)<L.ult;
  const saving=c.save&&p.energy<3&&p.hp>30&&w.time>12;
  if(d<3.5&&p.grounded&&w.tick>300&&!saving&&due(w,p,480,L.pace)&&p.energy>=1){
    const partner=duoPartner(w,p);
    // Let the human decide when to spend the pair's energy.
    if(partner?.id!==0)skill(w,p,partner?1:Math.min(3,Math.floor(p.energy)));
  }
  // Follow a rival who is standing on a deck: ladder or jump at its edge. (Jumping only for a grounded target keeps two CPUs from mirroring each other's hops.)
  if(!isRanged&&q.y>p.y+.6&&q.grounded&&d>1.4){const D=deckUnder(stageDef,q.x,q.z,q.y);if(D){const mv=climbTo(w,p,D);if(mv)return mv;}}
  if(q.y>p.y+.6&&q.grounded&&p.grounded)jump(p);
  // Grand Battle CPUs press: chain the light string whenever the previous hit landed.
  if(p.route==='J'||p.route==='JJ'){   // a started string: carry on only while it lands, and finish with U
    if(p.attackConnected&&p.attackTime>0&&!p.nextMoves.length&&d<3.2)battleInput(w,p,p.route==='J'?'KeyJ':'KeyU');
  }
  else if(p.comboWindow>0&&p.attackConnected&&!p.comboQueued&&p.attackType==='light'&&p.combo<2&&d<2.6)attack(w,p);
  // Chase a launched opponent: jump after it, then keep pressing air attacks.
  if((q.juggle||0)>0&&!q.grounded&&d<2.6){if(p.grounded&&q.y>1.2&&p.attackTime<=0)jump(p);else if(!p.grounded&&!p.comboQueued&&due(w,p,6))attack(w,p);}
  const level=Math.abs(p.y-q.y)<1.4&&w.tick>180&&!(p.route&&p.attackTime>0);   // a plain press would break a string off
  if(d<(isRanged?2.4:jReach+.2)&&level&&due(w,p,20,L.pace)){
    // Attack choice is rolled, not derived from the clock, so every seat mixes its moves the same way.
    const roll=rnd(w);
    if(!q.blocking&&roll<.14&&p.grounded)heavy(w,p,{z:-1});
    else if(q.blocking||roll<.34)heavy(w,p);
    else if(roll<.5)grab(w,p);
    else if(L.string&&p.grounded&&p.comboWindow<=0&&rnd(w)<L.string)battleInput(w,p,'KeyJ');
    else attack(w,p);
  }
  // The band between J's reach and the U's reach is the character's own range: step in with U, or poke from outside the foe's J reach.
  else if(!isRanged&&level&&p.grounded&&d>jReach+.2&&d<(hv.projectile?.ground?7:hv.projectile?.boomerang?3.7:hv.projectile?3.1:(hv.reach||2.6)-.15)&&due(w,p,48,L.pace)&&rnd(w)<.7)heavy(w,p,{});
  // Melee CPUs close a gap occasionally with their movement attack instead of spamming lunges on cooldown (unless chasing a ranged kiter).
  const ranged=isRanged;
  if(!ranged&&d>(foeKiter?2.5:3.8)&&d<(foeKiter?lungeReach(p):6.8)&&p.grounded&&Math.abs(p.y-q.y)<1.4&&w.tick>180&&due(w,p,foeKiter?68:130,L.pace)){
    attack(w,p,{x:p.fx,z:p.fz});
  }
  if(ranged){
    // Kite: hold 4.5-8 units away and keep firing the heavy shot; back off when pressed, close in only to get a shot.
    const rng=(hv.projectile?.speed||15)*(hv.projectile?.life||.6)+1;   // how far the shot really flies: only fire inside it, and keep to the far side of the band
    if(d>1.2&&d<rng&&Math.abs(p.y-q.y)<1.4&&w.tick>180&&due(w,p,hv.projectile?.speed>=18?190:150,Math.max(1,L.pace)))heavy(w,p,{});   // hard does not fire faster from range: that alone decided matches
    const move=d>rng-1.5?1:d<Math.min(4.2,rng-3)?-1:0;return {x:p.fx*move+(move===0?-p.fz*.5:0),z:p.fz*move+(move===0?p.fx*.5:0)};
  }
  // Brief lateral footsies at midrange against fellow melee fighters so CPUs weave rather than walking in a straight line 100% of the time.
  if(!foeKiter&&d>2.7&&d<5.2&&q.y<.4&&p.y<.4&&((w.tick+p.id*89)%260)>200){p.running=false;const side=p.id%2?1:-1;return {x:-p.fz*.75*side,z:p.fx*.75*side};}
  if(!danger&&d>(foeKiter?4.6:12)&&p.grounded&&!p.running)sprint(p);
  const move=d>1.85?1:d<1.35?-.5:0;return {x:p.fx*move,z:p.fz*move};
}
export function stepFighter(p,input,dt,stage=STAGES.classic){
  const open=Boolean(stage.edge);   // the stage has open edges (a fall is possible)
  // Terrain only applies on the ground floor: quicksand slows and drags, ice speeds up and slides.
  const zone=p.y<.05&&p.support==='ground'?zoneAt(stage,p.x,p.z):null,terrain=zone?.kind||null;p.terrain=terrain;
  if(terrain==='water'&&p.hp>0&&!p.fell&&p.support==='ground')p.fell='water';
  p.sinkTime=terrain==='quicksand'&&p.hp>0?(p.sinkTime||0)+dt:Math.max(0,(p.sinkTime||0)-dt*2);
  if(p.sinkTime>SWALLOW_TIME&&!p.fell)p.fell='sand';
  if(open&&p.y<EDGE.fall&&!p.fell)p.fell='edge';
  const tp=characterOf(p).terrain||{};   // each character copes with the stage terrain differently (see CHARACTERS[id].terrain)
  if(terrain==='hotspring'&&p.hp>0){p.hp=Math.min(p.maxHp||100,p.hp+dt*3.5*(tp.spring??1));p.slowTime=Math.max(0,(p.slowTime||0)-dt*3);}
  p.sink=terrain==='quicksand'?Math.min(1,(p.sink||0)+dt*.8):Math.max(0,(p.sink||0)-dt*3);
  for(const key of ['attackCD','comboWindow','bombCD','skillCD','skillTime','dodgeCD','dodgeTime','stun','invuln','parryWindow'])p[key]=Math.max(0,p[key]-dt);
  if(!p.carrying)p.carryHeavy=false;
  p.vulnTime=Math.max(0,(p.vulnTime||0)-dt);
  p.jumpBuffer=Math.max(0,p.jumpBuffer-dt);p.coyote=p.grounded?.09:Math.max(0,p.coyote-dt);
  if(p.mantle){   // pulling up onto a deck: the fighter is carried from the ledge to the top and cannot act until it is done
    const m=p.mantle;m.t=Math.max(0,m.t-dt);const k=1-m.t/m.T,e=k*k*(3-2*k);
    p.x=m.sx+(m.ex-m.sx)*e;p.z=m.sz+(m.ez-m.sz)*e;p.y=m.sy+(m.ey-m.sy)*e;p.vx=p.vy=p.vz=0;p.climbing=false;
    if(m.t<=0){p.y=m.ey;p.grounded=true;p.support=m.deck;p.jumps=0;p.mantle=null;}
    return;
  }
  const wantsGuard=Boolean(input.guard);if(wantsGuard&&!p.guardPrev&&p.stun<=0&&p.attackTime<=0)p.parryWindow=.16;p.guardPrev=wantsGuard;
  p.blocking=wantsGuard&&p.stun<=0&&p.attackTime<=0&&p.dodgeTime<=0&&p.grabbedTarget===null&&!p.throwing&&!p.carrying&&p.skillTime<=0;
  let ix=p.skillTime>0?0:input.x||0,iz=p.skillTime>0?0:input.z||0;const len=Math.hypot(ix,iz);if(len>1){ix/=len;iz/=len;}
  if(p.stun<=0&&p.dodgeTime<=0&&p.knocked<=0&&p.ult?.phase!=='go'){
    const slow=p.slowTime>0?.55:1;if(len===0||p.blocking||p.attackTime>0||p.carrying||!p.grounded&&p.vy<-2)p.running=false;
    const ground=terrain==='quicksand'?tp.sand??.45:terrain==='ice'?tp.ice??1.3:1,speed=p.blocking?1.2:p.charge!=null?1.6:(p.grabbedTarget!==null?4.8:p.attackTime>0?2:p.carrying?(p.carryHeavy?3.2:5.4):characterOf(p).speed*(p.spicyTime?1.55:p.running?1.6:1)*(p.rushTime>0?1.15:1))*slow*ground,accel=terrain==='ice'?tp.iceAccel??3:p.blocking?18:14;
    p.vx+=(ix*speed-p.vx)*Math.min(1,accel*dt);p.vz+=(iz*speed-p.vz)*Math.min(1,accel*dt);
    if(len===0){const friction=terrain==='ice'?tp.iceFriction??.4:.001;p.vx*=Math.pow(friction,dt);p.vz*=Math.pow(friction,dt);}
    if(len>0&&(p.attackTime<=0||p.grabbedTarget!==null)&&!p.blocking){p.fx=ix/Math.hypot(ix,iz);p.fz=iz/Math.hypot(ix,iz);p.walk+=dt*14;}
    if(!p.blocking&&p.jumpBuffer>0&&(p.grounded||p.coyote>0||p.jumps<2)){
      if(!p.grounded&&p.coyote<=0&&p.jumps===0)p.jumps=1;
      p.springJump=p.bootTime>0;p.vy=JUMP_SPEED*(p.bootTime>0?1.23:1)*(terrain==='quicksand'&&p.grounded?tp.sandJump??.62:1);p.jumps++;p.grounded=false;p.coyote=0;p.jumpBuffer=0;
    }
  }
  const oldY=p.y;
  // Airborne knockback must survive until landing, rather than becoming walking friction.
  if(p.knocked>0){const drag=Math.exp(-(p.grounded?(terrain==='ice'?1.1:5):1.2)*dt);p.vx*=drag;p.vz*=drag;}
  p.wallImpact=null;
  // Open edges (sea, sand, ice): the two ends and the front of the arena have no wall, so a hard enough knock sends a fighter over; only the back wall bounces.
  if(p.knocked>0&&Math.hypot(p.vx,p.vz)>4){
    let bounced=false;
    if(!open&&Math.abs(p.x+p.vx*dt)>14.5){p.vx*=-.55;bounced=true;}
    if(open?p.z+p.vz*dt<EDGE.zBack:Math.abs(p.z+p.vz*dt)>8.5){p.vz*=-.55;bounced=true;}
    if(bounced){p.wallImpact={rear:open,x:p.x,y:p.y+1,z:p.z};p.vy=Math.max(p.vy,3);}
  }
  const prevX=p.x,prevZ=p.z;
  if(open){
    // Only a fighter who is being knocked, thrown or already over the edge may leave the floor; walking and jumping stop at a lip.
    const exposed=p.knocked>0||p.thrownTime>0||outside(prevX,prevZ);
    p.x=clamp(p.x+p.vx*dt,exposed?-26:-EDGE.x,exposed?26:EDGE.x);p.z=clamp(p.z+p.vz*dt,EDGE.zBack,exposed?18:EDGE.zFront);
  }else{p.x=clamp(p.x+p.vx*dt,-14.5,14.5);p.z=clamp(p.z+p.vz*dt,-8.5,8.5);}
  // Decks are solid below their top: a fighter cannot walk or jump up through the side of one. Next to a deck, within reach of its top and pressing
  // toward it, he grabs the ledge and pulls himself up (the mantle); the ladder is the other way up.
  for(const deck of stage.platforms){
    if(p.y>=deck.top-.25)continue;
    const ex=deck.w/2+.08,ez=deck.d/2+.08,dx=p.x-deck.x,dz=p.z-deck.z;
    const wasInside=Math.abs(prevX-deck.x)<ex&&Math.abs(prevZ-deck.z)<ez;   // a fighter already inside (spawned or teleported there) is left alone and can walk out
    if(!wasInside&&Math.abs(dx)<ex&&Math.abs(dz)<ez){
      const px=ex-Math.abs(dx),pz=ez-Math.abs(dz);
      if(px<pz){const sg=Math.sign(dx)||1;p.x=deck.x+sg*ex;if(p.vx*sg<0)p.vx=0;}else{const sg=Math.sign(dz)||1;p.z=deck.z+sg*ez;if(p.vz*sg<0)p.vz=0;}
    }
    if(!p.grounded&&!p.climbing&&p.knocked<=0&&p.stun<=0&&p.attackTime<=0&&p.skillTime<=0&&!p.carrying&&p.grabbedBy===null&&p.grabbedTarget===null&&p.hp>0&&p.vy<5&&p.y>=deck.top-1.05&&deck.w>1.4&&deck.d>1.4){
      const ox=Math.max(0,Math.abs(p.x-deck.x)-deck.w/2),oz=Math.max(0,Math.abs(p.z-deck.z)-deck.d/2),near=Math.hypot(ox,oz);
      const tx=deck.x-p.x,tz=deck.z-p.z,tl=Math.hypot(tx,tz)||1,toward=(ix*tx+iz*tz)/tl;
      if(near<.4&&toward>.35){
        const ex2=clamp(p.x,deck.x-deck.w/2+.7,deck.x+deck.w/2-.7),ez2=clamp(p.z,deck.z-deck.d/2+.7,deck.z+deck.d/2-.7);
        p.fx=tx/tl;p.fz=tz/tl;
        if(Math.abs(tx)/(deck.w/2)>Math.abs(tz)/(deck.d/2)){p.fx=Math.sign(tx);p.fz=0;}else{p.fx=0;p.fz=Math.sign(tz);}
        p.mantle={t:.4,T:.4,sx:p.x,sy:p.y,sz:p.z,ex:ex2,ey:deck.top,ez:ez2,deck:deck.id};p.vx=p.vy=p.vz=0;p.running=false;p.mantled=(p.mantled||0)+1;
        return;
      }
    }
  }
  p.climbing=false;
  if(terrain==='quicksand'&&p.dodgeTime<=0){const dx=zone.x-p.x,dz=zone.z-p.z,d=Math.hypot(dx,dz);if(d>.05){const pull=Math.min(d,1.3*(tp.pull??1)*dt);p.x+=dx/d*pull;p.z+=dz/d*pull;}}
  stage._ladders??=laddersOf(stage);
  const ladder=stage._ladders.find(l=>l.dz!==0?Math.abs(p.x-l.x)<.72&&Math.abs(p.z-l.z)<1.8:Math.abs(p.z-l.z)<.72&&Math.abs(p.x-l.x)<1.8);
  const into=ladder?ix*ladder.dx+iz*ladder.dz:0;
  const climbUp=ladder&&p.knocked<=0&&p.stun<=0&&p.y<ladder.top-.02&&into>.1;
  const climbDown=ladder&&p.knocked<=0&&p.stun<=0&&p.y>0.02&&into<-.1;
  if(climbUp||climbDown){p.climbing=true;p.fx=ladder.dx;p.fz=ladder.dz;p.ladderTop=ladder.top;   // always face the rungs, also on the way down
    p.x+=(ladder.x-p.x)*Math.min(1,18*dt);p.z+=(ladder.z-p.z)*Math.min(1,12*dt);p.y=clamp(p.y+(climbUp?3.8:-3.8)*dt,0,ladder.top);p.vx=0;p.vz=0;p.vy=0;p.grounded=p.y<=.001||p.y>=ladder.top-.001;p.support=p.y>=ladder.top-.001?'ladder-top':'ladder';if(p.y>=ladder.top-.001){p.y=ladder.top;p.support='ladder-top';}return;}
  p.vy-=GRAVITY*dt;p.y+=p.vy*dt;p.grounded=false;p.support=null;
  if(p.vy<=0){
    let top=open&&outside(p.x,p.z)&&!(Math.abs(p.x)<=EDGE.x+.28&&p.z<=EDGE.zFront+.28)?-99:0,id='ground';   // no floor beyond the edge lip
    for(const deck of stage.platforms)if(supported(p.x,p.z,deck,.28)&&oldY>=deck.top-.45&&p.y<=deck.top&&deck.top>top){top=deck.top;id=deck.id;}
    if(p.y<=top){p.edgeSave=false;p.y=top;p.landVy=p.vy;p.vy=0;p.grounded=true;p.jumps=0;p.airCombo=0;p.support=id;if(oldY>top+.12)p.landTime=.2;
      // Springboard nets throw anyone who touches them back into the air.
      if(id==='ground'&&p.grabbedBy===null&&p.hp>0&&!stage.settling&&zoneAt(stage,p.x,p.z)?.kind==='spring'){p.vy=17;p.grounded=false;p.support=null;p.jumps=1;p.sprung=true;}}
  }
}
// Grand Battle style match flow: READY/FIGHT intro, K.O. freeze, then the next round.
function settle(w,dt){
  const stage=dynStage(w);stage.settling=true;   // nets stay quiet while the round is over
  for(const p of w.fighters){
    for(const key of ['hurtTime','attackTime','skillTime','throwTime','thrownTime','recoveryTime'])p[key]=Math.max(0,(p[key]||0)-dt);
    if(p.throwing)stepThrow(p,dt);
    const wasAirborne=!p.grounded,down=p.knocked>0;
    p.blocking=false;p.knocked=p.hp<=0?Math.max(p.knocked,.5):Math.max(0,p.knocked-dt);
    if(p.y>-6)stepFighter(p,{x:0,z:0},dt,stage);
    if(w.ended&&p.hp>0&&p.fell==='edge'){Object.assign(p,{x:p.spawnX,y:0,z:p.spawnZ,vx:0,vy:0,vz:0,grounded:true,support:'ground',knocked:0,stun:0,fell:null});continue;}   // the winner does not drown in his own victory shot
    if(p.hp>0&&down){if(!p.grounded)p.knocked=Math.max(p.knocked,.01);else if(wasAirborne)landDown(p,dt);}   // a survivor finishes his fall too
  }
}
function nextRound(w){
  w.walls=freshWalls(w.stage);w.rails=freshRails(w.stage);w.clash=null;w.roundNo++;w.time=w.roundTime;w.roundWinner=null;w.hitStop=0;
  const sp=spawnsFor(w.stage,w.brawl);
  w.fighters=w.fighters.map((p,i)=>{const [sx,sz]=sp[i]||[p.id===0?-8.6:8.6,2.4];const n=createFighter(p.id,sx,sz,p.char);n.team=p.team;n.assistRole=p.assistRole;n.energy=Math.max(1,p.energy);n.aimAssist=p.aimAssist;return n;});
  if(w.tourLeg===4)boostCaptain(w);
  if(w.record)w.record.chain=0;
  w.zones=initialZones(w.stage);w.chg={};w.monsters=[];w.stageStep=0;w.nextMonsterTick=w.tick+3600;w.nextSupplyTick=w.tick+3600;
  w.bombs=[];w.shots=[];w.clouds=[];w.props=[];w.cannonballs=[];w.assists=[];w.ventCycle={};w.ventWarned={};w.pickups=[];w.pieces=makePieces(stageOf(w.stage));
  for(const c of w.crates)if(c.heldBy!==null){c.heldBy=null;c.falling=true;c.dropSpeed=0;}
  Object.assign(w,{nextCannonTick:w.tick+900,nextWaveTick:w.tick+2400,waveWarning:0,waveTime:0,wavePending:false,intro:1.8});
  emit(w,'roundStart',{roundNo:w.roundNo});
}
function duelWinner(w){const [a,b]=w.fighters;return a.lives===b.lives?(a.hp===b.hp?null:a.hp>b.hp?0:1):a.lives>b.lives?0:1;}
// Last fighter standing wins; on time-up the healthiest survivor does, and a tie is a draw.
function teamsAlive(w){return new Set(w.fighters.filter(p=>p.hp>0).map(p=>p.team)).size;}
// Team mode: the last team standing wins; on time-up the team with the most total health left does.
function teamWinner(w){
  const totals=new Map();for(const p of w.fighters)if(p.hp>0)totals.set(p.team,(totals.get(p.team)||0)+p.hp);
  if(!totals.size)return null;const top=Math.max(...totals.values()),best=[...totals].filter(([,v])=>v===top);
  if(best.length!==1)return null;const team=best[0][0];w.winnerTeam=team;
  return w.fighters.filter(p=>p.team===team&&p.hp>0).sort((a,b)=>b.hp-a.hp)[0].id;
}
function brawlWinner(w){if(w.teamMode)return teamWinner(w);const alive=w.fighters.filter(p=>p.hp>0);if(!alive.length)return null;const top=Math.max(...alive.map(p=>p.hp)),best=alive.filter(p=>p.hp===top);return best.length===1?best[0].id:null;}
// Final standing for a brawl: the winner (or winning team) first, then survivors by health, then the knocked-out in reverse order.
function rankBrawl(w,winner){
  const out=w.out||[];
  const score=p=>(w.teamMode&&winner!==null&&p.team===w.fighters[winner].team?1e6:0)+(p.hp>0?1e3+p.hp:Math.max(0,out.indexOf(p.id)));
  const ids=w.fighters.map(p=>p.id).filter(id=>id!==winner).sort((a,b)=>score(w.fighters[b])-score(w.fighters[a])||a-b);
  return winner===null?w.fighters.map(p=>p.id).sort((a,b)=>score(w.fighters[b])-score(w.fighters[a])||a-b):[winner,...ids];
}
function finishRound(w,defeated){
  for(const fighter of w.fighters){clearRoute(fighter);fighter.tauntTime=0;}
  for(const p of w.fighters){cancelSkill(w,p);dropHeld(w,p);if(p.grabbedBy!==null){const holder=w.fighters.find(q=>q.id===p.grabbedBy);if(holder)releaseGrab(w,holder,p,false,true);}}
  const winner=w.brawl?brawlWinner(w):duelWinner(w);
  if(w.bestOf<=1||w.stock||w.training){w.ended=true;w.winner=winner;if(w.brawl)w.ranking=rankBrawl(w,winner);emit(w,'end',{winner,team:w.winnerTeam,ranking:w.ranking});return;}
  if(winner!==null)w.wins[winner]++;
  const loser=winner===null?null:w.fighters[1-winner],need=Math.ceil(w.bestOf/2);
  w.roundWinner=winner;w.matchOver=w.wins.some(n=>n>=need)||w.roundNo>=w.bestOf+2;w.roundOver=w.matchOver?2.4:2.8;
  emit(w,'ko',{winner,roundNo:w.roundNo,timeUp:!defeated,matchOver:w.matchOver,wins:[...w.wins],x:loser?loser.x:0,y:loser?loser.y+1:1,z:loser?loser.z:0});
}
// Stage hazards: each map pairs a projectile hazard with a sweeping hazard.
//  port: side cannon + tide wave (damages low fighters) | desert: marked rockfall + sandstorm
//  (pushes everyone, even airborne, no damage) | snow: rolling snowball (chills) + avalanche.
// Scheduled stage changes (STAGES[id].changes): a warning a few seconds ahead, then holes open, quicksand grows or a new pit appears. They run on the round clock,
// so every client and every rematch sees the same sequence. Off in training.
function updateStageChanges(w){
  const list=stageOf(w.stage).changes;if(!list||w.training||w.ended)return;
  const elapsed=w.roundTime-w.time;w.chg??={};
  list.forEach((c,i)=>{
    const st=w.chg[i]??={warned:false,done:false};
    if(!st.warned&&elapsed>=c.at-c.warn){st.warned=true;const z=c.zone||{};emit(w,'stageWarn',{index:i,op:c.op,kind:c.kind||z.kind||'water',x:z.x,z:z.z,w:z.w,d:z.d,r:z.r,delay:c.warn,text:c.text});}
    if(!st.done&&elapsed>=c.at){st.done=true;applyStageChange(w,c,i);}
  });
}
function applyStageChange(w,c,i){
  const rect=z=>({x:z.x,z:z.z,hw:(z.w??z.r*2)/2,hd:(z.d??z.r*2)/2});
  if(c.op==='hole'||c.op==='add'){
    const z={kind:c.op==='hole'?'water':c.zone.kind,...c.zone,id:c.id||'chg'+i,dyn:true};if(z.r!==undefined)z.r0=z.r;if(z.w!==undefined){z.w0=z.w;z.d0=z.d;}
    w.zones.unshift(z);
    if(z.kind==='water'){const R=rect(z);   // whatever stood there falls in
      for(const cr of w.crates)if(cr.hp>0&&!cr.falling&&cr.heldBy===null&&cr.y<1&&Math.abs(cr.x-R.x)<R.hw&&Math.abs(cr.z-R.z)<R.hd){cr.hp=0;cr.respawnTick=w.tick+Math.round(14/STEP);}
      w.pickups=w.pickups.filter(h=>!(h.y<1&&Math.abs(h.x-R.x)<R.hw&&Math.abs(h.z-R.z)<R.hd));}
  }else if(c.op==='grow'){
    const z=w.zones.find(o=>o.id===c.id);if(z){if(c.zone.w!==undefined){z.w=c.zone.w;z.d=c.zone.d;}if(c.zone.r!==undefined)z.r=c.zone.r;}
  }else if(c.op==='growKind'){
    for(const z of w.zones)if(z.kind===c.kind&&z.r!==undefined)z.r=Math.min(z.r*c.factor,4.4);
  }
  emit(w,'stageChange',{index:i,op:c.op,id:c.id,text:c.text,kind:c.kind||c.zone?.kind||'water',x:c.zone?.x,z:c.zone?.z,w:c.zone?.w,d:c.zone?.d,r:c.zone?.r});
}
// ---- Stage monsters: every 12-18 s something big takes a swing at the floor. A marked circle, a 1.6 s warning, then a slam that damages and launches everyone in it
// (sideways, so near the edge it is a ring-out), then the monster lingers briefly and withdraws. Port: a sea-monster tentacle. Desert: a sandworm out of a quicksand pit.
// Snow: a yeti's fist. ----
const MONSTER={tentacle:{r:2.3,damage:15,force:11,warn:1.6},sandworm:{r:2.5,damage:16,force:10,warn:1.7},yeti:{r:2.2,damage:16,force:12,warn:1.6}};
function updateMonsters(w,dt){
  const kind=stageOf(w.stage).monster;if(!kind||w.training||w.ended)return;
  const spec=MONSTER[kind];
  if(w.tick>=w.nextMonsterTick&&!w.monsters.length){
    const pool=w.fighters.filter(p=>p.hp>0&&p.y<1),target=pool[Math.floor(Math.random()*pool.length)];
    if(target){
      let x=clamp(target.x+(Math.random()-.5)*1.4,-EDGE.x+2,EDGE.x-2),z=clamp(target.z+(Math.random()-.5)*1.4,-EDGE.zFront+1.5,EDGE.zFront-1.5);
      if(kind==='sandworm'){const pits=w.zones.filter(zn=>zn.kind==='quicksand');if(pits.length){const pit=pits.reduce((a,b)=>Math.hypot(a.x-target.x,a.z-target.z)<Math.hypot(b.x-target.x,b.z-target.z)?a:b);x=pit.x;z=pit.z;}}
      w.monsters.push({id:w.nextMonster++,kind,x,z,r:spec.r,phase:'warn',t:spec.warn,struck:false});
      emit(w,'monsterWarn',{kind,x,y:.14,z,r:spec.r,delay:spec.warn});
    }
    w.nextMonsterTick=w.tick+Math.round(2700+Math.random()*1500);
  }
  for(let i=w.monsters.length-1;i>=0;i--){
    const m=w.monsters[i];m.t-=dt;
    if(m.phase==='warn'&&m.t<=0){
      m.phase='strike';m.t=.9;m.struck=true;emit(w,'monsterStrike',{kind:m.kind,x:m.x,y:0,z:m.z,r:m.r});
      for(const p of w.fighters)if(p.hp>0&&p.y<1.6&&distance(p,m)<m.r){const d=Math.max(.01,distance(p,m)),fx=d>.05?(p.x-m.x)/d:1,fz=d>.05?(p.z-m.z)/d:0;hit(w,{owner:-1,x:m.x,z:m.z,fx,fz},p,spec.damage,spec.force,{kind:'monster'});}
      for(const c of w.crates)if(c.hp>0&&!c.falling&&c.heldBy===null&&c.y<1&&distance(c,m)<m.r)breakCrate(w,c,2);
      for(const pc of w.pieces)if(pc.state==='standing'&&distance(pc,m)<m.r+pc.r)hurtPiece(w,pc,45,{owner:-1,x:m.x,z:m.z});
    }else if(m.phase==='strike'&&m.t<=0){m.phase='retreat';m.t=.5;}
    else if(m.phase==='retreat'&&m.t<=0)w.monsters.splice(i,1);
  }
}
// ---- The crowd throws supplies: now and then a spectator tosses a chest (or a barrel) into the arena. One at a time. ----
function updateSupply(w){
  if(w.training||w.ended||w.tick<w.nextSupplyTick)return;
  if(w.crates.some(c=>c.supply&&c.hp>0)||w.crates.filter(c=>c.hp>0&&!c.home).length>=6){w.nextSupplyTick=w.tick+900;return;}   // not while the floor is already busy
  const stage=stageOf(w.stage),spots=[],B=stageBounds(w);
  for(let x=-14;x<=14;x+=2.8)for(let z=-6.5;z<=7.5;z+=2.5)if(Math.abs(x)<B.x-2&&Math.abs(z)<B.z-1.5&&!stage.platforms.some(d=>supported(x,z,d,.9))&&!zoneAt(dynStage(w),x,z)&&!w.crates.some(c=>c.hp>0&&distance(c,{x,z})<1.4))spots.push([x,z]);
  if(spots.length){
    const [x,z]=spots[Math.floor(rnd(w)*spots.length)],kind=rnd(w)<.10?'mimicChest':rnd(w)<.55?'chest':'barrel',id=100+w.nextSupply++;
    w.crates.push({id,kind,x,z,y:9.2,hp:1,falling:true,dropSpeed:0,heldBy:null,respawnTick:0,supply:true,floor:.48});
    emit(w,'supply',{id,x,z,kind,side:x<0?-1:1});emit(w,'crateDrop',{id,x,z,kind});
  }
  w.nextSupplyTick=w.tick+(w.tourLeg===1?720:Math.round(3600+rnd(w)*1800));
}
function updateStageHazards(w,dt){
  for(let i=w.zones.length-1;i>=0;i--){const z=w.zones[i];if(z.life!==undefined){z.life-=dt;if(z.life<=0){w.zones.splice(i,1);emit(w,'zoneGone',{id:z.id});}}}
  updateStageChanges(w);updateMonsters(w,dt);updateSupply(w);
  const stage=stageOf(w.stage),kind=stage.cannonKind,B=stageBounds(w);
  if(!w.training&&w.tick>=w.nextCannonTick){
    const pool=w.fighters.filter(p=>p.hp>0),target=(pool.length?pool:w.fighters)[Math.floor(Math.random()*(pool.length||w.fighters.length))],side=Math.random()<.5?-1:1;
    if(kind==='rockfall'){const x=clamp(target.x+(Math.random()-.5)*1.5,-B.x+.5,B.x-.5),z=clamp(target.z+(Math.random()-.5)*1.5,-B.z+.5,B.z-.5);w.cannonballs.push({id:w.nextCannon++,owner:-1,kind:'rock',x,y:12,z,vx:0,vy:0,vz:0,life:4,delay:1.3});w.nextCannonTick=w.tick+620;emit(w,'rockWarn',{x,y:.14,z,delay:1.3});}
    // Off-screen launchers wind up first: a lane warning, a visible thrower and an edge alert give the players time to sidestep, jump or guard.
    else if(kind==='snowball'){const z=clamp(target.z,-B.z+1,B.z-1),id=w.nextCannon++;w.cannonballs.push({id,owner:-1,kind:'snowball',x:side*(B.x+.5),y:.75,z,vx:-side*9.5,vy:0,vz:0,life:4.4,delay:SNOWBALL_WARN,fire:{x:side*(B.x-.5),y:.75,z,side,kind:'snowball'}});w.nextCannonTick=w.tick+760;emit(w,'hazardWarn',{id,kind:'snowball',side,z,delay:SNOWBALL_WARN});}
    else{const z=clamp(target.z,-B.z+1,B.z-1),id=w.nextCannon++;w.cannonballs.push({id,owner:-1,kind:'cannon',x:side*(B.x+.5),y:1.2,z,vx:-side*11.5,vy:1.8,vz:0,life:3.6,delay:CANNON_WARN,fire:{x:side*(B.x-.5),y:1.2,z,side,kind:'cannon'}});w.nextCannonTick=w.tick+840;emit(w,'hazardWarn',{id,kind:'cannon',side,z,delay:CANNON_WARN});}
  }
  for(let i=w.cannonballs.length-1;i>=0;i--){
    const c=w.cannonballs[i];
    if(c.delay>0){c.delay=Math.max(0,c.delay-dt);if(c.delay===0&&c.fire)emit(w,'cannon',c.fire);continue;}
    c.life-=dt;
    if(c.kind==='rollball'){
      c.size=Math.min(1.7,c.size+dt*.6);c.x+=c.vx*dt;c.z+=c.vz*dt;c.y=c.size*.9;
      const owner=w.fighters.find(f=>f.id===c.owner);
      for(const q of w.fighters){
        if(q.hp<=0||q.id===c.owner||q.team===owner?.team||c.hits.includes(q.id)||q.y>1.4||distance(q,c)>c.size+.45)continue;
        c.hits.push(q.id);const blocked=q.blocking,L=Math.hypot(c.vx,c.vz)||1;
        if(hit(w,{owner:c.owner,x:c.x,z:c.z,fx:c.vx/L,fz:c.vz/L},q,7+c.size*9,6+c.size*3.5,{kind:'snowball'})&&!blocked){q.slowTime=Math.max(q.slowTime||0,2+c.size);emit(w,'slow',{id:q.id,x:q.x,y:q.y+1,z:q.z});}
        emit(w,'snowBurst',{x:c.x,y:c.y,z:c.z});
      }
      for(const pc of w.pieces)if(pc.state==='standing'&&distance(pc,c)<pc.r+c.size){hurtPiece(w,pc,22+c.size*14,{owner:c.owner,x:c.x,z:c.z});emit(w,'snowBurst',{x:c.x,y:c.y,z:c.z});c.life=0;}
      for(const cr of w.crates)if(cr.hp>0&&cr.hp<100&&!cr.falling&&cr.heldBy===null&&cr.y<1&&distance(cr,c)<c.size+.6){breakCrate(w,cr,2);}
      if(c.life<=0||Math.abs(c.x)>EDGE.x+.5||c.z>EDGE.zFront+.5||c.z<EDGE.zBack){emit(w,'snowBurst',{x:c.x,y:c.y,z:c.z});w.cannonballs.splice(i,1);}
      continue;
    }
    if(c.kind==='rock'){
      c.vy-=40*dt;c.y+=c.vy*dt;
      const target=w.fighters.find(p=>p.hp>0&&distance(p,c)<.9&&c.y-p.y<2.4&&c.y-p.y>-.2);
      if(target||c.y<=.4){
        if(target)hit(w,c,target,18,9,{kind:'rock'});
        for(const p of w.fighters)if(p!==target&&p.y<.6&&distance(p,c)<1.7)hit(w,c,p,9,7,{kind:'rock'});
        for(const cr of w.crates)if(cr.hp>0&&distance(cr,c)<1.7)breakCrate(w,cr,2);
        for(const pc of w.pieces)if(pc.state==='standing'&&distance(pc,c)<1.7+pc.r)hurtPiece(w,pc,35,{owner:-1,x:c.x,z:c.z});
        emit(w,'rockImpact',{x:c.x,y:.3,z:c.z});w.cannonballs.splice(i,1);
      }
      continue;
    }
    if(c.kind==='snowball'){c.x+=c.vx*dt;const rolled=w.pieces.find(pc=>pc.state==='standing'&&distance(pc,c)<pc.r+.7);if(rolled){hurtPiece(w,rolled,20,{owner:-1,x:c.x,z:c.z});emit(w,'snowBurst',{x:c.x,y:c.y,z:c.z});w.cannonballs.splice(i,1);continue;}const target=w.fighters.find(p=>p.hp>0&&distance(p,c)<.95&&p.y<1.2);if(target){const blocked=target.blocking;if(hit(w,c,target,12,8,{kind:'snowball'})&&!blocked){target.slowTime=2.5;emit(w,'slow',{id:target.id,x:target.x,y:target.y+1,z:target.z});}emit(w,'snowBurst',{x:c.x,y:c.y,z:c.z});w.cannonballs.splice(i,1);}else if(c.life<=0||Math.abs(c.x)>B.x+2.6)w.cannonballs.splice(i,1);continue;}
    c.vy-=5*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;const balled=w.pieces.find(pc=>pc.state==='standing'&&distance(pc,c)<pc.r+.5&&c.y<pc.h);if(balled){hurtPiece(w,balled,30,{owner:-1,x:c.x,z:c.z});emit(w,'explosion',{x:c.x,y:c.y,z:c.z,kind:'cannon'});w.cannonballs.splice(i,1);continue;}const target=w.fighters.find(p=>p.hp>0&&distance(p,c)<.75&&Math.abs(p.y+1-c.y)<1.2);if(target){hit(w,c,target,14,9,{kind:'cannon'});emit(w,'explosion',{x:c.x,y:c.y,z:c.z,kind:'cannon'});w.cannonballs.splice(i,1);}else if(c.life<=0||Math.abs(c.x)>B.x+2.6||c.y<0){w.cannonballs.splice(i,1);}
  }
  if(!w.training&&stage.vents){
    for(const [i,v] of stage.vents.entries()){
      const s=ventState(v,w.tick);w.ventCycle??={};w.ventWarned??={};
      if(s.phase==='warn'&&w.ventWarned[i]!==s.cycle){w.ventWarned[i]=s.cycle;emit(w,'ventWarn',{x:v.x,y:.1,z:v.z,r:v.r});}
      if(s.phase==='erupt'&&w.ventCycle[i]!==s.cycle){
        w.ventCycle[i]=s.cycle;emit(w,'ventBurst',{x:v.x,y:0,z:v.z,r:v.r});
        for(const p of w.fighters)if(p.hp>0&&p.y<1.4&&distance(p,v)<v.r+.3)hit(w,{owner:-1,x:v.x,y:0,z:v.z+.001},p,12,8,{kind:'vent'});
        for(const cr of w.crates)if(cr.hp>0&&!cr.falling&&cr.heldBy===null&&cr.y<1&&distance(cr,v)<v.r+.4)breakCrate(w,cr,2);
      }
    }
  }
  const wave=stage.waveKind;
  if(!w.training&&w.tick>=w.nextWaveTick&&!w.wavePending&&w.waveTime<=0){w.waveWarning=2;w.wavePending=true;w.waveDir=Math.random()<.5?-1:1;w.nextWaveTick=w.tick+(wave==='sandstorm'?3000:3600);emit(w,'waveWarning',{dir:w.waveDir,kind:wave});}
  if(w.waveWarning>0){w.waveWarning=Math.max(0,w.waveWarning-dt);if(w.waveWarning===0&&w.wavePending){
    w.wavePending=false;w.waveTime=wave==='sandstorm'?3.5:2.2;emit(w,'waveStart',{dir:w.waveDir,kind:wave});
    if(wave!=='sandstorm')for(const p of w.fighters)if(p.y<.5)hit(w,{owner:-1,x:p.x-w.waveDir,z:p.z,fx:w.waveDir,fz:0},p,wave==='avalanche'?10:7,wave==='avalanche'?7:6,{kind:'wave'});
  }}
  if(w.waveTime>0){
    w.waveTime=Math.max(0,w.waveTime-dt);
    const push=wave==='sandstorm'?8:wave==='avalanche'?13:11;
    for(const p of w.fighters)if(p.hp>0&&p.grabbedBy===null&&(wave==='sandstorm'||p.y<.7)){p.vx+=w.waveDir*push*dt;p.x=clamp(p.x+(wave==='sandstorm'?w.waveDir*1.2*dt:0),-B.x,B.x);}
  }
}
// A fighter who fell (off the edge, into a water hole, swallowed by quicksand) loses health and, if still alive, comes back at his spawn point.
function ringOut(w,p){
  const kind=p.fell;p.fell=null;
  if(p.respawnTimer>0)return;
  if(p.hp<=0){   // an already-down fighter washed over the edge is just put back on the floor, quietly
    const sx=zoneAt(dynStage(w),p.spawnX,p.spawnZ)?.kind==='water'?0:p.spawnX;Object.assign(p,{x:sx,y:0,z:p.spawnZ,vx:0,vy:0,vz:0,grounded:true,support:'ground',knocked:1});return;
  }
  emit(w,'ringOut',{id:p.id,kind,x:clamp(p.x,-EDGE.x-1,EDGE.x+1),y:kind==='edge'?-1.4:.1,z:clamp(p.z,-EDGE.zFront-.5,EDGE.zFront+1.5)});
  p.hp=Math.max(0,p.hp-EDGE.damage);
  p.spicyTime=0;p.springJump=false;p.stickyBomb=null;dropHeld(w,p);cancelRecovery(p);cancelSkill(w,p);
  let sx=p.spawnX,sz=p.spawnZ;
  if(zoneAt(dynStage(w),sx,sz)?.kind==='water'){sx=0;sz=1.5;}
  Object.assign(p,{x:sx,y:0,z:sz,vx:0,vy:0,vz:0,grounded:true,support:'ground',knocked:p.hp<=0?1:0,stun:.45,invuln:p.hp<=0?0:1.8,hurtTime:0,dodgeTime:0,attackTime:0,sinkTime:0,sink:0,mantle:null,climbing:false,edgeSave:false,juggle:0,spiked:false,floored:0,freed:false});
}
export function step(w,input={},dt=STEP){
  if(w.ended){settle(w,dt);return;}   // nothing counts any more, but whoever is in the air still comes down
  if(w.record&&!w.intro&&!w.roundOver)w.record.seconds+=dt;
  if(w.cinema){const c=w.cinema;stepCinema(w,dt);if(!w.cinema)resolveDefeat(w,c);return;}
  if(w.card){w.card.t+=dt;if(w.card.t>=w.card.T)w.card=null;return;}
  if(w.clash){stepClash(w,dt);return;}
  if(w.hitStop>0){w.hitStop=Math.max(0,w.hitStop-dt);return;}
  if(w.intro>0){w.intro=Math.max(0,w.intro-dt);if(w.intro===0)emit(w,'fight',{roundNo:w.roundNo});return;}
  if(w.roundOver>0){
    w.tick++;settle(w,dt);w.roundOver=Math.max(0,w.roundOver-dt);
    if(w.roundOver===0){if(w.matchOver){w.ended=true;w.winner=w.wins[0]===w.wins[1]?null:w.wins[0]>w.wins[1]?0:1;emit(w,'end',{winner:w.winner});}else nextRound(w);}
    return;
  }
  if(checkClash(w,dt))return;
  w.tick++;if(!w.training)w.time=Math.max(0,w.time-dt);
  updateCrates(w,dt);
  // Alternate the update order each tick so neither seat always resolves its attacks first.
  for(const p of w.tick%2?[...w.fighters].reverse():w.fighters){
    updateCommands(w,p,dt);
    p.respawnProtection=Math.max(0,(p.respawnProtection||0)-dt);
    p.counterWindow=Math.max(0,p.counterWindow-dt);
    if(p.knocked<=0&&p.grabbedBy===null){p.floored=0;p.freed=false;}
    p.rushTime=Math.max(0,p.rushTime-dt);
    p.spicyTime=Math.max(0,p.spicyTime-dt);p.bootTime=Math.max(0,p.bootTime-dt);
    if(p.hp<=0||p.respawnTimer){p.bootTime=p.spicyTime=0;p.springJump=false;p.spicyHits.length=0;}
    if(p.hp>0&&p.hp<=35&&!p.rushUsed&&!p.respawnTimer&&!p.knocked&&!p.stun&&p.grabbedBy===null&&p.grounded&&!p.skillTime)awaken(w,p);
    if(p.respawnTimer>0){
      p.attackBoost=1;p.attackBoostTime=0;p.poisonTick=0;
      if(p.respawnTimer<=dt)p.respawnProtection=1.5;
    }
    p.throwTime=Math.max(0,(p.throwTime||0)-dt);p.tossTime=Math.max(0,(p.tossTime||0)-dt);p.thrownTime=Math.max(0,(p.thrownTime||0)-dt);p.recoveryTime=Math.max(0,(p.recoveryTime||0)-dt);if(p.throwing)stepThrow(p,dt);
    if(p.knocked<=0||p.hp<=0||p.poisonTime>0||p.virusTime>0||p.slowTime>0)p.recoveryBuffer=0;
    if(p.hp<=0||p.respawnTimer>0||p.knocked>0||p.grabbedBy!==null)cancelSkill(w,p);
    if(p.hp<=0||p.respawnTimer>0){cancelRecovery(p);dropHeld(w,p);if(p.grabbedBy!==null){const holder=w.fighters.find(q=>q.id===p.grabbedBy);if(holder)releaseGrab(w,holder,p,false,true);}}
    if(p.respawnTimer>0){if(p.y>-6)stepFighter(p,{x:0,z:0},dt,dynStage(w));p.respawnTimer=Math.max(0,p.respawnTimer-dt);if(p.respawnTimer===0){p.fell=null;p.spiked=false;p.juggle=0;p.edgeSave=false;p.mantle=null;p.sink=p.sinkTime=0;p.floored=0;p.freed=false;p.hp=100;p.x=p.spawnX;p.y=0;p.z=p.spawnZ;p.vx=0;p.vy=0;p.vz=0;p.grounded=true;p.support='ground';p.invuln=1.5;p.hurtTime=0;p.burnTime=0;p.virusTime=0;p.poisonTime=0;p.slowTime=0;p.knocked=0;p.grabbed=0;p.grabbedBy=null;p.grabbedTarget=null;p.grabHoldTime=0;p.throwing=null;p.grabEscape=0;p.comboQueued=false;p.comboWindow=0;p.carrying=null;p.stickyBomb=null;p.weapon=null;p.stun=0;p.attackTime=0;p.skillTime=0;p.jumpBuffer=0;p.blocking=false;p.guardPrev=false;p.parryWindow=0;emit(w,'respawn',{id:p.id,x:p.x,y:1,z:p.z});}else continue;}
    p.attackBoostTime=Math.max(0,p.attackBoostTime-dt);if(p.attackBoostTime===0){p.attackBoost=1;p.weapon=null;}
    p.slowTime=Math.max(0,p.slowTime-dt);p.poisonTime=Math.max(0,p.poisonTime-dt);p.virusTime=Math.max(0,p.virusTime-dt);p.burnTime=Math.max(0,p.burnTime-dt);p.hurtTime=Math.max(0,p.hurtTime-dt);p.poisonTick+=dt;
    if(p.poisonTime>0&&p.poisonTick>=1){p.poisonTick=0;p.hp=Math.max(0,p.hp-4);p.hurtTime=.35;p.hurtKind='poison';emit(w,'dot',{id:p.id,x:p.x,y:p.y+1.2,z:p.z,damage:4});}
    if(p.grabbed>0){const holder=w.fighters.find(f=>f.id===p.grabbedBy);if(!holder||holder.hp<=0||holder.grabbedTarget!==p.id){p.grabbed=0;p.grabbedBy=null;continue;}const g=holder.throwing;if(!g)holder.grabHoldTime=Math.max(0,(holder.grabHoldTime||0)-dt);p.grabbed=Math.max(dt,holder.grabHoldTime);p.vx=0;p.vy=0;p.vz=0;p.grounded=false;p.blocking=false;p.attackTime=0;p.skillTime=0;if(g){if(g.t>=g.release)releaseGrab(w,holder,p,g.high);}else if(holder.grabHoldTime<=0)throwGrabbed(w,holder,holder.grabThrow==='high');else if(isCpu(w,p))cpuStruggle(w,p);continue;}
    if(w.brawl&&p.hp<=0){
      // Eliminated fighters stay down for the rest of the round; the survivors keep fighting.
      if(!p.eliminated){p.eliminated=true;(w.out??=[]).push(p.id);p.poisonTime=p.virusTime=p.slowTime=p.burnTime=0;emit(w,'eliminated',{id:p.id,x:p.x,y:p.y+1,z:p.z,left:w.fighters.filter(q=>q.hp>0).length});}
      p.attackTime=0;p.skillTime=0;p.knocked=1;stepFighter(p,{x:0,z:0,guard:false},dt,dynStage(w));p.blocking=false;continue;
    }
    if(p.knocked>0){if(isCpu(w,p))cpuTumble(w,p);const wasAirborne=!p.grounded,oldX=p.x,oldZ=p.z;p.attackTime=0;p.skillTime=0;p.sprung=false;stepFighter(p,{x:0,z:0,guard:false},dt,dynStage(w));p.blocking=false;
      deflect(w,p,oldX,oldZ);
      if(p.sprung&&p.hp>0){p.knocked=p.stun=p.floored=p.juggle=0;p.freed=p.spiked=false;p.invuln=Math.max(p.invuln,.35);continue;}   // the net throws him back into the fight, in control
      if(wasAirborne&&p.grounded&&p.spiked){if(p.y<.1)fracture(w,p.x,p.z);p.spiked=false;p.juggle=0;p.vy=6.5;p.grounded=false;p.recoveryBuffer=0;p.invuln=Math.max(p.invuln,.45);p.knocked=Math.max(p.knocked,.6);w.hitStop=Math.max(w.hitStop,.05);emit(w,'groundBounce',{id:p.id,x:p.x,y:p.y+.2,z:p.z});continue;}
      if(p.grounded)p.juggle=0;
      if(wasAirborne&&p.grounded&&p.recoveryBuffer>0&&p.hp>0){
        const direction=p.recoveryDirection;p.knocked=0;p.stun=0;p.hurtTime=0;p.thrownTime=0;p.recoveryBuffer=0;
        p.recoveryTime=.22;p.stun=.22;p.dodgeTime=.22;p.dodgeCD=Math.max(p.dodgeCD,.7);p.invuln=Math.max(p.invuln,.25);
        p.fx=direction.x;p.fz=direction.z;p.vx=direction.x*8;p.vz=direction.z*8;p.jumpBuffer=0;
        emit(w,'recovery',{id:p.id,x:p.x,y:p.y+.12,z:p.z});continue;
      }
      p.recoveryBuffer=Math.max(0,(p.recoveryBuffer||0)-dt);
      if(p.grounded&&p.hp>0){
        if(wasAirborne)landDown(p,dt);
        if(downSafe(p))p.invuln=Math.max(p.invuln,p.knocked);   // shown as the outline light, and respected by hazards
      }
      if(p.wallImpact){if(p.wallImpact.rear)wallDamage(w,p.x,1);emit(w,'wallBounce',{...p.wallImpact,id:p.id});w.hitStop=Math.max(w.hitStop,.045);p.wallImpact=null;}
      if(Math.hypot(p.vx,p.vz)>4)for(const c of w.crates)if(c.hp>0&&!c.falling&&c.heldBy===null&&distance(p,c)<1&&Math.abs(p.y-c.y)<1.2){breakCrate(w,c,1);emit(w,'bodyCrash',{id:p.id,x:c.x,y:c.y+.6,z:c.z});}
      p.knocked=Math.max(0,p.knocked-dt);if(p.knocked===0&&!p.grounded)p.knocked=.01;else if(p.knocked===0){p.invuln=.35;emit(w,'wakeup',{id:p.id,x:p.x,y:p.y+1,z:p.z});}continue;}
    const human=p.id===0&&!w.autoplay,foe=w.online||human||p.throwing?null:aiTarget(w,p),played=human?input:(w.online?w.remoteInput:foe?ai(w,p,foe):{x:0,z:0}),controls=p.throwing?{x:0,z:0,guard:played.guard}:played;   // a throw is a commitment: no walking or turning until it is over
    const falling=!p.grounded&&p.vy<0;
    stepFighter(p,p.spicyTime?steerFlame(p,controls,dt):controls,dt,dynStage(w));
    if(p.spicyTime>0)breatheFire(w,p);
    if(p.grounded&&p.springJump){
      p.springJump=false;
      if(falling&&p.bootTime>0&&!p.climbing&&!p.fell)springLand(w,p);
    }
    p.landTime=Math.max(0,(p.landTime||0)-dt);
    if(p.attackTime>0){
      p.attackTime=Math.max(0,p.attackTime-dt);
      const hvm=p.attackType==='heavy'?characterOf(p).heavy?.multi:null;
      if(hvm){p.vx=p.fx*hvm.drive;p.vz=p.fz*hvm.drive;}   // the spin carries him forward
      const active=contactThreshold(p);
      if(!p.hitDone&&p.attackTime<active){
        p.hitDone=true;
        const prj=p.attackType==='heavy'&&!(p.multiHit>0)?characterOf(p).heavy?.projectile:null;   // a multi-hit move throws its projectile once, on the first hit
        if(prj){   // a thrown U: Red Sail's flying slash and the guardian's boomerang shield travel and pierce (see the shot update below)
          const shared=[];   // a fan of shots hits each target once between them
          for(const ang of prj.fan||[0]){
            const c=Math.cos(ang),sn=Math.sin(ang),dx=p.fx*c-p.fz*sn,dz=p.fx*sn+p.fz*c;
            w.shots.push({ground:Boolean(prj.ground),id:w.nextShot++,owner:p.id,x:p.x+dx*1.1,y:p.y+(prj.ground?.12:1.15),z:p.z+dz*1.1,vx:dx*prj.speed,vz:dz*prj.speed,fx:dx,fz:dz,life:prj.life,boost:p.attackBoost,damage:prj.damage,force:prj.force,pierce:prj.pierce,boomerang:prj.boomerang||0,age:0,hitIds:prj.fan?shared:[],style:prj.style,speed:prj.speed,slow:prj.slow||0,char:p.char,guardBreak:Boolean(prj.guardBreak),rider:{stun:prj.stun,shock:prj.shock,pull:prj.pull,pullBack:prj.pullBack,slow:prj.pierce?prj.slow:0}});
          }
          emit(w,'shotFire',{id:p.id,char:p.char,heavy:true,x:p.x+p.fx*1.1,y:p.y+1.15,z:p.z+p.fz*1.1,fx:p.fx,fz:p.fz,style:prj.style});
        }
        if(p.tech)routeContact(w,p);
        else if(p.attackType==='shot'){
          const sh=characterOf(p).shot||{speed:17,damage:6,life:.62};
          w.shots.push({id:w.nextShot++,owner:p.id,x:p.x+p.fx*.7,y:p.y+1.25,z:p.z+p.fz*.7,vx:p.fx*sh.speed,vz:p.fz*sh.speed,fx:p.fx,fz:p.fz,life:sh.life,boost:p.attackBoost,damage:sh.damage,slow:sh.slow||0,style:sh.style||'ball'});
          emit(w,'shotFire',{id:p.id,x:p.x+p.fx*.7,y:p.y+1.25,z:p.z+p.fz*.7,fx:p.fx,fz:p.fz,style:sh.style||'ball'});
        }else if(p.attackType==='grab'){
          for(const q of w.fighters){const d=distance(p,q);if(q===p||p.grabbedTarget!==null||q.flung&&q.knocked>0&&!q.grounded||Math.abs(p.y-q.y)>1.5)continue;const dot=((q.x-p.x)*p.fx+(q.z-p.z)*p.fz)/Math.max(.01,d);const gp=characterOf(p).grab;if(d<(gp?.reach??1.85)&&(dot>-.25||d<.8))hit(w,p,q,(gp?.damage??12)*(characterOf(p).boost.grab||1)*p.attackBoost,8,{grab:true});
          }
        }else if(!(prj&&characterOf(p).heavy.melee===false))for(const q of w.fighters){const d=distance(p,q);const vertical=['slam','air','upper'].includes(p.attackType)?2.4:1.5;if(q===p||Math.abs(p.y-q.y)>vertical)continue;
          const dot=((q.x-p.x)*p.fx+(q.z-p.z)*p.fz)/Math.max(.01,d);
          const hv=p.attackType==='heavy'?characterOf(p).heavy:null,jb=p.attackType==='light'?characterOf(p).jab:null;   // each character's U has its own reach, arc, force and launch
          const reach=hv?.reach??(p.attackType==='light'?(p.weapon==='sword'?3.05:2.1):p.weapon==='sword'?3.25:p.attackType==='shieldBash'?2.8:p.attackType==='slam'?2.9:p.attackType==='heavy'?2.85:p.attackType==='upper'?2.55:p.attackType==='dash'?3:p.attackType==='rush'?2.7:p.attackType==='air'?2.7:2.6);
          if(d<reach&&(dot>(hv?.arc??-.15)||d<.8)){const mi=hvm?Math.min(hvm.n-1,p.multiHit||0):0,baseDamage=(hvm?hvm.damage[mi]:hv?.damage)??(p.attackType==='slam'?21:p.attackType==='heavy'?18:p.attackType==='upper'?16:p.attackType==='shieldBash'?15:p.attackType==='rush'?13:p.attackType==='dash'?12:p.attackType==='air'?(p.airCombo===2?14:9):jb?.dmg?.[p.combo]??(p.combo===2?15:p.combo===1?12:9)),baseForce=(hvm?hvm.force[mi]:hv?.force)??(p.attackType==='slam'?12:p.attackType==='heavy'?10:p.attackType==='upper'?9:p.attackType==='shieldBash'?11:p.attackType==='rush'?6.5:p.attackType==='dash'?7:p.attackType==='air'?5.5:jb?.force?.[p.combo]??(p.combo===2?9:p.combo===1?6:4)),styleBoost=characterOf(p).boost[p.attackType]||1;if(hit(w,p,q,baseDamage*styleBoost*p.attackBoost,(p.route==='J'||p.route==='JJ'?Math.min(baseForce,1.1):baseForce)*(p.char==='guardian'&&styleBoost>1?1.12:1),{guardBreak:p.attackType==='heavy'||p.attackType==='slam'||p.attackType==='shieldBash'||(jb?.breakGuard!==undefined&&p.combo===jb.breakGuard),kind:hv?.launch?'upper':p.attackType,multi:Boolean(hvm)}))riders(w,p,q,hv||null);if(jb?.slow?.[p.combo]&&q.hp>0)q.slowTime=Math.max(q.slowTime||0,jb.slow[p.combo]);if(jb?.shock?.[p.combo]&&q.hp>0)shockTarget(w,q,jb.shock[p.combo]);}
        }
        if(hvm){p.multiHit=(p.multiHit||0)+1;if(p.multiHit<hvm.n){p.hitDone=false;p.multiAt=p.attackTime-hvm.gap;}else p.multiAt=undefined;}
        if(p.attackType!=='grab'&&p.attackType!=='shot')for(const c of w.crates)if(c.hp>0&&distance(p,c)<Math.max(2.5,(p.attackType==='heavy'&&characterOf(p).heavy?.reach||0)-.1)&&Math.abs(p.y+.48-c.y)<1.7)breakCrate(w,c,1,p);
        if(p.attackType!=='grab'&&p.attackType!=='shot')for(const pc of w.pieces){
          const d=distance(p,pc);if(pc.state!=='standing'||d>Math.max(2.6,(p.attackType==='heavy'&&characterOf(p).heavy?.reach||0)-.1)+pc.r||p.y>=pc.h)continue;
          if(((pc.x-p.x)*p.fx+(pc.z-p.z)*p.fz)/Math.max(.01,d)>-.1)hurtPiece(w,pc,(PIECE_DAMAGE[p.attackType]||6)*p.attackBoost,p);
        }
      }
    }
    if(p.attackTime<=0&&p.nextMoves?.length){
      p.attackCD=0;performRoute(w,p,p.nextMoves.shift());
    }
    if(p.attackTime<=0&&p.comboQueued){const buffered=p.comboInput||{};p.comboQueued=false;p.attackCD=0;const moving=Math.hypot(buffered.x||0,buffered.z||0)>.5;beginAttack(w,p,p.grounded&&moving?characterOf(p).moveAttack:'light');}
  }
  // Resolve after both fighters moved, so either player can dodge/jump during the warning.
  for(const p of w.fighters)if(p.pendingSkill){
    const mate=w.fighters[p.pendingSkill.mate];
    if(p.hp<=0||p.stun>0||p.grabbedBy!==null||mate&&(mate.hp<=0||mate.stun>0||mate.skillTime<=0||mate.knocked>0||mate.grabbedBy!==null))cancelSkill(w,p);
    else{if(p.pendingSkill.rush&&p.skillWindup>RUSH_LOCK)aimLane(w,p);p.skillWindup=Math.max(0,p.skillWindup-dt);if(p.skillWindup<=1e-8)releaseSkill(w,p);}
  }else if(p.ult&&!w.cinema)stepRush(w,p,dt);
  // Attach after both players moved: red and blue holders get identical positioning.
  for(const p of w.fighters)if(p.grabbedBy!==null){const holder=w.fighters.find(q=>q.id===p.grabbedBy);if(holder&&holder.grabbedTarget===p.id)placeHeld(w,holder,p);}
  for(const p of w.fighters)if(p.fell)ringOut(w,p);
  collidePieces(w);
  for(let i=0;i<w.fighters.length;i++)for(let j=i+1;j<w.fighters.length;j++){
    const a=w.fighters[i],b=w.fighters[j],d=distance(a,b),inGrab=a.grabbedTarget===b.id||b.grabbedTarget===a.id;
    if(w.brawl&&(a.hp<=0||b.hp<=0))continue;
    const through=[a,b].some(f=>f.ult?.phase==='go'&&!RUSH[f.ult.kind].thrown);   // a rush goes through friends and through whoever rolled
    if(!inGrab&&!through&&d<.85&&Math.abs(a.y-b.y)<1.6){const nx=d>.001?(b.x-a.x)/d:1,nz=d>.001?(b.z-a.z)/d:0,push=(.85-d)/2;a.x-=nx*push;a.z-=nz*push;b.x+=nx*push;b.z+=nz*push;}
  }
  for(let i=w.bombs.length-1;i>=0;i--){
    const s=w.bombs[i],oldY=s.y;s.life-=dt;
    if(s.planted){
      s.age=(s.age||0)+dt;
      const victim=w.fighters.find(p=>p.hp>0&&p.respawnTimer<=0&&!p.stickyBomb&&(s.age>.45||p.id!==s.owner&&p.team!==w.fighters[s.owner]?.team)&&distance(p,s)<1.25&&Math.abs(p.y+.22-s.y)<1.2);
      if(victim){attachSticky(w,victim,s.owner,Math.max(2.4,s.life+1.2));w.bombs.splice(i,1);continue;}
      if(s.life>0)continue;
    }else{
      s.vy-=16*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
      if(s.kind==='sticky'){
        const foe=w.fighters.find(p=>p.hp>0&&p.respawnTimer<=0&&!p.stickyBomb&&p.id!==s.owner&&p.team!==w.fighters[s.owner]?.team&&distance(p,s)<1.0&&Math.abs(p.y+1-s.y)<1.25);
        if(foe){attachSticky(w,foe,s.owner,4.4);w.bombs.splice(i,1);continue;}
      }
    }
    const ground=!s.planted&&(s.y<.22||stageOf(w.stage).platforms.some(p=>supported(s.x,s.z,p)&&s.vy<0&&oldY>=p.top+.22&&s.y<=p.top+.22));
    const contact=!s.planted&&s.kind!=='sticky'&&w.fighters.some(p=>p.hp>0&&(s.kind!=='mortar'||p.id!==s.owner&&p.team!==w.fighters[s.owner]?.team)&&distance(p,s)<.65&&Math.abs(p.y+1-s.y)<1);
    if(s.kind==='sticky'&&ground){
      const nearFoe=w.fighters.find(p=>p.hp>0&&p.respawnTimer<=0&&!p.stickyBomb&&p.id!==s.owner&&p.team!==w.fighters[s.owner]?.team&&distance(p,s)<1.45&&Math.abs(p.y-s.y)<1.3);
      if(nearFoe){attachSticky(w,nearFoe,s.owner,4.4);w.bombs.splice(i,1);continue;}
      s.planted=true;s.vx=s.vy=s.vz=0;s.y=floorAt(stageOf(w.stage),s.x,s.z,oldY)+.22;s.life=3.2;s.age=0;emit(w,'stickyPlant',{x:s.x,y:s.y,z:s.z});continue;
    }
    if(ground||contact||s.life<=0){
      if(s.kind==='trap'){   // a bottle of living sand: it opens a quicksand pit where it lands (on the ground only), for 7 seconds, at most three at a time
        if(s.y<.7){const B=stageBounds(w),traps=w.zones.filter(z=>z.trap);if(traps.length>=3){const i=w.zones.indexOf(traps[0]);w.zones.splice(i,1);emit(w,'zoneGone',{id:traps[0].id});}
          const z={kind:'quicksand',x:clamp(s.x,-B.x+1,B.x-1),z:clamp(s.z,-B.z+.7,B.z-.7),r:1.8,r0:1.8,id:'trap'+w.nextCloud++,dyn:true,trap:true,life:7,owner:s.owner};w.zones.unshift(z);emit(w,'trapZone',{id:z.id,x:z.x,y:.1,z:z.z,r:z.r});}
        else emit(w,'cloud',{x:s.x,y:Math.max(.2,s.y),z:s.z,kind:'slow'});
      }else if(s.kind==='poison'||s.kind==='virus'||s.kind==='slow'){
        const radius=s.kind==='virus'?2.8:s.kind==='slow'?2.4:2.2;const life=s.kind==='virus'?7:s.kind==='slow'?4:5;w.clouds.push({id:w.nextCloud++,owner:s.owner,kind:s.kind,x:s.x,y:Math.max(.2,s.y),z:s.z,life,radius,tick:0});emit(w,'cloud',{x:s.x,y:Math.max(.2,s.y),z:s.z,kind:s.kind});
      }else{
        const mortar=s.kind==='mortar';
        emit(w,'explosion',{x:s.x,y:s.y,z:s.z,kind:s.kind});
        for(const p of w.fighters)if((!mortar||p.id!==s.owner&&p.team!==w.fighters[s.owner]?.team)&&distance(p,s)<(mortar?2.7:3)&&Math.abs(p.y+1-s.y)<2.8){const blocked=p.blocking;const damage=s.kind==='slow'?7:mortar?15:20;const connected=hit(w,s,p,damage,s.kind==='slow'?5:mortar?9:10,{kind:'bomb'});if(connected&&!blocked&&s.kind==='slow'){p.slowTime=5;emit(w,'slow',{id:p.id,x:p.x,y:p.y+1,z:p.z});}}
        for(const c of w.crates)if(c.hp>0&&distance(c,s)<(mortar?2.7:3))breakCrate(w,c,2);
        for(const pc of w.pieces)if(pc.state==='standing'&&distance(pc,s)<3+pc.r)hurtPiece(w,pc,s.kind==='slow'?10:45,{owner:s.owner,x:s.x,z:s.z});
      }
      w.bombs.splice(i,1);
    }
  }
  // Sticky bombs attached to fighters: tick down and explode right on the carrier (unblockable for whoever is wearing it!).
  for(const p of w.fighters)if(p.stickyBomb){
    if(p.hp<=0||p.respawnTimer>0){p.stickyBomb=null;continue;}
    p.stickyBomb.timer-=dt;p.stickyBomb.passCD=Math.max(0,(p.stickyBomb.passCD||0)-dt);
    if(p.stickyBomb.timer<=0){
      const sb=p.stickyBomb;p.stickyBomb=null;
      const bx=p.x,by=p.y+1.1,bz=p.z;
      emit(w,'explosion',{x:bx,y:by,z:bz,kind:'sticky',id:p.id});
      p.invuln=0;
      hit(w,{owner:sb.owner===p.id?-1:sb.owner,x:bx-p.fx*.2,y:by,z:bz-p.fz*.2,fx:-p.fx,fz:-p.fz},p,24,11,{kind:'bomb',guardBreak:true});
      for(const q of w.fighters)if(q!==p&&q.hp>0&&distance(q,p)<3&&Math.abs(q.y-p.y)<2.6)hit(w,{owner:sb.owner,x:bx,y:by,z:bz},q,18,9.5,{kind:'bomb'});
      for(const c of w.crates)if(c.hp>0&&distance(c,p)<3)breakCrate(w,c,2);
      for(const pc of w.pieces)if(pc.state==='standing'&&distance(pc,p)<3+pc.r)hurtPiece(w,pc,45,{owner:sb.owner,x:bx,z:bz});
    }
  }
  // Crew assists summoned via whistle: cook tosses meat, bombardier calls 3 mortars, vanguard charges across the arena.
  if(w.assists?.length){
    const B=stageBounds(w),stage=stageOf(w.stage);
    for(let i=w.assists.length-1;i>=0;i--){
      const a=w.assists[i],owner=w.fighters.find(f=>f.id===a.owner);a.t+=dt;
      if(a.role==='cookCrew'){
        while(a.step<2&&a.t>=.38+a.step*.42){
          const side=a.step?-.75:.75,mx=clamp(a.x+a.fx*(1.15+a.step*.95)-a.fz*side,-B.x+1,B.x-1),mz=clamp(a.z+a.fz*(1.15+a.step*.95)+a.fx*side,-B.z+1,B.z-1),my=floorAt(stage,mx,mz,a.y+.6);
          w.pickups.push({type:'meat',x:mx,y:my,z:mz,life:20});emit(w,'assistAct',{id:a.id,role:a.role,x:mx,y:my+.5,z:mz});a.step++;
        }
      }else if(a.role==='bombard'){
        while(a.step<3&&a.t>=.32+a.step*.3){
          const foe=owner?nearestFoe(w,owner):null,spread=(a.step-1)*1.35,side=a.step%2?.75:-.75;
          const tx=clamp((foe?foe.x:a.x+a.fx*7)+a.fx*spread*.4-a.fz*side,-B.x+1,B.x-1),tz=clamp((foe?foe.z:a.z+a.fz*7)+a.fz*spread*.4+a.fx*side,-B.z+1,B.z-1),ty=foe?foe.y:0,T=.82;
          if(foe)faceTarget(a,foe);
          w.bombs.push({id:w.nextBomb++,owner:a.owner,kind:'mortar',x:a.x,y:a.y+1.6,z:a.z,vx:(tx-a.x)/T,vy:(ty-(a.y+1.6)+8*T*T)/T,vz:(tz-a.z)/T,life:1.3});
          emit(w,'assistAct',{id:a.id,role:a.role,x:a.x,y:a.y+1.5,z:a.z});a.step++;
        }
      }else if(a.role==='vanguard'){
        if(a.t<.38){const foe=owner?nearestFoe(w,owner):null;if(foe){const d=distance(a,foe)||1;a.fx=(foe.x-a.x)/d;a.fz=(foe.z-a.z)/d;}}
        else if(a.t<1.26){
          if(a.phase!=='charge'){a.phase='charge';emit(w,'assistAct',{id:a.id,role:a.role,x:a.x,y:a.y+1,z:a.z});}
          a.x=clamp(a.x+a.fx*13.5*dt,-B.x+.8,B.x-.8);a.z=clamp(a.z+a.fz*13.5*dt,-B.z+.8,B.z-.8);a.y=floorAt(stage,a.x,a.z,a.y+.9);
          for(const q of w.fighters)if(q.hp>0&&q.id!==a.owner&&q.team!==a.team&&!a.hits.includes(q.id)&&distance(a,q)<1.35&&Math.abs(q.y-a.y)<1.5){
            a.hits.push(q.id);hit(w,{owner:a.owner,x:a.x-a.fx*.3,y:a.y+1,z:a.z-a.fz*.3,fx:a.fx,fz:a.fz},q,18,10.5,{kind:'shieldBash',guardBreak:true});
          }
          for(const c of w.crates)if(c.hp>0&&c.kind!=='anchor'&&!c.falling&&c.heldBy===null&&distance(a,c)<1.3&&Math.abs(c.y-a.y)<1.3)breakCrate(w,c,2);
        }else a.phase='cheer';
      }
      if(a.t>=a.dur){emit(w,'assistLeave',{id:a.id,role:a.role,x:a.x,y:a.y+.5,z:a.z});w.assists.splice(i,1);}
    }
  }
  const wind=stageOf(w.stage).waveKind==='sandstorm'&&w.waveTime>0?w.waveDir*3.6:0;
  for(let i=w.shots.length-1;i>=0;i--){
    const s=w.shots[i];s.life-=dt;s.age=(s.age||0)+dt;
    if(s.boomerang){   // out for `boomerang` seconds, then home in on the thrower; each leg can hit a target once
      const owner=w.fighters.find(f=>f.id===s.owner);
      if(s.age>=s.boomerang&&!s.returning){s.returning=true;s.hitIds=[];}
      if(s.returning&&owner){const dx=owner.x-s.x,dz=owner.z-s.z,d=Math.hypot(dx,dz)||1;s.vx=dx/d*s.speed*1.15;s.vz=dz/d*s.speed*1.15;if(d<.9){w.shots.splice(i,1);emit(w,'shieldCatch',{id:owner.id,x:owner.x,y:owner.y+1.2,z:owner.z});continue;}}
    }
    s.x+=s.vx*dt+wind*dt;s.z+=s.vz*dt;   // a sandstorm carries every shot along with the wind
    const target=w.fighters.find(q=>q.id!==s.owner&&q.team!==w.fighters[s.owner]?.team&&q.hp>0&&q.respawnTimer<=0&&!(s.hitIds||[]).includes(q.id)&&(s.ground?distance(q,s)<.6&&q.y<.9:distance(q,s)<.75&&Math.abs(q.y+1.1-s.y)<1.1));
    if(target&&s.pierce){if(hit(w,s,target,(s.damage??6)*s.boost,s.force??3.5,{kind:'shot',guardBreak:s.guardBreak}))riders(w,w.fighters.find(f=>f.id===s.owner)||s,target,s.rider,s.returning);s.hitIds.push(target.id);emit(w,'shotHit',{x:s.x,y:s.y,z:s.z,style:s.style});}
    else if(target){const blocked=target.blocking;if(hit(w,s,target,(s.damage??6)*s.boost,s.force??3.5,{kind:'shot'})&&!blocked){if(s.slow){target.slowTime=Math.max(target.slowTime,s.slow);emit(w,'slow',{id:target.id,x:target.x,y:target.y+1,z:target.z});}if(s.rider)riders(w,w.fighters.find(f=>f.id===s.owner)||s,target,s.rider,s.returning);}emit(w,'shotHit',{x:s.x,y:s.y,z:s.z,style:s.style});w.shots.splice(i,1);continue;}
    const shotPiece=w.pieces.find(pc=>pc.state==='standing'&&distance(pc,s)<pc.r+.35&&s.y<pc.h);
    if(shotPiece&&!s.pierce){hurtPiece(w,shotPiece,4*s.boost,{owner:s.owner,x:s.x-s.vx*.05,z:s.z-s.vz*.05});emit(w,'shotHit',{x:s.x,y:s.y,z:s.z});w.shots.splice(i,1);continue;}
    const crate=w.crates.find(c=>c.kind!=='anchor'&&c.hp>0&&!c.falling&&c.heldBy===null&&distance(c,s)<.75&&s.y<c.y+1.4);
    if(crate&&s.pierce&&!(s.crates||(s.crates=[])).includes(crate.id)){s.crates.push(crate.id);breakCrate(w,crate,1);emit(w,'shotHit',{x:s.x,y:s.y,z:s.z});}
    else if(crate&&!s.pierce){breakCrate(w,crate,1);emit(w,'shotHit',{x:s.x,y:s.y,z:s.z});w.shots.splice(i,1);continue;}
    const B=stageBounds(w);if(s.life<=0||(!s.boomerang&&(Math.abs(s.x)>B.x+.8||Math.abs(s.z)>B.z+.8)))w.shots.splice(i,1);
  }
  for(let i=w.props.length-1;i>=0;i--){const o=w.props[i];if(o.heldBy!==null){const p=w.fighters.find(p=>p.id===o.heldBy);if(p){o.x=p.x+p.fx*.3;o.z=p.z+p.fz*.3;o.y=p.y+2.15;}continue;}const oldY=o.y;o.life-=dt;o.age=(o.age||0)+dt;o.vy-=GRAVITY*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;const target=w.fighters.find(p=>p.hp>0&&p.id!==o.owner&&distance(p,o)<.8&&(o.kind==='mimicChest'?o.y>=p.y-.2&&o.y<=p.y+3:Math.abs(p.y+1-o.y)<1.2));const ground=o.y<.35||stageOf(w.stage).platforms.some(p=>supported(o.x,o.z,p)&&o.vy<0&&oldY>=p.top+.35&&o.y<=p.top+.35);const hitPiece=w.pieces.find(pc=>pc.state==='standing'&&distance(pc,o)<pc.r+.45&&o.y<pc.h+.5&&o.vx*o.vx+o.vz*o.vz>4);if(o.kind==='mimicChest'&&(target||hitPiece||ground||o.life<=0)){
      springPunch(w,o,target,o.owner);w.props.splice(i,1);continue;
    }
    if(target){hit(w,o,target,o.kind==='anchor'?26:o.kind==='chest'?20:o.kind==='barrel'?17:14,o.kind==='anchor'?14:o.kind==='chest'?11:8,{kind:'prop'});emit(w,'propBreak',{x:o.x,y:o.y,z:o.z,kind:o.kind});dropLoot(w,o.kind,o.x,o.z,o.y);w.props.splice(i,1);}else if(hitPiece){hurtPiece(w,hitPiece,18,{owner:o.owner,x:o.x-o.vx*.05,z:o.z-o.vz*.05});emit(w,'propBreak',{x:o.x,y:o.y,z:o.z,kind:o.kind});dropLoot(w,o.kind,o.x,o.z,o.y);w.props.splice(i,1);}else if(ground||o.life<=0){if(o.kind==='anchor'){emit(w,'anchorSlam',{x:o.x,y:.2,z:o.z});for(const p of w.fighters)if(p.hp>0&&p.id!==o.owner&&p.y<1&&distance(p,o)<2.1){const d=Math.max(.01,distance(p,o));hit(w,{owner:o.owner,x:o.x,z:o.z,fx:(p.x-o.x)/d,fz:(p.z-o.z)/d},p,10,9,{kind:'prop'});}}emit(w,'propBreak',{x:o.x,y:Math.max(.3,o.y),z:o.z,kind:o.kind});dropLoot(w,o.kind,o.x,o.z,o.y);w.props.splice(i,1);}}
  for(const p of w.fighters)if(p.sprung){p.sprung=false;emit(w,'spring',{id:p.id,x:p.x,y:p.y,z:p.z});}
  if(!w.bonus)updateStageHazards(w,dt);
  updatePieces(w,dt);
  for(let i=w.clouds.length-1;i>=0;i--){
    const c=w.clouds[i];c.life-=dt;c.tick-=dt;
    if(c.life<=0){w.clouds.splice(i,1);continue;}
    if(c.tick>0)continue;c.tick=.7;
    for(const p of w.fighters){
      if(p.hp<=0||p.respawnTimer>0||p.respawnProtection>0||distance(p,c)>=c.radius||Math.abs(p.y+1-c.y)>=2.8)continue;
      if(p.id!==c.owner&&w.fighters[c.owner]?.team===p.team)continue;
      if(p.blocking){emit(w,'guard',{x:p.x,y:p.y+1.3,z:p.z,id:p.id});continue;}
      if(c.kind==='slow'){p.slowTime=4;emit(w,'slow',{id:p.id,x:p.x,y:p.y+1,z:p.z});continue;}
      const damage=c.kind==='virus'?4:2;p.hp=Math.max(0,p.hp-damage);p.hurtTime=.35;p.hurtKind=c.kind;p.invuln=.18;
      emit(w,'dot',{id:p.id,x:p.x,y:p.y+1.2,z:p.z,damage});
      if(c.kind==='virus'){p.virusTime=2.6;p.slowTime=2;emit(w,'slow',{id:p.id,x:p.x,y:p.y+1,z:p.z});}
      else{p.poisonTime=3;p.poisonTick=0;emit(w,'poison',{id:p.id,x:p.x,y:p.y+1,z:p.z});}
    }
  }
  for(let i=w.pickups.length-1;i>=0;i--){
    const h=w.pickups[i];h.life-=dt;
    if(h.life<=0){w.pickups.splice(i,1);continue;}
    // Resolve after damage: food must not resurrect a defeated fighter or steal a stock.
    // Nearest eligible player wins; exact distance ties use stable player ID.
    const p=w.fighters.filter(p=>p.hp>0&&p.respawnTimer<=0&&Math.abs(p.y-(h.y||0))<1.2&&distance(p,h)<2.3&&
      (h.type==='spicyMeat'?p.grabbedBy===null&&p.grabbedTarget===null&&!p.carrying&&!p.knocked&&!p.skillTime&&!p.stun&&!p.mantle&&!p.climbing:
       h.type==='meat'?p.hp<(p.maxHp||100):h.type==='springBoots'||h.type==='beer'||h.type==='sword'||!p.item))
      .sort((a,b)=>distance(a,h)-distance(b,h)||a.id-b.id)[0];
    if(!p)continue;
    if(h.type==='spicyMeat'||h.type==='springBoots'){
      if(h.type==='spicyMeat'){
        p.spicyTime=2.5;p.spicyHits=[];p.attackTime=p.jumpBuffer=p.dodgeTime=p.parryWindow=0;
        p.comboQueued=p.blocking=p.running=false;p.counterWindow=0;
      }else p.bootTime=10;
      emit(w,'bonus',{id:p.id,item:h.type,x:p.x,y:p.y+1,z:p.z});
    }
    else if(h.type==='meat'){p.hp=Math.min(p.maxHp||100,p.hp+20);emit(w,'heal',{id:p.id,x:p.x,y:p.y+1,z:p.z});}
    else if(h.type==='beer'){p.attackBoost=1.55;p.attackBoostTime=8;emit(w,'power',{id:p.id,item:h.type,x:p.x,y:p.y+1,z:p.z});}
    // The power-up blade works like beer: it takes effect the moment it is picked up and never sits in the
    // item slot, so a fighter can still collect bombs and bottles while holding it.
    else if(h.type==='sword'){p.attackBoost=1.35;p.attackBoostTime=10;p.weapon='sword';emit(w,'ready',{id:p.id,item:h.type,x:p.x,y:p.y+1,z:p.z});}
    else{p.item=h.type;emit(w,'pickup',{id:p.id,item:h.type,x:p.x,y:p.y+1,z:p.z});}
    w.pickups.splice(i,1);
  }
  for(const p of w.fighters)if(p.hp<=0)cancelRecovery(p);
  if(w.fullPractice&&w.training&&!w.online){
    const player=w.fighters[0];
    if(player.hp>0&&!player.skillCD&&player.energy<player.energyMax)gainEnergy(w,player,player.energyMax);
  }
  // Wait for the last cinematic hit before awarding a round or spending a stock.
  if(!w.cinema)resolveDefeat(w);
}

// film: the ultimate that has just ended. The star of a K.O. then rises over the place where it hit (sx,sy,sz), which is in the picture, not over where he was thrown.
function resolveDefeat(w,film){
  if(w.bonus){
    if(w.time<=1e-8){
      w.time=0;w.winner=0;w.ended=true;emit(w,'end',{winner:0});
    }
    return;
  }
  if(w.stock)for(const p of w.fighters)if(p.hp<=0&&p.respawnTimer<=0&&p.lives>1){p.lives--;p.respawnTimer=.9;p.rushTime=0;p.armor=false;p.counterWindow=0;p.item=null;p.weapon=null;p.blocking=false;p.knocked=.5;p.attackTime=0;p.skillTime=0;emit(w,'lifeLost',{id:p.id,lives:p.lives,x:p.x,y:p.y+1,z:p.z});}
  const defeated=w.brawl?teamsAlive(w)<=1:w.fighters.some(p=>p.hp<=0&&p.respawnTimer<=0&&(!w.stock||p.lives<=1));
  if(defeated&&!w.training){
    const victim=w.fighters.find(p=>p.hp<=0&&!p.respawnTimer&&p.hurtTime>0&&p.knocked>0);
    if(victim)emit(w,'skyKO',{id:victim.id,x:victim.x,y:victim.y,z:victim.z,dir:Math.sign(victim.vx)||1,...(film?.end&&film.targets[0]===victim.id?{sx:film.tx,sy:film.ty,sz:film.tz}:{})});
  }
  if(defeated||w.time<=0)finishRound(w,defeated);
}
