// One guard per character, in two sets. WORN is for the scanned fighters: they guard with the clips of tools/blender/tripo_guard.py, and only a little
// light is added on the shield, blade, fists, shin or staff. BUILDERS is for the old block models, which hold up a prop of their own:
//  swordsman  crossed-blade slash barrier with a spinning red crescent
//  guardian   a solid navy tower shield with a gold anchor crest
//  brawler    crossed orange fists inside a pulsing flame aura
//  gunner     a ring of orbiting cartridges around a purple hex plate
//  cook       a spinning ring of fire at knee height, one leg raised
//  stormcaller a wind-and-lightning ring with cloud puffs
// Every one of these props is opaque or nearly so (no more glass), and flashes when it takes a hit.
import * as THREE from './vendor/three.module.js';
import {box,sphere,cylinder,cone,ink,fxMesh} from './arena-gfx.js';
import {BUCKLER} from './arena-arms.js';

const solid=(color,opacity=1)=>new THREE.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity>=1,side:THREE.DoubleSide});
const arc=(inner,outer,start,len,color,opacity=.95)=>{const m=new THREE.Mesh(new THREE.RingGeometry(inner,outer,28,1,start,len),solid(color,opacity));return m;};
function bolt(parent,color,len=.9){
  const g=new THREE.Group(),pts=[[0,0],[.12,-len*.25],[-.1,-len*.45],[.13,-len*.7],[0,-len]];
  for(let i=0;i<pts.length-1;i++){const [x0,y0]=pts[i],[x1,y1]=pts[i+1],l=Math.hypot(x1-x0,y1-y0),seg=new THREE.Mesh(new THREE.PlaneGeometry(.05,l+.04),solid(color));seg.position.set((x0+x1)/2,(y0+y1)/2,0);seg.rotation.z=Math.atan2(x1-x0,-(y1-y0))*-1;g.add(seg);}
  parent.add(g);return g;
}

