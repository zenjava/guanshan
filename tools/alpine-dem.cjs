// One arc-second GLO-30 measurements, N45E006 and N45E007. Read three
// DEFLATE blocks rather than retaining two full TIFFs. All maps and
// geometry use metres. Pixel (col,row) refers to the original DSM centres.
// The source's floating point predictor stores four differenced byte planes.
const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const base=path.join(__dirname,'../checks');
const pitch=1024,width=3600-2*pitch+pitch;
function readAlps(){
  const grid=new Float32Array(width*pitch),b=Buffer.alloc(4);
  for(let i=2;i<=4;i++){
    const start=i===4?3600:i*pitch;
    const src=zlib.inflateSync(fs.readFileSync(path.join(base,'alps-mb-'+i+'.bin')));
    if(src.length!==4*pitch*pitch)throw Error('Incomplete elevation block '+i);
    for(let y=0;y<pitch;y++){
      const a=y*4*pitch;
      for(let j=a+1;j<a+pitch*4;j++)src[j]+=src[j-1];
      for(let j=0;j<(i===3?3600-3*pitch:pitch);j++){
        for(let k=0;k<4;k++)b[k]=src[a+k*pitch+j];
        grid[y*width+start-2*pitch+j]=b.readFloatBE(0);
      }
    }
  }
  const dx=Math.cos(45.86*Math.PI/180)*111480/3600,dz=111160/3600;
  // Reflect the tiny margin outside the measured patch. This is only
  // sampled behind the skyline, never on the skiable area.
  const edge=(q,n)=>Math.max(0,Math.min(n-2,q<0?-q:q>=n-1?2*(n-1)-q:q));
  function at(x,y){
    x=edge(x-2*pitch,width);y=edge(y,pitch);
    const i=x|0,j=y|0,u=x-i,v=y-j,k=j*width+i;
    return (grid[k]*(1-u)+grid[k+1]*u)*(1-v)+(grid[k+width]*(1-u)+grid[k+width+1]*u)*v;
  }
  return {dx,dz,at};
}
module.exports=readAlps;
