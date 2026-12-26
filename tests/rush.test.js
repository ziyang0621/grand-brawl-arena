import test from 'node:test';
import assert from 'node:assert/strict';
import {STEP,EDGE,RUSH,CAST,RUSH_LOCK,RUSH_MISS,CARD_TIME,createWorld,step,skill,dodge,jump,attack,floorUnder,filmTime,onLane,rushHead} from '../arena-core.js';
import {characterOf,zoneAt,stageOf} from '../arena-roster.js';

const WHO={whirlwind:'swordsman',shieldQuake:'guardian',fistStorm:'brawler',flameKick:'cook'},KINDS=Object.keys(WHO);
function duel(kind,{stage='port',x=-3,z=4,d=7,dir=[1,0],foe=kind==='fistStorm'?'guardian':'brawler',extra=[]}={}){
  const w=createWorld({chars:[WHO[kind],foe,...extra],stage}),[p,q]=w.fighters;
  Object.assign(w,{training:true,online:true,crates:[],pieces:[],nextCannonTick:1e9,nextWaveTick:1e9,nextMonsterTick:1e9,nextSupplyTick:1e9});w.remoteInput={x:0,z:0};
  Object.assign(p,{x,z,energy:3});Object.assign(q,{x:x+dir[0]*d,z:z+dir[1]*d,energy:0,rushUsed:true});
  return {w,p,q,until(ok,max=6){for(let t=0;t<max;t+=STEP){if(ok())return true;step(w,{});}return ok();},run(s){for(let i=0;i<Math.round(s/STEP);i++)step(w,{});}};
}

test('level 3 stops the world for its card first: nobody moves, nobody can act, the clock stands',()=>{
  for(const kind of [...KINDS,'barrage','thunder']){
    const char={...WHO,barrage:'gunner',thunder:'stormcaller'}[kind],w=createWorld({chars:[char,'brawler'],stage:'port'}),[p,q]=w.fighters;w.online=true;w.remoteInput={x:1,z:0};p.energy=3;
    skill(w,p,3);assert.equal(w.card.char,char);assert.equal(w.card.foe,'brawler');
    const x=q.x,time=w.time,tick=w.tick,wind=p.skillWindup;attack(w,q);dodge(q);
    for(let t=0;t<CARD_TIME-.05;t+=STEP)step(w,{x:1});
    assert.ok(w.card);assert.equal(q.x,x);assert.equal(w.time,time);assert.equal(w.tick,tick);assert.equal(p.skillWindup,wind);assert.equal(q.attackTime,0);
    for(let i=0;i<12;i++)step(w,{});assert.equal(w.card,null);assert.ok(p.skillWindup<wind);
    skill(w,p,1);assert.equal(p.skillLevel,3,'one special at a time');
  }
  const w=createWorld({chars:['swordsman','brawler']});w.fighters[0].energy=3;skill(w,w.fighters[0],2);assert.ok(!w.card,'level 2 has no card');
  const a=createWorld({chars:['swordsman','brawler']});a.autoplay=true;a.fighters[0].energy=3;skill(a,a.fighters[0],3);assert.ok(!a.card,'CPU-only matches skip it');
});

test('from seven units away each rush reaches a target who stands still, on both sides and up and down the stage',()=>{
  for(const kind of KINDS)for(const stage of ['port','snow','desert','classic'])for(const [dir,x,z] of [[[1,0],-3,4],[[-1,0],3,4],[[0,1],-3,-2],[[0,-1],-3,5]]){
    const s=duel(kind,{stage,x,z,dir}),{w,p,q}=s;w.zones=[];skill(w,p,3);
    assert.ok(s.until(()=>w.cinema,3),`${kind} ${stage} ${dir}: connected`);
    const c=w.cinema;assert.equal(c.T,filmTime(kind,3));assert.deepEqual(c.targets,[q.id]);assert.equal(q.hp,100-p_damage(w,c));
    const d=Math.hypot(c.x-c.tx,c.z-c.tz);assert.ok(d>1.9&&d<3.2,`${kind}: he stands ${d} from the target`);
    const past=(c.x-c.tx)*c.dx+(c.z-c.tz)*c.dz;if(kind==='whirlwind')assert.ok(past>1,'the swordsman ends up behind his victim');else assert.ok(past<-1,'the others in front');
    assert.equal(p.x,c.x);assert.equal(p.z,c.z);
  }
});
const p_damage=(w,c)=>({whirlwind:42,shieldQuake:38,fistStorm:44,flameKick:36})[c.kind];

