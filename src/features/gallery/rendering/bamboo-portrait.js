// Find a mature culm by the open path. Use the fifth raised sheath ring
// at rest, including the individual lean and bow from spring-bamboo-stand.
export function bambooPortrait(scene,site,lens) {
  const hill=scene?.children.find(o=>o.name==='四川竹海 · 层峦')?.geometry;
  if(!hill)return;
  const {basePoint,habit,traits}=hill.attributes;
  let best=-Infinity,selected;
  for(let i=0;i<hill.instanceCount;i++){
    const dx=site.eye[0]-basePoint.getX(i),dz=site.eye[2]-basePoint.getZ(i);
    const d=dx*dx+dz*dz;
    if(d>26||d<1)continue;
    const radius=habit.getZ(i),spin=traits.getX(i),h=basePoint.getW(i);
    const t=(1.75+.046*Math.sin(1.75*1.62+spin))/16;
    const y=basePoint.getY(i)+t*h;
    const score=radius*12-.065*d-.52*Math.abs(y-site.eye[1])+.14*traits.getY(i);
    if(score<=best)continue;
    const bow=((.22+.48*habit.getW(i))*Math.sin(Math.PI*t)+.087*Math.sin(7.25*t))*h/16;
    const lean=(.11+.89*t)*t;
    const x=basePoint.getX(i)+lean*habit.getX(i)+Math.cos(spin)*bow;
    const z=basePoint.getZ(i)+lean*habit.getY(i)+Math.sin(spin)*bow;
    const u=dx/Math.sqrt(d),v=dz/Math.sqrt(d);
    selected=lens([x+u*(radius+.55),y-.08,z+v*(radius+.55)],
      [x+u*radius,y,z+v*radius],40);
    best=score;
  }
  return selected;
}
