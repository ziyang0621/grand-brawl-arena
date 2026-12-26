// The level-3 ultimates as little films: for each of the six, a rhythm (time -> progress k), the caster's path and a list of shots
// with hard cuts. Everything here is a pure function of world.cinema and the frozen world, so host, guest and Node tests agree and a
// dropped frame or a late snapshot only changes which moment is shown. arena.js (runCinema, updateCamera) does the drawing.
import {EDGE,RAILS,floorUnder} from './arena-core.js';
import {stageOf,ventState} from './arena-roster.js';
import {FILMS} from './arena-films.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,RAD=Math.PI/180;
const EASE={l:t=>t,in:t=>t*t,out:t=>1-(1-t)*(1-t),io:t=>t*t*(3-2*t),whip:t=>1-(1-t)**4};

// ---- Rhythm: [u, k, ease into this key]. u runs 0..1 over the film. Every final blow lands at k = .82 and freezes
// there; k never reaches 1, because the last part of the 'ult' clip walks back to the ready stance and would spoil the closing pose. ----
export const FINAL=.82;
const RHYTHM=Object.fromEntries(Object.values(FILMS).map(f=>[f.kind,f.rhythm]));   // each film file brings its own
export const CINE_KINDS=Object.keys(RHYTHM);
export function cineK(kind,u){
  const keys=RHYTHM[kind]||RHYTHM.whirlwind;u=clamp(u,0,1);
  for(let i=1;i<keys.length;i++){const [b,kb,e='l']=keys[i],[a,ka]=keys[i-1];if(u<=b)return ka+(kb-ka)*EASE[e]((u-a)/(b-a));}
  return keys[keys.length-1][1];
}
// First moment at which the curve reaches k.
export function cineU(kind,k){let a=0,b=1;if(cineK(kind,1)<k)return 1;for(let i=0;i<40;i++){const m=(a+b)/2;if(cineK(kind,m)>=k)b=m;else a=m;}return b;}
const holdEnd=kind=>RHYTHM[kind].filter(q=>q[1]===FINAL).pop()[0];
// The impact frame: a moment after the blow lands (so its effects have opened) until the release.
export function cineHeld(kind,u){return u>=cineU(kind,FINAL)+.02&&u<holdEnd(kind);}
// Snapshots reach a guest 20 times a second; run his clock on between them, never backwards and never far ahead of the host.
export function cineClock(prev,t,dt,guest){return guest&&prev!=null&&t>=prev-.3?clamp(prev+dt,t,t+.25):t;}

// ---- Where the caster stands for the parts he does not move in: his own spot when that is a sensible distance, so nothing jumps when
// the fight resumes; otherwise the nearest free floor along the attack line. ----
const REACH={whirlwind:[2.2,3],shieldQuake:[2.3,3.2],fistStorm:[2.5,2.9],barrage:[4.2,5.8],flameKick:[1.9,3],thunder:[4.2,5.4]};
const polar=(p,a,r,y=p.y)=>({x:p.x+Math.sin(a)*r,y,z:p.z+Math.cos(a)*r});
const inStage=(p,m=.5)=>({...p,x:clamp(p.x,-EDGE.x+m,EDGE.x-m),z:clamp(p.z,-10.2+m,EDGE.zFront-m)});
function standing(c,p,stage,boxes,a0){
  const T={x:c.tx,y:c.ty,z:c.tz},[lo,hi]=REACH[c.kind]||[2,3],real=Math.hypot(c.x-c.tx,c.z-c.tz);
  if(real>=lo-.05&&real<=hi+.05)return {x:c.x,y:p?.y??c.ty,z:c.z};
  const r=clamp(real,lo,hi),ref=Math.max(p?.y??0,c.ty);
  let best=null,cost=1e9;
  for(const turn of [0,.3,-.3,.6,-.6,1,-1,1.5,-1.5,2.2,-2.2]){
    const q=polar(T,a0+turn,r),y=floorUnder(stage,q.x,q.z,ref),inside=inStage(q),off=Math.hypot(inside.x-q.x,inside.z-q.z);
    const hit=boxes.some(b=>!b.deck&&q.x>b.x0-.4&&q.x<b.x1+.4&&q.z>b.z0-.4&&q.z<b.z1+.4);
    const w=Math.abs(turn)+off*5+(y<0?20:Math.abs(y-(p?.y??0)))+(hit?4:0);
    if(w<cost){cost=w;best={x:inside.x,y:Math.max(0,y),z:inside.z};}
  }
  return best;
}
// The caster's position and facing at progress k.
export const castAt=(g,k)=>g.film.caster(g,k);
// Where the struck target is: every film throws him around in its own way.
export const foeAt=(g,k)=>g.film.foe(g,k);
const anchor=foeAt;
const foeBox=(g,k)=>{const V=anchor(g,k);return block(V.x,V.z,1.9,1.9,V.y,V.y+2.7);};

