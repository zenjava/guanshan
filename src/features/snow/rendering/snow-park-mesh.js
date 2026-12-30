import * as T from 'three';
import {meshData} from './snow-forest-mesh.js';

const {sin,cos,PI}=Math;
const amber=0xff6417,black=0x17293a,white=0xf3f6ef,steel=0x72828f;

function canvasFlags(){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=512;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,512,512);
  for(let i=0;i<2;i++){
    ctx.save();ctx.translate(0,256*i);
    ctx.fillStyle=i?'#005ab7':'#d63322';ctx.fillRect(8,7,496,242);
    ctx.fillStyle='#fff8eb';
    ctx.beginPath();
    ctx.moveTo(163,178);ctx.lineTo(222,88);ctx.lineTo(242,119);ctx.lineTo(291,54);
    ctx.lineTo(360,178);ctx.lineTo(332,178);ctx.lineTo(289,100);ctx.lineTo(240,166);
    ctx.lineTo(220,133);ctx.lineTo(192,178);ctx.fill();
    for(const x of [22,30,480,488])ctx.fillRect(x,12,2,231);
    for(const y of [13,240])ctx.fillRect(24,y,464,2);
    for(let j=0;j<32;j++){
      ctx.fillStyle='rgba(255,255,255,'+(.03+.025*sin(j*1.2))+')';ctx.fillRect(23+j*15,14,5,228);
    }
    ctx.restore();
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;
  return texture;
}

function itemGeometry(type) {
  const mesh=meshData(),tint=new T.Color();
  function sleeve(bands,n=12){
    for(let j=0;j<bands.length;j++){
      const [y,r,color]=bands[j];
      for(let i=0;i<=n;i++){
        const a=i*2*PI/n,rad=r*(1+.011*sin(6*a+.8*y));
        tint.set(color).multiplyScalar(.964+.062*sin(5*a+.67*y));
        const k=mesh.vertex(cos(a)*rad,y,sin(a)*rad,tint.r,tint.g,tint.b,.002,.002);
        if(j&&i)mesh.quad(k-n-2,k-1,k,k-n-1);
      }
    }
  }
  if(type==='pad'){
    sleeve([[-.33,.432,black],[.044,.524,black],[.095,.536,black],[.111,.529,amber],
      [.169,.522,amber],[.18,.525,white],[.225,.527,white],[.23,.527,amber],[.325,.513,amber],
      [.52,.531,amber],[.73,.512,amber],[.745,.517,black],[.838,.516,black],[.844,.513,white],
      [.917,.509,white],[.922,.507,amber],[.988,.485,amber],[1.032,.434,amber],[1.041,.409,white],
      [1.048,.367,white],[1.066,.282,white],[1.09,0,white]],24);
  }else if(type==='jump'){
    sleeve([[-.23,.019,steel],[.22,.019,steel],[.23,.025,0x1370d8],[.37,.025,0x1370d8],
      [.385,.028,white],[.444,.027,white],[.451,.026,0x1370d8],[.65,.021,0x1370d8],[.666,0,white]],8);
  }else{
    const red=type==='red',color=red?0xe83226:0x005fb9;
    sleeve([[-.27,.039,black],[.098,.039,black],[.142,.036,white],[.181,.034,white],
      [.198,.028,color],[.61,.027,color],[.62,.028,white],[.725,.028,white],[.732,.028,color],
      [.79,.026,color],[.8,.026,white],[.849,.027,white],[.862,.026,color],[1.24,.023,color],
      [1.262,.027,black],[1.299,.026,color],[1.952,.023,color],[1.969,0,white]]);
    const columns=12;
    for(let i=0;i<=columns;i++)for(let j=0;j<=4;j++){
      const u=i/columns,v=j/4;
      const depth=.031*sin(u*13+.45*v)+.013*sin(19*u-v);
      const l=.91+.088*sin(u*11-.62*v);
      const k=mesh.vertex(.019+1.13*u,1.319+v*.565-.047*u,depth,l,l,l,.025+.95*u,(red?.5:0)+.025+.45*v);
      if(i&&j)mesh.quad(k-6,k-1,k,k-5);
    }
  }
  const geometry=mesh.finish();
  if(type==='pad')geometry.scale(1,.63,1);
  return geometry;
}

