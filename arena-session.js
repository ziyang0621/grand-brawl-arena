// Small, transport-independent rules used by the PeerJS host and regression tests.
export function neutralInput(){return {x:0,z:0,guard:false};}
// Invalidates late loader/connection callbacks after cancellation or a retry.
export class ConnectionAttempt{
  constructor(){this.version=0;this.pending=false;}
  begin(){if(this.pending)return null;this.pending=true;return ++this.version;}
  current(token){return token===this.version;}
  finish(token){if(this.current(token))this.pending=false;}
  cancel(){this.version++;this.pending=false;}
}
export function cleanInput(input={}){
  const axis=value=>typeof value==='number'&&Number.isFinite(value)?Math.max(-1,Math.min(1,value)):0;
  return {x:axis(input?.x),z:axis(input?.z),guard:input?.guard===true};
}
export class InputLease{
  constructor(timeout=500){this.timeout=timeout;this.clear();}
  clear(){this.input=neutralInput();this.lastReceived=-Infinity;}
  receive(input,now){this.input=cleanInput(input);this.lastReceived=now;}
  read(now){return now-this.lastReceived<this.timeout?{...this.input}:neutralInput();}
}
export function sameRound(world,message){return Number.isInteger(message.round)&&message.round===(world.round||0);}
export function voteRematch(world,playerId,round){
  if(!world.ended||round!==(world.round||0)||![0,1].includes(playerId))return false;
  world.rematchVotes??=[false,false];world.rematchVotes[playerId]=true;
  return world.rematchVotes.every(Boolean);
}

// ---- Dropped links. All times are performance.now()-style milliseconds passed in by the caller, so the rules run in plain Node tests. ----
export const HOLD_MS=45000,RESUME_MS=1600,SILENCE_MS=8000,STALL_MS=2500;
// The match waits for a seat to come back: idle -> waiting (frozen, up to HOLD_MS) -> resuming (a short 'get ready') -> idle, or waiting -> expired.
export class LinkHold{
  constructor(limit=HOLD_MS,grace=RESUME_MS){this.limit=limit;this.grace=grace;this.clear();}
  clear(){this.phase='idle';this.until=0;}
  begin(now){if(this.phase!=='waiting'){this.phase='waiting';this.until=now+this.limit;}}   // a second failure while waiting does not restart the clock
  resume(now){if(this.phase==='waiting'){this.phase='resuming';this.until=now+this.grace;}}
  tick(now){
    if(this.phase==='waiting'&&now>=this.until){this.clear();return 'expired';}
    if(this.phase==='resuming'&&now>=this.until)this.clear();
    return this.phase;
  }
  get active(){return this.phase!=='idle';}
  seconds(now){return this.active?Math.max(0,Math.ceil((this.until-now)/1000)):0;}
}
// A WebRTC channel can stay 'open' for half a minute after the other side is gone, so both ends ping and count silence themselves.
// If this page was itself stalled (a sleeping phone, a long model load), queued messages have not been read yet: allow a moment before judging.
export class LinkWatch{
  constructor(silence=SILENCE_MS,stall=STALL_MS){this.silence=silence;this.stall=stall;this.start(0);}
  start(now){this.heardAt=now;this.checkedAt=now;}
  heard(now){this.heardAt=now;}
  lost(now){
    if(now-this.checkedAt>this.stall)this.heardAt=Math.max(this.heardAt,now-this.silence+this.stall);
    this.checkedAt=now;return now-this.heardAt>=this.silence;
  }
}
export function retryDelay(attempt){return [400,1500,2500][attempt]??4000;}
// Who may take the second seat: the first guest; anyone with the room code while the seat is held; the same guest again when the old channel is a zombie.
export function admitGuest({linked,held,key},hello){
  if(key&&hello?.resume===key)return 'resume';
  if(linked)return 'reject';
  return held?'resume':'join';
}
// The guest's seat survives a page reload (phones discard background tabs). `at` is wall-clock time, refreshed while playing.
export function readTicket(raw,now,limit=HOLD_MS){
  try{
    const t=JSON.parse(raw);
    return /^[A-Z2-9]{4}$/.test(t.room)&&typeof t.key==='string'&&t.key&&now-t.at>=0&&now-t.at<limit?{room:t.room,key:t.key}:null;
  }catch{return null;}
}

// Browser standard mapping (DualShock/DualSense and Xbox). Edge-trigger
// discrete actions so holding a button never repeats a strike or a menu click.
export function readPad(pad,old={}){
  const b=Array.from(pad?.buttons||[],v=>!!v?.pressed||v?.value>.55);
  const down=i=>b[i]&&!old.b?.[i];
  const ax=pad?.axes?.[0]||0,az=pad?.axes?.[1]||0,d=Math.hypot(ax,az);
  const scale=d>.22?Math.min(1,(d-.22)/.78)/d:0;
  const dx=+!!b[15]-+!!b[14],dz=+!!b[13]-+!!b[12];
  const x=dx||dz?dx:ax*scale,z=dx||dz?dz:az*scale;
  const nav=Math.max(Math.abs(x),Math.abs(z))<.55?'':Math.abs(x)>Math.abs(z)?x>0?'ArrowRight':'ArrowLeft':z>0?'ArrowDown':'ArrowUp';
  const commands=[];
  if(down(10))commands.push('Sprint');
  if(down(5)&&!b[7])commands.push(b[4]?'Awaken':'ShiftLeft');
  for(const [i,key] of [[0,'Space'],[1,'KeyI'],[2,'KeyJ'],[3,'HeavyDown'],[6,'KeyK'],[7,'KeyL'],[11,'KeyT']]){
    if(down(i))commands.push(key);
  }
  if(!b[3]&&old.b?.[3])commands.push(pad?'HeavyUp':'CancelHold');
  return {x,z,b,nav,direction:nav!==old.nav?nav:'',commands,help:down(8),start:down(9),confirm:down(0),back:down(1)};
}
export function rumble(pad,strength=1,ms=90){
  try{
    const motor=pad?.vibrationActuator;
    motor?.playEffect?.('dual-rumble',{duration:ms,startDelay:0,strongMagnitude:strength,weakMagnitude:strength*.65})?.catch?.(()=>{});
  }catch{} // Optional device support, including disconnect during impact.
}
