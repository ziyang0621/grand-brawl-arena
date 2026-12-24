// With npm start running, node tools/render-portraits.mjs [port] [output-dir].
// The normal and four reactive HUD portraits use the same skinned models,
// head proportions, ink pass and expression painter as the arena.
import {mkdtempSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';

async function render(){
  window.requestAnimationFrame=()=>0;
  const T=await import('./vendor/three.module.js');
  const {loadGlbModel,instantiate}=await import('./arena-glb.js');
  const {configureTripo,TRIPO_CHARS}=await import('./arena-tripo.js');
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  const scene=new T.Scene();
  scene.add(new T.HemisphereLight('#fff6dc','#5f8aa0',1.5));
  const sun=new T.DirectionalLight('#fff3d6',2.1);
  sun.position.set(-10,22,14);scene.add(sun);
  const framing={
    swordsman:[1.45,3.10,.34],brawler:[1.84,2.59,.32],guardian:[1.26,3.17,.36],
    gunner:[1.74,2.76,.32],cook:[1.19,3.28,-.31],stormcaller:[1.48,3.08,-.26]
  };
  const expressions={
    normal:{},hurt:{eyes:'hurt',mouth:'shout'},fierce:{mouth:'grit',brows:'angry'},
    sweat:{brows:'sad',mouth:'frown',tear:true},happy:{eyes:'closed',mouth:'grin',blush:true}
  };
  const out={};
  for(const [id,[size,height,yaw]] of Object.entries(framing)){
    const cfg=TRIPO_CHARS[id];
    const g=instantiate(await loadGlbModel(cfg.url),{ink:.0034,preserveMaterials:true,inkSkip:n=>/^Tripo(Eyes|Blush|Brow|Mouth|Tear)/.test(n)});
    configureTripo(g,cfg);
    const pivot=new T.Group();pivot.add(g.root);scene.add(pivot);pivot.rotation.y=yaw;
    g.pose('idle',0);
    for(const n of ['TripoStaff','TripoPistol','TripoBuckler','TripoCutlass']){
      const weapon=g.root.getObjectByName(n);if(weapon)weapon.visible=false;
    }
    const cam=new T.OrthographicCamera(-size/2,size/2,size/2,-size/2,.01,50);
    cam.position.set(0,height+.06,8);cam.lookAt(0,height,0);
    for(const [key,expression] of Object.entries(expressions)){
      const name='tripo-'+(id==='swordsman'?'pirate':id)+(key==='normal'?'':'-'+key);
      const res=key==='normal'?512:256;
      renderer.setSize(res,res);g.drawFace(expression);renderer.render(scene,cam);
      out[name]=renderer.domElement.toDataURL().split(',')[1];
    }
    scene.remove(pivot);g.disposePortrait();
  }
  renderer.dispose();return out;
}

const temp=mkdtempSync(join(tmpdir(),'brawl-portraits-')),steps=join(temp,'frames.json');
const dir=process.argv[3]||'models/portraits';
const port=Number(process.argv[2])||4173;
writeFileSync(steps,JSON.stringify([{eval:'return ('+render.toString()+')()',portraits:true}]));
mkdirSync(dir,{recursive:true});
execFileSync(process.execPath,['tools/shoot.mjs','http://127.0.0.1:'+port+'/three-preview.html?tripo=1&debug',dir,'640','480',steps],{stdio:'inherit'});

