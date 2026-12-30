// Shape the cupped hand once, off the render thread. The sculpt is a
// single smooth union of the wrist, palm, thumb and finger joints.
// No third-party mesh, no renderer and no external files are involved.
const fs=require('node:fs');
const {sqrt,min,max,round,abs}=Math;
const sat=t=>max(0,min(1,t));
function join(a,b,k){
  const h=max(0,k-abs(a-b))/k;
  return min(a,b)-k*h*h*.25;
}
function egg(x,y,z,a,b,c){
  return (sqrt((x/a)**2+(y/b)**2+(z/c)**2)-1)*min(a,b,c);
}
function tendon(points){
  const rows=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],d=b.map((v,j)=>v-a[j]);
    rows.push([...a,...d,1/(d[0]**2+d[1]**2+d[2]**2)]);
  }
  return (x,y,z)=>{
    let value=20;
    for(let j=0;j<rows.length;j++){
      const q=rows[j],X=x-q[0],Y=y-q[1],Z=z-q[2];
      const t=sat((X*q[4]+Y*q[5]+Z*q[6])*q[8]);
      const r=sqrt((X-q[4]*t)**2+(Y-q[5]*t)**2+(Z-q[6]*t)**2)-q[3]-q[7]*t;
      value=join(value,r,.104);
    }
    return value;
  };
}
const thumb=tendon([[5.37,-1.91,.21,1.451],[4.61,-1.24,1.399,1.19],[3.57,-.706,2.382,.997],
  [2.71,-.428,2.979,.836],[1.88,-.39,3.289,.812],[1.3,-.38,3.418,.751],[.993,-.41,3.454,.638]]);
const wrist=tendon([[4.71,-2.126,-.487,1.919],[6.37,-1.801,-1.347,2.084],[8.86,-1.68,-2.736,2.12]]);
const fingers=[
  [[-4.38,-1.984,2.32,.493],[-3.631,-2.476,2.29,.548],[-2.551,-2.84,2.131,.598],[-1.99,-2.89,2.123,.691],
    [-.35,-3.017,2.057,.678],[.37,-3.018,2.026,.743],[2.573,-2.761,1.774,.812],[3.401,-2.629,1.119,.857]],
  [[-5.063,-1.739,.847,.529],[-4.266,-2.164,.797,.568],[-3.139,-2.738,.755,.61],[-2.607,-3.118,.709,.688],
    [-.67,-3.52,.683,.704],[.076,-3.529,.62,.769],[2.336,-3.153,.531,.946]],
  [[-4.791,-1.685,-.436,.51],[-3.843,-2.127,-.41,.53],[-2.702,-2.822,-.564,.579],[-2.301,-3.197,-.667,.643],
    [-.816,-3.473,-.711,.677],[.088,-3.476,-.787,.697],[2.696,-3.144,-.82,.901]],
  [[-4.032,-1.756,-1.667,.441],[-3.278,-2.097,-1.812,.482],[-2.652,-2.54,-1.952,.51],[-1.848,-2.817,-2.028,.54],
    [-.565,-3.026,-2.036,.559],[.03,-3.023,-2.012,.612],[2.911,-2.763,-1.953,.78]]
].map(tendon);
function field(x,y,z){
  const ax=x-2.921;
  const centerY=-2.787+ax*.258;
  let d=egg(ax,y-centerY,z+.129,3.18,1.292,2.874);
  d=join(d,egg(x-4.277,y+2.446-.28*(x-4.277),z+.26,2.419,1.527,2.894),.382);
  d=join(d,wrist(x,y,z),.856);
  d=join(d,thumb(x,y,z),.651);
  if(x<5.54){
    let f=20;
    for(const fn of fingers)f=join(f,fn(x,y,z),.308+.296*sat((x+2.286)*.62));
    d=join(d,f,.673);
  }
  // Subtract a spherical seat at contact. The last millimetres of the
  // contact fillet are registered again after the surface-net relaxation.
  const gap=sqrt(x*x+y*y+z*z)-2.978;
  d=-join(-d,gap,.075);
  // Gently recess the edge of the long thumbnail on the dorsal plane.
  if(x<2.69&&z>3.44){
    const a=(x-1.443)*.964-(z-4.16)*.267,b=y+.378;
    const r=(Math.abs(a/.744)**2.7+Math.abs(b/.401)**2.7)**(1/2.7);
    d+=.073*Math.exp(-(((r-1)/.137)**2))-.029*sat((.98-r)*3);
  }
  return d;
}

