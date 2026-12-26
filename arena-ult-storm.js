// 云雀's level-3 ultimate 「龙卷落天雷」. Interface: see arena-film.js.
// She whirls the staff, a tornado grows under the enemy and carries him up in a spiral while small bolts strike him; at the top the storm holds its
// breath; one gigantic bolt; blue sky. Everything flat and inked: the tornado is made of real ribbons, the clouds and the smoke of drawn puffs, and a
// bolt is a stack of flat shapes (ink, colour, pale, white), so nothing here ever turns into fog.
const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const ramp=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const turnTo=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;

// ---- When (progress k) ----
const LIFT=.165,TOP=.70,HIT=.82;
const RHYTHM=[[0,0],[.133,.125],[.285,.30],[.455,.64],[.515,TOP,'out'],[.545,.72],[.640,.80],[.700,HIT,'in'],[.800,HIT],[1,.93]];
const STRIKES=[.335,.39,.445,.505,.56,.615,.675];   // the small bolts inside the funnel; each stands until the next one comes, so the picture never strobes

// ---- Where ----
const PEAK=4.7,TALL=9.6;                                                        // how high he is carried; how tall the tornado is
const width=h=>.42+1.45*Math.pow(clamp(h,0,1.2),.8)+2.3*Math.pow(clamp(h,0,1.2),3);   // its radius at a share h of the height (the same line is in the shader)
const RAD=Math.PI/180;
// From which side the lens of shot n really looks: the plan may have moved it around a wall.
const lensOf=(g,n,az)=>{const f=g.shots?.[n]?.fix;return clamp(g.theta+g.s*(az*(f?.flip??1)+(f?.az??0))*RAD,-66*RAD,66*RAD);};
export function caster(g,k){
  const {S,T}=g,face=Math.atan2(T.x-S.x,T.z-S.z),up=ramp(.29,.40,k)*.42+ramp(.42,TOP,k)*.55,down=ramp(.822,.848,k);
  // Epilogue: she turns her back on him, towards the lens over her shoulder (see the last shot).
  const lens=lensOf(g,6,60)-g.s*.30;
  const p={x:S.x,y:S.y+up*(1-down),z:S.z,yaw:turnTo(face,lens,ramp(.826,.852,k))};
  if(k<.72)return {...p,clip:'ult',frame:k*100};
  if(k<.80)return {...p,yaw:lensOf(g,4,-46)-44*RAD,clip:'ult_call',frame:(k-.72)*100};   // her close-up, between two cuts: always the half profile with the back of her hand to the lens (seen from the palm, the staff goes through it)
  if(k<=HIT)return {...p,clip:'ult_call',frame:8+(k-.80)*300};   // the staff goes up in the silence
  return {...p,clip:'ult_call',frame:14+(k-HIT)/.11*40};
}
// The spiral: w runs 0..1 from the floor to the eye of the storm.
const ride=k=>clamp((k-LIFT)/(TOP-LIFT));
const orbit=w=>TAU*4.7*Math.pow(w,1.25);
export function foe(g,k){
  const {T,E}=g,w=ride(k);
  if(w<=0){   // still on his feet, leaning against the pull
    const pull=ramp(.09,LIFT,k);
    return {x:T.x,y:T.y,z:T.z,yaw:g.a0,pitch:lerp(-.16,.20,pull),roll:pull*.12*Math.sin(k*190),pivot:0,clip:'hurt'};
  }
  const a=g.a0+orbit(w),y=T.y+PEAK*(.10*ramp(0,.12,w)+.90*Math.pow(w,1.12)),r=.86*width((y-T.y+1.2)/TALL)*ramp(0,.16,w)*(1-ramp(.86,1,w));
  const lie=ramp(0,.14,w);
  if(k<TOP)return {x:T.x+Math.sin(a)*r,y,z:T.z+Math.cos(a)*r,yaw:a+w*9,pitch:lerp(.2,-1.25,lie)+.35*Math.sin(a*.63),roll:lie*.55*Math.sin(a*.41+1),pivot:1.45*lie,clip:'flung',frame:(k*160)%8};
  const end=g.a0+orbit(1)+9,hang=ramp(TOP,.80,k);   // weightless: he turns over as slowly as a leaf
  const lens=lensOf(g,5,40);   // and at last he hangs with his face to the lens of shot 6, arms and legs spread
  if(k<HIT)return {x:lerp(T.x,E.x,hang),y:T.y+PEAK+.25*hang,z:lerp(T.z,E.z,hang),yaw:turnTo(end,lens,hang),pitch:lerp(-1.25,-.30,hang),roll:lerp(.22,-.14*g.s,hang),pivot:1.45,clip:'knock',frame:5+hang*2};
  const fall=clamp((k-HIT)/.11),drop=fall*fall;
  return {x:E.x,y:lerp(T.y+PEAK+.25,E.y,drop),z:E.z,yaw:turnTo(lens,g.a0,ramp(0,.9,fall)),pitch:lerp(-.30,-.5,ramp(0,.8,fall)),roll:-.14*g.s*(1-fall),pivot:1.45*(1-drop),clip:'knock',frame:7-fall};
}

// What the lens follows instead of the man himself: the axis of the spiral, or it would swing with him from side to side three times a second.
const look=(g,k)=>{const f=foe(g,k),q=k<TOP?.2+.2*ramp(.46,.50,k):1;return {...f,x:lerp(g.T.x,f.x,q+(1-q)*ramp(.95,1,ride(k))),z:lerp(g.T.z,f.z,q+(1-q)*ramp(.95,1,ride(k)))};};

// ---- Camera, see SHOTS in arena-cine.js ----
const SHOTS=[
  {k:0,az:-26,d:[5.6,4.9],h:.35,on:1,ly:[3.1,3.6],fov:58,roll:-7,keep:'a',air:2.4,top:1.6,ease:'out'},                      // the staff goes round against the gathering clouds
  {k:.125,az:[10,-4],d:[9.6,10.8],h:[1.0,.5],on:.42,ly:[2.1,3.0],fov:52,roll:[7,-3],keep:'AB',air:2.4,top:.5,ease:'io'},   // the tornado is born
  {k:.30,az:[-46,34],d:[6.6,5.6],h:.7,on:0,ly:1.7,fov:56,roll:[-12,9],keep:'b',rise:.35},                          // inside: he shoots past, higher every time
  {k:.50,az:[-30,50],d:[2.5,1.9],h:[9.9,10.4],on:0,ly:1.2,fov:61,roll:[-20,8],keep:'b',ease:'out'},                // from above, down the throat of the funnel, until everything stops
  {k:.72,az:-46,d:[3.5,2.7],h:2.5,on:1,ly:2.72,fov:32,roll:-4,keep:'f',rise:1,ease:'l',tall:{fwd:.45,d:[4.3,3.5]}},                            // her eyes
  {k:.80,az:36,apart:44,d:[9.2,8.6],h:1.45,on:.46,ly:2.7,fov:60,roll:0,keep:'AB',air:2.4,top:.6,shake:[HIT,.32]},                    // silence, and the bolt
  {rel:1,az:60,apart:32,d:[5.6,4.9],h:[.45,.8],on:.90,ly:[2.35,2.15],fov:57,roll:3,keep:'A',air:2.4,top:.3,ease:'out'}                 // blue sky
];

// Fewer moving pictures asked for: one wide one, high enough for the man on top of the storm.
const still={k:0,az:0,d:14.5,h:2.7,on:.4,ly:3.7,fov:42,roll:0,keep:'AB',top:.4};

// ================================================================ shaders
const NOISE=`
#define TAU 6.2831853
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;
const EDGE='float edge(float d){float w=max(fwidth(d),1e-5);return clamp(d/w+.5,0.,1.);}\n';
const FUNNEL=`uniform vec3 uAt;uniform float uTall,uWide,uT,uBend;
float girth(float h){return (.42+1.45*pow(h,.8)+2.3*h*h*h)*uWide;}
vec3 spine(float h){return uAt+vec3(sin(h*4.6-uT*2.7)*.42*h,h*uTall,cos(h*3.9-uT*2.2)*.34*h)*vec3(uBend,1.,uBend);}`;
const CODE={
  // A ribbon of wind: position = (along, across -1..1, unused), rnd = phase, height, length, spread
  ribbon:{side:2,vs:`attribute vec4 rnd;uniform float uSpin,uGrow,uOut,uBand,uLean,uHole;uniform vec3 uMan;varying vec3 vP;varying float vW;varying float vR;${FUNNEL}
