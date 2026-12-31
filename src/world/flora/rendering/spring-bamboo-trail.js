import {vegetationDamage} from '../application/vegetation-damage.js';
import * as T from 'three';
import { tiles } from '../../graphics/surfaces.js';

const {sin,cos,PI} = Math;
const v = (x,y,z)=>new T.Vector3(x,y,z);
const tau=2*PI;

function meshData(p,colors,index,uv) {
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  if (uv) g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// The path is cut from small warm red flagstones with a dark, soft earth
// shoulder. The map follows distance along the curve, not a planar projection.
function sandstone(route,air) {
  const width=4.2, cols=32, rows=Math.ceil(route.length/.265);
  const p=[], colors=[], ix=[], uv=[];
  for (let i=0;i<=rows;i++) {
    const s=route.length*i/rows;
    for (let j=0;j<=cols;j++) {
      const u=width*(2*j/cols-1);
      const rise=.026+.012*(1-T.MathUtils.smoothstep(Math.abs(u),.6,1.47));
      const k=p.length/3;
      p.push(...route.point(s,u,rise));
      colors.push(1,1,1);
      uv.push(u,s);
      if (i && j) ix.push(k-cols-2,k,k-1, k-cols-2,k-cols-1,k);
    }
  }
  const g=meshData(p,colors,ix,uv);
  const mat=new T.MeshStandardMaterial({
    map:tiles.stain, roughness:.86, transparent:true, depthWrite:false,
    normalMap:tiles['stain-n'], normalScale:new T.Vector2(.42,.42),
  });
  mat.customProgramCacheKey=()=>'bamboo-red-path';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      uWet:air.uWet, soilMap:{value:tiles.soil}, mossMap:{value:tiles.moss}, trailEnd:{value:route.length}
    });
    shader.fragmentShader=`
      uniform sampler2D soilMap,mossMap;
      uniform float trailEnd,uWet;
      float stoneHash(vec2 p){return fract(sin(dot(p,vec2(72.71,15.36)))*4387.126);}
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 st=vMapUv;
      vec3 stone=texture2D(map,st*.87).rgb;
      vec3 earth=texture2D(soilMap,st*.43).rgb;
      vec3 moss=texture2D(mossMap,st*.34).rgb;
      float endFade=smoothstep(.0,3.5,min(st.y,trailEnd-st.y));
      float width=abs(st.x)+.16*(stone.r-.3)+.06*sin(st.y*1.8);
      float rim=(1.-smoothstep(1.88,4.05,width+.18*(earth.r-.22)))*endFade;
      diffuseColor.a*=rim;
      float row=(st.y+.017*(stone.g-.5))/.486;
      float seam=(st.x+.022*stone.b)/.824+.45*mod(floor(row),2.);
      float edge=min(.486*(.5-abs(fract(row)-.5)),.824*(.5-abs(fract(seam)-.5)));
      float span=fwidth(st.y);
      float grouting=mix(smoothstep(.002,.012+.38*span,edge),.964,smoothstep(.025,.15,span));
      float hue=stoneHash(floor(vec2(seam,row)));
      vec3 tile=mix(vec3(.22,.106,.061),vec3(.38,.179,.097),hue);
      tile*=(.59+1.18*stone.g)*(.48+.52*grouting);
      tile*=.84+.16*smoothstep(.012,.045,edge);
      vec3 loam=mix(vec3(.105,.070,.033)*(.36+2.56*earth.g),moss*vec3(.73,.92,.69),
                smoothstep(1.24,2.58,width+.43*(earth.r-.2)));
      float grime=smoothstep(.75,1.21,width+.19*(earth.g-.32));
      tile=mix(tile,loam,.52*grime);
      diffuseColor.rgb*=mix(tile,loam,smoothstep(1.07,1.24,width))*(1.-.28*uWet);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor*=1.-.45*uWet;
    `);
  };
  const mesh=new T.Mesh(g,mat);
  mesh.receiveShadow=true;
  mesh.name='翡翠长廊 · 红砂石步道';
  return mesh;
}

