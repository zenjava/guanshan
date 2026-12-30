// Optional Blender / glTF export. This file never enters the runtime bundle.
import * as THREE from 'three';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {scene,textures} from '../src/world/graphics/model.js';
import {mountFanzai} from '../src/world/village/rendering/fanzai.js';

// Core glTF restricts factors to [0,1]. Bake the site's linear albedo
// calibration into base-colour maps, keeping every vertex colour and UV.
function albedo(map,rgb,name){
 const canvas=document.createElement('canvas'),src=map.image;
 canvas.width=src.width;canvas.height=src.height;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(src,0,0);
 const image=ctx.getImageData(0,0,canvas.width,canvas.height),px=image.data;
 const lut=rgb.map(boost=>Uint8ClampedArray.from({length:256},(_,i)=>{
   const v=i/255,l=boost*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
   return 255*(l<=.0031308?l*12.92:1.055*l**(1/2.4)-.055);
 }));
 for(let i=0;i<px.length;i+=4)for(let j=0;j<3;j++)px[i+j]=lut[j][px[i+j]];
 ctx.putImageData(image,0,0);
 const tex=new THREE.CanvasTexture(canvas);
 tex.name='观山 · '+name;tex.colorSpace=THREE.SRGBColorSpace;
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
 return tex;
}
async function exportModel(){
 await Promise.all([textures(),document.fonts.load('120px brush','为高必因四季平安萬事如意步步高一帆風順年年好')]);
 mountFanzai();
 const group=new THREE.Group();
 group.name='南安 · 观山村番仔楼';
 group.userData={units:'m',origin:'centre of principal building',source:'Sculta + procedural joinery and tiles',note:'Photo-based reconstruction. No survey.'};
 for(const mesh of [...scene.children]){
   const mat=mesh.material,geo=mesh.geometry;
   const map=mat.map&&mat.color.toArray().some(n=>n>1)?albedo(mat.map,mat.color.toArray(),mat.name):mat.map;
   const material=new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:mat.roughness??.92,
      normalMap:mat.normalMap||null,normalScale:mat.normalScale??new THREE.Vector2(1,1),
      roughnessMap:mat.roughnessMap||null,metalness:0,side:THREE.DoubleSide});
   material.name=mat.name;
   // There are a few zero-area stitches beside rounded tiles. Only repair
   // their degenerate normals for glTF importers that demand unit vectors.
   const n=geo.attributes.normal;
   for(let j=0;j<n.count;j++)if(n.getX(j)**2+n.getY(j)**2+n.getZ(j)**2<1e-12)n.setXYZ(j,0,1,0);
   if(material.normalMap){
     // Export a consistent tangent basis, including isolated caps with a
     // singular UV derivative, so DCC viewers need not choose their own.
     geo.computeTangents();
     const t=geo.attributes.tangent,v=new THREE.Vector3(),u=new THREE.Vector3();
     for(let j=0;j<t.count;j++){
       v.fromBufferAttribute(n,j);
       u.fromBufferAttribute(t,j);
       if(u.lengthSq()>.99&&Number.isFinite(u.lengthSq()))continue;
       if(Math.abs(v.z)<.85)u.set(-v.y,v.x,0);
       else u.set(0,-v.z,v.y);
       u.normalize();
       t.setXYZW(j,u.x,u.y,u.z,1);
     }
   }
   const projected=new THREE.Mesh(geo,material);projected.name=mesh.name;
   group.add(projected);
 }
 const bytes=await new GLTFExporter().parseAsync(group,{binary:true,maxTextureSize:2048});
 const imported=await new GLTFLoader().parseAsync(bytes,'');
 const summary={batches:0,triangles:0,painted:0,normalMaps:0,maps:0,bytes:bytes.byteLength};
 imported.scene.traverse(obj=>{
   if(!obj.isMesh)return;
   const g=obj.geometry,m=obj.material;
   if(!g.attributes.uv||!g.attributes.normal||!g.attributes.color)throw Error('Lost vertex data: '+obj.name);
   if(m.normalMap&&!g.attributes.tangent)throw Error('Lost tangent: '+obj.name);
   if(!g.attributes.position.array.every(Number.isFinite))throw Error('Non-finite vertex');
   summary.triangles+=g.index.count/3;summary.batches++;
   if(m.map)summary.maps++;if(m.normalMap)summary.normalMaps++;
   if(m.map&&m.name.startsWith('inscription'))summary.painted++;
 });
 const bbox=new THREE.Box3().setFromObject(imported.scene);
 summary.min=bbox.min.toArray();summary.max=bbox.max.toArray();
 if(summary.batches!==group.children.length||summary.painted!==4||summary.normalMaps<8)throw Error(JSON.stringify(summary));
 // Use a browser download instead of passing a large GLB through JSON.
 const url=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
 const link=document.createElement('a');link.href=url;link.download='fanzai-detailed.glb';link.click();
 window.report=summary;
}
exportModel().catch(e=>{window.failure=String(e.stack||e)});
