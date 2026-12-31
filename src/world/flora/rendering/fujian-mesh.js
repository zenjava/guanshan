import {BufferGeometry, Color, Float32BufferAttribute, Vector3} from 'three';

const {sin,cos,PI,sqrt}=Math;
export const turn=2*PI;
export const point=(x=0,y=0,z=0)=>new Vector3(x,y,z);
export const up=point(0,1);
export const radial=(a,r=1,y=0)=>point(r*cos(a),y,r*sin(a));
export const offset=(p,a,r,y)=>p.clone().add(radial(a,r,y));
const lerp=(a,b,t)=>a+(b-a)*t;

export function plantRandom(seed){
  return (min=0,max=1)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return lerp(min,max,seed/4294967296);
  };
}

const outlines={
  oval:(s,t)=>s**.86*(1.14-.24*t),
  triplinerved:(s,t)=>s**.87*(1.16-.26*t),
  lance:(s,t)=>s**1.22*(1.26-.43*t),
  spoon:(s,t)=>s**.92*(.48+.91*t),
  heart:(s,t)=>s**.58*(1.46-.86*t),
  strap:(_,t)=>(.85+.21*t)*(1-t**3.2),
  sword:(_,t)=>(.56+.82*sin(PI*t))*(1-t**1.55),
  toothed:(s,t)=>s**.76*(1.02+.085*cos(PI*22*t)),
  lobed:(s,t)=>s**.75*(.83+.17*cos(PI*8*t)),
  petal:(s,t)=>s**.51*(.40+1.17*t),
  fringe:(s,t)=>s**.52*(.48+1.01*t)*(1+.10*cos(PI*29*t)),
  lip:(s,t)=>s**.48*(.53+1.02*t),
};

function frame(axis,facing){
  const across=axis.clone().cross(facing);
  if(across.lengthSq()<1e-7)across.crossVectors(axis,Math.abs(axis.x)<.8?point(1):point(0,0,1));
  across.normalize();
  return [across,across.clone().cross(axis)];
}

export class PlantMesh {
  constructor(close){
    this.close=close;
    this.positions=[];
    this.colors=[];
    this.uvs=[];
    this.organs=[];
    this.indices=[];
    this.details=[];
    this.dyes=new Map();
  }

  vertex(x,y,z,u,v,organ,tone,light,endTone=tone,amount=0){
    let dye=this.dyes.get(tone);
    if(!dye)this.dyes.set(tone,dye=new Color(tone));
    this.positions.push(x,y,z);
    if(endTone===tone)this.colors.push(dye.r*light,dye.g*light,dye.b*light);
    else{
      let tip=this.dyes.get(endTone);
      if(!tip)this.dyes.set(endTone,tip=new Color(endTone));
      this.colors.push(lerp(dye.r,tip.r,amount)*light,lerp(dye.g,tip.g,amount)*light,lerp(dye.b,tip.b,amount)*light);
    }
    this.uvs.push(u,v);
    this.organs.push(organ);
  }

