// The effect toolkit of the level-3 ultimates: hard-edged, cel-shaded energy (blades of light, toon fire, torn shock rings, comic stars,
// calligraphy, anime backdrops). Everything lives in the 3D scene, nothing in the DOM, because a video recorder grabs the WebGL canvas.
// One shader per kind, one draw call per effect. Shapes break up along noise thresholds; nothing is ever faded by alpha alone.
//
// All shaders write premultiplied colour (blending ONE, ONE_MINUS_SRC_ALPHA). So one pixel can be solid paint (alpha 1), dark ink (alpha 1)
// or added light (alpha 0), and the same effect reads on white snow and on a dark deck. Colours are handled as they appear on screen (sRGB).
import * as THREE from './vendor/three.module.js';
import {mergeGeometries} from './vendor/addons/BufferGeometryUtils.js';
import {TOON_RAMP} from './arena-gfx.js';

const FLOOR=.14;   // planks rise .06 and the ice slab .125 above their nominal height (measured by ray): whatever lies on the ground clears them
const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const outQ=t=>1-(1-t)**3;
const vec=(p,y=0)=>new THREE.Vector3(p?.x||0,(p?.y||0)+y,p?.z||0);
const paint=new Map();
function rgb(css){   // CSS colour -> screen-space triple
  if(!paint.has(css)){const c=new THREE.Color().set(css).getRGB(new THREE.Color(),THREE.SRGBColorSpace);paint.set(css,[c.r,c.g,c.b]);}
  return paint.get(css);
}
const inkOf=css=>{const [r,g,b]=rgb(css);return [r*.16+.02,g*.10+.01,b*.16+.035];};   // the dark line that belongs to a colour

// ---------------------------------------------------------------- GLSL shared by everything
const NOISE=`
#define TAU 6.2831853
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
// the same, but x repeats after per cells (for anything drawn round a circle)
float vp(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,per),b=mod(i.x+1.,per);return mix(mix(h21(vec2(a,i.y)),h21(vec2(b,i.y)),f.x),mix(h21(vec2(a,i.y+1.)),h21(vec2(b,i.y+1.)),f.x),f.y);}
// distance to the nearest of a set of drifting points. Its level lines are hollow arcs that meet in sharp cusps: the outline of drawn fire.
float cell(vec2 p,float per){vec2 i=floor(p),f=fract(p);float d=2.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=i+g;c.x=mod(c.x,per);vec2 r=g+h22(c)*.84+.08-f;d=min(d,dot(r,r));}return sqrt(d);}
float edge(float d){float w=max(fwidth(d),1e-5);return clamp(d/w+.5,0.,1.);}   // a hard edge, one pixel soft
void over(inout vec4 o,vec3 c,float a){o=vec4(c*a,a)+o*(1.-a);}
vec3 hot(float k){vec3 c=mix(uColor,uCore,k);float l=dot(c,vec3(.33));return clamp(l+(c-l)*1.5,0.,1.);}   // between the two colours, but glowing: red goes through orange, not through pink
`;
const HEAD=`precision highp float;
uniform float uT,uOut,uSeed;uniform vec3 uColor,uCore,uInk;
${NOISE}`;
// Turns a point into one that is offset sideways, square to the line of sight: how every flat blade faces the lens.
const FACE=`vec3 across(vec3 dir,vec3 p){vec3 c=cross(dir,cameraPosition-p);float l=length(c);return l>1e-4?c/l:vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);}
vec3 camRight(){return vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);}
vec3 camUp(){return vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);}
`;
const SCREEN=`varying vec2 vP;varying float vA;
void main(){vP=position.xy*2.;vA=projectionMatrix[1][1]/projectionMatrix[0][0];gl_Position=vec4(vP,0.,1.);}`;
const BILLBOARD=`uniform vec3 uAt;uniform float uSize,uPull;varying vec2 vP;${FACE}
void main(){vP=position.xy*2.;vec3 p=uAt+normalize(cameraPosition-uAt)*uPull;gl_Position=projectionMatrix*viewMatrix*vec4(p+(camRight()*vP.x+camUp()*vP.y)*uSize,1.);}`;

// Toon flame. q.x runs across the tongues (per cells before it repeats), q.y along them; they travel towards +y.
const FLAME=`
float lick(vec2 q,float t,float per){
  q.x+=sin(q.y*1.9-t*2.6+sin(q.x*TAU/per*3.+uSeed)*1.6)*.20;
  float a=cell(vec2(q.x,q.y*.62-t),per);
#ifdef LOW
  return a*1.12;
#else
  return a*.74+cell(vec2(q.x*2.+.5,q.y*1.15-t*1.7+7.),per*2.)*.46;
#endif
}
// f: 0 on the outline, growing inwards. Dark rim, colour, hot colour, white heart.
void burn(inout vec4 o,float f,float heat,float rim){
  over(o,uInk,edge(f));
  over(o,mix(uInk,uColor,.66),edge(f-rim*.6));
  over(o,uColor,edge(f-rim*1.15));
  over(o,hot(.42),edge(f-rim-.17+heat*.06));
  over(o,uCore,edge(f-rim-.36+heat*.10));
  over(o,vec3(1.),edge(f-rim-.60+heat*.16));
}
// The darker tongues behind the body: two flat tones, they give it depth.
void smoulder(inout vec4 o,float f){over(o,uInk,edge(f)*.92);over(o,mix(uInk,uColor,.52),edge(f-.06));over(o,mix(uInk,uColor,.80),edge(f-.24));}
// A body of fire at the origin that trails off towards +x over len; y runs across. All in radii of the body.
float bolt(float x,float y,float len,float t,float grow){
  float q=clamp(x/len,0.,1.);y+=sin(x*1.3-t*4.2+uSeed)*.17*q*(1.+q);
  float n=lick(vec2(y*1.75+uSeed,x*.46),t*2.0,97.),w=mix(1.0,.74,q)*grow,am=mix(.22,.66,smoothstep(-.4,1.4,x))+.62*q;
  float s=x<0.?1.-length(vec2(x/.95,y/w)):1.-abs(y)/w;
  return s*.88+(n-.60)*am-pow(q,1.5)*.98;
}
`;

// The body of a sword stroke. u: 0 at the head .. 1 at the tail, v: 0 at the hilt side .. 1 at the edge that cuts, k: metres per u.
const STROKE=`
vec4 stroke(float u,float v,float eaten,float len){
  float n=vn(vec2(u*len*.55+uSeed,v*13.))*.6+vn(vec2(u*len*1.5+uSeed*2.,v*31.))*.4;
  // the hilt side frays first, so the ribbon runs out into a needle along the cutting edge
  float lo=mix(.10,.985,pow(clamp(u*1.02,0.,1.),.62))+eaten*1.15;
  float f=v-lo+(n-.5)*(.34+.5*u)*(1.-smoothstep(.86,1.,v))-step(1.,u);
  float body=edge(f)*edge(1.-v);
  float out1=max(0.,v-1.);
  vec4 o=vec4(uColor*exp(-out1*17.)*.75*step(1.,v)*smoothstep(1.,.55,u)*step(lo,1.02),0.);
  over(o,uInk,edge(f+.035)*edge(1.045-v));
  over(o,mix(uInk,uColor,.70),body);
  over(o,uColor,body*edge(f-.10-.16*n));
  float w=v-mix(.62,.93,u)+(n-.5)*.46;
  over(o,hot(.38),body*edge(w));
  over(o,uCore,body*edge(w-.17));
  over(o,vec3(1.),body*edge(v-mix(.86,.965,u)+(n-.5)*.09));
  return o;
}
`;

