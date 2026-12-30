import * as T from 'three';

export const lookouts={peaks:'群峰全景',crystal:'雪晶特写',needles:'枝头积雪',pines:'林线云杉',rocks:'冰碛岩群',forest:'松林远眺'};
export function snowTarget(id){
  const match=/^snow(?:-(fast|peaks|crystal|needles|rocks|pines|forest))?(?:-(fall|storm))?$/.exec(id);
  if(!match)return null;
  const [,view,sky]=match;
  return {sprint:view==='fast',lookout:view&&view!=='fast'?view:'',weather:sky==='fall'?'snow':sky||'clear'};
}

export function snowHash({sprint,lookout,weather}){
  const place=lookout?'-'+lookout:sprint?'-fast':'';
  const sky=weather==='snow'?'-fall':weather==='storm'?'-storm':'';
  return '#snow'+place+sky;
}

// Examine an exposed shoot of the same tree as the full-length view. Pick
// the side of the shoot with the clearest foreground, without hiding nearby
// geometry or moving the rest of the forest for the photograph.
function chooseShoot(site,sun,dx,dz,target) {
  const {x,y,z,c,s,width:w,height:h}=site,phase=.071*x+.043*z;
  function world(p) {
    const t=p.y,v=p.z+.12*Math.cos(phase*3.1)*t;
    const g=Math.sin(phase*5.4+18*t+v*1.8);
    const u=p.x+.18*Math.sin(phase*2.86)*t;
    return new T.Vector3(x+w*(c*u+s*v)*(1+.128*g),
      y+h*(t+t*(1-t)*(.23*Math.sin(phase*2.4)+.066*g)),z+w*(-s*u+c*v)*(1+.128*g));
  }
  const candidates=site.model.anchors.map(({end,base,load,shade})=>{
    const q=world(end),axis=q.clone().sub(world(base)).normalize();
    const u=(q.x-x)/w,v=(q.z-z)/w;
    const score=.8*Math.hypot(u,v)+.56*(u*sun.x+v*sun.z)+.35*(u*dx+v*dz)
      -1.08*Math.abs((q.y-y)/h-.47)+.064*load+.13*shade;
    return {q,axis,score};
  }).sort((a,b)=>b.score-a.score);
  const ray=new T.Vector3(),delta=new T.Vector3();
  let best=-Infinity,azimuth;
  for(const item of candidates.slice(0,14)){
    const {q,axis}=item;
    const bearing=Math.atan2(q.x-x,q.z-z);
    for(const turn of [-.98,.98,-.51,.51]){
      const angle=bearing+turn;
      ray.set(Math.sin(angle),.34,Math.cos(angle)).normalize();
      let score=item.score-.76*Math.abs(ray.dot(axis))+.2*ray.dot(sun);
      for(const other of candidates) {
        if(other===item)continue;
        delta.subVectors(other.q,q);
        const d=delta.dot(ray);
        if(d<0||d>1.33)continue;
        const r=delta.lengthSq()-d*d;
        if(r<.14)score-=.38*(1-r/.14);
      }
      if(score>best){best=score;azimuth=angle;target.copy(q)}
    }
  }
  return azimuth;
}

