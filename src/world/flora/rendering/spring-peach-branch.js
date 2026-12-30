import * as T from 'three';
import {peachFlower,peachBud} from './spring-peach-flower.js';
import {randomStream} from '../domain/spring-blossom-plots.js';

const {sin,cos,PI}=Math;
const v=(...xyz)=>new T.Vector3(...xyz),up=v(0,1,0);
const paint=(hex,brightness=1)=>new T.Color(hex).multiplyScalar(brightness);
export const shootU=angle=>.19+.136*cos(angle);

// The petal atlas leaves its lower left corner unprinted. Pack the young
// shoot here so its epidermis and lenticels never cost another draw or map.
export function peachShootAtlas(map){
  const c=map.image.getContext('2d'), r=randomStream(184391);
  const S=map.image.width,w=.30*S,h=.46*S;
  c.save();c.translate(.04*S,.53*S);
  c.beginPath();c.rect(0,0,w,h);c.clip();
  c.fillStyle='#834133';c.fillRect(0,0,w,h);
  for(let i=0;i<480;i++){
    const x=r(0,w),y=r(-h*.18,h),span=r(28,h*.66);
    c.strokeStyle=r()<.43?'rgba(46,25,12,.18)':'rgba(233,170,84,.134)';
    c.lineWidth=r(.24,3.3);c.beginPath();c.moveTo(x,y);
    c.quadraticCurveTo(x+r(-8,8),y+span*.51,x+r(-11,11),y+span);c.stroke();
  }
  for(let i=0;i<1250;i++){
    const x=r(0,w),y=r(0,h),width=r(.55,2.4);
    c.fillStyle=r()<.5?'rgba(46,18,11,.22)':'rgba(238,201,128,.22)';
    c.fillRect(x,y,width,r(.44,1.44));
  }
  for(let i=0;i<56;i++){
    const x=r(0,w),y=r(0,h),width=r(3,12),height=r(.71,2.5),roll=r(-.17,.17);
    // Recessed, broken horizontal slits, with a pale raised lower lip.
    // The dimensions are in the original stem swatch, before projection.
    c.save();c.translate(x,y);c.rotate(roll);
    for(const [tone,dy,k] of [['#4a281fa6',-.32,1.24],['#c59c6cce',.68,1],['#f2d6a875',1.05,.67],['#602e23c2',-.24,.61]]){
      const a=k*width,b=k*height,u=.12*a*sin(i*8.4);
      c.fillStyle=tone;c.beginPath();c.moveTo(-a,dy);
      c.bezierCurveTo(-a*.74,dy-b,u,dy-1.52*b,a,dy-.05*b);
      c.quadraticCurveTo(-u,dy+.94*b,-a,dy);c.fill();
    }
    c.restore();
  }
  c.restore();
  // A narrow area beside the bark holds a folded peach leaf. Continue the
  // veins across the fold, with each lateral turning towards the tip.
  c.save();c.translate(.414*S,.977*S);c.scale(1,-1);
  const span=.060*S;
  c.beginPath();c.rect(-span,-6,2*span,h);c.clip();
  const leaf=c.createLinearGradient(0,-6,0,h);
  leaf.addColorStop(0,'#92703b');leaf.addColorStop(.24,'#92aa40');
  leaf.addColorStop(.67,'#b7c35a');leaf.addColorStop(1,'#d9cf78');
  c.fillStyle=leaf;c.fillRect(-span,-6,2*span,h);
  for(const side of [-1,1]){
    for(let i=0;i<15;i++){
      const y=(i+r(.16,.87))*h/16,dist=r(.081,.19)*h;
      c.beginPath();c.moveTo(0,y);
      c.quadraticCurveTo(side*span*.8,y+dist*.36,side*span,y+dist);
      c.strokeStyle='rgba(87,101,31,.41)';c.lineWidth=r(1.8,3);c.stroke();
      c.strokeStyle='rgba(242,237,157,.8)';c.lineWidth=r(.64,1.5);c.stroke();
    }
  }
  c.fillStyle='#dece81';c.beginPath();c.moveTo(-2.6,-5);c.lineTo(2.6,-5);c.lineTo(0,h);
  c.closePath();c.fill();c.restore();
  map.needsUpdate=true;
  return map;
}

