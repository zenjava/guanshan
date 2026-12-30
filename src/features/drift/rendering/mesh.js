import * as T from 'three';

const tint=new T.Color();
const uv=[0,0,1,0,1,1,0,1];
const sides=[[0,1,3,2],[6,7,5,4],[0,2,6,4],[5,7,3,1],[4,5,1,0],[2,3,7,6]];
// Baked colours and one geometry per surface. Box/beam vertices are written
// directly to the same buffers, including the small repeating details.
export class Batch {
  pos=[];colors=[];coords=[];indices=[];
  // Neighbouring samples share normals, preserving the clearcoat highlights
  // along a curved body panel. Boundaries stay sharp where panels meet.
  skin(n,m,at,color) {
    const first=this.pos.length/3;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m;
      this.pos.push(...at(u,v));
      tint.set(typeof color==='function'?color(u,v):color);
      this.colors.push(tint.r,tint.g,tint.b);
      this.coords.push(u,v);
      if(i&&j){
        const d=first+j*(n+1)+i,a=d-n-2,b=d-n-1,c=d-1;
        this.indices.push(a,b,d,a,d,c);
      }
    }
  }
  oval(color,x,y,z,w,h,l,angle=0,n=16,m=9){
    const c=Math.cos(angle),s=Math.sin(angle);
    this.skin(n,m,(u,v)=>{
      const t=2*Math.PI*u,e=Math.PI*(v-.5),r=.5*Math.cos(e);
      const a=w*r*Math.cos(t),b=l*r*Math.sin(t);
      return [x+c*a-s*b,y+h*.5*Math.sin(e),z+s*a+c*b];
    },color);
  }
  // A bevelled box sampled over the six patches of its inset cuboid.
  round(color,x,y,z,w,h,l,r,angle=0){
    const size=[w*.5,h*.5,l*.5],c=Math.cos(angle),s=Math.sin(angle);
    r=Math.min(r,...size)*.99;
    const cut=(v,half)=>v<.5?-half+5*v*r*.5:half-5*(1-v)*r*.5;
    for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
      const a=(axis+1)%3,b=(axis+2)%3;
      this.skin(5,5,(u,v)=>{
        const p=[0,0,0];p[axis]=size[axis]*sign;
        p[a]=cut(u,size[a]);p[b]=cut(v,size[b]);
        const q=p.map((val,k)=>Math.min(size[k]-r,Math.max(-size[k]+r,val)));
        const scale=r/Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
        const [i,j,k]=p.map((val,k)=>q[k]+scale*(val-q[k]));
        return [x+i*c-k*s,y+j,z+i*s+k*c];
      },color);
    }
  }
  quad(a,b,c,d,color,tex=uv) {
    const i=this.pos.length/3;
    this.pos.push(...a,...b,...c,...d);
    tint.set(color);
    for(let v=0;v<4;v++)this.colors.push(tint.r,tint.g,tint.b);
    this.coords.push(...tex);
    this.indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  box(color,x,y,z,w,h,l,ang=0) {
    const c=Math.cos(ang),s=Math.sin(ang),p=[];
    for(let k=0;k<8;k++){
      const a=(k&1?.5:-.5)*w,b=(k&2?.5:-.5)*h,d=(k&4?.5:-.5)*l;
      p.push([x+a*c-d*s,y+b,z+d*c+a*s]);
    }
    for(const [a,b,c,d] of sides)this.quad(p[a],p[b],p[c],p[d],color);
  }
  beam(color,a,b,size,height=size) {
    const n=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize();
    const x=new T.Vector3().crossVectors(n,Math.abs(n.y)>.996?new T.Vector3(0,0,1):new T.Vector3(0,1,0)).normalize();
    const u=new T.Vector3().crossVectors(n,x).normalize(),vs=[];
    for(let i=0;i<8;i++)vs.push(new T.Vector3().fromArray(i&4?a:b)
      .addScaledVector(x,i&1?size/2:-size/2).addScaledVector(u,i&2?height/2:-height/2).toArray());
    for(const [i,j,k,l] of sides)this.quad(vs[i],vs[j],vs[k],vs[l],color);
  }
  geometry() {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.coords,2));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    return g;
  }
  add(parent,mat,name='') {
    const mesh=new T.Mesh(this.geometry(),mat);
    mesh.name=mesh.geometry.name=name;
    parent.add(mesh);return mesh;
  }
}
export const paint=(p={})=>new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,...p});
export function canvasMap(w,h,draw) {
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
export function removeMeshes(group,materials=false) {
  const resources=new Set();
  group.traverse(o=>{
    if(o.isInstancedMesh)resources.add(o);
    if(o.geometry&&!o.isSprite)resources.add(o.geometry);
    if(materials&&o.material)resources.add(o.material);
  });
  resources.forEach(resource=>resource.dispose());
  group.removeFromParent();
}
