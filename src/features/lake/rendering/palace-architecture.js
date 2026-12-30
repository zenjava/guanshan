import * as T from 'three';
import {hallFloor} from './palace-floor.js';
import {palaceWindows} from './palace-windows.js';
import {hallZ,gateZ,spireX} from '../domain/palace.js';

const {sin,cos,PI}=Math,TAU=2*PI;
const gilt=0xf0b766,bronze=0x975526,pewter=0x739794,jade=0x135253,beam=0x762d32,
  vermilion=0xb6442a,ink=0x0c2939,white=0xe8fff5,amber=0xffbf66,mint=0x68f9ed;
const signs=[-1,1];

export function architecture(kit,root){
  const {block,disc,orb,rod,stroke,halo,sheet}=kit;
  function lantern(x,y,z,size){
    rod(bronze,[x,y+.81*size,z],[x,y+.3*size,z],.017);
    orb(amber,x,y,z,.245*size,.346*size,.245*size,true);
    for(const s of signs)disc(gilt,x,y+s*.309*size,z,.17*size,.091*size);
    rod(0xec6945,[x,y-.28*size,z],[x,y-.71*size,z],.038*size);
    halo(0xff922d,x,y,z,2.73*size,.89);
  }
  // Four hip surfaces meet at a short ridge. Curved drip edges rise towards
  // the corners. Ribs, bells and ridge beasts follow those very same curves.
  function roof(x,y,z,w,d,h){
    const ridge=w-d*.74,curl=h*.47;
    for(const s of signs)for(const end of [false,true]){
      const n=2*Math.ceil((end?d:w)*3.34);
      function tile(u,v,rib=0){
        const a=u*2-1,X=w*(1-v)+v*ridge,Z=d*(1-v);
        const rise=h*v*(.24+.76*v)+curl*a**4*(1-v)**1.65;
        return [x+(end?s:a)*X,y+rise+rib,z+(end?a:s)*Z];
      }
      sheet(n,9,(u,v)=>tile(u,v,Math.round(u*n)%2?.038:0),
        (i,j)=>j===0?0xf3c67a:i%2?(j%3?0x319994:0x2a7c82):0x124457);
      stroke(gilt,u=>tile(u,0),16,.091);
      stroke(jade,u=>tile(u,0,-.151),16,.127);
      stroke(amber,u=>tile(u,0,-.256),16,.024,true);
      if(end)continue;
      for(const a of [0,1]){
        const side=2*a-1;
        stroke(gilt,v=>tile(a,v,.063),8,.112);
        const tip=tile(a,0);
        stroke(gilt,u=>[tip[0]+side*u*.54,tip[1]+.82*u*u,tip[2]+s*.31*u],6,u=>.164*(1.08-u));
        orb(amber,tip[0]+side*.52,tip[1]+.814,tip[2]+s*.31,.071,.1,.071,true);
        lantern(tip[0],tip[1]-.957,tip[2],.91);
      }
    }
    rod(bronze,[x-ridge,y+h,z],[x+ridge,y+h,z],.156);
    for(const s of signs){
      stroke(gilt,u=>[x+s*(ridge-.5+u*1.16),y+h+.06+.76*u**3,z],8,u=>.19*(1.19-u));
      orb(gilt,x+s*ridge,y+h+.17,z,.26,.21,.26);
    }
  }
  function pillar(x,z,h,r){
    disc(beam,x,h*.5,z,r,h);
    for(let i=0;i<8;i++){
      const a=TAU*i/8,X=x+r*.977*cos(a),Z=z+r*.977*sin(a);
      rod(vermilion,[X,.62,Z],[X,h-.85,Z],.028);
    }
    for(const [k,a,b,c] of [[.18,1.82,.32,pewter],[.44,1.47,.18,jade],[.61,1.16,.132,gilt],
      [h-.68,1.13,.107,gilt],[h-.4,1.42,.19,jade],[h-.17,1.68,.15,gilt]]){
      disc(c,x,k,z,a*r,b);
    }
    for(let i=0;i<3;i++){
      const len=r*(2.6+i);
      block(i===1?bronze:jade,x,h-.37+.185*i,z,len,.16,r*1.37);
      block(i===1?bronze:jade,x,h-.29+.185*i,z,r*1.37,.16,len);
    }
  }
  const windows=palaceWindows(root);
  function lattice(x,y,z,w,h,side=false){
    const panel=(c,X,Y,W,H,D,offset=0,lit=false)=>{
      if(side)block(c,x+offset,y+Y,z+X,D,H,W,0,lit);
      else block(c,x+X,y+Y,z+offset,W,H,D,0,lit);
    };
    panel(ink,0,0,w,h,.19);
    const count=Math.max(1,Math.round(w/(h*.89)));
    const span=w*.884/count;
    for(let i=0;i<count;i++){
      const k=span*(i+.5-count*.5);
      windows.insert(side?x:x+k,y+.06,side?z+k:z,span,h*.771,side);
    }
    for(let i=0;i<=count;i++){
      const k=span*(i-count*.5);
      panel(beam,k,.06,.09,h*.791,.257);
      for(const s of signs)panel(bronze,k+s*.043,.06,.017,h*.782,.268);
    }
    for(const f of [-.4,-.235,.235,.4]){
      panel(bronze,0,h*f+.06,w,.092,.266);
      panel(gilt,0,h*f+.11,w,.026,.287);
    }
    for(const s of signs)panel(beam,s*w*.49,0,.14,h,.33);
  }
  function tower(x){
    for(let k=0;k<4;k++)block(k%2?pewter:jade,x,.14+k*.29,0,6.23-k*.32,.29,6.23-k*.32);
    for(const [y,w,h] of [[1.16,2.36,3.95],[6.05,1.8,2.62]]){
      for(const s of signs){
        lattice(x,y+h*.5,s*w,w*2,h);
        lattice(x+s*w,y+h*.5,0,w*2,h,true);
        for(const a of signs)pillar(x+s*w,a*w,y+h,.207);
      }
      roof(x,y+h,0,w+1.35,w+1.35,y>3?2.09:1.67);
    }
    rod(gilt,[x,10.83,0],[x,13.41,0],.123,false,true);
    for(let i=0;i<3;i++)disc(gilt,x,11.08+.39*i,0,.47-.121*i,.119);
    orb(mint,x,12.62,0,.293,.37,.293,true);halo(mint,x,12.62,0,4.8);
  }
  function hall(){
    // Raised plinth and an open nave, with a lit screen behind the pearl.
    block(jade,0,.46,hallZ,18.66,.92,12);
    block(pewter,0,1.01,hallZ,18.71,.22,12);
    for(let i=0;i<8;i++){
      const z=-2.35-i*.3,y=.14*(i+1);
      block(i%2?pewter:0x829e98,0,y*.5,z,9,y,.3);
      block(gilt,0,y,z+.134,8.91,.014,.023);
    }
    for(const s of signs){
      for(const a of signs)pillar(s*8,hallZ+a*4.73,7.75,.39);
      pillar(s*4.1,-5.82,7.75,.35);
      pillar(s*4.75,-9.7,7.75,.28);
      lattice(s*6.06,4.15,-5.9,3.75,5.78);
      for(let j=0;j<3;j++)lattice(s*8.01,4.15,-7.53-3.12*j,3.12,5.78,true);
      for(let i=0;i<3;i++)lantern(s*(2.8+i*2.09),5.96,-5.12,.89);
      for(let i=0;i<2;i++){
        lattice(s*(1.95+i*3.94),4.16,-14.91,3.94,5.96);
        pillar(s*(i?7.93:3.93),-14.82,7.75,.29);
      }
      rod(gilt,[s*4.58,.52,-2.19],[s*4.58,1.58,-4.52],.089);
      for(let i=0;i<3;i++)disc(pewter,s*4.58,.29+.31*i,-2.23-i*1.1,.155,.71+.51*i);
    }
    for(const [y,w,d,h] of [[7.63,10.4,6.96,2.87],[11.12,7.72,5.29,2.58],[14.12,5.61,3.86,2.32]]){
      block(beam,0,y-.17,hallZ,w*1.76,.51,d*1.73);
      block(gilt,0,y-.42,hallZ,w*1.77,.085,d*1.74);
      if(y>10){
        for(const a of signs){
          const width=w*1.53;
          for(let i=0;i<5;i++)lattice((i-2)*width/5,y-1.05,hallZ+a*d*.69,width/5,1.72);
          lattice(a*width*.5,y-1.05,hallZ,d*1.37,1.72,true);
        }
      }
      roof(0,y,hallZ,w,d,h);
    }
    for(let i=0;i<5;i++)disc(i%2?jade:gilt,0,16.51+i*.17,hallZ,.72-i*.099,.178);
    orb(mint,0,17.79,hallZ,.654,.68,.654,true);halo(mint,0,17.79,hallZ,7.1,.93);
    const surface=document.createElement('canvas');surface.width=512;surface.height=148;
    const ctx=surface.getContext('2d');
    ctx.fillStyle='#102937';ctx.fillRect(0,0,512,148);
    ctx.strokeStyle='#e5a03b';
    for(const b of [6,14]){ctx.lineWidth=b===6?5:2;ctx.strokeRect(b,b,512-2*b,148-2*b)}
    ctx.font='98px brush,serif';ctx.textAlign='center';ctx.fillStyle='#ffe1a1';
    ctx.fillText('含 珠 殿',256,106,424);
    const map=new T.CanvasTexture(surface);map.colorSpace=T.SRGBColorSpace;
    const plaque=new T.Mesh(new T.PlaneGeometry(4.46,1.29),new T.MeshBasicMaterial({map}));
    plaque.position.set(0,6.69,-5.18);plaque.name='含珠殿 · 金字匾';root.add(plaque);
    block(beam,0,6.74,-5.42,7.94,1.1,.38);
  }
  function court(){
    // Constellations inlaid in the bed. The middle remains clear for the
    // existing automatic descent and for a straight swim into the hall.
    disc(ink,0,.013,0,5.34,.07);
    for(const r of [1.61,2.39,4.46,4.91,5.22])stroke(r>4?gilt:mint,
      u=>[r*sin(TAU*u),.066,r*cos(TAU*u)],60,.024,r<4);
    for(let i=0;i<12;i++){
      const a=TAU*i/12;
      const dot=(r,w)=>[r*sin(a+w),.069,r*cos(a+w)];
      const A=dot(1.71,0),B=dot(3.13,-.21),C=dot(4.32,0),D=dot(3.13,.21);
      for(const [p,q] of [[A,B],[B,C],[C,D],[D,A]])rod(0xd4ad65,p,q,.028);
      orb(mint,...dot(4.68,0),.087,.041,.087,true);
    }
    for(let i=0;i<13;i++){
      const z=5.4+i*1.12;
      for(const s of signs){
        block(i%2?0x496669:0x405e64,s*1.39,.016,z,2.76,.065,1.09);
        block(gilt,s*2.61,.052,z,.066,.015,1.091);
        block(mint,s*2.84,.046,z,.029,.015,.96,0,true);
      }
    }
    for(const s of signs){
      tower(s*spireX);
      for(const z of [1.68,4.15,11.22,13.69,16.16]){
        const x=s*(z>10?4.1:5.87);
        disc(pewter,x,.21,z,.43,.42);disc(ink,x,.48,z,.29,.49);
        disc(gilt,x,.73,z,.36,.11);orb(mint,x,1,z,.25,.29,.25,true);
        halo(mint,x,1,z,2.83);
      }
      pillar(s*5.64,-1.84,3.33,.29);
      orb(white,s*5.64,3.51,-1.84,.278,.34,.278,true);
      halo(0x77fff5,s*5.64,3.51,-1.84,3.45);
      const x=s*6.25;
      pillar(x,gateZ,9.21,.554);
      for(let i=0;i<4;i++)disc(i%2?gilt:jade,x,9.13+.194*i,gateZ,1.12-i*.155,.193);
      orb(mint,x,10.32,gateZ,.498,.544,.498,true);
      halo(mint,x,10.32,gateZ,6.27,.96);
    }
  }
  court();hall();hallFloor(root);windows.finish();
}
