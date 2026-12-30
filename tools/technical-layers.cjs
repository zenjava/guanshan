// Check esbuild's resolved graph, including re-exports and dynamic imports.
// No additional parser or client-side runtime dependency is required.
const allowed = {
  domain: ['core', 'domain'],
  core: ['core'],
  runtime: ['core', 'runtime'],
  platform: ['core', 'platform'],
  spatial: ['core', 'spatial'],
  rendering: ['core', 'spatial', 'rendering'],
  presentation: ['core', 'platform', 'presentation'],
  resources: ['core', 'runtime', 'platform', 'resources'],
};
const normalize = path => path.replaceAll('\\', '/').replace(/^\.\//, '');
const roles = new Set(['application','audio','domain','input','rendering','storage','ui']);
function layer(file) {
  const [root, group, name, role] = file.split('/');
  if (root !== 'src') return root;
  if (group === 'engine') return name;
  if ((group === 'features' || group === 'world') && role === 'domain') return 'domain';
  return group;
}

// Source-level check complements the import graph for browser globals.
function checkController(path,source) {
  if (!/^src\/features\/[^/]+\/application\//.test(normalize(path))) return;
  if (/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)['"`]three(?:\/|['"`])/.test(source))
    throw Error('玩法控制器直接引用 Three.js，请使用空间计算或渲染接口 '+path);
  if (/\.(?:geometry|material|isMesh)\b|\.traverse(?:Visible)?\s*\(/.test(source))
    throw Error('玩法控制器直接读取网格或材质，请移至 rendering 目录 '+path);
  if (/\bdocument\s*(?:\?\.|\.|\[)|\.querySelector(?:All)?\s*\(|\.(?:innerHTML|textContent|hidden)\s*=(?!=)/.test(source))
    throw Error('玩法控制器直接操作 DOM，请移至 ui 或 input 目录 '+path);
}

function checkLayers(inputs) {
  const graph = new Map(), violations = [];
  for (const [source, {imports}] of Object.entries(inputs)) {
    const from = normalize(source), area = layer(from);
    const [, group, name, role] = from.split('/');
    if (/^[^/]+\.js$/.test(from)) violations.push('根目录源码 ' + from);
    if (from.startsWith('src/')) {
      const valid = group === 'features' || group === 'world'
        ? (group === 'world' && name === 'graphics') || roles.has(role)
        : group === 'engine'
          ? name !== 'domain' && Object.hasOwn(allowed, name)
          : group === 'app'
            ? ['audio','input','routing','startup'].includes(name)
            : ['main.js','village-entry.js'].includes(group);
      if (!valid) violations.push('未归层文件 ' + from);
    }
    if (area === 'features' || area === 'world') {
      for (const entry of imports) {
        const to = normalize(entry.path);
        if (group === 'features' && role === 'application' &&
            /^(?:.*\/node_modules\/|node_modules\/)?three(?:\/|$)/.test(to))
          violations.push(from + ' → ' + to);
        if (['app','main.js','village-entry.js','tests','tools'].includes(layer(to)))
          violations.push(from + ' → ' + to);
      }
      continue;
    }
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
          ((area === 'rendering' || area === 'spatial' || area === 'domain') && three) || (area === 'platform' && gzip);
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
module.exports = {checkLayers, checkController, buildChecked};