const BACK=500,FRONT=600;   // draw order among opaque things: stage 0, backdrop, cast
const SHADERS={
  // ---- a straight blade of light
  cut:{order:30,depth:false,geo:'strip',vs:`uniform vec3 uA,uB;uniform float uW;varying vec2 vP;${FACE}
void main(){float s=(position.x+.5)*1.16-.08;vec3 d=uB-uA;vec3 p=uA+d*s;vP=vec2(s,position.y*9.);gl_Position=projectionMatrix*viewMatrix*vec4(p+across(normalize(d),p)*vP.y*uW,1.);}`,
  fs:`uniform float uL,uW,uDraw,uPop;varying vec2 vP;
float needle(float x,float p){return pow(max(0.,1.-pow(abs(2.*x-1.),1.45)),p);}
void main(){
  float s=vP.x,v=vP.y,av=abs(v),sd=v<0.?0.:1.,head=max(uDraw,.002),x=clamp(s/head,0.,1.),R=uL/uW;
  float env=step(0.,s)*step(s,head)*needle(x,1.75);
  // a few long barbs that lean the way the blade flew and creep along it
  float z=s*uL-av*uW*1.7,c1=z*.55+uSeed+sd*3.7-uT*1.1,c2=z*1.5+uSeed*1.7+sd*9.1-uT*1.9;
  float barb=pow(fract(c1),4.)*(.35+.65*h11(floor(c1)))+.34*pow(fract(c2),5.)*h11(floor(c2)+40.);
  float w=env*(1.+mix(.50,.95,sd)*barb)*uPop,b=uOut,is=step(.004,w);
  float d,hw,keep=1.,ember=0.;
  if(b>0.){   // splits along the middle; the two halves drift apart, thin out and are eaten from the tail
    float e=1.-(1.-b)*(1.-b);
    hw=w*mix(.40,.07,e);d=abs(av-w*mix(.52,1.6,e));
    float n=vn(vec2(s*uL*1.3+uSeed,v*2.+uSeed))*.62+vn(vec2(s*uL*4.1,v*5.))*.38;
    float thr=b*1.40-.30-(1.-b)*.1+(.5-x)*.40*b;
    keep=edge(n-thr);ember=1.-edge(n-thr-.09);
  }else{hw=w;d=av;}
  float g=hw-d,far=max(0.,av-w);
  vec4 o=vec4(uColor*(exp(-far*1.5)*.60+exp(-far*.55)*.20)*smoothstep(4.4,1.6,av)*smoothstep(0.,.35,env)*(1.-b)*(1.-b),0.);
  float line=.11*min(1.,env*4.);
  // speed slivers beside the blade
#ifndef LOW
  for(int i=0;i<7;i++){float fi=float(i),r1=h11(fi*1.3+uSeed),r2=h11(fi*3.1+uSeed+2.);
    float off=(mod(fi,2.)<.5?-1.:1.)*(.95+r1*2.0)*(1.+b*.9),len=.24+.34*r2,mid=mix(.14,.88,h11(fi*7.7+uSeed))*head+uT*.05+b*.08;
    float q=clamp((s-mid)/len+.5,0.,1.),k=needle(q,1.4)*(.03+.06*r1)*(1.-b)*step(.5,uDraw),on=step(.006,k);
    float sg=k-abs(v-off);if(i<2)over(o,uInk,edge(sg)*on);else{over(o,uColor,edge(sg+.045*on)*on);over(o,i<5?uCore:vec3(1.),edge(sg)*on);}}
#endif
  if(b>0.&&b<.55)over(o,uInk,edge(w*(.44-b)-av)*is);   // for a moment the cut in the air itself is dark
  over(o,uInk,edge(g+line)*is*keep);
  over(o,uColor,edge(g)*is*keep);
  over(o,hot(.42),edge(g-hw*.34)*is*keep);
  over(o,uCore,edge(g-hw*.46)*is*keep);
  over(o,vec3(1.),edge(g-hw*.58)*is*keep);
  if(b>0.)over(o,uCore,edge(g)*is*keep*ember);
  // the point of the blade is a star while it flies
  float fl=1.-smoothstep(.80,1.,uDraw);
  if(fl>0.){float X=abs(s-head)*R,st=max(exp(-av*7.)*exp(-X*.42),exp(-X*5.)*exp(-av*.9))*smoothstep(4.4,2.,av);o.rgb+=mix(uColor,vec3(1.),smoothstep(.25,.6,st))*st*1.5*fl;}
  if(o.a+o.r+o.g+o.b<.004)discard;gl_FragColor=o;}`},

  // ---- the ribbon behind a moving blade (geometry built on the CPU)
  trail:{order:22,depth:true,geo:'own',vs:`attribute vec2 aUV;varying vec2 vP;void main(){vP=aUV;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fs:`uniform float uL;varying vec2 vP;${STROKE}
void main(){vec4 o=stroke(vP.x,vP.y,uOut,uL);if(o.a+o.r+o.g+o.b<.004)discard;gl_FragColor=o;}`},

  // ---- a crescent that sweeps open
  slash:{order:23,depth:true,geo:'arc',vs:`uniform float uR,uW,uArc;varying vec2 vP;
void main(){float s=position.x,v=position.y,a=(s-.5)*uArc,x=clamp(s,0.,1.);
  float w=uW*pow(max(0.,sin(3.14159*pow(x,1.25))),.75);vP=vec2(s,v);
  float r=uR-(1.-v)*w+(v>1.?0.:0.);gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(a)*r,cos(a)*r,0.,1.);}`,
  fs:`uniform float uDraw,uL;varying vec2 vP;${STROKE}
void main(){float s=1.-vP.x,u=(s-(1.-uDraw))/max(uDraw,.05);   // the head leads, the tail starts to go before it has arrived
  vec4 o=stroke(clamp(u*mix(.40,1.,uOut),0.,2.),vP.y,pow(uOut,1.9)*(.34+.75*u),uL);o*=step(0.,u);
  if(o.a+o.r+o.g+o.b<.004)discard;gl_FragColor=o;}`},

  // ---- fire: four shapes, one look
  pillar:{order:20,depth:true,geo:'pillar',vs:`uniform vec3 uAt;uniform float uR,uH;varying vec3 vP;${FACE}
void main(){if(position.z<.5){vP=vec3(position.x*4.4,(position.y+.5)*1.25-.06,0.);vec3 r=normalize(vec3(camRight().x,0.,camRight().z)+1e-5);
    gl_Position=projectionMatrix*viewMatrix*vec4(uAt+r*vP.x*uR+vec3(0.,vP.y*uH,0.),1.);}
  else{float a=position.x*6.2831853;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(uAt+vec3(sin(a)*position.y*uR*2.1,.14,cos(a)*position.y*uR*2.1),1.);}}`,
  fs:`uniform float uIn,uK,uR,uH;varying vec3 vP;${FLAME}
float column(float x,float y,float t,float wide,float sd){float k=uH/uR*.80;                    // tongues keep their size however tall the column is
  x+=sin(y*k*1.5-t*3.4+uSeed+sd)*.13*min(1.,y*2.);
  float w=mix(1.12+.2*wide,.82*wide,smoothstep(0.,.16,y))*(1.-uOut*.35)+(.24*smoothstep(.25,.7,y)-.42*smoothstep(.70,1.,y)+.09*sin(y*k*2.6-t*5.))*wide;
  float n=lick(vec2(x*1.75+uSeed+sd,y*k*.92),t*1.7,97.);
  return (1.-abs(x)/w)*.80+(n-.60)*(.62+.95*y)-pow(max(0.,y),3.2)*.95-uOut*(1.05+y*.5);}
void main(){float t=uT*uK;vec4 o=vec4(0.);
  if(vP.z<.5){float y=vP.y/max(uIn,.05);
#ifndef LOW
    float g=column(vP.x,y*.92,t*.8+3.,1.42,5.);smoulder(o,g);
#endif
    burn(o,column(vP.x,y,t,1.,0.),.35-y*.6,.05);}
  else{float r=vP.y,n=lick(vec2(vP.x*13.,r*2.6),t*1.2,13.);burn(o,(.86-r)*.95+(n-.62)*(.30+.65*r)-(1.-uIn)*.8-uOut*.95,.45,.05);}
  if(o.a+o.r+o.g+o.b<.004)discard;gl_FragColor=o;}`},
  ring:{order:20,depth:true,geo:'ring',vs:`uniform vec3 uAt;uniform float uR,uH;varying vec3 vP;
void main(){float a=position.x*6.2831853;vP=vec3(position.x,position.y*1.2,position.z);vec3 p;
  if(position.z<.5){float r=uR*(1.+.18*position.y);p=vec3(sin(a)*r,vP.y*uH-.04,cos(a)*r);}else{float r=uR+(position.y-.5)*1.1;vP.y=position.y;p=vec3(sin(a)*r,.14,cos(a)*r);}
  gl_Position=projectionMatrix*viewMatrix*vec4(uAt+p,1.);}`,
  fs:`uniform float uIn,uK,uPer;varying vec3 vP;${FLAME}
void main(){float t=uT*uK;vec4 o=vec4(0.);
  if(vP.z<.5){float y=vP.y/max(uIn,.05),n=lick(vec2(vP.x*uPer,y*1.7),t*1.4,uPer),b=floor(uPer*.42+.5),big=vp(vec2(vP.x*b,t*.9),b);
    float f=.66-y*(1.95-1.35*big)+(n-.62)*(.62+.6*y)-uOut*1.3;
#ifndef LOW
    float g=.86-y*(1.5-.9*big)+(lick(vec2(vP.x*uPer+3.3,y*1.4),t*1.1+5.,uPer)-.62)*(.7+.5*y)-uOut*1.3;smoulder(o,g);
#endif
    burn(o,f,.30-y*.5,.05);if(!gl_FrontFacing)o.rgb*=.82;}
  else{float r=abs(vP.y-.5)*2.,n=lick(vec2(vP.x*uPer,r*1.6),t*1.3,uPer);burn(o,.62-r*.95+(n-.62)*(.35+.5*r)-(1.-uIn)-uOut*1.3,.35,.05);}
  if(o.a+o.r+o.g+o.b<.004)discard;gl_FragColor=o;}`},
  // kicks as fire: each burning foot is a comet bent round the circle; the upright band keeps the wheel visible edge-on
  wheel:{order:20,depth:true,geo:'wheel',vs:`uniform float uR;varying vec3 vP;
void main(){float a=position.x*6.2831853;vP=position;
  vec3 p=position.z<.5?vec3(sin(a),cos(a),0.)*position.y*uR:vec3(vec2(sin(a),cos(a))*(1.0+.12*abs(position.y))*uR,position.y*uR*.36);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fs:`uniform float uIn,uK,uSpin,uHeads;varying vec3 vP;${FLAME}
void main(){float t=uT*uK,tail=fract((uSpin-vP.x)*uHeads),lap=tail>.90?tail-1.:tail;if(abs(tail-.90)<fwidth(vP.x)*uHeads*2.)discard;              // 0 at a burning foot, 1 at the next one
  float B=.40,len=TAU/uHeads/B*.97,x=lap*TAU/uHeads/B,y=vP.z<.5?(vP.y-1.-.10*max(0.,lap))/B:vP.y*1.75,q=max(0.,lap);
  vec4 o=vec4(0.);float cut=(1.-uIn)*1.1+uOut*1.25;
#ifndef LOW
  smoulder(o,bolt(x-.15,y*.80-(vP.z<.5?.25*q:0.),len,t*.8+4.,1.25)-cut);
#endif
  burn(o,bolt(x,y,len,t,1.)-cut,.40-q*.8,.05);
  if(vP.z<.5){float arc=.020*(1.-q*1.5)-abs(vP.y-1.-.05*q);over(o,vec3(1.),edge(arc)*step(0.,lap)*step(.003,.020*(1.-q*1.5))*step(cut,.45));}   // the path of the boot, drawn as one white line
  if(o.a+o.r+o.g+o.b<.004)discard;gl_FragColor=o;}`},
  comet:{order:20,depth:true,geo:'own',vs:`attribute vec3 aDir;attribute vec3 aUV;uniform float uR;varying vec3 vP;${FACE}
void main(){vP=aUV;vec3 p=position;
  if(aUV.z>.5)p+=(camRight()*aUV.x+camUp()*aUV.y)*uR*1.9;                       // the ball of fire seen end-on
  else p+=across(aDir,p)*aUV.y*uR*2.4;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fs:`uniform float uIn,uK,uLen,uFace;varying vec3 vP;${FLAME}
void main(){float t=uT*uK,cut=(1.-uIn)*.9+uOut*1.3;vec4 o=vec4(0.);
  if(vP.z>.5){float r=length(vP.xy)*1.9,a=atan(vP.x,vP.y)/TAU,n=lick(vec2(a*9.,r*2.),t*1.6,9.);burn(o,.95-r*.62+(n-.6)*.8-(1.-uFace)*1.6-cut,.3,.05);}
  else{float x=vP.x*(uLen+1.6)-1.6,y=vP.y*2.4;                                  // x: in radii behind the foot
#ifndef LOW
    smoulder(o,bolt(x-.10,y*.92,uLen,t*.8+4.,1.30)-cut);
#endif
    burn(o,bolt(x,y,uLen*.94,t,1.)-cut,.42-clamp(x/uLen,0.,1.)*.8,.05);
    // the air it pushes ahead: a thin bright bow just off the front, broken by the flicker
    float an=abs(atan(y,-x-.1)),bow=.050*(1.-an/1.25)-abs(length(vec2((x+.05)*1.0,y*.93))-1.22);
    over(o,uCore,edge(bow)*step(an,1.2)*step(cut,.3)*edge(vn(vec2(y*2.2+uSeed,t*7.))-.30));
  }
  if(o.a+o.r+o.g+o.b<.004)discard;gl_FragColor=o;}`},

  // ---- shock: torn ring, crown of spikes, thin dome (vP.z says which)
  shock:{order:12,depth:true,geo:'shock',vs:`uniform float uR,uG,uWall,uDome;varying vec3 vP;varying vec3 vN,vV;
void main(){vP=position;float a=position.x*6.2831853;vec3 p;vN=vec3(0.,1.,0.);
  if(position.z<.5)p=vec3(sin(a),0.,cos(a))*position.y*1.3*uR;
  else if(position.z<1.5)p=vec3(sin(a)*(uG+position.y*.20)*uR,position.y*uWall,cos(a)*(uG+position.y*.20)*uR);
  else{float e=position.y*1.5708;vN=vec3(sin(a)*cos(e),sin(e),cos(a)*cos(e));p=vN*uR*uG*.92*uDome;}
  vec4 w=modelMatrix*vec4(p,1.);vN=mat3(modelMatrix)*vN;vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fs:`uniform float uG,uK,uWall,uDome,uThick;varying vec3 vP;varying vec3 vN,vV;
void main(){float a=vP.x,k=uK;vec4 o=vec4(0.);
  if(vP.z<.5){float r=vP.y*1.3,th=(.40*pow(1.-k,1.1)+.012)*uThick;
    float tear=vp(vec2(a*26.,uSeed),26.)*.55+vp(vec2(a*71.,uSeed+3.),71.)*.45;
    float d=uG+(tear-.5)*.16*(1.-k*.4)-r;                                          // >0 behind the front
    float ray=vp(vec2(a*120.,floor(uSeed)),120.)*.6+vp(vec2(a*47.,2.),47.)*.4;
    float back=th*(.35+1.25*ray)-d;                                             // rays of light trail inwards
    float gone=vp(vec2(a*34.,r*7.-uT*1.5),34.)-(k*1.25-.32);
    float m=edge(gone);
    o=vec4(uColor*smoothstep(-.12,0.,d)*smoothstep(0.,.02,back+.1)*.45*pow(max(0.,1.-k*1.5),1.5),0.);
    over(o,uInk,edge(min(d+.022,back+.02))*m);
    over(o,uColor,edge(min(d,back))*m);
    over(o,hot(.5),edge(min(d-.012,back-th*.30))*m);over(o,uCore,edge(min(d-.018,back-th*.62))*m);
    over(o,vec3(1.),edge(min(d-.022,th*.42*ray+.01-d))*m);
    float halo=.010*(1.-k)-abs(r-min(1.28,uG*1.17+.03));over(o,uCore,edge(halo)*edge(vp(vec2(a*18.,9.),18.)-.38-k*.4));    // a thin second ring runs ahead
  }else if(vP.z<1.5){if(uWall<.01)discard;
    float per=34.,c=a*per,i=floor(c),fx=fract(c)-.5,h=h11(mod(i,per)+uSeed)*.65+.35;
    float c2=a*per*1.0+.5,i2=floor(c2),fx2=fract(c2)-.5,h2=h11(mod(i2,per)+uSeed+50.)*.7+.2;
    float y=vP.y,lean=y*.22;
    float f=max(.56*(1.-y/h)-abs(fx+lean),.56*(1.-y/h2)-abs(fx2-lean*.5))*.9;
    f-=(vp(vec2(a*per*2.,y*3.-uT*3.),per*2.))*.18*k+max(0.,k*1.35-.55);
    over(o,uInk,edge(f));over(o,uColor,edge(f-.06));over(o,mix(uColor,uCore,.6),edge(f-.17));over(o,vec3(1.),edge(f-.30));
    if(!gl_FrontFacing)o.rgb*=.86;
  }else{if(uDome<.01)discard;
    float fr=1.-abs(dot(normalize(vN),normalize(vV))),e=vP.y;
    float n=vp(vec2(a*20.,e*5.+uT*2.),20.)*.6+vp(vec2(a*9.,e*2.4-uT),9.)*.4,m=edge(n-(k*1.5-.35)-e*.10*k);
    o=vec4(uColor*(.10+.34*smoothstep(.45,.95,fr))*(1.-k),0.)*m;
    over(o,uColor,edge(fr-.80+.10*(n-.5))*.85*m);over(o,vec3(1.),edge(fr-.90+.05*(n-.5))*m);
  }
  if(o.a+o.r+o.g+o.b<.004)discard;gl_FragColor=o;}`},

  // ---- comic impact star
  burst:{order:32,depth:false,geo:'quad',vs:BILLBOARD,
  fs:`uniform float uN,uLong,uThin,uSpin;varying vec2 vP;
float star(vec2 p,float n,float seed,float len,float thin){
  float a=atan(p.y,p.x)/TAU*n,best=-9.;
  for(int i=-1;i<=1;i++){float c=floor(a)+float(i),m=mod(c,n),r1=h11(m+seed),r2=h11(m*1.7+seed+9.);
    float an=(c+.5+(r1-.5)*.62)/n*TAU,L=len*(mod(m,2.)<.5?mix(.74,1.,r2):mix(.36,.60,r2));
    vec2 d=vec2(cos(an),sin(an));float al=dot(p,d),pe=abs(d.x*p.y-d.y*p.x);
    best=max(best,thin*(.75+.5*r1)*(1.-al/L)-pe);}
  return best;}
void main(){
  float c=cos(uSpin),s=sin(uSpin);vec2 p=mat2(c,s,-s,c)*vP*1.12;float r=length(p);
  float f=star(p,uN,uSeed,uLong,uThin),th=uThin;
  vec4 o=vec4(uColor*exp(-r*3.4)*.7*(1.-uOut),0.);
  // splinters that fly off as the star collapses
#ifndef LOW
  float g=star(p,uN+5.,uSeed+30.,uLong*1.12,uThin*.30),hole=smoothstep(0.,.02,r-uLong*(.42+uOut*.45));
  float gi=.012*smoothstep(0.,.05,th);over(o,uInk,edge(g+gi)*hole*step(.012,th));over(o,uCore,edge(g)*hole*step(.012,th));
#endif
  over(o,uInk,edge(f+.028*smoothstep(0.,.12,th)));
  over(o,uColor,edge(f));
  over(o,hot(.45),edge(f-th*.20));
  over(o,uCore,edge(f-th*.34));
  over(o,vec3(1.),edge(f-th*.50));
  if(o.a+o.r+o.g+o.b<.004)discard;gl_FragColor=o;}`},

  // ---- the ground splits (geometry built on the CPU)
  cracks:{order:3,depth:true,offset:true,geo:'own',vs:`attribute vec3 aUV;varying vec3 vP;void main(){vP=aUV;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fs:`uniform float uG,uHeat;varying vec3 vP;
void main(){float v=abs(vP.x),d=vP.y,w=vP.z;   // v: 1 at the lip of the crack; w: how wide it is here, 0..1
  float n=vn(vec2(d*31.+uSeed,vP.x*1.4));
  float open=edge(uG-d+(n-.5)*.05),lip=1.-uOut*1.1-v+(n-.5)*.30;
  if(d>uG+.05)discard;
  float hot=uHeat*(1.15-d*.55);
  vec4 o=vec4(uColor*exp(-max(0.,v-.6)*1.5)*hot*.42*smoothstep(2.6,1.2,v)*(1.-uOut),0.);
  over(o,uInk,edge(lip)*open);
  over(o,mix(uInk,uColor,smoothstep(.05,.5,hot)),edge(lip-.40)*open);
  over(o,mix(uInk,mix(uColor,uCore,.55),smoothstep(.25,.7,hot)),edge(lip-.60)*open*step(.2,w));
  over(o,vec3(1.),edge(lip-.80)*open*step(.5,hot)*step(.32,w));
  if(o.a+o.r+o.g+o.b<.004)discard;gl_FragColor=o;}`},

  // ---- chunks of floor: body and ink hull in one mesh, one draw call for all of them
  rocks:{order:FRONT,solid:true,geo:'own',vs:`attribute vec3 iPos,iScale;attribute vec4 iRot;attribute float iTone,aHull;varying vec3 vN;varying float vH,vT;
vec3 turn(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vH=aHull;vT=iTone;float m=max(iScale.x,max(iScale.y,iScale.z));
  vec3 p=position*iScale+(aHull>.5?normalize(position/iScale)*(.018+.045*min(m,1.))*step(.001,m):vec3(0.));
  vN=turn(iRot,normalize(normal/max(iScale,vec3(1e-3))));gl_Position=projectionMatrix*viewMatrix*vec4(turn(iRot,p)+iPos,1.);}`,
  fs:`uniform float uDim;varying vec3 vN;varying float vH,vT;
void main(){float l=dot(normalize(vN),normalize(vec3(-.42,.80,.45)));
  vec3 c=l>.62?uCore:l>.02?uColor:mix(uInk,uColor,.42);gl_FragColor=vec4((vH>.5?uInk:c*vT)*uDim,1.);}`},

  sparks:{order:29,depth:true,geo:'own',vs:`attribute vec3 iVel;attribute vec2 iRnd;uniform vec3 uAt;uniform float uT,uLife,uGrav,uSize;varying vec2 vP;varying float vL;
void main(){float life=uLife*(.45+.55*iRnd.x),t=min(uT,life),k=3.2,e=exp(-k*t);
  vec3 p=uAt+iVel*(1.-e)/k-vec3(0.,uGrav*t*t*.5,0.),v=iVel*e-vec3(0.,uGrav*t,0.);
  vL=1.-t/life;vec4 q=viewMatrix*vec4(p,1.);vec2 d=(viewMatrix*vec4(v,0.)).xy;float sp=length(d);d=sp>.01?d/sp:vec2(1.,0.);
  vP=position.xy*2.;float w=uSize*(.5+iRnd.y)*vL,l=w*1.6+sp*.055*(.6+iRnd.y);
  q.xy+=d*vP.x*l+vec2(-d.y,d.x)*vP.y*w;gl_Position=projectionMatrix*q;}`,
  fs:`varying vec2 vP;varying float vL;
void main(){if(vL<=0.)discard;float f=(1.-abs(vP.x))*(vP.x>0.?1.:1.)-abs(vP.y);   // a sliver: pointed at both ends
  vec4 o=vec4(uColor*.35*smoothstep(-.6,.2,f),0.);over(o,mix(uInk,uColor,.75),edge(f));over(o,uColor,edge(f-.12));over(o,uCore,edge(f-.30));over(o,vec3(1.),edge(f-.52));
  if(o.a+o.r+o.g+o.b<.004)discard;gl_FragColor=o;}`},

  glow:{order:31,depth:false,geo:'quad',vs:BILLBOARD,
  fs:`uniform float uPow;varying vec2 vP;
void main(){float r=length(vP),k=(1.-uOut);vec2 a=abs(vP);
  float ray=max(max(0.,1.-a.x)*max(0.,1.-a.y*mix(26.,60.,a.x)),max(0.,1.-a.y*1.35)*max(0.,1.-a.x*mix(34.,60.,a.y)));
  float s=k*k,fall=max(0.,1.-r);vec4 o=vec4(uColor*pow(fall,2.6)*uPow*k,0.);
  over(o,uColor,pow(fall,3.)*.55*k);o.rgb+=hot(.5)*pow(fall,6.)*.8*k;                    // tint first, or it would vanish on snow
  over(o,vec3(1.),edge(.12*s-r));o.rgb+=uCore*smoothstep(0.,.5,ray)*k*uPow;
  if(o.a+o.r+o.g+o.b<.004)discard;gl_FragColor=o;}`},

  // ---- motion blur of a spinning disc
  spin:{order:21,depth:true,geo:'quad',vs:`uniform float uR;varying vec2 vP;void main(){vP=position.xy*2.6;gl_Position=projectionMatrix*modelViewMatrix*vec4(vP*uR,0.,1.);}`,
  fs:`uniform float uSpin;varying vec2 vP;
void main(){float r=length(vP),a=atan(vP.y,vP.x)/TAU-uSpin;vec4 o=vec4(uColor*.5*smoothstep(1.3,1.,r)*smoothstep(.72,1.,r),0.);
  for(int i=0;i<4;i++){float fi=float(i),R=1.12-fi*.17,n=2.+mod(fi,2.),tail=fract(-(a*(1.+.0*fi)+h11(fi+uSeed))*n),w=(.075-.012*fi)*pow(1.-tail,.8)*smoothstep(0.,.03,tail);
    float f=w-abs(r-R);f=min(f,.86-uOut*.9-tail+(vn(vec2(tail*7.,r*30.))-.5)*.35);
    over(o,uInk,edge(f+.018)*step(.004,w));over(o,i==1?uCore:uColor,edge(f)*step(.004,w));over(o,vec3(1.),edge(f-w*.5)*step(.012,w));}
  if(o.a+o.r+o.g+o.b<.004)discard;gl_FragColor=o;}`},

  // ================================================================ whole picture
  lines:{order:60,depth:false,geo:'quad',vs:SCREEN,
  fs:`uniform vec2 uC;uniform float uPow,uKind,uAng,uStep;varying vec2 vP;varying float vA;
void main(){vec2 p=(vP-uC)*vec2(vA,1.);vec4 o=vec4(0.);float far=length(vec2(vA,1.)),pw=uPow*(1.-uOut);
  if(uKind<.5){float r=length(p)/far,a=atan(p.y,p.x)/TAU;
    for(int i=0;i<3;i++){float fi=float(i),n=i==0?46.:i==1?83.:120.,c=a*n+h11(fi+uStep)*n,k=mod(floor(c),n),q=fract(c)-.5;
      float r0=h11(k+fi*31.+uStep*7.),on=step(1.-pw*.62,h11(k*1.3+fi*17.+uStep*3.)),ri=mix(.98,.34,pw)+r0*.34;
      float hw=(i==0?.34:.30)*clamp((r-ri)/(1.02-ri),0.,1.);float f=(hw-abs(q))/n*r*TAU*3.;   // needles that point at the centre, measured in picture units
      over(o,i==1?uInk:i==0?uColor:uCore,edge(f)*on*step(ri,r));}
  }else{float c=cos(uAng),s=sin(uAng);vec2 q=mat2(c,-s,s,c)*vP*vec2(vA,1.);
    for(int i=0;i<3;i++){float fi=float(i),n=i==0?17.:i==1?29.:41.,row=floor(q.y*n+fi*.37),y=fract(q.y*n+fi*.37)-.5;
      float sp=6.+7.*h11(row+fi*9.),L=1.6+2.4*h11(row*1.9+fi),x=(q.x+uT*sp+h11(row*3.3+fi)*40.)/L,id=floor(x),fx=fract(x);
      float mid=smoothstep(.40,.95,abs(q.y));mid*=mid;float on=step(1.-pw*.68*mid,h21(vec2(row,id)+fi*13.));
      float hw=.36*pow(4.*fx*(1.-fx),.8);over(o,i==1?uInk:i==0?uColor:uCore,edge((hw-abs(y))/n)*on);}
  }
  if(o.a<.004)discard;gl_FragColor=o;}`},

  vignette:{order:61,depth:false,geo:'quad',vs:SCREEN,
  fs:`uniform float uPow,uIn;varying vec2 vP;varying float vA;
void main(){vec2 q=abs(vP);float r=length(vP*vec2(mix(1.,vA,.18),1.)*.78),a=atan(vP.y,vP.x)/TAU;
  float brush=vp(vec2(a*60.,2.),60.)*.10+vp(vec2(a*23.,5.),23.)*.08;
  float k=smoothstep(.52,1.12,r+brush*.6)*.82+.18*edge(r+brush-1.02);float al=k*uPow*uIn*(1.-uOut);
  gl_FragColor=vec4(uColor*al,al);}`},

  flash:{order:70,depth:false,geo:'quad',vs:SCREEN,fs:`uniform float uPow;varying vec2 vP;void main(){float a=uPow*(1.-uOut)*(1.-uOut);gl_FragColor=vec4(uColor*a,a);}`},
  invert:{order:72,depth:false,geo:'quad',negative:true,vs:SCREEN,fs:`varying vec2 vP;void main(){gl_FragColor=vec4(1.);}`},

  // ---- one drawn frame: the picture itself, redrawn in ink, paper and one colour
  manga:{order:73,depth:false,geo:'quad',vs:SCREEN,
  fs:`uniform sampler2D uMap;uniform vec2 uPx,uC;uniform float uCut;varying vec2 vP;varying float vA;
float lum(vec2 u){return dot(texture2D(uMap,u).rgb,vec3(.30,.55,.15));}
void main(){vec2 u=vP*.5+.5,p=(vP-uC)*vec2(vA,1.);float r=length(p),a=atan(p.y,p.x)/TAU;
  vec3 c=texture2D(uMap,u).rgb;float l=lum(u);vec2 e=uPx*max(1.4,1./(uPx.y*460.));
  float gx=lum(u+vec2(e.x,0.))-lum(u-vec2(e.x,0.)),gy=lum(u+vec2(0.,e.y))-lum(u-vec2(0.,e.y)),line=length(vec2(gx,gy));
  float ray=vp(vec2(a*90.,uSeed),90.)*.6+vp(vec2(a*210.,uSeed+4.),210.)*.4,burst=(ray-.5)*smoothstep(.35,1.4,r)*2.2-.30*smoothstep(.55,1.9,r);
  float t=l-uCut+burst;
  vec3 o=mix(uInk,uCore,edge(t));
  float sat=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
  o=mix(o,uColor,edge(sat-.52)*step(uInk.r+.02,l)*edge(.20-abs(t)));
  o=mix(o,uInk,smoothstep(.20,.30,line)*step(0.,t)*step(r,1.5));
  gl_FragColor=vec4(o,1.);}`},

  // ---- the scenery is replaced: drawn after the opaque stage and before the marked cast. It writes depth .5; while one is up, the cast and the
  // effects are squeezed into the near half of the depth range (see nearHalf), so they pass and whatever the stage still draws later (glass, water, clouds) fails.
  backdrop:{order:BACK,backdrop:true,geo:'quad',vs:`varying vec2 vP;varying float vA;void main(){vP=position.xy*2.;vA=projectionMatrix[1][1]/projectionMatrix[0][0];gl_Position=vec4(vP,0.,1.);}`,
  fs:`uniform vec3 uC0,uC1,uC2,uC3;uniform vec2 uC;uniform float uKind,uAng,uIn,uPow,uSpeed;varying vec2 vP;varying float vA;
float dots(vec2 p,float n,float k){p=mat2(.7071,.7071,-.7071,.7071)*p*n;vec2 f=fract(p)-.5;return edge(k*.72-length(f));}   // printed halftone; k 0..1 = how much ink
vec3 rays(vec2 p){float r=length(p),a=atan(p.y,p.x)/TAU+uT*.012*uSpeed;
  float w=vp(vec2(a*22.,uSeed),22.)*.62+vp(vec2(a*57.,uSeed+5.),57.)*.38,b=w+(vp(vec2(a*130.,1.),130.)-.5)*.16;
  float hub=.34+.10*vp(vec2(a*40.,uT*2.*uSpeed),40.)+.05*sin(uT*5.*uSpeed);
  vec3 c=mix(uC0,uC1,edge(b-.42));c=mix(c,uC2,edge(b-.60));
  float dark=smoothstep(.55,1.75,r);c=mix(c,uC0*.35,dots(p,26.,dark*(1.15-b))*step(b,.62));
  c=mix(c,uC2,edge(hub*1.75-r+(b-.5)*1.5));c=mix(c,uC3,edge(hub-r+(b-.5)*.9));
  float k=a*150.,id=mod(floor(k),150.),q=fract(k)-.5,r0=.7+h11(id+uSeed)*1.1,hw=.36*clamp((r-r0)/1.2,0.,1.);
  c=mix(c,h11(id*2.1)>.5?uC3:uC0*.18,edge((hw-abs(q))*r*.04)*step(r0+.03,r)*step(.55,h11(id*3.7+uSeed)));
  return c;}
vec3 rush(vec2 p){float c=cos(uAng),s=sin(uAng);vec2 q=mat2(c,-s,s,c)*p;float t=uT*uSpeed;
  float y=q.y+sin(q.x*.6+t*1.3)*.03;
  float a=vn(vec2(q.x*.42+t*5.,y*3.1+uSeed)),b=vn(vec2(q.x*.7+t*9.,y*9.+uSeed)),d=vn(vec2(q.x*.9+t*13.,y*27.+uSeed));
  float mid=1.-smoothstep(.0,1.05,abs(q.y+(a-.5)*.4)),k=a*.34+b*.32+d*.24+mid*.30;
  vec3 o=mix(uC0*.42,uC0,edge(k-.38));o=mix(o,uC1,edge(k-.54));o=mix(o,uC2,edge(k-.70));o=mix(o,uC3,edge(k-.86));
  for(int i=0;i<2;i++){float fi=float(i),n=i==0?15.:23.,row=floor(y*n+fi*.5),v=fract(y*n+fi*.5)-.5,L=1.5+3.*h11(row+fi*7.),x=(q.x+t*(8.+7.*h11(row*2.3+fi))+h11(row*5.1)*30.)/L,fx=fract(x);
    float hw=.34*pow(max(0.,4.*fx*(1.-fx)),.9);o=mix(o,i==0?uC0*.12:uC3,edge((hw-abs(v))/n)*step(.52,h21(vec2(row,floor(x))+fi*3.)));}
  return o;}
vec3 brush(vec2 p){float c=cos(uAng),s=sin(uAng);vec2 q=mat2(c,-s,s,c)*p;
  vec3 o=uC0*(.86+.28*edge(vn(p*2.1+uSeed)*.6+vn(p*5.3)*.4-.56));                 // wet and dry black
  float reach=mix(-2.6,2.9,smoothstep(0.,1.,uIn*1.0))+uT*.05*uSpeed;
  for(int i=0;i<2;i++){float fi=float(i),sg=i==0?1.:-1.;
    float y=q.y*(i==0?1.:1.25)+(i==0?.06:.62)*sg+sin(q.x*1.15*sg+uSeed+fi*2.)*.11,x=q.x*sg;
    float hair=vn(vec2(x*.8+uSeed,y*46.+fi*9.))*.55+vn(vec2(x*.35,y*110.))*.45,body=.40-.07*x*sg*sg-fi*.24;
    float end=reach-x-.55*hair-fi*.2,dry=smoothstep(-.4,2.1,x)*.62+.10+smoothstep(.55,1.,abs(y)/max(body,.02))*.5;
    float f=min(min(body-abs(y)+(hair-.5)*.13,end),(hair-dry)*1.2+.13);
    o=mix(o,i==0?uC1:uC2,edge(f));if(i==0)o=mix(o,uC3,edge(min(f-.05,.10-abs(y+.10+.05*sin(x*2.))+(hair-.62)*.42)));}
  // spatter: thin flecks thrown along the stroke, thick near it and gone further out; a fleck never reaches the border of its cell
  for(int i=0;i<2;i++){float n=i==0?5.:9.;vec2 g=q*vec2(n*.55,n)+uSeed+float(i)*3.7,id=floor(g),h=h22(id),f=fract(g)-.5-(h-.5)*vec2(.36,.5);float z=h21(id+5.),near=smoothstep(1.25,.42,abs(q.y+.05));
    float sz=(z-.62)*.62*near;f.y+=f.x*(h.y-.5)*.5;o=mix(o,h.x>.4?uC1:uC2,edge((sz-length(f*vec2(1.+.6*h.y,1.+abs(f.x)*2.5)))/n)*step(.03,sz)*step((id.x-uSeed)/(n*.55),reach));}
  return o;}
// One drawn cumulus: a row of round heads on a nearly flat base. x: distance to the outline (>0 inside), y: how far into the sunlit side.
vec2 cumulus(vec2 q,float id){float a=-9.,b=-9.;
  for(int i=0;i<6;i++){float fi=float(i),r1=h11(id+fi*3.7),r2=h11(id*1.3+fi*5.1),r=.085+.085*r1+(i==2||i==3?.055:0.);
    vec2 c=vec2((fi-2.5)*.115+(r2-.5)*.05,.02+.07*r2+(i==2||i==3?.05:-.02));a=max(a,r-length(q-c));b=max(b,r*.86-length(q-c-vec2(-.030,.040)));}
  float base=q.y+.075+.018*sin(q.x*23.+id);return vec2(min(a,base*.8),min(b,base*.8-.035));}
vec3 heaven(vec2 p){float t=uT*uSpeed,y=p.y*.5+.5;
  float g=y+(vn(vec2(p.x*1.3,uSeed))-.5)*.10;vec3 o=mix(uC1,mix(uC0,uC1,.5),edge(g-.30));o=mix(o,uC0,edge(g-.60));o=mix(o,uC0*.80,edge(g-.90));
  for(int i=0;i<4;i++){float fi=float(i),z=i==0?2.3:i==1?1.5:i==2?.95:.55,v=.30+.42*fi*fi*.6;
    vec2 q=vec2(p.x*z*.72+fi*7.3,p.y*z*mix(1.,.80,min(1.,uSpeed*.3))+t*v*z);q.x+=.5*mod(floor(q.y),2.);vec2 id=floor(q),h=h22(id+fi*17.+floor(uSeed));
    if(h.x<(i==3?.62:.30))continue;vec2 f=(fract(q)-.5)*vec2(1.38,1.)-vec2((h.x-.65)*.5,(h.y-.5)*.36);vec2 c=cumulus(f*mix(1.,1.3,h.y),h.x*90.+fi);
    vec3 air=mix(uC2,uC1,.34-.10*fi);float aa=fwidth(p.x)*z*1.4;                              // the far ones take on the colour of the sky
    #define SOFT(D) clamp((D)/aa+.5,0.,1.)
    o=mix(o,mix(uC0,uC1,.30)*.86,SOFT(c.x+.014));o=mix(o,mix(uC1,uC2,.30),SOFT(c.x));o=mix(o,air,SOFT(min(c.x-.004,c.y)));}
  float k=p.x*19.,id=floor(k),x=fract(k)-.5,L=1.6+h11(id)*2.,yy=(p.y+t*(4.+5.*h11(id*1.7))+h11(id*3.1)*20.)/L,fy=fract(yy);
  o=mix(o,uC3,edge((.26*pow(max(0.,4.*fy*(1.-fy)),.9)-abs(x))/19.)*step(1.-.26*min(1.,uSpeed*.5),h21(vec2(id,floor(yy)))));
  return o;}
void main(){vec2 p=vP*vec2(vA,1.),q=(p-uC*vec2(vA,1.))/min(1.,vA*1.2);
  // it tears open and tears shut; no cross-fade
  float far=length(vec2(vA,1.))*1.25,r=length(q),an=atan(q.y,q.x)/TAU,ragged=vp(vec2(an*31.,uSeed),31.)*.5+vp(vec2(an*83.,3.),83.)*.3;
  float open=uIn*far*1.35-r-ragged*.55*far*(1.-uIn),shut=1.;
  if(uOut>0.){float c=cos(uAng),s=sin(uAng);vec2 w=mat2(c,-s,s,c)*p;float n=vn(vec2(w.x*.8+uSeed,w.y*17.))*.6+vn(vec2(w.x*2.,w.y*41.))*.4;shut=n*.8+.1-uOut*1.05+(w.x/far)*.18*(1.-uOut);}
  float a=edge(open)*edge(shut);if(a<.01)discard;
  vec3 o=uKind<.5?rays(q):uKind<1.5?rush(p):uKind<2.5?brush(q):heaven(p);
  a*=uPow;gl_FragColor=vec4(o*a,a);}`},

  // ---- calligraphy: the texture holds distances, so weight, rough edges, outlines and dissolving are all made here
  glyph:{order:66,depth:false,geo:'own',vs:`attribute vec4 aChar;uniform vec3 uAt;uniform vec2 uXY;uniform float uSize,uWorld,uTilt,uCount,uCol,uStampT;varying vec2 vP;varying vec3 vC;
${FACE}
void main(){vC=aChar.xyz;float i=aChar.x,n=uCount,asp=projectionMatrix[1][1]/projectionMatrix[0][0];
  float col=uCol>1.5?(asp<.8&&n>2.5?1.:0.):uCol,pitch=.90;
  float t=clamp((uStampT-i*.075)/.17,0.,1.),z;                                    // each character lands on its own beat
  if(uStampT<0.)z=1.;else z=t<.45?mix(2.1,.90,(t/.45)*(t/.45)):t<.72?mix(.88,1.06,(t-.45)/.27):mix(1.06,1.,(t-.72)/.28);
  if(uStampT>=0.&&uStampT<i*.075)z=0.;
  vP=position.xy*1.5;                                                             // cell coordinates with room for spatter
  float big=mix(1.,1.16,step(.5,aChar.y))*(1.+.0*i),jig=(aChar.z-.5)*.16;
  vec2 q=vP*z*big;float a=jig*.8;q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
  float o=(i-(n-1.)*.5)*pitch;q+=col>.5?vec2((aChar.z-.5)*.16,-o):vec2(o,(aChar.z-.5)*.24);
  float ca=cos(uTilt),sa=sin(uTilt);q=mat2(ca,sa,-sa,ca)*q;
  if(uWorld>.5){vec3 w=uAt+normalize(cameraPosition-uAt)*.4;gl_Position=projectionMatrix*viewMatrix*vec4(w+(camRight()*q.x+camUp()*q.y)*uSize,1.);}
  else{float h=uSize*2.*min(1.,asp*1.05),wide=col>.5?1.35:(n-1.)*pitch+1.35,tall=col>.5?(n-1.)*pitch+1.3:1.3;h=min(h,min(2.*asp/wide,2./tall));
    vec2 c=uXY*vec2(asp,1.),room=max(vec2(0.),vec2(asp,1.)-vec2(wide,tall)*h*.5);c=clamp(c,-room,room);
    gl_Position=vec4((c.x+q.x*h)/asp,c.y+q.y*h,0.,1.);}
}`,
  fs:`uniform sampler2D uMap;uniform float uCount,uRange,uDry;varying vec2 vP;varying vec3 vC;
float dist(vec2 p){vec2 c=clamp(p,-.62,.62);vec2 u=vec2((vC.x+c.x/1.25+.5)/uCount,c.y/1.25+.5);return (texture2D(uMap,u).r-.5)*2.*uRange-length(p-c);}
void main(){vec2 p=vP,s=p+vC.x*3.7+uSeed;
  vec2 b=mat2(.90,.44,-.44,.90)*s;float hair=vn(vec2(b.x*2.4,b.y*40.))*.6+vn(vec2(b.x*5.,b.y*93.))*.4;   // bristles, all drawn the same way
  p+=(vec2(vn(s*6.),vn(s*6.+31.))-.5)*.030;                                             // the hand is not a font
  float d=dist(p)+(vn(s*3.1)-.5)*.026+(hair-.5)*.036+(vn(s*47.)-.5)*.008;          // pressure, frayed edge, paper grain
  float dryness=smoothstep(.44,.72,vn(s*2.3+5.)),bite=(hair-.62+(1.-dryness)*.55)*.30;   // the bristles run dry and let the ground through
  float eat=1.;if(uOut>0.)eat=vn(b*vec2(3.,13.))*.6+hair*.4-(uOut*1.25-.15);
  vec4 o=vec4(0.);float k=edge(eat*.2);
#ifndef LOW
  {   // ink thrown off the brush: a few long flecks that point away from the character
    vec2 g=vP*8.+vec2(vC.x*3.,0.),i=floor(g),h=h22(i+uSeed),c=(i+.5+(h-.5)*.5-vec2(vC.x*3.,0.))/8.;float z=h21(i+3.+uSeed),aa=fwidth(vP.y)*1.3;
    vec2 q=vP-c,dir=normalize(c+1e-4);q=vec2(dot(q,dir),dot(q,vec2(-dir.y,dir.x)));
    float z2=.026*z*z*smoothstep(-.30,-.12,dist(c))*step(.52,z),fleck=z2-length(q*vec2(.30+.5*h.x*h.x,1.+(vn(p*60.)-.5)*.7));
    over(o,h.y>.72?uInk:uColor,clamp(fleck/aa+.5,0.,1.)*k*step(.004,z2));
  }
#endif
  over(o,uInk,edge(d+.050)*k);
  over(o,uCore,edge(d+.021)*k);
  over(o,uColor*mix(.66,1.,edge(p.y+.08+(hair-.5)*.6)),edge(min(d,mix(9.,bite+.02,uDry)))*k);
  if(o.a<.01)discard;gl_FragColor=o;}`},

  // ---- the stretching arm: a tube bent in the vertex shader, its ink hull in the same mesh
  arm:{order:FRONT,solid:true,geo:'tube',vs:`attribute float aHull;uniform vec3 uA,uB,uM;uniform float uR0,uR1,uRoll;varying vec3 vN;varying vec3 vP;varying float vH;
void main(){float s=position.y,a=position.x*6.2831853+uRoll*0.;vH=aHull;
  vec3 p=mix(mix(uA,uM,s),mix(uM,uB,s),s),T=normalize(mix(uM-uA,uB-uM,s)+1e-5);
  vec3 X=normalize(cross(T,abs(T.y)<.95?vec3(0.,1.,0.):vec3(1.,0.,0.))),Y=cross(X,T);
  float L=length(uB-uA),thin=1.-.34*smoothstep(3.,9.,L)*sin(3.14159*s),r=mix(uR0,uR1,smoothstep(0.,1.,s))*thin;   // it pulls thin in the middle, like dough
  vP=vec3(position.x,s*L,s);vec3 n=X*cos(a)+Y*sin(a);r*=1.+.045*sin(s*L*9.+uRoll);
  float cap=position.z*1.5708;p-=T*sin(cap)*r;n=normalize(n*cos(cap)-T*sin(cap)+1e-5);vN=n;   // the shoulder end is closed by a half ball
  gl_Position=projectionMatrix*viewMatrix*vec4(p+n*aHull*.045+(X*cos(a)+Y*sin(a))*r*cos(cap),1.);}`,
  fs:`uniform float uDim,uRoll,uL;uniform vec3 uWrap;varying vec3 vN;varying vec3 vP;varying float vH;
void main(){if(vH>.5){gl_FragColor=vec4(uInk*uDim,1.);return;}
  float l=dot(normalize(vN),normalize(vec3(-.42,.80,.45)))*.5+.5;
  float turn=vP.y*2.1-vP.x*2.+uRoll*.32,q=fract(turn),id=floor(turn);   // a bandage wound round and round, bare skin between the turns near the shoulder
  float bare=smoothstep(.30,.0,vP.z)*.55+.13,wrap=edge(q-bare),lip=edge(q-bare-.05)*edge(.965-q);
  vec3 c=mix(uColor,uWrap*(.92+.10*step(.5,fract(id*.5))),wrap);
  float k=edge(l-.40),h=edge(l-.80);c*=mix(vec3(.62,.50,.66),vec3(1.),k);c=mix(c,min(vec3(1.),c*1.22+.05),h);
  c=mix(uInk,c,max(lip,1.-wrap)*.75+.25);if(wrap>.5&&lip<.5)c=uInk;
  gl_FragColor=vec4(c*uDim,1.);}`},
  fist:{order:FRONT,solid:true,geo:'fist',vs:`attribute float aHull;attribute vec3 color;varying vec3 vN,vC;varying float vH;
void main(){vH=aHull;vC=color;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);w.xyz+=vN*aHull*.048;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fs:`uniform float uDim;uniform vec3 uWrap;varying vec3 vN,vC;varying float vH;
void main(){if(vH>.5){gl_FragColor=vec4(uInk*uDim,1.);return;}float l=dot(normalize(vN),normalize(vec3(-.42,.80,.45)))*.5+.5;
  vec3 c=vC.r>.5?uColor:uWrap;c*=vC.g;c*=mix(vec3(.62,.50,.66),vec3(1.),edge(l-.40));c=mix(c,min(vec3(1.),c*1.22+.05),edge(l-.82));gl_FragColor=vec4(c*uDim,1.);}`}
};

// ---------------------------------------------------------------- geometry
function grid(nx,ny,at,flip=false){   // a sheet of nx * ny cells; at(x,y) places a corner, x and y run 0..1
  const pos=[],idx=[];
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)pos.push(...at(i/nx,j/ny));
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;idx.push(...(flip?[a,c,b,b,c,d]:[a,b,c,b,d,c]));}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);return g;
}
// The ink hull is the same surface turned inside out (flag aHull) and pushed outwards in the shader.
function withHull(g){
  const hull=g.clone(),n=g.attributes.position.count,i=hull.index.array;for(let k=0;k<i.length;k+=3){const a=i[k];i[k]=i[k+1];i[k+1]=a;}
  g.setAttribute('aHull',new THREE.Float32BufferAttribute(new Float32Array(n),1));hull.setAttribute('aHull',new THREE.Float32BufferAttribute(new Float32Array(n).fill(1),1));
  return mergeGeometries([g,hull]);
}
function pebble(w,h,d,r,seg=4){   // box with round edges
  const g=new THREE.BoxGeometry(w,h,d,seg,seg,seg);g.deleteAttribute('uv');const p=g.attributes.position,n=g.attributes.normal,v=new THREE.Vector3(),c=new THREE.Vector3();
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);c.set(clamp(v.x,-w/2+r,w/2-r),clamp(v.y,-h/2+r,h/2-r),clamp(v.z,-d/2+r,d/2-r));v.sub(c).normalize();n.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(r).add(c);p.setXYZ(i,v.x,v.y,v.z);}
  return g;
}
function tint(g,r,s=1){const n=g.attributes.position.count,c=new Float32Array(n*3);for(let i=0;i<n;i++){c[i*3]=r;c[i*3+1]=s;}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g;}
const GEO={
  quad:()=>new THREE.PlaneGeometry(1,1),
  strip:()=>new THREE.PlaneGeometry(1,1,40,1),
  arc:()=>grid(56,3,(x,y)=>[x,[0,.45,.85,1.14][Math.round(y*3)],0]),
  pillar:()=>mergeGeometries([new THREE.PlaneGeometry(1,1),grid(40,1,(x,y)=>[x,y,1])].map(g=>{g.deleteAttribute('uv');g.deleteAttribute('normal');return g;})),
  ring:()=>mergeGeometries([grid(72,1,(x,y)=>[x,y,1]),grid(72,1,(x,y)=>[x,y,0])]),
  wheel:()=>mergeGeometries([grid(72,2,(x,y)=>[x,lerp(.42,1.62,y),0]),grid(72,2,(x,y)=>[x,y*2-1,1])]),
  shock:()=>mergeGeometries([grid(72,1,(x,y)=>[x,y,0]),grid(72,1,(x,y)=>[x,y,1]),grid(40,9,(x,y)=>[x,y,2])]),
  tube:()=>withHull(grid(20,34,(x,y)=>{const j=Math.round(y*34);return j<4?[x,0,1-j/4]:[x,(j-4)/30,0];},true)),
  fist(){
    const parts=[tint(pebble(1.62,1.30,1.25,.40).translate(0,.02,-.22),0)];
    for(let i=0;i<4;i++){const x=-.60+i*.40,s=[.94,1.04,1,.86][i];
      parts.push(tint(pebble(.41,.96*s,.60,.17).translate(x,.02+(s-1)*.3,.62),1));           // the row of fingers that hits first
      parts.push(tint(pebble(.40,.44,.86,.18).rotateX(-.16).translate(x,.46*s,.26),1,.97));}   // from the knuckles back into the wrap
    parts.push(tint(pebble(.98,.40,.46,.19).rotateZ(.22).translate(-.12,-.44,.88),1,1.03));
    for(let i=0;i<4;i++)parts.push(tint(new THREE.CylinderGeometry(.62-i*.035,.64-i*.035,.24,18).rotateX(Math.PI/2).translate(0,0,-.86-i*.19),0,i%2?.88:1));
    for(const g of parts)g.deleteAttribute('uv');
    return withHull(mergeGeometries(parts));
  },
  chunk(){   // an angular lump of floor: flat faces for the light, shared directions for the hull
    const g=new THREE.IcosahedronGeometry(.5,0),p=g.attributes.position,v=new THREE.Vector3();
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const h=Math.sin(v.x*41.3+v.y*17.7+v.z*29.1)*.5+.5;v.multiplyScalar(.74+.5*h);v.y=clamp(v.y,-.34,.34);p.setXYZ(i,v.x,v.y,v.z);}
    g.computeVertexNormals();g.deleteAttribute('uv');g.setIndex([...Array(p.count).keys()]);return withHull(g);
  }
};

