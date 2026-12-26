// 火哨: 流星百炮阵. A signal flare, a cross-hair of light, and the fleet beyond the horizon answers: explosions walk up to the enemy and juggle him
// into the sky. Then a ship's cannon falls out of it, she plants a boot on the breech, winks, and the biggest round of all goes off.
// Everything about where and when is a function of k (see arena-film.js); the drawing only follows. Seconds of the film are easier to think in than k.
import {EDGE,floorUnder} from './arena-core.js';

const PI=Math.PI,RAD=PI/180,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t);return t*t*(3-2*t);},out3=t=>1-(1-clamp(t))**3,at=(s,a,b)=>clamp((s-a)/(b-a));
// ---- the score, in seconds
export const FILM=5.6;
const BANG=.22,TILT=.36,SKY=.68,MARK=1.02,FIRE=1.34,FLEET=1.56,WALK=2.06,LIFT=2.64,DROP=3.08,CRASH=3.24,WINK=3.52,BORE=3.84,HIT=3.98,FREE=4.44,HERO=4.96,LAST=.96;
const prog=s=>s<=HIT?s/HIT*.82:s<=FREE?.82:.82+(s-FREE)/(FILM-FREE)*(LAST-.82),sec=k=>k<=.82?k/.82*HIT:FREE+(k-.82)/(LAST-.82)*(FILM-FREE);
const curve=(keys,x,ease=smooth)=>{if(x<=keys[0][0])return keys[0][1];for(let i=1;i<keys.length;i++)if(x<=keys[i][0])return lerp(keys[i-1][1],keys[i][1],ease((x-keys[i-1][0])/(keys[i][0]-keys[i-1][0])));return keys[keys.length-1][1];};
const add=(p,d,n,y=0)=>({x:p.x+d.x*n,y:p.y+y,z:p.z+d.z*n}),mix=(a,b,t)=>({x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,t)});
// Rounds: when they land, how far behind the target (as the audience sees it), how far to the side, size. The later ones hit him in the air.
const ROUNDS=[[2.10,10.5,-2.6,1.9],[2.185,7.6,2.6,1.8],[2.265,5.0,-2.2,1.7],[2.34,2.8,1.7,1.6],[2.42,.9,-.1,1.8],[2.57,0,-.9,1.1],[2.70,0,1.0,1.2],[2.80,0,-1.0,1.25],[2.88,0,.9,1.3],[2.95,0,-.6,1.35],[3.01,0,.1,2.1]];
const TOSS=4,WALK_AZ=-42,HERO_AZ=62;                                                          // the round that takes him off his feet