void main(){float s=position.x,v=position.y,h0=rnd.y,len=mix(.8,1.9,rnd.z)*3.14159;
  float h=clamp(h0+(s-.5)*mix(.10,.20,rnd.z),0.,1.15)*uGrow,thin=pow(max(0.,sin(3.14159*pow(s,.8))),.85)*(1.-uOut);
  float w=uBand*(.16+.95*h0)*mix(.7,1.25,rnd.w)*thin,a=rnd.x*TAU+uSpin*mix(1.5,.80,h0)+s*len;
  float r=girth(h)*mix(.84,1.16,fract(rnd.w*7.3+rnd.x))*(1.+uOut*1.7)+v*w*uLean;vec3 c=spine(h);
  // the wind parts between the lens and the man inside, or nobody would see him
  vec3 q=c+vec3(sin(a)*r,0.,cos(a)*r),to=uMan-cameraPosition;float far=clamp(dot(q-cameraPosition,to)/dot(to,to),0.,1.);
  w*=mix(1.,smoothstep(.75,1.9,distance(q,cameraPosition+to*far)),uHole*step(far,.97));
  vP=vec3(s,v,rnd.x*37.+rnd.y*11.);vW=w;vR=len*r;
  gl_Position=projectionMatrix*viewMatrix*vec4(c+vec3(sin(a)*r,v*w*.5,cos(a)*r),1.);}`,
  fs:`uniform vec3 uLight,uMid,uDark,uInk;uniform float uInkW;varying vec3 vP;varying float vW;varying float vR;
void main(){float v=vP.y,half_=max(vW*.5,1e-4),rim=(1.-abs(v))*half_,x=vP.x*vR;
  if(vW<.012)discard;
  // long hairs drawn along the band, each running out into a needle
  float n=vn(vec2(x*.55+vP.z,v*3.2+vP.z*3.)),m=vn(vec2(x*.9+vP.z*2.,v*8.5));
  vec3 c;
  if(!gl_FrontFacing){c=uMid;c=mix(c,mix(uDark,uMid,.35),step(v+(n-.5)*1.1,-.45));c=mix(c,uLight,step(.20,v+(n-.5)*1.3)*step(.30,n+.25*v));
    c=mix(c,vec3(1.),step(.62,v+(m-.5)*.9)*step(.38,n));}
  else{c=mix(uDark,uMid,.42);c=mix(c,uDark*.82,step(v+(n-.5)*1.2,-.18));c=mix(c,uMid,step(.34,v+(n-.5)*1.2));c=mix(c,uLight,step(.60,v+(m-.5)*.8)*step(.40,n));}
  c=mix(c,uInk,step(.82,m)*step(abs(v),.8)*.8);
  c=mix(uInk,c,edge(rim-min(uInkW,half_*.38)));
  gl_FragColor=vec4(c,1.);}`},
  // The far wall of the funnel: gives the ribbons a body to run on
  veil:{side:1,mix:true,order:-2,vs:`uniform float uGrow;varying vec3 vP;${FUNNEL}
void main(){float h=position.y,a=position.x*TAU,r=girth(h*uGrow)*.90;vP=vec3(position.x,h,r);gl_Position=projectionMatrix*viewMatrix*vec4(spine(h*uGrow)+vec3(sin(a)*r,0.,cos(a)*r),1.);}`,
  fs:`uniform vec3 uMid,uDark,uInk;uniform float uSpin,uPow;varying vec3 vP;
void main(){float x=vP.x*TAU+uSpin*.0,q=vP.x*7.-uSpin*7./TAU*mix(1.4,.8,vP.y)-vP.y*4.;q=mod(q,7.);
  float n=vn(vec2(q*1.0,vP.y*22.-q*2.2)),m=vn(vec2(q*2.+9.,vP.y*60.-q*5.));
  float a=edge(n-.36-.22*vP.y)*uPow*smoothstep(1.02,.80,vP.y);vec3 c=mix(uInk,uDark,step(.52,n));c=mix(c,uMid,step(.70,n)*step(.45,m));
  a*=.86;if(a<.01)discard;gl_FragColor=vec4(c*a,a);}`},
  // Drawn puffs: storm clouds, the dust round the foot of the tornado, the smoke. iAt = world, iLook = size, seed, tone (0 storm, 1 smoke, 2 dust), turn
  puff:{side:2,cover:true,vs:`attribute vec3 iAt;attribute vec4 iLook;varying vec2 vP;varying vec3 vL;varying float vD;
void main(){vP=position.xy*2.12;vL=iLook.yzw;vec4 q=viewMatrix*vec4(iAt,1.);vD=iLook.x;float c=cos(iLook.w),s=sin(iLook.w);
  q.xy+=mat2(c,s,-s,c)*vP*iLook.x*(iLook.z<.5?vec2(1.35,1.):iLook.z>1.5?vec2(1.7,.86):vec2(1.));gl_Position=projectionMatrix*q;if(iLook.x<.01)gl_Position=vec4(9.,9.,9.,1.);}`,
  fs:`uniform float uLit,uT;uniform vec3 uDust;varying vec2 vP;varying vec3 vL;varying float vD;
// Round heads melted into one outline; every head carries its own light: y, z = the lit caps, w = the cap that is lit from below by a bolt
vec4 lump(vec2 p,float sd){vec4 f=vec4(-9.);for(int i=0;i<9;i++){float k=float(i),a=k*.7854+sd,r=i==8?.46:.38+.20*h11(k+sd*7.);
    vec2 c=i==8?vec2(0.,-.02):vec2(cos(a)*.52,sin(a)*.34)*(.74+.4*h11(k*3.1+sd));c.y+=.05;vec2 q=p-c,L=vec2(-.42,.91)*r;
    f=max(f,vec4(r-length(q),r*.86-length(q-L*.20),r*.58-length(q-L*.42),r*.62-length(q+vec2(.1,.95)*r*.36)));}return f;}
void main(){float sd=floor(vL.x*61.);vec4 h=lump(vP,sd);float f=h.x;if(f<0.)discard;
  float ink=.066/max(vD,.35),n=(vn(vP*3.1+sd)-.5)*.09,a1=edge(h.y+n),a2=edge(h.z+n);vec3 c;
  if(vL.y<.5){c=mix(vec3(.085,.075,.20),vec3(.15,.145,.33),a1);c=mix(c,vec3(.255,.265,.50),a2);
    c=mix(c,vec3(.45,.27,.90),edge(h.w+.06+n)*uLit);c=mix(c,vec3(.88,.80,1.),edge(h.w-.05+n)*uLit);}
  else if(vL.y<1.5){c=mix(vec3(.24,.21,.32),vec3(.42,.39,.52),a1);c=mix(c,vec3(.66,.63,.74),a2);}
  else{c=mix(uDust*vec3(.62,.60,.74),uDust,a1);c=mix(c,min(vec3(1.),uDust*1.16+.05),a2);}
  c=mix(vL.y>1.5?uDust*vec3(.34,.30,.40):vec3(.045,.038,.10),c,edge(f-ink*(vL.y>1.5?.6:1.)));
  gl_FragColor=vec4(c,clamp(f/max(fwidth(f),1e-5),0.,1.));}`},
  // Lightning. position = a corner of the path, aPrev / aNext its neighbours, aUV = side, way along (0..1), layer, width
  bolt:{side:2,mix:true,order:26,vs:`attribute vec3 aPrev,aNext;attribute vec4 aUV;uniform vec3 uShift;uniform float uW,uOut,uSeed;varying vec4 vP;
