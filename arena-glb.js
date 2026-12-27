// Skinned, animated characters authored in Blender (see tools/blender/). Loaded as glTF, re-skinned with the game's
// cel-shading and given a skinned ink outline, then driven by an AnimationMixer.
import * as THREE from './vendor/three.module.js';
import {GLTFLoader} from './vendor/addons/GLTFLoader.js';
import * as SkeletonUtils from './vendor/addons/SkeletonUtils.js';
import {mat} from './arena-gfx.js';

const loader=new GLTFLoader(),cache=new Map();
// Some hosts only serve web file types, so a base64 module (`<file>.js`, default export = base64 text) is the fallback for a .glb.
async function fetchBuffer(url){
  try{const r=await fetch(url);if(r.ok)return await r.arrayBuffer();}catch{}
  const mod=await import(new URL(url+'.js',import.meta.url).href),bin=atob(mod.default),bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  return bytes.buffer;
}
export function loadGlbModel(url){
  if(!cache.has(url))cache.set(url,fetchBuffer(url).then(buf=>new Promise((resolve,reject)=>loader.parse(buf,new URL('.',import.meta.url).href,gltf=>resolve({scene:gltf.scene,clips:gltf.animations}),reject))));
  return cache.get(url);
}
// Outline: the skinned mesh drawn again, back faces only, pushed out along its (skinned) normals.
const outlineMaterials=new Map();
function outlineMaterial(thickness,color){
  const key=thickness+color;
  if(!outlineMaterials.has(key)){
    const m=new THREE.MeshBasicMaterial({color,side:THREE.BackSide});
    m.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <skinning_vertex>',`#include <skinning_vertex>\n transformed += normalize(objectNormal) * ${thickness.toFixed(4)};`);};
    m.customProgramCacheKey=()=>'skin-ink'+thickness;
    outlineMaterials.set(key,m);
  }
  return outlineMaterials.get(key);
}
export function instantiate(model,{ink=.022,inkColor='#101216',hide=[],preserveMaterials=false,inkSkip=()=>false}={}){
  const root=SkeletonUtils.clone(model.scene),outlines=[];
  root.traverse(o=>{
    if(!o.isMesh)return;
    if(hide.includes(o.name)){o.visible=false;return;}
    if(!preserveMaterials){const c='#'+o.material.color.getHexString();o.material=mat(c);}o.castShadow=o.receiveShadow=true;o.frustumCulled=false;
    if(o.isSkinnedMesh&&ink>0&&!inkSkip(o.name))outlines.push(o);   // face decals must not get a black rim
  });
  for(const m of outlines){
    const o=new THREE.SkinnedMesh(m.geometry,outlineMaterial(ink,inkColor));o.bind(m.skeleton,m.bindMatrix);o.frustumCulled=false;o.userData.ink=true;
    if(m.morphTargetInfluences){o.morphTargetInfluences=m.morphTargetInfluences;o.morphTargetDictionary=m.morphTargetDictionary;}   // the outline blinks and talks with the face
    m.parent.add(o);
  }
  const morphMeshes=[];root.traverse(o=>{if(o.isMesh&&!o.userData.ink&&o.morphTargetDictionary)morphMeshes.push(o);});
  const face={};   // smoothed expression state: key -> value

  const mixer=new THREE.AnimationMixer(root),actions={};
  for(const clip of model.clips)actions[clip.name]=mixer.clipAction(clip);
  let current=null,fadeLeft=0,span=0,also=[];const mix=new Map();   // mix: every clip that was showing at the last switch, and how strongly; also: clips shown together with the current one
  const bones={};root.traverse(o=>{if(o.isBone)bones[o.name]=o;});
  return {root,mixer,actions,bones,get current(){return current;},
    play(name,{fade=.15,loop=true,speed=1,restart=false}={}){
      const next=actions[name];if(!next||(next===current&&!restart))return next;
      next.reset();next.setLoop(loop?THREE.LoopRepeat:THREE.LoopOnce,Infinity);next.clampWhenFinished=!loop;next.timeScale=speed;
      if(current&&current!==next){next.crossFadeFrom(current,fade,false);}
      next.play();current=next;return next;
    },
    // Pose-driven playback: the game decides which clip and what time (from its own state), the mixer only blends between them. A blend starts from
    // the weights the clips really have: three's crossFadeFrom starts at full weight, and a third clip coming in before a fade was over made him snap.
    // `along` = [[name,time,share],...]: clips that share the weight with this one (a step that goes half ahead, half sideways).
    set(name,time,{fade=.12,along=[]}={}){
      const next=actions[name];if(!next)return;
      if(next!==current){
        mix.clear();if(current)for(const a of Object.values(actions))if(a.isScheduled())mix.set(a,a.enabled?a.getEffectiveWeight():0);
        const had=mix.get(next)||0;next.reset();next.play();next.paused=true;mix.set(next,had);next.setEffectiveWeight(current?had:1);span=fadeLeft=current?Math.max(fade,1e-4):0;current=next;
      }
      next.paused=true;next.time=Math.max(0,Math.min(time,next.getClip().duration));
      const was=also;also=along.filter(([n])=>actions[n]&&actions[n]!==current).map(([n,t,share])=>{
        const a=actions[n];if(!a.isScheduled()){a.reset();a.play();a.setEffectiveWeight(0);}
        a.paused=true;a.time=Math.max(0,Math.min(t,a.getClip().duration));return [a,share];});
      for(const [a] of was)if(a!==current&&!also.some(([b])=>b===a)&&!(fadeLeft>0&&mix.has(a)))a.stop();
      if(was.length&&!also.length&&fadeLeft<=0)current.setEffectiveWeight(1);
    },
    // Hard switch for scripted sequences (cinematics): this clip at this time, at full weight, now. No cross-fade, so it also works with mixer.update(0).
    pose(name,time){
      const next=actions[name];if(!next)return false;
      fadeLeft=0;also=[];for(const a of Object.values(actions))if(a!==next&&a.isScheduled())a.stop();   // also when this very clip was still fading in
      if(next!==current){next.reset();next.play();current=next;}
      next.enabled=true;next.setEffectiveWeight(1);next.paused=true;next.time=Math.max(0,Math.min(time,next.getClip().duration));mixer.update(0);return true;
    },
    // Expression keys: blink squint open shut wide grit angry sad up (0..1). Values ease towards their targets.
    setFace(target,dt){
      for(const key of ['blink','squint','open','shut','wide','grit','angry','sad','up']){
        const goal=target[key]||0,cur=face[key]??0,k=1-Math.exp(-dt*(key==='blink'?40:16));face[key]=cur+(goal-cur)*k;
        for(const m of morphMeshes){const i=m.morphTargetDictionary[key];if(i!==undefined)m.morphTargetInfluences[i]=face[key];}
      }
    },
    update(dt){
      if(fadeLeft>0||also.length){
        fadeLeft=Math.max(0,fadeLeft-dt);const k=span?1-fadeLeft/span:1,shared=also.reduce((n,[,s])=>n+s,0);
        for(const [a,share] of [[current,1-shared],...also])a.setEffectiveWeight((mix.get(a)||0)*(1-k)+share*k);
        for(const [a,w] of mix)if(a!==current&&!also.some(([b])=>b===a)){if(k<1)a.setEffectiveWeight(w*(1-k));else{a.stop();mix.delete(a);}}
      }
      mixer.update(dt);
    }};
}

// Long axis of a mesh's rest-pose vertices (power iteration on the covariance), used to line weapon effects up with the blade / barrel / staff.
export function principalAxis(mesh){
  const pos=mesh.geometry.attributes.position,n=pos.count,c=new THREE.Vector3(),v=new THREE.Vector3();
  for(let i=0;i<n;i++)c.add(v.fromBufferAttribute(pos,i));c.multiplyScalar(1/n);
  let axis=new THREE.Vector3(.3,.5,.8).normalize();
  for(let it=0;it<8;it++){const next=new THREE.Vector3();for(let i=0;i<n;i++){v.fromBufferAttribute(pos,i).sub(c);next.addScaledVector(v,v.dot(axis));}axis=next.normalize();}
  let min=Infinity,max=-Infinity;for(let i=0;i<n;i++){v.fromBufferAttribute(pos,i).sub(c);const t=v.dot(axis);min=Math.min(min,t);max=Math.max(max,t);}
  return {center:c,axis,min,max,length:max-min};
}
