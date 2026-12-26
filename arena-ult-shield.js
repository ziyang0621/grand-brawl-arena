// 蓝潮's level-3 ultimate, 怒潮回旋盾. Interface: see arena-film.js.
// He throws the shield across the stage; it grinds into the enemy, then ricochets round him in a seven-pointed web while he sprints in, slides and
// leaps after it. He catches it in the sky, one breath of silence, and comes down with it like a meteor: the ground breaks and the sea comes up.
// The story is told in seconds (sec); k only carries it. Everything is a pure function of the plan g and k, so Node can walk through it.
import {EDGE} from './arena-core.js';

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t);return t*t*(3-2*t);},at=(s,a,b)=>clamp((s-a)/(b-a)),PI=Math.PI;
const mix=(a,b,t)=>({x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,t)}),add=(p,d,n=1,y=0)=>({x:p.x+d.x*n,y:p.y+(d.y||0)*n+y,z:p.z+d.z*n});
// Piecewise curve through [s, value], eased between the keys.
function curve(keys,s,ease=smooth){let i=1;while(i<keys.length-1&&s>keys[i][0])i++;const [a,x]=keys[i-1],[b,y]=keys[i];return lerp(x,y,ease(at(s,a,b)));}

// ---- The clock. T: length of the film (RUSH.shieldQuake.film); HIT: the slam; FREE: the impact frame lets go. ----
export const T=5,HIT=3.5,FREE=3.96,LAST=.94;
export const sec=k=>k<=.82?k/.82*HIT:FREE+(k-.82)/(LAST-.82)*(T-FREE);
export const prog=s=>s<=HIT?s/HIT*.82:s<=FREE?.82:.82+(s-FREE)/(T-FREE)*(LAST-.82);
const GRIND=.34,WIDE=.37,WEB=1.16,RUN=1.22,DUEL=1.70,LEAP=2.20,CATCH=2.58,DIVE=3.20;   // the shield leaves him; end of the first web; sprint; second web; he jumps; the catch; the dive

// The corners of the web in the picture plane, seen from the enemy: seven points of a star that is drawn by going three corners on each time.
const CORNER=[[90,-.9],[141,-1.5],[193,1.3],[244,1.9],[296,2.6],[347,-1.2],[39,-.4]].map(([a,out])=>[Math.cos(a*PI/180),Math.sin(a*PI/180),out]);
// [from, to, start, end]; e: the enemy, r: round behind the sprinting guardian and back, s: the sky where he catches it.
export const EDGES=[['e',6,GRIND,.50],[6,2,.50,.74],[2,5,.74,.96],[5,1,.96,WEB],[1,'r',WEB,1.46],['r',1,1.46,DUEL],[1,4,DUEL,1.81],[4,0,1.81,1.90],[0,3,1.90,1.98],[3,6,1.98,2.05],[6,3,2.05,2.14],[3,'s',2.14,CATCH]];
export const HITS=[0,.62,.85,1.06,1.755,1.855,1.94,2.17];   // when it goes through him
const JOLT=[[1,.1],[-1,-.25],[1,-.1],[-1,.35],[.6,-.5],[-.3,.9],[-.35,-.9],[.1,1]];   // which way each hit throws him (across the picture, up)

// ---- Places. All of them are derived from the plan once and kept on it. ----
const inside=p=>({x:clamp(p.x,-EDGE.x+.7,EDGE.x-.7),y:p.y,z:clamp(p.z,-9.6,EDGE.zFront-.6)});
export function places(g){
  if(g.tide)return g.tide;
  const {T:t,dir,H,theta}=g,right={x:Math.cos(theta),z:-Math.sin(theta)},flip=right.x*dir.x+right.z*dir.z<0?-1:1,across={x:right.x*flip,z:right.z*flip},out={x:Math.sin(theta),z:Math.cos(theta)};
  const tall=g.aspect<1,rx=tall?2.5:4.4,ry=tall?4.0:2.9,D=Math.hypot(H.x-t.x,H.z-t.z);
  const corner=CORNER.map(([x,y,z])=>{const p=inside({x:t.x+across.x*x*rx+out.x*z,y:0,z:t.z+across.z*x*rx+out.z*z});p.y=t.y+Math.max(.22,2.15+y*ry);return p;});
  const near=Math.min(D,2.7),slide=add(t,dir,-near),plant=add(t,dir,-Math.min(near,1.75)),sky=add(t,dir,-1.15),high=add(t,dir,-1.9),land=add(t,dir,-.35,1.08);
  const low=Math.min(t.y,g.S.y);slide.y=plant.y=t.y;const still=g.shots?.length===1;sky.y=low+(still?1.9:6.3);high.y=still?low+1.8:Math.max(low+4.1,t.y+3);   // the lens of the leap hangs at a fixed height above the lower of the two
  return g.tide={across,out,corner,sky,high,land,slide,plant,start:{...H},D,yaw:Math.atan2(dir.x,dir.z),tall};
}

