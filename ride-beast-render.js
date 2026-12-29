import {BufferAttribute,BufferGeometry,Mesh,MeshDepthMaterial,RGBADepthPacking,ShaderChunk,Sphere,Vector3} from 'three';

// Both builders author one or two influences. Leave the standard material,
// lighting, maps, shadows, displacement and colour pipeline in place. The
// two always-zero contributions don't need 8 extra bone texel fetches.
const twoWeights = chunk => chunk.split('\n').filter(line=>!line.includes('boneMatZ')&&!line.includes('boneMatW')).join('\n');
const skinBase = twoWeights(ShaderChunk.skinbase_vertex).replace(
  'getBoneMatrix( skinIndex.y )','skinWeight.y > 0.0 ? getBoneMatrix( skinIndex.y ) : boneMatX');
const skinPosition = twoWeights(ShaderChunk.skinning_vertex);
const skinNormal = twoWeights(ShaderChunk.skinnormal_vertex);
function skinProgram(shader) {
  shader.vertexShader=shader.vertexShader
    .replace('#include <skinbase_vertex>',skinBase)
    .replace('#include <skinning_vertex>',skinPosition)
    .replace('#include <skinnormal_vertex>',skinNormal);
}
function skinKey(){return 'mounted-two-influences-v1'}

export function mountSkin(mesh,y,z,radius) {
  // Setting frustumCulled=false alone still lets Three skin every vertex
  // on the CPU once, when sorting the mesh. The local envelope covers all
  // walking and flying poses, not just the first frame of the mount.
  mesh.boundingSphere=new Sphere(new Vector3(0,y,z),radius);
  mesh.frustumCulled=true;
  const {skinIndex,skinWeight}=mesh.geometry.attributes;
  const weights=skinWeight.array, indices=skinIndex.array;
  for(let k=0;k<weights.length;k+=4){
    if(weights[k+2]||weights[k+3])return;
    if(weights[k]===0 && weights[k+1]===1){
      indices[k]=indices[k+1];
      weights[k]=1; weights[k+1]=0;
    }
  }
  // Bone indices are integers, not normalized colours. The full 4-vector
  // remains available to Three's CPU picking and geometry helpers.
  if(mesh.skeleton.bones.length<=256&&indices.BYTES_PER_ELEMENT>1){
    mesh.geometry.setAttribute('skinIndex',new BufferAttribute(new Uint8Array(indices),4));
  }
  mesh.customDepthMaterial=new MeshDepthMaterial({depthPacking:RGBADepthPacking});
  for(const material of mesh.material) {
    material.onBeforeCompile=skinProgram;
    material.customProgramCacheKey=skinKey;
  }
  mesh.customDepthMaterial.onBeforeCompile=skinProgram;
  mesh.customDepthMaterial.customProgramCacheKey=skinKey;
}

// Retain a subdivision wherever replacing a row/column with a straight
// chord would move a bind-pose vertex by more than a millimetre. Preserve
// each strand, its outline, UV borders, end points and original normals.
function cuts(position,start,n,m,dx,dy,limit) {
  const points=[0];
  for(let i=0;i<n;){
    let width=Math.min(n-i,limit);
    search:for(;width>1;width--){
      for(let j=0;j<=m;j++){
        const a=3*(start+i*dx+j*dy),b=a+width*dx*3;
        for(let step=1;step<width;step++){
          const k=a+step*dx*3,f=step/width;
          const x=position[k]-position[a]-(position[b]-position[a])*f;
          const y=position[k+1]-position[a+1]-(position[b+1]-position[a+1])*f;
          const z=position[k+2]-position[a+2]-(position[b+2]-position[a+2])*f;
          if(x*x+y*y+z*z>1e-6)continue search;
        }
      }
      break;
    }
    i+=width;
    points.push(i);
  }
  return points;
}

// walker-head connects successive rectangular patches in row-major order.
// Infer each patch from its original triangles rather than hard-coding
// vertex offsets. A different topology simply falls back to its own index.
function reduceHead(position,source,start,count,out) {
  const end=start+count;
  for(let offset=start;offset<end;){
    const base=source[offset], flipped=source[offset+1]!==base+1;
    const stride=source[offset+(flipped?1:2)]-base;
    const n=stride-1,row=n*6;
    if(n<1||n>1024||source[offset+(flipped?2:1)]!==base+1) return false;
    let m=0;
    while(offset+row<=end && source[offset]===base+stride*m &&
        source[offset+row-(flipped?2:1)]===base+stride*(m+2)-1) {
      m++;
      offset+=row;
    }
    if(!m)return false;
    const columns=cuts(position,base,n,m,1,stride,n>100?4:3);
    const rows=cuts(position,base,m,n,stride,1,m>40?5:3);
    for(let j=1;j<rows.length;j++)for(let i=1;i<columns.length;i++){
      const a=base+stride*rows[j-1]+columns[i-1],b=a+stride*(rows[j]-rows[j-1]);
      const w=columns[i]-columns[i-1];
      if(flipped)out.push(a,b,a+w,b,b+w,a+w);
      else out.push(a,a+w,b,b,a+w,b+w);
    }
  }
  return true;
}