// Round shield, face towards +z: blue steel plates, brass rim and rivets, three breaking waves in relief, a sea-green boss.
export function shieldMesh({color='#2f5fa8',rim='#ffc146',radius=.8}={}){
  const parts=[],base=new THREE.Color(color),shade=k=>base.clone().multiplyScalar(k),lift=r=>.23*(1-r*r*1.02);
  const add=(g,col)=>{g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');g.computeVertexNormals();const c=new THREE.Color(col),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)c.toArray(a,i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));parts.push(g);};
  const ringPlate=(r0,r1,a0,a1,up,col)=>add(grid(Math.max(3,Math.ceil((a1-a0)*7)),3,(x,y)=>{const a=lerp(a0,a1,x),r=lerp(r0,r1,y);return [Math.cos(a)*r,Math.sin(a)*r,lift(r)+up];},true),col);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;ringPlate(.40,.90,a+.018,a+Math.PI/4-.018,.018,shade(i%2?1:.80));}
  ringPlate(.02,.92,0,TAU,0,shade(.30));                                                        // the dark joints between the plates
  ringPlate(.05,.36,0,TAU,.03,shade(1.28));
  // the waves: a flat crest drawn in x (round the shield) and y (outwards), bent into the ring between boss and rim
  const crest=new THREE.Shape();crest.moveTo(-.04,.02);crest.bezierCurveTo(.30,.04,.36,.92,.74,.96);crest.bezierCurveTo(1.02,.97,1.10,.62,.93,.50);crest.bezierCurveTo(.95,.66,.84,.76,.74,.68);crest.bezierCurveTo(.60,.56,.66,.18,.98,.02);crest.lineTo(-.04,.02);
  for(let i=0;i<3;i++)for(const [s,up,col] of [[1,.045,'#e9fbff'],[.74,.075,'#56c7ea']]){
    const g=new THREE.ExtrudeGeometry(crest,{depth:.03,bevelEnabled:false,curveSegments:10}),p=g.attributes.position;
    for(let j=0;j<p.count;j++){const x=(p.getX(j)-.55)*s+.55+(1-s)*-.10,y=(p.getY(j)-.02)*s+.02+(1-s)*.06,a=-(i+x)*TAU/3,r=.44+y*.38;p.setXYZ(j,Math.cos(a)*r,Math.sin(a)*r,lift(r)+up+p.getZ(j));}
    if(g.index)g.setIndex([...g.index.array]);
    // the bend mirrors the shape, so the faces are turned back
    const ng=g.index?g.toNonIndexed():g,q=ng.attributes.position;for(let j=0;j<q.count;j+=3)for(let c=0;c<3;c++){const t=q.array[j*3+c];q.array[j*3+c]=q.array[j*3+3+c];q.array[j*3+3+c]=t;}
    add(ng,col);}
  add(new THREE.TorusGeometry(.93,.078,8,44).scale(1,1,1.15),rim);
  add(new THREE.TorusGeometry(.385,.036,6,30).translate(0,0,lift(.385)+.03),rim);
  for(let i=0;i<12;i++){const a=(i+.5)*TAU/12;add(new THREE.SphereGeometry(.036,8,6).translate(Math.cos(a)*.93,Math.sin(a)*.93,.085),'#fff2a0');}
  add(new THREE.SphereGeometry(.19,16,10).scale(1,1,.62).translate(0,0,lift(.0)+.02),rim);
  add(new THREE.SphereGeometry(.115,14,8).scale(1,1,.7).translate(0,0,lift(0)+.12),'#3de9ef');
  add(new THREE.CircleGeometry(.90,36).rotateY(Math.PI).translate(0,0,-.05),'#6b3f2a');
  for(const s of [-1,1])add(new THREE.BoxGeometry(.09,.9,.05).translate(s*.26,0,-.08),rim);
  add(new THREE.CylinderGeometry(.045,.045,.52,10).rotateZ(Math.PI/2).translate(0,0,-.17),'#262035');
  const group=new THREE.Group(),geometry=mergeGeometries(parts),body=new THREE.Mesh(geometry,new THREE.MeshToonMaterial({vertexColors:true,gradientMap:TOON_RAMP}));
  const hull=new THREE.Mesh(new THREE.CylinderGeometry(1.055,1.055,.27,40).rotateX(Math.PI/2),new THREE.MeshBasicMaterial({color:'#101216',side:THREE.BackSide}));hull.position.z=.0;
  body.castShadow=true;group.add(body,hull);group.scale.setScalar(radius);group.name='FxShield';
  group.dispose=()=>{geometry.dispose();body.material.dispose();hull.geometry.dispose();hull.material.dispose();};
  return group;
}

