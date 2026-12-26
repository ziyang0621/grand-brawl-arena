// Rigid props use the exact attachment transform authored in Blender. Reconstruct
// its orthogonal frame from the first prism of the bind mesh. The replacement
// keeps the wrist weights, material slots and parent used by throws and VFX.
import * as T from './vendor/three.module.js';
import {mergeGeometries} from './vendor/addons/BufferGeometryUtils.js';
// The place of the guardian's buckler on his forearm, measured on the model: centre in the frame of the bone, and the turn from +z to its face.
export const BUCKLER={bone:'bone_32',at:[-.0572,.0863,-.0445],turn:[-.0068,-.8989,0,.4382],radius:.111};
const V=T.Vector3,cache=new WeakMap(),gold='#ffc146',brass='#aa5421',light='#fff2a0',dark='#262035';

function frame(source,name){
  const p=source.attributes.position,point=i=>new V().fromBufferAttribute(p,i);
  if(name==='TripoBuckler'){
    const origin=point(0),z=point(p.count-1).sub(origin).normalize();
    const x=point(24).sub(origin).normalize(),y=z.clone().cross(x).normalize();
    return new T.Matrix4().makeBasis(x,y,z).setPosition(origin);
  }
  const a=point(0),b=point(3),c=point(6),d=point(9),back=point(12);
  const x=b.clone().sub(a).normalize(),y=back.clone().sub(a).normalize();
  const start=a.clone().add(b).multiplyScalar(.5);
  const z=c.clone().add(d).multiplyScalar(.5).sub(start).normalize();
  const length={TripoStaff:.63,TripoPistol:.085,TripoCutlass:.077}[name];
  const base={TripoStaff:-.17,TripoPistol:-.085,TripoCutlass:-.055}[name];
  const scale=c.clone().add(d).multiplyScalar(.5).distanceTo(start)/length;
  const origin=start.addScaledVector(y,a.distanceTo(back)/2).addScaledVector(z,-base*scale);
  return new T.Matrix4().makeBasis(x,y,z).scale(new V(scale,scale,scale)).setPosition(origin);
}
function geometry(source,transform,build){
  if(cache.has(source))return cache.get(source);
  const parts=[];
  function add(shape,color,x=0,y=0,z=0){
    const g=shape.index?shape.toNonIndexed():shape;
    g.deleteAttribute('uv');g.translate(x,y,z);
    const rgb=new T.Color(color),n=g.attributes.position.count,colors=new Float32Array(n*3);
    for(let j=0;j<n;j++)rgb.toArray(colors,j*3);
    g.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(g);
  }
  function tube(start,end,r1,r2,col,n=12){
    add(new T.CylinderGeometry(r2,r1,end-start,n).rotateX(Math.PI/2),col,0,0,(start+end)/2);
  }
  function bead(x,y,z,r,col,sy=1,sz=1){
    add(new T.SphereGeometry(r,10,6).scale(1,sy,sz),col,x,y,z);
  }
  function plate(path,t,col,y=0){
    const shape=new T.Shape(path.map(p=>new T.Vector2(...p)));
    add(new T.ExtrudeGeometry(shape,{depth:t,bevelEnabled:false}).rotateX(Math.PI/2),col,0,t/2+y);
  }
  build({tube,bead,plate,add});
  const g=mergeGeometries(parts).applyMatrix4(transform),n=g.attributes.position.count;
  for(const key of ['skinIndex','skinWeight']){
    const src=source.attributes[key],data=new src.array.constructor(n*4);
    for(let i=0;i<n;i++)data.set(src.array.subarray(0,4),4*i);
    g.setAttribute(key,new T.BufferAttribute(data,4,src.normalized));
  }
  cache.set(source,g);
  return g;
}
function blade({plate},curved){
  const tip=curved?.389:.335;
  const edge=curved?[[-.016,.034],[.02,.034],[.024,.23],[.005,tip],[-.024,.301]]:[[-.017,.035],[.017,.035],[.017,.30],[0,tip],[-.017,.30]];
  plate(edge,.012,'#a2c7ed');
  for(const s of [-1,1]){
    plate([edge[0],[-.008,.035],[-.009,.28],edge[3],edge[4]],.001,'#f9ffff',s*.00635);
    plate([[.004,.035],[.012,.035],[.011,.23],[.002,.28]],.001,'#517591',s*.00635);
    plate([[-.006,.06],[0,.045],[.006,.06],[0,.08]],.001,gold,s*.007);
  }
}
const styles={
  TripoCutlass:{
    TripoGold({tube,bead,plate}){
      plate([[-.069,.041],[-.051,.017],[.043,.017],[.065,.006],[.058,.032],[-.048,.035]],.028,gold);
      tube(.016,.042,.031,.022,brass);tube(.035,.047,.026,.021,light);
      for(const s of [-1,1])bead(0,s*.024,.027,.012,'#00bccd');
      tube(-.074,-.049,.015,.02,gold);bead(0,0,-.069,.016,brass);
      for(let i=0;i<4;i++)tube(-.046+i*.016,-.043+i*.016,.014,.014,brass);
    },
    TripoLeather({tube}){tube(-.055,.024,.014,.013,dark);}
  },
  TripoPistol:{
    TripoGunmetal({tube,plate}){
      tube(-.012,.062,.038,.028,'#384560');tube(.06,.215,.025,.021,'#536483');
      tube(.211,.232,.014,.014,'#100f1c');
      plate([[-.02,.027],[-.06,.014],[-.069,-.012],[-.057,-.016],[-.045,.004],[-.02,.002]],.014,dark);
    },
    TripoGold({tube,bead,add}){
      tube(.05,.075,.032,.027,gold);tube(.18,.20,.025,.027,brass);
      tube(.20,.23,.031,.035,gold);tube(.223,.23,.036,.036,light);
      for(const s of [-1,1])bead(0,.035*s,.022,.017,gold,.6);
      add(new T.TorusGeometry(.029,.004,5,12).rotateX(Math.PI/2),gold,.039,0,.014);
      tube(-.093,-.078,.031,.026,gold);
    },
    TripoWood({tube}){tube(-.084,.006,.029,.032,'#733026',8);}
  },
  TripoStaff:{
    TripoWood({tube}){tube(-.173,.45,.014,.011,'#5b2854');tube(.115,.411,.014,.012,'#169bbc');},
    TripoGold({tube,bead,add}){
      for(const z of [-.18,-.14,.09,.12,.38,.41])tube(z,z+.016,.018,.021,gold);
      tube(.42,.462,.025,.012,brass);
      for(let i=0;i<2;i++)add(new T.TorusGeometry(.073,.008,6,24).rotateY(Math.PI/2*i),gold,0,0,.515);
      bead(0,0,.515,.042,'#31e6ff',1,1.22);
      for(let j=0;j<4;j++)bead(Math.sin(j*Math.PI/2)*.073,Math.cos(j*Math.PI/2)*.073,.515,.012,light);
      tube(.583,.622,.019,0,light);
    }
  },
  TripoBuckler:{
    TripoShield({tube,bead,add}){
      tube(0,.017,.102,.101,'#152957',28);tube(.017,.029,.097,.067,'#284680',28);
      tube(.029,.032,.07,.061,'#16315e',28);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        add(new T.ConeGeometry(.014,i%2?.047:.07,4).rotateZ(a),i%2?brass:gold,-Math.sin(a)*.037,Math.cos(a)*.037,.034);
      }
      bead(0,0,.038,.027,gold,1,.5);bead(0,0,.048,.016,'#3de9ef',1,.6);
    },
    TripoShieldRim({tube,bead,add}){
      for(const [r,z] of [[.098,.016],[.073,.028]])add(new T.TorusGeometry(r,.005,6,28),gold,0,0,z);
      for(let i=0;i<12;i++)bead(.087*Math.cos(i*Math.PI/6),.087*Math.sin(i*Math.PI/6),.024,.005,light);
    }
  }
};
export function equip(g,cfg){
  for(const [name,design] of Object.entries(styles)){
    const group=g.root.getObjectByName(name);if(!group)continue;
    const parts=group.children.filter(o=>o.isSkinnedMesh&&!o.userData.ink);
    const basis=parts.find(o=>['TripoLeather','TripoWood','TripoShield'].includes(o.material.name));
    if(!basis)continue;
    const transform=frame(basis.geometry,name);
    for(const part of parts){
      const slot=part.material.name;
      const make=slot==='TripoSteel'?p=>blade(p,cfg.url.includes('pirate')):design[slot];
      if(!make)continue;
      const source=part.geometry;
      part.geometry=geometry(source,transform,make);
      const shell=group.children.find(o=>o.userData.ink&&o.geometry===source);
      if(shell)shell.geometry=part.geometry;
      part.material=new T.MeshStandardMaterial({name:slot,vertexColors:true,roughness:.48,metalness:.08});
    }
  }
}
