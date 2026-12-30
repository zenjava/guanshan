// Projection belongs to the shared camera. Position and orientation are
// restored separately by the activity host's view snapshot.
export function borrowProjection(camera, upright = false) {
  const {near,far,fov} = camera;
  return () => {
    camera.near=near; camera.far=far; camera.fov=fov;
    if (upright) camera.up.set(0,1,0);
    camera.updateProjectionMatrix();
  };
}
export function invalidateShadows(renderer) {
  renderer.shadowMap.needsUpdate = true;
}
export function releaseScene(scene) {
  scene.environment = null;
  scene.clear();
}
