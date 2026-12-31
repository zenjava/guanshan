import {vegetationDamage} from '../../flora/application/vegetation-damage.js';
import {staticInstances} from '../../../engine/rendering/static-instances.js';
import {recordPlant} from '../../../features/gallery/domain/catalogue.js';
import * as T from 'three';
import {box,origin,rod,flush,patch,tint} from '../../graphics/model.js';
import {tiles} from '../../graphics/surfaces.js';
import {pool} from './lake.js';
import {streamSurface} from './stream.js';
import {lake,lakeRadius,TAU,shore,waterway,falls,mouth,inlet,dock,pier,dockAngle,spring,springStart,springLip} from '../domain/watershed.js';
import {jettyY,jettyLength,jettyYaw,firstPlank,plankSpacing,plankWidth,plankCount,plankDepth} from '../domain/jetty.js';
import {buildFalls} from './waterfall.js';
import {animateMargin,pads,blossoms,reeds as reedShape} from '../../../features/lake/rendering/lake-margin.js';
import {upperJoin,lowerJoin} from '../domain/creek-course.js';

const {sin,cos,hypot,min,max}=Math;
function river(a,b,sample=waterway,rocks=[]){
  const p=[],uv=[],ix=[],cross=24,steps=Math.ceil((b-a)*3.8);
  const fading=b===inlet.x?[]:null;
  let arc=0,last,bank;
  for(let i=0;i<=steps;i++){
    const x=i===steps?b:a+(b-a)*i/steps,{z,w,y}=sample(x);
    if(last)arc+=hypot(last.x-x,last.z-z);
    last={x,z};
    for(let j=0;j<=cross;j++){
      const f=j/cross*2-1,k=p.length/3;
      const side=z+w*f*1.04;
      p.push(x,y,side);uv.push(arc,f);
      // The background below this transparent sheet changes abruptly from
      // gravel to the lake. Cover that seam, then dissolve into open water.
      if(fading){
        const r=lakeRadius(x,side);
        fading.push(T.MathUtils.smoothstep(r,.972,1),1-T.MathUtils.smoothstep(r,1.012,1.11));
      }
      if(i&&j)ix.push(k-cross-2,k-1,k,k-cross-2,k,k-cross-1);
    }
    const edge=[-1,1].map(s=>[x,y-.54,z+s*w*1.25]);
    if(bank){
      const q=[bank[0],edge[0],edge[1],bank[1]];
      patch(q,q.map(([x,y,z])=>[x*.26,z*.26]),0xa08d72,'valley-gravel');
    }
    bank=edge;
  }
  return streamSurface(p,uv,ix,fading,sample===spring,rocks);
}

function jetty(){
  const length=jettyLength;
  origin(dock.x,jettyY,dock.z,jettyYaw);
  for(let i=0;i<plankCount;i++){
    const x=firstPlank+i*plankSpacing;
    box(x,-.069,0,plankWidth,.138,plankDepth(x),tint(0x97603d,.91+.105*sin(x*45)),'timber');
  }
  for(const s of [-1,1]){
    box(length*.5,-.241,s*.97,length+2.81,.26,.19,0x6d4025,'timber');
    for(let x=-1;x<length+1.35;x+=2.9){
      const z=x>length-2?4:1.23;
      rod([x,-6,s*z],[x,.71,s*z],.131,0x855436,.115,10);
      rod([x,.55,s*z],[x,.68,s*z],.127,0xd1be86,.127,9);
      if(z===1.23&&x<length-4){
        const at=t=>[x+t*2.9,.52-.18*sin(Math.PI*t),s*z];
        for(let k=0;k<7;k++)rod(at(k/7),at((k+1)/7),.023,0xccaf7a,.023,5);
      }
    }
    box(length-.34,-.235,s*2.9,3.45,.28,.19,0x6c422b,'timber');
    box(length-.26,.49,s*3.08,1.86,.148,.51,0xbc8859,'timber');
    for(const k of [-1,1])box(length-.26+k*.72,.245,s*3.08,.15,.49,.38,0x724126,'timber');
  }
  origin();
}

