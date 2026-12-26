import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorld,step,skill,STEP} from '../arena-core.js';
import {createRecorder,createReader,createTrade,createTimers,blend,thin,cardOf,fileName,muxMp4,refill,TAPE} from '../arena-tape.js';
import {level} from '../arena-audio.js';

const idle={x:0,z:0,guard:false},FPS=60;
function fight(over={}){
  const w=createWorld({chars:['swordsman','guardian'],stage:'port'}),[p,q]=w.fighters;
  w.training=true;w.intro=0;w.autoplay=false;w.nextCannonTick=w.nextWaveTick=w.nextMonsterTick=w.nextSupplyTick=1e9;w.crates=[];w.pieces=[];
  Object.assign(p,{x:-1.2,y:0,z:4,fx:1,fz:0,aimAssist:false,energy:0});Object.assign(q,{x:1.2,y:0,z:4,fx:-1,fz:0,hp:100,...over});
  return w;
}
// What arena.js does once per frame: simulate, hand out the events, let the tape look.
function roll(tape,w,seconds,each=()=>{}){
  for(let i=0;i<Math.round(seconds*FPS);i++){step(w,idle);step(w,idle);const e=w.events.splice(0);tape.note(e);tape.frame(w,1/FPS);each(w,e);}
}
function ultimate(tape,w,after=8){w.fighters[0].energy=3;roll(tape,w,.7);assert.equal(skill(w,w.fighters[0],3)!==false,true);roll(tape,w,after);}

