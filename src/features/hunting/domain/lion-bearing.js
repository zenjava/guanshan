// Signed heading in the camera's horizontal plane. A right turn is positive
// on the dial, including when the viewer looks south across the terrain.
export function lionBearing(result,origin,view,animals) {
  let nearest=Infinity,x=0,z=0;
  for(const a of animals){
    if(a.kind!=='lion'||!a.alive)continue;
    const dx=a.position.x-origin.x,dz=a.position.z-origin.z;
    const d=dx*dx+dz*dz;
    if(d<nearest){nearest=d;x=dx;z=dz}
  }
  if(!Number.isFinite(nearest))return null;
  result.metres=Math.round(Math.sqrt(nearest));
  if(view.x*view.x+view.z*view.z>1e-7){
    result.angle=Math.round(Math.atan2(view.x*z-view.z*x,view.x*x+view.z*z)*180/Math.PI);
  }
  return result;
}
