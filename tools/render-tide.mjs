// "Full Sail!" — original 40-bar battle cue in D, 150 BPM.
// node tools/render-tide.mjs /tmp/tide.wav
// lame -V 4 /tmp/tide.wav full-sail.mp3
import {writeFileSync} from 'node:fs';
const rate=32000,beat=.4,bar=beat*4,N=rate*40*bar;
const L=new Float32Array(N),R=new Float32Array(N);
let seed=8801;
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const hz=m=>440*2**((m-69)/12),sin=Math.sin,tau=Math.PI*2;
function voice(at,len,pan,gain,wave){
  const start=Math.round(at*rate)+N,l=gain*Math.sqrt(.5-.5*pan),r=gain*Math.sqrt(.5+.5*pan);
  for(let i=0;i<len*rate;i++){
    const t=i/rate,v=wave(t)*Math.min(1,t*650,(len-t)*110),j=(start+i)%N;
    L[j]+=l*v;R[j]+=r*v;
  }
}
function brass(at,n,len,gain,pan){
  const w=tau*hz(n),vibrato=rand()*tau;
  voice(at,len+.11,pan,gain,t=>{
    const env=Math.min(1,t/.028)*Math.exp(-Math.max(0,t-len)*40);
    const q=w*(t+.00056*Math.exp(-95*t))+.125*sin(33*t+vibrato)*Math.min(1,t*5);
    const brightness=.65+.27*Math.exp(-t*9);
    return env*(sin(q+brightness*sin(q))+.37*sin(q*2)+.16*sin(3*q)+.11*sin(5*q)+.06*sin(6*q));
  });
}
function guitar(at,n,pan,gain,len){
  // Pick attack followed by a damped, slightly detuned pair of strings.
  const w=tau*hz(n);
  voice(at,len,pan,gain,t=>{
    const q=w*t;
    return Math.exp(-t*9)*(Math.tanh(1.5*(sin(q)+.48*sin(q*2.003)+.32*sin(q*3.01)))+.25*sin(q*1.007)+.35*(rand()-.5)*Math.exp(-t*90));
  });
}
// Bright bowed lead and a breathy whistle exchange two-bar phrases.
function fiddle(at,n,len,gain,pan){
  const w=tau*hz(n),vib=rand()*tau;
  voice(at,len+.08,pan,gain,t=>{
    const q=w*(t+.00045*Math.exp(-100*t))+.16*sin(35*t+vib)*Math.min(1,6*t);
    const bow=Math.min(t/.021,1)*Math.exp(-Math.max(0,t-len)*55);
    return bow*(.76*sin(q)+.46*sin(2*q)+.33*sin(3*q)+.21*sin(4*q)+.17*sin(5*q)+.09*sin(7*q)+.055*sin(9*q)+.032*(rand()-.5));
  });
}
function whistle(at,n,len){
  const w=tau*hz(n);
  voice(at,len+.08,.31,.145,t=>{
    const q=w*(t+.00033*Math.exp(-96*t))+.09*sin(32*t);
    return Math.min(1,t/.017)*Math.exp(-Math.max(0,t-len)*53)*(sin(q)+.17*sin(2*q)+.04*sin(3*q)+.09*(rand()-.5));
  });
}
function bass(at,n,len){
  const w=tau*hz(n);
  voice(at,len,0,.42,t=>Math.exp(-t*3.8)*(sin(w*t)+.36*sin(2*w*t)+.16*sin(3*w*t)*Math.exp(-12*t)));
}
function drum(at,kind,gain=1,pan=0){
  let prev=0,low=0;
  const length={kick:.29,snare:.24,hat:.08,ride:.38,crash:1.38,tom:.31}[kind];
  voice(at,length,pan,gain,t=>{
    const s=rand()*2-1,hi=s-prev;prev=s;low+=.48*(s-low);
    if(kind==='kick')return .75*Math.exp(-14*t)*sin(tau*(51*t+2.6*(1-Math.exp(-61*t))))+.16*s*Math.exp(-160*t);
    if(kind==='snare')return .44*low*Math.exp(-16*t)+.1*hi*Math.exp(-34*t)+.3*sin(tau*(176*t-.6*Math.exp(-65*t)))*Math.exp(-24*t);
    if(kind==='tom')return .42*sin(tau*((123-45*pan)*t-1.6*Math.exp(-35*t)))*Math.exp(-14*t)+.08*s*Math.exp(-60*t);
    return .105*hi*Math.exp(-5*t/length);
  });
}
// Chord roots, qualities and syncopated horn lines in eighths. Dots sustain, dashes breathe.
const chords={D:[38,4],G:[43,4],A:[45,4],Bm:[35,3],Em:[40,3],Fsm:[42,3],Bb:[34,4],C:[36,4]};
const score=[
 ['D','74 . 69 71 74 . 78 76'],['A','73 . . 69 - 69 71 73'],
 ['Bm','74 . 78 . 81 79 78 74'],['G','71 . . - 67 69 71 73'],
 ['D','74 . 69 71 74 76 78 .'],['G','79 . 78 76 74 . 71 .'],
 ['Em','76 . 71 74 76 79 78 76'],['A','73 . 69 . - 73 76 79'],
 ['D','78 . . 76 74 . 81 .'],['A','76 . 73 . 69 . - 73'],
 ['Bm','74 78 81 . 83 . 81 78'],['Fsm','76 . 73 . 69 . - -'],
 ['G','71 . 74 76 79 . 78 .'],['D','74 . 69 74 78 . 76 74'],
 ['Em','71 . 74 . 76 . 79 .'],['A','81 . . . - 76 78 76'],
 ['Bm','62 . - 66 69 . 71 .'],['G','67 . 62 . - 66 67 69'],
 ['D','66 . 69 71 74 . 73 71'],['A','69 . . - 64 66 67 69'],
 ['Bm','71 . 66 . 69 71 73 74'],['G','74 . 71 . 67 . - 71'],
 ['Bb','70 . 74 . 77 74 70 .'],['C','72 . 76 . 79 . 76 79'],
 ['D','81 . 78 76 74 . 78 .'],['G','79 . 74 . - 71 74 79'],
 ['Bm','78 . 81 . 83 . 81 78'],['A','76 . . 73 69 . 73 76'],
 ['G','79 . 78 76 74 . 71 .'],['D','69 . 74 . 78 76 74 73'],
 ['Em','71 . 74 76 79 . 78 76'],['A','73 . 76 . 81 . - 69']
];
// A swung deck dance after the first refrain. Keep the quarter pulse,
// subdivide each beat in three and lead back to B minor on F#7.
const dance=[
  [[38,4],[74,76,78,81,0,78,76,74,71,69,0,71]],
  [[43,4],[74,0,71,67,69,71,74,0,76,74,0,0]],
  [[40,3],[71,0,74,76,0,78,79,78,76,74,0,71]],
  [[45,4],[73,71,69,76,0,73,69,0,0,0,0,69]],
  [[38,4],[74,0,78,81,0,78,86,85,83,81,0,78]],
  [[43,4],[79,0,74,71,74,76,79,0,81,83,0,79]],
  [[40,3],[76,78,79,83,0,79,76,74,71,67,0,71]],
  [[42,4],[73,0,70,66,0,70,73,0,76,78,0,0]]
];
if((score.length+dance.length)*bar*rate!==N)throw Error('Loop length mismatch');
for(const [b,[[root,third],line]] of dance.entries()){
  const at=(16+b)*bar,reply=b%4>=2;
  for(let i=0;i<12;i++){
    const t=at+i*beat/3,n=line[i];
    if(n){
      let end=i+1;while(end<12&&!line[end])end++;
      const len=(end-i)*beat/3-.037;
      if(reply||b===5)whistle(t,n+(b<4?12:0),len);
      if(!reply||b>=6)fiddle(t,n-(b>=6?12:0),len,.19,-.34);
    }
    if(i%3===0){
      drum(t,'hat',.63,.55);
      if(i===0||i===6){bass(t,root+(i===6?7:0),.35);drum(t,'kick',.94);}
      else drum(t,'snare',.92);
    }else if(i%3===2){
      [12,19,24+third].forEach((x,j)=>guitar(t+j*.007,root+x,.52,.13,.145));
    }
    if(b===7&&i>=6)drum(t,i<9?'tom':'snare',.65+(i-6)*.08,(i-9)*.21);
  }
  if(b%2===1)brass(at+3*beat,root+19,.26,.116,-.1);
}
for(const [b,[key,notes]] of score.entries()){
  const [root,third]=chords[key],at=(b<16?b:b+dance.length)*bar,bridge=b>=16&&b<24,chorus=b>=8&&!bridge,fill=b%4===3;
  const melody=notes.split(' ');
  if(melody.length!==8)throw Error('bar '+b);
  melody.forEach((token,i)=>{
    const n=Number(token);if(!n)return;
    let d=1;while(melody[i+d]==='.')d++;
    const t=at+i*.2,len=d*.2-.065;
    brass(t,n,len,bridge?.12:.17,-.16);
    brass(t+.014,n-12+.04,len,.115,.21);
    if(chorus&&i%2===0){
      const harmony=[0,third,7].map(x=>n-3-((n-3-root-x+120)%12));
      brass(t+.009,Math.max(...harmony),len,.085,.42);
    }
    if(b>=24)fiddle(t+.012,n+.05,len,.081,-.6);
    if(bridge||b>=24)guitar(t+.006,n+12,-.43,.105,.32);
  });
  for(const [i,offset] of [[0,0],[3,12],[6,7],[8,0],[11,12],[14,7]])bass(at+i*.1,root+offset,i===0||i===8?.26:.165);
  for(const i of bridge?[2,6,10,14]:[0,3,6,10,11,14]){
    const chord=[root+12,root+19,root+24+third];
    chord.forEach((n,j)=>guitar(at+i*.1+j*.008,n,-.57,.12,.185));
    if(chorus)chord.forEach((n,j)=>guitar(at+i*.1+.014+j*.006,n+.06,.65,.093,.17));
  }
  if(b%4===0)drum(at,'crash',1.05,-.4);
  for(let i=0;i<16;i++){
    const t=at+i*.1;
    if([0,6,8,11].includes(i)||chorus&&i===14)drum(t,'kick',i%4===0?1:.72);
    if(i===4||i===12)drum(t+.006,'snare',1.08,-.08);
    if(i%2===0)drum(t,i===14||chorus&&i===6?'ride':'hat',i%4?.72:.46,.48);
    if(fill&&i>=12)drum(t,i<14?'snare':'tom',.64+(i-12)*.11,(i-13)*.31);
    if(bridge&&[3,7,10,15].includes(i))drum(t,'tom',.63,-.5);
  }
}
// Low horns answer the lead in the gaps. The last eight bars add a
// second, sustained upper voice, then a snare pickup back to the first D.
for(const [i,[key]] of score.entries()){
  const [root,third]=chords[key],at=(i<16?i:i+dance.length)*bar;
  const voicing=[root+12,root+12+third,root+19];
  if(i<16||i>=24){
    for(const [j,n] of voicing.entries()){
      brass(at+.60+j*.007,n,.135,.066,-.55+j*.23);
      brass(at+1.18+j*.009,n+12,.245,.054,.15+j*.24);
    }
  }else{
    brass(at+.22,root+19,.66,.076,-.38);
    brass(at+.81,root+24+third,.51,.069,.39);
  }
  if(i>=24){
    const counter=[[69,66],[71,74],[69,66],[64,69],[67,71],[69,66],[67,71],[73,76]][i-24];
    for(const [j,n] of counter.entries())brass(at+.03+.8*j,n,.685,.085,.62);
  }
  if(i%8===7){
    for(let j=0;j<4;j++)drum(at+1.25+.1*j,'snare',.47+j*.08,.35-.18*j);
  }
}
// A short stereo room, wrapping tails over the loop point.
const wav=Buffer.alloc(44+N*4);
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);
wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*4,28);wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34);
wav.write('data',36);wav.writeUInt32LE(N*4,40);
for(let i=0;i<N;i++)for(let c=0;c<2;c++){
  const a=c?R:L,b=c?L:R;
  let v=a[i];
  for(const [delay,level] of [[947,.10],[1583,.08],[3389,.065],[6317,.055],[9647,.036]])v+=b[(i+N-delay)%N]*level;
  wav.writeInt16LE(Math.round(30000*Math.tanh(v*1.28)),44+i*4+c*2);
}
writeFileSync(process.argv[2],wav);