// Add tiny teeth along each margin only at macro range.
export function youngLeaf(buf,base,dir,length,width,roll,steps){
  const axis=dir.clone().normalize();
  const wing=axis.clone().cross(Math.abs(axis.y)<.94?up:v(0,0,1)).normalize().applyAxisAngle(axis,roll);
  const face=wing.clone().cross(axis).normalize();
  const fine=steps>3;
  if(fine)steps*=4;
  for(let j=0;j<=steps;j++){
    const t=j/steps,w=width*(.01+Math.sin(t*PI)*(1.18-.36*t));
    const spine=base.clone().addScaledVector(axis,t*length).addScaledVector(face,.74*width*sin(t*PI));
    const edge=wing.clone().applyAxisAngle(axis,t*.59);
    for(let i=-1;i<=1;i++){
      const tooth=fine&&(j+(i>0?1:0))%2===0?.078*sin(PI*t):0;
      const point=spine.clone().addScaledVector(edge,i*w*(1+tooth)).addScaledVector(face,Math.abs(i)*w*.37);
      const shade=paint(i?(i<0?0xebffbd:0xc4ecbd):0xfffbd4,.63+.46*t+.09*sin(t*42)*i);
      const k=buf.put(point,shade,.414+.052*i,.028+.43*t);
      if(j&&i!==-1)buf.index.push(k-4,k-3,k,k-4,k,k-1);
    }
  }
}

// Dimensions in metres. A single slender fruiting shoot carries one or two
// lateral flowers beside a vegetative bud at each node. The terminal remains
// leafy. The camera sees the same wood, calyces and filaments from every side.
function specimen(buf,close){
  const r=randomStream(113917);
  const twig=[[0,0,0],[34,17,26],[69,26,49],[99,39,63],[128,51,76],[154,65,85],
    [183,76,86],[207,86,83],[243,105,74],[270,116,71],[301,127,66]]
    .map(a=>v(...a).multiplyScalar(.001));
  const curve=new T.CatmullRomCurve3(twig),sides=close?16:5,steps=close?8:2,segments=steps*(twig.length-1);
  let normal=up.clone();
  for(let j=0;j<=segments;j++){
    const t=j/segments,point=curve.getPoint(t),dir=curve.getTangent(t);
    const across=dir.clone().cross(normal).normalize();
    normal=across.clone().cross(dir);
    const joint=Math.max(0,1-2*Math.abs(j/steps-Math.round(j/steps)));
    const rad=(.00383-.00257*t)*(.98+.22*joint*joint);
    for(let i=0;i<sides;i++){
      const a=i/sides*2*PI;
      const nodalRidge=rad*(1.+.037*sin(a*5+6*t)+.065*joint*cos(2*a+7*t));
      const p=point.clone().addScaledVector(normal,cos(a)*nodalRidge).addScaledVector(across,sin(a)*nodalRidge);
      const tint=paint(0xb6f4bd).lerp(paint(0xffe6ed),.67+.32*cos(a));
      const light=(1.06+.072*sin(7*a+t))*(1-.25*joint);
      const k=buf.put(p,tint.multiplyScalar(light),shootU(a+.51*t+.12*sin(17*t)),.023+.43*Math.abs((j/steps)%2-1));
      const prev=i?k-1:k+sides-1;
      if(j)buf.index.push(prev-sides,k-sides,k,prev-sides,k,prev);
    }
  }
  const flowerAxis=v(-.055,.095,1).normalize();
  const base=twig[6].clone().addScaledVector(flowerAxis,.00261);
  peachFlower(buf,base,flowerAxis,.0174,r,{opening:.93,detail:close?'macro':'near'});
  const anchor=base.clone().addScaledVector(flowerAxis,.0059);
  const bud=(i,dir,size,opening,detail='near')=>{
    dir.normalize();
    peachBud(buf,twig[i].clone().addScaledVector(dir,.00325-.00016*i),dir,size,r,{opening,detail:close?detail:'light'});
  };
  bud(5,v(-.45,.87,.55),.0047,.46,'macro');
  bud(6,v(.13,-.98,-.46),.0044,.29,'near');
  bud(8,v(.14,.98,.6),.0049,.53);
  for(const [j,x,y,z] of [[1,-.3,.46,.9],[3,-.74,-.43,.51],[4,-.2,.89,-.56],
    [7,.18,-.77,.64],[9,-.1,.5,1]]){
    const dir=v(x,y,z).normalize(),root=twig[j].clone().addScaledVector(dir,.0022);
    const detail=close?(j===4||j===7?'macro':'near'):'light';
    peachFlower(buf,root,dir,r(.014,.017),r,{detail,opening:j===7?.65:r(.65,.94)});
  }
  for(const i of [2,5,7,8,10]){
    const a=i===5?v(.29,.73,-.54):i===7?v(.48,.86,.75):i===10?v(1,.32,.11):v(.48,-.7,-.61);
    youngLeaf(buf,twig[i],a,r(.013,.019),r(.0018,.0029),r(-.81,.81),close?12:3);
  }
  return {anchor,eye:anchor.clone().add(v(.056,.045,.143))};
}

