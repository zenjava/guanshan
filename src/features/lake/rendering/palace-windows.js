import * as T from 'three';

const tau=Math.PI*2;
// Both sides of every door reuse a single backlit paper screen. Raised
// jambs, mullions and horizontal rails are separate pieces of lacquerwork.
function silkScreen(){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=640;
  const c=canvas.getContext('2d');
  const light=c.createRadialGradient(253,291,18,256,321,385);
  light.addColorStop(0,'#ffdf9e');light.addColorStop(.48,'#efaa65');
  light.addColorStop(.87,'#99502d');light.addColorStop(1,'#612921');
  c.fillStyle=light;c.fillRect(0,0,512,640);
  const lattice=new Path2D();
  for(let ix=-1;ix<=8;ix++)for(let iy=-1;iy<=10;iy++){
    const x=ix*64+32,y=iy*64+32;
    lattice.moveTo(x-32,y-13);lattice.lineTo(x-12,y-13);
    lattice.lineTo(x-12,y-32);
    lattice.moveTo(x+32,y-13);lattice.lineTo(x+12,y-13);lattice.lineTo(x+12,y-32);
    lattice.moveTo(x-32,y+13);lattice.lineTo(x-12,y+13);lattice.lineTo(x-12,y+32);
    lattice.moveTo(x+32,y+13);lattice.lineTo(x+12,y+13);lattice.lineTo(x+12,y+32);
    lattice.moveTo(x-12,y-13);lattice.lineTo(x+12,y+13);
    lattice.moveTo(x-12,y+13);lattice.lineTo(x+12,y-13);
  }
  function gild(path,w=5){
    c.strokeStyle='#411e22';c.lineWidth=w;c.stroke(path);
    c.save();c.translate(-.8,-1.2);c.strokeStyle='#9c5129';c.lineWidth=w*.39;c.stroke(path);
    c.restore();
  }
  c.shadowColor='#461a19c0';c.shadowBlur=8;gild(lattice,5);
  c.shadowBlur=0;
  for(let k=0;k<3;k++){
    const b=6+k*7;
    c.lineWidth=k===1?3:8;c.strokeStyle=k===1?'#dd9d4e':'#381f24';
    c.strokeRect(b,b,512-2*b,640-2*b);
  }
  c.translate(256,320);
  const circle=(r,tint)=>{c.fillStyle=tint;c.beginPath();c.arc(0,0,r,0,tau);c.fill()};
  circle(132,'#371c22');circle(125,'#bb753b');circle(121,'#191f28');
  circle(107,'#c27837');circle(104,'#ffcb80');
  const curve=new Path2D();
  curve.moveTo(0,-99);curve.bezierCurveTo(-48,-54,0,-32,0,-15);
  curve.bezierCurveTo(0,-32,48,-54,0,-99);curve.closePath();
  const paper=c.createLinearGradient(0,-95,0,-31);
  paper.addColorStop(0,'#ffe6a1');paper.addColorStop(1,'#cd6339');
  for(let i=0;i<10;i++){
    c.fillStyle=paper;c.fill(curve);gild(curve,5);
    c.fillStyle='#e4ae5b';c.fillRect(-4,-118,8,8);
    c.rotate(tau/10);
  }
  circle(32,'#46252a');circle(24,'#b68243');circle(19,'#1a7371');circle(9,'#88edd0');
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

export function palaceWindows(root){
  const vertices=[],uv=[],index=[];
  function insert(x,y,z,w,h,side){
    for(const face of [-1,1]){
      const k=vertices.length/3;
      for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        const horizontal=i*w*.5,depth=.103*face;
        vertices.push(x+(side?depth:horizontal),y+j*h*.5,z+(side?horizontal:depth));
        uv.push((i+1)*.5,(j+1)*.5);
      }
      index.push(k,k+1,k+2,k,k+2,k+3);
    }
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);
    const m=new T.Mesh(g,new T.MeshBasicMaterial({map:silkScreen(),side:T.DoubleSide}));
    m.name='龙宫 · 回纹花窗与团莲绢灯';root.add(m);
  }
  return {insert,finish};
}
