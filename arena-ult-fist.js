// 铁拳's level-3 ultimate 「长臂冲天拳」. Interface: see arena-film.js. No THREE and no DOM in here, so Node can walk every path and every shot.
// One idea per shot: the fist from across the stage in his face - three clear long punches - a storm of fists into the lens - the forest of arms from
// the side - the grab, and along the arm back to him - the slingshot - low under the enemy, silence - the drill upwards - the fist seen from above -
// high in front of the sun - the landing.
// His own arms are too short for all this: whenever a long arm is out, the bones of the real one are folded away and fx.arm starts at that shoulder.
import {EDGE,floorUnder} from './arena-core.js';

const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const part=(k,a,b)=>clamp((k-a)/(b-a)),smooth=t=>t*t*(3-2*t),out=t=>1-(1-t)**3,quick=t=>1-(1-t)**4;
const mix=(a,b,t)=>({x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,t)});
const noise=(a,b=0)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s);};   // the same film every time, on every screen
const SKIN='#dd9560',WRAP='#e8452c',HOT='#ff8a1f',CORE='#fff3c0';

// ---- progress k of each part; the clip frames belong to tools/blender/tripo_ult_fist.py ----
const K={long:.05,storm:.16,side:.33,grab:.50,haul:.56,fly:.60,near:.655,land:.68,spring:.80,hit:.82,top:.88,drop:.905,down:.935,end:.97};
const film=5.4,at=(t,k,e)=>e?[t/film,k,e]:[t/film,k];
const rhythm=[[0,0],at(.42,K.long),at(.95,K.storm),at(1.55,K.side),at(2.10,K.grab),at(2.45,K.haul),at(2.62,K.fly,'in'),at(2.95,K.land),at(3.05,.70,'out'),at(3.50,K.spring),at(3.56,K.hit,'in'),
  at(3.96,K.hit),at(4.30,K.top,'out'),at(4.78,K.drop),at(4.98,K.down,'in'),at(5.4,K.end,'out')];

