import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {waterPass,waterUniforms} from '../src/world/graphics/underwater.js';

test('水下照明仅作用于当前海域主镜头，出水、转场和回村时清零',()=>{
  const scene={},root={visible:true},camera={},uniform=new Vector3();
  const pass=waterPass(scene,root);
  Object.assign(pass,{camera,depth:6,time:20,day:.8});
  const sample=(source=scene,view=camera)=>waterUniforms(source,view,uniform).toArray();
  assert.deepEqual(sample(),[6,20,.8]);
  assert.deepEqual(sample({},camera),[0,0,0]);
  assert.deepEqual(sample(scene,{}),[0,0,0]);
  pass.depth=.45;
  assert.deepEqual(sample(),[0,0,0]);
  pass.depth=200;
  root.visible=false;
  assert.deepEqual(sample(),[0,0,0]);
  root.visible=true;
  assert.deepEqual(sample(),[200,20,.8]);
});