// ---- places
// The cannon (arena-ult-gun-kit.js, CANNON): from the step she stands on to the wheels, to the muzzle, and the height of step and bore.
const GUN={origin:2.1,muzzle:4.6,step:.683,bore:1.45};
function places(g){
  if(g.gun)return g.gun;
  const {T,S,dir,theta}=g,o={x:Math.sin(theta),z:Math.cos(theta)},yaw=Math.atan2(dir.x,dir.z),w=clamp(theta+g.s*WALK_AZ*RAD,-66*RAD,66*RAD),walk={x:-Math.sin(w),z:-Math.cos(w)};   // the explosions come out of the depth of their shot
  // The big gun must not point straight into the lens, or the enemy hides everything: then she turns it aside. An upright screen likes it steeper.
  const lens=clamp(theta+g.s*(g.aspect<1?-57:-30)*RAD,-66*RAD,66*RAD),off=Math.atan2(Math.sin(yaw-lens),Math.cos(yaw-lens)),least=(g.aspect<1?30:48)*RAD,aimYaw=Math.abs(off)<least?lens+(off<0?-1:1)*least:yaw,aim={x:Math.sin(aimYaw),z:Math.cos(aimYaw)};
  // She fires from ahead of her place, so that the recoil brings her home. How far ahead: what the stage has room for.
  let room=0;for(;room<2.6;room+=.2){const m=add(S,aim,room+GUN.muzzle);if(Math.abs(m.x)>EDGE.x-.3||m.z>EDGE.zFront-.3||m.z<-9.8||g.solid.some(b=>!b.deck&&b.y1>S.y+.6&&m.x>b.x0-.7&&m.x<b.x1+.7&&m.z>b.z0-.7&&m.z<b.z1+.7))break;}
  const P=add(S,aim,Math.max(.8,room));P.x=clamp(P.x,-EDGE.x+.4,EDGE.x-.4);P.z=clamp(P.z,-9.8,EDGE.zFront-.4);
  let base=S.y;for(let n=0;n<=GUN.muzzle;n+=.5){const q=add(P,aim,n);base=Math.max(base,floorUnder(g.stage,q.x,q.z,Math.max(S.y,T.y)+.1));}   // on a deck that is in the way it stands on the deck
  P.y=base;
  const F=add(P,aim,GUN.muzzle+(g.aspect<1?.45:1.25),g.aspect<1?.5:.12);                              // in front of the muzzle
  for(const n of [0,.6])F.y=Math.max(F.y,floorUnder(g.stage,F.x+aim.x*n,F.z+aim.z*n,9)+.12);                                             // on top of a deck that begins there, not inside it
  return g.gun={o,yaw,P,F,walk,aim,aimYaw};
}
// ---- 火哨
const FRAMES=[[0,0],[BANG-.05,3],[BANG,3],[BANG+.05,6],[.40,6],[.56,10],[MARK,14],[MARK+.001,14.5],[MARK+.18,18],[FIRE-.05,18],[FIRE,22],[FLEET+.1,28],[DROP-.1,28],[DROP,32.5],[CRASH-.05,35],[CRASH,38],[WINK-.01,42],[WINK,47],[BORE-.02,54],[BORE,58],[HIT-.02,59],[HIT,62]];
function pose(s){
  if(s<=HIT)return curve(FRAMES,s);
  if(s<HERO)return s<FREE+.10?curve([[FREE,62],[FREE+.10,66]],s):curve([[FREE+.10,66],[FREE+.2,71],[HERO,78]],s);
  return curve([[HERO,83],[HERO+.12,88],[HERO+.34,93],[HERO+.48,100],[FILM,106]],s);
}
export function caster(g,k){
  const s=sec(k),{P,yaw,aimYaw}=places(g),{S}=g;
  let p=s<FLEET?{...S}:s<FREE?mix(S,P,smooth(at(s,FLEET,FLEET+.34))):mix(P,S,out3(at(s,FREE,HERO-.06))),turn=s<DROP?yaw:aimYaw;
  if(s>FREE)p.y=lerp(P.y,S.y,smooth(at(s,HERO-.14,HERO+.02)));
  if(s>FLEET)p.y=Math.max(p.y,floorUnder(g.stage,p.x,p.z,Math.max(S.y,P.y)+.1));                       // over a step, not through it
  // a hop, and the cannon is under her boots
  const up=s<HERO-.02?curve([[DROP,0],[CRASH-.05,1.12],[CRASH,GUN.step+.12],[CRASH+.06,GUN.step]],s,x=>x):GUN.step*(1-at(s,HERO-.02,HERO+.03));
  p.y+=Math.max(0,up);
  if(s>=HERO)turn=g.theta+g.s*34*RAD;                                  // her back to the enemy, her face to the audience
  return {...p,yaw:turn,clip:'ult',frame:pose(s)};
}
// ---- the enemy
export function foe(g,k){
  const s=sec(k),{F,yaw,aim}=places(g),{T:t,E}=g,back=yaw+PI;
  if(k>.82){
    if(s<HERO){const n=at(s,FREE,FREE+.3),q=add(F,aim,n*9,n*3);q.y=Math.max(q.y,floorUnder(g.stage,q.x,q.z,9)+.05);return {...q,yaw:back,pitch:-.9-n*5,pivot:1.4,clip:'flung',frame:(s*24)%8};}
    // tumbling through the sky, on the very path on which the fight takes him over
    const a=FILM-s,vy=g.E.vy??-3,vx=(g.E.vx??0),vz=(g.E.vz??0);
    const e=smooth(a/.42),w=(g.aspect<1?-2.6:2.0)*e,l=clamp(g.theta+g.s*HERO_AZ*RAD,-66*RAD,66*RAD),side=g.s<0?1:-1;   // past her head: beside it on a wide screen, over it on an upright one
    return {x:E.x-vx*a+Math.cos(l)*w*side,y:Math.max(t.y,E.y-vy*a-11*a*a)+(g.aspect<1?4.6:1.2)*e,z:E.z-vz*a-Math.sin(l)*w*side,yaw:back,pitch:-a*9,roll:a*3,pivot:1.4,clip:'flung',frame:(s*20)%8};
  }
  if(s>DROP){                                                          // out of the sky, right in front of the muzzle
    const f=at(s,DROP,BORE-.06),p=mix({...t,y:0},{...F,y:0},smooth(f));p.y=lerp(t.y+8.4,F.y,f*f)+.9*Math.sin(f*PI);
    const n=at(s,HIT-.03,HIT);return {...add(p,aim,n*.55,n*.25),hide:s>BORE&&s<HIT-.016,yaw:back,pitch:lerp(-.3-(1-f)*7,g.aspect<1?-.12:-.62,n),pivot:1.4,clip:n>.5?'flung':'knock',frame:n>.5?4:6};
  }
  if(s<ROUNDS[TOSS][0]){
    let y=0,j=0;for(const [when] of ROUNDS.slice(0,TOSS)){const a=s-when;if(a>0&&a<.09)y=.34*Math.sin(a/.09*PI);if(a>0)j=1;}
    if(s<FIRE+.06)return {...t,yaw:back,clip:'idle',frame:(s*24)%96};
    return {...t,y:t.y+y,yaw:back+(j?Math.sin(s*41)*.16:0),pitch:j?-.12:-.16*at(s,FIRE+.06,FIRE+.14),pivot:.2,clip:j?'hurt':'flinch_high',frame:j?3+4*Math.abs(Math.sin(s*31)):4};
  }
  let y=0,side=0,turn=0,n=0;const top=[0,0,0,0,2.7,3.5,4.4,5.3,6.1,6.8,8.4];
  for(let i=TOSS;i<ROUNDS.length;i++){const [when,,x]=ROUNDS[i],a=s-when;if(a<0)break;const next=ROUNDS[i+1]?.[0]??DROP,q=out3(a/Math.max(.09,(next-when)*1.05));y=lerp(y,top[i],q);side=lerp(side,-x*.75,q);turn+=q*(i%2?1.9:2.5);n=i;}
  return {x:t.x+Math.cos(g.theta)*side,y:t.y+y,z:t.z-Math.sin(g.theta)*side,yaw:back,pitch:-turn,roll:Math.sin(turn)*.35,pivot:1.4,clip:'flung',frame:(s*26)%8};
}