test('a sidestep, a jump or a roll beats the rush; the miss leaves him open and starts no film',()=>{
  for(const kind of KINDS){
    const s=duel(kind),{w,p,q}=s;skill(w,p,3);s.until(()=>!w.card&&p.skillWindup<RUSH_LOCK-.01);
    w.remoteInput={x:0,z:1};s.until(()=>p.ult?.phase==='miss',2);
    assert.equal(p.ult?.phase,'miss',kind+': stepped aside');assert.equal(q.hp,100);assert.ok(w.events.some(e=>e.type==='ultMiss'));
    const hp=p.hp;Object.assign(q,{x:p.x+1.2,z:p.z,fx:-1,fz:0});q.vx=q.vz=0;w.remoteInput={x:0,z:0};attack(w,q);s.run(.4);assert.ok(p.hp<hp,kind+': he can be punished');assert.equal(p.ult,null);
    const j=duel(kind);skill(j.w,j.p,3);j.until(()=>j.p.ult);jump(j.q);if(kind!=='flameKick'&&kind!=='shieldQuake')j.run(0);j.until(()=>!j.p.ult||j.p.ult.phase==='miss',2);
    assert.ok(!j.w.cinema,kind+': jumped over');
    const r=duel(kind);skill(r.w,r.p,3);r.until(()=>r.p.ult&&r.p.ult.s>4.6);r.q.fx=0;r.q.fz=1;dodge(r.q);r.until(()=>!r.p.ult||r.p.ult.phase==='miss',2);
    assert.ok(!r.w.cinema,kind+': rolled');assert.equal(r.q.hp,100);
  }
});
test('he keeps his eyes on the target until just before he goes, then the line stands',()=>{
  const s=duel('whirlwind'),{w,p,q}=s;skill(w,p,3);s.until(()=>!w.card);
  q.z+=2;s.run(.1);assert.ok(p.fz>.2,'turned after him');
  s.until(()=>p.skillWindup<RUSH_LOCK-.02);const fz=p.fz;q.z-=4;s.run(.1);assert.equal(p.fz,fz);
  const a=duel('whirlwind');a.p.aimAssist=false;a.p.fx=0;a.p.fz=1;skill(a.w,a.p,3);a.until(()=>a.p.ult);assert.equal(a.p.ult.dz,1,'aim assist off: straight ahead');
});
test('after a miss he is free again after the recovery, wherever he was',()=>{
  for(const kind of KINDS){
    const s=duel(kind),{w,p,q}=s;q.z=-8;q.x=12;p.aimAssist=false;p.fx=1;p.fz=0;skill(w,p,3);
    assert.ok(s.until(()=>p.ult?.phase==='miss',2));s.run(RUSH_MISS+.1);assert.equal(p.ult,null);assert.equal(p.skillTime,0);assert.ok(p.grounded,kind);
    if(RUSH[kind].thrown)assert.ok(Math.abs(p.x+3)<.2,'he stays where he threw');else assert.ok(p.x>4&&p.x<9.5,kind+' ran to '+p.x);
    assert.ok(!w.cinema);
  }
});
test('no rush leaves the arena, sinks into a hole or ends inside a deck',()=>{
  for(const kind of KINDS)for(const stage of ['port','snow','desert'])for(let i=0;i<24;i++){
    const a=i/24*Math.PI*2,s=duel(kind,{stage,x:Math.cos(i*2.4)*14,z:Math.sin(i*1.7)*8}),{w,p,q}=s;
    p.y=Math.max(0,floorUnder(stage,p.x,p.z,9));q.x=0;q.z=-9.5;p.aimAssist=false;p.fx=Math.cos(a);p.fz=Math.sin(a);skill(w,p,3);
    s.until(()=>p.ult?.phase==='miss'||w.cinema,3);
    if(p.ult&&!RUSH[kind].thrown)assert.ok(p.terrain!=='water'||p.y>.03,`${kind} ${stage}: fell in on the way`);
    assert.ok(Math.abs(p.x)<=EDGE.x+.01&&p.z<=EDGE.zFront+.01&&p.z>=EDGE.zBack-.01);assert.ok(Number.isFinite(p.x+p.y+p.z));
    for(const d of stageOf(stage).platforms)if(p.y<d.top-.3)assert.ok(!(Math.abs(p.x-d.x)<d.w/2-.1&&Math.abs(p.z-d.z)<d.d/2-.1),`${kind} ${stage}: inside ${d.id}`);
  }
});
test('the spot after the film is solid ground, free of masts and holes',()=>{
  for(const kind of KINDS)for(const stage of ['port','snow','desert'])for(let i=0;i<40;i++){
    const s=duel(kind,{stage,x:Math.cos(i*2.4)*13,z:Math.sin(i*1.7)*7.5,d:2.5,dir:[Math.cos(i),Math.sin(i)]}),{w,p,q}=s,fresh=createWorld({stage});w.pieces=fresh.pieces;
    q.x=Math.max(-16.5,Math.min(16.5,q.x));q.z=Math.max(-9.3,Math.min(9.3,q.z));
    const under=(f)=>Math.max(0,floorUnder(stage,f.x,f.z,9));p.y=under(p);q.y=under(q);skill(w,p,3);if(!s.until(()=>w.cinema,2.5))continue;
    const c=w.cinema,z=zoneAt({zones:w.zones},c.x,c.z);
    if(Math.hypot(c.x-c.hx,c.z-c.hz)>.01){   // unless no better place was found and he stayed
      assert.ok(Math.abs(c.x)<=EDGE.x-.4&&Math.abs(c.z)<=EDGE.zFront-.4);assert.ok(c.ty>.05||!['water','quicksand'].includes(z?.kind),`${kind} ${stage} ${i}: in the ${z?.kind}`);
    }
  }
});
test('where the film leaves the target: in the sky, in the houses, or on the floor; and he comes down again',()=>{
  for(const kind of KINDS)for(const stage of ['port','desert','snow']){
    const s=duel(kind,{stage}),{w,p,q}=s;w.zones=[];skill(w,p,3);assert.ok(s.until(()=>w.cinema,3));const e=w.cinema.end;let falls=0,fellAt=null;
    while(w.cinema){step(w,{});for(const ev of w.events)if(ev.type==='collapse'){falls++;fellAt=w.cinema?.t/w.cinema?.T;}w.events.length=0;}
    assert.ok(Math.hypot(q.x-e.x,q.y-e.y,q.z-e.z)<.01);
    if(kind==='fistStorm')assert.ok(q.y>6);
    if(kind==='flameKick'){assert.ok(e.wall);assert.ok(q.z<-9);assert.equal(falls,1,'the houses fall once');assert.ok(Math.abs(fellAt-RUSH.flameKick.wallAt)<.02,'while the film runs');
      const wall=w.walls.find(k=>!k.hp);assert.ok(w.tick-wall.brokenAt>30,'the collapse is dated back');}
    for(let i=0;i<360;i++)step(w,{});assert.ok(q.y<=Math.max(0,floorUnder(stage,q.x,q.z,9))+.05||q.fell||q.grounded,kind+': landed');assert.ok(q.hp>0);
  }
});
test('teammates are not touched, bystanders at the point of impact are, and crates on the way break',()=>{
  const s=duel('flameKick',{extra:['gunner','stormcaller']}),{w,p,q}=s,[, ,f,g]=w.fighters;w.teamMode=true;w.brawl=true;g.team=p.team;
  Object.assign(f,{x:q.x+1,z:q.z+1});Object.assign(g,{x:p.x+3,z:p.z});w.crates=[{id:1,kind:'crate',x:p.x+2,y:.5,z:p.z,hp:2,falling:false,heldBy:null,floor:0,vx:0,vy:0,vz:0}];
  skill(w,p,3);assert.ok(s.until(()=>w.cinema,3));assert.deepEqual([...w.cinema.targets].sort(),[1,2]);assert.equal(g.hp,100);assert.ok(w.crates[0].hp<=0);
});
test('a hit during the wind-up still stops it, and nothing is left over',()=>{
  for(const kind of KINDS){const s=duel(kind,{d:1.6}),{w,p,q}=s;skill(w,p,3);s.until(()=>!w.card);attack(w,q);s.run(.45);assert.ok(w.events.some(e=>e.type==='skillCancel'),kind);assert.equal(p.ult??null,null);assert.ok(!w.cinema);}
});
test('the state survives the trip to an online guest',()=>{
  const s=duel('shieldQuake'),{w,p}=s;skill(w,p,3);const seen=new Set();
  s.until(()=>{const g=JSON.parse(JSON.stringify(w));if(g.card)seen.add('card');if(g.fighters[0].pendingSkill)seen.add('wind');if(g.fighters[0].ult){seen.add('go');const h=rushHead(g.fighters[0].ult);assert.ok(Number.isFinite(h.x+h.y+h.z));}if(g.cinema)seen.add('film');return g.cinema;},3);
  assert.deepEqual([...seen],['card','wind','go','film']);
});
test('a computer opponent uses the reach and steps out of the line',()=>{
  let used=0,evaded=0,n=0;
  for(let i=0;i<14;i++){
    const kind=KINDS[i%4],w=createWorld({chars:[WHO[kind],'guardian'],stage:'port',cpuLevel:2}),[p,q]=w.fighters;w.rngState=i*7919+3;w.crates=[];w.pieces=[];w.zones=[];w.nextCannonTick=w.nextWaveTick=w.nextMonsterTick=w.nextSupplyTick=1e9;
    Object.assign(p,{x:-3,z:4,energy:3});Object.assign(q,{x:4,z:4});w.tick=400;skill(w,p,3);n++;
    for(let t=0;t<2.4&&!w.cinema;t+=STEP)step(w,{});if(!w.cinema)evaded++;
    const v=createWorld({chars:['guardian',WHO[kind]],stage:'port',cpuLevel:2}),[a,b]=v.fighters;v.rngState=i*31+1;v.crates=[];v.pieces=[];v.zones=[];v.nextCannonTick=v.nextWaveTick=v.nextMonsterTick=v.nextSupplyTick=1e9;
    Object.assign(a,{x:-3,z:4});Object.assign(b,{x:3.4,z:4,energy:3});v.tick=400;for(let t=0;t<5&&!v.card;t+=STEP)step(v,{});if(v.card?.id===1)used++;
  }
  assert.ok(evaded>=2&&evaded<n,`evaded ${evaded} of ${n}`);assert.ok(used>=5,`used ${used}`);
});
test('the two that strike from afar keep their marked circle, and their film knows both places and where the target comes down',()=>{
  for(const [kind,char] of [['barrage','gunner'],['thunder','stormcaller']])for(const d of [1.5,4.8,9]){
    const s=duel('whirlwind',{d}),{w,p,q}=s;p.char=char;w.zones=[];skill(w,p,3);assert.ok(!p.pendingSkill.rush);assert.ok(p.pendingSkill.radius>=3);
    assert.ok(s.until(()=>w.cinema,3),kind+' from '+d);const c=w.cinema,far=Math.hypot(c.x-c.tx,c.z-c.tz);
    assert.equal(c.T,filmTime(kind,3));assert.ok(far>=CAST[kind].near-.05&&far<=CAST[kind].far+.05,kind+' stands '+far+' away');assert.equal(p.x,c.x);assert.equal(p.z,c.z);
    const e=c.end;s.until(()=>!w.cinema,6);assert.ok(Math.hypot(q.x-e.x,q.y-e.y,q.z-e.z)<.01);s.run(3);assert.ok(q.y<=Math.max(0,floorUnder(w.stage,q.x,q.z,9))+.05||q.fell,`${kind} ${d}: came down, y ${q.y}, knocked ${q.knocked}, fell ${q.fell}, respawn ${q.respawnTimer}, x ${q.x} z ${q.z}`);
    const o=duel('whirlwind',{d});o.p.char=char;o.w.zones=[];skill(o.w,o.p,3);o.until(()=>!o.w.card);o.q.z-=4.5;o.until(()=>!o.p.pendingSkill);assert.ok(!o.w.cinema,'out of the circle');
  }
});