// ---- places ----
const inside=(x,z)=>Math.abs(x)<EDGE.x-.9&&z>-9.4&&z<EDGE.zFront-.9;
function places(g){
  if(g.fist)return g.fist;
  const {T,H,dir}=g,near=Math.hypot(H.x-T.x,H.z-T.z);let F=H;
  if(near<4.6)for(let r=5.6;r>near+.3;r-=.2){const x=T.x-dir.x*r,z=T.z-dir.z*r;if(inside(x,z)&&Math.abs(floorUnder(g.stage,x,z,T.y)-T.y)<.2){F={x,y:T.y,z};break;}}   // too close for a long arm: he is further back after the first cut
  const L={x:T.x-dir.x*1.3,y:T.y,z:T.z-dir.z*1.3};
  return g.fist={F,L,near,far:Math.hypot(F.x-T.x,F.z-T.z),way:Math.atan2(dir.x,dir.z)};
}
const high=g=>g.view===null?1.5:5,FOLD=3.7,UP=7.7;   // how high he drills (lower for players who asked for less motion: their one wide picture does not follow him); where the enemy hangs over the fist at the blow; how high he flies
const sky=g=>g.view===null?[1.8,5]:g.aspect<1?[.6,UP+1.4]:[2.15,UP-1.1];   // [to the right in the picture, up]: beside the raised fist, or above it in an upright picture
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),open=(g,way,w)=>way+wrap(g.line-way)*w;   // turn a share of the way from the enemy to the audience, so that we see his face
function caster(g,k){
  const {F,L,way}=places(g),{T,S,H,dir}=g;
  if(k<K.long)return {...mix(H,F,out(part(k,0,K.long*.6))),yaw:way,frame:lerp(0,6,part(k,0,K.long))};
  if(k<K.grab){
    const n=k<K.storm?part(k,K.long,K.storm)*3:3+part(k,K.storm,K.grab)*22,lean=k<K.storm?0:.12;   // his chest swings with every punch
    return {...F,yaw:way,pitch:lean,pivot:.2,frame:10+(n*4)%16};
  }
  if(k<K.fly){const p=part(k,K.haul,K.fly);return {...F,yaw:open(g,way,.3),frame:k<K.haul?lerp(31,33,part(k,K.grab,K.haul)):lerp(33,42,p)};}
  if(k<K.land){const p=part(k,K.fly,K.land),q=mix(F,L,p);return {...q,y:lerp(F.y,L.y,p)+1.15*Math.sin(Math.PI*p)**.8,yaw:open(g,way,.12),pitch:1.2*Math.min(1,p*5,(1-p)*4),roll:.25*Math.sin(p*7),pivot:1.3,frame:lerp(46,53,p)};}
  if(k<K.spring)return {...L,yaw:open(g,way,.75),frame:lerp(58,69,quick(part(k,K.land,.71))*.5+part(k,.70,K.spring)*.5)};
  const under={x:T.x-Math.cos(g.line),y:T.y,z:T.z+Math.sin(g.line)},chest=g.line+.35;   // left of the spot and open to the audience, so that the arm (on the right of the picture then, whoever came from where) goes up next to his shouting face and not in front of it
  if(k<K.hit){const p=part(k,K.spring,K.hit);return {...mix(L,under,p),y:T.y+.95*p*p,yaw:chest-TAU*g.s*(1-p)*.8,pitch:-.1*p,pivot:1.2,frame:lerp(70,86,p)};}
  if(k<=K.top){const p=part(k,K.hit,K.top);return {...under,y:T.y+lerp(.95,high(g),p),yaw:chest+TAU*2*g.s*p,pitch:-.1,pivot:1.2,frame:lerp(86,90,p)};}
  if(k<K.drop){const p=part(k,K.top,K.drop);return {...under,y:T.y+high(g)+.25*Math.sin(p*Math.PI*.6),yaw:g.line+lerp(.3,.2,p),pitch:-.08,roll:.12,pivot:1.2,frame:lerp(90,100,p)};}
  const p=part(k,K.drop,K.down),home=Math.atan2(T.x-S.x,T.z-S.z),turn=wrap(home-g.line);
  if(k<K.down)return {...mix(under,S,p),y:lerp(T.y+high(g)+.22,S.y,p),yaw:g.line+turn*.5*p,pitch:.1*Math.sin(p*Math.PI),pivot:1.2,frame:lerp(107,113,p)};
  return {...S,yaw:home-turn*.5,frame:lerp(114.5,127,smooth(part(k,K.down+.003,K.down+.022)))};
}
function foe(g,k){
  const {way}=places(g),{T,E,dir}=g,back=way+Math.PI,push=(d,y=0)=>({x:T.x+dir.x*d,y:T.y+y,z:T.z+dir.z*d}),aside=(d,y)=>({x:T.x+Math.cos(g.line)*d,y:T.y+y,z:T.z-Math.sin(g.line)*d});
  if(k<K.long)return {...push(.05+.35*quick(part(k,0,K.long))),yaw:open(g,back,.5),pitch:-.2-.2*quick(part(k,0,K.long)),roll:-g.s*.12,pivot:.1,clip:'knock',frame:4};
  if(k<K.storm){const n=part(k,K.long,K.storm)*3,i=Math.floor(n),f=n-i,snap=f<.4?0:out(part(f,.4,.62));
    return {...push(.4),yaw:back+[.55,-.55,0][Math.min(2,i)]*snap,pitch:-.12-.26*snap,roll:[.16,-.16,0][Math.min(2,i)]*snap,pivot:.1,clip:['flinch_left','flinch_right','flinch_high'][Math.min(2,i)],frame:1+3*snap};}
  if(k<K.grab){const p=part(k,K.storm,K.grab),n=p*30;   // the storm holds him up in the air
    return {...push(.4+.08*Math.sin(n*5),.55*smooth(part(p,.35,1))),yaw:back+.3*Math.sin(n*2.1),pitch:-.3+.12*Math.sin(n*3.3),roll:.16*Math.sin(n*2.7),pivot:1.3,clip:'hurt',frame:3+3*Math.abs(Math.sin(n*4))};}
  if(k<K.fly){const p=part(k,K.haul,K.fly),q=part(k,K.grab,K.haul);return {...push(lerp(.4,.1,p),.55*(1-quick(part(q,0,.4)))),yaw:back,pitch:lerp(-.18,.24,smooth(p)),pivot:.6,clip:'hurt',frame:lerp(6,3,p)};}
  if(k<K.land)return {...push(.1*(1-part(k,K.fly,K.land))),yaw:back,pitch:.24,pivot:.6,clip:'hurt',frame:3};
  if(k<K.spring){const p=part(k,K.land,K.spring);return {...push(.12),yaw:back+.1*Math.sin(p*5),pitch:lerp(-.2,.1,smooth(p)),pivot:.1,clip:'flinch_low',frame:lerp(1,3.4,smooth(p))};}
  if(k<K.hit){const p=part(k,K.spring,K.hit);return {...push(.12*(1-p),FOLD*p),yaw:back,pitch:lerp(.1,1.3,p),pivot:1.5,clip:'flinch_low',frame:4};}
  if(k<=K.top){const p=part(k,K.hit,K.top);return {...aside(sky(g)[0]*p*p,lerp(FOLD,sky(g)[1],p)),yaw:back,pitch:1.3-TAU*1.5*p,pivot:1.5,clip:k>K.hit?'knock':'flinch_low',frame:4+8*p};}
  const top=aside(...sky(g)),turn=1.3-TAU*1.5-TAU*.8*part(k,K.top,K.drop);
  if(k<K.drop)return {...top,y:top.y+.5*part(k,K.top,K.drop),yaw:back,pitch:turn,pivot:1.5,clip:'knock',frame:12+8*part(k,K.top,K.drop)%16};
  const p=part(k,K.drop,K.end);return {...mix({...top,y:top.y+.5},E,p*p),yaw:back,pitch:turn-TAU*.35*p,pivot:1.5,clip:'knock',frame:4+4*p};
}

