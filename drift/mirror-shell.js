import * as T from 'three';

// Bezier outline in millimetres, starting low on the inboard return.
// X is always outboard, also on the passenger door. A tighter bottom
// corner and a raised, narrower tip compensate for the oblique eye line.
const profile=[
  [-90,-56, -44,-58, 39,-55],
  [77,-47, 104,-41, 114,-26],
  [115,4, 115,33, 105,47],
  [76,52, 38,58, -37,58],
  [-78,54, -99,52, -106,43],
  [-110,24, -112,12, -115,-15],
  [-115,-30, -115,-48, -107,-55]
];
const ring=[];
for(let i=0;i<profile.length;i++){
  const [x,y,a,b,c,d]=profile[i], [m,n]=profile[(i+1)%profile.length];
  for(let j=0;j<8;j++){
    const t=j/8,s=1-t;
    const p=(v,f,g,h)=>s*s*s*v+3*t*s*s*f+3*t*t*s*g+t*t*t*h;
    const dx=s*s*(a-x)+2*s*t*(c-a)+t*t*(m-c);
    const dy=s*s*(b-y)+2*s*t*(d-b)+t*t*(n-d);
    const k=1/Math.hypot(dx,dy);
    ring.push([p(x,a,c,m),p(y,b,d,n),dy*k,-dx*k]);
  }
}

export function mirrorShell(dash,hood,side,paintColor,optics){
  const {center,normal,out,up,curve}=optics;
  const point=(x,y,z)=>[
    center.x+(x*out.x+y*up.x+z*normal.x)*.001,
    center.y+(x*out.y+y*up.y+z*normal.y)*.001,
    center.z+(x*out.z+y*up.z+z*normal.z)*.001
  ];
  const sag=(x,y)=>-.0005*curve*(x*x+y*y);
  // The very same boundary samples drive the glass, seal and housing.
  // Offset the seal along the in-plane edge normal for uniform thickness.
  const N=ring.length;
  function mould(batch,color,rows){
    batch.skin(N,rows.length-1,(u,v)=>{
      const [x,y,nx,ny]=ring[Math.round(u*N)%N];
      const [edge,z,k=1,shift=0,rise=0]=rows[Math.round(v*(rows.length-1))];
      return point((x+nx*edge)*k+shift,(y+ny*edge)*k+rise,
        z+sag(x,y)*k);
    },color);
  }
  // Thin inner seal, polished bevel, then a shadow gap under the cover.
  mould(dash,0x0c1116,[[0,0],[.3,1.6],[1.35,2.45],[3.2,2.7]]);
  mould(hood,0x78878d,[[3.2,2.7],[3.83,3.4],[4.52,3.22]]);
  mould(dash,0x1b2127,[[4.52,3.22],[5.4,3.7],[8.7,4.5],[9.4,3.85],[9.8,2.2]]);
  // The nose tapers towards the hinge. The upper and outer sides are
  // visible in glancing reflections, so keep the paint normals smooth.
  mould(hood,paintColor,[
    [9.8,2.2],[10.2,4.4],[11.8,5.2],[14.2,4.3],[16.1,1],
    [17.2,-5],[17,-13],[15,-26,.986,-1,1],[14,-42,.93,-4,3],
    [13,-58,.805,-9,4],[12,-71,.635,-15,5],[8,-80,.41,-20,6],
    [5,-85,.21,-23,6],[0,-87,0,-24,6]
  ]);

  // A sail plate at the base of the A-pillar feeds a swept oval stay.
  // Its outer socket sits behind the glass, not through the lower return.
  const y=center.y;
  dash.round(0x161b20,side*.783,y-.117,-.465,.087,.086,.159,.026,side*.15);
  const end=point(-65,-45,-46);
  dash.skin(20,7,(u,t)=>{
    const a=2*Math.PI*u,span=1-.38*Math.sin(t*Math.PI);
    const c=Math.cos(a)*span,s=Math.sin(a)*span;
    return [
      side*.788*(1-t)+end[0]*t-side*.016*c,
      y-.115+(end[1]-y+.115)*t+.026*c-.008*Math.sin(t*Math.PI),
      -.457*(1-t)+end[2]*t+(.053-.03*t)*s
    ];
  },0x242a30);

  // Radial tessellation preserves the exact curved contact with the
  // gasket, including the asymmetric corners. Keep the hub singular.
  const pos=center.toArray(),uv=[.5,.5],edge=[0],ix=[];
  const tri=(a,b,c)=>side>0?ix.push(a,b,c):ix.push(a,c,b);
  const steps=8;
  for(let j=1;j<=steps;j++){
    const r=j/steps,first=1+(j-1)*N;
    for(let i=0;i<N;i++){
      const x=ring[i][0]*r,y0=ring[i][1]*r;
      pos.push(...point(x,y0,sag(x,y0)));
      uv.push(.5+x/230,.5+y0/114);
      edge.push(r);
      const a=first+i,b=first+(i+1)%N;
      if(j===1)tri(0,a,b);
      else {tri(a-N,a,b);tri(a-N,b,b-N)}
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('mirrorEdge',new T.Float32BufferAttribute(edge,1));
  g.setIndex(ix);g.computeVertexNormals();
  return g;
}
