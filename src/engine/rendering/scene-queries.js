import {Group, Raycaster, Sphere, Frustum, Matrix4, Color} from 'three';

export function sceneLayer(name = '') {
  const layer = new Group();
  layer.name = name;
  return layer;
}

export const surfaceProbe = () => new Raycaster();
export const linearColor = value => new Color(value);

// Each view owns one scratch sphere and projection. One camera update can
// service the whole crowd without allocating or multiplying per actor.
export function createVisibility() {
  const bounds = new Sphere(), projection = new Matrix4(), volume = new Frustum();
  return {
    update(view) {
      volume.setFromProjectionMatrix(projection.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse));
    },
    intersects(position, radius) {
      bounds.center.copy(position);
      bounds.radius = radius;
      return volume.intersectsSphere(bounds);
    },
  };
}