test('a film that connects becomes a tape: half a second before the charge to 1.6 s after the last frame of the film',()=>{
  const got=[],tape=createRecorder({onTake:t=>got.push(t)}),w=fight();ultimate(tape,w);
  assert.equal(got.length,1);const t=got[0];
  assert.equal(t.hero,'swordsman');assert.equal(t.foe,'guardian');assert.equal(t.stage,'port');assert.deepEqual(t.cast,[0,1]);
  assert.ok(t.film>TAPE.lead,'the wind-up is on it');assert.ok(Math.abs(t.seconds-t.out-TAPE.tail)<.05,'the tail '+(t.seconds-t.out));
  assert.equal(t.frames[0].at,0);assert.ok(t.frames[0].s,'starts with a full world');
  assert.ok(t.frames.every((f,i)=>!i||f.at>t.frames[i-1].at));
  assert.equal(tape.rolling,false);
});
test('while the film holds the world still only its clock is stored, and the whole tape stays small',()=>{
  const tape=createRecorder(),w=fight();ultimate(tape,w);const t=tape.takes[0],film=t.frames.filter(f=>f.at>t.film+.05&&f.at<t.out-.05);
  assert.ok(film.length>150,'one entry per frame: '+film.length);
  assert.ok(film.every(f=>!f.s&&f.c),'no second copy of a world that does not move');
  assert.ok(film.reduce((n,f)=>n+f.c.length,0)/film.length<600);
  assert.ok(t.bytes<2.5e6,'bytes '+t.bytes);
});
test('nothing is remembered while nobody has three bars, and only half a second while somebody has',()=>{
  const tape=createRecorder(),w=fight();let copies=0;const real=JSON.stringify;JSON.stringify=(...a)=>{copies++;return real(...a);};
  try{roll(tape,w,2);}finally{JSON.stringify=real;}
  assert.equal(copies,0,'not a single copy of the world');assert.equal(tape.size,0);
  w.fighters[0].energy=3;roll(tape,w,5);assert.ok(tape.size>=25&&tape.size<=40,'ring '+tape.size);assert.equal(tape.takes.length,0);
  w.fighters[0].energy=0;roll(tape,w,.1);assert.equal(tape.size,0,'and forgotten again');
});
test('an ultimate that misses leaves nothing behind',()=>{
  const tape=createRecorder(),w=fight({x:9,z:-6});ultimate(tape,w,4);
  assert.equal(w.cinema??null,null);assert.equal(tape.takes.length,0);assert.equal(tape.rolling,false);assert.ok(tape.size<=40);
});
test('three tapes are kept; a restart keeps a shown film but drops half of one',()=>{
  const tape=createRecorder(),w=fight();
  for(let i=0;i<4;i++){Object.assign(w.fighters[0],{x:-1.2,z:4,skillCD:0,fx:1,fz:0});Object.assign(w.fighters[1],{x:1.2,y:0,z:4,hp:100,knocked:0,invulnerable:0});w.pieces=[];w.zones=w.zones.filter(z=>!z.dyn);ultimate(tape,w,11);}   // without the hole the last one left
  assert.equal(tape.takes.length,3);assert.deepEqual(tape.takes.map(t=>t.id),[2,3,4],'the oldest goes');
  const u=createRecorder(),v=fight();v.fighters[0].energy=3;roll(u,v,.7);skill(v,v.fighters[0],3);
  let film=false;for(let i=0;i<900&&!(film&&!v.cinema);i++){roll(u,v,1/FPS);film||=Boolean(v.cinema);if(film&&v.cinema?.t>1&&!u.half){u.half=true;}}
  roll(u,v,.4);u.cut();assert.equal(u.takes.length,1,'the film had been shown to its end');
  const x=createRecorder(),y=fight();y.fighters[0].energy=3;roll(x,y,.7);skill(y,y.fighters[0],3);for(let i=0;i<900&&!(y.cinema?.t>1);i++)roll(x,y,1/FPS);x.cut();assert.equal(x.takes.length,0);assert.equal(x.size,0);
});
test('a guest whose host was away in mid-film for three seconds has no still picture in his tape',()=>{
  const tape=createRecorder(),w=fight();w.fighters[0].energy=3;let g=JSON.parse(JSON.stringify(w)),n=0,away=0;
  const run=s=>{for(let i=0;i<s*FPS;i++){if(w.cinema?.t>1.5&&away<3*FPS)away++;else{step(w,idle);step(w,idle);if(++n%3===0){g=JSON.parse(JSON.stringify(w));w.events.length=0;}}tape.note(g.events.splice(0));tape.frame(g,1/FPS,true);}};
  run(.7);skill(w,w.fighters[0],3);run(12);assert.equal(away,3*FPS);const t=tape.takes[0];
  assert.ok(Math.max(...t.frames.slice(1).map((f,i)=>f.at-t.frames[i].at))<.3);assert.ok(t.out-t.film<5.4,'film '+(t.out-t.film));
});
test('the tape is read back as it happened: same places, same film clock, every event once',()=>{
  const tape=createRecorder(),w=fight(),seen=[];w.fighters[0].energy=3;
  roll(tape,w,.7);skill(w,w.fighters[0],3);let at=0;roll(tape,w,8,(v,e)=>{seen.push({x:v.fighters[1].x,y:v.fighters[1].y,c:v.cinema?.t??null,n:e.length,types:e.map(o=>o.type)});});
  const t=tape.takes[0],r=createReader(t),names=[];let films=0;
  for(;at<=t.seconds+1e-6;at+=1/FPS){const v=r.at(at);names.push(...v.events.map(e=>e.type));if(v.cinema)films++;}
  const live=seen.flatMap(s=>s.types).slice(0,names.length+40);
  for(const type of ['skillCharge','cinemaStart','cinemaEnd'])assert.equal(names.filter(n=>n===type).length,1,type);
  assert.ok(names.filter(n=>n==='hit').length<=live.filter(n=>n==='hit').length);
  assert.ok(Math.abs(films/FPS-(t.out-t.film))<.06);
  const mid=(t.film+t.out)/2;r.rewind();const a=r.at(mid);assert.ok(Math.abs(a.cinema.t-(mid-t.film))<.06,'film clock '+a.cinema.t);
  const last=r.at(t.seconds+9);assert.ok(Math.abs(last.fighters[1].x-JSON.parse(t.frames.findLast(f=>f.s).s).fighters[1].x)<1e-9,'stays on the last frame');
});
test('a guest is recorded from snapshots, and playback fills the gaps',()=>{
  const tape=createRecorder(),w=fight();w.fighters[0].energy=3;let g=JSON.parse(JSON.stringify(w)),n=0;
  const run=s=>{for(let i=0;i<s*FPS;i++){step(w,idle);step(w,idle);if(++n%3===0){g=JSON.parse(JSON.stringify(w));w.events.length=0;}const e=g.events.splice(0);tape.note(e);tape.frame(g,1/FPS,true);}};
  run(.7);skill(w,w.fighters[0],3);run(8);assert.equal(tape.takes.length,1);
  const t=tape.takes[0],r=createReader(t);assert.ok(t.frames.length<t.seconds*FPS*.5,'one entry per snapshot');
  let prev=null,stuck=0;for(let at=t.film+.5;at<t.out-.2;at+=1/FPS){const c=r.at(at).cinema.t;if(prev!==null&&c<=prev)stuck++;prev=c;}assert.equal(stuck,0,'the film clock runs on between snapshots');
});
test('between two entries things glide and clocks run, but a respawn, a new target or a new timer is not smeared',()=>{
  const a={x:0,vx:3,attackTime:.1,hp:100,char:'cook',cd:0,list:[{id:4,x:1},{id:5,x:2}]},b={x:.6,vx:3,attackTime:.05,hp:80,char:'cook',cd:2,list:[{id:5,x:2.4}]};
  const m=blend(structuredClone(a),b,.5,.05);
  assert.equal(m.x,.3);assert.ok(Math.abs(m.attackTime-.075)<1e-9);assert.equal(m.hp,100);assert.equal(m.cd,0);assert.equal(m.list[0].x,1);assert.equal(m.list[1].x,2.2);
  assert.equal(blend({x:0},{x:14},.5,.05).x,0,'a teleport stays a cut');
});
test('a tape that is too heavy loses frames, never events or its film',()=>{
  const big='x'.repeat(2000),frames=Array.from({length:200},(_,i)=>i>80&&i<120?{at:i/60,s:null,c:'{}',e:null}:{at:i/60,s:JSON.stringify({i,big}),c:null,e:JSON.stringify([{type:'n'+i}])}),events=JSON.stringify(frames.flatMap(f=>f.e?JSON.parse(f.e):[]));
  const out=thin(frames,150000);assert.ok(out.length<150);assert.equal(out.filter(f=>f.c).length,39);assert.equal(JSON.stringify(out.flatMap(f=>f.e?JSON.parse(f.e):[])),events);
});
test('the splash card is found in both flows',()=>{
  assert.deepEqual(cardOf({card:{char:'cook',foe:'gunner',t:.4,T:.8}},0),{char:'cook',foe:'gunner',p:.5});
  const old={fighters:[{id:0,char:'cook'},{id:1,char:'gunner'}],cinema:{level:3,kind:'flameKick',char:'cook',t:.375,targets:[1]}};
  assert.deepEqual(cardOf(old,.75),{char:'cook',foe:'gunner',p:.5});assert.equal(cardOf(old,0),null);old.cinema.t=.8;assert.equal(cardOf(old,.75),null);
  assert.equal(fileName('红帆'),'大乱斗-红帆-奥义.mp4');
});

