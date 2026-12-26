// 红帆's level-3 ultimate 「赤潮十字斩」. Interface: see arena-film.js.
// He dashes through the enemy with a level cut, skids round, somersaults back over his head and falls past him with an upright cut. Then nothing:
// he straightens up, flicks the blade, silence - and both cuts open at once as a cross of light behind his back.
// The 'ult' clip is a string of key poses (FRAMES in tools/blender/tripo_ult_sword.py); every whole-body turn, leap and slide is made here.
import {EDGE,floorUnder} from './arena-core.js';
import {stageOf} from './arena-roster.js';

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t);return t*t*(3-2*t);},mix=(p,q,t)=>({x:lerp(p.x,q.x,t),y:lerp(p.y,q.y,t),z:lerp(p.z,q.z,t)});
const RED='#ff2418',HOT='#ffe6b8',CRIMSON='#c80f1e';
const LEN=5;   // seconds, RUSH.whirlwind.film

// The moments of the film as progress k; RHYTHM gives them their seconds.
const K={pass:.10,freeze:.125,skid:.135,brake:.30,crouch:.34,top:.50,hang:.54,split:.66,stay:.675,land:.68,settle:.72,rise:.76,still:.765,flick:.79,hush:.812,hit:.82};
const at=(s,k,e)=>[s/LEN,k,e];
const rhythm=[[0,0],at(.10,K.pass,'out'),at(.50,K.freeze),at(.52,K.skid),at(1.0,K.brake,'out'),at(1.12,K.crouch,'io'),at(1.50,K.top),at(1.84,K.hang),at(1.95,K.split,'in'),at(2.34,K.stay),at(2.36,K.land),
  at(2.62,K.settle,'out'),at(2.98,K.rise,'io'),at(3.10,K.still),at(3.20,K.flick,'out'),at(3.46,K.hush),at(3.50,K.hit,'in'),at(4.0,K.hit),[1,.93]];
// progress -> frame of the clip. Two entries with the same k are a cut: the picture changes there too.
const POSE=[[0,0],[K.pass,6],[K.freeze,16],[K.skid,18],[.2,25],[K.brake,30],[K.crouch,36],[.375,41],[.42,47],[.455,53],[K.top,60],[K.hang,66],[.60,70],[K.split,74],[K.stay,82],[K.land,82],[.69,88],[K.settle,94],[K.rise,108],[K.still,115],[.775,121],[K.flick,126],[K.hit,130],[.8201,130],[.8202,140],[.93,164]];
const table=(T,k)=>{for(let i=1;i<T.length;i++)if(k<=T[i][0]){const [a,p]=T[i-1],[b,q]=T[i];return b>a?lerp(p,q,(k-a)/(b-a)):q;}return T[T.length-1][1];};

// ---- The places of the film, worked out once per plan. `out`: the way from the enemy to where he ends up standing.
const plans=new WeakMap();
function places(g){
  let L=plans.get(g);if(L)return L;
  const {T,S}=g,d=Math.hypot(S.x-T.x,S.z-T.z)||1,out={x:(S.x-T.x)/d,y:0,z:(S.z-T.z)/d},lens={x:Math.sin(g.theta),y:0,z:Math.cos(g.theta)};
  const edge=stageOf(g.stage).edge,X=(edge?EDGE.x:14.5)-.5,Z=(edge?EDGE.zFront:8.5)-.5;
  const inside=p=>({...p,x:clamp(p.x,-X,X),z:clamp(p.z,-Z,Z)}),spot=(r,y=T.y)=>({x:T.x+out.x*r,y,z:T.z+out.z*r});
  const free=p=>Math.abs(p.x)<=X&&Math.abs(p.z)<=Z&&Math.abs(floorUnder(g.stage,p.x,p.z,T.y)-T.y)<.3&&floorUnder(g.stage,p.x,p.z,99)<T.y+.4;
  let far=Math.max(2.2,d);while(far<4.8&&free(spot(far+.25)))far+=.25;   // how far he may slide before a rail, a hole's edge or a house stops him
  const away=Math.atan2(out.x,out.z),side=Math.sin(away+Math.PI/2)*lens.x+Math.cos(away+Math.PI/2)*lens.z>0?1:-1;   // he always turns his chest past the lens, not his back
  const swing=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a)),rush=Math.atan2(g.dir.x,g.dir.z);
  L={out,lens,away,side,rush,swing,far:spot(far),near:spot(1.75),land:spot(Math.min(1.75,d-.9)),rest:spot(d-1.05),
    // One still shot (reduced motion): the leap has to stay inside it.
    top:{...inside(spot(-1.1)),y:T.y+(g.shots?.length===1?2.2:5.3)},mid:{x:T.x+lens.x*.8,y:T.y,z:T.z+lens.z*.8},fly:inside(spot(-1.5)),centre:{x:T.x,y:T.y+1.55,z:T.z}};
  plans.set(g,L);return L;
}

