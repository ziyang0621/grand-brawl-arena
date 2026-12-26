// Pure roster/stage data shared by the simulation, renderer and tests.
// Movesets follow the Grand Battle pattern: shared buttons, character-specific
// move attack (move + J), heavy variant and a three-level special.
// grab: release = seconds from the button to the release (forward, high), recover = how long the throw still holds him, stop = freeze on the release.
export const CHARACTERS={
  swordsman:{quote:'这把刀还没砍够呢！下一个是谁？',epithet:'赤潮斩浪',bounty:180000000,introLines:['拔刀吧！让你见识红帆的剑风！','别眨眼，一刀就分胜负！'],winLines:['哼，连热身都算不上！','这片港湾，我红帆说了算！'],name:'红帆',title:'海盗剑士',color:'#d4462f',accent:'#ffd24a',skin:'#f2c08f',hair:'#2a2a38',speed:7.6,moveAttack:'dash',skill:'whirlwind',skillName:'红帆旋风斩',ultName:'赤潮十字斩',
    blurb:'冲刺斩快，旋风斩可打空中',heavy:{name:'鹰眼斩',reach:2.6,damage:8,cd:.9,projectile:{style:'groundslash',speed:16,life:.52,damage:8,force:6,pierce:true,slow:.5,ground:true}},grab:{name:'擒抱',reach:1.85,damage:12,speed:1,throwDamage:4,release:[.42,.36],recover:.15,stop:[.03,.03]},terrain:{},jab:{name:'三连斩',dmg:[9,11,14],force:[4,6,9],cd:[.24,.24,.3],lunge:[0,2,4]},boost:{dash:1.1,air:1.1}},
  guardian:{quote:'港口的秩序，由我来守护。',epithet:'铁壁港督',bounty:145000000,introLines:['擅闯港湾者，一步也别想过去！','盾在人在，放马过来吧！'],winLines:['秩序恢复，收队！','你的攻势，还破不开这面盾！'],name:'蓝潮',title:'港口守卫',color:'#2f7fb4',accent:'#e8d38e',skin:'#e9b98a',hair:'#1e3346',speed:7.6,moveAttack:'shieldBash',skill:'shieldQuake',skillName:'蓝潮震盾',ultName:'怒潮回旋盾',
    blurb:'盾冲破防，震盾范围大可跳避',heavy:{name:'盾牌回旋',melee:false,reach:2.6,cd:.7,projectile:{style:'shield',speed:11,life:1.0,damage:17,force:4,pierce:true,boomerang:.21,guardBreak:true,pullBack:true}},grab:{name:'盾牌擒拿',reach:1.95,damage:11,speed:1.1,throwDamage:8,release:[.4,.38],recover:.15,stop:[.07,.06]},terrain:{sand:.38,pull:1.2,sandJump:.55,ice:1.15,iceAccel:5,iceFriction:.15},jab:{name:'剑盾连击',dmg:[9,12,21],force:[4,5,10],cd:[.3,.3,.4],lunge:[0,0,0],breakGuard:2},boost:{heavy:1.2,upper:1.2,slam:1.2,shieldBash:1.2}},
  brawler:{quote:'哈哈！拳头说话最痛快！',epithet:'碎礁重拳',bounty:165000000,introLines:['骨头痒了！来痛快干一架！','吃我一记碎礁铁拳！'],winLines:['痛快痛快！再来一拳？','哈哈！站都站不稳啦？'],name:'铁拳',title:'水手拳师',color:'#2e9b57',accent:'#ff8a3c',skin:'#d99a6c',hair:'#f0e6c8',speed:7.1,moveAttack:'rush',skill:'fistStorm',skillName:'铁拳暴风连打',ultName:'长臂冲天拳',
    blurb:'近身连打最痛，抓投更强',heavy:{name:'橡皮火箭拳',reach:3.3,cd:.8,arc:.8,damage:10,force:9,stretch:true,pull:true},grab:{name:'铁拳抱摔',reach:1.8,damage:16,speed:1,throwDamage:10,release:[.42,.42],recover:.15,stop:[.08,.03]},terrain:{sand:.55,pull:.85,sandJump:.7,spring:1.3},jab:{name:'疾风连拳',dmg:[6,6,10],force:[3,3,8],cd:[.17,.17,.27],lunge:[1,1,3]},boost:{light:1.15,rush:1.1,grab:1.25}},
  gunner:{quote:'瞄准完毕——百发百中！',epithet:'千里火线',bounty:118000000,introLines:['进入射程——别想逃出准星！','火药管够，看你能躲几发！'],winLines:['正中靶心，一发没浪费！','距离感可是狙击手的基本功！'],name:'火哨',title:'炮手狙击',color:'#e0a21c',accent:'#6b3fa0',skin:'#f0c49a',hair:'#8a3b1e',speed:8,moveAttack:'dash',skill:'barrage',skillName:'火哨流星弹幕',ultName:'流星百炮阵',
    blurb:'移动+J 冲刺攻击，弹幕瞄准对手',heavy:{name:'重型狙击',melee:false,reach:3,cd:.8,projectile:{style:'ball',speed:18,life:.6,damage:12,force:5,stun:.25}},grab:{name:'近身击发',reach:1.9,damage:9,speed:1.4,throwDamage:7,release:[.36,.42],recover:.15,stop:[.06,.06]},terrain:{ice:1.4,iceAccel:2.5,iceFriction:.5},jab:{name:'贴身连击',dmg:[7,7,12],force:[4,4,12],cd:[.3,.3,.4],lunge:[0,0,0]},boost:{}},
};
CHARACTERS.cook={quote:'饭要好好吃，架也要好好打。',epithet:'烈焰主厨',bounty:152000000,introLines:['开火热锅！先把你踢出厨房！','别弄脏我的西装，速战速决！'],winLines:['火候刚刚好，承让！','打完收工，该回去备菜了！'],name:'灶火',title:'踢技厨师',color:'#3a3f4c',accent:'#ffcf3a',skin:'#f3c9a0',hair:'#f2d46a',speed:7.7,moveAttack:'dash',skill:'flameKick',skillName:'灶火烈焰踢',ultName:'烈焰飞轮脚',
  blurb:'脚下功夫最快，烈焰踢会点燃对手',heavy:{name:'旋风腿',reach:2.7,arc:-1.01,damage:5,force:9,lunge:3,cd:1.1,multi:{n:4,gap:.1,duration:.62,drive:5.2,damage:[2,2,2,5],force:[1.6,1.6,1.8,9],hover:.45,turns:3},projectile:{style:'wind',speed:13,life:.42,damage:6,force:5,pierce:true}},grab:{name:'踢飞',reach:2.1,damage:11,speed:1.25,throwDamage:6,release:[.42,.36],recover:.15,stop:[.06,.06]},terrain:{sand:.58,pull:.8,sandJump:.75,iceAccel:4,iceFriction:.25},jab:{name:'连环踢',dmg:[5,6,8],force:[4,5,8],cd:[.26,.26,.34],lunge:[2,2,4]},boost:{dash:1.05,air:1.05}};
