import {InstancedMesh} from 'three';

// Only for rigid instances. Each camera (including shadow cameras) culls its
// own set of cells. Geometry, material and the original world transforms are
// shared, with no per-frame repacking or mutation of mesh.visible.
export function staticInstances(records, geometry, material, cellSize) {
  const cells = new Map();
  for (const record of records) {
    const e = record[0].elements;
    const key = Math.floor(e[12] / cellSize) + ',' + Math.floor(e[14] / cellSize);
    let cell = cells.get(key);
    if (!cell) cells.set(key, cell = []);
    cell.push(record);
  }
  const meshes = [];
  for (const cell of cells.values()) {
    const mesh = new InstancedMesh(geometry, material, cell.length);
    cell.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    mesh.matrixAutoUpdate = false;
    meshes.push(mesh);
  }
  return meshes;
}
