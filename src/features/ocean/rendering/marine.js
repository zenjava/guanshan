import {schoolRoster} from './school.js';
import * as T from 'three';
import {group,bake,rod} from './models.js';
import {random} from '../../../world/ocean/domain/geography.js';
import {loadMarine,marineBatch} from './marine-pack.js';
const {sin,cos,PI}=Math;
const bottomForms=new Set(['crab','oyster','shell','anemone','urchin','lobster','octopus']);
export function marineLife(root,eco,geo,waves){
  const school=group(root),pool=new Map(),rng=random(44);
  const select=schoolRoster(eco.web.all);
  const reef=group(root);
  for(let i=0;i<44;i++){
    const x=(rng()-.5)*26,z=(rng()-.5)*26,c=[0xf57951,0xbd5287,0xfabd55,0x736adc][i%4];
    for(let j=-3;j<=3;j++){
      const h=.37+rng()*.52;
      rod(reef,c,[x,-.1,z],[x+j*.15,h,z+.18*cos(j)],.104);
      rod(reef,c,[x+j*.12,h*.76,z+.14*cos(j)],[x+j*.12+.23,h+.12,z+.19*cos(j)],.067);
    }
  }
  bake(reef);
  const coral=reef.children[0],branches=coral.geometry.attributes.position;
  const baseY=branches.array.slice(),colors=coral.geometry.attributes.color;
  const pigment=colors.array.slice();
  let reefAnchor,health=-1;
  const light=new T.PointLight(0x91fff4,14,22);school.add(light);
  const direction=new T.Vector3(),obj=new T.Object3D();
  let anchor=null,bearing=0,arrival=0;
  const clock={value:0},frustum=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere();
  let book,loading=false,retryAt=0;
  function start(t){
    loading=true;
    loadMarine().then(data=>{book=data}).catch(error=>{
      console.warn('海洋模型加载失败，将重试',error);
      loading=false;retryAt=t+8;
    });
  }
  start(0);
  function update(p,camera,t,depth){
    school.visible=depth>.4;reef.visible=false;
    if(!school.visible){anchor=null;return}
    light.position.copy(camera.position);camera.getWorldDirection(direction);
    if(!anchor||anchor.distanceTo(p)>32){
      anchor=p.clone().addScaledVector(direction,5);
      bearing=Math.atan2(direction.x,direction.z);arrival=t;
    }
    const bed=geo.bed(anchor.x,anchor.z),shallows=depth<55&&waves.state.mean-bed<65;
    if(shallows){
      if(reefAnchor!==anchor){
        reefAnchor=anchor;reef.position.set(anchor.x,bed,anchor.z);
        const elevations=new Map();
        for(let i=0;i<branches.count;i++){
          const x=branches.getX(i),z=branches.getZ(i),key=Math.round(x*4)*10000+Math.round(z*4);
          if(!elevations.has(key))elevations.set(key,geo.bed(anchor.x+x,anchor.z+z)-bed);
          branches.setY(i,baseY[3*i+1]+elevations.get(key));
        }
        branches.needsUpdate=true;coral.geometry.computeBoundingSphere();
      }
      const cover=eco.web.status.reef;
      if(Math.abs(cover-health)>.02){
        health=cover;
        for(let i=0;i<pigment.length;i++)colors.array[i]=.81+(pigment[i]-.81)*health;
        colors.needsUpdate=true;
      }
      reef.visible=true;
    }
    if(!book){if(!loading&&t>=retryAt)start(t);return}
    clock.value=t;
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const m of pool.values())m.count=0;
    const hosts=eco.web.live('海葵');
    for(const actor of select(t,anchor)){
      if(!actor.selected&&!actor.sinking)continue;
      const a=actor.animal,{s,body}=a;
      if(s.reef&&!shallows)continue;
      if(depth>1500?s.name!=='深海端足虫':depth>200?!['sperm','squid','shrimp'].includes(s.form):s.form==='squid'||s.name==='深海端足虫')continue;
      const item=book[s.name],bottom=bottomForms.has(s.form);
      const factor=actor.sinking?actor.scale:body.phase==='幼体'?.58:1,size=item.L*factor;
      if(!shallows&&['manatee','seal','lion'].includes(s.form))continue;
      if(item.L>4 && waves.state.mean-bed<14)continue;
      if(actor.selected){
        const host=s.form==='clown'&&hosts[a.id%hosts.length];
        const seed=host?host.id:a.id;
        // Start a crossing ahead of the diver, then keep its orbit independent of the camera.
        const whale=s.form==='whale',crossing=whale||s.form==='dolphin'&&seed%6===0;
        const r=whale?16:crossing?4:item.L>4?12+size*.7:item.L>=1.5?5+size+(seed%7)*1.65:2+(seed%9)*.89;
        const angle=crossing?bearing-.32+(t-arrival)*(whale?.085:.26):seed*2.39996+(host ? .2*cos(t+a.id)/r:bottom?0:t*Math.min(.28,(.23+size*.55)/r));
        const x=anchor.x+sin(angle)*r,z=anchor.z+cos(angle)*r;
        const floor=geo.bed(x,z);
        const clearance=item.base*factor;
        if(floor+clearance+size*.24>waves.state.mean-.22)continue;
        const swimY=whale?anchor.y-3:anchor.y+sin(angle*4)*Math.min(1.7,.35+size*.45)+a.id%5*.45-.9;
        const y=host?floor+.28+.075*sin(t*2+a.id):bottom?floor+clearance:
          Math.max(floor+clearance+.07,Math.min(waves.state.mean-.25-size*.21,swimY));
        actor.x=x;actor.z=z;actor.surfaceY=actor.y=y;
        actor.bed=floor+clearance;actor.scale=factor;
        actor.yaw=bottom?angle:angle+PI+.07*sin(t*2+a.id);
      }
      const {x,y,z}=actor;
      bounds.center.set(x,y,z);bounds.radius=size*(s.form==='crab'||s.form==='lobster'?1.65:.85);
      if(!frustum.intersectsSphere(bounds))continue;
      const distance=camera.position.distanceTo(bounds.center);
      if(distance<.12+size*.32)continue;
      const span=size*camera.projectionMatrix.elements[5]/Math.max(distance,.1);
      if(span<.011)continue;
      const level=span>.33?2:span>.075?1:0,key=item.id*3+level;
      let m=pool.get(key);
      if(!m){
        m=marineBatch(item,s,level,clock);school.add(m);pool.set(key,m);
      }
      obj.position.copy(bounds.center);
      // The baked meshes face -X. Maintain tangency to the circular lane.
      obj.rotation.set(0,actor.yaw,0);
      actor.seen=true;
      obj.scale.setScalar(factor);obj.updateMatrix();
      m.geometry.attributes.motion.setXY(m.count,a.id*.731,actor.sinking?-actor.opacity:1);
      m.setMatrixAt(m.count++,obj.matrix);
    }
    for(const m of pool.values()){
      m.visible=m.count>0;
      if(m.visible)m.instanceMatrix.needsUpdate=m.geometry.attributes.motion.needsUpdate=true;
    }
  }
  update.stats=()=>({ready:!!book,visible:[...pool.values()].filter(m=>m.visible&&school.visible).map(m=>[m.name,m.count,m.count*m.geometry.index.count/3])});
  return update;
}
