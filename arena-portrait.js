// Bind-space portrait painting for the six skinned scans. Coordinates in millimetres,
// measured BEFORE posing. +X faces the camera, -Z is the viewer's right.
// [cheek depth, eye height, centre Z, half eye separation, mouth drop, mouth half-width,
//  temple radius, chin drop, skull pivot X, head width factor, skin, shade, iris].
import * as THREE from './vendor/three.module.js';
export const faces={
  swordsman:[-119,850,4,29,46,27,54,79,-191,1.12,'#ffce90','#cb7054','#34222a'],
  brawler:[112,745,-2,43,65,58,100,125,12,.97,'#f2ac73','#b85743','#51232b'],
  guardian:[55,878,1,22,32,18,40,58,0,1.24,'#ffca89','#c26a48','#224066'],
  gunner:[106,801,3,31,58,43,73,108,32,1.03,'#efac77','#bd604a','#41222a'],
  cook:[56,897,1,21,33,21,40,65,4,1.28,'#ffc68a','#b85d44','#235062'],
  stormcaller:[73,842,-3,28,43,24,55,70,1,1.10,'#ffd59d','#d9775d','#156788']
};
const clamp=x=>Math.min(1,Math.max(0,x));
function smooth(x){x=clamp(x);return x*x*(3-2*x);}
const cache=new WeakMap();
// Keep seam duplicates coincident. Broaden the narrow skulls and taper back into
// the neck. Rebuild the mouth plane on the two deeply recessed, permanently
// smiling scans so that a closed mouth or a shout has a continuous surface.
export function sculpt(source,id){
  if(cache.has(source))return cache.get(source);
  const [depth,ey,mid,sep,drop,mouth,radius,chin,pivot,scale]=faces[id];
  const geo=source.clone(),{position:p,normal:n}=geo.attributes;
  geo.setAttribute('portraitRest',source.attributes.position);
  const mask=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){
    let x=p.getX(i)*1000,y=p.getY(i)*1000,z=p.getZ(i)*1000;
    const a=mid-z,b=ey-y,u=Math.abs(a)/radius;
    const head=smooth((chin+21-b)/30)*smooth((radius*2.35-Math.abs(a))/32);
    const front=smooth((x-depth+radius*.58)/(radius*.28));
    const fringe={guardian:9,cook:11,stormcaller:9,swordsman:11}[id]??29;
    const last=smooth((fringe+9-(x-depth))/9);
    const nose=Math.hypot(a/(sep*.55),(b-drop*.43)/(drop*.31));
    // Keep the nose, bangs, goggles and cap in front of the artwork.
    const isNose=id==='gunner'&&b<42&&x>123;
    const lip=(id==='brawler'||id==='gunner')&&!isNose&&b>drop*.5&&b<chin;
    const surface=lip?smooth((x-depth+radius*.85)/(radius*.24)):front*last;
    const zone=smooth((chin+8-b)/15)*smooth((b+sep*(id==='brawler'?1.76:id==='cook'?1.95:1.32))/12)*smooth((1.12-u)/.22);
    mask[i]=surface*head*zone;
    if(lip){
      const k=smooth((b-drop*.5)/(drop*.24))*smooth((chin-b)/15)*smooth((.99-u)/.25)*surface;
      x+=((id==='gunner'?115:132)-u*u*36-x)*k;
    }
    const face=surface*smooth((1.05-u)*4)*smooth((chin-b)/14)*smooth((b+sep*1.6)/18)*smooth((nose-.48)*2);
    if(face>.001){
      const normal=new THREE.Vector3(1,-.22*b/chin,-.64*a/radius).normalize();
      normal.lerp(new THREE.Vector3().fromBufferAttribute(n,i),1-face*.91).normalize();
      n.setXYZ(i,normal.x,normal.y,normal.z);
    }
    const growth=head*(scale-1);
    p.setXYZ(i,(x+(x-pivot)*growth*.8)/1000,(y+(y-1000)*growth*.5)/1000,(z+(z-mid)*growth)/1000);
  }
  geo.setAttribute('faceSkin',new THREE.BufferAttribute(mask,1));
  geo.computeBoundingSphere();
  cache.set(source,geo);
  return geo;
}