// From which side the lens really looks in shot i: near a wall or an edge the planner swings it round, and the water has to stand behind him all the same.
const SLAM=7,HERO=8;
export function lensYaw(g,i){
  const {shot,fix}=(g.shots?.length===1?g.shots[0]:g.shots?.[i])||{},f=fix||{flip:1,az:0},az0=[].concat(shot?.az??(i===SLAM?-58:34))[0]*f.flip+f.az,both=/b/i.test(shot?.keep??(i===SLAM?'b':'')),az=g.aspect<1&&both?(az0<0?-50:50)+az0*.25:az0,side=66*PI/180;
  return clamp(g.theta+(g.s||1)*az*PI/180,-side,side);
}
// ---- 蓝潮 himself ----
const run=s=>8+((s-.72)*30)%12;                                           // two strides of the sprint, looped
export function caster(g,k){
  const s=sec(k),P=places(g),{yaw}=P,off=s>WIDE&&s<RUN&&g.shots?.length!==1;               // the wide shot belongs to the shield alone; he would be cut in half at its border
  if(k>.82){                                                           // on a cut: he kneels beside the crater, rises, and lets the spray fall
    const face=yaw+wrap(lensYaw(g,HERO)-yaw)*.84;return {...g.S,yaw:face,clip:'ult',frame:curve([[FREE,108],[4.26,111],[4.60,125],[4.74,129],[T,138]],s)};
  }
  if(s<.5)return {...P.start,hide:off,yaw,clip:'ult',frame:curve([[0,0],[.5,3]],s)};
  if(s<1.92){                                                          // the sprint
    const e=smooth(at(s,.5,1.92)*.5)*2,p=mix(P.start,P.slide,e),up=P.slide.y-P.start.y;p.y=P.start.y+up*smooth(up>0?e*3:e*3-2);
    return {...p,hide:off,yaw,pitch:.12*at(s,.5,.7),pivot:.9,clip:'ult',frame:s<.72?curve([[.5,3],[.72,8]],s,t=>t):run(s)};
  }
  if(s<LEAP){const e=at(s,1.92,2.08);return {...mix(P.slide,P.plant,1-(1-e)**2),yaw,clip:'ult',frame:curve([[1.92,31],[1.99,35],[2.07,38],[LEAP,45]],s,t=>t)};}
  if(s<DIVE){                                                       // up like a cork, one turn about himself, and the hang
    const r=at(s,LEAP,CATCH),e=1-(1-r)**2.4,hang=at(s,CATCH,DIVE),p=mix(P.plant,P.sky,e);p.y+=.22*Math.sin(PI*Math.min(1,hang*1.05))-.12*hang;
    const open=wrap(g.theta-yaw)*.62,face=yaw+open*smooth(at(s,CATCH-.12,CATCH))*(1-smooth(at(s,2.86,3.06)));
    return {...p,yaw:face-Math.sign(open||1)*2*PI*(1-smooth(at(s,LEAP+.05,CATCH-.04))),pitch:-.12*smooth(at(s,2.86,3.1))+.2*smooth(at(s,3.05,DIVE)),pivot:1.5,clip:'ult',
      frame:curve([[LEAP,45],[LEAP+.09,50],[CATCH-.02,60],[CATCH+.05,65],[2.84,73],[3.0,82],[DIVE,86]],s,t=>t)};
  }
  const q=mix(P.high,P.land,at(s,DIVE,HIT)**1.35);                      // the lens has been cut to the floor: he is already on his way down
  return {...q,yaw,pitch:curve([[DIVE,.75],[3.38,.95],[3.44,.8],[HIT,0]],s),pivot:1.5,clip:'ult',frame:curve([[DIVE,88],[3.36,93],[3.44,97],[HIT,103]],s,t=>t)};
}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// ---- the enemy ----
const GUT='flinch_low';
export function foe(g,k){
  const s=sec(k),P=places(g),{T:t,E}=g,back=P.yaw+PI;                  // he faces the thrower
  if(k>.82){                                                           // the geyser takes him along, over the crest and down to where the fight goes on
    const e=at(s,FREE,T),p=mix(t,E,smooth(e));p.y=t.y+curve([[FREE,.1],[4.42,4.9],[4.62,5.0],[T,E.y-t.y]],s);
    return {...p,yaw:back,pitch:-2*PI*smooth(at(s,FREE+.05,4.95)),pivot:1.4,clip:'knock',frame:(s*22)%16};
  }
  if(s>2.72)return {...t,yaw:back,clip:'down_back',frame:22};
  if(s>LEAP+.02&&s<=2.72){const f=at(s,2.5,2.72);return {...t,y:t.y+curve([[LEAP+.02,1.75],[2.38,2.7],[2.72,0]],s,x=>x),yaw:back,pitch:-1.1*Math.sin(PI*at(s,LEAP+.02,2.72)),pivot:1.3,clip:s<2.5?'knock':'down_back',frame:s<2.5?6:lerp(8,20,f)};}
  let x=0,y=0,turn=0,roll=0;
  for(let i=0;i<HITS.length;i++){const a=s-HITS[i];if(a<=0)break;const push=Math.min(1,a/.035)*Math.exp(-a*(i?6.5:2.2));x+=JOLT[i][0]*push*(i?.62:.5);y+=JOLT[i][1]*push*.45;roll+=JOLT[i][0]*push*.55;turn+=JOLT[i][0]*smooth(a/.22)*(i%2?1.15:.9);}
  const lift=curve([[0,.02],[.3,.12],[.62,.3],[.8,1.05],[1.2,1.3],[DUEL,1.2],[2.14,1.35],[LEAP+.02,1.75]],s);
  return {x:t.x+P.across.x*x,y:t.y+Math.max(0,lift+y),z:t.z+P.across.z*x,yaw:back+(s<.6?0:turn*.8),pitch:s<.34?.30*Math.min(1,s/.04):s<.6?-.42:-.35*Math.cos(s*9),roll:-roll*(Math.cos(P.yaw-g.theta-PI/2)<0?-1:1),pivot:1.4,
    clip:s<.34?GUT:'knock',frame:s<.34?5+s*8:(s*26)%16};
}

