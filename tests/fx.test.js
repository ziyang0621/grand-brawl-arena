import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {createFx,shieldMesh,FX_KINDS} from '../arena-fx.js';

const V=(x,y,z)=>({x,y,z}),O=V(0,1,0),DT=1/60;
function setup(o={}){const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();return {scene,camera,fx:createFx({scene,camera,...o})};}
const run=(fx,t,held=false,each=null)=>{for(let i=0;i<Math.round(t/DT);i++){fx.update(DT,held);each?.();}};
// Everything a film may ask for, once each.
const ALL={
  cut:fx=>fx.cut({from:V(-4,1,0),to:V(4,2,0)}),slash:fx=>fx.slash({at:O}),pillar:fx=>fx.fire({at:O}),ring:fx=>fx.fire({at:O,kind:'ring'}),wheel:fx=>fx.fire({at:O,kind:'wheel'}),comet:fx=>fx.fire({at:O,kind:'comet'}),
  shock:fx=>fx.shock({at:O,dome:1}),airring:fx=>fx.shock({at:O,up:V(1,0,0),wall:0}),burst:fx=>fx.burst({at:O}),hit:fx=>fx.hit({at:O,dir:V(1,0,0)}),sparks:fx=>fx.sparks({at:O}),glow:fx=>fx.glow({at:O}),
  cracks:fx=>fx.cracks({at:O}),rocks:fx=>fx.rocks({at:O}),crater:fx=>fx.crater({at:O}),lines:fx=>fx.lines(),rush:fx=>fx.lines({kind:'rush'}),
  burstBack:fx=>fx.backdrop({kind:'burst'}),streak:fx=>fx.backdrop({kind:'streak'}),ink:fx=>fx.backdrop({kind:'ink'}),sky:fx=>fx.backdrop({kind:'sky'}),
  flash:fx=>fx.flash(),invert:fx=>fx.invert(),impact:fx=>fx.impact(),vignette:fx=>fx.vignette(),glyph:fx=>fx.glyph('斩'),glyphWorld:fx=>fx.glyph('烈焰！',{at:O}),
};
const HELD={shield:fx=>fx.shield(),spin:fx=>fx.spin({at:O}),arm:fx=>fx.arm(),trail:fx=>fx.trail('blade')};   // these stay until they are told to go
const finite=(mesh,what)=>{
  for(const [k,u] of Object.entries(mesh.material.uniforms??{})){const v=u.value,l=typeof v==='number'?[v]:v?.toArray?.()??[];for(const n of l)assert.ok(Number.isFinite(n),`${what}: uniform ${k} is ${n}`);}
  for(const [k,a] of Object.entries(mesh.geometry.attributes))for(const n of a.array)assert.ok(Number.isFinite(n),`${what}: attribute ${k} holds ${n}`);
};

test('fx: every effect runs its whole life with finite numbers and leaves nothing behind',()=>{
  for(const [name,go] of Object.entries(ALL)){
    const {fx}=setup();go(fx);assert.ok(fx.count()>0,name+' started');
    run(fx,3.2,false,()=>fx.root.children.forEach(m=>finite(m,name)));
    assert.equal(fx.count(),0,name+' ended by itself');assert.equal(fx.root.children.length,0,name+' left the scene');
  }
});

test('fx: clear() in the middle of a film removes everything, dispose() also the root',()=>{
  const {fx,scene}=setup();for(const go of [...Object.values(ALL),...Object.values(HELD)])go(fx);run(fx,.1);assert.ok(fx.count()>20);
  fx.clear();assert.equal(fx.count(),0);assert.equal(fx.root.children.length,0);
  fx.update(DT);fx.clear();ALL.cut(fx);assert.equal(fx.count(),1,'works again afterwards');
  fx.dispose();assert.equal(fx.count(),0);assert.equal(scene.children.length,0);
});

