// Web Audio effects, menu and fallback loops. The original battle score is rendered by tools/render-tide.mjs.
// Render-only: nothing here touches the simulation.
const MIDI=n=>440*Math.pow(2,(n-69)/12);

// Music: 32 sixteenth-note steps per loop. Numbers are scale degrees (0 = root), null = rest, 'x' = tie.
const SONGS={
  port:{bpm:136,root:62,scale:[0,2,4,7,9,12,14,16],lead:'square',
    bass:[0,null,0,null,3,null,3,null,0,null,0,null,4,null,3,null,0,null,0,null,3,null,3,null,4,null,3,null,2,null,3,null],
    mel:[5,null,6,5,4,null,3,null,2,null,3,4,5,null,null,null,5,null,6,5,4,null,3,null,2,3,4,2,0,null,null,null],
    drums:'kshs'},
  desert:{bpm:108,root:64,scale:[0,1,4,5,7,8,11,12],lead:'sawtooth',
    bass:[0,null,null,0,null,null,0,null,0,null,null,0,null,null,4,null,0,null,null,0,null,null,0,null,3,null,null,2,null,null,1,null],
    mel:[4,null,3,4,null,2,null,1,0,null,1,null,2,null,null,null,4,null,3,4,null,5,null,4,3,null,2,1,0,null,null,null],
    drums:'dum'},
  // The select screen: a bright, unhurried theme
  menu:{bpm:104,root:60,scale:[0,2,4,5,7,9,11,12],lead:'triangle',
    bass:[0,null,null,null,4,null,null,null,5,null,null,null,3,null,null,null,0,null,null,null,4,null,null,null,5,null,4,null,3,null,2,null],
    mel:[4,null,null,5,7,null,5,null,4,null,2,null,null,null,null,null,5,null,null,4,5,null,7,null,9,null,7,null,5,null,null,null],
    drums:'soft'},
  snow:{bpm:92,root:67,scale:[0,2,4,5,7,9,11,12],lead:'sine',
    bass:[0,null,null,null,null,null,null,null,4,null,null,null,null,null,null,null,5,null,null,null,null,null,null,null,3,null,null,null,null,null,null,null],
    mel:[7,null,5,null,4,null,2,null,4,null,null,null,5,null,null,null,7,null,9,null,7,null,5,null,4,null,2,null,0,null,null,null],
    drums:'soft'}
};

