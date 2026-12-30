import * as T from 'three';
import {clone as copyRig} from 'three/addons/utils/SkeletonUtils.js';
import {createRideModel} from '../../rides/rendering/ride-horse.js';
import {mountSkin} from '../../rides/rendering/ride-beast-render.js';
import {painted} from '../../../world/atlas/rendering/statues/mesh.js';
import {jockey} from './jockey.js';
import {RUNNERS} from '../domain/meet.js';
import {canvasMap} from './stadium.js';

// Sample the village horse's existing five-joint leg solve once. Skins share
// geometry and clip data, never a Skeleton or stride phase.
function clips(model,bones){
  const stand={speed:0,steer:0,time:0};
  const read=()=>bones.map(b=>[b.position.clone(),b.quaternion.clone(),b.scale.clone()]);
  const hand=new T.Group();
  model.seat.add(hand);
  model.update(0,stand);
  const idle=[read()];
  function sample(speed,count){
    const step=Math.min(7.54,1.254+.338*speed)/speed/count;
    const state={speed,steer:0,time:0};
    // Three whole cycles settle the gait envelope without storing warm-up
    // frames. Hold the non-periodic idle clock still at the loop seam.
    model.update(step*count*3,state);
    return Array.from({length:count},()=>{
      const pose=read();
      model.update(step,state);
      return pose;
    });
  }
  const walk=sample(1.8,20),trot=sample(4.3,24),canter=sample(8.3,28);
  const gallop=sample(16.7,36),sprint=sample(19.5,36);
  const v=new T.Vector3(),q=new T.Quaternion(),smooth=T.MathUtils.smoothstep;
  hand.removeFromParent();
  return (rig,h)=>{
    // Phase comes from distance travelled, so a change of speed never
    // restarts the stride. Cruise has one lookup, transitions at most two.
    const speed=h.speed;
    let clip,next,mix;
    if(speed<1.8){clip=idle;next=walk;mix=smooth(speed,0,1.8)}
    else if(speed<4.3){clip=walk;next=trot;mix=smooth(speed,1.8,4.3)}
    else if(speed<8.3){clip=trot;next=canter;mix=smooth(speed,4.3,8.3)}
    else if(speed<15){clip=canter;next=gallop;mix=smooth(speed,8.3,15)}
    else{clip=gallop;next=sprint;mix=smooth(speed,17.6,19.5)}
    if(mix===1){clip=next;mix=0}
    const f=h.phase*clip.length,k=Math.floor(f);
    const a=clip[k],b=clip[(k+1)%clip.length],u=f-k;
    const g=h.phase*next.length,j=Math.floor(g);
    const c=next[j],d=next[(j+1)%next.length],t=g-j;
    for(let i=0;i<rig.length;i++){
      const bone=rig[i];
      bone.position.lerpVectors(a[i][0],b[i][0],u);
      bone.quaternion.slerpQuaternions(a[i][1],b[i][1],u);
      bone.scale.lerpVectors(a[i][2],b[i][2],u);
      if(mix){
        bone.position.lerp(v.lerpVectors(c[i][0],d[i][0],t),mix);
        bone.quaternion.slerp(q.slerpQuaternions(c[i][1],d[i][1],t),mix);
        bone.scale.lerp(v.lerpVectors(c[i][2],d[i][2],t),mix);
      }
    }
  };
}

function raceHelmet(top,h,skin){
  const lining=0x19212a,hair=0x261d19;
  // The chin sits forward of the neck. A tapered jaw, cheek plane and
  // brow carry the goggles without merging them into the helmet brim.
  top.revolve([
    [.517,.021,.025,0,.368],[.528,.042,.049,0,.355],
    [.553,.061,.067,0,.338],[.574,.072,.081,0,.324],
    [.611,.085,.096,0,.314],[.634,.086,.099,0,.312],
    [.663,.089,.103,0,.31],[.702,.083,.086,0,.309]
  ],skin,24);
  top.revolve([[.577,.008,.012,0,.413],[.59,.015,.021,0,.416],
    [.604,.013,.022,0,.416],[.644,.009,.013,0,.401]],skin,12);
  top.oval(0,.56,.405,.028,.007,.007,0xad6954);
  top.path([[-.026,.565,.4],[0,.563,.412],[.026,.565,.4]],.0026,0x653929,5);
  top.oval(0,.631,.254,.09,.08,.073,hair);
  top.pole([-.022,.635,.423],[.022,.635,.423],.007,lining,7);
  for(const s of [-1,1]){
    // Loose wisps, ears, chin webbing and a small metal fastener.
    for(let i=0;i<6;i++){
      const a=i*.22;
      top.pole([s*(.024+.064*Math.sin(a)),.655,.262-.037*Math.cos(a)],
        [s*(.017+.069*Math.sin(a)),.568+.02*Math.cos(i*4),.26-.058*Math.cos(a)],
        .016,i%2===0?0x34231c:hair,6,.003);
    }
    top.oval(s*.085,.602,.306,.015,.026,.018,skin,0,10);
    top.oval(s*.097,.604,.307,.005,.015,.01,0xa76148,0,9);
    top.oval(s*.077,.634,.331,.018,.042,.027,hair);
    top.path([[s*.108,.665,.353],[s*.089,.603,.349],[s*.067,.553,.337],
      [s*.038,.522,.353],[0,.514,.369]],.007,lining,6,9);
    top.pole([s*.101,.649,.25],[s*.069,.552,.339],.006,lining,6);
    top.oval(s*.076,.559,.341,.008,.009,.009,0xb8a16d);
    // Convex lenses; the warm frame and long reflected streak remain
    // visible in a distant profile without a separate transparent pass.
    const tilt=s*.48;
    top.oval(s*.046,.633,.402,.056,.031,.022,lining,tilt,14);
    top.oval(s*.047,.634,.405,.052,.028,.024,h.trim,tilt,14);
    top.oval(s*.048,.634,.408,.049,.024,.025,0x173b47,tilt,14);
    top.oval(s*.048,.64,.426,.042,.009,.01,0x408a99,tilt,12);
    top.oval(s*.056,.645,.431,.023,.003,.003,0xd8f5ee,tilt,9);
    top.path([[s*.088,.631,.38],[s*.101,.637,.326],[s*.095,.638,.269],
      [s*.068,.639,.213],[0,.639,.183]],.011,lining,7,8);
    top.oval(s*.105,.638,.323,.003,.007,.019,h.trim);
  }
  top.oval(0,.694,.303,.117,.106,.138,h.silk,0,22);
  top.oval(0,.676,.406,.118,.012,.111,h.silk,[.06,0,0],18);
  top.oval(0,.668,.403,.114,.006,.104,lining,[.06,0,0],18);
  top.path([[0,.696,.166],[0,.766,.2],[0,.8,.3],[0,.775,.389],[0,.688,.441]],.01,h.trim);
  top.oval(0,.804,.304,.018,.012,.018,h.trim);
}

