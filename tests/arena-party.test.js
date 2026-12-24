import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,step,STEP,attack,grab,skill,jump,bomb,dodge,manualRush,duoPartner,EDGE} from '../arena-core.js';

function setup(options={}){
  const w=createWorld({stage:'port',...options});
  w.training=true;w.crates=[];w.pieces=[];
  for(const [i,p] of w.fighters.entries())Object.assign(p,{x:i%2?2:-1,z:i>=2?6:3,fx:i%2?-1:1,fz:0});
  return w;
}
const tick=(w,t,input={})=>{for(let i=0;i<Math.round(t/STEP);i++)step(w,input);};
const team=()=>setup({chars:['swordsman','guardian','brawler','gunner'],teams:[0,1,0,1]});
const count=(w,t)=>w.events.filter(e=>e.type===t).length;
const refill=(w,p,type)=>{w.pickups.push({x:p.x,y:p.y,z:p.z,life:30,type});step(w);};

test('each side and front section independently stops two impacts, then opens',()=>{
  for(const stage of ['port','snow','desert'])for(let i=0;i<7;i++){
    const w=setup({stage}),p=w.fighters[0],side=i<2?-1:i<4?1:0;
    for(let n=0;n<3;n++){
      Object.assign(p,{x:side?side*(EDGE.x-.02):(i-5)*10,z:side?(i%2?4:-4):EDGE.zFront-.02,
        y:.3,vx:side*13,vz:side?0:13,vy:0,grounded:false,knocked:.9});
      w.hitStop=0;step(w);
      assert.equal(w.rails[i].hp,Math.max(0,1-n));
      assert.equal(w.rails.filter(r=>r.hp<2).length,1);
      assert.equal((side?p.vx*side:p.vz)>0,n===2);
    }
    assert.equal(count(w,'railHit'),2);
    tick(w,1);assert.equal(count(w,'ringOut'),1);assert.equal(p.hp,75);
  }
});
test('the next round restores rails and keeps each selected support',()=>{
  const w=setup({partners:['bombard','vanguard'],bestOf:3});
  w.rails[1].hp=0;w.roundOver=STEP;
  step(w);assert.equal(w.rails[1].hp,2);
  w.intro=0;
  for(const p of w.fighters){p.item='assist';bomb(w,p);}
  assert.deepEqual(w.assists.map(a=>a.role),['bombard','vanguard']);
  assert.equal(setup({partners:['invalid']}).fighters[0].assistRole,'auto');
});
test('manual rush can escape a stun, consumes one bar and shares the automatic limit',()=>{
  const w=setup(),[p,q]=w.fighters;
  Object.assign(p,{energy:.9,stun:.18});manualRush(w,p);assert.equal(p.rushTime,0);
  p.energy=2;q.x=.8;manualRush(w,p);
  assert.equal(p.energy,1);assert.equal(p.stun,0);assert.ok(q.vx>0&&q.stun>0);assert.equal(q.hp,100);
  tick(w,8.5);p.hp=32;manualRush(w,p);step(w);
  assert.equal(count(w,'awaken'),1);assert.equal(p.energy,1);
});
test('ordinary crates can drop both bonuses and a non-fixed crate can return as a mimic',()=>{
  for(const [seed,item] of [[1400,'spicyMeat'],[1700,'springBoots']]){
    const w=setup();
    w.rngState=seed;
    w.crates=[{id:0,kind:'crate',x:0,z:3,y:0,heldBy:null,hp:1}];
    attack(w,w.fighters[0]);tick(w,.6);
    assert.equal(w.events.find(e=>e.type==='break')?.item,item);
    w.rngState=8;w.crates[0].respawnTick=w.tick+1;step(w);
    assert.equal(w.crates[0].kind,'mimicChest');
    assert.ok(w.crates[0].falling);
  }
});
test('pepper breath steers, leaves the held item intact and hits enemies only once',()=>{
  const w=team(),[p,q,mate]=w.fighters;
  mate.z=3;mate.x=.4;p.item='bomb';refill(w,p,'spicyMeat');
  assert.equal(p.spicyTime,2.5);bomb(w,p);jump(p);dodge(p);attack(w,p);skill(w,p);
  assert.equal(p.item,'bomb');assert.equal(p.dodgeTime+p.attackTime+p.skillTime+p.jumpBuffer,0);
  tick(w,.24);assert.equal(q.hp,87);assert.ok(q.burnTime>0);assert.equal(mate.hp,100);
  tick(w,.35,{x:0,z:1});assert.ok(p.fz>.75);
  tick(w,2.5);assert.equal(p.spicyTime,0);assert.equal(q.hp,87);
});
test('spring boots boost jumps, trigger one landing wave and expire',()=>{
  const w=setup(),[p,q]=w.fighters;
  p.item='slow';q.x=.8;refill(w,p,'springBoots');
  jump(p);tick(w,.6);assert.ok(p.y>5);tick(w,1);
  assert.equal(count(w,'springLand'),1);assert.equal(q.hp,94);assert.equal(p.item,'slow');
  tick(w,9);jump(p);tick(w,1.5);assert.equal(count(w,'springLand'),1);
});
test('a mimic punches its opener or can be thrown at an opponent without dropping loot',()=>{
  for(const toss of [false,true]){
    const w=setup(),[p,q]=w.fighters;
    w.crates=[{id:7,x:0,y:0,z:3,kind:'mimicChest',heldBy:null,hp:1}];
    if(toss){q.x=2.75;grab(w,p);assert.ok(p.carrying);}
    attack(w,p);tick(w,.95);
    assert.equal(count(w,'springPunch'),1);assert.equal(w.pickups.length,0);
    assert.equal(p.hp,toss?100:84);assert.equal(q.hp,toss?84:100);
    assert.equal(w.props.length,0);assert.ok(w.crates[0].respawnTick>w.tick);
  }
});
test('pair finisher requires proximity and energy, hits both enemies, never teammates',()=>{
  const w=team(),[p,q,mate,other]=w.fighters;
  p.energy=2;assert.equal(duoPartner(w,p),null);
  mate.energy=2;mate.x=-8;assert.equal(duoPartner(w,p),null);
  mate.x=-1;assert.equal(duoPartner(w,p),mate);
  skill(w,p);assert.equal(p.energy+mate.energy,0);
  tick(w,.7);assert.equal(w.cinema.kind,'duo');assert.equal(w.cinema.mate,mate.id);
  tick(w,1.7);assert.equal(w.cinema,null);assert.equal(p.hp+mate.hp,200);
  assert.equal(q.hp,52);assert.equal(other.hp,52);
});
test('partner interruption cancels the shared windup and modifiers still select solo moves',()=>{
  for(const level of [1,2,3]){
    const w=team(),[p,,mate]=w.fighters;p.energy=mate.energy=3;
    skill(w,p,level);
    if(level>1){assert.equal(mate.energy,3);assert.equal(p.pendingSkill.level,level);continue;}
    mate.stun=.2;step(w);assert.equal(p.pendingSkill,null);assert.equal(p.skillTime+mate.skillTime,0);
    assert.equal(count(w,'skillCancel'),1);
  }
});