function crouch(g,k){const A=caster(g,k),{way}=places(g),{dir}=g,p=(f,r,y)=>({x:A.x+dir.x*f+Math.cos(way)*r,y:A.y+y,z:A.z+dir.z*f-Math.sin(way)*r});return [p(0,0,2.45),p(0,0,1.4),p(0,.5,2.1),p(0,-.5,2.1),p(-.75,.55,.75),p(-1.1,.55,.75)];}
// ---- the camera (see SHOTS in arena-cine.js) ----
const shots=[
  {free:1,k:0,az:[24,18],d:[4.6,4.1],h:.9,on:0,ly:1.95,fov:46,roll:-9,keep:'b',side:90,shake:[0,.3],ease:'out',tall:{az:[22,16],on:.06,d:[5.2,4.7],ly:2.05}},
  {free:1,k:K.long,az:[2,-6],d:[9.6,9],h:.8,on:.43,ly:1.9,fov:38,roll:4,keep:'AB',side:90,tall:{az:[38,44],d:[7.2,6.6],on:.4,h:1.2,fov:44}},
  {free:1,k:K.storm,az:-82,d:[5.4,4.8],h:2,on:1,ly:1.9,fov:50,roll:[-7,5],keep:'a',side:180,ease:'in'},
  {free:1,k:K.side,az:[8,20],d:[6.8,5.8],h:.7,on:.12,ly:1.9,fov:44,roll:-6,keep:'b',side:90,ease:'in',tall:{az:[20,26],d:[6.6,5.8],on:0}},
  {free:1,k:K.grab,az:[40,34],d:[3.8,3.3],h:2.3,on:.02,ly:2.0,fov:42,roll:-6,keep:'b',side:90,ease:'out',shake:[K.grab+.005,.16],tall:{on:-.05,d:[4.7,4.2]}},
  {free:1,k:K.haul,az:[-34,-40],d:[4.6,4.2],h:.95,on:1,ly:1.75,fov:42,roll:[5,9],keep:'a',side:90,ease:'in'},
  {free:1,k:K.fly,az:-40,d:[4.6,3.4],h:.8,on:1,ly:1.7,fov:58,roll:10,keep:'a',side:90},
  {free:1,air:1.6,who:crouch,k:K.near,az:[-24,-16],d:[4.6,3.9],h:.3,on:.9,ly:1.35,fov:44,roll:-6,keep:'a',side:90,top:-.9,ease:'out',shake:[K.land+.01,.14],tall:{az:[14,20],on:.93,d:[5.7,5],ly:1.7}},
  {free:1,k:K.spring,az:-8,d:[8.6,8.0],h:.5,on:.8,ly:2.5,fov:48,roll:4,keep:'aB',side:120,top:.6,last:true,shake:[K.hit,.4],tall:{az:[-12,-8],d:[8.2,7.6],ly:1.9}},
  {free:1,rel:1,az:10,d:[2.6,2.2],h:8.2,rise:1,on:1,ly:2.4,fov:58,roll:[-14,20],keep:'',side:120},
  {free:1,k:K.top,az:[-16,-10],d:[6,5.5],h:.1,rise:1,on:1,ly:2.6,fov:50,roll:6,keep:'a',side:90,top:1.7,ease:'out',tall:{d:[6.6,6.1],ly:3.1}},
  {free:1,air:1.6,body:1,k:K.drop,az:-14,d:[6.4,5.1],h:.7,on:1,ly:[2.4,1.65],fov:44,roll:0,keep:'a',side:90,last:true,ease:'out',shake:[K.down,.25]}];

