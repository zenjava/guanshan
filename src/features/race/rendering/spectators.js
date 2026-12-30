import * as T from 'three';
import {kit,randFor} from '../../../world/atlas/rendering/statues/mesh.js';

// Thirty-two original seated silhouettes on a single atlas. Each viewer
// occupies two actual triangles, so heads line up with shoulders even in
// perspective. The stands are seen from behind the track rail.
export function spectators(canvasMap){
  const paint=randFor(48171),pick=a=>a[Math.floor(paint()*a.length)];
  const atlas=canvasMap(1024,512,c=>{
    const wear=['#23406c','#23493a','#faf4dc','#a22f4a','#84638d','#184984','#dcbf8c',
      '#67818b','#3b7267','#d6d9cf','#968269','#b9604b','#42638c','#233744','#caa64a'];
    const skins=['#d49872','#f3bc96','#aa6948','#da9475','#e3ae83','#b6795a'];
    const hair=['#171917','#302321','#514538','#342925','#191f29','#272523'];
    function path(col,...pts){
      c.fillStyle=col;c.beginPath();
      for(const [x,y] of pts)c.lineTo(x,y);
      c.closePath();c.fill();
    }
    function oval(x,y,a,b,col,r=0){
      c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,r,0,Math.PI*2);c.fill();
    }
    function arm(x,y,u,v,width,col){
      c.strokeStyle=col;c.lineWidth=width;c.lineCap='round';
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
    }
    for(let k=0;k<32;k++){
      const shirt=pick(wear),hat=pick(wear),skin=pick(skins),cap=pick(hair);
      const offset=Math.floor(paint()*12)-6;
      const tall=k%4===0,turn=k%3-1;
      c.save();
      c.translate((k%8)*128,Math.floor(k/8)*128);
      c.beginPath();c.rect(1,1,126,126);c.clip();
      c.translate(64+offset,tall?0:8+paint()*13);
      const lean=turn*5;
      if(k%5===0)oval(lean,56,18,27,cap);
      const sleeve=k%3===0?skin:shirt;
      if(k%8===0){
        arm(25,82,39,48,12,shirt);arm(39,48,35,19,9,skin);
        oval(35,15,6,8,skin);
      }else arm(22,80,32,108,13,sleeve);
      arm(-21,79,-33,k%7===0?44:101,13,sleeve);
      path(shirt,[-31,81],[-26,69],[-8,61],[8,61],[28,70],[33,85],[24,89],[23,125],[-22,125],[-23,87]);
      path('#02141f4d',[-15,75],[-8,98],[15,93],[23,121],[-22,124],[-25,76]);
      if(k%4===0)path(hat,[-24,82],[24,76],[23,85],[-22,91]);
      if(k%6===2)path('#f1f1e6',[-14,64],[-4,83],[11,65],[2,63]);
      oval(lean,60,7,11,skin);
      oval(lean,43,14,19,cap);
      oval(lean+turn*2,47,12,16,skin);
      oval(lean,35,14,7,cap,turn*.22);
      oval(lean-turn*10,42,4.2,10,cap);
      oval(lean+turn*2-5,47,1.7,1.6,cap);
      oval(lean+turn*2+5,47,1.7,1.6,cap);
      if(k%3===0){
        oval(lean,33,16,10,hat);
        oval(lean+turn*5,40,20,3.4,hat);
        oval(lean,29,10,2.1,'#ffffff60');
      }
      if(k%5===1){
        arm(-25,91,-10,58,10,skin);arm(28,93,10,58,10,skin);
        arm(-10,49,10,49,11,'#1c2528');
      }
      c.restore();
    }
  });
  const variants=Array.from({length:32},(_,i)=>{
    const plane=new T.PlaneGeometry(1,1);
    const uv=plane.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setXY(j,(i%8+uv.getX(j))/8,(3-Math.floor(i/8)+uv.getY(j))/4);
    return plane;
  });
  const seats=kit(),shade=new T.Color();
  return {
    add(x,y,z,row,tier){
      const s=.94+paint()*.15;
      // Bake the balcony occlusion and the cooler light under the canopy
      // into each seat. No transparent layers or extra shadow pass.
      const light=(.89+paint()*.12)*(1-.42*T.MathUtils.smoothstep(row,2,10))*(tier===2?.82:1);
      shade.setRGB(light*.98,light,Math.min(1,light+.07));
      seats.add(pick(variants),x,y+.81+paint()*.09,z,1.06*s,1.39*s,1,shade,-Math.PI/2+(paint()-.5)*.55);
    },
    paint(scene){
      const m=new T.MeshBasicMaterial({map:atlas,side:T.DoubleSide,alphaTest:.27,vertexColors:true});
      seats.make(m,'观众席 · 加油与望远镜观赛',scene);
      for(const g of variants)g.dispose();
    }
  };
}
