// The pure half of 奥义录像 (arena-studio.js has the picture, the sound and the panel): what is remembered of an ultimate, how it is read back,
// how a second picture borrows the renderer without disturbing the match, and the MP4 file itself. No DOM, no three.js: tested in Node.

// ---- The tape. The simulation rolls dice, so it cannot be run again: a tape keeps what an online guest would receive, the world as JSON and its
// events, one entry per drawn frame. A film stands the world still, so its entries hold only the film's own clock. ----
export const TAPE={lead:.5,tail:1.6,keep:3,rate:60,cap:8e6,longest:20};
// What stands the world still: the splash card before an ultimate (world.card) or the film (world.cinema).
const still=w=>w.card?'card':w.cinema?'cinema':'';
const charging=(w,p)=>w.card?.id===p.id||p.pendingSkill?.level===3&&p.pendingSkill.kind!=='duo';
const busy=p=>p.hp>0&&(p.pendingSkill||p.ult&&p.ult.phase!=='miss'||p.skillTime>0);
export function createRecorder({onTake=()=>{},lead=TAPE.lead,tail=TAPE.tail,keep=TAPE.keep,rate=TAPE.rate,cap=TAPE.cap}={}){
  const takes=[];let reel=[],open=[],now=0,wait=1,queued=[],late=[],freeze='',last=null,match='',tick=0,count=0,clock=0;
  const rewind=()=>{reel=[];queued=[];freeze='';last=null;wait=1;};
  // Drop the oldest entry; a clock-only entry that moves to the front takes the world along.
  function shift(){const gone=reel.shift(),next=reel[0];if(next&&!next.s)next.s=gone.s;}
  function finish(t){
    let i=reel.findIndex(f=>f.at>=t.from);if(i<0)i=0;
    const frames=reel.slice(i).map(f=>({at:f.at-reel[i].at,s:f.s,c:f.c,e:f.e}));
    if(frames.length<2)return;
    for(let j=i;!frames[0].s;j--)frames[0].s=reel[j].s;
    thin(frames,cap);
    const w=JSON.parse(frames[0].s),take={id:++count,by:t.id,hero:t.hero,foe:t.foe,cast:t.cast,stage:w.stage,chars:w.fighters.map(f=>f.char),seconds:frames.at(-1).at,film:t.film-reel[i].at,out:t.out-reel[i].at,frames,bytes:weigh(frames)};
    takes.push(take);while(takes.length>keep)takes.shift();
    onTake(take);
  }
  // The match was restarted, left or decided: a film that has been shown to its end is kept, anything else is not.
  function cut(){for(const t of open)if(t.out&&now-t.out>.2)finish(t);open=[];rewind();}
  return {takes,cut,
    get rolling(){return open.length>0;},get size(){return reel.length;},
    // The events of this frame, before anybody else changes them.
    note(events){late=events;},
    // Once per drawn frame. Costs one look at the energy bars as long as nobody has three. `guest`: the world only changes when a snapshot arrives.
    frame(w,dt,guest=false){
      if(!open.length&&!w.card&&!w.fighters.some(p=>p.energy>=3||charging(w,p))){if(reel.length)rewind();late=[];return;}
      const id=(w.round||0)+':'+w.roundNo+':'+w.stage+':'+w.fighters.length;
      if(id!==match||w.tick<tick){cut();match=id;}
      tick=w.tick;now+=dt;wait+=dt;
      if(late.length){queued.push(...late);late=[];}
      for(const p of w.fighters)if(charging(w,p)&&!open.some(t=>t.id===p.id))open.push({id:p.id,hero:p.char,foe:w.card?.foe,cast:[p.id],from:now-lead,since:now,film:0,out:0});
      const key=still(w)&&still(w)+w[still(w)].id,edge=key!==freeze;
      if(edge||wait>=.75/rate){   // a 120 Hz screen draws twice as often as a video needs
        const frozen=Boolean(key)&&!edge&&reel.length>0;
        if(!guest||w!==last||queued.length){   // the same snapshot again: nothing new to remember
          const t=key?w[still(w)].t:0,idle=frozen?now-reel.at(-1).at-(t-clock):0;clock=t;
          if(guest&&idle>.3)now-=idle;   // the host was away in mid-film: that wait is no part of the film
          reel.push({at:now,s:frozen?null:JSON.stringify(w),c:frozen?JSON.stringify(w[still(w)]):null,e:queued.length?JSON.stringify(queued):null});
          queued=[];last=w;freeze=key;
        }
        wait=0;
      }
      for(const t of [...open]){
        const p=w.fighters.find(f=>f.id===t.id),c=w.cinema,mine=c?.level===3&&c.id===t.id;
        if(mine&&!t.film){t.film=now;t.cast=[c.id,...c.targets];t.foe=w.fighters.find(f=>f.id===c.targets[0])?.char||t.foe;}
        else if(t.film&&!t.out&&!mine)t.out=now;
        if(t.out&&now-t.out>=tail){finish(t);open.splice(open.indexOf(t),1);}
        else if(!t.film&&!w.card&&!c&&(!p||!busy(p))||now-t.since>TAPE.longest)open.splice(open.indexOf(t),1);   // missed, broken off, or stuck
      }
      if(!open.length)while(reel.length>1&&reel[1].at<now-lead)shift();
    }};
}
const weigh=frames=>frames.reduce((n,f)=>n+(f.s?.length||0)+(f.c?.length||0)+(f.e?.length||0),0);
// Too heavy for a phone: leave out every other moving frame (playback glides over the gap). Events move on to the next one that stays.
export function thin(frames,cap){
  while(weigh(frames)>cap&&frames.length>30){
    let drop=false;
    for(let i=frames.length-2;i>0;i--){
      const f=frames[i],next=frames[i+1];
      if(!f.s||!next.s||!frames[i-1].s){drop=false;continue;}   // around a film the full worlds are needed
      drop=!drop;if(!drop)continue;
      if(f.e)next.e=JSON.stringify([...JSON.parse(f.e),...(next.e?JSON.parse(next.e):[])]);
      frames.splice(i,1);
    }
    if(!frames.some((f,i)=>i>0&&i<frames.length-1&&f.s&&frames[i-1].s&&frames[i+1].s))break;
  }
  return frames;
}
// Between two entries: things glide, clocks run on, everything else (who, which, how many) waits for the next entry. A jump that no fighter,
// shot or clock could make in that time (a respawn, a new attack timer) is not smeared out.
const PACE={tick:150,walk:40},PLACE=/^(?:[xyz]|v[xyz]|f[xz]|t[xyz]|s|r|w|d)$/;
export function blend(a,b,k,gap){
  for(const key in a){
    const p=a[key],q=b?.[key];
    if(typeof p==='number'){if(typeof q==='number'&&p!==q&&Math.abs(q-p)<=(PACE[key]||(PLACE.test(key)?90:3))*gap+1e-6)a[key]=p+(q-p)*k;}
    else if(!p||typeof p!=='object'||!q||typeof q!=='object')continue;
    else if(Array.isArray(p))p.forEach((o,i)=>{const m=o?.id===undefined?p.length===q.length&&q[i]:q.find(r=>r?.id===o.id);if(o&&m&&typeof o==='object')blend(o,m,k,gap);});
    else if(p.id===q.id&&p.kind===q.kind)blend(p,q,k,gap);
  }
  return a;
}
// Read a tape forwards at any times: a fresh world each time, with the events that happened since the last call.
export function createReader(take){
  const F=take.frames;let i=-1;
  const full=j=>{let b=j;while(!F[b].s)b--;const w=JSON.parse(F[b].s),c=F[j].c;if(c)w[still(w)]=JSON.parse(c);return w;};
  return {rewind(){i=-1;},
    at(t){
      const events=[];
      while(i<F.length-1&&F[i+1].at<=t+1e-6){i++;if(F[i].e)events.push(...JSON.parse(F[i].e));}
      const j=Math.max(0,i),w=full(j),next=F[j+1];
      if(next&&t>F[j].at){const gap=next.at-F[j].at;blend(w,full(j+1),(t-F[j].at)/gap,gap);}
      w.events=events;return w;
    }};
}
// ---- The splash card of a recorded moment, whichever way the game keeps it: its own frozen beat before the wind-up (world.card), or the opening
// of the film (`opening` seconds, before v128). {char, foe, p: 0..1} or null. ----
export function cardOf(w,opening=0){
  if(w.card)return {char:w.card.char,foe:w.card.foe,p:Math.min(1,w.card.t/w.card.T)};
  const c=w.cinema;
  return c?.level===3&&c.kind!=='duo'&&opening>0&&c.t<opening?{char:c.char,foe:w.fighters.find(f=>f.id===c.targets[0])?.char,p:c.t/opening}:null;
}
export const fileName=(name,ext='mp4')=>`大乱斗-${name}-奥义.${ext}`;

