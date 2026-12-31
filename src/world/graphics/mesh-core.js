import * as T from 'three';
export const scene = new T.Scene(),
  V = (...a) => new T.Vector3(...a),
  pi = Math.PI,
  tau = 2 * pi,
  sides = [-1, 1];
// The village uses a fixed world origin. Keep Three's normal descendant
// traversal, but avoid forcing every static batch dirty on every draw.
scene.updateMatrix();
scene.matrixAutoUpdate=false;
let seed = 6491;
export const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
  pick = (a) => a[Math.floor(rnd() * a.length)],
  range = (a, b) => a + (b - a) * rnd();
// Numeric paint swatches are immutable. Reuse their linear conversion while
// keeping tint() results independent for all callers which modify a colour.
const palette=new Map(),scratch=new T.Color();
function paintColor(c){
 if(c?.isColor)return c;
 if(typeof c!=='number')return scratch.set(c);
 let v=palette.get(c);
 if(v===undefined){
   v=new T.Color(c);
   if(palette.size<4096)palette.set(c,v);
 }
 return v;
}
export const tint = (c,n)=>paintColor(c).clone().multiplyScalar(n);
export function paint(w, h, draw, grain = 0) {
  if(typeof document==='undefined')return null;
  const startSeed=seed;
  const can = document.createElement('canvas');
  can.width = w;
  can.height = h;
  const ctx = can.getContext('2d', { willReadFrequently: !!grain });
  draw(ctx, w, h);
  if (grain) {
    const im = ctx.getImageData(0, 0, w, h),
      a = im.data;
    // Keep the three original LCG draws per pixel without repeated
    // conversions to [0,1). Their sum fits exactly in a double.
    let s=seed;
    for (let i = 0; i < a.length; i += 4) {
      const r1=(Math.imul(1664525,s)+1013904223)>>>0;
      const r2=(Math.imul(1664525,r1)+1013904223)>>>0;
      s=(Math.imul(1664525,r2)+1013904223)>>>0;
      const d = grain * ((r1+r2+s)/4294967296 - 1.5);
      a[i]+=d;a[i+1]+=d;a[i+2]+=d;
    }
    ctx.putImageData(im, 0, 0);
  }
  const map = new T.CanvasTexture(can);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 8;
  seed=startSeed;
  return map;
}
export const mats = {};
let ox = 0,
  oy = 0,
  oz = 0,
  cs = 1,
  sn = 0;
