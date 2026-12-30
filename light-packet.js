// Restore the original RGBA8 texels from four predictive planes.
export function restoreLight(buffer){
  const a=new Uint8Array(buffer),n=a.length/4;
  const out=new Uint8Array(a.length);
  let g=0,r=0,b=0,alpha=0;
  for(let i=0;i<n;i++){
    g+=a[i];r+=a[n+i];b+=a[n*2+i];alpha+=a[n*3+i];
    out[i*4]=g+r;out[i*4+1]=g;out[i*4+2]=g+b;out[i*4+3]=alpha;
  }
  return out.buffer;
}
