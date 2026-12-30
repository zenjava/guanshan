// Offline relief for the ski world. Regenerate with tools/alpine-source.sh,
// then GOMAXPROCS=1 node tools/pack-alpine.cjs. No fetch, triangulation,
// displacement-map reads or long shadow rays on the player's render loop.
const fs=require('node:fs'),zlib=require('node:zlib'),{execFileSync}=require('node:child_process');
const readAlps=require('./alpine-dem.cjs');
const {abs,round,max,min,floor,sin,cos,sqrt}=Math;
const clamp=t=>min(1,max(0,t));
const blend=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,t)=>(t=clamp((t-a)/(b-a)),t*t*(3-2*t));
const higher=(a,b,r)=>max(a,b)+max(0,r-abs(a-b))**2/(4*r);
const model=require('esbuild').buildSync({
  stdin:{contents:"export {createSnowRoute} from './src/features/snow/domain/snow-route.js';export {apronBounds} from './src/features/snow/rendering/snow-terrain-ground.js';",
    resolveDir:process.cwd()},bundle:true,write:false,platform:'node',external:['three']
}).outputFiles[0].text;
const mod={exports:{}};
new Function('module','require',model)(mod,require);
const route=mod.exports.createSnowRoute(),apron=mod.exports.apronBounds;
const tile=256,tiles=7,step=10,N=tile*tiles,S=N+1,L=S*S;
const x0=-8960,z0=-11060;
const X=i=>x0+i*step,Z=j=>z0+j*step;
const height=new Float32Array(L),exposure=new Uint8Array(L);
const {at,dx,dz}=readAlps();

function hash(x,z){
  let h=Math.imul(x,0x7de1abcd)^Math.imul(z,0x76ab2197);
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/2147483648-1;
}
function noise(x,z){
  const i=floor(x),j=floor(z);
  let u=x-i,v=z-j;
  u*=u*(3-2*u);v*=v*(3-2*v);
  return blend(blend(hash(i,j),hash(i+1,j),u),blend(hash(i,j+1),hash(i+1,j+1),u),v);
}
const L0=(apron.left-x0)/step,R0=(apron.right-x0)/step;
const F0=(apron.front-z0)/step,B0=(apron.back-z0)/step;
const within=(u,v)=>u>=L0&&u<=R0&&v>=F0&&v<=B0;

// A southeast-facing window across the Chamonix valley. The scale and
// orientation are composed for the fictional course. Closer buttresses use
// smaller, independently oriented surveys to give a second and third plane.
function elevation(x,z){
  const u=max(0,apron.left-x,x-apron.right);
  const v=max(0,apron.front-z,z-apron.back);
  const outside=sqrt(u*u+v*v);
  if(!outside)return route.valley(x,z);
  const ax=abs(x);
  const X=x+1320,Z=z+6540;
  const east=(-.765*X-.644*Z)/.729,north=(.644*X-.765*Z)/.729;
  const p=at(3206+east/dx,455+north/dz);
  let h=(p-1255)*.752;
  // Shape a low col below the terminus. The pistes remain exactly intact.
  const bench=clamp((z+4460)/4680);
  const bed=155+1240*bench;
  const shift=noise(x*.0012,z*.0016);
  let floorH=107+1060*bench+132*shift+75*noise(x*.0035,z*.0036);
  if(z>1100){
    const w=z-3280;
    const back=at(3027+(.908*x-.418*w)/(dx*.65),581+(.418*x+.908*w)/(dz*.65));
    h=blend(h,higher(h,(back-1550)*.784,136),ease(1100,2710,z));
  }
  if(ax>740&&ax<5830&&z>-7160&&z<2740){
    const west=x<0;
    const s=west?.402:.437,dx0=ax-(west?2320:2520),dz0=z+(west?2930:1730);
    const col=west?3468+(.625*dx0-.781*dz0)/(dx*s):3567+(.276*dx0+.961*dz0)/(dx*s);
    const row=west?250+(.781*dx0+.625*dz0)/(dz*s):465+(-.961*dx0+.276*dz0)/(dz*s);
    const side=at(col,row);
    const crest=bed+110+s*(side-(west?2200:2410))+.047*dx0;
    const rise=ease(760,2060,ax+109*shift)*ease(5830,4390,ax)*ease(-7160,-4960,z)*ease(2740,1200,z);
    h=higher(h,blend(floorH-194,crest,rise),87);
  }
  if(z< -7440||ax>5340){
    const k=max(ease(5340,8150,ax),ease(-7440,-9350,z));
    const w=x+2832,front=z+9750;
    const coast=at(3318+(.82*w+.572*front)/(.57*dx),448+(-.572*w+.82*front)/(.57*dz));
    const far=405+max(0,coast-1200)*.52+166*shift;
    h=higher(h,blend(floorH-305,far,k),107);
  }
  h=higher(floorH,h,180);
  // The seam follows the existing 10 m perimeter exactly. Shoulders rise
  // gradually into massive fluted rock, not an artificial cylindrical wall.
  if(outside<911){
    const benchY=route.valley(x,z);
    const rib=abs(noise(.004*x+.011*z,.005*z-.002*x+shift));
    const mantle=benchY+ease(0,224,outside)*(75-148*rib+77*shift);
    h=blend(mantle,h,ease(0,911,outside));
  }
  return h;
}

