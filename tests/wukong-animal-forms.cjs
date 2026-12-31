const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const { Group, Vector3 } = require('three');

const bundle = buildSync({
  stdin: { resolveDir:process.cwd(), contents:`
    export { characterAppearance } from './src/features/characters/rendering/character-appearance.js';
    export { animalForms } from './src/features/characters/domain/characters.js';
    export { gameSpecies } from './src/features/hunting/domain/wildlife-range.js';
  ` },
  bundle:true, platform:'node', format:'cjs', external:['three'], write:false,
}).outputFiles[0].text;
const fixture = { exports:{} };
new Function('module','exports','require',bundle)(fixture,fixture.exports,require);
const { characterAppearance, animalForms, gameSpecies } = fixture.exports;
const mesh = new Group(), skin = characterAppearance({mesh, limbs:[]});
mesh.position.set(-412,130,-38);
mesh.rotation.y = .8;
const point = new Vector3();

for (const [id, {name}] of Object.entries(gameSpecies)) assert.equal(animalForms[id],name);
for (const id of Object.keys(animalForms)) {
  skin.transform(id);
  assert.equal(mesh.children.length,1,id);
  const active = mesh.children[0];
  assert.equal(active.name,id+' · 七十二变');
  assert(Object.values(skin.portrait).every(Number.isFinite),id);
  for (const speed of [0,1.53,3.46]) {
    for (let frame=0; frame<10; frame++) {
      skin.pose(1/30,speed,'none');
      mesh.updateMatrixWorld(true);
      active.traverse(node => {
        assert(node.matrixWorld.elements.every(Number.isFinite),id+' '+node.name);
        if (!node.isSkinnedMesh) return;
        const index = Math.floor(node.geometry.attributes.position.count * (frame+.5)/10);
        assert(Number.isFinite(node.getVertexPosition(index,point).lengthSq()),id+' skin');
      });
    }
  }
  skin.view(true);
  assert.equal(active.visible,false);
  skin.view(false);
  skin.transform('');
  assert.equal(mesh.children.length,0);
  assert.equal(skin.portrait,undefined);
  skin.transform(id);
  assert.equal(mesh.children[0],active,'reuse the same rig on a later transformation');
}
console.log(Object.keys(animalForms).length+' animal forms passed');
