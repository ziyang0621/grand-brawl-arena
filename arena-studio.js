// 奥义录像: turns a recorded ultimate (arena-tape.js) into a video file for the player's own phone or computer. The game's own renderer draws it
// frame by frame between two frames of the match (see "奥义录像" in arena.js), a 2D canvas adds what the page normally lays over the
// picture, and the browser's encoder writes H.264 and AAC into an MP4. Nothing is sent anywhere: the file goes to the player, who shares it.
import * as THREE from './vendor/three.module.js';
import * as core from './arena-core.js';
import {moveName,CHARACTERS,STAGES} from './arena-roster.js';
import {loadGlbModel,instantiate} from './arena-glb.js';
import {configureTripo,TRIPO_CHARS,tripoUrl} from './arena-tripo.js';
import {renderSound} from './arena-audio.js';
import {createReader,createTimers,cardOf,fileName,muxMp4} from './arena-tape.js';

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,out=t=>1-(1-clamp(t))**3;
export const SHAPES={tall:{w:1080,h:1920,name:'竖屏 9:16',hint:'抖音 · 小红书'},wide:{w:1920,h:1080,name:'横屏 16:9',hint:'B 站 · 电脑'},square:{w:1080,h:1080,name:'方形 1:1',hint:'朋友圈 · 动态'}};
const END=.8,OPENING=core.CINEMA_SPLASH??0;   // the closing card; how much of the film the splash card used to cover (0 once world.card shows it first)
const GAME='海盗大乱斗',INK='#140d19',FONT='"PingFang SC","Noto Sans SC","Microsoft YaHei",system-ui,sans-serif';
// Main colour, accent and tilt of the background; and how a fighter is drawn for the cards: clip and frame, turn, how much of him (`size`, world
// units) around which height, and where his face is (for the rival, who is shown from close up).
const LOOK={
  swordsman:{c:'#d92425',a:'#ffcf58',tilt:-28},guardian:{c:'#1b6dc3',a:'#91f8ff',tilt:64},brawler:{c:'#c64218',a:'#ffe786',tilt:10},
  gunner:{c:'#8e3022',a:'#ffae39',tilt:-65},cook:{c:'#e4350e',a:'#ffce35',tilt:36},stormcaller:{c:'#5244aa',a:'#affcff',tilt:104}
};
const HERO={
  swordsman:{clip:'attack_a',frame:3,yaw:.8,size:2.5,at:2.65,face:3.10},guardian:{clip:'attack_a',frame:6,yaw:.36,size:2.5,at:2.62,face:3.17},brawler:{clip:'attack_a',frame:6,yaw:.32,size:2.6,at:2.18,face:2.59},
  gunner:{clip:'attack_a',frame:6,yaw:.32,size:2.3,at:2.45,face:2.76},cook:{clip:'ult',frame:40,yaw:-.31,size:2.6,at:2.5,face:3.28},stormcaller:{clip:'shoot',frame:9,yaw:-.26,size:2.4,at:2.72,face:3.08}
};
const heroOf=id=>CHARACTERS[id]||CHARACTERS.swordsman;
// 红帆旋风斩 -> 旋风斩: his name stands on the line above
export const ultName=id=>{const c=heroOf(id),n=moveName(CHARACTERS[id]?id:'swordsman',3)||'奥义';return n.startsWith(c.name)&&n.length>c.name.length+1?n.slice(c.name.length):n;};
const canvasOf=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c;};