void main(){vec3 p=position,d0=p-aPrev,d1=aNext-p;p+=uShift*aUV.y;vec3 see=normalize(cameraPosition-p);d0=length(d0)<1e-4?d1:d0;d1=length(d1)<1e-4?d0:d1;d0=normalize(d0);d1=normalize(d1);
  vec3 n0=normalize(cross(d0,see)+1e-5),n1=normalize(cross(d1,see)+1e-5),n=normalize(n0+n1+1e-5);float mitre=1./max(.62,dot(n,n0));
  // it dies in beads: thin places first
  float eat=clamp(1.+.55*vn(vec2(aUV.y*17.+uSeed,uSeed))-uOut*1.75,0.,1.),w=aUV.w*uW*eat;
  if(aUV.z<.5)w=(w*2.2+.55*step(.01,w)*uW)*eat;else if(aUV.z<1.5)w=w*1.14+.05*step(.012,w);else if(aUV.z>2.5)w*=aUV.z>3.5?.32:.62;
  vP=vec4(aUV.xyz,eat);gl_Position=projectionMatrix*viewMatrix*vec4(p+n*mitre*w*aUV.x,1.);}`,
  fs:`uniform vec3 uColor,uPale,uInk;uniform float uGrow;varying vec4 vP;
void main(){if(vP.y>uGrow||vP.w<=.001)discard;float l=vP.z;
  if(l<.5){float a=1.-abs(vP.x);gl_FragColor=vec4(uColor*a*a*.62*vP.w,0.);return;}
  gl_FragColor=vec4(l<1.5?uInk:l<2.5?uColor:l<3.5?uPale:vec3(1.),1.);}`},
  // A drawn star behind the struck man: he stands black in front of it
  star:{side:2,order:4,vs:`uniform vec3 uAt;uniform float uSize,uBack;varying vec2 vP;
void main(){vP=position.xy*2.;vec4 q=viewMatrix*vec4(uAt+normalize(uAt-cameraPosition)*uBack,1.);q.xy+=vP*uSize;gl_Position=projectionMatrix*q;}`,
  fs:`uniform vec3 uColor,uPale,uInk;uniform float uSeed,uN,uAge,uDisc;varying vec2 vP;
float star(vec2 p,float n,float sd,float len,float fat){float a=atan(p.y,p.x)/TAU*n,b=-9.;for(int i=-1;i<=1;i++){float c=floor(a)+float(i),m=mod(c,n),g=(c+.5+(h11(m+sd)-.5)*.6)/n*TAU,L=len*(mod(m,2.)<.5?mix(.74,1.,h11(m*1.7+sd)):mix(.40,.62,h11(m*2.3+sd)));
    vec2 d=vec2(cos(g),sin(g));float al=dot(p,d),pe=abs(d.x*p.y-d.y*p.x);b=max(b,min(al,1.)*0.+fat*(1.-al/L)-pe);}return b;}
void main(){float n=uN,s=uSeed,f=star(vP,n,s,1.,.20),f1=star(vP,n,s,.93,.165),f2=star(vP,n,s,.78,.135),f3=max(star(vP,n,s,.62,.125),uDisc-length(vP*vec2(1.,.92))),hole=length(vP)-uAge*1.15+.10*vn(vP*6.+s);
  if(f<0.||hole<0.)discard;vec3 c=uInk;c=mix(c,uColor,edge(f1));c=mix(c,uPale,edge(f2));c=mix(c,vec3(1.),edge(f3));c=mix(c,uInk,1.-edge(hole-.03*step(.01,uAge)));gl_FragColor=vec4(c,1.);}`},
  // What the wind has picked up. iR = phase, height, spread, speed; iS = scale and tone
  litter:{side:0,vs:`attribute vec4 iR,iS;attribute float aHull;uniform float uSpin,uClimb,uGrow,uOut;varying vec3 vN;varying vec2 vK;${FUNNEL}
vec3 turn(vec3 v,vec3 k,float a){return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a));}
void main(){float h=fract(iR.y+uClimb*iR.w)*uGrow*.95,a=iR.x*TAU+uSpin*mix(.7,1.25,iR.w)*mix(1.4,.85,h),r=girth(h)*mix(.55,1.35,iR.z)*(1.+uOut*2.6);
  float fade=smoothstep(0.,.07,h)*smoothstep(.98,.86,h)*(1.-smoothstep(.55,1.,uOut));vec3 k=normalize(vec3(sin(iR.x*91.),cos(iR.y*57.),sin(iR.z*73.)+.3));float q=uSpin*(.6+iR.z)+iR.y*40.;
  vec3 p=position*iS.xyz+normalize(position/max(iS.xyz,vec3(.01)))*aHull*.035;p=turn(p,k,q)*fade;vN=turn(normalize(normal/max(iS.xyz,vec3(.01))),k,q);vK=vec2(aHull,iS.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(spine(h)+vec3(sin(a)*r,uOut*uOut*-1.5,cos(a)*r)+p,1.);}`,
  fs:`uniform vec3 uC0,uC1,uC2;varying vec3 vN;varying vec2 vK;
void main(){if(vK.x>.5){gl_FragColor=vec4(.05,.04,.10,1.);return;}float l=dot(normalize(vN),normalize(vec3(-.42,.80,.45)));vec3 c=vK.y<.5?uC0:vK.y<1.5?uC1:uC2;
  c*=l>.45?vec3(1.12):l>-.1?vec3(.86,.85,.95):vec3(.52,.50,.70);gl_FragColor=vec4(min(c,vec3(1.)),1.);}`},
  // Night falls on the stage, not on the cast: multiplied into the picture after the scenery and before the marked figures
  night:{side:2,dark:true,order:480,vs:`varying vec3 vD;void main(){vec2 p=position.xy*2.;vD=transpose(mat3(viewMatrix))*vec3(p.x/projectionMatrix[0][0],p.y/projectionMatrix[1][1],-1.);gl_Position=vec4(p,1.,1.);}`,
  fs:`uniform float uPow,uT;varying vec3 vD;
void main(){vec3 d=normalize(vD);float y=d.y,a=atan(d.x,d.z);
  float bank=vn(vec2(a*3.+uT*.10,y*9.))*.6+vn(vec2(a*7.-uT*.16,y*21.))*.4,z=smoothstep(-.12,.55,y+(bank-.5)*.22);
  vec3 c=z<.18?vec3(.47,.47,.74):z<.40?vec3(.34,.33,.62):z<.68?vec3(.235,.22,.50):vec3(.16,.14,.38);
  gl_FragColor=vec4(mix(vec3(1.),c,uPow),1.);}`},
  // The clouds open: a shaft of cold light with hard edges, down on whoever hangs in it
  shaft:{side:2,mix:true,order:8,vs:`uniform vec3 uAt;uniform float uR,uH;varying vec3 vP;
void main(){vec3 to=cameraPosition-uAt;vec3 r=normalize(vec3(to.z,0.,-to.x)+1e-5);float y=position.y+.5;vP=vec3(position.x*2.,y,position.z);
  vec3 p=position.z<.5?uAt+r*vP.x*uR*mix(1.,.62,y)+vec3(0.,y*uH,0.):uAt+vec3(position.x*2.*uR*1.06,.06,position.y*2.*uR*1.06);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fs:`uniform float uPow,uT;varying vec3 vP;
void main(){vec3 o;if(vP.z<.5){float x=abs(vP.x),n=vn(vec2(vP.x*5.+uT*.3,1.))*.5+vn(vec2(vP.x*13.-uT*.4,4.))*.5;
    o=vec3(.40,.38,.78)*.34*edge(1.-x)+vec3(.55,.55,.95)*.26*edge(.72-x+(n-.5)*.25)+vec3(.8,.85,1.)*.30*edge(.34-x+(n-.5)*.35);o*=smoothstep(-.05,.10,vP.y)*.5+.5;}
  else{float r=length(vec2(vP.x,vP.y*2.-1.));if(r>1.)discard;o=vec3(.45,.43,.85)*.5*edge(1.-r)+vec3(.6,.65,1.)*.35*edge(.66-r);}
  gl_FragColor=vec4(o*uPow,0.);}`}
};
const css=(T,c)=>{const q=new T.Color().set(c).getRGB(new T.Color(),T.SRGBColorSpace);return new T.Vector3(q.r,q.g,q.b);};
const WIND={ribbon:['#e6fbff','#7cc9f6','#3a63bd','#0e1238'],dust:{port:'#cbb79f',desert:'#d9b983',snow:'#dce8f8'}};
const LITTER={port:['#c98b4e','#8a5530','#5fae5c'],desert:['#d9a45a','#b0713a','#7f9a45'],snow:['#c4f0ff','#ffffff','#7cc4ee']};

