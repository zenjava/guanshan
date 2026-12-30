import * as T from 'three';
import {tiles} from '../../graphics/surfaces.js';
import {randomStream} from '../domain/spring-blossom-plots.js';
import {peachSprayMap} from './spring-peach-sprays.js';

function sheet(size) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  return canvas.getContext('2d');
}
function texture(ctx) {
  const map=new T.CanvasTexture(ctx.canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}
const tau=2*Math.PI;

// A small set of different corollas printed along the secondary shoots. At
// arm's length the low sprays also carry fully modelled flowers and stamens.
function cherryCorolla(r) {
  const c=sheet(80), light=r();
  const tip=light>.39?'#fffaf7':'#f9e3e7';
  c.translate(40,40);
  for(let i=0;i<5;i++){
    c.save();
    c.rotate(i*tau/5+r(-.14,.14));
    c.scale(r(.88,1.03),r(.84,1.01));
    const grad=c.createLinearGradient(0,0,0,-37);
    grad.addColorStop(0,'#ce727a');
    grad.addColorStop(.33,'#f4c6cc');
    grad.addColorStop(.82,tip);
    grad.addColorStop(1,'#ffeef0');
    c.fillStyle=grad;
    c.beginPath();
    c.moveTo(0,0);
    c.bezierCurveTo(-12,-5,-26,-36,-5,-36);
    c.lineTo(-1,-32);c.lineTo(3,-37);
    c.bezierCurveTo(27,-38,15,-7,0,0);
    c.fill();
    c.strokeStyle='rgba(157,37,62,.17)';
    c.lineWidth=.85;
    for(let j=-1;j<2;j++){
      c.beginPath();c.moveTo(0,-2);c.quadraticCurveTo(j*4,-17,j*9,-29);c.stroke();
    }
    c.restore();
  }
  for(let i=0;i<13;i++){
    const a=i*tau/13, d=r(6,15), x=d*Math.cos(a),y=d*Math.sin(a);
    c.beginPath();c.moveTo(0,0);c.lineTo(x,y);
    c.strokeStyle='#fbcc9c';c.lineWidth=1.35;c.stroke();
    c.beginPath();c.arc(x,y,1.65,0,tau);c.fillStyle='#e5a542';c.fill();
  }
  return c.canvas;
}

// The atlas contains growing branches, never a silhouette of an entire tree.
// Rows are distinct spray scales. Forks become finer with viewing distance.
export function flowerMap(cherry) {
  if(!cherry)return peachSprayMap();
  const r=randomStream(7972);
  const stamps=Array.from({length:10},()=>cherryCorolla(r));
  const S=384, c=sheet(3*S);
  for(let tile=0;tile<9;tile++){
    const row=(tile/3)|0, forks=[12,18,26][row], flowers=[16,20,24][row];
    c.save();
    c.translate((tile%3)*S,row*S);
    c.beginPath();c.rect(3,3,S-6,S-6);c.clip();
    c.lineCap='round';
    const spine=r(-61,61), A=S*.5;
    const stem=(t)=>[A+spine*t*t+9*Math.sin(4*t),S-5-t*350];
    const stroke=(x,y,u,v,w,ink)=>{
      c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x+(u-x)*.46,y+(v-y)*.37,u,v);c.stroke();
    };
    const sprays=[];
    for(let i=0;i<=forks;i++){
      const t=.915*i/forks, [x,y]=stem(t), [xx,yy]=stem(t+.08);
      stroke(x,y,xx,yy,(1-t)*[6,5,4][row]+.75,'#553433');
      const dir=i%2?1:-1;
      // Short, uneven tips are left clear of the atlas border. Clamping a
      // blossom to that border would put a straight edge on the whole spray.
      const reach=.21+.73*Math.sin(Math.PI*(t+.108));
      const u=x+dir*reach*r(94,174), v=y-r(49,137)*(1-.72*t*t);
      stroke(x,y,u,v,3.2-row*.62,'#6f423e');
      sprays.push({x,y,u,v,dir});
    }
    for(const {x,y,u,v,dir} of sprays){
      for(let k=0;k<flowers;k++){
        const t=r(.098,1.01), a=r(0,tau), b=r(3,34);
        const scale=r(.72,1.22)*[26,22,19][row];
        const X=x+(u-x)*t*(.92+.08*t),Y=y+(v-y)*t*(.74+.26*t);
        const p=X+b*Math.cos(a), q=Y+b*Math.sin(a);
        if(Math.min(p,q,S-p,S-q)<scale*.63+10)continue;
        stroke(X,Y,p,q,1.65,'#8d564d');
        if(r()<.066){
          c.fillStyle=r()>.5?'#899145':'#636a36';
          c.beginPath();c.ellipse(X,Y,scale*.14,scale*.41,dir*r(.1,1.2),0,tau);c.fill();
        }
        c.save();c.translate(p,q);c.rotate(a);
        c.scale(1,r(.55,1.07));
        c.drawImage(stamps[(r()*stamps.length)|0],-scale*.5,-scale*.5,scale,scale);
        c.restore();
      }
    }
    c.restore();
  }
  return texture(c);
}

// A scanned bark base from the village library. Peach develops rough,
// longitudinal fissures. Cherry keeps bands of horizontal lenticels.
export function barkMap(cherry) {
  const c=sheet(512), r=randomStream(cherry?981:421);
  c.fillStyle=cherry?'#503932':'#685241';c.fillRect(0,0,512,512);
  if(tiles.bark?.image) {
    c.globalAlpha=cherry?.56:.86;c.drawImage(tiles.bark.image,0,0,512,512);
  }
  c.globalAlpha=1;c.lineCap='round';
  for(let i=0;i<950;i++){
    const x=r(0,512),y=r(0,512), k=r(.5,1.6), w=cherry?r(3,26)*k:r(4,10);
    const h=cherry?r(-2,2):r(9,56);
    for(let shadow=0;shadow<2;shadow++){
      c.strokeStyle=shadow?'rgba(23,13,13,.47)':'rgba(218,178,136,.38)';
      const z=y-shadow*1.43*k,u=x+(cherry?0:shadow*1.18);
      c.lineWidth=k*(shadow?.86:1.58);
      c.beginPath();c.moveTo(u,z);c.lineTo(u+w*.38,z+h*.43-k);
      c.lineTo(u+w*.65,z+h*.72+.66*k);c.lineTo(u+w,z+h);c.stroke();
    }
  }
  return texture(c);
}
