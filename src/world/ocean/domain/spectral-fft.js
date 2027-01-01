const tau=2*Math.PI;
const {sin,cos}=Math;
export function fft(n){
 const rev=[],cr=[],ci=[];
 for(let j=0;j<n;j++){
  let r=0;for(let k=1;k<n;k*=2)r=r*2+((j&k)>0);
  if(r>j)rev.push(j,r);
  cr.push(cos(tau*j/n));ci.push(sin(tau*j/n))
 }
 // Unscaled inverse transform. Input coefficients already contain band amplitudes.
 return (a,b)=>{
  for(let stride of [1,n]){
   for(let row=0;row<n;row++){
    let start=stride===1?row*n:row;
    for(let q=0;q<rev.length;q+=2){
     const j=start+rev[q]*stride,k=start+rev[q+1]*stride;
     let t=a[j];a[j]=a[k];a[k]=t;t=b[j];b[j]=b[k];b[k]=t
    }
    for(let w=1;w<n;w*=2){
     const step=n/(2*w);
     for(let block=0;block<n;block+=2*w){
      let j=start+block*stride;
      for(let u=0;u<n/2;u+=step,j+=stride){
       const k=j+w*stride,x=a[k]*cr[u]-b[k]*ci[u],y=b[k]*cr[u]+a[k]*ci[u];
       a[k]=a[j]-x;b[k]=b[j]-y;a[j]+=x;b[j]+=y;
      }
     }
    }
   }
  }
 }
}