test('fx: a handle survives kill() twice and every call after it',()=>{
  for(const [name,go] of [...Object.entries(ALL),...Object.entries(HELD)]){
    const {fx}=setup(),h=go(fx);fx.update(DT);h.kill();h.kill();assert.equal(fx.count(),0,name);
    h.end?.();h.move?.(O,O);h.aim?.(0,0);h.push?.(O,V(1,1,1));h.set?.(O,V(1,1,1));h.size?.(1,1);h.spin?.(1);h.show?.(false);fx.update(DT);
    if(ALL[name]){const a=go(fx),b=go(fx);if(!a.dead&&a.mesh)assert.notEqual(a.mesh,b.mesh,name+': two later effects must not get the same mesh');}
    fx.clear();h.kill();assert.equal(fx.count(),0,name);
  }
});

test('fx: end() finishes early, with a burn-out instead of a cut',()=>{
  const {fx}=setup(),h=fx.cut({from:V(-4,1,0),to:V(4,1,0),life:5,out:.2});run(fx,.3);h.end();run(fx,.1);assert.equal(fx.count(),1);assert.ok(h.uniforms.uOut.value>.3);run(fx,.2);assert.equal(fx.count(),0);
});

test('fx: an impact frame freezes the effects, but not the flash',()=>{
  const {fx}=setup(),cut=fx.cut({from:V(-4,1,0),to:V(4,1,0),life:.6}),flash=fx.flash({life:.1}),late=fx.burst({at:O});
  run(fx,.5,true);assert.ok(flash.dead,'the flash went on');assert.ok(!cut.dead&&!late.dead);assert.ok(cut.age<.2,'it opened and then stood still');
  const age=cut.age,rocks=fx.rocks({at:O});run(fx,.1,true);const where=()=>Object.values(rocks.mesh.geometry.attributes).filter(a=>a.isInstancedBufferAttribute).map(a=>[...a.array]),p=where();assert.ok(p.length>=3&&p[0].some(n=>n!==0));run(fx,.3,true);assert.equal(cut.age,age);assert.deepEqual(where(),p,'the stones hang in the air');
  run(fx,.1);assert.notDeepEqual(where(),p);assert.ok(cut.age>age,'and it goes on afterwards');run(fx,2);assert.equal(fx.count(),0);
});

test('fx: a blade trail is smooth, never NaN, and dissolves after end()',()=>{
  const {fx}=setup(),h=fx.trail('blade',{life:.2});assert.equal(fx.trail('blade'),h,'one key, one ribbon');
  h.push(V(NaN,0,0),O);h.push(O,V(0,Infinity,0));fx.update(DT);assert.equal(h.mesh.visible,false,'nonsense is ignored');
  for(let i=0;i<14;i++){const a=i*.4,tip=i===6?O:V(Math.sin(a)*3,Math.cos(a)*3+2,0);h.push(O,tip);if(i===8)h.push(O,tip);fx.update(DT);finite(h.mesh,'trail');}
  const g=h.mesh.geometry,used=g.drawRange.count;assert.ok(h.mesh.visible&&used>60,'rows between the pushes: '+used);
  assert.ok(used<=g.index.count);for(let i=0;i<used;i++)assert.ok(g.index.array[i]<g.attributes.position.count);
  for(let i=0;i<200;i++){h.push(O,V(Math.sin(i),Math.cos(i),0));fx.update(1/240);}assert.ok(g.drawRange.count<=g.index.count,'a fast film does not overrun the buffer');
  h.end();run(fx,.4);assert.equal(fx.count(),0);assert.notEqual(fx.trail('blade'),h,'the key is free again');
});