// ================================================================ the set: built once, lent to whoever films, never thrown away (so nothing is compiled twice)
function buildSet(T,scene,low){
  let seed=11;const rnd=()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};
  const root=new T.Group();root.name='storm';scene.add(root);
  const material=(kind,values={})=>{
    const d=CODE[kind],u={};for(const [,type,names] of (d.vs+d.fs).matchAll(/uniform\s+(\w+)\s+([^;]+);/g))for(const n of names.split(','))u[n]={value:type==='float'?0:new T.Vector3()};
    for(const k in values)if(u[k])u[k].value=values[k];
    return new T.ShaderMaterial({name:'storm-'+kind,vertexShader:NOISE+d.vs,fragmentShader:NOISE+EDGE+d.fs,uniforms:u,side:[T.FrontSide,T.BackSide,T.DoubleSide][d.side],transparent:Boolean(d.mix),depthWrite:!d.mix&&!d.dark,depthTest:!d.dark,
      alphaToCoverage:Boolean(d.cover),premultipliedAlpha:true,...(d.mix?{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}:d.dark?{blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor}:{blending:T.NoBlending})});
  };
  const add=(geometry,kind,values)=>{const m=new T.Mesh(geometry,material(kind,values));m.name='storm-'+kind;m.frustumCulled=false;m.renderOrder=CODE[kind].order||0;m.visible=false;m.userData.noInk=true;root.add(m);m.u=m.material.uniforms;return m;};
  const attr=(a,n,dynamic)=>{const b=new T.InstancedBufferAttribute(a,n);if(dynamic)b.setUsage(T.DynamicDrawUsage);return b;};
  // ---- wind
  const windColours=()=>{const [l,m,d,i]=WIND.ribbon.map(c=>css(T,c));return {uLight:l,uMid:m,uDark:d,uInk:i};};
  function ribbons(n,from=0,to=1){
    const SEG=low?18:30,pos=[],r=[],idx=[];
    for(let i=0;i<n;i++){const q=[rnd(),from+(to-from)*(i+.2+.6*rnd())/n,rnd(),rnd()],o=pos.length/3;
      for(let j=0;j<=SEG;j++)for(const v of [-1,1]){pos.push(j/SEG,v,0);r.push(...q);}
      for(let j=0;j<SEG;j++){const a=o+j*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('rnd',new T.Float32BufferAttribute(r,4));g.setIndex(idx);return g;
  }
  const wall=new T.BufferGeometry();{const pos=[],idx=[],X=40,Y=20;for(let y=0;y<=Y;y++)for(let x=0;x<=X;x++)pos.push(x/X,y/Y,0);for(let y=0;y<Y;y++)for(let x=0;x<X;x++){const a=y*(X+1)+x;idx.push(a,a+1,a+X+1,a+1,a+X+2,a+X+1);}wall.setAttribute('position',new T.Float32BufferAttribute(pos,3));wall.setIndex(idx);}
  const funnel=add(ribbons(low?13:22),'ribbon',{...windColours(),uTall:TALL,uWide:1,uBand:1.25,uLean:.22,uInkW:.030,uBend:1});
  const veil=add(wall,'veil',{...windColours(),uTall:TALL,uWide:1,uBend:1});
  const breeze=add(ribbons(low?4:7,.02,.95),'ribbon',{...windColours(),uTall:1.5,uWide:.36,uBand:.26,uLean:.1,uInkW:.016,uBend:.3});   // the updraught round her own feet
  // ---- puffs
  const PUFFS=low?64:104,at=new Float32Array(PUFFS*3),look=new Float32Array(PUFFS*4),quad=new T.PlaneGeometry(1,1),puffGeo=new T.InstancedBufferGeometry();
  puffGeo.index=quad.index;puffGeo.setAttribute('position',quad.attributes.position);puffGeo.setAttribute('iAt',attr(at,3,true));puffGeo.setAttribute('iLook',attr(look,4,true));puffGeo.instanceCount=PUFFS;
  const puffs=add(puffGeo,'puff',{uDust:css(T,WIND.dust.port)});
  // ---- litter: flat boxes (planks), lumps or splinters of ice, all with an ink hull
  function litterGeo(stage){
    const base=stage==='port'?new T.BoxGeometry(1,.16,.30):stage==='snow'?new T.OctahedronGeometry(.5,0).scale(1,.42,.42):new T.IcosahedronGeometry(.5,0).scale(1,.7,.8),b=base.index?base.toNonIndexed():base;
    b.computeVertexNormals();const n=b.attributes.position.count,p=b.attributes.position.array,q=b.attributes.normal.array,pos=new Float32Array(n*6),nor=new Float32Array(n*6),hull=new Float32Array(n*2),idx=[];
    pos.set(p);pos.set(p,n*3);nor.set(q);nor.set(q,n*3);hull.fill(1,n);for(let i=0;i<n;i+=3)idx.push(i,i+1,i+2,n+i,n+i+2,n+i+1);
    const N=low?22:46,R=new Float32Array(N*4),S=new Float32Array(N*4);for(let i=0;i<N;i++){R.set([rnd(),rnd(),rnd(),.6+.8*rnd()],i*4);const z=(i%6===0?.95:.30+.34*rnd())*(stage==='port'?1:.8);S.set([z*(.7+.6*rnd()),z,z*(.7+.5*rnd()),i%3],i*4);}
    const g=new T.InstancedBufferGeometry();g.setIndex(idx);g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('aHull',new T.BufferAttribute(hull,1));g.setAttribute('iR',attr(R,4));g.setAttribute('iS',attr(S,4));g.instanceCount=N;return g;
  }
  const litter=add(litterGeo('port'),'litter',{uTall:TALL,uWide:1,uBend:1});litter.stage='port';
  const night=add(quad,'night');scene.add(night);   // beside the root, which is marked to stand in front: the night belongs behind the cast
  night.onBeforeRender=(_,__,camera)=>{set.cam=camera;};
  const beam=new T.BufferGeometry();beam.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,-.5,.5,0,.5,.5,0,-.5,-.5,1,.5,-.5,1,-.5,.5,1,.5,.5,1],3));beam.setIndex([0,1,2,1,3,2,4,5,6,5,7,6]);
  const shaft=add(beam,'shaft');
  // ---- lightning
  function crooked(a,b,n,amp){   // midpoint displacement: big kinks first, small ones on top
    let pts=[a,b];while(pts.length<n){const out=[pts[0]];for(let i=1;i<pts.length;i++){const p=pts[i-1],q=pts[i],l=Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z),k=amp*l,t=.36+.28*rnd();
      out.push({x:lerp(p.x,q.x,t)+(rnd()-.5)*k,y:lerp(p.y,q.y,t)+(rnd()-.5)*k*.5,z:lerp(p.z,q.z,t)+(rnd()-.5)*k},q);}pts=out;}
    return pts;
  }
  // via: points it has to pass; forks: how many branches leave it; lie: branches stay on the floor
  function strike(via,{w=.12,forks=5,reach=2.4,amp=.55,nodes=9,taper=.35,lie=false}={}){
    const paths=[],lay=(pts,w0,w1,s0,s1)=>paths.push({pts,w0,w1,s0,s1});let trunk=[via[0]];
    for(let i=1;i<via.length;i++)trunk=trunk.concat(crooked(via[i-1],via[i],nodes,amp).slice(1));
    lay(trunk,w,w*taper,0,1);
    const N=trunk.length;
    for(let i=0;i<forks;i++){const j=1+Math.floor((N-3)*(i+.2+.6*rnd())/forks),p=trunk[j],d=trunk[Math.min(N-1,j+2)],a=rnd()*TAU,L=reach*(.55+.75*rnd())*(1-.35*j/N),s=j/(N-1);
      const l=Math.hypot(d.x-p.x,d.y-p.y,d.z-p.z)||1,out={x:p.x+((d.x-p.x)/l*.55+Math.cos(a)*.95)*L,y:lie?p.y:p.y+((d.y-p.y)/l*.75+(rnd()-.45)*.5)*L,z:p.z+((d.z-p.z)/l*.55+Math.sin(a)*.95)*L};
      const twig=crooked(p,out,6,amp*.95),e=Math.min(1,s+.22);lay(twig,w*lerp(.62,.34,rnd()),0,s,e);
      if(rnd()<.75){const q=twig[2+Math.floor(rnd()*2)],b=rnd()*TAU,M=L*.55;lay(crooked(q,{x:q.x+Math.cos(b)*M+(out.x-p.x)*.3,y:lie?q.y:q.y-M*.55*rnd()+(out.y-p.y)*.25,z:q.z+Math.sin(b)*M+(out.z-p.z)*.3},4,amp),w*.24,0,s+.08,e+.08);}}
    const pos=[],prev=[],next=[],uv=[],idx=[];
    for(let layer=0;layer<5;layer++)for(const {pts,w0,w1,s0,s1} of paths){const n=pts.length,o=pos.length/3;
      for(let i=0;i<n;i++){const p=pts[i],a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)],t=i/(n-1);for(const v of [-1,1]){pos.push(p.x,p.y,p.z);prev.push(a.x,a.y,a.z);next.push(b.x,b.y,b.z);uv.push(v,lerp(s0,s1,t),layer,lerp(w0,w1,t));}}
      for(let i=0;i<n-1;i++){const q=o+i*2;idx.push(q,q+1,q+2,q+1,q+3,q+2);}}
    const g=new T.BufferGeometry();for(const [k,a,n] of [['position',pos,3],['aPrev',prev,3],['aNext',next,3],['aUV',uv,4]])g.setAttribute(k,new T.Float32BufferAttribute(a,n));g.setIndex(idx);return g;
  }
  const VIOLET={uColor:css(T,'#7a3dff'),uPale:css(T,'#dcc8ff'),uInk:css(T,'#150733')},CYAN={uColor:css(T,'#1fa2ff'),uPale:css(T,'#c9f4ff'),uInk:css(T,'#081a3c')};
  const bolts=[];
  // life: seconds it stands; out: seconds it takes to fall apart; grow: seconds from the sky to the ground
  function bolt(via,{life=.12,out=.14,grow=.03,colours=CYAN,power=1,to=null,...shape}={}){   // to: a moving point its lower end stays with
    let b=bolts.find(q=>!q.on);if(!b){if(bolts.length>=(low?7:14))return null;b={mesh:add(new T.BufferGeometry(),'bolt')};bolts.push(b);}
    b.mesh.geometry.dispose();b.mesh.geometry=strike(via,shape);const u=b.mesh.u;for(const k in colours)u[k].value=colours[k];u.uSeed.value=rnd()*50;u.uOut.value=0;u.uGrow.value=.3;
    Object.assign(b,{on:true,age:0,life,out,grow,power,to,end:via[via.length-1]});b.mesh.visible=true;pose(b);return b;
  }
  function pose(b){const u=b.mesh.u,t=b.age;if(b.to)u.uShift.value.set(b.to.x-b.end.x,b.to.y-b.end.y,b.to.z-b.end.z);else u.uShift.value.set(0,0,0);u.uGrow.value=b.grow?clamp(.25+t/b.grow,0,1.3):1.3;u.uW.value=b.power*(t<.10?lerp(1.55,1,t/.10):lerp(1,.86,clamp((t-.1)/Math.max(.05,b.life-.1))));u.uOut.value=clamp((t-b.life)/b.out);}
  function runBolts(dt){runStars(dt);for(const b of bolts)if(b.on){b.age+=dt;if(b.age>=b.life+b.out){b.on=false;b.mesh.visible=false;}else pose(b);}}
  const stars=[];
  function star(at,size,{life=.16,out=.10,back=1.1,n=14,disc=0,colours=CYAN}={}){
    let b=stars.find(q=>!q.on);if(!b){if(stars.length>3)return;b={mesh:add(quad,'star')};stars.push(b);}
    const u=b.mesh.u;for(const k in colours)u[k].value=colours[k];u.uAt.value.set(at.x,at.y,at.z);u.uBack.value=back;u.uN.value=n;u.uDisc.value=disc;u.uSeed.value=Math.floor(rnd()*90);u.uAge.value=0;u.uSize.value=size*.7;Object.assign(b,{on:true,age:0,life,out,size});b.mesh.visible=true;
  }
  function runStars(dt){for(const b of stars)if(b.on){b.age+=dt;const t=b.age;if(t>=b.life+b.out){b.on=b.mesh.visible=false;continue;}b.mesh.u.uSize.value=b.size*(t<.05?lerp(.7,1.06,t/.05):1+.03*Math.sin(t*40));b.mesh.u.uAge.value=clamp((t-b.life)/b.out);}}
  const all=[funnel,veil,breeze,puffs,litter,night,shaft];
  const set={
    root,funnel,veil,breeze,puffs,litter,night,shaft,bolt,star,runBolts,at,look,PUFFS,VIOLET,CYAN,rnd,
    spin:0,climb:0,age:0,cold:2,
    // Behind the splash card: everything once, far below the floor, so that no shader is compiled in the middle of the film.
    warm(){if(this.cold--===2){for(const m of [veil,litter,shaft]){m.visible=true;m.u.uAt.value.set(0,-60,0);if(m.u.uGrow)m.u.uGrow.value=.2;}star({x:0,y:-60,z:0},.1,{life:0,out:.01});bolt([{x:0,y:-61,z:0},{x:0,y:-60,z:0}],{life:0,out:.01,forks:1});}else for(const m of [veil,litter,shaft])m.visible=false;},
    smoke:[],used:0,
    stage(id){const s=LITTER[id]?id:'port';puffs.u.uDust.value=css(T,WIND.dust[s]);if(litter.stage!==s){litter.geometry.dispose();litter.geometry=litterGeo(s);litter.stage=s;}LITTER[s].forEach((c,i)=>{litter.u['uC'+i].value=css(T,c);});},
    puff(x,y,z,size,seed,tone=0,turn=0){if(this.used>=PUFFS)return;const i=this.used++;at.set([x,y,z],i*3);look.set([Math.max(0,size),seed,tone,turn],i*4);},
    flushPuffs(){for(let i=this.used;i<PUFFS;i++)look[i*4]=0;puffGeo.attributes.iAt.needsUpdate=puffGeo.attributes.iLook.needsUpdate=true;puffs.visible=this.used>0;this.used=0;},
    hide(){for(const m of all)m.visible=false;for(const b of [...bolts,...stars]){b.on=false;b.mesh.visible=false;}this.spin=this.climb=this.age=this.used=0;this.smoke.length=0;}
  };
  return set;
}
const shelf=[];
function borrow(v){   // a set of its own for each storm, in case two of them whirl at once
  return v.prop('set',()=>{const scene=v.A?.root.parent||v.m.root.parent;let s=shelf.find(q=>!q.lent&&q.scene===scene);if(!s){s={scene,rig:buildSet(v.THREE,scene,v.low)};shelf.push(s);}
    for(const o of [s.rig.root,s.rig.night])if(!scene.children.includes(o))scene.children.push(o);   // a replay of the studio has a list of things of its own; without this it would show no storm at all
    s.lent=true;s.set=false;s.hit=undefined;s.suns=null;s.word=null;s.shock=s.crawl=s.again=s.lit=0;s.trailing=false;s.whirl=undefined;s.inked=false;s.rig.hide();s.kill=()=>{s.rig.hide();s.lent=false;for(const f of s.undo||[])f();s.undo=null;};s.undo=[];return s;});
}

