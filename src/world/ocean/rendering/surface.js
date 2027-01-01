import * as T from 'three';
import {radial,shore,TAU,extension,outer,seaSector,islands} from '../domain/geography.js';
import {islandGroundMaterial,buildIslandGround} from './island-terrain.js';
import {spectralMaterial} from './spectral-material.js';
import {villageRadius} from '../../terrain/domain/terrain-grid.js';

function grid(n,m){
  const g=new T.BufferGeometry(),ix=[];
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(3*(n+1)*(m+1)),3));
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const k=i+j*(n+1);ix.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);
  }
  g.setIndex(ix);return g;
}
function shoreMesh(root,geo,n,m,point){
  const g=grid(n,m),colors=[],tint=new T.Color();
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const {x,y,z}=point(j/m,i/n);
    g.attributes.position.setXYZ(i+j*(n+1),x,y,z);
    const h=y-geo.seaLevel;
    tint.set(h<0?0xc2b993:h<7.3?0xfff1d7:h<12?0x9aab65:0x467352);
    tint.multiplyScalar(.93+.07*Math.sin(x*.14+z*.13));colors.push(...tint.toArray());
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  const mat=new T.ShaderMaterial({
    uniforms:{waterline:geo.line,...geo.sky},vertexColors:true,side:T.DoubleSide,
    vertexShader:`
      varying vec3 shoreP,base,n;
      void main(){
        shoreP=position; base=color;n=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float waterline,uNight,uSunPower;
      uniform vec3 uLight,uHorizon;
      varying vec3 shoreP,base,n;
      float grain(vec2 p){
        vec3 h=fract(p.xyx*.1031);h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      void main(){
        float d=distance(cameraPosition,shoreP);
        vec2 p=shoreP.xz;
        float ripple=.035*sin(dot(p,vec2(3.,19.))+sin(p.x*4.)+sin(p.y*6.));
        float fine=grain(floor(p*106.))-.5;
        float rough=grain(floor(p*18.))-.5;
        float wet=smoothstep(-.15,1.4,shoreP.y-waterline);
        float diffuse=.53+.51*uSunPower*abs(dot(normalize(n),uLight));
        vec3 col=base*mix(vec3(.49,.41,.32),vec3(1.,.95,.85),wet)*diffuse;
        col*=1.+(.24*fine+.12*rough+ripple)*(1.-smoothstep(6.,24.,d));
        col*=1.-uNight*.92;
        gl_FragColor=vec4(mix(col,uHorizon,smoothstep(140.,2500.,d)),1.);
      }`
  });
  const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;root.add(mesh);
}
// Camera-centred concentric mesh. Fine sampling at feet, coarse at horizon.
export function oceanSurface(root,geo,waves,air){
  geo.line={value:geo.seaLevel};geo.sky=air;
  shoreMesh(root,geo,1024,44,(u,v)=>{
    const a=v*TAU/4,r=villageRadius+u*(shore+80-villageRadius);
    return {...radial(r,a),y:geo.coast(r,a)};
  });
  const islandMaterial=islandGroundMaterial(air,geo.line);
  for(const island of islands)buildIslandGround(root,geo,island,geo.islandTerrain(island),islandMaterial);
  const n=168,m=126,g=grid(n,m),floor=new T.BufferAttribute(new Float32Array(g.attributes.position.count),1);
  g.setAttribute('floorY',floor);
  const surface=spectralMaterial(waves,air,geo.line);
  const ocean=new T.Mesh(g,surface.material);
  ocean.frustumCulled=false;ocean.renderOrder=2;root.add(ocean);
  const bottom=grid(80,80),seaFloor=new T.Mesh(bottom,new T.MeshStandardMaterial({color:0x62786d,side:T.DoubleSide,roughness:1}));
  seaFloor.frustumCulled=false;root.add(seaFloor);
  let lastX=Infinity,lastZ=Infinity,fx=Infinity,fz=Infinity;
  const directions=Array.from({length:n+1},(_,i)=>radial(1,TAU*i/n));
  return function update(camera){
    const {x,y,z}=camera.position;
    geo.line.value=waves.state.mean;
    ocean.visible=y>geo.seaLevel-35;
    if(ocean.visible)surface.update();
    if(ocean.visible&&Math.hypot(x-lastX,z-lastZ)>1.4){
      lastX=x;lastZ=z;
      for(let j=0;j<=m;j++){
        const r=2.8*(Math.exp(j*.062)-1);
        for(let i=0;i<=n;i++){
          const k=j*(n+1)+i,xx=x+r*directions[i].x,zz=z+r*directions[i].z;
          g.attributes.position.setXYZ(k,xx,0,zz);
          floor.setX(k,extension(xx,zz)?geo.bed(xx,zz):geo.seaLevel+5);
        }
      }
      g.attributes.position.needsUpdate=floor.needsUpdate=true;
    }
    seaFloor.visible=seaSector(x,z)&&y<geo.seaLevel+2&&Math.abs(y-geo.bed(x,z))<170;
    if(seaFloor.visible&&Math.hypot(x-fx,z-fz)>9){
      fx=x;fz=z;
      for(let j=0;j<=80;j++)for(let i=0;i<=80;i++){
        const xx=x+(i-40)*4,zz=z+(j-40)*4;
        bottom.attributes.position.setXYZ(i+81*j,xx,Math.min(geo.seaLevel-1,geo.bed(xx,zz))-.08,zz);
      }
      bottom.attributes.position.needsUpdate=true;bottom.computeVertexNormals();
    }
  };
}