// ---- the shield: where it is, which way its face looks, how big it is. While he holds it draw() puts it into his hands instead. ----
export function disc(g,k){
  const s=sec(k),P=places(g),{T:t,dir}=g;
  const chest=add(t,dir,-.74,1.42);
  const spot=n=>n==='e'?chest:n==='s'?add(add(P.sky,P.across,1.3,3.3),P.out,.35):n==='r'?add(add(mix(P.start,P.slide,.55),P.out,-1.5),dir,-.6,2.55):P.corner[n];
  let p=chest,way=dir,leg=-1;
  if(s>=GRIND){leg=EDGES.findIndex(e=>s<e[3]);if(leg<0)leg=EDGES.length-1;const [a,b,s0,s1]=EDGES[leg],A=spot(a),B=spot(b),x=at(s,s0,s1),e=b==='s'?1-(1-x)**2.1:lerp(x,smooth(x),.45);
    p=mix(A,B,e);if(a==='e')p=mix(A,B,1-(1-x)**1.6);if(b==='s'){const c=add(t,{x:0,z:0},1,2);p=x<.12?mix(A,c,x/.12):mix(c,B,1-(1-(x-.12)/.88)**2.2);}
    const d=Math.hypot(B.x-A.x,B.y-A.y,B.z-A.z)||1;way={x:(B.x-A.x)/d,y:(B.y-A.y)/d,z:(B.z-A.z)/d};}
  else p=add(chest,dir,.10*Math.sin(s*150)*(1-s));                      // it drills
  return {...p,way,s,leg};
}