// ---- The ends of the staff, from the mesh itself: its two farthest vertices; the orb and its rings are the end with more of them, whatever pose she is in
function staffOf(v,m){
  const g=m?.glb;if(!g)return null;
  if(g.staffEnds===undefined){
    g.staffEnds=null;const w=g.root.getObjectByName('TripoStaff');if(w){
      const p=new v.THREE.Vector3(),list=[];w.updateWorldMatrix(true,true);w.traverse(o=>{if(!o.isMesh||o.userData.ink)return;const n=o.geometry.attributes.position.count;for(let i=0;i<n;i++){o.getVertexPosition(i,p).applyMatrix4(o.matrixWorld);list.push([o,i,p.x,p.y,p.z]);}});
      const far=(x,y,z)=>list.reduce((a,b)=>Math.hypot(b[2]-x,b[3]-y,b[4]-z)>Math.hypot(a[2]-x,a[3]-y,a[4]-z)?b:a);
      if(list.length){const a=far(...list[0].slice(2)),b=far(a[2],a[3],a[4]),L=Math.hypot(a[2]-b[2],a[3]-b[3],a[4]-b[4]),near=p=>list.filter(q=>Math.hypot(q[2]-p[2],q[3]-p[3],q[4]-p[4])<L*.25).length;g.staffEnds=near(a)>near(b)?[a,b]:[b,a];}}
  }
  if(!g.staffEnds)return null;const q=new v.THREE.Vector3();
  const [head,foot]=g.staffEnds.map(([o,i])=>{o.updateWorldMatrix(true,false);if(o.isSkinnedMesh)o.skeleton.update();o.getVertexPosition(i,q).applyMatrix4(o.matrixWorld);return {x:q.x,y:q.y,z:q.z};});
  // the orb sits a little below the point
  return {head,foot,orb:{x:lerp(head.x,foot.x,.13),y:lerp(head.y,foot.y,.13),z:lerp(head.z,foot.z,.13)}};
}
// Hair and skirt in rising air: an upward push instead of the springs of arena-tripo.js (they rest while a film runs), in the frame of the body mesh.
function updraught(v,m,power,time){
  const s=m?.glb?.tripoSway;if(!s||power<=0)return;const q=new v.THREE.Vector3();
  for(const [kind,k,f] of [['hair',.17,9],['cloth',.20,11]]){q.set(Math.sin(time*f)*.12,k*(1+.18*Math.sin(time*f*1.7+1)),Math.cos(time*f*.8)*.10).multiplyScalar(power).applyMatrix3(s.m3);s.uniforms[kind].value.copy(q);}
}
// Where a point of the world is on the screen (-1..1), for effects that are drawn on the glass.
function aim(rig,p){const c=rig.cam;if(!c)return {cx:0,cy:0};const q=c.position.clone().set(p.x,p.y,p.z).project(c);return {cx:clamp(q.x,-.9,.9),cy:clamp(q.y,-.7,.7)};}
const spot=(p,y=0)=>({x:p.x,y:p.y+y,z:p.z});