function caster(g,k){
  const L=places(g),{T,S,H}=g,frame=table(POSE,k);
  if(k<K.skid){   // through the enemy, on the lens's side of him; then the frozen lunge, still creeping on
    const f=clamp(k/K.pass),q=1-f,p={x:q*q*H.x+2*q*f*L.mid.x+f*f*L.near.x,y:lerp(H.y,T.y,f),z:q*q*H.z+2*q*f*L.mid.z+f*f*L.near.z},c=.28*clamp((k-K.pass)/(K.freeze-K.pass));
    return {x:p.x+L.out.x*c,y:p.y,z:p.z+L.out.z*c,yaw:lerp(L.rush,L.swing(L.rush,L.away),smooth(f*1.4-.4)),pitch:.42*(1-smooth(f*2)),pivot:1.3,frame};
  }
  if(k<K.brake){const f=(k-K.skid)/(K.brake-K.skid),p=mix({...L.near,x:L.near.x+L.out.x*.4,z:L.near.z+L.out.z*.4},L.far,f);
    return {...p,yaw:L.away+L.side*Math.PI*lerp(.42,1,smooth(f*1.5)),roll:-L.side*.16*(1-smooth(f*1.3)),pivot:.4,frame};}
  if(k<K.crouch)return {...L.far,yaw:L.away+L.side*Math.PI,frame};
  if(k<K.top){   // a somersault with a half turn in it: he takes off facing the enemy and hangs above him facing the way he will fall
    const f=(k-K.crouch)/(K.top-K.crouch),p=mix(L.far,L.top,f),turn=smooth((f-.12)/.80);
    return {...p,y:lerp(T.y,L.top.y,1-(1-f)**2.2),yaw:L.away+L.side*Math.PI*(1+smooth((f-.3)/.6)),pitch:Math.PI*2*turn-.0,pivot:1.35,frame};
  }
  if(k<K.hang){const f=(k-K.top)/(K.hang-K.top);return {x:L.top.x+L.out.x*.35*f,y:L.top.y+.30*Math.sin(f*2.2),z:L.top.z+L.out.z*.35*f,yaw:L.away,pitch:.16*f,pivot:1.6,frame};}
  if(k<K.split){const f=(k-K.hang)/(K.split-K.hang),a={x:L.top.x+L.out.x*.35,y:L.top.y+.30*Math.sin(2.2),z:L.top.z+L.out.z*.35},p=mix(a,L.land,f);
    return {...p,y:lerp(a.y,T.y,f**1.25),yaw:L.away,pitch:lerp(.16,0,f)+.45*Math.sin(Math.PI*f),pivot:1.6,frame};}
  if(k<K.land)return {...L.land,yaw:L.away,frame};
  const shown=turnTo(L.away,g.theta);
  if(k<K.hush)return {...mix(L.land,L.rest,smooth((k-K.land)/(K.settle-K.land))),yaw:L.away+shown*Math.max(0,1-1.45/(Math.abs(shown)+.001))*smooth((k-K.settle)/(K.rise-K.settle)),frame};
  if(k<=.8201)return {...L.rest,yaw:L.away+shown*.36,frame};
  const f=clamp((k-.82)/.11);return {...mix(L.rest,S,f),yaw:L.away+shown*lerp(.36,.16,f),frame};
}
const turnTo=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));   // the short way round from one heading to another