// Place a single macro spur on a real tree beside the lane. Keep its physical
// scale independent of the orchard's random non-uniform per-tree scaling.
// It shares the tree's matrix, wind and shader; other cameras incur no draw.
export function blossomPortrait(scene,garden,origins,material,makeBuffer,build=specimen){
  const {place,trees}=garden;
  const {cherry}=garden.route;
  const entry=v(...place.eye);
  const forward=v(...place.target).sub(entry).normalize();
  const goal=entry.clone().addScaledVector(forward,5.3);
  let score=Infinity,chosen;
  for(const tree of trees){
    const origin=origins[tree.variant];
    if(!origin)continue;
    const position=origin.clone().applyMatrix4(tree.matrix);
    const side=v(1,0,0).transformDirection(tree.matrix);
    const cost=position.distanceTo(goal)+(tree.avenue?0:18)+Math.abs(position.y-goal.y)*.6;
    if(cost<score){score=cost;chosen={tree,position,side}}
  }
  if(!chosen)return null;
  const {tree,position,side}=chosen;
  const across=up.clone().cross(side).normalize();
  const front=side.clone().applyAxisAngle(across,-.18);
  const pose=new T.Matrix4().makeBasis(across,front.clone().cross(across),front).setPosition(position);
  const inverse=tree.matrix.clone().invert().multiply(pose);
  function finish(buf){
    const g=buf.done().applyMatrix4(inverse);
    g.setAttribute('springMix',new T.InstancedBufferAttribute(new Float32Array([1]),1));
    return g;
  }
  const main=makeBuffer(),small=makeBuffer();
  const {anchor,eye}=build(main,true);build(small,false);
  const geo=finish(main),coarse=finish(small);
  const mesh=new T.InstancedMesh(geo,material.mat,1);
  mesh.name=cherry?'樱花大道 · 枝头近摄':'桃花岛 · 桃枝近摄';
  mesh.matrixAutoUpdate=false;
  mesh.setMatrixAt(0,tree.matrix);mesh.setColorAt(0,paint(0xffffff));
  mesh.receiveShadow=true;mesh.castShadow=false;
  mesh.computeBoundingSphere();mesh.boundingSphere.radius+=.16;
  mesh.visible=false;scene.add(mesh);
  const target=anchor.applyMatrix4(pose);
  return {
    place:{...place,id:cherry?'sakura-flower':'peach-flower',eye:eye.applyMatrix4(pose).toArray(),target:target.toArray(),fov:cherry?22.5:20.5},
    update(camera,inspect){
      const d=camera.position.distanceToSquared(target);
      mesh.visible=d<7.4*7.4;
      if(mesh.visible)mesh.geometry=inspect&&d<2.25?geo:coarse;
    }
  };
}
