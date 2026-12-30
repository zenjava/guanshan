// Fictional spring gardens in village coordinates. The patches taper into the
// existing forest. Their tree line is shared with the terrain population pass.
export const orchards = [
  { id:'peach', name:'桃花岛', x:248, z:-38, rx:58, rz:78, seed:37213 },
  { id:'sakura', name:'武大樱花', x:14, z:207, rx:80, rz:42, seed:51971 },
];

export function edgeDistance(plot,x,z) {
  const u=(x-plot.x)/plot.rx, v=(z-plot.z)/plot.rz;
  return Math.sqrt(u*u+v*v)+.047*Math.sin(.115*x+.031*z)*Math.cos(.104*z)
    +.029*Math.sin(.07*z-.083*x);
}

export function orchardReserve(x,z) {
  for(const plot of orchards){
    if(Math.abs(x-plot.x)>plot.rx*1.08 || Math.abs(z-plot.z)>plot.rz*1.08) continue;
    if(edgeDistance(plot,x,z)<1) return true;
  }
  return false;
}

// Independent streams for layout, bark, inflorescences and the petal drift.
// Changing near detail must leave the location of every tree intact.
export function randomStream(seed) {
  return (a=0,b=1)=>a+(b-a)*((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
