import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage,
  Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, OctahedronGeometry,
  Points, ShaderMaterial, Vector3,
} from 'three';
import { clamp, lerp, smoothstep } from '../../../engine/core/scalars.js';

const {cos, sin, PI, exp, max, min} = Math;
const turn = 2 * PI;
const stone = new Set(['ji','mace','chui','shuo','bang','liuxing']);
const piercing = new Set(['jian','qiang','shuo']);
const white = new Color(0xffffff);

// Each hit zone owns one continuous indexed sheet. The bright leading edge
// and thinner wake threads share its draw call. Position is the only dynamic
// attribute, and the gradient stays readable over both daylight and night.
function sheet(parent, count, segments, color, accent, fan, closed) {
  const size = count * (segments+1) * 2;
  const pos = new BufferAttribute(new Float32Array(size*3),3).setUsage(DynamicDrawUsage);
  const ink = new BufferAttribute(new Float32Array(size*4),4);
  const uv = new BufferAttribute(new Float32Array(size*2),2);
  const triangles = [];
  let i = 0;
  for (let ray=0; ray<count; ray++) {
    const hue = ray===1||ray===4 ? accent : color;
    const brightness = ray===0 ? 1 : ray===1 ? .83 : .63;
    for (let n=0; n<=segments; n++,i+=2) {
      const t = n / segments;
      const fade = closed ? 1 : sin(t*PI) ** (fan ? .42 : .31);
      for (let edge=0; edge<2; edge++) {
        uv.setXY(i+edge,t,edge);
        ink.setXYZW(i+edge,hue.r,hue.g,hue.b,brightness*fade);
      }
      if (n<segments) triangles.push(i,i+1,i+2,i+1,i+3,i+2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(triangles);
  geometry.setAttribute('position',pos);
  geometry.setAttribute('ink',ink);
  geometry.setAttribute('uv',uv);
  const material = new ShaderMaterial({
    transparent:true, depthWrite:false, side:DoubleSide, toneMapped:false,
    uniforms:{age:{value:0},strength:{value:1}},
    vertexShader:`
      attribute vec4 ink;
      varying vec4 hue;
      varying vec2 f;
      varying float nearFade;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        nearFade=smoothstep(.17,.96,-v.z);
        f=uv;hue=ink;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec4 hue;
      varying vec2 f;
      varying float nearFade;
      uniform float age,strength;
      void main(){
        float u=f.x,v=f.y;
        float whisk=sin(52.*v+14.*u+3.*sin(13.*u+age*11.)+age*18.);
        float grit=sin(122.*v+27.*u+4.*sin(17.*u)+age*28.);
        float flow=clamp(.64+whisk*.19+grit*.1+.12*sin(8.*u+age*39.),0.,1.);
        float core=exp(-pow(abs(v-.925)*18.,2.));
        float alpha=strength*hue.a*nearFade*smoothstep(0.,.24,v);
        alpha*=smoothstep(.0,.046,1.-v)*(.19*flow+pow(v,1.62)*flow+core*.58);
        vec3 color=mix(hue.rgb*(.68+.6*flow),vec3(1.),core*.96);
        gl_FragColor=vec4(color,min(.98,alpha));
      }`,
  });
  material.forceSinglePass = true;
  const mesh = new Mesh(geometry,material);
  mesh.name = '兵器 · 刃光';
  mesh.renderOrder = 6;
  mesh.frustumCulled = false;
  parent.add(mesh);
  function update(age,power) {
    material.uniforms.age.value=age;
    material.uniforms.strength.value=power;
    pos.needsUpdate=true;
    mesh.visible=power>.004;
  }
  return {pos,update};
}

// The local +Z axis is always the actual collision direction, including the
// crossed hooks, the five claws and the two separately timed sword lanes.
function stream(root,id,zone,index,lane,color,accent,random,height) {
  const water=id==='cha'||id==='fu',claw=id==='zhua',cross=id==='gou',needle=piercing.has(id);
  const count=claw?3:water?8:6, segments=47;
  const ribbon=sheet(root,count,segments,color,accent,false,false);
  const dir=id==='jian'?(index?1:-1):cross?(lane?1:-1):claw?(lane-2)*.41:1;
  const rays=Array.from({length:count},(_,n)=>({
    phase:random()*turn,angle:turn*(n-1)/(count-1),jet:.91+random()*.16,
    thick:n===0?(water?.96:claw?.436:.807):.051+.169*random(),
  }));
  return (age,power,growth) => {
    ribbon.update(age,power);
    if(power<=.004)return;
    let i=0;
    for(let n=0;n<count;n++){
      const ray=rays[n];
      for(let k=0;k<=segments;k++){
        const u=k/segments,progress=u*growth,bend=sin(PI*u);
        const theta=ray.angle+u*(water?3.7:needle?6.44:2.91)+age*7.41;
        let y=.68+.21*sin(PI*progress),x=0;
        if(water)y=.34+.34*bend+.52*bend*growth*ray.jet+.157*sin(19*u+ray.phase+age*17)*bend;
        else if(claw){y=1.27-1.19*u+.348*bend;x=dir*bend*.31;}
        else if(cross){y=.64+.66*bend;x=dir*.4*bend;}
        else if(id==='liuxing'){y=.97+.54*bend-.68*u;x=.21*bend;}
        if(n){
          const r=zone.width*(.105+.49*bend);
          x+=r*cos(theta);y+=r*sin(theta)*.63;
        }
        const width=ray.thick*(.19+.81*bend)*power**.47;
        const angle=n?theta:claw?dir*.26:water?dir*.24:needle?dir*.57:0;
        const dx=width*sin(angle),dy=width*cos(angle),z=progress*zone.length;
        const floor=height(progress);
        ribbon.pos.setXYZ(i++,x-dx*.66,floor+max(.07,y-dy*.66),z);
        ribbon.pos.setXYZ(i++,x+dx*.34,floor+max(.07,y+dy*.34),z);
      }
    }
  };
}

function sweep(root,id,zone,index,lane,color,accent,random,height) {
  const bird=id==='tang',fan=zone.kind==='fan',moon=id==='ji';
  const count=bird?9:id==='yue'?5:fan?4:3,segments=fan?63:84;
  const ribbon=sheet(root,count,segments,color,accent,fan,!fan);
  const widths=Array.from({length:count},(_,n)=>n===0?(moon?.975:1.02):bird?.314:.135+.265*random());
  const inner=zone.inner||0,angle=zone.sweep||turn;
  const arc=Array.from({length:segments+1},(_,k)=>{
    const s=k/segments,a=(s-.5)*angle,roll=bird&&!lane?1-s:s;
    return {a,x:sin(a),z:cos(a),roll,bend:fan?sin(PI*roll):1,ground:height(s)};
  });
  return (age,power,growth) => {
    ribbon.update(age,power);
    if(power<=.004)return;
    const twist=age*6.54;
    let i=0;
    for(let n=0;n<count;n++){
      const radius=inner+(zone.radius-inner)*lerp(.073,1,growth)*(1-n*(bird?.046:.061));
      for(const {a,x,z,roll,bend,ground} of arc){
        let r=inner+(radius-inner)*(.988-.128*(1-bend)),y=fan?.73:.259;
        if(id==='dao')y=index?.479+.56*roll:1.47-1.12*roll;
        else if(id==='gun'||id==='guai')y=index?.45+.5*roll:1.05-.51*roll;
        else if(bird){y=.67+1.43*roll*roll+bend*.29-.109*n;r+=.48*bend;}
        else if(moon)y=.326+1.11*bend;
        else if(id==='bang')y=.44+.17*bend;
        else if(id==='yue')y=.74+.3*sin(a*2+twist);
        else if(id==='fu')y=.47+.241*cos(a*7+twist);
        else if(id==='mace')y=.95-.19*roll;
        else if(!fan)y=.228+.083*cos(a*8+twist);
        y+=n*(bird?.028:.079)*sin(2*a+twist+n);
        const width=min(r-inner,widths[n]*(fan?.064+.936*bend:1)*(.43+.57*power));
        const drop=fan&&id!=='bang'?-.091:stone.has(id)?-.44:id==='fu'?-.78:-.31;
        const v=bird?.47*n/(count-1)*roll:0;
        const floor=ground*r/zone.radius;
        ribbon.pos.setXYZ(i++,x*(r-width),floor+max(.043,y-width*drop-v),z*(r-width));
        ribbon.pos.setXYZ(i++,x*r,floor+max(.044,y+v),z*r);
      }
    }
  };
}

// The whip falls once at each of its two off-centre circles. This local
// filament has no weather event or shared state with the thunder hammer.
function fork(root,index,color,random) {
  const count=7,steps=30;
  const arc=sheet(root,count,steps,color,white,false,false);
  let frame=-1;
  return age=>{
    arc.update(age,age<.3?1-smoothstep(age,.113,.3):0);
    const f=Math.floor(age*23);
    if(f===frame||age>=.3)return;
    frame=f;
    let i=0;
    for(let branch=0;branch<count;branch++){
      const a=branch*2.4,wide=branch?.077:.148;
      for(let k=0;k<=steps;k++){
        const u=k/steps;
        const jitter=(random()-.5)*(.083+.44*sin(PI*u));
        const x=branch?sin(a)*u*1.28+jitter:(index?.34:-.41)*u+jitter;
        const y=branch?u*(6-branch)*.44+.18:5.83*u;
        const z=branch?cos(a)*u*1.28+jitter:.12*u-jitter*.57;
        arc.pos.setXYZ(i++,x-wide,y,z-wide*.8);
        arc.pos.setXYZ(i++,x+wide,y,z+wide*.8);
      }
    }
  };
}

function scatter(root,color,random,weight,count) {
  const velocity=new BufferAttribute(new Float32Array(count*3),3);
  for(let n=0;n<count;n++){
    const a=turn*random(),r=(.52+3.2*random())*weight;
    velocity.setXYZ(n,sin(a)*r,(.3+5.6*random())*weight,cos(a)*r);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',velocity);
  const material=new ShaderMaterial({
    uniforms:{age:{value:0},hue:{value:color}},transparent:true,depthWrite:false,blending:AdditiveBlending,
    vertexShader:`
      uniform float age;
      varying float opacity;
      void main(){
        vec3 p=position*age;
        p.y-=6.4*age*age;
        vec4 v=modelViewMatrix*vec4(p,1.);
        opacity=max(0.,1.-age*1.97)*step(-.04,p.y)*smoothstep(.12,.8,-v.z);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((38.+position.y*3.)/max(.1,-v.z),1.,16.);
      }`,
    fragmentShader:`
      uniform vec3 hue;
      varying float opacity;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(hue+vec3(.53),opacity*exp(-r*r*15.));
      }`,
  });
  const points=new Points(geometry,material);
  points.frustumCulled=false;
  points.name='兵器 · 火星';
  root.add(points);
  return age=>{
    points.visible=age>=0&&age<.51;
    material.uniforms.age.value=max(0,age);
  };
}

function gravel(root,random) {
  const mesh=new InstancedMesh(new OctahedronGeometry(.077),new MeshBasicMaterial({color:0x86735f}),27);
  const bit=new Object3D();
  mesh.name='兵器 · 碎石';
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  root.add(mesh);
  const chunks=Array.from({length:mesh.count},(_,i)=>{
    const a=i*2.4+random()*.43,r=1.65+random()*5.75;
    return {x:r*sin(a),z:r*cos(a),vy:.75+random()*5.8,delay:random()*.04,spin:random()*36,size:random()*.91+.37};
  });
  return age=>{
    mesh.visible=age>=0&&age<.56;
    if(!mesh.visible)return;
    for(let i=0;i<chunks.length;i++){
      const {x,z,vy,delay,spin,size}=chunks[i];
      const t=max(0,age-delay),d=.39*(1-exp(-t*2.67));
      bit.position.set(x*d,vy*t-11.51*t*t,z*d);
      bit.rotation.set(spin,spin*t,1.75*spin*t);
      const k=age<delay||bit.position.y<-.09?0:size*(1-smoothstep(t,.092,.547));
      bit.scale.set(k,k*.84,k*1.31);
      bit.updateMatrix();
      mesh.setMatrixAt(i,bit.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}

function effect(root,update) {
  update(0);
  return {update,dispose(){
    root.removeFromParent();
    root.traverse(node=>{
      if(node.isInstancedMesh)node.dispose();
      node.geometry?.dispose();
      node.material?.dispose();
    });
  }};
}

export function weaponWave(scene,cast,zone,lane,groundAt) {
  const {id,color}=cast.form, index=cast.next-1;
  const root=new Group(),burst=new Group();
  root.name='兵器 · '+cast.form.action;
  root.rotation.y=cast.heading+(zone.angle||0);
  groundAt(0,0,root.position);
  scene.add(root);
  let seed=4537+index*791+lane*17;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const line=zone.kind==='line',fan=zone.kind==='fan',heavy=stone.has(id);
  const ink=new Color(id==='cha'||id==='fu'?0x53ccff:id==='tang'?0xff6639:id==='bian'?0x80b9ff:color);
  const accent=new Color(color).lerp(white,.35);
  // Sample heights once per zone, never on the frame's dense ribbon grid.
  const samples=line?15:24,tmp=new Vector3();
  const profile=Array.from({length:samples+1},(_,i)=>{
    const u=i/samples,a=(u-.5)*(zone.sweep||turn);
    groundAt(line?0:sin(a)*zone.radius,line?u*zone.length:cos(a)*zone.radius,tmp);
    return tmp.y-root.position.y;
  });
  function height(u){
    const at=u*samples,i=Math.min(samples-1,Math.floor(at));
    return lerp(profile[i],profile[i+1],at-i);
  }
  const paint=(line?stream:sweep)(root,id,zone,index,lane,ink,accent,random,height);
  const flash=id==='bian'?fork(root,index,ink,random):null;
  burst.position.set(0,line?height(.895)+.17:fan?.67:.09,line?zone.length*.895:fan?zone.radius*.73:0);
  root.add(burst);
  const dust=scatter(burst,ink,random,heavy?1.33:.83,45);
  const chunks=heavy?gravel(burst,random):null;
  return effect(root,age=>{
    const strength=1-smoothstep(age,.072,.57);
    const growth=max(.034,1-(1-clamp(age/(line?.218:.282),0,1))**2.31);
    paint(age,strength,growth);
    flash?.(age);
    dust(age-(line?.157:.039));
    chunks?.(age-(line?.131:.015));
  });
}

export function contactSparks(scene,form,point) {
  const root=new Group();
  root.position.copy(point);
  scene.add(root);
  let seed=629;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const dust=scatter(root,new Color(form.color),random,form.isBasic?.42:.8,form.isBasic?24:46);
  return effect(root,dust);
}
