// Which way a struck fighter flinches, and how that reaction is played. No DOM, no THREE: the core asks hitReaction() on every clean hit and
// stores the answer as plain JSON on the victim (flinch, flinchN, flinchX, flinchZ); the renderer turns that into a clip and a frame with
// flinchPose(), so a guest who missed the hit event still sees the right one. The clips are baked by tools/blender/tripo_flinch.py.
export const FLINCH={extreme:2,hold:5,last:13,stagger:16,guard:8};   // frame marks shared with tripo_flinch.py
const HOLD=.11,RISE=.17,GUARD=.2;                                    // seconds: extreme pose, recovery, jolt behind the guard
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>x*x*(3-2*x),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// What each move does to a victim it meets from the front. left / right: thrown to the victim's OWN left / right (a swing from the attacker's
// left to his right throws the man facing him to his left). Three jabs of a string always give three different answers.
const SWING={
  swordsman:{light:['left','right','low'],air:['left','right','low'],dash:'high',rush:'high',heavy:'low'},          // slash, back slash, falling cut; lunges end in a thrust
  guardian:{light:['left','right','high'],air:['left','right','low'],dash:'high',rush:'low',shieldBash:'stagger'},   // two cuts, then the buckler in the face
  brawler:{light:['high','right','left'],air:['high','right','low'],dash:'low',rush:'low',heavy:'high'},             // straight, hook, overhand; the lunging punch goes in low
  gunner:{light:['left','right','high'],air:['left','right','low'],dash:'high',rush:'right'},                        // pistol-whips
  cook:{light:['low','right','high'],air:['high','right','low'],dash:'high',rush:'low',heavy:['right','low','right','high']},   // front kick, roundhouse, high kick; the whirlwind sweeps one way
  stormcaller:{light:['left','right','low'],air:['left','right','low'],dash:'high',rush:'left'}
};
const SHOT={groundslash:'low',shield:'stagger',wind:'high',bolt:'high'};
const OTHER={slam:'low',upper:'high',bomb:'stagger',wave:'stagger',spring:'low',snowball:'low',rock:'low',crush:'low',monster:'stagger',prop:'high',cannon:'stagger',vent:'high',
  whirlwind:'left',fistStorm:'high',flameKick:'high',shieldQuake:'stagger',thunder:'stagger',barrage:'low'};

// Pure. `from` is the attacker, or the shot / bomb / hazard; (fx,fz) the direction the blow travels; info: kind, force, broke (went through a guard).
export function hitReaction(from,q,fx,fz,{kind='melee',force=0,broke=false}={}){
  const along=fx*q.fx+fz*q.fz,side=fx*q.fz-fz*q.fx;   // along>0: from behind; side>0: towards his own left
  if(along>.35)return 'back';
  if(broke)return 'stagger';
  if(Math.abs(side)>.75)return side>0?'left':'right';
  if(kind==='shot'){
    if(from.style!=='ball')return SHOT[from.style]||'high';
    return from.rider?.stun?'stagger':(from.id||0)%2?'left':'right';   // the heavy round rocks him; plain bullets clip one shoulder, then the other
  }
  const own=from.owner===undefined&&SWING[from.char]?.[kind];
  if(own){
    if(!Array.isArray(own))return own;
    const n=kind==='air'?from.airCombo:kind==='heavy'?from.multiHit:from.combo;
    return own[clamp(n||0,0,own.length-1)];
  }
  return OTHER[kind]||(force>=6?'stagger':'high');
}
// The state itself. Counting up is what restarts the clip, also when the same reaction comes twice.
export function setFlinch(q,name,fx=0,fz=0){
  q.flinch=name;q.flinchN=(q.flinchN||0)+1;q.flinchX=Math.round(fx*100)/100;q.flinchZ=Math.round(fz*100)/100;
}

// He is doing something of his own again: whatever is left of the reaction gives way at once.
export function acting(p){
  return p.attackTime>0||p.blocking||p.skillTime>0||Boolean(p.pendingSkill)||p.dodgeTime>0||p.recoveryTime>0||p.charge!=null||Boolean(p.carrying)||p.grabbedTarget!=null||
    p.tossTime>0||p.throwTime>0||Boolean(p.mantle)||p.climbing||p.running||!p.grounded&&p.vy>4&&p.jumps>0;
}

