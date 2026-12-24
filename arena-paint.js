// Local, deterministic art. No network assets and no calls to the match RNG.
// One painted surface replaces the grid of separate planks / paving stones.
import * as T from './vendor/three.module.js';
import {box,cylinder} from './arena-gfx.js';
function canvas(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d');
  let seed=1429;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const line=(color,width,...pts)=>{
    g.beginPath();g.strokeStyle=color;g.lineWidth=width;
    for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);
    g.stroke();
  };
  const fill=(color,...pts)=>{
    g.beginPath();g.fillStyle=color;
    for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);
    g.fill();
  };
  const oval=(x,y,a,b,color)=>{
    g.fillStyle=color;g.beginPath();g.ellipse(x,y,a,b,0,0,Math.PI*2);g.fill();
  };
  draw(g,rand,line,fill,oval);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function compass(g,ink,light,points=16){
  g.save();
  for(const [r,width] of [[230,3],[216,9],[192,2],[103,5],[98,2]]){
    g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.lineWidth=width;g.strokeStyle=ink;g.stroke();
  }
  for(let i=0;i<72;i++){
    g.rotate(Math.PI/36);g.fillStyle=ink;g.fillRect(-1,195,2,i%3?7:14);
  }
  for(let i=0;i<points;i++){
    g.rotate(2*Math.PI/points);
    const h=i%2===0?128:i%4===1?172:252,w=i%2?24:14;
    for(const s of [-1,1]){
      g.fillStyle=s===1?ink:light;
      g.beginPath();g.moveTo(0,0);g.lineTo(s*w,68);g.lineTo(0,h);g.fill();
    }
  }
  g.restore();
}
function planks(g,r,line,fill,oval){
  g.fillStyle='#70432f';g.fillRect(0,0,2160,1296);
  for(let y=0;y<1296;y+=54){
    for(let x=-Math.floor(r()*372);x<2160;){
      const w=Math.floor(295+r()*250);
      g.save();g.translate(x,y);
      g.fillStyle=['#b47e50','#bf8a59','#c59565','#b7875d','#c59159','#b88752'][Math.floor(r()*6)];
      g.fillRect(1,1,w-2,52);
      g.fillStyle='#ffe5a88c';g.fillRect(1,1,w-2,2);
      g.fillStyle='#763e282f';g.fillRect(1,48,w-2,5);
      const k=w*(.27+r()*.5);
      for(let i=0;i<18;i++){
        const v=4+r()*42,u=4+r()*(w-40);
        const a=Math.min(w-u-4,14+r()*190);
        fill(i%3?'#723e242b':'#ffdc9636',u,v,u+a*.42,v-r()*2,u+a,v+1,u+a*.52,v+r()*2);
      }
      for(const s of [10,w-10])for(const v of [11,42]){
        oval(s,v+1.6,2.8,2.8,'#ffdfa999');oval(s,v,2.6,2.6,'#694a3b');
        oval(s,v-1,1.35,.8,'#c5926b');
      }
      if(r()>.55){
        oval(k,27,13,4,'#76412544');oval(k,27,7,2.8,'#6f412f77');
        for(const s of [1,-1])line('#864d3080',1,k-60,27+s*2,k-7,27+s*7,k+9,27+s*7,k+80,27+s*2);
      }
      if(r()>.4)fill('#56382e88',1,20,16,21,29,18,63,20,32,20,16,24,1,23);
      g.restore();x+=w;
    }
  }
  g.save();g.translate(1080,648);
  compass(g,'#5a352e69','#ffe3a380');
  g.restore();
}
function stone(g,r,line,fill,oval){
  g.fillStyle='#946449';g.fillRect(0,0,2160,1296);
  for(let y=0;y<1296;y+=108)for(let x=y%216?-72:0;x<2160;x+=144){
    const a=r()*11;
    fill(r()>.45?'#d8ae77':'#e2be86',x+2,y+2,x+143,y+2,x+143,y+98,x+136,y+107,x+a,y+107,x+1,y+100);
    line('#ffecb4',3,x+5,y+3,x+140,y+3);
    for(let j=0;j<7;j++)oval(x+r()*142,y+r()*105,2+r()*8,r()*4,'#a4693724');
    if(r()<.3)line('#af8256',1.5,x,y+63,x+28,y+58,x+32,y+46,x+47,y+37);
  }
  g.save();g.translate(1080,812);
  compass(g,'#863c26a0','#256678ad',12);
  g.restore();
  for(const x of [120,2040])for(let y=0;y<1296;y+=64){
    fill('#286475b0',x-19,y+32,x,y,x+19,y+32,x,y+64);
    fill('#ffe095',x-9,y+32,x,y+15,x+9,y+32,x,y+49);
  }
}
function snow(g,r,line,fill,oval){
  g.fillStyle='#d3e3f4';g.fillRect(0,0,2160,1296);
  for(let i=0;i<780;i++){
    const x=r()*2160,y=r()*1296,w=22+r()*170,h=3+r()*28;
    oval(x,y,w,h,'#a5c4e332');oval(x-6,y-5,w,h,'#f7ffff66');
    if(i%4===0)fill('#fff',x-5,y,x,y-8,x+4,y,x,y+8);
    if(i%5===0)oval(x,y,5,2,'#f1a2be90');
  }
  for(let i=0;i<22;i++){
    const x=r()*2160,y=r()*1296;
    line('#85aacf99',2,x,y,x+40,y-18,x+73,y-11,x+125,y-45);
    line('#a6b9df',1.4,x+73,y-11,x+80,y+22,x+110,y+28);
  }
}
export function floorPainting(group,kind,layout){
  const map=canvas(2160,1296,(g,r,line,fill,oval)=>{
    ({ship:planks,stone,snow})[kind](g,r,line,fill,oval);
    for(let i=0;i<15000;i++)oval(r()*2160,r()*1296,1+r()*3,r()+.2,i%2?'#ffeccc40':'#40253a18');
    // Baked contact shade under the fixed platform footprints.
    for(const d of layout.platforms){
      const x=(d.x-d.w/2+18)*60,y=(d.z-d.d/2+10.8)*60;
      g.shadowColor='#25203899';g.shadowBlur=30;g.fillStyle='#30192e44';g.fillRect(x,y,d.w*60,d.d*60);
    }
    g.shadowBlur=0;
    for(let i=0;i<6;i++){
      g.lineWidth=25;g.strokeStyle='#32244112';g.strokeRect(i*11,i*11,2160-i*22,1296-i*22);
    }
  });
  const plane=new T.Mesh(new T.PlaneGeometry(36,21.6),new T.MeshLambertMaterial({map,color:kind==='snow'?'#dce6f6':'#e5dbd3'}));
  plane.rotation.x=-Math.PI/2;plane.position.y=.058;plane.receiveShadow=true;
  plane.name=kind+'-painting';group.add(plane);
}

