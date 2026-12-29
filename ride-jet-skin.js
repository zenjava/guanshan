import {CanvasTexture,SRGBColorSpace,MeshStandardMaterial,DoubleSide} from 'three';

// Paint in the same local X/Z coordinates as the shell. Adjacent elevators
// share this atlas so panel lines meet again when a control returns to neutral.
function livery(){
  if(typeof document==='undefined')return null;
  const size=2048,scale=size/16;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  ctx.fillStyle='#84929f';ctx.fillRect(0,0,size,size);
  ctx.setTransform(scale,0,0,-scale,size*.5,size*.5);
  ctx.lineJoin='round';
  const edge='#bfccd4',seal='#404f60',cut='#39424fb8',shine='#e0eef89e';
  const {PI,cos,sin}=Math;
  let seed=3789;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)>>>8)/16777216;
  function path(points,closed){
    ctx.beginPath();
    for(const [i,[x,z]] of points.entries())if(i)ctx.lineTo(x,z);else ctx.moveTo(x,z);
    if(closed)ctx.closePath();
  }
  function panel(points,fill,stroke,width=.012){
    path(points,true);ctx.fillStyle=fill;ctx.fill();
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
  }
  function line(points,color=cut,width=.013){
    path(points,false);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function seam(points,width=.012){
    ctx.save();ctx.translate(0,-.013);
    line(points,shine,width*.7);ctx.restore();
    line(points,cut,width);
  }
  function port(x,z,w,h){
    const r=Math.min(w,h)*.17;
    const pts=[[x-w+r,z-h],[x+w-r,z-h],[x+w,z-h+r],[x+w,z+h-r],
      [x+w-r,z+h],[x-w+r,z+h],[x-w,z+h-r],[x-w,z-h+r]];
    panel(pts,'#bcc7cf1d');seam([...pts,pts[0]]);
    for(const i of [-1,1])for(const j of [-1,1]){
      ctx.fillStyle=seal;ctx.fillRect(x+i*(w-.038),z+j*(h-.038),.016,.016);
    }
  }
  function fasteners(a,b,count){
    ctx.fillStyle='#344152a1';
    for(let j=1;j<count;j++){
      const t=j/count;
      ctx.fillRect(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.012,.014);
    }
  }
  function wingMark(x,z){
    // Original vermilion wing flash with a small gilt star.
    ctx.save();ctx.translate(x,z);ctx.globalAlpha=.91;
    for(const s of [-1,1]){
      panel([[s*.12,.072],[s*.76,.072],[s*.59,-.067],[s*.16,-.067]],'#ae3532','#dfa44b',.021);
      line([[s*.444,.018],[s*.632,.018]],'#f6ad57',.014);
    }
    const points=Array.from({length:10},(_,i)=>{
      const angle=i*PI/5,r=i%2?.17:.4;
      return [sin(angle)*r,cos(angle)*r];
    });
    panel(points,'#b3372f','#eda13c',.03);
    panel([[0,.11],[.038,.018],[.11,-.018],[.016,-.042],[0,-.114],[-.018,-.042],[-.11,-.018],[-.04,.014]],'#ffd483');
    ctx.restore();
  }
  // Soft blue-grey countershading with contrasting leading-edge tape.
  for(const sign of [-1,1]){
    ctx.save();ctx.scale(sign,1);
    panel([[0,8],[.73,5.52],[1.21,4.245],[.94,3.65],[.86,.1],[.62,-2],[0,-2]],'#748392');
    panel([[0,7.93],[.77,5.55],[1.31,4.03],[.46,5.2],[0,5.09]],'#617181');
    panel([[1.56,3.65],[6.43,-2.45],[6.45,-5.2],[4.47,-4.95],[4.21,-3.92],[3.95,-3.65],
      [3.08,-3.99],[2.18,-3.04],[2.18,-1.58],[1.56,-.74]],'#99a8b5');
    panel([[1.03,2.85],[2.05,1.61],[3,-.42],[2.94,-1.75],[1.92,-3.76],
      [1.26,-3.15],[1.26,-1.1],[.84,-.63]],'#7c8b9b');
    panel([[6.23,-3.55],[6.49,-4.49],[4.36,-5.51],[3.66,-4.86],
      [4.93,-2.32],[5.16,-2.17]],'#748594');
    panel([[0,-5.95],[2.32,-7.56],[3.62,-5.31],[3.13,-4.67],[2.23,-5.16],
      [2.04,-4.19],[1.8,-3.74],[.65,-3.74],[0,-4.39]],'#677581');
    const leading=[[0,7.9],[.72,5.52],[1.52,3.4],[2.2,2.2],[6.2,-3.04]];
    line(leading,'#566775',.38);line(leading,edge,.333);
    line(leading,'#d1d9de',.077);
    line([[6.14,-2.67],[6.14,-4.33]],edge,.10);
    line([[1.24,3.77],[1.87,2.42],[2.52,1.547],[2.73,1.54],[5.87,-2.58]],cut);
    seam([[0,5.16],[.32,5.16],[.48,5.28],[.72,5.27]]);
    seam([[0,4.95],[.53,4.95],[.875,4.29],[1.07,4.29]]);
    seam([[.88,4.34],[.95,3.77],[1.07,2.57],[1.54,1.93],[1.54,1.37],
      [1.8,1.04],[1.8,-.41],[1.95,-.63],[1.95,-3.78],[2.22,-4.12],[2.22,-5.95]]);
    seam([[.47,5.11],[.84,3.46],[.84,2.38],[.69,1.86],[.69,.77],[.73,.59],[.73,-1.29],
      [.56,-1.53],[.56,-2.21],[.68,-2.42],[.68,-4.72],[.49,-5.38]]);
    seam([[.69,1.75],[1.12,1.75],[1.42,1.35],[1.58,1.35],[2.03,.77],[2.6,1.48]]);
    seam([[.78,.42],[1.21,.42],[1.45,.08],[1.81,.08]]);
    seam([[1.03,-.67],[1.47,-.67],[1.8,-1.11],[1.8,-2.89],[1.6,-3.17],[1.6,-4.09],[.89,-4.09],[.89,-.87],[1.03,-.67]]);
    seam([[1.92,-3.52],[2.92,-2.27],[2.92,-1.09],[3.47,-.38]]);
    seam([[2.26,-4.05],[3.52,-2.51],[5.39,-1.74]]);
    seam([[3,-5.07],[3,-3.32],[4.79,-1.09]]);
    seam([[3.75,-4.06],[4.92,-2.54],[5.95,-2.93]]);
    seam([[4.35,-4.65],[5.07,-3.77],[5.39,-3.77],[5.96,-3.06]]);
    const inner=[[2.18,-6.29],[3.96,-4.06]],outer=[[4.41,-4.77],[6.03,-3.85]];
    for(const [a,b] of [inner,outer]){
      line([a,b],edge,.080);line([a,b],seal,.026);
      fasteners([a[0],a[1]+.1],[b[0],b[1]+.1],24);
      seam([[a[0],a[1]],[a[0],a[1]-.83]]);
      seam([[b[0],b[1]],[b[0],b[1]-.83]]);
    }
    fasteners([.798,-.84],[.798,-3.94],30);
    fasteners([1.88,-.68],[1.88,-3.82],30);
    for(let j=0;j<8;j++){
      const t=j*.44;
      line([[2.64+t,1.42-1.31*t],[2.52+t,1.16-1.31*t]],'#626d7b',.018);
    }
    for(const rect of [[1.24,-1.83,.213,.72],[1.17,-3.36,.198,.34],[1.13,1.12,.19,.28],
      [2.43,-1.52,.21,.42],[2.47,-3.96,.129,.24],[3.36,-3.63,.145,.28],[4.52,-3.4,.197,.18],[5.51,-3.58,.114,.114]])port(...rect);
    for(let j=0;j<15;j++){
      line([[1.059,-1.23-.087*j],[1.414,-1.18-.087*j]],j%2?'#33404f':'#40495a',.045);
    }
    for(const [x,z] of [[.94,3.06],[.97,.84],[1.31,-2.71],[2.51,-4.39]]){
      panel([[x-.082,z+.065],[x+.08,z+.065],[x,z-.078]],'#8e3424','#ffc865',.013);
      line([[x-.04,z+.029],[x+.036,z+.029]],'#f6b05b',.012);
      line([[x-.08,z-.105],[x+.08,z-.105]],seal,.013);
      line([[x-.055,z-.141],[x+.055,z-.141]],seal,.009);
    }
    wingMark(3.89,-2.095);
    ctx.restore();
  }
  for(const z of [.28,-1.76,-2.22,-3.71,-4.49,-5.42])seam([[-.65,z],[-.34,z],[-.25,z+.093],[.25,z+.093],[.34,z],[.65,z]]);
  port(0,-3.14,.362,.39);
  ctx.save();ctx.scale(-1,-1);
  // A small vector stencil keeps the digits consistent on every platform.
  const digits=[[-.19,-.12],[-.055,-.12],[-.055,.12],[-.19,.12],[-.19,-.12]];
  ctx.translate(0,3.14);
  line(digits,'#cad2d8',.038);
  line([[.18,-.12],[.05,-.12],[.05,.12],[.18,.12],[.18,.006],[.05,.006]],'#cad2d8',.038);
  ctx.restore();
  // Baked fine grain and panel wear. Build once on first selection.
  const grain=document.createElement('canvas');grain.width=grain.height=256;
  const g=grain.getContext('2d'),pixels=g.createImageData(256,256);
  for(let i=0;i<pixels.data.length;i+=4){
    const v=random();pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v>.5?240:19;
    pixels.data[i+3]=Math.abs(v-.5)*17;
  }
  g.putImageData(pixels,0,0);
  ctx.resetTransform();ctx.fillStyle=ctx.createPattern(grain,'repeat');ctx.fillRect(0,0,size,size);
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;map.anisotropy=4;
  return map;
}
export function jetSkin(){
  const map=livery();
  return new MeshStandardMaterial({name:'六代机 · 雾蓝蒙皮',map,bumpMap:map,bumpScale:.065,
    color:map?0xffffff:0x84929f,vertexColors:true,side:DoubleSide,roughness:.53,metalness:.275});
}
