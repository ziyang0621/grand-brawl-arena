// Local arcade progression. Only cleared legs are banked, never an unfinished attempt.
import {CHARACTERS,CHARACTER_IDS} from './arena-roster.js';
export const ROUTE=[
  {name:'新星试炼',stage:'port',reward:10,rule:'港口单挑 · 击败见习对手'},
  {name:'道具乱战',stage:'desert',reward:15,rule:'补给加速 · 黏着炸弹和支援哨更常见'},
  {name:'砸桶抢宝',stage:'port',reward:5,rule:'30 秒 · 木桶 100 万，金箱 300 万，靠近按 J 或点「攻」'},
  {name:'海上围攻',stage:'snow',reward:25,rule:'2v2 · 靠近队友，各有两格气时可合体'},
  {name:'头号通缉',stage:'port',reward:50,rule:'首领战 · 对手 120 血，三局两胜'}
];
// The first leg is always gentle, and the captain fights one level above the chosen one.
export const legLevel=(leg,level)=>leg===0?0:leg===4?Math.min(2,level+1):level;
export const money=n=>n.toLocaleString('en-US')+' G';
export const timeText=seconds=>[Math.floor(seconds/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,'0')).join(':');
export function voyage(hero){
  return {hero,leg:0,bounty:CHARACTERS[hero].bounty,elapsed:0,combo:0,broken:0};
}
export function tourOptions(run){
  const {hero,leg}=run,stage=ROUTE[leg].stage;
  const pool=['guardian','gunner','cook','stormcaller','brawler','swordsman'].filter(c=>c!==hero);
  const chars=[[hero,pool[0]],[hero,pool[1]],[hero],[hero,pool[2],pool[0],pool[3]],[hero,pool[4]]][leg];
  return {chars,stage,teams:leg===3?[0,1,0,1]:undefined,bestOf:leg===4?3:1,
    intro:leg===2?1.8:3.6,roundTime:leg===2?30:leg===3?120:99};
}
export const treasureSpots=[[-9,1],[-5,-2],[-2,3],[2,5],[6,2],[9,-2],[9,6],[-8,6],[0,-2],[5,-2],[0,7],[-5,5]];
export function prepareLeg(w,run){
  w.tourLeg=run.leg;
  w.record={combo:0,chain:0,last:-1000,seconds:0,broken:0,treasure:0};
  if(run.leg===1)w.nextSupplyTick=480;
  if(run.leg===2){
    w.bonus=true;
    w.zones=[];w.pieces=[];
    Object.assign(w.fighters[0],{x:0,z:3,energy:3});
    w.crates=treasureSpots.slice(0,8).map(([x,z],id)=>({
      id,x,z,y:.48,hp:1,kind:id%4===1?'chest':'barrel',falling:false,heldBy:null,respawnTick:0
    }));
  }
  if(run.leg===3){
    for(const i of [0,2])w.fighters[i].energy=2;
  }
  if(run.leg===4)boostCaptain(w);
}
export function boostCaptain(w){
  const boss=w.fighters[1];
  boss.hp=boss.maxHp=120;boss.energy=Math.max(2,boss.energy);
}
export function trackHit(w,e){
  const r=w.record;
  if(!r||e.guarded)return;
  if(e.id===0)r.chain=0;
  else if(e.attacker===0){
    r.chain=w.tick-r.last<130?r.chain+1:1;
    r.last=w.tick;r.combo=Math.max(r.combo,r.chain);
  }
}
export function settleLeg(run,w){
  if(!w.ended||w.tourLeg!==run.leg||w.record.settled)return null;
  const r=w.record;
  r.settled=true;
  const won=w.teamMode?w.winnerTeam===w.fighters[0].team:w.winner===0;
  const gain=won?ROUTE[run.leg].reward*1e6+r.treasure:0;
  run.elapsed+=r.seconds;
  run.combo=Math.max(run.combo,r.combo);
  if(won){run.bounty+=gain;run.broken+=r.broken;run.leg++;}
  return {won,gain,complete:run.leg===ROUTE.length};
}
// A failed storage write must never prevent a local game or a poster download.
export function loadRun(hero){
  try{
    const r=JSON.parse(localStorage.getItem('gb-voyage-'+hero));
    if(r?.hero===hero&&CHARACTER_IDS.includes(hero)&&Number.isInteger(r.leg)&&r.leg>0&&r.leg<ROUTE.length&&
      [r.bounty,r.elapsed,r.combo,r.broken].every(n=>Number.isFinite(n)&&n>=0))return r;
  }catch{}
  return null;
}
export function saveRun(run){
  try{
    const key='gb-voyage-'+run.hero;
    if(run.leg===ROUTE.length){
      localStorage.setItem('gb-legend-'+run.hero,'1');
      localStorage.removeItem(key);
    }else if(run.leg>0)localStorage.setItem(key,JSON.stringify(run));
    return true;
  }catch{return false;}
}
export function hasBadge(hero){
  try{return localStorage.getItem('gb-legend-'+hero)==='1';}catch{return false;}
}
