import { meadow } from '../../hunting/domain/wildlife-range.js';

// The fronds have several glTF variants and independent scale/tilt. Looking
// at the nearest root puts the lens inside the next plant on the embankment.
// Locate a visible crown in the *actual* planting instead. Resolve only when
// a low plant is visited, with no raycaster, rendering pass or live tracking.
const species = ['fern_02','shrub_02','shrub_03','grass_medium_02'];
const shapes = new WeakMap();
function shape(attr) {
  if(shapes.has(attr))return shapes.get(attr);
  let low=Infinity,high=-Infinity,r=0,x=0,z=0,n=0;
  const step=Math.max(1,Math.floor(attr.count/384));
  for(let i=0;i<attr.count;i+=step){
    low=Math.min(low,attr.getY(i));
    high=Math.max(high,attr.getY(i));
  }
  for(let i=0;i<attr.count;i+=step){
    if(attr.getY(i)<low+.42*(high-low))continue;
    const a=attr.getX(i),b=attr.getZ(i);
    x+=a;z+=b;n++;
    r=Math.max(r,a*a+b*b);
  }
  const result={x:x/n,z:z/n,y:low+.6*(high-low),r:Math.sqrt(r),h:high-low};
  shapes.set(attr,result);
  return result;
}

function planting(scene) {
  const plants=[];
  for(const mesh of scene.children){
    if(!mesh.userData?.frondBounds||!species.includes(mesh.name))continue;
    const m=mesh.instanceMatrix.array,form=shape(mesh.geometry.attributes.position);
    for(let j=0;j<m.length;j+=16){
      const X=m[j+12],Z=m[j+14];
      const bank=X>-22&&X<12&&Z>13&&Z<33;
      // Keep the secluded tall grass at the edge of the meadow available.
      if(!bank&&(X-meadow.x)**2+(Z-meadow.z)**2>26**2)continue;
      const h=Math.hypot(m[j+4],m[j+5],m[j+6])*form.h;
      const point=i=>m[j+12+i]+m[j+i]*form.x+m[j+4+i]*form.y+m[j+8+i]*form.z;
      const r=form.r*.5*(Math.hypot(m[j],m[j+1],m[j+2])+Math.hypot(m[j+8],m[j+9],m[j+10]));
      plants.push({id:mesh.name,x:point(0),y:point(1),z:point(2),r,h,X,Z,bank});
    }
  }
  return plants;
}

// Check the whole corridor to the wide camera, not just the centre ray of the
// close-up. A second, lower leaf or a shrub *behind* the subject is useful.
function score(p,neighbours,a,b,reach) {
  let space=.62,loss=0,near=0,back=0,silhouette=0;
  for(const q of neighbours){
    const dx=q.x-p.x,dz=q.z-p.z,along=dx*a+dz*b;
    const edge=Math.abs(dx*b-dz*a)-q.r*.82;
    const above=q.y+.42*q.h-p.y;
    if(along < -q.r*.64){
      if(edge<.27-along*.66&&above>-.28*p.h){
        if(along>-2*p.h)near+=.13;
        else back+=.08;
        if(edge<-.45*along&&above>-.36*along&&along<-p.h)silhouette=.32;
      }
      continue;
    }
    if(along>reach+q.r)continue;
    // Conservative clearance above the silhouette and to either side of it.
    const gap=Math.max(edge,Math.max(0,along-q.r*.55)*.41-above)/p.h;
    space=Math.min(space,gap);
    if(gap<.24)loss+=Math.min(2,.24-gap);
  }
  return Math.max(-1,space)-loss+Math.min(.24,near)+Math.min(.29,back)+silhouette;
}

function locate(plants,key) {
  const grass=key==='grass_medium_02',woody=key==='shrub_02';
  let best=-Infinity,winner;
  for(const p of plants){
    if(p.id!==key||p.h<(grass ? .22 : .42))continue;
    // The high embankment has separate, hand-planted turf. Its blades grow
    // through short fronds and the lower verge is flanked by a canola bed.
    if(p.bank&&(p.Z<18||p.Z>25||p.X< -19||p.X>9))continue;
    const reach=Math.max(3.12*p.h,2.4*p.r);
    const range=Math.max(reach+2.8,5.5);
    const neighbours=plants.filter(q=>q!==p&&Math.abs(q.x-p.x)<range&&Math.abs(q.z-p.z)<range);
    // Aim uphill at the village plantings, outwards at the meadow margin.
    const front=p.bank?0:Math.atan2(meadow.x-p.X,meadow.z-p.Z);
    const habitat=p.bank===woody ? .62 : 0;
    for(const turn of [0,.38,-.38,.76,-.76,1.14,-1.14]){
      const a=Math.sin(front+turn),b=Math.cos(front+turn);
      const value=score(p,neighbours,a,b,reach)+habitat+.12*p.h-.047*Math.abs(turn);
      if(value>best){best=value;winner={p,a,b,reach}}
    }
  }
  if(!winner)return;
  const {p,a,b,reach}=winner,{x,y,z,h,r}=p;
  const close=Math.max(h*(woody ? .78 : 1.08),r*.94);
  const view=(d,lift,offset,up,fov)=>({
    eye:[x+a*d,y+h*lift,z+b*d],target:[x+a*r*offset,y+h*up,z+b*r*offset],fov
  });
  const portrait=grass ? view(close,.18,.18,-.06,37) :
    woody ? view(close,.34,.18,.10,31) : view(close,.52,.18,.035,37);
  return {
    place:p.bank?null:'山间草甸',
    views:[
      portrait,
      view(.56*reach,.91,.06,-.075,44),
      view(reach,1.71,0,-.10,49)
    ]
  };
}

export function understoryViews(scene) {
  let plants;
  const resolved=new Map();
  return key=>{
    if(!scene||!species.includes(key))return;
    if(!resolved.has(key)){
      plants??=planting(scene);
      resolved.set(key,locate(plants,key));
      if(resolved.size===species.length)plants=null;
    }
    return resolved.get(key);
  };
}
