// Check esbuild's resolved graph, including re-exports and dynamic imports.
// No additional parser or client-side runtime dependency is required.
const allowed = {
  core: ['core'],
  runtime: ['core', 'runtime'],
  platform: ['core', 'platform'],
  rendering: ['core', 'rendering'],
  resources: ['core', 'runtime', 'platform', 'resources'],
};
const normalize = path => path.replaceAll('\\', '/').replace(/^\.\//, '');
const layer = file => file.split('/')[0];

function checkLayers(inputs) {
  const graph = new Map(), violations = [];
  for (const [source, {imports}] of Object.entries(inputs)) {
    const from = normalize(source), area = layer(from);
    if (!Object.hasOwn(allowed, area) && area !== 'app') continue;
    const edges = [];
    graph.set(from, edges);
    for (const entry of imports) {
      const to = normalize(entry.path);
      // esbuild injects a virtual node per non-scalar define into every module.
      if (/^<define:[^>]+>$/.test(to)) continue;
      const target = layer(to);
      const three = to === 'node_modules/three/build/three.module.js' || to === 'three';
      const gzip = to === 'node_modules/three/examples/jsm/libs/fflate.module.js';
      const permitted = area === 'app'
        ? !['main.js','village-entry.js','tests','tools'].includes(target)
        : allowed[area].includes(target) ||
          (area === 'rendering' && three) || (area === 'platform' && gzip);
      if (!permitted) violations.push(from + ' → ' + to);
      edges.push(to);
    }
  }
  // Acyclic imports within the migrated packages are part of the contract.
  const done = new Set(), path = [];
  function visit(file) {
    if (done.has(file) || !graph.has(file)) return;
    const loop = path.indexOf(file);
    if (loop !== -1) {
      violations.push(path.slice(loop).concat(file).join(' → '));
      return;
    }
    path.push(file);
    for (const target of graph.get(file)) visit(target);
    path.pop();
    done.add(file);
  }
  for (const file of graph.keys()) visit(file);
  if (violations.length) throw Error('技术层依赖违规\n' + violations.join('\n'));
  return graph.size;
}

function buildChecked(esbuild, options) {
  const {metafile, outputFiles} = esbuild.buildSync({...options, metafile:true});
  checkLayers(metafile.inputs);
  return outputFiles[0];
}
module.exports = {checkLayers, buildChecked};
