// Puts the films of the travelling ultimates (arena-ult-*.js) on the stage: places and poses the cast, gives the film files their toolbox, and keeps
// what they build until the film or the rush is over. Render only.
//
// A film file exports one film and is entered in arena-films.js. It may import three.js, arena-core.js, arena-fx.js and this file, but never arena-cine.js or
// arena-films.js (they import the films). body, flight, look, still and face are optional:
//   kind, glyphs             the skill it belongs to; the big written words it uses, painted ahead of time while the card shows
//   rhythm   [[u,k,ease],...]  time -> progress; must hold k = .82 (the impact frame) for at least .25 s and end below 1
//   shots    [...]             camera, see SHOTS in arena-cine.js
//   beats    [k,...]           the hit counter
//   frames   72                length of his 'ult' clip in frames; k runs over it
//   caster(g,k), foe(g,k)   -> {x,y,z,yaw, pitch,roll,pivot, clip,frame, hide}   feet position in the world, turned about `pivot` (height above the feet).
//                              clip/frame: the pose (caster default: 'ult' at k*frames; foe default: hurt / knock)
//   draw(v)                    every frame of the film
//   body(p,u,v)             -> {pitch,yaw,roll,pivot,lift,hide} on top of his facing while he winds up, rushes or recovers (u = p.ult or null)
//   flight(v)                  every frame of the wind-up ('ready'), the rush ('go') and the recovery ('miss')
// g: the plan of arena-cine.js: T target, S where the caster ends, O where the rush began, H where he was at contact, E where the target ends (g.E.x,y,z,
//   g.E.wall), dir the way of the rush {x,z}, a0 angle target->S, in0 angle target->O, theta the audience's side.
// v (film): {c,k,u,t,dt,g,T,S,cast,foe,A,B,others, ...toolbox}      v (rush): {phase,p,m,u,t,dt,head, ...toolbox}
// toolbox: fx (arena-fx.js), once(name,at,fn), every(name,from,to,step,fn), prop(name,make) an object that lives until the end, at(model,part) world
//   position of 'handR','handL','footR','footL','head','chest','hips' (as the rig names them: the guardian's shield hand and the cook's legs have other bones, see their films); blade(model) -> {base,tip}; show(model,part,on) for 'TripoBuckler' | 'TripoCutlass';
//   ghost(model,color); say(sound); word(at,text,color,size); pulse(strength); shake is part of the shots; calm (reduced motion), low (weak device).
import * as THREE from './vendor/three.module.js';
import {rushHead} from './arena-core.js';

const PARTS={handR:'tripo0_Right_Limb_2',handL:'tripo0_Left_Limb_2',footR:'tripo1_Right_Limb_2',footL:'tripo1_Left_Limb_2',head:'tripoHead_0',chest:'tripoSpine_0',hips:'tripoRoot'};
const pivot=new THREE.Vector3(),turned=new THREE.Vector3(),spin=new THREE.Euler();
// Turn a body about a point above its feet: the feet move, the pivot stays.
export function turnBody(body,pitch,yaw,roll,height=0,lift=0){
  body.rotation.set(pitch||0,yaw,roll||0,'YXZ');spin.copy(body.rotation);
  pivot.set(0,height,0);turned.copy(pivot).applyEuler(spin);
  body.position.set(-turned.x,height-turned.y+(lift||0),-turned.z);
}
// Put a model where the film wants it; its round shadow stays on the floor.
export function placeActor(m,pose,floor){
  if(!m)return;
  m.root.position.set(pose.x,pose.y,pose.z);turnBody(m.body,pose.pitch,pose.yaw??m.body.rotation.y,pose.roll,pose.pivot);
  m.body.visible=!pose.hide;
  if(m.contactShade)m.contactShade.position.y=(pose.y-floor>.3?floor:pose.y)-pose.y+.085;
}
export function partOf(m,part,out={}){
  const g=m?.glb,b=g?.bones?.[PARTS[part]];
  if(b){b.updateWorldMatrix(true,false);const e=b.matrixWorld.elements;out.x=e[12];out.y=e[13];out.z=e[14];return out;}
  const p=m.root.position;out.x=p.x;out.z=p.z;out.y=p.y+({head:2.6,chest:1.8,hips:1.2,handR:1.4,handL:1.4}[part]??.2);return out;
}
// The two ends of the sword, from the mesh itself: the vertices farthest from and nearest to the hand.
const vertex=new THREE.Vector3();
export function bladeOf(m){
  const g=m?.glb;if(!g)return null;
  if(!g.bladeEnds){
    const w=g.root.getObjectByName('TripoCutlass');if(!w)return null;
    const hand=partOf(m,'handR'),ends=[null,null];let far=-1,near=1e9;
    w.updateWorldMatrix(true,true);
    w.traverse(o=>{if(!o.isMesh||o.userData.ink)return;const n=o.geometry.attributes.position.count;
      for(let i=0;i<n;i++){o.getVertexPosition(i,vertex).applyMatrix4(o.matrixWorld);const d=Math.hypot(vertex.x-hand.x,vertex.y-hand.y,vertex.z-hand.z);if(d>far){far=d;ends[1]=[o,i];}if(d<near){near=d;ends[0]=[o,i];}}});
    if(!ends[0])return null;g.bladeEnds=ends;
  }
  const [base,tip]=g.bladeEnds.map(([o,i])=>{o.updateWorldMatrix(true,false);if(o.isSkinnedMesh)o.skeleton.update();o.getVertexPosition(i,vertex).applyMatrix4(o.matrixWorld);return {x:vertex.x,y:vertex.y,z:vertex.z};});
  return {base,tip};
}
// Things a film builds: kept by name, taken off the stage in one go.
export function createProps(scene){
  const all=new Map();
  return {
    get(name,make){let o=all.get(name);if(!o){o=make();all.set(name,o);const obj=o.isObject3D?o:o.object||o.group;if(obj&&!obj.parent)scene.add(obj);}return o;},
    size:()=>all.size,
    clear(){for(const o of all.values()){if(o.kill){o.kill();continue;}const obj=o.isObject3D?o:o.object||o.group;if(!obj)continue;obj.parent?.remove(obj);obj.traverse(q=>{if(q.isMesh||q.isSprite){q.geometry?.dispose?.();for(const x of [q.material].flat())x?.dispose?.();}});}all.clear();}
  };
}
export const headOf=(p)=>p.ult?rushHead(p.ult):null;