const BUILDERS={
  swordsman(g){
    // two blades crossed in front of the chest, and a red crescent that spins behind them
    const cross=new THREE.Group();cross.position.set(0,1.82,.85);g.add(cross);
    for(const s of [-1,1]){const b=box(.13,1.55,.05,'#eef6f8',cross,0,0,0);b.rotation.z=s*.9;const guard=box(.5,.09,.09,'#ffd24a',cross,Math.sin(s*.9)*.5,-Math.cos(.9)*.5,0);guard.rotation.z=s*.9;}
    const crescent=new THREE.Group();crescent.position.set(0,1.82,.7);g.add(crescent);
    crescent.add(arc(.72,.95,-1.2,2.4,'#e0432b'));crescent.add(arc(.9,1.02,-1.2,2.4,'#ffd24a'));
    const spark=[];for(let i=0;i<6;i++){const s=sphere(.06,'#fff2b0',g,0,0,0,6);s.userData.noInk=true;spark.push(s);}
    return {cross,crescent,spark,tick(t,k){crescent.rotation.z=t*3.5;cross.rotation.z=Math.sin(t*9)*.03;spark.forEach((s,i)=>{const a=t*4+i*1.05;s.position.set(Math.cos(a)*.95,1.82+Math.sin(a)*.95,.75);s.scale.setScalar(.8+.5*Math.sin(t*12+i));});}};
  },
  guardian(g){
    // a big solid tower shield: navy face, gold rim, white anchor crest and rivets
    const sh=new THREE.Group();sh.position.set(0,1.55,.95);sh.scale.setScalar(.82);g.add(sh);
    const rim=cylinder(.9,.9,.14,'#e8c060',sh,0,0,0,26);rim.rotation.x=Math.PI/2;
    const face=cylinder(.78,.78,.18,'#1d4f86',sh,0,0,.04,26);face.rotation.x=Math.PI/2;
    const boss=sphere(.2,'#f1e3b5',sh,0,0,.17,12);
    box(.12,.9,.05,'#f4f6f8',sh,0,.02,.14);box(.6,.11,.05,'#f4f6f8',sh,0,.22,.14);
    const anchor=new THREE.Mesh(new THREE.TorusGeometry(.22,.055,6,14,Math.PI),solid('#f4f6f8'));anchor.position.set(0,-.3,.14);anchor.rotation.z=Math.PI;sh.add(anchor);
    for(let i=0;i<8;i++){const a=i/8*Math.PI*2;sphere(.05,'#e8c060',sh,Math.cos(a)*.66,Math.sin(a)*.66,.16,6);}
    const ring=new THREE.Mesh(new THREE.RingGeometry(1.02,1.12,40),solid('#9fdcff',.0));ring.position.set(0,1.55,.98);g.add(ring);
    return {sh,ring,tick(t,k,flash){sh.position.y=1.55+Math.sin(t*3)*.02;sh.rotation.y=Math.sin(t*2)*.05;ring.material.opacity=Math.max(0,flash)*.9;ring.scale.setScalar(1+(1-flash)*.5);}};
  },
  brawler(g){
    // crossed fists guard the face; an orange flame aura pulses around the whole body
    const fists=new THREE.Group();fists.position.set(0,2.3,.8);g.add(fists);
    for(const s of [-1,1]){const arm=new THREE.Group();arm.rotation.z=s*.6;fists.add(arm);cylinder(.16,.14,.9,'#d99a6c',arm,0,-.25,0,10);const glove=sphere(.3,'#ff8a3c',arm,0,.3,0,12);glove.scale.set(1,.95,1.1);cylinder(.19,.19,.14,'#ffffff',arm,0,-.05,0,10);}
    const aura=new THREE.Group();aura.position.y=1.5;g.add(aura);const flames=[];
    for(let i=0;i<10;i++){const a=i/10*Math.PI*2,c=cone(.22,1.1,i%2?'#ffb03a':'#ff5a1f',aura,Math.cos(a)*.85,0,Math.sin(a)*.85,6);c.userData.a=a;c.userData.noInk=true;flames.push(c);}
    const ring1=new THREE.Mesh(new THREE.RingGeometry(.9,1.0,36),solid('#ffb03a',.9));ring1.rotation.x=-Math.PI/2;ring1.position.y=.06;g.add(ring1);
    return {fists,aura,flames,ring1,tick(t,k,flash){flames.forEach((c,i)=>{c.scale.set(1,.7+.5*Math.abs(Math.sin(t*9+i*1.3))+flash*.5,1);});aura.rotation.y=t*1.6;ring1.scale.setScalar(1+.12*Math.sin(t*7)+flash*.25);fists.position.y=2.3+Math.sin(t*10)*.02;}};
  },
  gunner(g){
    // a hex plate of purple and gold, ringed by orbiting brass cartridges
    const plate=new THREE.Group();plate.position.set(0,1.6,.9);plate.scale.setScalar(.84);g.add(plate);
    const hex=cylinder(.8,.8,.1,'#4a2f6a',plate,0,0,0,6);hex.rotation.x=Math.PI/2;
    const trim=cylinder(.9,.9,.08,'#f0c040',plate,0,0,-.03,6);trim.rotation.x=Math.PI/2;
    const eye=cylinder(.28,.28,.12,'#f0c040',plate,0,0,.05,16);eye.rotation.x=Math.PI/2;cylinder(.13,.13,.14,'#2b1f3c',plate,0,0,.06,12).rotation.x=Math.PI/2;
    const orbit=new THREE.Group();orbit.position.y=1.65;g.add(orbit);const shells=[];
    for(let i=0;i<10;i++){const a=i/10*Math.PI*2,s=new THREE.Group();s.position.set(Math.cos(a)*1.0,0,Math.sin(a)*1.0);s.rotation.y=-a;orbit.add(s);cylinder(.075,.075,.34,'#f0c040',s,0,0,0,8);cone(.075,.16,'#c48830',s,0,.25,0,8);shells.push(s);}
    return {plate,orbit,shells,tick(t,k,flash){orbit.rotation.y=t*3;plate.rotation.z=t*.4;plate.scale.setScalar(.84*(1+flash*.18));orbit.position.y=1.65+Math.sin(t*5)*.06;}};
  },
  cook(g){
    // a wheel of fire whirling round the legs; the sound of a kick boot on the pan
    const wheel=new THREE.Group();wheel.position.y=.95;g.add(wheel);const flames=[];
    for(let i=0;i<12;i++){const a=i/12*Math.PI*2,c=cone(.24,1.2,i%3===0?'#ffe27a':i%3===1?'#ff8a2a':'#ff4a1a',wheel,Math.cos(a)*1.0,.4,Math.sin(a)*1.0,6);c.rotation.set(Math.sin(a)*.5,0,-Math.cos(a)*.5);c.userData.noInk=true;flames.push(c);}
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1.0,.06,6,32),solid('#fff0a0'));ring.rotation.x=Math.PI/2;ring.position.y=.95;g.add(ring);
    const sparks=[];for(let i=0;i<7;i++){const s=box(.07,.07,.07,'#ffe27a',g,0,0,0);s.userData.noInk=true;sparks.push(s);}
    return {wheel,flames,ring,sparks,tick(t,k,flash){wheel.rotation.y=-t*5;flames.forEach((c,i)=>c.scale.set(1,.8+.45*Math.abs(Math.sin(t*11+i*1.7))+flash*.6,1));ring.scale.setScalar(1+.05*Math.sin(t*9)+flash*.2);sparks.forEach((s,i)=>{const c=(t*1.4+i/7)%1,a=t*3+i*2;s.position.set(Math.cos(a)*(.7+c*.5),.4+c*1.6,Math.sin(a)*(.7+c*.5));s.scale.setScalar(1-c);});}};
  },
  stormcaller(g){
    // two tilted wind rings, flickering lightning and a few white cloud puffs
    const rings=[];for(let i=0;i<2;i++){const r=new THREE.Mesh(new THREE.TorusGeometry(.95+i*.12,.055,6,36,Math.PI*1.5),solid(i?'#ffe27a':'#7fe0ff'));r.position.y=1.7;r.rotation.set(Math.PI/2+(i?.5:-.5),0,0);g.add(r);rings.push(r);}
    const bolts=[];for(let i=0;i<4;i++){const b=bolt(g,i%2?'#fff6b0':'#9fe6ff',1.1);b.position.set(Math.cos(i*1.57)*.95,2.9,Math.sin(i*1.57)*.95);bolts.push(b);}
    const puffs=[];for(let i=0;i<5;i++){const p=sphere(.24,'#ffffff',g,0,0,0,10);p.userData.noInk=false;puffs.push(p);}
    return {rings,bolts,puffs,tick(t,k,flash){rings.forEach((r,i)=>{r.rotation.z=t*(i?-4.5:3.5);r.scale.setScalar(1+flash*.25);});
      bolts.forEach((b,i)=>{b.visible=Math.sin(t*14+i*2.3)>-.35;b.position.set(Math.cos(t*2+i*1.57)*.95,2.9,Math.sin(t*2+i*1.57)*.95);});
      puffs.forEach((p,i)=>{const a=t*1.8+i*1.26;p.position.set(Math.cos(a)*1.05,1.15+Math.sin(t*3+i)*.1,Math.sin(a)*1.05);p.scale.set(1.1,.75,1.1);});}};
  }
};