export function origin(x = 0, y = 0, z = 0, rot = 0) {
  ox = x;
  oy = y;
  oz = z;
  cs = Math.cos(rot);
  sn = Math.sin(rot);
  roofName='';
}
export const worldPoint=(x,y,z)=>[ox+cs*x+sn*z,oy+y,oz+cs*z-sn*x];
const batches=new Map();
function buffer(mat){
  let g=batches.get(mat);
  if(!g){
    g={count:0,p:new Float32Array(384),c:new Float32Array(384),uv:new Float32Array(256),i:new Uint32Array(192),end:0};
    batches.set(mat,g);
  }
  return g;
}
// Grids with a fixed topology do not need to double their buffers as
// they grow. Preserve any existing batch (used by the offline exporters).
export function reserveQuads(mat,n){
  if(batches.has(mat))return;
  batches.set(mat,{count:0,p:new Float32Array(n*12),c:new Float32Array(n*12),
    uv:new Float32Array(n*8),i:new Uint32Array(n*6),end:0});
}
function grow(a){
  const b=new Float32Array(a.length*2);
  b.set(a);return b;
}
// Indices are appended in face order, including CAD and moving roof spans.
// Grow a packed backing store instead of first building an unbounded JS
// array and asking Three to scan and copy every element a second time.
let building;
export function buildStructure(id,build){
  const previous=building;
  building=id;
  try{return build()}
  finally{building=previous}
}
function reserve(g,n){
  const at=g.end;
  g.end+=n;
  if(building){
    const spans=g.structures??=[];
    const last=spans.at(-1);
    if(last?.[0]===building&&last[2]===at)last[2]=g.end;
    else spans.push([building,at,g.end]);
  }
  if(g.end>g.i.length){
    const next=new Uint32Array(Math.max(g.end,g.i.length*2));
    next.set(g.i);g.i=next;
  }
  return at;
}
function quadIndex(g,k){
  const at=reserve(g,6),i=g.i;
  i[at]=k;i[at+1]=k+1;i[at+2]=k+2;
  i[at+3]=k;i[at+4]=k+2;i[at+5]=k+3;
}
// Keep a moving part in its original draw batch. The caller only owns the
// vertices appended by its builder, never the shared geometry or material.
export function trackVertices(build,material=''){
  const g=buffer(material),start=g.count;
  build();
  const section={start,count:g.count-start};
  (g.sections??=[]).push(section);
  return section;
}
function push(g,point,c,u,v){
  const k=g.count++,i=k*3,j=k*2;
  if(i===g.p.length){g.p=grow(g.p);g.c=grow(g.c);g.uv=grow(g.uv)}
  const x=point[0],y=point[1],z=point[2],rgb=paintColor(c);
  g.p[i]=ox+cs*x+sn*z;g.p[i+1]=oy+y;g.p[i+2]=oz+cs*z-sn*x;
  g.c[i]=rgb.r;g.c[i+1]=rgb.g;g.c[i+2]=rgb.b;
  g.uv[j]=u;g.uv[j+1]=v;
}
// Keep the exact view length. Return excess backing storage to the GC for
// batches that barely crossed a growth boundary.
function attribute(data,count,stride){
  const n=count*stride;
  const used=n*1.125<data.length?data.slice(0,n):data.subarray(0,n);
  return new T.BufferAttribute(used,stride);
}
// These batches have contiguous Float32 positions and an index, with no
// morphs, attributes offsets or normalisation step in the position accessor.
// Match BufferGeometry's area weighting and Float32 accumulation order.
function normals(g){
 const p=g.attributes.position.array,ix=g.index.array,n=new Float32Array(p.length);
 for(let i=0;i<ix.length;i+=3){
   const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;
   const x=p[c]-p[b],y=p[c+1]-p[b+1],z=p[c+2]-p[b+2];
   const X=p[a]-p[b],Y=p[a+1]-p[b+1],Z=p[a+2]-p[b+2];
   const u=y*Z-z*Y,v=z*X-x*Z,w=x*Y-y*X;
   n[a]+=u;n[a+1]+=v;n[a+2]+=w;
   n[b]+=u;n[b+1]+=v;n[b+2]+=w;
   n[c]+=u;n[c+1]+=v;n[c+2]+=w;
 }
 // Gather exact world-space bounds during the existing contiguous pass.
 // Ground probes can skip complete distant roof and wall batches.
 let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
 for(let i=0;i<n.length;i+=3){
   const x=n[i],y=n[i+1],z=n[i+2],s=1/(Math.sqrt(x*x+y*y+z*z)||1);
   n[i]=x*s;n[i+1]=y*s;n[i+2]=z*s;
   x0=Math.min(x0,p[i]);y0=Math.min(y0,p[i+1]);z0=Math.min(z0,p[i+2]);
   x1=Math.max(x1,p[i]);y1=Math.max(y1,p[i+1]);z1=Math.max(z1,p[i+2]);
 }
 g.setAttribute('normal',new T.BufferAttribute(n,3));
 g.boundingBox=new T.Box3(V(x0,y0,z0),V(x1,y1,z1));
 const sphere=g.boundingSphere=new T.Sphere();
 const c=g.boundingBox.getCenter(sphere.center);
 let r2=0;
 for(let i=0;i<p.length;i+=3){
   const dx=c.x-p[i],dy=c.y-p[i+1],dz=c.z-p[i+2];
   r2=Math.max(r2,dx*dx+dy*dy+dz*dz);
 }
 sphere.radius=Math.sqrt(r2);
}
// Mark only load-bearing roof triangles while creating the render batches.
let deckName='',roofName='';
export function markDeck(id=''){deckName=id;}
function recordDeck(g,mat,n){
 if(!deckName&&mat!=='slateTile'&&mat!=='fanTile'&&mat!=='valley-flat')return;
 const id=deckName||(roofName||=('roof '+ox.toFixed(2)+' '+oz.toFixed(2)));
 const end=g.end,start=end-n;
 const spans=g.roofs||(g.roofs=[]),last=spans[spans.length-1];
 if(last&&last[0]===id&&last[2]===start)last[2]=end;
 else spans.push([id,start,end]);
}
export function quad(a, b, c, d, col, mat = '', w = 1, h = 1, u = 0, v = 0, top = col) {
  const g = buffer(mat),
    k = g.count;
  push(g, a, col, u, v);
  push(g, b, col, u + w, v);
  push(g, c, top, u + w, v + h);
  push(g, d, top, u, v + h);
  quadIndex(g,k);
  recordDeck(g,mat,6);
}
export function tri(a, b, c, col, mat = '', top = col) {
  const g = buffer(mat),
    k = g.count;
  push(g, a, col, 0, 0);
  push(g, b, col, 1, 0);
  push(g, c, top, 0.5, 1);
  const at=reserve(g,3);
  g.i[at]=k;g.i[at+1]=k+1;g.i[at+2]=k+2;
}
const units = {
  brick: [3.04, 2.89], smoked:[3.04,2.89], timber:[3.9,3.9],rockblock:[1.26,1.9],road:[2.42,2.42],slab:[1.1,.62],step:[1.52,1.83],arch:[1.7,1.7],plaster:[2.73,2.96],stone:[3.15,2.66],moss:[1.4,1.1],
  rock: [3.3, 2.6],
  pave: [5.4, 5.4],
  grain: [1.4, 1.4],
  frieze: [2.4, 0.3],
  clay: [3, 3],
};
// The procedural builders submit a face immediately. These corner buffers
// never escape the synchronous writer, so a long roof or colonnade can
// reuse them for every tile without creating pools of short-lived objects.
const corners=n=>Array.from({length:n},()=>[0,0,0]);
const blocks=corners(8);
function corner(p,x,y,z){p[0]=x;p[1]=y;p[2]=z;return p}
export function box(x, y, z, w, h, d, col, mat = '') {
  const l = x - w / 2,
    r = x + w / 2,
    t = y + h / 2,
    b = y - h / 2,
    f = z + d / 2,
    k = z - d / 2,
    size = units[mat], U = size?size[0]:w, H = size?size[1]:h,
    u = w / U,
    v = h / H,
    j = d / U;
  const A = corner(blocks[0],l,b,f),
    B = corner(blocks[1],r,b,f),
    C = corner(blocks[2],r,t,f),
    D = corner(blocks[3],l,t,f),
    E = corner(blocks[4],l,b,k),
    F = corner(blocks[5],r,b,k),
    G = corner(blocks[6],r,t,k),
    I = corner(blocks[7],l,t,k);
  col=paintColor(col);
  const shift = mat==='brick'||mat==='smoked'||mat==='slab'||mat==='pillar'||!mat?0:y*3.75+x*4.02+z*5.72;
  const row = mat==='brick'?b/H:shift;
  quad(A, B, C, D, col, mat, u, v,shift,row);
  quad(F, E, I, G, col, mat, u, v,shift,row);
  quad(E, A, D, I, col, mat, j, v,shift,row);
  quad(B, F, G, C, col, mat, j, v,shift,row);
  quad(D, C, G, I, col, mat, u, d/H,shift,shift);
  quad(E, F, B, A, col, mat, u, d/H,shift,shift);
}
const dir=V(),uAxis=V(),vAxis=V(),radial=V(),joint=corners(4),circles=new Map();
function circle(n){
  let table=circles.get(n);
  if(!table){
    table=new Float64Array(2*(n+1));
    for(let i=0;i<=n;i++){
      const t=(i*tau)/n;
      table[2*i]=Math.cos(t);table[2*i+1]=Math.sin(t);
    }
    if(circles.size<64)circles.set(n,table);
  }
  return table;
}
export function rod(a, b, r, col, R = r, n = 8, cap = true) {
  dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
  const vertical=Math.abs(dir.x)<.8;
  uAxis.set(vertical?1:0,vertical?0:1,0).cross(dir).normalize();
  vAxis.crossVectors(dir,uAxis);
  const table=circle(n);
  col=paintColor(col);
  let p, q;
  for (let i = 0; i <= n; i++) {
    const w=radial.copy(uAxis).multiplyScalar(table[i*2]).addScaledVector(vAxis,table[i*2+1]);
    const m=corner(joint[i&1],a[0]+w.x*r,a[1]+w.y*r,a[2]+w.z*r);
    const l=corner(joint[2+(i&1)],b[0]+w.x*R,b[1]+w.y*R,b[2]+w.z*R);
    if (i) {
      quad(p, m, l, q, col);
      if (cap) {
        tri(a, m, p, col);
        tri(b, q, l, col);
      }
    }
    p = m;
    q = l;
  }
}
export function ring(x, y, z, r, width, col, n = 40) {
  for (let i = 0; i < n; i++) {
    const p = (k, v) => [x + v * Math.cos((k * tau) / n), y + v * Math.sin((k * tau) / n), z];
    quad(p(i, r), p(i + 1, r), p(i + 1, r - width), p(i, r - width), col);
  }
}
export function disk(x, y, z, r, col, n = 24) {
  ring(x, y, z, r, r, col, n);
}
export function drainGeometry(receive) {
  origin();
  for (const [mat, g] of batches) {
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', attribute(g.p,g.count,3));
    geom.setAttribute('color', attribute(g.c,g.count,3));
    geom.setAttribute('uv', attribute(g.uv,g.count,2));
    geom.setIndex(g.count<=65535
      ?new T.BufferAttribute(new Uint16Array(g.i.subarray(0,g.end)),1)
      :attribute(g.i,g.end,1));
    normals(geom);
    if(g.sections)for(const section of g.sections){
      section.position=geom.attributes.position;
      section.normal=geom.attributes.normal;
    }
    receive(mat,geom,g.roofs,g.structures);
  }
  batches.clear();
}
// Continue the running bond across the curved spandrel instead of stretching a texture per face.
export function brickFace(points, shade = 0xffffff) {
  const g = buffer('brick'),
    i = g.count;
  for (const p of points) push(g, p, shade, p[0] / 3.04, p[1] / 2.89);
  quadIndex(g,i);
}

