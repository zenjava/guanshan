import {buildingRanges} from '../../../world/village/application/building-damage.js';
import {Box3, Matrix4} from 'three';

const solid =
  /^(grain|step|brick|arch|plaster|pillar|trim|smoked|timber|field|grass|road|rock|cobble|pave|stone|slab|slateTile|fanBond|fanPillar|fanClay|fanTile|signboard|valley-(?!water|leaf|grass|reed|crop|shrub).+)$/;

// Reuse the caller's three scratch points. Neither indexed geometry nor
// transformed meshes require allocating triangles for the collision grid.
export function readWalkSurfaces(scene, region, trunks, a, b, c, accept) {
  scene.updateMatrixWorld(true);
  const bounds = new Box3(), identity = new Matrix4();
  let packed;
  function add(m, i, j, k,building) {
    if(packed){
      // Architectural batches are already in world space. Keep the
      // general path for local coordinates, glTF and packed attributes.
      a.fromArray(packed,i*3);b.fromArray(packed,j*3);c.fromArray(packed,k*3);
    }else{
      const pos = m.geometry.attributes.position;
      a.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(pos, j).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld);
    }
    accept(m.material.name === 'trim',building);
  }
  scene.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh || !m.material || !m.geometry.attributes.position) return;
    const name = m.material.name;
    if (name?.endsWith('-trunk')) {
      trunks.push({
        x: m.position.x,
        y: m.position.y,
        z: m.position.z,
        r: Math.max(0.118, 0.122 * m.scale.x),
      });
      return;
    }
    if (!solid.test(name) || m.material.transparent) return;
    const { index, attributes } = m.geometry;
    // The regional terrain has its own height sampler. Never expand its
    // hundreds of thousands of triangles into the courtyard spatial hash.
    if ((index?.count ?? attributes.position.count) > 900000 && /^(field|grass|rock)$/.test(name)) return;
    if (m.geometry.boundingBox) {
      bounds.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
      if (
        bounds.max.x < region.left ||
        bounds.min.x > region.right ||
        bounds.max.z < region.back ||
        bounds.min.z > region.front
      )
        return;
    }
    const ids = index?.array;
    const p=attributes.position;
    packed=p.itemSize===3&&!p.normalized&&!p.isInterleavedBufferAttribute&&
      p.array instanceof Float32Array&&m.matrixWorld.equals(identity)?p.array:null;
    if (ids) {
      const spans=buildingRanges(m);
      let n=0;
      for(let i=0;i<ids.length;i+=3){
        while(spans?.[n]?.end<=i)n++;
        const span=spans?.[n];
        add(m,ids[i],ids[i+1],ids[i+2],span?.start<=i?span.building:null);
      }
    } else for (let i = 0; i < attributes.position.count; i += 3) add(m, i, i + 1, i + 2);
  });
}
