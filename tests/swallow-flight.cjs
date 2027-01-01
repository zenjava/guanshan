const assert = require('node:assert/strict');
const {buildSync} = require('esbuild');
const bundle = buildSync({
  stdin: {resolveDir:process.cwd(), contents:`
    export * as T from 'three';
    export {createBirds} from './src/features/hunting/application/birds.js';
    export {ground} from './src/world/terrain/application/land.js';
    export {glade} from './src/features/hunting/domain/bird-flight.js';
  `}, bundle:true, platform:'node', write:false,
});
const loaded = {};
new Function('module','require',bundle.outputFiles[0].text)(loaded,require);
const {T,createBirds,ground,glade} = loaded.exports;

function check(hunt, wind, fps) {
  const scene = new T.Scene(), tick = createBirds(scene,ground);
  const camera = new T.PerspectiveCamera();
  if (hunt) {
    camera.position.set(glade.x,ground(glade.x,glade.z),glade.z);
    tick.prepare();
  }
  const air = {uVelocity:{value:new T.Vector2(.814*wind,-.58*wind)},uRain:{value:0}};
  const rows = tick.inspect().filter(a=>a.id.startsWith(hunt?'glade':'porch')).map((a,i)=>{
    const root=scene.getObjectByName('南安 · 家燕 '+(i+(hunt?3:1)));
    // Verify the actual village and hunt instances, including the upstroke morph.
    const tail = root.getObjectByName('家燕 · 深叉尾与白尾斑').geometry;
    const wing = root.getObjectByName('右翼').children[0].geometry;
    assert.equal(tail.attributes.position.count, 12 * 25 * 5);
    assert.equal(wing.attributes.position.count, (19 + 16 + 12) * 11 * 5);
    for (const [geometry,count] of [[tail,1],[wing,2]]) {
      const shapes = geometry.morphAttributes.position;
      assert.equal(shapes.length,count);
      for (const shape of shapes) {
        assert.equal(shape.count,geometry.attributes.position.count);
        assert(shape.array.every(Number.isFinite));
      }
    }
    return {root, wing:root.getObjectByName('右翼'), tail:root.getObjectByName('家燕 · 深叉尾与白尾斑'),
      last:root.position.clone(), q:root.quaternion.clone(), started:false, landed:false,
      glide:0, flap:0, turn:0, flare:0, maxSpeed:0};
  });
  assert.equal(rows.length,hunt?4:2);
  for(let frame=1;frame<=72*fps;frame++){
    const t=frame/fps;
    if(t>58)air.uRain.value=.75;
    tick(t,camera,air);
    const birds=tick.inspect().filter(a=>a.id.startsWith(hunt?'glade':'porch'));
    rows.forEach((r,i)=>{
      const {root,wing,tail}=r, a=birds[i], p=root.position;
      const speed=p.distanceTo(r.last)*fps;
      assert(speed<15, a.id+' at '+t+' discontinuity '+speed);
      assert(r.q.angleTo(root.quaternion)<7.25/fps,a.id+' rotation at '+t);
      r.q.copy(root.quaternion);
      r.last.copy(p);
      r.maxSpeed=Math.max(speed,r.maxSpeed);
      if(!hunt){
        assert(p.y-ground(p.x,p.z)>2.4);
        assert(!(Math.abs(p.x)<8.93&&Math.abs(p.z)<8.97&&p.y<10.65));
        if(t>=70)assert(Math.abs(p.x-9.103)<.0001);
      }
      if(!a.flying){
        if(r.started)r.landed=true;
        assert.equal(tail.morphTargetInfluences[0],0);
        return;
      }
      if(hunt && !r.started){
        const origin=new T.Vector3(...a.position);
        origin.y+=.3;
        const hit=tick.trace({kind:'arrow',origin,direction:new T.Vector3(0,-1,0),distance:.5,previous:1,progress:1});
        assert.equal(hit?.id,a.id);
      }
      r.started=true;
      if(Math.abs(wing.rotation.z)<.002&&Math.abs(wing.rotation.x+.073)<.02)r.glide++;
      if(Math.abs(wing.rotation.x)>.48)r.flap++;
      if(Math.abs(tail.rotation.y)>.12)r.turn++;
      if(tail.morphTargetInfluences[0]>.96&&speed<6)r.flare++;
    });
  }
  for(const r of rows){
    assert(r.started&&r.landed&&r.flap&&r.turn&&r.flare);
    if(!wind)assert(r.glide>fps*.1);
  }
  console.log(hunt?'猎场':'村庄',wind,fps,rows.map(r=>[r.maxSpeed.toFixed(2),r.glide,r.flare]));
}
for(const hunt of [false,true])for(const [wind,fps] of [[0,60],[2.2,30],[7,60]])check(hunt,wind,fps);
