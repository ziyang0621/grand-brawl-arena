// Background crew: small original sailors / islanders who man the cannons and throw the snowballs,
// so a hazard coming from outside the arena has a visible culprit with a wind-up the player can read.
import * as THREE from './vendor/three.module.js';
import {mesh,box,sphere,cylinder,cone,fxMesh,ink} from './arena-gfx.js';
import {loadGlbModel,instantiate} from './arena-glb.js';

// Tripo-scanned spectators (tools/blender/animate_tripo_crowd.py) replace the block figures once they have loaded, so the crowd matches
// the fighters' look. Until then (or if a file is missing) the block figure stays. Clips: idle, cheer, reach, pat, throw.
const CROWD_GLB={sailor:'models/tripo-crowd-sailor.glb',islander:'models/tripo-crowd-islander.glb',desert:'models/tripo-crowd-desert.glb'};
const CROWD_SCALE=2.9;
function upgrade(g,kind){
  const url=CROWD_GLB[kind];if(!url)return;
  loadGlbModel(url).then(model=>{
    if(g.userData.glb)return;
    const glb=instantiate(model,{ink:.012,preserveMaterials:true});
    glb.root.rotation.y=-Math.PI/2;glb.root.scale.setScalar(CROWD_SCALE);
    glb.root.traverse(o=>{if(o.isMesh)o.userData.shared=true;});   // geometry and materials belong to the loader cache: never dispose them with the stage
    for(const part of [g.userData.body,...g.userData.legs])part.visible=false;
    g.add(glb.root);g.userData.glb=glb;
    // the torch moves from the block figure's hand to a fixed spot by the scan's right hand
    const torch=g.userData.torch;g.add(torch);torch.position.set(.35,1.45,.9);torch.rotation.set(.6,0,0);
    glb.set('idle',0);glb.update(0);
  }).catch(()=>{});
}
// The onlookers have a clock of their own: a blend needs time to pass (update(0) would leave the next clip at nothing for ever).
function breathe(glb){const now=performance.now()/1000,dt=Math.min(.1,Math.max(0,now-(glb.clock??now)));glb.clock=now;glb.update(dt);}
function clip(c,name,time){const glb=c.userData.glb;if(!glb)return false;const a=glb.actions[name];if(!a)return false;const d=a.getClip().duration;glb.set(name,((time%d)+d)%d,{fade:.18});breathe(glb);return true;}
function clipAt(c,name,k){const glb=c.userData.glb;if(!glb)return false;const a=glb.actions[name];if(!a)return false;glb.set(name,Math.max(0,Math.min(1,k))*a.getClip().duration,{fade:.12});breathe(glb);return true;}

const LOOKS={
  sailor:{shirt:'#f4f1e6',stripe:'#2f6fb0',pants:'#2b3a55',skin:'#f0c49a',hair:'#3a2a1e',hat:'bandana',hatColor:'#d4462f'},
  desert:{shirt:'#f4ead2',stripe:'#c93a3a',pants:'#d8b072',skin:'#d9a57a',hair:'#1e1a17',hat:'beanie',hatColor:'#f1e3c0'},
  islander:{shirt:'#d9455f',stripe:'#ffffff',pants:'#4a5568',skin:'#f5cda8',hair:'#6b4a2a',hat:'beanie',hatColor:'#6fb7e8'}
};
// Faces forward (+z). Pivots: body at the hips (lean / bounce), arms at the shoulders.
export function crewMate(kind='sailor'){
  const L=LOOKS[kind]||LOOKS.sailor,g=new THREE.Group(),legs=[],arms=[];
  for(const s of [-1,1]){const leg=new THREE.Group();leg.position.set(s*.2,.95,0);g.add(leg);cylinder(.15,.14,.95,L.pants,leg,0,-.45,0,8);box(.34,.16,.5,'#2a1d17',leg,0,-.95,.08);legs.push(leg);}
  const body=new THREE.Group();body.position.y=.95;g.add(body);
  cylinder(.36,.42,.95,L.shirt,body,0,.48,0,10);
  for(const y of [.2,.5,.8])cylinder(.385,.385,.09,L.stripe,body,0,y,0,10);
  const head=new THREE.Group();head.position.y=1.38;body.add(head);
  sphere(.47,L.skin,head,0,.14,0,14);
  for(const s of [-1,1]){sphere(.075,'#17120f',head,s*.17,.17,.42,6);sphere(.025,'#ffffff',head,s*.15,.2,.47,4);}
  const mouth=sphere(.07,'#8a2f2f',head,0,-.05,.44,6);mouth.scale.set(1.4,.6,.5);
  sphere(.5,L.hair,head,0,.3,-.04,12).scale.set(1,.82,1);
  if(L.hat==='bandana'){cylinder(.5,.5,.12,L.hatColor,head,0,.4,0,14);const knot=cone(.12,.4,L.hatColor,head,.1,.35,-.5,5);knot.rotation.x=-1.9;}
  else{sphere(.5,L.hatColor,head,0,.38,0,12).scale.set(1,.62,1);sphere(.14,'#ffffff',head,0,.8,0,8);cylinder(.52,.52,.1,'#ffffff',head,0,.28,0,14);}
  for(const s of [-1,1]){const arm=new THREE.Group();arm.position.set(s*.5,.82,0);body.add(arm);cylinder(.12,.11,.78,L.shirt,arm,0,-.38,0,8);sphere(.14,L.skin,arm,0,-.82,0,8);arms.push(arm);}
  // torch (held in the right hand when lighting a fuse) and a snowball slot
  const torch=new THREE.Group();torch.position.set(0,-.85,.12);arms[1].add(torch);torch.visible=false;
  cylinder(.04,.05,.7,'#6a4a2a',torch,0,.3,0,6);
  const flame=fxMesh(new THREE.SphereGeometry(.17,8,6),'#ff9a2a',torch,0,.75,0,.95);flame.scale.set(1,1.5,1);
  ink(g,.04);g.userData={body,head,legs,arms,torch,flame};upgrade(g,kind);return g;
}

