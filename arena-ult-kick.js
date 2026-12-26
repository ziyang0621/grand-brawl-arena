// 灶火's level-3 ultimate 「烈焰飞轮脚」. Interface: see arena-film.js.
// Rush: he crosses the stage as a whirlwind kick, a saw blade of fire. Film: the saw grinds into the enemy and pushes him along; a kick straight up;
// a zigzag of flying kicks that climbs into the sky; he lands without a sound, his back to the falling enemy; one last spinning kick; the enemy
// crosses the whole stage and goes through a house (k = .82) while the cook stands in front of it, leg still up, and then sees to his tie.
//
// Everything is written in seconds (s = secs(k)) and in vectors [x,y,z]: a body is {p: his hips, u: where his head points, f: where he faces, frame}.
// The clip 'ult' (tools/blender/tripo_ult_kick.py) is a sheet of key poses; P names their frames.
const FILM=5,HIT=3.46,HOLD=.36,LAST=.98;
const CUT={grind:0,up:.58,air:.98,calm:1.98,kick:2.66,fly:3.04,crash:HIT};
const P={saw:[0,4],fold:9,up:[16,21],tuck:28,side:[33,38],cross:43,left:[48,53],drop:58,land:62,calm:[68,76],coil:80,last:[85,92],show:[98,106],down:115,tie:[121,124,128]};
const DART=.068;                          // from one side of the enemy to the other
const HIP=2,FOE=1.55;                      // height of the hips above the feet: the point their bodies turn about
const RED='#ff3d0c',HOT='#ffd45a',GOLD='#ff9a1f';
const kAt=s=>s<=HIT?.82*s/HIT:s<=HIT+HOLD?.82:.82+(LAST-.82)*(s-HIT-HOLD)/(FILM-HIT-HOLD);
const secs=k=>k<=.82?k/.82*HIT:HIT+HOLD+(k-.82)/(LAST-.82)*(FILM-HIT-HOLD);

// ---- small vector kit
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
const add=(a,b,n=1)=>[a[0]+b[0]*n,a[1]+b[1]*n,a[2]+b[2]*n],mul=(a,n)=>[a[0]*n,a[1]*n,a[2]*n],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>mul(a,1/(len(a)||1)),mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const xyz=([x,y,z])=>({x,y,z}),arr=p=>[p.x,p.y,p.z],Y=[0,1,0];
const out=t=>1-(1-t)**3,io=t=>t*t*(3-2*t),span=(s,a,b)=>clamp((s-a)/(b-a));
const turn=(a,n,w)=>add(add(mul(a,Math.cos(w)),cross(n,a),Math.sin(w)),n,dot(n,a)*(1-Math.cos(w)));   // a turned about the unit axis n
// Head and face direction -> the angles of the model (order YXZ, face +Z). u need not be square to f.
export function angles(u,f){
  f=unit(f);const x=unit(cross(u,f)),y=cross(f,x);
  return {pitch:Math.asin(clamp(-f[1],-1,1)),yaw:Math.atan2(f[0],f[2]),roll:Math.atan2(x[1],y[1])};
}
const body=(b,hip,clip='ult')=>({x:b.p[0],y:b.p[1]-hip,z:b.p[2],...angles(b.u,b.f),pivot:hip,clip,frame:b.frame,hide:b.hide});
const pose=([a,b],t)=>lerp(a,b,clamp(t));

// ---- where everything happens, worked out once per film
const plans=new WeakMap();
function layout(g){
  let L=plans.get(g);if(L)return L;
  const d=unit([g.dir.x,0,g.dir.z]),e2=[Math.sin(g.theta),0,Math.cos(g.theta)];let e1=[e2[2],0,-e2[0]];if(dot(e1,d)<0)e1=mul(e1,-1);   // e1: across the picture, the way the rush went; e2: towards the audience
  const T=arr(g.T),S=arr(g.S),E=arr(g.E),H=arr(g.H),floor=g.T.y,calm=g.shots?.length===1;
  // how far the saw can push him before something solid is in the way
  let push=0;while(push<(calm?1.2:2.4)){const q=add(T,d,push+1);if(Math.abs(q[0])>16.8||q[2]>9.6||q[2]<-9.6||g.solid.some(b=>!b.rail&&b.y1>floor+.35&&q[0]>b.x0-.3&&q[0]<b.x1+.3&&q[2]>b.z0-.3&&q[2]<b.z1+.3))break;push+=.2;}
  const to=[E[0]-S[0],0,E[2]-S[2]],kd=len(to)>.5?unit(to):d,V=add(T,d,push);
  // the zigzag: [when, where he is hit (across, up), direction of the kick in the picture, pose]
  const kicks=[[.10,[.1,5.0],[1,.62],'side'],[.31,[.5,5.9],[-1,.72],'left'],[.49,[-.2,6.8],[1,.78],'side'],[.64,[.35,7.7],[-1,.7],'left'],[.77,[0,8.8],[.12,1],'up']]
    .map(([s,[x,y],[a,b],how])=>({s:CUT.air+s,at:add(add(V,e1,x),Y,calm?4.2+(y-5)*.3:y),k:unit(add(mul(e1,a),Y,how==='up'||g.aspect<1?b*1.2:b*.42)),how}));
  L={g,d,e1,e2,T,S,E,H,V,floor,push,kd,kicks,calm,foot:add(S,Y,HIP),hang:(dot(kd,e1)<0?-1:1)*(g.aspect<1?1.15:1.75),wall:g.E.wall?[E[0],E[1]+.6,E[2]-1.5]:add(E,Y,.8)};
  L.big=clamp(len(add(L.wall,S,-1))/13,.55,1);   // houses close behind him: a smaller explosion fills the picture as well
  plans.set(g,L);return L;
}
// The axis of the whirlwind: upright, tipped towards the lens so that the disc of fire is seen as a disc.
const axis=(d,e2)=>unit(add(add(Y,e2,.72),d,.10));
function sawAt(p,d,n,w){const a=unit(add(d,n,-dot(d,n)));return {p,u:n,f:turn(a,n,w),frame:pose(P.saw,.5+.5*Math.sin(w*.5))};}
const SPIN=5.4*TAU;

