// How each fighter holds and throws an opponent. One path per throw, used by the simulation (where the victim is) and by the renderer
// (how he hangs there): both read only the holder's state, so an online guest sees the same thing. Pure: no THREE, no DOM.
// The hands, feet and weapons that touch him are in the clips baked by tools/blender/tripo_throws.py; keep the two in step (frame 10 = release).
export const HOLD_TIME=2.2,LIFT_TIME=.25,BEAT_FRAME=10,LAST_FRAME=16;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>x*x*(3-2*x),mix=(a,b,k)=>a+(b-a)*k,DEG=Math.PI/180;

// Heights on each body (game units, standing) and how thick it is: `at` below is a place along the body, -1 the ankles, 0 the hips, 1 the shoulders.
export const BODY={
  swordsman:{ankle:.33,hip:1.97,shoulder:2.72},brawler:{ankle:.23,hip:1.06,shoulder:1.96},guardian:{ankle:.3,hip:1.98,shoulder:2.78},
  gunner:{ankle:.28,hip:1.57,shoulder:2.32},cook:{ankle:.29,hip:2.13,shoulder:3.04},stormcaller:{ankle:.25,hip:1.85,shoulder:2.72}
};
const along=(b,at)=>at<0?b.hip+at*(b.hip-b.ankle):b.hip+at*(b.shoulder-b.hip);

