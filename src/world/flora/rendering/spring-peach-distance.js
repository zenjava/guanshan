import * as T from 'three';
import {randomStream} from '../domain/spring-blossom-plots.js';

const tileWidth=128,tileHeight=256;
export const distantShootTiles=8;

// A distant cutout represents a single young shoot, with its base and tip
// on the real branch curve. Each tile has different flowers and buds.
export function distantPeachMap(){
  const canvas=document.createElement('canvas');
  canvas.width=tileWidth*distantShootTiles;canvas.height=tileHeight;
  const c=canvas.getContext('2d'),r=randomStream(651713);
  for(let tile=0;tile<distantShootTiles;tile++){
    c.save();c.translate(tile*tileWidth,0);
    c.beginPath();c.rect(0,0,tileWidth,tileHeight);c.clip();
    c.lineCap='round';
    c.beginPath();c.moveTo(64,250);c.quadraticCurveTo(63,115,64,24);
    c.strokeStyle='#996550';c.lineWidth=3.4;c.stroke();
    const colour=['#ffd5d9','#ffe4df','#f8b6c6','#f1a1ba'][tile%4];
    for(let row=0;row<13;row++){
      const y=234-row*16+r(-4,4),sign=row%2?1:-1;
      for(const side of r()<.66?[sign,-sign]:[sign]){
        const x=64+side*r(6,22),size=r(8.5,16);
        c.beginPath();c.moveTo(64,y+4);c.lineTo(x,y);
        c.lineWidth=2.3;c.strokeStyle='#a26052';c.stroke();
        c.save();c.translate(x,y);c.rotate(r(0,2*Math.PI));c.scale(r(.55,1),1);
        if(r()<.15){
          c.beginPath();c.ellipse(0,0,size*.35,size*.62,0,0,2*Math.PI);
          c.fillStyle='#c86985';c.fill();
        }else{
          const wash=c.createRadialGradient(0,0,0,0,0,size);
          wash.addColorStop(0,'#bd586f');wash.addColorStop(.39,'#e398a6');
          wash.addColorStop(1,colour);c.fillStyle=wash;
          for(let i=0;i<5;i++){
            c.beginPath();c.ellipse(0,-size*.46,size*.41,size*.58,.13,0,2*Math.PI);c.fill();
            c.rotate(2*Math.PI/5);
          }
          c.beginPath();c.arc(0,0,size*.15,0,2*Math.PI);c.fillStyle='#d68563';c.fill();
        }
        c.restore();
      }
    }
    c.restore();
  }
  const texture=new T.CanvasTexture(canvas);
  texture.name='桃花 · 远处果梢';
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}
