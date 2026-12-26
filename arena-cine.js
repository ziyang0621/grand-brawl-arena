// The level-3 ultimates as little films: for each of the six, a rhythm (time -> progress k), the caster's path and a list of shots
// with hard cuts. Everything here is a pure function of world.cinema and the frozen world, so host, guest and Node tests agree and a
// dropped frame or a late snapshot only changes which moment is shown. arena.js (runCinema, updateCamera) does the drawing.
import {EDGE,RAILS,floorUnder} from './arena-core.js';
import {stageOf,ventState} from './arena-roster.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,RAD=Math.PI/180;
const EASE={l:t=>t,in:t=>t*t,out:t=>1-(1-t)*(1-t),io:t=>t*t*(3-2*t),whip:t=>1-(1-t)**4};

// ---- Rhythm: [u, k, ease into this key]. u runs 0..1 after the splash card (2.75 s). Every final blow lands at k = .82 and freezes
// there; k never reaches 1, because the last part of the 'ult' clip walks back to the ready stance and would spoil the closing pose. ----
export const FINAL=.82;
const passes=(from,to,n,last)=>Array.from({length:n},(_,i)=>{const a=from+(to-from)*i/n,w=(to-from)/n;return [[a+w*.62,last*(i+1)/n-.004,'out'],[a+w,last*(i+1)/n]];}).flat();
const RHYTHM={
  // stop and go: a dash, a held follow-through, six times; then a breath before the flick of the blade
  whirlwind:[[0,0],[.1,.012],...passes(.1,.6,6,.78),[.685,.80,'io'],[.70,.82,'in'],[.81,.82],[1,.92,'out']],
  // crouch, spring, a long hang at the top of the leap, then the crash
  shieldQuake:[[0,0],[.1,.12,'io'],[.21,.285,'out'],[.37,.335],[.435,.50,'in'],[.55,.60,'out'],[.64,.78,'io'],[.675,.82,'in'],[.79,.82],[1,.92,'out']],
  // a flurry that keeps speeding up, one long coil, one punch
  fistStorm:[[0,0],[.09,.05,'io'],[.30,.30,'in'],[.50,.72],[.655,.79,'out'],[.68,.82,'in'],[.80,.82],[1,.92,'out']],
  // single shots, then faster and faster, silence while she takes aim
  barrage:[[0,0],[.12,.115,'io'],[.29,.25],[.42,.45,'in'],[.53,.745],[.665,.795,'out'],[.685,.82,'in'],[.79,.82],[1,.92,'out']],
  // an even drum roll of kicks, a deep crouch, and a long rise
  flameKick:[[0,0],[.06,.02],[.52,.76],[.61,.795,'out'],[.645,.82,'in'],[.735,.82],[1,.92,'out']],
  // the storm gathers, strikes in gusts, then goes quiet before the last bolt
  thunder:[[0,0],[.17,.155,'io'],[.25,.35],[.31,.37],[.38,.53],[.42,.55],[.48,.72],[.665,.772],[.69,.82,'in'],[.80,.82],[1,.92,'out']]
};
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
export function cineClock(prev,t,dt,guest){return guest&&prev!=null&&t>=prev-.2?clamp(prev+dt,t,t+.08):t;}