// A bevel always has the same 24 positions and winding. Describe them once,
// retaining separate UV and normal seams for each of the 26 faces.
const bevelPoints=corners(24);
const bevelFaces=(()=>{
 const faces=[];
 const p=(a,k)=>bevelPoints[k*8+(a[0]>0?4:0)+(a[1]>0?2:0)+(a[2]>0?1:0)];
 const face=(a,b,c,d,k)=>faces.push({pts:[a,b,c,d],u:k===0?2:0,v:k===1?2:1});
 for(let k=0;k<3;k++){
  const i=(k+1)%3,j=(k+2)%3;
  const a=(s,t,u)=>{const b=[];b[k]=s;b[i]=t;b[j]=u;return b};
  for(let s of sides){
   face(p(a(s,-1,-s),k),p(a(s,1,-s),k),p(a(s,1,s),k),p(a(s,-1,s),k),k);
   for(let t of sides){
    const A=a(s,t,-s*t),B=a(s,t,s*t);
    face(p(A,k),p(A,i),p(B,i),p(B,k),k);
    if(k===0)for(let u of sides){
     const f=a(s,t,u),m=s*t*u>0;
     faces.push({pts:[p(f,0),p(f,m?1:2),p(f,m?2:1)]});
    }
   }
  }
 }
 return faces;
})();
// Texture coordinates use the actual block dimensions, including the bevels.
export function cut(x,y,z,w,h,d,col,mat='grain',r=.011){
 r=Math.min(r,Math.min(w,h,d)*.3);
 if(r<.001)return box(x,y,z,w,h,d,col,mat);
 const size=[w,h,d],center=[x,y,z];
 const [U,H]=units[mat]||size,offset=x*1.716+y*8.38+z*13.421;
 const g=buffer(mat),pillar=mat==='pillar';
 col=paintColor(col);
 for(let k=0;k<3;k++){
   const X=w*.5-r+(k===0?r:0),Y=h*.5-r+(k===1?r:0),Z=d*.5-r+(k===2?r:0);
   for(let i=0;i<8;i++)corner(bevelPoints[k*8+i],x+((i&4)?X:-X),y+((i&2)?Y:-Y),z+((i&1)?Z:-Z));
 }
 for(const {pts,u,v} of bevelFaces){
   if(pts.length===3){tri(pts[0],pts[1],pts[2],col,mat);continue}
   const t=g.count;
   for(const pt of pts)push(g,pt,col,
     pillar?(pt[u]-center[u])/size[u]+.5:(pt[u]+offset)/U,
     pillar?(pt[v]-center[v])/size[v]+.5:(pt[v]-offset)/H);
   quadIndex(g,t);
   recordDeck(g,mat,6);
 }
}