// ==== The picture on top of the picture ====
function say(g,text,x,y,size,{fill='#fff',edge=INK,width=.11,drop=null,align='left',weight=900}={}){
  g.save();g.font=`italic ${weight} ${size}px ${FONT}`;g.textAlign=align;g.textBaseline='alphabetic';g.lineJoin='round';
  if(drop){g.fillStyle=g.strokeStyle=drop;g.lineWidth=size*width;g.strokeText(text,x+size*.05,y+size*.1);g.fillText(text,x+size*.05,y+size*.1);}
  if(width){g.strokeStyle=edge;g.lineWidth=size*width*1.6;g.strokeText(text,x,y);}
  g.fillStyle=fill;g.fillText(text,x,y);g.restore();
}
const wide=(g,text,size)=>{g.save();g.font=`italic 900 ${size}px ${FONT}`;const w=g.measureText(text).width;g.restore();return w;};
function chip(g,text,x,y,size,{fill,back,shade,align='left'}){   // a slanted label with a hard shadow; x,y: its upper left (or right) corner
  const w=wide(g,text,size)+size*1.3,h=size*1.55,x0=align==='right'?x-w:x;
  const plate=(dx,dy,color)=>{g.fillStyle=color;g.beginPath();g.moveTo(x0+dx+h*.16,y+dy);g.lineTo(x0+dx+w+h*.16,y+dy);g.lineTo(x0+dx+w-h*.16,y+dy+h);g.lineTo(x0+dx-h*.16,y+dy+h);g.closePath();g.fill();};
  plate(size*.18,size*.18,shade);plate(0,0,back);say(g,text,x0+size*.62,y+h*.72,size,{fill,width:0});
  return {w,h};
}
function poly(g,points){g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();}
// Colour gradient along the fighter's own slant, rays from the hero's face, print dots, and the word 奥义 as a watermark.
function backdrop(W,H,look,cx,cy){
  const c=canvasOf(W,H),g=c.getContext('2d'),a=look.tilt*Math.PI/180,r=Math.hypot(W,H)/2,dx=Math.sin(a)*r,dy=-Math.cos(a)*r;
  const grad=g.createLinearGradient(W/2-dx,H/2-dy,W/2+dx,H/2+dy);grad.addColorStop(.06,INK);grad.addColorStop(.47,look.c);grad.addColorStop(.97,INK);
  g.fillStyle=grad;g.fillRect(0,0,W,H);
  const ray=(from,wide,color,near)=>{const q=g.createRadialGradient(cx,cy,near*r,cx,cy,r*1.3);q.addColorStop(0,color+'00');q.addColorStop(.6,color);g.fillStyle=q;poly(g,[[cx,cy],[cx+Math.cos(from)*r*3,cy+Math.sin(from)*r*3],[cx+Math.cos(from+wide)*r*3,cy+Math.sin(from+wide)*r*3]]);g.fill();};
  for(let i=0;i<36;i++){const at=a+i*Math.PI/18;ray(at,.036,'#120c18',.12);if(i%3)ray(at+.045,.0055,look.a,.2);}
  const dot=canvasOf(12*W/1080|0||8,12*W/1080|0||8),d=dot.getContext('2d'),s=dot.width;d.fillStyle='#0f0a18';d.beginPath();d.arc(s/2,s/2,s*.24,0,7);d.fill();
  g.globalAlpha=.3;g.fillStyle=g.createPattern(dot,'repeat');g.fillRect(0,0,W,H);
  g.globalAlpha=.13;const big=Math.min(W,H)*.86;g.save();g.translate(W>H?W*.8:W*.55,W>H?H*.96:H*.62);g.rotate(-.1);say(g,'奥',0,0,big*1.15,{fill:look.a,width:0,align:'center'});g.restore();
  g.globalAlpha=1;return c;
}
// Where things stand on the splash card. A phone holds the picture upright: the hero fills the lower two thirds, his rival's panel cuts in at the top
// right, and the name lies across the hero's chest, above the band where the apps put their own captions.
const LAYOUT={
  tall:{hero:[.46,1.0,1.36],face:[.46,.42],foe:[[.47,-.02],[1.02,-.02],[1.02,.262],[.33,.335]],rival:[.76,.175,.78],name:[.5,.775,.92,.29],tag:[.93,.605],mark:[.06,.085]},
  wide:{hero:[.33,1.03,1.07],face:[.33,.5],foe:[[.608,-.02],[1.02,-.02],[1.02,.37],[.53,.51]],rival:[.80,.215,.45],name:[.955,.80,.5,.30],tag:[.955,.515],mark:[.045,.09]},
  square:{hero:[.33,1.03,1.06],face:[.38,.5],foe:[[.60,-.02],[1.02,-.02],[1.02,.34],[.50,.45]],rival:[.82,.2,.52],name:[.955,.86,.72,.2],tag:[.955,.60],mark:[.05,.07]}
};
const shapeOf=(W,H)=>W/H>1.2?'wide':W/H<.85?'tall':'square';
function outlined(g,art,x,y,w,h,u,light='#fff1c8'){   // a cut-out with the sticker edge of the in-game card: cream on one side, ink on the other
  g.save();g.shadowBlur=0;
  for(const [dx,dy,color] of [[15,4,INK],[-8,1,light],[-5,-6,light]]){g.shadowColor=color;g.shadowOffsetX=dx*u;g.shadowOffsetY=dy*u;g.drawImage(art,x,y,w,h);}
  g.restore();g.drawImage(art,x,y,w,h);
}
export function createPainter({W,H,take,art,titles=true}){
  const shape=shapeOf(W,H),L=LAYOUT[shape],u=Math.min(W,H)/1080,look=LOOK[take.hero]||LOOK.swordsman,ch=heroOf(take.hero),name=ultName(take.hero);
  const back=backdrop(W,H,look,L.face[0]*W,L.face[1]*H),scratch=canvasOf(W,H),sg=scratch.getContext('2d');
  let foeCard=null;
  function rival(id){   // the other one, printed in grey behind the slash of the panel
    const c=canvasOf(W,H),g=c.getContext('2d'),pts=L.foe.map(([x,y])=>[x*W,y*H]),img=art(id,'sweat'),mid=[pts.reduce((n,p)=>n+p[0],0)/4,pts.reduce((n,p)=>n+p[1],0)/4];
    poly(g,pts);g.fillStyle='#fff3cf';g.fill();
    const inset=pts.map(([x,y])=>{const d=Math.hypot(x-mid[0],y-mid[1]);return [x+(mid[0]-x)/d*26*u,y+(mid[1]-y)/d*26*u];});inset[0][1]=inset[1][1]=-9;inset[1][0]=inset[2][0]=W+9;
    g.save();poly(g,inset);g.clip();
    const q=g.createLinearGradient(pts[0][0],0,W,L.foe[2][1]*H);q.addColorStop(0,'#0e0b17');q.addColorStop(1,look.a);g.fillStyle=q;g.fillRect(0,0,W,H);
    if(img){
      const s=L.rival[2]*W,grey=canvasOf(s,s*img.height/img.width),b=grey.getContext('2d');
      b.translate(grey.width,0);b.scale(-1,1);b.drawImage(img,0,0,grey.width,grey.height);b.setTransform(1,0,0,1,0,0);
      b.globalCompositeOperation='source-atop';b.fillStyle='#777';b.globalCompositeOperation='saturation';b.fillRect(0,0,grey.width,grey.height);
      b.globalCompositeOperation='destination-in';b.translate(grey.width,0);b.scale(-1,1);b.drawImage(img,0,0,grey.width,grey.height);
      g.save();g.translate(L.rival[0]*W,L.rival[1]*H);g.rotate(-.12);outlined(g,grey,-grey.width/2,-grey.height/2,grey.width,grey.height,u*.7,'#0e0b17');g.restore();
    }
    const dot=canvasOf(9*u|0||6,9*u|0||6),d=dot.getContext('2d');d.fillStyle='#0f0a18';d.beginPath();d.arc(dot.width/2,dot.height/2,dot.width*.22,0,7);d.fill();
    g.globalAlpha=.22;g.fillStyle=g.createPattern(dot,'repeat');g.fillRect(0,0,W,H);g.restore();
    return c;
  }
  function hero(g,img,x,y,size){const h=size*Math.min(W,H),w=h*img.width/img.height;outlined(g,img,x-w/2,y-h,w,h,u);}
  // The splash card, drawn from its progress alone, so a frame may be skipped or repeated.
  function card(g,k,calm){
    const slide=calm?0:Math.pow(1-k.p,4),drift=calm?0:k.p;
    g.save();g.globalAlpha=clamp((1-k.p)*8);
    g.save();g.translate(W*L.face[0],H*L.face[1]);g.scale(1.02+drift*.05,1.02+drift*.05);g.translate(-W*L.face[0],-H*L.face[1]);g.drawImage(back,0,0);g.restore();
    if(foeCard?.id!==k.foe)foeCard={id:k.foe,img:k.foe?rival(k.foe):null};
    if(foeCard.img)g.drawImage(foeCard.img,(slide*.4-drift*.012)*W,0);
    const img=art(k.char,'fierce');
    if(img){g.save();g.translate((-.34*slide+drift*.014)*W,0);hero(g,img,L.hero[0]*W,L.hero[1]*H,L.hero[2]*(1+drift*.03));g.restore();}
    const right=shape!=='tall',n=ultName(k.char),size=Math.min(L.name[2]*W/wide(g,n,1),L.name[3]*Math.min(W,H)),nx=L.name[0]*W,ny=L.name[1]*H;
    g.save();g.translate(nx+(slide*.5)*W,ny);g.rotate(-.12);
    say(g,n,0,0,size,{align:right?'right':'center',drop:(LOOK[k.char]||look).a,width:.1});
    const c=heroOf(k.char),tag=c.name+'  /  '+c.epithet,t=50*u;
    chip(g,tag,right?0:-L.name[2]*W*.46,-size*.98-t*1.7,t,{fill:(LOOK[k.char]||look).a,back:INK,shade:(LOOK[k.char]||look).a,align:right?'right':'left'});
    g.restore();
    g.save();g.translate(L.mark[0]*W-slide*W*.3,L.mark[1]*H);g.rotate(-.12);chip(g,'奥义  III',0,0,52*u,{fill:'#211221',back:look.a,shade:INK});g.restore();
    g.restore();
  }
  function bars(g,k){
    const h=(shape==='wide'?.07:.045)*H*k;if(h<1)return;
    for(const y of [0,H-h]){g.fillStyle='#07050b';g.fillRect(0,y,W,h);g.fillStyle=look.a;g.fillRect(0,y?H-h-3*u:h,W,3*u);}
  }
  function title(g,age){
    const k=out(age/.28),x=W*(shape==='wide'?.045:.06)-(1-k)*W*.5,y=H*(shape==='tall'?.098:shape==='wide'?.095:.07),s=(shape==='tall'?62:54)*u;
    g.save();g.globalAlpha=k;const c=chip(g,'奥义',x,y,s*.62,{fill:'#211221',back:look.a,shade:INK});
    say(g,ch.name+' · '+name,x+c.w+s*.3,y+s*.86,s,{width:.13});say(g,GAME,x-c.h*.1,y+s*1.95,s*.56,{fill:look.a,width:.16});g.restore();
  }
  const lasts=finish=>finish?1.5:.8;   // seconds a hit count stays: a film with few hits must not carry the last number around
  function chain(g,text,finish,age){
    const show=clamp((lasts(finish)-age)*5);if(!show)return;
    const s=(shape==='tall'?72:104)*u*(finish?1.12:1),pop=1+.3*(1-clamp(age/.13));
    g.save();g.globalAlpha=show;
    if(shape==='wide'){g.translate(W*.95,H*.85);g.rotate(-.14);g.scale(pop,pop);say(g,text,0,0,s,{fill:finish?'#fff6d7':look.a,align:'right',drop:finish?look.c:null,width:.12});}
    else{g.translate(W*.075,H*(shape==='tall'?.89:.88));g.rotate(-.14);g.scale(pop,pop);say(g,text,0,0,s,{fill:finish?'#fff6d7':look.a,drop:finish?look.c:null,width:.12});}
    g.restore();
  }
  function rays(g,l,t){
    const k=(t-l.t)/l.dur;if(k<0||k>1)return;
    const a=k<.18?k/.18*l.peak:l.peak*(1-(k-.18)/.82),R=Math.hypot(W,H),cx=W/2,cy=H*.46;
    g.save();g.globalCompositeOperation='screen';g.globalAlpha=clamp(a);
    const q=g.createRadialGradient(cx,cy,R*.17,cx,cy,R*.46);q.addColorStop(0,'#fff0');q.addColorStop(1,'#fff');g.fillStyle=q;
    for(let i=0;i<44;i++){const s=Math.sin(i*127.1+l.seed*31.7)*43758.5453,r=s-Math.floor(s),at=i/44*Math.PI*2+r*.1,w=.007+r*.017;poly(g,[[cx,cy],[cx+Math.cos(at)*R,cy+Math.sin(at)*R],[cx+Math.cos(at+w)*R,cy+Math.sin(at+w)*R]]);g.fill();}
    g.restore();
  }
  function closing(g,q,calm){
    const k=out(q/.22);g.save();
    if(k<1){const x=mix(-.55,1.35,k)*W;poly(g,[[-W,-9],[x+W*.16,-9],[x-W*.16,H+9],[-W,H+9]]);g.fillStyle=look.a;g.fill();poly(g,[[-W,-9],[x+W*.08,-9],[x-W*.24,H+9],[-W,H+9]]);g.clip();}
    g.drawImage(back,0,0);
    const img=art(take.hero,'fierce'),up=calm?0:(1-out(q/.4))*.12;
    if(img){const tall=shape==='tall';hero(g,img,(shape==='wide'?.77:.5)*W,(1.0+up)*H,shape==='square'?.7:tall?1.2:1.0);}
    const pop=calm?1:1+.7*(1-out((q-.14)/.16)),show=clamp((q-.12)/.06),x=shape==='wide'?W*.3:W*.5,y=H*(shape==='tall'?.255:shape==='wide'?.52:.225),s=Math.min(shape==='wide'?W*.52:shape==='tall'?W*.9:W*.76,H*1.2)/wide(g,GAME,1);
    g.globalAlpha=show;g.translate(x,y);g.rotate(-.07);g.scale(pop,pop);
    const gold=g.createLinearGradient(0,-s*.85,0,s*.1);gold.addColorStop(0,'#fffbe0');gold.addColorStop(.5,'#ffe14a');gold.addColorStop(1,'#ff9a2a');
    say(g,GAME,0,0,s,{align:'center',fill:gold,drop:look.c,width:.12});
    say(g,'GRAND  BRAWL',0,-s*1.12,s*.36,{align:'center',width:.16});
    const t=54*u,tag=ch.name+' · '+name,w=wide(g,tag,t)+t*1.3;chip(g,tag,-w/2,s*.32,t,{fill:look.a,back:INK,shade:look.a});
    g.restore();
  }
  // s: what the frame shows besides the 3D picture `src` (see `scene` below)
  return function paint(g,src,s){
    g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';
    g.drawImage(src,0,0,W,H);
    if(s.impact){   // one frame of negative: turned round, drained of colour, hardened
      g.globalCompositeOperation='difference';g.fillStyle='#fff';g.fillRect(0,0,W,H);g.globalCompositeOperation='saturation';g.fillStyle='#808080';g.fillRect(0,0,W,H);
      sg.globalCompositeOperation='copy';sg.drawImage(g.canvas,0,0);g.globalCompositeOperation='overlay';g.drawImage(scratch,0,0);g.globalCompositeOperation='source-over';
    }
    const shade=(alpha,inner,color)=>{if(alpha<.01)return;const r=Math.hypot(W,H)/2,q=g.createRadialGradient(W/2,H*.52,r*inner,W/2,H*.52,r*1.05);q.addColorStop(0,color+'00');q.addColorStop(1,color);g.globalAlpha=alpha;g.fillStyle=q;g.fillRect(0,0,W,H);g.globalAlpha=1;};
    shade(s.dim*.8,.5,'#050814');shade(s.edge,.55,'#3c112e');
    if(s.lines)rays(g,s.lines,s.t);
    if(s.flash){const k=1-(s.t-s.flash.t)/.25;if(k>0){g.globalAlpha=clamp(s.flash.v*k*k);g.fillStyle='#fff';g.fillRect(0,0,W,H);g.globalAlpha=1;}}
    bars(g,s.dim);
    if(s.chain)chain(g,s.chain.text,s.chain.finish,s.t-s.chain.t);
    // The big written word of the final blow lands where the title is, except in a wide picture: the title makes room and slides in again.
    const word=shape!=='wide'&&s.chain?.finish?s.t-s.chain.t:-1,held=lasts(true);
    if(titles&&s.title!==null&&!s.end&&(word<0||word>=held))title(g,Math.min(s.t-s.title,word<0?9:word-held));
    if(s.banner){const a=s.t-s.banner.t;if(a<s.banner.dur){const pop=1+1.1*(1-out(a/.16));g.save();g.globalAlpha=clamp(a/.05)*clamp((s.banner.dur-a)*5);g.translate(W/2,H*.44);g.rotate(-.08);g.scale(pop,pop);say(g,s.banner.text,0,0,Math.min(300*u,.86*W/wide(g,s.banner.text,1)),{align:'center',fill:'#ffe14a',drop:'#c81f12',width:.12});g.restore();}}
    if(s.card)card(g,s.card,s.calm);
    if(s.end)closing(g,s.end,s.calm);
  };
}