// ---- arms ----
const bone=(m,side,i)=>m?.glb?.bones?.[`tripo0_${side}_Limb_${i}`];
const SHOULDER={x:0,y:0,z:0};
function shoulderOf(v,m,side){
  const b=bone(m,side,0);if(!b)return v.at(m,side==='Right'?'handR':'handL');
  b.updateWorldMatrix(true,false);const e=b.matrixWorld.elements;return {x:e[12],y:e[13],z:e[14]};
}
// Fold his own arm away while a long one is out; whatever ends the film or the rush unfolds it again.
function fold(v,m,side,on){
  v.prop('fold'+side,()=>({kill(){bone(m,side,0)?.scale.setScalar(1);}}));
  bone(m,side,0)?.scale.setScalar(on?.001:1);
}
const longArm=(v,name)=>v.prop(name,()=>v.fx.arm({color:WRAP,skin:SKIN,radius:.19,fist:.5}));
const lean=(p,d,n,y=0)=>({x:p.x+d.x*n,y:p.y+y,z:p.z+d.z*n});

// ---- wind-up, rush, recovery ----
function flight(v){
  const {fx,m,p,phase,t,once,say}=v,d={x:p.fx,z:p.fz},a=longArm(v,'arm'),s=shoulderOf(v,m,'Right'),feet={x:p.x,y:p.y,z:p.z};
  if(phase==='ready'){
    const q=part(t,.12,.42),on=q>0;fold(v,m,'Right',on);a.show(on);
    // drawn back like a bow: the arm stretches far behind him, and shivers
    const len=lerp(.55,2.6,out(q)),shiver=v.calm?0:Math.sin(t*95)*.05*q;
    a.set(s,{x:s.x-d.x*len,y:s.y+.1+.35*q+shiver,z:s.z-d.z*len+shiver},{bend:-.16*q,roll:-t*9,scale:lerp(.6,1.25,out(q))});
    once('puff',.12,()=>{fx.burst({at:lean(s,d,-.5),size:1,color:HOT,core:CORE,life:.2});say('charge');});
    once('stamp',.3,()=>{fx.shock({at:feet,radius:2.2,color:HOT,core:CORE,life:.4,wall:.3});say('rubber');});
    return;
  }
  fold(v,m,'Right',true);a.show(true);
  const h=v.head;if(!h)return;
  if(phase==='go'){
    a.set(s,{x:h.x,y:h.y+.45,z:h.z},{bend:.06,roll:t*34,scale:1.25});
    once('go',0,()=>{fx.shock({at:{...lean(s,d,.9)},radius:1.7,up:d,color:HOT,core:CORE,life:.3,wall:0});fx.sparks({at:feet,n:16,dir:{x:-d.x,y:.5,z:-d.z},color:'#e8c48c',core:'#fff6e0',speed:8,life:.4});say('whoosh',{heavy:true});});
    v.every('ring',.06,.3,.06,()=>fx.shock({at:lean(h,d,-.6,.45),radius:1.1,up:d,color:'#ffd27a',core:'#ffffff',life:.22,wall:0}));
  }else{
    // too long an arm: it comes back like a rubber band and slaps him upright
    const q=part(t,.05,.38),e=1-smooth(q),hand={x:lerp(s.x+d.x*.5,h.x,e),y:lerp(s.y-.1,h.y+.45,e)-.5*Math.sin(Math.PI*q),z:lerp(s.z+d.z*.5,h.z,e)};
    a.set(s,hand,{bend:-.4*Math.sin(Math.PI*q)+.12*Math.sin(t*40)*(1-q),roll:t*6,scale:lerp(1.25,.6,q)});
    once('back',.05,()=>say('rubber'));
    if(q>=1){a.show(false);fold(v,m,'Right',false);}
  }
}