const raw=new Float32Array(L);
for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)raw[j*S+i]=elevation(X(i),Z(j));
// Reconstruct crest lines and side spurs below the native DSM spacing.
// Avoid raising the floor of a glacier with the same detail as a vertical wall.
for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
  const k=j*S+i;
  let h=raw[k];
  if(!within(i,j)&&i>1&&j>1&&i<N-1&&j<N-1){
    const gx=(raw[k+2]-raw[k-2])*.025,gz=(raw[k+2*S]-raw[k-2*S])*.025;
    const slope=sqrt(gx*gx+gz*gz);
    const curve=4*h-raw[k+2]-raw[k-2]-raw[k+2*S]-raw[k-2*S];
    const t=.157*i+.099*j,f=.22*j-.051*i;
    const ribs=.35-abs(noise(t+.0038*h,f+.0032*h))+.15*noise(.371*i,.59*j);
    h+=min(11,max(-9,.194*curve))+(.38+min(1.4,slope)*9.7)*ribs;
  }
  height[k]=h;
}

// Offline sweep from the same direction as env.sun. A first envelope
// follows the actual solar elevation; a second, shallower one estimates
// the open sky. Keeping the two distinct preserves cold reflected light
// when faces fall into the shadow of their neighbours.
const sun={x:.52,y:.61,z:-.59};
const invLight=1/Math.hypot(sun.x,sun.y,sun.z);
const tilt=-sun.x/sun.z,drop=-step*sun.y/sun.z;
const rays=new Float32Array(S),rises=new Float32Array(S);
const image=Buffer.alloc(3*S*S);
const byte=f=>Math.round(255*clamp(f));
function normal(k){
  const gx=(height[k-1]-height[k+1])*.05;
  const gz=(height[k-S]-height[k+S])*.05;
  const n=1/sqrt(1+gx*gx+gz*gz);
  return [gx*n,n,gz*n];
}
for(let j=0;j<=N;j++){
  for(let i=0;i<=N;i++){
    const k=j*S+i,h=height[k];
    // Read next-row intersections before overwriting the current one.
    const beam=j&&i<N?blend(rays[i],rays[i+1],tilt)-drop:h-100;
    const shelf=j&&i<N?blend(rises[i],rises[i+1],tilt)-drop*.392:h;
    rays[i]=max(beam,h);rises[i]=max(shelf,h);
    const q=(min(N-7,max(7,j))*S)+min(N-7,max(7,i));
    const [nx,ny,nz]=normal(q);
    const direct=max(0,(nx*sun.x+ny*sun.y+nz*sun.z)*invLight);
    const visibility=ease(-7,3,h-beam);
    const cavity=(4*height[q]-height[q-7]-height[q+7]-height[q-S*7]-height[q+S*7])*.0032;
    const shelter=1-1/(1+max(0,shelf-h)*.023);
    exposure[k]=byte(.5+cavity);
    image[k*3]=byte(ny);
    image[k*3+1]=byte(direct*visibility);
    image[k*3+2]=byte(.674+.79*cavity-.32*shelter);
  }
}
const layer=Buffer.concat([Buffer.from('P6\n'+S+' '+S+'\n255\n'),image]);
const packed=execFileSync(process.env.CWEBP||'/opt/homebrew/bin/cwebp',
  ['-quiet','-q','93','-m','3','-o','-','--','-'],{input:layer,maxBuffer:16*1024*1024});
