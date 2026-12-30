import * as T from 'three';
import {kit,randFor} from '../../../world/atlas/rendering/statues/mesh.js';
import {LAP,STRAIGHT,R,WIDTH,lane,point} from '../domain/meet.js';
import {spectators} from './spectators.js';
const {PI,sin,cos}=Math;

export function canvasMap(w,h,paint){
  const paper=document.createElement('canvas');
  paper.width=w;paper.height=h;
  paint(paper.getContext('2d'),w,h);
  const map=new T.CanvasTexture(paper);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function sign(parent,text,w,h,x,y,z,rot,bg='#104936',ink='#fef2c9'){
  const map=canvasMap(Math.min(1024,Math.round(152*w/h)),152,(c,width,height)=>{
    c.fillStyle=bg;c.fillRect(0,0,width,height);
    c.strokeStyle='#e0be71';c.lineWidth=4;c.strokeRect(6,6,width-12,height-12);
    c.textAlign='center';c.textBaseline='middle';
    c.fillStyle=ink;c.font='bold 96px "Songti SC", Georgia, serif';
    c.fillText(text,width/2,height*.53,width*.91);
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,side:T.DoubleSide}));
  mesh.position.set(x,y,z);mesh.rotation.y=rot;
  parent.add(mesh);
}
function turf(random){
  const map=canvasMap(512,512,(c,w,h)=>{
    c.fillStyle='#cee1b4';c.fillRect(0,0,w,h);
    for(let i=0;i<13000;i++){
      c.fillStyle=i%2?'rgba(219,245,142,.51)':'rgba(40,72,24,.25)';
      c.fillRect(w*random(),h*random(),random()*2+.8,random()*6+2);
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide});
}
// One atlas for the whole home straight. The lowest row is a cutout flower
// border between the advertising boards and the first tier of spectators.
function homeStraight(scene){
  const panels=kit(),rand=randFor(2021);
  const map=canvasMap(1024,512,c=>{
    const labels=['观 山 杯','SHA TIN   •   TURF','草 地 赛 马 日'];
    const backgrounds=['#e8ddb9','#154a3b','#722a39'];
    for(let j=0;j<3;j++){
      c.save();c.translate(0,128*j);
      const ink=j?'#ffeabe':'#224839';
      c.fillStyle=backgrounds[j];c.fillRect(0,0,1024,128);
      c.strokeStyle='#d3af64';c.lineWidth=4;c.strokeRect(5,6,1014,116);
      c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';
      c.font=j===1?'bold 58px Georgia, serif':'bold 70px "Songti SC", serif';
      c.fillText(labels[j],512,68,603);
      for(const x of [122,902]){
        c.save();c.translate(x,64);
        c.beginPath();c.arc(0,0,37,0,PI*2);c.stroke();
        for(let i=0;i<3;i++){
          c.fillStyle=i===1?'#cd9c4d':ink;
          c.beginPath();
          c.moveTo(-45,16-i*12);c.lineTo(8+i*6,14-i*12);
          c.lineTo(20+i*6,5-i*12);c.lineTo(-30,11-i*12);
          c.closePath();c.fill();
        }
        c.restore();
      }
      c.restore();
    }
    const leaves=['#18482e','#35582f','#47753b','#6f8e45'];
    const petals=['#ffcc89','#d9515e','#f6efe0','#9a243d','#ed775c'];
    for(let i=0;i<1950;i++){
      const x=rand()*1024,y=418+rand()*86;
      c.fillStyle=leaves[Math.floor(4*rand())];c.beginPath();
      c.ellipse(x,y,5+rand()*10,5+rand()*4,rand()*PI,0,2*PI);c.fill();
    }
    for(let i=0;i<420;i++){
      const x=rand()*1024,y=402+rand()*61+8*Math.sin(x*.07);
      c.fillStyle=petals[(Math.floor(x/225)+Math.floor(rand()*2))%5];
      c.beginPath();c.arc(x,y,3+rand()*6,0,2*PI);c.fill();
      c.fillStyle='#f2c878';c.fillRect(x-1,y-3,3,3);
    }
  });
  const strip=Array.from({length:4},(_,i)=>{
    const g=new T.PlaneGeometry(1,1),uv=g.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setY(j,(3-i+uv.getY(j))/4);
    return g;
  });
  for(let j=0;j<20;j++)
    panels.add(strip[j%3],R+WIDTH+2.82,.79,-199+j*21,20.84,1.55,1,0xffffff,-PI/2);
  for(let n=0;n<3;n++)for(let k=0;k<16;k++){
    const z=-195+n*137+k*8.38;
    panels.add(strip[3],R+WIDTH+7.48,1.59,z,8.28,1.11,1,0xffffff,-PI/2);
  }
  panels.make(new T.MeshBasicMaterial({map,alphaTest:.36}),'看台前沿 · 赛牌和花带',scene);
  for(const g of strip)g.dispose();
}
function track(scene,material,random){
  const lawn=kit(),barrier=kit(),boards=kit();
  const surface=(from,to,colour)=>lawn.sheet(896,1,(u,v)=>{
    const p=point(u*LAP,from+v*(to-from));
    return [p.x,p.y,p.z];
  },(u,v,p)=>colour(u,v,p),true,[455,(to-from)/4]);
  // Alternating mowing stripes run across the line of travel.
  const grass=u=>Math.floor(112*u)%2?0x85b457:0x96c45f;
  surface(0,.6,(u,v)=>v?grass(u):0x60873d);
  surface(.6,WIDTH-.6,grass);
  surface(WIDTH-.6,WIDTH,(u,v)=>v?0x5c803e:grass(u));
  surface(-48,0,()=>0x77a954);
  surface(WIDTH,WIDTH+36,()=>0x79a85b);
  surface(-74,-48,()=>0xc3a077);
  surface(-R+4,-74,()=>0x8fb36b);
  lawn.make(turf(random),'草地 · A 栏',scene);
  const centre=new T.Mesh(new T.PlaneGeometry(1100,1350).rotateX(-PI/2),new T.MeshLambertMaterial({color:0x638f4e}));
  centre.position.y=-.24;scene.add(centre);
  const light=0xf9f9eb;
  // Box rail with a round top and angled braces. Long runs share one batch.
  for(const d of [0,WIDTH,-47,-75]){
    const fine=d===0||d===WIDTH;
    const segments=fine?504:168;
    const path=(i,y)=>{
      const p=point(i*LAP/segments,d);
      return [p.x,p.y+y,p.z];
    };
    for(let i=0;i<segments;i++){
      const p=point(i*LAP/segments,d);
      barrier.pole(path(i,1.06),path(i+1,1.06),fine?.085:.063,light,6);
      barrier.block(p.x,p.y+.516,p.z,.086,1.06,.094,light,p.yaw);
      if(fine&&i%4===0){
        const q=point(i*LAP/segments,d+(d===0?-.45:.45));
        barrier.pole([q.x,q.y+.01,q.z],path(i,.93),.046,light,5);
      }
    }
  }
  for(let left=200;left<=1800;left+=200){
    const p=point(-left,-.54);
    barrier.block(p.x,p.y+1.55,p.z,.18,3.11,.18,light,p.yaw);
    sign(scene,String(left),2.65,1.26,p.x,p.y+3.18,p.z,p.yaw+PI,left%400?'#9e2541':'#1a5d4a');
    const q=point(-left,WIDTH+.42);
    barrier.block(q.x,q.y+1.12,q.z,.32,2.38,.32,left%400?0xb44049:0xffffff,q.yaw);
  }
  for(let j=0;j<20;j++){
    const z=-199+j*21;
    boards.block(R+WIDTH+3,.79,z,.28,1.58,20.84,j%2?0xf1e5c7:0x15503e);
  }
  homeStraight(scene);
  // The photo-finish plane is at z = +215. Posts stay outside both rails.
  const z=STRAIGHT*.5;
  for(const d of [-1.43,WIDTH+1.43]){
    barrier.block(R+d,3.67,z,.61,7.34,.63,0xf5f3dc);
    for(let i=1;i<8;i+=2)barrier.block(R+d,i*.81,z,.65,.75,.66,0xb0243b);
    barrier.ring(R+d,7.4,z,1.63,.26,0xbe3040,[0,PI/2,0]);
    barrier.ring(R+d,7.4,z,1.17,.12,0xffdb81,[0,PI/2,0]);
    sign(scene,'终 点',3.85,1.45,R+d,5.8,z-.356,PI,'#a02736');
  }
  barrier.block(R+WIDTH*.5,.019,z,WIDTH,.024,.22,0xfffbd9);
  for(let j=0;j<70;j++)barrier.block(R+(j+.5)*WIDTH/70,.022,z+(j%2===0?.28:-.28),WIDTH/70,.02,.34,0xffffff);
  barrier.make(material,'跑道 · 白栏及标距',scene);
  boards.make(material,'广告牌',scene);
}

function stands(scene,material,random){
  const building=kit(),x=R+WIDTH+10;
  const audience=spectators(canvasMap);
  for(let n=0;n<3;n++){
    const z=-131+n*137;
    building.block(x+29,12,z,28,24,132,0xe3e3d9);
    for(let tier=0;tier<3;tier++){
      const y=1.4+tier*9.22;
      const edge=x+tier*5.45;
      for(let row=0;row<12;row++){
        const sx=edge+row*1.25,sy=y+row*.53;
        const deep=row>6;
        building.block(sx,sy,z,1.34,.75,132,deep?0x213947:row%2?0x355563:0x3a606d);
        for(let i=0;i<8;i++){
          const aisle=z-65+16.32*i;
          building.block(sx-.03,sy+.39,aisle,1.26,.06,1.65,0xafa99d);
          if(row%3===0)building.block(sx,sy+.85,aisle,.067,.96,.067,0xd3d3c3);
          if(row===0)building.pole([sx,sy+1.32,aisle],[sx+13.75,sy+7.15,aisle],.054,0xc5c8be,6);
        }
        for(let k=0;k<136;k++){
          if(k%17<2||random()<.11)continue;
          const px=sx+random()*.44,pz=z-65.5+k*.96+random()*.16;
          audience.add(px,sy,pz,row,tier);
        }
      }
      building.block(edge+16,y+6.92,z,2.8,4.1,132,0x264450);
      for(let k=0;k<20;k++)building.block(edge+14.4,y+7.05,z-65+k*6.8,.3,4.6,.32,0xbcc4be);
      building.block(edge+8,y-.58,z,17,1.2,132,0xddd9c8);
      building.block(edge-.42,y-.18,z,.45,1.47,132,0xf2f0df);
      building.block(edge-.7,y+.15,z,.13,.21,132,0x23605b);
      // A recessed soffit and two thin guard rails separate the balconies.
      building.block(edge+.61,y-1.23,z,2.4,.18,132,0x384446);
      building.block(edge-.6,y+1.15,z,.081,.072,132,0xc9cdbe);
      building.block(edge-.6,y+.77,z,.055,.041,132,0x9bafad);
      for(let i=0;i<=32;i++)building.block(edge-.6,y+.84,z-66+i*4.125,.066,.71,.066,0xbac8bd);
      if(tier===1)sign(scene,'沙 田     ·     观 山 赛 马 日',52,2.39,edge-.81,y-.1,z,-PI/2);
    }
    for(let k=0;k<10;k++){
      const pz=z-59.4+k*13.2;
      building.block(x+17,30.6,pz,40,.95,13.04,0xf2f1dd,[0,0,-.104]);
      building.pole([x+29,24,pz],[x+16,37,pz],.32,0xddd9cc,7);
      building.pole([x+16,37,pz],[x-2.4,32.88,pz],.096,0xfaf0cc,6);
      building.pole([x+16,37,pz],[x+35,29,pz],.113,0xfaf0cc,6);
      building.block(x+15,30.54,pz-.11,39,.24,.42,0xa8ada7,[0,0,-.104]);
      building.block(x-3,32.97,pz,.3,1.2,12.97,0xd6d7ca);
    }
    for(let k=0;k<16;k++){
      const a=z-64+k*8.38;
      building.block(x-2,.55,a,.97,1.1,7.9,0x285c34);
      building.block(x-2,1.18,a,.94,.26,7.89,0x325b32);
      if(k%2===0){
        building.pole([x-2,0,a],[x-2,6,a],.047,0xf7f1d8);
        building.sheet(7,2,(u,v)=>[x-2+.19*sin(7*u+v),5+v-u*.14,a+u*2.1],k%4?0xba2740:0xe6b450);
      }
    }
  }
  // Track floodlight gantries and the infield video screen.
  for(let i=0;i<14;i++){
    const p=point(i*LAP/14,-23);
    building.pole([p.x,p.y,p.z],[p.x,26,p.z],.27,0xa0b6bc,8,.17);
    building.block(p.x,26,p.z,.7,3.8,8.64,0x394b51,p.yaw);
    for(let k=-3;k<=3;k++){
      building.block(p.x+p.nx*.37-p.nz*k*1.21,26,p.z+p.nz*.37+p.nx*k*1.21,.18,3.5,1.1,0xfff2ca,p.yaw);
    }
  }
  const screen=R-36;
  building.block(screen,9,127,1,15,35,0x153831);
  for(const t of [-11,11])building.block(screen,2.4,127+t,1,4.8,.86,0xf1f1e5);
  sign(scene,'观山杯   /   沙田草地',33.8,6.9,screen+.53,12.1,127,PI*.5);
  sign(scene,'T U R F     C L U B',33.8,6.38,screen+.53,5.08,127,PI*.5,'#eee5ce','#16513c');
  building.make(material,'大看台 · 雨篷与灯架',scene);
  audience.paint(scene);
}

function canopy(scene,trunks){
  // One cluster per bough. Crossed pairs face the curve and the straight,
  // so crowns maintain depth as the pack rounds the bend.
  const rand=randFor(4149),leaf=kit(),card=new T.PlaneGeometry();
  const map=canvasMap(256,256,c=>{
    const ellipse=(x,y,r,s,a,color)=>{
      c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,s,a,0,2*PI);c.fill();
    };
    const shades=['#224429','#31562c','#43723b','#5d8841','#76994d'];
    for(let i=0;i<135;i++){
      const t=rand()*PI*2,r=rand()**.55*87;
      const x=128+r*cos(t),y=128+r*sin(t)*.92;
      const s=Math.min(3,Math.max(0,Math.floor((267-y-x*.175)/66+rand()-.35)));
      ellipse(x,y,13+rand()*9,13+rand()*9,t,shades[s]);
      for(let k=0;k<22;k++){
        const a=rand()*2*PI,d=rand()*27;
        ellipse(x+d*cos(a),y+d*sin(a),3+rand()*5,2+rand()*3,a,shades[s+(sin(a)<0?1:0)]);
      }
    }
  });
  return {
    add(p,h){
      const {x,y,z}=p;
      const fork=[x,y+h*.33,z];
      trunks.pole([x,y-.6,z],fork,h*.034,0x513f32,7,h*.024);
      for(let k=0;k<8;k++){
        const t=k*2.4+h,r=h*(.32-.042*k)*(.89+rand()*.42);
        const cx=x+r*cos(t),cy=y+h*(.56+.075*k+rand()*.1),cz=z+r*sin(t);
        const b=h*(.42+rand()*.24);
        trunks.pole(fork,[cx,cy,cz],h*.016,0x514132,5,h*.005);
        const shade=k>4?0xb1cd9c:k>1?0x8bb29d:0x749583;
        for(const angle of [t,t+PI/2]){
          leaf.add(card,cx,cy,cz,b*1.17,b,1,shade,[.23,angle,.15*rand()]);
        }
      }
    },
    finish(){
      const mat=new T.MeshBasicMaterial({map,vertexColors:true,alphaTest:.37,side:T.DoubleSide});
      leaf.make(mat,'场边林带 · 分枝树冠',scene);card.dispose();
    }
  };
}

