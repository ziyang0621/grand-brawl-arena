// What only 火哨's ultimate needs and the effect toolkit does not have: drawn explosion clouds, the falling dusk, the cross-hair of light,
// the fleet on the horizon, the ship's cannon and its blast. Render only; loaded by arena-ult-gun.js in a browser, never by the simulation.
// Same look as arena-fx.js: flat tones, hard edges, an ink line, shapes that are eaten away by noise. Every object here is one draw call.
import * as THREE from './vendor/three.module.js';
import {mergeGeometries} from './vendor/addons/BufferGeometryUtils.js';

const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const NOISE=`precision highp float;
#define TAU 6.2831853
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float cell(vec2 p){vec2 i=floor(p),f=fract(p);float d=2.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+h22(i+g)*.84+.08-f;d=min(d,dot(r,r));}return sqrt(d);}
float edge(float d){float w=max(fwidth(d),1e-5);return clamp(d/w+.5,0.,1.);}
void over(inout vec4 o,vec3 c,float a){o=vec4(c*a,a)+o*(1.-a);}
`;
const CAM=`vec3 camRight(){return vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);}vec3 camUp(){return vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);}
`;
const paint=(vs,fs,uniforms,more={})=>new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:NOISE+fs,uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,premultipliedAlpha:true,
  blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,...more});
const quad=()=>new THREE.PlaneGeometry(2,2);
function flat(geometry,material,order){const m=new THREE.Mesh(geometry,material);m.frustumCulled=false;m.castShadow=m.receiveShadow=false;m.renderOrder=order;return m;}
// createProps calls kill(): off the stage, and nothing left on the graphics card.
const gone=m=>()=>{m.parent?.remove(m);m.geometry.dispose();m.material.dispose();};

