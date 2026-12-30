import * as T from 'three';

// Repeated jade, brass and lacquer elements share one draw per primitive.
// Emit the eaves as a single continuous tiled surface, independent of the
// number of towers. All coordinates are local to the lake floor.
export function palaceKit(root,time){
  const stone=new T.MeshStandardMaterial({roughness:.46,metalness:.16,side:T.DoubleSide});
  const lit=new T.MeshBasicMaterial({side:T.DoubleSide});
  const object=new T.Object3D(),normal=new T.Vector3(0,1,0),axis=new T.Vector3(),tint=new T.Color();
  const buckets=new Map(),halos=[];
  function place(kind,color,x,y,z,sx,sy,sz,dir,glow=false){
    const key=kind+(glow?'Light':'');
    let bin=buckets.get(key);
    if(!bin)buckets.set(key,bin={kind,glow,matrices:[],colors:[]});
    object.position.set(x,y,z);
    object.scale.set(sx,sy,sz);
    if(dir?.isVector3)object.quaternion.setFromUnitVectors(normal,dir);
    else object.rotation.set(0,dir||0,0);
    object.updateMatrix();
    bin.matrices.push(...object.matrix.elements);
    tint.set(color);
    bin.colors.push(tint.r,tint.g,tint.b);
  }
  function block(c,x,y,z,w,h,d,rot=0,glow=false){place('box',c,x,y,z,w,h,d,rot,glow)}
  function orb(c,x,y,z,r,ry=r,rz=r,glow=false){place('sphere',c,x,y,z,r,ry,rz,0,glow)}
  function rod(c,a,b,r,glow=false,pointed=false){
    axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const h=axis.length();if(h<1e-6)return;
    place(pointed?'point':'rod',c,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,r,h,r,axis.multiplyScalar(1/h),glow);
  }
  function disc(c,x,y,z,r,h,glow=false){place('disc',c,x,y,z,r,h,r,0,glow)}
  function stroke(c,at,n,r,glow=false){
    let a=at(0);
    for(let i=1;i<=n;i++){
      const u=i/n,b=at(u);
      rod(c,a,b,typeof r==='function'?r(u):r,glow);a=b;
    }
  }
  function halo(c,x,y,z,size,strength=.6){halos.push({c,x,y,z,size,strength})}
  const skin=[],indices=[],colors=[];
  function sheet(cols,rows,at,shade){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const k=skin.length/3,u=i/cols,v=j/rows;
      skin.push(...at(u,v));tint.set(shade(i,j,u,v));
      colors.push(tint.r,tint.g,tint.b);
      if(i&&j)indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
    }
  }
  function finish(){
    for(const {kind,matrices,colors,glow} of buckets.values()){
      const g=kind==='box'?new T.BoxGeometry():kind==='sphere'?new T.SphereGeometry(1,15,10):
        new T.CylinderGeometry(kind==='point'?.03:1,1,1,kind==='disc'?32:kind==='rod'?9:7);
      const m=new T.InstancedMesh(g,glow?lit:stone,matrices.length/16);
      m.instanceMatrix.array.set(matrices);
      m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors),3);
      m.name='龙宫 · '+(glow?'夜明':'雕饰')+' · '+kind;
      root.add(m);
    }
    const geometry=new T.BufferGeometry();
    geometry.setIndex(indices);
    geometry.setAttribute('position',new T.Float32BufferAttribute(skin,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    const glazed=new T.Mesh(geometry,new T.MeshStandardMaterial({
      side:T.DoubleSide,vertexColors:true,roughness:.28,metalness:.19
    }));
    glazed.name='龙宫 · 琉璃飞檐';root.add(glazed);
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{clock:time},
      vertexShader:`
        varying vec3 tint;
        varying vec2 st;
        uniform float clock;
        void main(){
          vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
          st=uv*2.-1.;
          float pulse=.94+.06*sin(clock*1.53+instanceMatrix[3].x*3.);
          p.xy+=position.xy*instanceMatrix[0][0]*pulse;
          tint=instanceColor*instanceMatrix[1][1]*exp(-.014*abs(p.z))*smoothstep(.1,1.8,-p.z);
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        varying vec3 tint; varying vec2 st;
        void main(){
          float r=dot(st,st);
          float a=exp(-5.4*r)*.35+exp(-25.*r)*.65;
          gl_FragColor=vec4(tint,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const lights=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,halos.length);
    halos.forEach(({c,x,y,z,size,strength},i)=>{
      object.position.set(x,y,z);object.rotation.set(0,0,0);object.scale.set(size,strength,1);
      object.updateMatrix();lights.setMatrixAt(i,object.matrix);lights.setColorAt(i,tint.set(c));
    });
    lights.name='龙宫 · 珠晕';lights.renderOrder=3;root.add(lights);
  }
  return {block,orb,rod,disc,stroke,halo,sheet,finish};
}
