import * as T from 'three';
import {peachFlower,peachBud,peachPetalMap} from './spring-peach-flower.js';
import {randomStream} from '../domain/spring-blossom-plots.js';

const {cos,sin,PI,floor,ceil,max,min,sqrt}=Math;
function sheet(size) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  return canvas.getContext('2d');
}

// Bake the same flowers used on the low spurs into small views of individual
// blooms. A local depth buffer keeps the five curved petals, stamens and
// calyx in their actual order at each inclination. No GPU readback or render
// target is needed to assemble the distant sprays.
function impressions(r){
  const map=peachPetalMap().image, S=map.width;
  const ink=map.getContext('2d').getImageData(0,0,S,S).data;
  const n=72, buffer=new Float32Array(n*n);
  function stamp(tilt,opening,bud){
    const c=sheet(n),im=c.createImageData(n,n),pixels=im.data;
    const points=[],index=[],q=n*(bud?.21:.385);
    const batch={index,put(p,col,u=0,v=0){
      points.push({x:n*.5+q*p.x,y:n*.5-q*p.y,z:q*p.z,nx:0,ny:0,nz:0,
        red:sqrt(col.r),green:sqrt(col.g),blue:sqrt(col.b),u:(S-1)*u,v:(S-1)*(1-v)});
      return points.length-1;
    }};
    (bud?peachBud:peachFlower)(batch,new T.Vector3(),new T.Vector3(sin(tilt),0,cos(tilt)),
      1,r,{opening,detail:'atlas'});
    // Area-weighted normals let the pale petal turn away from the sky
    // gradually. Leave some transmission on the underside of a flower.
    for(let k=0;k<index.length;k+=3){
      const a=points[index[k]],b=points[index[k+1]],d=points[index[k+2]];
      const bx=b.x-a.x,by=b.y-a.y,bz=b.z-a.z,dx=d.x-a.x,dy=d.y-a.y,dz=d.z-a.z;
      const nx=by*dz-bz*dy,ny=bz*dx-bx*dz,nz=bx*dy-by*dx;
      for(let j=0;j<3;j++){
        const p=points[index[k+j]];
        p.nx+=nx;p.ny+=ny;p.nz+=nz;
      }
    }
    for(const p of points){
      const dot=(-.36*p.nx-.58*p.ny+.73*p.nz)*(p.nz>0?1:-1);
      const sky=dot/max(.0001,sqrt(p.nx*p.nx+p.ny*p.ny+p.nz*p.nz));
      const light=.875+.168*max(0,sky)+.069*max(0,-sky);
      p.red*=light;p.green*=light;p.blue*=light;
    }
    buffer.fill(-Infinity);
    for(let k=0;k<index.length;k+=3){
      const a=points[index[k]],b=points[index[k+1]],d=points[index[k+2]];
      const bx=b.x-a.x,by=b.y-a.y,dx=d.x-a.x,dy=d.y-a.y,det=bx*dy-by*dx;
      if(Math.abs(det)<.0001)continue;
      const x0=max(0,floor(min(a.x,b.x,d.x))),x1=min(n-1,ceil(max(a.x,b.x,d.x)));
      const y0=max(0,floor(min(a.y,b.y,d.y))),y1=min(n-1,ceil(max(a.y,b.y,d.y)));
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const i=y*n+x,px=x+.5-a.x,py=y+.5-a.y;
        const v=(px*dy-py*dx)/det,w=(py*bx-px*by)/det,u=1-v-w;
        if(u<0||v<0||w<0)continue;
        const z=u*a.z+v*b.z+w*d.z;
        if(z<buffer[i])continue;
        buffer[i]=z;
        const col=floor(.5+u*a.u+v*b.u+w*d.u),row=floor(.5+u*a.v+v*b.v+w*d.v);
        const src=4*(row*S+col);
        pixels[4*i]=ink[src]*(u*a.red+v*b.red+w*d.red);
        pixels[4*i+1]=ink[src+1]*(u*a.green+v*b.green+w*d.green);
        pixels[4*i+2]=ink[src+2]*(u*a.blue+v*b.blue+w*d.blue);
        pixels[4*i+3]=255;
      }
    }
    c.putImageData(im,0,0);
    const shadow=sheet(n);
    shadow.drawImage(c.canvas,0,0);
    shadow.globalCompositeOperation='source-atop';
    shadow.fillStyle='rgba(102,28,52,.22)';shadow.fillRect(0,0,n,n);
    return {sun:c.canvas,shade:shadow.canvas};
  }
  return {
    open:Array.from({length:14},(_,i)=>stamp(.053+i*.065,r(.8,1),false)),
    side:[.91,1.04,1.26,1.37,1.54,1.81,2.28,2.72].map(t=>stamp(t,r(.49,.93),false)),
    bud:Array.from({length:4},()=>stamp(r(.72,1.46),r(.1,.72),true))
  };
}

