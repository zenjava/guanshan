// The current mesh fits in [-4096,4096) m. A larger map can keep using
// the unbounded Map in map-ground.js without truncating its edge cells.
export const terrainCell=32;
const half=128,span=2*half;

// Four bytes per triangle, not a second copy of the live vertex buffers.
// The bounds use the exact Float32 vertices consumed by the floor sampler.
export function terrainBounds(g){
  if(!g?.index)return;
  const p=g.attributes.position.array,ix=g.index.array;
  const ranges=new Uint8Array(ix.length/3*4);
  for(let k=0,q=0;k<ix.length;k+=3,q+=4){
    const a=ix[k]*3,b=ix[k+1]*3,c=ix[k+2]*3;
    const x0=Math.min(p[a],p[b],p[c]),x1=Math.max(p[a],p[b],p[c]);
    const z0=Math.min(p[a+2],p[b+2],p[c+2]),z1=Math.max(p[a+2],p[b+2],p[c+2]);
    if((x1-x0)*(z1-z0)<.0001){ranges[q]=1;continue}
    if(x0< -4096||x1>=4096||z0< -4096||z1>=4096)return;
    ranges[q]=Math.floor(x0/terrainCell)+half;
    ranges[q+1]=Math.floor(x1/terrainCell)+half;
    ranges[q+2]=Math.floor(z0/terrainCell)+half;
    ranges[q+3]=Math.floor(z1/terrainCell)+half;
  }
  return ranges.buffer;
}

// Count, prefix-sum, then fill backwards. Codes in each cell end up in
// original triangle order, preserving the tie-break on shared edges.
export function terrainIndex(buffer,transfer){
  const ranges=new Uint8Array(buffer),offsets=new Uint32Array(span*span+1);
  for(let q=0;q<ranges.length;q+=4){
    for(let i=ranges[q];i<=ranges[q+1];i++)
      for(let j=ranges[q+2];j<=ranges[q+3];j++)offsets[i*span+j]++;
  }
  for(let i=1;i<offsets.length;i++)offsets[i]+=offsets[i-1];
  const codes=new Uint32Array(offsets[offsets.length-1]);
  for(let q=ranges.length-4;q>=0;q-=4){
    for(let i=ranges[q];i<=ranges[q+1];i++)
      for(let j=ranges[q+2];j<=ranges[q+3];j++)codes[--offsets[i*span+j]]=q/4*3;
  }
  transfer.push(offsets.buffer,codes.buffer);
  return {offsets,codes,count:ranges.length/4*3};
}

export function terrainRow({offsets,codes},x,z){
  if(x< -half||x>=half||z< -half||z>=half)return;
  const i=(x+half)*span+z+half;
  if(offsets[i]<offsets[i+1])return codes.subarray(offsets[i],offsets[i+1]);
}
