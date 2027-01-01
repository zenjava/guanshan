import * as T from 'three';
import {part,ball,group,bake,rod} from './models.js';
import {TAU,random,clamp} from '../../../world/ocean/domain/geography.js';
const {sin,cos,PI}=Math;
function animal(s){
  const g=group(),c=s.color,f=s.form;
  if(['lobster','crab','shrimp'].includes(f)){
    ball(g,c,0,0,0,.48,.26,f==='crab'?.38:.86);
    for(const sign of [-1,1]){
      for(let i=0;i<5;i++){
        const z=.15-i*.081;
        rod(g,c,[0,0,z],[sign*.38,.08,z*2],.042);
        rod(g,c,[sign*.38,.08,z*2],[sign*.51,-.15,z*2.2],.032);
      }
      if(f!=='shrimp')ball(g,c,sign*.36,.08,.42,.18,.13,.32,0,-sign*.42);
    }
  }else if(['octopus','squid','anemone','urchin'].includes(f)){
    const up=f==='anemone'||f==='urchin';
    ball(g,c,0,0,.12,.45,.42,.62);
    for(let i=0;i<12;i++){
      let x=.52*sin(i*TAU/12),z=.52*cos(i*TAU/12);
      if(up)rod(g,c,[0,0,0],[x,.41+.15*sin(i),z],.075);
      else rod(g,c,[0,0,0],[x,z*.4,-.51],.085);
    }
  }else if(f==='shell'||f==='oyster'){
    for(let i=-4;i<=4;i++)ball(g,c,sin(i*.23)*.35,0,cos(i*.23)*.33,.21,.31,.93,0,i*.23);
  }else if(f==='horse'){
    ball(g,c,0,0,0,.29,.74,.34,-.38);ball(g,c,0,.34,.17,.23,.26,.42);
    ball(g,c,0,.32,.39,.1,.1,.33);
  }else{
    const mammal=['whale','orca','sperm','dolphin','seal','lion','manatee'].includes(f);
    const thick=f==='fish'||f==='clown';
    ball(g,c,0,0,0,.29,thick?.46:.28,.99);
    ball(g,0xdee6da,0,-.068,.04,.263,thick?.306:.18,.82);
    if(f==='sperm')ball(g,c,0,.055,.31,.304,.32,.42);
    if(f==='dolphin')ball(g,c,0,-.04,.49,.12,.076,.26);
    if(f==='lion'||f==='seal')ball(g,c,0,.09,.38,.23,.24,.27);
    if(f==='orca'||f==='shark'||f==='dolphin')part(g,'cone',c,0,.155,-.04,.074,.27,.23,-.33);
    for(const sign of [-1,1]){
      ball(g,c,sign*.174,-.049,.03,.11,.05,.28,0,-sign*.8);
      ball(g,c,mammal?sign*.105:0,mammal?0:sign*.086,-.47,mammal?.31:.045,mammal?.047:.23,.128,mammal?0:sign*.6,mammal?sign*.55:0);
      if(f==='orca')ball(g,0xffffff,sign*.126,.041,.174,.052,.082,.17);
      ball(g,0x101723,sign*.106,.037,.277,.043,.046,.045);
    }
    if(f==='clown')for(const z of [-.24,.014,.24])ball(g,0xfff3e2,0,0,z,.315-.12*Math.abs(z),.475-.2*Math.abs(z),.065);
    if(s.name==='鲸鲨')for(let i=0;i<32;i++)ball(g,0xe4e8d9,.095*sin(i),.114,.34*cos(7*i),.023,.023,.023);
  }
  return bake(g).children[0].geometry;
}
export function marineLife(root,eco,geo,waves){
  const school=group(root),pool=new Map(),rng=random(44);
  const reef=group(root);
  for(let i=0;i<44;i++){
    const x=(rng()-.5)*26,z=(rng()-.5)*26,c=[0xf57951,0xbd5287,0xfabd55,0x736adc][i%4];
    for(let j=-3;j<=3;j++){
      const h=.37+rng()*.52;
      rod(reef,c,[x,-.1,z],[x+j*.15,h,z+.18*cos(j)],.104);
      rod(reef,c,[x+j*.12,h*.76,z+.14*cos(j)],[x+j*.12+.23,h+.12,z+.19*cos(j)],.067);
    }
  }
  bake(reef);
  const coral=reef.children[0],branches=coral.geometry.attributes.position;
  const baseY=branches.array.slice(),colors=coral.geometry.attributes.color;
  const pigment=colors.array.slice();
  let reefAnchor,health=-1;
  const light=new T.PointLight(0x91fff4,14,22);school.add(light);
  const direction=new T.Vector3(),obj=new T.Object3D();
  let anchor=null;
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.52});
  function update(p,camera,t,depth){
    school.visible=depth>.4;reef.visible=false;
    if(!school.visible)return;
    light.position.copy(camera.position);camera.getWorldDirection(direction);
    if(!anchor||anchor.distanceTo(p)>32)anchor=p.clone().addScaledVector(direction,5);
    const bed=geo.bed(anchor.x,anchor.z),shallows=depth<55&&waves.state.mean-bed<65;
    if(shallows){
      if(reefAnchor!==anchor){
        reefAnchor=anchor;reef.position.set(anchor.x,bed,anchor.z);
        const elevations=new Map();
        for(let i=0;i<branches.count;i++){
          const x=branches.getX(i),z=branches.getZ(i),key=Math.round(x*4)*10000+Math.round(z*4);
          if(!elevations.has(key))elevations.set(key,geo.bed(anchor.x+x,anchor.z+z)-bed);
          branches.setY(i,baseY[3*i+1]+elevations.get(key));
        }
        branches.needsUpdate=true;coral.geometry.computeBoundingSphere();
      }
      const cover=eco.web.status.reef;
      if(Math.abs(cover-health)>.02){
        health=cover;
        for(let i=0;i<pigment.length;i++)colors.array[i]=.81+(pigment[i]-.81)*health;
        colors.needsUpdate=true;
      }
      reef.visible=true;
    }
    for(const m of pool.values())m.count=0;
    const hosts=eco.web.live('海葵');
    for(const a of eco.web.all){
      const {s,body}=a;
      if(body.decay>=1||s.reef&&!shallows)continue;
      if(depth>1500?s.name!=='深海端足虫':depth>200?!['sperm','squid','shrimp'].includes(s.form):s.form==='squid'||s.name==='深海端足虫')continue;
      if(shallows&&s.size>1)continue;
      if(s.size>4&&waves.state.mean-bed<14)continue;
      let m=pool.get(s);
      if(!m){m=new T.InstancedMesh(animal(s),material,s.count);m.frustumCulled=false;m.count=0;school.add(m);pool.set(s,m)}
      const bottom=['crab','oyster','shell','anemone','urchin','lobster','octopus'].includes(s.form);
      const host=s.form==='clown'&&hosts[a.id%hosts.length];
      const seed=host?host.id:a.id;
      const r=s.size>4?16+s.size:2+(seed%9)*.89;
      const angle=seed*2.39996+(host ? .45*cos(t+a.id)/r:bottom?0:t*(.17+1/r*.35));
      const x=anchor.x+sin(angle)*r,z=anchor.z+cos(angle)*r;
      const floor=geo.bed(x,z);
      if(floor>waves.state.mean-.45)continue;
      const size=s.size*(body.phase==='幼体'?.58:1)*(1-body.decay);
      const y=host?floor+.48+.13*sin(t*2+a.id):bottom?floor+.14*size:Math.max(floor+size*.22,Math.min(waves.state.mean-.4-size*.17,anchor.y+sin(angle*4)*1.7+a.id%5-2-body.decay*20));
      if(Math.hypot(camera.position.x-x,camera.position.y-y,camera.position.z-z)<size*.7+1)continue;
      obj.position.set(x,y,z);obj.rotation.set(0,angle+PI*.5+.13*sin(t*5+a.id),body.dead?PI:0);
      obj.scale.setScalar(size);obj.updateMatrix();m.setMatrixAt(m.count++,obj.matrix);
    }
    for(const m of pool.values())m.instanceMatrix.needsUpdate=true;
  }
  return update;
}