// ---- Things that can stand between the lens and the cast ----
const block=(x,z,w,d,y0,y1,extra)=>({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,y0,y1,...extra});
// Dressing of arena-stage.js without a body in the simulation, but in the way of a low lens: [x (both sides), z, width, depth, height].
const DRESSING={port:[[16.9,-4.2,1.6,.8,1.1],[16.9,1.2,1.6,.8,1.1],[16.9,6.6,1.6,.8,1.1],[16.35,9.75,1.1,1.1,.85]],desert:[[17.9,10.8,1.2,1.2,2.7]]};
export function cineBlocks(w){
  const s=stageOf(w.stage),out=[],c=w.cinema,cast=c?[c.id,c.targets[0]]:[];   // the lens follows the caster and the first target; further victims count as bystanders
  for(const d of s.platforms){
    if(d.style==='nest'){out.push(block(d.x,d.z,d.w,d.d,d.top-.25,d.top+.95,{deck:true}),block(d.x,d.z,.6,.6,0,d.top+1.6));continue;}
    out.push(block(d.x,d.z,d.w,d.d,0,d.top,{deck:true}));
    if(d.style==='crates')out.push(block(d.x+d.w*.3,d.z+d.d*.15,d.w*.32,d.w*.32,d.top-.05,d.top+.55));
    if(d.style==='ruin')for(const [x,h] of [[-.5,1.7],[.6,.9]])out.push(block(d.x+x*d.w*.35,d.z-d.d*.18,.8,.8,d.top,d.top+h));
    if(d.style==='hill')for(const [x,z] of [[-.3,.32],[.34,-.3]])out.push(block(d.x+x*d.w,d.z+z*d.d,1.5,1.5,0,d.top));
  }
  for(const [x,z,a,b,h] of DRESSING[w.stage]||[])out.push(block(x,z,a,b,0,h),block(-x,z,a,b,0,h));
  for(const z of s.zones||[])if(z.kind==='spring')out.push(block(z.x,z.z,2.3,2.3,0,.55));
  for(const p of w.pieces||[]){
    if(p.state!=='down')out.push(block(p.x,p.z,p.r*2.2,p.r*2.2,0,p.h,{prop:'piece'+p.id}));
    if(p.state==='down'&&p.fall!=='burst'||p.state==='falling')for(let i=.5;i<p.length+1;i++)out.push(block(p.x+p.dir.x*i,p.z+p.dir.z*i,1.3,1.3,0,p.fall==='burst'?p.h:1.5,{prop:'piece'+p.id}));
  }
  for(const q of w.crates||[])if(q.hp>0&&q.heldBy==null)out.push(block(q.x,q.z,1.2,1.2,q.y-.5,q.y+1.15,{prop:'crate'+q.id}));
  if(s.edge)RAILS.forEach((r,i)=>{if((w.rails?.[i]?.hp??2)>0)out.push(r.side?block(r.x,r.z,.6,r.length,0,1.15,{rail:true}):block(r.x,r.z,r.length,.6,0,1.15,{rail:true}));});
  for(const m of w.monsters||[])out.push(block(m.x,m.z,m.r*2,m.r*2,0,4));
  for(const v of s.vents||[])if(ventState(v,w.tick).phase==='erupt')out.push(block(v.x,v.z,v.r*2,v.r*2,0,3.8));
  for(const f of w.fighters)if(f.hp>0&&!cast.includes(f.id)){const hit=Boolean(c?.targets.includes(f.id)),r=hit?1:1.7;out.push(block(f.x,f.z,r,r,f.y,f.y+3.7,{prop:'fighter'+f.id,extra:f,hit}));}
  return out;
}
export function rayHits(a,b,box){   // does the segment a-b cross the box?
  let lo=0,hi=1;
  for(const [p,q,m,n] of [[a.x,b.x,box.x0,box.x1],[a.y,b.y,box.y0,box.y1],[a.z,b.z,box.z0,box.z1]]){
    const d=q-p;if(Math.abs(d)<1e-6){if(p<m||p>n)return false;continue;}
    const s=(m-p)/d,t=(n-p)/d;lo=Math.max(lo,Math.min(s,t));hi=Math.min(hi,Math.max(s,t));if(lo>hi)return false;
  }
  return true;
}