// Cannon crew: lights the fuse as the wind-up fills (k 0..1), then hops back and cheers.
export function poseCannonCrew(c,k,t,fired,after){
  const {body,head,arms,legs,torch,flame}=c.userData;
  torch.visible=true;flame.scale.set(1+.15*Math.sin(t*30),1.5+.35*Math.sin(t*23),1);
  if(c.userData.glb){if(!fired)clipAt(c,'reach',Math.min(1,k*1.4));else{torch.visible=false;c.position.y=Math.sin(Math.min(1,after/.45)*Math.PI)*.4;clip(c,'cheer',after);}return;}
  if(!fired){
    const reach=Math.min(1,k*1.4);
    body.rotation.x=.12+reach*.25;body.position.y=.95-reach*.08;head.rotation.x=-.15;head.rotation.y=Math.sin(t*3)*.1;
    arms[1].rotation.set(-1.1-reach*.6,0,-.15);arms[0].rotation.set(-.3+Math.sin(t*14)*.08*k,0,.35);
    legs[0].rotation.x=-.2;legs[1].rotation.x=.15;
  }else{
    const r=Math.min(1,after/.5),hop=Math.sin(Math.min(1,after/.45)*Math.PI);
    c.position.y=hop*.5;body.rotation.x=-.2*hop;torch.visible=false;
    arms[0].rotation.set(-2.9,0,.25);arms[1].rotation.set(-2.7+Math.sin(after*18)*.25,0,-.25);head.rotation.x=-.25;legs[0].rotation.x=legs[1].rotation.x=-.2*hop;
  }
}
// Snowball thrower: packs the ball (pats it, ball grows), winds back, then hurls it.
export function poseSnowCrew(c,k,t,fired,after){
  const {body,head,arms,legs}=c.userData;
  if(c.userData.glb){if(!fired){if(k<.7)clip(c,'pat',t);else clipAt(c,'throw',(k-.7)/.3*.45);}else if(after<.5)clipAt(c,'throw',.45+after/.5*.55);else clip(c,'cheer',after);return;}
  if(!fired){
    const pat=Math.sin(t*(10+k*8));
    body.rotation.x=.25+k*.15;head.rotation.x=.2;
    arms[0].rotation.set(-1.3+pat*.25,0,.2);arms[1].rotation.set(-1.3-pat*.25,0,-.2);
    // by the end the ball is lifted overhead for the throw
    const lift=Math.max(0,(k-.7)/.3);arms[0].rotation.x-=lift*1.3;arms[1].rotation.x-=lift*1.3;body.rotation.x-=lift*.5;
    legs[0].rotation.x=-.25;legs[1].rotation.x=.25;
  }else{
    const r=Math.min(1,after/.35),ease=1-(1-r)*(1-r);
    body.rotation.x=-.55+ease*1.0;head.rotation.x=-.1;
    arms[0].rotation.set(-2.6+ease*2.5,0,.15);arms[1].rotation.set(-2.6+ease*2.5,0,-.15);
    legs[0].rotation.x=-.5*ease;legs[1].rotation.x=.4*ease;
    if(after>.6){const cheer=Math.abs(Math.sin(after*8));arms[0].rotation.set(-2.9,0,.3);arms[1].rotation.set(-2.9,0,-.3);c.position.y=cheer*.18;}
  }
}
// Summoned partner assist crew: cook tosses meat, bombardier calls artillery, vanguard charges behind a buckler shield.
export function poseAssistCrew(c,role,t,phase){
  const {body,head,arms,legs,torch,flame}=c.userData;
  torch.visible=role==='bombard';
  if(torch.visible)flame.scale.set(1+.2*Math.sin(t*32),1.6+.35*Math.sin(t*25),1);
  if(c.userData.glb){
    if(role==='vanguard'&&phase==='charge')clip(c,'reach',t*2.4);
    else if(role==='vanguard'&&phase==='windup')clipAt(c,'reach',Math.min(1,t/.38));
    else if(t<1.1)clip(c,role==='bombard'?'reach':'throw',t*1.6);
    else clip(c,'cheer',t*1.2);
    return;
  }
  if(role==='vanguard'){
    const run=phase==='charge'?Math.sin(t*26):0;
    body.rotation.x=phase==='charge'?.34:.16;head.rotation.x=-.18;
    arms[0].rotation.set(-1.35,0,.35);arms[1].rotation.set(-.85+run*.35,0,-.2);
    legs[0].rotation.x=run*.65;legs[1].rotation.x=-run*.65;
  }else{
    const swing=Math.sin(t*14);
    body.rotation.x=.08+swing*.08;head.rotation.x=-.12;
    arms[0].rotation.set(-2.3+swing*.5,0,.28);arms[1].rotation.set(role==='bombard'?-2.5:-2.1-swing*.5,0,-.28);
    legs[0].rotation.x=swing*.2;legs[1].rotation.x=-swing*.2;
  }
}

