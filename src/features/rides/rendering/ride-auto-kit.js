import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const { PI, cos, sin } = Math;
const point = p => new T.Vector3(...p);
const up = new T.Vector3(0,1,0);

// Each rigid part is one indexed mesh. Paint, polished wheel faces, glass,
// rubber and lamps retain independent BRDFs within the same draw call.
export const GLAZING=1,CLEAR_COAT=2,FIELD_COAT=3;
export function finish(color, rough=.56, metal=.12, light=0, treatment=0) {
  return {rgb:new T.Color(color), rough, metal, light, treatment};
}
export const tyre=finish(0x2b2b29,.88,.025), tread=finish(0x373632,.82,.02);
export const black=finish(0x13191b,.72,.08), rubber=finish(0x272c30,.69,.04);
export const graphite=finish(0x41474a,.38,.54),steel=finish(0x80878b,.34,.67);
export const bright=finish(0xc8cecd,.23,.75), bronze=finish(0xc69241,.3,.68);
export const glass=finish(0x102332,.079,.43,0,GLAZING), lacquer=finish(0x121a20,.225,.38,0,CLEAR_COAT);
export const redLamp=finish(0xff2821,.23,.07,.5), amber=finish(0xff961c,.3,.17,.72);
export const light=finish(0xe3f8ff,.19,.2,2.35);

// Seamless multi-scale data for hammered paint and dust. The red channel
// stores the broad field pattern. Green and blue hold flecks and streaks.
function coatMap(){
  const n=256, grain=new Uint8Array(n*n*4);
  let seed=95413;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)/16777216;
  const field=new Float32Array(n*n);
  for(const [size,weight] of [[6,.49],[12,.255],[24,.138],[48,.072],[96,.045]]){
    const grid=Float32Array.from({length:size*size},random);
    for(let y=0;y<n;y++){
      const fy=y*size/n,iy=Math.floor(fy),a=iy*size,b=((iy+1)%size)*size;
      const t=fy-iy,v=t*t*(3-2*t);
      for(let x=0;x<n;x++){
        const fx=x*size/n,l=Math.floor(fx),r=(l+1)%size,f=fx-l,u=f*f*(3-2*f);
        field[y*n+x]+=weight*((1-v)*(grid[a+l]*(1-u)+grid[a+r]*u)+v*(grid[b+l]*(1-u)+grid[b+r]*u));
      }
    }
  }
  for(let i=0;i<n*n;i++){
    grain[4*i]=255*field[i];
    grain[4*i+1]=255*random();
    grain[4*i+2]=255*(.29*random()+.71*field[(i*7)%(n*n)]);
    grain[4*i+3]=255;
  }
  const map=new T.DataTexture(grain,n,n,T.RGBAFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}
let shared;
function coating() {
  if(shared)return shared;
  const map=coatMap();
  shared=new T.MeshStandardMaterial({vertexColors:true,map,roughness:.54,metalness:.25,side:T.DoubleSide});
  shared.name='越野载具 · 金属与车漆';
  shared.customProgramCacheKey=()=>'ride-auto-finish-2';
  shared.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 aAutoFinish; varying vec4 vAutoFinish;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vAutoFinish = aAutoFinish;');
    shader.fragmentShader='varying vec4 vAutoFinish;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 autoGrain=texture2D(map,vMapUv).rgb;
        diffuseColor.rgb*=.925+.065*autoGrain.g+.063*autoGrain.r;
        if(vAutoFinish.w>2.5){
          vec3 pattern=texture2D(map,vMapUv*.071).rgb;
          float tone=pattern.r+.044*(pattern.b-.5);
          vec3 fieldColor=mix(vec3(.52,.585,.571),vec3(1.03,1.049,.99),smoothstep(.375,.405,tone));
          fieldColor=mix(fieldColor,vec3(1.309,1.13,1.026),smoothstep(.576,.608,tone));
          fieldColor=mix(fieldColor,vec3(.637,.573,.549),smoothstep(.679,.712,tone));
          diffuseColor.rgb*=fieldColor*(.72+.28*autoGrain.r+.24*pattern.g);
          diffuseColor.rgb+=vec3(.056,.042,.028)*smoothstep(.61,.73,pattern.b);
        }`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor = vAutoFinish.x*(.946+.108*autoGrain.r);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor = vAutoFinish.y;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += vAutoFinish.z * diffuseColor.rgb;')
      .replace('#include <opaque_fragment>',`
        #ifdef USE_ENVMAP
          if(vAutoFinish.w>.5&&vAutoFinish.w<2.5){
            // A neutral dielectric layer over the tinted windows and enamel.
            // Sample the existing weather-scaled panorama at the mirror angle.
            vec3 eyeRay=normalize(vViewPosition);
            vec3 skyRay=inverseTransformDirection(reflect(-eyeRay,normal),viewMatrix);
            float grazing=1.-clamp(dot(eyeRay,normal),0.,1.);
            float glassWeight=1.-step(1.5,vAutoFinish.w);
            float cover=mix(.092,.31,glassWeight)+grazing*grazing*grazing*.51;
            vec3 clearLayer=getIBLRadiance(eyeRay,normal,.074);
            vec3 tint=mix(vec3(.07,.079,.059),vec3(.49,.677,.895),smoothstep(-.032,.47,skyRay.y));
            clearLayer=clearLayer*1.58+tint*.47*envMapIntensity;
            outgoingLight=mix(outgoingLight,clearLayer,cover);
          }
        #endif
        #include <opaque_fragment>`);
  };
  return shared;
}

