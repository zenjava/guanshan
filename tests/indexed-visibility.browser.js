import {BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene} from 'three';
import {indexedVisibility, stride} from '../src/engine/rendering/indexed-visibility.js';

function fixture(blocks=10) {
  const scene=new Scene(), camera=new PerspectiveCamera(60,1,.1,200);
  const g=new BufferGeometry(), m=new MeshBasicMaterial();
  g.setAttribute('position',new Float32BufferAttribute([
    -1,-1,-8, 1,-1,-8, 0,1,-8, -1,-1,8, 1,-1,8, 0,1,8,
  ],3));
  const indices=Array.from({length:blocks*stride},(_,i)=>i%3+(i>=stride*5?3:0));
  g.setIndex(indices);
  const mesh=new Mesh(g,m);
  scene.add(mesh);
  const visibility=indexedVisibility([[mesh,.1]]);
  const renderer={
    shadowMap:{enabled:true,autoUpdate:false,needsUpdate:false},
    render:()=>mesh.geometry===g?'full':[mesh.geometry.drawRange.start,mesh.geometry.drawRange.count],
  };
  const draw=()=>visibility.draw(renderer,scene,camera);
  return {mesh,renderer,draw,camera,g,m};
}

export function visibilityChecks(equal) {
  return {
    '主镜头按原始面序裁剪，反向后重新选择，结束即还原'(){
      const {draw,mesh,camera,g,m,renderer}=fixture();
      const front=[0,stride*5];
      equal(draw(),front);
      equal(draw(),front);
      camera.rotation.y=Math.PI/2;
      equal(draw(),[10*stride,0]);
      camera.rotation.y=Math.PI;
      equal(draw(),[stride*5,stride*5]);
      equal([mesh.geometry===g,mesh.material===m],[true,true]);
      mesh.castShadow=true;
      renderer.shadowMap.needsUpdate=true;
      equal(draw(),'full');
      renderer.shadowMap.needsUpdate=false;
      equal(draw(),[stride*5,stride*5]);
      renderer.shadowMap.autoUpdate=true;
      equal(draw(),'full');
    },
    '未完成建索引、变换和动态几何自动回到完整网格'(){
      const {draw,mesh,g}=fixture(33);
      equal(draw(),'full');
      equal(draw(),[0,stride*5]);
      mesh.position.x=10;
      equal(draw(),'full');
      mesh.position.x=0;
      g.setDrawRange(0,stride);
      equal(draw(),'full');
      g.setDrawRange(0,Infinity);
      equal(draw(),[0,stride*5]);
      g.attributes.position.needsUpdate=true;
      equal(draw(),'full');
    },
    '绘制失败同样恢复原始材质、索引和物理几何'(){
      const {draw,mesh,g,m,renderer}=fixture();
      const error=new Error('中断绘制');
      renderer.render=()=>{
        equal(mesh.geometry.index===g.index,true);
        equal(mesh.geometry.attributes.position===g.attributes.position,true);
        equal(mesh.material===m,true);
        throw error;
      };
      let seen;
      try{draw()}catch(e){seen=e}
      equal([seen===error,mesh.geometry===g,mesh.material===m,g.groups.length],[true,true,true,0]);
    },
  };
}