// ---- The shot lists. A shot starts at k (or `rel`: when the impact frame lets go) and lasts until the next one; every value is a number or
// [from, to]. az: degrees from the audience's side view, positive towards the caster (60 = over his shoulder), negative towards the target;
// d, h: distance and height of the lens; fwd: how far the caster's pose leans ahead of his feet; on: what it looks at (0 target .. 1 caster, followed live); ly: at which height; fov, roll in degrees.
// keep: who has to stay in the picture (A, B whole body, a, b head and chest, f the caster's face); last: only at the end of the shot; shake: strength at the cut. ----
// air: no wall, deck or prop nearer than this in front of the lens; body: the caster's hips count as well, not only head and boots.
// rise: share of the subject's height above the floor by which the lens climbs along (for leaps); side: degrees the lens may leave the audience's side
// (default 66; more only in front of an effect backdrop, since the stage has scenery on one side only).
export const SHOTS=Object.fromEntries(Object.values(FILMS).map(f=>[f.kind,f.shots]));
// One wide picture of everything, for players who asked for less motion.
const STILL={k:0,az:0,d:12,h:3.4,on:.4,ly:1.9,fov:36,roll:0,keep:'AB',top:1};
// Heights with the hair, in game units, measured on the 'ult' poses.
const TALL={swordsman:3.65,guardian:3.6,brawler:3.35,gunner:3.5,cook:3.8,stormcaller:3.55};
const SIDE=66;   // the lens stays within this many degrees of the audience's side, so there is always scenery behind the cast

