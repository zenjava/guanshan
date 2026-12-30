import { Box3, Matrix4, Vector3 } from 'three';

// Uniform variants share the same indices, positions, skin weights and
// material ranges. Build once for each of the two existing detail levels.
const layouts = new WeakMap();
const surfaces = new WeakMap();
function layout(g) {
  const {position, skinIndex, skinWeight} = g.attributes;
  if (!g.index || !skinIndex || !skinWeight || g.morphAttributes.position) return null;
  const p = new Vector3(), bones = [], blocks = [];
  let slack = 0;
  for (let i=0; i<position.count; i++) {
    p.fromBufferAttribute(position,i);
    let sum=0;
    for (let j=0;j<4;j++) {
      const w=skinWeight.getComponent(i,j);
      if (!w) continue;
      if (w<0) return null;
      sum+=w;
      const id=skinIndex.getComponent(i,j);
      const b=bones[id]??={id,rest:new Box3(),posed:new Box3()};
      b.rest.expandByPoint(p);
    }
    if (!(sum>0)) return null;
    slack=Math.max(slack,Math.abs(sum-1));
  }
  const ranges=g.groups.length?g.groups:[{start:0,count:g.index.count,materialIndex:0}];
  for (const range of ranges) {
    const end=range.start+range.count;
    for (let start=range.start;start<end;start+=288) {
      const count=Math.min(288,end-start), joints=new Set();
      for (let k=start;k<start+count;k++) {
        const i=g.index.getX(k);
        for (let j=0;j<4;j++) if (skinWeight.getComponent(i,j))
          joints.add(bones[skinIndex.getComponent(i,j)]);
      }
      blocks.push({start,count,materialIndex:range.materialIndex,joints:[...joints]});
    }
  }
  return {bones:bones.filter(Boolean),blocks,slack,
    seen:new Uint8Array(position.count),points:new Float64Array(position.count*3)};
}

const transform=new Matrix4(), world=new Matrix4(), bound=new Box3(), entry=new Vector3();
export function prepareContact(mesh) {
  const g=mesh.geometry;
  if (!g.index || Array.isArray(mesh.material)!==!!g.groups.length) return;
  if (!layouts.has(g.index)) layouts.set(g.index,layout(g));
  const data=layouts.get(g.index);
  if (!data) return;
  const {bones,blocks,slack,seen,points}=data;
  // A query-only view inherits the real matrices, skin and attributes.
  // Neither the render mesh nor any shared draw range is modified.
  const probe=Object.create(mesh);
  probe.material=Array.isArray(mesh.material)?mesh.material:[mesh.material];
  probe.geometry=Object.create(g);
  const groups=probe.geometry.groups=[];
  probe.getVertexPosition=(i,out)=>{
    if (seen[i]) return out.fromArray(points,i*3);
    mesh.getVertexPosition(i,out).toArray(points,i*3);
    seen[i]=1;
    return out;
  };
  probe.raycast=(query,hits)=>{
    const {ray,far}=query, skeleton=mesh.skeleton;
    world.multiplyMatrices(mesh.matrixWorld,mesh.bindMatrixInverse);
    for (const {id,rest,posed} of bones) {
      transform.multiplyMatrices(skeleton.bones[id].matrixWorld,skeleton.boneInverses[id]).multiply(mesh.bindMatrix);
      posed.copy(rest).applyMatrix4(transform);
      // Positive weights put each vertex in the convex hull of the joint
      // boxes. Include the exact possible deviation from unit weight before
      // applying the inverse bind transform, plus a rounding margin.
      const error=slack*Math.max(posed.min.length(),posed.max.length());
      posed.expandByScalar(error+1e-5).applyMatrix4(world);
    }
    groups.length=0;
    for (const block of blocks) {
      bound.makeEmpty();
      for (const joint of block.joints) bound.union(joint.posed);
      if (bound.containsPoint(ray.origin) ||
          (ray.intersectBox(bound,entry) && entry.distanceToSquared(ray.origin)<=(far+.001)**2))
        groups.push(block);
    }
    if (!groups.length) return;
    // One skin evaluation per referenced vertex per ray, in double precision.
    // Keep Three's original side, near/far, triangle and hit-order tests.
    seen.fill(0);
    mesh.raycast.call(probe,query,hits);
  };
  surfaces.set(mesh,probe);
}

function contactSurface(mesh) {
  return surfaces.get(mesh) || mesh;
}

export function createHitQuery(exact) {
  const hits = [];
  return function contacts(root) {
    root.updateMatrixWorld(true);
    hits.length = 0;
    root.traverseVisible((m) => {
      if (!m.isMesh || m.material?.transparent) return;
      const surface = contactSurface(m);
      if (surface.isSkinnedMesh) surface.skeleton.update();
      surface.raycast(exact, hits);
    });
    return hits;
  };
}