test('fx: effects that throw their geometry away never hold a shared buffer',()=>{
  // Disposing a geometry deletes its GPU buffers. When sparks borrowed the shared quad, flash, lines and impact vanished as soon as the sparks were over.
  const {fx}=setup(),buffers=m=>[m.geometry.index,...Object.values(m.geometry.attributes)].filter(Boolean);
  for(const go of [...Object.values(ALL),...Object.values(HELD)])go(fx);const meshes=[];fx.root.traverse(o=>{if(o.isMesh)meshes.push(o);});
  const gone=[];for(const m of meshes)m.geometry.addEventListener('dispose',()=>gone.push(m.geometry));
  const all=new Map(meshes.map(m=>[m.geometry,buffers(m)]));fx.clear();assert.ok(gone.length>4);
  for(const g of gone)for(const [other,list] of all)if(other!==g)for(const b of all.get(g))assert.ok(!list.includes(b),'a disposed geometry shares a buffer with a living one');
});

test('fx: clear() keeps one drawn material of each kind, so its program stays compiled',()=>{
  const {fx}=setup();for(const go of [ALL.cut,ALL.pillar,ALL.burst,ALL.lines,ALL.streak,ALL.impact]){const m=go(fx).mesh;let lost=0;m.material.addEventListener('dispose',()=>lost++);fx.clear();assert.equal(lost,0);assert.equal(go(fx).mesh,m,'the same mesh comes back');fx.clear();run(fx,1.1);}
});

test('fx: never more than three full-screen flashes in one second',()=>{
  const {fx}=setup();let strong=0;const seen=[];
  for(let i=0;i<120;i++){if(i%4===0){const f=fx.flash({alpha:.9,life:.03});if(f.uniforms.uPow.value>.25)seen.push(i*DT);}if(i%10===5&&!fx.invert().dead)seen.push(i*DT);if(i%14===9&&!fx.impact().dead)seen.push(i*DT);fx.update(DT);}
  for(const t of seen)strong=Math.max(strong,seen.filter(s=>s>=t&&s<t+1-1e-9).length);assert.ok(strong<=3,'flashes in a second: '+strong);assert.ok(seen.length>=3);
});

test('fx: reduced motion has no strobe, no overshoot and calm pictures',()=>{
  const {fx}=setup({reduceMotion:true});assert.ok(fx.invert().dead&&fx.impact().dead);
  const f=fx.flash({alpha:1,life:.05});assert.ok(f.uniforms.uPow.value<=.2);run(fx,.1);assert.ok(!f.dead,'it swells and fades slowly');
  assert.ok(fx.backdrop().uniforms.uPow.value<.6);assert.ok(fx.lines({strength:1}).uniforms.uPow.value<.4);assert.ok(fx.glyph('斩').uniforms.uStampT.value<0,'the character simply stands there');
});

test('fx: front() marks the cast and gives everything back',()=>{
  const {fx,scene}=setup(),hero=new THREE.Group(),body=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial()),glass=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial({transparent:true}));let own=0;
  body.onBeforeRender=()=>own++;const before=body.onBeforeRender,after=body.onAfterRender;body.renderOrder=2;glass.renderOrder=5;hero.add(body,glass);scene.add(hero);
  const calls=[],r={getContext:()=>({depthRange:(...a)=>calls.push(a)})};
  fx.front(hero);fx.front(hero);assert.ok(body.renderOrder>500&&body.renderOrder<1000,'marked once only');assert.equal(glass.renderOrder,5,'glass keeps its place among the transparent things');
  body.onBeforeRender(r);body.onAfterRender(r);assert.equal(own,1);assert.deepEqual(calls,[],'without a backdrop nothing changes');
  const b=fx.backdrop();assert.ok(b.mesh.renderOrder<body.renderOrder&&b.mesh.renderOrder>2);body.onBeforeRender(r);body.onAfterRender(r);assert.deepEqual(calls,[[0,.5],[0,1]]);
  fx.front(hero,false);assert.equal(body.renderOrder,2);assert.equal(body.onBeforeRender,before);assert.equal(body.onAfterRender,after);
  fx.front(hero);fx.clear();assert.equal(body.renderOrder,2,'clear() lets go as well');assert.equal(body.onBeforeRender,before);
});

