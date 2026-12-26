import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.js';
import {createWorld,floorUnder,EDGE} from '../arena-core.js';
import {CINE_KINDS,FINAL,SHOTS,cineK,cineU,cineHeld,cineClock,cinePlan,cineWarm,cineView,castAt,subjects,toScreen,cineBlocks,rayHits} from '../arena-cine.js';

const WHO={whirlwind:'swordsman',shieldQuake:'guardian',fistStorm:'brawler',barrage:'gunner',flameKick:'cook',thunder:'stormcaller'};
const RANGE=kind=>kind==='barrage'||kind==='thunder'?4.8:2.6;
// A frozen world at the moment the ultimate lands: target at (x, z), attacker on the side (dx, dz).
function scene(kind,stage='port',x=0,z=4,dx=-1,dz=0,extra=[]){
  const w=createWorld({chars:[WHO[kind],kind==='fistStorm'?'guardian':'brawler',...extra],stage}),[p,q]=w.fighters,r=RANGE(kind);
  const top=(a,b)=>Math.max(0,floorUnder(stage,a,b,9));
  Object.assign(q,{x,z,y:top(x,z),fx:dx,fz:dz});Object.assign(p,{x:x+dx*r,z:z+dz*r,y:top(x+dx*r,z+dz*r),fx:-dx,fz:-dz});
  w.crates=[];w.cinema={id:0,char:WHO[kind],kind,level:3,mate:null,targets:[1],t:0,T:3.5,x:p.x,z:p.z,tx:x,ty:q.y,tz:z};
  return w;
}
const views=(g,step=.01)=>{const out=[];for(let u=0;u<=1+1e-9;u+=step)out.push({u:Math.min(1,u),...cineView(g,Math.min(1,u))});return out;};
const WIDE=16/9,PHONE=390/844,LOW=844/390;

test('six rhythms: each only moves forward, freezes on the final blow and stops before the clip walks home',()=>{
  assert.deepEqual([...CINE_KINDS].sort(),Object.keys(WHO).sort());
  const curves=new Set();
  for(const kind of CINE_KINDS){
    let last=-1,held=0;
    for(let i=0;i<=1000;i++){const k=cineK(kind,i/1000);assert.ok(k>=last-1e-9,kind+' runs backwards at '+i);last=k;if(Math.abs(k-FINAL)<1e-9)held++;}
    assert.equal(cineK(kind,0),0);assert.ok(last>FINAL&&last<1,kind+' ends at '+last);
    assert.ok(held*2.75/1000>.2,kind+' holds the blow for '+held*2.75/1000+' s');
    const hit=cineU(kind,FINAL);assert.ok(hit>.6&&hit<.72,kind+' final blow at '+hit);assert.ok(Math.abs(cineK(kind,hit)-FINAL)<1e-6);
    assert.equal(cineHeld(kind,hit-.01),false);assert.equal(cineHeld(kind,hit+.05),true);assert.equal(cineHeld(kind,.99),false);
    curves.add([.2,.35,.5].map(u=>cineK(kind,u).toFixed(2)).join());
  }
  assert.equal(curves.size,6,'every ultimate has its own rhythm');
});

test('the guest clock runs on between snapshots and never backwards',()=>{
  let shown=null,last=0;
  for(let frame=0;frame<210;frame++){
    const snapshot=Math.floor(frame/3)*.05;shown=cineClock(shown,snapshot,1/60,true);
    assert.ok(shown>=last-1e-9&&shown>=snapshot-1e-9&&shown<=snapshot+.08+1e-9);last=shown;
  }
  assert.equal(cineClock(1,2,1/60,false),2);          // the host shows the state itself
  assert.equal(cineClock(3.4,0,1/60,true),0);         // a new cinema starts over
});

const MOST={barrage:12,fistStorm:12,shieldQuake:9};   // the longer films of v128
test('every ultimate is cut into 4 to 7 shots (the barrage, a second longer, into up to 12) with real cuts between them',()=>{
  for(const kind of CINE_KINDS)for(const dx of [-1,1]){
    const g=cinePlan(scene(kind,'port',0,4,dx),WIDE);
    assert.ok(g.shots.length>=4&&g.shots.length<=(MOST[kind]||7));assert.equal(g.shots.length,SHOTS[kind].length);
    for(let i=1;i<g.shots.length;i++){
      const {u0}=g.shots[i];assert.ok(u0>g.shots[i-1].u0+.02,kind+' shot '+i+' is too short');
      const a=cineView(g,u0-1e-4),b=cineView(g,u0+1e-4);assert.equal(b.shot,a.shot+1);
      const jump=Math.hypot(a.pos.x-b.pos.x,a.pos.y-b.pos.y,a.pos.z-b.pos.z);assert.ok(jump>1.2||Math.abs(a.fov-b.fov)>=10,kind+' cut '+i+' hardly changes the picture');   // another place, or a clearly different picture size
    }
    // inside a shot the lens never jumps
    let prev=null;for(const v of views(g,.002)){if(prev&&prev.shot===v.shot)assert.ok(Math.hypot(v.pos.x-prev.pos.x,v.pos.y-prev.pos.y,v.pos.z-prev.pos.z)<.6,kind+' jumps inside shot '+v.shot);prev=v;}
  }
});

