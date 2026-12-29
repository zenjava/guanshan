// Decode once per buffer, before attaching any Three.js objects. Geometry
// attributes and collision indices share this exact byte store.
const decoded=new WeakMap();
function unpackIndex(a){
 for(let i=1;i<a.length;i++)a[i]+=a[i-1];
}
export function prepareFanzai(data){
 const existing=decoded.get(data);
 if(existing)return existing;
 const start=new DataView(data).getUint32(0,true);
 const {version,list}=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,start-4)));
 if(version!==1&&version!==2)throw Error('番仔楼模型版本不匹配');
 for(const row of list){
   const Index=row.vertices>65535?Uint32Array:Uint16Array;
   row.elements=new Index(data,start+row.offsets[4],row.indices);
   if(version===2)unpackIndex(row.elements);
 }
 const result={list,start};
 decoded.set(data,result);
 return result;
}