// The victim's place in the holder's own frame: f ahead, s to the side of his weapon hand, h above his feet, for the point `at` of the victim.
// He faces the holder. tilt: laid back by so many degrees (0 upright, 90 flat on his back, head away). turn / roll: degrees about the vertical / his own axis.
// Keys run over the time to the release: 0 the button, 1 the release. `body` moves the holder himself: spin (turns), and his hips by f and h while he leans by tilt.
// fall: what the flight starts from. flat: stretched out in the air (spear: and stays so, no somersault); deck: already slammed down, bouncing; otherwise upright.
const PATHS={
  swordsman:{hold:{f:0,h:4.08,at:.3,tilt:93},
    fwd:{fall:'spear',keys:[[.3,{f:.93,h:2.32,at:-1,tilt:66}],[.5,{f:.95,h:2.82,tilt:80}],[.75,{f:.92,h:2.92,tilt:83}],[1,{f:1.45,h:2.7,tilt:80}]],
      body:[[.16,{spin:0}],[.6,{spin:.5}],[1,{spin:1}]]},
    high:{fall:'flat',keys:[[.45,{f:.05,h:3.08,tilt:90}],[1,{f:-.05,h:4.3,tilt:92}]],body:[[.55,{h:0}],[1,{h:.22}]]}},
  guardian:{hold:{f:.04,s:.1,h:4.36,at:.15,tilt:92},
    fwd:{fall:'deck',keys:[[.3,{f:-.72,s:-.1,h:4.2,tilt:100}],[.65,{f:1.05,s:-.1,h:3.95,at:.3,tilt:84,turn:42}],[1,{f:1.75,s:0,h:.62,at:.25,tilt:74,turn:72}]]},
    high:{fall:'flat',keys:[[.3,{f:.3,s:0,h:3.75,tilt:88}],[.6,{f:.5,h:2.85,tilt:84}],[.76,{f:.48,h:2.75,tilt:86}],[1,{f:.1,h:4.45,tilt:92}]],body:[[.75,{h:0}],[1,{h:.2}]]}},
  brawler:{hold:{f:.82,h:2.12,at:-.05,tilt:13},
    fwd:{fall:'deck',keys:[[.3,{h:1.75,tilt:8}],[.6,{h:2.2,tilt:10}],[1,{f:.82,h:2.1,tilt:4}]],
      body:[[.28,{f:0,h:0,tilt:0}],[.62,{f:.35,h:1.5,tilt:14}],[1,{f:.55,h:-.1,tilt:66}],[1.35,{f:.5,h:.1,tilt:40}],[1.75,{f:.12,h:.25,tilt:8}],[2,{f:0,h:0,tilt:0}]]},
    high:{fall:'flat',keys:[[.3,{h:1.75,tilt:8}],[.6,{h:2.2,tilt:26}],[.8,{h:1.85,tilt:30}],[1,{f:.35,h:3.45,at:-.2,tilt:80}]],
      body:[[.22,{spin:0,h:0}],[.5,{spin:.5,h:.35}],[.82,{spin:1,h:0}],[1,{spin:1,h:.12}]]}},
  gunner:{hold:{f:1.06,h:2.98,at:.95,tilt:8},
    fwd:{keys:[[.35,{f:.98,h:3.02,tilt:3}],[.75,{f:1.2,h:2.98,tilt:2}],[1,{f:1.7,h:2.86,tilt:-6}]]},
    high:{fall:'flat',keys:[[.25,{f:1.12,h:2.95,tilt:6}],[.5,{f:1.2,h:2.5,at:0,tilt:34}],[1,{f:.5,h:4.6,tilt:88}]]}},
  cook:{hold:{f:1.5,h:3.12,at:-.05,tilt:90,turn:35},
    fwd:{free:true,keys:[[.25,{f:1.3,h:2.98}],[.42,{f:1.4,h:3.45,tilt:80}],[.7,{f:1.8,h:3.45,at:0,tilt:52,turn:12}],[1,{f:2.12,h:2.24,at:.2,tilt:18,turn:0}]],
      body:[[.38,{spin:0}],[.68,{spin:.5}],[.97,{spin:1}],[1,{spin:1}]]},
    high:{fall:'flat',keys:[[.25,{f:1.4,h:3.4,tilt:88}],[.6,{f:1.1,h:4.15,tilt:86,turn:15}],[1,{f:.85,h:4.2,at:0,tilt:92,turn:0}]],body:[[.7,{h:0}],[1,{h:.3}]]}},
  stormcaller:{hold:{f:2.1,h:2.55,at:0,tilt:24},
    fwd:{keys:[[.42,{f:1.8,h:3.0,tilt:38}],[.72,{f:2.1,h:2.9,tilt:28}],[1,{f:2.5,h:2.5,tilt:12}]]},
    high:{fall:'flat',keys:[[.45,{f:1.95,h:2.1,tilt:10}],[.76,{f:2.15,h:3.3,tilt:22}],[1,{f:1.95,h:4.6,tilt:58}]],body:[[.7,{h:0}],[1,{h:.18}]]}}
};
const FIELDS=['f','s','h','at','tilt','turn','roll','spin'],ZERO=Object.fromEntries(FIELDS.map(k=>[k,0]));
// Catmull-Rom through the keys; it starts from rest and, unlike the usual curve, leaves the last key at full speed: that is the throw.
function curve(keys,u){
  const n=keys.length;if(u<=keys[0][0])return keys[0][1];if(u>=keys[n-1][0])return keys[n-1][1];
  let i=0;while(i<n-2&&u>keys[i+1][0])i++;
  const [ta,a]=keys[i],[tb,b]=keys[i+1],h=tb-ta,x=(u-ta)/h,x2=x*x,x3=x2*x;
  const slope=(j,k)=>j===0?0:j===n-1?(keys[j][1][k]-keys[j-1][1][k])/(keys[j][0]-keys[j-1][0]):(keys[j+1][1][k]-keys[j-1][1][k])/(keys[j+1][0]-keys[j-1][0]);
  const out={};for(const k of FIELDS)out[k]=a[k]*(2*x3-3*x2+1)+slope(i,k)*h*(x3-2*x2+x)+b[k]*(3*x2-2*x3)+slope(i+1,k)*h*(x3-x2);return out;
}
const filled=(first,keys)=>{let last=first;return [[0,first],...keys.map(([u,v])=>[u,last={...last,...v}])];};
for(const c of Object.values(PATHS)){c.hold={...ZERO,...c.hold};for(const v of [c.fwd,c.high]){v.keys=filled(c.hold,v.keys);v.body=filled(ZERO,v.body||[[1,{}]]);}}
const pathOf=char=>PATHS[char]||PATHS.swordsman;

// `s` is where the holder is in all this: held (seconds since the grab), and, once he throws, t, release, T and high.
export const holdState=(p,extra=0)=>{const g=p.throwing;return {held:(g?g.held:HOLD_TIME-p.grabHoldTime)+(g?g.t:0)+extra,t:g?g.t+extra:null,release:g?.release,T:g?.T,high:Boolean(g?.high)};};
export function throwTimes(char,grab,high){const [f,h]=grab?.release||[.38,.36],release=high?h:f;return {release,T:release+(grab?.recover??.15)};}
export const throwFrame=(t,release,T)=>t<release?BEAT_FRAME*t/release:BEAT_FRAME+(LAST_FRAME-BEAT_FRAME)*Math.min(1,(t-release)/(T-release));
// From here on the swing stretches the victim out (clip `flung`); before it he struggles. The gunner and the storm caller never swing anybody,
// and on the way into the deck the limbs jolt forward again.
const STRETCH={swordsman:[.22,.4],guardian:[.25,.55],brawler:[9,.8],gunner:[9,.55],cook:[9,.6],stormcaller:[9,.5]};
export const isFlung=(char,s)=>{const u=s.t===null?0:s.t/s.release;return u>(STRETCH[char]||STRETCH.swordsman)[s.high?1:0]&&!(char==='guardian'&&!s.high&&u>.78);};
export const throwFall=(char,high)=>pathOf(char)[high?'high':'fwd'].fall||'upright';