// UVs specified per vertex. Useful for mitred, pitched and non-planar pieces.
export function patch(points,coords,col,mat){
 const g=buffer(mat),t=g.count;
 const color=paintColor(col);
 for(let k=0;k<points.length;k++)push(g,points[k],color,coords[k][0],coords[k][1]);
 quadIndex(g,t);
 recordDeck(g,mat,6);
}

// Imported CAD vertices are already split along the hard edges in the GLB.
// Use the same world-space buffer and material batches as the local joinery.
// This path runs at build time. Do not tessellate parts inside the viewer.
export function appendCad(meshes){
 let state=15738112;
 const unit=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 for(const {id,material:mat,tint:col,p,i,normal,instances} of meshes){
   const g=buffer(mat);
   const clay=mat==='fanClay',stone=mat==='grain'||mat==='step';
   for(const [x,y,z,angle] of instances){
     origin(x,y,z,angle);
     const k=g.count,c=tint(col,clay?.79+.32*unit():stone?.89+.15*unit():1);
     const offset=clay||stone?unit()*7:0;
     const course=id.startsWith('annex')?.16:0;
     const localX=x*cs-z*sn,localZ=z*cs+x*sn;
     for(let j=0;j<p.length;j+=3){
       const a=Math.abs(normal[j]),b=Math.abs(normal[j+1]),d=Math.abs(normal[j+2]);
       const top=b>Math.max(a,d);
       let u=a>d&&!top?p[j+2]+localZ:p[j]+localX,v=top?p[j+2]+localZ:p[j+1]+y;
       if(mat==='fanPillar'){u=a>d?p[j+2]:p[j];u=u/.507+.5;v=p[j+1]/1.757+.5}
       else if(mat==='fanBond'||mat==='smoked'){u=u/3.04+course;v=v/2.89}
       else {u=u/1.49+offset;v=v/1.54-offset}
       push(g,[p[j],p[j+1],p[j+2]],c,u,v);
     }
     const at=reserve(g,i.length);
     for(let j=0;j<i.length;j++)g.i[at+j]=k+i[j];
   }
 }
 origin();
}
// The landscape previously followed 38,824 draws from the old house seed.
// A fixed boundary keeps every tree, grass clump and farm in place when the
// architectural model or its offline generation changes.
export function startLandscape(){seed=359627267}