export function createParkMesh({scene,env,route,camera},contact) {
  const flags=canvasFlags(),clock={value:0};
  const material=new T.MeshStandardMaterial({name:'回转旗与软垫',side:T.DoubleSide,vertexColors:true,map:flags,
    roughness:.82,envMapIntensity:.37});
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  for(const mat of [material,depth]){
    mat.customProgramCacheKey=()=>'park-pennant-'+mat.type;
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{runClock:clock,runWind:{value:env.wind}});
      shader.vertexShader='uniform float runClock;uniform vec3 runWind;\n'+
        shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          if(position.y>1.16&&position.x>.024){
            float t=5.71*runClock+instanceMatrix[3].z+position.y*1.52;
            float push=.56+min(1.1,.089*length(runWind));
            transformed.z+=position.x*(.105*push*sin(t-6.4*position.x)+.054*cos(.7*t-position.x*11.)-.12);
            transformed.y+=position.x*.027*cos(t-6.*position.x);
          }
        `);
    };
  }
  const park=route.park,types=['pad','red','blue','jump'];
  const group=new T.Group();group.name='霁雪岭 · 回转练习';scene.add(group);
  const pools={};
  for(const type of types){
    const m=new T.InstancedMesh(itemGeometry(type),material,park.list.length*2);
    m.frustumCulled=false;m.matrixAutoUpdate=false;m.castShadow=m.receiveShadow=true;m.customDepthMaterial=depth;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.name='雪道 · '+type;group.add(m);pools[type]=m;
  }
  const orientation=new T.Euler(),matrix=new T.Matrix4();
  function put(g,id,offset,post,flip=false){
    const m=pools[id];
    const t=post?contact.time-post.hit:10;
    const angle=t<1.45?Math.min(1,t*11)*Math.exp(-t*2.9)*cos((t-.114)*6.45):0;
    const bend=angle*(id==='pad'?.69:1.66);
    matrix.makeRotationFromEuler(orientation.set(-bend,-g.yaw,-bend*(post?.tilt||0)*.31,'YXZ'));
    if(flip)matrix.scale(mirror);
    matrix.setPosition(g.x+cos(g.yaw)*offset,g.y+g.rise*offset,g.z+sin(g.yaw)*offset);
    m.setMatrixAt(m.count++,matrix);
  }
  const mirror=new T.Vector3(-1,1,-1);
  function update(){
    clock.value=env.time;
    for(const type of types)pools[type].count=0;
    const eye=camera.position;
    for(const item of park.list){
      if((item.x-eye.x)**2+(item.z-eye.z)**2+(item.y-eye.y)**2>327**2)continue;
      if(item.kind==='pad')put(item,'pad',0,item);
      else if(item.kind==='gate'){
        const type=item.side<0?'red':'blue';
        put(item,type,-item.reach,item.posts[0],true);
        put(item,type,item.reach,item.posts[1]);
      }else{
        put(item,'jump',-item.rx);
        put(item,'jump',item.rx);
      }
    }
    for(const type of types){
      const m=pools[type];
      m.visible=m.count>0;
      if(!m.visible)continue;
      m.instanceMatrix.clearUpdateRanges();
      m.instanceMatrix.addUpdateRange(0,m.count*16);
      m.instanceMatrix.needsUpdate=true;
    }
  }
  return {update,dispose(){
    group.removeFromParent();
    for(const m of group.children){m.geometry.dispose();m.dispose()}
    material.dispose();depth.dispose();flags.dispose();
  }};
}