function plants() {
  const p=[], colors=[], ix=[];
  function blade(a,b,w,tone) {
    const i=p.length/3;
    const m=a.clone().lerp(b,.43);
    const q=m.clone().add(w), r=m.clone().sub(w);
    m.y+=w.length()*.37;
    for (const pos of [a,q,m,r,b]) p.push(pos.x,pos.y,pos.z);
    for (const f of [.43,.74,1.04,.85,1.19]) colors.push(f*tone*.84,f*tone,f*tone*.85);
    ix.push(i,i+1,i+2,i,i+2,i+3, i+1,i+4,i+2,i+2,i+4,i+3);
  }
  function leaflet(a,b,dx,dz,tone) {
    const i=p.length/3;
    const apex=a.clone().lerp(b,.37);
    p.push(a.x,a.y,a.z,apex.x+dx,apex.y+.011,apex.z+dz,b.x,b.y,b.z,apex.x-dx,apex.y-.003,apex.z-dz);
    for (const f of [.48,.92,1.13,.73]) colors.push(f*tone*.83,f*tone,f*tone*.91);
    ix.push(i,i+1,i+2,i,i+2,i+3);
  }
  function finish() {
    const g=meshData(p,colors,ix);
    p.length=colors.length=ix.length=0;
    return g;
  }
  blade(v(0,0,-.09),v(.014,.006,.085),v(.014,0,-.002),1);
  const fallen=finish();
  // Two ranks of tapered pinnae on each curved fern frond.
  for (let j=0;j<7;j++) {
    const a=j*2.4, x=cos(a), z=sin(a);
    const l=.39+.18*cos(j*2.12);
    const pos=t=>v(x*l*t,.13*t+.33*t*(1.67-t)+.06*t*sin(j*3),z*l*t);
    for (let i=0;i<7;i++) {
      const t=i/7;
      const root=pos(t), next=pos(t+1/7);
      leaflet(root,next,.005*z,-.005*x,.78);
      if (i===0)continue;
      const r=.124*(1-.69*t);
      for (const sign of [1,-1]) {
        const tip=pos(t+.167);
        tip.x+=r*sign*z; tip.z-=r*sign*x; tip.y+=.036-.025*t;
        leaflet(root,tip,r*.233*x,r*.233*z,.74+.49*t);
      }
    }
  }
  const fern=finish();
  for (let j=0;j<17;j++) {
    const a=j*2.4,x=cos(a),z=sin(a);
    const l=.14+.18*(.5+.5*sin(j*.79));
    const y=.16+.34*(.5+.5*cos(j*1.67));
    blade(v(0,-.04,0),v(l*x,y,l*z),v(-z*.027,.016,x*.027),.77+.26*sin(a));
  }
  const grass=finish();

  // Overlapping ochre sheaths open to reveal the green spear of each shoot.
  const n=10;
  for (let row=0;row<=10;row++) {
    const t=row/10;
    for (let k=0;k<n;k++) {
      const a=tau*k/n, i=p.length/3, b=p.length/3-k+(k+1)%n;
      const r=(.104-.102*t**1.55)*(.99+.11*(row%2));
      p.push(r*cos(a)+.04*t*t,t*.69-.057+.023*sin(a+row*2.4),r*sin(a));
      const tip=t>.68, f=(row%2?.66:1.24)*(.68+.44*t);
      colors.push(f*(tip?.31:.24),f*(tip?.36:.113),f*(tip?.077:.042));
      if (row) ix.push(i-n,i,b,b,b-n,i-n);
    }
  }
  const shoot=finish();
  return {fallen,fern,grass,shoot};
}