// ---- clouds: fire that cools into smoke. Each one is a drawn cauliflower of balls that overlap, with its own ink line. ----
export function makePuffs(low=false){
  const MAX=low?44:110,pos=new Float32Array(MAX*3),A=new Float32Array(MAX*4),B=new Float32Array(MAX*4),g=new THREE.InstancedBufferGeometry(),q=quad();
  g.index=q.index;g.setAttribute('position',q.attributes.position);
  const put=[['iPos',pos,3],['iA',A,4],['iB',B,4]].map(([n,a,s])=>{const b=new THREE.InstancedBufferAttribute(a,s).setUsage(THREE.DynamicDrawUsage);g.setAttribute(n,b);return b;});g.instanceCount=0;
  const mesh=flat(g,paint(`attribute vec3 iPos;attribute vec4 iA,iB;varying vec2 vP;varying vec4 vA,vB;${CAM}
void main(){vA=iA;vB=iB;vP=position.xy*1.22;gl_Position=projectionMatrix*viewMatrix*vec4(iPos+(camRight()*vP.x+camUp()*vP.y)*iA.x,1.);}`,`
varying vec2 vP;varying vec4 vA,vB;   // vA: size, age 0..1, seed, heat; vB: colour of the smoke, turn
void main(){
  float age=vA.y,seed=vA.z,heat=vA.w,a=seed*40.+vB.w,c=cos(a),s=sin(a);
  vec2 p=vP+(vec2(vn(vP*2.6+seed*31.),vn(vP*2.6+seed*47.+9.))-.5)*.16;
  float top=-9.,f=-9.,d0=0.;vec3 N=vec3(0.,0.,1.);
  for(int i=0;i<BALLS;i++){float fi=float(i),h=h11(fi*7.3+seed*91.),h2=h11(fi*3.1+seed*57.+4.);
    float an=(fi+h*.8)/float(BALLS-1)*TAU+a,far=i==BALLS-1?0.:.44+.20*h2,r=i==BALLS-1?.56:.21+.19*h;
    r*=1.-.75*smoothstep(.45+.35*h,1.,age);far*=1.+.25*age;
    vec2 q=p-vec2(cos(an),sin(an))*far;float l=dot(q,q),d=r-sqrt(l);f=max(f,d);
    if(d>0.){float z=sqrt(max(0.,r*r-l)),hgt=z+(i==BALLS-1?.06:h2*.14);if(hgt>top){top=hgt;N=vec3(q,z)/r;d0=d;}}}
  float eat=smoothstep(.42,1.,age),n=vn(vP*2.1+seed*19.)*.62+vn(vP*5.3+seed*7.)*.38;
  f=min(f,(n-eat*1.02+.02)*.42);if(f<=-.05)discard;
  float line=clamp(.045/vA.x,.016,.05);N=normalize(mix(N,vec3(p*.95,sqrt(max(.05,1.-dot(p,p)*.9))),.42));float tone=dot(N,normalize(vec3(-.42,.74,.52)));
  float t=heat*1.30-(1.-N.z)*.80*heat-(.5-tone*.5)*.62;                       // hot in the middle, cooler on the side away from the light
  vec3 base=vB.rgb,o3=mix(base*vec3(.50,.44,.60),base,edge(tone-.10));o3=mix(o3,min(vec3(1.),base*1.18+.16),edge(tone-.66));
  vec3 fire=mix(vec3(.36,.07,.10),vec3(.80,.14,.06),edge(t-.16));fire=mix(fire,vec3(1.,.42,.06),edge(t-.32));fire=mix(fire,vec3(1.,.75,.16),edge(t-.52));fire=mix(fire,vec3(1.,.97,.80),edge(t-.76));
  o3=mix(o3,fire,edge(t-.04)*step(.02,heat));
  vec3 inkc=mix(vec3(.10,.06,.13),vec3(.30,.03,.05),step(.35,heat));inkc=mix(inkc,base*.72,smoothstep(.05,.45,eat));
  o3=mix(o3,mix(inkc,o3,.70),edge(line*.45-d0)*step(0.,f-line)*step(tone,.62));                // the balls inside are drawn with a thinner line
  vec4 o=vec4(0.);over(o,inkc,edge(f));over(o,o3,edge(f-line));
  if(o.a<.004)discard;gl_FragColor=o;}`,{},{defines:{BALLS:low?8:11}}),24);
  const list=[];let seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const kit={object:mesh,rnd,count:()=>list.length,clear(){list.length=0;},
    // v: speed; size -> grow; heat: 1 = white-hot; cool: seconds until it is smoke; drag; rise
    add({x,y,z},{v=[0,0,0],size=.6,grow=1.6,life=.8,heat=1,cool=.3,tint=[.56,.52,.62],drag=3.5,rise=.8,delay=0}={}){if(list.length>=MAX)list.shift();list.push({x,y,z,v:[...v],size,grow,life,heat,cool,tint,drag,rise,t:-delay,seed:rnd(),turn:(rnd()-.5)*1.2});},
    // a blast: a hot heart and a crown of clouds thrown outwards; dir pushes the whole of it one way
    boom(at,{size=1,n=8,dir=[0,1,0],speed=5,life=.75,heat=1,cool=.26,tint,flat:low=1}={}){
      kit.add(at,{size:size*.75,grow:1.7,life:life*.7,heat:1.15*heat,cool:cool*1.1,tint});
      for(let i=0;i<n;i++){const a=(i+rnd()*.8)/n*TAU,e=.15+rnd()*1.1,c=Math.cos(e)*low,k=speed*size*(.55+.7*rnd());
        kit.add({x:at.x+Math.cos(a)*size*.35,y:at.y+Math.sin(e)*size*.3,z:at.z+Math.sin(a)*size*.35},{v:[Math.cos(a)*c*k+dir[0]*k*.4,Math.sin(e)*k+dir[1]*k*.35,Math.sin(a)*c*k+dir[2]*k*.4],size:size*(.38+.34*rnd()),grow:1.7+rnd()*.5,life:life*(.7+.5*rnd()),heat:heat*(.75+.35*rnd()),cool:cool*(.8+.5*rnd()),tint});}},
    update(dt,lens){
      for(let i=list.length-1;i>=0;i--){const p=list[i];p.t+=dt;if(p.t>=p.life){list.splice(i,1);continue;}if(p.t<0)continue;
        const f=Math.exp(-p.drag*dt);p.v[0]*=f;p.v[1]=p.v[1]*f+p.rise*dt*2;p.v[2]*=f;p.x+=p.v[0]*dt;p.y+=p.v[1]*dt;p.z+=p.v[2]*dt;}
      const c=lens?.position||{x:0,y:3,z:20},live=list.filter(p=>p.t>=0);for(const p of live)p.d=(p.x-c.x)**2+(p.y-c.y)**2+(p.z-c.z)**2;live.sort((a,b)=>b.d-a.d);
      live.forEach((p,i)=>{const u=p.t/p.life,s=p.size*(1+(p.grow-1)*(1-(1-u)**3))*Math.min(1,.45+p.t/.05*.55);pos.set([p.x,p.y,p.z],i*3);A.set([s,u,p.seed,p.heat*Math.max(0,1-p.t/p.cool)],i*4);B.set([...p.tint,p.turn*u],i*4);});
      g.instanceCount=live.length;mesh.visible=live.length>0;for(const b of put)b.needsUpdate=true;}};
  kit.kill=gone(mesh);return kit;
}

// ---- dusk: the stage behind the cast sinks into evening colours (multiplied, so it stays recognisable and everything that burns stands out). ----
export function makeDusk(){
  const u={uK:{value:0},uTop:{value:new THREE.Vector3(.20,.13,.42)},uLow:{value:new THREE.Vector3(.78,.36,.40)}};
  const m=flat(quad(),paint('varying vec2 vP;void main(){vP=position.xy;gl_Position=vec4(vP,0.,1.);}',
    'uniform float uK;uniform vec3 uTop,uLow;varying vec2 vP;void main(){gl_FragColor=vec4(mix(vec3(1.),mix(uLow,uTop,smoothstep(-.75,.8,vP.y)),uK),1.);}',u,
    {transparent:false,depthTest:false,premultipliedAlpha:false,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor}),480);
  return {object:m,set(k){u.uK.value=clamp(k);m.visible=k>.004;},kill:gone(m)};
}