function panel(w,h,map,parent,x,y,z){
  const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  plane.position.set(x,y,z);parent.add(plane);return plane;
}
export function palaceMural(parent){
  const map=canvas(1600,500,(g,r,line,fill,oval)=>{
    g.fillStyle='#edc581';g.fillRect(0,0,1600,500);
    for(let i=0;i<340;i++){
      g.fillStyle=i%2?'#a25d3216':'#ffffe81b';
      g.fillRect(Math.floor(38*r())*44,Math.floor(24*r())*21,42,19);
    }
    for(const y of [14,438]){
      g.fillStyle='#23626a';g.fillRect(0,y,1600,44);
      for(let i=0;i<1600;i+=40){
        fill('#40a89c',i,y+22,i+20,y+2,i+40,y+22,i+20,y+42);
        oval(i+20,y+22,5,5,'#ffe588');
      }
      line('#a5693e',6,0,y+48,1600,y+48);
    }
    for(let x=200;x<1600;x+=400){
      for(const [w,y,col] of [[80,122,'#c28b50'],[77,114,'#ffedac'],[63,136,'#88492f'],[56,146,'#374556']]){
        g.fillStyle=col;g.beginPath();g.moveTo(x-w,395);
        g.lineTo(x-w,247);g.quadraticCurveTo(x-w,y+42,x,y);
        g.quadraticCurveTo(x+w,y+42,x+w,247);g.lineTo(x+w,395);g.fill();
      }
      for(const d of [-30,0,30])line('#e7ac62',6,x+d,190,x+d,390);
      line('#ffdf94',16,x-94,390,x+94,390);
    }
    for(const x of [400,800,1200]){
      for(const s of [-1,1])fill(s===1?'#206475':'#277f86',x,54,x+s*57,54,x+s*57,265,x,326);
      line('#ffd883',6,x-49,56,x-49,261,x,313,x+49,261,x+49,56);
      fill('#ffd883',x,116,x+30,192,x,266,x-30,192);
      fill('#d76938',x,156,x+14,192,x,228,x-14,192);
    }
  });
  panel(16,5,map,parent,0,2.5,1.51);
}
export function stern(d,deck){
  const map=canvas(1792,96,(g,r,line,fill,oval)=>{
    g.fillStyle='#633528';g.fillRect(0,0,1792,96);
    for(let i=0;i<6;i++){
      const y=i*16;line('#361e20',2,0,y,1792,y);line('#b67b48',1,0,y+2,1792,y+2);
      for(let j=0;j<95;j++){const x=r()*1792;oval(x,y+r()*16,10+r()*42,1,'#ffc07015');}
    }
    for(let i=0;i<14;i++){
      const x=i*128+64;
      oval(x,46,22,22,'#30232b');oval(x,46,20,20,'#c58438');oval(x,44,18,18,'#ffd684');
      oval(x,46,15,15,'#573429');oval(x,46,13,13,'#1a384c');
      fill('#76bbce',x-12,46,x-8,37,x+3,34,x-10,52);
      fill('#477692',x+12,44,x+10,53,x,58,x-6,57);
      g.fillStyle='#38232a';g.fillRect(x-64,0,10,96);g.fillStyle='#9a5b2c';g.fillRect(x-62,0,6,96);
      for(const y of [13,82])oval(x-59,y,2,2,'#ecb757');
    }
    for(const y of [6,87])line('#e7af54',3,0,y,1792,y);
  });
  panel(deck.w,deck.top,map,d,0,deck.top/2,deck.d/2+.024);
}
let crateSkin;
export function cargo(crate){
  if(!crateSkin){
    const map=canvas(256,256,(g,r,line,fill,oval)=>{
      g.fillStyle='#ad6435';g.fillRect(0,0,256,256);
      for(let x=0;x<256;x+=51){
        line('#60371f',5,x,0,x,256);line('#ffcf72',3,x+4,0,x+4,256);
        for(let j=0;j<14;j++){const a=x+r()*48,b=r()*256;fill('#5b332542',a,b,a+2,b+88,a+5,b+20);}
      }
      for(const x of [0,223]){
        g.fillStyle='#374454';g.fillRect(x,0,33,256);
        for(const y of [56,198]){oval(x+16,y,8,8,'#20202d');oval(x+16,y-2,6,6,'#efc979');}
      }
    });
    crateSkin=new T.MeshLambertMaterial({map});
  }
  crate.children[0].material=crateSkin;crate.children[0].userData.shared=true;
}

