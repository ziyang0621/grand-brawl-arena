// Which running clip a fighter on his feet shows, and which frame of it: start, run, skid to a stop, turn back, walk.
// Render only and pure: it reads the fight state (also from an online snapshot) and answers with a clip and a frame.
// The clips are baked by tools/blender/tripo_gait.py; steps are scrubbed by the ground covered, so planted boots do not slide.
export const GAIT={start:9,push:.36,brake:14,turn:12,turnHold:3};   // frame marks; push = share of a run cycle the start covers
const FPS=24,smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);},wrap=x=>(x%1+1)%1;

// `s` is the model's own memory. `o`: dt (0 while the picture is frozen), travelled (ground covered this frame), stride (per clip),
// phase (where the last stride left off). Returns null when standing: the caller goes on to idle.
export function groundGait(s,p,{dt=0,travelled=0,stride,phase=0,walking=false,blocked=false}={}){
  const speed=Math.hypot(p.vx||0,p.vz||0),along=speed>.01?(p.vx*p.fx+p.vz*p.fz)/speed:1;
  const fast=p.running||p.spicyTime>0;
  // `walk` only counts while a direction is held, so it tells a released stick from a short gap, also between two snapshots.
  const input=p.walk!==s.walk;s.walk=p.walk;s.idle=input||s.idle===undefined?0:s.idle+dt;s.ran=(s.ran??9)+dt;
  const held=p.running||s.idle<.09,turned=s.fx!==undefined&&s.fx*p.fx+s.fz*p.fz<-.5,before=s.speed||0;
  // A snapshot can bring the last step and the release together: the fallen speed tells. Burnt-out chili only slows him to a walk.
  const stopped=!input||!s.hot&&speed<before*.9;
  s.fx=p.fx;s.fz=p.fz;s.speed=speed;s.hot=p.spicyTime>0;
  if(!s.mode){s.phase=phase;s.slow=0;s.stuck=0;s.top=0;}
  s.top=Math.max(s.top||0,speed);
  let move=travelled<2?travelled:0;
  const go=(mode,phase)=>{s.mode=mode;s.t=0;s.d=0;if(phase!==undefined)s.phase=wrap(phase);};
  const running=s.mode==='run'||s.mode==='start'||s.mode==='turn';
  // Pushing against a wall (which takes his speed to 0): run on the spot instead of hanging in the air in mid-stride.
  if(running&&dt>0){s.stuck=fast&&held&&move<Math.max(speed,6)*dt*.25?(s.stuck||0)+dt:0;if(s.stuck>.08)move=6*dt;}

  // ---- transitions
  if(turned&&before>7&&held&&(running||s.mode==='brake'||s.mode===''&&s.ran<.12))go('turn');
  else if(s.mode==='brake'){
    if(fast&&held)go(speed>7||s.ran<.2?'run':'start');else if(input)go('walk');else if(s.t*FPS>=GAIT.brake)go('');
  }else if(fast&&held){
    if(!running){
      // Only a real start gets the push-off: coming out of a jump or after a gap in the input he is still up to speed.
      if(speed>9.5||s.ran<.2&&speed>5)go('run');
      else{
        // From a walk the foot that is on the deck pushes, from where it stands.
        const other=s.mode==='walk'&&s.phase<.5,at=s.mode==='walk'?wrap(s.phase*2)/2/.6:0;
        go('start');s.other=other;s.d=Math.max(0,(at-.5)*.3)*stride.run;
      }
    }
  }else if(running){
    // Skid only out of a real run; let go in the first step and he simply stands.
    if(!held||!fast&&stopped)go(s.top>9&&p.terrain!=='ice'&&p.terrain!=='quicksand'?'brake':'');else go('walk');
  }else if(!walking)go('');
  if(!s.mode&&walking)go('walk');
  if(blocked&&s.mode==='start')go('run');   // no room for the push-off
  if(!s.mode)return null;

  // ---- advance and answer
  s.t+=dt;
  if(s.mode==='turn'){
    if(s.t*FPS>=GAIT.turnHold&&along>0)s.d+=move;
    const k=s.d/(GAIT.push*stride.run);
    if(k<1){
      s.ran=0;s.phase=wrap(GAIT.push*(k-1));
      const hold=Math.min(GAIT.turnHold,s.t*FPS);
      return {clip:'turn_skid',frame:hold+(GAIT.turn-GAIT.turnHold)*k,phase:s.phase,fade:.04,skid:s.t<.16&&p.terrain!=='ice'?1:0,yaw:1.1*(1-smooth(s.t/.17))};
    }
    const over=s.d-GAIT.push*stride.run;go(fast?'run':'walk',0);move=over;
  }
  if(s.mode==='start'){
    s.d+=move;const k=s.d/(GAIT.push*stride.run),half=s.other?.5:0;
    if(k<1){s.ran=0;s.phase=wrap(half+GAIT.push*(k-1));return {clip:s.other?'run_start_b':'run_start',frame:GAIT.start*k,phase:s.phase,fade:.06,skid:0,yaw:0};}
    move=s.d-GAIT.push*stride.run;go('run',half);
  }
  if(s.mode==='brake'){
    const k=Math.max(0,1-s.t/.24);
    return {clip:'brake',frame:Math.min(GAIT.brake,s.t*FPS),phase:s.phase,fade:.045,skid:speed>1?Math.max(.3,k):0,yaw:0,opens:true};
  }
  let clip='walk';
  if(s.mode==='run'){
    s.ran=0;
    // Wading or slowed down there is no speed to fly on: the same stride at a walk.
    s.slow=blocked?.3:s.stuck>0?0:speed<6.4?Math.min(.3,s.slow+dt):speed>7.2?0:s.slow;
    if(s.slow<.25)clip='run';
  }
  s.phase=wrap(s.phase+move/stride[clip]);
  return {clip,frame:s.phase*(clip==='run'?16:24),phase:s.phase,fade:clip==='run'?.08:.12,skid:0,yaw:0};
}
// Something else took over (a blow, a jump, a guard): the next stride starts afresh.
export function leaveGait(s,dt){s.mode='';s.ran=(s.ran??9)+dt;s.speed=0;s.fx=undefined;s.walk=undefined;}