function youngLeaf(c,x,y,a,h,r){
  c.save();c.translate(x,y);c.rotate(a);
  c.beginPath();c.moveTo(0,0);
  c.bezierCurveTo(.22*h,-.094*h,.48*h,-.19*h,h,-.085*h);
  c.bezierCurveTo(.44*h,.062*h,.46*h,.168*h,0,0);
  c.fillStyle=r()<.5?'#8e9545':'#79914b';c.fill();
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.47*h,.025*h,h,-.085*h);
  c.lineWidth=.77;c.strokeStyle='#b3ae66';c.stroke();c.restore();
}

// Endpoints of the main forks, expressed in shoot coordinates (base to tip,
// left to right, bottom to top). Keep the three silhouettes distinct even
// after the small branches disappear into the last few mip levels.
const outlines=[
  [[.09,.2,.4],[.25,.84,.52],[.33,.2,.76],[.51,.65,.83],[.7,.15,.85]],
  [[.11,.78,.4],[.22,.13,.54],[.35,.71,.82],[.45,.35,.9],[.61,.87,.71]],
  [[.08,.21,.52],[.16,.83,.55],[.32,.32,.82],[.45,.84,.68],[.66,.76,.88]]
];

function curvedShoot([x,y],endX,endY,r){
  const ax=endX-x,ay=endY-y,arc=r(-.33,.33),curl=r(-.27,.27);
  const safe=k=>max(19,min(365,k));
  const u=safe(x+ax*.29-ay*arc),v=safe(y+ay*.29+ax*arc);
  const p=safe(x+ax*.73-ay*curl),s=safe(y+ay*.73+ax*curl);
  return t=>{
    const f=1-t,a=f*f*f,b=3*t*f*f,c=3*t*t*f,d=t*t*t;
    return [x*a+u*b+p*c+endX*d,y*a+v*b+s*c+endY*d];
  };
}

// A fruiting shoot turns aside from its parent, or forks again at its tip.
// Try a second direction instead of clipping blossoms to the cell edges.
function fork(parent,t,length,turn,r){
  const root=parent(t),[x,y]=root,[a,b]=parent(t+.012);
  const heading=Math.atan2(b-y,a-x);
  for(const delta of [turn,-turn,turn*.29]){
    const u=x+length*cos(heading+delta),v=y+length*sin(heading+delta);
    if(min(u,v-8,384-u,384-v)>21)return curvedShoot(root,u,v,r);
  }
  const aim=Math.atan2(171-y,192-x)+r(-.64,.64);
  return curvedShoot(root,x+length*cos(aim),y+length*sin(aim),r);
}