// ---- Borrowing the renderer ----
test('trading twice puts every variable and list back, also after an error in between',()=>{
  let score=1,name='live';const list=[1,2],map=new Map([['a',1]]),set=new Set([7]),keep={list,map,set};
  const trade=createTrade({read:()=>({score,name}),write(s){({score,name}=s);},boxes:[list,map,set]});
  const tape={vars:{score:50,name:'tape'},boxes:[[9],[],[]]};
  const visit=fn=>{trade(tape);try{fn();}finally{trade(tape);}};
  visit(()=>{assert.equal(name,'tape');assert.deepEqual(list,[9]);assert.equal(map.size,0);score++;list.push(10);map.set('b',2);set.add(8);});
  assert.equal(score,1);assert.equal(name,'live');assert.deepEqual(list,[1,2]);assert.deepEqual([...map],[['a',1]]);assert.deepEqual([...set],[7]);
  assert.throws(()=>visit(()=>{assert.equal(score,51);assert.deepEqual(list,[9,10]);score=0;list.length=0;throw Error('x');}));
  assert.equal(score,1);assert.deepEqual(list,[1,2]);assert.equal(keep.list,list,'the same objects');
  assert.deepEqual(refill([1,2,3],[4]),[1,2,3]);
});
test('every variable arena.js keeps for the picture is traded, or known to be shared',()=>{
  // A new `let` or list in arena.js that remembers something between frames would leak from a recording into the match (and back).
  const src=readFileSync(new URL('../arena.js',import.meta.url),'utf8'),body=src.slice(src.indexOf('const trade=createTrade('),src.indexOf('const studio=createStudio('));
  const names=[];
  for(const line of src.split('\n')){
    let m=/^(async )?function/.test(line)?null:line.match(/^(?:[^ ].*;)?let (.*)$/);
    if(m){let depth=0,word='',fresh=true;for(const c of m[1]){if('([{'.includes(c))depth++;if(')]}'.includes(c))depth--;if(c===';'&&depth===0)break;if(c===','&&depth===0){names.push(word);word='';fresh=true;continue;}if(depth===0&&fresh){if(/[\w$]/.test(c))word+=c;else fresh=false;}}names.push(word);}
    m=line.match(/^const (\w+)=(?:\[\](?:[,;]|$)|new Map\(\)|new Set\(\)|\[0,1,2,3\]\.map)/);if(m){names.push(m[1]);for(const x of line.matchAll(/,(\w+)=(?:\[\]|new Map\(\)|new Set\(\))/g))names.push(x[1]);}
  }
  const shared={rolling:'the switch itself',renderer:'one canvas',guestChar:'online',guestPartner:'online',netPeer:'online',netConn:'online',netRoom:'online',netSendAcc:'online',netBroadcastAcc:'online',netEvents:'filled by a host only',peerLibPromise:'online',connectionTimer:'online',
    linkKey:'online',seat:'online',seatTries:'online',seatTimer:'online',dialledAt:'online',revivedAt:'online',hostHold:'online',receivedState:'online',guestFilming:'online',holdKey:'online',padState:'input',padSuspended:'input',keys:'input, released when the panel opens',touchControls:'HUD',
    takeWaits:'the button of the live match',brawlMode:'menu',itemPractice:'menu',previousMode:'menu',legResult:'menu',hudCache:'the HUD is not updated',brawlCards:'the HUD is not updated',laneTextures:'cache',chargeModels:'set from the world every frame',stickyHeads:'set from the world every frame',last:'clock of the live loop',acc:'clock of the live loop',bubbleEls:'not updated'};
  const loose=[...new Set(names)].filter(n=>n&&!(n in shared)&&!new RegExp('\\b'+n+'\\b').test(body));
  assert.deepEqual(loose,[],'add these to `trade` (and `blank`) in arena.js, or to the shared list here');
  assert.ok(names.includes('cineExit')&&names.includes('landMarks')&&names.includes('focusShot'),'the scan finds them');
});
test('timers of a recorded scene follow its own clock',()=>{
  const t=createTimers(),log=[];t.later(()=>log.push('b'),200);t.later(()=>log.push('a'),100);const c=t.later(()=>log.push('never'),150);t.cancel(c);
  t.run(.05);assert.deepEqual(log,[]);t.run(1);assert.deepEqual(log,['a','b']);t.later(()=>log.push('c'),50);t.run(1.04);assert.equal(log.length,2);t.run(1.06);assert.equal(log[2],'c');
});