export default {
  glyphs:['轰'],kind:'barrage',
  rhythm:[[0,0],[HIT/FILM,.82],[FREE/FILM,.82],[1,LAST]],
  beats:ROUNDS.map(r=>prog(r[0])),
  frames:106,caster,foe,
  shots:[
    {k:0,az:-30,d:[4.9,4.4],h:.4,on:1,ly:2.75,fov:42,roll:-7,keep:'a',top:.9,ease:'out',shake:[prog(BANG),.12]},      // the signal
    {k:prog(TILT),az:24,d:3.6,h:.35,on:1,ly:[4.5,15],fov:60,roll:[7,-3],keep:'',ease:'whip'},                        // the lens goes up with it
    {k:prog(MARK),az:62,d:[7.2,6.6],h:1.3,on:.5,ly:1.7,fov:38,roll:5,keep:'ab',ease:'out'},                          // marked
    {k:prog(FLEET),az:0,d:9,h:3,on:0,ly:3,fov:40,roll:0,keep:''},                                                    // the answer from the sea (a cutaway covers this one)
    {k:prog(WALK),az:WALK_AZ,d:[7.4,6.4],h:.45,on:0,ly:2.0,fov:46,roll:-7,keep:'b',shake:[prog(2.10),.22]},               // closer and closer
    {k:prog(LIFT),az:[20,8],d:[8.4,9.4],h:.35,on:0,ly:1.3,fov:50,roll:[8,-4],keep:'b',shake:[prog(2.70),.3]},        // higher and higher
    {k:prog(DROP),az:-36,d:[9.2,8.4],h:.4,on:1,fwd:1.7,ly:1.75,fov:44,roll:-5,keep:'a',top:.6,ease:'out',shake:[prog(CRASH),.85]},
    {k:prog(WINK),az:-56,d:[4.0,3.3],h:2.8,on:1,fwd:.55,ly:2.75,fov:34,roll:0,keep:'f',ease:'out'},                  // silence
    {k:prog(BORE),az:-66,d:[2.7,2.2],h:1.7,on:1,fwd:4.3,ly:1.35,fov:50,roll:9,keep:''},                              // what the enemy sees
    {k:prog(HIT-.015),az:-30,d:[9.0,8.5],h:1.0,on:.44,ly:2.75,fov:46,roll:0,keep:'ab',shake:[.82,.4]},
    {rel:1,az:30,apart:40,d:[6.6,5.6],h:.4,on:1,fwd:1.2,ly:1.7,fov:50,roll:-8,keep:'a',ease:'out',shake:[.8201,.25]},         // home on the recoil
    {k:prog(HERO),az:HERO_AZ,d:[5.2,4.6],h:.6,on:1,ly:2.55,fov:42,roll:5,keep:'a',top:.3,ease:'out'}],
  draw,flight
};