const ink='#291821';
function paint(ctx,id,e,gazeX,gazeY){
  const [,,,sep,drop,mouth,radius,chin,,,skin,shade,iris]=faces[id];
  const size=ctx.canvas.width,unit=size/(2*radius);
  ctx.setTransform(unit,0,0,unit,size/2,size*.32);
  ctx.clearRect(-radius,-radius,radius*2,radius*3);
  const path=(d,fill,line,w=1)=>{
    const p=new Path2D(d);if(fill){ctx.fillStyle=fill;ctx.fill(p);}
    if(line){ctx.lineWidth=w;ctx.strokeStyle=line;ctx.stroke(p);}return p;
  };
  const oval=(x,y,w,h,c)=>{
    ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fill();
  };
  function soft(x,y,w,h,c,hold=.1){
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);
    const f=ctx.createRadialGradient(0,0,0,0,0,1);f.addColorStop(hold,c);f.addColorStop(1,c.slice(0,7)+'00');
    oval(0,0,1,1,f);ctx.restore();
  }
  ctx.lineJoin='round';ctx.lineCap='round';
  // The perimeter fades into the existing ears, chin, and temples.
  soft(0,drop*.45,radius*1.12,chin*1.04,skin,.62);
  soft(0,drop,mouth*1.55,drop*.65,skin,.81);
  if(id==='brawler'||id==='cook')soft(0,-sep*.94,radius*.99,sep*1.1,skin,.88);
  soft(0,-sep*.96,radius,sep*1.24,shade+'a8');
  soft(0,drop*.68,sep*.4,sep*.17,shade+'bd');
  if(id==='cook')for(let i=-2;i<=2;i++)path('M'+(i*3)+' 49 l-.8 3',null,'#683e32',1.1);
  if(id!=='gunner'){
    soft(-sep*.06,drop*.45,sep*.22,sep*.24,'#fff0b6db');
    path('M-3 '+drop*.62+' q2 1.8 5 0',null,'#8f3b34a0',.8);
  }
  const angry=e.brows==='angry',sad=e.brows==='sad',hurt=e.eyes==='hurt';
  for(const side of [-1,1]){
    ctx.save();ctx.translate(side*sep,0);ctx.scale(side,1);
    const w=sep*({swordsman:.69,brawler:.68,guardian:.73,gunner:.54,cook:.7,stormcaller:.68}[id]);
    const h=w*({guardian:.67,cook:.63,stormcaller:1.02,gunner:.98}[id]||.81);
    ctx.scale(w/20,h/18);
    soft(1,23,21,10,e.blush?'#ef3841ed':'#f5765748');
    if(e.blush)for(let j=-1;j<=1;j++)path('M'+(j*6)+' 25 l3 -6',null,'#c3393b',1.15);
    if(hurt)path('M15 -13 L-15 1 L15 13 L-20 3 L-20 -1Z',ink,ink,2);
    else if(e.eyes==='closed'||e.eyes==='wink'&&side===e.wink)path('M-20 1 Q0 15 21 -5 Q1 8 -20 -3Z',ink,ink,1.4);
    else{
      const slope=angry?10:sad?-6:({gunner:-3,guardian:8,cook:6,stormcaller:2}[id]??4);
      const lid='M-20 '+(-9+slope)+' Q1 '+(-23-slope*.3)+' 19 -12';
      const eye=path(lid+' C27 9 12 19 -3 17 Q-22 16 -20 '+(-9+slope),'#fffcf1','#713f39',1.4);
      ctx.save();ctx.clip(eye);
      const gradient=ctx.createLinearGradient(0,-16,0,12);
      gradient.addColorStop(0,'#9f9eb4');gradient.addColorStop(.46,'#eef6ff');gradient.addColorStop(1,'#fffef7');
      ctx.fillStyle=gradient;ctx.fillRect(-24,-25,48,49);
      const dx=-3+side*gazeX*6,dy=1-gazeY*4;
      const ir=id==='stormcaller'?11:id==='guardian'?7:6;
      oval(dx,dy,ir,ir*1.27,ink);oval(dx,dy+1,ir*.84,ir*1.08,iris);
      oval(dx,dy-1,ir*.55,ir*.95,'#10101b');oval(dx-side*ir*.38,dy-ir*.62,ir*.26,ir*.28,'white');
      if(id==='stormcaller')oval(dx+3,dy+7,3,1.8,'#65e7ff');
      ctx.restore();
      path(lid+' l5 1',null,ink,id==='stormcaller'?4:2.35);
      if(id==='stormcaller')path('M9 -14 L28 -19 L18 -8Z',ink);
    }
    const y=sad?-26:angry?-6:hurt?-22:({gunner:-21,brawler:-17,guardian:-10,cook:-12,stormcaller:-16}[id]??-11);
    const by=sad?-18:angry?-31:id==='gunner'?-25:id==='guardian'?-22:-27;
    const thick={brawler:9,stormcaller:2.6,gunner:4,cook:3,guardian:5,swordsman:4}[id];
    const peak=by-(id==='gunner'?13:id==='guardian'?0:5);
    path('M-24 '+y+' Q6 '+peak+' 27 '+(by+2)+' Q9 '+(peak+thick)+' -22 '+(y+thick)+'Z',id==='brawler'?'#49242a':ink,ink,1.3);
    if(e.tear&&side===1)path('M14 13 Q7 27 9 31 Q15 43 22 32 Q26 27 14 13','#82eaff','#31617f',1.6);
    if(id==='brawler'||id==='gunner')for(let j=0;j<2;j++)path('M'+(12+j*6)+' 21 l-3 5',null,'#aa4b39',1.3);
    ctx.restore();
  }
  ctx.save();ctx.translate(0,drop);
  const stretch=id==='gunner'?.9:id==='cook'?.79:id==='guardian'?.86:1;
  ctx.scale(mouth/40,stretch*Math.min(mouth,(chin-drop)*1.05)/40);
  const shout=e.mouth==='shout',grin=e.mouth==='grin',grit=e.mouth==='grit';
  if(e.mouth==='pant'){
    oval(0,4,18,12,ink);oval(0,5,15,9,'#692435');oval(1,9,9,3,'#f28c86');
  }else if(shout||grin){
    const shape=shout?'M-39 -9 Q-40 -15 -34 -14 Q0 -10 32 -16 Q40 -17 39 -7 L27 20 Q19 35 -10 33 Q-25 32 -31 17Z':
      'M-39 -11 Q0 -1 39 -13 Q32 27 0 26 Q-27 25 -39 -11Z';
    const open=path(shape,'#551e32',ink,3.5);
    ctx.save();ctx.clip(open);
    oval(-3,28,31,24,'#dc4b60');oval(-8,31,25,19,'#ff7479');
    path('M-41 -22 L43 -22 L37 -6 Q7 -1 -35 -5Z','#fff9e9');
    path('M-38 12 Q-4 46 36 12 L32 40 L-33 41Z','#fffbe8');
    ctx.restore();
  }else if(grit||(!e.mouth&&['brawler','gunner'].includes(id))){
    const y=grit?9:-5;
    const grinPath=grit?'M-39 8 L-34 -7 Q0 -16 36 -8 L40 7 Q2 4 -39 10Z':'M-39 -10 Q-9 0 39 -10 Q9 26 -24 10Z';
    path(grinPath,'#fffbea',ink,3);path('M-30 '+(grit?1:y)+' Q-4 '+(grit?-4:9)+' 29 '+(grit?-1:y),null,'#845960',1.35);
  }else if(e.mouth==='frown'||id==='guardian')path('M-30 4 Q-9 -5 28 2',null,ink,3.6);
  else path('M-33 0 Q-4 8 29 -5 L34 -9 Q24 6 1 6 Q-15 6 -33 0Z',ink,ink,1.65);
  ctx.restore();
}