// ---- the cook
export function castPose(g,s){
  const L=layout(g),{d,e1,e2,S,H,V}=L;
  if(s<CUT.up){   // the saw: the first blow holds for a moment, then it bites
    const p0=add(H,Y,HIP),go=span(s,.12,CUT.up-.02),p=add(add(L.T,d,-1.75+L.push*io(go)),Y,HIP+.3*go),q=mix(p0,p,out(span(s,0,.06)));
    return sawAt(q,d,axis(d,e2),SPIN*Math.max(0,s-.10)*(.6+.4*go));
  }
  if(s<CUT.air){  // straight up: he drops his shoulders and the leg goes through the roof
    const t=s-CUT.up,b=out(span(t,.03,.12)),back=add(V,d,-lerp(1.7,.95,b)),p=add(back,Y,HIP+1.1*out(span(t,.05,.40)));
    return {p,u:unit(add(Y,d,lerp(.35,-.62,b))),f:unit(add(d,Y,lerp(-.25,.62,b))),frame:t<.10?lerp(P.fold,P.up[0],out(span(t,.02,.10))):pose(P.up,(t-.1)/.3)};
  }
  if(s<CUT.calm){ // from side to side, higher every time
    const n=L.kicks.length;let i=0;while(i<n-1&&s>=L.kicks[i+1].s-DART)i++;
    const k=L.kicks[i],hold=s-k.s,at=q=>add(q.at,q.k,q.how==='up'?-2.05:-2.35),here=at(k),last=i?at(L.kicks[i-1]):add(add(V,Y,2.6),e1,-1.6);
    const go=1-(1-span(s,k.s-DART,k.s))**2,p=add(mix(last,here,go),k.k,.22*out(clamp(hold/.2)));
    const flat=unit([k.k[0],0,k.k[2]]),u=k.how==='up'?unit(add(Y,e1,-.95)):unit(add(cross(cross(k.k,Y),k.k),Y,.001)),f=k.how==='up'?unit(add(e1,Y,.95)):k.k;
    const frames=P[k.how],from=k.how==='left'?P.cross:k.how==='up'?P.fold:P.tuck;
    return {p,u,f:go<1&&k.how!=='up'?unit(mix(flat,f,go)):f,frame:go<1?lerp(from,frames[0],go):pose(frames,hold/.16)};
  }
  const face=unit(add(e2,e1,-.35)),stand=add(S,Y,HIP);
  if(s<CUT.kick){ // lands without a sound, his back to the falling enemy
    const t=s-CUT.calm,fall=span(t,0,.16);
    return {p:add(stand,Y,1.5*(1-fall)**1.5),u:Y,f:face,frame:t<.16?lerp(P.drop,P.land,fall**2):t<.30?lerp(P.land,P.calm[0],io(span(t,.16,.30))):pose(P.calm,(t-.3)/.35)};
  }
  const a0=Math.atan2(face[0],face[2]),a1=Math.atan2(L.kd[0],L.kd[2]);let whole=a1-a0;while(whole<Math.PI*.75)whole+=TAU;while(whole>Math.PI*2.75)whole-=TAU;
  const flat=a=>[Math.sin(a),0,Math.cos(a)];
  if(s<CUT.fly){  // coil, one turn, and the heel
    const t=s-CUT.kick,w=io(span(t,.03,.15));
    return {p:add(stand,L.kd,.12*w),u:Y,f:flat(a0+whole*w),frame:t<.07?lerp(P.calm[1],P.coil,io(t/.07)):t<.15?lerp(P.coil,P.last[0],out(span(t,.07,.15))):pose(P.last,(t-.15)/.2)};
  }
  // the turn carries him round until he faces the lens again, the leg still in the air
  const hero=finale(g).face,a2=Math.atan2(hero[0],hero[2]);let rest=a2-a1;while(rest<0)rest+=TAU;
  const t=s-CUT.fly,w=out(span(t,0,.28)),q=s-HIT-HOLD;
  const frame=t<.28?lerp(P.last[1],P.show[0],io(t/.28)):q<.16?pose(P.show,(s-HIT)/(HOLD+.16)):q<.42?lerp(P.show[1],P.down,io(span(q,.16,.42))):q<.72?lerp(P.down,P.tie[0],io(span(q,.42,.72))):q<.9?lerp(P.tie[0],P.tie[1],io(span(q,.72,.9))):lerp(P.tie[1],P.tie[2],io(span(q,.9,1.2)));
  return {p:stand,u:Y,f:flat(a1+rest*w),frame};
}