function instances(group,g,count,name,air,breeze=false,register) {
  const mat=new T.MeshStandardMaterial({
    vertexColors:!!g.getAttribute('color'),side:T.DoubleSide,roughness:.77
  });
  mat.customProgramCacheKey=()=>breeze?'low-grove-wind':'low-grove';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,air);
    if(breeze) shader.vertexShader=`
      uniform float uWindClock,uWind;
      uniform vec2 uVelocity;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 d=uVelocity/max(.02,length(uVelocity));
      float pulse=sin(2.32*uWindClock+dot(instanceMatrix[3].xz,vec2(.84,.45))+position.x);
      transformed.xz+=transpose(mat2(instanceMatrix[0].xz,instanceMatrix[2].xz))*d
                        *min(uWind,6.)*.057*pulse*position.y*position.y;
    `);
    shader.fragmentShader='uniform float uWet;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor*=1.-.37*uWet;
      `);
  };
  const mesh=new T.InstancedMesh(g,mat,count);
  mesh.receiveShadow=true;
  mesh.name=name;
  mesh.raycast=()=>{};
  mesh.count=0;
  group.add(mesh);
  const m=new T.Matrix4(), c=new T.Color(), scale=new T.Vector3();
  return (x,y,z,angle,r,tint,light=1,sx=1,sy=1)=>{
    if(mesh.count>=count)return;
    m.makeRotationY(angle).scale(scale.set(r*sx,r*sy,r)).setPosition(x,y,z);
    register?.(x,y,z,r*sy,r*sx);
    mesh.setMatrixAt(mesh.count,m);
    mesh.setColorAt(mesh.count++,c.setHex(tint).multiplyScalar(light));
  };
}

export function bambooTrail(scene,terrain,route,stems,air) {
  let seed=83912;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const ground=terrain.ground;
  const group=new T.Group();
  group.name='四川竹海 · 林下';
  group.add(sandstone(route,air));
  const g=plants();
  const damage=vegetationDamage(scene),enabled=()=>group.visible;
  const register=kind=>(x,y,z,h,w)=>damage.addLow(kind,x,y,z,h*.62,w*.62,enabled);
  const fern=instances(group,g.fern,485,'蕨 · 羽叶',air,true,register('fern'));
  const grass=instances(group,g.grass,882,'箬草 · 林缘',air,true,register('grass'));
  const shoot=instances(group,g.shoot,70,'春笋 · 箨片',air,false,register('shoot'));
  const rock=instances(group,new T.DodecahedronGeometry(1,0),673,'青苔与风化碎石',air);
  const fallen=instances(group,g.fallen,4470,'枯竹叶 · 路肩',air);
  const colors=[0xb39b55,0xb48c4a,0x88703d,0xb9a15b,0x92713d,0x86863e];
  for (let i=0;i<4420;i++) {
    const s=rand()*route.length;
    const d=(rand()<.117 ? rand()*1.13 : 1.1+rand()**1.39*1.34)*(rand()>.5 ? 1 : -1);
    const [x,y,z]=route.point(s,d);
    fallen(x,y+(Math.abs(d)>1.42?.039:.051),z,tau*rand(),.61+rand()*.78,
           colors[Math.floor(rand()*colors.length)],.75+rand()*.71);
  }
  for (let i=0;i<548;i++) {
    const s=rand()*route.length, side=rand()>.5?1:-1;
    const [x,y,z]=route.point(s,side*(1.22+.44*rand()));
    const r=.035+.203*rand()**2;
    rock(x,y+.017,z,rand()*tau,r,rand()>.48?0x676843:0x776248,.63+.63*rand(),1.2,.34+.42*rand());
    if (i<57) {
      const [a,b,c]=route.point(s,side*(1.66+rand()*2.1));
      shoot(a,b,c,tau*rand(),.47+.89*rand(),0xffffff);
    }
  }
  for (const s of stems) {
    const path=route.nearest(s.x,s.z);
    if (!path || rand()>.74) continue;
    const r=rand();
    if (r<.16) rock(s.x+.37,s.y-.12,s.z,tau*rand(),.32+.38*rand(),0x666e50,.8,1.19,.69);
    const n=1+Math.floor(rand()*4);
    for(let i=0;i<n;i++) {
      const x=s.x+rand()*1.15-.57,z=s.z+rand()*1.15-.57;
      if ((x-path.x)**2+(z-path.z)**2<1.5**2) continue;
      const leafy=rand()>.64;
      const place=leafy?fern:grass;
      place(x,ground(x,z)+.018,z,tau*rand(),.57+rand()*1.26,
            leafy?0x76ac42:0x6e9a38,.47+rand()*.74);
    }
  }
  scene.add(group);
  return group;
}