// ---- The file ----
function boxes(b,from=0,to=b.length){
  const v=new DataView(b.buffer,b.byteOffset),out=[];
  for(let at=from;at<to;){const size=v.getUint32(at),type=String.fromCharCode(...b.subarray(at+4,at+8));assert.ok(size>=8&&at+size<=to,type+' stays inside its parent');const o={type,at,size,body:at+8,end:at+size};
    if(['moov','trak','mdia','minf','stbl','edts','dinf'].includes(type))o.kids=boxes(b,at+8,at+size);out.push(o);at+=size;}
  return out;
}
const find=(list,path)=>path.split('/').reduce((o,t)=>(o.kids||o).find(k=>k.type===t),{kids:list});
const picture=(n,size=k=>50+k*3)=>Array.from({length:n},(_,i)=>({data:new Uint8Array(size(i)).fill(i&255),pts:i,key:i%30===0}));
const file=async o=>new Uint8Array(await new Blob(muxMp4(o).parts).arrayBuffer());
const avcC=Uint8Array.from([1,100,0,42,255,225,0,1,103,1,0,1,104]);
test('an MP4 with its index first, whose tables lead to exactly the samples that went in',async()=>{
  const v=picture(90),a=Array.from({length:145},(_,i)=>new Uint8Array(20+i%7).fill(200)),spec={width:1080,height:1920,fps:60,video:{avcC,samples:v,color:{primaries:'bt709',transfer:'bt709',matrix:'bt709',fullRange:false}},audio:{asc:Uint8Array.from([0x11,0x90]),rate:48000,channels:2,priming:2112,samples:a}};
  const b=await file(spec),d=new DataView(b.buffer),top=boxes(b);
  assert.equal(b.length,muxMp4(spec).size);assert.deepEqual(top.map(o=>o.type),['ftyp','moov','mdat'],'plays while it loads');
  const traks=top[1].kids.filter(o=>o.type==='trak');assert.equal(traks.length,2);
  for(const [t,samples,delta] of [[traks[0],v.map(s=>s.data),1000],[traks[1],a,1024]]){
    const st=find([t],'trak/mdia/minf/stbl'),at=n=>st.kids.find(o=>o.type===n).body+4,n=d.getUint32(at('stsz')+4);
    assert.equal(n,samples.length);assert.equal(d.getUint32(at('stts')),1);assert.equal(d.getUint32(at('stts')+4),n);assert.equal(d.getUint32(at('stts')+8),delta);
    const rows=d.getUint32(at('stsc')),per=Array.from({length:rows},(_,i)=>[d.getUint32(at('stsc')+4+i*12),d.getUint32(at('stsc')+8+i*12)]),chunks=d.getUint32(at('stco'));let k=0;
    for(let c=1;c<=chunks;c++){
      let p=d.getUint32(at('stco')+c*4);assert.ok(p>=top[2].body);
      for(let i=per.findLast(r=>r[0]<=c)[1];i--;k++){const size=d.getUint32(at('stsz')+8+k*4);assert.deepEqual(b.subarray(p,p+size),samples[k],'sample '+k);p+=size;}
    }
    assert.equal(k,n,'every sample is reached');
  }
  const stss=find([traks[0]],'trak/mdia/minf/stbl/stss').body+4;assert.deepEqual([d.getUint32(stss),d.getUint32(stss+4),d.getUint32(stss+8),d.getUint32(stss+12)],[3,1,31,61]);
  const elst=find([traks[1]],'trak/edts/elst').body+8;assert.equal(d.getUint32(elst+4),2112,'the encoder\'s own silence is skipped');
  assert.equal(d.getUint32(top[1].kids[0].body+12)/60,1000);assert.equal(d.getUint32(top[1].kids[0].body+16),90000,'1.5 s');
  assert.equal(d.getUint32(find([traks[0]],'trak/tkhd').body+76)/65536,1080);
});
test('no sound, one track; reordered frames get their display times; no dates and no names anywhere',async()=>{
  const v=picture(8);[1,0,3,2].forEach((p,i)=>{v[i+2].pts=p+2;});
  const b=await file({width:640,height:640,fps:30,video:{avcC,samples:v}}),d=new DataView(b.buffer),moov=boxes(b)[1],trak=moov.kids.filter(o=>o.type==='trak');
  assert.equal(trak.length,1);const st=find(trak,'trak/mdia/minf/stbl');assert.ok(st.kids.some(o=>o.type==='ctts'));
  assert.equal(d.getUint32(find(trak,'trak/edts/elst').body+12),1000,'one frame of delay, taken out again');
  for(const [path,skip] of [['mvhd',4],['trak/tkhd',4],['trak/mdia/mdhd',4]]){const o=path==='mvhd'?moov.kids[0]:find(trak,path);assert.equal(d.getUint32(o.body+skip),0);assert.equal(d.getUint32(o.body+skip+4),0);}
  assert.ok(!moov.kids.some(o=>['udta','meta'].includes(o.type)));
});
test('the sound of a video is loud but never cut off',()=>{
  const rate=48000,n=rate*3,l=new Float32Array(n),r=new Float32Array(n);
  for(let i=0;i<n;i++){l[i]=r[i]=.03*Math.sin(i*.05);}for(let i=rate;i<rate+4000;i++)l[i]=r[i]=2.4*Math.sin(i*.09);
  level([l,r],rate);let peak=0,quiet=0;for(let i=0;i<n;i++)peak=Math.max(peak,Math.abs(l[i]));for(let i=rate*2;i<rate*2+4800;i++)quiet=Math.max(quiet,Math.abs(l[i]));
  assert.ok(peak<=.971&&peak>.8,'peak '+peak);assert.ok(quiet>.01);let flat=0;for(let i=rate;i<rate+4000;i++)if(Math.abs(l[i])>=.9699)flat++;assert.ok(flat<60,'clipped samples '+flat);assert.ok(Math.abs(l[n-1])<.001,'fades out');
});

test('a video of another shape than the window is framed with its own lens, and the big word of the final blow gets the title\'s place',()=>{
  const src=readFileSync(new URL('../arena.js',import.meta.url),'utf8'),cam=src.slice(src.indexOf('function updateCamera'),src.indexOf('function animateFighter'));
  assert.match(cam,/\}else setFov\(baseFov\(\)\);/);assert.match(src,/baseFov=\(\)=>viewAspect\(\)<1\?48:34/);
  assert.match(readFileSync(new URL('../arena-studio.js',import.meta.url),'utf8'),/word<0\|\|word>=held/);
});
