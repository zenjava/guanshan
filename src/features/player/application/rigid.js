import * as C from 'cannon-es';
import * as T from 'three';
import {tiles} from '../../../world/graphics/surfaces.js';
import {climate} from '../../../world/weather/application/weather.js';

// World coordinates are metres and y is up. The leaf masses are a visual calibration,
// since species-specific dry mass and local wind measurements aren't available.
export function createRigidWorld({scene,ground,stairPoint,walker}){
 const world=new C.World({gravity:new C.Vec3(0,-9.81,0),allowSleep:true});
 world.broadphase=new C.SAPBroadphase(world);world.broadphase.axisIndex=0;
 world.solver.iterations=6;
 world.defaultContactMaterial.friction=.71;
 world.defaultContactMaterial.restitution=.038;
 const V=(x,y,z)=>new C.Vec3(x,y,z);
 let seed=7682;
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const step=({x,y,z},w,h,d,a=0)=>{
   const body=new C.Body({mass:0,position:V(x,y-h/2,z),shape:new C.Box(V(w*.5,h*.5,d*.5)),collisionFilterGroup:1,collisionFilterMask:2});
   body.quaternion.setFromEuler(0,a,0);
   world.addBody(body);
   return body;
 };
 function slab(x,y,z,w,h,d,a=0){return step({x,y,z},w,h,d,a)}
 slab(-2.21,0,1.018,29.966,.281,23.91);
 slab(0,.72,0,17.66,.737,17.66);
 slab(0,4.46,0,17.66,.252,17.66);
 slab(0,8.315,0,18,.298,18);
 slab(0,8,0,12.6,7.34,12.6);
 slab(-12.43,7.16,1.1,4.922,7.17,14.93);
 for(let j=0;j<4;j++){
   slab(-2.13,[2.082,4.379,6.258,7.855][j],-11.608-j*1.644,30.3+j*1.42,10,1.647);
   slab(0,.18*(j+1),9.86-.301*j,3.62,.27,.34);
 }
 for(let [x,z,y,w,d]of[[11.927,-1.39,2.086,2.011,18.89],[13.893,-3.173,4.062,1.95,18.34],[15.628,-5.982,5.864,1.64,16.04]])slab(x,y,z,w,8,d);
 for(let i=0;i<12;i++)slab(11.922,2.085*(1-i/12),8.13+i*.3074,2,.27,.314);
 for(let r=0;r<4;r++){
   for(let n of [-8.5,-6.75,-4.05,-1.35,1.35,4.05,6.75]){
     let a=r*Math.PI*.5;
     slab(n*Math.cos(a)+8.5*Math.sin(a),8.18,8.5*Math.cos(a)-n*Math.sin(a),.507,7.55,.507);
   }
 }
 // Roof slopes are represented with four clipped panels (the cornice closes their lower edges).
 for(let i=0;i<4;i++){
  const turn=i*Math.PI*.5;
  for(let j=0;j<5;j++){
    const s=(j+.5)*.2,dist=8.93-7.48*s;
    let tile=slab(Math.sin(turn)*dist,8.25+2.45*s*(.81+.19*s),Math.cos(turn)*dist,17.84-14.48*s,.171,1.68,turn);
    tile.quaternion.setFromEuler(.239+.143*s,turn,0,'YXZ');
  }
 }
 for(let i=0;i<46;i++){
   let a=stairPoint(i/46),b=stairPoint((i+1)/46),d=b.clone().sub(a);
   step(a.clone().lerp(b,.5),1.971,.296,Math.hypot(d.x,d.z)+.063,Math.atan2(d.x,d.z));
 }
 // Three overlapping spheres follow the character's upright capsule, outside the sweep solver.
 const player=new C.Body({mass:0,type:C.Body.KINEMATIC,collisionFilterGroup:4,collisionFilterMask:2});
 for(let y of [.235,.69,1.137,1.498])player.addShape(new C.Sphere(.231),V(0,y,0));
 player.position.set(0,-50,0);world.addBody(player);
 const geo=new T.SphereGeometry(1,7,4),uv=geo.getAttribute('uv');
 for(let i=0;i<uv.count;i++)uv.setXY(i,.22+uv.getX(i)*.08,.58+.342*uv.getY(i));
 const material=new T.MeshStandardMaterial({color:new T.Color(2.62,1.47,1.19),map:tiles['sapling-leaves'],roughness:.78});
 const count=34;
 const group=new T.InstancedMesh(geo,material,count);group.frustumCulled=false;group.castShadow=group.receiveShadow=true;
 group.name='风中的落叶';scene.add(group);
 const sources=[[4.23,8.28,-11.69],[13.08,7.951,-5.106],[15.11,4.26,7.456],[-16.084,1.608,7.56],[17.727,3.51,10.71],[-18.191,3.239,10.771],[9.472,5.19,14.455]];
 const entries=[];
 const temp=new T.Matrix4(),axis=new T.Vector3(),quat=new T.Quaternion(),pos=new T.Vector3();
 const relative=V(0,0,0),wind={},lift=V(0,0,0);
 const init=(b,i)=>{
    const q=sources[i%sources.length];
    b.position.set(q[0]+(rnd()-.5)*1.62,q[1]+rnd()*1.27,q[2]+(rnd()-.5)*1.74);
    b.velocity.set(.2*rnd(),-.285,.18*rnd());b.angularVelocity.set(-2+rnd()*4,rnd()*5,1+3*rnd());
    b.quaternion.setFromEuler(rnd()*6.28,rnd()*6.28,rnd()*6.28);
    b.wakeUp();b.aabbNeedsUpdate=true;
 };
 for(let k=0;k<count;k++){
   const dim=V(.022+.016*rnd(),.006,.047+.019*rnd());
   const b=new C.Body({mass:.00059+.00033*rnd(),shape:new C.Box(dim),linearDamping:.096,
     angularDamping:.636,sleepSpeedLimit:.046,sleepTimeLimit:1.15,collisionFilterGroup:2,collisionFilterMask:5});
   b.position.y=-60;
   const data={b,dim,age:-k*.835,life:21+19*rnd(),active:false};
   group.setColorAt(k,new T.Color([0x969236,0xe9a437,0xd0b341,0xc87333,0xefbb54,0xaebb54][k%6]));
   group.setMatrixAt(k,temp.makeScale(0,0,0));
   entries.push(data);
 }
 let currentPlayer=null;
 climate.subscribe((dt,sec)=>{
   if(currentPlayer){
     player.position.copy(currentPlayer.position);
     player.velocity.copy(currentPlayer.velocity);
     player.aabbNeedsUpdate=true;
   }else if(player.position.y!==-50){
     player.position.set(0,-50,0);player.velocity.setZero();player.aabbNeedsUpdate=true;
   }
   for(let i=0;i<count;i++){
     const l=entries[i],b=l.b;
     l.age+=dt;
     if(!l.active&&l.age>=0&&climate.state.wind>.18){
       l.active=true;l.age=0;world.addBody(b);init(b,i);
     }
     if(!l.active)continue;
     const p=b.position;
     if(l.age>l.life||p.y<ground(p.x,p.z)-.6||p.y< -15){
       world.removeBody(b);l.active=false;l.age=-rnd()*4;continue;
     }
     climate.windAt(p.x,p.y,p.z,wind);
     const wet=climate.wetAt(p.x,p.y,p.z);
     const gust=Math.hypot(wind.x,wind.z);
     const airflow=climate.state.wind>.01?Math.max(0,gust-.24):0;
     if(b.sleepState===C.Body.SLEEPING){
        if(airflow<3.4+wet*3.3)continue;
        b.wakeUp();
     }
     b.quaternion.vmult(V(0,1,0),lift);
     // Quadratic aerodynamic drag normal to the blade and a smaller tangential term.
     relative.set(wind.x*.81-b.velocity.x,-b.velocity.y,wind.z*.81-b.velocity.z);
     const speed=relative.length(),normalSpeed=lift.dot(relative);
     const pressure=.5*1.2*(4*l.dim.x*l.dim.z)*(.68+.24*Math.sin(sec*1.8+i));
     let drag=pressure*(.23*speed+.43*Math.abs(normalSpeed));
     drag=Math.min(b.mass*32,drag)*(1-.38*wet);
     b.force.set(drag*relative.x,drag*relative.y,drag*relative.z);
     b.force.y+=Math.min(.54*b.mass*9.81,Math.abs(normalSpeed)*pressure*.48)*Math.min(1,Math.abs(b.velocity.y)*.81);
     if(Math.abs(b.velocity.y)>.13){
       b.torque.set(.0000031*Math.cos(4.17*sec+i),.000002*Math.sin(sec*1.56),.000003*Math.sin(3.69*sec+i));
     }else if(wet>.1){b.velocity.x*=1-.13*wet;b.velocity.z*=1-.13*wet;}
   }
   world.step(dt);
 });
 return (activeWalker=null)=>{
    currentPlayer=activeWalker;
    for(let i=0;i<count;i++){
      const l=entries[i],b=l.b;
      pos.copy(b.position);quat.copy(b.quaternion);
      const f=l.active?Math.min(1,(l.life-l.age)*1.2,l.age*5):0;
      axis.set(l.dim.x*f,l.dim.y*f,l.dim.z*f);temp.compose(pos,quat,axis);
      group.setMatrixAt(i,temp);
    }
    group.instanceMatrix.needsUpdate=true;
 };
}