// ======================================================================== drawing
const FIRE_='#ff5a12',GOLD='#ffd24a',RED='#ff1f14',CREAM='#fff3c4',SMOKE=[.55,.50,.60];
let K=null;if(typeof document!=='undefined')import('./arena-ult-gun-kit.js').then(m=>{K=m;});   // things that need the renderer; the simulation never sees them
const mouthOf=(v,m)=>{const h=v.at(m,'handR');return K?.pistolMouth(m,h)||h;};

function draw(v){
  const {fx,g,k,A,B,once,every,say,calm,low,cast}=v,P=places(g),now=v.u*FILM,{T:t}=g,dir=now<FLEET?g.dir:P.aim,foeP=v.foe,view=g.lens(v.u),lens=view.pos,right={x:Math.cos(g.theta),z:-Math.sin(g.theta)},hold=v.held?.10:1;
  if(!K)return;
  const bag=v.prop('bag',()=>({balls:new Map(),kill(){for(const h of [...this.balls.values(),this.flare,this.word])h?.kill?.();if(this.word?.mesh)this.word.mesh.material.depthTest=false;for(const m of [A,B,...v.others])if(m)fx.front(m.root,false);}}));
  const puffs=v.prop('puffs',()=>K.makePuffs(low)),dusk=v.prop('dusk',()=>K.makeDusk()),sign=v.prop('sign',()=>K.makeReticle(true)),mark=v.prop('mark',()=>K.makeReticle(false)),
    fleet=v.prop('fleet',()=>K.makeFleet()),blast=v.prop('blast',()=>K.makeBlast()),gun=v.prop('gun',()=>K.makeCannon());
  for(const m of [A,B,...v.others])if(m)fx.front(m.root,true);for(const o of [gun,puffs,blast])fx.front(o.object,true);
  dusk.set(curve([[TILT,0],[SKY,.4],[MARK,.4],[MARK+.01,.3],[DROP,.3],[WINK-.01,.3],[WINK,.62],[HIT,.7],[FREE,.3],[HERO-.01,.2],[HERO,0]],now)*(calm?.6:1));

  // In her two close shots she looks at whoever is watching, wherever the lens had to go.
  const eye=Math.atan2(lens.x-cast.x,lens.z-cast.z),face=yaw=>{if(!A)return;A.body.rotation.y=yaw;A.root.updateMatrixWorld(true);};
  if(now>=WINK&&now<BORE&&!calm)face(eye+g.s*-.05);if(now>=HERO&&!calm)face(eye+28*RAD);   // always this way round: from the other side the hand with the pistol would cover her grin

  // ---- the signal
  const mouth=now<FIRE+.3||now>HERO?mouthOf(v,A):add(g.S,dir,.6,2);
  once('bang',prog(BANG),()=>{say('sniper');say('launch');fx.burst({at:mouth,size:1.25,color:RED,core:CREAM,life:.16,spikes:10});fx.glow({at:mouth,size:3.4,color:RED,life:.22});fx.sparks({at:mouth,n:18,speed:9,dir:{x:0,y:1,z:0},spread:.7,color:RED,core:CREAM,life:.4});
    puffs.boom(mouth,{size:.42,n:6,dir:[0,1.5,0],speed:4,life:.7,heat:.5,cool:.08});bag.from=mouth;v.pulse(.2);});
  const up=add(g.S,dir,1.0,12.4);
  if(now>=BANG&&now<SKY){const q=at(now,BANG,SKY),a=bag.from||mouth,p=mix(a,up,q);p.y=lerp(a.y,up.y,out3(q)*.5+q*.5);
    (bag.flare??=fx.fire({kind:'comet',at:a,radius:.85,height:7,life:9,color:RED,core:CREAM,dir:{x:0,y:1,z:0},out:.25})).move(p);
    every('wake',prog(BANG+.02),prog(SKY),.006,()=>{const w=Math.sin(now*60)*.18;puffs.add({x:p.x+right.x*w,y:p.y-1.6,z:p.z+right.z*w},{v:[0,-.6,0],size:.34+.16*puffs.rnd(),grow:2.4,life:.85,heat:.7,cool:.12,tint:[.95,.62,.62],rise:0});});}
  once('sky',prog(SKY),()=>{bag.flare?.kill();say('explosion');say('sniper');fx.flash({color:'#ff5a3c',alpha:.55,life:.16});fx.burst({at:up,size:5.4,color:RED,core:CREAM,spikes:20,life:.15});fx.glow({at:up,size:9,color:RED,life:.5});
    fx.sparks({at:up,n:low?40:70,speed:17,color:RED,core:CREAM,life:.75,size:.17,gravity:7});fx.sparks({at:up,n:24,speed:8,color:GOLD,core:CREAM,life:.6,size:.13,gravity:7});});
  const lock=now-MARK-.05;
  if(now>=SKY&&now<MARK){sign.at(up,3.6);sign.set((now-SKY)*1.1,0);}
  else if(lock>=0&&now<FLEET){sign.at({...t,y:t.y+1.65},1.42);sign.set(lock,0);}else sign.set(-1);
  // ---- marked: the same sign clamps round him
  if(lock>=0&&now<2.5){mark.at({...t,y:t.y+.16},1.75);mark.set(lock,at(now,2.42,2.5));}else mark.set(-1);
  once('lock',prog(MARK+.09),()=>{say('spike');say('stickyBeep',{k:1});fx.glow({at:{...t,y:t.y+1.6},size:2.2,color:RED,life:.16,power:.6});});
  once('fire',prog(FIRE),()=>{say('whoosh');say('warn');fx.burst({at:mouth,size:.6,color:RED,core:CREAM,life:.14,spikes:8});});

  // ---- the fleet
  if(!calm&&now>=FLEET&&now<WALK)fleet.set(now-FLEET,WALK-FLEET+.001);else fleet.set(-1,1);
  for(let i=0;i<5;i++)once('gun'+i,prog(FLEET+.02+i*.07),()=>say('cannon'));
  // ---- the salvo
  const w=bag.walk??=(()=>{const p=g.lens((WALK+.05)/FILM).pos,d=calm?1:Math.hypot(t.x-p.x,t.z-p.z)||1;return calm?P.walk:{x:(t.x-p.x)/d,z:(t.z-p.z)/d};})();   // out of the depth of their own shot, wherever its lens stands
  ROUNDS.forEach(([when,far,side,size],i)=>{
    const air=i>TOSS,q=(now-when)/.17+1,hit=air?{x:foeP.x+right.x*side*.55-P.o.x*1.1,y:foeP.y+.5,z:foeP.z+right.z*side*.55-P.o.z*1.1}:{x:t.x+w.x*far-w.z*side,y:t.y+.1,z:t.z+w.z*far+w.x*side};
    if(q>0&&q<1){let b=bag.balls.get(i);
      const sg=side<0?-1:1,from=air?(i%3===2?{x:hit.x+P.o.x*9+right.x*sg*5,y:hit.y-1,z:hit.z+P.o.z*9+right.z*sg*5}:{x:hit.x-P.o.x*9+right.x*sg*11,y:hit.y+7,z:hit.z-P.o.z*9+right.z*sg*11}):{x:hit.x+w.x*15-w.z*sg*3,y:hit.y+13,z:hit.z+w.z*15+w.x*sg*3};
      const p=mix(from,hit,q);p.y+=1.6*Math.sin(q*PI);
      if(!b){b=fx.fire({kind:'comet',at:p,radius:.42*size,height:3.4*size,life:3,color:FIRE_,core:CREAM,dir:{x:hit.x-from.x,y:hit.y-from.y,z:hit.z-from.z},rise:.01,out:.1});bag.balls.set(i,b);}b.move(p);}
    once('round'+i,prog(when),()=>{bag.balls.get(i)?.kill();bag.balls.delete(i);say(i%2?'cannon':'explosion',{big:i===TOSS||i>9});v.pulse(.25);
      const big=i===ROUNDS.length-1;
      fx.burst({at:{...hit,y:hit.y+(air?0:.8)},size:(air?.8:.68)*size,color:FIRE_,core:CREAM,spikes:14,life:.13,pull:air?-1.2:-.4});
      puffs.boom({...hit,y:hit.y+(air?0:.5)},{size:.85*size,n:low?5:8,dir:air?[0,.6,0]:[0,1.2,0],speed:air?5:6,life:big?.9:.72,cool:big?.34:.22,tint:SMOKE});
      if(!air){fx.fire({at:hit,radius:.62*size,height:3.6*size,life:.42,color:FIRE_,core:CREAM,rise:.05,out:.24});fx.shock({at:hit,radius:2.6*size,life:.4,color:FIRE_,core:CREAM});if(i!==1)fx.rocks({at:hit,n:9,speed:9,color:'#8a5a3a',size:.3,life:.8});}
      else fx.sparks({at:hit,n:16,speed:13,color:FIRE_,core:CREAM,life:.4,size:.12});
      if(big){fx.flash({color:'#fff0c8',alpha:.7,life:.12});fx.shock({at:hit,radius:4.4,life:.28,color:FIRE_,core:CREAM,up:P.o,wall:0});}});
  });
  // whoever else stood in the circle gets his share: he hops with the rounds, the falling cannon knocks him in front of its muzzle, and he flies with the rest. From the cut to the last picture on he is where the fight has him
  for(const [i,o] of v.others.entries())if(o){const p=o.root.position;
    if(now>2.3&&now<DROP)p.y+=1.5*Math.abs(Math.sin((now-2.3)/.45*PI))*(1-at(now,2.9,DROP));
    else if(now>=DROP&&now<HERO&&!calm){const n=smooth(at(now,DROP,CRASH+.12)),e=2.0+1.2*i,q=now<HIT-.016?add(P.F,dir,e,.1):add(foeP,dir,-.9-.5*i,2.0+.5*i);p.set(lerp(p.x,q.x,n),now>BORE&&now<HIT-.016?-60:lerp(p.y,q.y,n)+2.4*Math.sin(n*PI),lerp(p.z,q.z,n));   // nobody may look into the bore with us
      o.glb?.pose?.('flung',(i*.13+now)%.33);o.body.rotation.set(-.5-n-i*.7,Math.atan2(-dir.x,-dir.z),0);o.root.updateMatrixWorld(true);}}

  // ---- the cannon
  if(now>=HERO&&!bag.rest){const f={x:-Math.sin(eye),z:-Math.cos(eye)},r={x:-f.z,z:f.x},e=r.x*dir.x+r.z*dir.z<0?-1:1;bag.rest={...add(add(g.S,f,1.7),{x:r.x*e,z:r.z*e},2.45),yaw:Math.atan2(r.x*e+f.x*.3,r.z*e+f.z*.3)};}   // behind her, beside the enemy who comes down
  const home=now<HERO?add(cast,dir,GUN.origin):{...bag.rest},falls=at(now,CRASH-.11,CRASH);
  gun.object.visible=now>CRASH-.11;
  home.y=now<HERO?P.P.y:g.S.y;if(now>FREE&&now<HERO)home.y=lerp(P.P.y,g.S.y,smooth(at(now,HERO-.14,HERO)));
  if(now<CRASH)home.y+=16*(1-falls);const land=now-CRASH,wob=land>0?Math.exp(-land*11):0,kick=now>HIT?Math.exp(-(now-HIT)*(v.held?2:6)):0;
  gun.object.position.set(home.x,home.y+wob*.28*Math.abs(Math.sin(land*24)),home.z);
  gun.object.rotation.set(-.10*wob*Math.sin(land*30)-kick*.13,now<HERO?P.aimYaw:home.yaw,0);
  gun.glow(now<WINK?0:now<HIT?.35+.95*at(now,WINK,HIT):now<HERO?.5*(1-at(now,FREE,HERO)):0,now>HIT-.02&&now<FREE+.1?1:0,now);
  const muzzle={x:home.x+dir.x*2.5,y:home.y+GUN.bore,z:home.z+dir.z*2.5};
  const gy=gun.object.rotation.y,tip={x:home.x+Math.sin(gy)*2.5,y:muzzle.y,z:home.z+Math.cos(gy)*2.5};
  if(now>=HERO&&!bag.clean){bag.clean=1;puffs.clear();}
  once('crash',prog(CRASH),()=>{say('crash');say('explosion',{big:true});say('wood');v.pulse(.6);const c={...home,y:P.P.y};
    fx.shock({at:c,radius:3.9,life:.4,color:'#ffb04a',core:CREAM,wall:.3});fx.cracks({at:c,radius:3.6,n:10,color:FIRE_,core:CREAM,life:.9});fx.rocks({at:c,n:16,speed:13,up:.8,color:'#8a5a3a',size:.26,radius:2.6,life:.7});
    for(let i=0;i<(low?8:13);i++){const a=i/13*PI*2,n=Math.cos(a)*P.o.x+Math.sin(a)*P.o.z;if(n>.2)continue;puffs.add({x:c.x+Math.cos(a)*2.0,y:c.y+.4,z:c.z+Math.sin(a)*2.0},{v:[Math.cos(a)*11,2.2,Math.sin(a)*11],size:.52,grow:2.0,life:.55,heat:0,tint:[.86,.76,.66]});}});
  // ---- silence. Only the fuse
  const vent={x:home.x-dir.x*1.05,y:home.y+1.95,z:home.z-dir.z*1.05};
  if(now>WINK&&now<HIT)every('fuse',prog(WINK),prog(HIT-.03),.006,()=>fx.sparks({at:vent,n:4,speed:3.4,dir:{x:0,y:1,z:0},spread:.8,color:GOLD,core:'#ffffff',life:.22,size:.05}));
  once('hiss',prog(WINK),()=>say('flame'));
  if(now>WINK&&now<BORE)A.glb?.drawFace?.({eyes:now>WINK+.12?'wink':null,wink:g.s,mouth:'grin'},-.4*g.s,0);
  once('wink',prog(WINK+.13),()=>{say('tick');const h=v.at(A,'head');fx.burst({at:{x:h.x+dir.x*.45+P.o.x*.85,y:h.y+.80,z:h.z+dir.z*.45+P.o.z*.85},size:.19,color:GOLD,core:'#ffffff',spikes:6,life:.2,pull:.5});});
  if(now>HERO)A.glb?.drawFace?.({eyes:now>HERO+.42?'closed':null,mouth:now<HERO+.34?'pant':'grin'},0,0);
  // ---- the bore
  once('bore',prog(BORE),()=>{say('charge');if(!calm)fx.backdrop({kind:'burst',colors:['#12030a','#5a0a14','#d9340f','#ffc24a'],life:HIT-BORE+.01,open:.001,out:.005,cy:-.1});});
  // ---- 轰
  const ignition=now-HIT;
  once('boom',.82,()=>{say('explosion',{big:true});say('cannon');say('launch');v.pulse(1);
    const far=add(muzzle,dir,26,2.2);blast.line(muzzle,far,3.1);bag.muzzle=muzzle;
    if(!calm)fx.backdrop({kind:'burst',colors:['#0d0618','#2b0b35','#7a1230','#ff6a1a'],life:.15,open:.03,out:.03,cx:right.x*dir.x+right.z*dir.z>0?-.3:.3,cy:-.15});
    fx.impact({life:.065,color:'#ff3a10',cut:.5});
    fx.sparks({at:muzzle,n:46,speed:24,dir,spread:.55,color:FIRE_,core:CREAM,life:.8,size:.2,gravity:4});
    const near=Math.sign(dir.z*(lens.x-muzzle.x)-dir.x*(lens.z-muzzle.z))||1;   // none on this side of the muzzle, they would hide it
    for(let i=0;i<(low?9:15);i++){const a=(i+.3)/15*PI*2,b=8+puffs.rnd()*9;const c=Math.cos(a)*near;if(c>.35||Math.sin(a)>.8)continue;puffs.add({x:muzzle.x+dir.x*.3,y:muzzle.y+Math.sin(a)*.8,z:muzzle.z+dir.z*.3},{v:[dir.x*b*.15+dir.z*Math.cos(a)*b,Math.sin(a)*b+1,dir.z*b*.15-dir.x*Math.cos(a)*b],size:.42+.3*puffs.rnd(),grow:2.0,life:1.0,heat:.95,cool:.34,tint:SMOKE});}
    const [ax,bx]=[cast,foeP].map(p=>clamp(g.onScreen(view,{...p,y:p.y+1.5}).x,-1,1)),w=bag.word=fx.glyph('轰',{x:g.aspect<1?0:clamp((ax+bx)/2-.125*Math.sign(bx-ax),-.5,.5),y:calm?.45:g.aspect<1?.42:.27,size:calm?.36:g.aspect<1?.62:.56,color:'#ff2a10',edge:'#fff6e2',life:.30,out:.04,tilt:-.1});
    if(w.mesh){w.mesh.renderOrder=2;w.mesh.material.depthTest=true;}});                 // as large as the picture, but behind her, the gun and the fire
  if(bag.word?.dead&&bag.word.mesh){bag.word.mesh.material.depthTest=false;bag.word=null;}
  if(ignition>=0&&now<HERO){const age=v.held?Math.min(ignition,.12)+Math.max(0,ignition-.12)*.16:ignition;bag.age=Math.max(bag.age||0,age);blast.set(bag.age,at(ignition,0,.09),at(now,FREE+.02,FREE+.42));}else blast.set(0,0,1);
  // ---- home on the recoil
  once('kick',prog(FREE+.02),()=>{say('land');say('wood');if(!calm)fx.lines({kind:'rush',strength:.8,life:.34,angle:right.x*dir.x+right.z*dir.z>0?0:PI});});
  every('skid',prog(FREE+.02),prog(HERO-.12),.004,()=>{for(const w of [-1,1]){const c={x:home.x-dir.x*1.1+P.o.x*w*1.05,y:home.y+.1,z:home.z-dir.z*1.1+P.o.z*w*1.05};
    fx.sparks({at:c,n:6,speed:9,dir:{x:dir.x,y:.45,z:dir.z},spread:.5,color:GOLD,core:'#ffffff',life:.3,size:.07});puffs.add({...c,y:c.y+.2},{v:[dir.x*3,1.2,dir.z*3],size:.32,grow:2.4,life:.6,heat:0,tint:[.86,.78,.70]});}});
  every('reek',prog(FREE+.05),prog(HERO-.02),.012,()=>puffs.add(muzzle,{v:[dir.x*3,1.4,dir.z*3],size:.4,grow:2.4,life:.9,heat:.45,cool:.12,tint:SMOKE}));
  // ---- the closing picture
  once('puff',prog(HERO+.15),()=>{say('whoosh');const h=v.at(A,'head'),r={x:Math.cos(eye),z:-Math.sin(eye)},q=(mouth.x-h.x)*r.x+(mouth.z-h.z)*r.z<0?-1:1;   // to the side, not across her face
    for(let i=0;i<4;i++)puffs.add(mouth,{v:[r.x*q*(2+i*.8)-Math.sin(eye),1.5+i*.5,r.z*q*(2+i*.8)-Math.cos(eye)],size:.05+.02*i,grow:2.8,life:.42,heat:0,tint:[.97,.95,.98],rise:1.4,delay:i*.025});});
  every('smoke',prog(HERO),LAST,.012,()=>{puffs.add(tip,{v:[dir.x*.3,1.8,dir.z*.3],size:.16,grow:2.4,life:.8,heat:0,tint:[.80,.77,.84],rise:1.4});});
  every('trail',prog(HERO),LAST,.003,()=>puffs.add({x:foeP.x-dir.x*.9-P.o.x*.8,y:foeP.y+1.0,z:foeP.z-dir.z*.9-P.o.z*.8},{v:[0,.4,0],size:.30,grow:1.5,life:.5,heat:.45,cool:.10,tint:[.66,.60,.70]}));
  puffs.update(v.dt*hold,{position:lens});
}

