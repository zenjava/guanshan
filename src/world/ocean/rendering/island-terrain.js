import * as T from 'three';
import {tiles} from '../../graphics/surfaces.js';
import {globalPoint} from '../domain/geography.js';

const wetSand=new T.Color(0x8c8269),sand=new T.Color(0xe1d2a9);
const forest=new T.Color(0x55794a),meadow=new T.Color(0x849751),stone=new T.Color(0x817c70);
const smooth=T.MathUtils.smoothstep;

export function islandGroundMaterial(air,line){
  const material=new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...air,waterline:line,soil:{value:tiles.soil},rock:{value:tiles.rock},moss:{value:tiles.moss}},
    vertexShader:`
      varying vec3 landPoint,landNormal,landColor;
      void main(){
        landPoint=position;landNormal=normal;landColor=color;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec3 landPoint,landNormal,landColor;
      uniform sampler2D soil,rock,moss;
      uniform vec3 uLight,uHorizon,uSunColor;
      uniform float uSunPower,uNight,uHazeDensity,waterline;
      vec3 stoneField(vec3 p,vec3 n){
        vec3 w=pow(abs(n),vec3(4.));w/=max(.001,w.x+w.y+w.z);
        return w.x*texture2D(rock,p.zy).rgb+w.y*texture2D(rock,p.xz).rgb+w.z*texture2D(rock,p.xy).rgb;
      }
      void main(){
        vec3 n=normalize(landNormal),p=landPoint;
        float d=distance(p,cameraPosition);
        float h=p.y-waterline;
        float cliffs=smoothstep(.12,.46,1.-n.y)*smoothstep(2.,11.,h);
        float mossField=texture2D(moss,p.xz*.048).g;
        vec3 grit=texture2D(soil,p.xz*.75).rgb;
        vec3 stone=stoneField(p*vec3(.114,.22,.114),n);
        float wet=smoothstep(-.25,1.05,h);
        vec3 tint=landColor*(.72+.29*wet)
          *mix(vec3(.75+.81*mossField),vec3(.66)+1.05*stone,cliffs)
          *(.83+.48*grit);
        float lit=max(0.,dot(n,uLight))*uSunPower;
        vec3 radiant=tint*(vec3(.35,.41,.46)+uSunColor*.82*lit)*(1.-.88*uNight);
        float fade=1.-exp(-d*max(.00013,.71*uHazeDensity));
        gl_FragColor=vec4(mix(radiant,uHorizon,fade),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  return material;
}

export function buildIslandGround(parent,geo,island,profile,material){
  const radius=island.scale;
  const nx=radius>500?244:radius>200?166:102,nz=radius>500?232:radius>200?158:102;
  const positions=[],colors=[],indices=[],tint=new T.Color(),growth=new T.Color();
  for(let i=0;i<=nx;i++){
    const x=(2*i/nx-1)*radius*1.73;
    for(let j=0;j<=nz;j++){
      const u=2*j/nz-1;
      // Closer sampling across the creek prevents raised triangles from
      // occluding narrow flowing reaches and keeps ground hits aligned.
      const z=profile.center(x)+Math.sign(u)*radius*1.47*Math.abs(u)**1.70;
      const y=profile.ground(x,z);
      const p=globalPoint(island.e+x,island.s+z);
      if(y<0)tint.copy(wetSand).lerp(sand,smooth(y,-7,0));
      else{
        const slope=Math.hypot(profile.ground(x+1.1,z)-y,profile.ground(x,z+1.1)-y)/1.1;
        const texture=.5+.5*Math.sin(x*.031+Math.sin(z*.014)*2.05)*Math.cos(z*.039);
        growth.copy(meadow).lerp(forest,texture);
        tint.copy(sand).lerp(growth,smooth(y,1.4,11.5));
        tint.lerp(stone,((profile.dry?.54:.12)+.53*smooth(slope,.69,1.47))*smooth(y,2,13));
      }
      positions.push(p.x,geo.seaLevel+y,p.z);
      colors.push(tint.r,tint.g,tint.b);
      if(i&&j){
        const q=i*(nz+1)+j,k=q-nz-1;
        indices.push(k-1,k,q,k-1,q,q-1);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,material);
  mesh.name=island.name+' · 山脊与溪谷';
  parent.add(mesh);
}
