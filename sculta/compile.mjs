import {loadSculta} from 'sculta-3d';
import {design} from './architecture.mjs';
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';

// Read the exported Scene GLB, not an independent approximation of the Pipe
// parameters. Refuse new accessor/transform conventions instead of guessing.
function decode(bytes,parts){
 assert.equal(bytes.toString('ascii',0,4),'glTF');
 const n=bytes.readUInt32LE(12);
 const json=JSON.parse(bytes.toString('utf8',20,20+n));
 assert.match(json.asset.generator,/sculta-core/);
 const binary=28+n;
 function data(i){
   const a=json.accessors[i],v=json.bufferViews[a.bufferView];
   const Type=({5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType];
   assert(Type&&!v.byteStride&&!a.sparse&&v.buffer===0);
   const size={VEC3:3,SCALAR:1}[a.type];assert(size);
   return new Type(bytes.buffer,bytes.byteOffset+binary+(v.byteOffset||0)+(a.byteOffset||0),a.count*size);
 }
 const meshes=json.meshes.map(m=>{
   assert.equal(m.primitives.length,1);
   const p=m.primitives[0],id=json.materials[p.material].name;
   const info=parts.get(id);assert(info,id);
   const {tint,material}=info;
   return {id,material,tint,p:data(p.attributes.POSITION),normal:data(p.attributes.NORMAL),i:data(p.indices),instances:[]};
 });
 for(const n of json.nodes){
   assert(!n.matrix&&!n.scale&&(!n.children||!n.translation&&!n.rotation));
   if(n.mesh===undefined)continue;
   const entry=meshes[n.mesh];
   const [x,y,z]=n.translation||[0,0,0],q=n.rotation||[0,0,0,1];
   assert(q[0]===0&&q[2]===0,'Only quarter turns around the vertical axis are expected');
   const angle=Math.atan2(q[1],q[3])*2,side=Math.round(angle/(Math.PI/2));
   assert(Math.abs(angle-side*Math.PI/2)<1e-5);
   entry.instances.push([x,y,z,side*Math.PI/2]);
 }
 assert.equal(meshes.length,parts.size);
 for(const m of meshes)assert.equal(m.instances.length,parts.get(m.id).positions.length,m.id);
 return {meshes,generator:json.asset.generator};
}

export async function compile(){
 const {parts,prototypes,assembly,windows}=design(),engine=await loadSculta();
 const stats={};
 function run(code,accept){
  const session=engine.createSession();
  try{
   session.setUnit('m');
   const r=session.eval(code,{strict:true});
   assert(r.ok&&!r.boolean_approximate,JSON.stringify(r.error||r.errors));
   return accept(session,r);
  }finally{session.free()}
 }
 run(prototypes,(_,r)=>{
  assert.equal(Object.keys(r.parts).length,parts.size);
  for(const [id,p] of Object.entries(r.parts)){
   assert(p.watertight&&p.consistent_winding&&p.components===1&&p.signed_volume>0&&
    !p.boundary_edges&&!p.non_manifold_edges&&!p.non_manifold_verts&&!p.degenerate_faces&&!p.nan_verts,id);
   stats[id]={copies:parts.get(id).positions.length,triangles:p.tris,openings:p.genus};
  }
 });
 const bytes=run(assembly,session=>Buffer.from(session.exportSceneBytes('glb')));
 const {meshes,generator}=decode(bytes,parts);
 const instances=meshes.reduce((sum,m)=>sum+m.instances.length,0);
 const triangles=meshes.reduce((sum,m)=>sum+m.instances.length*m.i.length/3,0);
 assert.equal(stats.middleArch.copies+stats.endArch.copies,56);
 assert.equal(stats.gable.openings,2);
 assert.equal(stats.closedBay.openings,1);
 writeFileSync('sculta/fanzai.pipe',assembly);
 writeFileSync('sculta/fanzai.glb',bytes);
 const summary={generator,prototypes:parts.size,instances,triangles,units:'m',watertight:parts.size};
 writeFileSync('sculta/inspection.json',JSON.stringify({...summary,parts:stats},null,1)+'\n');
 console.log('Sculta',summary);
 return {meshes,windows};
}
