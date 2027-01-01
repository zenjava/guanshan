// Bake visibility from the unposed surface. Orthographic depth passes estimate contact shadow in creases.
export function occlude(g){
 const {position:p,normal:n,color:c}=g.attributes,idx=g.index.array,N=p.count,W=240,D=W*W,
 depth=new Float32Array(D),x=new Float32Array(N),y=new Float32Array(N),z=new Float32Array(N),
 total=new Float32Array(N),occ=new Float32Array(N),a=p.array,b=n.array
 g.computeBoundingBox()
 let {min:q,max:r}=g.boundingBox,sc=215/Math.hypot(r.x-q.x,r.y-q.y,r.z-q.z),X=(q.x+r.x)/2,Y=(q.y+r.y)/2,Z=(q.z+r.z)/2
 for(let v=0;v<15;v++){
  let k=v*2.39996,s=Math.sin(k),t=Math.cos(k),u=2*(v+.5)/15-1,l=Math.sqrt(1-u*u)
  depth.fill(-1e5)
  for(let i=0;i<N;i++){
   let A=(a[3*i]-X)*sc,B=(a[3*i+1]-Y)*sc,C=(a[3*i+2]-Z)*sc
   x[i]=120+A*t-C*s;y[i]=120+B*l-(A*s+C*t)*u;z[i]=(A*s+C*t)*l+B*u
  }
  for(let i=0;i<idx.length;i+=3){
   let j=idx[i],p=idx[i+1],q=idx[i+2],X=x[j],Y=y[j],ax=x[p]-X,ay=y[p]-Y,bx=x[q]-X,by=y[q]-Y,d=ax*by-ay*bx
   if(Math.abs(d)<.015)continue
   let endX=Math.max(X,x[p],x[q]),endY=Math.max(Y,y[p],y[q]),x0=Math.ceil(Math.min(X,x[p],x[q]))
   for(let J=Math.ceil(Math.min(Y,y[p],y[q]));J<=endY;J++)for(let I=x0;I<=endX;I++){
    let m=((I-X)*by-(J-Y)*bx)/d,n=(ax*(J-Y)-ay*(I-X))/d
    if(m>=0&&n>=0&&m+n<=1){
     let h=z[j]+(z[p]-z[j])*m+(z[q]-z[j])*n,pos=I+J*W
     if(depth[pos]<h)depth[pos]=h
    }
   }
  }
  for(let i=0;i<N;i++){
   let weight=(b[i*3]*s+b[i*3+2]*t)*l+b[i*3+1]*u
   if(weight<=0)continue
   total[i]+=weight
   let dz=depth[Math.round(x[i])+W*Math.round(y[i])]-z[i]
   if(dz>.42/weight)occ[i]+=weight*Math.min(1,dz*.73)/(1+dz*.021)
  }
 }
 for(let i=0;i<N;i++){
  let k=Math.max(.19,Math.pow(1-occ[i]/(total[i]||1),1.7))
  for(let j=0;j<3;j++)c.array[i*3+j]*=k
 }
}