fs.writeFileSync('assets/alpine-sun-n.webp',packed);

// Only retain a sample where the error is visible from the run or required
// to close a neighbour. Decisions propagate from short edges to long ones;
// both sides of every diamond use the same diagonal and split decision.
const split=new Uint8Array(L),tolerance=new Float32Array(L);
for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
  const x=X(i),z=Z(j),k=j*S+i;
  const d=max(0,abs(x)-171),e=max(0,-4280-z,z-115);
  const r=sqrt(d*d+e*e);
  tolerance[k]=.44+.00218*r+.00000016*r*r;
  if(i>=L0-1&&i<=R0+1&&j>=F0-1&&j<=B0+1&&
     (abs(i-L0)<=1||abs(i-R0)<=1||abs(j-F0)<=1||abs(j-B0)<=1))split[k]=1;
}
function error(k,t){
  return abs(height[k]-.5*(height[k+t]+height[k-t]))>tolerance[k];
}
for(let d=1;d<tile;d*=2){
  const z=d*S,span=2*d;
  for(let j=0;j<=N;j+=d){
    const horizontal=(j&d)===0;
    for(let i=horizontal?d:0;i<=N;i+=span){
      const k=j*S+i,t=horizontal?d:z,b=(z+d)>>1,c=(z-d)>>1;
      if(split[k]||d>=16||error(k,t)||d>1&&(
        (j&&i&&split[k-b])||(j&&i<N&&split[k-c])||
        (j<N&&i&&split[k+c])||(j<N&&i<N&&split[k+b])))split[k]=1;
    }
  }
  for(let j=d;j<N;j+=span)for(let i=d;i<N;i+=span){
    const k=j*S+i;
    if(split[k]||d>=16||split[k-d]||split[k+d]||split[k-z]||split[k+z]||
        error(k,z+d)||error(k,z-d))split[k]=1;
  }
}

const header=new Int32Array([0x534d4131,0,S,x0,z0,step]);
const out=[Buffer.from(header.buffer)];
let total=0,vertices=0;
const ids=new Uint32Array(L);
for(let row=0;row<tiles;row++)for(let col=0;col<tiles;col++){
  const pos=[],attr=[],faces=[],touched=[];
  function vertex(k){
    if(ids[k])return ids[k]-1;
    const j=floor(k/S),i=k-j*S;
    if(!Number.isFinite(height[k])||abs(height[k])>=4096)throw Error('Invalid height '+i+' '+j+' '+height[k]);
    pos.push(X(i),round(height[k]*8),Z(j));
    const q=min(N-1,max(1,j))*S+min(N-1,max(1,i));
    const [x,y,z]=normal(q);
    attr.push(round(x*127),round(y*127),round(z*127),exposure[k]-128);
    ids[k]=touched.push(k);
    return ids[k]-1;
  }
  function polygon(a,b,c){
    const m=(a+b)>>1;
    // At the last diagonal the midpoint lies between grid samples.
    if(!((a^b)&1)&&!(((a%S)^(b%S))&1)&&split[m]){
      polygon(c,a,m);
      polygon(b,c,m);
      return;
    }
    const x=(a%S+b%S+c%S)/3,z=(floor(a/S)+floor(b/S)+floor(c/S))/3;
    if(!within(x,z))faces.push(vertex(a),vertex(b),vertex(c));
  }
  const a=(row*S+col)*tile,b=a+tile,c=a+tile*S,d=c+tile;
  polygon(a,d,b);polygon(d,a,c);
  if(!faces.length)continue;
  if(touched.length>65535)throw Error('Exceeded 16 bit index');
  const arrays=[new Uint32Array([touched.length,faces.length]),
    new Int16Array(pos),new Int8Array(attr),new Uint16Array(faces)];
  if((touched.length+faces.length)%2)arrays.push(new Uint16Array(1));
  out.push(...arrays.map(a=>Buffer.from(a.buffer)));
  vertices+=touched.length;total+=faces.length/3;header[1]++;
  for(const k of touched)ids[k]=0;
}
const bytes=zlib.gzipSync(Buffer.concat(out),{level:6});
fs.writeFileSync('assets/alpine.gz',bytes);
console.log({tiles:header[1],vertices,triangles:total,packed:bytes.length,light:packed.length});