// ---- the enemy. Whatever hits him, he folds round the foot (frame 4 of 'down_back': seat first, arms and legs trailing); in between he floats.
const folded=(p,k,u,frame=4)=>({p,u,f:mul(k,-1),frame,clip:'down_back'});
export function foePose(g,s){
  const L=layout(g),{d,e1,e2,T,V,S,kd}=L;
  if(s<CUT.up){
    const go=span(s,.12,CUT.up-.02),p=add(add(T,d,L.push*io(go)+.32*out(span(s,0,.07))),Y,FOE+.4*go+Math.sin(s*95)*.05*(s>.12));
    return {p,u:unit(add(Y,d,.40+.3*go)),f:mul(d,-1),frame:3+1.5*Math.abs(Math.sin(s*31)),clip:'flinch_high'};
  }
  if(s<CUT.air){
    const t=s-CUT.up,up=span(t,.09,.40),p=add(add(add(V,d,.25+.2*up),e2,1.5*up*up),Y,FOE+.4+(L.calm?1.3:4.1)*out(up));   // up, and past the lens
    return folded(p,unit(add(Y,d,lerp(-.2,-.5,up))),unit(add(d,Y,.25)),lerp(3,5,up));
  }
  if(s<CUT.calm){
    const n=L.kicks.length;let i=-1;while(i<n-1&&s>=L.kicks[i+1].s)i++;
    if(i<0){const k=L.kicks[0];return {p:add(k.at,Y,-.7*(1-span(s,CUT.air,k.s))),u:unit(add(e1,Y,.35)),f:unit(add(mul(e1,-.2),Y,-1)),frame:6,clip:'down_back'};}
    // thrown the way of the kick, slowing down, until the next foot is there
    const k=L.kicks[i],next=L.kicks[i+1],t=s-k.s,push=out(clamp(t/.15)),p=next?mix(k.at,next.at,push*.94):add(k.at,Y,(L.calm?.8:1.9)*out(clamp(t/.26)));
    const u=unit(add(add(Y,k.k,-dot(k.k,Y)),[0,0,0]));return folded(p,k.k,k.how==='up'?e1:u,lerp(3,6,push));
  }
  const near=add(add(S,kd,2.35),Y,2.15),aside=mul(e1,L.hang);
  if(s<CUT.kick+.15){   // falls slowly behind him, head first
    const t=span(s,CUT.calm,CUT.kick+.15),p=add(add(near,Y,6.2*(1-t)**1.2*(L.calm?.3:1)),aside,s<CUT.kick?1:0),w=lerp(2.6,.15,t**.8);
    return {p,u:unit(turn(Y,kd,w)),f:unit(add(mul(kd,-1),e1,.8*(1-t))),frame:lerp(9,4,t),clip:'down_back'};
  }
  if(s<CUT.fly){const t=s-CUT.kick-.15;return folded(add(near,kd,.22*out(clamp(t/.1))),unit(add(kd,Y,.12)),unit(add(Y,kd,-.2)),lerp(3,4.6,clamp(t/.12)));}
  if(s<HIT){
    const t=span(s,CUT.fly,HIT),a=add(near,kd,.22),p=add(mix(a,L.wall,t**1.15),Y,1.1*Math.sin(Math.PI*t));
    return folded(p,kd,unit(turn(Y,kd,-.5+1.1*t)),4.4);
  }
  const t=s-HIT,p=mix(L.wall,add(L.E,Y,FOE),io(span(t,HOLD,FILM-HIT)));
  return {p,u:unit(add(Y,e1,.35)),f:unit(add(mul(kd,-1),Y,.15)),frame:4,clip:'knock',hide:t>HOLD+.12&&t<FILM-HIT-.05};
}

// ---- the lens
const eye=(look,yaw,pitch,dist)=>add(look,[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],dist);
const yawOf=v=>Math.atan2(v[0],v[2]);
const jolt=(s,at,amp,f=88)=>s<at?0:amp*Math.exp(-(s-at)*11)*Math.sin((s-at)*f);
const view=fn=>(g,k)=>{const L=layout(g),s=secs(k),tall=g.aspect<1,v=fn(L,s,tall,g);v.pos[1]=Math.max(L.floor+.3,v.pos[1]);return {pos:xyz(v.pos),look:xyz(v.look),fov:v.fov,roll:v.roll||0};};
const limit=yaw=>clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw)),-1.13,1.13);
// Which way is right in the picture for a lens at this yaw: +1 when e1 (the way of the rush) runs to the right.
const sign=(L,yaw)=>Math.sign(L.e1[0]*Math.cos(yaw)-L.e1[2]*Math.sin(yaw))||1;
// What has to stay in the picture, taken from the bodies themselves (they are upside down half of the time).
const see=(...what)=>(g,k)=>{const s=secs(k),a=castPose(g,s),b=foePose(g,s),all={head:add(a.p,a.u,1.65),hair:add(a.p,a.u,2.1),hips:a.p,boots:add(a.p,a.u,-1.9),foot:a.frame>=P.up[0]&&a.frame<=P.up[1]?add(a.p,Y,1.9):add(add(a.p,a.f,1.95),a.u,.1),foe:add(b.p,b.u,1.2),crown:add(b.p,b.u,1.75),belly:b.p,legs:add(b.p,b.u,-1.2)};return what.map(n=>xyz(all[n]));};
// The palms beside the decks are painted scenery the planner does not know: how far the nearest one is from the line between lens and fighters.
const PALMS={port:[[-15.5,-6.5],[15.8,-7.8]],desert:[[-15.5,-7.2],[15.5,-6.5]]};
const palmGap=(L,p,q)=>Math.min(9,...(PALMS[L.g.stage]||[]).map(([x,z])=>{const vx=Math.sin(q)*6,vz=Math.cos(q)*6,t=clamp(((x-p[0])*vx+(z-p[2])*vz)/36);return Math.hypot(p[0]+vx*t-x,p[2]+vz*t-z);}));
const underPalm=L=>(PALMS[L.g.stage]||[]).some(([x,z])=>Math.hypot(x-L.V[0],z-L.V[2])<4.2);
const aside=(L,a,by)=>{const near=yawOf(L.e2),score=q=>Math.abs(Math.sin(q-a))-.15*Math.abs(q-near)-(Math.abs(L.T[0]+Math.sin(q)*5)>16.5?.5:0)-(palmGap(L,L.T,q)<2.2?.6:0);   // not out over the end of the stage, where masts and palms stand
  return [a+by,a-by,a+Math.PI-by,a-Math.PI+by].map((q,i)=>[limit(q),score(limit(q))-(i>1?.12:0)]).sort((p,q)=>q[1]-p[1])[0][0];};   // the same, but rather on the side the audience has been sitting on
