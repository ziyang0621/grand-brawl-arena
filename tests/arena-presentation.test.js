import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {battleFrame} from '../arena-framing.js';
import {CHARACTER_IDS} from '../arena-roster.js';
import {strikeMesh,strikeWindow,swing} from '../arena-strikes.js';

test('perspective framing keeps feet, weapons and carried fighters in view',()=>{
  for(const aspect of [.6,1.3,16/9,2.4])for(const duel of [true,false]){
    const fighters=[{x:-16,y:0,z:9},{x:16,y:6,z:-9,grabbedTarget:0}];
    if(!duel)fighters.push({x:0,y:8,z:8},{x:-8,y:3,z:-9});
    const {x,y,z,d}=battleFrame(fighters,aspect,34,duel);
    const cam=new T.PerspectiveCamera(34,aspect,.1,150);
    const s=duel?.264:.45;
    cam.position.set(x,y+s*d,z+Math.sqrt(1-s*s)*d);
    cam.lookAt(x,y,z);cam.updateMatrixWorld();
    for(const p of fighters)for(const side of [-2,2])for(const h of [0,p.grabbedTarget!=null?5.6:3.6]){
      const v=new T.Vector3(p.x+side,p.y+h,p.z).project(cam);
      assert.ok(Math.abs(v.x)<.87&&v.y>=-.86&&v.y<=.681&&Math.abs(v.z)<1);
    }
  }
});
test('small changes in duelling distance do not pump the camera',()=>{
  const frame=x=>battleFrame([{x:-x,y:0,z:4},{x,y:0,z:4}],1.6,34,true);
  assert.deepEqual(frame(.83),frame(2.1));
  assert.ok(frame(13).d>frame(2).d);
});
const actor={x:3,y:0,z:2,fx:-1,fz:0,hp:100,attackTime:.21,attackType:'light',combo:2,char:'swordsman'};
test('every playable character has a distinct finite attack mesh',()=>{
  const paths=new Set();
  for(const char of CHARACTER_IDS){
    const mesh=strikeMesh({...actor,char}),g=mesh.geometry;
    assert.equal(g.attributes.position.count,g.attributes.color.count);
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
    paths.add(g.attributes.position.array.join(','));
    mesh.material.dispose();g.dispose();
  }
  assert.equal(paths.size,CHARACTER_IDS.length);
});
test('one stroke per contact even if paused, none while grabbed or on startup',()=>{
  const effects=[],state={},scene=new T.Scene();
  const play=left=>swing(scene,effects,state,{...actor,attackTime:left},false);
  for(const p of [{attackType:'grab'},{grabbedBy:0},{attackTime:.34},{hp:0}])assert.equal(strikeWindow({...actor,...p}),false);
  [.34,.23,.23,.21,.15,.01].forEach(play);
  assert.equal(effects.length,1);
  [.31,.22,.19].forEach(play);
  assert.equal(effects.length,2);
});