// ---- the cross-hair of light: flat on the floor, or a sign in the sky that faces the lens. ----
export function makeReticle(sky=false){
  const u={uT:{value:0},uOut:{value:0},uSky:{value:sky?1:0},uK:{value:1}};
  const m=flat(quad(),paint(`uniform float uSky,uT;varying vec2 vP;${CAM}
void main(){float q=clamp(uT/.15,0.,1.),b=1.-pow(1.-q,3.)*(1.+2.6*q);vP=position.xy*1.5*max(1.,mix(2.1,1.,b));if(uSky>.5){vec3 c=modelMatrix[3].xyz;float s=length(modelMatrix[0].xyz);gl_Position=projectionMatrix*viewMatrix*vec4(c+(camRight()*vP.x+camUp()*vP.y)*s,1.);}
  else gl_Position=projectionMatrix*modelViewMatrix*vec4(vP.x,0.,vP.y,1.);}`,`
uniform float uT,uOut,uSky,uK;varying vec2 vP;
void main(){
  float q=clamp(uT/.15,0.,1.),b=1.-pow(1.-q,3.)*(1.+2.6*q),sz=mix(2.1,1.,b);vec2 p=vP/sz;        // it snaps shut round him, with a little overshoot
  float r=length(p),a=atan(p.y,p.x),px=fwidth(r)*1.;
  float turn=a+(1.-b)*2.2+uT*.55,seg=abs(fract(turn/TAU*4.)-.5)*2.;                  // four arcs
  float ring=min(.072-abs(r-1.),(.80-seg)*r*.78);
  float turn2=a-uT*1.5-(1.-b)*3.,seg2=abs(fract(turn2/TAU*18.)-.5)*2.,dash=min(.026-abs(r-.70),(.58-seg2)*r*.17);
  float w=9.;for(int i=0;i<4;i++){float an=float(i)*TAU/4.;vec2 e=vec2(cos(an),sin(an)),n=vec2(-e.y,e.x);float x=dot(p,e)-mix(1.5,.46,b),y=abs(dot(p,n));w=min(w,max(y-.105*clamp(x/.42,0.,1.),abs(x-.24)-.24));}   // four wedges that point at him
  float dotc=.055-r,f=max(max(ring,dash),max(-w,dotc));
  float n=vn(p*7.+uT*3.)*.6+vn(p*17.)*.4;f=min(f,(n-uOut*1.2+.12)*.5);
  vec4 o=vec4(vec3(1.,.10,.06)*(exp(-abs(r-1.)*7.)*.55+exp(-abs(r-.7)*14.)*.2+(1.-smoothstep(.0,1.05,r))*.16)*(1.-uOut)*uK,0.);
  if(uSky<.5)over(o,vec3(.16,.01,.04),(1.-edge(r-1.04))*.34*uK*(1.-uOut));             // the floor inside darkens, so the light reads on snow too
  over(o,vec3(.17,.0,.03),edge(f+.030)*uK);over(o,vec3(1.,.12,.07),edge(f)*uK);over(o,vec3(1.,.55,.24),edge(f-.016)*uK);over(o,vec3(1.,.96,.84),edge(f-.028)*uK);
  if(o.a+o.r<.004)discard;gl_FragColor=o;}`,u,{depthTest:!sky,polygonOffset:!sky,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),sky?19:13);
  return {object:m,at(p,size){m.position.set(p.x,p.y,p.z);m.scale.setScalar(size);},set(t,out=0,k=1){u.uT.value=t;u.uOut.value=out;u.uK.value=k;m.visible=t>=0&&out<1&&k>0;},kill:gone(m)};
}

// ---- the answer from the sea: three ships in front of the last sun fire one after the other, and the last round comes into the lens. A cutaway over the whole picture. ----
export function makeFleet(){
  const u={uT:{value:0},uEnd:{value:.4}};
  const m=flat(quad(),paint('varying vec2 vP;varying float vA;void main(){vP=position.xy;vA=projectionMatrix[1][1]/projectionMatrix[0][0];gl_Position=vec4(vP,0.,1.);}',`
uniform float uT,uEnd;varying vec2 vP;varying float vA;
float bar(vec2 p,vec2 a,vec2 b,float w){vec2 d=b-a,q=p-a;float h=clamp(dot(q,d)/dot(d,d),0.,1.);return w-length(q-d*h);}
// a galleon seen from the side, about 1.25 long, the waterline at y = 0; >0 inside. s: >0 where it is canvas
float ship(vec2 p,out float s){
  float x=p.x,stern=smoothstep(-.30,-.40,x)*.10+smoothstep(-.47,-.52,x)*.07,bow=smoothstep(.36,.54,x)*.06,sheer=.155+x*x*.10;
  float f=min(min(sheer+stern+bow-p.y,p.y+.03),min(.60+p.y*.22-x,x+.60+p.y*.06));
  f=max(f,bar(p,vec2(.55,.23),vec2(.80,.40),.010));s=-1.;
  for(int i=0;i<3;i++){float fi=float(i),mx=i==0?-.36:i==1?.02:.36,h=i==0?.80:i==1?1.0:.84;
    f=max(f,bar(p,vec2(mx,.1),vec2(mx,h+.06),.009));
    for(int j=0;j<3;j++){float fj=float(j),y0=.26+(h-.30)*(fj/3.)+.03,hh=(h-.30)/3.*.43,yy=(p.y-y0-hh)/hh,w=(.175-.035*fj)*(i==1?1.12:1.)*(1.-.10*yy);
      float sag=(1.-pow((x-mx)/w,2.))*.32;float g=min((w-abs(x-mx-.018)),(1.-abs(yy)-sag*step(yy,0.))*hh);s=max(s,g);f=max(f,g);}
    vec2 q=p-vec2(mx,h+.055);f=max(f,min(min(q.x,.115-q.x),.022+sin(q.x*50.-uT*22.)*.006-abs(q.y)));}
  return f;}
float flame(vec2 p,float r,vec2 back,float t,float sd){   // a fireball of radius r with its tail along back
  float l=max(length(back),1e-4);vec2 d=back/l;float x=dot(p,d)/r,y=dot(p,vec2(-d.y,d.x))/r,len=max(1.2,l/r);
  float q=clamp(x/len,0.,1.);y+=sin(x*1.4-t*26.+sd)*.16*q;float n=cell(vec2(y*1.7+sd,x*.62-t*9.))*.72+cell(vec2(y*3.4,x*1.3-t*15.+sd))*.42;
  float s=x<0.?1.-length(vec2(x,y)):1.-abs(y)/mix(1.,.55,q);return s*.9+(n-.58)*mix(.25,.95,smoothstep(-.3,1.,x))-q*q*1.05;}
void main(){
  float k=min(1.,vA*1.36);vec2 p=vP*vec2(vA,1.)/k;p.y+=.10*(1.-k);float t=uT,hz=-.30;p+=vec2(sin(t*90.),cos(t*77.))*.010*exp(-max(0.,mod(t,.10))*30.);
  // evening sky in flat bands, the sun half under
  float g=p.y-hz+(vn(vec2(p.x*2.2,p.y*9.))-.5)*.10;vec3 c=mix(vec3(1.,.55,.16),vec3(.93,.27,.15),edge(g-.16));c=mix(c,vec3(.60,.10,.22),edge(g-.42));c=mix(c,vec3(.27,.06,.27),edge(g-.74));c=mix(c,vec3(.12,.04,.20),edge(g-1.06));
  vec2 su=p-vec2(.10,hz+.06);float sr=length(su),rays=vn(vec2(atan(su.y,su.x)*9.,1.))*.6+vn(vec2(atan(su.y,su.x)*23.,4.))*.4;
  c=mix(c,c+vec3(.20,.10,.02),edge(rays-.56)*step(.62,sr)*edge(1.7-sr));c=mix(c,vec3(1.,.80,.30),edge(.62-sr));c=mix(c,vec3(1.,.95,.70),edge(.50-sr));
  for(int i=0;i<4;i++){float fi=float(i),cy=hz+.34+fi*.27,cl=vn(vec2(p.x*(1.1+fi*.3)+fi*7.+t*.4,fi))*.13-abs(p.y-cy)-.045;c=mix(c,mix(vec3(.34,.07,.24),vec3(.70,.16,.20),step(p.y,cy)),edge(cl));}
  if(p.y<hz){float d=hz-p.y;c=mix(vec3(.30,.06,.20),vec3(.13,.03,.15),edge(d-.22));float wv=vn(vec2(p.x*5./(.25+d),d*46./(1.+d*4.)-t*3.));c=mix(c,vec3(1.,.52,.16),edge(wv-.60-abs(p.x-.10)*.34/(.4+d))*step(d,1.1));c=mix(c,vec3(1.,.88,.55),edge(wv-.78-abs(p.x-.1)*.5));}
  vec4 lit=vec4(0.);vec3 add=vec3(0.);
  for(int i=0;i<3;i++){float fi=float(i),sc=i==0?.62:i==1?.72:1.22;vec2 at=i==0?vec2(-1.12,hz+.005):i==1?vec2(1.18,hz+.0):vec2(-.02,hz-.045);
    vec2 q=(p-at)/sc;q.y-=.012*sin(t*7.+fi*2.);if(i==1)q.x=-q.x;float s,f=ship(q,s);
    vec3 dk=mix(vec3(.085,.025,.10),vec3(.21,.05,.13),edge(s)*step(.012,s));over(lit,dk,edge(f));over(lit,vec3(1.,.50,.18),edge(f)*(1.-edge(f-.0085))*step(0.,q.y-.02)*.9);
    for(int j=0;j<6;j++){float fj=float(j),born=.015+(i==2?0.:i==0?.05:.09)+fj*.034+h11(fj+fi*9.)*.02,ag=t-born;vec2 pr=vec2(-.34+fj*.135,.075);
      over(lit,vec3(.93,.42,.12),edge(min(.016-abs(q.x-pr.x),.014-abs(q.y-pr.y))));                         // lit gun ports
      if(ag>0.&&ag<.34){vec2 z=q-pr-vec2(0.,-.02);float e=1.-ag/.34,aa=atan(z.y,z.x),rr=length(z);
        float puff=(.035+.10*(1.-e*e))*(.82+.36*vn(vec2(aa*2.2+fj*5.,ag*9.+fi)))-length(z-vec2(0.,.05*(1.-e)));
        over(lit,mix(vec3(.46,.16,.20),vec3(1.,.56,.18),step(.62,e)),edge(puff));over(lit,mix(vec3(.72,.34,.28),vec3(1.,.86,.46),step(.62,e)),edge(puff-.026));
        float st=(.05+.15*pow(abs(cos(aa*4.+fj*1.3)),7.))*max(0.,1.-ag*9.)*1.5-rr;over(lit,vec3(1.,.90,.55),edge(st));over(lit,vec3(1.),edge(st-.03));
        add+=vec3(1.,.45,.12)*exp(-rr*5.)*.55*exp(-ag*16.);}}}
  c=mix(c,lit.rgb/max(lit.a,1e-4),lit.a)+add;
  // the rounds: the picture is nothing but them in the end
  for(int i=0;i<4;i++){float fi=float(i),born=.05+fi*.042,life=(i==3?uEnd*1.03:uEnd*.92)-born,q=(t-born)/life;if(q<=0.||q>=1.1)continue;q=min(q,.995);
    vec2 A=vec2(i==0?.24:i==1?-.36:i==2?.60:.0,hz+.10),Z=i==0?vec2(1.9,1.5):i==1?vec2(-1.9,1.1):i==2?vec2(1.3,-1.6):vec2(.0,.06);float z=q/(1.+(1.-q)*7.),z0=max(0.,q-.16);z0=z0/(1.+(1.-z0)*7.);
    vec2 at=mix(A,Z,z)+vec2(0.,.62)*q*(1.-q)*(i==3?1.5:1.1),bk=mix(A,Z,z0)+vec2(0.,.62)*(q-.16)*(1.16-q)*(i==3?1.5:1.1);float r=(i==3?.022:.020)/pow(1.012-q,i==3?1.5:1.12);
    float f=flame(p-at,r,(bk-at)*1.6+vec2(0.,-r*.6),t,fi*3.);
    vec4 o=vec4(0.);over(o,vec3(.17,.01,.05),edge(f));over(o,vec3(.78,.10,.05),edge(f-.07));over(o,vec3(1.,.38,.06),edge(f-.20));over(o,vec3(1.,.74,.20),edge(f-.42));over(o,vec3(1.,.97,.82),edge(f-.62));
    c=c*(1.-o.a)+o.rgb;c+=vec3(1.,.4,.1)*exp(-max(0.,length(p-at)-r)*4.)*.25;}
  gl_FragColor=vec4(c,1.);}`,u,{depthTest:false}),58);
  return {object:m,set(t,end){u.uT.value=t;u.uEnd.value=end;m.visible=t>=0&&t<end;},kill:gone(m)};
}

// ---- the blast of the big gun: a cone and then a river of fire from a to b, always turned to the lens. ----
export function makeBlast(){
  const u={uA:{value:new THREE.Vector3()},uB:{value:new THREE.Vector3()},uW:{value:1},uL:{value:8},uT:{value:0},uDraw:{value:0},uOut:{value:0}};
  const m=flat(new THREE.PlaneGeometry(1,2,48,2),paint(`uniform vec3 uA,uB;uniform float uW;varying vec2 vP;
void main(){float s=position.x+.5;vec3 d=uB-uA,p=uA+d*s,c=cross(normalize(d),cameraPosition-p);float l=length(c);c=l>1e-4?c/l:vec3(0.,1.,0.);vP=vec2(s,position.y*1.7);gl_Position=projectionMatrix*viewMatrix*vec4(p+c*vP.y*uW,1.);}`,`
uniform float uT,uDraw,uOut,uL,uW;varying vec2 vP;
void main(){
  float R=uL/uW,x=vP.x*R,y=vP.y,t=uT,head=uDraw*R,q=clamp(vP.x/max(uDraw,.01),0.,1.);
  float w=mix(.30,1.,smoothstep(0.,1.5,x))*(1.+.10*sin(x*1.3-t*9.));w*=sqrt(clamp((head-x)/.85,0.,1.));                             // opens like a trumpet, ends in a round front
  float a=y+sin(x*.9-t*7.)*.05,n=cell(vec2(a*2.1+3.,x*.42-t*5.2))*.70+cell(vec2(a*4.4,x*.95-t*8.6+5.))*.40;
  float f=(w-abs(a))*1.02+(n-.60)*(.34+.34*q),far=vn(vec2(x*.8-t*3.,a*3.))*.6+vn(vec2(x*2.1-t*5.,a*7.))*.4;
  f=min(f,(far-uOut*1.25+.10+q*.18*uOut)*1.1);
  // the smoke jacket that the fire drags along
  float g=w*1.24-abs(a)*1.0+(cell(vec2(a*1.5+8.,x*.34-t*2.6))-.55)*.62;g=min(g,(far-uOut*1.05+.2)*1.1);
  vec4 o=vec4(vec3(1.,.36,.06)*exp(-max(0.,-f)*3.2)*.55*(1.-uOut)*step(x,head+.8)*smoothstep(1.7,1.25,abs(y)),0.);
  over(o,vec3(.12,.05,.12),edge(g));over(o,vec3(.36,.10,.15),edge(g-.055));over(o,vec3(.58,.17,.14),edge(g-.26));
  over(o,vec3(.20,.01,.05),edge(f));over(o,vec3(.86,.12,.05),edge(f-.055));over(o,vec3(1.,.40,.05),edge(f-.17));over(o,vec3(1.,.74,.18),edge(f-.36));over(o,vec3(1.,.96,.78),edge(f-.54));over(o,vec3(1.),edge(f-.72));
  // speed: dark and white slivers in the stream
  for(int i=0;i<2;i++){float fi=float(i),N=i==0?7.:11.,row=floor((a+2.)*N+fi*.4),v=fract((a+2.)*N+fi*.4)-.5,L=2.2+2.6*h11(row+fi*5.),xx=(x-t*(16.+9.*h11(row*2.3+fi)))/L+h11(row*5.1)*30.,fx=fract(xx);
    float hw=.30*pow(max(0.,4.*fx*(1.-fx)),.8);over(o,i==0?vec3(1.,.55,.10):vec3(1.),edge((hw-abs(v))/N)*step(.52,h21(vec2(row,floor(xx))+fi*3.))*edge(f-.10)*(1.-uOut));}
  if(o.a+o.r<.004)discard;gl_FragColor=o;}`,u,{depthTest:true}),21);
  return {object:m,line(a,b,w){u.uA.value.set(a.x,a.y,a.z);u.uB.value.set(b.x,b.y,b.z);u.uL.value=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);u.uW.value=w;},set(t,draw,out=0){u.uT.value=t;u.uDraw.value=draw;u.uOut.value=out;m.visible=draw>0&&out<1;},kill:gone(m)};
}