// The enemy does not know yet that he has been cut: he freezes, follows him with his eyes, freezes again - and is thrown up by the light.
function foe(g,k){
  const L=places(g),{T,E}=g,front=Math.atan2(-g.dir.x,-g.dir.z),yaw=L.swing(front,L.away);
  if(k<K.crouch)return {...T,yaw:front,pitch:k<.05?0:-.10,pivot:0,clip:'hurt',frame:k<.04?1:3.5};
  if(k<K.split){const f=smooth((k-K.crouch)/.12);return {...T,yaw:lerp(front,yaw,f),pitch:-.10*(1-f),clip:'hurt',frame:lerp(3.5,1.5,f)};}
  if(k<K.hit)return {...T,yaw,pitch:-.05,clip:'hurt',frame:4.5};
  const open=yaw+turnTo(yaw,g.theta)*.45;   // his chest to the lens, so the arms spread out in front of the cross
  if(k<=.8201)return {...T,y:T.y+.5,yaw:open,pitch:-.12,pivot:1.4,clip:'knock',frame:6};
  const f=clamp((k-.82)/.11),e=1-(1-f)**1.7;
  return {x:lerp(T.x,E.x,e),y:lerp(T.y+.5,E.y,e),z:lerp(T.z,E.z,e),yaw:open+turnTo(open,front)*smooth(f/.4),pitch:-.12*(1-f)-.4*Math.sin(Math.PI*f),pivot:1.4*(1-f),clip:'knock',frame:6+4*Math.sin(Math.PI*f)};
}

const shots=[
  {k:0,az:[36,42],d:[5.2,4.8],h:.6,on:.62,ly:1.35,fov:46,roll:-6,keep:'ab',top:-1.2,tall:{az:[52,55],d:[5.6,5.4],on:1}},
  {k:K.skid,az:-12,d:[5.4,4.6],h:.4,on:1,ly:1.45,fov:46,roll:6,keep:'a',top:-1.2},
  {k:.305,az:[-18,34],d:[6.6,3.9],h:.35,on:1,ly:[1.5,2.05],fov:52,roll:[-8,-3],keep:'a',rise:.72,top:.5,ease:'io'},
  {k:.545,az:34,d:7,h:.55,on:.6,ly:1.7,fov:44,roll:4,keep:'ab',clear:true,last:true,top:-1},
  {k:.678,az:[56,48],d:[3.7,2.8],h:[.5,1.7],on:[1,.84],ly:[1.9,2.55],fov:40,roll:0,keep:'a',top:-.3,ease:'io',tall:{az:[65,61],d:[4.6,3.7],on:[.86,.74],h:[.6,1.5],ly:[1.75,2.2]}},
  {k:.812,az:36,d:[6,5.6],h:.45,on:.3,ly:2,fov:50,roll:-5,keep:'ab',clear:true,top:-.2,shake:[.82,.3],tall:{az:32,d:[6.7,6.3],on:.5,ly:2.25,fov:48}},
  {rel:1,air:1.6,body:1,az:40,d:[5.6,5],h:.4,on:.8,ly:1.9,fov:52,roll:4,keep:'A',top:.4,tall:{az:38,d:[5.8,5.2],on:.72}}
];

