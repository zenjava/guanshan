import * as T from 'three';
import {releaseScene} from '../../../engine/rendering/scene-state.js';
import {point,R,STRAIGHT,WIDTH} from '../domain/meet.js';
import {createVehicleContact} from '../../people/application/vehicle-contact.js';
import {createMapPeople} from '../../people/application/village-people.js';
import {stadium} from './stadium.js';
import {makeRunners} from './runners.js';

export function createStage({environment,render,renderer},inspect,viewport){
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(44,1,.065,2630);
  const pos=new T.Vector3(),direction=new T.Vector3(),aim=new T.Vector3();
  const show=point(-84,12);
  scene.environment=environment;scene.environmentIntensity=.33;
  const gate=stadium(scene),runners=makeRunners(scene);
  const metrics={draws:0,triangles:0};
  if(inspect)scene.onAfterRender=()=>{
    metrics.draws=renderer.info.render.calls;
    metrics.triangles=renderer.info.render.triangles;
  };
  // Only dispose what was built here. Cross-world effects own their meshes.
  const owned=scene.children.slice();
  const facing=new T.Vector3();
  const people=createMapPeople({training:true,scene,camera,id:'race',perKind:1,
    landingAt(x,z) {
      const radius=Math.hypot(x,Math.max(0,Math.abs(z)-STRAIGHT*.5));
      const lane=radius-R;
      if ((lane>-38 && lane<-1.5) || (lane>WIDTH+1.5 && lane<WIDTH+11))
        return new T.Vector3(x,1.1*(1-x/radius),z);
    },
  });
  const bodyContact=createVehicleContact(people), hull={width:.39,length:1.06,nose:1.51,height:2.15};
  let viewKey='', previousHeat, previousHeading;
  let populationTime=0;
  function paint(state,dt=0){
    populationTime+=Math.min(.12,dt);
    const {heat,rider,distance,phase,count}=state;
    const preview=phase==='lobby',h=heat.player;
    const p=preview?show:h.p;
    const racing=!preview && count<=0;
    if (racing && previousHeat===heat) bodyContact.before(pos,previousHeading);
    pos.set(p.x,p.y,p.z);direction.set(-p.nz,0,p.nx);
    const heading=Math.atan2(direction.x,direction.z);
    if (racing && previousHeat===heat) bodyContact.after('horse',pos,heading,0,0,hull);
    previousHeat=racing?heat:null;
    previousHeading=heading;
    const w=viewport.width,H=viewport.height;
    const portrait=w<=560||w<=690&&w<=H;
    const firstPerson=state.view&&!preview&&count<=0;
    // Keep looking back at the horses as the doors swing. Cutting to the
    // chase view before the hind legs are clear would film through the roof.
    const launching=!preview&&!firstPerson&&h.s<10;
    const view=[w,H,preview,firstPerson,launching].join(':');
    if(view!==viewKey){
      viewKey=view;
      camera.clearViewOffset();
      camera.aspect=w/H;
      if(preview){
        const card=viewport.card();
        camera.fov=portrait?54:31;
        camera.setViewOffset(w,H,portrait?0:-(card?.right||w*.35)/2,
          portrait?H*.5-(card?.top||H*.44)*.5:0,w,H);
      }else camera.fov=firstPerson?74:launching?40:portrait?60:48;
      camera.updateProjectionMatrix();
    }
    const at=(out,x,y,z)=>out.set(p.x+x*p.nx-z*p.nz,p.y+y,p.z+x*p.nz+z*p.nx);
    if(preview){
      at(camera.position,portrait?-7.75:-5.75,1.41,portrait?4.97:3.44);
      at(aim,0,1.08,.085);
    }else if(launching){
      at(camera.position,2.6,2.1,7.4+.44*count);
      at(aim,0,1.41,.01);
    }else if(firstPerson){
      // Look between the ears, with the moving reins low in the frame.
      at(camera.position,0,2.21+.018*Math.sin(h.phase*6.28),.22);
      at(aim,h.side*.4,.68,8.4);
    }else{
      at(camera.position,h.side*-.31,3.27,-6.3);
      at(aim,h.side*.18,1.18,3.66);
    }
    camera.lookAt(aim);
    gate(distance,heat.elapsed,!preview&&h.s<49);
    for(const runner of heat.pack){
      const old=runner.p;
      if(preview)runner.p=show;
      runners(runner,preview?rider:0,firstPerson&&runner===h);
      runner.p=old;
    }
    camera.getWorldDirection(facing);
    people.update(populationTime,preview?'race-lobby':'race',pos,Math.atan2(facing.x,facing.z));
    render(camera,scene);
  }
  function dispose(){
    const resources=new Set();
    for(const node of owned)node.traverse(m=>{
      if(m.geometry)resources.add(m.geometry);
      if(m.skeleton)resources.add(m.skeleton);
      if(m.customDepthMaterial)resources.add(m.customDepthMaterial);
      if(m.isInstancedMesh)resources.add(m);
      if(m.material)for(const mat of Array.isArray(m.material)?m.material:[m.material]){
        if(mat.map)resources.add(mat.map);
        resources.add(mat);
      }
    });
    for(const resource of resources)resource.dispose();
    people.dispose();
    releaseScene(scene);
  }
  return {paint,dispose,metrics,get people(){return people.status},context:{scene,camera,people,origin:pos,lift:1.96,direction}};
}