test('toScreen agrees with the renderer, tilt included',()=>{
  const g=cinePlan(scene('thunder','port',0,4,1),WIDE);
  for(const u of [.05,.2,.4,.6,.75,.95]){
    const v=cineView(g,u),cam=new T.PerspectiveCamera(v.fov,WIDE,.1,400);cam.position.copy(v.pos);cam.lookAt(v.look.x,v.look.y,v.look.z);cam.rotateZ(v.roll);cam.updateMatrixWorld();
    for(const p of [{x:0,y:1,z:4},{x:1.5,y:3,z:3}]){const a=new T.Vector3(p.x,p.y,p.z).project(cam),b=toScreen(v,p,WIDE);assert.ok(Math.abs(a.x-b.x)<1e-6&&Math.abs(a.y-b.y)<1e-6);}
  }
});

test('the lens stays on the audience side, above the floor, and keeps the cast between the bars',()=>{
  for(const aspect of [WIDE,PHONE,LOW])for(const stage of ['port','desert','snow'])for(const kind of CINE_KINDS)
    for(const [x,z,dx,dz] of [[0,4,-1,0],[0,4,1,0],[-14,6,1,0],[14,6,-1,0],[14.5,3,1,0],[3,1,0,1],[-3,5,0,-1]]){
      const g=cinePlan(scene(kind,stage,x,z,dx,dz),aspect),name=[kind,stage,x,z,dx,dz,aspect.toFixed(2)].join(' ');
      for(const {shot,u0,u1} of g.shots)for(const f of shot.last?[.999]:[.02,.5,.98]){
        const v=cineView(g,u0+(u1-u0)*f);
        assert.ok(v.pos.y>.25&&v.pos.z>-10.7,name+' lens at '+JSON.stringify(v.pos));
        assert.ok(kind==='shieldQuake'&&shot.side>90||Math.abs(Math.atan2(v.pos.x-v.look.x,v.pos.z-v.look.z))<(shot.free?shot.side*Math.PI/180+.03:1.2),name+' looks from behind the scenery');   // a `free` shot may go round the attack line, but never behind the houses (z, above)
        assert.ok([...Object.values(v.pos),...Object.values(v.look),v.fov,v.roll].every(Number.isFinite)&&v.fov>20&&v.fov<=72);
        for(const p of subjects(g,shot,v.k,f)){const q=toScreen(v,p,aspect);assert.ok(q.depth>.3&&Math.abs(q.x)<.95&&Math.abs(q.y)<.83,name+' shot '+v.shot+' loses the cast at '+q.x.toFixed(2)+','+q.y.toFixed(2));}
      }
    }
});

test('nothing hides a face at the usual spots, and a mast or a bystander that would is taken off the set',()=>{
  const seen=(g,v,shot,f)=>subjects(g,shot,v.k,f).filter((_,j)=>!(j%4===1&&/[AB]/.test(shot.keep[j>>2]))).every(p=>g.boxes.every(b=>v.hide.has(b.prop)||
    !rayHits(v.pos,{x:v.pos.x+(p.x-v.pos.x)*.94,y:v.pos.y+(p.y-v.pos.y)*.94,z:v.pos.z+(p.z-v.pos.z)*.94},b)));
  for(const stage of ['port','desert','snow'])for(const kind of CINE_KINDS)for(const dx of [-1,1]){
    const w=scene(kind,stage,0,4,dx,0,['cook','guardian']);
    Object.assign(w.fighters[2],{x:dx,z:8,y:0});Object.assign(w.fighters[3],{x:-dx*2,z:6.6,y:0});   // two bystanders right in front of the lens
    const g=cinePlan(w,WIDE);
    for(const {shot,u0,u1} of g.shots)for(const f of [.02,.5,.98]){const v=cineView(g,u0+(u1-u0)*f);
      assert.ok(seen(g,v,shot,f),[kind,stage,dx,'shot',v.shot].join(' ')+' is blocked');
      assert.ok(!v.hide.has('fighter0')&&!v.hide.has('fighter1'),'the cast is never hidden');}
    assert.ok(g.shots.some(s=>s.fix.hide.size),kind+' leaves a giant in the foreground');
  }
  // the corner barrels of the port have no body in the simulation, but the lens may not stand in one
  const g=cinePlan(scene('fistStorm','port',15.5,6,-1),LOW);
  for(const v of views(g))for(const b of g.boxes)assert.ok(!(v.pos.x>b.x0&&v.pos.x<b.x1&&v.pos.y>b.y0&&v.pos.y<b.y1&&v.pos.z>b.z0&&v.pos.z<b.z1),'inside a prop');
});