CHARACTERS.stormcaller={quote:'天气预报说，你今天会倒霉。',epithet:'呼风引雷',bounty:136000000,introLines:['起风了……小心头顶的雷云哦！','航线预警：前方有暴风雷击！'],winLines:['早就预告过你会挨劈啦！','风平浪静～下一场去哪呢？'],name:'云雀',title:'气象航海士',color:'#e0507a',accent:'#ffe27a',skin:'#f6cfa6',hair:'#ff8f2a',speed:7.9,moveAttack:'dash',skill:'thunder',skillName:'云雀落雷',ultName:'龙卷落天雷',
  shot:{speed:13,damage:4.5,life:.7,slow:.8,style:'bolt'},
  blurb:'移动+J 冲刺攻击，落雷范围大会麻痹',heavy:{name:'雷球',melee:false,reach:3,cd:.8,projectile:{style:'bolt',speed:12,life:.65,damage:9,force:4,slow:.7,shock:2.5}},grab:{name:'电击擒拿',reach:1.85,damage:8,speed:1,throwDamage:5,shock:2,release:[.4,.38],recover:.15,stop:[.05,.05]},terrain:{sandJump:.8,ice:1.45,iceAccel:2.5,iceFriction:.55,spring:1.5},jab:{name:'电击杖',dmg:[8,9,13],force:[3,4,6],cd:[.28,.28,.34],lunge:[0,0,0],slow:[0,0,.7],shock:[0,0,2.5]},boost:{}};
