// Keep silhouettes on solo beats. Choose colour families, timing, salvos and
// final breaks afresh for each run, without touching the simulation's RNG.
export function freshSeed() {
  const entropy = globalThis.crypto;
  if (entropy?.getRandomValues) return entropy.getRandomValues(new Uint32Array(1))[0];
  return Date.now() ^ Math.floor((globalThis.performance?.now() || 0)*1000);
}

export function randomScore(random) {
  const result = [];
  const choose = list => list[Math.floor(random()*list.length)];
  const between = (a,b) => a+(b-a)*random();
  const direction = () => random()<.5 ? 1 : -1;
  const family = choose([
    [0,3,4,1], [2,5,6,3], [4,1,7,3], [0,5,2,7], [6,7,4,5],
  ]);
  const motifs = ['peony','rings','heart','star','spiral','split'];
  function lead(time) {
    const kind = motifs.length
      ? motifs.splice(Math.floor(random()*motifs.length),1)[0]
      : choose(['rings','heart','star','spiral','split']);
    result.push([time===0?0:time+between(-.22,.22),between(-.2,.2),between(.01,.115),
      between(.94,1.12),between(1.53,1.81),kind,choose(family)]);
  }
  function fan(time,final=false) {
    const sign = direction(), gap = between(.21,.42);
    const colour = choose(family), together = random()<.48;
    const motif = choose(['peony','peony','spiral','rings',final?'split':'peony']);
    const start = time+between(-.16,.16);
    const size = between(.59,.81);
    const side = between(.67,.88);
    const triple = !final && random()<.44;
    for (let i=0; i<2; i++) {
      result.push([start+i*gap,sign*side*(1-i*2),between(-.067,.065),
        size,between(1.42,1.68),motif,i===0||together?colour:choose(family)]);
    }
    if (triple) {
      result.push([start+gap*.52,between(-.07,.07),.13,.72,1.63,'peony',choose(family)]);
    }
  }
  lead(0); fan(1.59); lead(3.88); fan(5.63);
  lead(7.58); lead(9.98); lead(12.35); fan(14.14); lead(16.42);
  result.push([between(18.72,19.14),between(-.21,.21),.13,1.09,1.81,'willow',choose([0,3,7])]);
  fan(21.41); lead(23.76); fan(25.97); lead(28.17); fan(29.97,true); lead(31.68);
  if (random()<.47) {
    const sign = direction();
    result.push([32.91,sign*.52,.12,.86,1.8,'willow',choose([3,5,7])],
      [33.36,-sign*.52,.12,.86,1.8,'willow',3]);
  } else {
    result.push([between(33.05,33.43),0,.14,1.14,1.82,'willow',choose([0,3,7])]);
  }
  fan(34.35,true);
  return result;
}

// Paired rear launch tubes. The opening and finale frame the village; smaller
// breaks mirror the hue and movement of each formation between them.
const salvos = [
  // time, spacing, height, spread, fuse, motif, left/right palette
  [ .17,.49, .02,.76,1.63,'peony', 1,4],
  [4.97,.32, .16,.96,1.69,'rings', 4,1],
  [8.46,.48, .07,.76,1.54,'peony', 6,6],
  [12.05,.26,.19,.96,1.86,'peony', 0,0],
  [14.62,.43,.08,.86,1.62,'split', 3,3],
  [18.57,.55,.14,.81,1.66,'peony', 5,7],
  [21.53,.48,.03,.75,1.51,'spiral',6,4],
  [24.17,.28,.21,.97,1.79,'peony', 7,5],
  [26.13,.27,.11,.89,1.72,'split', 4,2],
  [29.08,.42,.16,.86,1.78,'rings', 3,3],
  [32.42,.46,.05,.68,1.53,'peony', 1,1],
  [35.49,.26,.13,.99,1.75,'peony', 0,0],
  [37.18,.29,.22,.82,1.7, 'rings', 4,4],
  [39.19,.26,.13,.93,1.73,'split', 2,7],
  [40.86,.28,.06,.73,1.58,'peony', 0,0],
  [42.19,.28,.22,1,  1.86,'willow',3,3],
];

export function rearScore() {
  const result = [];
  for (const [at,gap,h,s,fuse,kind,left,right] of salvos) {
    result.push([at,-1,h,s,fuse,kind,left],[at+gap,1,h,s,fuse,kind,right]);
  }
  return result;
}
