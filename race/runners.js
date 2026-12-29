import * as T from 'three';
import {clone as copyRig} from 'three/addons/utils/SkeletonUtils.js';
import {createRideModel} from '../ride-horse.js';
import {mountSkin} from '../ride-beast-render.js';
import {kit,painted} from '../atlas/mesh.js';
import {RUNNERS,limit} from './meet.js';
import {canvasMap} from './stadium.js';

// Sample the village horse's existing five-joint leg solve once. Skins share
// geometry and clip data, never a Skeleton or stride phase.
function clips(model,bones){
  const stand={speed:0,steer:0,time:0};
  const read=()=>bones.map(b=>[b.position.clone(),b.quaternion.clone(),b.scale.clone()]);
  const hand=new T.Group();
  model.seat.add(hand);
  model.update(0,stand);
  const idle=read();
  function sample(speed,count){
    const step=Math.min(7.54,1.254+.338*speed)/speed/count;
    const state={speed,steer:0,time:0};
    for(let i=0;i<count*3;i++)model.update(step,state);
    return Array.from({length:count},()=>{
      const pose=read();
      state.time+=step;
      model.update(step,state);
      return pose;
    });
  }
  const trot=sample(4.3,24),gallop=sample(17,36);
  hand.removeFromParent();
  return (rig,h)=>{
    const clip=h.speed<6?trot:gallop;
    const f=h.phase*clip.length,k=Math.floor(f);
    const a=clip[k],b=clip[(k+1)%clip.length],u=f-k;
    const mix=limit(1-h.speed/3,0,1);
    for(let i=0;i<rig.length;i++){
      const bone=rig[i];
      bone.position.lerpVectors(a[i][0],b[i][0],u);
      bone.quaternion.slerpQuaternions(a[i][1],b[i][1],u);
      bone.scale.lerpVectors(a[i][2],b[i][2],u);
      if(mix){
        bone.position.lerp(idle[i][0],mix);bone.quaternion.slerp(idle[i][1],mix);
        bone.scale.lerp(idle[i][2],mix);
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

function rider(seat,h,silk){
  const pants=0xf5f4e7,boots=0x20191e,skin=0xce8b67,navy=0x172526;
  const top=kit(),legs=kit();
  // Bent hips and knees follow the spine while the jockey folds into the
  // wind. Hands meet the existing reins and irons.
  for(const s of [-1,1]){
    const hip=[s*.128,.128,-.06],knee=[s*.38,-.17,.286],ankle=[s*.336,-.54,.062];
    legs.pole(hip,knee,.115,pants,14,.074);
    legs.oval(...knee,.079,.082,.083,pants);
    legs.pole(knee,ankle,.071,boots,12,.052);
    legs.pole([s*.369,-.24,.245],[s*.338,-.487,.098],.078,0x322525,12,.052);
    legs.pole([s*.443,-.247,.236],[s*.392,-.488,.097],.006,0x6f5045,6);
    legs.pole([s*.368,-.216,.26],[s*.367,-.245,.246],.081,0x683d2d,12);
    legs.pole(knee,[s*.378,-.205,.265],.076,h.silk,12);
    legs.oval(s*.336,-.573,.118,.062,.062,.14,boots);
    legs.oval(s*.337,-.62,.132,.061,.014,.132,navy);
    const shoulder=[s*.182,.46,.202],elbow=[s*.26,.223,.147],hand=[s*.18,.295,.446];
    top.oval(...shoulder,.082,.079,.082,h.silk);
    top.pole(shoulder,elbow,.078,h.silk,12,.05);
    top.pole([s*.206,.385,.184],[s*.223,.334,.173],.074,h.trim,12,.067);
    top.oval(...elbow,.058,.063,.059,h.silk);
    top.pole(elbow,hand,.058,h.silk,12,.037);
    top.pole([s*.199,.283,.38],hand,.044,h.trim,12,.039);
    top.oval(...hand,.046,.059,.058,boots);
    top.oval(s*.143,.311,.473,.026,.022,.035,0x30211a);
    for(let i=0;i<3;i++)top.oval(s*.18,.279+i*.012,.491,.027,.006,.009,0x49352a);
  }
  legs.oval(0,.108,-.062,.223,.122,.172,pants);
  top.revolve([[.125,.152,.104,0,-.05],[.18,.176,.109,0,-.005],[.31,.178,.13,0,.075],
    [.411,.22,.122,0,.169],[.475,.21,.096,0,.21],[.523,.08,.065,0,.25]],h.silk,22);
  top.oval(0,.164,-.019,.187,.038,.14,boots);
  top.pole([0,.463,.212],[0,.59,.311],.068,skin);
  top.pole([0,.502,.24],[0,.531,.265],.086,h.trim,16);
  // Silk chevron on the back, goggles and racing helmet.
  for(const s of [-1,1]){
    top.pole([0,.291,-.063],[s*.143,.415,.072],.017,h.trim);
    top.pole([0,.247,-.094],[s*.135,.367,.03],.01,h.trim);
  }
  raceHelmet(top,h,skin);
  legs.make(silk,'骑靴 · 马裤',seat);
  const body=top.make(silk,'骑师 · '+h.name,seat);
  const number=canvasMap(128,128,(c,w,H)=>{
    c.fillStyle=h.silk;c.fillRect(0,0,w,H);
    c.strokeStyle=h.trim;c.lineWidth=6;c.strokeRect(5,5,118,118);
    c.textAlign='center';c.textBaseline='middle';c.font='900 100px Arial';
    c.fillStyle='#fff';c.fillText(h.id,64,70);
  });
  const badge=new T.Mesh(new T.PlaneGeometry(.225,.2),new T.MeshLambertMaterial({map:number}));
  badge.position.set(0,.34,-.022);badge.rotation.set(.73,Math.PI,0);
  body.add(badge);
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
    const body=rider(horse.getObjectByName('Rider'),h,silk);
    const base=shadow.clone();
    base.position.set(.14,.046,-.11);base.rotation.y=.13;
    horse.add(base);scene.add(horse);
    return {horse,body,bones:mesh.skeleton.bones};
  });
  return function draw(h,showcase){
    const model=models[h.id-1];
    const {horse,body,bones}=model,p=h.p;
    horse.visible=!showcase||showcase===h.id;
    if(!horse.visible)return;
    horse.position.set(p.x,p.y,p.z);
    horse.rotation.set(0,p.yaw+Math.atan2(h.side,Math.max(8,h.speed)),p.bend&&h.speed>6?.038:0,'YXZ');
    pose(bones,h);
    const drive=Math.min(1,h.speed/11);
    body.rotation.x=-.09+drive*(.17+.044*Math.sin(h.phase*Math.PI*2));
    body.position.y=.022*drive*Math.cos(h.phase*Math.PI*2);
    body.rotation.z=drive*(h.p.bend?.07:0)-h.side*.054;
    body.position.z=-.27*body.rotation.x;
  };
}
