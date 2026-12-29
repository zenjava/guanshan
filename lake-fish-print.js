// Orthographic side view for the fish book. Project the school geometry
// once per species instead of creating renderers or drawing 20 live views.
const width=184,height=90,scale=width*.92;
const {ceil,floor,min,max,abs,sqrt}=Math;
export function fishPrints(model){
  const cache=new Map();
  let context,pixels,z;
  function print(f){
    if(cache.has(f.id))return cache.get(f.id);
    if(!context){
      const canvas=document.createElement('canvas');
      canvas.width=width;canvas.height=height;
      context=canvas.getContext('2d');
      pixels=context.createImageData(width,height);
      z=new Float32Array(width*height);
    }
    const g=model(f),tri=g.index.array,{position,color,normal}=g.attributes;
    const p=position.array,c=color.array,n=normal.array;
    const xy=new Float32Array(p.length),ink=new Float32Array(p.length);
    for(let i=0;i<p.length;i+=3){
      xy[i]=width*.5-p[i+2]*scale;
      xy[i+1]=height*.52-p[i+1]*scale;
      xy[i+2]=p[i];
      const light=.65+.6*abs(n[i])+.37*n[i+1]+.09*n[i+2];
      for(let j=i;j<i+3;j++)ink[j]=min(255,260*sqrt(max(0,c[j]*light)));
    }
    z.fill(-Infinity);
    const rgba=pixels.data;
    rgba.fill(0);
    for(let i=0;i<tri.length;i+=3){
      const a=3*tri[i],b=3*tri[i+1],d=3*tri[i+2];
      const ax=xy[a],ay=xy[a+1],bx=xy[b],by=xy[b+1],dx=xy[d],dy=xy[d+1];
      const det=(by-dy)*(ax-dx)+(dx-bx)*(ay-dy);
      if(abs(det)<1e-6)continue;
      const x0=max(0,ceil(min(ax,bx,dx))),x1=min(width-1,floor(max(ax,bx,dx)));
      const y0=max(0,ceil(min(ay,by,dy))),y1=min(height-1,floor(max(ay,by,dy)));
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const u=((by-dy)*(x-dx)+(dx-bx)*(y-dy))/det;
        const v=((dy-ay)*(x-dx)+(ax-dx)*(y-dy))/det;
        const w=1-u-v;
        if(min(u,v,w)<-.00001)continue;
        const depth=u*xy[a+2]+v*xy[b+2]+w*xy[d+2],k=y*width+x;
        if(depth<=z[k])continue;
        z[k]=depth;
        for(let j=0;j<3;j++)rgba[4*k+j]=ink[a+j]*u+ink[b+j]*v+ink[d+j]*w;
        rgba[4*k+3]=255;
      }
    }
    context.putImageData(pixels,0,0);
    const src=context.canvas.toDataURL();
    cache.set(f.id,src);
    return src;
  }
  return print;
}
