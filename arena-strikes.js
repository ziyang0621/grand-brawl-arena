// One vertex-coloured mesh per swing. Local +X follows the fighter,
// +Z crosses the attack line. Thick strokes taper at both ends.
import * as T from './vendor/three.module.js';
import {attackPhase} from './arena-posing.js';

export const styles={
  swordsman:['#ff4328','#ffbd42'],guardian:['#0972d4','#50ecff'],
  cook:['#ed2813','#ff9c19'],brawler:['#ff7633','#ffe598'],
  gunner:['#e45123','#ffdc52'],stormcaller:['#4b47ef','#7dfaff']
};

export function strikeWindow(p){
  if(!p.attackTime||p.grabbedBy!=null||p.hp<=0||p.attackType==='grab')return false;
  const {phase,contact}=attackPhase(p);
  if(p.char==='cook'&&p.attackType==='heavy')return p.attackTime<=.55&&p.attackTime>.11;
  return phase>=contact-.12&&phase<=contact+.27;
}

export function strikeMesh(p){
  const type=p.attackType,c=p.char;
  const [ink,gold]=p.weapon==='sword'?['#ff8600','#ffed53']:styles[c];
  const v=[],colors=[],indices=[];
  const add=(pt,color)=>{
    v.push(...pt);
    colors.push(color.r,color.g,color.b);
  };
  function stroke(path,width,color,n=24,side=[0,1,0]){
    const col=new T.Color(color);
    for(let i=0;i<=n;i++){
      const u=i/n,pt=path(u),k=width*Math.sin(Math.PI*u)**.66;
      const idx=v.length/3;
      add(pt,col);
      add(pt.map((x,j)=>x+side[j]*k),col);
      if(i)indices.push(idx-2,idx-1,idx,idx,idx-1,idx+1);
    }
  }
  const vertical=type==='upper'||type==='slam';
  const finisher=p.combo===2||type==='heavy';
  const dir=(p.combo===1||type==='slam')?-1:1;
  const sweep=(r,tilt,lift,w,color)=>{
    stroke(u=>{
      const a=(u-.5)*2.45*dir;
      return [r*Math.cos(a),lift+r*Math.sin(a)*tilt,r*Math.sin(a)*(vertical?.12:.84)];
    },w,color,32,vertical?[1,0,0]:[.15,1,0]);
  };
  function ring(x,r,color,width=.09){
    stroke(u=>[x+.43*r*Math.cos(u*6.28),r*Math.sin(u*6.28),r*Math.cos(u*6.28)],width,color,32,[1,.25,.1]);
  }
  function jet(x,y,z,len,width,color){
    stroke(u=>[x+u*len,y*(1-u*.8),z*(1-u*.8)],width,color,8);
  }
  if(c==='swordsman'){
    const slope=vertical?.89:.32*dir;
    sweep(2.1,slope,-.11,.28,ink);
    sweep(2.15,slope,-.01,.21,gold);
    sweep(2.18,slope,.08,.095,'#fffbea');
    sweep(1.78,slope,-.21,.045,'#ffde94');
    if(finisher&&!vertical)sweep(2.03,-slope,.07,.12,'#fff3a9');
  }else if(c==='guardian'){
    for(let i=0;i<3;i++)ring(1.39+i*.25,.96-.17*i,[ink,gold,'#ebffff'][i],.16-i*.035);
    for(const y of [-.54,0,.54])jet(.39,y,.18,1.51,.07,gold);
  }else if(c==='brawler'){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;jet(.25+i%3*.18,.64*Math.sin(a),.62*Math.cos(a),1.43,.09,i%2?gold:'#fff3cd');
    }
    ring(1.47,.58,ink,.18);ring(1.6,.56,'#fffcee',.12);ring(1.85,.4,gold);
  }else if(c==='cook'){
    for(let i=0;i<9;i++){
      const a=dir*(i-4)*.235;
      stroke(u=>[(1.5+.42*u+.17*Math.sin(u*7+i*.5))*Math.cos(a),.81*u*u+.39*Math.sin(i*2)*u-.37,1.67*Math.sin(a)-.42*(1-u)],.27,i%2?gold:ink,12);
    }
    for(let i=0;i<12;i++){
      const a=i*2.4;
      stroke(u=>[1.58+.55*Math.cos(a)+.13*u,.26+.53*Math.sin(5*a)+.22*u,Math.sin(a)],.066,i%2?'#ffe364':gold,5,[1,.2,0]);
    }
    sweep(1.89,vertical?.78:.17,-.31,.35,ink);
    sweep(1.94,vertical?.78:.17,-.24,.27,gold);
    sweep(1.97,vertical?.78:.17,-.17,.13,'#fff9b1');
  }else if(c==='gunner'){
    for(let j=0;j<9;j++){
      const a=j*2.4;
      stroke(u=>[1.25+u*(j%3===0?1.58:.92),.68*Math.sin(a)*u,.65*Math.cos(a)*u],.24,j%2?ink:gold,6);
    }
    jet(1.18,-.19,0,1.3,.4,'#ffffcf');
  }else{
    for(let j=0;j<4;j++){
      const path=u=>[.53+u*1.92,.47*Math.sin(j*2+u*4)+.21*Math.cos(43*u+7*j),.45*Math.cos(j*2+u*4)];
      stroke(path,.155,ink,11);stroke(path,.083,gold,11);stroke(path,.04,'#fffef3',11);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,depthWrite:false,forceSinglePass:true});
  const mesh=new T.Mesh(geo,mat);
  mesh.name='swing-'+c;
  mesh.position.set(p.x,p.y+(c==='brawler'?1.52:c==='cook'?1.42:1.86),p.z);
  mesh.rotation.order='YXZ';mesh.rotation.y=-Math.atan2(p.fz,p.fx);
  if(vertical&&c!=='swordsman'&&c!=='cook')mesh.rotation.z=dir*.44;
  mesh.renderOrder=3;
  return mesh;
}

export function swing(scene,effects,state,p,quiet){
  const at=p.attackTime;
  if(!at||at>state.left+.001||state.kind!==p.attackType){
    state.shown=false;state.kind=p.attackType;
  }
  state.left=at;
  if(state.shown||!strikeWindow(p))return;
  state.shown=true;
  const m=strikeMesh(p);
  scene.add(m);
  const spin=p.char==='cook'&&p.attackType==='heavy';
  const life=quiet?.12:spin?.41:.23;
  effects.push({m,life,max:life,stroke:true,owner:p.id,spin:spin&&!quiet,op:quiet?.5:1});
}

// A single effect for the actual hard freeze event. Frost slow alone
// keeps the feet and hands free, so movement remains legible.
export function icePrism(scene,effects,p){
  const geo=new T.IcosahedronGeometry(1,0);
  const a=geo.attributes.position,base=new T.Color('#39bfff'),top=new T.Color('#f6ffff'),colors=[];
  for(let i=0;i<a.count;i++){
    const c=base.clone().lerp(top,.5+.5*a.getY(i));
    colors.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
  m.position.set(p.x,p.y+1.57,p.z);m.scale.set(1.55,2.38,1.45);
  scene.add(m);effects.push({m,life:.88,max:.88,op:.47,fadeSlow:true});
}