function shoreline(scene,ground,rocks){
  let seed=27633;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const group=new T.Group(),d=new T.Object3D(),stones=[],reeds=[],leaves=[],flowers=[];
  const damage=vegetationDamage(scene);
  function add(list,x,y,z,w,h,l,col,tilt=.3,angle=rand()*TAU){
    if(list!==stones)damage.addLow('water-plant',x,y-h*.53,z,h*1.12,list===reeds?.17:Math.max(w,l));
    d.position.set(x,y,z);d.scale.set(w,h,l);
    d.rotation.set((rand()-.5)*tilt,angle,(rand()-.5)*tilt);
    d.updateMatrix();
    list.push([d.matrix.clone(),new T.Color(col).multiplyScalar(.74+rand()*.58)]);
  }
  for(let i=0;i<320;i++){
    const a=TAU*rand(),r=.987+rand()*.038;
    if(Math.abs(a-dockAngle)<.048||Math.abs(a-TAU+2.89)<.069)continue;
    const p=shore(a,r),y=ground(p.x,p.z);
    if(rand()<.62){
      const size=.14+rand()**3*1.49;
      add(stones,p.x,y-.06,p.z,size,size*(.36+rand()*.33),size*(.68+rand()*.7),i%3?0x837e6d:0x6f7651);
      for(let j=0;j<5;j++){
        const s=size*(.14+.38*rand());
        const x=p.x+rand()*size*2-size,z=p.z+rand()*size*2-size;
        add(stones,x,ground(x,z)-s*.09,z,s,s*.49,s*.86,0x948770);
      }
    }else{
      for(let j=0;j<45;j++){
        const h=.69+rand()*1.31;
        const x=p.x+(rand()-.5)*4,z=p.z+(rand()-.5)*3;
        add(reeds,x,ground(x,z)-.08+h*.36,z,.026+rand()*.028,h,.029,
          j%3?0x829046:0xa5a364,.71);
      }
    }
    if(i%6===1)for(let j=0;j<28;j++){
      const p=shore(a+.028*(rand()-.5),.939+.054*rand()),s=.104+.25*rand();
      add(leaves,p.x,lake.y+.023+rand()*.012,p.z,s,.039,s*.89,0x637a35,.054);
    }
  }
  for(let i=0;i<175;i++){
    const x=rand()<.47?-71-rand()*139:69+rand()*(mouth.x-71);
    const {z,w,y}=waterway(x),s=.16+rand()**3*.68;
    add(stones,x,y-.092,z+(w-.23+rand()*.85)*(i%2?1:-1),s,s*.67,s*.91,0x776957);
  }
  // Interrupted clumps mark inside bends between the old fields and the
  // lake. Preserve the open channel for the water surface and the inlet.
  for(let i=0;i<68;i++){
    const anchor=83+rand()*(mouth.x-87),sign=i%2?-1:1;
    for(let j=0;j<13;j++){
      const x=anchor+4.9*(rand()-.5),q=waterway(x);
      const z=q.z+sign*(q.w-.36+rand()*1.21),h=.43+rand()*.83;
      add(reeds,x,q.y+h*.32-.06,z,.026,h,.022,j%3?0x91a547:0xb0a15c,.4);
    }
  }
  // Bedrock ribs at the two steps split the inflow, leaving a central
  // tongue of deeper water. Pass the actual obstacles to the velocity map.
  for(let i=0;i<215;i++){
    const x=mouth.x-28+rand()*29,q=waterway(x);
    const sign=i%2?1:-1;
    const f=rand(),bank=q.w*(.79+.86*f);
    const size=(.098+.85*rand()**2)*(.61+.46*sin(x*.91+sign)*cos(x*.39)+.13*f);
    const z=q.z+bank*sign,y=q.y-.122+f*.71;
    add(stones,x,y,z,size*1.72,size*.77,size,0x958a79,.55);
    if(i%4===0)for(let k=0;k<9;k++){
      const px=x+1.6*rand()-.8,pz=z+sign*(1.15+1.6*rand()),h=.49+.73*rand();
      add(reeds,px,ground(px,pz)+.32*h,pz,.027,h,.033,k%3?0x7a9334:0xb5a64c,.41);
    }
    if(bank<q.w+.4*size)rocks.push({x,z,r:size*.92});
  }
  for(const [delta,f,size] of [[-21,-.55,.54],[-17,.69,.82],[-14,.54,.62],[-11,-.64,.91],[-9,-.51,.52],
    [-8,.5,.46],[-6.2,.71,.8],[-5,-.58,.79],[-3,-.39,.41],[-1.2,.86,.75]]){
    const x=mouth.x+delta,q=waterway(x),z=q.z+q.w*f;
    add(stones,x,q.y-size*.31,z,size*1.24,size*.7,size,0x796f5d,.47);
    rocks.push({x,z,r:.83*size});
  }
  // Leave the casting lane open. Pads are offset along the two sides of
  // the jetty, with a handful of blooms rising from each cluster.
  const angle=Math.atan2(pier.z-dock.z,pier.x-dock.x);
  for(const sign of [-1,1])for(let i=0;i<5;i++){
    const u=1.7+i*1.43+rand(),v=sign*(4.26+.92*sin(i*3.32+sign)+rand()*1.15);
    for(let j=0;j<19;j++){
      const a=j*2.39996,rad=.271*Math.sqrt(j);
      const x=pier.x+u*cos(angle)-v*sin(angle)+rad*cos(a);
      const z=pier.z+u*sin(angle)+v*cos(angle)+rad*.81*sin(a),s=.121+rand()*.13;
      add(leaves,x,lake.y+.026+rand()*.012,z,s,.056,s*.94,j%3?0x607e3c:0x869344,.074);
      if(j===0||j===9){
        const size=.114+rand()*.081;
        add(flowers,x,lake.y+.057,z,size,size*1.25,size,j?0xffafbb:0xffeee1,.13);
      }
    }
  }
  const batch=(data,geo,name,map)=>{
    const m=new T.MeshStandardMaterial({map,roughness:.92});
    if(data===stones){
      m.color.setScalar(1.83);
      m.roughness=.69;m.normalMap=tiles['rock-n'];m.normalScale.set(.64,.64);
      const a=geo.attributes.position;
      for(let i=0;i<a.count;i++){
        const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
        const r=1+.12*cos(4.27*x+3*y)*sin(9*z-2.1*y)+.07*sin(6*z+4*y);
        a.setXYZ(i,x*r,.81*y*r+.15*x,z*r);
      }
      geo.computeBoundingSphere();
      for(const cell of staticInstances(data,geo,m,64)){
        cell.name=name;cell.receiveShadow=true;group.add(cell);
      }
      return;
    }
    animateMargin(m,geo,data,data===reeds);
    const mesh=new T.InstancedMesh(geo,m,data.length);
    data.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c)});
    mesh.name=name;mesh.receiveShadow=true;group.add(mesh);
  };
  batch(stones,new T.IcosahedronGeometry(1,2),'水岸 · 卵石',tiles.rock||null);
  batch(reeds,reedShape(),'水岸 · 蒲苇',null);
  recordPlant('reeds',reeds.length);recordPlant('pads',leaves.length);recordPlant('lily',flowers.length);
  batch(leaves,pads(),'水岸 · 浮叶',null);
  batch(flowers,blossoms(),'水岸 · 睡莲',null);
  group.name='青潭 · 岸线';scene.add(group);
  // Frame a blossom that is already floating beside the pier. The camera
  // looks out from the pier, away from the rail and the casting lane.
  const flower=flowers[9][0],bloom=new T.Vector3().setFromMatrixPosition(flower);
  const eye=bloom.clone().add(new T.Vector3(-.226*cos(angle),.544,-.226*sin(angle)));
  return {id:'lily',eye:eye.toArray(),target:bloom.add(new T.Vector3(0,.048,0)).toArray(),fov:51};
}
export function buildWatercourse(scene,ground){
  origin();
  river(falls.x+.25,upperJoin);
  river(springStart,springLip,spring).name='溪源 · 山泉';
  pool(scene);jetty();flush();
  const stones=[];
  const lily=shoreline(scene,ground,stones);
  river(lowerJoin,inlet.x,waterway,stones);
  buildFalls(scene);
  return lily;
}