// ==== The hero as a cut-out, straight from the 3D model: the HUD portraits are far too small for a full phone screen ====
const lap=ms=>new Promise(r=>setTimeout(r,ms));
// Give the page a moment between two frames. Unlike a timer this is not slowed down to one frame per second or four milliseconds.
const beat=()=>new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();r();};c.port2.postMessage(0);});
// Every copy of a fighter keeps his bones in a texture of its own on the graphics card.
const bones=root=>root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose();});
export async function cutout(renderer,id,mood){
  const cfg=TRIPO_CHARS[id],h=HERO[id];if(!cfg||!h)return null;
  const g=instantiate(await loadGlbModel(tripoUrl(cfg)),{ink:.0034,preserveMaterials:true,inkSkip:n=>/^Tripo(Eyes|Blush|Brow|Mouth|Tear)/.test(n)});
  configureTripo(g,cfg);
  const W=1500,H=1400,set=new THREE.Scene(),pivot=new THREE.Group(),sun=new THREE.DirectionalLight('#fff3d6',2.1),rim=new THREE.DirectionalLight(LOOK[id].a,1.6);
  sun.position.set(-10,22,14);rim.position.set(9,6,-8);pivot.add(g.root);pivot.rotation.y=h.yaw;set.add(new THREE.HemisphereLight('#fff6dc','#5f8aa0',1.5),sun,rim,pivot);
  const fierce=mood==='fierce';
  g.pose(fierce?h.clip:'idle',fierce?h.frame/24:0);g.drawFace?.(fierce?{mouth:'grit',brows:'angry'}:{eyes:'wide',brows:'sad',mouth:'frown',sweat:true});
  const size=fierce?h.size:2,mid=fierce?h.at:h.face-.12,cam=new THREE.OrthographicCamera(-size/2*W/H,size/2*W/H,size/2,-size/2,.01,50);cam.position.set(0,mid+.06,8);cam.lookAt(0,mid,0);
  // The game's canvas has no transparency. Seen once on black and once on white, whatever differs is background.
  const shot=color=>{const c=canvasOf(W,H),x=c.getContext('2d',{willReadFrequently:true});set.background=new THREE.Color(color);renderer.render(set,cam);x.drawImage(renderer.domElement,0,0,W,H);return {c,x,d:x.getImageData(0,0,W,H)};};
  renderer.setPixelRatio(1);renderer.setSize(W,H,false);
  const black=shot('#000'),white=shot('#fff'),a=black.d.data,b=white.d.data;
  for(let i=0;i<a.length;i+=4){
    const alpha=255-clamp(((b[i]-a[i])+(b[i+1]-a[i+1])+(b[i+2]-a[i+2]))/3,0,255);
    if(alpha>4)for(let j=0;j<3;j++)a[i+j]=Math.min(255,a[i+j]*255/alpha);
    a[i+3]=alpha>4?alpha:0;
  }
  black.x.putImageData(black.d,0,0);
  g.root.traverse(o=>{for(const m of [o.material].flat())if(o.isMesh&&m&&m.isMeshStandardMaterial)m.dispose();});bones(g.root);g.disposePortrait?.();
  return black.c;
}
const picture=url=>new Promise(r=>{if(!url)return r(null);const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=url;});