// ---- a thread of red light from the pistol to the spot she aims at ----
export function makeLaser(){
  const u={uA:{value:new THREE.Vector3()},uB:{value:new THREE.Vector3()},uW:{value:.05},uK:{value:1}};
  const m=flat(new THREE.PlaneGeometry(1,2),paint(`uniform vec3 uA,uB;uniform float uW;varying vec2 vP;
void main(){float s=position.x+.5;vec3 d=uB-uA,p=uA+d*s,c=cross(normalize(d+vec3(1e-5)),cameraPosition-p);float l=length(c);c=l>1e-4?c/l:vec3(0.,1.,0.);vP=vec2(s,position.y*5.);gl_Position=projectionMatrix*viewMatrix*vec4(p+c*vP.y*uW,1.);}`,`
uniform float uK;varying vec2 vP;void main(){float y=abs(vP.y);vec4 o=vec4(vec3(1.,.08,.05)*exp(-y*1.1)*.55*uK*smoothstep(5.,3.,y),0.);over(o,vec3(1.,.13,.08),edge(1.-y)*uK);over(o,vec3(1.,.90,.78),edge(.42-y)*uK);gl_FragColor=o;}`,u),20);
  return {object:m,set(a,b,w,k){u.uA.value.set(a.x,a.y,a.z);u.uB.value.set(b.x,b.y,b.z);u.uW.value=w;u.uK.value=k;m.visible=k>0&&w>0;},kill:gone(m)};
}

