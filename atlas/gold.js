import {Group} from 'three';
import {visibility} from './statue-visibility.js';
import {kit} from './mesh.js';
import {castFinish} from './gold-face-metal.js';
import {sculpt as guanyin} from './guanyin.js';
import {sculpt as puxian} from './puxian.js';
import {sculpt as dizang} from './dizang.js';
import {sculpt as wenshu} from './wenshu.js';

const sculpt=[guanyin,puxian,dizang,wenshu];
const gold=castFinish(),foot=12;
const dayuan=Object.assign(castFinish(),{metalness:.736,roughness:.458});
const supports=['海莲座','六牙白象座','大愿莲座与锡杖','青狮莲座与背光'];

// Each monument owns its stance, garment, gestures, headdress and pedestal.
// The support kit uses the court datum and may include a staff, lions or
// a nimbus beyond the physical height of the standing figure.
function ambient(kind,image,support){
  const data=visibility[['putuo','emei','jiuhua','wutai'][kind]];
  const a=image.geometry.attributes.color,b=support.geometry.attributes.color;
  if(!data||data.count!==a.count+b.count)return;
  let j=0;
  const packed=atob(data.data);
  for(const {array:rgb} of [a,b]){
    for(let i=0;i<rgb.length;i+=3,j++){
      const v=((packed.charCodeAt(j>>1)>>(4*(j&1)))&15)/15;
      const intensity=.24+.76*v;
      rgb[i]*=intensity;rgb[i+1]*=intensity*(.929+.071*v);rgb[i+2]*=intensity*(.864+.136*v);
    }
  }
}
export function makeGold(parent,p,detail=false){
  const root=new Group();
  root.name=p.saint+' · '+(detail?'近景金身':'远景金身');
  root.position.z=-26;
  const body=kit(),base=kit();
  const centerY=sculpt[p.kind](body,base,p,detail);
  const finish=p.kind===2?dayuan:gold;
  const image=body.make(finish,p.saint+' · 百米立像',root);
  const geometry=image.geometry;
  geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox;
  const y0=min.y,scale=100/(max.y-y0);
  // Uniform scaling does not affect normals. Bake the two adjustments in
  // one pass to avoid repeated bound and normal recomputations on arrival.
  const xyz=geometry.attributes.position.array;
  for(let i=0;i<xyz.length;i+=3){
    xyz[i]*=scale;
    xyz[i+1]=(xyz[i+1]-y0)*scale;
    xyz[i+2]*=scale;
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  image.position.y=foot;
  const top=foot+geometry.boundingBox.max.y;
  const height=top-foot;
  image.userData.goldHeight=height;
  const support=base.make(finish,supports[p.kind],root);
  if(detail)ambient(p.kind,image,support);
  parent.add(root);
  const faceY=foot+(centerY-y0)*scale;
  const triangles=(geometry.index.count+support.geometry.index.count)/3;
  return {height,foot,top,faceY,triangles};
}