// `context`: an OfflineAudioContext, to render the same sounds into a file (see renderSound); without it the page's own speakers.
export function createAudio({context=null}={}){
  let ctx=null,master=null,sfxBus=null,musicBus=null,noise=null,muted=false,song=null,songId=null,timer=null,nextTime=0,step=0,duck=0,sfxCount=0,tension=0;
  const BED=context? .36:.22,LOW=context? .17:.05;   // a video keeps its music under the film: many are watched on a phone's small speaker
  let sink=null,at=null,recent=[],held=false;   // sink: a recording listens in instead of the speakers; at: the moment being written into an offline render
  if(!context)try{muted=localStorage.getItem('gb-muted')==='1';}catch{}
  const T=()=>at??ctx.currentTime;
  function unlock(){
    if(!ctx){const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!context&&!AC)return false;
      ctx=context||new AC();master=ctx.createGain();master.gain.value=muted?0:.8;master.connect(ctx.destination);
      sfxBus=ctx.createGain();sfxBus.gain.value=.9;sfxBus.connect(master);
      musicBus=ctx.createGain();musicBus.gain.value=BED;musicBus.connect(master);
      noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
      if(songId){const id=songId;songId=null;music(id);}}
    if(!context&&!held)ctx.resume?.();return true;
  }
  const out=(bus,pan)=>{if(!pan||!ctx.createStereoPanner)return bus;const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));p.connect(bus);return p;};
  function osc(type,f0,f1,dur,vol,dest,t=T(),delay=0){
    const o=ctx.createOscillator(),g=ctx.createGain(),s=t+delay;o.type=type;o.frequency.setValueAtTime(f0,s);if(f1&&f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),s+dur);
    g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(vol,s+.004);g.gain.exponentialRampToValueAtTime(.0008,s+dur);o.connect(g);g.connect(dest);o.start(s);o.stop(s+dur+.02);
  }
  function hiss(type,f0,f1,dur,vol,dest,delay=0,q=1){
    const s=T()+delay,src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();src.buffer=noise;src.loop=true;
    f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,s);if(f1)f.frequency.exponentialRampToValueAtTime(Math.max(30,f1),s+dur);
    g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(vol,s+.003);g.gain.exponentialRampToValueAtTime(.0008,s+dur);src.connect(f);f.connect(g);g.connect(dest);src.start(s);src.stop(s+dur+.02);
  }
  // Two horns with a short scoop into each note. The upper voice opens
  // up on accented notes and the lower voice anchors the last chord.
  function fanfare(bus,notes,spacing){
    const start=T();
    notes.forEach(([top,bottom],i)=>{
      const t=start+i*spacing,len=i===notes.length-1?.65:spacing*.94;
      for(const [pitch,amp] of [[top,.123],[bottom,.095]]){
        const f=MIDI(pitch);
        osc('triangle',f*.98,f,len,amp,bus,t);
        osc('sawtooth',f*.994,f,len,.033,bus,t,.013);
        osc('sine',f*2,f*2,len*.57,.045,bus,t,.008);
      }
    });
  }
  const SFX={
    sail(d){fanfare(d,[[62,50],[69,54],[74,57]],.135);},
    clearLeg(d){fanfare(d,[[69,62],[71,62],[73,64],[74,66]],.15);},
    legend(d){fanfare(d,[[62,50],[66,54],[69,57],[74,62],[78,69],[76,64],[81,69],[86,78]],.155);},
    boss(d){fanfare(d,[[57,45],[58,46],[57,45],[50,38]],.21);},
    // level 0 light, 1 medium, 2 heavy; pitch rises a little along a combo so strings of hits sound like they build
    hit(d,o){const l=o.level??0,c=Math.min(6,o.combo||0),k=1+c*.04;
      hiss('highpass',2500,1200,.05+l*.02,.5,d);hiss('lowpass',1400,200,.09+l*.06,.6+l*.1,d);
      osc('sine',(150-l*28)*k,45,.14+l*.1,.7+l*.15,d);if(l>=1)osc('triangle',320*k,90,.07,.18,d);
      if(l>=2){osc('sine',70,28,.4,.8,d);hiss('lowpass',900,60,.35,.5,d,.02);}},
    block(d){osc('square',900,880,.07,.12,d);osc('square',2480,2400,.06,.07,d);hiss('highpass',4000,3000,.04,.25,d);osc('sine',180,90,.08,.4,d);},
    parry(d){osc('triangle',1400,1380,.25,.25,d);osc('square',2100,2050,.2,.1,d);hiss('highpass',5000,3000,.08,.3,d);osc('sine',900,600,.3,.15,d,T(),.03);},
    guardBreak(d){hiss('bandpass',2200,300,.25,.7,d,0,2);osc('sawtooth',260,60,.3,.3,d);osc('square',1500,200,.12,.15,d);},
    whoosh(d,o){const h=o.heavy?1.5:1;hiss('bandpass',500,2600*h,.14*h,.38,d,0,1.3);},
    // Per-character move sounds: Red Sail's slash wave, the guardian's spinning shield, the brawler's rubber arm, the gunner's heavy round,
    // the cook's whirlwind, the storm caller's thunder ball, and a swing sound for each character's J.
    slashWave(d){hiss('bandpass',900,5200,.22,.5,d,0,2.4);osc('sawtooth',500,1700,.2,.14,d);osc('triangle',1800,2600,.18,.08,d,T(),.03);},
    shieldThrow(d){hiss('bandpass',600,2400,.2,.3,d,0,3);for(let i=0;i<4;i++)osc('triangle',1500+i*60,1400+i*40,.1,.07,d,T(),i*.07);osc('sine',220,140,.2,.25,d);},
    shieldCatch(d){osc('square',900,700,.09,.2,d);osc('triangle',1400,900,.12,.15,d);hiss('highpass',4000,2500,.05,.3,d);osc('sine',150,80,.1,.5,d);},
    rubber(d){osc('sine',140,600,.18,.4,d);osc('triangle',300,1200,.12,.12,d,T(),.02);osc('sine',80,40,.22,.7,d,T(),.16);hiss('lowpass',1200,200,.15,.3,d,.15);},
    sniper(d){hiss('highpass',3500,900,.08,.7,d);hiss('lowpass',2400,120,.28,.8,d);osc('sine',180,35,.3,.7,d);osc('sawtooth',900,200,.12,.15,d);},
    zap(d){for(let i=0;i<5;i++)osc('sawtooth',1800-i*210+((i%2)*300),900,.06,.1,d,T(),i*.03);hiss('highpass',5000,2500,.15,.25,d);osc('sine',300,600,.14,.15,d);},
    whirl(d){hiss('bandpass',300,1800,.45,.5,d,0,1.1);hiss('bandpass',1800,500,.35,.4,d,.2,1.1);osc('sine',200,420,.5,.1,d);},
    jabSwing(d,o){
      const k=o.char;
      if(k==='brawler'){hiss('bandpass',700,1500,.08,.4,d,0,1.5);osc('sine',130,80,.07,.3,d);}
      else if(k==='cook'){hiss('bandpass',1200,2800,.1,.35,d,0,2);osc('triangle',700,400,.07,.1,d);}
      else if(k==='gunner'){hiss('bandpass',600,1200,.09,.3,d,0,1.4);osc('square',320,180,.06,.1,d);}
      else if(k==='guardian'){hiss('bandpass',350,1800,.15,.45,d,0,1.3);osc('triangle',240,150,.1,.2,d);}
      else if(k==='stormcaller'){hiss('bandpass',900,2400,.11,.3,d,0,2);osc('triangle',1500,2300,.1,.07,d);}
      else hiss('bandpass',500,2600,.14,.38,d,0,1.3);
    },
    jump(d){osc('square',260,540,.12,.1,d);osc('sine',180,320,.1,.12,d);},
    airJump(d){osc('triangle',520,980,.14,.12,d);hiss('highpass',3000,6000,.1,.12,d);},
    land(d,o){const v=Math.min(1,(o.power||.4));hiss('lowpass',700,90,.1+v*.1,.4*v+.15,d);osc('sine',90,40,.12,.5*v+.1,d);},
    launch(d){osc('triangle',300,1200,.2,.18,d);hiss('bandpass',900,4200,.2,.25,d,0,2);},
    spike(d){osc('sine',110,28,.5,.9,d);hiss('lowpass',1600,60,.5,.8,d);osc('sawtooth',400,60,.2,.2,d);},
    bounce(d){osc('sine',100,40,.15,.6,d);osc('triangle',330,520,.18,.15,d);},
    explosion(d,o){const s=o.big?1.3:1;hiss('lowpass',2200,50,.7*s,1,d);osc('sine',90,24,.7*s,1,d);hiss('highpass',3000,800,.12,.4,d);},
    cannon(d){hiss('lowpass',1800,70,.6,.9,d);osc('sine',130,30,.45,1,d);hiss('highpass',2500,1200,.06,.5,d);},
    crash(d){hiss('lowpass',1500,50,.9,1,d);osc('sine',70,24,.9,1,d);for(let i=0;i<5;i++)hiss('highpass',2000+i*400,900,.08,.3,d,.04+i*.07);},
    rock(d){hiss('lowpass',900,40,.7,1,d);osc('sine',60,22,.8,1,d);},
    splash(d){hiss('bandpass',1800,600,.35,.5,d,0,.8);hiss('highpass',4000,2000,.2,.25,d,.05);},
    wood(d){hiss('bandpass',1200,500,.1,.5,d,0,3);osc('triangle',220,120,.08,.3,d);for(let i=0;i<3;i++)hiss('highpass',2500,1500,.04,.25,d,.05+i*.05);},
    ice(d){osc('triangle',2200,1500,.2,.15,d);osc('triangle',3300,2400,.15,.1,d,T(),.03);hiss('highpass',6000,4000,.1,.3,d);},
    pickup(d){[0,4,7,12].forEach((n,i)=>osc('triangle',MIDI(76+n),null,.14,.18,d,T(),i*.05));},
    power(d){[0,4,7,12,16].forEach((n,i)=>osc('square',MIDI(64+n),null,.12,.1,d,T(),i*.045));osc('sine',MIDI(40),MIDI(52),.4,.3,d);},
    charge(d,o){const L=o.level||1;osc('sawtooth',160*L,700*L,.45,.12,d);osc('sine',90,360,.45,.3,d);hiss('bandpass',400,3000,.45,.15,d,0,3);},
    skill(d,o){const L=o.level||1;osc('sawtooth',500,90,.5+L*.1,.25,d);osc('sine',80,28,.6,.7+L*.1,d);hiss('lowpass',3000,100,.5+L*.1,.6,d);if(L>=3)[0,7,12].forEach((n,i)=>osc('square',MIDI(60+n),MIDI(60+n)*.5,.5,.1,d,T(),.05+i*.05));},
    shot(d,o){o.bolt?(osc('sawtooth',1600,300,.12,.18,d),hiss('highpass',4000,2000,.08,.2,d)):(hiss('lowpass',2400,200,.12,.7,d),osc('square',420,90,.1,.2,d));},
    warn(d,o){osc('square',(o.k??0)*200+700,null,.09,.08,d);},
    grab(d){osc('square',240,200,.08,.12,d);hiss('lowpass',800,300,.1,.3,d);},
    throw(d){hiss('bandpass',400,1800,.2,.35,d,0,1.2);osc('triangle',200,90,.2,.2,d);},
    fight(d){[0,7,12].forEach((n,i)=>osc('square',MIDI(65+n),null,.22,.16,d,T(),i*.09));hiss('highpass',3000,1000,.15,.2,d);},
    ko(d){osc('sine',110,26,1.1,1,d);hiss('lowpass',2000,50,1,1,d);osc('sawtooth',330,70,.9,.25,d);[0,-3,-7].forEach((n,i)=>osc('triangle',MIDI(67+n),MIDI(67+n)*.6,.9,.14,d,T(),.25+i*.18));},
    cheer(d){for(const [f,v] of [[700,.5],[1250,.4],[2400,.2]]){const s=T(),src=ctx.createBufferSource(),b=ctx.createBiquadFilter(),g=ctx.createGain();src.buffer=noise;src.loop=true;b.type='bandpass';b.frequency.value=f;b.Q.value=2.5;
      g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(v*.35,s+.18);g.gain.linearRampToValueAtTime(v*.25,s+.6);g.gain.exponentialRampToValueAtTime(.001,s+1.1);src.connect(b);b.connect(g);g.connect(d);src.start(s);src.stop(s+1.2);}
      [0,4].forEach(i=>osc('sawtooth',380+i*40,520,.5,.03,d,T(),i*.05));},
    flame(d){hiss('bandpass',300,1800,.6,.7,d,0,.7);hiss('lowpass',1500,100,.7,.6,d);osc('sawtooth',140,60,.4,.15,d);},
    whistle(d){osc('triangle',1720,2120,.14,.22,d);osc('square',1740,2140,.12,.06,d);osc('triangle',2080,2680,.28,.24,d,T(),.15);hiss('bandpass',3200,4800,.25,.12,d,.14,4);},
    stickyStick(d){osc('sine',240,720,.09,.35,d);osc('square',1320,1760,.08,.14,d,T(),.07);},
    stickyBeep(d,o){const f=980+(o.k||0)*880;osc('square',f,f*1.04,.055,.11,d);},
    chestOpen(d){[0,4,7,12,16,19].forEach((n,i)=>osc('triangle',MIDI(74+n),null,.18,.18,d,T(),i*.045));[12,19,24].forEach((n,i)=>osc('sine',MIDI(84+n),null,.12,.11,d,T(),.08+i*.06));},
    clash(d){for(const f of [523,784,1047,1568])osc('triangle',f,f,.34,.13,d);hiss('highpass',5200,2300,.15,.24,d);},
    awaken(d){[294,370,440,587].forEach((f,i)=>osc('triangle',f,f,.36,.21,d,T(),i*.052));},
    finish(d){[587,440,294,147].forEach((f,i)=>osc('triangle',f,f,.68,.22,d,T(),i*.078));},
    tick(d){osc('square',1000,1000,.03,.07,d);},
    ui(d){osc('triangle',660,880,.08,.12,d);}
  };
  function play(name,o={}){
    if(sink){sink('play',name,{...o});return;}
    if(!ctx||muted||!SFX[name])return;
    if(at!==null){recent=recent.filter(t=>at-t<.12);if(recent.length>14)return;recent.push(at);}   // the same limit as below, on the recording's clock
    else{if(sfxCount>14)return;sfxCount++;setTimeout(()=>sfxCount--,120);}
    const pan=o.x!=null?Math.max(-.8,Math.min(.8,o.x/16)):0,d=out(sfxBus,pan);
    SFX[name](d,o);
  }
  // ---- music ----
  // Isolate queued menu / fallback notes from the recorded battle theme.
  let synthBus=null;
  function note(type,n,t,len,vol){const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=MIDI(n);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0008,t+len);o.connect(g);g.connect(synthBus);o.start(t);o.stop(t+len+.02);}
  function drum(kind,t,vol=1){
    const mk=(type,f,len,v,q)=>{const s=ctx.createBufferSource(),b=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;s.loop=true;b.type=type;b.frequency.value=f;if(q)b.Q.value=q;g.gain.setValueAtTime(v*vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);s.connect(b);b.connect(g);g.connect(synthBus);s.start(t);s.stop(t+len+.02);};
    if(kind==='k'){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(40,t+.13);g.gain.setValueAtTime(.9*vol,t);g.gain.exponentialRampToValueAtTime(.001,t+.17);o.connect(g);g.connect(synthBus);o.start(t);o.stop(t+.2);}
    else if(kind==='s')mk('bandpass',1800,.1,.6,1.2);else if(kind==='h')mk('highpass',7000,.03,.28);
    else if(kind==='D'){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(200,t);o.frequency.exponentialRampToValueAtTime(90,t+.12);g.gain.setValueAtTime(.7*vol,t);g.gain.exponentialRampToValueAtTime(.001,t+.16);o.connect(g);g.connect(synthBus);o.start(t);o.stop(t+.2);}
    else if(kind==='t')mk('bandpass',2400,.05,.4,3);
  }
  const PATTERNS={kshs:'k.h.s.h.k.h.s.hk',dum:'D..t.tD.t.D.t.t.',soft:'k.......h.......'};
  // The loop is 32 steps, but it plays A A B A: the third pass lifts the melody and bass two scale degrees, so a long match does not repeat one bar forever.
  // `tension` (0..1, low health or the last seconds of a round) speeds the tempo up to 18% and adds a driving off-beat arpeggio.
  function schedule(){
    if(!song||!ctx)return;
    const sixteenth=60/(song.bpm*(1+.18*tension))/4;
    if(nextTime<T()-.35)nextTime=T();
    while(nextTime<T()+.35){
      const i=step%32,degree=song.scale,root=song.root,lift=Math.floor(step/32)%4===2?2:0;
      const b=song.bass[i];if(b!=null)note('triangle',root-12+degree[(b+(lift&&b%2===0?lift:0))%degree.length],nextTime,sixteenth*3.2,.55);
      const m=song.mel[i];if(m!=null){const len=song.mel.slice(i+1,i+4).findIndex(x=>x!=null);note(song.lead,root+12+degree[(m+lift)%degree.length],nextTime,sixteenth*(len<0?3:len+1)*.9,song.lead==='sine'?.5:.16);}
      if(m!=null&&i%2===0){
        const pitch=root+12+degree[(m+lift)%degree.length];
        note('triangle',pitch-7,nextTime+.009,sixteenth*2.5,.105);
        if(i%8===0)note('sawtooth',pitch-12,nextTime,sixteenth*1.8,.045);
      }
      if(step%64>=60)drum(step%64<62?'D':'s',nextTime,.32+(step%4)*.13);
      if(tension>.25&&i%2===1&&songId!=='menu')note('square',root+24+degree[(i*3+lift)%degree.length],nextTime,sixteenth*1.4,.05+.07*tension);
      if(tension>.5&&i%4===0)drum('k',nextTime,.5*tension);
      const pat=PATTERNS[song.drums]||'';const ch=pat[i%pat.length];if(ch&&ch!=='.')drum(ch==='k'&&song.drums==='dum'?'D':ch,nextTime,song.drums==='soft'?.5:1);
      if(song.drums==='soft'&&i%8===4)note('sine',root+24+degree[(i/4)%degree.length|0],nextTime,.5,.12);
      nextTime+=sixteenth;step++;
    }
  }
  let score=null,loading=null,track=null;
  function stopSynth(){
    clearInterval(timer);timer=null;
    const old=synthBus;synthBus=null;
    if(old){
      old.gain.setTargetAtTime(0,T(),.012);
      setTimeout(()=>old.disconnect(),100);
    }
  }
  function startSynth(){
    if(!song||track||synthBus)return;
    synthBus=ctx.createGain();synthBus.connect(musicBus);
    nextTime=T()+.1;step=0;timer=setInterval(schedule,90);schedule();
  }
  function startScore(){
    if(!songId||songId==='menu'||track)return;
    stopSynth();
    track=ctx.createBufferSource();track.buffer=score;track.loop=true;
    track.playbackRate.value=1+.045*tension;
    track.connect(musicBus);track.start();
  }
  function music(id){
    if(sink){sink('music',id);return;}
    if(id===songId)return;
    const keepScore=track&&id&&id!=='menu';
    songId=id;stopSynth();
    if(keepScore)return;
    if(!ctx)return;
    if(track){track.stop();track.disconnect();track=null;}
    song=id?SONGS[id]||SONGS.port:null;if(!song)return;
    if(id!=='menu'){
      if(score){startScore();return;}
      // Avoid a burst of fallback music while the battle theme decodes.
      timer=setTimeout(startSynth,900);
      if(!loading)loading=fetch(new URL('./full-sail.mp3',import.meta.url))
        .then(r=>{if(!r.ok)throw Error('BGM '+r.status);return r.arrayBuffer();})
        .then(data=>ctx.decodeAudioData(data))
        .then(buffer=>{score=buffer;startScore();})
        .catch(err=>{loading=null;console.warn('Using stage music',err);});
    }else startSynth();
  }
  function setTension(v){
    if(sink){sink('setTension',v);return;}
    const next=Math.max(0,Math.min(1,v));
    if(track&&Math.abs(next-tension)>.001)track.playbackRate.setTargetAtTime(1+.045*next,T(),.55);
    tension=next;
  }
  function setMuted(v){muted=!!v;try{localStorage.setItem('gb-muted',muted?'1':'0');}catch{}if(master)master.gain.setTargetAtTime(muted?0:.8,T(),.03);}
  // Short dip in the music so a K.O. or a big special cuts through.
  function dip(sec=.8){if(sink){sink('dip',sec);return;}if(!musicBus)return;const t=T();musicBus.gain.cancelScheduledValues(t);musicBus.gain.setTargetAtTime(LOW,t,.03);musicBus.gain.setTargetAtTime(BED,t+sec,.25);}
  // ---- Recording: the page falls silent and stays where it was in the song, the calls go to `fn`, and an offline copy plays them back into a buffer. ----
  function divert(fn){sink=fn;}
  function hold(on){held=on;if(ctx)on?ctx.suspend?.():ctx.resume?.();}
  // Offline only: put one remembered call at its time.
  function replay(name,t,...args){at=Math.max(0,t);({play,dip}[name])?.(...args);at=null;}
  // Offline only: the battle score from `offset` on, or the stage's own synthesised loop when the recording could not be loaded.
  function lay(buffer,offset,id,seconds){
    songId=id;song=SONGS[id]||SONGS.port;at=0;
    if(buffer){track=ctx.createBufferSource();track.buffer=buffer;track.loop=true;track.connect(musicBus);track.start(0,((offset%buffer.duration)+buffer.duration)%buffer.duration);}
    else{synthBus=ctx.createGain();synthBus.connect(musicBus);nextTime=0;step=0;while(nextTime<seconds){at=nextTime;schedule();}}
    at=null;
  }
  return {unlock,play,music,setMuted,setTension,dip,divert,hold,replay,lay,get muted(){return muted;},get ready(){return !!ctx;},get scorePlaying(){return !!track;},get score(){return score;}};
}
// The sound of a recording: `calls` = [{t,name,args}] as `divert` heard them. The song is laid so that one of its big downbeats falls on `drop`,
// the moment the music comes back after the film. Returns an AudioBuffer whose loudest peak sits just under full scale.
const BAR=1.6,DROP_BAR=32;   // full-sail.mp3: 150 BPM, 40 bars; the last chorus starts at bar 32
export async function renderSound({calls,seconds,stage='port',drop=0,score=null,rate=48000}){
  const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;if(!Offline)throw Error('no offline audio');
  const ctx=new Offline(2,Math.ceil(seconds*rate),rate);
  if(!score)try{const r=await fetch(new URL('./full-sail.mp3',import.meta.url));if(r.ok)score=await ctx.decodeAudioData(await r.arrayBuffer());}catch{}
  const audio=createAudio({context:ctx});audio.unlock();
  audio.lay(score,DROP_BAR*BAR-drop,stage,seconds);
  for(const c of calls)if(c.t<seconds)audio.replay(c.name,c.t,...c.args);
  const out=await ctx.startRendering();
  level(Array.from({length:out.numberOfChannels},(_,i)=>out.getChannelData(i)),rate);
  return out;
}
// As loud as the clips around it in a feed (the loudest second about -10 dB), without clipping: a limiter that sees every hit 5 ms ahead and lets go slowly.
export function level(lanes,rate,target=.3){
  const n=lanes[0].length,block=64,blocks=Math.ceil(n/block),win=Math.round(rate/block),power=new Float32Array(blocks),peak=new Float32Array(blocks);
  for(const d of lanes)for(let i=0;i<n;i++){const b=i/block|0,a=Math.abs(d[i]);power[b]+=a*a/lanes.length;if(a>peak[b])peak[b]=a;}
  let sum=0,loud=0;for(let b=0;b<blocks;b++){sum+=power[b];if(b>=win)sum-=power[b-win];loud=Math.max(loud,sum);}
  const gain=Math.min(4,target/(Math.sqrt(loud/(Math.min(blocks,win)*block))||1)),fade=Math.round(rate*.25),ease=1-Math.exp(-block/rate/.09);let now=1;
  const want=b=>{let g=1;for(let k=b;k<Math.min(blocks,b+5);k++)g=Math.min(g,.94/Math.max(.94,peak[k]*gain));return g;};
  for(let b=0;b<blocks;b++){
    const from=now,goal=want(b);now=goal<now?goal:now+(goal-now)*ease;   // `want` already looks ahead, so the gain is down before the peak arrives
    for(const d of lanes)for(let i=b*block,e=Math.min(n,i+block);i<e;i++)d[i]=Math.max(-.97,Math.min(.97,d[i]*gain*(from+(now-from)*(i-b*block)/block)))*Math.min(1,(n-i)/fade);
  }
  return lanes;
}