// The holder's own body on top of his clip: turns, leaps and dives.
export function holderBody(char,s){
  if(s.t===null)return ZERO;
  const v=pathOf(char)[s.high?'high':'fwd'],u=s.t<s.release?s.t/s.release:1+(s.t-s.release)/(s.T-s.release),b=curve(v.body,Math.min(2,u));
  return u<1||v.body.at(-1)[0]>1?b:{...b,f:b.f*(2-u),h:b.h*Math.max(0,1-3*(u-1))**2,tilt:b.tilt*(2-u),spin:0};   // back on his heels once the victim is gone
}
// The victim: `x`,`y` are the simulation's position (ahead of the holder, above his feet); the rest is how he looks, in the holder's upright frame.
export function heldPlace(char,victim,s){
  const c=pathOf(char),b=BODY[victim]||BODY.swordsman,lift=smooth(clamp(s.held/LIFT_TIME,0,1)),v=s.t===null?null:c[s.high?'high':'fwd'];
  const p={...(v?curve(v.keys,Math.min(1,s.t/s.release)):c.hold)},start={...ZERO,f:1,h:b.hip,tilt:4};
  for(const k of FIELDS)p[k]=mix(start[k],p[k],lift);
  const own=v&&!v.free?holderBody(char,{...s,t:Math.min(s.t,s.release)}):ZERO;
  // Carried on the holder's body: leaned about his hips, moved with them, then turned with him.
  const H=BODY[char]?.hip??2,a=own.tilt*DEG,df=p.f,dh=p.h-H,f=own.f+df*Math.cos(a)+dh*Math.sin(a),h=own.h+H+dh*Math.cos(a)-df*Math.sin(a);
  const w=own.spin*2*Math.PI,out={f:f*Math.cos(w)-p.s*Math.sin(w),s:f*Math.sin(w)+p.s*Math.cos(w),h,at:along(b,p.at),tilt:(p.tilt+own.tilt)*DEG,turn:p.turn*DEG+w,roll:p.roll*DEG};
  // The simulation keeps today's chest height while holding and slides to the release point during the throw; the turn never swings his
  // position about (edges, decks and the camera would all feel it). The release point is where the last pose has his hips, within limits.
  const stand={x:.72,y:.15+1.05*lift};
  if(!v)return {...out,...stand};
  const k=smooth(clamp(s.t/s.release,0,1)),end=releasePoint(char,s.high);
  return {...out,x:mix(stand.x,end.x,k),y:mix(stand.y,end.y,k)};
}
const points={};
// Where the flight starts. High up or far ahead would carry him farther than the old throw did, so it is limited; arena-throws' test checks the landing.
function releasePoint(char,high){
  const key=char+high;if(points[key])return points[key];
  const c=pathOf(char)[high?'high':'fwd'],p=c.keys.at(-1)[1],deck=c.fall==='deck';
  return points[key]={x:deck?1.3:high?clamp(p.f,.35,.9):c.fall==='spear'?1.4:clamp(p.f,.8,1.15),y:deck?0:high?1.75:clamp(p.h-(p.at>.5?2.7:p.at<-.5?.4:2),.5,1.2)};
}
export const releaseAt=releasePoint;