function rider(horse,h,silk){
  const seat=horse.getObjectByName('Rider');
  const body=jockey(horse,h,silk,raceHelmet);
  const number=canvasMap(128,128,(c,w,H)=>{
    c.fillStyle=h.silk;c.fillRect(0,0,w,H);
    c.strokeStyle=h.trim;c.lineWidth=6;c.strokeRect(5,5,118,118);
    c.textAlign='center';c.textBaseline='middle';c.font='900 100px Arial';
    c.fillStyle='#fff';c.fillText(h.id,64,70);
  });
  const badge=new T.Mesh(new T.PlaneGeometry(.225,.2),new T.MeshLambertMaterial({map:number}));
  badge.position.set(0,.34,-.022).sub(body.pelvis);badge.rotation.set(.73,Math.PI,0);
  body.chest.add(badge);
  for(const s of [-1,1]){
    const cloth=badge.clone();
    cloth.position.set(s*.396,-.235,-.189);
    cloth.rotation.set(0,s*Math.PI/2,0);cloth.scale.set(1.58,1.45,1);
    seat.add(cloth);
  }
  return body;
}

export function makeRunners(scene){
  const source=createRideModel();
  const skin=source.group.children.find(child=>child.isSkinnedMesh);
  const pose=clips(source,skin.skeleton.bones);
  const silk=painted({roughness:.66,side:T.FrontSide});
  const shade=canvasMap(128,128,c=>{
    const ramp=c.createRadialGradient(64,64,2,64,64,64);
    ramp.addColorStop(0,'rgba(22,32,13,.83)');ramp.addColorStop(.65,'rgba(22,32,13,.52)');
    ramp.addColorStop(1,'rgba(22,32,13,0)');c.fillStyle=ramp;c.fillRect(0,0,128,128);
  });
  const shadow=new T.Mesh(new T.PlaneGeometry(2.1,4.45).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
    map:shade,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }));
  const models=RUNNERS.map(h=>{
    const horse=copyRig(source.group);
    const mesh=horse.children.find(child=>child.isSkinnedMesh);
    const coat=mesh.material[0].clone();
    coat.color.setRGB(...h.coat);
    mesh.material=[coat,mesh.material[1],mesh.material[2]];
    mesh.castShadow=false;
    mountSkin(mesh,1.28,0,2.45);
    const body=rider(horse,h,silk);
    const base=shadow.clone();
    base.position.set(.14,.046,-.11);base.rotation.y=.13;
    horse.add(base);scene.add(horse);
    return {horse,body,bones:mesh.skeleton.bones,spine:horse.getObjectByName('Barrel')};
  });
  return function draw(h,showcase,eye=false){
    const model=models[h.id-1];
    const {horse,body,bones}=model,p=h.p;
    horse.visible=!showcase||showcase===h.id;
    if(!horse.visible)return;
    horse.position.set(p.x,p.y,p.z);
    horse.rotation.y=p.yaw+Math.atan2(h.side,Math.max(8,h.speed));
    pose(bones,h);
    // Roll through the barrel. Banking the root used to tip the shadow and
    // lift the outside hooves from the turf at each bend transition.
    const bank=T.MathUtils.smoothstep(Math.abs(p.nz),0,.175)*T.MathUtils.smoothstep(h.speed,3,13);
    model.spine.rotation.z+=.039*bank;
    body.pose(h,bank,eye);
  };
}