// ==== The projector: draws moment t of a take ====
// While it does, arena.js sees copies of the page's elements, timers and a clock that belong to the recording.
function createStand(take,heard){
  let nodes=new Map(),t=0;const timers=createTimers();
  const stand={cast:take.cast,shown:{},
    el(id){
      if(!nodes.has(id)){const real=document.getElementById(id),copy=real&&real.cloneNode(!['select','arena','touchPad','controlHelp','result'].includes(id));if(id==='select')copy.hidden=true;nodes.set(id,copy);}
      return nodes.get(id);
    },
    now:()=>1e5+t*1000,later:timers.later,cancel:timers.cancel,
    tell(what,...args){
      if(what==='flash')stand.shown.flash={t,v:args[0]??.25};
      if(what==='lines')stand.shown.lines={t,peak:args[0]??.55,dur:args[1]??.32,seed:Math.floor(t*60)%97};
      if(what==='banner'&&/K\.O/.test(args[0]))stand.shown.banner={t,text:'K.O.',dur:args[2]??1.1};
    },
    clock(to){t=to;timers.run(t);},
    hear:(name,...args)=>heard.push({t,name,args}),
    reset(){nodes=new Map();timers.clear();stand.shown={};t=0;}
  };
  return stand;
}
function createRoll(kit,take){
  const {renderer,scene,camera,audio,trade}=kit,calls=[],stand=createStand(take,calls),set=kit.blank(take),reader=createReader(take);
  const total=take.seconds+END;let W=0,H=0,last=0,fresh=true,shown={},chain=null,title=null;
  // Everything between here and the end of `fn` happens to the recording; the match gets its own state back whatever goes wrong.
  function inside(fn){
    kit.roll(stand);audio.divert(stand.hear);
    try{trade(set);try{return fn();}finally{trade(set);}}
    finally{audio.divert(null);kit.roll(null);}
  }
  function restart(){inside(()=>kit.wipe(false));reader.rewind();stand.reset();calls.length=0;last=0;fresh=true;chain=title=null;}
  // `draw` false: only live through the moment (for its sounds), without the renderer.
  function frame(t,draw=true){
    const dt=Math.max(0,t-last),held=Math.min(t,take.seconds),ending=clamp((t-take.seconds)/END);last=t;
    return inside(()=>{
      const w=reader.at(held);stand.clock(t);
      if(W)camera.aspect=W/H;
      if(fresh){kit.settle(w);fresh=false;}
      kit.step(w,dt);
      camera.aspect=W/H;camera.updateProjectionMatrix();
      if(draw&&ending*END<.24)renderer.render(scene,camera);
      const card=cardOf(w,OPENING),film=w.cinema?.level===3,text=film&&!card?stand.el('cineChain')?.textContent||'':'';
      if(text!==(chain?.text||''))chain=text?{text:text.replace(/\s+/g,' '),finish:text.startsWith('终击'),t}:null;
      if(title===null&&t>=take.film+OPENING-.1)title=t;
      shown={t,card,chain,title,end:ending>0?ending*END:0,calm:kit.reduceMotion,dim:kit.dim(),impact:stand.el('arena').classList.contains('impact'),
        edge:clamp(Number(stand.el('impactEdge')?.style.opacity)||0),...stand.shown};
      return shown;
    });
  }
  return {take,total,calls,frame,restart,
    size(w,h){W=w;H=h;renderer.setPixelRatio(1);renderer.setSize(W,H,false);},
    async load(gone){inside(()=>{kit.settle(reader.at(0));kit.step(reader.at(0),0);});for(let n=0;n<150&&!gone()&&!inside(kit.ready);n++)await lap(60);if(!gone())restart();},
    dispose(){inside(()=>{kit.wipe(true);for(const m of kit.models())if(m){bones(m.root);kit.dispose.fighter(m);}const own=kit.stage();if(own){bones(own.group);kit.dispose.stage(own);}});
      renderer.info.render.frame++;}};   // three.js uploads a geometry once per frame number: without a new one the next picture would think the freed models are still on the card
}

