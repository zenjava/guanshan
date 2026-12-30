import {queueGeometry} from './geometry-queue.js';
import {unpackGeometry} from '../../engine/rendering/geometry-packet.js';
export {unpackGeometry};

// The HTML starter can queue court geometry before the Three bundle
// arrives. Reuse the same worker and results instead of rebuilding it.
export function geometryJobs(screen){
  const queue=screen.earlyGeometry??queueGeometry(screen);
  if(!queue)return;
  delete screen.earlyGeometry;
  return {...queue,take(kind){
    const value=queue.take(kind);
    if(kind==='survey'&&value){
      for(const tile of value.tiles)tile.geometry=unpackGeometry(tile.geometry);
      value.river.g=unpackGeometry(value.river.g);
    }
    return value;
  }};
}
