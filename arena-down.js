// How a knocked fighter falls, hits the deck, lies there and gets up. Render only: it reads the fight state (also from an online
// snapshot) and answers with a clip, a frame and a turn of the body. The clips are baked by tools/blender/tripo_down.py.
import {GRAVITY,RISE_TIME} from './arena-core.js';
export const DOWN={contact:12,still:22,up:40,collapse:28};   // frame marks shared by down_back and down_front; collapse is its own clip
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>x*x*(3-2*x);
const airLeft=(p,ground)=>{const h=Math.max(0,p.y-ground);return Math.max(0,(p.vy+Math.sqrt(p.vy*p.vy+2*GRAVITY*h))/GRAVITY);};
// Height the body turns about in a somersault, as a share of the model's height, by frame: standing, folded, almost down.
const middle=f=>f<4?.5:f<8?.5-.14*(f-4)/4:.36-.22*Math.min(1,(f-8)/4);

// Where he will come down: the deck or floor below the spot the flight leads to.
function floorUnderPath(s,p,floorAt){
  if(!floorAt)return p.y<(s.base??0)-.2?0:s.base??0;   // floorAt answers -99 past an open edge
  const t=airLeft(p,floorAt(p.x,p.z,p.y));
  return floorAt(p.x+p.vx*t,p.z+p.vz*t,p.y+p.vy*p.vy/(2*GRAVITY)*(p.vy>0));
}

// `s` is the model's own memory. Call every frame, also while the fighter is on his feet: that is how the deck height under him is known.
export function downPose(s,p,{dt=0,frozen=false,still=false,sky=false,floorAt=null}={}){
  const dead=p.hp<=0;
  if(p.grounded)s.base=p.y;
  if(p.grabbedBy!==null||p.recoveryTime>0||!dead&&(p.knocked<=0||p.freed)){s.on=false;return null;}
  const ground=floorUnderPath(s,p,floorAt);
  const moved=s.at?Math.hypot(p.x-s.at[0],p.z-s.at[1]):0;s.at=[p.x,p.z];
  if(s.on&&dead&&p.grounded&&moved>3){Object.assign(s,{touched:true,loose:false,floor:1,flip:1,turn:1});if(s.clip!=='collapse')s.frame=DOWN.still;}   // washed over the edge and put back on the floor
  const hit=p.hurtTime>(s.hurt??0)+.03;s.hurt=p.hurtTime;
  const speed=Math.hypot(p.vx,p.vz),facing=Math.atan2(p.fx,p.fz);
  if(!s.on){
    Object.assign(s,{on:true,clip:'down_back',frame:0,air:0,floor:0,touched:p.grounded,loose:false,fell:false,slow:false,turn:0,yaw:facing,flip:0,flips:0,flipTime:1,key:'',k:0,left:0,idle:0});
    const left=p.grounded?0:airLeft(p,ground),pushed=speed>.3,back=!pushed||(p.vx*p.fx+p.vz*p.fz)/speed<=.25;
    if(pushed){   // away from the blow: on to the back, or on to the face when it came from behind
      s.clip=back?'down_back':'down_front';s.yaw=Math.atan2(back?-p.vx:p.vx,back?-p.vz:p.vz);
    }
    if(dead&&left<.24&&p.y>-.2){   // beaten on his feet: topples away from the blow; the knees give way when nothing pushes him back
      if(pushed&&back)s.slow=true;else s.clip='collapse';
    }else if(!still&&ground>-50&&left>(p.thrownTime>0?.45:.62)){s.flips=1;s.flipTime=Math.max(.3,left-.1);}
  }else if(hit&&!p.grounded&&!s.touched)s.air=Math.min(s.air,.11);   // struck again in the air: fold up once more
  if(sky){   // the finishing blow sends him to the horizon (skyKO in arena.js moves and spins him): curled up, never landing
    if(s.clip==='collapse')s.clip='down_back';
    s.frame+=clamp(6-s.frame,-dt*70,dt*70);s.turn=Math.min(1,s.turn+dt/.12);s.floor=0;s.flip=1;
    return {clip:s.clip,frame:s.frame,yaw:facing+wrap(s.yaw-facing)*smooth(s.turn),pitch:0,pivot:0,landed:false};
  }
  // Between two online snapshots the numbers stand still, so run them on locally.
  const key=[p.knocked,p.y,p.vy,p.grounded].join();
  if(key!==s.key){s.key=key;s.idle=0;s.k=p.knocked;s.left=p.grounded?0:airLeft(p,ground);}
  else if(!frozen&&(s.idle+=dt)<.15){s.k=Math.max(0,s.k-dt);s.left=Math.max(0,s.left-dt);}   // longer than that and the match is on hold
  if(!frozen)s.turn=Math.min(1,s.turn+dt/.12);
  if(s.clip==='collapse'){
    if(!frozen)s.frame=Math.min(DOWN.collapse,s.frame+dt*36);
    const landed=s.frame>=24&&!s.fell;s.fell=s.frame>=24;
    return {clip:s.clip,frame:s.frame,yaw:facing+wrap(s.yaw-facing)*smooth(s.turn),pitch:0,pivot:0,landed};
  }
  let landed=false,goal;
  if(p.grounded){
    if(!s.touched||s.loose){landed=!s.slow;s.floor=0;}
    s.touched=true;s.loose=false;
    if(!frozen)s.floor+=dt;
    const rising=!dead&&s.k<RISE_TIME;
    goal=rising?DOWN.still+(DOWN.up-DOWN.still)*(1-s.k/RISE_TIME):s.slow?DOWN.still:Math.min(DOWN.still,DOWN.contact+s.floor*50);
  }else{
    if(!frozen)s.air+=dt;
    if(s.slow)goal=DOWN.contact;
    else if(s.touched){s.loose=true;goal=DOWN.contact+2;}               // bounced off the deck: still flat, limbs loose
    else if(p.y<-.2)goal=6;                                             // past the edge, falling out of sight
    else goal=s.left>.14?Math.min(8,Math.max(s.air*20,8*s.air/(s.air+s.left-.14))):8+4*(1-s.left/.14);   // folds up over the whole flight, opens out for the landing
  }
  if(!frozen){
    const before=s.frame;s.frame+=clamp(goal-s.frame,-dt*70,dt*(s.slow&&s.frame<DOWN.contact?30:s.slow?50:120));
    if(s.slow&&before<DOWN.contact&&s.frame>=DOWN.contact)landed=true;
    if(s.flips&&s.flip<1)s.flip=Math.min(1,s.flip+(s.touched?dt*8:Math.max(dt/s.flipTime,dt*(1-s.flip)/Math.max(dt,s.left-.04))));   // whatever shortens the flight, he comes down the right way up
  }
  const angle=s.flips&&s.flip<1?Math.PI*2*smooth(s.flip)*(s.clip==='down_back'?-1:1):0;
  const up=smooth(clamp((s.frame-DOWN.still)/(DOWN.up-DOWN.still),0,1));
  return {clip:s.clip,frame:s.frame,yaw:facing+wrap(s.yaw-facing)*smooth(s.turn)*(1-up),pitch:angle,pivot:middle(s.frame),landed};
}