// ---- Where the caster stands for the parts he does not move in: his own spot when that is a sensible distance, so nothing jumps when
// the fight resumes; otherwise the nearest free floor along the attack line. ----
const REACH={whirlwind:[2.2,3],shieldQuake:[2.3,3.2],fistStorm:[2.5,2.9],barrage:[4.2,5.8],flameKick:[1.5,1.5],thunder:[3.6,5]};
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
// The caster's position and facing at progress k. Angles are measured around the target, starting at his own side.
const STAR=[0,3.45,.55,3.75,.85,3.35,0].map((a,i)=>a+(i>5?Math.PI*2:0));   // the corners of the swordsman's six dashes; the last one ends where he stands
export const LANDED=.6;   // from here on the guardian has stepped back from the crater
export function castAt(g,k){
  const {kind,T,S,a0}=g,look=(p,q=T)=>Math.atan2(q.x-p.x,q.z-p.z);
  if(kind==='whirlwind'){
    if(k<.78){const n=k/.78*6,i=Math.min(5,Math.floor(n)),f=n-i,A=i===0?S:polar(T,a0+STAR[i],2.3),B=i===5?S:polar(T,a0+STAR[i+1],2.3);
      const p={x:lerp(A.x,B.x,f),y:lerp(A.y,B.y,f),z:lerp(A.z,B.z,f)},side=Math.sin(Math.PI*f)*.55,d=Math.hypot(B.x-A.x,B.z-A.z)||1;
      // pass beside the target, not through him
      return {...inStage({x:p.x+(B.z-A.z)/d*side,y:p.y,z:p.z-(B.x-A.x)/d*side}),yaw:look(A,B)};}
    return {...S,yaw:g.theta+Math.PI-g.s*.55};   // his back to the lens, the blade hanging out to the side
  }
  if(kind==='shieldQuake'){
    if(k<LANDED){const v=clamp((k-.12)/.38,0,1),L=polar(T,a0,1.35),p={x:lerp(S.x,L.x,v),z:lerp(S.z,L.z,v)};
      return {...p,y:lerp(S.y,T.y,v)+4.4*Math.sin(Math.PI*v),yaw:look(S)};}
    return {...S,yaw:look(S)};
  }
  if(kind==='flameKick'){
    // Half round the target, behind him as the lens sees it, and back again: his face is always towards the audience. The last kick carries him up the pillar of fire.
    const swing=(1-Math.cos(Math.min(k,.76)/.76*Math.PI*2))/2,p=inStage(polar(T,a0+g.s*Math.PI*swing,lerp(2.5,1.5,clamp(k/.07,0,1))));
    const crouch=Math.max(0,1-Math.abs(k-.782)/.022)*.22;   // the clip's deep crouch dips the boots under the floor
    return {...p,y:T.y+crouch+2.8*Math.sin(clamp((k-.8)/.1,0,1)*Math.PI/2),yaw:look(p)};
  }
  return {...S,yaw:look(S)};
}

