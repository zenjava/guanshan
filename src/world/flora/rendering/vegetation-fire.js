import {BufferGeometry,Float32BufferAttribute,Group,Mesh,ShaderMaterial,Vector3,DoubleSide} from 'three';
import {projectileLayers} from '../../../features/rides/rendering/rides-projectile-batch.js';

const {sin,cos,min,max}=Math, tau=2*Math.PI;
const smoke=[.18,.155,.13],ash=[.085,.077,.073],orange=[2.9,.53,.037],gold=[3.1,1.62,.26];
const markMaterial=new ShaderMaterial({
  transparent:true,depthWrite:false,side:DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,
  vertexShader:'varying vec2 spot; void main(){spot=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 spot;
    void main(){
      float edge=length(spot), noise=sin(spot.x*36.+sin(spot.y*23.))*sin(spot.y*41.);
      float mask=1.-smoothstep(.24,.98,edge+.14*noise);
      gl_FragColor=vec4(mix(vec3(.035,.023,.015),vec3(.076,.055,.034),edge),mask*.93);
    }`,
});

function scorch(center,floor,size){
  const coords=[0,.035,0],uv=[0,0],index=[];
  const slices=16;
  for(let ring=1;ring<=3;ring++)for(let i=0;i<slices;i++){
    const a=i/slices*tau,r=ring/3;
    const u=cos(a)*r,v=sin(a)*r,x=u*size,z=v*size;
    coords.push(x,floor(center.x+x,center.z+z)-center.y+.075,z);
    uv.push(u,v);
    const at=1+(ring-1)*slices+i,next=1+(ring-1)*slices+(i+1)%slices;
    if(ring===1)index.push(0,next,at);
    else index.push(at-slices,next,at,at-slices,next-slices,next);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(coords,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setIndex(index);
  const mesh=new Mesh(geometry,markMaterial);
  mesh.name='草地 · 焦痕';mesh.position.copy(center);mesh.raycast=()=>{};
  return mesh;
}

export function vegetationFire(scene,floor,weather){
  const group=new Group();
  group.name='植被 · 燃烧';
  scene.add(group);
  const {vapor,light}=projectileLayers(group), fires=[],marks=[];
  const p=new Vector3(),tail=new Vector3();
  let serial=0;
  function ignite(point,size,ground,follow,lifetime=ground?9:13){
    const close=fires.find(f=>f.point.distanceToSquared(point)<1.65**2);
    if(close){close.age=min(close.age,1.8);return}
    const id=++serial;
    if(fires.length>=26)fires.shift();
    const wet=max(weather?.uWet?.value||0,weather?.uRain?.value||0);
    fires.push({point:point.clone(),size,follow,age:0,life:lifetime*(1-.35*wet),id});
    if(ground&&!marks.some(mark=>mark.position.distanceToSquared(point)<1.45**2)){
      const mesh=scorch(point,floor,2.05*size);
      marks.push(mesh);group.add(mesh);
      if(marks.length>40){
        const old=marks.shift();old.removeFromParent();old.geometry.dispose();
      }
    }
  }
  function update(dt){
    if(!fires.length)return;
    let active=0;
    const wind=weather?.uVelocity?.value;
    for(const f of fires){
      f.age+=dt;
      if(f.age>=f.life+3.2)continue;
      fires[active++]=f;
      const {point,size,age,id}=f;
      f.follow?.(point);
      const fade=min(1,max(0,(f.life-age)/2.8));
      for(let i=0;i<14;i++){
        const a=id*2.63+i*2.399963,t=(age*(.93+i%3*.23)+i*.613)%1;
        const s=size*(.24+.63*t),r=size*(.19+.052*i);
        p.set(point.x+cos(a)*r+(wind?.x||0)*t*.16,point.y+size*(.12+2.03*t),
          point.z+sin(a)*r+(wind?.y||0)*t*.16);
        const alpha=fade*(1-t)*min(1,age*8)*(.39+.18*sin(a+age*21));
        vapor.sprite(p,s,i%3?orange:gold,alpha,1,a+sin(age*3+i)*.55);
        light.sprite(p,s*.67,i%3?orange:gold,alpha*.57);
        if(i%2===0){
          p.y+=t*size*1.6;tail.copy(p);tail.y-=size*.18;
          light.line(tail,p,.019*size,gold,0,alpha*.87,.032*size);
        }
      }
      for(let i=0;i<12;i++){
        const a=id*1.89+i*2.399963,t=(age*.23+i/12)%1;
        if(t*4.35>age)continue;
        const opacity=min(1,max(0,(f.life+3.2-age)/3.2));
        p.set(point.x+cos(a)*size*t+(wind?.x||0)*t*1.35,point.y+size*(.54+6.8*t),
          point.z+sin(a)*size*t+(wind?.y||0)*t*1.35);
        vapor.sprite(p,size*(.51+1.64*t),i%3?smoke:ash,opacity*.29*sin(Math.PI*t),1,a+age*.13);
      }
    }
    fires.length=active;
    vapor.flush();light.flush();
  }
  return {ignite,update};
}