// Surface nets. Store one vertex per active cell, so fingers and palm
// share indices at their bases even on the inside of the grasp.
const step=.1163,offset=[-6.281,-5.262,-5.907],ext=[156,66,99];
const [nx,ny,nz]=ext,nd=nx*ny*nz;
const delta=[1,nx,nx*ny],samples=new Float32Array(nd),map=new Int32Array(nd).fill(-1);
const at=(x,y,z)=>[x*step+offset[0],y*step+offset[1],z*step+offset[2]];
let ptr=0;
for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
  samples[ptr++]=field(offset[0]+x*step,offset[1]+y*step,offset[2]+z*step);
}
// Remove alternating sign saddles in the inconspicuous narrow webs
// between fingers before meshing. Otherwise two sheets can share one edge.
for(let pass=0;pass<4;pass++){
  let changed=0;
  for(let n=0;n<nd-delta[2]-delta[1];n++){
    if(abs(samples[n])>1.75*step)continue;
    for(let j=0;j<3;j++){
      const u=n+delta[j],v=n+delta[(j+1)%3],w=u+v-n;
      if((samples[n]<0)!==(samples[w]<0)||(samples[u]<0)!==(samples[v]<0)||(samples[n]<0)===(samples[u]<0))continue;
      const a=samples[n]<0?u:n,b=samples[n]<0?v:w;
      samples[samples[a]<samples[b]?a:b]=-.084*step;
      changed++;
    }
  }
  if(!changed)break;
}
const vertices=[],faces=[],near=[];
const local=Array.from({length:8},(_,j)=>(j&1)+((j>>1)&1)*nx+(j>>2)*nx*ny);
function face(a,b,c){
  faces.push(a,b,c);
  near[a].push(b);near[b].push(c);near[c].push(a);
}
for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
  const n=x+nx*(y+ny*z);
  if(Math.abs(samples[n])>2.4*step)continue;
  const p=[0,0,0];
  let count=0;
  for(let k=0;k<8;k++)for(let j=0;j<3;j++){
    if(k&(1<<j))continue;
    const a=samples[n+local[k]],b=samples[n+local[k]+delta[j]];
    if((a<0)===(b<0))continue;
    p[0]+=k&1;p[1]+=(k>>1)&1;p[2]+=k>>2;p[j]+=a/(a-b);
    count++;
  }
  if(!count)continue;
  const index=map[n]=vertices.length;
  vertices.push(at(x+p[0]/count,y+p[1]/count,z+p[2]/count));
  near.push([]);
  for(let j=0;j<3;j++){
    if((samples[n]<0)===(samples[n+delta[j]]<0))continue;
    const a=delta[(j+1)%3],b=delta[(j+2)%3],q=map[n-a-b];
    const left=map[n-(samples[n]<0?a:b)],right=map[n-(samples[n]<0?b:a)];
    if(q<0||left<0||right<0)throw Error('Palm boundary at '+[x,y,z]);
    face(index,left,q);face(index,q,right);
  }
}
for(const t of [.54,-.428,.54,-.417,.41]){
  const revised=vertices.map((p,i)=>{
    const s=[0,0,0];
    for(const j of near[i])for(let k=0;k<3;k++)s[k]+=vertices[j][k];
    return p.map((v,k)=>v+t*(s[k]/near[i].length-v));
  });
  for(let i=0;i<vertices.length;i++)vertices[i]=revised[i];
}
const pos=new Int16Array(vertices.length*3);
vertices.forEach((p,i)=>{
  const len=Math.hypot(...p),radius=max(len,2.9791);
  for(let d=0;d<3;d++)pos[3*i+d]=round(p[d]*radius/len*2000);
});
// Delta-code local indices. Avoid a runtime dependency on an external codec.
let prior=0;
const packed=[];
for(const i of faces){
  const d=i-prior;prior=i;
  let v=(d<<1)^(d>>31);
  while(v>=128){packed.push((v&127)|128);v>>>=7}
  packed.push(v);
}
const encode=buf=>Buffer.from(buf).toString('base64');
fs.writeFileSync('src/world/atlas/rendering/statues/dayuan-palm-data.js',
  '// Generated by tools/dayuan-palm.cjs. Local coordinates in half millimetres.\n'+
  'export const palmVertices="'+encode(pos.buffer)+'";\nexport const palmTriangles="'+encode(packed)+'";\n');
console.log('Dayuan palm baked',vertices.length,'vertices,',faces.length/3,'triangles');