// ---- The scanned fighters guard with their own shield, blade, fists, shin or staff (clips of tools/blender/tripo_guard.py). What is added here only
// lines that guard with light: faint while it is held up, bright for the moment a blow lands on it. Built on the bones, in game units, facing +z.
const glow=(geometry,color,parent)=>{const m=fxMesh(geometry,color,parent,0,0,0,0,false);m.material.side=THREE.DoubleSide;m.material.forceSinglePass=true;return m;};   // plain paint: added light turns white on a sunny stage
const LIGHT={light:.62,heavy:1,parry:1},GOLD=new THREE.Color('#ffe9a0');
function mount(g,bone,at,turn){
  const b=g.bones[bone];if(!b)return null;
  const group=new THREE.Group();group.position.set(...at);group.quaternion.set(...turn);group.scale.setScalar(1/g.root.scale.x);b.add(group);return group;
}
// spot: where a blocked blow lands, ahead of him and above his feet; the sparks fly there, not out of his belt.
// open: how far the guard is turned from the line of the fight towards the audience, so that it is not seen edge-on.
export const GUARD_LOOK={
  guardian:{spot:[1,2.15],open:.34},
  swordsman:{spot:[.95,2.2],open:.26},
  brawler:{spot:[1.1,1.72],open:.28},
  gunner:{spot:[1,1.75],open:.34},
  cook:{spot:[1.02,1.8],open:.42},
  stormcaller:{spot:[1.15,1.95],open:.58},
  other:{spot:[.7,1.7],open:.34}
};
export const guardLook=id=>GUARD_LOOK[id]||GUARD_LOOK.other;
const WORN={
  // ---- guardian
  // a line of blue light round the rim of the real buckler, and a thin wall of it beyond the rim that shows when struck
  guardian(g){
    const group=mount(g,BUCKLER.bone,BUCKLER.at,BUCKLER.turn);if(!group)return null;
    const r=BUCKLER.radius*g.root.scale.x,shield=g.root.getObjectByName('TripoBuckler');
    const rim=glow(new THREE.TorusGeometry(r*1.05,.035,6,40),'#4cc0ff',group),wall=glow(new THREE.RingGeometry(r*1.08,r*2.05,40),'#3fa4ff',group),edge=glow(new THREE.RingGeometry(r*1.98,r*2.1,40),'#8fdcff',group);
    const ring=glow(new THREE.RingGeometry(.93,1,48),'#e8fbff',group),rays=new THREE.Group();group.add(rays);
    for(let i=0;i<10;i++){const a=i/10*Math.PI*2,ray=glow(new THREE.PlaneGeometry(.09,i%2?.34:.52),'#dff6ff',rays);ray.position.set(Math.cos(a)*r*1.75,Math.sin(a)*r*1.75,.04);ray.rotation.z=a-Math.PI/2;}
    for(const m of [rim,wall,edge,ring])m.position.z=.05;
    const own=[rim,wall,edge,ring,...rays.children].map(m=>[m,m.material.color.clone()]);
    return {group,shown:()=>shield?.visible!==false,tick(t,on,flash,power,kind){
      const f=flash*power,open=1-flash;
      for(const [m,c] of own)m.material.color.copy(c).lerp(GOLD,kind==='parry'?.75*flash:0);
      rim.material.opacity=on*(.42+.12*Math.sin(t*5)+.5*f);wall.material.opacity=on*(.05+.4*f);edge.material.opacity=on*(.16+.05*Math.sin(t*5+1)+.75*f);
      const s=.86+.14*on+.16*f;wall.scale.setScalar(s);edge.scale.setScalar(s);
      ring.scale.setScalar(r*(1.9+open*(kind==='light'?1.1:2.6)));ring.material.opacity=.85*f;
      rays.scale.setScalar(.8+open*(kind==='light'?.4:.9));for(const m of rays.children)m.material.opacity=.95*f*flash;
    }};
  },
  // ---- swordsman
  // a line of light along the edge of the real blade, and when struck a short crescent that flies off it
  swordsman(g){
    // the cutlass in the frame of the hand bone, measured on the model: the grip, the turn to x = edge, y = along the blade; and the edge itself
    const CUTLASS={bone:'tripo0_Right_Limb_2',at:[0,.035,0],turn:[.5604,.724,-.0702,-.396],edge:[[.02,.05],[.024,.23],[.005,.389]]};
    const group=mount(g,CUTLASS.bone,CUTLASS.at,CUTLASS.turn);if(!group)return null;
    const k=g.root.scale.x,sword=g.root.getObjectByName('TripoCutlass'),profile=CUTLASS.edge.map(p=>p.map(v=>v*k));
    const line=(r,out,color,order)=>{   // a thin rod bent along the edge, pointed at both ends
      const geo=new THREE.CylinderGeometry(1,1,1,6,28,true),p=geo.attributes.position,[a,b,c]=profile;
      for(let i=0;i<p.count;i++){const u=p.getY(i)+.5,y=a[1]+(c[1]-a[1])*u,w=r*Math.min(1,u*7,(1-u)*3.2),x=y<b[1]?a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]):b[0]+(c[0]-b[0])*(y-b[1])/(c[1]-b[1]);p.setXYZ(i,x+out+p.getX(i)*w,y,p.getZ(i)*w);}
      const m=glow(geo,color,group);m.renderOrder=order;return m;
    };
    const crescent=(r,wide,color,order,tilt)=>{   // bulging away from the edge; one flat, one tilted, so that it shows from the front as well
      const shape=new THREE.Shape(),h=r*.86,x=Math.sqrt(r*r-h*h);shape.moveTo(0,-h);shape.absarc(-x,0,r,-Math.asin(h/r),Math.asin(h/r),false);shape.quadraticCurveTo(2*(r-x-wide),0,0,-h);
      const m=glow(new THREE.ShapeGeometry(shape,18),color,wave);m.rotation.y=tilt;m.renderOrder=order;return m;
    };
    const wave=new THREE.Group();group.add(wave);
    const halo=line(.052,.022,'#ff4a1c',3),core=line(.022,.022,'#ffd9a0',4);
    const outer=[0,.9].map(a=>crescent(.62,.17,'#ff4a1c',3,a)),inner=[0,.9].map(a=>crescent(.6,.07,'#ffd9a0',4,a));
    const rays=new THREE.Group();group.add(rays);
    for(let i=0;i<6;i++){const a=(i-2.5)*.42,ray=glow(new THREE.PlaneGeometry(.05,i%2?.24:.38),'#ffe0a8',rays);ray.userData.a=a;ray.rotation.z=a-Math.PI/2;ray.renderOrder=4;}
    const own=[halo,core,...outer,...inner,...rays.children].map(m=>[m,m.material.color.clone()]),middle=(profile[0][1]+profile[2][1])/2;
    return {group,shown:()=>sword?.visible!==false,tick(t,on,flash,power,kind){
      const f=flash*power,open=1-flash,far=kind==='light'?.42:.8;
      for(const [m,c] of own)m.material.color.copy(c).lerp(GOLD,kind==='parry'?.75*Math.min(1,flash*1.6):0);
      halo.material.opacity=on*(.34+.1*Math.sin(t*5)+.6*f);core.material.opacity=on*(.42+.12*Math.sin(t*5+1)+.5*f);
      wave.position.set(.1+open*far,middle,0);wave.scale.setScalar((kind==='light'?.86:1.05)+open*.35);
      for(const m of outer)m.material.opacity=.85*f*Math.min(1,flash*1.5);for(const m of inner)m.material.opacity=.95*f*flash;
      for(const m of rays.children){const d=.22+open*(kind==='light'?.5:.95);m.position.set(.08+Math.cos(m.userData.a)*d,middle+Math.sin(m.userData.a)*d*1.3,.02);m.material.opacity=.9*f*flash;}
    }};
  },

  // ---- brawler
  // a short crescent of heat along each forearm, another across it on the outside of the fist for whoever faces him, and a few embers off his fists; a ring of fire bursts from the wall when it is struck
  brawler(g){
    const arms=['Right','Left'].map(s=>[2,3].map(i=>g.bones['tripo0_'+s+'_Limb_'+i]));if(arms.flat().some(b=>!b)||!g.root.parent)return null;
    const body=g.root.parent,group=new THREE.Group(),front=new THREE.Group();body.add(group);group.add(front);   // upright in his own frame, +z the enemy: the bones only give the places
    const crescent=(r,a,flat)=>{const x=r*Math.cos(a)+flat,y=r*Math.sin(a),b=Math.atan2(y,x),s=new THREE.Shape();s.absarc(0,0,r,-a,a,false);s.absarc(-flat,0,Math.hypot(x,y),b,-b,true);return new THREE.ShapeGeometry(s,14).translate(.27-r,.09,0).rotateY(-Math.PI/2);};
    const wide=crescent(.60,.78,1.1),thin=crescent(.62,.66,.3),sleeves=arms.map(()=>[0,1].map(()=>{const sleeve=new THREE.Group();group.add(sleeve);return {sleeve,heat:glow(wide,'#ff5a12',sleeve),line:glow(thin,'#ffa02e',sleeve)};}));
    const ring=glow(new THREE.RingGeometry(.84,1,40),'#f4560f',front),core=glow(new THREE.RingGeometry(.74,.86,40),'#ffc24a',front),tongues=new THREE.Group();front.add(tongues);
    const lick=new THREE.Shape();lick.moveTo(-.09,0);lick.quadraticCurveTo(-.06,.22,.04,.5);lick.quadraticCurveTo(.1,.18,.09,0);const flame=new THREE.ShapeGeometry(lick,5);
    for(let i=0;i<9;i++){const a=i/9*Math.PI*2,m=glow(flame,i%2?'#ffb02e':'#ff6414',tongues);m.position.set(Math.cos(a)*.6,Math.sin(a)*.6,.03);m.rotation.z=a-Math.PI/2;m.scale.y=i%2?.75:1;}
    const bit=new THREE.OctahedronGeometry(.045,0),embers=[];for(let i=0;i<8;i++)embers.push(glow(bit,i%3?'#ff6a1a':'#ffb93a',group));
    const own=[],gold=new THREE.Color('#ffd030');group.traverse(m=>{if(m.isMesh)own.push([m,m.material.color.clone()]);});
    const a=new THREE.Vector3(),b=new THREE.Vector3(),mid=new THREE.Vector3(),x=new THREE.Vector3(),y=new THREE.Vector3(),z=new THREE.Vector3(),eye=new THREE.Vector3(),q=new THREE.Quaternion(),basis=new THREE.Matrix4();
    return {group,shown:()=>true,tick(t,on,flash,power,kind){
      const f=flash*power,open=1-flash,big=kind==='light'?.32:.55;
      for(const [m,c] of own)m.material.color.copy(c).lerp(gold,kind==='parry'?Math.min(1,flash*1.4):0);
      body.updateWorldMatrix(true,false);mid.set(0,0,0);eye.set(0,0,1).applyQuaternion(body.getWorldQuaternion(q).invert());   // where the audience is
      arms.forEach((bones,i)=>{
        for(const n of bones)n.updateWorldMatrix(true,false);
        group.worldToLocal(bones[0].getWorldPosition(a));group.worldToLocal(bones[1].getWorldPosition(b));
        y.subVectors(b,a).normalize();z.set(0,-.45,1).addScaledVector(y,.45*y.y-y.z).normalize();x.crossVectors(y,z);   // along the forearm, and out from it at the enemy
        const beat=Math.sin(t*6+i*2),s=1+.04*beat+.3*f;mid.addScaledVector(b,.5).addScaledVector(y,.08);
        sleeves[i].forEach(({sleeve,heat,line},across)=>{
          if(across){sleeve.position.lerpVectors(a,b,.5).x-=i*.2;const out=i?-1:1;x.set(0,0,out);z.set(out,-.4,0).normalize();y.crossVectors(z,x);}   // upright beside the arm, square to the enemy; the scan is mirrored: arm 0 is on +x, arm 1 lies across his chest
          else sleeve.position.copy(b);
          const seen=Math.min(1,Math.max(0,Math.abs(x.dot(eye))-.25)*1.7);   // edge-on it would only be a hairline over his fists
          sleeve.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z));sleeve.scale.set(1,s,s);
          heat.material.opacity=on*seen*(.20+.05*beat+.6*f);line.material.opacity=on*seen*(.5+.1*beat+.45*f);
        });
      });
      front.position.copy(mid);front.position.z+=.2;
      z.copy(eye).multiplyScalar(.8);z.z+=1;front.quaternion.setFromUnitVectors(y.set(0,0,1),z.normalize());   // half turned to the audience, or it is seen edge-on
      const s=.42+open*big;ring.scale.setScalar(s);core.scale.setScalar(s);ring.material.opacity=.95*f*(.4+.6*flash);core.material.opacity=.85*f*flash;
      tongues.scale.setScalar(.6+open*big);for(const m of tongues.children)m.material.opacity=.95*f*flash;
      embers.forEach((m,i)=>{const u=(t*(.55+i%3*.12)+i/8)%1,side=i%2?1:-1,w=1+1.6*f*u;
        m.position.set(mid.x+side*(.10+.16*u)*w+.05*Math.sin(t*4+i*2),mid.y-.12+.75*u*w,mid.z+(.16+.10*(i%4)/3)*w);m.rotation.set(t*3+i,t*2,0);
        m.scale.setScalar((1-u)*(.8+.8*f));m.material.opacity=on*Math.min(1,u*6)*(.55+.4*f);});
    }};
  },

  // ---- gunner
  // a thin line of violet light down the leading edge of the real barrel, gold at the muzzle; a small hexagon in front of the gun shows only when struck
  gunner(g){
    const group=mount(g,'tripo0_Right_Limb_2',[.002,.0252,-.0008],[.6068,.5799,.0961,.5351]);if(!group)return null;   // at the grip, +z down the barrel, measured on the model
    const k=g.root.scale.x,long=.232*k,line=new THREE.Group(),plate=new THREE.Group();group.add(line,plate);
    const bar=(r,from,to,color)=>{const m=glow(new THREE.CylinderGeometry(r,r,(to-from)*k,8),color,line);m.rotation.x=Math.PI/2;m.position.z=(from+to)/2*k;return m;};
    const violet=bar(.026,.005,.228,'#8b4dff'),gold=bar(.034,.195,.232,'#ffc63a'),mouth=glow(new THREE.TorusGeometry(.038*k,.016,6,20),'#ffc63a',group);mouth.position.z=long;
    const R=.6,six=(a,b,color)=>glow(new THREE.RingGeometry(a*R,b*R,6,1,Math.PI/2),color,plate);
    const fill=glow(new THREE.CircleGeometry(R,6,Math.PI/2),'#8b5cff',plate),rim=six(.93,1.05,'#6f35e8'),inner=six(.5,.56,'#ffd35a'),echo=six(.95,1,'#7f49f0'),rays=[];
    for(let i=0;i<6;i++){const a=(i+.5)/6*Math.PI*2+Math.PI/2,ray=glow(new THREE.PlaneGeometry(.055,.24),'#ffc63a',plate);ray.userData.a=a;ray.rotation.z=a-Math.PI/2;rays.push(ray);}
    const own=[violet,gold,mouth,fill,rim,inner,echo,...rays].map(m=>[m,m.material.color.clone()]),brass=new THREE.Color('#ffae12');   // paler gold is lost against the sand
    const q=new THREE.Quaternion(),facing=new THREE.Quaternion(),ahead=new THREE.Vector3(),n=new THREE.Vector3(),up=new THREE.Vector3(),side=new THREE.Vector3(),basis=new THREE.Matrix4();
    return {group,shown:()=>true,tick(t,on,flash,power,kind){
      const f=flash*power,open=1-flash,parry=kind==='parry';
      // where the enemy is, in the frame of the gun; the hexagon faces him, turned a good part to the audience (+z of the stage) or it would be seen edge-on
      group.getWorldQuaternion(q).invert();g.root.parent.getWorldQuaternion(facing);
      ahead.set(0,0,1).applyQuaternion(facing).applyQuaternion(q);n.set(0,0,1).applyQuaternion(q).multiplyScalar(.75).add(ahead).normalize();
      up.set(0,0,1).addScaledVector(n,-n.z).normalize();side.crossVectors(up,n);plate.quaternion.setFromRotationMatrix(basis.makeBasis(side,up,n));
      plate.position.set(0,0,long*.5).addScaledVector(ahead,.24+.1*open);ahead.z=0;line.position.copy(ahead.normalize()).multiplyScalar(.036*k);
      for(const [m,c] of own)m.material.color.copy(c).lerp(brass,parry?Math.min(1,flash*3):0);
      violet.material.opacity=on*(.5+.12*Math.sin(t*5)+.4*f);gold.material.opacity=on*(.6+.4*f);mouth.material.opacity=on*(.3+.08*Math.sin(t*5+1)+.6*f);
      line.scale.set(1+.8*f,1+.8*f,1);plate.visible=flash>0;plate.scale.setScalar((parry||kind==='heavy'?1.1:.96)*(1+.16*open));
      fill.material.opacity=.26*f;rim.material.opacity=Math.min(1,1.35*f);inner.material.opacity=.8*f;inner.scale.setScalar(1+.5*open);
      echo.scale.setScalar(1+open*(kind==='light'?.35:.8));echo.material.opacity=.7*f*flash;
      for(const m of rays){const r=R*(1.12+open*(kind==='light'?.3:.7));m.position.set(Math.cos(m.userData.a)*r,Math.sin(m.userData.a)*r,.02);m.material.opacity=.95*f*flash;}
    }};
  },

  // ---- cook
  // one burning edge down the front of the raised shin, low while he waits; struck, it flares up and a short crescent of fire stands before the shin
  cook(g){
    const group=mount(g,'tripo1_Right_Limb_1',[0,0,0],[0,0,0,1]);if(!group)return null;   // the shin: +y runs from the knee (0) to the ankle (.93)
    const shin=new THREE.Group();shin.quaternion.set(.8618,0,-.5072,0);group.add(shin);   // turned to +x = ahead of the shin, +y = up to the knee, +z = his right; measured on the model
    // The edge is a sheet of tongues, root to root along the shin and all swept up and back the same way, so that they make one outline. Two sheets, rooted right
    // and left of the shin bone: from the side only the near one burns, flat to the audience; seen from the front both do, in a V. The points move, the mesh stays.
    // A lower tongue lies a hair nearer to the audience than the next and writes depth, or the paint would lie double where two overlap.
    const ROOTS=[-.86,-.71,-.59,-.43,-.31,-.18],TALL=[.28,.22,.36,.23,.24],FAR=[.17,.13,.21,.14,.13],STEPS=8;   // per tongue: how far it licks up, how far ahead
    const layer=(color,high,wide,order)=>{   // how much of the whole flame this colour fills, up along the shin and ahead of it
      const at=new THREE.Float32BufferAttribute(new Float32Array(2*TALL.length*(STEPS+1)*6),3),index=[],shape=new THREE.BufferGeometry();
      for(let o=0;o<at.count;o+=2)if((o/2+1)%(STEPS+1))index.push(o,o+1,o+2,o+1,o+3,o+2);
      shape.setAttribute('position',at);shape.setIndex(index);shape.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,-.4,0),1.6);
      const m=glow(shape,color,shin);m.material.depthWrite=true;m.renderOrder=order;m.userData={high,wide,near:(order-3)*.03};return m;
    };
    const fire=[layer('#f5501a',1,1,3),layer('#ff8a22',.8,.7,4),layer('#ffcb45',.6,.28,5)];
    const burn=(m,t,f,on,right,facing)=>{   // right: is his right side turned to the audience (1), his left (-1), or neither (0); facing: his front (1), his back (-1)
      const at=m.geometry.attributes.position,front=Math.min(1,(1-Math.abs(right))*1.6);let o=0;
      for(const n of [1,-1]){
        const lit=Math.min(1,Math.max(0,1+n*right*1.25)),high=m.userData.high*lit*(.5+.5*on+1.1*f),far=lit*(.5+.5*on+1.4*f),x=.12,z=.07*n,open=n*(-.4+1.15*front),cos=Math.cos(open),sin=Math.sin(open),toward=right*cos>facing*sin?1:-1;
        TALL.forEach((tall,i)=>{
          const beat=n*1.2-i*1.3,lick=1+.2*Math.sin(t*8+beat)+.12*Math.sin(t*13.7+beat*2),near=toward*(m.userData.near-i*.004),half=(ROOTS[i+1]-ROOTS[i])*.75,mid=ROOTS[i]+half,up=tall*lick*high,out=FAR[i]*(1.15-.15*lick)*far;
          for(let k=0;k<=STEPS;k++){
            const s=k/STEPS,run=out*s*(1.4-.4*s)+.02*s*far*Math.sin(t*10-s*4+beat),y=mid+up*s,tx=out*(1.4-.8*s),l=Math.hypot(tx,up)||1,turn=Math.min(1,s*2.2),h=half*(1-s)**1.3*(1+.6*s);
            const nx=-up/l*turn*h,ny=(1-turn+tx/l*turn)*h;   // across the tongue: along the shin at the root, square to its own run further out, never back over the shin
            for(const e of [-1,1]){const q=m.userData.wide*Math.max(0,run+nx*e);at.setXYZ(o++,x+q*cos-near*sin,y+ny*e,z+q*sin+near*cos);}
          }
        });
      }
      at.needsUpdate=true;
    };
    const crest=new THREE.Group();group.add(crest);
    const lune=(r,w,color)=>glow(new THREE.SphereGeometry(r,8,16,Math.PI-w,2*w,.42,Math.PI-.84),color,crest);   // a peel of a ball: a crescent from every side
    const blade=lune(.8,.62,'#ff7a1e'),edge=lune(.83,.3,'#ffd45a');
    const gold=new THREE.Color('#ffd24a'),own=[blade,edge,...fire].map(m=>[m,m.material.color.clone()]);
    const turn=new THREE.Quaternion(),body=new THREE.Quaternion(),ahead=new THREE.Vector3();
    return {group,shown:()=>true,tick(t,on,flash,power,kind){
      const f=flash*power,parry=kind==='parry',open=1-flash;
      for(const [m,c] of own)m.material.color.copy(c).lerp(gold,parry?.85*flash:0);
      shin.getWorldQuaternion(turn);const right=ahead.set(0,0,1).applyQuaternion(turn).z,facing=ahead.set(1,0,0).applyQuaternion(turn).z;for(const m of fire)burn(m,t,f,on,right,facing);
      fire[0].material.opacity=on*(.45+.55*f);fire[1].material.opacity=on*(.42+.58*f);fire[2].material.opacity=on*(.42+.58*f);
      const show=Math.min(1,flash*1.7)*(kind==='light'?.8:1),s=(kind==='light'?.72:1)*(.8+.35*open);
      crest.visible=flash>.02;if(!crest.visible)return;
      group.getWorldQuaternion(turn).invert();g.root.getWorldQuaternion(body).premultiply(turn);ahead.set(1,0,0).applyQuaternion(body);   // the bone turns with the kick, the crescent stands as he does
      crest.quaternion.copy(body);crest.scale.set(s,s*(1+.15*open),s);
      crest.position.set(0,parry?1.05:.45,0).addScaledVector(ahead,(parry?-.45:-.35)+open*(kind==='light'?.15:.35));
      blade.material.opacity=.8*show;edge.material.opacity=.95*show;
    }};
  },

  // ---- stormcaller
  // two thin streaks of wind curl round the real staff; when struck a short whirl opens ahead of it and one or two sparks jump off the shaft
  stormcaller(g){
    const group=mount(g,'bone_20',[.0004,.0234,.0005],[.4895,.2235,.8429,.0054]);if(!group)return null;   // the main fist: +y up the staff, +z ahead of her
    const staff=g.root.getObjectByName('TripoStaff'),V=THREE.Vector3;
    // a streak that is thin at both ends: a three-sided tube along path(0..1)
    const streak=(path,thick,color,parent,n=72)=>{
      const at=[],index=[],p=new V(),q=new V(),a=new V(),b=new V();
      for(let i=0;i<=n;i++){const u=i/n,r=thick*Math.sin(Math.PI*Math.min(1,.03+u*.94))**.8;path(u,p);path(u+.01,q);q.sub(p).normalize();a.set(q.y,q.z,q.x).cross(q).normalize();b.crossVectors(q,a);
        for(let k=0;k<3;k++){const c=k/3*Math.PI*2;at.push(p.x+(a.x*Math.cos(c)+b.x*Math.sin(c))*r,p.y+(a.y*Math.cos(c)+b.y*Math.sin(c))*r,p.z+(a.z*Math.cos(c)+b.z*Math.sin(c))*r);
          if(i<n){const o=i*3,m=(k+1)%3;index.push(o+k,o+m,o+3+k,o+m,o+3+m,o+3+k);}}}
      const shape=new THREE.BufferGeometry();shape.setAttribute('position',new THREE.Float32BufferAttribute(at,3));shape.setIndex(index);return glow(shape,color,parent);
    };
    const curl=(low,high,r0,r1,turns)=>(u,o)=>{const a=u*turns*Math.PI*2,r=r0+(r1-r0)*u;return o.set(Math.cos(a)*r,low+(high-low)*u,Math.sin(a)*r);};
    const wind=[streak(curl(.92,1.72,.12,.21,1.6),.021,'#7fd2f7',group),streak(curl(-.62,.42,.21,.15,1.5),.021,'#a9e4fb',group)];
    const whirl=new THREE.Group();whirl.position.set(0,.32,.12);group.add(whirl);
    const arms=[0,1,2].map(i=>streak((u,o)=>{const a=i/3*Math.PI*2+u*4.6,r=.10+.62*u**.8;return o.set(Math.cos(a)*r,Math.sin(a)*r,.05+.55*u);},.045,['#5cc3f5','#d9f5ff','#8fdcff'][i],whirl));
    // the sparks lie in the plane the audience sees: up the staff and ahead of her
    const line=[[0,0],[.17,.10],[.13,.17],[.36,.30],[.30,.36],[.56,.60]],sparks=[[.78,1],[-.05,-1]].map(([y,s])=>{
      const root=new THREE.Group();root.position.set(0,y,.06);group.add(root);
      const flat=grow=>{const at=[],index=[];line.forEach(([z,h],i)=>{const w=(.045*(1-i/(line.length-1))+.004+grow)*(i%2?1:1.25);at.push(0,(h+w*.7)*s,z-w*.7-(i?0:grow),0,(h-w*.7)*s,z+w*.7+(i===line.length-1?grow*2:0));if(i){const o=i*2;index.push(o-2,o-1,o,o-1,o+1,o);}});
        const shape=new THREE.BufferGeometry();shape.setAttribute('position',new THREE.Float32BufferAttribute(at,3));shape.setIndex(index);return shape;};
      const rim=glow(flat(.022),'#5a3410',root),core=glow(flat(0),'#ffd52e',root);core.renderOrder=rim.renderOrder+1;return {root,rim,core};
    });
    const own=[...wind,...arms].map(m=>[m,m.material.color.clone()]),gold=new THREE.Color('#ffcf45');let blows=0,last=0;   // on the wide sand the pale gold of the others is lost
    return {group,shown:()=>staff?.visible!==false,tick(t,on,flash,power,kind){
      const f=flash*power,open=1-flash,light=kind==='light',turned=kind==='parry'?Math.min(1,flash*4):0;if(flash>last+.2)blows++;last=flash;
      for(const [m,c] of own)m.material.color.copy(c).lerp(gold,turned);
      wind.forEach((m,i)=>{m.rotation.y=(i?-1:1)*t*1.5;const s=1+.55*f;m.scale.set(s,1,s);m.material.opacity=on*(.46+.10*Math.sin(t*2.3+i*2)+.4*f);});
      whirl.rotation.z=-t*9;whirl.scale.set(1,1,1).multiplyScalar((light?.55:.75)+open*(light?.35:.6));for(const m of arms)m.material.opacity=.9*f*Math.min(1,flash*1.6);
      sparks.forEach((s,i)=>{const lit=flash>.3&&(!light||(blows+i)%2===0)&&Math.sin(flash*26+i*2)>-.55;s.root.visible=lit;s.root.scale.setScalar((light?.8:1.1)+open*.35);s.core.material.opacity=s.rim.material.opacity=lit?Math.min(1,flash*1.5):0;});
    }};
  },

  // ---- end
};
export function wearGuard(guard,g){
  const worn=WORN[guard.pose]?.(g);
  if(worn){guard.worn=worn;worn.lights=[];worn.group.traverse(o=>{if(o.isMesh)worn.lights.push(o);});worn.group.visible=false;guard.root.visible=false;}
  else if(guard.parts.cross)guard.parts.cross.visible=false;   // the real blade is up in front already
}
export function buildGuard(charId,body,c){
  const root=new THREE.Group();root.visible=false;body.add(root);
  const parts=(BUILDERS[charId]||BUILDERS.swordsman)(root,c);
  ink(root,.03);
  return {root,parts,on:0,flash:0,pose:charId};
}
// on: is the player holding R; hit: what just landed on his guard ('light' | 'heavy' | 'parry'), if anything.
export function updateGuard(guard,on,t,dt,hit=null){
  guard.on+=((on?1:0)-guard.on)*Math.min(1,dt*(on?16:10));
  if(hit){guard.flash=1;guard.kind=hit;}guard.flash=Math.max(0,guard.flash-dt*3.4);
  if(guard.worn){
    const w=guard.worn;w.group.visible=(guard.on>.04||guard.flash>0)&&w.shown();
    if(w.group.visible){w.tick(t,Math.max(guard.on,guard.flash),guard.flash,LIGHT[guard.kind]||1,guard.kind);for(const m of w.lights)m.visible=m.material.opacity>.01;}   // most of them only show at a blow: an unseen one must not cost a draw call
    return;
  }
  const show=guard.on>.04;guard.root.visible=show;if(!show)return;
  const s=.55+.45*guard.on;guard.root.scale.setScalar(s);
  guard.parts.tick(t,guard.on,guard.flash);
  // a hit makes the whole guard swell and jolt back a little
  guard.root.position.z=-guard.flash*.12;guard.root.scale.multiplyScalar(1+guard.flash*.08);
}
export function disposeGuard(guard){guard.worn?.group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});guard.worn?.group.removeFromParent();guard.root.traverse(o=>{if(o.isMesh&&!o.userData.ink)o.geometry?.dispose();if(o.material&&o.material.side!==THREE.BackSide&&!o.material.isMeshToonMaterial)o.material.dispose();});}
