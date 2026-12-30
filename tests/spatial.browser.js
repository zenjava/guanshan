import {animalStage} from '../src/features/hunting/rendering/animal-stage.js';
import {readWalkSurfaces} from '../src/features/player/rendering/walk-surfaces.js';
import {createHitQuery} from '../src/features/arena/rendering/arena-contact.js';
import {BufferGeometry, Color, Float32BufferAttribute, Frustum, Matrix4, MathUtils,
  Mesh, MeshBasicMaterial, BoxGeometry, PerspectiveCamera, Sphere} from 'three';
import {checkController, checkLayers} from '../tools/technical-layers.cjs';
import {clamp, lerp, smoothstep, degToRad} from '../src/engine/core/scalars.js';
import {vec3} from '../src/engine/spatial/coordinates.js';
import {createVisibility, sceneLayer, surfaceProbe} from '../src/engine/rendering/scene-queries.js';
import {staticInstances} from '../src/engine/rendering/static-instances.js';
import {createBodyView} from '../src/features/player/rendering/first-person.js';
import {createTackle} from '../src/features/lake/rendering/tackle.js';
import {makeShot} from '../src/features/arena/rendering/training-shot.js';

function rejects(fn){
  try { fn() } catch(e) { return e.message.includes('walker.js') }
  return false;
}

export function spatialChecks(equal){
  return {
    '控制器禁止直接导入 Three 主包、插件及动态依赖'(){
      const controller='src/features/player/application/walker.js';
      for(const source of ['m.material.name','a.geometry.index','group.traverseVisible(fn)',"import * as T from 'three'", "import('three/addons/utils.js')",
        "require('three')", "export {Ray} from 'three'", "import 'three'"]){
        equal(rejects(()=>checkController(controller,source)),true);
        checkController('src/features/player/rendering/walker.js',source);
      }
      const imports=[{path:'node_modules/three/build/three.module.js'}];
      equal(rejects(()=>checkLayers({[controller]:{imports}})),true);
      checkLayers({[controller]:{imports:[{path:'src/engine/spatial/coordinates.js'}]}});
    },
    '标量边界、角度和外插与引擎一致'(){
      for(const x of [-3,0,.123,1,2.9,720]){
        equal(clamp(x,0,1),MathUtils.clamp(x,0,1));
        equal(lerp(1,4,x),MathUtils.lerp(1,4,x));
        equal(smoothstep(x,0,1),MathUtils.smoothstep(x,0,1));
        equal(degToRad(x),MathUtils.degToRad(x));
      }
    },
    '静态分区保留负坐标、色彩、矩阵，转身可见性随视锥更新'(){
      const geo=new BoxGeometry(), material=new MeshBasicMaterial();
      const records=[-96,-95,95,96].map((z,i)=>[new Matrix4().makeTranslation(0,0,z),new Color(i/4,1,0)]);
      const cells=staticInstances(records,geo,material,64);
      equal(cells.length,2);
      const view=new PerspectiveCamera(55,1,.1,200), query=createVisibility();
      for(const yaw of [0,Math.PI]){
        view.rotation.y=yaw;view.updateMatrixWorld();query.update(view);
        const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
        let visible=0;
        for(const cell of cells){
          equal(cell.geometry===geo&&cell.material===material,true);
          if(frustum.intersectsObject(cell))visible+=cell.count;
          for(let i=0;i<cell.count;i++){
            const m=new Matrix4(),color=new Color();
            cell.getMatrixAt(i,m);cell.getColorAt(i,color);
            const p=vec3().setFromMatrixPosition(m);
            const source=records.find(([a])=>a.equals(m));
            equal(color.equals(source[1]),true);
            equal(query.intersects(p,1),frustum.intersectsSphere(new Sphere(p,1)));
          }
        }
        equal(visible,2);
      }
    },
    '地面读取兼容索引和局部坐标，排除透明面并识别树干'(){
      const scene=sceneLayer(), points=[],trunks=[], a=vec3(),b=vec3(),c=vec3();
      for(const [i,name] of ['grain','trim','elm-trunk','arch'].entries()){
        const g=new BufferGeometry();
        g.setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,0,0,1],3));
        if(!i)g.setIndex([1,2,0]);
        const part=new Mesh(g,new MeshBasicMaterial({name,transparent:name==='arch'}));
        part.position.x=i;scene.add(part);
      }
      readWalkSurfaces(scene,{left:-4,right:4,front:4,back:-4},trunks,a,b,c,
        trim=>points.push([a.x,b.x,c.z,trim]));
      equal(points,[[1,0,0,false],[1,2,1,true]]);
      equal(trunks,[{x:2,y:0,z:0,r:.122}]);
    },
    '竞技场连续求交更新骨骼外部装备，透明和隐藏装备不残留命中'(){
      const scene=sceneLayer(), mesh=new Mesh(new BoxGeometry(),new MeshBasicMaterial());
      scene.add(mesh);mesh.position.z=-2;
      const ray=surfaceProbe(), hits=createHitQuery(ray);
      ray.set(vec3(),vec3(0,0,-1));
      equal(hits(scene)[0].distance,1.5);
      mesh.visible=false;equal(hits(scene).length,0);
      mesh.visible=true;mesh.material.transparent=true;equal(hits(scene).length,0);
    },
    '第一人称保留手臂蒙皮与材质，再切回完整网格'(){
      const g=new BufferGeometry();
      g.setAttribute('skinIndex',new Float32BufferAttribute([0,0,0,1,1,1],1));
      g.setIndex([0,1,2,3,4,5]);g.addGroup(0,3,2);g.addGroup(3,3,4);
      const body={geometry:g,skeleton:{bones:[{name:'Head'},{name:'Wrist R'}]}};
      const change=createBodyView();
      change(body,false);equal(body.geometry===g,true);
      change(body,true);
      equal([...body.geometry.index.array],[3,4,5]);
      equal(body.geometry.groups,[{start:0,count:3,materialIndex:4}]);
      equal(body.geometry.attributes.skinIndex===g.attributes.skinIndex,true);
      const arms=body.geometry;
      change(body,false);equal(body.geometry===g,true);
      change(body,true);equal(body.geometry===arms,true);
    },
    '自然捕食后的第一次重生独立创建透明材质，恢复时复用原材质'(){
      const stage=animalStage(sceneLayer());
      const normal=new MeshBasicMaterial();
      const a={rig:new Mesh(),shadow:new Mesh(),normal};
      stage.fadeIn(a,.25);
      equal([a.rig.material===normal,a.rig.material.opacity,a.rig.castShadow],[false,.25,false]);
      const fade=a.rig.material;
      stage.display(a,true);
      equal([a.rig.material===normal,normal.opacity,normal.transparent],[true,1,false]);
      stage.fadeIn(a,.75);
      equal([a.rig.material===fade,a.rig.castShadow],[true,true]);
    },
    '钓具收放和演武场弹道相互独立'(){
      const scene=sceneLayer(), caught=[];
      const tackle=createTackle(scene,{showCatch(root,fish){caught.push(fish)}});
      const layer=scene.children[0], shot=makeShot(scene);
      tackle.show(true);
      tackle.draw(vec3(1,2,3),vec3(4,5,6),{dx:0,dz:0},false,1);
      const line=layer.children.find(o=>o.isLine).geometry.attributes.position;
      equal(vec3().fromBufferAttribute(line,24).toArray(),[4,5,6]);
      tackle.catchFish('鲤',0,vec3(),0,1);tackle.clear();tackle.hide();
      equal([caught,layer.visible,shot.root.visible,shot.dir===shot.prev],[['鲤',null],false,false,false]);
    },
  };
}
