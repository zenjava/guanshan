import {fft} from './spectral-fft.js';
import {waveModes,waveSeed} from './spectral-modes.js';

const patches = [
  {size:128,length:1440,range:6.4,chop:1.38},
  {size:128,length:200,range:1.85,chop:1.64},
  {size:128,length:38,range:.27,chop:1.05},
  {size:64,length:6.7,range:.08,chop:.86},
];
const frameRate=30;
const tileWidth=130;
export const atlasWidth=2*tileWidth;
export const waveTiles=patches.map(({size,length,range},i)=>[
  tileWidth*(i%2)+1.5, tileWidth*(i>>1)+1.5, size/length,range,
]);
const positiveMod=(v,n)=>((v%n)+n)%n;
const mix=(a,b,u)=>a+(b-a)*u;
const encode=v=>Math.max(0,Math.min(255,Math.round(128+126*v)));

function cascade(config){
  const {size:n,length}=config;
  const transform=fft(n);
  const count=n*n;
  const floatGrid=()=>new Float32Array(count);
  const height=floatGrid(),dx=floatGrid(),dz=floatGrid(),spare=floatGrid();
  const pairs=Array.from({length:count},(_,j)=>((n-j%n)%n)+((n-Math.floor(j/n))%n)*n);
  const right=Array.from({length:count},(_,j)=>j%n===n-1?j-n+1:j+1);
  const left=Array.from({length:count},(_,j)=>j%n===0?j+n-1:j-1);
  const below=Array.from({length:count},(_,j)=>(j+n)%count);
  const above=Array.from({length:count},(_,j)=>(j+count-n)%count);
  return {
    modes:[],
    render(time,out,atlas,id){
      height.fill(0);dx.fill(0);dz.fill(0);spare.fill(0);
      for(const {j,omega,amp,phase,u,v} of this.modes){
        const theta=phase-time*omega,real=amp*Math.cos(theta),imag=amp*Math.sin(theta);
        dz[j]-=imag*config.chop*v;spare[j]+=real*config.chop*v;
        const p=pairs[j],fac=config.chop*u;
        height[j]+=real*(1-fac)*.5;dx[j]+=imag*(1-fac)*.5;
        height[p]+=real*(1+fac)*.5;dx[p]-=imag*(1+fac)*.5;
      }
      transform(height,dx);
      transform(dz,spare);
      out.set(height);

      // Periodic padding allows linear filtering across each tile's seam.
      const x0=(id%2)*tileWidth,y0=(id>>1)*tileWidth;
      const du=n/(2*length);
      for(let row=-1;row<=n;row++)for(let col=-1;col<=n;col++){
        const j=((row+n)%n)*n+(col+n)%n;
        const w=left[j],e=right[j],a=above[j],b=below[j];
        const xX=1+(dx[e]-dx[w])*du,zX=(dz[e]-dz[w])*du;
        const xZ=(dx[b]-dx[a])*du,zZ=1+(dz[b]-dz[a])*du;
        const jacobian=xX*zZ-zX*xZ;
        const slopeX=(height[e]-height[w])*du,slopeZ=(height[b]-height[a])*du;
        const inv=1/Math.max(.34,jacobian);
        const pixel=4*((y0+row+1)*atlasWidth+x0+col+1);
        atlas[pixel]=encode(height[j]/config.range);
        atlas[pixel+1]=encode((slopeZ*zX-slopeX*zZ)*inv*1.92);
        atlas[pixel+2]=encode((slopeX*xZ-slopeZ*xX)*inv*1.92);
        atlas[pixel+3]=encode(2*(1-jacobian));
      }
    }
  };
}

function frame(){
  return {
    index:-1,revision:0,
    heights:patches.map(({size})=>new Float32Array(size*size)),
    atlas:new Uint8Array(atlasWidth*atlasWidth*4),
  };
}

export function spectralField(){
  const cascades=patches.map(cascade);
  let frames=[frame(),frame()];
  let blend=0,revision=0;
  return {
    configure(record,preset){
      let variance=0;
      cascades.forEach((c,i)=>{
        const {size,length}=patches[i];
        const spectrum=waveModes(size,length,i,record,waveSeed(1982+preset*15+i));
        c.modes=spectrum.modes;
        variance+=spectrum.variance;
      });
      frames.forEach(f=>{f.index=-1});
      return 4*Math.sqrt(variance);
    },
    at(time){
      const pos=time*frameRate;
      const index=Math.floor(pos);
      if(frames[1].index===index)frames=[frames[1],frames[0]];
      for(let i=0;i<2;i++){
        const f=frames[i];
        if(f.index===index+i)continue;
        f.index=index+i;
        f.revision=++revision;
        cascades.forEach((c,j)=>c.render(f.index/frameRate,f.heights[j],f.atlas,j));
      }
      blend=pos-index;
      return {frames,blend};
    },
    sample(e,s){
      let height=0,dx=0,dz=0,vy=0;
      for(const [i,{size:n,length}] of patches.entries()){
        const scale=n/length;
        const x=e*scale,z=s*scale;
        const ix=Math.floor(x),iz=Math.floor(z),u=x-ix,v=z-iz;
        const a=positiveMod(ix,n),b=(a+1)%n,c=positiveMod(iz,n)*n,d=(c+n)%(n*n);
        const before=frames[0].heights[i],after=frames[1].heights[i];
        const h0=mix(mix(before[c+a],before[c+b],u),mix(before[d+a],before[d+b],u),v);
        const h1=mix(mix(after[c+a],after[c+b],u),mix(after[d+a],after[d+b],u),v);
        height+=mix(h0,h1,blend);
        vy+=(h1-h0)*frameRate;
        const h00=mix(before[c+a],after[c+a],blend),h10=mix(before[c+b],after[c+b],blend);
        const h01=mix(before[d+a],after[d+a],blend),h11=mix(before[d+b],after[d+b],blend);
        dx+=mix(h10-h00,h11-h01,v)*scale;
        dz+=mix(h01-h00,h11-h10,u)*scale;
      }
      return {height,dx,dz,vy};
    },
  };
}