// One reusable RGBA surface per fighter. Draw only when an expression or
// quantised gaze changes. The scan's original UVs are still used everywhere else.
export function preparePortrait(g,body,shell,id){
  if(!faces[id])return null;
  body.geometry=sculpt(body.geometry,id);
  if(shell)shell.geometry=body.geometry;
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d'),texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  let last='';
  g.drawFace=(e,x=0,y=0)=>{
    const gx=Math.round(THREE.MathUtils.clamp(x,-1,1)*4)/4,gy=Math.round(THREE.MathUtils.clamp(y,-1,1)*3)/3;
    const key=[e.eyes,e.wink,e.brows,e.mouth,+!!e.blush,+!!e.tear,gx,gy].join('/');
    if(last===key)return;
    last=key;paint(ctx,id,e,gx,gy);texture.needsUpdate=true;
  };
  g.drawFace({});
  const [,ey,mid,,drop,,radius,chin]=faces[id];
  // Track the painted lip in the skinned mesh, including torso sway.
  const {portraitRest,faceSkin}=body.geometry.attributes;
  let best=Infinity;
  for(let i=0;i<portraitRest.count;i++){
    if(faceSkin.getX(i)<.5)continue;
    const score=(portraitRest.getZ(i)*1000-mid)**2+(portraitRest.getY(i)*1000-ey+drop)**2;
    if(score<best){best=score;g.lipIndex=i;}
  }
  g.disposePortrait=()=>texture.dispose();
  return {texture,costume:['swordsman','guardian','cook','gunner','brawler','stormcaller'].indexOf(id),params:new THREE.Vector4(ey*.001,mid*.001,radius*.001,chin*.001)};
}
// cues.hit whitens the whole figure for a contact frame; cues.guard lights only its outline while it cannot be hurt.
export function inkPortrait(shader,portrait,cues={hit:{value:0},guard:{value:0}}){
  shader.uniforms.uHit=cues.hit;shader.uniforms.uGuard=cues.guard;
  shader.uniforms.uCostume={value:portrait.costume};
  shader.uniforms.uFaceMap={value:portrait.texture};
  shader.uniforms.uFace={value:portrait.params};

  shader.vertexShader='attribute vec3 portraitRest; attribute float faceSkin; varying float vSkin;\n'+shader.vertexShader
    .replace('vRest = position;', 'vRest = portraitRest; vSkin = faceSkin;');
  shader.fragmentShader='varying vec3 vRest; varying float vSkin; uniform sampler2D uFaceMap; uniform vec4 uFace; uniform int uCostume; uniform float uHit; uniform float uGuard;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`#include <map_fragment>
      vec2 facePos = vec2(uFace.y-vRest.z,uFace.x-vRest.y);
      vec2 uvFace = vec2(.5,.68) + vec2(1.,-1.) * facePos / (uFace.z*2.);
      float painted = 0.;
      if(vSkin>.01 && all(greaterThan(uvFace,vec2(0.))) && all(lessThan(uvFace,vec2(1.)))){
        vec4 art = texture2D(uFaceMap,uvFace);
        painted = art.a*smoothstep(.14,.8,vSkin);
        painted *= 1.-smoothstep(uFace.w*.88,uFace.w*1.04,facePos.y);
        painted *= 1.-smoothstep(.89,1.,abs(facePos.x)/uFace.z);
        diffuseColor.rgb=mix(diffuseColor.rgb,art.rgb,painted);
      }`);
  // Saturated local colour with cool half-tones. Reserve the very brightest
  // values for pale fabric, the eye whites and highlights along hair clumps.
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 base=diffuseColor.rgb;
    // Small piping and woven edge accents, painted in the undeformed space.
    // Keep the character-specific detail attached to the original costume.
    vec3 rig=vRest*1000.;
    float lateral=abs(rig.z);
    float trim=0.;
    if(uCostume==0 && rig.x>-190. && base.r>base.g*2.){
      float hem=abs(rig.y-581.-lateral*.04);
      trim=step(lateral,126.)*(1.-smoothstep(1.6,3.,hem));
    }
    if(uCostume==1 && base.b>base.r*1.7){
      float hem=abs(rig.y-302.-.05*lateral);
      trim=1.-smoothstep(1.3,2.8,min(hem,abs(hem-8.)));
    }
    if(uCostume==2 && rig.x>20. && rig.y>558. && rig.y<683. && lateral<55.){
      vec2 button=vec2(lateral-28.,mod(rig.y-564.,36.)-18.);
      if(length(button)<6.)base=mix(vec3(.22,.058,.01),vec3(1.,.65,.09),smoothstep(-4.,2.,button.y));
    }
    if(uCostume==3 && base.b>base.g*1.5 && lateral>135.){
      trim=1.-smoothstep(1.8,3.,abs(lateral-191.));
    }
    if(uCostume==4 && base.g>base.r*1.5 && rig.x>10. && rig.y<590.){
      trim=1.-smoothstep(1.4,3.,abs(lateral-55.-.07*(rig.y-410.)));
    }
    if(uCostume==5 && rig.y>395. && rig.y<475. && base.r>.32 && base.b>.25){
      trim=1.-smoothstep(1.4,3.,abs(rig.y-429.-.14*rig.z));
    }
    base=mix(base,vec3(.97,.54,.11),trim*.89);
    float value=dot(base,vec3(.27,.60,.13));
    base=max(vec3(0.),mix(vec3(value),base,1.13));
    vec3 N=normalize(vNormal);
    float key=dot(N,normalize(vec3(-.43,.68,.59)));
    float band=smoothstep(-.22,-.04,key);
    vec3 ramp=mix(vec3(.52,.51,.64),vec3(.93,.88,.92),band);
    ramp+=smoothstep(.39,.55,key)*vec3(.29,.25,.17);
    vec3 lit=mix(outgoingLight,base*ramp,.79);
    float edge=1.-abs(dot(N,normalize(vViewPosition)));
    float crown=smoothstep(-.05,.38,(vRest.y-uFace.x)/uFace.z);
    float hair=max(vHairWeight,crown*(1.-smoothstep(.32,.66,value)));
    float glint=smoothstep(.5,.82,key)*(1.-smoothstep(.83,.98,key))*hair;
    lit+=vec3(.13,.14,.17)*glint + vec3(.19,.17,.13)*smoothstep(.56,.94,edge)*smoothstep(.04,.58,key);
    vec3 faceLight=mix(vec3(.73,.56,.54),vec3(1.06,1.,.96),smoothstep(-.44,.44,key));
    outgoingLight=mix(lit,base*faceLight,painted)+totalEmissiveRadiance*(.79-.54*painted);
    outgoingLight=mix(outgoingLight,vec3(.28,.86,1.),uGuard*smoothstep(.42,.78,edge)*(1.-painted));
    outgoingLight=mix(outgoingLight,vec3(1.,.97,.9),uHit);
    #include <opaque_fragment>`);
}