function valley(scene,material,random){
  const hills=kit(),land=kit();
  for(let i=0;i<2;i++){
    hills.sheet(214,9,(u,v)=>{
      const a=u*PI*2;
      const r=810+350*i+v*235+sin(a*11)*31;
      const h=(175+90*i+sin(a*14+v+i)*39+cos(a*29+i)*19+sin(a*6)*33+sin(a*52+v*9)*8);
      return [r*sin(a),h*v-11,r*cos(a)];
    },(u,v)=>v>.8?0x648776:v>.4?0x4e8064:0x417657);
  }
  hills.make(material,'山谷',scene);
  const windows=canvasMap(128,320,(c,w,h)=>{
    c.fillStyle='#e0e2d9';c.fillRect(0,0,w,h);
    for(let y=0;y<20;y++)for(let x=0;x<6;x++){
      c.fillStyle=random()<.55?'#687f89':'#a4b1b3';
      c.fillRect(x*21+4,y*16,14,10);
    }
  });
  const blocks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial({map:windows}),99);
  const dummy=new T.Object3D();
  for(let i=0;i<99;i++){
    const a=random()*2*PI;
    const d=540+random()*260,h=24+random()*107;
    dummy.position.set(d*sin(a),h*.5-2,d*cos(a));
    dummy.scale.set(16+random()*20,h,16+random()*20);
    dummy.rotation.y=-a;dummy.updateMatrix();
    blocks.setMatrixAt(i,dummy.matrix);
    blocks.setColorAt(i,new T.Color().setHSL(random()*.13,.16,.71+random()*.25));
  }
  scene.add(blocks);
  const crowns=canopy(scene,land);
  for(let i=0;i<293;i++){
    const p=point(random()*LAP,WIDTH+14+random()*30);
    if(p.x>R&&Math.abs(p.z)<225)continue;
    crowns.add(p,4+random()*9);
  }
  crowns.finish();
  land.make(material,'场外围林',scene);
  const sky=new T.Mesh(new T.SphereGeometry(1900,32,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 vP;
    void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`varying vec3 vP;
    void main(){
      float h=smoothstep(-0.13,0.59,normalize(vP).y);
      gl_FragColor=vec4(mix(vec3(.91,.92,.88),vec3(.16,.47,.91),sqrt(h)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  sky.renderOrder=-10;scene.add(sky);
}

function stalls(scene,material){
  const root=new T.Group(),frame=kit(),doors=[];
  scene.add(root);
  const end=lane(8)+.74;
  const bay=new T.Group(),door=kit();
  for(let j=0;j<4;j++)door.block(.34,j*.32,0,.68,.088,.061,0xfcfcf5);
  door.block(.65,.48,0,.07,1.05,.07,0xfdffef);
  door.block(.35,-.21,0,.68,.36,.07,0x17705e);
  door.make(material,'起跑闸扇',bay);
  for(let i=0;i<=8;i++){
    const x=lane(i)+.74;
    frame.block(x,1.39,0,.085,2.78,3.6,0x17604f);
    for(const z of [-1.77,1.78])frame.block(x,1.65,z,.16,3.32,.14,0xebe6ce);
    if(i===0)continue;
    sign(root,String(i),1.16,.71,lane(i),3.02,1.885,0,'#f4cc6b','#183d34');
    for(const side of [-1,1]){
      const gate=bay.clone();
      gate.position.set(lane(i)-side*.7,1,1.784);
      gate.scale.x=side;root.add(gate);
      doors.push(gate);
    }
  }
  frame.block((end+.86)/2,3,0,end-.68,.64,3.72,0x104e42);
  sign(root,'沙 田   /   起 跑',9,.61,(end+.86)/2,3,-1.881,PI);
  frame.make(material,'起跑闸架',root);
  return (distance,time,visible)=>{
    root.visible=visible;
    if(!visible)return;
    const p=point(-distance);
    root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw;
    for(const gate of doors)gate.rotation.y=-gate.scale.x*Math.min(1,time*5)*PI*.51;
  };
}

export function stadium(scene){
  const random=randFor(812405),material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  scene.background=new T.Color(0xb7d8ee);
  scene.fog=new T.FogExp2(0xc8dfed,.00143);
  const sun=new T.DirectionalLight(0xfff2d7,2.28);
  sun.position.set(-67,94,55);
  scene.add(sun,new T.HemisphereLight(0xe1f0ff,0x9f956f,1.83));
  track(scene,material,random);stands(scene,material,random);valley(scene,material,random);
  return stalls(scene,material);
}

