import * as T from 'three';
import {hallZ, gateZ} from '../domain/palace.js';
import {court} from '../domain/palace-court.js';
const {sin,cos,PI}=Math,TAU=2*PI;

// The stone seams, brass borders and soft ambient occlusion are painted
// in floor metres once when diving. No shadow map is rendered per frame.
function pavement(){
  const canvas=document.createElement('canvas');
  canvas.width=1152;canvas.height=768;
  const c=canvas.getContext('2d');
  c.scale(canvas.width/18.6,canvas.height/12);
  c.translate(9.3,6);c.fillStyle='#1b383c';c.fillRect(-9.3,-6,18.6,12);
  for(let row=0;row<10;row++)for(let col=0;col<16;col++){
    const x=(col-8)*1.166,y=(row-5)*1.2;
    const k=sin(row*18+col*4.319)*5;
    const tile=c.createLinearGradient(x,y,x+.884,y+1.4);
    tile.addColorStop(0,'#5f8984');tile.addColorStop(.32,'rgb('+(86+k)+','+(121+k)+','+(119+k)+')');
    tile.addColorStop(1,'#42616c');
    c.fillStyle=tile;c.fillRect(x+.005,y+.006,1.154,1.186);
    c.strokeStyle='#93bdb04a';c.lineWidth=.014;c.strokeRect(x+.022,y+.022,1.126,1.154);
    if((row+col)%2===0){
      c.save();c.translate(x,y);c.rotate(.25*PI);
      c.fillStyle='#b18345';c.fillRect(-.066,-.066,.132,.132);
      c.fillStyle='#2b5158';c.fillRect(-.044,-.044,.088,.088);
      c.restore();
    }
  }
  c.fillStyle='#17445a';c.fillRect(-1.444,-3.52,2.888,9.52);
  for(const s of [-1,1]){
    c.strokeStyle='#c79750';c.lineWidth=.022;
    for(const x of [1.149,1.382]){
      c.beginPath();c.moveTo(s*x,-3.52);c.lineTo(s*x,6);c.stroke();
    }
    for(let i=-14;i<=20;i++){
      const x=s*1.26,y=i*.312;
      c.beginPath();c.moveTo(x,y-.121);c.lineTo(x+.076,y);c.lineTo(x,y+.121);c.lineTo(x-.076,y);
      c.closePath();c.stroke();
    }
  }
  for(let i=0;i<=7;i++){
    c.save();c.translate(0,-2.3+i*1.227);c.strokeStyle='#4c938b';c.lineWidth=.021;
    for(const r of [.356,.412,.572]){
      c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
    }
    c.strokeStyle='#bd9d60';
    for(let j=0;j<8;j++){
      c.beginPath();c.moveTo(0,.07);c.bezierCurveTo(.107,.211,.079,.256,0,.339);
      c.bezierCurveTo(-.079,.256,-.107,.211,0,.07);c.stroke();c.rotate(TAU/8);
    }
    c.restore();
  }
  const ao=(x,z,w,d,a)=>{
    c.save();c.translate(x,z-hallZ);c.scale(w,d);
    const shadow=c.createRadialGradient(0,0,.02,0,0,1);
    shadow.addColorStop(0,'rgba(2,12,24,'+a+')');shadow.addColorStop(1,'rgba(5,15,27,0)');
    c.fillStyle=shadow;c.fillRect(-1,-1,2,2);c.restore();
  };
  ao(0,-12.382,4.15,3.758,.874);ao(0,-12.39,2.958,2.33,.891);
  ao(-.266,-10.319,2.073,.391,.766);ao(1.127,-10.171,.744,.364,.676);
  for(const s of [-1,1]){
    ao(s*2.93,-10.66,.911,.767,.881);ao(s*2.93,-10.66,.568,.484,.908);
    ao(s*2.296,-12.679,.732,.634,.799);
    for(const [x,z] of [[4.75,-9.7],[4.1,-5.82],[8,-5.88],[8,-15.33]])ao(s*x,z,1,1,.898);
    ao(s*7.81,-10.49,1.666,8,.536);
  }
  const tex=new T.CanvasTexture(canvas);
  tex.anisotropy=4;tex.colorSpace=T.SRGBColorSpace;
  return tex;
}
export function hallFloor(root){
  const stone=new T.Mesh(new T.PlaneGeometry(18.6,12),new T.MeshStandardMaterial({
    map:pavement(),metalness:.162,roughness:.429,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  }));
  stone.name='含珠殿 · 青玉地砖与莲华引路纹';
  stone.rotation.x=-PI/2;stone.position.set(0,1.124,hallZ);root.add(stone);

  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=96;
  const c=canvas.getContext('2d'),shade=c.createRadialGradient(48,48,1,48,48,48);
  shade.addColorStop(0,'#02131cf5');shade.addColorStop(.467,'#0416269d');shade.addColorStop(1,'#04162600');
  c.fillStyle=shade;c.fillRect(0,0,96,96);
  const spots=[];
  for(const v of court)if(v.y<1){
    spots.push([v.x,v.y+.014,v.z,1.719,1.316]);
    if(!v.y)for(const s of [-1,1])spots.push([v.x+s*.235,.01,v.z+.123,.521,.703]);
  }
  for(const s of [-1,1])spots.push([s*6.25,.009,gateZ,3.251,2.911]);
  const foot=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,map:new T.CanvasTexture(canvas),opacity:.737,
  }),spots.length);
  const o=new T.Object3D();o.rotation.x=-PI/2;
  spots.forEach(([x,y,z,w,h],i)=>{
    o.position.set(x,y,z);o.scale.set(w,h,1);o.updateMatrix();foot.setMatrixAt(i,o.matrix);
  });
  foot.name='星潮庭 · 足下柔影';root.add(foot);
}
