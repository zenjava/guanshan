import {Box3, BufferGeometry, Frustum, Matrix4} from 'three';

// The village was merged by material for fast draws, so the bounds of a
// single leaf batch cover entire hillsides. Split only the draw ranges, not
// the source buffers, triangle order, wind shaders or physics geometry.
export const stride=3*512;
export function fixedBatch(mesh,padding){
  const source=mesh.geometry,p=source.attributes.position,ix=source.index;
  const data=p.array,indices=ix.array,view=new BufferGeometry();
  const pv=p.version,iv=ix.version,material=mesh.material;
  const matrix=mesh.matrixWorld.clone(),blocks=[],runs=[];
  for(const [id,a] of Object.entries(source.attributes))view.setAttribute(id,a);
  view.setIndex(ix);
  source.boundingSphere||source.computeBoundingSphere();
  view.boundingSphere=source.boundingSphere;
  let start=0;
  function prepare(budget=48){
    // Spread preprocessing across frames. Until ready, draw the
    // original mesh. Never delay the first frame to scan village geometry.
    const stop=Math.min(start+stride*budget,indices.length);
    for(;start<stop;start+=stride){
      const end=Math.min(start+stride,indices.length);
      const bounds=new Box3(),{min,max}=bounds;
      for(let i=start;i<end;i++){
        const j=3*indices[i],x=data[j],y=data[j+1],z=data[j+2];
        if(x<min.x)min.x=x;if(y<min.y)min.y=y;if(z<min.z)min.z=z;
        if(x>max.x)max.x=x;if(y>max.y)max.y=y;if(z>max.z)max.z=z;
      }
      blocks.push({start,end,bounds:bounds.applyMatrix4(matrix).expandByScalar(padding)});
    }
    return start>=indices.length;
  }
  function eligible(){
    return !(start<indices.length||!mesh.visible||!mesh.frustumCulled||mesh.material!==material||
       !material.visible||material.transparent||mesh.geometry!==source||
       source.attributes.position!==p||source.index!==ix||p.version!==pv||ix.version!==iv||
       !mesh.matrixWorld.equals(matrix)||source.groups.length||source.drawRange.start||
       source.drawRange.count<indices.length);
  }
  // Village frames are sensitive to draw-call spikes. Trim only the
  // invisible prefix and suffix, retaining one draw and the same material.
  // The two scans terminate at the first visible block from either end.
  function trim(frustum,reuse){
    if(!eligible())return false;
    if(!reuse){
      let left=0,right=blocks.length-1;
      while(left<=right&&!frustum.intersectsBox(blocks[left].bounds))left++;
      while(right>left&&!frustum.intersectsBox(blocks[right].bounds))right--;
      const start=blocks[left]?.start??indices.length;
      view.setDrawRange(start,left<=right?blocks[right].end-start:0);
    }
    return view.drawRange.count<indices.length;
  }
  function select(frustum){
    if(!eligible())return false;
    let last,total=0;
    const groups=view.groups;
    groups.length=0;
    for(const b of blocks){
      if(!frustum.intersectsBox(b.bounds))continue;
      if(!last||b.start-last.start-last.count>stride*3){
        last=runs[groups.length]??={materialIndex:0};
        last.start=b.start;last.count=0;groups.push(last);
      }
      total+=b.end-last.start-last.count;
      last.count=b.end-last.start;
    }
    // Prefer one draw when the cost of splitting exceeds the discarded work.
    return total+stride*3*groups.length<indices.length;
  }
  return {mesh,source,material,prepare,select,trim,view,surfaces:[material]};
}

// Only the main colour pass uses these temporary ranges. In particular,
// a shadow refresh must retain off-camera casters. Use the complete mesh
// whenever the geometry or transforms have changed since preprocessing.
export function indexedVisibility(candidates) {
  const frustum = new Frustum(), vp = new Matrix4(), previous = new Matrix4();
  const batches = [], applied = [];
  let cursor = 0;
  function advance() {
    if (cursor >= candidates.length) return;
    const [mesh, padding] = candidates[cursor];
    if (!batches[cursor]) {
      mesh.updateWorldMatrix(true, false);
      batches.push(fixedBatch(mesh, padding));
    }
    if (batches[cursor].prepare(32)) cursor++;
  }
  function draw(renderer, scene, camera) {
    advance();
    if (!cursor || !camera.isPerspectiveCamera || renderer.xr?.isPresenting)
      return renderer.render(scene, camera);
    camera.updateWorldMatrix(true, false);
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const changed = !vp.equals(previous);
    previous.copy(vp);
    frustum.setFromProjectionMatrix(vp);
    const shadow = renderer.shadowMap;
    const refresh = shadow.enabled && (shadow.autoUpdate || shadow.needsUpdate);
    try {
      for (let i = 0; i < cursor; i++) {
        const batch = batches[i], mesh = batch.mesh;
        if (!mesh.visible || (refresh && mesh.castShadow) || !mesh.layers.test(camera.layers)) {
          batch.current = false;
          continue;
        }
        mesh.updateWorldMatrix(true, false);
        if (!batch.trim(frustum, !changed && batch.current)) {
          batch.current = false;
          continue;
        }
        batch.current = true;
        applied.push(batch);
        mesh.geometry = batch.view;
      }
      return renderer.render(scene, camera);
    } finally {
      for (const batch of applied) {
        batch.mesh.geometry = batch.source;
      }
      applied.length = 0;
    }
  }
  return {draw};
}
