import {Group} from 'three';
import {sculpture} from './art-data.js';
import {kit} from './mesh.js';
import {jinding} from './jinding.js';
import {shuxiang} from './shuxiang.js';
import {dayuanBase,putuoBase} from './statue-plinths.js';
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
function ambient(kind,image,support,reference){
  const data=sculpture.visibility[(reference?'reference-':'')+['putuo','emei','jiuhua','wutai'][kind]];
  const a=image.geometry.attributes.color,b=support.geometry.attributes.color;
  if(!data||data.count!==a.count+b.count)return;
  let j=0;
  const packed=data.data instanceof Uint8Array?data.data:Uint8Array.from(atob(data.data),c=>c.charCodeAt(0));
  for(const {array:rgb} of [a,b]){
    for(let i=0;i<rgb.length;i+=3,j++){
      const v=((packed[j>>1]>>(4*(j&1)))&15)/15;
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
  const ref=!!p.reference;
  const fig=ref?[guanyin,jinding,dizang,shuxiang][p.kind]:sculpt[p.kind];
  const centerY=fig(body,base,p,detail);
  const finish=p.kind===2?dayuan:gold;
  const image=body.make(finish,p.saint+(ref?' · 实景造型':' · 百米立像'),root);
  const geometry=image.geometry;
  geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox;
  // Reference plates use a common 100-unit view box. Wutai's flame
  // screen and Jiuhua's staff extend above the iconographic datum.
  const riding=ref&&(p.kind===1||p.kind===3);
  const zero=ref?[1500/33,0,1500/99,0][p.kind]:foot;
  const y0=riding?0:min.y,scale=riding?1:(ref?(100-zero):100)/(max.y-y0);
  if(ref&&p.kind===0)putuoBase(base,detail);
  if(ref&&p.kind===2)dayuanBase(base,detail,scale,zero);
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
  image.position.y=zero;
  const top=zero+geometry.boundingBox.max.y;
  const height=top-(riding?geometry.boundingBox.min.y:zero);
  image.userData.goldHeight=height;
  const support=base.make(finish,supports[p.kind],root);
  if(detail)ambient(p.kind,image,support,ref);
  parent.add(root);
  const faceY=zero+(centerY-y0)*scale;
  const triangles=(geometry.index.count+support.geometry.index.count)/3;
  const result={height,foot:riding?geometry.boundingBox.min.y:zero,top,faceY,triangles};
  if(ref){
    result.reference=true;
    result.metresPerUnit=[.33,.48,.99,9.87/top][p.kind];
    if(p.inWorld){
      root.scale.setScalar(result.metresPerUnit);
      root.position.y=.082;
      for(const key of ['foot','top','faceY','height'])result[key]*=result.metresPerUnit;
    }
  }
  return result;
}

