import * as T from 'three';
import { forge } from '../../player/rendering/jian.js';
export function mountGear(gear,socket){
  gear.sword = new T.Group();
  const blade = forge();
  blade.scale.setScalar(0.366);
  blade.position.set(0, 0.014, 0.466);
  gear.sword.add(blade);
  const grip = new T.Group();
  grip.name = '旅人手持装备';
  for (const g of Object.values(gear)) {
    g.visible = false;
    grip.add(g);
  }
  socket.add(grip);
  function disposeGeometry(){grip.traverse(child=>child.geometry?.dispose())}
  return {blade,grip,disposeGeometry};
}
