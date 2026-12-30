import * as T from 'three';

// Render the same limbs the skier passes. Columns are yaw samples, rows
// split the actual depth of the tree, so a distant crown has parallax from
// above the piste. The atlas stays on the GPU and is released on exit.
export function projectCrown(model,renderer,tiles,branches,compact){
  const side=compact?144:224;
  const target=new T.WebGLRenderTarget(4*side,8*side,{
    minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,
    type:T.UnsignedByteType,depthBuffer:true,stencilBuffer:false
  });
  target.texture.name='霁雪岭 · 分层林冠 '+model.id;
  const stage=new T.Scene(), lens=new T.OrthographicCamera(0,4,4,0,.1,12);
  lens.position.z=4;
  const sun=new T.DirectionalLight(0xffedd7,2.28);
  sun.position.set(-1.27,1.8,.69);
  stage.add(sun,new T.HemisphereLight(0xd7edff,0xacc0d9,1.45));
  const meshes=[];
  function mesh(geo,map,alphaMap,tint=0xffffff) {
    const mat=new T.MeshLambertMaterial({vertexColors:true,map,alphaMap,color:tint,side:T.DoubleSide,
      alphaTest:map?.255:0});
    mat.customProgramCacheKey=()=>'spruce-projection-2';
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 cuts;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        cuts=vec3(position.y,4.+mvPosition.z,floor(instanceMatrix[3].y));
      `);
      shader.fragmentShader='varying vec3 cuts;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        float layer=step(-.21,cuts.y)+step(.21,cuts.y);
        if(cuts.x<-.051||cuts.x>1.043||(cuts.z<3.&&abs(layer-cuts.z)>.5))discard;
      `).replace('#include <opaque_fragment>',`
        outgoingLight*=.81+.31*clamp(cuts.y+.56*cuts.x,.0,1.);
        #include <opaque_fragment>
      `);
    };
    const m=new T.InstancedMesh(geo,mat,16);
    const matrix=new T.Matrix4();
    for(let i=0;i<16;i++){
      const j=i%4,k=Math.floor(i/4),a=j*Math.PI/4;
      const c=Math.cos(a),s=Math.sin(a),f=.5/model.extent;
      m.setMatrixAt(i,matrix.set(c*f,0,s*f,j+.5, 0,1/1.12,0,k+.065/1.12, -s,0,c,0, 0,0,0,1));
    }
    m.frustumCulled=false;
    meshes.push(m);
    stage.add(m);
  }
  mesh(model.wood,tiles.bark||null,null,0xc7c9cd);
  mesh(model.limbs,tiles.bark||null,null,0xc7c9cd);
  mesh(model.green,branches,null);
  mesh(model.snow,null,null);
  mesh(model.tips,null,null);
  if(tiles.pine_tree_01&&tiles['pine_tree_01-alpha'])mesh(model.shoots,tiles.pine_tree_01,tiles['pine_tree_01-alpha']);
  const active=renderer.getRenderTarget(),color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
  const clear=renderer.autoClear,shadows=renderer.shadowMap.needsUpdate;
  try{
    renderer.shadowMap.needsUpdate=false;
    renderer.autoClear=false;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0,0);
    renderer.clear();
    renderer.render(stage,lens);
  }catch(error){
    target.dispose();
    throw error;
  }finally{
    renderer.setRenderTarget(active);
    renderer.setClearColor(color,alpha);
    renderer.autoClear=clear;
    renderer.shadowMap.needsUpdate=shadows;
    for(const m of meshes){m.material.dispose();m.dispose()}
    stage.clear();
  }
  return target;
}

export function crownSlices(extent){
  const p=[],index=[],uv=[];
  // The central slice and the farthest single layer have the same four
  // bands, keeping their silhouettes aligned at the transition.
  for(let depth=-1;depth<=1;depth++){
    for(let j=0;j<=4;j++)for(let i=0;i<=1;i++){
      const k=p.length/3;
      p.push((2*i-1)*extent,j*1.12/4-.065,depth);
      uv.push(i,j/4);
      if(j&&i)index.push(k-3,k-2,k,k-3,k,k-1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