// ---- Picture tools
const axes=fx=>{const e=fx.camera?.matrixWorld?.elements;return e?{r:{x:e[0],y:e[1],z:e[2]},u:{x:e[4],y:e[5],z:e[6]},n:{x:e[8],y:e[9],z:e[10]},p:{x:e[12],y:e[13],z:e[14]}}:null;};
const add=(p,...rest)=>{const o={x:p.x,y:p.y,z:p.z};for(const [v,s] of rest){o.x+=v.x*s;o.y+=v.y*s;o.z+=(v.z)*s;}return o;};
// A blade of light that stays level (or upright) in the picture whatever the lens does: its ends are laid out along the picture's own axes every frame.
function aim(h,c,angle,back,front,lift=0){
  if(!h||h.dead||!h.uniforms?.uA)return;const a=axes(h.fx);if(!a)return;const C=Math.cos(angle),N=Math.sin(angle),d={x:a.r.x*C+a.u.x*N,y:a.r.y*C+a.u.y*N,z:a.r.z*C+a.u.z*N},p=add(c,[a.n,lift]);
  const f=add(p,[d,-back]),t=add(p,[d,front]);h.uniforms.uA.value.set(f.x,f.y,f.z);h.uniforms.uB.value.set(t.x,t.y,t.z);h.uniforms.uL.value=back+front;
}
const line=(fx,c,angle,back,front,o)=>{const h=fx.cut({from:c,to:{x:c.x+1,y:c.y,z:c.z},...o});if(h)h.fx=fx;aim(h,c,angle,back,front,o.lift||0);return h;};
// Wind in the coat and the hair while the pose is held (the simulation is frozen, so nothing else moves them).
function wind(m,dir,force,t){
  const s=m?.glb?.tripoSway,e=s?.body?.matrixWorld?.elements;if(!e)return;const q=e[0]*e[0]+e[1]*e[1]+e[2]*e[2]||1;
  for(const [n,a,w] of [['hair',.15,9],['cloth',.27,7]]){const f=force*a*(.72+.28*Math.sin(t*w)+.12*Math.sin(t*w*2.3+1)),x=dir.x*f,y=(dir.y||0)*f+.05*force*Math.sin(t*w*1.4),z=dir.z*f;
    s.uniforms[n].value.set((e[0]*x+e[1]*y+e[2]*z)/q,(e[4]*x+e[5]*y+e[6]*z)/q,(e[8]*x+e[9]*y+e[10]*z)/q);}
}
// A blade of light that the cast can stand in front of (they are drawn over everything otherwise). The material goes back into the toolkit's pool as it was.
function behind(v,name,h){const o=h?.mesh,m=o?.material;if(!m)return h;v.prop('depth-'+name,()=>{m.depthTest=true;v.fx.front(o);return {kill(){m.depthTest=false;v.fx.front(o,false);}};});return h;}
const calmFace=m=>{const s=m?.glb?.tripoMarks;if(s?.anger)s.anger.visible=false;};   // no comic vein on his temple, least of all in every afterimage
// Smoke of a burn, poison bubbles and frost would hang still in front of the faces: the world stands while the film runs. They are back with the next frame of the fight.
const quiet=m=>{for(const n of ['burnFx','poisonFx','virusFx','iceFx'])if(m?.[n])m[n].visible=false;};
// The faces belong to the film: while it runs, nobody else may paint them (two painters would redraw the texture twice a frame).
function actFaces(v,L){
  const set=(m,name)=>v.prop('face-'+name,()=>{const own=m?.glb?.drawFace;if(own)m.glb.drawFace=()=>{};return {set:(e,x,y)=>own?.(e,x,y),kill(){if(own)m.glb.drawFace=own;}};});
  const k=v.k,me=set(v.A,'a'),all=[v.B,...v.others].map((m,i)=>set(m,'b'+i)),him={set:(...a)=>all.forEach(f=>f.set(...a))};
  if(k<K.freeze)me.set({brows:'angry',mouth:'shout'});else if(k<K.crouch)me.set({brows:'angry',mouth:'grit'});else if(k<K.land)me.set({brows:'angry',mouth:'shout'},0,-.4);
  else if(k<K.rise)me.set({eyes:'closed',brows:'angry',mouth:'frown'});else if(k<K.hit)me.set({brows:'angry',mouth:'frown'},k>K.flick?-L.side:0,0);
  else me.set({brows:'angry'});
  if(k<K.crouch)him.set({eyes:'hurt',mouth:'shout'});else if(k<K.split)him.set({mouth:'frown'},0,.8);else if(k<K.hit)him.set({brows:'sad',mouth:'frown'});else him.set({eyes:'hurt',mouth:'shout'});
}
const flat=(p,y)=>({x:p.x,y,z:p.z});