// ---- the ship's cannon. Barrel along +z, wheels on y = 0, one mesh with its ink hull. In its own units; CANNON says where things are. ----
export const CANNON={scale:1.22,axis:.98,muzzle:2.05,breech:-.82,breechTop:1.54,step:.56,stepZ:-1.72,tilt:.10};   // tilt: the barrel points a little upwards
export function cannonGeometry(){
  const parts=[],put=(g,col,kind=0,m)=>{g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');g.deleteAttribute('uv1');if(m)g.applyMatrix4(m);const n=g.attributes.position.count,c=new THREE.Color(col).getRGB(new THREE.Color(),THREE.SRGBColorSpace),a=new Float32Array(n*3),k=new Float32Array(n).fill(kind);
    for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));g.setAttribute('aKind',new THREE.BufferAttribute(k,1));parts.push(g);return g;};
  const V=(x,y)=>new THREE.Vector2(x,y),up=new THREE.Matrix4().makeTranslation(0,CANNON.axis,0).multiply(new THREE.Matrix4().makeRotationX(-CANNON.tilt)),tube=new THREE.Matrix4().multiplyMatrices(up,new THREE.Matrix4().makeRotationX(Math.PI/2));
  const lathe=(pts,col,kind=0,seg=28)=>put(new THREE.LatheGeometry(pts.map(([r,z])=>V(r,z)),seg),col,kind,tube);
  const bronze='#d98a2b',gold='#ffc648',iron='#3b3f58',red='#c42a26',deep='#7d1d2a',wood='#8a3a24',rope='#e2b672';
  lathe([[0,-1.60],[.10,-1.585],[.165,-1.50],[.17,-1.43],[.12,-1.33],[.10,-1.27],[.16,-1.22]],gold);                                   // the knob
  lathe([[.0,-1.225],[.34,-1.21],[.50,-1.13],[.545,-1.02],[.545,-.92],[.50,-.88],[.505,-.40],[.545,-.38],[.545,-.26],[.485,-.22],[.45,.50],[.485,.52],[.485,.62],[.425,.66],[.375,1.22]],bronze);
  lathe([[.505,-1.06],[.585,-1.05],[.600,-.98],[.585,-.91],[.505,-.90]],gold);lathe([[.50,-.39],[.575,-.37],[.575,-.27],[.49,-.25]],gold);lathe([[.45,.51],[.51,.53],[.51,.61],[.43,.63]],gold);
  lathe([[.375,1.20],[.385,1.62],[.42,1.74]],red);                                                                                // a red collar with a crown of flames
  lathe([[.375,1.16],[.435,1.17],[.435,1.25],[.38,1.26]],gold);
  lathe([[.40,1.70],[.49,1.80],[.565,1.92],[.585,2.0],[.56,2.05],[.43,2.05]],gold);
  lathe([[.43,2.05],[.40,2.0],[.385,1.2]],'#1b0f1d',2);lathe([[.385,1.2],[0,1.2]],'#1b0f1d',3);                                  // the bore and its bottom
  for(let i=0;i<9;i++){const s=new THREE.Shape();s.moveTo(-.115,0);s.quadraticCurveTo(-.10,.16,.03,.36);s.quadraticCurveTo(.03,.20,.115,0);s.closePath();
    const a=i/9*TAU,g=new THREE.ExtrudeGeometry(s,{depth:.035,bevelEnabled:false,curveSegments:5}),p=g.attributes.position;
    for(let j=0;j<p.count;j++){const z=1.70-p.getY(j),r=.385+p.getZ(j)+Math.max(0,(z-1.62)*.4),t=a+p.getX(j)/.40;p.setXYZ(j,Math.sin(t)*r,z,Math.cos(t)*r);}g.computeVertexNormals();put(g,'#fff0c4',4,tube);}
  for(const s of [-1,1]){   // dolphins, trunnions, cheeks, wheels
    put(new THREE.TorusGeometry(.13,.038,7,14,Math.PI).rotateY(Math.PI/2).translate(s*.17,.475,.14),gold,0,up);
    put(new THREE.CylinderGeometry(.13,.13,.34,14).rotateZ(Math.PI/2).translate(s*.60,-.03,.10),iron,1,up);
    const c=new THREE.Shape();c.moveTo(1.02,.26);c.lineTo(1.02,.80);c.lineTo(.86,.96);c.lineTo(-.20,.96);c.lineTo(-.20,.84);c.lineTo(-.62,.84);c.lineTo(-.62,.70);c.lineTo(-1.04,.70);c.lineTo(-1.04,.56);c.lineTo(-1.46,.56);c.lineTo(-1.46,.26);c.lineTo(-.60,.26);c.quadraticCurveTo(-.20,.42,.20,.26);c.closePath();
    const plank=(sc,d,x,col,kind)=>put(new THREE.ExtrudeGeometry(c,{depth:d,bevelEnabled:true,bevelSize:.018,bevelThickness:.018,bevelSegments:1,curveSegments:6}).scale(sc,sc,1).rotateY(-Math.PI/2).translate(x+d/2,(1-sc)*.6,(1-sc)*-.2),col,kind);
    plank(1,.17,s*.60,wood,5);plank(.86,.03,s*.70,red,5);
    for(const z of [.72,-.92]){
      put(new THREE.CylinderGeometry(.33,.33,.17,20).rotateZ(Math.PI/2).translate(s*.86,.33,z),iron,1);put(new THREE.CylinderGeometry(.25,.25,.20,18).rotateZ(Math.PI/2).translate(s*.86,.33,z),red,5);
      put(new THREE.CylinderGeometry(.085,.11,.26,12).rotateZ(Math.PI/2).translate(s*.88,.33,z),gold);
      for(let i=0;i<6;i++){const a=i/6*TAU;put(new THREE.SphereGeometry(.026,6,5).translate(s*.965,.33+Math.sin(a)*.175,z+Math.cos(a)*.175),gold);}}
    for(const [z,y] of [[.86,.62],[.10,.62],[-.42,.62],[-.84,.50],[-1.26,.42]])put(new THREE.SphereGeometry(.042,8,6).translate(s*.725,y,z),gold);
    const curve=new THREE.CatmullRomCurve3([[s*.74,.60,.50],[s*.92,.44,.0],[s*.93,.52,-.62],[s*.70,.80,-1.22],[s*.24,.93,-1.44],[0,.90,-1.50]].map(p=>new THREE.Vector3(...p)));
    put(new THREE.TubeGeometry(curve,30,.052,7),rope,6);
    put(new THREE.TorusGeometry(.085,.024,6,12).rotateY(Math.PI/2).translate(s*.74,.60,.50),iron,1);
  }
  for(const z of [.72,-.92])put(new THREE.CylinderGeometry(.07,.07,1.7,10).rotateZ(Math.PI/2).translate(0,.33,z),iron,1);
  put(new THREE.BoxGeometry(1.04,.10,2.3).translate(0,.40,-.30),deep,5);
  for(let i=0;i<3;i++)put(new THREE.BoxGeometry(1.42,.085,.19).translate(0,CANNON.step-.045,CANNON.stepZ+(i-1)*.215),i%2?'#b05a34':'#9c4a2b',5);          // the step she stands on
  for(const s of [-1,1])put(new THREE.BoxGeometry(.12,.12,.78).translate(s*.52,.43,CANNON.stepZ+.06),iron,1);
  put(new THREE.CylinderGeometry(.045,.06,.09,10).translate(0,.52,-.86),iron,1,up);
  const body=mergeGeometries(parts),p=body.attributes.position,n=body.attributes.normal,sum=new Map(),key=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*500)).join();
  for(let i=0;i<p.count;i++){const k=key(i),s=sum.get(k)||[0,0,0];s[0]+=n.getX(i);s[1]+=n.getY(i);s[2]+=n.getZ(i);sum.set(k,s);}
  const dir=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const s=sum.get(key(i)),l=Math.hypot(...s)||1;dir.set(s.map(v=>v/l),i*3);}   // the hull moves along averaged normals, so its corners stay closed
  body.setAttribute('aDir',new THREE.BufferAttribute(dir,3));body.setAttribute('aHull',new THREE.BufferAttribute(new Float32Array(p.count),1));
  const hull=body.clone();hull.setAttribute('aHull',new THREE.BufferAttribute(new Float32Array(p.count).fill(1),1));
  for(const a of Object.values(hull.attributes))for(let i=0,s=a.itemSize;i<a.count;i+=3)for(let c=0;c<s;c++){const t=a.array[i*s+c];a.array[i*s+c]=a.array[(i+1)*s+c];a.array[(i+1)*s+c]=t;}
  return mergeGeometries([body,hull]);
}
export function makeCannon(){
  const u={uBore:{value:0},uGlow:{value:0},uT:{value:0}};
  const m=new THREE.Mesh(cannonGeometry(),new THREE.ShaderMaterial({uniforms:u,vertexShader:`attribute vec3 color,aDir;attribute float aKind,aHull;varying vec3 vN,vC,vW,vL;varying float vK,vH;
void main(){vC=color;vK=aKind;vH=aHull;vL=position;vN=normalize(mat3(modelMatrix)*normal);float far=length((modelViewMatrix*vec4(position,1.)).xyz);
  vec4 w=modelMatrix*vec4(position+aDir*aHull*clamp(.0042*far,.016,.042),1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,fragmentShader:NOISE+`
uniform float uBore,uGlow,uT;varying vec3 vN,vC,vW,vL;varying float vK,vH;
void main(){vec3 ink=vec3(.075,.045,.10);if(vH>.5){gl_FragColor=vec4(ink,1.);return;}
  vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float l=dot(N,normalize(vec3(-.42,.80,.45))),fr=1.-abs(dot(N,V));vec3 c=vC;
  if(vK>1.5&&vK<3.5){   // looking down the bore: black, or the charge that wakes up at the bottom of it
    float deep=clamp((2.1-vL.z)/.9,0.,1.),h=uBore*(.35+.9*deep)+(vn(vec2(atan(vL.x,vL.y-.98)*3.,uT*9.))-.5)*.25*uBore;c=ink*.8;c=mix(c,vec3(.55,.05,.06),edge(h-.22));c=mix(c,vec3(1.,.30,.05),edge(h-.45));c=mix(c,vec3(1.,.72,.18),edge(h-.72));c=mix(c,vec3(1.,.97,.82),edge(h-1.0));
    gl_FragColor=vec4(c,1.);return;}
  if(vK>4.5&&vK<5.5){float gr=vn(vec2(vL.z*2.2+vL.x*3.,vL.y*26.+vL.x*9.));c*=mix(.80,1.,edge(gr-.34));}                 // wood grain
  if(vK>5.5)c*=mix(.62,1.,edge(abs(fract(vL.z*7.+vL.y*5.+atan(N.y,N.x)*.32)-.5)-.13));                                  // the lay of the rope
  vec3 o=c*mix(vec3(.46,.36,.60),vec3(1.),edge(l+.06));o=mix(o,min(vec3(1.),c*1.22+.07),edge(l-.62));
  if(vK<1.5){float R=reflect(-V,N).y+.12*sin(vL.z*2.);                                                          // polished metal: a dark horizon and hard bright bands
    o=mix(o,c*vec3(.50,.32,.42),edge(.10-abs(R+.18))*.9);o=mix(o,mix(c,vec3(1.,.96,.80),.72),edge(.075-abs(R-.42)));o=mix(o,vec3(1.,.99,.92),edge(R-.90));}
  o=mix(o,vec3(1.,.62,.22),edge(fr-.62)*uGlow*.9*step(-.2,l));
  gl_FragColor=vec4(o,1.);}`}));
  m.castShadow=true;m.frustumCulled=false;m.scale.setScalar(CANNON.scale);m.rotation.order='YXZ';
  return {object:m,glow(bore,rim=0,t=0){u.uBore.value=bore;u.uGlow.value=rim;u.uT.value=t;},kill:gone(m)};
}

// The mouth of the pistol, from the mesh itself: the vertex farthest from the hand.
const vertex=new THREE.Vector3();
export function pistolMouth(model,hand){
  const g=model?.glb;if(!g)return null;
  if(!g.pistolEnd){const w=g.root.getObjectByName('TripoPistol');if(!w)return null;let far=-1;w.updateWorldMatrix(true,true);
    w.traverse(o=>{if(!o.isMesh||o.userData.ink)return;o.skeleton?.update();for(let i=0,n=o.geometry.attributes.position.count;i<n;i++){o.getVertexPosition(i,vertex).applyMatrix4(o.matrixWorld);const d=Math.hypot(vertex.x-hand.x,vertex.y-hand.y,vertex.z-hand.z);if(d>far){far=d;g.pistolEnd=[o,i];}}});
    if(!g.pistolEnd)return null;}
  const [o,i]=g.pistolEnd;o.updateWorldMatrix(true,false);o.skeleton?.update();o.getVertexPosition(i,vertex).applyMatrix4(o.matrixWorld);return {x:vertex.x,y:vertex.y,z:vertex.z};
}