test('whoever dies of an ultimate begins his last flight where the film left him, and the star rises where it hit',()=>{
  for(const ch of ['swordsman','guardian','brawler','cook','gunner','stormcaller']){
    const w=createWorld({chars:[ch,'guardian'],stage:'port'}),[p,q]=w.fighters;w.training=false;w.intro=0;w.online=true;w.remoteInput={};w.crates=[];w.pieces=[];w.nextCannonTick=w.nextWaveTick=w.nextMonsterTick=w.nextSupplyTick=1e9;
    Object.assign(p,{x:-3,z:4,y:0,fx:1,fz:0,energy:3});Object.assign(q,{x:1.5,z:4,y:0,hp:5});skill(w,p,3);
    let film=null,ko=null;for(let i=0;i<2400&&!ko;i++){step(w,{});if(w.cinema)film=w.cinema;ko=w.events.find(e=>e.type==='skyKO');w.events.length=0;}
    assert.ok(film&&ko,ch);assert.ok(Math.hypot(ko.x-film.end.x,ko.y-film.end.y,ko.z-film.end.z)<.3,ch+' no jump at the end of the film');
    assert.deepEqual([ko.sx,ko.sy,ko.sz],[film.tx,film.ty,film.tz],ch);
  }
});

test('the cook does not kick anybody into the house behind the pyramid, where nobody would see him land',()=>{
  for(const x of [-4,0,4]){
    const w=createWorld({chars:['cook','guardian'],stage:'desert'}),[p,q]=w.fighters;w.training=true;w.intro=0;w.crates=[];w.pieces=[];
    Object.assign(p,{x:x-3,z:5,y:0,fx:1,fz:0,energy:3});Object.assign(q,{x,z:5,y:0});skill(w,p,3);
    for(let i=0;i<600&&!w.cinema;i++)step(w,{});
    assert.ok(w.cinema?.end.wall,'x '+x);assert.ok(Math.abs(w.cinema.end.x)>4,'x '+x+' lands at '+w.cinema.end.x);
  }
});