export function pivot(parent,name,pos=[0,0,0]){
  const group=new T.Group();
  group.position.set(...pos);
  group.name=name;
  parent?.add(group);
  return group;
}

// Update only the lamp ranges, and only when the brake state changes. The
// fixed body and the red lenses still render together in one call.
export function brakeLights(mesh) {
  const finish=mesh.geometry.getAttribute('aAutoFinish'), ranges=[];
  for(let i=0;i<finish.count;i++){
    if(finish.getZ(i)!==redLamp.light)continue;
    const first=i;
    while(i+1<finish.count&&finish.getZ(i+1)===redLamp.light)i++;
    ranges.push([first,i+1]);
  }
  let active=false;
  return function update({accel=0,speed=0}){
    const stopping=Math.abs(speed)>.16&&Math.sign(speed)*accel<(active?-.55:-1.35);
    if(stopping===active)return;
    active=stopping;
    for(const [first,end] of ranges){
      for(let i=first;i<end;i++)finish.setZ(i,active?2.7:redLamp.light);
      finish.addUpdateRange(first*finish.itemSize,(end-first)*finish.itemSize);
    }
    finish.needsUpdate=true;
  };
}

// Axle local X is the axis of rotation. Positive rolling displacement is +Z.
export function coachwork() {
  const positions=[],normals=[],colors=[],surfaces=[],uv=[],indices=[];
  function append(g,m) {
    const p=g.getAttribute('position'),normal=g.getAttribute('normal'),base=positions.length/3;
    const {r,g:green,b}=m.rgb;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      positions.push(x,y,z);
      normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      uv.push(2.75*z+1.74*x,3.9*y-1.84*x+.64*z);
      colors.push(r,green,b);
      surfaces.push(m.rough,m.metal,m.light,m.treatment);
    }
    if(g.index){
      const list=g.index.array;
      for(let i=0;i<list.length;i++)indices.push(base+list[i]);
    }else for(let i=0;i<p.count;i++)indices.push(base+i);
    g.dispose();
  }
  function shape(g,m,center,rotation){
    if(rotation)g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...rotation)));
    if(center)g.translate(...center);
    append(g,m);
  }
  function box(center,size,m,bevel=0,rotation){
    shape(bevel>0?new RoundedBoxGeometry(...size,1,bevel):new T.BoxGeometry(...size),m,center,rotation);
  }
  function oval(center,size,m,rotation,segments=14){
    shape(new T.SphereGeometry(1,segments,Math.max(6,segments>>1)).scale(...size),m,center,rotation);
  }
  function rod(a,b,r,m,end=r,n=10){
    const v=point(a),w=point(b),dir=w.clone().sub(v);
    const g=new T.CylinderGeometry(end,r,dir.length(),n,1);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
    g.translate(...v.lerp(w,.5).toArray());
    append(g,m);
  }
  function pipe(path,r,m,n=6,steps=path.length*3,loop=false){
    const curve=new T.CatmullRomCurve3(path.map(point),loop);
    append(new T.TubeGeometry(curve,steps,r,n,loop),m);
  }
  function panel(path,width,m,x=0,bevel=0){
    const outline=new T.Shape(path.map(([z,y])=>new T.Vector2(-z,y)));
    const g=new T.ExtrudeGeometry(outline,{depth:width,bevelEnabled:bevel>0,
      bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:4});
    append(g.translate(0,0,-width/2).rotateY(PI/2).translate(x,0,0),m);
  }
  // An indexed parametric patch with shared normals across interior edges.
  function skin(nu,nv,fn,m,flip=false){
    const verts=[],ix=[];
    for(let v=0;v<=nv;v++)for(let u=0;u<=nu;u++){
      verts.push(...fn(u/nu,v/nv,u,v));
      if(u===0||v===0)continue;
      const a=v*(nu+1)+u,b=a-1,c=b-nu-1,d=c+1;
      if(flip)ix.push(c,b,d,d,b,a);
      else ix.push(c,d,b,d,a,b);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    g.setIndex(ix);
    g.computeVertexNormals();
    append(g,m);
  }
  // A sequence of sections along Z. Rounded shoulders and a flatter top
  // than a true ellipse make these suitable for tanks, saddles and fairings.
  function loft(rows,m,power=.66,count=24) {
    const curves=[1,2,3].map(j=>new T.CatmullRomCurve3(rows.map(r=>point([r[0],r[j],0])),false,'catmullrom',.43));
    const ring=[];
    const pow=v=>Math.sign(v)*Math.pow(Math.abs(v)<1e-10?0:Math.abs(v),power);
    const cuts=3*(rows.length-1);
    for(let j=0;j<=cuts;j++)ring.push(curves.map(c=>c.getPoint(j/cuts)));
    skin(count,cuts,(u,v,i,j)=>{
      const [center,width,height]=ring[j],a=2*PI*u;
      return [width.y*pow(cos(a)),center.y+height.y*pow(sin(a)),center.x];
    },m);
    for(const j of [0,cuts]){
      const [center,width,height]=ring[j],outline=[];
      for(let i=0;i<count;i++){
        const a=2*PI*i/count;
        outline.push(new T.Vector2(width.y*pow(cos(a)),height.y*pow(sin(a))));
      }
      const cap=new T.ShapeGeometry(new T.Shape(outline));
      if(j===0)cap.rotateY(PI);
      append(cap.translate(0,center.y,center.x),m);
    }
  }
  function ring(x,r,w,m,n=36,y=0,z=0){
    shape(new T.TorusGeometry(r,w,6,n).rotateY(PI/2),m,[x,y,z]);
  }
  function hub(x,width,r,m,n=26,y=0,z=0) {
    rod([x-width/2,y,z],[x+width/2,y,z],r,m,r,n);
  }
  function axle(profile,m,n=40){
    const path=profile.map(([x,r])=>new T.Vector2(r,x));
    append(new T.LatheGeometry(path,n).rotateZ(-PI/2),m);
  }
  function spring(a,b,r,wire,m,turns=8){
    const dir=point(b).sub(point(a)),start=point(a);
    const q=new T.Quaternion().setFromUnitVectors(up,dir.clone().normalize());
    const path=[],count=turns*10;
    for(let i=0;i<=count;i++){
      const p=2*PI*turns*i/count;
      const d=point([r*cos(p),dir.length()*i/count,r*sin(p)]).applyQuaternion(q).add(start);
      path.push(d.toArray());
    }
    pipe(path,wire,m,5,count);
  }
  function make(parent,name,count=1){
    const g=new T.BufferGeometry();
    const set=(key,items,n)=>g.setAttribute(key,new T.Float32BufferAttribute(items,n));
    set('position',positions,3);
    set('normal',normals,3);
    set('color',colors,3);
    set('aAutoFinish',surfaces,4);
    set('uv',uv,2);
    g.setIndex(indices);
    const mesh=count>1?new T.InstancedMesh(g,coating(),count):new T.Mesh(g,coating());
    mesh.name=name;
    mesh.receiveShadow=mesh.castShadow=true;
    parent?.add(mesh);
    return mesh;
  }
  return {append,shape,box,oval,rod,pipe,panel,skin,loft,ring,hub,axle,spring,make};
}

