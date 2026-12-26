// Headless tournaments for tuning the CPU levels. No browser, no files written.
//   node tools/cpu-lab.mjs [rounds per pairing, default 2] [seed]
// 1. Each level against each other level, both seats, all pairs of fighters, all stages.
// 2. Scripted players with one habit each against every level: a level is doing its job when a single habit stops working.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import os from 'node:os';
import {STEP,CPU_LEVELS,createWorld,step,battleInput,grab,heavy} from '../arena-core.js';
import {CHARACTER_IDS,STAGE_IDS} from '../arena-roster.js';

// A player with a habit. Reacts about as fast as a person presses buttons, never defends.
const HABITS={
  '狂按 J':(w,p,q,d,due)=>{if(d<2.3&&due(.17))battleInput(w,p,'KeyJ');},
  '只用高抛':(w,p,q,d,due)=>{if(p.grabbedTarget!==null){if(due(.12))heavy(w,p);}else if(!p.throwing&&d<2.2&&due(.1))grab(w,p);},   // mashes the grab: must not catch the same man out of the air
  '只用抓取':(w,p,q,d,due)=>{if(p.grabbedTarget!==null){if(due(.35))grab(w,p);}else if(d<1.9&&due(.3))grab(w,p);},
  '只用重击':(w,p,q,d,due)=>{if(d<2.8&&due(.25))heavy(w,p);},
  '混合打法':(w,p,q,d,due)=>{
    if(p.grabbedTarget!==null){if(due(.35))grab(w,p);return;}
    if(d>2.5||!due(.2))return;
    if(q.blocking)w.lab()<.5?grab(w,p):heavy(w,p);
    else if(w.lab()<.8)battleInput(w,p,'KeyJ');else heavy(w,p);
  }
};
function seeded(seed){let s=seed>>>0;return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);}
function play({chars,stage,levels,habit,seed}){
  Math.random=seeded(seed);for(let i=0;i<8;i++)Math.random();
  const w=createWorld({chars,stage,roundTime:99});w.autoplay=!habit;w.lab=seeded(seed^0x5bd1);
  w.fighters.forEach((p,i)=>p.cpuLevel=levels[i]);
  const [p,q]=w.fighters,count={parry:0,guard:0,grabEscape:0,recovery:0,hit:0,ringOut:0,dodge:0};let t=0,next=0,rolled=0;
  while(!w.ended&&t<110){
    let input={};
    if(habit){
      const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz)||1;
      if(!w.cinema&&!w.clash)HABITS[habit](w,p,q,d,s=>{if(t<next)return false;next=t+s*(.8+w.lab()*.5);return true;});
      input=d>1.4?{x:dx/d,z:dz/d}:{};
    }
    step(w,input);t+=STEP;
    if(q.dodgeTime>rolled&&!q.recoveryTime)count.dodge++;rolled=q.dodgeTime;
    for(const e of w.events)if(e.id===1&&e.type in count)count[e.type]++;
    w.events.length=0;
  }
  return {winner:w.winner,t,count};
}
if(!isMainThread){
  parentPort.postMessage(workerData.map(job=>({key:job.key,seat:job.seat,...play(job)})));
}else{
  const rounds=Number(process.argv[2])||2,seed0=Number(process.argv[3])||7;
  const jobs=[];let n=0;
  const pairs=CHARACTER_IDS.flatMap(a=>CHARACTER_IDS.filter(b=>b!==a).map(b=>[a,b]));
  for(const [hi,lo] of [[1,0],[2,1],[2,0]])for(const chars of pairs)for(const stage of STAGE_IDS)for(let k=0;k<rounds;k++){
    const seat=(n++)%2;jobs.push({key:`${CPU_LEVELS[hi].name} 对 ${CPU_LEVELS[lo].name}`,seat,chars,stage,levels:seat?[lo,hi]:[hi,lo],seed:seed0+n*7919});
  }
  for(const habit of Object.keys(HABITS))for(let l=0;l<3;l++)for(const chars of pairs)for(const stage of STAGE_IDS)for(let k=0;k<rounds;k++)
    jobs.push({key:`${habit}|${l}`,seat:0,habit,chars,stage,levels:[1,l],seed:seed0+(++n)*7919});
  const threads=Math.max(1,Math.min(6,os.availableParallelism()-3)),started=Date.now();
  const out=(await Promise.all(Array.from({length:threads},(_,i)=>new Promise((ok,bad)=>new Worker(new URL(import.meta.url),{workerData:jobs.filter((_,j)=>j%threads===i)}).on('message',ok).on('error',bad))))).flat();
  const by=Object.groupBy(out,r=>r.key),rate=rs=>rs.reduce((s,r)=>s+(r.winner===null?.5:+(r.winner===r.seat)),0)/rs.length,pct=x=>(x*100).toFixed(0).padStart(3)+'%';
  console.log('档位互打（前者胜率）');
  for(const key of Object.keys(by).filter(k=>!k.includes('|')))console.log('  '+key,pct(rate(by[key])),`${by[key].length} 场`);
  console.log('固定打法的玩家胜率，以及电脑每分钟的防守次数');
  for(const habit of Object.keys(HABITS)){
    console.log('  '+habit);
    for(let l=0;l<3;l++){
      const rs=by[`${habit}|${l}`],min=rs.reduce((s,r)=>s+r.t,0)/60,per=k=>(rs.reduce((s,r)=>s+r.count[k],0)/min).toFixed(1);
      console.log(`    ${CPU_LEVELS[l].name} 玩家胜 ${pct(rate(rs))}  均时 ${(min*60/rs.length).toFixed(0)}s  格挡 ${per('guard')} 精防 ${per('parry')} 闪避 ${per('dodge')} 挣脱 ${per('grabEscape')} 受身 ${per('recovery')} 挨打 ${per('hit')}`);
    }
  }
  console.log(`${out.length} 场，${((Date.now()-started)/1000).toFixed(0)} 秒，${threads} 线程`);
}
