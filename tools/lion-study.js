import {lionCycle,strideScale} from '../src/features/hunting/domain/wildlife-gait.js';
import {gameSpecies} from '../src/features/hunting/domain/wildlife-range.js';
import * as T from 'three';
import {makeAnimal} from '../src/features/hunting/rendering/wildlife-mesh.js';
const out=document.querySelector('output'),bar=document.querySelector('nav');
function boot(){
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(880,536);
  document.body.append(renderer.domElement);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(29,880/536,.014,40);
  scene.background=new T.Color(0x707767);
  const animal=makeAnimal('lion'),rig=animal.rig;
  scene.add(animal.root);
  const sun=new T.DirectionalLight(0xffdfb1,2.32),rim=new T.DirectionalLight(0xffdb94,2);
  sun.position.set(5,6,4);rim.position.set(-4,2,-4);
  scene.add(sun,rim,new T.HemisphereLight(0xfff8f1,0xb49970,1.57));
  const floor=new T.Mesh(new T.PlaneGeometry(38,38),new T.MeshStandardMaterial({color:0x827562}));
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  renderer.shadowMap.enabled=true;sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-2.3,right:2.3,top:2,bottom:-2,near:.14,far:21});
  sun.shadow.normalBias=.009;sun.shadow.camera.updateProjectionMatrix();
  const views={
    正脸:[[3.01,1.095,.006],[1.104,1.02,0]],
    三分之四:[[2.725,1.174,1.56],[1.041,.977,0]],
    眼鼻:[[1.943,1.135,.489],[1.333,1.016,.082]],
    侧身:[[.114,1.039,4.605],[-.152,.675,0]],
    后侧:[[-3.753,1.37,2.65],[-.263,.74,0],2.25,.75],
    低头:[[3.817,1.173,2.226],[.483,.622,0],0,0,0,0,1],
    眨眼:[[2.884,1.079,.399],[1.131,1.01,0],0,0,0,2.93],
    行走:[[1.689,1.162,3.97],[-.161,.674,0],1.3,.31],
    奔跑:[[.249,1.21,4.846],[-.139,.696,0],10.6,0],
    追扑:[[2.208,1.1,3.843],[-.057,.689,0],9.5,.67,1],
  };
  const report=()=>rig.geometry.index.count/3+' 三角形 · '+rig.skeleton.bones.length+' 骨骼';
  function draw(key,step=0){
    const [eye,target,speed=0,cycle=0,strike=0,t=.723,eat=0]=views[key];
    cam.position.fromArray(eye);cam.lookAt(...target);
    animal.pose(t+step/26,(cycle+step/8)*Math.PI*2,speed,eat?0:.18,eat,strike,0);
    renderer.render(scene,cam);
    out.textContent=key+' '+step+' · '+report()+' · GL '+renderer.getContext().getError();
  }
  function button(label,fn){
    const b=document.createElement('button');b.textContent=label;b.onclick=()=>{try{fn()}catch(e){out.textContent=e.stack}};
    bar.append(b);
  }
  for(const v of Object.keys(views))button(v,()=>draw(v));
  let i=0;
  button('步进跑姿',()=>draw('奔跑',++i%8));
  button('远近检查',()=>{
    const geo=rig.geometry;
    animal.detail(100**2,55);
    const far=rig.geometry;
    draw('行走');
    const shared=far.attributes.position===geo.attributes.position;
    animal.detail(100**2,8);
    if(rig.geometry!==geo||!shared||!far.index.count||far.index.count>geo.index.count*.5)throw Error('远景几何校验失败 '+far.index.count/3);
    if(renderer.getContext().getError())throw Error('远景绘制异常');
    out.textContent='远近通过 · 共用顶点 · 100米远景 '+far.index.count/3+' 面 · 开镜 '+geo.index.count/3+' 面';
  });
  button('落足检查',()=>{
    const tmp=new T.Vector3(),feet=rig.skeleton.bones.filter(b=>b.name.startsWith('foot'));
    const checks=[],{position,skinIndex}=rig.geometry.attributes;
    const soles=feet.map(foot=>{
      const rows=[];
      for(const tilt of [-2.4,-.78,0,.78,2.4]){
        let best=Infinity,spot=-1;
        for(let i=0;i<position.count;i++){
          if(position.getY(i)>.098 || rig.skeleton.bones[skinIndex.getX(i)]!==foot)continue;
          const h=position.getY(i)+position.getX(i)*tilt;
          if(h<best){best=h;spot=i}
        }
        if(spot<0)throw Error('脚垫丢失 '+foot.name);
        rows.push(spot);
      }
      return [...new Set(rows)];
    });
    let worstSlip=0,bad=0;
    const phases={},keys={'foot1:-1':'leftFront','foot1:1':'rightFront','foot-1:-1':'leftRear','foot-1:1':'rightRear'};
    for(const speed of [0,1.25,3.4,6.8,10.6]){
      const scale=strideScale(gameSpecies.lion,speed);
      const last={};
      let worst=0,air=0,ground=0,slip=0,highest=0;
      for(let i=0;i<80;i++){
        const u=speed?i/80:0,dx=animal.stride*scale*u;
        lionCycle(phases,u,scale,speed);
        const lift=animal.pose(1+i/80,Math.PI*2*u,speed,.184,0,0,0);
        if(!Number.isFinite(lift))throw Error('起跳高度无效');
        rig.updateMatrixWorld(true);
        for(const b of rig.skeleton.bones)if(!b.matrixWorld.elements.every(Number.isFinite))throw Error('姿态错误 '+b.name);
        let h=Infinity;
        feet.forEach((foot,k)=>{
          const low=Math.min(...soles[k].map(j=>rig.getVertexPosition(j,tmp).y));
          h=Math.min(h,low);
          const phase=phases[keys[foot.name]],x=tmp.setFromMatrixPosition(foot.matrixWorld).x+dx;
          if(speed&&phase<=phases.stance){
            if(last[k]!==undefined)slip=Math.max(slip,Math.abs(last[k]-x));
            last[k]=x;
            if(Math.abs(low)>.004)bad++;
          }else last[k]=undefined;
        });
        worst=Math.min(worst,h);highest=Math.max(highest,h);
        if(h>.008)air++;
        else ground++;
      }
      worstSlip=Math.max(worstSlip,slip);
      checks.push(speed+'m/s 踏地'+ground+' 腾空'+air+' 最低'+worst.toFixed(4)+' 最高'+highest.toFixed(3));
    }
    out.textContent=report()+' · 400 帧骨骼有效 · 单步滑移峰值 '+(worstSlip*1000).toFixed(3)+' mm · 支撑偏差>4mm '+bad+' · '+checks.join(' · ');
  });
  draw('三分之四');
}
try{boot()}catch(e){out.textContent=e.stack}
