import { Box3, BufferAttribute, BufferGeometry, Frustum, Matrix4, Vector3 } from 'three';
import { ringRows } from '../../../world/terrain/domain/terrain-grid.js';

// The mountain wraps all the way around the village. Its single bounding
// sphere contains the camera, so ordinary frustum culling cannot reject any
// of its 315,392 triangles. Tile the *index* only; share all vertices, normals,
// textures and the original shader. Physics always keeps the original grid.
export function arenaTerrain(source, surface) {
  const width=source.index.count/(ringRows*6), rows=16, cols=28;
  if (width%cols || ringRows%rows || source.groups.length || source.drawRange.start ||
      source.drawRange.count<source.index.count) return null;
  const geometry=new BufferGeometry(), p=source.attributes.position;
  const index=source.index.array, tiled=new Uint32Array(index.length);
  const tiles=[], runs=[], material=[surface], corner=new Vector3();
  const frustum=new Frustum(), vp=new Matrix4();
  let offset=0;
  for (let y=0;y<ringRows;y+=rows) {
    for (let x=0;x<width;x+=cols) {
      const bounds=new Box3(), start=offset;
      for (let i=y;i<y+rows;i++){
        const from=(i*width+x)*6;
        tiled.set(index.subarray(from,from+6*cols),offset);
        offset+=6*cols;
      }
      for (let i=y;i<=y+rows;i++)for(let j=x;j<=x+cols;j++)
        bounds.expandByPoint(corner.fromBufferAttribute(p,i*width+(j%width)));
      tiles.push({start,count:offset-start,bounds:bounds.expandByScalar(.5)});
    }
  }
  for (const [key,attribute] of Object.entries(source.attributes)) geometry.setAttribute(key,attribute);
  geometry.setIndex(new BufferAttribute(tiled,1));
  geometry.boundingSphere=source.boundingSphere;
  function select(camera) {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    let last;
    const groups=geometry.groups;
    groups.length=0;
    for (const tile of tiles) {
      if (!frustum.intersectsBox(tile.bounds)) continue;
      if (!last || last.start+last.count!==tile.start) {
        last=runs[groups.length]??={materialIndex:0};
        last.start=tile.start; last.count=0;
        groups.push(last);
      }
      last.count+=tile.count;
    }
  }
  return {select,geometry,material};
}