// ---- the wind-up: one eye closed, a red spark in the muzzle, a thread of light to the circle on the floor
function flight(v){
  if(v.phase!=='ready'||!K)return;
  const {p,m,t,fx,calm}=v,q=p.pendingSkill;if(!q)return;m.root.updateMatrixWorld(true);   // he may just have been moved; the muzzle is read from the skinned mesh
  const u=clamp(t/q.windup),h=mouthOf(v,m),spot={x:q.cx,y:p.y+.16,z:q.cz};
  const mark=v.prop('mark',()=>K.makeReticle(false)),beam=v.prop('beam',()=>K.makeLaser()),fl=calm?1:(Math.sin(t*46)>-.35?1:.45);
  mark.at(spot,q.radius*lerp(1.0,.60,out3(t/.3)));mark.set(.15+t*.6,0,fl);
  if(u<.86)beam.set(h,{...spot,y:spot.y+.9},.05+.05*u,fl);else beam.set(h,h,0,0);
  if(!v.dt)return;const spark=v.prop('spark',()=>({h:null,kill(){this.h?.kill();}}));
  spark.h??=fx.glow({at:h,size:.9,color:RED,core:CREAM,life:q.windup+.2,power:1});spark.h.move(h);if(spark.h.uniforms)spark.h.uniforms.uSize.value=(.5+1.3*u*u)*(fl*.5+.5);
  v.every('ember',0,q.windup,.09,()=>fx.sparks({at:h,n:4,speed:4,color:RED,core:CREAM,life:.25,size:.06}));
  m.glb?.drawFace?.({eyes:'wink',wink:1,brows:'angry',mouth:'grin'},0,0);
}