// ==== Writing the file ====
const stopped=()=>new DOMException('cancelled','AbortError');
const H264=['avc1.64002A','avc1.4D402A','avc1.42E02A','avc1.640028','avc1.4D4028','avc1.42E028'];
async function videoConfig(width,height,framerate){
  if(!globalThis.VideoEncoder||!globalThis.VideoFrame)return null;
  for(const codec of H264){
    const config={codec,width,height,framerate,bitrate:Math.round((framerate>30?15e6:10e6)*Math.min(1,width*height/2073600)),avc:{format:'avc'}};
    try{if((await VideoEncoder.isConfigSupported(config)).supported)return config;}catch{}
  }
  return null;
}
const AAC={codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:192000};
async function aacReady(){try{return Boolean(globalThis.AudioEncoder&&globalThis.AudioData&&(await AudioEncoder.isConfigSupported(AAC)).supported);}catch{return false;}}
const recorderType=()=>['video/mp4;codecs=avc1.64002A,mp4a.40.2','video/mp4;codecs=avc1.42E02A,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>{try{return globalThis.MediaRecorder?.isTypeSupported(t);}catch{return false;}})||'';
const bytesOf=d=>d instanceof ArrayBuffer?new Uint8Array(d.slice(0)):new Uint8Array(d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength));
async function encodeAac(lanes){   // lanes: left and right as Float32Array -> {samples, asc}
  const samples=[],n=lanes[0].length;let asc=null,fail=null;
  const enc=new AudioEncoder({output(chunk,meta){const d=new Uint8Array(chunk.byteLength);chunk.copyTo(d);samples.push(d);if(meta?.decoderConfig?.description)asc=bytesOf(meta.decoderConfig.description);},error(e){fail=e;}});
  enc.configure(AAC);
  for(let i=0;i<n;i+=4800){
    const len=Math.min(4800,n-i),data=new Float32Array(len*2);data.set(lanes[0].subarray(i,i+len));data.set(lanes[1].subarray(i,i+len),len);
    const d=new AudioData({format:'f32-planar',sampleRate:AAC.sampleRate,numberOfFrames:len,numberOfChannels:2,timestamp:Math.round(i*1e6/AAC.sampleRate),data});enc.encode(d);d.close();
  }
  await enc.flush();enc.close();if(fail)throw fail;
  return {samples,asc:asc||Uint8Array.from([0x11,0x90])};
}
// An AAC encoder starts with a little silence of its own, and how much differs between systems. One click, encoded and decoded, tells.
let lateness=null;
async function priming(){
  if(lateness!==null)return lateness;
  lateness=2112;
  try{
    const click=new Float32Array(16384);for(let i=0;i<64;i++)click[6000+i]=Math.sin(i*.6)*Math.sin(i/64*Math.PI)*.9;
    const {samples,asc}=await encodeAac([click,click]);let at=0,best=0,where=0;
    const dec=new AudioDecoder({output(d){const x=new Float32Array(d.numberOfFrames);d.copyTo(x,{planeIndex:0,format:'f32-planar'});for(let i=0;i<x.length;i++)if(Math.abs(x[i])>best){best=Math.abs(x[i]);where=at+i;}at+=x.length;d.close();},error(){}});
    dec.configure({codec:AAC.codec,sampleRate:AAC.sampleRate,numberOfChannels:2,description:asc});
    samples.forEach((data,i)=>dec.decode(new EncodedAudioChunk({type:'key',timestamp:Math.round(i*1024e6/AAC.sampleRate),data})));
    await dec.flush();dec.close();
    let peak=0,home=0;click.forEach((v,i)=>{if(Math.abs(v)>peak){peak=Math.abs(v);home=i;}});
    if(best>.2&&where-home>=0&&where-home<4096)lateness=where-home;
  }catch{}
  return lateness;
}
// Frame by frame, as fast or as slowly as this machine can: the picture never stutters. job: {roll, paint, canvas, W, H, sound, progress, signal}
async function bake(job,config){
  const {roll,signal}=job;let fps=config.framerate,samples,avcC,color,fail,enc,began;
  const open=()=>{
    samples=[];avcC=color=fail=null;
    enc=new VideoEncoder({output(chunk,meta){
      const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);samples.push({data,pts:Math.round(chunk.timestamp*fps/1e6),key:chunk.type==='key'});
      const d=meta?.decoderConfig;if(d?.description){avcC=bytesOf(d.description);color=d.colorSpace;}
    },error(e){fail=e;}});
    enc.configure(config);roll.restart();began=performance.now();
  };
  open();
  try{
    let count=Math.round(roll.total*fps);
    for(let i=0;i<count;i++){
      while(document.hidden&&!signal.aborted){const from=performance.now();await lap(200);began+=performance.now()-from;}   // a page in the background may lose the graphics card: wait for the player
      while(enc.encodeQueueSize>3&&!fail&&!signal.aborted)await beat();
      if(signal.aborted)throw stopped();if(fail)throw fail;
      job.paint(roll.frame(i/fps));
      const frame=new VideoFrame(job.canvas,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});
      enc.encode(frame,{keyFrame:i%fps===0});frame.close();
      job.progress((i+1)/count*.94);await beat();
      if(fps>30&&i===45&&(performance.now()-began)/45*count>45000){   // a slow phone: half the frames, half the wait
        const slower=await videoConfig(config.width,config.height,30);if(slower){enc.close();config=slower;fps=30;open();count=Math.round(roll.total*30);i=-1;}
      }
    }
    await enc.flush();if(fail)throw fail;
  }finally{if(enc.state!=='closed')enc.close();}
  let audio=null;
  if(job.sound){
    const lanes=await job.mix();if(signal.aborted)throw stopped();
    audio={...await encodeAac(lanes),rate:AAC.sampleRate,channels:2,priming:await priming()};
  }
  job.progress(1);
  const {parts}=muxMp4({width:job.W,height:job.H,fps,video:{avcC,color,samples},audio});
  return {blob:new Blob(parts,{type:'video/mp4'}),fps};
}
// Without WebCodecs the browser films the canvas in real time.
async function record(job,mime,speaker){
  const {roll,signal}=job,fps=30,pcm=job.sound?await rehearse(job):null,stream=job.canvas.captureStream(fps),chunks=[];let source=null;
  if(signal.aborted)throw stopped();
  roll.restart();job.paint(roll.frame(0));
  if(speaker&&speaker.state!=='running')await Promise.race([speaker.resume(),lap(800)]);   // may never answer when the browser wants another tap first
  const loud=Boolean(pcm&&speaker?.state==='running');
  if(loud){
    const buffer=speaker.createBuffer(2,pcm[0].length,AAC.sampleRate),to=speaker.createMediaStreamDestination();pcm.forEach((d,i)=>buffer.copyToChannel(d,i));
    source=speaker.createBufferSource();source.buffer=buffer;source.connect(to);for(const t of to.stream.getAudioTracks())stream.addTrack(t);
  }
  const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:12e6,audioBitsPerSecond:192000}),done=new Promise((ok,no)=>{rec.onstop=ok;rec.onerror=e=>no(e.error||Error('recorder'));});done.catch(()=>{});
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
  rec.start(1000);let t=0,last=performance.now(),from=0,moved=last,heard=-1;
  if(source){source.start();from=speaker.currentTime;}
  try{
    while(t<roll.total){
      if(signal.aborted)throw stopped();
      if(document.hidden){rec.pause();await speaker?.suspend();while(document.hidden&&!signal.aborted)await lap(200);if(speaker)await Promise.race([speaker.resume(),lap(800)]);if(rec.state==='paused')rec.resume();last=moved=performance.now();continue;}
      await job.tick();const now=performance.now();
      if(source){if(speaker.currentTime!==heard){heard=speaker.currentTime;moved=now;}else if(now-moved>3000)throw Error('sound stopped');}
      t=source?Math.max(t,speaker.currentTime-from):t+Math.min(.1,(now-last)/1000);last=now;
      job.paint(roll.frame(Math.min(t,roll.total)));job.progress(Math.min(1,t/roll.total));
    }
    await lap(120);
  }finally{if(rec.state!=='inactive')rec.stop();try{source?.stop();}catch{}for(const k of stream.getTracks())k.stop();}
  await done;
  return {blob:new Blob(chunks,{type:mime.split(';')[0]}),fps,mute:job.sound&&!loud};
}
// Live through the take once without drawing it, to know its sounds beforehand.
async function rehearse(job){
  const {roll}=job;roll.restart();
  for(let i=0;i<roll.total*60;i++){roll.frame(i/60,false);if(i%12===0){await beat();if(job.signal.aborted)throw stopped();}}
  return job.mix();
}

