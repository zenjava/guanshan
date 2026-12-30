import * as T from 'three';
import {sculpt,silk,metal,light} from './palace-sculpt.js';

const {sin,cos,PI}=Math,TAU=2*PI;
const brass=0xc79046,gold=0xffce73,ink=0x102c3e,blue=0x186675,
  turquoise=0x59ecdb,maroon=0x802e2c,pearl=0xfef6d7;

// Paint one lacquer screen in chamber coordinates so that all nine wood
// leaves carry a single panorama. The narrow frame over each seam is real
// geometry, with a separate depth from the mural and the enthroned king.
function tideScreen(root,kit){
  const canvas=document.createElement('canvas');
  canvas.width=1536;canvas.height=600;
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const sky=c.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#06172c');sky.addColorStop(.54,'#193d53');sky.addColorStop(1,'#235155');
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  c.lineJoin='round';c.lineCap='round';
  for(let i=1;i<=171;i++){
    const x=(49*i**2+67*i)%w,y=35+(i*79)%232;
    c.fillStyle=i%4?'#e8c479':'#8ee2d9';
    c.beginPath();c.arc(x,y,i%4?.78:1.655,0,TAU);c.fill();
  }
  for(let i=0;i<4;i++){
    c.beginPath();c.moveTo(0,h);
    for(let x=0;x<=w;x+=4){
      const y=312+i*47+64*sin(.019*x+i)+25*sin(.041*x+i*.9)+12*sin(.121*x+i);
      c.lineTo(x,y);
    }
    c.lineTo(w,h);
    c.fillStyle=['#467b77','#2b675f','#154f59','#10374f'][i];
    c.fill();c.strokeStyle='#daa970';c.lineWidth=1.7;c.stroke();
  }
  for(let i=0;i<8;i++){
    const x=61+i*207,y=111+61*sin(i*7.35);
    c.strokeStyle='#d8b479';c.lineWidth=1.82;
    for(const f of [1,.81]){
      c.save();c.translate(x,y);c.scale(f,f);
      c.beginPath();c.moveTo(-75,18);c.lineTo(52,18);
      c.bezierCurveTo(89,18,78,-14,48,-9);
      c.bezierCurveTo(55,-42,12,-51,5,-15);
      c.bezierCurveTo(-23,-27,-29,4,-8,5);
      c.lineTo(-42,5);c.stroke();
      for(let j=0;j<3;j++){
        c.beginPath();c.moveTo(-54+34*j,29+6*j);c.lineTo(1+42*j,29+6*j);c.stroke();
      }
      c.restore();
    }
  }
  for(let row=0;row<5;row++)for(let i=-1;i<15;i++){
    const x=i*116+(row%2)*58,y=483+43*row;
    c.fillStyle=row%2?'#12525e':'#0f4354';
    c.fillRect(x-58,y,116,58);
    c.strokeStyle='#7abeb2';c.lineWidth=1.81;
    for(let j=0;j<6;j++){
      c.beginPath();c.arc(x,y,58-10*j,-PI,0);c.fill();c.stroke();
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const screen=new T.Mesh(new T.PlaneGeometry(15.49,5.97),
    new T.MeshStandardMaterial({map,roughness:.61,emissive:0x12232a,emissiveMap:map}));
  screen.position.set(0,4.18,-14.41);screen.name='潮汐山水 · 九扇漆屏';root.add(screen);
  for(let i=0;i<=9;i++){
    const x=(i-4.5)*1.72;
    kit.block(ink,x,4.18,-14.37,.103,5.98,.126);
    kit.block(brass,x,4.18,-14.303,.024,5.98,.023);
  }
  for(const y of [1.33,1.48,6.88,7.03])kit.block(gold,0,y,-14.34,15.49,.043,.096);
}

function banner(g,x,y,z,h,mul,tint){
  const width=1.14*mul;
  const point=(u,v)=>{
    const a=(u-.5)*2;
    return [x+a*width*.5+.131*v*v*sin(v*5),y-v*(h-.32*a*a),
      z+.063*cos(4*PI*u+.568*v)+.207*v*sin(4.72*v)+.045*v*sin(a*PI)];
  };
  const sway=(u,v)=>.105*v**2;
  g.surface((u,v)=>v>.937||u<.065||u>.935?brass:tint,16,23,point,silk,sway,true);
  // Raised piping and knot motif follow the same folded surface and current.
  for(const s of [-1,1]){
    const line=[];
    for(let i=0;i<=16;i++){
      const q=point(.5+s*.411,i/16);q[2]+=.013;line.push(q);
    }
    g.tube(gold,line,.014,metal,5,18,sway);
    const loop=[];
    for(let j=0;j<=28;j++){
      const a=TAU*j/28;
      const p=point(.5+s*.188*sin(a),.369+(cos(a)*.533+sin(a)*.139)*mul/h);
      loop.push([p[0],p[1],p[2]+.038]);
    }
    g.tube(gold,loop,.023,metal,6,30,
      (u,v)=>.105*(.369+(cos(TAU*v)*.533+sin(TAU*v)*.139)*mul/h)**2);
  }
  const q=point(.5,.369);
  g.oval(turquoise,q[0],q[1],q[2]+.062,.071*mul,.143*mul,.057,0,light,11);
}

// Hand-cut wave scrolls and a twelve-part lotus on the inner soffit.
function gilding(g,kit){
  const z=-10.11;
  kit.disc(ink,0,7.145,z,3.22,.081);
  for(const r of [.61,.88,1.21,2.82,3.14])g.band(r===.88?turquoise:brass,0,7.084,z,r,r,.039,r===.88?light:metal,52);
  for(let j=0;j<12;j++){
    const a=TAU*j/12;
    g.surface((u,v)=>u===0||u===1||v>.94?gold:blue,6,11,(u,v)=>{
      const b=a+(u-.5)*.497*sin(PI*v),r=.91+v*1.856;
      return [r*sin(b),7.057-.14*sin(PI*u)*sin(PI*v),z+r*cos(b)];
    },metal,0,true);
    g.oval(turquoise,2.978*sin(a),7.051,z+2.978*cos(a),.066,.043,.066,0,light,9);
  }
  for(const s of [-1,1]){
    const x=s*5.937;
    for(const i of [-1,0,1]){
      const X=x+1.186*i;
      kit.block(ink,X,6.837,-5.504,1.187,.557,.273);
      for(const d of [-1,1]){
        const loop=[];
        for(let j=0;j<16;j++){
          const u=j/15,q=5.71*u,r=.221-.169*u;
          loop.push([X+d*(.24+.38*cos(q)*(1-.86*u)),6.845+sin(q)*r,-5.341]);
        }
        g.tube(gold,loop,.022,metal,5,17);
      }
      g.oval(turquoise,X,6.849,-5.331,.071,.071,.027,0,light);
      for(let i=0;i<3;i++){
        const y=7.014+.147*i;
        kit.block(i===1?maroon:blue,X,y,-5.298,.42+.264*i,.145,.56+.236*i);
        kit.block(i===1?gold:brass,X,y+.063,-5.295,.443+.263*i,.031,.609+.235*i);
      }
    }
    for(const j of [0,1]){
      const X=s*(2.651+1.097*j),Z=-14.053;
      kit.rod(gold,[X-.55,6.974,Z],[X+.55,6.974,Z],.038);
      banner(g,X,6.98,Z,j?4.88:3.76,.82,j?blue:maroon);
    }
    const X=s*7.876,Z=7.637;
    kit.rod(brass,[s*6.33,8.634,Z],[s*8.876,8.634,Z],.059);
    kit.rod(brass,[s*6.33,7.667,Z],[s*7.148,8.653,Z],.057);
    kit.orb(gold,s*8.864,8.634,Z,.094);
    banner(g,X,8.613,Z,4.569,1.36,maroon);
    for(let i=0;i<4;i++){
      const x=s*(1.473+i*.173);
      kit.block(i===1?gold:blue,x,1.132,-9.151,.157,.019,8.898);
    }
  }
}
export function ornament(root,mat,kit){
  tideScreen(root,kit);
  const g=sculpt();
  gilding(g,kit);
  g.mesh(root,mat,'含珠殿 · 藻井、织幡与鎏金雕花');
}
