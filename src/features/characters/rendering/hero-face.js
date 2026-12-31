import { BufferGeometry, Float32BufferAttribute, Color, MathUtils } from 'three';
import { skullSurface, skullSection, eyelids } from '../../player/rendering/walker-head.js';

const {clamp,smoothstep}=MathUtils;
const bell=(x,w)=>Math.exp(-(x*x)/(w*w));
const palette={skinThor:0xcd9777,skinZoro:0xd6a57d,warm:0xc18571,lip:0xa66559,crease:0x744d40,
  white:0xe6dac9,irisThor:0x54717b,irisZoro:0x4a4238,pupil:0x282725,browThor:0x73533e,
  browZoro:0x42392d,beard:0x6f5343};
for (const key of Object.keys(palette)) palette[key]=new Color(palette[key]);

// Reuse the walker's orbital sockets, nasal wings, lip and chin relief. Paint
// the different brows, eyes and facial hair directly on that moving surface.
export function heroFace({add,egg},id) {
  const thor=id==='thor', rows=[], vertices=[],colors=[],indices=[], result=new Color();
  for(let v=1242;v> -185;v-=v>405&&v<1040?8:22)rows.push(v);
  rows.push(-185);
  const front=96,rear=24,count=front+rear;
  for(const [row,v] of rows.entries()){
    const section=skullSection(v);
    for(let i=0;i<count;i++){
      const a=i<=front?Math.asin(2*i/front-1):Math.PI*.5+(i-front)*Math.PI/rear;
      const p=skullSurface(a,v,true,section);
      const signed=Math.sin(a)*section[4],x=Math.abs(signed),f=Math.max(0,Math.cos(a));
      const jaw=smoothstep(v,770,1150);
      p.x*=thor?1.33+.13*jaw:1.31-.08*jaw;
      p.y-=1.498; p.z*=1.08;
      const lit=smoothstep(f,0,.38);
      result.copy(thor?palette.skinThor:palette.skinZoro);
      const paint=(color,amount)=>result.lerp(color,clamp(amount*lit,0,1));
      paint(palette.warm,.37*bell(x-242,102)*bell(v-732,95)+.23*bell(x,45)*bell(v-765,44));
      const [upper,lower]=eyelids(x);
      const slant=thor?0:(x-175)*-.21;
      const eyeV=v-slant;
      const widthMask=1-smoothstep(Math.abs(x-175),71,84);
      const shut=!thor&&signed>0;
      if(shut){
        const line=551-(x-175)*.08;
        paint(palette.crease,.93*widthMask*bell(eyeV-line,8));
        paint(palette.warm,.38*widthMask*bell(eyeV-line-19,14));
      }else{
        paint(palette.crease,widthMask*.66*bell(eyeV-upper,12));
        const eye=widthMask*smoothstep(eyeV,upper-1,upper+8)*(1-smoothstep(eyeV,lower-5,lower+4));
        paint(palette.white,eye);
        const iris=Math.hypot((x-165)/29,(eyeV-550)/32);
        paint(thor?palette.irisThor:palette.irisZoro,eye*(1-smoothstep(iris,.83,1.12)));
        paint(palette.pupil,eye*(1-smoothstep(iris,.31,.56)));
        paint(palette.white,.89*eye*bell(x-155,7)*bell(eyeV-541,6));
      }
      const brow=thor?477-24*bell(x-191,78):522-(x-87)*.36;
      const breadth=smoothstep(x,63,97)*(1-smoothstep(x,236,279));
      paint(thor?palette.browThor:palette.browZoro,breadth*bell(v-brow,thor?17:11)*.98);
      paint(palette.crease,.74*bell(x-61,21)*bell(v-799,11));
      const mouth=957+4*Math.sin(x/25)+x*.014;
      paint(palette.lip,(thor?.62:.48)*bell(x,132)*bell(v-mouth,26));
      paint(palette.crease,.93*bell(x,145)*bell(v-mouth,6.5));
      if(thor){
        const cheekLine=905-235*Math.pow(Math.min(1,x/380),1.8);
        const cheek=smoothstep(v,cheekLine,cheekLine+106);
        const bareMouth=bell(x,133)*bell(v-941,66);
        const moustache=bell(v-(877+x*.13),18)*bell(x-66,96);
        const grain=.77+.07*Math.sin(v*.73+x*.32)*Math.sin(x*.71-v*.41);
        paint(palette.beard,grain*(.83*cheek*(1-bareMouth)+moustache*.73));
      }else if(signed>0){
        const scar=181+(560-v)*.061+5*Math.sin(v*.016);
        paint(palette.lip,smoothstep(v,313,353)*(1-smoothstep(v,680,724))*bell(x-scar,6.3));
      }
      const ao=.91+.085*f-.07*bell(v-561,56)*bell(x-175,120);
      colors.push(result.r*ao,result.g*ao,result.b*ao);
      vertices.push(p.x,p.y,p.z);
      if(row){
        const b=row*count+i,c=row*count+(i+1)%count;
        indices.push(b-count,c-count,c,b-count,c,b);
      }
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();add('head',g);
  // Follow the same skull at the hairline, down the temples and into the nape.
  const cap=[],tones=[],faces=[],n=80,m=16;
  const root=new Color(thor?0x8d683f:0x46825c),glint=new Color(thor?0xc8a370:0x72a678);
  for(let j=0;j<=m;j++)for(let i=0;i<n;i++){
    const a=2*Math.PI*i/n,t=j/m,c=Math.cos(a);
    const fringe=thor?260:326;
    const hairline=fringe+240*(1-smoothstep(c,-.05,.75))+250*smoothstep(-c,0,.8)+14*Math.sin(7*a);
    const v=hairline+(-185-hairline)*t,p=skullSurface(a,v,false);
    p.x*=thor?1.37:1.36;p.z*=1.12;
    const relief=(.003+.002*Math.sin(a*39+t*5))*(1-t);
    cap.push(p.x+Math.sin(a)*relief,p.y-1.497+.004*t,p.z+Math.cos(a)*relief);
    result.copy(root).lerp(glint,.2+.14*Math.sin(a*39+t*5));
    tones.push(result.r,result.g,result.b);
    if(j){const k=j*n+i,b=j*n+(i+1)%n;faces.push(k-n,b-n,b,k-n,b,k);}
  }
  const scalp=new BufferGeometry();
  scalp.setAttribute('position',new Float32BufferAttribute(cap,3));
  scalp.setAttribute('color',new Float32BufferAttribute(tones,3));
  scalp.setIndex(faces);scalp.computeVertexNormals();add('head',scalp);
  for(const s of [-1,1]){
    egg('head',thor?0xc79375:0xd3a17c,[s*.095,.085,0],[.017,.030,.016],[0,0,-s*.13]);
    egg('head',thor?0xac785f:0xb48060,[s*.103,.087,.013],[.008,.019,.004]);
  }
}
