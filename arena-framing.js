// Frame the heads and feet separately. Perspective makes the closer
// fighter larger. The upstage fighter also needs room below the HUD.
export function battleFrame(fighters,aspect,fov,duel){
  const xs=fighters.map(f=>f.x),zs=fighters.map(f=>f.z);
  const mid=v=>(Math.max(...v)+Math.min(...v))*.5;
  // Lead the ascent slightly to compensate for the camera's easing.
  const predicted=f=>f.y+Math.max(0,(f.vy||0)-1.6)*.14;
  const x=mid(xs),z=mid(zs),high=Math.max(...fighters.map(predicted),0);
  const y=1.83+Math.max(0,Math.min(...fighters.map(f=>f.y)))*.37+Math.max(0,high-1)*.38;
  const h=Math.tan(fov*Math.PI/360),s=duel?.264:.45,c=Math.sqrt(1-s*s);
  let d=duel?14.3:20.5;
  for(const f of fighters){
    for(const height of [Math.max(0,f.y)-.25,Math.max(0,predicted(f))+(f.grabbedTarget!=null?5.6:3.64)]){
      const dy=height-y,dz=f.z-z,up=c*dy-s*dz,depth=c*dz+s*dy;
      d=Math.max(d,depth+(Math.abs(f.x-x)+2.12)/(.86*h*aspect),depth+Math.abs(up)/(h*(up>0?.68:.85)));
    }
  }
  return {x,y,z,d};
}
