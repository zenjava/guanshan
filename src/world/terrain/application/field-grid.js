import {quad,reserveQuads} from '../../graphics/mesh-core.js';

export function writeField(elevation,ground){
  reserveQuads('field',154*154);
  // Each grid corner is shared by up to four quads. Keep two rows of
  // samples rather than evaluating the entire terrain chain four times.
  const column = x => Array.from({length:155},(_,i)=>{
    const z=i*2-154;
    return [x,elevation?elevation[((x+154)/2)*155+i]:ground(x,z),z];
  });
  let left=column(-154);
  for (let x = -154; x < 154; x += 2){
    const right=column(x+2);
    for (let z = -154, i=0; z < 154; z += 2,i++) {
      quad(
        left[i],right[i],right[i+1],left[i+1],
        0xb6cf95,
        'field',
        0.166,
        0.166,
        x / 12,
        z / 12,
      );
    }
    left=right;
  }
}