function draw(v){
  const {fx,once,every,prop,k,t,g,T,cast,A,B,say,calm}=v,L=places(g),C=L.centre,held=prop('held',()=>({lines:{},kill(){}})).lines;
  prop('front',()=>{for(const m of [A,B,...v.others])if(m)fx.front(m.root);return {kill(){for(const m of [A,B,...v.others])if(m)fx.front(m.root,false);}};});
  calmFace(A);actFaces(v,L);for(const m of [A,B,...v.others])quiet(m);for(const m of v.others)m?.glb?.pose?.(v.foe.clip,v.foe.frame/24);   // whoever else was hit freezes and flies with him
  const b=v.blade(A),back={x:-L.out.x,y:0,z:-L.out.z};
  // ---- the level cut
  if(b&&k<.115)fx.trail('sword-blade',{color:RED,core:HOT,life:.24}).push(b.base,b.tip);
  once('cut1',.03,()=>{fx.backdrop({kind:'ink',colors:['#08060b','#3a0810','#1c060d','#7a1420'],angle:-.06,life:.50,open:.05,out:.12});});
  once('line1',.055,()=>{held.a=line(fx,C,0,24,24,{width:.055,color:RED,core:'#ffffff',life:.52,draw:.05,out:.20});say('slashWave');say('parry');});
  once('burst1',.06,()=>{fx.burst({at:C,size:1.7,color:RED,core:'#fff3d8',spikes:16,life:.24});});
  // ---- skid
  if(k>=K.skid&&k<K.crouch){for(const [n,o,f] of [['a',.62,.5],['b',-.55,-.4]]){const q=add(cast,[L.lens,o],[L.out,f]);q.y=T.y+.06;fx.trail('sword-skid'+n,{color:RED,core:HOT,life:.55}).push(add(q,[L.lens,-.16]),add(q,[L.lens,.16]));}}
  every('grind',K.skid,K.brake-.03,.022,()=>{const f=v.at(A,'footR');fx.sparks({at:flat(f,T.y+.12),n:5,speed:8,size:.05,dir:{x:back.x,y:.6,z:back.z},spread:.5,color:'#ff5a1f',life:.32});});
  once('skid',K.skid,()=>say('whoosh',{heavy:true}));
  // ---- up and over
  once('gather',.31,()=>say('charge',{level:1}));
  once('spring',.345,()=>{fx.shock({at:L.far,radius:2.8,color:RED,core:HOT,life:.42});fx.rocks({at:L.far,n:9,speed:7,color:g.stage==='snow'?'#dfeaf5':'#a9835a',size:.3});say('launch');});
  if(b&&k>K.crouch&&k<.468)fx.trail('sword-wheel',{color:RED,core:HOT,life:.30}).push(b.base,b.tip);
  once('hang',K.top,()=>{const h=add(cast,[{x:0,y:1,z:0},1.9]);held.sun=fx.glow({at:add(h,[axes(fx)?.n||L.lens,-2.4]),size:6.5,color:'#ff6a1a',core:'#fff4cc',life:.62});fx.lines({strength:.55,color:'#fff1d8',life:.36});behind(v,'sun',held.sun);
    if(b){fx.burst({at:b.tip,size:.95,color:'#ffd9a0',core:'#ffffff',spikes:6,life:.34});}say('ice');});
  // ---- the upright cut
  if(b&&k>=K.hang-.004&&k<K.split+.002)fx.trail('sword-fall',{color:RED,core:HOT,life:.30}).push(b.base,b.tip);
  once('cut2',.585,()=>{fx.backdrop({kind:'ink',colors:['#08060b','#d3131f','#5a0a14','#ff5a3a'],angle:1.35,life:.46,open:.05,out:.12});});
  once('line2',.61,()=>{held.b=line(fx,C,Math.PI/2,24,24,{width:.07,color:RED,core:'#ffffff',life:.50,draw:.05,out:.20});say('slashWave');say('spike');});
  once('burst2',.64,()=>{fx.burst({at:C,size:2,color:RED,core:'#fff3d8',spikes:18,life:.26});});
  aim(held.a,C,0,24,24);aim(held.b,C,Math.PI/2,24,24);
  // ---- silence; the two cuts smoulder on the enemy
  once('scars',K.land,()=>{for(const [n,a,w] of [['sa',0,1.25],['sb',Math.PI/2,1.7]]){held[n]=line(fx,C,a,w,w,{width:.045,color:RED,core:'#fff0d0',life:1.3,draw:.2,out:.1});behind(v,n,held[n]);}say('land',{power:.5});});
  aim(held.sa,C,0,1.25,1.25,.5);aim(held.sb,C,Math.PI/2,1.7,1.7,.5);
  once('hush',K.land+.01,()=>{fx.vignette({color:'#0b0208',alpha:.85,life:1.2,rise:.5});});   // the world goes quiet round them
  if(b&&k>=K.still&&k<=K.flick)fx.trail('sword-flick',{color:RED,core:HOT,life:.16}).push(b.base,b.tip);
  once('click',K.flick-.004,()=>{const x=axes(fx);if(b)fx.burst({at:b.tip,size:(g.aspect<1?.55:.8)*(x?clamp(Math.hypot(b.tip.x-x.p.x,b.tip.y-x.p.y,b.tip.z-x.p.z)/4.2,.2):1),color:'#ffe0b0',core:'#ffffff',spikes:4,life:.30});say('block');});   // the same size in the picture however near the tip comes
  // ---- both cuts open
  once('cross',.8195,()=>{
    for(const n of ['sa','sb'])held[n]?.kill?.();
    fx.backdrop({kind:'burst',colors:['#0a0309','#3a0713','#a80f1c','#ff5a2a'],life:.42,open:.05,out:.26});
    held.x=line(fx,C,0,9,9,{width:.34,color:RED,core:HOT,life:1.4,draw:.05,out:.8});held.y=line(fx,C,Math.PI/2,6,8.5,{width:.44,color:RED,core:HOT,life:1.4,draw:.05,out:.8});
    behind(v,'x',held.x);behind(v,'y',held.y);
    fx.impact({life:.07,color:'#e3141c'});fx.shock({at:T,radius:4.8,color:RED,core:HOT,life:.8,wall:.4});fx.cracks({at:T,radius:4.2,n:10,color:RED,life:2});
    fx.rocks({at:T,n:18,speed:8,color:g.stage==='snow'?'#dfeaf5':'#a9835a',size:.38,life:1.3});fx.sparks({at:C,n:44,speed:15,color:RED,core:HOT,life:.8});
    const x=axes(fx),left=x&&(g.S.x-T.x)*x.r.x+(g.S.z-T.z)*x.r.z<0?-1:1,tall=g.aspect<1;   // on the enemy's side of the picture
    fx.glyph('斩',{...(tall?{x:-.38*left,y:.5,size:.5}:{x:-.56*left,y:.24,size:.46}),color:'#fff4dc',edge:CRIMSON,life:.38,out:.2})?.uniforms?.uColor?.value.multiplyScalar(1.4);   // the shaded half of the strokes stays cream, not grey
    v.pulse(.5);say('explosion',{big:true});say('slashWave');});
  aim(held.x,C,0,9,9,-1.5);aim(held.y,C,Math.PI/2,6,8.5,-1.5);   // a step behind him, so that his outline stands in the light
  every('ember',.825,.93,.012,()=>fx.sparks({at:add(L.centre,[{x:0,y:-1,z:0},1.2]),n:6,speed:5,dir:{x:0,y:1,z:0},spread:1.1,color:'#ff5a1f',life:.9,gravity:1.5}));
  wind(A,k<K.skid?back:k<K.crouch?back:k>=K.hit?L.out:{x:L.out.x*.4+L.lens.x*.2,y:.2,z:L.out.z*.4+L.lens.z*.2},calm?.3:k>=K.hit?1.25:k<K.crouch||k>K.hang&&k<K.land?1.1:.5,t);
}