// Cheering onlookers at the back edge of each stage: idle sway, now and then a jump with both arms up.
// [x, z, y, look, facing offset]; kept outside the playable z range (|z| <= 8).
const CROWD={
  port:{kind:'sailor',spots:[[-9.2,-10.4,.7],[-6.2,-10.5,.7],[6.2,-10.5,.7],[9.2,-10.4,.7]]},
  desert:{kind:'desert',spots:[[-14.8,-11.6,0],[-12.4,-12.4,0],[12.4,-12.4,0],[14.8,-11.6,0]]},
  snow:{kind:'islander',spots:[[-14.8,-11.6,0],[-12.4,-12.4,0],[12.4,-12.4,0],[14.8,-11.6,0]]}
};
export function addCrowd(group,stageId,anim){
  const cfg=CROWD[stageId]||CROWD.port,mates=[];
  cfg.spots.forEach(([x,z,y],i)=>{
    const m=crewMate(cfg.kind);m.position.set(x,y,z);m.rotation.y=Math.sign(-x)*.35;m.scale.setScalar(.92);
    group.add(m);mates.push({m,ph:i*1.7});
  });
  // React to the fight: cheer(1) is a roar (K.O., finisher), smaller values are a ripple for a good hit.
  const crowd={level:0,hold:0,cheer(power=.6,seconds=1.2){if(power>=crowd.level){crowd.level=power;crowd.hold=seconds;}}};
  anim.push((time,dt=.016)=>{
    crowd.hold-=dt;if(crowd.hold<=0)crowd.level=Math.max(0,crowd.level-dt*1.5);
    for(const {m,ph} of mates){
      const {body,head,arms,legs}=m.userData,t=time+ph,cycle=(t*.45)%1,idle=cycle>.7?Math.sin((cycle-.7)/.3*Math.PI):0,cheer=Math.max(idle,crowd.level*(.75+.25*Math.sin(t*9)));
      if(m.userData.glb){clip(m,cheer>.45?'cheer':'idle',cheer>.45?t*(1+crowd.level*.5):t*.8);continue;}
      m.position.y=(m.userData.baseY??=m.position.y)+Math.abs(Math.sin(t*(2.4+cheer*5)))*(.06+cheer*.35);
      body.rotation.x=.04+Math.sin(t*1.6)*.03;head.rotation.z=Math.sin(t*1.3)*.08;head.rotation.x=-.1*cheer;
      arms[0].rotation.set(-.3-cheer*2.8,0,-(.15+cheer*.45)-Math.sin(t*2)*.05);arms[1].rotation.set(-.3-cheer*2.8+Math.sin(t*9)*.15*cheer,0,.15+cheer*.45+Math.sin(t*2.2)*.05);
      legs[0].rotation.x=legs[1].rotation.x=0;
    }
  });
  return crowd;
}
