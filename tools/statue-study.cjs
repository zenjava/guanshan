// Build-time mesh measurements. Read local open-collection GLBs without
// loading their imagery. This path isn't included in the browser bundle.
const fs=require('node:fs'),path=require('node:path'),THREE=require('three');
const {min,max,abs,hypot,floor,sqrt,sin,cos,PI}=Math;
function scan(source){
 const data=fs.readFileSync(path.resolve(__dirname,'../checks/'+source+'.glb'));
 const length=data.readUInt32LE(12),json=JSON.parse(data.subarray(20,20+length));
 const types={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
 function attribute(n){
   const a=json.accessors[n],v=json.bufferViews[a.bufferView];
   const t=types[a.componentType];
   const N=a.type==='VEC3'?3:1,start=28+length+(v.byteOffset||0)+(a.byteOffset||0);
   const stride=(v.byteStride||N*t.BYTES_PER_ELEMENT)/t.BYTES_PER_ELEMENT;
   const arr=new t(data.buffer,data.byteOffset+start,(a.count-1)*stride+N);
   const result=new t(a.count*N);
   for(let i=0;i<a.count;i++)for(let c=0;c<N;c++)result[i*N+c]=arr[i*stride+c];
   return result;
 }
 const points=[],faces=[],v=new THREE.Vector3(),bounds=new THREE.Box3();
 function read(i,parent){
   const node=json.nodes[i],local=new THREE.Matrix4();
   if(node.matrix)local.fromArray(node.matrix);
   else local.compose(new THREE.Vector3(...(node.translation||[0,0,0])),
      new THREE.Quaternion(...(node.rotation||[0,0,0,1])),new THREE.Vector3(...(node.scale||[1,1,1])));
   local.premultiply(parent);
   for(const id of node.children||[])read(id,local);
   if(node.mesh==null)return;
   for(const p of json.meshes[node.mesh].primitives){
     const pos=attribute(p.attributes.POSITION),indices=attribute(p.indices),base=points.length;
     for(let j=0;j<pos.length;j+=3){
       v.fromArray(pos,j).applyMatrix4(local);bounds.expandByPoint(v);points.push(v.toArray());
     }
     for(let j=0;j<indices.length;j+=3)faces.push([base+indices[j],base+indices[j+1],base+indices[j+2]]);
   }
 }
 for(const n of json.scenes[json.scene||0].nodes)read(n,new THREE.Matrix4());
 const center=bounds.getCenter(v),height=bounds.max.y-bounds.min.y,s=100/height;
 for(const p of points){
   p[0]=(p[0]-center.x)*s;p[1]=(p[1]-bounds.min.y)*s;p[2]=(p[2]-center.z)*s;
 }
 return {points,faces,source};
}
// Orthographic envelope along the selected carving axis. Clip both the
// surrounding headdress and the inner margin of each cheek before fitting.
function section(model,r,angle=0,pitch=0,roll=0){
 const [x0,x1,y0,y1,scale=5]=r,w=Math.round((x1-x0)*scale)+1,h=Math.round((y1-y0)*scale)+1;
 const front=new Float64Array(w*h).fill(-Infinity);
 const back=new Float64Array(w*h).fill(Infinity);
 const {points,faces}=model;
 const mx=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch*PI/180,angle*PI/180,roll*PI/180,'ZXY'));
 const v=new THREE.Vector3();
 const coords=points.map(p=>{
   v.fromArray(p).applyMatrix4(mx);
   return [(v.x-x0)*scale,(v.y-y0)*scale,v.z];
 });
 for(const [a,b,c] of faces){
   const [u,v,z]=coords[a],[u1,v1,z1]=coords[b],[u2,v2,z2]=coords[c];
   const x=max(Math.ceil(min(u,u1,u2)),0),X=min(floor(max(u,u1,u2)),w-1);
   if(x>X)continue;
   const y=max(Math.ceil(min(v,v1,v2)),0),Y=min(floor(max(v,v1,v2)),h-1);
   if(y>Y)continue;
   const ux=u1-u,uy=v1-v,vx=u2-u,vy=v2-v,d=ux*vy-uy*vx;
   if(abs(d)<1e-12)continue;
   for(let j=y;j<=Y;j++)for(let i=x;i<=X;i++){
     const s=((i-u)*vy-(j-v)*vx)/d,t=((j-v)*ux-(i-u)*uy)/d;
     if(s< -1e-9||t< -1e-9||s+t>1.000000001)continue;
     const depth=z+s*(z1-z)+t*(z2-z),idx=j*w+i;
     front[idx]=max(front[idx],depth);back[idx]=min(back[idx],depth);
   }
 }
 function value(x,y,arr=front){
   const ix=Math.round((x-x0)*scale),iy=Math.round((y-y0)*scale);
   return ix>=0&&ix<w&&iy>=0&&iy<h?arr[ix+iy*w]:NaN;
 }
 return {front,back,w,h,value,scale};
}
function measure(name){
 const model=scan(name);
 console.log(name,model.points.length,'vertices',model.faces.length,'triangles');
 for(let i=99;i>=45;i--){
   const row=model.points.filter(p=>p[1]>=i&&p[1]<i+1);
   const extrema=(axis)=>[min(...row.map(p=>p[axis])),max(...row.map(p=>p[axis]))].map(x=>x.toFixed(1));
   if(i%2===0)console.log(i,row.length,...extrema(0),...extrema(2));
 }
}
module.exports={scan,section};
if(require.main===module)for(const name of process.argv.slice(2))measure(name);
