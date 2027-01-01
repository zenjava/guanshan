import * as T from 'three'
export function volume(g,id,L){
 const {position:p,normal:n,uv,_fin:f}=g.attributes
 if(!f)throw Error('缺少鳍片分组')
 let verts=[],norm=[],tex=[],faces=[],old=new Map(),idx=g.index.array,parts=[[],[],[]]
 for(let k=0;k<idx.length;k+=3){
  let i=idx[k],a=f.getX(i)
  let group=a===1||a===4?(id===2&&i>=9776&&i<=9852?2:1):0
  if(group===2||id===4&&i>=9770&&i<=9809||id===5&&i>=9808&&i<=9846||a===4&&(id<6||id===11)||a===0)continue
  parts[group].push(...idx.slice(k,k+3))
 }
 function body(i){
  if(old.has(i))return old.get(i)
  let x=p.getX(i),y=p.getY(i),z=p.getZ(i),u=x/L+.5
  if(id===2){
    let factor=1+.62*Math.exp(-((u-.11)**2)/.029)
    z*=factor;y*=.82+.18*Math.min(1,u*4)
    if(u<.23)x-=L*.067*Math.sin(Math.PI*u/.23)
  }
  let j=verts.length/3;old.set(i,j);verts.push(x,y,z);norm.push(n.getX(i),n.getY(i),n.getZ(i));tex.push(uv.getX(i),uv.getY(i));return j
 }
 // The atlas uses longitudinal slices. Refit a continuous surface and keep the eye meshes.
 const rings=new Map()
 for(let i=0;i<p.count;i++)if(f.getX(i)===0){
  let u=uv.getX(i),r=rings.get(u)||[p.getX(i),Infinity,-Infinity,0]
  r[1]=Math.min(r[1],p.getY(i));r[2]=Math.max(r[2],p.getY(i));r[3]=Math.max(r[3],Math.abs(p.getZ(i)));rings.set(u,r)
 }
 const profiles=[...rings].sort(([a],[b])=>a-b)
 let M=76,vol=0,lastArea=0,lastX=0,maxWidth=0
 for(let [k,[u,[x0,y0,y1,w]]] of profiles.entries()){
  let a=x0/L+.5,x=x0
  if(id===2){
   w*=1+.62*Math.exp(-((a-.11)**2)/.029)
   let f=.82+.18*Math.min(1,a*4);y0*=f;y1*=f
   if(a<.23)x-=L*.067*Math.sin(Math.PI*a/.23)
  }
  let area=Math.PI*w*(y1-y0)*.5
  if(k)vol+=(x-lastX)*(lastArea+area)*.5
  lastArea=area;lastX=x;maxWidth=Math.max(maxWidth,w*2)
  for(let j=0;j<M;j++){
   let b=j*2*Math.PI/M,v=Math.cos(b),z=Math.sin(b),h=.5*(y1-y0),r=verts.length/3
   verts.push(x,(y0+y1)/2+h*v,w*z);norm.push(0,v,z)
   tex.push(Math.max(.002,Math.min(.998,u)),.012+.59*(1-Math.acos(v)/Math.PI))
   if(k){let t=k*M+(j+1)%M;faces.push(r-M,t-M,r,t-M,t,r)}
  }
 }
 if(id<6){
  for(let sign of [-1,1]){
   let offset=verts.length/3
   const wide=id===2,base=wide?-.257:id===4?-.224:-.262
   for(let k=0;k<=36;k++)for(let j=0;j<32;j++){
    let t=k/36,b=Math.PI*j/16,v=Math.cos(b),z=.026+(wide?.196:.176)*t,
    center=base+(wide?.142:.178)*t**1.24,
    w=(wide?.084:.076)*(1-t**1.65),dy=(wide?-.035:-.029)-(wide?.057:.092)*t,
    h=.015*(1-t**1.6),x=center-w*v
    verts.push(x*L,(dy+h*Math.sin(b)*(1+.32*v))*L,sign*z*L);norm.push(0,1,0)
    tex.push((wide?.27:.30)+.144*t-.061*v*(1-t),.459+.031*Math.sin(b)+.034*t)
    if(k){let r=offset+k*32+j,q=offset+k*32+(j+1)%32
     if(sign<0)faces.push(r-32,q-32,r,q-32,q,r)
     else faces.push(r-32,r,q-32,q-32,r,q)
    }
   }
  }
 }
 let bodyEnd=verts.length/3
 for(let i of parts[0])faces.push(body(i))
 function sheet(indices,s){
  let paired=new Map(),edges=new Map()
  function vertex(i){
   if(paired.has(i))return paired.get(i)
   let x=p.getX(i),y=p.getY(i),z=p.getZ(i),h=L*.0038,nz=1,ny=0
   if(s){
    let r=Math.max(0,(-y/L-.017)/.254)
    y=-L*(.03+.076*r);z=s*L*(.034+.209*r);x+=L*r*.035
    h=(.01-.008*r)*L;ny=.94;nz=s*.34
   }else if(f.getX(i)===4){
    let q=id===4?2.17:id===5?2.32:1.26
    z*=q;ny=.95;nz=.32*Math.sign(z);h=L*.0043
   }else h*=1.44-Math.min(1,Math.abs(y/L)*4)
   let k=verts.length/3;paired.set(i,k)
   for(let side of [1,-1]){
    verts.push(x,y+ny*side*h,z+nz*side*h);norm.push(0,ny*side,nz*side);tex.push(uv.getX(i),uv.getY(i))
   }
   return k
  }
  function edge(a,b){let key=Math.min(a,b)+'-'+Math.max(a,b);if(edges.has(key))edges.delete(key);else edges.set(key,[a,b])}
  for(let i=0;i<indices.length;i+=3){
   let [a,b,c]=indices.slice(i,i+3).map(vertex)
   let v=k=>new T.Vector3().fromArray(verts,k*3),d=v(b).sub(v(a)).cross(v(c).sub(v(a)))
   if(d.dot(new T.Vector3().fromArray(norm,a*3))<0)[b,c]=[c,b]
   faces.push(a,b,c,a+1,c+1,b+1);edge(a,b);edge(b,c);edge(c,a)
  }
  for(let [a,b] of edges.values())faces.push(a,a+1,b,b,a+1,b+1)
 }
 sheet(parts[1],0);sheet(parts[2],-1);sheet(parts[2],1)
 let out=new T.BufferGeometry()
 for(let [key,arr,dim] of [['position',verts,3],['normal',norm,3],['uv',tex,2]])out.setAttribute(key,new T.Float32BufferAttribute(arr,dim))
 out.setIndex(faces);out.computeBoundingBox();out.computeVertexNormals()
 for(let i=bodyEnd;i<verts.length/3;i++)out.attributes.normal.setXYZ(i,norm[i*3],norm[i*3+1],norm[i*3+2])
 let d=L/out.boundingBox.getSize(new T.Vector3()).x
 out.scale(d,d,d);out.center();out.userData={vol:vol*d**3,width:maxWidth*d}
 return out
}
