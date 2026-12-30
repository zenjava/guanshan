import {TAU,sin,PI,mix,hypot} from './gold-craft.js';
import {tint} from './mesh.js';

// A metal shell has just one copy of its azimuth seam. The first and last
// cross-sections are closed by fans, with their ends inside the adjoining
// volume. Points on a row must have nonzero radius.
export function cast(k,n,m,point,tone,flip=false,tips=[]){
  k.indexed((put,tri)=>{
    const face=flip?(a,b,c)=>tri(a,c,b):tri;
    let previous,first;
    const loop=tips===null;
    for(let i=0;i<=m;i++){
      const t=i/m,row=[],avg=[0,0,0];
      let color;
      for(let j=0;j<n;j++){
        if(loop&&i===m){row.push(first[j]);continue}
        const a=TAU*j/n;
        const p=point(a,t,j,i);
        color=typeof tone==='function'?tone(a,t,p):tone;
        row.push(put(p,color,j/n,t));
        if(i===0||i===m)for(let q=0;q<3;q++)avg[q]+=p[q]/n;
      }
      if(!i)first=row;
      const tip=!loop&&(i===0||i===m)?put(tips[i===0?0:1]||avg,color,.5,t):null;
      for(let j=0;j<n;j++){
        const l=(j+1)%n;
        if(previous){
          face(previous[j],previous[l],row[j]);face(row[j],previous[l],row[l]);
        }
        if(!loop&&i===0)face(tip,row[l],row[j]);
        if(!loop&&i===m)face(tip,row[j],row[l]);
      }
      previous=row;
    }
  });
}

// Face, lining and rolled turn-back of a single panel. Walk the boundary
// once, counterclockwise, sharing even the four corner vertices. Different
// sampling rates on neighbouring panels cannot open cracks in these hems.
export function cloth(k,n,m,point,lining,tone,flip=false,bead=.12){
  k.indexed((put,tri)=>{
    const f=flip?(a,b,c)=>tri(a,c,b):tri;
    const A=[],B=[],P=[],Q=[],rim=[];
    const pitch=n+1;
    for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
      const u=j/n,v=i/m,p=point(u,v);
      const q=lining(p,u,v);
      const c=typeof tone==='function'?tone(u,v,p):tone;
      P.push(p);Q.push(q);
      A.push(put(p,c,u,v));
      B.push(put(q,tint(0xc88c40,.66+.14*v),u,v));
      if(j&&i){
        const d=A.length-1,a=d-pitch-1,b=a+1,c=d-1;
        f(A[a],A[b],A[c]);f(A[c],A[b],A[d]);
        f(B[a],B[c],B[b]);f(B[c],B[d],B[b]);
      }
    }
    for(let j=0;j<n;j++)rim.push(j);
    for(let i=0;i<m;i++)rim.push(i*pitch+n);
    for(let j=n;j>0;j--)rim.push(m*pitch+j);
    for(let i=m;i>0;i--)rim.push(i*pitch);
    let start=A;
    const count=n>=15?4:2;
    for(let z=1;z<=count;z++){
      const end=z===count?B:[],t=z/count;
      if(end!==B)for(const h of rim){
        const j=h%pitch,i=(h-j)/pitch;
        const inside=h+(j===0?1:j===n?-1:0)+(i===0?pitch:i===m?-pitch:0);
        const p=P[h],r=P[inside],q=mix(p,Q[h],t);
        const w=bead*sin(t*PI)/Math.max(.0001,hypot(p[0]-r[0],p[1]-r[1],p[2]-r[2]));
        for(let d=0;d<3;d++)q[d]+=w*(p[d]-r[d]);
        end[h]=put(q,tint(0xffcf75,1.14-.73*t),j/n,i/m);
      }
      for(let j=0;j<rim.length;j++){
        const a=rim[j],b=rim[(j+1)%rim.length];
        f(start[b],start[a],end[a]);f(end[a],end[b],start[b]);
      }
      start=end;
    }
  });
}