// ---- the film ----
const COMBO=[[.55,2.35,-.1],[-.5,2.3,0],[.05,2.75,.1]];
function draw(v){
  const {fx,g,k,t,once,every,say,A,B,cast,foe:F,T}=v,{dir}=g,{way,far}=places(g),side={x:Math.cos(way),z:-Math.sin(way)};   // side: to his own right
  const st=v.prop('state',()=>({kill(){fx.front(A.root,false);if(B)fx.front(B.root,false);},last:-1}));
  const spot=(p,f,r=0,y=0)=>({x:p.x+dir.x*f+side.x*r,y:p.y+y,z:p.z+dir.z*f+side.z*r});
  const face=(e)=>A?.glb?.drawFace?.(e),scene=on=>{fx.front(A.root,on);if(B)fx.front(B.root,on);};
  const right=shoulderOf(v,A,'Right'),left=shoulderOf(v,A,'Left'),head=B?v.at(B,'head'):spot(T,.3,0,2.4),chest=B?v.at(B,'chest'):spot(T,.2,0,1.6);
  const n=v.low?5:9,arms=i=>longArm(v,'arm'+i);
  const hide=from=>{for(let i=from;i<n;i++)if(st['a'+i]){arms(i).show(false);}};
  const use=(i,a,b,o)=>{st['a'+i]=1;const h=arms(i);h.show(true);h.set(a,b,o);};
  const own=(r,l)=>{fold(v,A,'Right',!r);fold(v,A,'Left',!l);};
  let back=false;

  if(k<K.long){   // the fist from across the stage, right in his face
    own(false,true);const q=part(k,0,K.long);
    use(0,right,lean(head,dir,-.86,-.1),{bend:.05+.05*Math.sin(t*30)*(1-q),roll:2+q*.6,scale:1.2});hide(1);
    once('smash',0,()=>{const p=lean(head,dir,-.1);fx.burst({at:lean(head,dir,.5),size:2.4,color:HOT,core:CORE,spikes:18,life:.16});fx.lines({strength:.7,life:.4,cx:.1,cy:.15});fx.sparks({at:p,dir:{x:dir.x,y:.3,z:dir.z},n:30,color:HOT,speed:14});fx.impact({life:.07});say('hit',{level:2});say('crash');v.pulse(.4);});
  }else if(k<K.storm){   // left, right, chin: three punches one can count
    own(false,false);const m=part(k,K.long,K.storm)*3,i=Math.min(2,Math.floor(m)),f=m-i,[r,y,x]=COMBO[i],from=i%2?left:right,reach=f<.4?quick(f/.4):f<.72?1:1-smooth((f-.72)/.28)*.55;
    const goal=spot(T,.05+x,r*.35,y);use(0,from,mix(lean(from,dir,.4),goal,reach),{bend:{x:side.x*(i%2?-.5:.5)*(1-reach*.4),y:.12,z:side.z*(i%2?-.5:.5)*(1-reach*.4)},roll:f*9,scale:1.3});
    // the other arm is still on its way home
    if(i>0){const [r2,y2,x2]=COMBO[i-1],e=1-quick(Math.min(1,f*1.6));use(1,i%2?right:left,mix(lean(i%2?right:left,dir,.4),spot(T,x2,r2*.35,y2),e*.5),{bend:{x:0,y:-.3*e,z:0},roll:f*5});}else use(1,left,lean(left,dir,.35),{});
    hide(2);
    every('jab',K.long+.4/3*(K.storm-K.long),K.storm,(K.storm-K.long)/3,()=>{const p=lean(head,dir,-.35);fx.burst({at:p,size:1.05,color:HOT,core:CORE,life:.09});fx.sparks({at:p,dir:{x:dir.x,y:.3,z:dir.z},n:12,color:HOT,speed:11,life:.35});say('hit',{level:1,combo:2});say('rubber');});
  }else if(k<K.grab){
    own(false,false);const lens=k<K.side&&!v.calm&&Boolean(g.view),own0=v.at(A,'head'),eye=lens?g.view(v.u).pos:T,p=part(k,K.storm,K.grab),rate=lerp(6.5,11,p);
    st.beat=(st.beat??0)+v.dt*rate;
    for(let i=0;i<n;i++){
      const c=st.beat+i/n,turn=Math.floor(c),f=c-turn,q=noise(i+1,turn),w=noise(turn+3,i*1.7),R=(i+turn)%2===0,from=R?right:left;
      const e=f<.34?quick(f/.34):f<.60?1:1-smooth((f-.6)/.4)*.8;
      // into the lens: a ring round the line from his face to the lens, so the face stays free; from the side: all over the enemy
      const eyeSide={x:(eye.z-own0.z)/5,z:(own0.x-eye.x)/5},a=lerp(-1.15,1.05,q),ring=lerp(1.0,1.35,w),c1=(R?1:-1)*Math.cos(a)*ring,q1=lerp(.50,.70,noise(turn,i+5)),m=mix(own0,eye,q1);
      const goal=lens?{x:m.x+eyeSide.x*c1,y:m.y+Math.sin(a)*ring-.15,z:m.z+eyeSide.z*c1}:spot(F,-.25,(q-.5)*1.1,lerp(.9,2.7,w));
      const o=!lens&&i%4===3&&v.others[0]?v.at(v.others[0],'chest'):null;if(o)Object.assign(goal,{x:o.x+(q-.5)*.5,y:o.y+(w-.4)*1.1,z:o.z+(q-.5)*.5});
      const bow=lens?.10:.22+.25*q;
      use(i,from,mix(lens?{x:from.x+side.x*(R?.45:-.45),y:from.y-.35,z:from.z+side.z*(R?.45:-.45)}:lean(from,dir,.3),goal,e),{bend:{x:side.x*(R?bow:-bow),y:(w-.4)*bow*1.6,z:side.z*(R?bow:-bow)},roll:c*7,scale:lens?1.15:1.05});
      const key='h'+i;if(f>=.30&&st[key]!==turn){st[key]=turn;if(!lens&&i%3===0)fx.burst({at:goal,size:(.5+.7*q)*(g.aspect<1?.8:1),color:i%4?HOT:'#ff5a2a',core:CORE,life:.13});if(i%3===0)say('hit',{level:i%2,combo:turn%7});}
    }
    if(lens){back=true;once('storm',K.storm,()=>{st.fire=fx.backdrop({kind:'burst',life:.8,colors:['#8a1408','#f0481c','#ffb12e','#fff6cf'],cx:0,cy:-.05});fx.lines({strength:.75,life:.6,cx:0,cy:-.05});say('whirl');});}
    else{st.fire?.kill();every('spray',K.side,K.grab-.02,.028,()=>fx.sparks({at:chest,n:8,dir:{x:dir.x,y:.35,z:dir.z},color:HOT,speed:12,life:.35}));once('whirl2',K.side,()=>say('whirl'));}
  }else if(k<K.fly){   // the last one does not let go
    if(k>=K.haul)face({brows:'angry',mouth:'grit'});
    own(false,true);const q=part(k,K.grab,K.grab+.012),p=part(k,K.haul,K.fly),hold=lean(chest,dir,-.46,-.34);
    use(0,right,mix(lean(right,dir,far*.55),hold,quick(q)),{bend:lerp(.12,.0,q)+(v.calm?0:.03*Math.sin(t*60)*(1-p)),roll:1.2,scale:1.2});hide(1);
    once('grab',K.grab+.008,()=>{fx.burst({at:hold,size:1.15,color:HOT,core:CORE,life:.1});fx.shock({at:hold,up:dir,radius:1.9,color:'#ffd27a',core:'#fff',life:.2,wall:0});say('grab');say('hit',{level:2});});
    once('taut',K.haul,()=>{say('rubber');fx.shock({at:cast,radius:2,color:'#e8c48c',core:'#fff6e0',life:.4,wall:.4});});
  }else if(k<K.land){   // and pulls HIM across
    own(false,true);use(0,right,lean(chest,dir,-.46,-.34),{bend:0,roll:1.2,scale:1.35});hide(1);
    once('fly',K.fly,()=>{fx.lines({kind:'rush',strength:.8,life:.36,angle:g.s>0?0:Math.PI});say('whoosh',{heavy:true});say('launch');});
  }else if(k<K.spring){   // low under him: silence
    own(false,true);const p=part(k,.70,K.spring),low=spot(cast,-.75,.55,lerp(.75,.55,p));
    use(0,right,low,{bend:-.1,roll:-p*3,scale:lerp(1.1,1.5,p)});hide(1);
    face({brows:'angry',mouth:'grin'});
    once('land',K.land,()=>{fx.shock({at:cast,radius:2.6,color:'#e8c48c',core:'#fff6e0',life:.34,wall:.22});fx.sparks({at:cast,n:18,dir:{x:0,y:1,z:0},color:'#e8c48c',core:'#fff6e0',speed:7,life:.5});say('land',{power:.9});});
    once('gather',.71,()=>{st.glow=fx.glow({at:low,size:1.5,color:HOT,core:CORE,life:.62,power:.8});fx.vignette({alpha:.75,life:.6});say('charge',{level:2});});
    st.glow?.move(low);
  }else if(k<K.drop){   // the drill
    own(false,true);const rise=part(k,K.spring,K.hit),climb=part(k,K.hit,K.top),hero=k>=K.top;
    const hd=v.at(A,'head'),l=Math.hypot(right.x-hd.x,right.z-hd.z)||1,off={x:(right.x-hd.x)/l*.55,z:(right.z-hd.z)/l*.55},belly={x:T.x,y:T.y+FOLD+.62,z:T.z};
    const tip=k<=K.hit&&k<K.hit?mix(spot(cast,.2,.3,.8),belly,out(rise)):hero?{x:right.x+off.x,y:right.y+lerp(2.0,2.15,part(k,K.top,K.drop)),z:right.z+off.z}:mix(belly,{x:right.x+off.x,y:right.y+2.6,z:right.z+off.z},Math.min(1,climb*3));
    use(0,right,tip,{bend:.02,roll:t*(hero?.4:20),scale:k<=K.hit?1.35:1.6});hide(1);
    face({brows:'angry',mouth:'shout'});
    if(k<K.top)back=k>=K.hit&&v.held||k===K.hit;
    once('up',K.spring,()=>say('whoosh',{heavy:true}));
    once('fin',K.hit,()=>{
      const p={...belly,y:belly.y+.45};
      fx.impact({life:.07});st.sky=fx.backdrop({kind:'burst',life:.5,colors:['#0c2a7a','#1f7be8','#ffd23e','#fffbe0'],cx:0,cy:.3});
      fx.burst({at:p,size:3.2,color:HOT,core:CORE,spikes:20,life:.1});fx.sparks({at:p,n:44,color:HOT,speed:16,dir:{x:0,y:1,z:0},spread:1.2,life:.7});
      for(let i=0;i<5;i++)fx.slash({at:{x:cast.x,y:T.y+.35+i*.85,z:cast.z},pitch:-1.12+.16*(i%2),yaw:g.line+i*1.9,roll:i*2.1,radius:1.15+i*.3,arc:4.8,width:.8,color:i%2?'#ff7a1a':'#ffb02e',core:'#fffbe6',life:.75});
      fx.shock({at:T,radius:5,color:HOT,core:CORE,life:.6,wall:1});fx.cracks({at:T,radius:3.4,color:HOT,life:2.2});fx.rocks({at:T,n:16,up:.9,speed:7,life:.7});
      st.word=g.aspect<1?fx.glyph('冲天',{x:0,y:-.42,size:.32,color:'#ff5a1c',life:.62}):fx.glyph('冲天',{x:.62,y:.14,size:.33,column:true,color:'#ff5a1c',life:.62});
      for(const o of v.others){const c=v.at(o,'chest');fx.burst({at:c,size:1.5,color:HOT,core:CORE,life:.1});fx.sparks({at:c,n:12,color:HOT,speed:11,life:.4});}
      say('explosion',{big:true});say('launch');v.pulse(.45);});
    if(climb>0){st.sky?.kill();st.word?.kill();}
    if(climb>0&&!hero)every('coil',K.hit+.004,K.top,.012,x=>{fx.slash({at:{x:cast.x,y:cast.y+.9,z:cast.z},pitch:-1.35,yaw:x*300,radius:1.5,arc:4.4,width:.4,color:'#ffb02e',core:'#fffbe6',life:.3});});
    once('sun',K.top,()=>{say('finish');});
  }else{   // back on the ground
    own(true,true);hide(0);face({brows:'angry',mouth:'grin'});
    const p=part(k,K.drop,K.drop+.012);if(p<1){own(false,true);use(0,right,{x:right.x+side.x*.5,y:right.y+lerp(2,.5,p),z:right.z+side.z*.5},{scale:lerp(1.6,.6,p)});}
    once('down',K.down,()=>{fx.shock({at:g.S,radius:3,color:'#e8c48c',core:'#fff6e0',life:.4,wall:.3});fx.rocks({at:g.S,n:6,size:.2,up:.6,speed:7,life:.6});say('land',{power:1});});
  }
  if(back!==st.back){st.back=back;scene(back);}
}

const beats=[0,...[0,1,2].map(i=>K.long+(i+.4)/3*(K.storm-K.long)),...Array.from({length:22},(_,i)=>K.storm+.01+i*(K.grab-K.storm-.01)/22),K.grab+.008];
export default {kind:'fistStorm',glyphs:['冲天'],frames:132,rhythm,beats,shots,caster,foe,draw,flight};
