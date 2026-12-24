import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {portraitMood,bootContact,hitLean} from '../arena-feedback.js';
import {TRIPO_CHARS} from '../arena-tripo.js';

test('a hit interrupts a low HP portrait, guard chip does not, victory overrides attacks',()=>{
  const p={id:1,hp:24,hurtTime:.2};
  assert.equal(portraitMood(p),'hurt');
  p.hurtKind='guard';
  assert.equal(portraitMood(p),'sweat');
  assert.equal(portraitMood(p,false,{id:1}),'fierce');
  assert.equal(portraitMood(p,false,{id:0}),'sweat');
  assert.equal(portraitMood(p,true),'happy');
  assert.equal(portraitMood({hp:100}),'normal');
});

test('each Tripo fighter has four distinct expression renders',()=>{
  for(const id of Object.keys(TRIPO_CHARS)){
    const images=new Set();
    for(const mood of ['happy','sweat','hurt','fierce']){
      const f=readFileSync(new URL('../models/portraits/tripo-'+(id==='swordsman'?'pirate':id)+'-'+mood+'.png',import.meta.url));
      assert.equal(f.readUInt32BE(16),256);
      images.add(f.toString('base64'));
    }
    assert.equal(images.size,4,id);
  }
});

test('recoil follows world impulse in local coordinates and recovers without flipping',()=>{
  const p={hp:88,hurtTime:.45,vx:10,vz:0},state={};
  assert.ok(hitLean(state,p,0).roll<0);
  assert.ok(hitLean(state,p,Math.PI/2).pitch>0);
  assert.ok(hitLean(state,p,-Math.PI/2).pitch<0);
  assert.ok(hitLean(state,{...p,vx:-5,hurtTime:.1},0).roll<0);
  assert.equal(hitLean(state,{...p,hurtKind:'guard'},0),null);
});

test('alternating footprints only on the arena floor',()=>{
  const s={},p={x:0,z:0,fx:0,fz:1,y:0,hp:100,support:'ground',grounded:true};
  assert.ok(bootContact(s,p,.1,true).x>0);
  assert.equal(bootContact(s,p,.25,true),null);
  assert.ok(bootContact(s,p,.6,true).x<0);
  assert.equal(bootContact(s,{...p,support:'deck'},0,true),null);
  assert.equal(bootContact(s,{...p,grounded:false},0,true),null);
});