// An orbit uses a real planted site. Keep the skier and the race checkpoint
// at the station. Shadow coverage, flakes and the terrain follow the lens.
export function createLookout({camera,route,forest}){
  const target=new T.Vector3(),eye=new T.Vector3();
  let frame=null,yaw=0,tilt=0,scale=1;
  function compose(id){
    if(id==='peaks'){
      // A fixed observation point just above the summit. A long lens
      // changes the angle of view instead of dragging the eye into a cliff.
      const perch=route.at(58,-93);
      target.set(perch.x,route.height(perch.x,perch.z)+38,perch.z);
      return {panorama:true,azimuth:-.103,elevation:-.029,s:58};
    }
    if(id==='forest'){
      const valley=route.at(3400),ridge=route.at(3250);
      const offset=new T.Vector3(ridge.x+31-valley.x,ridge.y+48-valley.y,ridge.z-valley.z);
      target.set(valley.x,valley.y+5,valley.z);
      return {azimuth:Math.atan2(offset.x,offset.z),elevation:Math.asin(offset.y/offset.length()),
        range:offset.length(),angle:49,minimum:19,s:valley.s};
    }
    const rock=id==='rocks',detail=id==='needles';
    const mark=route.at(rock?54:3540);
    const site=forest.subject(rock?'rock':'tree',mark);
    const {x,y,z,width:w,height:h}=site;
    const road=route.nearest(x,z);
    const angle=(road.d<0?Math.PI/2:-Math.PI/2)-road.yaw;
    const dx=Math.sin(angle),dz=Math.cos(angle);
    target.set(x,y+h*(rock?.51:.515),z);
    if(id==='crystal'){
      target.x+=dx*w*1.64;target.z+=dz*w*1.64;
      return {azimuth:angle,elevation:.048,range:.388,minimum:.17,angle:37,s:road.s,crystal:true};
    }
    if(detail) return {
      azimuth:chooseShoot(site,forest.sun,dx,dz,target)??angle,
      elevation:.328,range:Math.min(1.03,Math.max(.64,.39*w)),
      angle:35,minimum:.38,s:road.s,sprig:true
    };
    return {azimuth:angle+(rock?.58:.28),elevation:rock?.07:.025,
      range:rock?w*3.48:h*1.66,angle:rock?44:46,
      minimum:rock?w*1.14:w*1.19,s:road.s};
  }
  function home(){
    if(!frame)return;
    yaw=frame.azimuth;tilt=frame.elevation;scale=1;
  }
  function update(p){
    const {range,minimum,angle,s}=frame;
    if(frame.panorama){
      const az=target.x+Math.cos(tilt)*Math.sin(yaw);
      camera.position.copy(target);
      camera.lookAt(az,target.y+Math.sin(tilt),target.z-Math.cos(tilt)*Math.cos(yaw));
      const halfAngle=.241*scale*Math.max(1,Math.min(1.7,1.05/camera.aspect));
      camera.fov=Math.min(83,360/Math.PI*Math.atan(halfAngle));camera.updateProjectionMatrix();
      p.x=target.x;p.y=target.y;p.z=target.z;p.s=s;p.yaw=yaw;p.speed=0;p.pose='lift';
      return;
    }
    const aspectFit=frame.crystal?1/Math.min(1,Math.max(.32,camera.aspect*1.14)):1+.33*Math.max(0,1-camera.aspect);
    const r=Math.max(minimum,range*scale*aspectFit);
    eye.set(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt)).multiplyScalar(r).add(target);
    eye.y=Math.max(eye.y,route.height(eye.x,eye.z)+.52);
    camera.position.copy(eye);camera.lookAt(target);
    if(frame.sprig)camera.userData.sprigFocus=eye.distanceTo(target);
    if(frame.crystal)camera.rotateX(-.032);
    camera.fov=angle+(camera.aspect<.8?8:0);camera.updateProjectionMatrix();
    p.x=target.x;p.y=target.y;p.z=target.z;p.s=s;p.yaw=-yaw;p.speed=0;p.pose='lift';
  }
  return {get active(){return !!frame},get frame(){return frame},target,
    set(id){camera.userData.sprigFocus=0;frame=id?compose(id):null;home()},update,home,
    drag(x,y){
      if(frame?.panorama){
        const gain=Math.tan(camera.fov*Math.PI/360)*2/Math.max(240,innerHeight);
        yaw-=x*gain;tilt=T.MathUtils.clamp(tilt+y*gain,-1.24,1.31);
      }else{yaw-=x*.005;tilt=T.MathUtils.clamp(tilt+y*.004,-.48,1.46)}
    },
    zoom(delta){
      scale=T.MathUtils.clamp(scale*Math.exp(delta*.0013),frame?.panorama?.2:.09,frame?.panorama?2.5:frame?.crystal?2:7);
    }
  };
}
