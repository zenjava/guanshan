// Offline diffuse visibility on the static sculpture. Rasterise depth from
// directions on a Fibonacci sphere; integrate the visible, cosine-weighted
// part of the hemisphere at each vertex. This never runs in the game.
const {buildSync}=require('esbuild');
const fs=require('fs'),THREE=require('three');
const order=['putuo','emei','jiuhua','wutai'];
const {min,max,cos,sin,sqrt,PI,round,floor,ceil}=Math;
const source=buildSync({entryPoints:['src/world/atlas/rendering/statues/gold.js'],bundle:true,platform:'node',format:'cjs',external:['three'],write:false}).outputFiles[0].text;
const mod={exports:{}};
new Function('module','exports','require',source)(mod,mod.exports,require);
const {makeGold}=mod.exports;
const ref=process.argv.includes('--reference');
const width=1200,height=2520,views=52;
const depth=new Float32Array(width*height);
function bake(kind){
  const scene=new THREE.Group(),parts=[];
  makeGold(scene,{kind,saint:order[kind],reference:ref},true);
  scene.updateMatrixWorld();
  scene.traverse(o=>{if(o.isMesh)parts.push(o)});
  const count=parts.reduce((sum,o)=>sum+o.geometry.attributes.position.count,0);
  const floats=()=>new Float32Array(count);
  const X=floats(),Y=floats(),Z=floats(),A=floats(),B=floats(),C=floats();
  const u=floats(),v=floats(),w=floats(),light=floats(),weight=floats();
  let offset=0,base=0;
  const faces=new Uint32Array(parts.reduce((sum,o)=>sum+o.geometry.index.count,0));
  for(const o of parts){
    const {position:p,normal:n}=o.geometry.attributes;
    const xyz=new THREE.Vector3();
    for(let i=0;i<p.count;i++){
      xyz.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      X[i+base]=xyz.x;Y[i+base]=xyz.y;Z[i+base]=xyz.z+26;
      A[i+base]=n.getX(i);B[i+base]=n.getY(i);C[i+base]=n.getZ(i);
    }
    for(const j of o.geometry.index.array)faces[offset++]=base+j;
    base+=p.count;
  }
  for(let view=0;view<views;view++){
    const yaw=view*PI*(3-sqrt(5))+.18,g=(view+.5)/views*2-1,h=sqrt(1-g*g);
    const sx=sin(yaw),cx=cos(yaw),lx=h*sx,ly=g,lz=h*cx;
    let left=1e9,right=-1e9,bottom=1e9,top=-1e9;
    for(let i=0;i<count;i++){
      const x=X[i],y=Y[i],z=Z[i];
      const a=u[i]=cx*x-sx*z,b=v[i]=-g*sx*x+h*y-g*cx*z;
      w[i]=lx*x+ly*y+lz*z;
      left=min(a,left);right=max(a,right);bottom=min(b,bottom);top=max(b,top);
    }
    const fx=(width-4)/(right-left),fy=(height-4)/(top-bottom);
    for(let i=0;i<count;i++){u[i]=(u[i]-left)*fx+2;v[i]=(v[i]-bottom)*fy+2}
    depth.fill(-1e5);
    for(let j=0;j<faces.length;j+=3){
      const i=faces[j],b=faces[j+1],c=faces[j+2];
      const x0=u[i],y0=v[i],dx=u[b]-x0,dy=v[b]-y0,ex=u[c]-x0,ey=v[c]-y0;
      const det=dx*ey-dy*ex;
      if(absSmall(det))continue;
      const x1=ceil(min(x0,u[b],u[c])),x2=floor(max(x0,u[b],u[c]));
      const y1=ceil(min(y0,v[b],v[c])),y2=floor(max(y0,v[b],v[c]));
      const tx=ey/det,ty=-ex/det,sx=-dy/det,sy=dx/det;
      const w0=w[i],dw=w[b]-w0,ew=w[c]-w0;
      for(let y=y1;y<=y2;y++){
        let t=(x1-x0)*tx+(y-y0)*ty,s=(x1-x0)*sx+(y-y0)*sy;
        let pixel=y*width+x1;
        for(let x=x1;x<=x2;x++,t+=tx,s+=sx,pixel++){
          if(t<0||s<0||t+s>1)continue;
          const z=w0+dw*t+ew*s;
          if(depth[pixel]<z)depth[pixel]=z;
        }
      }
    }
    for(let i=0;i<count;i++){
      const dot=A[i]*lx+B[i]*ly+C[i]*lz;
      if(dot<.065)continue;
      const power=dot*(1+.295*g),delta=depth[round(v[i])*width+round(u[i])]-w[i];
      const bias=.027+.039/(dot+.096);
      const cover=delta<=bias?0:min(1,(delta-bias)*14);
      weight[i]+=power;light[i]+=power*(1-cover);
    }
  }
  // Mild tangential averaging confined to connected triangles reduces
  // discrete visibility steps without leaking across cuffs or finger gaps.
  const gain=floats(),weighted=floats(),total=floats();
  for(let i=0;i<count;i++)gain[i]=weight[i]>0?light[i]/weight[i]:.77;
  for(let pass=0;pass<3;pass++){
    weighted.fill(0);total.fill(0);
    for(let j=0;j<faces.length;j+=3)for(let k=0;k<3;k++){
      const i=faces[j+k],b=faces[j+(k+1)%3];
      const factor=max(0,A[i]*A[b]+B[i]*B[b]+C[i]*C[b]);
      weighted[i]+=factor*gain[b];total[i]+=factor;
      weighted[b]+=factor*gain[i];total[b]+=factor;
    }
    for(let i=0;i<count;i++)if(total[i]>.01)gain[i]=gain[i]*.32+.68*weighted[i]/total[i];
  }
  const packed=Buffer.alloc(ceil(count/2));
  for(let i=0;i<count;i++){
    const shaded=min(1,max(0,gain[i]*1.045));
    packed[i>>1]|=round(shaded*15)<<(4*(i&1));
  }
  return {count,data:packed.toString('base64')};
}
function absSmall(d){return d>-.000001&&d<.000001}
const path='src/world/atlas/rendering/statues/statue-visibility.js';
const key='export const visibility=';
const output=JSON.parse(fs.readFileSync(path,'utf8').split(key)[1].trim().replace(/;$/,''));
const chosen=process.argv.slice(2).filter(s=>s!=='--reference');
for(const id of chosen.length?chosen:order){
  const kind=order.indexOf(id);
  if(kind===-1)throw Error(id);
  const name=(ref?'reference-':'')+id;
  output[name]=bake(kind);
  console.log(name,output[name].count,'vertices,',views,'directions');
}
fs.writeFileSync(path,'// Baked by tools/statue-occlusion.cjs, two ambient terms per byte.\n'+key+JSON.stringify(output)+';\n');