  faceGrid(base,cols,rows){
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const a=base+j*(cols+1)+i,b=a+cols+1;
      this.indices.push(a,a+1,b+1,a,b+1,b);
    }
  }

  // Taper continues through branch joints. The axial UV follows the curved bark.
  tube(points,radii,tone,sides=this.close?7:4,organ=0){
    const base=this.organs.length;
    let along=0,across;
    for(let j=0;j<points.length;j++){
      const p=points[j],prev=points[Math.max(0,j-1)];
      const axis=points[Math.min(points.length-1,j+1)].clone().sub(prev).normalize();
      if(!across)across=frame(axis,point(0,0,1))[0];
      across.addScaledVector(axis,-across.dot(axis)).normalize();
      const normal=across.clone().cross(axis);
      along+=p.distanceTo(prev);
      for(let k=0;k<=sides;k++){
        const t=k/sides,a=t*turn;
        const flutes=organ===0?.07*cos(3*a+j*.29)+.05*sin(5*a):0;
        const r=radii[j]*(1+flutes);
        const u=r*cos(a),v=-r*sin(a);
        this.vertex(p.x+across.x*u+normal.x*v,p.y+across.y*u+normal.y*v,p.z+across.z*u+normal.z*v,
          t,along,organ,tone,.91+.10*cos(3*a)+.045*sin(7*a+j*.31));
      }
    }
    this.faceGrid(base,sides,points.length-1);
  }

  stem(from,to,r,tone,tip=r*.62){
    this.tube([from,to],[r,tip],tone,this.close?5:3);
  }

  blade(root,tip,facing,width,bend,tone,shape='oval',organ=1,endTone=tone){
    if(shape==='maple')return this.palm(root,tip,facing,width,tone);
    if(organ===1&&shape==='triplinerved')organ=6;
    if(organ===1&&(shape==='strap'||shape==='sword'))organ=7;
    const axis=tip.clone().sub(root);
    const [side,normal]=frame(axis.clone().normalize(),facing);
    const rows=this.close?({toothed:14,fringe:14,lobed:10}[shape]||6):3;
    const cols=this.close&&organ===2?4:2;
    const base=this.organs.length;
    for(let j=0;j<=rows;j++){
      const t=j/rows,s=sin(t*PI);
      const w=width*.5*Math.max(.012,outlines[shape](s,t));
      const center=axis.clone().multiplyScalar(t).add(root);
      for(let i=0;i<=cols;i++){
        const v=2*i/cols-1,edge=v*v;
        const wave=(.05*sin(t*12.0+v*2.2)+.04*sin(t*27.0))*edge*w;
        const x=v*w, arch=bend*(s-.43*t*t)+wave-w*edge*.22;
        const light=.80+.20*t+.09*s+(1-edge)*.10;
        this.vertex(center.x+side.x*x+normal.x*arch,center.y+side.y*x+normal.y*arch,center.z+side.z*x+normal.z*arch,
          (v+1)/2,t,organ,tone,light,endTone,t*t*(3-2*t));
      }
    }
    this.faceGrid(base,cols,rows);
  }

  // A connected lamina with three pointed lobes and a single petiole.
  palm(root,tip,facing,width,tone){
    const axis=tip.clone().sub(root);
    const [side,normal]=frame(axis.clone().normalize(),facing);
    const outline=[[0,-.08],[-.28,-.06],[-.41,.29],[-.62,.65],[-.24,.53],[0,1],[.24,.54],[.62,.66],[.40,.28],[.27,-.06],[0,-.08]];
    const base=this.organs.length,rows=this.close?4:2,cols=outline.length-1;
    for(let j=0;j<=rows;j++){
      const r=Math.max(.002,j/rows);
      for(const [x,y] of outline){
        const bulge=width*.105*sin(r*PI)-width*.03*r;
        const p=root.clone().addScaledVector(axis,y*r).addScaledVector(side,x*width*r).addScaledVector(normal,bulge);
        this.vertex(p.x,p.y,p.z,.5+x*r,.11+.84*y*r,4,tone,.90+.21*r+.08*y);
      }
    }
    this.faceGrid(base,cols,rows);
  }

  fruit(p,rx,ry,tone,rough=0){
    const small=rx<.013;
    const rows=this.close&&!small?8:3,sides=this.close&&!small?12:5,base=this.organs.length;
    for(let j=0;j<=rows;j++){
      const t=j/rows,b=t*PI,s=sin(b);
      for(let i=0;i<=sides;i++){
        const u=i/sides,a=u*turn;
        const k=1+rough*s*cos(a*5+b*7)*sin(b*9-a*3);
        this.vertex(p.x+rx*k*s*cos(a),p.y-ry*cos(b),p.z-rx*k*s*sin(a),u,t,rough>.06?8:3,tone,.78+.3*t+.08*cos(a*7+b*4)*rough);
      }
    }
    this.faceGrid(base,sides,rows);
  }

  detail(p,size){
    this.details.push({p,size});
  }

  finish(){
    const g=new BufferGeometry();
    for(const [key,data,size] of [
      ['position',this.positions,3],['color',this.colors,3],['uv',this.uvs,2],['plantOrgan',this.organs,1],
    ])g.setAttribute(key,new Float32BufferAttribute(data,size));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}