// Nine views of fruiting shoots. The centre follows the wood in the branch
// builder. Blossom bases sit on the shoot, often paired about a single node.
// The denser rows include secondary growth to keep the aerial silhouette open.
export function peachSprayMap(){
  const S=384,c=sheet(S*3),r=randomStream(6132589),stamps=impressions(randomStream(518307));
  for(let tile=0;tile<9;tile++){
    const row=floor(tile/3),col=tile%3;
    const flowerSize=[33,26,21][row];
    const curve=[-.12,.045,.15][col];
    const trunk=t=>[S*(.5+curve*t*t+.037*sin(4.3*t)),S-4-(S-18)*t];
    const flowers=[];
    c.save();c.translate(col*S,row*S);c.beginPath();c.rect(3,3,S-6,S-6);c.clip();c.lineCap='round';
    function twig(at,w,count,spacing,depth){
      const n=w>2.1?12:6;
      for(let i=0;i<n;i++){
        const a=at(i/n),b=at((i+1)/n),rad=w*(1-.79*i/n);
        c.beginPath();c.moveTo(...a);c.lineTo(...b);
        c.strokeStyle=i<8?'#6b3831':'#934d3e';c.lineWidth=rad;c.stroke();
        c.beginPath();c.moveTo(a[0]+rad*.15,a[1]);c.lineTo(b[0]+rad*.17,b[1]);
        c.lineWidth=.27*rad;c.strokeStyle='#a46751';c.stroke();
      }
      const first=r(.068,.29),shade=r(-.15,.19)+.54-depth*.58;
      for(let i=0;i<count;i++){
        const t=first+(.968-first)*Math.pow((i+r(.01,.99))/count,r(.75,1.15));
        const [x,y]=at(t),[u,v]=at(t+.01),heading=Math.atan2(v-y,u-x);
        const side=i%2?1:-1;
        if(r()<.224){
          const length=min(r(.65,1.42)*flowerSize,x-7,S-x-7,y-15,S-y-7);
          if(length>.38*flowerSize)youngLeaf(c,x,y,heading+side*r(.21,.91),length,r);
        }
        const pair=r()<spacing;
        for(let j=0;j<(pair?2:1);j++){
          const bud=r()<.084+.18*max(0,3*t-2);
          const bank=bud?stamps.bud:r()<.24?stamps.side:stamps.open;
          const a=heading+(j?-side:side)*r(.7,1.87);
          const d=flowerSize*r(.78,1.21)*(bud?.56:1);
          const b=bud?.075:r(.061,row?.292:.208);
          const px=x+b*d*cos(a),py=y+b*d*sin(a);
          if(min(px,py-8,S-px,S-py)<d*.49+7)continue;
          c.beginPath();c.moveTo(x,y);c.lineTo(px,py);
          c.lineWidth=row===2?1.05:1.65;c.strokeStyle='#873f38';c.stroke();
          const view=bank[floor(r()*bank.length)];
          const stamp=r()<shade?view.shade:view.sun;
          flowers.push({px,py,d,a,depth:depth+r(-.29,.3),stamp});
        }
      }
    }
    twig(trunk,[6.3,5.25,4.6][row],14,.46,.44);
    for(const [t,x,y] of outlines[col]){
      const root=trunk(t+r(-.024,.025)),depth=r(.17,.91);
      const arm=curvedShoot(root,S*x+r(-13,13),S*(1-y)+r(-16,16),r);
      twig(arm,r(2.71,4.1),floor(r(6,11)),.47,depth);
      const branches=row===0?2:row===1?4:5;
      for(let j=0;j<branches;j++){
        const h=.105+.717*(j+r(.05,.95))/branches;
        const turn=(j%2?1:-1)*r(.28,1.45);
        const lateral=fork(arm,h,r(62,131),turn,r);
        const light=depth+r(-.19,.27);
        twig(lateral,r(1.45,2.59),floor(r(6,11)),r(.38,.82),light);
        if(row===2||row===1&&r()<.44){
          const sprig=fork(lateral,r(.33,.8),r(34,82),r(.33,1.32)*(r()<.5?-1:1),r);
          twig(sprig,r(1.1,1.63),floor(r(4,8)),.61,light+r(-.34,.31));
        }
      }
    }
    flowers.sort((a,b)=>a.depth-b.depth);
    for(const {px,py,d,a,depth,stamp} of flowers){
      c.save();c.translate(px,py);c.rotate(a);
      c.globalAlpha=min(1,.83+.21*depth);c.drawImage(stamp,-.5*d,-.5*d,d,d);c.restore();
    }
    c.restore();
  }
  const texture=new T.CanvasTexture(c.canvas);
  texture.name='桃花 · 近中远果枝';texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4;
  return texture;
}
