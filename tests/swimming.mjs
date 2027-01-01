import test from 'node:test';
import assert from 'node:assert/strict';
import {ecosystem} from '../src/world/ocean/domain/ecosystem.js';
import {life,perish} from '../src/world/ecology/domain/life.js';
import {schoolRoster} from '../src/features/ocean/rendering/school.js';

test('海豹和鱼群开场不遭集中捕食，长期仍有捕食和活体展示',()=>{
  const eco=ecosystem(),select=schoolRoster(eco.web.all),patch={};
  for(let t=1;t<=3600;t++){
    eco.update(1,{temperature:18,solar:.8,rain:0});
    if(t===10){
      assert.equal(eco.web.status.consumed,0);
      assert.equal(eco.web.live('海豹').length,6);
      assert.equal(eco.web.live('三文鱼').length,12);
    }
    const actors=select(t,patch);
    for(const name of ['海豹','三文鱼','热带鱼','沙丁鱼','小丑鱼']){
      const alive=eco.web.live(name);
      const visible=actors.filter(a=>a.animal.s.name===name&&a.selected);
      assert.equal(visible.length,Math.min(name==='海豹'?2:Infinity,alive.length));
      assert(visible.every(a=>!a.body.dead));
    }
  }
  assert(eco.web.status.consumed>0);
});

test('原先展示的海豹死亡后从活体补位，原地沉降淡出且不会跨海域重现',()=>{
  const seals=ecosystem().web.all.filter(a=>a.s.name==='海豹');
  const select=schoolRoster(seals),patch={};
  const pair=select(1,patch).filter(a=>a.selected);
  assert.equal(pair.length,2);
  const [a,b]=pair;
  Object.assign(a,{seen:true,x:2,z:4,yaw:1,surfaceY:-3,bed:-4});
  perish(a.body);perish(b.body);
  assert.equal(select(2,patch).filter(x=>x.selected).length,2);
  assert(!b.sinking);
  assert(a.sinking&&a.opacity===1);
  select(5,patch);
  assert.deepEqual([a.x,a.y,a.z,a.yaw],[2,-4,4,1]);
  assert(a.opacity>0&&a.opacity<1);
  select(6,patch);
  assert(!a.sinking);
  a.animal.body=life(100);
  const c=select(7,patch).find(x=>x.selected);
  c.seen=true;perish(c.body);
  select(8,{});
  assert(!c.sinking);
});