export function formatBounty(amount){return String(Math.max(0,Math.round(amount||0))).replace(/\B(?=(\d{3})+(?!\d))/g,',')+' G';}
export function fighterLine(charId,kind,index=0){
  const c=CHARACTERS[charId]||CHARACTERS.swordsman,list=kind==='win'?c.winLines:c.introLines;
  return list?.length?list[((index%list.length)+list.length)%list.length]:c.quote;
}
// The select cards also name each character's own U move.
for(const c of Object.values(CHARACTERS))if(c.heavy&&!c.blurb.includes('U '))c.blurb+=` · U ${c.heavy.name}`;
export const CHARACTER_IDS=Object.keys(CHARACTERS);
// Slot colours for the 1P–4P rings, name tags and brawl HUD cards.
export const SLOT_COLORS=['#ffd24a','#5fd8ff','#ff7ac8','#8dff7a'],SLOT_LABELS=['1P','2P','3P','4P'];
// Each stage has its own decks, terrain zones and hazard pair. Ladders sit on the
// front edge of every deck, so they are derived rather than listed.
export const STAGES={
  // Each stage is its own structure on a spacious 36x21.6 floor: a ship's deck with a raised stern, a stepped desert ziggurat, a lopsided snow hill.
  port:{look:'ship',edge:true,monster:'tentacle',name:'风车港',sub:'宽阔甲板 · 炮击 · 巨浪 · 火药桶',wave:'巨浪',cannon:'港口炮击',waveKind:'tide',cannonKind:'cannon',
    changes:[
      {at:38,warn:3,op:'hole',id:'hole-a',zone:{x:0,z:3.2,w:4.8,d:3},text:'甲板被炮弹击穿！掉进海里要扣血'},
      {at:70,warn:3,op:'grow',id:'hole-a',zone:{w:8.8,d:3.8},text:'破洞在扩大！'}],
    platforms:[
      {id:'quarterdeck',x:0,z:-7.6,w:28,d:3.4,top:1.5,style:'ship',ladders:[{side:'front',at:-9.5},{side:'front',at:9.5}]},
      {id:'crows-nest',x:0,z:-7.6,w:3.8,d:2.8,top:3.5,style:'nest',ladder:false},
      {id:'cargo-left',x:-14.2,z:1.8,w:3,d:2.8,top:1.2,style:'crates',ladder:'right'},
      {id:'cargo-right',x:14.2,z:1.8,w:3,d:2.8,top:1.2,style:'crates',ladder:'left'}],
    zones:[{kind:'spring',x:-9.5,z:7.2,r:.95},{kind:'spring',x:9.5,z:7.2,r:.95}],
    crates:[[-11.4,4.2],[11.4,4.2],[-5.2,4.8],[5.2,4.8],[0,-2.6]],
    kegs:[[5.8,8.2]],
    anchors:[[-5.8,8.2]],
    topLoot:[{deck:'crows-nest',kind:'chest'},{deck:'cargo-left',kind:'barrel'}],
    pieces:[{kind:'mast',x:-11.2,z:-2.2,r:.6,h:7,hp:70,fall:'topple',length:6.5}]},
  desert:{look:'stone',edge:true,monster:'sandworm',name:'沙之王都',sub:'阶梯金字塔 · 流沙 · 落石 · 沙暴 · 喷火口',wave:'沙暴',cannon:'落石',waveKind:'sandstorm',cannonKind:'rockfall',
    changes:[
      {at:28,warn:2.5,op:'growKind',kind:'quicksand',factor:1.35,text:'流沙在扩大！'},
      {at:50,warn:2.5,op:'add',id:'pit-c',zone:{kind:'quicksand',x:0,z:-.4,r:1.5},text:'中央塌陷出一个新流沙坑！'},
      {at:72,warn:2.5,op:'growKind',kind:'quicksand',factor:1.3,text:'流沙又在扩大！'}],
    platforms:[
      {id:'tier-1',x:0,z:-4.8,w:8.2,d:4.6,top:1.1,style:'stone',ladders:[{side:'front',at:-2.8},{side:'front',at:2.8}]},
      {id:'tier-2',x:0,z:-5.3,w:5.2,d:3.2,top:2.2,style:'stone',ladder:false},
      {id:'tier-3',x:0,z:-5.7,w:2.6,d:2.2,top:3.4,style:'stone',ladder:false},
      {id:'ruin-tall',x:-13.4,z:-4.2,w:3.4,d:3.4,top:2.6,style:'ruin',ladder:'right'},
      {id:'ruin-low',x:13,z:-.6,w:3.6,d:2.2,top:1.3,style:'ruin',ladder:'left'}],
    zones:[{kind:'quicksand',x:-10.6,z:6.2,r:2.2},{kind:'quicksand',x:10.2,z:6.6,r:2},{kind:'quicksand',x:0,z:3.6,r:1.4}],
    vents:[{x:-5.8,z:.6,r:1.25,offset:0},{x:5.8,z:.6,r:1.25,offset:3.25}],
    crates:[[-11.6,2.2],[11.6,2.6],[-4.8,6.8],[4.8,6.8],[0,7.6]],
    topLoot:[{deck:'tier-3',kind:'chest'},{deck:'ruin-low',kind:'barrel'}],
    pieces:[{kind:'pillar',x:-4.2,z:-.8,r:.8,h:5,hp:90,fall:'topple',length:5.5}]},
  snow:{look:'snow',edge:true,monster:'yeti',name:'冬樱雪岛',sub:'不对称雪山 · 冰湖 · 雪球 · 雪崩 · 温泉',wave:'雪崩',cannon:'滚地雪球',waveKind:'avalanche',cannonKind:'snowball',
    changes:[
      {at:34,warn:3,op:'hole',id:'crack-a',zone:{x:-2.2,z:5.4,w:2.6,d:2.2},text:'冰面裂开了！掉进冰窟窿要扣血'},
      {at:60,warn:3,op:'hole',id:'crack-b',zone:{x:4.2,z:5,w:2.6,d:2.4},text:'冰面又裂开一处！'},
      {at:82,warn:3,op:'grow',id:'crack-a',zone:{w:5.6,d:3.2},text:'裂口在扩大！'}],
    platforms:[
      {id:'snow-hill',x:-11.6,z:-4.8,w:7.4,d:5.2,top:2.8,style:'hill',ladder:'front',ladderAt:-1.5},
      {id:'igloo',x:9.8,z:-6,w:4.2,d:3.2,top:1.4,style:'igloo',ladder:'front'},
      {id:'ice-ledge',x:14.4,z:1.4,w:2.8,d:4.2,top:2.1,style:'ice',ladder:'left'},
      {id:'ice-step',x:2.6,z:-7.8,w:3.2,d:2.2,top:.9,style:'ice',ladder:false}],
    zones:[{kind:'ice',x:0,z:6,w:12,d:4.4},{kind:'ice',x:-10.8,z:6.4,w:4.6,d:3.6},{kind:'hotspring',x:0,z:-2.8,r:1.65}],
    crates:[[-11.2,1.2],[11.2,1.2],[-4.2,-.4],[4.2,-.4],[7.4,6.8]],
    topLoot:[{deck:'snow-hill',kind:'chest',dx:-1.5},{deck:'ice-ledge',kind:'barrel'}],
    pieces:[{kind:'ice',x:4.4,z:-1,r:.8,h:4,hp:60,fall:'burst',length:3.3}]},
  classic:{hidden:true,look:'classic',name:'风车港',sub:'弹跳网 · 炮击 · 巨浪',wave:'巨浪',cannon:'港口炮击',waveKind:'tide',cannonKind:'cannon',
    platforms:[{id:'deck-left',x:-6,z:0,w:4,d:3,top:1.6},{id:'deck-center',x:0,z:-2.2,w:4,d:3,top:2.2},{id:'deck-right',x:6,z:0,w:4,d:3,top:1.6}],
    zones:[{kind:'spring',x:-11,z:4.5,r:.95},{kind:'spring',x:11,z:4.5,r:.95}],
    crates:[[-6,3],[6,3],[0,-5]],
    pieces:[{kind:'mast',x:-9.2,z:-5.6,r:.6,h:7,hp:70,fall:'topple',length:6.5},{kind:'mast',x:9.2,z:-5.6,r:.6,h:7,hp:70,fall:'topple',length:6.5}]},
};
// Desert flame vents run on a fixed clock (a pure function of the tick), so every client agrees and nothing extra needs syncing:
// idle -> warn (glow + embers) -> erupt (flame column that burns and launches).
export const VENT_PERIOD=6.5,VENT_WARN=1.5,VENT_BURST=.9;
export function ventState(vent,tick,step=1/120){
  const clock=tick*step+(vent.offset||0),t=clock%VENT_PERIOD,cycle=Math.floor(clock/VENT_PERIOD);
  if(t<VENT_BURST)return {phase:'erupt',k:t/VENT_BURST,cycle};
  if(t>VENT_PERIOD-VENT_WARN)return {phase:'warn',k:(t-(VENT_PERIOD-VENT_WARN))/VENT_WARN,cycle};
  return {phase:'idle',k:0,cycle};
}
export function stageOf(id){return STAGES[id]||STAGES.port;}
// Each deck gets a ladder on its front by default; `ladder` picks another side or none, `ladders` lists several.
// dx/dz point from the ladder into the deck, so pushing that way climbs.
const LADDER_SIDES={front:{dx:0,dz:-1},back:{dx:0,dz:1},left:{dx:1,dz:0},right:{dx:-1,dz:0}};
export function ladderSpecs(d){return d.ladders||(d.ladder===false?[]:[{side:d.ladder||'front',at:d.ladderAt||0}]);}
export function laddersOf(stage){
  const out=[];
  for(const d of stage.platforms)for(const {side,at=0} of ladderSpecs(d)){
    const dir=LADDER_SIDES[side]||LADDER_SIDES.front;
    const x=side==='left'?d.x-d.w/2-.12:side==='right'?d.x+d.w/2+.12:d.x+at,z=side==='front'?d.z+d.d/2+.12:side==='back'?d.z-d.d/2-.12:d.z+at;
    out.push({x,z,top:d.top,dx:dir.dx,dz:dir.dz,side,deck:d.id});
  }
  return out;
}
export function zoneAt(stage,x,z){return stage.zones.find(o=>o.r?Math.hypot(x-o.x,z-o.z)<o.r:Math.abs(x-o.x)<=o.w/2&&Math.abs(z-o.z)<=o.d/2)||null;}
export const STAGE_IDS=Object.keys(STAGES).filter(id=>!STAGES[id].hidden);
export const DEFAULT_CHARS=['swordsman','guardian'];
export function characterOf(p){return CHARACTERS[p?.char]||CHARACTERS[DEFAULT_CHARS[p?.id===1?1:0]];}
// The level-3 special has a name of its own where it is a move of its own.
export const moveName=(char,level)=>{const c=CHARACTERS[char];return level===3&&c.ultName||c.skillName;};