// ---------------------------------------------------------------- calligraphy
// Brush faces first (macOS, Windows, common Android), then whatever is bold; every face is brought to the same weight below.
export const BRUSH_FONTS='"Weibei SC","STXingwei","华文新魏","Xingkai SC","STXingkai","华文行楷","Libian SC","LiSu","Baoli SC","Kaiti SC","STKaiti","KaiTi","PingFang SC","Noto Sans SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
const WEIGHT=.27;  // share of its square a character should cover
const RANGE=.36;   // how far from a stroke distances are stored, in character heights
function squaredDistance(f,w,h){   // exact Euclidean distance transform (Felzenszwalb), columns then rows
  const run=(n,get,set)=>{const v=new Int32Array(n),z=new Float32Array(n+1),q=new Float32Array(n);for(let i=0;i<n;i++)q[i]=get(i);
    let k=0;v[0]=0;z[0]=-1e20;z[1]=1e20;
    for(let i=1;i<n;i++){let s;do{const r=v[k];s=(q[i]+i*i-q[r]-r*r)/(2*i-2*r);}while(s<=z[k]&&--k>-1);k++;v[k]=i;z[k]=s;z[k+1]=1e20;}
    k=0;for(let i=0;i<n;i++){while(z[k+1]<i)k++;const r=v[k];set(i,(i-r)*(i-r)+q[r]);}};
  for(let x=0;x<w;x++)run(h,i=>f[i*w+x],(i,d)=>f[i*w+x]=d);
  for(let y=0;y<h;y++)run(w,i=>f[y*w+i],(i,d)=>f[y*w+i]=d);
  return f;
}
export function brushField(chars,px=128){   // -> {data,w,h}: one byte per pixel, 128 = on the outline of a stroke
  const cell=Math.round(px*1.25),n=chars.length,w=cell*n,h=cell,c=globalThis.document?.createElement?.('canvas')??{};c.width=w;c.height=h;
  const g=c.getContext?.('2d',{willReadFrequently:true}),data=new Uint8Array(w*h);let img=null;
  if(g?.fillText){g.fillStyle='#000';g.fillRect?.(0,0,w,h);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.font=`500 ${Math.round(px*.96)}px ${BRUSH_FONTS}`;   // not bold: browsers fake it for one-weight brush faces and fill the counters
    for(let i=0;i<n;i++)g.fillText(chars[i],cell*(i+.5),cell*.53);img=g.getImageData?.(0,0,w,h)?.data;}
  if(!img?.length)return {data,w,h};
  const inside=new Float32Array(w*h),outside=new Float32Array(w*h),out=new Float32Array(w*h);
  for(let i=0;i<w*h;i++){const a=img[i*4]/255;outside[i]=a>.5?0:1e10;inside[i]=a>.5?1e10:0;}
  squaredDistance(outside,w,h);squaredDistance(inside,w,h);for(let i=0;i<w*h;i++)out[i]=(Math.sqrt(inside[i])-Math.sqrt(outside[i])+(img[i*4]/255-.5)*.8)/px;
  // Every character gets its own brush weight: thin faces and simple characters are widened until the strokes cover the same share of the square, crowded ones stay open.
  for(let n0=0;n0<n;n0++){const x0=n0*cell;let fat=.012;
    if(!/[!！?？·,，.。~～]/.test(chars[n0]))for(fat=-.022;fat<.036;fat+=.004){let k=0;for(let y=0;y<h;y+=2)for(let x=x0;x<x0+cell;x+=2)if(out[y*w+x]>-fat)k+=4;if(k>=WEIGHT*px*px)break;}
    for(let y=0;y<h;y++)for(let x=x0;x<x0+cell;x++)data[(h-1-y)*w+x]=clamp(Math.round(((out[y*w+x]+fat)/RANGE*.5+.5)*255),0,255);}
  return {data,w,h};
}

