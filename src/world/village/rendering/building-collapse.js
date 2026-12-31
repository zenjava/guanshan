import {BoxGeometry,BufferAttribute,BufferGeometry,Color,Group,InstancedMesh,Mesh,
  MeshStandardMaterial,Object3D,Vector3} from 'three';

const masonry=new MeshStandardMaterial({color:0x8b7e71,roughness:.98});
const tile=new MeshStandardMaterial({color:0x605850,roughness:.94});
const cube=new BoxGeometry(1,1,1),shade=new Color();
const sin=Math.sin,cos=Math.cos,pi=Math.PI;

function detach(part,pivot){
  const {mesh,start,end,first,last}=part,source=mesh.geometry;
  const geometry=new BufferGeometry(),indices=source.index.array.slice(start,end);
  for(let i=0;i<indices.length;i++)indices[i]-=first;
  geometry.setIndex(new BufferAttribute(indices,1));
  for(const [name,attr] of Object.entries(source.attributes)){
    const stride=attr.itemSize;
    const data=attr.array.slice(first*stride,(last+1)*stride);
    geometry.setAttribute(name,new BufferAttribute(data,stride,attr.normalized));
  }
  geometry.translate(-pivot.x,-pivot.y,-pivot.z);
  const copy=new Mesh(geometry,mesh.material);
  copy.customDepthMaterial=mesh.customDepthMaterial;
  copy.castShadow=mesh.castShadow;copy.receiveShadow=mesh.receiveShadow;
  // Degenerate triangles preserve the offsets used by the roof and walk grids.
  source.index.array.fill(first,start,end);
  source.index.addUpdateRange(start,end-start);
  source.index.needsUpdate=true;
  return copy;
}
function rubble(root,box,floor,pivot){
  const chunks=new InstancedMesh(cube,masonry,40),tiles=new InstancedMesh(cube,tile,28);
  const pose=new Object3D();
  const dx=(box.max.x-box.min.x)*.46,dz=(box.max.z-box.min.z)*.46;
  const scale=Math.min(1.8,Math.max(.38,Math.sqrt(dx*dz)*.095));
  chunks.name='倒塌 · 砖石';tiles.name='倒塌 · 碎瓦与断梁';
  for(const [mesh,phase] of [[chunks,0],[tiles,2.53]]){
    for(let i=0;i<mesh.count;i++){
      const a=i*2.39996+phase,r=.11+.85*Math.sqrt(i/mesh.count);
      const x=pivot.x+1.05*dx*cos(a)*r,z=pivot.z+1.05*dz*sin(a)*r;
      const h=mesh===chunks?(.37+.44*sin(a)**2)*scale:(.12+.06*cos(a)**2)*scale;
      pose.position.set(x,Math.max(pivot.y-.6,floor(x,z))+h*.32+(1-r)*.43*scale,z);
      pose.rotation.set(.21*cos(a*1.4),a,.26*sin(a*1.7));
      pose.scale.set(scale*(.8+.89*cos(a)**2),h,scale*(.48+.94*sin(a)**2));
      pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
      mesh.setColorAt(i,shade.setScalar(.7+.4*cos(a*7)**2));
    }
    mesh.visible=false;mesh.castShadow=mesh.receiveShadow=true;
    root.add(mesh);
  }
  return ()=>{
    chunks.visible=tiles.visible=true;
  };
}
export function collapseModel(root,building,impact,floor,ignite){
  const {bounds,parts}=building,pivot=bounds.getCenter(new Vector3());
  pivot.y=Math.max(bounds.min.y,floor(pivot.x,pivot.z));
  const h=Math.max(1,bounds.max.y-pivot.y);
  const w=Math.min(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z);
  const shell=new Group();shell.name=building.id+' · 坍塌';
  shell.position.copy(pivot);
  for(const part of parts)shell.add(detach(part,pivot));
  root.add(shell);
  const reveal=rubble(root,bounds,floor,pivot);
  const duration=Math.min(1.4,.62+h*.031),size=Math.min(4.2,Math.max(1.12,h*.22,w*.15));
  let age=0;
  const firePoint=impact.clone(),local=impact.clone().sub(pivot);
  const heading=Math.atan2(pivot.x-impact.x,pivot.z-impact.z);
  ignite(firePoint,size,p=>{
    if(age<duration)p.copy(local).multiply(shell.scale).applyEuler(shell.rotation).add(shell.position);
    else p.set(impact.x,Math.max(pivot.y, floor(impact.x,impact.z))+.32,impact.z);
  });
  for(let i=0;i<3;i++){
    const a=heading+i*pi*2/3;
    const p=pivot.clone().add(new Vector3(cos(a)*w*.25,.33,sin(a)*w*.25));
    p.y=Math.max(p.y,floor(p.x,p.z)+.3);
    ignite(p,size*(.62+.07*i));
  }
  return dt=>{
    age+=dt;
    const u=Math.min(1,age/duration),f=u*u;
    shell.position.y=pivot.y-h*.13*f;
    shell.rotation.set(f*.33*cos(heading),f*.1*sin(heading),-f*.33*sin(heading));
    shell.scale.set(1+f*.058,1-.9*f,1+f*.058);
    if(u<1)return true;
    reveal();shell.removeFromParent();
    for(const mesh of shell.children)mesh.geometry.dispose();
    return false;
  };
}
