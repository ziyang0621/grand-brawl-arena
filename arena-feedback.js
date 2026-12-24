// Render-only feedback, shared by local fighters and remote snapshots.
export function portraitMood(p,won,cinema){
  if(p.hp<=0)return 'hurt';
  if(won)return 'happy';
  if(cinema&&cinema.id===p.id)return 'fierce';
  if(p.knocked>0||p.hurtTime>0&&p.hurtKind!=='guard')return 'hurt';
  if(p.pendingSkill||p.skillTime>0||p.attackTime>0&&p.attackType==='heavy')return 'fierce';
  return p.hp<=30?'sweat':'normal';
}

// Store the impulse once. Velocity decays and can reverse before the pose finishes.
export function hitLean(state,p,yaw){
  if(!(p.hurtTime>0)||p.hurtKind==='guard'||p.hurtKind==='poison'||p.hp<=0||p.knocked>0){
    state.impact=null;
    return null;
  }
  let hit=state.impact;
  if(!hit||p.hurtTime>hit.left+.001){
    const speed=Math.hypot(p.vx,p.vz);
    hit=state.impact={left:p.hurtTime,x:p.vx/Math.max(1,speed),z:p.vz/Math.max(1,speed),amp:Math.min(.39,.043*speed)};
  }
  hit.left=p.hurtTime;
  const k=hit.amp*Math.min(1,p.hurtTime/.35)**2;
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return {pitch:(hit.x*s+hit.z*c)*k,roll:(hit.z*s-hit.x*c)*k};
}

// Emit one foot contact per half-cycle, even if render FPS and speed change.
export function bootContact(state,p,phase,walking){
  if(!walking||!p.grounded||p.support!=='ground'||p.knocked>0||p.hp<=0||
     p.hurtTime>0||p.climbing||p.dodgeTime>0||p.terrain==='ice'||p.terrain==='quicksand'){
    state.side=undefined;
    return null;
  }
  const side=phase%1<.5?1:-1;
  if(state.side===side)return null;
  state.side=side;
  // Snow tiles and their decorative patches reach y=.085.
  return {x:p.x+p.fz*.26*side+p.fx*.38,z:p.z-p.fx*.26*side+p.fz*.38,y:p.y+.10};
}