// `s` is the model's own memory; call every frame. Answers null when no reaction shows, else clip, frame and how the body sits:
// yaw (turn of the whole body), push (offset along the blow) and lower (0..1: how firmly the feet are kept on the floor `height` below him).
export function flinchPose(s,p,{dt=0,frozen=false,height=0}={}){
  const hit=p.flinchN!==undefined&&p.flinchN!==s.n&&(p.stun>0||p.hurtTime>0);s.n=p.flinchN;
  if(p.hp<=0||p.knocked>0||p.grabbedBy!==null||p.recoveryTime>0||p.freed&&!p.grounded||!p.flinch){s.on=false;return null;}
  const speed=Math.hypot(p.vx,p.vz),last=p.flinch==='stagger'?FLINCH.stagger:FLINCH.last;
  if(hit){
    const facing=Math.atan2(p.fx,p.fz),known=p.flinchX||p.flinchZ,back=p.flinch==='back',away=back?1:-1;
    const turn=known?wrap(Math.atan2(p.flinchX*away,p.flinchZ*away)-facing):0;
    Object.assign(s,{on:true,clip:p.flinch==='stagger'?'stagger':'flinch_'+p.flinch,frame:FLINCH.extreme,t:0,count:(s.count||0)+1,key:'',idle:0,speed,total:0,
      // Lined up with the blow (a blow straight from the side already has its own clip), a whip for the side clips, a little different each time.
      yaw:(Math.abs(turn)<.85?turn*.8:0)+(p.flinch==='left'?.3:p.flinch==='right'?-.3:0),x:p.flinchX||0,z:p.flinchZ||0});
    s.yaw+=s.count%2?.1:-.1;
  }
  if(!s.on)return null;
  // Between two online snapshots the numbers stand still, so run them on locally.
  const key=[p.stun,p.hurtTime,p.x,p.z].join();
  if(key!==s.key){s.key=key;s.idle=0;s.left=p.stun;s.rest=p.hurtTime;}
  else if(!frozen&&(s.idle+=dt)<.15){s.left=Math.max(0,s.left-dt);s.rest=Math.max(0,s.rest-dt);}
  if(!frozen)s.t+=dt;
  if(s.left<=0){   // in control again: the last frames only play out while he does nothing with it
    const moved=speed>1.2&&(speed>s.speed+.001||p.vx*s.x+p.vz*s.z<speed*.5);   // walking off, not just sliding on from the blow
    if(moved||acting(p)||s.rest<=0&&s.frame>=last-.5){s.on=false;return null;}
  }
  s.speed=speed;
  let goal;
  if(s.clip==='stagger'){   // two steps back need their time: spread over the stun, and over the rest of the hit when that is short
    const left=Math.max(s.left,s.rest-.08);s.total=Math.max(s.total,left);
    goal=left>0?FLINCH.extreme+(last-2-FLINCH.extreme)*(1-left/s.total):last;
  }else if(s.left>RISE)goal=s.t<HOLD?FLINCH.extreme+(FLINCH.hold-FLINCH.extreme)*smooth(s.t/HOLD):FLINCH.hold-.45*(1-Math.cos((s.t-HOLD)*11));   // a long stun keeps swaying in the held pose
  else goal=s.left>0?FLINCH.hold+(last-2-FLINCH.hold)*(1-s.left/RISE):last;
  if(!frozen&&!hit)s.frame+=clamp(goal-s.frame,-dt*40,dt*(s.left>0?60:30));
  const ease=1-smooth(clamp((s.frame-FLINCH.hold)/(last-1-FLINCH.hold),0,1));
  return {clip:s.clip,frame:s.frame,fresh:hit,yaw:s.yaw*ease,push:[s.x*.13*ease,s.z*.13*ease],lower:smooth(clamp((.8-height)/.35,0,1))};
}

// A blocked blow: frame of `guard_hit`, or null. Read from the hurt timer, which every blocked blow sets again.
export function guardJolt(s,p,{dt=0,frozen=false}={}){
  const on=p.hp>0&&p.hurtKind==='guard'&&p.knocked<=0&&p.grabbedBy===null&&p.attackTime<=0&&!p.pendingSkill&&p.skillTime<=0&&p.dodgeTime<=0;
  if(on&&p.hurtTime>(s.hurt??0)+.03)s.t=0;
  else if(s.t!==undefined&&!frozen)s.t+=dt;
  s.hurt=on?p.hurtTime:0;
  if(!on||s.t===undefined||s.t>=GUARD||!p.blocking&&p.hurtTime<=0){s.t=undefined;return null;}
  return FLINCH.extreme+(FLINCH.guard-FLINCH.extreme)*smooth(s.t/GUARD);
}