export default {
  glyphs:['轰'],kind:'shieldQuake',
  rhythm:[[0,0],[HIT/T,.82],[FREE/T,.82],[1,LAST]],
  beats:HITS.map(prog).map((k,i)=>i?k:.002),
  frames:138,caster,foe,
  shots:[
    {k:0,az:26,d:[4.6,3.9],h:.9,on:0,ly:1.75,fov:40,roll:-9,keep:'b',shake:[.002,.28]},
    {k:prog(WIDE),az:[-6,10],d:[8.6,7.6],h:[1.0,1.6],on:0,ly:2.35,fov:46,roll:[7,-4],keep:'B'},
    {k:prog(RUN),az:-42,side:112,d:[7.0,5.9],h:.45,on:1,fwd:.4,ly:1.85,fov:50,roll:-7,keep:''},
    {k:prog(DUEL),az:[24,18],d:[8.8,8.2],h:.5,on:.34,ly:2.35,fov:50,roll:[6,2],keep:'ab'},
    {k:prog(LEAP),az:-26,d:2.3,h:11.9,on:1,ly:[1.6,2.9],fov:62,roll:-14,keep:''},
    {k:prog(CATCH-.03),az:-20,d:[6.4,5.6],h:.9,on:1,ly:2.55,fov:44,roll:[5,8],rise:1,keep:'a',top:1.3,ease:'out'},
    {k:prog(DIVE-.002),az:-64,side:100,d:2.6,h:.3,on:[.8,.6],ly:[2.2,1.4],fov:66,roll:-12,keep:'',ease:'in'},
    {k:prog(HIT-.03),az:-58,d:[6.6,6.0],h:1.25,on:.5,ly:1.8,fov:48,roll:-3,keep:'aB',shake:[.82,.3]},
    {rel:1,air:1.6,body:1,az:34,d:[6.4,5.2],h:.7,on:1,ly:2.2,fov:46,roll:-4,keep:'A',top:.3,ease:'out'}],
  draw,flight
};