// Steps in a guard. guard_walk goes along the line of the fight, guard_side across it (to his weapon side); a clip runs backwards for the other way,
// moved by its duty so that the same boot is in the air at the same moment. Mixed in the right shares, the boot on the deck goes back exactly as
// fast as the body goes on, whichever way that is. ahead, across: how far he came since the last frame, seen from his drawn body, which a guard
// turns to the audience. What the two leave over belongs to the stance itself, for the moment in which he changes his mind.
export function guardSteps(s,{ahead,across,stride,dt=0,fresh=false}){
  const duty=stride.guardDuty,a=ahead/stride.guard_walk,b=across/stride.guard_side,n=Math.abs(a)+Math.abs(b),turn=x=>((x%1)+1)%1;
  if(fresh)s.x=s.y=s.phase=0;
  if(n>1e-6){
    if(!fresh&&a*s.x+b*s.y<0){s.x=-s.x;s.y=-s.y;s.phase=turn(duty-s.phase);}   // right about: the same clips from the same frame, run the other way
    if(fresh)s.phase=duty<.6?.25:(Math.abs(a)>Math.abs(b)?a>0:b<0)?.8:.3;   // the boot on the side he goes to is already in the air, both are where the stance has them
    const k=fresh?1:1-Math.exp(-dt*16);s.x+=(a/n-s.x)*k;s.y+=(b/n-s.y)*k;s.phase=turn(s.phase+n);
  }
  const at=way=>way<0?turn(duty-s.phase):s.phase,walk=Math.abs(s.x),side=Math.abs(s.y);
  return {walk:{share:walk,frame:at(s.x)*16},side:{share:side,frame:at(s.y)*16},rest:Math.max(0,1-walk-side)};
}
// A step over the deck as he sees it: ahead of his drawn body (turned by yaw, 0 looks along +z), and across it to his weapon side.
export const bodyWay=(x,z,yaw)=>({ahead:x*Math.sin(yaw)+z*Math.cos(yaw),across:x*Math.cos(yaw)-z*Math.sin(yaw)});