export function createFx({scene,camera,reduceMotion=false,low=false,scenery=null}={}){
  const root=new THREE.Group();root.name='fx';scene.add(root);
  const shared=new Map(),first=new Map(),pool=new Map(),words=new Map(),live=new Set(),trails=new Map();
  let view=camera,now=0,seed=7;
  const rnd=()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};   // the same film looks the same every time
  const geo=name=>{if(!shared.has(name))shared.set(name,GEO[name]());return shared.get(name);};
  // A geometry of its own for instances. It gets COPIES of the corner data: three deletes the buffers of whatever a disposed geometry holds, and every
  // other effect drawn with the shared quad would vanish without an error in the console.
  const instanced=(name,keys=['position'])=>{const q=geo(name),g=new THREE.InstancedBufferGeometry();g.index=q.index?.clone()??null;for(const k of keys)g.setAttribute(k,q.attributes[k].clone());return g;};

  let covers=0;   // live backdrops
  const nearHalf=r=>{if(covers)r.getContext().depthRange(0,.5);},wholeRange=r=>{if(covers)r.getContext().depthRange(0,1);};

  // ---- materials: one per live effect, recycled. A program lives only as long as a material that was DRAWN with it, so clear() keeps one used mesh of every kind
  function uniformsOf(src){const u={};for(const [,type,names] of src.matchAll(/uniform\s+(\w+)\s+([^;]+);/g))for(const n of names.split(','))u[n.trim()]={value:type==='float'?0:type==='vec2'?new THREE.Vector2():type==='vec3'?new THREE.Vector3():null};return u;}
  function material(kind){
    const d=SHADERS[kind];if(first.has(kind)){const m=first.get(kind).clone();m.uniforms=uniformsOf(d.vs+HEAD+d.fs);return m;}
    const m=new THREE.ShaderMaterial({name:'fx-'+kind,vertexShader:d.vs,fragmentShader:HEAD+d.fs,uniforms:uniformsOf(d.vs+HEAD+d.fs),side:d.solid?THREE.FrontSide:THREE.DoubleSide,
      transparent:!d.solid&&!d.backdrop,depthTest:Boolean(d.depth||d.solid||d.backdrop),depthWrite:Boolean(d.solid||d.backdrop),premultipliedAlpha:true,blending:d.solid?THREE.NoBlending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
    if(d.negative){m.blendSrc=THREE.OneMinusDstColorFactor;m.blendDst=THREE.ZeroFactor;}
    if(d.backdrop)m.depthFunc=THREE.AlwaysDepth;
    if(d.offset){m.polygonOffset=true;m.polygonOffsetFactor=m.polygonOffsetUnits=-2;}
    if(low)m.defines.LOW=1;
    first.set(kind,m);const c=m.clone();c.uniforms=uniformsOf(d.vs+HEAD+d.fs);return c;
  }
  function take(kind){
    const spare=pool.get(kind)?.pop();if(spare)return spare;
    const d=SHADERS[kind],m=new THREE.Mesh(d.geo==='own'?new THREE.BufferGeometry():geo(d.geo),material(kind));
    m.frustumCulled=false;m.castShadow=m.receiveShadow=false;m.renderOrder=d.order;m.name='fx-'+kind;if(d.depth||d.solid){m.onBeforeRender=nearHalf;m.onAfterRender=wholeRange;}return m;
  }
  const put=(u,values)=>{for(const k in values){const v=values[k],o=u[k];if(!o)continue;if(Array.isArray(v))o.value.fromArray(v);else if(o.value?.isVector3||o.value?.isVector2)o.value.copy(v);else o.value=v;}};

  // ---- one running effect. open: seconds it needs to appear; an impact frame lets it finish that much before everything stands still.
  function spawn(kind,{life=1,out=life*.4,open=.05,live:always=false,step=null,done=null,own=false},uniforms){
    const m=take(kind),u=m.material.uniforms;m.position.set(0,0,0);m.rotation.set(0,0,0);m.scale.set(1,1,1);m.visible=true;m.renderOrder=SHADERS[kind].order;
    put(u,{uSeed:Math.floor(rnd()*60)+rnd(),uT:0,uOut:0,...uniforms});
    const e={kind,mesh:m,u,age:0,life,out:Math.min(out,life),open,always,step,done,own,dead:false};
    root.add(m);live.add(e);tick(e,0);
    e.handle={get dead(){return e.dead;},get age(){return e.age;},mesh:m,uniforms:u,
      kill(){drop(e);},
      end(t=e.out){if(!e.dead&&e.life>e.age+t){e.out=Math.max(t,.001);e.life=e.age+e.out;}}};   // finish now, but in style
    return e;
  }
  function drop(e){
    if(e.dead)return;e.dead=true;live.delete(e);e.mesh.removeFromParent();e.done?.();
    if(e.own){e.mesh.geometry.dispose();e.mesh.geometry=new THREE.BufferGeometry();}
    if(e.u.uMap)e.u.uMap.value=null;
    const spare=pool.get(e.kind)||pool.set(e.kind,[]).get(e.kind);if(spare.length<8)spare.push(e.mesh);else e.mesh.material.dispose();
  }
  function tick(e,dt){
    e.age+=dt;if(e.age>=e.life){drop(e);return;}
    e.u.uT.value=e.age;e.u.uOut.value=e.life===Infinity?0:clamp((e.age-(e.life-e.out))/e.out);
    e.step?.(e,dt);
  }
  const inkAnd=(color,core)=>({uColor:rgb(color),uCore:rgb(core),uInk:inkOf(color)});
  const place=(m,at,{yaw=0,pitch=0,roll=0}={})=>{m.position.copy(vec(at));m.rotation.set(pitch,yaw,roll,'YXZ');};

  // ================================================================ strokes
  function trail(key,{color='#ff2a1f',core='#ffe9c4',width=1,life=.26}={}){
    const old=trails.get(key);if(old&&!old.dead)return old.handle;
    const MAX=low?120:240,SUB=low?3:5,pos=new Float32Array(MAX*6),uv=new Float32Array(MAX*4),idx=[];for(let i=0;i<MAX-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
    const samples=[],six=[0,0,0,0,0,0];   // newest first: {p: hilt and tip, t}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('aUV',new THREE.BufferAttribute(uv,2).setUsage(THREE.DynamicDrawUsage));g.setIndex(idx);g.setDrawRange(0,0);
    const e=spawn('trail',{life:Infinity,out:.01,own:true,done(){if(trails.get(key)===e)trails.delete(key);},step(e){
      while(samples.length&&e.age-samples[samples.length-1].t>life)samples.pop();
      if(e.ending&&!samples.length){e.life=e.age;return;}
      let n=0,len=0,px,py,pz;const cr=(p0,p1,p2,p3,t)=>.5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t*t*t);
      const N=samples.length,row=(q,u)=>{const o=n*6;for(let c=0;c<3;c++){pos[o+c]=q[c];pos[o+3+c]=q[c]+(q[c+3]-q[c])*1.16;}uv[n*4]=u;uv[n*4+1]=0;uv[n*4+2]=u;uv[n*4+3]=1.16;if(n)len+=Math.hypot(q[3]-px,q[4]-py,q[5]-pz);[px,py,pz]=[q[3],q[4],q[5]];n++;};
      for(let i=0;i<N-1&&n<MAX-1;i++){const s0=samples[Math.max(0,i-1)],s1=samples[i],s2=samples[i+1],s3=samples[Math.min(N-1,i+2)];
        for(let k=0;k<SUB&&n<MAX-1;k++){const t=k/SUB;for(let c=0;c<6;c++)six[c]=cr(s0.p[c],s1.p[c],s2.p[c],s3.p[c],t);row(six,clamp((e.age-lerp(s1.t,s2.t,t))/life));}}
      if(N>1)row(samples[N-1].p,clamp((e.age-samples[N-1].t)/life));
      g.attributes.position.needsUpdate=g.attributes.aUV.needsUpdate=true;g.setDrawRange(0,Math.max(0,n-1)*6);e.u.uL.value=len;e.mesh.visible=n>1;}},inkAnd(color,core));
    e.mesh.geometry=g;
    trails.set(key,e);
    e.handle.push=(a,b)=>{   // hilt, tip
      if(e.dead||e.ending)return;const p=[lerp(b.x,a.x,width),lerp(b.y,a.y,width),lerp(b.z,a.z,width),b.x,b.y,b.z];if(!p.every(Number.isFinite))return;
      const s=samples[0];if(s&&(s.t===e.age||Math.hypot(...p.map((v,i)=>v-s.p[i]))<1e-4)){if(s.t===e.age)s.p=p;return;}
      samples.unshift({p,t:e.age});if(samples.length>64)samples.pop();};
    e.handle.end=()=>{e.ending=true;if(trails.get(key)===e)trails.delete(key);};
    return e.handle;
  }
  // Crescent in its own upright plane: it opens clockwise as seen from +z (arc < 0: the other way); yaw turns it, pitch lays it down, roll spins it.
  function slash({at,yaw=0,pitch=0,roll=0,radius=2,arc=2.6,width=.75,color='#ff2a1f',core='#ffe9c4',life=.34,draw=.07}={}){
    const e=spawn('slash',{life,out:life-draw,open:draw,step(e){e.u.uDraw.value=outQ(clamp(e.age/draw));}},{...inkAnd(color,core),uR:radius,uW:width,uArc:Math.abs(arc),uL:radius*Math.abs(arc)});
    place(e.mesh,at,{yaw,pitch,roll});if(arc<0)e.mesh.scale.x=-1;return e.handle;
  }
  function cut({from,to,width=.42,color='#ff2418',core='#ffe6b8',life=.75,draw=.07,out=Math.min(.42,life*.6)}={}){
    const a=vec(from),b=vec(to),e=spawn('cut',{life,out,open:draw+.05,step(e){const t=e.age-draw;e.u.uDraw.value=draw>0?clamp(e.age/draw)**.8:1;e.u.uPop.value=t<0?.55:t<.05?lerp(1.5,1.12,t/.05):lerp(1.12,.86,clamp((t-.05)/Math.max(.05,life-draw-out)));}},{...inkAnd(color,core),uA:a,uB:b,uL:a.distanceTo(b),uW:width});
    return e.handle;
  }

  // ================================================================ fire
  function fire({at,kind='pillar',radius=1,height,life=.9,color='#ff4a12',core='#ffe88a',yaw=0,pitch=0,roll=0,speed=1,spin=2.6,heads=2,dir={x:1,y:0,z:0},rise=.12,out=Math.min(.32,life*.5)}={}){
    const base={...inkAnd(color,core),uK:speed*(reduceMotion?.5:1),uR:radius},open=clamp(rise,0,.08);
    if(kind==='comet')return comet({at,radius,height:height??radius*6,life,dir,rise,out},base);
    if(kind==='wheel'){
      const e=spawn('wheel',{life,out,open,step(e,dt){e.u.uIn.value=clamp(e.age/rise);e.u.uSpin.value+=dt*spin*(reduceMotion?.4:1);}},{...base,uSpin:0,uHeads:heads});
      place(e.mesh,at,{yaw,pitch,roll});
      e.handle.move=(p,turn)=>{if(e.dead)return;e.mesh.position.copy(vec(p));if(turn)e.mesh.rotation.set(turn.pitch??pitch,turn.yaw??yaw,turn.roll??roll,'YXZ');};
      e.handle.spin=v=>{spin=v;};return e.handle;
    }
    const e=spawn(kind==='ring'?'ring':'pillar',{life,out,open,step(e){e.u.uIn.value=outQ(clamp(e.age/rise));}},{...base,uAt:vec(at),uH:height??(kind==='ring'?1.1:4.2),uPer:Math.max(8,Math.round(radius*TAU*1.5/(kind==='ring'?Math.max(.6,(height??1.1)*.75):1)))});
    e.handle.move=p=>{if(!e.dead)e.u.uAt.value.copy(vec(p));};e.handle.size=(r,h)=>{if(e.dead)return;if(r)e.u.uR.value=r;if(h)e.u.uH.value=h;};
    return e.handle;
  }
  function comet({at,radius,height,life,dir,rise,out},base){
    const N=low?14:24,rows=N+1,pos=new Float32Array((rows*2+4)*3),dirs=new Float32Array((rows*2+4)*3),uv=new Float32Array((rows*2+4)*3),idx=[];
    for(let i=0;i<N;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}const q=rows*2;idx.push(q,q+1,q+2,q+1,q+3,q+2);
    for(let i=0;i<rows;i++)for(const s of [0,1])uv.set([i/N,s*2-1,0],(i*2+s)*3);for(let i=0;i<4;i++)uv.set([i%2*2-1,(i>>1)*2-1,1],(q+i)*3);
    const g=new THREE.BufferGeometry();for(const [n,a] of [['position',pos],['aDir',dirs],['aUV',uv]])g.setAttribute(n,new THREE.BufferAttribute(a,3).setUsage(THREE.DynamicDrawUsage));g.setIndex(idx);
    const path=[vec(at)],D=vec(dir).normalize(),P=new THREE.Vector3(),T=new THREE.Vector3(),toLens=new THREE.Vector3();
    const e=spawn('comet',{life,out,open:.06,own:true,step(e){
      e.u.uIn.value=clamp(e.age/rise);
      // walk back along the path it has flown; where the path is still too short the tail goes on straight behind it
      const L=height+radius*1.6,ds=L/N;let seg=0,gone=0;const A=path[0];
      P.copy(A).addScaledVector(D,radius*1.6);T.copy(D);
      for(let i=0;i<rows;i++){const s=i*ds-radius*1.6;
        if(s<=0)P.copy(A).addScaledVector(D,-s);
        else{while(seg<path.length-1&&gone+path[seg].distanceTo(path[seg+1])<s)gone+=path[seg].distanceTo(path[++seg]);
          if(seg<path.length-1){const l=path[seg].distanceTo(path[seg+1])||1;P.lerpVectors(path[seg],path[seg+1],(s-gone)/l);T.subVectors(path[seg],path[seg+1]).divideScalar(l);}
          else{const last=path[path.length-1];if(path.length===1)T.copy(D);P.copy(last).addScaledVector(T,-(s-gone));}}
        for(const k of [0,3]){P.toArray(pos,i*6+k);T.toArray(dirs,i*6+k);}}
      for(let pass=0;pass<2;pass++)for(let i=2;i<rows-1;i++)for(let c=0;c<3;c++){const v=(pos[(i-1)*6+c]+2*pos[i*6+c]+pos[(i+1)*6+c])/4;pos[i*6+c]=pos[i*6+3+c]=v;}   // no kinks where the path turns
      for(let i=1;i<rows-1;i++){P.set(pos[i*6-6]-pos[i*6+6],pos[i*6-5]-pos[i*6+7],pos[i*6-4]-pos[i*6+8]);if(P.lengthSq()>1e-9){P.normalize().toArray(dirs,i*6);P.toArray(dirs,i*6+3);}}
      for(let i=0;i<4;i++)A.toArray(pos,(q+i)*3);
      for(const n of ['position','aDir'])g.attributes[n].needsUpdate=true;
      e.u.uFace.value=view?clamp((Math.abs(toLens.subVectors(view.position,A).normalize().dot(D))-.72)/.22):0;}},{...base,uLen:height/radius});
    e.mesh.geometry=g;e.step(e,0);
    e.handle.move=(p,d)=>{if(e.dead)return;const v=vec(p);if(!Number.isFinite(v.x+v.y+v.z))return;if(d)D.copy(vec(d)).normalize();else if(v.distanceTo(path[0])>.01)D.subVectors(v,path[0]).normalize();
      if(path.length===1&&e.age<.02&&v.distanceTo(path[0])<radius*2)path[0].copy(v);   // the first move only says where it really starts
      else if(path.length<2||path[0].distanceTo(path[1])>.12)path.unshift(v);else path[0].copy(v);if(path.length>90)path.pop();};
    return e.handle;
  }

  // ================================================================ impacts
  function shock({at,radius=4,life=.55,color='#38c6ff',core='#f4ffff',dome=0,up=null,wall=radius*.24}={}){
    const e=spawn('shock',{life,out:life*.5,open:.07,step(e){const k=e.age/e.life;e.u.uK.value=k;e.u.uG.value=.10+.90*(1-(1-Math.min(1,k*1.25))**3.2);e.u.uWall.value=wall*Math.sin(Math.PI*clamp(k*1.1+.12)**.6);}},{...inkAnd(color,core),uR:radius,uDome:Number(dome),uThick:wall>0?1:1.6});
    e.mesh.position.copy(vec(at,up?0:FLOOR));if(up)e.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),vec(up).normalize());return e.handle;
  }
  function burst({at,size=2,color='#ff9a1f',core='#fff3a0',spikes=14,life=.30,pull=.6}={}){
    const n=Math.max(6,Math.round(spikes/2)*2);
    return spawn('burst',{life,out:life*.6,open:.045,step(e){const t=e.age,k=clamp((t-.05)/(e.life-.05));
      e.u.uLong.value=t<.034?lerp(.62,1,t/.034):lerp(1,.90,Math.min(1,(t-.034)*20))*(1-.75*k**3);e.u.uThin.value=(t<.034?lerp(.20,.30,t/.034):.285)*(1-k)**1.7*Math.min(1,14/n)**.5+.008;}},{...inkAnd(color,core),uAt:vec(at),uSize:size,uPull:pull,uN:n,uSpin:rnd()*TAU}).handle;
  }
  function sparks({at,n=22,speed=11,dir=null,spread=1,color='#ff8a1f',core='#fff2b0',life=.5,size=.10,gravity=9}={}){
    n=Math.max(1,Math.round(n*(low?.6:1)));const g=instanced('quad');
    const v=new Float32Array(n*3),r=new Float32Array(n*2),d=dir&&vec(dir).normalize(),p=new THREE.Vector3();
    for(let i=0;i<n;i++){const y=rnd()*2-1,a=rnd()*TAU,c=Math.sqrt(1-y*y);p.set(Math.cos(a)*c,y,Math.sin(a)*c);if(d)p.multiplyScalar(spread*.75).add(d).normalize();p.multiplyScalar(speed*(.35+.75*rnd())).toArray(v,i*3);r[i*2]=rnd();r[i*2+1]=rnd();}
    g.setAttribute('iVel',new THREE.InstancedBufferAttribute(v,3));g.setAttribute('iRnd',new THREE.InstancedBufferAttribute(r,2));g.instanceCount=n;
    const e=spawn('sparks',{life,open:.03,own:true},{...inkAnd(color,core),uAt:vec(at),uLife:life,uGrav:gravity,uSize:size});e.mesh.geometry=g;return e.handle;
  }
  const glow=({at,size=2,color='#ffb02e',core='#fffbe0',life=.35,power=.9,pull=.3}={})=>{const e=spawn('glow',{life,out:life*.75,open:.02},{...inkAnd(color,core),uAt:vec(at),uSize:size,uPull:pull,uPow:power});e.handle.move=p=>{if(!e.dead)e.u.uAt.value.copy(vec(p));};return e.handle;};
  // The usual blow in one call: star, splinters along `dir`, a small ring square to it.
  function hit({at,dir=null,size=1.4,color='#ff9a1f',core='#fff3a0'}={}){const h=[burst({at,size,color,core}),sparks({at,n:14,speed:9*Math.sqrt(size),dir,spread:.9,color,core,life:.38})];if(dir)h.push(shock({at,radius:size*1.1,life:.26,color,core,up:dir,wall:0}));return {kill(){for(const q of h)q.kill();}};}

  // ================================================================ broken ground
  function cracks({at,radius=3,n=9,color='#36c8ff',glow:hot=1,core='#ffffff',life=2.4,width=.25,yaw=0}={}){
    const pos=[],uv=[],idx=[],cap=low?900:2200;
    const walk=(x,z,a,d,len,w,deep)=>{let row=pos.length/3,px=x,pz=z,done=0;const step=radius*.085;let zig=rnd()<.5?-1:1;
      const lay=(k)=>{const wide=w*(k>=1?0:(1-k)**.75)*(.72+.56*rnd()),r=2.6*wide,nx=-Math.sin(a),nz=Math.cos(a),dd=Math.min(1,d+done);pos.push(px+nx*r,0,pz+nz*r,px-nx*r,0,pz-nz*r);uv.push(2.6,dd,wide/width,-2.6,dd,wide/width);const c=pos.length/3;if(c-row>2)idx.push(c-4,c-3,c-2,c-3,c-1,c-2);};
      lay(0);while(done<len&&pos.length/3<cap){const s=step*(.6+.9*rnd());zig=rnd()<.75?-zig:zig;const bend=zig*(.18+.62*rnd());a+=bend;px+=Math.cos(a)*s;pz+=Math.sin(a)*s;done+=s/radius;const k=done/len;lay(k);a-=bend*.72;
        if(deep<2&&k>.12&&k<.86&&rnd()<(deep?.12:.30))walk(px,pz,a+(rnd()<.5?-1:1)*(.45+.65*rnd()),d+done,len*(1-k)*(.45+.4*rnd()),w*(1-k)*.72,deep+1);}};
    for(let i=0;i<n;i++){const a=(i+(rnd()-.5)*.7)/n*TAU+yaw;walk(Math.cos(a)*radius*.03,Math.sin(a)*radius*.03,a,.02,.62+.38*rnd(),width*(.75+.5*rnd()),0);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('aUV',new THREE.Float32BufferAttribute(uv,3));g.setIndex(idx);
    const e=spawn('cracks',{life,out:life*.3,open:.10,own:true,step(e){e.u.uG.value=1.12*outQ(clamp(e.age/.15));e.u.uHeat.value=hot*Math.min(1.15,1.3-e.age/(e.life===Infinity?3:e.life)*1.7);}},inkAnd(color,core));
    e.mesh.geometry=g;e.mesh.position.copy(vec(at,FLOOR-.01));return e.handle;
  }
  // Loose chunks (rocks) and floor plates that rear up round a hole (crater) are the same mesh; only their motion differs.
  function chunks(list,{life,color,light,step}){
    const n=list.length,g=instanced('chunk',['position','normal','aHull']);
    const pos=new Float32Array(n*3),rot=new Float32Array(n*4),size=new Float32Array(n*3),tone=new Float32Array(n);for(let i=0;i<n;i++)tone[i]=.84+.24*rnd();
    const at=[['iPos',pos,3],['iRot',rot,4],['iScale',size,3],['iTone',tone,1]].map(([k,a,s])=>{const b=new THREE.InstancedBufferAttribute(a,s).setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,b);return b;});g.instanceCount=n;
    const Q=new THREE.Quaternion(),S=new THREE.Vector3();
    const e=spawn('rocks',{life,open:.05,own:true,step(e,dt){const end=clamp((e.life-e.age)/.28);for(let i=0;i<n;i++){const r=list[i];step(r,dt,e.age,Q,S);S.multiplyScalar(end*clamp((r.p.distanceTo(camera.position)-1.6)/1.2));r.p.toArray(pos,i*3);Q.toArray(rot,i*4);S.toArray(size,i*3);}at[0].needsUpdate=at[1].needsUpdate=at[2].needsUpdate=true;}},
      {uColor:rgb(color),uCore:rgb(light||'#'+new THREE.Color(color).lerp(new THREE.Color('#ffffff'),.42).getHexString()),uInk:[.055,.05,.085],uDim:1});
    e.mesh.geometry=g;return e.handle;
  }
  function rocks({at,n=16,speed=8,color='#8a90a8',light=null,up=1,size=.42,radius=.6,life=1.5,gravity=24}={}){
    n=Math.max(1,Math.round(n*(low?.6:1)));const o=vec(at),list=Array.from({length:n},(_,i)=>{const a=(i+rnd())/n*TAU,s=speed*(.45+.75*rnd()),k=size*(i%4===0?1.15:.35+.55*rnd());
      return {p:new THREE.Vector3(o.x+Math.cos(a)*radius*rnd(),o.y+.1,o.z+Math.sin(a)*radius*rnd()),v:new THREE.Vector3(Math.cos(a)*s*.62,s*up*(.7+.5*rnd()),Math.sin(a)*s*.62),q:new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd()*6,rnd()*6,rnd()*6)),ax:new THREE.Vector3(rnd()-.5,rnd()-.5,rnd()-.5).normalize(),w:(rnd()-.5)*26,s:new THREE.Vector3(k*(.8+.7*rnd()),k*(.6+.5*rnd()),k*(.8+.6*rnd())),rest:0};});
    const spinQ=new THREE.Quaternion();
    return chunks(list,{life,color,light,step(r,dt,age,Q,S){
      if(!r.rest){r.v.y-=gravity*dt;r.p.addScaledVector(r.v,dt);const floor=o.y+.05+r.s.y*.22;
        if(r.p.y<floor&&r.v.y<0){r.p.y=floor;if(r.v.y>-2.2)r.rest=1;else{r.v.y*=-.36;r.v.x*=.55;r.v.z*=.55;r.w*=.45;}}
        r.q.premultiply(spinQ.setFromAxisAngle(r.ax,r.w*dt));}
      Q.copy(r.q);S.copy(r.s).multiplyScalar(clamp(age/.03,.3,1));}});
  }
  function crater({at,radius=2,n=11,color='#8a90a8',light=null,height=.8,life=2.2}={}){
    const o=vec(at),X=new THREE.Vector3(),tilt=new THREE.Quaternion(),turn=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0),list=[];
    for(let ring=0;ring<2;ring++){const m=ring?n:Math.round(n*.65);for(let i=0;i<m;i++){const a=(i+.35*rnd()+ring*.5)/m*TAU,r=radius*(ring?.92+.16*rnd():.52+.12*rnd()),w=TAU*r/m;
      list.push({a,r,p:new THREE.Vector3(),lean:(ring?.62:.95)+.35*rnd(),s:new THREE.Vector3(w*(1.0+.35*rnd()),.30+.12*rnd(),radius*(ring?.52:.42)*(.9+.4*rnd())),h:height*(ring?.55:.95)*(.6+.6*rnd()),late:ring*.045+rnd()*.03});}}
    return chunks(list,{life,color,light,step(r,dt,age,Q,S){const t=clamp((age-r.late)/.11),up=t<.7?1.18*(t/.7):lerp(1.18,1,(t-.7)/.3);
      r.p.set(o.x+Math.cos(r.a)*r.r,o.y-.22+r.h*.5*up,o.z+Math.sin(r.a)*r.r);X.set(1,0,0);tilt.setFromAxisAngle(X,-r.lean*up);turn.setFromAxisAngle(Y,Math.PI/2-r.a);Q.copy(turn).multiply(tilt);S.copy(r.s).multiplyScalar(t>0?1:0);}});
  }

  // ================================================================ whole picture
  const calm=reduceMotion;
  // cx, cy: the point the lines aim at (-1..1); kind 'rush': parallel, angle in radians (0 = everything flies to the left)
  function lines({strength=.7,color='#ffffff',core='#ffffff',life=.3,cx=0,cy=0,kind='radial',angle=0,out=Math.min(.12,life*.4)}={}){
    const e=spawn('lines',{life,out,open:.01,step(e){e.u.uStep.value=calm?1:Math.floor(e.age*14)%97;if(calm)e.u.uT.value=0;}},{...inkAnd(color,core),uInk:[.03,.02,.06],uPow:calm?strength*.35:strength,uC:[cx,cy],uKind:kind==='rush'?1:0,uAng:angle});
    e.handle.aim=(x,y)=>{if(!e.dead)e.u.uC.value.set(x,y);};return e.handle;
  }
  const PALETTE={burst:['#7a0b1c','#e8261c','#ff9a1f','#fff6cf'],streak:['#0d1b52','#1c5fd6','#58d2ff','#ffffff'],ink:['#0b090e','#d81f1f','#7c0f18','#ff6a4a'],sky:['#1f6fe0','#8fdcff','#ffffff','#ffffff']};
  let hidden=[];
  const unhide=()=>{for(const o of hidden)o.visible=true;hidden=[];};
  function backdrop({kind='burst',colors,alpha=1,life=.8,angle=0,cx=0,cy=0,speed=1,open=.09,out=Math.min(.16,life*.4)}={}){
    covers++;const c=(colors||PALETTE[kind]).slice(),d=PALETTE[kind];while(c.length<4)c.push(d[c.length]);
    const e=spawn('backdrop',{life,out,open:.09,done(){if(!--covers)unhide();},step(e){
      e.u.uIn.value=calm?1:outQ(clamp(e.age/open));if(calm)e.u.uT.value*=.15;
      const full=alpha>=1&&e.u.uIn.value>=1&&e.u.uOut.value<=0;
      if(full&&!hidden.length&&scenery){for(const o of [].concat(scenery()||[]))if(o?.visible){o.visible=false;hidden.push(o);}}   // nothing of the stage can be seen: do not draw it
      else if(!full&&hidden.length&&![...live].some(q=>q!==e&&q.kind==='backdrop'&&q.full))unhide();
      e.full=full;}},{uC0:rgb(c[0]),uC1:rgb(c[1]),uC2:rgb(c[2]),uC3:rgb(c[3]),uC:[cx,cy],uKind:{burst:0,streak:1,ink:2,sky:3}[kind]??0,uAng:angle,uPow:calm?Math.min(alpha,.55):alpha,uSpeed:calm?.2:speed});
    e.handle.aim=(x,y)=>{if(!e.dead)e.u.uC.value.set(x,y);};return e.handle;
  }
  // Marks what stays in front of a backdrop: the cast, what they hold, any other sprite or mesh of the caller. Call it when the film starts (again
  // each frame is fine) and with false when it ends; clear() lets go of everything as well. Without a backdrop it changes nothing on screen.
  const marked=new Map();
  function front(object,on=true){
    object?.traverse?.(o=>{if(!o.isMesh&&!o.isSprite&&!o.isLine&&!o.isPoints)return;const was=marked.get(o);
      if(on&&!was){const before=o.onBeforeRender,after=o.onAfterRender;marked.set(o,{order:o.renderOrder,before,after});
        if(![].concat(o.material)[0]?.transparent)o.renderOrder+=FRONT;
        o.onBeforeRender=function(...a){before.apply(this,a);nearHalf(a[0]);};o.onAfterRender=function(...a){wholeRange(a[0]);after.apply(this,a);};
      }else if(!on&&was){o.renderOrder=was.order;o.onBeforeRender=was.before;o.onAfterRender=was.after;marked.delete(o);}});
    return object;
  }
  // Never more than three full-screen flashes in a second, whatever a film asks for.
  const flashes=[];const mayFlash=()=>{while(flashes.length&&now-flashes[0]>1)flashes.shift();if(flashes.length>=3)return false;flashes.push(now);return true;};
  const nothing={dead:true,kill(){},end(){},aim(){},move(){}};
  function flash({color='#ffffff',alpha=.8,life=.14}={}){if(alpha>.25&&!calm&&!mayFlash())alpha=.2;return spawn('flash',{life:calm?Math.max(life,.3):life,out:calm?Math.max(life,.3):life,live:true},{uColor:rgb(color),uPow:calm?Math.min(alpha,.18):alpha}).handle;}
  function invert({life=.05}={}){return calm||!mayFlash()?nothing:spawn('invert',{life:Math.min(life,.12),live:true},{}).handle;}
  function vignette({color='#07040f',alpha=.8,life=.8,rise=.1}={}){return spawn('vignette',{life,out:Math.min(.25,life*.4),open:.05,step(e){e.u.uIn.value=clamp(e.age/rise);}},{uColor:rgb(color),uPow:alpha}).handle;}
  // An impact frame as a drawing: the finished picture is read back and redrawn in ink, paper and one colour. cut: brightness where ink starts.
  function impact({life=.07,ink='#0a0610',paper='#fff8ea',color='#e3141c',cut:level=.46,cx=0,cy=0}={}){
    if(calm||!mayFlash())return nothing;let tex=null;const size=new THREE.Vector2();
    const e=spawn('manga',{life:Math.min(life,.2),live:true,done(){tex?.dispose();e.mesh.onBeforeRender=()=>{};}},{uColor:rgb(color),uCore:rgb(paper),uInk:rgb(ink),uCut:level,uC:[cx,cy]});
    e.mesh.onBeforeRender=r=>{const t=r.getRenderTarget?.();if(t)size.set(t.width,t.height);else r.getDrawingBufferSize(size);if(!tex||tex.image.width!==size.x||tex.image.height!==size.y){tex?.dispose();tex=new THREE.FramebufferTexture(size.x,size.y);tex.minFilter=tex.magFilter=THREE.LinearFilter;}r.copyFramebufferToTexture(tex);e.u.uMap.value=tex;e.u.uPx.value.set(1/size.x,1/size.y);};
    return e.handle;
  }

  // ================================================================ calligraphy
  function word(text){
    const chars=[...text];if(!words.has(text)){const f=brushField(chars,low?96:144),t=new THREE.DataTexture(f.data,f.w,f.h,THREE.RedFormat,THREE.UnsignedByteType);t.unpackAlignment=1;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;
      const g=instanced('quad'),a=new Float32Array(chars.length*4);
      for(let i=0;i<chars.length;i++)a.set([i,/[!！?？]/.test(chars[i])?0:i%2,chars.length>1?(i*.618+.3)%1:.5,0],i*4);g.setAttribute('aChar',new THREE.InstancedBufferAttribute(a,4));g.instanceCount=chars.length;words.set(text,{t,g,n:chars.length});}
    return words.get(text);
  }
  // With `at` it stands in the world (size = units per character); otherwise on the screen at x, y in -1..1 (size = share of the picture's height, or width when upright).
  function glyph(text,{at=null,x=0,y=.1,size=at?2.2:.5,color='#ff2b1f',edge='#fff6e2',ink='#12060c',life=1,tilt=-.08,stamp=true,dry=.8,column='auto',out=Math.min(.3,life*.4)}={}){
    const w=word(String(text)),still=calm||!stamp;
    const e=spawn('glyph',{life,out,open:.17+w.n*.075,step(e){e.u.uStampT.value=still?-1:e.age+.03;}},{uColor:rgb(color),uCore:rgb(edge),uInk:rgb(ink),uMap:w.t,uCount:w.n,uRange:RANGE,uDry:dry,uAt:vec(at),uXY:[x,y],uSize:size,uWorld:at?1:0,uTilt:tilt,uCol:column==='auto'?2:column?1:0});
    e.mesh.geometry=w.g;if(at)e.mesh.renderOrder=40;
    e.handle.move=(p,q)=>{if(e.dead)return;if(typeof p==='number')e.u.uXY.value.set(p,q);else e.u.uAt.value.copy(vec(p));};return e.handle;
  }

  // ================================================================ things to hold
  function shield(o={}){
    const g=shieldMesh(o);root.add(g);front(g);const e={kind:'shield',held:true,dead:false,mesh:g};live.add(e);
    g.kill=()=>{if(e.dead)return;e.dead=true;live.delete(e);front(g,false);g.removeFromParent();g.dispose();};e.kill=g.kill;return g;
  }
  // The blur round a spinning shield; move(at,quaternion) with the shield's own position and quaternion keeps the two together.
  function spin({at,radius=.9,color='#2f9dff',core='#e8fbff',yaw=0,pitch=0,roll=0,life=Infinity,speed=5,out=.14}={}){
    const e=spawn('spin',{life,out,open:.02,step(e,dt){e.u.uSpin.value+=dt*speed*(calm?.3:1);}},{...inkAnd(color,core),uR:radius,uSpin:0});place(e.mesh,at,{yaw,pitch,roll});
    e.handle.move=(p,t)=>{if(e.dead)return;e.mesh.position.copy(vec(p));if(t?.isQuaternion)e.mesh.quaternion.copy(t);else if(t)e.mesh.rotation.set(t.pitch??pitch,t.yaw??yaw,t.roll??roll,'YXZ');};return e.handle;
  }
  function arm({color='#e8452c',skin='#e2a06c',radius=.2,fist=.5}={}){
    const look={uColor:rgb(skin),uWrap:rgb(color),uInk:[.06,.045,.075],uDim:1};
    const tube=spawn('arm',{life:Infinity},{...look,uR0:radius,uR1:radius*1.25}),hand=spawn('fist',{life:Infinity},look);hand.mesh.scale.setScalar(fist);
    const A=new THREE.Vector3(),B=new THREE.Vector3(),M=new THREE.Vector3(),T=new THREE.Vector3(),X=new THREE.Vector3(),Y=new THREE.Vector3(),basis=new THREE.Matrix4(),q=new THREE.Quaternion(),Z=new THREE.Vector3(0,0,1);
    const h={mesh:hand.mesh,tube:tube.mesh,get dead(){return hand.dead;},
      // bend: how far the middle bows upwards (a number) or an offset {x,y,z}; roll: radians the fist turns about the arm (a corkscrew punch); scale: fist size
      set(shoulder,to,{bend=0,roll=0,scale=1,dim=1}={}){if(hand.dead)return h;A.copy(vec(shoulder));B.copy(vec(to));M.lerpVectors(A,B,.5);
        if(typeof bend==='number')M.y+=bend*2;else M.add(vec(bend).multiplyScalar(2));
        T.subVectors(B,M);if(T.lengthSq()<1e-8)T.subVectors(B,A);if(T.lengthSq()<1e-8)T.set(0,0,1);T.normalize();
        X.crossVectors(Math.abs(T.y)>.95?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0),T).normalize();Y.crossVectors(T,X);
        hand.mesh.quaternion.setFromRotationMatrix(basis.makeBasis(X,Y,T)).multiply(q.setFromAxisAngle(Z,roll));hand.mesh.position.copy(B);hand.mesh.scale.setScalar(fist*scale);
        tube.u.uA.value.copy(A);tube.u.uM.value.copy(M);tube.u.uB.value.copy(B).addScaledVector(T,-fist*scale*1.15);tube.u.uRoll.value=roll;tube.u.uR1.value=Math.max(radius,fist*scale*.52);
        tube.u.uDim.value=hand.u.uDim.value=dim;return h;},
      show(on){tube.mesh.visible=hand.mesh.visible=on;},
      kill(){tube.handle.kill();hand.handle.kill();},end(){h.kill();}};
    return h.set({x:0,y:0,z:0},{x:0,y:0,z:1});
  }

  // ================================================================ housekeeping
  function update(dt,held=false){
    dt=Math.min(Math.max(0,dt||0),.1);now+=dt;
    for(const e of [...live]){if(e.held)continue;const run=held&&!e.always?Math.min(dt,Math.max(0,e.open-e.age)):dt;if(run>0||!held)tick(e,run);}
  }
  function clear(keep=1){for(const e of [...live])e.held?e.kill():drop(e);trails.clear();unhide();for(const o of [...marked.keys()])front({traverse:f=>f(o)},false);for(const list of pool.values())while(list.length>keep)list.pop().material.dispose();}
  function dispose(){clear(0);pool.clear();for(const m of first.values())m.dispose();first.clear();for(const g of shared.values())g.dispose();shared.clear();for(const w of words.values()){w.t.dispose();w.g.dispose();}words.clear();kept?.dispose();kept=null;root.removeFromParent();}
  // Compile every program and draw the words now (behind the splash card), so the first ultimate does not stutter. Compiling is only half of it:
  // the driver finishes a program at its first draw, so one of everything is really drawn, into a corner of 2 pixels, and the picture is then redrawn.
  let kept=null;
  function warm(renderer,texts=[]){
    for(const t of texts){const w=word(String(t));renderer?.initTexture?.(w.t);}
    if(!renderer)return;
    const o={x:0,y:0,z:0},b={x:1,y:1,z:0};
    kept??=shieldMesh();root.add(kept);
    const all=[cut({from:o,to:b}),slash({at:o}),...['pillar','ring','wheel','comet'].map(kind=>fire({at:o,kind})),shock({at:o,dome:1}),burst({at:o}),cracks({at:o}),rocks({at:o}),sparks({at:o}),glow({at:o}),spin({at:o}),
      lines(),vignette(),flash(),invert(),impact(),backdrop({alpha:.5}),arm()];
    const t=trail(all,{});t.push(o,b);update(.004);t.push({x:.1,y:0,z:0},{x:1.1,y:1,z:0});all.push(t);if(texts.length)all.push(glyph(texts[0],{at:o}));
    update(.004);flashes.length=0;
    renderer.compile?.(scene,view);
    if(renderer.render&&renderer.setScissor){
      const box=renderer.getScissor(new THREE.Vector4()),on=renderer.getScissorTest();renderer.setScissor(0,0,2,2);renderer.setScissorTest(true);
      renderer.render(scene,view);renderer.setScissor(box);renderer.setScissorTest(on);
    }
    for(const h of all)h.kill();trails.delete(all);root.remove(kept);
    if(renderer.render&&renderer.setScissor)renderer.render(scene,view);
  }
  return {trail,slash,cut,fire,shock,burst,sparks,glow,hit,cracks,rocks,crater,lines,backdrop,front,flash,invert,impact,vignette,glyph,shield,spin,arm,
    update,clear:()=>clear(),dispose,warm,count:()=>live.size,setCamera(c){view=c;},get root(){return root;},get camera(){return view;}};
}
export const FX_KINDS=Object.keys(SHADERS);