test('the caster starts and ends where the simulation has him, and his path never jumps',()=>{
  for(const kind of CINE_KINDS)for(const dx of [-1,1]){
    const w=scene(kind,'port',0,4,dx),g=cinePlan(w,WIDE),p=w.fighters[0];
    assert.ok(Math.hypot(g.S.x-p.x,g.S.z-p.z)<(kind==='flameKick'?1.2:.05),kind);   // the cook has to step in
    let prev=castAt(g,0);
    for(let k=.002;k<.92;k+=.002){const a=castAt(g,k),step=Math.hypot(a.x-prev.x,a.y-prev.y,a.z-prev.z);
      if(!(kind==='shieldQuake'&&g.shots.some(q=>Math.abs(k-cineK(kind,q.u0+1e-6))<.005))&&!(kind==='flameKick'&&SHOTS.flameKick.some(s=>s.k>k-.002&&s.k<=k+1e-9))&&!(kind==='whirlwind'&&k>.7))assert.ok(step<(kind==='flameKick'?1.2:.6),kind+' jumps '+step.toFixed(2)+' at '+k.toFixed(3));   // those three change places on a cut; the cook darts from side to side in the air, 1.2 units in 1/120 s at most (tests/ult-kick.test.js)
      assert.ok(Math.abs(a.x)<=EDGE.x&&a.z<=EDGE.zFront&&a.y>=0);prev=a;}
  }
  // from too far away he is brought into reach, on a floor and not inside a building
  const w=scene('fistStorm','port',0,4,-1);w.fighters[0].x=w.cinema.x=-9;
  const g=cinePlan(w,WIDE);assert.ok(Math.hypot(g.S.x,g.S.z-4)<=2.95);
});

test('fitting is lazy: one shot per call, the same film either way, and the world is left alone',()=>{
  const w=scene('barrage','port',2,3,1),before=JSON.stringify(w),a=cinePlan(w,WIDE),b=cinePlan(w,WIDE);
  let n=0;while(cineWarm(a))n++;assert.equal(n,a.shots.length);
  for(const u of [0,.3,.55,.8,1])assert.deepEqual(cineView(a,u),cineView(b,u));
  assert.equal(JSON.stringify(w),before);
});

test('reduced motion: one still wide shot',()=>{
  for(const kind of CINE_KINDS){
    const g=cinePlan(scene(kind),WIDE,true),all=views(g,.05);assert.equal(g.shots.length,1);
    const [first]=all;for(const v of all){assert.deepEqual(v.pos,first.pos);assert.equal(v.fov,first.fov);assert.equal(Math.abs(v.roll),0);}
  }
});

test('props taken into account: standing pieces, fallen pieces, crates and monsters',()=>{
  const w=scene('whirlwind');w.pieces=[{id:7,kind:'mast',x:2,z:6,r:.4,h:6,length:6,state:'up',dir:{x:1,z:0}}];
  w.crates=[{id:3,x:-4,z:7,y:.5,hp:10,heldBy:null}];w.monsters=[{x:0,z:9,r:1}];
  const n=cineBlocks({...w,pieces:[],crates:[],monsters:[]}).length;
  assert.equal(cineBlocks(w).length,n+3);
  w.pieces[0].state='down';assert.ok(cineBlocks(w).length>n+3);
  w.pieces=[];w.crates[0].hp=0;w.monsters=[];assert.equal(cineBlocks(w).length,n);
});

