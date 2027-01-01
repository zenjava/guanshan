const es=require('esbuild'),assert=require('node:assert/strict'),T=require('three');
(async()=>{
 const compiled=await es.build({entryPoints:['src/features/ocean/application/ocean.js'],bundle:true,platform:'node',write:false,plugins:[{
 name:'ports',setup(build){
  build.onLoad({filter:/ocean-ui.js$/},()=>({contents:'export const oceanUI=o=>(globalThis.oceanPorts=o,{close(){},open(){},visibility(){},tick(){}})'}));
  build.onLoad({filter:/ocean-view.js$/},()=>({contents:'export const oceanView=()=>({update(){},root:{},beach:{footprints:0}})'}));
 }
 }]});
 const m={exports:{}};new Function('module','require',compiled.outputFiles[0].text)(m,require);
 const {geography}=await import('../src/world/ocean/domain/geography.js');
 const climate={state:{hour:9,day:263,vx:1,vz:1,temperature:25,rain:0,solar:1,time:0}};
 const terrain={ground:()=>0,isBlocked:()=>false};
 const camera=new T.PerspectiveCamera(),input=new T.Vector2();
 const walker={position:new T.Vector3(),waterInput:()=>input,dropAt(x,z,y){this.position.set(x,y,z)},faceView(y,p){this.viewYaw=y;this.viewPitch=p},waterPose(){},reset(){this.position.set(0,0,0)}};
 const o=m.exports.createOcean({walker,terrain,geo:geography(terrain),camera,climate,enterWalk(){},notice(){}});
 const {action}=globalThis.oceanPorts;
 function tick(n=1){for(let i=0;i<n;i++){climate.state.time+=.05;o.pilot(.05);o.update(.05,true)}}
 o.go('ocean');tick();assert.equal(o.status().mode,'walk');action('surf');tick(80);assert(o.status().ride>0);
 action('boat');input.y=2;tick(10);assert(o.status().speed>5);input.y=0;action('fish');
 for(let i=0;i<150&&!o.status().bite;i++)tick();assert(o.status().bite);action('fish');assert.equal(o.status().fish,1);
 o.go('trench');action('depth',8000);tick(780);assert(o.status().submerged>7995&&o.status().submerged<o.status().depth);
 action('depth',0);tick(780);assert.equal(o.status().submerged,0);
 o.go('reef');tick(60);assert(o.status().submerged>5);
 // At a depth of 3 m even the flukes clear this reef. Test the
 // near-bottom case independently, where ascending is required.
 action('depth',3);tick(24);
 const initial=walker.position.clone();
 for(const [id,n] of [['giantSquid',10],['blueWhale',27],['tigerShark',4]]){
   walker.animal=id;tick();
   assert(camera.position.distanceTo(walker.position)>.9*n);
   assert(walker.position.distanceTo(initial)<1);
   assert.equal(o.status().submerged,3);
 }
 walker.animal='blueWhale';action('depth',8000);tick(40);
 assert(Math.abs(o.status().depth-o.status().submerged-2.65)<.02);
 walker.animal='';tick();
 assert(camera.position.distanceTo(walker.position)<6);
 for(let i=0;i<16;i++){o.go('island',i);tick();assert.equal(o.status().mode,'walk')}
 o.go('village');tick();assert(!o.status().near);console.log('ocean controller flow passed');
})();