const beside=(L,a,by)=>{const score=q=>Math.abs(Math.sin(q-a))-(palmGap(L,add(L.S,L.kd,1.2),q)<1.9?.6:0);return [a+by,a-by,a+Math.PI-by,a-Math.PI+by].map((q,i)=>[limit(q),score(limit(q))-(i>1?.12:0)]).sort((p,q)=>q[1]-p[1])[0][0];};   // the more sideways of the two, as far as the lens may turn
// On a deck with a rail a lens further out than this stands over the water: it has to look over the rail, and the rail may cover his shoes.
const overRail=(L,d)=>Boolean(L.g.edge)&&L.S[2]+d>11.2;
const room=(L,yaw)=>L.g.edge?(10.2-L.T[2])/Math.cos(yaw):99;   // how far the lens may stand off the first target without leaving the deck
const SHOTS=[
  {k:kAt(CUT.grind),keep:'ab',who:(g,k)=>see('head','hips','foe',room(layout(g),aside(layout(g),yawOf(layout(g).d),g.aspect<1?.87:1.23))<5.8?'belly':'legs')(g,k),view:view((L,s,tall)=>{
    const c=castPose(L.g,s).p,f=foePose(L.g,s).p,yaw=aside(L,yawOf(L.d),tall?.87:1.23),look=add(mix(c,f,.55),Y,.3+jolt(s,0,.22));
    const full=tall?10.4:7.4,free=room(L,yaw),over=free<5.8,d=over?full:Math.min(full,free);   // stay on the deck if there is room, else look over the rail
    return {look,pos:eye(look,yaw,over?.16:-.12,d-.8*io(span(s,.1,.5))),fov:2*Math.atan(Math.tan((tall?26:21)*Math.PI/180)*full/d)*180/Math.PI,roll:sign(L,yaw)*(tall?-13:-7)};})},
  {k:kAt(CUT.up),keep:'ab',who:(g,k)=>see(...(secs(k)<CUT.up+.16?['hips','head','belly']:['hips','foot','belly']))(g,k),view:view((L,s,tall)=>{
    const t=span(s,CUT.up,CUT.air),yaw=aside(L,yawOf(L.d),1.02),c=add(L.V,L.d,-.5),look=add(c,Y,lerp(2.0,tall?4.7:4.4,io(clamp(t*1.3)))+jolt(s,CUT.up+.1,.25));
    const p=add(add(c,[Math.sin(yaw),0,Math.cos(yaw)],tall?5.4:4.9),Y,.4);return {look,pos:p,fov:tall?66:64,roll:sign(L,yaw)*6};})},
  {k:kAt(CUT.air),keep:'ab',who:(g,k)=>see(g.aspect<1?'hair':'head','hips','belly')(g,k),view:view((L,s,tall)=>{
    // it climbs with them and leans to the side he kicks from
    const yaw=yawOf(L.e2)+sign(L,yawOf(L.e2))*lerp(-.28,.28,span(s,CUT.air,CUT.calm)),slide=q=>-(tall?1.5:.35)*dot(q.k,L.e1),high=q=>q.at[1]-q.k[1]*.95+.2;
    let aim=slide(L.kicks[0]),y=high(L.kicks[0])-.5*(1-io(span(s,CUT.air,L.kicks[0].s)));for(const [i,q] of L.kicks.entries())if(i){aim=lerp(aim,slide(q),io(span(s,q.s-(tall?DART:.12),q.s+.01)));y=lerp(y,high(q),io(span(s,L.kicks[i-1].s,q.s)));}
    y+=.9*out(span(s,L.kicks.at(-1).s,CUT.calm));let look=add([L.V[0],y,L.V[2]],L.e1,aim+.1);
    const n=L.kicks.filter(q=>q.s<=s).pop();if(n)look=add(look,n.k,jolt(s,n.s,.24));
    return {look,pos:eye(look,limit(yaw),-.34,tall?8.8:7.6),fov:tall?54:44,roll:sign(L,yaw)*lerp(-9,9,span(s,CUT.air,CUT.calm))};})},
  {k:kAt(CUT.calm),keep:'a',who:(g,k)=>see('head',overRail(layout(g),4.6)?'hips':'boots')(g,Math.max(k,kAt(CUT.calm+.2))),view:view((L,s,tall)=>{
    const t=span(s,CUT.calm,CUT.kick),yaw=limit(yawOf(L.e2)-sign(L,yawOf(L.e2))*.10),look=add(add(L.S,Y,tall?2.1:1.88),L.e1,(tall?.35:1.15)*Math.sign(L.hang||1));
    return {look,pos:add(add(look,[Math.sin(yaw),0,Math.cos(yaw)],lerp(tall?6.2:5.4,tall?5.6:4.6,io(t))),Y,overRail(L,4.6)?.6:-1.5),fov:tall?60:55,roll:0};})},
  {k:kAt(CUT.kick),keep:'ab',who:see('head','boots','foe'),view:view((L,s,tall)=>{
    const yaw=beside(L,yawOf(L.kd),tall?.95:1.2),look=add(add(L.S,L.kd,1.2),Y,(tall?2.0:1.85)+jolt(s,CUT.kick+.15,.3));
    return {look,pos:eye(look,yaw,-.16,(tall?7.6:6.2)-.9*out(span(s,CUT.kick+.15,CUT.fly))),fov:tall?56:46,roll:tall?14:5};})},
  {k:kAt(CUT.fly),keep:'b',who:see('crown','belly','legs'),view:view((L,s,tall)=>{
    const f=foePose(L.g,s).p,a=yawOf(L.kd),yaw=beside(L,a,.95),look=add(add(f,L.kd,-.1),Y,.35);
    return {look,pos:eye(look,yaw,-.10,6.2),fov:tall?56:44,roll:(tall?58:16)*Math.sign(Math.sin(yaw-a))};})},
  {k:kAt(CUT.crash),keep:'A',who:(g,k)=>see('head',overRail(layout(g),finale(g).d)?'hips':'boots')(g,k),view:view((L,s,tall,g)=>{
    const {yaw,far,d}=finale(g),fov=tall?64:2*Math.atan(3.2/d)*180/Math.PI,push=out(span(s,HIT+HOLD,FILM)),to=[Math.sin(yaw),0,Math.cos(yaw)],right=[Math.cos(yaw),0,-Math.sin(yaw)];
    const look=add(add(L.S,right,far*(tall?.7:1.35)*(1-.3*push)),Y,(tall?2.3:2.05)+jolt(s,HIT,.35));
    return {look,pos:add(add(L.S,to,d-(tall?.5:1.1)*push),Y,overRail(L,d)?2.9:.45),fov,roll:far*3};})}
];
// Reduced motion: one lens that never moves, near enough to read the figures, with the house in the background.
const still={k:0,keep:'ab',who:(g,k)=>see(...(secs(k)<CUT.fly?['head','hips','belly']:['head','hips']))(g,k),view:view((L,s,tall,g)=>{
  const f=finale(g).yaw,side=yawOf(L.d),yaw=Math.abs(Math.sin(f-side))>.6?f:aside(L,side,1.1),look=add(mix(L.S,add(L.T,L.d,L.push),.5),Y,tall?3.4:3);
  return {look,pos:add(add(look,[Math.sin(yaw),0,Math.cos(yaw)],tall?11:9.5),Y,-.6),fov:tall?60:48,roll:0};})};