test('fx: the stage is hidden only while a backdrop covers all of it',()=>{
  const stage=new THREE.Group(),off=new THREE.Group();off.visible=false;const {fx}=setup({scenery:()=>[stage,off]});
  fx.backdrop({life:.6});assert.ok(stage.visible,'still opening');run(fx,.2);assert.equal(stage.visible,false);run(fx,.3);assert.ok(stage.visible,'tearing shut');run(fx,.3);assert.ok(stage.visible);assert.equal(off.visible,false,'what was hidden before stays hidden');
  fx.backdrop({life:2});run(fx,.3);assert.equal(stage.visible,false);fx.clear();assert.ok(stage.visible,'a film cut short');
  const a=fx.backdrop({life:2});run(fx,.2);fx.backdrop({life:2,kind:'sky'});run(fx,.2);a.kill();fx.update(DT);assert.equal(stage.visible,false,'the second one still covers');run(fx,2.2);assert.ok(stage.visible);
  fx.backdrop({alpha:.5});run(fx,.3);assert.ok(stage.visible,'a thin backdrop shows the stage');fx.clear();
});

test('fx: warm() draws one of everything into a corner and leaves no trace',()=>{
  const {fx,scene,camera}=setup();let box=new THREE.Vector4(0,0,800,600),scissor=false;const drawn=[];
  const r={initTexture(){},compile(){},render(s,c){assert.equal(s,scene);assert.equal(c,camera);drawn.push([scissor,box.z,fx.root.children.length]);},getScissor:v=>v.copy(box),setScissor(x,y,z,w){box=x.isVector4?x.clone():new THREE.Vector4(x,y,z,w);},getScissorTest:()=>scissor,setScissorTest(on){scissor=on;}};
  fx.warm(r,['斩','破']);assert.equal(drawn.length,2);assert.deepEqual([drawn[0][0],drawn[0][1]],[true,2]);assert.ok(drawn[0][2]>=FX_KINDS.length,'every kind was in that picture: '+drawn[0][2]);assert.deepEqual(drawn[1],[false,800,0],'then the proper picture again');
  assert.equal(scissor,false);assert.equal(box.z,800);assert.equal(fx.count(),0);assert.equal(fx.root.children.length,0);
  let ok=0;for(let i=0;i<3;i++)if(!fx.invert().dead)ok++;assert.equal(ok,3,'warming up does not use up the flashes');fx.clear();
  fx.warm(null,['斩']);assert.equal(fx.count(),0);fx.dispose();
});

test('fx: the long arm joins shoulder and fist, in any direction',()=>{
  const {fx}=setup(),h=fx.arm({fist:.5});
  for(const [a,b,o] of [[V(1,1.7,0),V(-3,2,0),{bend:.4,roll:9}],[V(0,1,0),V(0,5,0),{}],[V(0,1,0),V(0,-3,0),{bend:V(0,.2,1)}],[O,O,{}]]){
    h.set(a,b,o);finite(h.mesh,'fist');finite(h.tube,'arm');assert.ok(h.mesh.position.distanceTo(new THREE.Vector3(b.x,b.y,b.z))<1e-6);
    const u=h.tube.material.uniforms;assert.ok(u.uA.value.distanceTo(new THREE.Vector3(a.x,a.y,a.z))<1e-6);assert.ok(u.uB.value.distanceTo(h.mesh.position)<=.5*1.15+1e-6,'the sleeve ends inside the glove');assert.ok(Math.abs(h.mesh.quaternion.length()-1)<1e-6);}
  h.kill();assert.equal(fx.count(),0);
});

test('fx: the shield is one body with an outline, and frees its geometry',()=>{
  const s=shieldMesh({radius:.9});let n=0,freed=0;s.traverse(o=>{if(o.isMesh){n++;finite(o,'shield');o.geometry.addEventListener('dispose',()=>freed++);}});assert.equal(n,2);s.dispose();assert.equal(freed,2);
});

test('fx: the server hands out the toolkit',()=>{assert.match(readFileSync(new URL('../serve.js',import.meta.url),'utf8'),/\['\/arena-fx\.js','arena-fx\.js'\]/);});
