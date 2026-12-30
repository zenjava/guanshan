import * as T from 'three';

const {min,max}=Math;
export function createTackle(scene,schools){
  const root=new T.Group(),bob=new T.Group(),catchDisplay=new T.Group();
  root.name='青潭 · 浮漂与钓线';scene.add(root);root.add(bob,catchDisplay);
  const linePts=new T.BufferAttribute(new Float32Array(3*25),3);
  const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffefd1,transparent:true,opacity:.77}));
  line.frustumCulled=false;line.geometry.setAttribute('position',linePts);root.add(line);
  const stick=(a,b,color,y)=>{
    const mesh=new T.Mesh(new T.CylinderGeometry(a,a,b,10),new T.MeshBasicMaterial({color}));
    mesh.position.y=y;bob.add(mesh);
  };
  stick(.066,.187,0xf5e6c9,.056);stick(.061,.114,0xdb4333,.191);
  stick(.019,.254,0x241d1b,.348);stick(.021,.138,0xfbc640,.47);
  const start=new T.Vector3();
  root.visible=false;
  function catchFish(fish,time,where,yaw,length){
    schools.showCatch(catchDisplay,fish,time);
    catchDisplay.position.copy(where);
    catchDisplay.position.y-=.34;
    catchDisplay.rotation.y=yaw;
    catchDisplay.scale.setScalar(min(1.58,max(.49,length)));
  }
  function draw(tip,where,surface,biting,tension){
    bob.position.copy(where);
    bob.rotation.set(Math.atan(surface.dz),0,Math.atan(-surface.dx)+(biting?.47:0));
    for(let j=0;j<=24;j++){
      const u=j/24;start.copy(tip).lerp(where,u);
      start.y-=.54*u*(1-u)*(1-tension);
      linePts.setXYZ(j,start.x,start.y,start.z);
    }
    linePts.needsUpdate=true;
  }
  return {draw,catchFish,
    clear(){schools.showCatch(catchDisplay,null)},
    show(on){root.visible=true;bob.visible=line.visible=on},
    hide(){root.visible=false}};
}