// The last picture: the cook large in front, the house he has kicked the enemy into behind his shoulder. Turn round him until the two stand the wanted angle apart.
function finale(g){
  const L=layout(g);if(L.last)return L.last;
  const tall=g.aspect<1,want=tall?.27:.50,D=Math.max(3,len(add(L.wall,L.S,-1))),line=yawOf(L.kd)+Math.PI,d=clamp((g.edge?10.4:99)-L.S[2],6,tall?6.2:8.4);let a=0;while(a<1.3&&Math.atan2(D*Math.sin(a),d+D*Math.cos(a))<want)a+=.02;
  // of the two sides the one from which the house can be seen, else the one nearer to the audience's
  const hidden=yaw=>{const p=add(add(L.S,[Math.sin(yaw),0,Math.cos(yaw)],d),Y,.8),q=add(L.wall,Y,1);let n=0;for(let i=4;i<38;i++){const [x,y,z]=mix(p,q,i/40);if(g.solid.some(b=>!b.rail&&x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&y>b.y0&&y<b.y1))n++;}return n>2?3:0;};
  const yaw=[line+a,line-a].map(limit).sort((p,q)=>Math.abs(p)+hidden(p)-Math.abs(q)-hidden(q))[0],right=[Math.cos(yaw),0,-Math.sin(yaw)],w=add(L.wall,L.S,-1),far=Math.sign(dot(right,w))||1;   // far: on which side of him the house is, +1 = right
  return L.last={yaw,far,d,face:unit(add(mul(right,far*(tall?.75:1.15)),[Math.sin(yaw),0,Math.cos(yaw)],.75))};
}