// ---- The ring of clouds. open: how far the eye has opened, power: how far they have gathered, blow: how far the bolt has thrown them out
function clouds(rig,C,{power,open=0,blow=0,lit=0,time,calm}){
  if(power<=0||blow>=1)return;const n=rig.PUFFS>70?46:28;
  for(let i=0;i<n;i++){
    const ring=i%3,a=i*2.39996+time*(calm?.05:.34-.07*ring)*(1+.4*(1-open)),seed=(i*.618034)%1,far=1-power;
    const r=(1.6+ring*2.7+seed*1.5)*(1+far*1.3)+open*(3.4-ring*.4)+blow*(9+seed*7),y=C.y+9.5+ring*.75+seed*1.0+far*2.5+blow*2.5+.12*Math.sin(time*1.3+i);
    const size=(1.55+1.25*((i*.377)%1)+ring*.45)*Math.min(1,power*1.7-seed*.7)*(1-blow*blow);
    if(size>.05)rig.puff(C.x+Math.sin(a)*r,y,C.z+Math.cos(a)*r,size,seed,0,(seed-.5)*.5);
  }
  rig.puffs.u.uLit.value=lit;
}
// Dust that runs round the foot of the tornado.
function skirt(rig,C,power,spin,calm){
  if(power<=0)return;const n=rig.PUFFS>70?14:9;
  for(let i=0;i<n;i++){const s=(i*.618034)%1,a=i/n*TAU+spin*.62,r=(.75+1.05*s)*(.55+.45*power),y=C.y+.12+.45*s*(.6+.4*Math.sin(spin*.7+i*2.1));
    rig.puff(C.x+Math.sin(a)*r,y,C.z+Math.cos(a)*r,(.26+.52*((i*.377)%1))*power,s,2,(s-.5)*.5);}
}
function smoke(rig,p,dt,on){   // from the struck man
  for(const q of rig.smoke){q.t+=dt;q.y+=dt*(1.4+2.2*q.t);q.x+=q.vx*dt;q.z+=q.vz*dt;}
  while(rig.smoke.length&&rig.smoke[0].t>.95)rig.smoke.shift();
  if(on){rig.puffIn=(rig.puffIn||0)-dt;if(rig.puffIn<=0){rig.puffIn=.075;const r=rig.rnd;rig.smoke.push({x:p.x+(r()-.5)*.7,y:p.y+1.9+(r()-.5)*.6,z:p.z+(r()-.5)*.6,vx:(r()-.5)*.7,vz:(r()-.5)*.5,t:0,s:r(),k:.17+.20*r()});}}
  for(const q of rig.smoke){const t=q.t/.95;rig.puff(q.x,q.y,q.z,q.k*(.5+1.5*Math.sqrt(t))*(1-t*t*t),q.s,1,t*1.4+q.s*6);}
}

// ================================================================ the wind-up, .8 s: the camera of the fight still runs, so everything is big and simple
export function flight(v){
  if(v.phase!=='ready')return;
  const {fx,m,p,t,dt,calm,once,say}=v,s=borrow(v),rig=s.rig,q=p.pendingSkill;if(!q)return;
  const T=q.windup||.8,w=clamp(t/T),C={x:q.cx,y:Math.max(0,p.y),z:q.cz},time=rig.age+=dt;
  if(!s.set){s.set=true;rig.stage(null);}
  if(rig.cold>0)rig.warm();
  const speed=calm?.35:1;rig.spin+=dt*(5+9*w)*speed;
  fx.front(m.root);
  Object.assign(rig.night,{visible:true});rig.night.u.uPow.value=.72*ramp(.02,.75,w);rig.night.u.uT.value=time;
  const g=ramp(.10,.65,w);
  Object.assign(rig.breeze,{visible:g>0});const b=rig.breeze.u;b.uAt.value.set(p.x,p.y+.05,p.z);b.uSpin.value=rig.spin*1.15;b.uGrow.value=g;b.uOut.value=0;b.uT.value=time;
  // under the marked circle the air begins to turn
  const f=rig.funnel.u;rig.funnel.visible=w>.35;f.uAt.value.set(C.x,C.y+.04,C.z);f.uSpin.value=rig.spin*.7;f.uGrow.value=.16+.05*w;f.uWide.value=2.1;f.uOut.value=1-ramp(.35,1,w)*.62;f.uT.value=time;f.uTall.value=TALL;
  skirt(rig,C,ramp(.45,1,w)*.6,rig.spin*.6,calm);
  skirt(rig,p,ramp(.25,.8,w)*.75,rig.spin,calm);
  rig.flushPuffs();rig.runBolts(dt);fx.front(rig.root);
  s.undo.length||s.undo.push(()=>{fx.front(m.root,false);fx.front(rig.root,false);});
  updraught(v,m,ramp(.2,.9,w),time);
  const e=staffOf(v,m);if(e){const h=v.prop('orb',()=>fx.glow({at:e.orb,size:1.5,color:'#26b8ff',core:'#e6fdff',life:Infinity,power:.9}));h.move(e.orb);}
  once('wind',.01,()=>say('whirl'));once('charge',.22,()=>say('charge',{level:2}));once('low',.5,()=>say('whirl'));
}