// ======================================================================== drawing
const BLUE='#1f8fff',DEEP='#0a3fb0',FOAM='#eafcff',AQUA='#4fd8ff',GOLD='#ffc83a',PAPER='#fff6cf';
// The toolbox's table of hands does not fit this skeleton (its arms are called bone_NN), so the film looks them up itself.
const BONE={shieldHand:'bone_33',swordHand:'tripo0_Left_Limb_5',forearm:'bone_32'};
function hand(m,name){const b=m?.glb?.bones?.[BONE[name]];if(!b){const p=m.root.position;return {x:p.x,y:p.y+1.6,z:p.z};}b.updateWorldMatrix(true,false);const e=b.matrixWorld.elements;return {x:e[12],y:e[13],z:e[14]};}
// The place of his buckler on the forearm, measured on the model: centre in the frame of the bone, and the turn from +z to its face.
const MOUNT={x:-.0572,y:.0863,z:-.0445,turn:[-.0068,-.8989,0,.4382]};
function wear(m,shield,size){
  const b=m?.glb?.bones?.[BONE.forearm];if(!b)return false;b.updateWorldMatrix(true,false);
  const e=b.matrixWorld.elements,{x,y,z}=MOUNT;shield.position.set(e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]);
  b.getWorldQuaternion(shield.quaternion).multiply(shield.userData.turn??=shield.quaternion.clone().set(...MOUNT.turn));shield.scale.setScalar(size);return true;
}
function face(shield,p,n,spin,size){const l=Math.hypot(n.x,n.y,n.z)||1;shield.position.set(p.x,p.y,p.z);shield.rotation.set(-Math.asin(clamp(n.y/l,-1,1)),Math.atan2(n.x,n.z),spin,'YXZ');shield.scale.setScalar(size);}
const BIG=1.12;                                                         // in the air it is larger than on his arm: he throws a wave, not a plate
function draw(v){
  const {fx,g,k,A,B,once,every,say,calm,cast}=v,P=places(g),s=sec(k),{T:t,dir}=g,d=disc(g,k),shield=v.prop('shield',()=>fx.shield({radius:.86})),lens={x:P.out.x,y:0,z:P.out.z};
  // What has to be put back or put out when the film is over, however it ends.
  const bag=v.prop('bag',()=>({kill(){for(const h of [bag.blur,bag.wake,bag.meteor,...bag.set||[],...bag.cone||[]])h?.kill();v.show(A,'TripoCutlass',true);v.show(A,'TripoBuckler',true);for(const m of [A,B,...v.others])if(m)fx.front(m.root,false);}}));
  v.show(A,'TripoBuckler',false);v.show(A,'TripoCutlass',s<LEAP||k>=.82);
  for(const m of [A,B,...v.others])if(m)fx.front(m.root,m===A||s<RUN||s>=DUEL);fx.front(shield,true);
  const flying=s<CATCH,up=y=>add(t,{x:0,z:0},1,y);

  // Anybody else who was caught in it is thrown back by the slam, lifted by the sea and set down where he was.
  if(s>=DIVE){const back=lensYaw(g,SLAM)+PI,far=1-smooth(at(s,FREE+.03,4.85)),fly=at(s,FREE,4.9);
    v.others.forEach((m,i)=>{const p=m.root.position,q=add(t,dir,2.5+1.1*i);p.x=lerp(p.x,q.x+Math.sin(back)*2.4,far);p.z=lerp(p.z,q.z+Math.cos(back)*2.4,far);p.y+=.5*far+3.1*Math.sin(PI*fly);m.body.rotation.z+=(i%2?-1:1)*2*PI*smooth(fly);});}   // blown behind the picture of the slam, not in front of it
  // ---- the shield
  if(flying){const n={x:lens.x*.62+d.way.x*.15,y:.78,z:lens.z*.62+d.way.z*.15};
    if(s<GRIND)face(shield,d,{x:-dir.x*.25+lens.x*.55,y:.80,z:-dir.z*.25+lens.z*.55},s*60,BIG);else face(shield,d,n,s*42,BIG);
    (bag.blur??=fx.spin({at:d,radius:1.12,color:BLUE,core:FOAM,speed:7})).move(d,shield.quaternion);
    const leg=s<GRIND?-1:d.leg;if(leg!==bag.leg){bag.leg=leg;bag.wake?.end(.10);bag.wake=leg<0?null:fx.fire({kind:'comet',at:d,radius:.62,height:3.4,life:99,color:BLUE,core:FOAM,dir:d.way});}   // a new wave for every leg: one tail would fold up at the corners
    bag.wake?.move(d,d.way);
  }else{once('caught',prog(CATCH),()=>{bag.blur?.kill();bag.wake?.kill();});
    if(k>.82){                                                         // on the outstretched arm, its face to the lens; as he turns back to the fight it settles on the forearm
      const L=hand(A,'shieldHand'),E=hand(A,'forearm'),yaw=lensYaw(g,HERO),w=smooth(at(s,4.72,T)),size=lerp(.86,.48,smooth(at(s,4.6,T)));
      face(shield,{x:lerp(E.x,L.x,.7)+Math.sin(yaw)*.12,y:lerp(E.y,L.y,.7),z:lerp(E.z,L.z,.7)+Math.cos(yaw)*.12},{x:Math.sin(yaw),y:.10,z:Math.cos(yaw)},.35,size);
      if(w){const q=shield.quaternion.clone(),p=shield.position.clone();if(wear(A,shield,size)){shield.quaternion.slerp(q,1-w);shield.position.lerp(p,1-w);}}
    }
    else{const L=hand(A,'shieldHand'),R=hand(A,'swordHand'),two=smooth(at(s,2.88,3.06)),mid=mix(L,R,.5*two);
      const show={x:lens.x*.95+dir.x*.1,y:.18,z:lens.z*.95+dir.z*.1},down=smooth(at(s,DIVE-.02,DIVE+.12)),fall={x:dir.x*.55,y:-.85,z:dir.z*.55};
      const n={x:lerp(show.x,fall.x,down),y:lerp(show.y,fall.y,down),z:lerp(show.z,fall.z,down)},reach=lerp(.80,.30,down),flat=smooth(at(s,HIT-.06,HIT));
      if(flat)Object.assign(n,{x:lerp(n.x,0,flat),y:lerp(n.y,-1,flat),z:lerp(n.z,.02,flat)});
      const aside=.55*down*(1-flat),off={x:lerp(dir.x*-.05,n.x,down)*reach+P.across.x*aside,y:lerp(1,n.y,down)*reach-aside*.5,z:lerp(dir.z*-.05,n.z,down)*reach+P.across.z*aside};   // in the dive his face looks past the rim
      face(shield,flat?mix({x:mid.x+off.x,y:mid.y+off.y,z:mid.z+off.z},add(t,dir,-.12,.96),flat):{x:mid.x+off.x,y:mid.y+off.y,z:mid.z+off.z},n,.4+at(s,CATCH,CATCH+.3)*.9,lerp(BIG,1.45,down));}
  }

  // ---- 1: it smashes in and grinds
  once('smash',0,()=>{fx.hit({at:add(d,dir,.35),dir:{x:-dir.x,y:.25,z:-dir.z},size:1.15,color:GOLD,core:PAPER});fx.shock({at:add(d,lens,-.8),radius:3.4,life:.4,color:BLUE,up:lens,wall:0});fx.impact({life:.06,color:BLUE});fx.lines({strength:.7,life:.34,color:FOAM});say('hit',{level:2});say('crash');});
  every('grind',.012,prog(GRIND-.04),.012,()=>{fx.sparks({at:add(d,dir,.3),n:9,speed:10,dir:{x:-dir.x*.5+lens.x*.3,y:.9,z:-dir.z*.5+lens.z*.3},spread:.7,color:GOLD,core:PAPER,life:.32});});
  // ---- 2 and 4: the web
  EDGES.forEach(([a,b,s0,s1],i)=>{
    if(a==='r'||b==='r')return;
    once('edge'+i,prog(s0),()=>{const from=disc(g,prog(s0+.001)),to=disc(g,prog(s1-.001)),end=s0<RUN?RUN+.02:LEAP+.24;
      fx.cut({from,to,width:.13,color:BLUE,core:FOAM,draw:s1-s0,life:Math.max(.2,end-s0),out:.12});
      if(typeof a==='number'){fx.shock({at:from,radius:s0<RUN?1.7:1.25,life:.34,color:AQUA,core:FOAM,wall:0,up:from.y<t.y+.4?null:{x:t.x-from.x,y:t.y+2-from.y,z:t.z-from.z}});fx.sparks({at:from,n:10,speed:9,color:AQUA,core:FOAM,life:.4});say(i%2?'shieldThrow':'shieldCatch');}});
  });
  if(s>=DUEL)once('again',prog(DUEL),()=>{for(const [a,b,s0,s1] of EDGES.slice(1,4)){fx.cut({from:disc(g,prog(s0+.001)),to:disc(g,prog(s1-.001)),width:.09,color:DEEP,core:AQUA,draw:0,life:LEAP+.24-DUEL,out:.12});}});
  once('star',prog(2.05),()=>{fx.lines({strength:.45,life:.2,color:FOAM});say('parry');});
  HITS.forEach((h,i)=>{if(i)once('blow'+i,prog(h),()=>{const p=disc(g,prog(h)),q=add(p,p.way,.5);fx.hit({at:q,dir:p.way,size:i===7?1.3:i>3?.62:.9,color:GOLD,core:PAPER});say('hit',{level:i===7?2:1,combo:i});});});
  // ---- 3: the sprint
  once('sprint',prog(RUN),()=>{fx.backdrop({kind:'streak',colors:['#061a52','#0f55c9','#46c6ff','#f2fdff'],life:DUEL-RUN,open:.03,out:.03,angle:.12});say('whoosh',{heavy:true});});
  every('steps',prog(RUN+.04),prog(DUEL-.08),prog(.2),()=>{fx.sparks({at:add(cast,dir,-.3,.1),n:12,speed:8,dir:{x:-dir.x,y:.7,z:-dir.z},spread:.6,color:AQUA,core:FOAM,life:.35});});
  once('slide',prog(1.93),()=>{fx.fire({kind:'ring',at:cast,radius:1.1,height:.9,life:.4,color:BLUE,core:FOAM});say('splash');});
  // ---- 5: up, and the catch
  once('leap',prog(LEAP),()=>{fx.shock({at:P.plant,radius:3.6,life:.5,color:BLUE,wall:.5});fx.fire({kind:'pillar',at:P.plant,radius:.7,height:5.4,life:.5,color:BLUE,core:FOAM,rise:.1});fx.cracks({at:P.plant,radius:1.8,n:7,color:AQUA,life:1.2});say('launch');});
  once('sky',prog(CATCH-.03),()=>{fx.backdrop({kind:'burst',colors:['#051544','#0c49bd','#38b8ff','#f4feff'],life:HIT-CATCH+.03,open:.03,out:.02,cy:.15});});
  once('catch',prog(CATCH),()=>{const c=hand(A,'shieldHand');fx.burst({at:add(c,lens,.5,1.55),size:.95,color:AQUA,core:'#ffffff',spikes:8,life:.5});fx.shock({at:add(c,lens,-.3,.8),radius:3.6,life:.3,color:AQUA,up:lens,wall:0});fx.flash({alpha:.5,life:.1});say('parry');say('shieldCatch');});
  // ---- 6: the meteor
  once('meteor',prog(DIVE),()=>{fx.lines({strength:.9,life:.3,color:FOAM});say('whoosh',{heavy:true});});
  every('cone',prog(DIVE+.01),prog(HIT-.07),prog(.055),()=>{const q=add(shield.position,{x:0,y:0,z:0},1,.3);(bag.cone??=[]).push(fx.shock({at:q,radius:2.5,life:.30,color:BLUE,core:FOAM,up:{x:dir.x*.4,y:-.9,z:dir.z*.4},wall:.9}));});
  if(s>=DIVE&&s<HIT)(bag.meteor??=fx.spin({at:shield.position,radius:1.75,color:BLUE,core:FOAM,speed:9})).move(shield.position,shield.quaternion);
  // ---- 7: the slam
  once('slam',.82,()=>{
    for(const h of [bag.meteor,...bag.cone||[]])h?.kill();const c=up(.05);
    fx.impact({life:.07,color:BLUE});bag.set=[fx.backdrop({kind:'burst',colors:['#c2410a','#ff9a1f','#ffd34a','#fffbe0'],life:.4,open:.02,out:.05,cy:-.12})];
    fx.crater({at:c,radius:3.3,n:15,height:.42,life:2.6,color:'#7f8aa8'});fx.cracks({at:c,radius:6.5,n:12,width:.2,color:AQUA,life:3});bag.set.push(fx.rocks({at:c,n:22,speed:11,size:.5,radius:2,color:'#7f8aa8',life:1.7}));
    fx.shock({at:c,radius:6,life:.8,color:BLUE,wall:.55});
    // the sea stands up behind him, seen from wherever the lens is
    const back=lensYaw(g,SLAM)+PI;
    for(let i=0;i<7;i++){const a=back+(i-3)*.42,r=3.5+.6*(i%2);bag.set.push(fx.fire({kind:'pillar',at:{x:t.x+Math.sin(a)*r,y:t.y,z:t.z+Math.cos(a)*r},radius:.66+.16*(i%3),height:4.4+1.6*((i*2)%3),life:.6,color:BLUE,core:FOAM,rise:.07,out:.3}));}
    fx.glyph('轰',{x:P.tall?.34*(g.s||1):g.shots?.length===1?.55*(g.s||1):-.52,y:P.tall?.55:.30,size:P.tall?.42:.60,color:'#ff3a1c',edge:'#ffffff',ink:'#04102e',life:.62,tilt:-.1});
    say('crash');say('explosion',{big:true});say('splash');v.pulse(.5);});
  // ---- 8: the sea comes up through the hole
  once('geyser',prog(FREE+1e-4),()=>{for(const h of bag.set||[])h?.kill();fx.rocks({at:up(0),n:12,speed:8,size:.4,radius:1,color:'#7f8aa8',life:1.2});   // fresh stones from the hole: the old ones would fly past his face
    fx.fire({kind:'pillar',at:up(0),radius:1.25,height:7,life:1.05,color:BLUE,core:FOAM,rise:.14});
    const back=lensYaw(g,HERO)+PI;                           // a wall of water behind him, seen from this lens
    for(let i=0;i<5;i++){const a=back+(i-2)*.36,q=2.7+.5*(i%2);fx.fire({kind:'pillar',at:{x:g.S.x+Math.sin(a)*q,y:t.y,z:g.S.z+Math.cos(a)*q},radius:.7,height:3.4+1.3*((i*2)%3),life:.8+.08*i,color:BLUE,core:FOAM,rise:.1});}
    say('splash');});
  every('rain',prog(FREE+.04),prog(4.8),prog(.12),x=>{fx.sparks({at:up(6.2),n:14,speed:6,dir:{x:0,y:.35,z:0},spread:1.5,color:AQUA,core:'#ffffff',life:.9,gravity:16,size:.06});});
}
// Wind-up, throw and recovery.
function flight(v){
  const {fx,p,m,u,t,phase,once,say}=v,shield=v.prop('shield',()=>fx.shield({radius:.86})),dir=u?{x:u.dx,z:u.dz}:{x:p.fx,z:p.fz};
  v.show(m,'TripoBuckler',false);
  const bag=v.prop('bag',()=>({kill(){bag.blur?.kill();bag.wake?.kill();for(const n of ['tide','tide2'])fx.trail(n,{}).end();v.show(m,'TripoBuckler',true);}}));
  const L=hand(m,'shieldHand');
  if(phase==='ready'){
    const x=clamp(t/.55);wear(m,shield,lerp(.62,1,smooth(x*1.4)));
    once('gather',.02,()=>{fx.shock({at:{x:p.x,y:p.y+.05,z:p.z},radius:2.2,life:.5,color:BLUE,wall:.7});say('splash');});
    // two arms of water wind round the shield and tighten as he turns
    const c=shield.position,r=lerp(2.1,1.15,x),ring=(b,q)=>({x:c.x+Math.cos(b)*q*dir.z,y:c.y+Math.sin(b)*q,z:c.z-Math.cos(b)*q*dir.x});
    for(const [i,name] of ['tide','tide2'].entries()){const a=t*19+i*PI;fx.trail(name,{color:i?AQUA:BLUE,core:FOAM,width:1,life:.26}).push(ring(a,r*.42),ring(a,r));}
    return;
  }
  once('loose',0,()=>{for(const n of ['tide','tide2'])fx.trail(n,{}).end();});
  if(phase==='go'){
    const h=v.head,k=clamp(u.s/2.2),from=L,q=mix(from,h,smooth(k));
    face(shield,q,{x:.25*-dir.z,y:.84,z:.5+.25*dir.x},t*45,lerp(1,1.12,k));
    once('throw',0,()=>{fx.shock({at:{x:p.x,y:p.y+1.3,z:p.z},radius:2.2,life:.34,color:BLUE,up:{x:dir.x,y:0,z:dir.z},wall:.2});say('shieldThrow');});
    const way={x:dir.x,y:0,z:dir.z};(bag.blur??=fx.spin({at:q,radius:1.12,color:BLUE,core:FOAM,speed:7})).move(q,shield.quaternion);
    (bag.wake??=fx.fire({kind:'comet',at:q,radius:.75,height:5,life:9,color:BLUE,core:FOAM,dir:way})).move(q,way);
    return;
  }
  // missed: it swings wide and comes home to the raised arm
  const x=clamp(t/.46),h=v.head,e=smooth(x);
  if(x<1){const side=Math.sin(PI*x)*2.2,q=mix(h,L,e);q.x-=dir.z*side;q.z+=dir.x*side;q.y+=Math.sin(PI*x)*1.1;face(shield,q,{x:0,y:.84,z:.5},t*30,1.1);(bag.blur??=fx.spin({at:q,radius:1.12,color:BLUE,core:FOAM,speed:5})).move(q,shield.quaternion);}
  else{once('home',.46,()=>{bag.blur?.end(.08);say('shieldCatch');});wear(m,shield,lerp(1.05,.62,smooth((t-.46)/.2)));}
  once('spent',0,()=>bag.wake?.end(.2));
}