// Move the rigid head, hair and eyes to the head bone. Their original bind
// pose and high-detail index remain intact at close range. Only the saddle
// avatar is affected, never walking mode, basketball or first-person CS.
export function riderHead(mesh,head) {
  const body=mesh.geometry, source=body.index.array, groups=body.groups;
  const split=groups.findIndex(g=>g.materialIndex===3);
  if(split<1||mesh.skeleton.bones.indexOf(head)<0||groups.some((g,i)=>g.materialIndex!==i))return;
  const first=groups[split].start, {skinIndex,skinWeight,position}=body.attributes;
  const firstPoint=source[first],facePoints=position.count-firstPoint;
  const id=mesh.skeleton.bones.indexOf(head);
  for(let k=0;k<first;k++)if(source[k]>=firstPoint)return;
  for(let k=first;k<source.length;k++){
    const i=source[k]*4;
    if(source[k]<firstPoint||skinWeight.array[i]!==1||skinIndex.array[i]!==id)return;
  }
  const headGeometry=new BufferGeometry();
  const distant=[],nearRanges=[],farRanges=[];
  for(let i=split;i<groups.length;i++){
    const {start,count,materialIndex}=groups[i],from=distant.length;
    if(!reduceHead(position.array,source,start,count,distant))return;
    headGeometry.addGroup(start-first,count,materialIndex-split);
    nearRanges.push(start-first,count);
    farRanges.push(source.length-first+from,distant.length-from);
  }
  // Keep the original vertices, but do not upload any unused skinning
  // data for the rigid head. Both index sets now fit in 16 bits.
  const Index=facePoints<=65535?Uint16Array:Uint32Array;
  const all=new Index(source.length-first+distant.length);
  for(let i=first;i<source.length;i++)all[i-first]=source[i]-firstPoint;
  for(let i=0;i<distant.length;i++)all[source.length-first+i]=distant[i]-firstPoint;
  for(const key of Object.keys(body.attributes)){
    const {array,itemSize,normalized}=body.attributes[key];
    const offset=firstPoint*itemSize;
    if(key!=='skinIndex'&&key!=='skinWeight'){
      headGeometry.setAttribute(key,new BufferAttribute(array.subarray(offset),itemSize,normalized));
    }
    body.setAttribute(key,new BufferAttribute(array.subarray(0,offset),itemSize,normalized));
  }
  headGeometry.setIndex(new BufferAttribute(all,1));
  body.groups.length=split;
  const base=source.subarray(0,first);
  body.setIndex(new BufferAttribute(firstPoint<=65535&&base.BYTES_PER_ELEMENT>2?new Uint16Array(base):base,1));
  headGeometry.boundingSphere=new Sphere(new Vector3(0,1.61,.012),.2);
  const face=new Mesh(headGeometry,mesh.material.slice(split));
  mesh.material.length=split;
  face.name='观山 · 骑手头部';
  face.position.copy(head.userData.home).negate();
  face.castShadow=face.receiveShadow=true;
  face.updateMatrix();
  face.matrixAutoUpdate=false;
  head.add(face);

  // Camera and shadow passes each choose an index for their real pixel
  // density. Use hysteresis for a steady silhouette while zooming. This is
  // independent of UI scale and uses device pixels, including offscreen FBOs.
  const centre=new Vector3();
  let current=false,colour=false,shadow=false;
  function choose(renderer,camera,prior) {
    const target=renderer.getRenderTarget();
    const height=target?target.height:renderer.domElement.height;
    let density=height*.5*Math.abs(camera.projectionMatrix.elements[5]);
    if(camera.isPerspectiveCamera){
      centre.copy(headGeometry.boundingSphere.center).applyMatrix4(face.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      density/=Math.max(.01,-centre.z-.2);
    }
    const useFar=density<(prior?153:133);
    if(useFar!==current){
      const ranges=useFar?farRanges:nearRanges;
      for(let i=0;i<headGeometry.groups.length;i++){
        const group=headGeometry.groups[i];
        group.start=ranges[i*2];
        group.count=ranges[i*2+1];
      }
      current=useFar;
    }
    return useFar;
  }
  face.onBeforeRender=(renderer,scene,camera)=>{colour=choose(renderer,camera,colour)};
  face.onBeforeShadow=(renderer,object,camera,lightCamera)=>{shadow=choose(renderer,lightCamera,shadow)};
}