// ---- Borrowing the renderer. The live picture is a handful of variables and some lists; `trade(set)` exchanges all of them with the ones in `set`.
// Calling it a second time puts everything back, whatever was drawn in between, so the match never sees the visit. ----
export function refill(box,items){
  if(Array.isArray(box))return box.splice(0,box.length,...items);
  const old=[...box];box.clear();
  for(const o of items)box instanceof Map?box.set(o[0],o[1]):box.add(o);
  return old;
}
export function createTrade({read,write,boxes}){
  return set=>{const mine=read();write(set.vars);set.vars=mine;set.boxes=boxes.map((box,i)=>refill(box,set.boxes[i]||[]));};
}
// Timers of a recorded scene run on the recording's clock: an impact frame lasts its 120 ms of film however long a frame takes to compute.
export function createTimers(){
  let list=[],now=0;
  return {later(fn,ms=0){const t={fn,at:now+ms/1000};list.push(t);return t;},cancel(t){list=list.filter(o=>o!==t);},
    run(t){now=t;const due=list.filter(o=>o.at<=t+1e-9).sort((a,b)=>a.at-b.at);list=list.filter(o=>o.at>t+1e-9);for(const o of due)o.fn();},
    clear(){list=[];now=0;}};
}

// ---- MP4. One H.264 track and at most one AAC track, index first ("faststart"), nothing else: no dates, no device, no names. ----
const u16=v=>[v>>>8&255,v&255],u32=v=>[v>>>24&255,v>>>16&255,v>>>8&255,v&255],ascii=s=>[...s].map(c=>c.charCodeAt(0));
function join(parts){
  const list=parts.map(p=>p instanceof Uint8Array?p:Uint8Array.from(p)),out=new Uint8Array(list.reduce((n,p)=>n+p.length,0));
  let at=0;for(const p of list){out.set(p,at);at+=p.length;}return out;
}
const box=(type,...parts)=>{const body=join(parts);return join([u32(body.length+8),ascii(type),body]);};
const table=rows=>{const out=new Uint8Array(rows.length*4),v=new DataView(out.buffer);rows.forEach((n,i)=>v.setUint32(i*4,n));return out;};
const runs=values=>{const out=[];for(const v of values){const r=out.at(-1);if(r&&r[1]===v)r[0]++;else out.push([1,v]);}return out;};
const MATRIX=[...u32(65536),...u32(0),...u32(0),...u32(0),...u32(65536),...u32(0),...u32(0),...u32(0),...u32(0x40000000)];
const COLOUR={primaries:{bt709:1,bt470bg:5,smpte170m:6,bt2020:9,smpte432:12},transfer:{bt709:1,smpte170m:6,linear:8,'iec61966-2-1':13,pq:16,hlg:18},matrix:{rgb:0,bt709:1,bt470bg:5,smpte170m:6,'bt2020-ncl':9}};
const descriptor=(tag,body)=>[tag,0x80,0x80,0x80,body.length,...body];
// video: {avcC, color?, samples:[{data,pts,key}]} in decoding order, pts in frames; audio: {asc, rate, channels, priming, samples:[Uint8Array]}.
// Returns {parts, size}: pass `parts` to a Blob, the pictures are not copied.
export function muxMp4({width,height,fps,video,audio=null}){
  const scale=fps*1000,vs=video.samples,count=vs.length,seconds=count/fps;
  // A player shows frame n at pts + shift; the shift only exists when the encoder reorders frames, and the edit list takes it out again.
  const shift=Math.max(0,...vs.map((s,i)=>i-s.pts)),reorder=vs.some((s,i)=>s.pts!==i);
  const tracks=[{id:1,scale,samples:vs.map(s=>s.data),length:count*1000,times:vs.map((_,i)=>i/fps),delta:1000,start:shift*1000,shown:seconds,
    entry:box('avc1',[0,0,0,0,0,0],u16(1),new Uint8Array(16),u16(width),u16(height),u32(0x480000),u32(0x480000),u32(0),u16(1),new Uint8Array(32),u16(24),u16(65535),box('avcC',video.avcC),
      ...(video.color?[box('colr',ascii('nclx'),u16(COLOUR.primaries[video.color.primaries]||1),u16(COLOUR.transfer[video.color.transfer]||1),u16(COLOUR.matrix[video.color.matrix]??1),[video.color.fullRange?128:0])]:[]),box('pasp',u32(1),u32(1))),
    extra:[...(reorder?[box('ctts',u32(0),...(r=>[u32(r.length),table(r.flat())])(runs(vs.map((s,i)=>(s.pts-i+shift)*1000))))]:[]),
      box('stss',u32(0),...(k=>[u32(k.length),table(k)])(vs.flatMap((s,i)=>s.key?[i+1]:[])))],
    head:box('vmhd',u32(1),new Uint8Array(8)),handler:'vide'}];
  if(audio?.samples.length){
    const bytes=audio.samples.reduce((n,s)=>n+s.length,0),n=audio.samples.length,length=n*1024,rate=Math.round(bytes*8/(length/audio.rate));
    const config=descriptor(4,[0x40,0x15,0,0,0,...u32(rate),...u32(rate),...descriptor(5,[...audio.asc])]);
    tracks.push({id:2,scale:audio.rate,samples:audio.samples,length,times:audio.samples.map((_,i)=>i*1024/audio.rate),delta:1024,start:audio.priming||0,shown:Math.min(seconds,(length-(audio.priming||0))/audio.rate),
      entry:box('mp4a',[0,0,0,0,0,0],u16(1),new Uint8Array(8),u16(audio.channels),u16(16),u32(0),u32(audio.rate*65536),box('esds',u32(0),descriptor(3,[0,2,0,...config,...descriptor(6,[2])]))),
      extra:[],head:box('smhd',u32(0),u32(0)),handler:'soun'});
  }
  // Half a second of picture, half a second of sound, and so on: a phone can start playing before everything is loaded.
  const chunks=[];
  for(let t=0;t<Math.max(seconds,...tracks.map(k=>k.length/k.scale));t+=.5)for(const k of tracks){
    const from=k.times.findIndex(s=>s>=t-1e-9),n=k.times.filter(s=>s>=t-1e-9&&s<t+.5-1e-9).length;
    if(n)chunks.push({k,from,n,size:k.samples.slice(from,from+n).reduce((m,s)=>m+s.length,0)});
  }
  const ftyp=box('ftyp',ascii('isom'),u32(512),ascii('isomiso2avc1mp41'));
  const moov=start=>{
    let at=start;for(const c of chunks){c.at=at;at+=c.size;}
    return box('moov',box('mvhd',u32(0),u32(0),u32(0),u32(scale),u32(Math.round(seconds*scale)),u32(65536),u16(256),new Uint8Array(10),MATRIX,new Uint8Array(24),u32(tracks.length+1)),
      ...tracks.map(k=>{
        const mine=chunks.filter(c=>c.k===k),per=[];mine.forEach((c,i)=>{if(!i||c.n!==mine[i-1].n)per.push(i+1,c.n,1);});
        const video=k.handler==='vide';
        return box('trak',box('tkhd',u32(3),u32(0),u32(0),u32(k.id),u32(0),u32(Math.round(k.shown*scale)),new Uint8Array(8),u16(0),u16(video?0:1),u16(video?0:256),u16(0),MATRIX,u32(video?width*65536:0),u32(video?height*65536:0)),
          box('edts',box('elst',u32(0),u32(1),u32(Math.round(k.shown*scale)),u32(k.start),u32(65536))),
          box('mdia',box('mdhd',u32(0),u32(0),u32(0),u32(k.scale),u32(k.length),u16(0x55c4),u16(0)),
            box('hdlr',u32(0),u32(0),ascii(k.handler),new Uint8Array(12),ascii(video?'VideoHandler':'SoundHandler'),[0]),
            box('minf',k.head,box('dinf',box('dref',u32(0),u32(1),box('url ',u32(1)))),
              box('stbl',box('stsd',u32(0),u32(1),k.entry),box('stts',u32(0),u32(1),u32(k.samples.length),u32(k.delta)),...k.extra,
                box('stsc',u32(0),u32(per.length/3),table(per)),box('stsz',u32(0),u32(0),u32(k.samples.length),table(k.samples.map(s=>s.length))),
                box('stco',u32(0),u32(mine.length),table(mine.map(c=>c.at)))))));
      }));
  };
  const head=ftyp.length+moov(0).length+8,index=moov(head),body=chunks.reduce((n,c)=>n+c.size,0);
  const parts=[ftyp,index,Uint8Array.from([...u32(body+8),...ascii('mdat')]),...chunks.flatMap(c=>c.k.samples.slice(c.from,c.from+c.n))];
  return {parts,size:head+body};
}
