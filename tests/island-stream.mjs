import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {geography,globalPoint,islands,local} from '../src/world/ocean/domain/geography.js';
import {islandStream} from '../src/world/ocean/rendering/island-stream.js';
import {hydroUniforms} from '../src/world/water/application/basin.js';

function setup(island){
  const geo=geography({ground:()=>-141,isBlocked:()=>false});
  geo.line={value:geo.seaLevel};
  const group=new Group(),profile=geo.islandTerrain(island);
  const tick=islandStream(group,geo,island,profile);
  const camera={position:{x:island.x,y:geo.seaLevel+15,z:island.z}};
  const update=(water=.5,tide=0)=>{
    geo.line.value=geo.seaLevel+tide;
    tick(72,camera,{water});
    return group.children[0];
  };
  return {geo,group,profile,camera,update};
}

test('Island water is lazy, shares the world clock and tracks both tidal extremes',()=>{
  const island=islands[0],{group,camera,geo,update}=setup(island);
  const start=hydroUniforms.riverClock.value;
  camera.position.x+=5000;
  assert.equal(update(),undefined);
  camera.position.x=island.x;
  assert.equal(update(0),undefined);
  const mesh=update(.5,-2.04),g=mesh.geometry,uniforms=mesh.material.uniforms;
  for(const id of ['riverSpeed','riverClock','flowTime','flowDrift']){
    assert.equal(uniforms[id],hydroUniforms[id]);
  }
  const last=()=>g.attributes.position.getY(g.index.getX(g.drawRange.count-1));
  const low=g.drawRange.count;
  assert(last()<geo.line.value);
  update(.5,2.04);
  assert(last()<geo.line.value);
  assert(g.drawRange.count<low);
  assert.equal(update(.05).visible,false);
  assert.equal(update().visible,true);
  camera.position.z+=10000;
  assert.equal(update().visible,false);
  assert.equal(group.children.length,1);
  assert.equal(hydroUniforms.riverClock.value,start);
  g.dispose();mesh.material.dispose();
});

test('16 island streams carry the design discharge through bends in world coordinates',()=>{
  for(const island of islands){
    const {profile,geo,update}=setup(island);
    const mesh=update(),g=mesh.geometry;
    const {position:p,uv,basis,hydraulic,banks}=g.attributes;
    const discharge=profile.dry?.06:1.2+profile.length*.00045;
    const start=globalPoint(island.e+profile.source,island.s+profile.center(profile.source));
    let stride=1;
    while(uv.getX(stride)===uv.getX(0))stride++;
    assert(stride>2&&p.count%stride===0);
    const c=(stride-1)/2;
    assert(Math.hypot(p.getX(c)-start.x,p.getZ(c)-start.z)<.003);
    assert(Math.abs(p.getY(c)-geo.seaLevel-profile.river(profile.source).level-.012)<.001);
    for(let i=c;i<p.count;i+=stride){
      const speed=hydraulic.getY(i),depth=hydraulic.getZ(i),width=2*basis.getW(i);
      assert(Math.abs(.78*speed*depth*width-discharge)<1e-5);
      assert(Math.abs(Math.hypot(basis.getX(i),basis.getY(i))-1)<1e-6);
      assert(banks.getX(i)>banks.getX(i-c));
      if(uv.getX(i)>=1)for(let j=i-c;j<=i+c;j++){
        const {e,s}=local(p.getX(j),p.getZ(j));
        const shelf=profile.ground(e-island.e,s-island.s);
        assert(p.getY(j)-geo.seaLevel-shelf<.075);
      }
      if(i===c)continue;
      assert(hydraulic.getX(i)>hydraulic.getX(i-stride));
      assert(p.getY(i)<=p.getY(i-stride));
      const dx=p.getX(i)-p.getX(i-stride),dz=p.getZ(i)-p.getZ(i-stride);
      assert((dx*basis.getX(i)+dz*basis.getY(i))/Math.hypot(dx,dz)>.98);
    }
    g.dispose();mesh.material.dispose();
  }
});
