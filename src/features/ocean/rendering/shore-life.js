import {InstancedMesh,Object3D,BufferGeometry,Float32BufferAttribute,Mesh,MeshStandardMaterial,DoubleSide} from 'three';
import {group,ball,rod,bake} from './models.js';
import {radial,shore,random,bearing,islands,islandPoint,islandHeight,TAU} from '../../../world/ocean/domain/geography.js';
const {sin,cos,PI}=Math;
export function shell(color){
  const g=group();
  for(let i=-6;i<=6;i++)ball(g,i%2?color:0xffdbb7,sin(i*.18)*.052,0,cos(i*.18)*.052,.024,.031,.118,0,i*.18);
  return bake(g);
}
function guest(i){
  const g=group(),skin=[0xbd805c,0xda946d,0x895741][i%3],suit=[0xf06b51,0x12445a,0xffca57,0x26a8b3][i%4];
  ball(g,skin,0,1.62,0,.24,.3,.25);ball(g,0x302423,0,1.71,-.02,.26,.17,.27);
  ball(g,i%2?skin:suit,0,1.22,0,.46,.62,.3);
  ball(g,suit,0,.94,0,.44,.32,.33);
  bake(g);
  const limbs=[];
  for(const s of [-1,1]){
    const arm=group(g),leg=group(g);
    arm.position.set(.24*s,1.42,0);leg.position.set(.11*s,.88,0);
    ball(arm,skin,.034*s,-.31,0,.123,.7,.12);
    ball(leg,skin,0,-.42,0,.173,.89,.18);ball(leg,skin,0,-.83,.06,.14,.09,.25);
    limbs.push(arm,leg);
  }
  g.userData.pose=(t,swim)=>{
    g.rotation.x=swim?PI*.47:0;
    limbs.forEach((limb,j)=>limb.rotation.x=(j%2===0&&swim?t*3:sin(4*t+j%2*PI)*.48)+(j>=2?PI*(swim&&j%2===0):0));
  };
  return g;
}
function palm(g,x,y,z,h){
  const leaf=0x478356;
  rod(g,0x916543,[x,y-.5,z],[x+.15*h,y+h,z],.062*h);
  for(let i=0;i<9;i++){
    const a=TAU*i/9;
    ball(g,i%2?leaf:0x689c45,x+.15*h+sin(a)*h*.24,y+h+sin(i*4)*h*.08,z+cos(a)*h*.24,.14*h,.045*h,.66*h,sin(i*4)*.25,a);
  }
}
export function shoreline(root,geo,waves,eco){
  const beach=group(root),rng=random(544),base=PI/4;
  const shells=[],visitors=[],prints=[],trees=group(beach);
  const colors=[0xf47157,0xd58def,0x5edcc9,0xffb83a,0x578deb];
  for(let i=0;i<27;i++){
    const p=radial(3949-rng()*27,base+(rng()-.5)*.072);palm(trees,p.x,geo.bed(p.x,p.z),p.z,4+rng()*6);
  }
  bake(trees);
  for(let i=0;i<36;i++){
    const x=i===0?0:rng()*76-38,p=radial(i===0?3971:3971+rng()*17,base+x/shore),item=shell(colors[i%5]);
    item.position.set(p.x,geo.bed(p.x,p.z)+.038,p.z);item.rotation.y=i;item.scale.setScalar(1.5);
    beach.add(item);shells.push(item);
  }
  for(let j=0;j<15;j++){let m=guest(j);beach.add(m);visitors.push(m)}
  const trunk=group();palm(trunk,0,0,0,1);bake(trunk);
  const template=trunk.children[0],tree=new Object3D();
  const grove=islands.map(o=>{
    // Reuse one crown and trunk mesh, including on the larger islands.
    const count=Math.min(2600,Math.ceil(o.area/420));
    const g=new InstancedMesh(template.geometry,template.material,count);
    root.add(g);
    for(let j=0;j<count;j++){
      const u=.2+rng()*.73,stream=.18*sin(11*u);
      const a=j%4===0?stream+(rng()>.5?1:-1)*(.045+rng()*.064):(rng()-.5)*TAU;
      const angle=Math.abs(a-stream)<.034?stream+.05:a,p=islandPoint(o,angle,u);
      tree.position.set(p.x,geo.seaLevel+islandHeight(o,u,angle)-.25,p.z);
      tree.rotation.y=TAU*rng();tree.scale.setScalar(4+rng()*7);tree.updateMatrix();g.setMatrixAt(j,tree.matrix);
    }
    g.computeBoundingSphere();
    const riverGeometry=new BufferGeometry(),vertices=[],indices=[];
    // Trace a narrow stream down the valley, following both banks of the actual terrain.
    for(let j=0;j<=260;j++){
      const u=.18+.82*j/260,a=.18*sin(11*u);
      for(const side of [-1,1]){
        const b=a+side*.028,p=islandPoint(o,b,u);
        vertices.push(p.x,geo.bed(p.x,p.z)+.08+o.scale*.0005,p.z);
      }
      const n=j*2;
      if(j)indices.push(n-2,n-1,n,n,n-1,n+1);
    }
    riverGeometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
    riverGeometry.setIndex(indices);riverGeometry.computeVertexNormals();
    const river=new Mesh(riverGeometry,new MeshStandardMaterial({color:0x398f92,roughness:.23,side:DoubleSide}));
    root.add(river);
    const flock=group(root);
    for(let j=0;j<8;j++)for(const s of [-1,1])ball(flock,0xfff8ee,j*2+s*.37,j%3,j*3,.87,.09,.35,0,.2,s*.28);
    bake(flock);return {g,flock,river,o,count};
  });
  let last=null,foot=1,index=0;
  function update(t,p,walking){
    beach.visible=Math.abs(Math.hypot(p.x,p.z)-shore)<900;
    for(const [i,{g,flock,river,o,count}] of grove.entries()){
      const h=eco.habitats[i];
      const nearby=Math.hypot(o.x-p.x,o.z-p.z)<o.scale*1.6+1150;
      river.visible=nearby&&h.water>.08;
      g.visible=nearby&&h.plants>.08;g.count=Math.floor(count*h.plants);
      flock.visible=g.visible&&h.animals>1;flock.position.set(o.x+cos(t*.18)*70,geo.seaLevel+o.scale*.32+12+sin(t),o.z+sin(t*.18)*70);
      flock.rotation.y=-t*.18;
    }
    if(beach.visible)visitors.forEach((g,i)=>{
      const swim=i%2===1&&waves.state.grade<7;
      const a=base+((i-7)*6+sin(t*.22+i)*5)/shore;
      const p=radial(shore+(swim?17+i:-20-i),a);
      g.position.set(p.x,swim?waves.sample(p.x,p.z).y-.13:geo.bed(p.x,p.z),p.z);
      g.rotation.y=bearing(a+PI*.5);g.userData.pose(t+i,swim);
    });
    if(walking&&Math.abs(Math.hypot(p.x,p.z)-shore)<65){
      if(!last||Math.hypot(p.x-last.x,p.z-last.z)>.52){
        const a=last?Math.atan2(p.x-last.x,p.z-last.z):bearing(base);
        last={x:p.x,z:p.z};foot=-foot;
        let m=prints[index%64];
        if(!m){
          m=group(root);ball(m,0xad936b,0,0,0,.108,.021,.237);
          for(let i=0;i<5;i++)ball(m,0xa48b62,(i-2)*.019,0,.128,.02,.018,.028);
          bake(m);prints.push(m);
        }
        index++;const x=p.x+foot*.102*cos(a),z=p.z-foot*.102*sin(a);
        m.position.set(x,geo.bed(x,z)+.015,z);m.rotation.y=a;m.visible=true;m.userData.time=t;
      }
    }else last=null;
    for(const m of prints)if(m.visible){
      const p=m.position;
      if(t-m.userData.time>65||waves.sample(p.x,p.z).y>p.y)m.visible=false;
    }
  }
  return {update,shells,get footprints(){return prints.filter(m=>m.visible).length}};
}