// Keep the shoulder below the crown to give the rubber a rounded contact
// profile. Individual chevron blocks meet at alternating angles on the tread.
export function allTerrainWheel(b,r,w,rim,moto=false){
  const h=w*.5,block=moto?.013:.014;
  b.axle([[-h*.62,rim*.98],[-h*.91,rim+.014],[-h,(rim+r)*.51],
    [-h*.94,r-block-.029],[-h*.80,r-block-.006],[-h*.53,r-block],
    [0,r-block+.002],[h*.53,r-block],[h*.8,r-block-.006],
    [h*.94,r-block-.029],[h,(rim+r)*.51],[h*.91,rim+.014],[h*.62,rim*.98]],tyre,44);
  for(const s of [-1,1]){
    b.ring(s*h*.978,(r+rim)*.5,.0026,rubber);
    b.ring(s*h*.941,rim+.016,.0036,tread);
    b.ring(s*h*.74,rim,.008,graphite);
  }
  const rows=moto?34:40;
  for(let j=0;j<rows;j++)for(const s of [-1,1]){
    const t=2*PI*(j+(s<0?.38:0))/rows;
    const x=s*h*.38,y=r-block*.51;
    b.box([x,y*cos(t),y*sin(t)],[h*.68,block+.004,.033],tread,0,[t,s*.28,0]);
    const u=t+PI/rows,dy=y-.012;
    b.box([s*h*.83,dy*cos(u),dy*sin(u)],[h*.40,block+.005,.033],tread,0,[u,-s*.21,-s*.38]);
  }
}
