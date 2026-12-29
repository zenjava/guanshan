// Hand-picked architectural correspondences in the original, uncropped files.
// Each line is [local X,Y,Z in metres, image u,v in pixels]. Registration only:
// no surveyed dimensions, no image warps and no displacement of the 3D vertices.
const fs=require('node:fs');
const {sin,cos,atan,atan2,hypot}=Math;
const photos={
 '8-2':{size:[800,647],start:[16,2,16,5,5,5,61],points:[
 [9.034,8.39,9.034,383,169],[-9.034,8.39,9.034,116,428],
 [8.85,4.46,8.85,386,398],[-8.85,4.46,8.85,123,485],[8.85,4.46,-8.85,645,488],
 [8.78,.72,8.78,393,602],[-8.78,.72,8.78,121,560],
 [8.75,2.64,8.75,392,495],[6.75,2.64,8.75,329,503],[4.05,2.64,8.75,258,513],
 [1.35,2.64,8.75,212,517],[-1.35,2.64,8.75,177,521],[-4.05,2.64,8.75,154,523],
 [-6.75,2.64,8.75,136,525],
 [8.75,6.37,8.75,385,298],[6.75,6.37,8.75,327,332],[4.05,6.37,8.75,255,382],
 [1.35,6.37,8.75,213,406],[-1.35,6.37,8.75,179,428],[-4.05,6.37,8.75,155,443],
 [-6.75,6.37,8.75,137,454],[-8.5,6.37,8.75,124,461],
 [8.75,6.37,6.75,484,364],[8.75,6.37,4.05,537,397],[8.75,6.37,1.35,574,417],
 [8.75,6.37,-1.35,601,435],[8.75,6.37,-4.05,620,448],[8.75,6.37,-6.75,633,456],
 [8.75,2.64,6.75,487,508],[8.75,2.64,4.05,538,512],[8.75,2.64,1.35,577,515],
 ]},
 'xin':{size:[900,629],start:[13.4,11,-14.8,2,5.7,-2,69],points:[
 [9.034,8.39,9.034,109,223],[9.034,8.39,-9.034,513,268],[-9.034,8.39,-9.034,796,190],
 [8.85,4.46,8.85,123,310],[8.85,4.46,-8.85,512,471],[-8.85,4.46,-8.85,793,256],
 [8.72,6.41,-8.72,512,369],[8.72,6.41,-6.75,447,350],[8.72,6.41,-4.05,350,327],
 [8.72,6.41,-1.35,289,309],[8.72,6.41,1.35,235,297],[8.72,6.41,4.05,194,285],[8.72,6.41,6.75,160,276],
 [6.75,6.41,-8.72,571,334],[4.05,6.41,-8.72,648,294],[1.35,6.41,-8.72,700,268],
 [-1.35,6.41,-8.72,734,249],[-4.05,6.41,-8.72,759,236],[-6.75,6.41,-8.72,779,224],
 [8.72,2.66,-8.72,512,534],[8.72,2.66,-4.05,352,467],[8.72,2.66,-1.35,290,432],
 [8.72,2.66,1.35,235,407],[8.72,2.66,4.05,196,386],[8.72,2.66,6.75,162,364],
 [2.795,11.47,0,438,136],[-2.795,11.47,0,566,139],[2.72,10.88,-1.22,489,151]
 ]},
 '3-7':{size:[1333,960],start:[0,15,-28,0,10.5,3,39],points:[
 [9.034,8.39,-9.034,7,750],[-9.034,8.39,-9.034,1324,751],
 [8.72,6.4,-8.72,63,883],[6.75,6.4,-8.72,170,881],[4.05,6.4,-8.72,367,881],[1.35,6.4,-8.72,567,880],
 [7.625,7.72,-8.72,112,794],[5.4,7.75,-8.72,268,792],[2.7,7.75,-8.72,466,792],[0,7.75,-8.72,669,791],
 [-2.7,7.75,-8.72,872,791],[-5.4,7.75,-8.72,1069,791],[-7.625,7.72,-8.72,1219,794],
 [2.795,11.47,0,534,439],[-2.795,11.47,0,795,439],
 [2.72,10.88,-1.22,524,488],[-2.72,10.88,-1.22,806,488],
 [9.034,8.39,9.034,371,499],[-9.034,8.39,9.034,957,501],
 ]},
 '3-8':{size:[1701,1077],start:[-61,29,114,6,10,-5,16],points:[
 [-9.034,8.39,9.034,455,624],[-9.034,8.39,-9.034,201,552],[9.034,8.39,9.034,949,575],
 [-8.76,4.46,8.76,458,743],[8.76,4.46,8.76,937,694],
 [-8.72,6.38,8.72,462,682],[-6.75,6.38,8.72,506,679],[-4.05,6.38,8.72,580,671],
 [-1.35,6.38,8.72,658,664],[1.35,6.38,8.72,741,655],[4.05,6.38,8.72,810,647],[6.75,6.38,8.72,888,642],[8.72,6.38,8.72,931,637],
 [-8.72,.72,8.72,463,850],[-6.75,.72,8.72,507,843],[-4.05,.72,8.72,584,836],[-1.35,.72,8.72,662,827],
 [-12.43,7.82,8.61,344,641],[-14.845,7.07,8.52,252,692],[-10.015,7.07,8.52,419,671],
 [-14.845,.6,8.52,257,868],[-10.015,.6,8.52,420,848],
 [-2.795,11.47,0,487,476],[2.795,11.47,0,662,466]
 ]}
};
function view(p){
 const [x,y,z,a,b,c,f,dx,dy]=p;
 const r=[cos(a),0,sin(a)],u=[-sin(a)*sin(b),cos(b),cos(a)*sin(b)];
 const d=[sin(a)*cos(b),sin(b),-cos(a)*cos(b)];
 const v=r.map((q,i)=>q*cos(c)+u[i]*sin(c)),w=u.map((q,i)=>q*cos(c)-r[i]*sin(c));
 return {eye:[x,y,z],target:d.map((t,i)=>p[i]+t*10),up:w,project([X,Y,Z]){
   const dot=g=>g[0]*(X-x)+g[1]*(Y-y)+g[2]*(Z-z);
   return [dx+f*dot(v)/dot(d),dy-f*dot(w)/dot(d)]
 }};
}
function solve(A,b){
 const n=b.length;
 for(let i=0;i<n;i++){
  let k=i;for(let j=i+1;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[k][i]))k=j;
  [A[i],A[k]]=[A[k],A[i]];[b[i],b[k]]=[b[k],b[i]];
  const d=A[i][i];for(let j=i;j<n;j++)A[i][j]/=d;b[i]/=d;
  for(let j=0;j<n;j++)if(j!==i){
   const d=A[j][i];
   for(let k=i;k<n;k++)A[j][k]-=d*A[i][k];b[j]-=d*b[i];
  }
 }
 return b;
}
function fit({points,size:[W,H],start:[x,y,z,u,v,w,fov]}){
 const residual=p=>{const {project}=view(p);return points.flatMap(a=>{const [s,t]=project(a);return [s+W/2-a[3],t+H/2-a[4]]}).concat(p[7]*.1,p[8]*.1,Math.max(0,hypot(p[0],p[1],p[2])-118)*5)};
 let p=[x,y,z,atan2(u-x,z-w),atan2(v-y,hypot(u-x,w-z)),0,H*.5/Math.tan(fov*Math.PI/360),0,0];
 let lambda=.01;
 const dot=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0);
 const loss=g=>g.reduce((s,x)=>s+Math.sqrt(1+(x/7)**2),0);
 for(let step=0;step<160;step++){
   const f=residual(p),scale=f.map(r=>Math.pow(1+(r/7)**2,-.25));
   const J=p.map((x,i)=>{
     const delta=1e-6*Math.max(1,Math.abs(x)),q=p.slice();q[i]+=delta;
     return residual(q).map((u,j)=>(u-f[j])/delta*scale[j]);
   });
   const dx=solve(J.map((v,i)=>J.map((w,j)=>dot(v,w)*(i===j?1+lambda:1))),J.map(v=>-dot(v,f.map((x,i)=>x*scale[i]))));
   const q=p.map((x,i)=>x+dx[i]);
   if(loss(residual(q))<loss(f)&&q[6]>0){p=q;lambda*=.3}else lambda*=3;
   if(lambda>1e8)break;
 }
 const {eye,target,up}=view(p),r=residual(p).slice(0,points.length*2),n=points.length;
 const dist=points.map((point,i)=>hypot(r[i*2],r[i*2+1])).sort((a,b)=>a-b);
 if(process.argv.includes('--verbose'))console.table(points.map((p,i)=>[p[3],p[4],Math.round(r[i*2]),Math.round(r[i*2+1])]));
 return {size:[W,H],eye,target,up,shift:p.slice(7),fov:atan(H/(2*p[6]))*360/Math.PI,points:n,medianPx:dist[n>>1],rmsPx:Math.sqrt(dot(r,r)/n),maxPx:dist.at(-1)};
}
const fitted={};
for(const [id,x] of Object.entries(photos)){
 const f=fitted[id]=fit(x);
 console.log(id,f.eye.map(k=>k.toFixed(2)),f.fov.toFixed(1),f.shift.map(k=>k.toFixed(1)),[f.medianPx,f.rmsPx,f.maxPx].map(k=>k.toFixed(1)));
}
if(process.argv.includes('--write'))fs.writeFileSync('sculta/views.json',JSON.stringify(fitted,(_,v)=>typeof v==='number'?+v.toFixed(7):v,2)+'\n');