// ---- Render side: works on the model objects it is given ----
// Guests get 20 snapshots a second: seconds to run the last known state on by.
export function throwClock(mem,p,dt,frozen){
  const key=p.throwing?'t'+p.throwing.t:p.grabbedTarget!==null?'h'+p.grabHoldTime:'';
  // The drawn clock may be ahead of the new state (a K.O. slows the fight, not the frames): it waits there instead of jumping back.
  const at=p.throwing?p.throwing.t:HOLD_TIME-p.grabHoldTime,same=key&&mem.key?.[0]===key[0]&&at>=mem.at;
  if(key!==mem.key){mem.extra=same?Math.max(0,mem.at+mem.extra-at):0;mem.key=key;mem.at=at;}else if(key&&!frozen)mem.extra=Math.min(.1,mem.extra+dt);
  return mem.extra;
}
// Called once, on a fresh model: remembers where the hips sit in the frame of the root bone, which the knockdown clips tip over with the whole body.
export function rigHips(g,char){
  let bone=null;g.root.traverse(o=>{if(!bone&&o.isBone)bone=o;});if(!bone||!g.actions.hold)return;
  g.pose('idle',0);g.root.updateMatrixWorld(true);
  const at=g.root.position.clone().set(0,BODY[char].hip,0);g.root.parent?.localToWorld(at);
  g.hips={bone,local:bone.worldToLocal(at)};
  g.stride.hold_walk=char==='cook'?2*.15*g.stride.walk*.6/(2*.18)/.5:g.stride.walk;   // he hops: one planted foot, half the cycle
}
export function poseHolder(body,char,s,facing,sink=0){
  const b=holderBody(char,s),H=BODY[char].hip,a=b.tilt*DEG,y=facing+b.spin*2*Math.PI,ahead=b.f-H*Math.sin(a);
  body.rotation.set(a,y,0,'YXZ');body.position.set(ahead*Math.sin(y),H+b.h-H*Math.cos(a)-sink,ahead*Math.cos(y));
}
export function poseVictim(m,p,holder,s,time){
  const at=heldPlace(holder.char,p.char,s),facing=Math.atan2(holder.fx,holder.fz),still=s.t===null?1:0;
  m.body.rotation.set(-at.tilt+.045*Math.sin(time*11)*still,facing+Math.PI+at.turn,at.roll+.05*Math.sin(time*7.3)*still,'YXZ');m.body.scale.set(1,1,1);
  const bob=holder.char==='stormcaller'?.09*Math.sin(time*3.1)*still:0,up=m.body.position.set(0,at.at,0).applyQuaternion(m.body.quaternion),sn=Math.sin(facing),cs=Math.cos(facing);
  up.set(holder.x+at.f*sn+at.s*cs-up.x-m.root.position.x,holder.y-(holder.sink||0)*.45+at.h+bob-up.y-m.root.position.y,holder.z+at.f*cs-at.s*sn-up.z-m.root.position.z);
}
// Handing the body from one driver to the next (standing -> held -> flying) without a pop: the hips go on from where they were seen last and are
// blended over to where the new driver has them. Runs last, on the finished pose, and remembers it for the next frame. (Blending from the old
// place, not adding a fading difference: the clip itself is still cross-fading, and its lying-down would count twice.)
export function carryOver(m,mode,dt,{skip=false,place=.2,turn=.2,even=false}={}){
  const h=m.glb?.hips;if(!h)return;
  const c=m.handover??={mode:null,at:null,t:9},root=m.root.position,read=()=>{h.bone.updateWorldMatrix(true,false);return {p:h.bone.localToWorld(h.local.clone()),q:h.bone.getWorldQuaternion(m.body.quaternion.clone())};};
  let now=read();
  if(skip){c.at=null;c.from=null;c.mode=mode;return;}
  if(c.mode!==mode&&c.at&&c.at.p.distanceTo(now.p)<4.5)Object.assign(c,{t:0,place,turn,even,from:c.at,root:root.clone()});
  else c.t+=dt;
  c.mode=mode;
  if(c.from&&c.t<Math.max(c.place,c.turn)){
    const x=Math.min(1,c.t/c.place),kp=c.even?x:smooth(x),kq=smooth(Math.min(1,c.t/c.turn));
    const to=c.from.p.clone().add(root).sub(c.root).lerp(now.p,kp),dq=c.from.q.clone().slerp(now.q,kq).multiply(now.q.clone().invert());
    m.body.position.add(root).sub(now.p).applyQuaternion(dq).add(to).sub(root);m.body.quaternion.premultiply(dq);
    now=read();
  }else c.from=null;
  c.at=now;
}
// The first frame of the flight after a throw: go on from the pose he was thrown in instead of folding up from a stand. Answers how long carryOver may
// take over the place: hands and boots hold him farther out than the simulation does, and giving that back early would brake him in mid-air.
export function thrownPose(s,down,fall){
  if(fall==='deck')Object.assign(s,{clip:'down_back',frame:13,air:.4,touched:true,flips:0});
  else if(fall!=='upright')Object.assign(s,{clip:'down_back',frame:8,air:.4,flips:fall==='spear'?0:s.flips});
  s.turn=1;down.clip=s.clip;down.frame=s.frame;down.pitch=s.flips?down.pitch:0;
  return {deck:.42,spear:.78,flat:.5,upright:.66}[fall];
}