// ---- effects
const FOOT={kick:'tripo0_Left_Limb_',base:'tripo1_Right_Limb_'};   // the names in his rig are mirrored: the first is the leg the clip calls RF
const bone=(m,n)=>{const b=m?.glb?.bones?.[n];if(!b)return null;b.updateWorldMatrix(true,false);const e=b.matrixWorld.elements;return [e[12],e[13],e[14]];};
function leg(m,side='kick'){   // knee, ankle and sole of a leg; a model without these bones kicks with the hip
  const a=bone(m,FOOT[side]+'1'),b=bone(m,FOOT[side]+'2');if(a&&b)return {knee:a,ankle:b,sole:add(b,unit(add(b,a,-1)),.42)};
  const p=arr(m.root.position);return {knee:add(p,Y,1.4),ankle:add(p,Y,1),sole:add(p,Y,.8)};
}
const FIRE={color:RED,core:HOT};
// The disc of fire: its axis is the axis he spins about.
const disc=(p,n)=>[xyz(p),angles(Math.abs(n[1])>.9?[0,0,-1]:Y,n)];
function saw(v,p,n,d,radius=2.15){
  const [at,turned]=disc(p,n),w=keep(v,'wheel',()=>v.fx.fire({kind:'wheel',at,radius,life:Infinity,rise:.05,spin:9,heads:2,...FIRE}));w.move(at,turned);
  if(d){const back=add(p,d,.2);keep(v,'comet',()=>v.fx.fire({kind:'comet',at:xyz(back),dir:xyz(d),radius:1.15,height:5.2,life:Infinity,rise:.05,...FIRE})).move(xyz(back),xyz(d));}
}
const own=v=>v.prop('own',()=>{const all=new Map();return {all,kill(){for(const h of all.values())h.kill?.();all.clear();}};}).all;
const keep=(v,name,make)=>{const all=own(v);if(!all.has(name))all.set(name,make());return all.get(name);};
const drop=(v,name)=>{const all=own(v),h=all.get(name);if(h){all.delete(name);if(name==='ember')h.kill();else h.end?.();}};
// An impact star belongs behind the bodies: their black shapes in front of it are the picture.
// A flame that stands on something: a comet whose path is written beforehand, from high up down to p.
function standing(v,p,radius,height){
  const h=v.fx.fire({kind:'comet',at:xyz(add(p,Y,height+2.2*radius)),dir:{x:0,y:-1,z:0},radius,height,life:Infinity,rise:.05,...FIRE});for(let i=9;i>=0;i--)h.move(xyz(add(p,Y,height*i/10)),{x:0,y:-1,z:0});return h;
}
const lensAt=(v,L)=>arr((L.calm?still:SHOTS.filter(q=>v.k>=q.k-1e-6).pop()).view(L.g,v.k).pos);
const behind=(v,L,p,n)=>{const q=add(p,lensAt(v,L),-1);return add(p,unit([q[0],0,q[2]]),n);};   // the same spot, n further from the lens
function star(v,L,p,o={}){
  const h=v.fx.burst({at:xyz(add(p,unit(add(p,lensAt(v,L),-1)),o.back??1.5)),color:GOLD,core:'#fff3b0',pull:0,...o});
  if(h?.mesh)h.mesh.material.depthTest=true;return h;
}
function heel(v,m,{size=.4,tail=1.6,dir}={}){
  const l=leg(m),along=dir||unit(add(l.sole,l.knee,-1));
  keep(v,'heel',()=>v.fx.fire({kind:'comet',at:xyz(l.sole),dir:xyz(along),radius:size,height:tail,life:Infinity,rise:.06,...FIRE})).move(xyz(l.sole));return l;
}
const RIBBON={color:RED,core:HOT,width:1,life:.2};
function flight(v){
  const {fx,phase,p,m,t,once,say}=v;
  if(phase==='ready'){
    for(const [i,s] of [.17,.30].entries())once('tap'+i,s,()=>{const l=leg(m),at=xyz([l.sole[0],p.y+.12,l.sole[2]]);fx.sparks({at,n:10,speed:5,dir:{x:0,y:1,z:0},spread:1.4,color:GOLD,core:HOT,life:.3});if(i===0)say('hit',{x:p.x});
      else{fx.fire({kind:'ring',at:{x:p.x,y:p.y+.03,z:p.z},radius:1.15,height:1.0,life:.42,...FIRE});fx.burst({at,size:1,color:GOLD,life:.2});say('flame',{x:p.x});}});
    if(t>.30){const l=leg(m);keep(v,'heel',()=>v.fx.fire({kind:'comet',at:xyz(l.sole),radius:.3,height:1.6,life:Infinity,rise:.06,...FIRE})).move(xyz(l.sole));}
    return;
  }
  const d=[v.u?.dx??p.fx,0,v.u?.dz??p.fz],n=axis(unit(d),[0,0,1]);
  drop(v,'heel');
  if(phase==='go'){
    const at=[p.x,p.y+HIP,p.z];saw(v,at,n,unit(d));
    once('go',0,()=>{const f={x:p.x-d[0]*.3,y:p.y+.05,z:p.z-d[2]*.3};fx.shock({at:f,radius:2.4,life:.35,...FIRE});fx.sparks({at:f,n:18,speed:9,dir:xyz(add(mul(d,-1),Y,.5)),spread:.7,...FIRE});if(!v.calm)fx.lines({kind:'rush',strength:.45,color:'#fff1c8',life:.3,angle:0});});
    v.every('licks',.03,.5,.05,()=>fx.fire({kind:'pillar',at:{x:p.x-d[0]*1.2,y:Math.max(0,p.y-.7),z:p.z-d[2]*1.2},radius:.5,height:1.3,life:.34,...FIRE}));
  }else{drop(v,'wheel');drop(v,'comet');once('smoke',.05,()=>fx.sparks({at:{x:p.x,y:p.y+.2,z:p.z},n:12,speed:4,...FIRE}));}
}
function draw(v){
  const {fx,A,B,g,once,every,say}=v,L=layout(g),s=secs(v.k),{d,e1,e2,V,S,E,kd,floor}=L,me=castPose(g,s),him=foePose(g,s),at=kAt;
  if(!A)return;
  v.prop('front',()=>{const cast=[A,B].filter(Boolean).map(m=>m.glb?.root||m.body);for(const o of cast)fx.front(o);return {kill(){for(const o of cast)fx.front(o,false);}};});
  if(B?.burnFx)B.burnFx.visible=false;for(const o of v.others||[])if(o?.burnFx)o.burnFx.visible=false;   // the little fire balls of the ordinary burn are not for a close-up
  const far=h=>{if(h?.mesh)h.mesh.material.depthTest=true;return h;};   // behind the cook in the foreground
  const near=(p,up=0)=>xyz(add(p,Y,up));

  // whoever else was in the way is swept off his feet and stays down for the rest of the film
  for(const o of v.others||[])if(o?.glb?.actions?.down_back){o.glb.pose('down_back',clamp(s-.08,0,.9)*24.4/24);o.body.rotation.set(0,Math.atan2(-d[0],-d[2]),0);}

  if(s<CUT.up){
    saw(v,me.p,axis(d,e2),null);
    const c=add(mix(me.p,him.p,.72),Y,-.1);
    once('contact',0,()=>{fx.impact({life:.075,color:RED});star(v,L,c,{size:3.2,spikes:18,life:.26});fx.shock({at:near(c),radius:3,life:.4,up:xyz(unit(add(mul(d,.6),e2,.9))),wall:0,...FIRE});say('explosion');v.pulse?.(.35);});
    every('grind',at(.12),at(CUT.up-.02),at(.04),()=>{fx.sparks({at:near(c),n:12,speed:15,dir:xyz(add(add(mul(d,-.7),Y,.9),e2,.35)),spread:.55,color:GOLD,core:'#fffbe0',life:.42,size:.08});});
    every('bite',at(.14),at(CUT.up-.05),at(.13),()=>{fx.burst({at:near(add(c,Y,.35*Math.sin(s*50))),size:.85,color:GOLD,life:.12});say('hit',{level:1});});
    every('floor',at(.1),at(CUT.up-.05),at(.07),()=>fx.fire({kind:'pillar',at:{x:him.p[0]-d[0]*.9,y:floor,z:him.p[2]-d[2]*.9},radius:.55,height:1.5,life:.45,...FIRE}));
    once('whirl',at(.1),()=>say('whirl'));
  }else{drop(v,'wheel');drop(v,'comet');}

  if(s>=CUT.up&&s<CUT.calm){
    const l=leg(A),up=s<CUT.air;if(up)drop(v,'heel');else heel(v,A,{size:.36,tail:2.8});
    if(up&&s>=CUT.up+.09){const q=behind(v,L,add(him.p,Y,.3),.7);keep(v,'rocket',()=>fx.fire({kind:'comet',at:xyz(q),dir:{x:0,y:1,z:0},radius:.95,height:5.5,life:Infinity,rise:.04,...FIRE})).move(xyz(q),{x:0,y:1,z:0});}else drop(v,'rocket');
    fx.trail('kick',{...RIBBON,life:.24}).push(xyz(mix(l.knee,l.ankle,.35)),xyz(l.sole));
  }
  once('launch',at(CUT.up+.09),()=>{
    const c=add(add(V,d,.1),Y,3.2);star(v,L,c,{size:2.9,life:.2,back:2.4});fx.fire({kind:'ring',at:{x:V[0]-d[0]*.95,y:floor,z:V[2]-d[2]*.95},radius:1.5,height:1.5,life:.5,...FIRE});
    fx.shock({at:{x:V[0],y:floor,z:V[2]},radius:3.2,life:.42,wall:.5,...FIRE});fx.sparks({at:near(c),n:26,speed:14,dir:{x:0,y:1,z:0},spread:.7,...FIRE});say('flame');say('launch');});
  if(!v.calm)once('sky',at(underPalm(L)?CUT.up:CUT.air),()=>fx.backdrop({kind:'sky',life:CUT.calm-(underPalm(L)?CUT.up:CUT.air)+.01,open:.01,out:.01,colors:['#1450bd','#2b7fe6','#74c0f7','#ffffff'],speed:1.5}));
  L.kicks.forEach((k,i)=>once('kick'+i,at(k.s),()=>{
    const c=add(k.at,k.k,-.3),was=i?add(L.kicks[i-1].at,L.kicks[i-1].k,-1.4):add(add(V,Y,3),e1,-1.4),last=i===L.kicks.length-1;
    fx.cut({from:xyz(add(c,k.k,-3.4)),to:xyz(add(c,k.k,2.6)),width:.15,color:RED,core:HOT,life:.22,draw:.03});
    star(v,L,c,{size:last?4.6:2.5,spikes:last?20:14,life:last?.3:.17,back:1.8});fx.sparks({at:near(c),n:14,speed:13,dir:xyz(k.k),spread:.7,...FIRE});
    fx.shock({at:near(c),radius:last?4:1.9,life:.3,up:xyz(k.k),wall:0,...FIRE});say('hit',{level:last?2:1});if(i%2)say('flame');
    if(last)say('launch');
  }));

  if(s>=CUT.calm&&s<CUT.kick){
    once('hush',at(CUT.calm),()=>{drop(v,'heel');fx.vignette({color:'#0a0410',alpha:.9,life:CUT.kick-CUT.calm+.05,rise:.12});});
    const l=leg(A);keep(v,'ember',()=>fx.glow({at:xyz(l.sole),size:1.0,color:'#ff7a2a',core:'#ffffff',life:Infinity,pull:.35})).move?.(xyz(l.sole));
    keep(v,'wick',()=>fx.fire({kind:'comet',at:xyz(l.sole),dir:{x:0,y:-1,z:0},radius:.2,height:1.0,life:Infinity,...FIRE})).move?.(xyz(add(l.sole,Y,.05)),{x:0,y:-1,z:0});
    once('step',at(CUT.calm+.16),()=>{say('land',{power:.25});fx.shock({at:near(S,.02),radius:1.3,life:.35,wall:0,...FIRE});});
    every('drift',at(CUT.calm+.1),at(CUT.kick),at(.07),()=>fx.sparks({at:xyz(l.sole),n:2,speed:2.2,dir:{x:0,y:1,z:0},spread:.8,gravity:-1.5,life:.6,size:.05,...FIRE}));
  }
  if(s>=CUT.kick){
    drop(v,'wick');drop(v,'ember');
    const l=leg(A);
    if(s<CUT.fly)keep(v,'last',()=>fx.fire({kind:'comet',at:xyz(l.sole),dir:xyz(kd),radius:.42,height:3.2,life:Infinity,...FIRE})).move(xyz(l.sole));else drop(v,'last');
    if(s>=HIT&&s<HIT+HOLD+.62)keep(v,'torch',()=>standing(v,l.sole,.36,2.8)).move(xyz(l.sole),{x:0,y:-1,z:0});else drop(v,'torch');
    if(s<CUT.fly)fx.trail('kick',{...RIBBON,life:.3}).push(xyz(mix(l.knee,l.ankle,.2)),xyz(l.sole));
  }
  once('coil',at(CUT.kick+.04),()=>say('whirl'));
  once('blow',at(CUT.kick+.15),()=>{
    const c=add(add(S,Y,2.2),kd,2.05);
    fx.backdrop({kind:'burst',life:CUT.fly-CUT.kick-.15,open:.02,out:.01,colors:['#5a0716','#e8261c','#ff8a1f','#fff0b8']});fx.impact({life:.08,color:RED});
    star(v,L,c,{size:4.6,spikes:22,life:.4,back:2});fx.burst({at:near(add(c,kd,-.1)),size:.9,color:GOLD,life:.12});fx.shock({at:near(c),radius:4,life:.42,up:xyz(kd),wall:0,...FIRE});
    fx.sparks({at:near(c),n:34,speed:18,dir:xyz(kd),spread:.6,...FIRE});say('explosion',{big:true});say('flame');v.pulse?.(.5);});
  if(s>=CUT.fly&&s<HIT){
    const view=SHOTS[5].view(g,v.k),a=heading(view,kd);
    once('streak',at(CUT.fly),()=>{if(!v.calm)fx.backdrop({kind:'streak',life:HIT-CUT.fly+.02,open:.01,out:.01,angle:a,colors:['#3a0610','#d8240f','#ff8a1f','#ffe9a8'],speed:1.6});say('whoosh',{heavy:true});});
    const q=behind(v,L,add(him.p,kd,.4),1.5);keep(v,'meteor',()=>{const h=fx.fire({kind:'comet',at:xyz(add(q,kd,-12.5)),dir:xyz(kd),radius:1.6*L.big,height:9,life:Infinity,rise:.03,...FIRE});for(let i=9;i>0;i--)h.move(xyz(add(q,kd,-i)),xyz(kd));return h;}).move(xyz(q),xyz(kd));
  }else drop(v,'meteor');
  once('crash',at(HIT)-1e-6,()=>{
    const w=L.wall,big=L.big,ground={x:w[0],y:g.E.wall?Math.max(floor,E[1]-1.5):floor,z:w[2]+.6};
    fx.flash({color:'#fff2d0',alpha:.75,life:.12});far(fx.burst({at:near(w),size:7*big,color:GOLD,core:'#fff3b0',spikes:26,life:.42,pull:0}));
    fx.fire({kind:'pillar',at:{...ground,z:ground.z-2.6},radius:2.7*big,height:13*big,life:FILM-HIT,rise:.09,...FIRE});fx.shock({at:ground,radius:7,life:.8,dome:1,...FIRE});
    fx.rocks({at:near(w),n:26,speed:13*big,color:'#e8b48a',size:.8*big,radius:1.6,life:1.5});fx.sparks({at:near(w),n:40,speed:20,dir:{x:0,y:.7,z:1},spread:1,life:.9,size:.13,...FIRE});
    const tall=g.aspect<1,side=finale(g).far;fx.glyph('烈焰',{...(tall?{x:0,y:.60,size:.40}:{x:-.68*side,y:.15,size:.32}),color:RED,edge:'#fff1cf',life:FILM-HIT-.55,tilt:-.08,column:!tall});
    say('crash');say('explosion',{big:true});say('finish');v.pulse?.(.6);});
  once('after',at(HIT+HOLD+.1),()=>{const w=L.wall;fx.rocks({at:near(w,1),n:14,speed:9*L.big,color:'#c98a68',size:.65*L.big,radius:2,life:1.2});for(const [x,h] of [[-2.1,3.4],[1.9,4.6]])fx.fire({kind:'pillar',at:{x:w[0]+x,y:Math.max(floor,E[1]-1.5),z:w[2]-.4},radius:.95,height:h*L.big,life:FILM-HIT-HOLD,...FIRE});say('rock');});
  every('embers',at(HIT+HOLD+.05),at(FILM-.1),at(FILM)*.012,x=>fx.sparks({at:xyz(add(add(S,kd,2+3*Math.abs(Math.sin(x*999))),[Math.sin(x*777)*3,.4,0])),n:3,speed:2.4,dir:{x:.2,y:1,z:.2},spread:.6,gravity:-1.2,life:.9,size:.06,...FIRE}));
  once('tap',at(HIT+HOLD+.42),()=>{const l=leg(A);say('land',{power:.3});fx.sparks({at:xyz(l.sole),n:12,speed:5,...FIRE});fx.shock({at:near(S,.02),radius:1.5,life:.35,wall:0,...FIRE});});
}
// The direction of a world vector on the screen, for a lens made by view(): radians, 0 = to the right, anticlockwise.
function heading(q,w){
  const f=unit([q.look.x-q.pos.x,q.look.y-q.pos.y,q.look.z-q.pos.z]),r=unit(cross(f,Y)),u=cross(r,f),a=Math.atan2(dot(u,w),dot(r,w));return a-(q.roll||0)*Math.PI/180;
}
export default {kind:'flameKick',glyphs:['烈焰'],frames:128,loop:true,rhythm:[[0,0],[HIT/FILM,.82],[(HIT+HOLD)/FILM,.82],[1,LAST]],
  beats:[.004,.05,.09,.13,.17,...[.10,.31,.49,.64,.77].map(s=>kAt(CUT.air+s)),kAt(CUT.kick+.15)],
  shots:SHOTS,still,
  // the flight belongs to the enemy: near the end of a deck it is so short that the cook's head would stand in it
  caster(g,k){const s=secs(k),q=body(castPose(g,s),HIP);if(s>=CUT.fly&&s<CUT.crash&&!layout(g).calm)q.hide=true;return q;},
  foe(g,k){const b=foePose(g,secs(k));return body(b,FOE,b.clip);},
  // The whirlwind of the rush: the same saw as in the film, turned about its own axis.
  body(p,u){
    if(!u||u.phase!=='go')return null;
    const w=u.t*SPIN,b=sawAt([0,0,0],[p.fx,0,p.fz],axis([p.fx,0,p.fz],[0,0,1]),w),a=angles(b.u,b.f);
    return {pitch:a.pitch,yaw:a.yaw-Math.atan2(p.fx,p.fz),roll:a.roll,pivot:HIP,lift:0};
  },
  flight,draw};