test('whoever the rush turns to is within its reach: nobody runs his blade through a foe and misses',()=>{
  for(const [ch,kind] of [['swordsman','whirlwind'],['guardian','shieldQuake'],['brawler','fistStorm'],['cook','flameKick']])for(const d of [4,9,10,10.5,10.9]){
    const w=createWorld({chars:[ch,'gunner'],stage:'desert'}),[p,q]=w.fighters;w.training=true;w.intro=0;w.crates=[];w.pieces=[];w.pickups=[];
    Object.assign(p,{x:-d/2,z:5,y:0,fx:1,fz:0,energy:3});Object.assign(q,{x:d/2,z:5,y:0});skill(w,p,3);
    let most=0;for(let i=0;i<500&&!w.cinema;i++){step(w,{});if(p.pendingSkill)most=Math.max(most,p.pendingSkill.len);}
    assert.ok(w.cinema,ch+' at '+d);assert.ok(most<=RUSH[kind].len+1.2+1e-9,'the reach does not creep up from frame to frame');
  }
});

test('a card without an opponent shows nobody as the frightened one',()=>{
  const w=createWorld({chars:['cook','guardian'],stage:'port'}),[p,q]=w.fighters;w.training=true;w.intro=0;p.energy=3;q.hp=0;q.out=true;q.dead=true;
  skill(w,p,3);assert.ok(w.card);assert.notEqual(w.card.foe,'cook');
});