// ---- Wind-up, dash and recovery
function body(p,u,v){
  if(v.phase==='go')return {pitch:.42*smooth(v.t/.06),pivot:1.3,lift:-.12};
  if(v.phase==='miss')return {pitch:.42*(1-smooth(v.t/.16)),pivot:1.3*(1-smooth(v.t/.16)),lift:0};
  return null;
}
function flight(v){
  const {fx,p,m,phase,t,every,once,prop}=v;m.auraT=-9;calmFace(m);   // the common charge rings stay away: this one brings its own light
  const b=v.blade(m),d=v.u||p.pendingSkill;if(!d)return;
  const back={x:-d.dx,y:.12,z:-d.dz},side={x:d.dz,z:-d.dx};
  if(phase==='ready'){
    if(b){const mid=mix(b.base,b.tip,.6),h=prop('edge',()=>fx.glow({at:mid,size:1.1,color:RED,core:HOT,life:9}));h.move?.(mid);
      every('gather',.1,.5,.05,()=>fx.sparks({at:mix(b.base,b.tip,Math.random()),n:3,speed:3,dir:{x:back.x,y:.8,z:back.z},spread:.6,color:RED,life:.35,gravity:-3}));
      once('glint',.42,()=>fx.burst({at:b.tip,size:1.1,color:'#ffd0a0',core:'#ffffff',spikes:4,life:.26}));}
    wind(m,back,.4+t*1.4,t);return;
  }
  wind(m,back,phase==='go'?1.5:.7,t);
  const edge=prop('edge',()=>fx.glow({at:b?.tip||p,size:1.1,color:RED,core:HOT,life:9}));if(phase==='miss')edge.kill?.();else if(b)edge.move?.(mix(b.base,b.tip,.6));   // the light stays on the blade
  if(phase==='go'){
    if(b)fx.trail('sword-blade',{color:RED,core:HOT,life:.24}).push(b.base,b.tip);
    for(const s of [-1,1])fx.trail('sword-wake'+s,{color:CRIMSON,core:'#ffb08a',life:.38}).push({x:p.x+side.x*s*.25,y:p.y+.02,z:p.z+side.z*s*.25},{x:p.x+side.x*s*1.15,y:p.y+.75,z:p.z+side.z*s*1.15});
    every('after',.03,.4,.045,()=>v.ghost(m,'#ff3a24'));
    once('lines',.0,()=>fx.lines({kind:'rush',strength:.6,color:'#ffd9c0',life:.34,angle:d.dx<0?Math.PI:0}));
  }else once('brake',0,()=>fx.sparks({at:{x:p.x,y:p.y+.1,z:p.z},n:14,speed:7,dir:{x:d.dx,y:.6,z:d.dz},spread:.7,color:'#ff5a1f',life:.35}));
}

export default {kind:'whirlwind',glyphs:['斩'],rhythm,shots,beats:[.05,.62],frames:164,caster,foe,draw,body,flight,K,POSE};