export function seaside(g,anim,ship){
  // Pennants follow a slack rope. Only their free corners move.
  const flags=[],cord=[];
  for(let i=0;i<=28;i++){
    const x=i-14,y=6.55-1.85*(1-x*x/196);
    cord.push(new T.Vector3(x,y,-11.38));
    if(i%2||!i||i===28)continue;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute([-.46,0,0,.46,0,0,0,-.82,.1],3));
    const m=new T.Mesh(geo,new T.MeshBasicMaterial({color:['#ce4b39','#1a728a','#fac259','#f5ebcb'][i/2%4],side:T.DoubleSide}));
    m.position.set(x,y,-11.38);m.rotation.z=x*.019;flags.push(m);g.add(m);
  }
  g.add(new T.Line(new T.BufferGeometry().setFromPoints(cord),new T.LineBasicMaterial({color:'#3f3034'})));
  for(const x of [-14,14])cylinder(.065,.09,6.7,'#714832',g,x,3.35,-11.38,7);
  const gulls=[];
  for(let i=0;i<5;i++){
    const gull=new T.Group();g.add(gull);gulls.push(gull);
    for(const side of [-1,1]){
      const w=new T.BufferGeometry();
      w.setAttribute('position',new T.Float32BufferAttribute([0,0,0,side*.53,.27,.05,side*.31,.035,.05,side*.81,.16,0],3));
      w.setIndex([0,1,2,2,1,3]);gull.add(new T.Mesh(w,new T.MeshBasicMaterial({color:'#fffcef',side:T.DoubleSide})));
    }
  }
  const canvasSail=canvas(384,320,(ctx,r,line,fill)=>{
    ctx.fillStyle='#f4e0b5';ctx.fillRect(0,0,384,320);
    for(let x=0;x<385;x+=48)line('#cbc09b',3,x,0,x,320);
    ctx.translate(192,160);ctx.scale(.56,.56);compass(ctx,'#b3422d','#236079',8);
  });
  const sail=panel(5,4,canvasSail,ship,0,6,.1);sail.material.side=T.DoubleSide;
  sail.geometry.dispose();sail.geometry=new T.PlaneGeometry(5,4,12,8);
  const a=sail.geometry.attributes.position;
  anim.push(time=>{
    flags.forEach((m,i)=>m.rotation.x=.28+.24*Math.sin(time*3+i*.68));
    gulls.forEach((m,i)=>{
      m.position.set(((time*2.6+7+i*2)%76)-38,7.6+.74*Math.sin(time*.6+i),-17-i*2);
      m.children.forEach((wing,j)=>wing.rotation.z=(j?1:-1)*.48*Math.sin(5*time+i));
    });
    for(let i=0;i<a.count;i++)a.setZ(i,(1-a.getY(i)**2/4)*(.54+.1*Math.sin(time*2+a.getX(i))));
    a.needsUpdate=true;
    ship.position.x=19+6*Math.sin(time*.12);
  });
}
export function facade(g,w,h,x,snowy){
  const map=canvas(384,384,(ctx,r,line,fill,oval)=>{
    for(let i=0;i<66;i++)oval(r()*384,r()*384,r()*23,2+r()*7,'#77332217');
    for(const v of [0,18,356,374])line('#6d4237',9,v,0,v,384);
    for(const y of [15,154,325])line('#825031',10,0,y,384,y);
    for(const v of [88,276]){
      ctx.fillStyle='#533734';ctx.fillRect(v-16,38,70,100);
      ctx.fillStyle=snowy?'#ffdb70':'#396682';ctx.fillRect(v-10,44,58,88);
      fill('#fff9bd70',v-10,45,v+32,45,v-10,99);
      line('#fff3cf',5,v+18,44,v+18,132);line('#fff3cf',5,v-10,86,v+48,86);
      line('#fff8ce',9,v-22,138,v+60,138);
    }
    for(let i=0;i<16;i++){
      const u=i*24;ctx.fillStyle=i%2?'#fff1c7':snowy?'#37729a':'#b84435';
      ctx.fillRect(u,157,24,39);oval(u+12,196,12,8,ctx.fillStyle);
    }
  });
  panel(w,h,map,g,x,h/2,-11.685);
}
export function shadowDisk(root){
  const map=canvas(96,96,g=>{
    const grad=g.createRadialGradient(48,48,3,48,48,47);
    grad.addColorStop(0,'#20132de0');grad.addColorStop(.5,'#291d4390');grad.addColorStop(1,'#32214400');
    g.fillStyle=grad;g.fillRect(0,0,96,96);
  });
  const m=panel(2.45,1.65,map,root,0,.085,0);m.rotation.x=-Math.PI/2;
  return m;
}