const val=(v,s)=>Array.isArray(v)?lerp(v[0],v[1],s):v;
function basis(pos,look,roll){
  let fx=look.x-pos.x,fy=look.y-pos.y,fz=look.z-pos.z;const l=Math.hypot(fx,fy,fz)||1;fx/=l;fy/=l;fz/=l;
  const q=Math.hypot(fx,fz)||1e-6,rx=-fz/q,rz=fx/q,ux=-rz*fy,uy=rz*fx-rx*fz,uz=rx*fy,c=Math.cos(roll),s=Math.sin(roll);
  return {f:[fx,fy,fz],r:[rx*c+ux*s,uy*s,rz*c+uz*s],u:[ux*c-rx*s,uy*c,uz*c-rz*s]};
}
// Screen position (-1..1) of a world point seen by a view from cineView.
export function toScreen(v,p,aspect){
  const {f,r,u}=basis(v.pos,v.look,v.roll),x=p.x-v.pos.x,y=p.y-v.pos.y,z=p.z-v.pos.z,dot=a=>a[0]*x+a[1]*y+a[2]*z,depth=dot(f),h=Math.tan(v.fov*RAD/2);
  return {x:dot(r)/(depth*h*aspect),y:dot(u)/(depth*h),depth};
}
// The parts of the cast a shot promises to show.
const ahead=(A,n)=>n?{...A,x:A.x+Math.sin(A.yaw)*n,z:A.z+Math.cos(A.yaw)*n}:A;
export function subjects(g,shot,k,s=.5){
  if(shot.who)return shot.who(g,k);   // a film that tumbles its cast says itself which points have to stay in the picture
  const A=ahead(castAt(g,k),val(shot.fwd||0,EASE[shot.ease||'l'](s))),{T}=g,F=g.film?.foe&&foeAt(g,k),out=[],sway=(p,w,y)=>[{x:p.x+Math.cos(g.theta)*w,y:p.y+y,z:p.z-Math.sin(g.theta)*w},{x:p.x-Math.cos(g.theta)*w,y:p.y+y,z:p.z+Math.sin(g.theta)*w}];
  for(const who of shot.keep){
    if(who==='f')out.push({...A,y:A.y+g.tall*.93},{...A,y:A.y+g.tall*.66},...sway(A,.4,g.tall*.8));
    else if(who==='A'||who==='a')out.push({...A,y:A.y+g.tall+(shot.top||.1)},{...A,y:A.y+(who==='A'?.05:g.tall*.62)},...sway(A,who==='A'?.95:.5,g.tall*.72));
    else if(F)out.push({...F,y:F.y+2.8},{...F,y:F.y+(who==='B'?.05:.6)},...sway(F,who==='B'?1.05:.75,1.6));
    else out.push(k>=FINAL?{...polar(T,g.a0,-2.3),y:T.y+2.7}:{...polar(T,g.a0,-1.4),y:T.y+3.1},{...T,y:T.y+(who==='B'?.05:.6)},...sway(polar(T,g.a0,-1),who==='B'?1.1:.75,1.7));
  }
  if(shot.body)out.push(...sway(A,.45,g.tall*.35));
  return out;
}
function frame(g,shot,s,u,fix){
  const k=cineK(g.kind,u),e=EASE[shot.ease||'l'](s),A=ahead(castAt(g,k),val(shot.fwd||0,e)),{T}=g,on=val(shot.on,e),both=/a/i.test(shot.keep)&&/b/i.test(shot.keep);
  let az=val(shot.az,e)*fix.flip+fix.az;
  // Upright phone: look along the attack line, or both would be tiny. The side is chosen once per shot, so a sweep through 0 cannot flip it.
  if(g.aspect<1&&both&&!shot.tall)az=(val(shot.az,.4)*fix.flip+fix.az<0?-50:50)+az*.25;
  const side=(shot.side||SIDE)*RAD,d=val(shot.d,e),ground=Math.min(T.y,g.S.y),V=g.film?.look?.(g,k)||anchor(g,k),base=lerp(V.y,A.y,on);
  let yaw=clamp((shot.free?g.line:g.theta)+g.s*az*RAD,-side,side);
  // apart: at least this many degrees between the lens and the attack line, or the caster stands in front of the target when they fight up and down the stage
  if(shot.apart){const n=Math.round((yaw-g.a0)/Math.PI),line=g.a0+n*Math.PI,m=shot.apart*RAD;if(Math.abs(yaw-line)<m)yaw=line+(yaw<line?-m:m);}
  const look={x:lerp(V.x,A.x,on),y:base+val(shot.ly,e),z:lerp(V.z,A.z,on)};
  const pos={x:look.x+Math.sin(yaw)*d,y:ground+val(shot.h,e)+fix.h+(base-ground)*(shot.rise||0),z:look.z+Math.cos(yaw)*d};
  const own=shot.view?.(g,k,e);   // a film may place the lens itself; what settle() tries (turn, raise, step back) then works on that
  if(own){Object.assign(look,own.look);const x=own.pos.x-look.x,z=own.pos.z-look.z,r=Math.hypot(x,z),a=clamp(Math.atan2(x,z)+fix.az*RAD,-side,side);pos.x=look.x+Math.sin(a)*r;pos.y=own.pos.y+fix.h;pos.z=look.z+Math.cos(a)*r;}
  const m=fix.zoom;pos.x=look.x+(pos.x-look.x)*m;pos.y=Math.max(ground+.3,look.y+(pos.y-look.y)*m);pos.z=look.z+(pos.z-look.z)*m;
  if(shot.shake){const age=(u-g.beats.get(shot))*g.len,amp=age>=0?shot.shake[1]*Math.exp(-age*7):0;if(amp>.004){look.x+=Math.sin(age*83)*amp*.6;look.y+=Math.cos(age*97)*amp;}}
  return {pos,look,fov:own?own.fov:Math.min(72,val(shot.fov,e)*(g.aspect<1?1.32:1)),roll:own?own.roll*RAD:val(shot.roll,e)*g.s*RAD,k};
}
const inside=(q,edge)=>q.depth>.3&&Math.abs(q.x)<edge&&Math.abs(q.y)<.76;   // the black bars start at .78
// What is wrong with a placement of a shot: how much of the cast is hidden or outside the picture, and how far it is from the plan.
function judge(g,shot,u0,u1,fix){
  let bad=0;const seesFoe=/b/i.test(shot.keep);   // in the caster's own shots the target must not stand in the way
  for(const s of shot.last?[0,.1,.2,.35,.5,.75,1]:[0,.25,.5,.75,1]){
    const u=lerp(u0,u1,s),v=frame(g,shot,s,Math.min(u,u1-1e-4),fix),{pos}=v,A=(shot.keep==='b'||shot.clear)&&castAt(g,v.k),own=A&&block(A.x,A.z,shot.clear?1.25:1.5,shot.clear?1.25:1.5,A.y,A.y+g.tall);
    const still=seesFoe?g.solid:[...g.solid,foeBox(g,v.k)],pts=shot.last&&s>0&&s<1?[]:subjects(g,shot,v.k,s),boxes=A&&!shot.clear?[...still,own]:still;   // nor the caster in the target's; on a long pull-back only the lens itself is checked on the way
    for(const b of boxes)if((pts.length||!shot.last||!b.rail)&&pos.x>b.x0-.45&&pos.x<b.x1+.45&&pos.z>b.z0-.45&&pos.z<b.z1+.45&&pos.y>b.y0-.3&&pos.y<b.y1+.25)bad+=6;
    // air: no deck or rail this close in front of the lens, where it would be a blank wall across a part of the picture
    if(shot.air)for(const b of g.solid){const c={x:clamp(pos.x,b.x0,b.x1),y:clamp(pos.y,b.y0,b.y1),z:clamp(pos.z,b.z0,b.z1)},q=toScreen(v,c,g.aspect);if(q.depth>.1&&Math.abs(q.x)<1&&Math.hypot(c.x-pos.x,c.y-pos.y,c.z-pos.z)<shot.air)bad+=.6;}
    if(pos.z<-10.6&&(shot.free||!(shot.side>90)))bad+=6;
    if(pos.z>EDGE.zFront+.2&&pos.y<1.4&&g.edge&&(pts.length||!shot.last))bad+=.4;   // out over the water: look over the rail, not through it
    for(let i=0;i<pts.length;i++){const p=pts[i],boots=i%4===1&&/[AB]/.test(shot.keep[i>>2]);   // boots may be hidden by a crate, faces may not
      if(shot.clear&&i%4<2&&/b/i.test(shot.keep[i>>2])&&rayHits(pos,{x:lerp(pos.x,p.x,.94),y:lerp(pos.y,p.y,.94),z:lerp(pos.z,p.z,.94)},own))bad+=1;   // `clear`: both are promised, so he must not cover his victim's face either
      if(boxes.some(b=>(!boots||b.rail)&&rayHits(pos,{x:lerp(pos.x,p.x,.94),y:lerp(pos.y,p.y,.94),z:lerp(pos.z,p.z,.94)},b)))bad+=1;}
  }
  return bad;
}
function fits(g,shot,u0,u1,fix){
  for(const s of shot.last?[1]:[0,.25,.5,.75,1]){
    const u=Math.min(lerp(u0,u1,s),u1-1e-4),v=frame(g,shot,s,u,fix);
    if(subjects(g,shot,v.k,s).some(p=>!inside(toScreen(v,p,g.aspect),.9)))return false;
  }
  return true;
}
const FIXES=[];
for(const flip of [1,-1])for(const az of [0,-14,14,-28,28,-46,46,-70,70])for(const h of [0,.8,1.8,3.2,5,7.5])for(const near of [1,.8])FIXES.push({flip,az,h,near,cost:(flip<0?1.3:0)+Math.abs(az)/22+h*.55+(near<1?.5:0)});
FIXES.sort((a,b)=>a.cost-b.cost);
function settle(g,shot,u0,u1){
  let best=null,least=1e9;
  for(const f of FIXES){
    if(f.cost>=least)break;
    const fix={flip:f.flip,az:f.az,h:f.h,zoom:f.near};
    let whole=fits(g,shot,u0,u1,fix);
    for(let i=0;i<26&&!whole;i++){fix.zoom*=1.06;whole=fits(g,shot,u0,u1,fix);}
    const w=f.cost+(whole?0:8)+(fix.zoom>1.5?(fix.zoom-1.5)*.6:0)+judge(g,shot,u0,u1,fix)*2.5;
    if(w<least){least=w;best=fix;}
  }
  // Whatever still stands in front of the cast after all that is taken off the set for this shot, as long as it is a prop and not the stage itself.
  best.hide=new Set();
  for(let i=0;i<=8;i++){
    const u=Math.min(lerp(u0,u1,i/8),u1-1e-4),v=frame(g,shot,i/8,u,best),{pos}=v,legs=p=>[.12,.36].map(h=>({x:p.x,y:p.y+g.tall*h,z:p.z})),
      pts=[...subjects(g,shot,v.k,i/8),.../a/i.test(shot.keep)?legs(castAt(g,v.k)):[],.../b/i.test(shot.keep)?legs(foeAt(g,v.k)):[]];   // a chest before the hips is no picture either, though no reason to move the lens
    // a bystander on the lens side of the cast is a giant in the foreground
    const near=pts.length?Math.min(...pts.map(p=>toScreen(v,p,1).depth)):val(shot.d,.5)+2;
    for(const b of g.boxes)if(b.prop&&(b.extra&&toScreen(v,{x:b.extra.x,y:b.y0+1.8,z:b.extra.z},1).depth<near+(b.hit?-1.2:.2)||pos.x>b.x0-.45&&pos.x<b.x1+.45&&pos.z>b.z0-.45&&pos.z<b.z1+.45&&pos.y<b.y1+.25||
      pts.some(p=>rayHits(pos,{x:lerp(pos.x,p.x,.94),y:lerp(pos.y,p.y,.94),z:lerp(pos.z,p.z,.94)},b))))best.hide.add(b.prop);
  }
  return best;
}
// Everything about one ultimate that does not change while it plays. Each shot is fitted once, the first time it is needed or by cineWarm.
export function cinePlan(w,aspect,still=false){
  const c=w.cinema,p=w.fighters.find(f=>f.id===c.id),T={x:c.tx,y:c.ty,z:c.tz};
  let a0=Math.hypot(c.x-c.tx,c.z-c.tz)>.15?Math.atan2(c.x-c.tx,c.z-c.tz):Math.atan2(-(p?.fx??1),-(p?.fz??0));
  const boxes=cineBlocks(w),S=standing(c,p,w.stage,boxes,a0);
  a0=Math.atan2(S.x-T.x,S.z-T.z);
  // The struck target reels straight back from the caster (runCinema poses him), so his head is well behind the spot he stands on.
  const V=polar(T,a0,-.85);
  // The audience's side view: at right angles to the attack line, on the +z side. When the attack runs up or down the stage there are
  // two such views, both edge-on: take the one towards midstage and turn it at most 40 degrees.
  const side=Math.abs(Math.sin(a0))>.25?(Math.sin(a0)<0?1:-1):T.x>0?-1:1;
  let theta=a0+side*Math.PI/2;theta=Math.atan2(Math.sin(theta),Math.cos(theta));const line=theta;   // for shots marked `free`: the true side view, also when the attack runs up or down the stage
  if(Math.cos(theta)<0)theta=Math.sign(Math.sin(theta)||1)*Math.PI/2;
  theta=clamp(theta,-40*RAD,40*RAD);
  const film=FILMS[c.kind],dir={x:c.dx??-Math.sin(a0),z:c.dz??-Math.cos(a0)};   // dir: the way the rush came
  const g={kind:c.kind,char:c.char,film,len:c.T,tall:TALL[c.char]||3.5,T,V,S,dir,in0:Math.atan2(-dir.x,-dir.z),
    O:{x:c.ox??S.x,y:c.oy??S.y,z:c.oz??S.z},H:{x:c.hx??S.x,y:c.hy??S.y,z:c.hz??S.z},E:c.end||T,stage:w.stage,a0,theta,line,s:Math.sin(a0-theta)<0?-1:1,boxes,solid:boxes.filter(b=>!b.extra),aspect,edge:Boolean(stageOf(w.stage).edge),beats:new Map()};
  // Bystanders near the action leave the set for the whole film: untouched beside a cannon blast they would look immune, and pop in and out between shots.
  g.off=new Set(boxes.filter(b=>b.extra&&!b.hit&&Math.min(Math.hypot(b.extra.x-T.x,b.extra.z-T.z),Math.hypot(b.extra.x-S.x,b.extra.z-S.z))<5).map(b=>b.prop));
  const list=(still?[film?.still||STILL]:SHOTS[c.kind]||[STILL]).map(q=>q.tall&&aspect<1?{...q,...q.tall}:q);   // tall: what an upright picture does differently; its az is meant literally
  const cuts=list.map(q=>q.rel?holdEnd(c.kind):q.k?cineU(c.kind,q.k):0);
  g.shots=list.map((shot,i)=>{const u0=cuts[i],u1=cuts[i+1]??1;if(shot.shake)g.beats.set(shot,Math.max(u0,cineU(c.kind,shot.shake[0])));return {shot,u0,u1,fix:null};});
  // A film may ask where the lens is, to aim things at it (view: null with reduced motion, whose one picture may stand still), and where a point lies in the picture.
  g.lens=u=>cineView(g,u);g.view=still?null:g.lens;g.onScreen=(view,p)=>toScreen(view,p,aspect);
  return g;
}
const fixOf=(g,q)=>q.fix||(q.fix=settle(g,q.shot,q.u0,q.u1));
// Fit one more shot; called once per frame behind the splash card, so a phone never pays for the whole film in one frame. A shot that is needed earlier is fitted on the spot.
export function cineWarm(g){const q=g.shots.find(q=>!q.fix);if(q)fixOf(g,q);return Boolean(q);}
export function cineView(g,u){
  let i=g.shots.length-1;while(i>0&&u<g.shots[i].u0)i--;
  const {shot,u0,u1}=g.shots[i],fix=fixOf(g,g.shots[i]),still=shot===STILL||shot===g.film?.still&&!shot.view;   // the one wide picture stands; a still with a lens of its own cuts along
  return {...frame(g,shot,clamp((u-u0)/(u1-u0),0,1),still?1e-4:u,fix),shot:i,hide:g.off.size?new Set([...g.off,...fix.hide]):fix.hide};
}
