import * as T from 'three';
import {radial,shore,TAU,extension,outer,seaSector,islands,islandPoint,islandHeight} from '../domain/geography.js';
import {heights} from '../domain/waves.js';
import {villageRadius} from '../../terrain/domain/terrain-grid.js';
import {eastX,eastZ,northX,northZ} from '../../village/domain/site.js';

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
const vertex=`
uniform vec4 bands[8];uniform float waterline,hs;
attribute float floorY;
varying vec3 wp,normalW;
varying float depth;
void main(){
 wp=position;depth=max(0.,waterline-floorY);
 float gain=min(1.+.28*exp(-depth*.18),.39*depth/max(.01,hs*.55));
 vec2 slope=vec2(0.);wp.y=waterline;
 for(int i=0;i<8;i++){
   vec4 b=bands[i];float p=dot(wp.xz,b.xy)+b.z;
   wp.y+=gain*b.w*sin(p);slope+=gain*b.w*b.xy*cos(p);
 }
 normalW=normalize(vec3(-slope.x,1.,-slope.y));
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;
const fragment=`
varying vec3 wp,normalW;varying float depth;
uniform vec3 uLight,uHorizon,uSunColor;
uniform vec2 east,south;
uniform float uSunPower,uSeconds,uNight,hs,limit;
void main(){
 float r=length(wp.xz);
 if(depth<=.001||r<3800.||r>limit||dot(wp.xz,east)<0.||dot(wp.xz,south)<0.)discard;
 vec3 V=normalize(cameraPosition-wp);
 float dist=length(cameraPosition-wp);
 vec3 N=normalize(normalW+vec3(sin(wp.z*4.+uSeconds),0.,cos(wp.x*5.-uSeconds*1.7))*.028*min(1.,hs));
 if(!gl_FrontFacing&&V.y<0.) N=-N;
 float fresnel=.02+.98*pow(1.-clamp(abs(dot(V,N)),0.,1.),5.);
 vec3 light=mix(vec3(.05,.43,.36),vec3(.003,.067,.13),1.-exp(-depth*.063));
 vec3 trans=exp(-vec3(.29,.11,.065)*depth/max(.22,abs(V.y)));
 light+=trans*vec3(.57,.48,.27);
 light*=.23+.76*max(dot(N,uLight),0.)*uSunPower;
 vec3 sky=mix(vec3(.075,.32,.56),uHorizon,pow(1.-abs(V.y),3.));
 vec3 col=mix(light,sky,fresnel*.77);
 float sun=max(dot(reflect(-V,N),uLight),0.);
 col+=uSunPower*uSunColor*(pow(sun,150.)*2.3+.15*pow(sun,12.));
 float surge=sin(r*2.1+uSeconds*2.4+1.1*sin(wp.x*.6)+sin(wp.z*2.));
 float foam=(1.-smoothstep(.04,.48,depth))*(.64+.35*surge)+smoothstep(.18,.43,1.-abs(N.y));
 col=mix(col,vec3(.89,.99,1.),clamp(foam,0.,1.)*min(1.,hs*2.));
 col*=1.-.89*uNight;
 gl_FragColor=vec4(mix(col,uHorizon,smoothstep(350.,4100.,dist)),.7+.3*smoothstep(0.,2.,depth));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
// Camera-centred concentric mesh. Fine sampling at feet, coarse at horizon.
export function oceanSurface(root,geo,waves,air){
  geo.line={value:geo.seaLevel};geo.sky=air;
  shoreMesh(root,geo,1024,44,(u,v)=>{
    const a=v*TAU/4,r=villageRadius+u*(shore+80-villageRadius);
    return {...radial(r,a),y:geo.coast(r,a)};
  });
  for(const o of islands)shoreMesh(root,geo,o.scale>300?256:144,o.scale>300?88:48,(v,w)=>{
    const a=(w-.5)*TAU,u=v*1.12;
    return {...islandPoint(o,a,u),y:geo.seaLevel+islandHeight(o,u,a)};
  });
  const n=168,m=126,g=grid(n,m),floor=new T.BufferAttribute(new Float32Array(g.attributes.position.count),1);
  g.setAttribute('floorY',floor);
  const bands=waves.state.bands.map(b=>new T.Vector4(b.x,b.z,b.phase,b.amp));
  const uniforms={...air,waterline:geo.line,bands:{value:bands},hs:{value:0},limit:{value:outer},
    east:{value:new T.Vector2(eastX,eastZ)},south:{value:new T.Vector2(-northX,-northZ)}};
  const ocean=new T.Mesh(g,new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,transparent:true,side:T.DoubleSide,forceSinglePass:true}));
  ocean.frustumCulled=false;ocean.renderOrder=2;root.add(ocean);
  const bottom=grid(80,80),seaFloor=new T.Mesh(bottom,new T.MeshStandardMaterial({color:0x62786d,side:T.DoubleSide,roughness:1}));
  seaFloor.frustumCulled=false;root.add(seaFloor);
  let lastX=Infinity,lastZ=Infinity,fx=Infinity,fz=Infinity;
  const directions=Array.from({length:n+1},(_,i)=>radial(1,TAU*i/n));
  return function update(camera){
    const {x,y,z}=camera.position;
    geo.line.value=waves.state.mean;
    uniforms.hs.value=heights[waves.state.grade];
    bands.forEach((v,i)=>{v.z=waves.state.bands[i].phase;v.w=waves.state.bands[i].amp});
    ocean.visible=y>geo.seaLevel-35;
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