test('the page can load the shot list and uses it for the ultimate only',()=>{
  assert.match(readFileSync(new URL('../serve.js',import.meta.url),'utf8'),/\['\/arena-cine\.js','arena-cine\.js'\]/);
  const src=readFileSync(new URL('../arena.js',import.meta.url),'utf8'),run=src.slice(src.indexOf('function runCinema'),src.indexOf('function stepBack')),serve=readFileSync(new URL('../serve.js',import.meta.url),'utf8');
  assert.match(run,/film\.draw\(/);
  for(const m of readFileSync(new URL('../arena-films.js',import.meta.url),'utf8').matchAll(/from '\.\/(arena-ult-[a-z]+\.js)'/g))assert.ok(serve.includes(`['/${m[1]}','${m[1]}']`),m[1]+' is not served');
});

test('a second victim in front of the lens leaves the set, one behind the action stays',()=>{
  for(const kind of CINE_KINDS)for(const dx of [-1,1]){
    const w=scene(kind,'port',0,3,dx,0,['cook']);w.cinema.targets=[1,2];
    Object.assign(w.fighters[2],{x:dx*1.5,z:5.5,y:0});
    let g=cinePlan(w,WIDE);while(cineWarm(g));
    assert.ok(g.shots.some(s=>s.fix.hide.has('fighter2')),kind+' films the back of a second victim');
    for(const v of views(g))assert.ok(v.hide.has('fighter2')||v.pos.y>3.6||Math.hypot(v.pos.x-dx*1.5,v.pos.z-5.5)>1.2,kind+' lens in the second victim');
    Object.assign(w.fighters[2],{x:0,z:0});g=cinePlan(w,WIDE);while(cineWarm(g));
    assert.ok(g.shots.some(s=>!s.fix.hide.has('fighter2')),kind+' never shows the second victim');
  }
});
test('attacks up the stage: the caster is not in the lens of the shots of his victim',()=>{
  for(const kind of CINE_KINDS)for(const aspect of [WIDE,PHONE])for(const x of [-6,0,6]){
    const g=cinePlan(scene(kind,'port',x,2,0,1),aspect);
    for(const {shot,u0,u1} of g.shots)if(shot.keep==='b')for(let i=0;i<=20;i++){
      const v=cineView(g,u0+(u1-u0)*i/20*.999),A=castAt(g,v.k),d=Math.hypot(v.pos.x-A.x,v.pos.z-A.z);
      assert.ok(d>1.2||v.pos.y>A.y+g.tall,[kind,x,aspect.toFixed(2),d.toFixed(2)].join(' '));}
  }
});
test('the last pull-back never passes through a cargo stack or a deck',()=>{
  for(const [stage,x,z,dx] of [['port',-15,-6,1],['port',-15.5,-7,1],['desert',12.4,-9,1],['snow',15.5,-7,-1]]){
    const g=cinePlan(scene('fistStorm',stage,x,z,dx),WIDE);
    for(const v of views(g,.002))for(const b of g.boxes)if(!b.rail&&!v.hide.has(b.prop))assert.ok(!(v.pos.x>b.x0&&v.pos.x<b.x1&&v.pos.y>b.y0&&v.pos.y<b.y1&&v.pos.z>b.z0&&v.pos.z<b.z1),stage+' '+x+','+z+' inside a solid in shot '+v.shot);
  }
});

test('each film stands on its own: nothing in it needs the planner, so the order of the imports does not matter',async()=>{
  const {readdirSync}=await import('node:fs'),dir=new URL('../',import.meta.url),files=readdirSync(dir).filter(f=>/^arena-(ult-.*|film|fx)\.js$/.test(f));
  assert.ok(files.length>=8);
  for(const f of files)assert.doesNotMatch(readFileSync(new URL(f,dir),'utf8'),/from '\.\/arena-(cine|films)\.js'/,f);
  assert.equal(CINE_KINDS.length,6);
  const {FILMS}=await import('../arena-films.js');
  for(const kind of CINE_KINDS){const f=FILMS[kind];
    for(const part of ['caster','foe','draw','flight'])assert.equal(typeof f[part],'function',kind+' '+part);
    assert.ok(f.glyphs.length&&f.beats.length&&f.beats.every((k,i)=>k<FINAL&&(!i||k>=f.beats[i-1])),kind);assert.equal(f.rhythm[0][0],0);assert.equal(f.rhythm[f.rhythm.length-1][0],1);}
});

test('the first blow of a film does not swallow the events that come with it',()=>{
  const src=readFileSync(new URL('../arena.js',import.meta.url),'utf8'),loop=src.slice(src.indexOf('function events('),src.indexOf('function showResult'));
  assert.ok(loop.length>2000);assert.match(loop,/comboHit\(e\);if\(world\.cinema\?\.level===3&&FILMS\[world\.cinema\.kind\]\)continue;/);
});

test('bystanders close to the action are off the set for the whole film, those who were hit stay',()=>{
  for(const kind of CINE_KINDS){const w=scene(kind,'port',0,3,1,0,['cook','brawler']);w.cinema.targets=[1,2];
    Object.assign(w.fighters[2],{x:1.5,z:3.5,y:0});Object.assign(w.fighters[3],{x:-1.5,z:1,y:0});
    const g=cinePlan(w,WIDE);while(cineWarm(g));
    for(let u=0;u<1;u+=.05)assert.ok(cineView(g,u).hide.has('fighter3'),kind+' '+u.toFixed(2));}
});