// ---- Things that can stand between the lens and the cast ----
const block=(x,z,w,d,y0,y1,extra)=>({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,y0,y1,...extra});
// Dressing of arena-stage.js without a body in the simulation, but in the way of a low lens: [x (both sides), z, width, depth, height].
const DRESSING={port:[[16.9,-4.2,1.6,.8,1.1],[16.9,1.2,1.6,.8,1.1],[16.9,6.6,1.6,.8,1.1],[16.35,9.75,1.1,1.1,.85]],desert:[[17.9,10.8,1.2,1.2,2.7]]};
export function cineBlocks(w){
  const s=stageOf(w.stage),out=[],c=w.cinema,cast=c?[c.id,c.targets[0]]:[];   // the lens follows the caster and the first target; further victims count as bystanders
  for(const d of s.platforms){
    if(d.style==='nest'){out.push(block(d.x,d.z,d.w,d.d,d.top-.25,d.top+.95,{deck:true}),block(d.x,d.z,.6,.6,0,d.top+1.6));continue;}
    out.push(block(d.x,d.z,d.w,d.d,0,d.top,{deck:true}));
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
export const SHOTS={
  whirlwind:[
    {k:0,az:-22,d:[5.2,4.5],h:.7,on:1,ly:2.5,fov:34,roll:5,keep:'a',ease:'out'},
    {k:.013,az:[-12,10],d:8.2,h:1.3,on:.6,ly:1.7,fov:38,roll:-7,keep:'ab'},
    {k:.26,az:40,d:7.4,h:.7,on:.55,ly:1.8,fov:42,roll:8,keep:'ab'},
    {k:.52,az:[-30,-44],d:8.6,h:6,on:.5,ly:1.2,fov:38,roll:-9,keep:'ab'},
    {k:.779,az:46,d:[5.6,4.9],h:1.1,on:.05,ly:1.5,fov:34,roll:0,keep:'b'},
    {k:.805,az:0,d:[10,9.6],h:1.5,on:.45,ly:1.95,fov:34,roll:0,keep:'AB',top:.1}],
  shieldQuake:[
    {k:0,az:-22,d:[5.4,4.7],h:.5,on:1,ly:2.3,fov:36,roll:-4,keep:'a',ease:'out'},
    {k:.13,az:-20,d:5.4,h:.35,on:[.85,1],ly:1.9,fov:52,roll:5,keep:'a'},
    {k:.287,az:20,d:2.8,h:13,on:.72,ly:1.2,fov:40,roll:[-10,12],keep:'aB'},
    {k:.345,az:4,d:9,h:.5,on:.25,ly:1.8,fov:38,roll:0,keep:'b',shake:[.5,.35]},
    {k:LANDED,az:-16,d:[5.2,4.2],h:2.2,on:1,fwd:[1.15,.25],ly:[2.2,2.5],fov:34,roll:0,keep:'a',ease:'out'},
    {k:.80,az:6,d:[11,10.4],h:1,on:.4,ly:2.5,fov:40,roll:0,keep:'AB',top:1.8,shake:[.82,.2]},
    {rel:1,az:30,d:[6.4,5.8],h:.35,on:1,ly:2.7,fov:54,roll:-6,keep:'a',top:1.6,ease:'out'}],
  fistStorm:[
    {k:0,az:-24,d:[5,4.2],h:.9,on:1,ly:2.35,fov:33,roll:-4,keep:'a',ease:'out'},
    {k:.05,az:62,d:[6.8,5.5],h:3,on:.3,ly:1.7,fov:36,roll:3,keep:'ab',ease:'in'},
    {k:.30,az:22,d:[7.2,5.8],h:.45,on:.42,ly:2,fov:40,roll:-7,keep:'ab',ease:'in'},
    {k:.52,az:[-26,-12],d:[8.8,7.4],h:5.4,on:.45,ly:1.5,fov:36,roll:6,keep:'ab',ease:'in'},
    {k:.72,az:-26,d:[5,4],h:.5,on:1,ly:2.25,fov:34,roll:-8,keep:'a',ease:'l'},
    {k:.79,az:[-14,0],d:[6,11.6],h:[.8,1.8],on:[.6,.45],ly:[2,1.9],fov:36,roll:0,keep:'AB',last:true,ease:'out',shake:[.82,.3]}],
  barrage:[
    {k:0,az:-30,d:[4.8,4.3],h:.4,on:1,ly:2.6,fov:40,roll:-7,keep:'a',top:.5},
    {k:.17,az:-14,d:4.6,h:.35,on:1,ly:[3,9],fov:46,roll:-7,keep:'',ease:'io'},
    {k:.27,az:[2,12],d:11.5,h:9,on:.35,ly:1.1,fov:36,roll:6,keep:'AB'},
    {k:.50,az:-38,d:[6.8,6],h:.5,on:0,ly:1.7,fov:42,roll:-5,keep:'b',shake:[.5,.22]},
    {k:.735,az:-52,d:[4.4,3.5],h:2.2,on:1,ly:2.6,fov:32,roll:0,keep:'a',ease:'out'},
    {k:.80,az:4,d:[11,11.6],h:2,on:.36,ly:2.6,fov:38,roll:0,keep:'AB',shake:[.82,.35]},
    {rel:1,az:-26,d:[5.6,5],h:.7,on:1,ly:2.45,fov:36,roll:4,keep:'a',top:.4,ease:'out'}],
  flameKick:[
    {k:0,az:-24,d:[5.2,4.5],h:.5,on:1,ly:2.45,fov:36,roll:6,keep:'a'},
    {k:.02,az:[-34,50],d:7,h:[1.4,2.6],on:.4,ly:1.9,fov:40,roll:-6,keep:'ab',ease:'io'},
    {k:.38,az:[50,-30],d:6.8,h:[4.4,1.4],on:.4,ly:1.8,fov:40,roll:[8,-3],keep:'ab',ease:'io'},
    {k:.76,az:2,d:[5,4.1],h:.35,on:1,ly:2.2,fov:36,roll:-6,keep:'a',ease:'l'},
    {k:.80,az:[-14,20],d:[8.4,9.6],h:[.45,3.6],on:.55,ly:[2,2.2],fov:42,roll:[5,0],keep:'AB',top:.4,ease:'io',shake:[.82,.22]}],
  thunder:[
    {k:0,az:-22,d:[4.7,4.1],h:.35,on:.97,ly:3.75,fov:56,roll:-6,keep:'a',top:2.1,ease:'out'},
    {k:.155,az:[2,8],d:11.4,h:1.2,on:.4,ly:2.9,fov:42,roll:11,keep:'AB',top:2},
    {k:.45,az:44,d:[6.2,5.3],h:.8,on:0,ly:1.6,fov:40,roll:-9,keep:'b',shake:[.45,.12]},
    {k:.722,az:-48,d:[4.8,3.2],h:2.6,on:1,ly:2.8,fov:30,roll:0,keep:'f',ease:'l'},
    {k:.773,az:0,d:[12,12.8],h:1.8,on:.4,ly:3,fov:40,roll:0,keep:'AB',ease:'out',shake:[.82,.25]},
    {rel:1,az:-24,d:[6.4,5.8],h:.6,on:1,fwd:.8,ly:2,fov:38,roll:-5,keep:'A',ease:'out'}]
};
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
  const A=ahead(castAt(g,k),val(shot.fwd||0,EASE[shot.ease||'l'](s))),{T}=g,out=[],sway=(p,w,y)=>[{x:p.x+Math.cos(g.theta)*w,y:p.y+y,z:p.z-Math.sin(g.theta)*w},{x:p.x-Math.cos(g.theta)*w,y:p.y+y,z:p.z+Math.sin(g.theta)*w}];
  for(const who of shot.keep){
    if(who==='f')out.push({...A,y:A.y+g.tall*.93},{...A,y:A.y+g.tall*.66},...sway(A,.4,g.tall*.8));
    else if(who==='A'||who==='a')out.push({...A,y:A.y+g.tall+(shot.top||.1)},{...A,y:A.y+(who==='A'?.05:g.tall*.62)},...sway(A,who==='A'?.95:.5,g.tall*.72));
    else out.push(k>=FINAL?{...polar(T,g.a0,-2.3),y:T.y+2.7}:{...polar(T,g.a0,-1.4),y:T.y+3.1},{...T,y:T.y+(who==='B'?.05:.6)},...sway(polar(T,g.a0,-1),who==='B'?1.1:.75,1.7));
  }
  return out;
}
function frame(g,shot,s,u,fix){
  const k=cineK(g.kind,u),e=EASE[shot.ease||'l'](s),A=ahead(castAt(g,k),val(shot.fwd||0,e)),{T}=g,on=val(shot.on,e),both=/a/i.test(shot.keep)&&/b/i.test(shot.keep);
  let az=val(shot.az,e)*fix.flip+fix.az;
  // Upright phone: look along the attack line, or both would be tiny. The side is chosen once per shot, so a sweep through 0 cannot flip it.
  if(g.aspect<1&&both)az=(val(shot.az,.4)*fix.flip+fix.az<0?-50:50)+az*.25;
  const yaw=clamp(g.theta+g.s*az*RAD,-SIDE*RAD,SIDE*RAD),d=val(shot.d,e),ground=Math.min(T.y,g.S.y);
  const look={x:lerp(g.V.x,A.x,on),y:lerp(T.y,A.y,on)+val(shot.ly,e),z:lerp(g.V.z,A.z,on)};
  const pos={x:look.x+Math.sin(yaw)*d,y:ground+val(shot.h,e)+fix.h,z:look.z+Math.cos(yaw)*d};
  const m=fix.zoom;pos.x=look.x+(pos.x-look.x)*m;pos.y=Math.max(ground+.3,look.y+(pos.y-look.y)*m);pos.z=look.z+(pos.z-look.z)*m;
  if(shot.shake){const age=(u-g.beats.get(shot))*2.75,amp=age>=0?shot.shake[1]*Math.exp(-age*7):0;if(amp>.004){look.x+=Math.sin(age*83)*amp*.6;look.y+=Math.cos(age*97)*amp;}}
  return {pos,look,fov:Math.min(72,val(shot.fov,e)*(g.aspect<1?1.32:1)),roll:val(shot.roll,e)*g.s*RAD,k};
}
const inside=(q,edge)=>q.depth>.3&&Math.abs(q.x)<edge&&Math.abs(q.y)<.76;   // the black bars start at .78
// What is wrong with a placement of a shot: how much of the cast is hidden or outside the picture, and how far it is from the plan.
function judge(g,shot,u0,u1,fix){
  let bad=0;const still=/b/i.test(shot.keep)?g.solid:[...g.solid,g.body];   // in the caster's own shots the target must not stand in the way
  for(const s of shot.last?[0,.1,.2,.35,.5,.75,1]:[0,.25,.5,.75,1]){
    const u=lerp(u0,u1,s),v=frame(g,shot,s,Math.min(u,u1-1e-4),fix),{pos}=v,A=shot.keep==='b'&&castAt(g,v.k);
    const pts=shot.last&&s>0&&s<1?[]:subjects(g,shot,v.k,s),boxes=A?[...still,block(A.x,A.z,1.5,1.5,A.y,A.y+g.tall)]:still;   // nor the caster in the target's; on a long pull-back only the lens itself is checked on the way
    for(const b of boxes)if((pts.length||!shot.last||!b.rail)&&pos.x>b.x0-.45&&pos.x<b.x1+.45&&pos.z>b.z0-.45&&pos.z<b.z1+.45&&pos.y>b.y0-.3&&pos.y<b.y1+.25)bad+=6;
    if(pos.z<-10.6)bad+=6;
    if(pos.z>EDGE.zFront+.2&&pos.y<1.4&&g.edge&&(pts.length||!shot.last))bad+=.4;   // out over the water: look over the rail, not through it
    for(let i=0;i<pts.length;i++){const p=pts[i],boots=i%4===1&&/[AB]/.test(shot.keep[i>>2]);   // boots may be hidden by a crate, faces may not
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
    const u=Math.min(lerp(u0,u1,i/8),u1-1e-4),v=frame(g,shot,i/8,u,best),{pos}=v,pts=subjects(g,shot,v.k,i/8);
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
  let theta=a0+side*Math.PI/2;theta=Math.atan2(Math.sin(theta),Math.cos(theta));
  if(Math.cos(theta)<0)theta=Math.sign(Math.sin(theta)||1)*Math.PI/2;
  theta=clamp(theta,-40*RAD,40*RAD);
  const g={kind:c.kind,char:c.char,tall:TALL[c.char]||3.5,T,V,S,body:block(V.x,V.z,1.9,1.9,T.y,T.y+2.7),a0,theta,s:Math.sin(a0-theta)<0?-1:1,boxes,solid:boxes.filter(b=>!b.extra),aspect,edge:Boolean(stageOf(w.stage).edge),beats:new Map()};
  const list=still?[STILL]:SHOTS[c.kind]||[STILL];
  const cuts=list.map(q=>q.rel?holdEnd(c.kind):q.k?cineU(c.kind,q.k):0);
  g.shots=list.map((shot,i)=>{const u0=cuts[i],u1=cuts[i+1]??1;if(shot.shake)g.beats.set(shot,Math.max(u0,cineU(c.kind,shot.shake[0])));return {shot,u0,u1,fix:null};});
  return g;
}
const fixOf=(g,q)=>q.fix||(q.fix=settle(g,q.shot,q.u0,q.u1));
// Fit one more shot; called once per frame behind the splash card, so a phone never pays for the whole film in one frame. A shot that is needed earlier is fitted on the spot.
export function cineWarm(g){const q=g.shots.find(q=>!q.fix);if(q)fixOf(g,q);return Boolean(q);}
export function cineView(g,u){
  let i=g.shots.length-1;while(i>0&&u<g.shots[i].u0)i--;
  const {shot,u0,u1}=g.shots[i],fix=fixOf(g,g.shots[i]);
  return {...frame(g,shot,clamp((u-u0)/(u1-u0),0,1),shot===STILL?1e-4:u,fix),shot:i,hide:fix.hide};
}