// ================================================================ the film
function draw(v){
  const {fx,c,k,t,dt,g,T,S,cast,foe:F,A,B,others,once,calm,say,low}=v,s=borrow(v),rig=s.rig,time=rig.age+=dt;
  if(!s.set){
    s.set=true;rig.stage(g.stage);
    // sun and light shafts are transparent and would shine through the night: off the set until the bolt has cleared the sky
    const suns=[],steam=[];s.scene.traverse(o=>{if(!o.visible||!(o.isMesh||o.isSprite))return;if(o.renderOrder===-5||o.renderOrder===-9)suns.push(o);else if(o.isMesh&&o.geometry.type==='SphereGeometry'&&o.material.transparent&&!o.material.depthWrite&&o.geometry.parameters.widthSegments===8)steam.push(o);});   // steam: over the hot spring of the snow stage; the storm has blown it away
    for(const o of [...suns,...steam])o.visible=false;s.suns=suns;
    // a snowflake right in front of the lens is a big white square: smaller ones for the film
    s.scene.traverse(o=>{if(o.isPoints&&o.material.isPointsMaterial&&o.material.sizeAttenuation&&o.material.size<.3){const m=o.material,was=m.size;m.size=was*.5;s.undo.push(()=>{m.size=was;});}});
    s.undo.push(()=>{for(const o of [...suns,...steam])o.visible=true;});
    s.undo.push(()=>{for(const m of [A,B,...others])if(m)fx.front(m.root,false);fx.front(rig.root,false);});
  }
  if(k>=HIT&&s.suns){for(const o of s.suns)o.visible=true;s.suns=null;}
  for(const m of [A,B,...others])if(m)fx.front(m.root);
  for(const m of [B,...others])if(m?.iceFx)m.iceFx.visible=false;   // the frost of the slowdown belongs to the fight
  const hitAt=t-(s.hit??=k>=HIT?t:Infinity),struck=k>=HIT,after=struck?hitAt:-1;   // seconds since the bolt
  if(k<HIT)s.hit=undefined;

  // ---- how strong everything is
  const grow=ramp(.135,.30,k),storm=ramp(.15,.45,k),hush=ramp(.688,.712,k),speed=(calm?.35:1)*(k<.72?(6+13*storm)*(1-hush):0);
  rig.spin+=dt*speed;rig.climb+=dt*speed*.035;
  const release=k>HIT?clamp((k-HIT)/.11):0,blow=struck?1-Math.pow(1-clamp((after-.03)/.75),2):0;

  // ---- night and light
  const dark=.72+.36*ramp(0,.12,k);
  rig.night.visible=release<.35;rig.night.u.uPow.value=dark*(1-ramp(.02,.35,release));rig.night.u.uT.value=time;
  const open=ramp(.70,.80,k);
  rig.shaft.visible=k>.705&&!struck;rig.shaft.u.uPow.value=open*.62;rig.shaft.u.uAt.value.set(F.x,T.y+.02,F.z);rig.shaft.u.uR.value=lerp(1.0,2.1,open);rig.shaft.u.uH.value=26;rig.shaft.u.uT.value=time;

  // cineMood has just dimmed the lamps for the old films: here the night is painted on the scenery, so the figures may keep their light
  const L=s.lamps??=(()=>{const q={hemi:s.scene.children.find(o=>o.isHemisphereLight),sun:s.scene.children.find(o=>o.isDirectionalLight),spot:s.scene.children.find(o=>o.isPointLight)},c=q.spot?.color.getHex();if(q.spot)s.undo.push(()=>q.spot.color.setHex(c));return q;})();
  const hot=struck?Math.exp(-after*5):(s.lit||0)*.8;
  if(L.hemi)L.hemi.intensity=1.5;if(L.sun)L.sun.intensity=1.9;
  if(L.spot){L.spot.color.set(struck?'#b48cff':'#6fd0ff');L.spot.position.set(F.x,F.y+3.4,F.z+1.8);L.spot.intensity=30+150*hot;}

  // ---- the tornado: up from the floor, dead still at the top, then only the clouds are left
  const f=rig.funnel.u,out=hush,above=!calm&&k>=.50&&k<.72;   // above: the shot from the clouds, whose lens hangs where they would be
  rig.funnel.visible=grow>0&&out<1;rig.veil.visible=rig.funnel.visible;
  for(const u of [f,rig.veil.u,rig.litter.u]){u.uAt.value.set(T.x,T.y+.02,T.z);u.uSpin.value=rig.spin;u.uGrow.value=grow;u.uT.value=time;u.uWide.value=lerp(.55,1,grow)*(1+.10*storm);u.uTall.value=TALL;}
  f.uMan.value.set(F.x,F.y+1.4,F.z);f.uHole.value=ramp(.17,.30,k)*(above?.3:.85);f.uOut.value=out;rig.veil.u.uPow.value=grow*(1-out)*.9;
  rig.litter.visible=grow>.05&&release<1;rig.litter.u.uClimb.value=rig.climb;rig.litter.u.uOut.value=struck?blow:0;
  const small=ramp(.02,.10,k)*(1-ramp(.80,.82,k)),b=rig.breeze.u;
  rig.breeze.visible=k<.72;b.uAt.value.set(cast.x,S.y+.05,cast.z);b.uSpin.value=time*(calm?5:16);b.uGrow.value=1;b.uOut.value=lerp(.0,.0,small);b.uT.value=time;

  if(above)for(const u of [f,rig.veil.u,rig.litter.u])u.uGrow.value=.74;
  if(!above)clouds(rig,T,{power:struck?1:lerp(.75,1,ramp(0,.15,k)),open:lerp(.0,.62,ramp(.45,.56,k))+.3*open,blow,lit:struck?1:s.lit||0,time:rig.age,calm});
  skirt(rig,T,grow*(1-out),rig.spin,calm);
  if(k<.33)skirt(rig,S,.65*(1-ramp(.20,.33,k)),time*13,calm);
  smoke(rig,F,dt,struck&&release>0);
  rig.flushPuffs();rig.runBolts(dt);
  fx.front(rig.root);

  // ---- her
  updraught(v,A,struck?lerp(1.15,0,ramp(.1,.6,release)):.75+.4*storm-.55*hush,time);
  const e=staffOf(v,A);
  if(e){
    const orb=v.prop('orb',()=>fx.glow({at:e.orb,size:1.5,color:'#26b8ff',core:'#e6fdff',life:Infinity,power:.9}));orb.move(e.orb);
    if(orb.uniforms)orb.uniforms.uSize.value=(k>.72&&k<=HIT?lerp(1.4,3.0,ramp(.74,.80,k)):1.5)*(1-ramp(.25,.6,release));
    const swing=k<.20||k>.32&&k<.70||release>.18&&release<.72;
    if(swing&&!calm){const h=fx.trail('staff',{color:'#1fa2ff',core:'#d8f8ff',width:.8,life:k<.13?.36:.2});if(k<.125){   // overhead whirl: a true circle, however far apart two pictures are
        const c={x:(e.head.x+e.foot.x)/2,z:(e.head.z+e.foot.z)/2},a=Math.atan2(e.head.x-c.x,e.head.z-c.z),y=A.root.position.y+4.15,from=s.whirl??a,by=Math.atan2(Math.sin(a-from),Math.cos(a-from)),n=Math.max(1,Math.ceil(Math.abs(by)/.12));
        for(let i=1;i<=n;i++){const q=from+by*i/n,on=R=>({x:cast.x+Math.sin(q)*R,y:y+.16*Math.sin(q*1.0+1),z:cast.z+Math.cos(q)*R});h.push(on(1.25),on(2.15));}s.whirl=a;
      }else h.push({x:lerp(e.foot.x,e.head.x,.62),y:lerp(e.foot.y,e.head.y,.62),z:lerp(e.foot.z,e.head.z,.62)},e.head);}else if(s.trailing)fx.trail('staff',{}).end();
    s.trailing=swing&&!calm;
  }

  // ---- beats
  once('whirl',0,()=>say('whirl'));once('whirl2',.06,()=>say('whoosh',{heavy:true}));
  once('point',.158,()=>{say('launch');if(e)fx.burst({at:e.head,size:1.5,color:'#1fa2ff',core:'#d8f8ff',life:.22});fx.shock({at:spot(T),radius:3.4,life:.5,color:'#2f8dff',core:'#e8fbff'});});
  once('birth',.172,()=>{say('whirl');say('crash');});
  once('roar',.30,()=>say('whirl'));once('roar2',.42,()=>say('whirl'));once('roar3',.53,()=>say('whirl'));
  s.man=Object.assign(s.man||{},spot(F,1.3));
  STRIKES.forEach((at,i)=>once('strike'+i,at,()=>{
    say('zap');if(i%2===0)say('hit',{level:1,combo:i});if(calm&&i%2)return;
    const a=g.a0+i*2.4,r=2.1+(i%3)*.5,from={x:T.x+Math.sin(a)*r,y:F.y+4.4+(i%2)*1.2,z:T.z+Math.cos(a)*r},body=spot(F,1.3),eye=rig.cam?.position;
    // Seen down the funnel a bolt must not start in the lens: lower, and from the far side.
    if(k>=.5){from.y=Math.min(from.y,T.y+7.8);if(eye&&Math.hypot(from.x-eye.x,from.y-eye.y,from.z-eye.z)<4.2){from.x=2*T.x-from.x;from.z=2*T.z-from.z;}}
    rig.bolt([from,body],{w:.10+.012*i,forks:low?2:4,reach:1.5,life:.11,out:.16,grow:.02,to:s.man});
    rig.star(body,1.5+.12*i,{life:.09,out:.13});
    const o=others[i%Math.max(1,others.length)];if(o){const p=o.root.position,q={x:p.x,y:p.y+1.4,z:p.z};rig.bolt([{x:lerp(p.x,T.x,.5),y:p.y+9,z:lerp(p.z,T.z,.5)},q],{w:.10,forks:low?2:4,reach:1.4,life:.10,out:.16,grow:.02});rig.star(q,1.5,{life:.08,out:.13});}   // whoever else stood in the circle
    fx.sparks({at:body,n:10,speed:9,color:'#39c6ff',core:'#f0ffff',life:.35});
    s.shock=.11;s.lit=.9;
  }));
  s.shock=Math.max(0,(s.shock||0)-dt);s.lit=(s.lit||0)*Math.exp(-dt*2.6)*(1-hush);   // the clouds glow on between two bolts
  once('hush',.695,()=>{fx.trail('staff',{}).end();});
  once('eyes',.72,()=>{say('charge',{level:3});if(!calm)s.ink=v.prop('ink',()=>fx.backdrop({kind:'ink',colors:['#0c0a2e','#2a2f9e','#4a8df0','#d8f8ff'],life:Infinity,open:.02,angle:-.22,speed:calm?.2:.7}));});
  if(s.ink&&k>=.80){s.ink.kill();s.ink=null;}

  once('blow',HIT,()=>{
    // The bolt and the star stand well behind him: he leans back by a body's length, and they would cover his chest and head.
    const sky={x:F.x-.8*g.s,y:T.y+17,z:F.z-1.5},body=spot(F,1.35),eye=rig.cam?.position||{x:body.x,z:body.z+1},away=Math.hypot(body.x-eye.x,body.z-eye.z)||1,deep=(q,n)=>({x:q.x+(body.x-eye.x)/away*n,y:q.y,z:q.z+(body.z-eye.z)/away*n}),back=deep(body,3),behind={...back,y:body.y+(body.y-(eye.y??body.y))*3/away},floor={x:T.x,y:T.y+.05,z:T.z};
    rig.bolt([deep(sky,3),deep({x:F.x+.5*g.s,y:T.y+10.5,z:F.z},3.2),behind,floor],{w:.70,forks:low?6:13,reach:5.2,amp:.42,nodes:8,taper:.9,life:.60,out:.26,grow:calm?0:.03,colours:rig.VIOLET});
    for(let i=0;i<(low?3:6);i++){const a=g.a0+.5+i/(low?3:6)*TAU,L=3.4+1.6*((i*.618)%1);rig.bolt([floor,{x:floor.x+Math.sin(a)*L,y:floor.y+.04,z:floor.z+Math.cos(a)*L}],{w:.13,forks:3,reach:1.3,amp:.6,nodes:8,taper:.1,life:.50+.1*(i%3),out:.3,grow:.08,colours:rig.VIOLET,lie:true});}
    fx.backdrop({kind:'burst',colors:['#1b0a45','#5a24d6','#a87bff','#ffffff'],life:.26,out:.15,...aim(rig,body)});
    if(calm)fx.flash({color:'#f3ecff',alpha:.4,life:.25});
    rig.star(body,4.1,{life:.62,out:.12,n:20,back:2.8,disc:.52,colours:rig.VIOLET});
    fx.shock({at:floor,radius:7.5,life:.5,color:'#7a3dff',core:'#f3ecff',wall:1.1});
    fx.cracks({at:floor,radius:3.6,n:10,color:'#8a4dff',core:'#ffffff',life:2.2});
    fx.rocks({at:floor,n:14,speed:9,color:LITTER[g.stage]?.[0]||'#8a90a8',radius:.9});fx.sparks({at:body,n:34,speed:17,color:'#8a4dff',core:'#ffffff',life:.7,size:.14});
    const tall=g.aspect<1;s.word=fx.glyph('雷',{x:-.62*g.s,y:tall?.53:.42,size:tall?.42:.48,color:'#ffc21a',edge:'#fffbe0',ink:'#1a0838',dry:.35,life:.42,tilt:-.10*g.s});
    for(const o of others){const p=o.root.position;rig.bolt([{x:p.x+1,y:p.y+16,z:p.z-1},{x:p.x,y:p.y+1.4,z:p.z}],{w:.26,forks:low?3:6,reach:2.6,amp:.45,nodes:8,taper:.8,life:.5,out:.2,grow:.03,colours:rig.VIOLET});}
    v.pulse(.6);say('explosion',{big:true});say('zap');say('crash');
  });
  // The word burns away over the next shot, unless the foe now stands behind it.
  if(k>HIT&&s.word&&rig.cam){const q=aim(rig,spot(F,1.35));if(Math.abs(q.cx+.62*g.s)<.36&&q.cy>-.15){s.word.kill();s.word=null;}}
  if(struck&&after>=.03&&!s.inked){s.inked=true;if(!calm)fx.impact({life:.08,ink:'#12062e',paper:'#f6f0ff',color:'#7a3dff',...aim(rig,spot(F,1.35))});}   // the drawn frame, once the star stands
  if(!calm)for(const [i,at] of [.15,.29,.42].entries())if(struck&&after>=at&&!(s.again>i)){s.again=i+1;
    const r=rig.rnd,x=(r()-.5)*5,z=-1.5-r()*2;rig.bolt([{x:F.x+x,y:T.y+17,z:F.z+z},{x:F.x+x*.6,y:T.y+9,z:F.z+z},{x:F.x+(r()-.5)*3,y:F.y+3.4+r()*1.5,z:F.z-1.4}],{w:.16,forks:low?3:6,reach:3,amp:.5,nodes:8,taper:.8,life:.05,out:.12,grow:.02,colours:i===1?rig.CYAN:rig.VIOLET});say('zap');}
  if(struck&&release<=0&&B?.glb?.tripoSway){B.glb.tripoSway.body.material.color.setRGB(.06,.02,.16);}
  else if(s.shock>0&&B?.glb?.tripoSway){B.glb.tripoSway.uniforms.hit.value=s.shock>.07?.75:0;B.glb.tripoSway.uniforms.guard.value=.9;}
  else if(release>0&&B?.glb?.tripoSway)B.glb.tripoSway.body.material.color.setRGB(.42,.36,.42);   // singed
  once('land',.848,()=>{say('land',{power:.6});fx.shock({at:spot(S),radius:1.5,life:.35,color:'#7fd4ff',core:'#ffffff',wall:0});});
  once('spin',.853,()=>say('whirl'));once('rest',.905,()=>{say('shieldCatch');if(e)fx.glow({at:e.orb,size:1.6,color:'#26b8ff',core:'#ffffff',life:.4});});
  if(release>.12&&!calm&&(s.crawl=(s.crawl||0)-dt)<=0){   // what is left of it runs over the floor
    s.crawl=.09;const r=rig.rnd,a=r()*TAU,d=.6+r()*2.6,q={x:T.x+Math.sin(a)*d,y:T.y+.07,z:T.z+Math.cos(a)*d},n=a+(r()-.5)*2,lens=rig.cam?.position;
    if(!lens||Math.hypot(lens.x-q.x,lens.z-q.z)>4.5)rig.bolt([q,{x:q.x+Math.sin(n)*1.3,y:q.y,z:q.z+Math.cos(n)*1.3}],{w:.045,forks:2,reach:.6,nodes:5,life:.05,out:.12,grow:.03,colours:rig.VIOLET,lie:true});
  }
}
// Her face: the eyes stay shut in the silence, open, and at the end she is pleased with herself.
const face=k=>k<.12?{brows:'angry',mouth:'grin'}:k<.70?{brows:'angry',mouth:'grit'}:k<.742?{eyes:'closed'}:k<.80?{brows:'angry',mouth:'grit'}:k<.835?{brows:'angry',mouth:'shout'}:{mouth:'grin'};
export default {kind:'thunder',glyphs:['雷'],face,rhythm:RHYTHM,shots:SHOTS,beats:STRIKES,frames:100,caster,foe,look,still,draw,flight};
