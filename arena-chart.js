import {ROUTE,money,timeText,tourOptions} from './arena-tour.js';
import {CHARACTERS,STAGES} from './arena-roster.js';

// Draw at print resolution. Only local character art is composited into the poster.
const ink='#341e22',rust='#a93624',teal='#185454';
function label(g,text,x,y,size,color=ink,font='system-ui',max=900){
  g.fillStyle=color;g.font='900 '+size+'px '+font;g.textAlign='center';g.fillText(text,x,y,max);
}
function disk(g,x,y,r,color){
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle=color;g.fill();
}
function path(g,points,color,width=0){
  g.beginPath();for(const [x,y] of points)g.lineTo(x,y);
  if(width){g.lineWidth=width;g.strokeStyle=color;g.stroke();}
  else{g.closePath();g.fillStyle=color;g.fill();}
}
function paper(canvas){
  const g=canvas.getContext('2d'),{width:w,height:h}=canvas;
  const gradient=g.createRadialGradient(w*.5,h*.45,25,w*.5,h*.5,Math.hypot(w,h)*.55);
  gradient.addColorStop(0,'#fff2c3');gradient.addColorStop(.67,'#ecc589');gradient.addColorStop(1,'#ad6740');
  g.fillStyle=gradient;g.fillRect(0,0,w,h);
  let seed=17;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647;}
  g.fillStyle='#722f1912';
  for(let i=0;i<w*h/56;i++)g.fillRect(rand()*w,rand()*h,rand()*3,rand()*2);
  g.strokeStyle='#7a4c2c';g.lineWidth=5;g.strokeRect(9,9,w-18,h-18);
  g.lineWidth=1.8;g.strokeRect(17,17,w-34,h-34);
  return g;
}
function compass(g,x,y,r){
  g.save();g.translate(x,y);g.scale(r/50,r/50);
  for(const radius of [33,36]){g.beginPath();g.arc(0,0,radius,0,Math.PI*2);g.stroke();}
  for(let i=0;i<8;i++){
    const len=i%2?28:49;
    path(g,[[0,0],[0,-len],[7,-9]],ink);
    path(g,[[0,0],[0,-len],[-7,-9]],rust);
    g.rotate(Math.PI/4);
  }
  disk(g,0,0,6,'#ffdb74');g.restore();
}
export function seaChart(canvas,run){
  const g=paper(canvas);
  g.save();g.beginPath();g.rect(18,18,1164,334);g.clip();
  for(let y=18;y<355;y+=42)for(let x=20;x<1200;x+=84){
    const a=x+(y%84===18?0:42);
    path(g,[[a,y],[a+9,y-5],[a+18,y],[a+27,y-5],[a+36,y]],'#24697347',2.4);
  }
  for(const x of [245,603,940]){
    path(g,[[x-130,3],[x+140,367]],'#904c302e',2);
    path(g,[[x+90,3],[x-70,367]],'#904c302e',2);
  }
  compass(g,1080,77,49);
  const pos=[[117,228],[355,94],[578,221],[804,89],[1056,224]];
  g.setLineDash([13,10]);
  for(let i=1;i<5;i++)path(g,[pos[i-1],pos[i]],i<=run.leg?rust:'#6e4a36',6);
  g.setLineDash([]);
  for(const [i,[x,y]] of pos.entries()){
    const active=run.leg===i,done=i<run.leg;
    g.save();g.translate(x,y);
    path(g,[[-83,10],[-70,-28],[-41,-21],[-12,-52],[14,-36],[43,-41],[82,-8],[64,20],[41,40],[-13,42],[-46,30],[-75,28]],'#84532f');
    path(g,[[-79,7],[-68,-24],[-38,-16],[-12,-48],[14,-32],[42,-37],[78,-8],[60,16],[40,35],[-13,35],[-48,24],[-71,22]],['#92ac77','#dd8f49','#eeb647','#ade1e2','#b56645'][i]);
    if(active){disk(g,0,0,46,ink);disk(g,0,0,42,'#ffcf44');}
    disk(g,0,0,35,done?teal:active?rust:ink);
    label(g,done?'✓':String(i+1),0,13,39,'#fff4c8');
    label(g,ROUTE[i].name,0,82,31,active?rust:ink);
    if(active){
      path(g,[[-15,-77],[0,-55],[15,-77]],rust);
      path(g,[[-16,92],[16,92]],rust,4);
    }
    g.restore();
  }
  g.restore();
}
export function routeDetails(run){
  const leg=ROUTE[run.leg],{chars}=tourOptions(run),names=chars.map(id=>CHARACTERS[id].name);
  const rivals=chars.length===1?'限时奖励关':chars.length===4?names[0]+' ＋ '+names[2]+'  vs  '+names[1]+' ＋ '+names[3]:names[0]+'  vs  '+names[1];
  return STAGES[leg.stage].name+'　'+rivals;
}
export async function legendPoster(canvas,run,src){
  const g=paper(canvas),c=CHARACTERS[run.hero];
  compass(g,100,103,59);compass(g,800,103,59);
  label(g,'WANTED',450,141,118,ink,'Georgia,serif',550);
  label(g,'★   新 晋 传 奇   ★',450,205,41,rust);
  g.save();g.beginPath();g.rect(64,242,772,587);g.clip();
  g.fillStyle=c.color;g.fillRect(64,242,772,587);
  for(let i=0;i<22;i++){
    const ray=a=>[450+790*Math.cos(a),631+790*Math.sin(a)],t=i*Math.PI/11;
    path(g,[[450,631],ray(t),ray(t+.13)],'#ffdf9244');
  }
  g.restore();g.strokeStyle=ink;g.lineWidth=9;g.strokeRect(64,242,772,587);
  label(g,c.name+'  ·  '+c.epithet,450,919,62,ink,'system-ui',790);
  label(g,'★  '+money(run.bounty)+'  ★',450,1003,65,rust,'Georgia,serif',775);
  path(g,[[64,1035],[836,1035]],ink,4);
  label(g,'用时 '+timeText(run.elapsed)+'    最高 '+run.combo+' 连击    破箱 '+run.broken,450,1102,38);
  label(g,'G R A N D   B R A W L     /     5  海 域 制 霸',450,1161,25,teal);
  const img=new Image();img.src=src;
  try{
    await img.decode();
    const size=Math.min(772/img.naturalWidth,587/img.naturalHeight);
    const w=img.naturalWidth*size,h=img.naturalHeight*size;
    g.drawImage(img,450-w/2,825-h,w,h);
  }catch{label(g,c.name,450,597,112,'#fff4cb');}
  g.save();g.translate(706,722);g.rotate(-.23);
  g.lineWidth=7;g.strokeStyle='#ffe092';g.fillStyle=rust;g.fillRect(-105,-46,210,92);g.strokeRect(-105,-46,210,92);
  label(g,'全关达成',0,16,42,'#fff0bf');g.restore();
}