// ==== The panel ====
export function createStudio(kit){
  const {tape,audio,renderer}=kit,box=document.createElement('dialog'),toast=document.createElement('button');
  box.id='studio';box.setAttribute('aria-labelledby','studioTitle');
  box.innerHTML=`<div class="studio-head"><h2 id="studioTitle">奥义录像室</h2><span id="studioFriend" role="status" hidden>朋友已准备再战</span><button id="studioClose" aria-label="关闭录像室">×</button></div>
<div class="studio-body"><div class="studio-screen"><canvas id="studioScreen" role="img" aria-label="视频预览"></canvas><video id="studioVideo" controls playsinline loop hidden></video><span id="studioWait">正在装胶片…</span></div>
<div class="studio-side"><h3>选一招</h3><div id="studioTakes" role="group" aria-label="选择奥义"></div>
<div id="studioSet"><h3>画面</h3><div id="studioShapes" role="group" aria-label="画面比例"></div><div class="studio-ticks"><button id="studioSound" role="switch" aria-checked="true">声音</button><button id="studioWords" role="switch" aria-checked="true">标题文字</button></div></div>
<div id="studioBusy" hidden><div class="studio-bar"><i></i></div><p><span id="studioStep" role="status">正在生成… 0%</span><button id="studioCancel" class="ghost">取消</button></p></div>
<p id="studioNote" role="status"></p>
<div class="studio-go"><button id="studioMake">生成视频</button><a id="studioSave" class="button" hidden>保存到本机</a><button id="studioShare" hidden>分享</button><button id="studioAgain" class="ghost" hidden>重新设置</button></div></div></div>`;
  toast.id='studioToast';toast.hidden=true;toast.innerHTML='<span>🎬 录下刚才的奥义</span><kbd>V</kbd>';toast.setAttribute('aria-keyshortcuts','V');
  document.body.append(toast,box);
  const at=id=>box.querySelector('#'+id),screen=at('studioScreen'),video=at('studioVideo'),phone=kit.touch||innerWidth<innerHeight;
  const want={shape:phone?'tall':'wide',sound:true,words:true};
  let open=false,visit=0,take=null,roll=null,paint=null,busy=null,made=null,url='',ratio=1,hide=0,arts=new Map(),clock=0,raf=0,then=0;
  const art=(id,mood)=>arts.get(id+mood)||null;

  function fill(){
    at('studioTakes').replaceChildren(...[...tape.takes].reverse().map(t=>{
      const b=document.createElement('button'),i=document.createElement('img'),s=document.createElement('span'),n=document.createElement('b'),p=document.createElement('small');
      i.alt='';i.src=kit.art(t.hero,'fierce');n.textContent=ultName(t.hero);p.textContent=heroOf(t.hero).name+' · '+(STAGES[t.stage]?.name||'');s.append(n,p);b.append(i,s);
      b.style.setProperty('--c',LOOK[t.hero]?.c||'#a42e25');b.setAttribute('aria-pressed',t===take);b.onclick=()=>choose(t);return b;
    }));
    at('studioShapes').replaceChildren(...Object.entries(SHAPES).map(([key,s])=>{
      const b=document.createElement('button'),n=document.createElement('b'),p=document.createElement('small');n.textContent=s.name;p.textContent=s.hint;b.dataset.shape=key;b.append(n,p);
      b.setAttribute('aria-pressed',key===want.shape);b.onclick=()=>{want.shape=key;fill();fit();};return b;
    }));
    at('studioSound').setAttribute('aria-checked',want.sound);at('studioWords').setAttribute('aria-checked',want.words);
  }
  const say=(text='')=>{at('studioNote').textContent=text;};
  function stage(name){   // 'set' | 'busy' | 'done'
    box.dataset.step=name;
    for(const [id,on] of [['studioSet','set'],['studioBusy','busy'],['studioMake','set'],['studioSave','done'],['studioAgain','done']])at(id).hidden=name!==on;
    at('studioShare').hidden=name!=='done'||!made?.share;video.hidden=name!=='done';screen.hidden=name==='done';
    for(const b of at('studioTakes').children)b.disabled=name==='busy';
  }
  function drop(){video.pause();video.removeAttribute('src');video.load();if(url)URL.revokeObjectURL(url);url='';made=null;}
  // The preview: the same picture at half the size, silent, over and over.
  function fit(){
    if(!roll||!open)return;
    const s=SHAPES[want.shape],k=.5;screen.width=s.w*k;screen.height=s.h*k;
    roll.size(screen.width,screen.height);const g=screen.getContext('2d'),p=createPainter({W:screen.width,H:screen.height,take:roll.take,art,titles:want.words});
    paint=state=>p(g,renderer.domElement,state);roll.restart();clock=0;
  }
  function show(t){if(roll&&paint)paint(roll.frame(t));}
  function loop(now){
    if(!open)return;raf=requestAnimationFrame(loop);
    const dt=Math.min(.05,(now-then)/1000);then=now;if(!roll||!paint||busy||made||document.hidden)return;
    try{clock+=dt;if(clock>roll.total+.25){roll.restart();clock=0;}show(Math.min(clock,roll.total));}
    catch(e){console.warn('studio preview',e);paint=null;say('这段录像放不出来，换一招试试。');}
  }
  async function choose(t){
    if(!open||busy)return;
    const id=++visit,gone=()=>id!==visit||!open;drop();stage('set');say();take=t;fill();paint=null;box.classList.add('loading');
    if(roll){roll.dispose();roll=null;}
    try{
      const next=createRoll(kit,t);roll=next;await next.load(gone);if(gone())return;
      for(const [who,mood] of [[t.hero,'fierce'],[t.foe,'sweat']])if(who&&!arts.has(who+mood)){
        let image=null;try{image=await cutout(renderer,who,mood);}catch(e){console.warn('studio cut-out',e);}
        if(gone())return;arts.set(who+mood,image||await picture(kit.art(who,mood)));
      }
      if(gone())return;box.classList.remove('loading');fit();
    }catch(e){console.warn('studio',e);if(!gone())say('这段录像放不出来，换一招试试。');}
  }
  async function make(){
    if(!roll||!paint||busy)return;
    const s=SHAPES[want.shape],stop=new AbortController(),signal=stop.signal,AC=globalThis.AudioContext||globalThis.webkitAudioContext;busy=stop;drop();stage('busy');say();at('studioCancel').focus();
    // iOS only lets sound start right inside the tap, so the recorder's sound output is opened before anything is awaited
    const speaker=want.sound&&!globalThis.AudioEncoder&&AC?new AC({sampleRate:AAC.sampleRate}):null;speaker?.resume();
    const canvas=canvasOf(s.w,s.h),g=canvas.getContext('2d',{alpha:false}),mine=roll,began=performance.now();
    let shownAt=0;
    const job={roll,canvas,W:s.w,H:s.h,sound:want.sound,signal,paint:null,tick:()=>new Promise(r=>requestAnimationFrame(r)),
      progress(v){const now=performance.now();if(now-shownAt<90&&v<1)return;shownAt=now;at('studioStep').textContent='正在生成… '+Math.floor(v*100)+'%';box.querySelector('.studio-bar i').style.width=v*100+'%';
        if(!kit.reduceMotion){const p=screen.getContext('2d');p.drawImage(canvas,0,0,screen.width,screen.height);}},
      async mix(){const b=await renderSound({calls:[...mine.calls,{t:mine.take.seconds,name:'play',args:['whoosh',{heavy:true}]},{t:mine.take.seconds+.2,name:'play',args:['cannon',{}]}],seconds:mine.total,stage:mine.take.stage,drop:mine.take.out,score:audio.score,rate:AAC.sampleRate});return [b.getChannelData(0),b.getChannelData(1)];}};
    try{
      const p=createPainter({W:s.w,H:s.h,take:roll.take,art,titles:want.words});job.paint=state=>p(g,renderer.domElement,state);roll.size(s.w,s.h);
      const config=await videoConfig(s.w,s.h,60)||await videoConfig(s.w,s.h,30),aac=want.sound&&await aacReady(),type=recorderType();let note='',result=null;
      if(config&&(aac||!want.sound))result=await bake(job,config);
      else if(type.startsWith('video/mp4')||type&&!config){
        result=await record(job,type,speaker||(want.sound&&AC?new AC({sampleRate:AAC.sampleRate}):null));
        if(result.mute)note='浏览器没有放行声音，所以这段视频是无声的。再点一次「生成视频」试试。';
        if(!type.startsWith('video/mp4'))note='这个浏览器只能生成 WebM 视频，有些 App 不认它。换用 Chrome 或 Safari 就能得到 MP4。';
      }
      else if(config){job.sound=false;result=await bake(job,config);note='这个浏览器不会把声音写进 MP4，所以这段视频没有声音，发布时可以配首歌。';}
      else throw Object.assign(Error('no encoder'),{friendly:'这个浏览器还不会生成视频。换用新版 Chrome、Edge 或 Safari 试试。'});
      if(signal.aborted||!open)throw stopped();
      const mp4=result.blob.type==='video/mp4',name=fileName(heroOf(roll.take.hero).name,mp4?'mp4':'webm'),file=new File([result.blob],name,{type:result.blob.type});
      let share=false;try{share=Boolean(navigator.canShare?.({files:[file]}));}catch{}
      made={blob:result.blob,file,name,share,fps:result.fps,ms:performance.now()-began,note};url=URL.createObjectURL(file);busy=null;
      at('studioSave').href=url;at('studioSave').download=name;video.src=url;video.muted=false;stage('done');
      say(note||(share&&kit.touch?'做好了！点「分享」可以存进相册，或者直接发给朋友。':'做好了！保存下来，就能发给大家看。')+' '+(result.blob.size/1048576).toFixed(1)+'\u00a0MB');
      video.play().catch(()=>{video.muted=true;video.play().catch(()=>{});});(share&&kit.touch?at('studioShare'):at('studioSave')).focus();
    }catch(e){
      busy=null;
      if(open&&roll===mine){stage('set');if(!signal.aborted){console.warn('studio export',e);}say(signal.aborted?'已取消。':e.friendly||'这次没有生成成功，再试一次吧。');try{fit();}catch{}at('studioMake').focus();}
    }finally{busy=null;speaker?.close();}
    return made;
  }
  function begin(t=tape.takes.at(-1)){
    if(open||!t)return;
    open=true;ratio=renderer.getPixelRatio();kit.pause();offer(false);audio.hold(true);box.showModal();then=performance.now();raf=requestAnimationFrame(loop);return choose(t);
  }
  function close(){
    if(!open)return;
    open=false;visit++;busy?.abort();busy=null;cancelAnimationFrame(raf);
    try{roll?.dispose();}catch(e){console.warn('studio close',e);}
    roll=null;paint=null;arts=new Map();drop();if(box.open)box.close();
    renderer.setPixelRatio(ratio);audio.hold(false);kit.resume();
  }
  function offer(on){clearTimeout(hide);toast.hidden=!on;if(on)hide=setTimeout(()=>{toast.hidden=true;},7000);}
  at('studioClose').onclick=close;at('studioMake').onclick=make;at('studioCancel').onclick=()=>busy?.abort();at('studioAgain').onclick=()=>{drop();stage('set');say();fit();at('studioMake').focus();};
  at('studioSound').onclick=()=>{want.sound=!want.sound;fill();};at('studioWords').onclick=()=>{want.words=!want.words;fill();fit();};
  at('studioShare').onclick=async()=>{try{await navigator.share({files:[made.file]});}catch(e){if(e?.name!=='AbortError')say('分享没有打开，先保存到本机吧。');}};
  toast.onclick=()=>begin();
  box.oncancel=e=>{if(busy){e.preventDefault();busy.abort();}};box.onclose=()=>{if(!box.open)close();};   // the event comes late: by then the panel may be open again
  addEventListener('keydown',e=>{if(e.code==='KeyV'&&!toast.hidden&&!open&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.target.closest?.('input,textarea,select')){e.preventDefault();begin();}});
  return {get open(){return open;},show:begin,close,offer,friend(on){if(at('studioFriend').hidden===on)at('studioFriend').hidden=!on;},
    pad(s){   // left and right walk through the buttons, A presses, B goes back
      if(s.back){busy?busy.abort():close();return;}
      const all=[...box.querySelectorAll('button,a')].filter(b=>!b.disabled&&b.offsetParent),i=all.indexOf(document.activeElement);
      if(s.direction)all[(i+(/Right|Down/.test(s.direction)?1:all.length-1))%all.length]?.focus();
      else if(s.confirm||s.start)(all[i]||at('studioMake')).click();
    },
    // for the headless checks (?debug)
    probe:{want,make,choose,fit,show,box,get roll(){return roll;},get made(){return made;},get busy(){return Boolean(busy);},get ready(){return Boolean(paint)&&!busy;},get arts(){return arts;}}};
}
