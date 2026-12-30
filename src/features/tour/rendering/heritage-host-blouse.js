import * as T from 'three';
import {guideHands} from './heritage-host-hands.js';
import {tiles} from '../../../world/graphics/surfaces.js';

const {sin,cos,PI,abs,pow,exp}=Math;
const {smoothstep,clamp,lerp}=T.MathUtils;
const signed=t=>Math.sign(t)*pow(abs(t),.93);
const bell=(x,r)=>exp(-x*x/(r*r));

// Sections of an unlined ramie blouse, given in the skeleton rest frame.
// The seam falls over the tapered shoulder, with gathering at the waist.
// [height, half-width, half-depth, displacement of the centre line]
const rows=[
  [.918,.164,.109,-.004],[.924,.17,.117,-.003],
  [.938,.169,.117,-.002],[.971,.163,.111,-.002],
  [1.007,.154,.105,0],[1.024,.151,.102,0],
  [1.034,.152,.104,0],[1.055,.144,.099,0],
  [1.087,.143,.099,0],[1.114,.148,.102,0],
  [1.15,.152,.104,0],[1.188,.159,.111,.002],
  [1.227,.167,.117,.005],[1.251,.174,.121,.006],
  [1.284,.18,.124,.007],[1.317,.184,.119,.006],
  [1.356,.191,.108,.004],[1.385,.204,.099,.002],
  [1.412,.206,.087,0],[1.43,.177,.079,0],
  [1.444,.127,.071,0],[1.456,.082,.066,0],
  [1.458,.067,.059,0],[1.458,.04,.039,0]
];

export function blouseMaterial(){
  const map=tiles['guide-linen']||null;
  return new T.MeshStandardMaterial({vertexColors:true,map,bumpMap:map,bumpScale:.00042,roughness:.93,side:T.DoubleSide});
}

// The new panels, hand-sewn trim and frog closures share the body's skeleton.
// Append them after the face, so no player buffers or landmarks are changed.
export function cutBlouse(g,bones,index,cloth,seams,panel){
  const n=64,start=g.attributes.position.count,first=index.length;
  const spine=bones.findIndex(b=>b.name==='Spine'),chest=bones.findIndex(b=>b.name==='Chest');
  for(const i of panel)index.push(i);
  const data={position:[],normal:[],color:[],skinIndex:[],skinWeight:[],uv:[]};
  const count=()=>start+data.position.length/3;
  const point=(x,y,z,u,v,tint,shade)=>{
    const w=smoothstep(y,1.075,1.305);
    cloth.push(count(),tint,shade);
    data.position.push(x,y,z);data.normal.push(0,0,0);data.color.push(1,1,1);
    data.uv.push(u,v);data.skinIndex.push(spine,chest,0,0);data.skinWeight.push(1-w,w,0,0);
  };
  function row(segments,previous){
    const a=count()-segments-1;
    seams.push(a,a+segments);
    if(!previous)return;
    for(let i=0;i<segments;i++){
      const k=a+i,b=k-segments-1;
      index.push(b,b+1,k,k,b+1,k+1);
    }
  }
  function section([h,w,d,o],angle){
    const s=sin(angle),c=cos(angle);
    const gather=bell(h-1.04,.106),lower=1-smoothstep(h,.924,1.136);
    const fold=.009*sin(5*angle+h*4)+.007*cos(11*angle-h*7)+.004*sin(21*angle+h*11)
      +gather*(.013*sin(8*angle+23*h)+.009*cos(14*angle-50*h))
      +lower*.023*sin(13*angle+4*h);
    const x=w*signed(s)*(1+fold);
    const y=h-.009*lower*c*c+.003*lower*sin(6*angle+1)
      -.016*pow(abs(s),2.1)*bell(h-1.415,.059);
    const z=o+d*signed(c)*(1+fold)+.0025*bell(h-1.257,.065)*bell(abs(x)-.073,.053)*Math.max(0,c);
    return [x,y,z];
  }
  // Map the full motif once on the front. The rear uses the unembroidered
  // centre of the same bolt. Start the UV seam under the left arm.
  for(const [j,r] of rows.entries()){
    for(let i=0;i<=n;i++){
      const u=i/n,t=2*PI*u-PI*.5,[x,y,z]=section(r,t),c=cos(t);
      const front=i<=n/2;
      const U=front?clamp(.5+x*3.29,.004,.996):.592-x*.94;
      const V=clamp((y-.919)/.542,.012,.995);
      const shade=(.94+.055*Math.max(0,c))*(1-.12*bell(y-1.452,.028)-.07*bell(y-1.036,.008))*(j===0?.62:1);
      point(x,y,z,U,V,0,shade);
    }
    row(n,j);
  }
  // Raised band collar with a small split and a contrasting folded edge.
  const collar=[[1.426,.082,.076],[1.44,.08,.072],[1.454,.075,.069],
    [1.471,.069,.064],[1.477,.068,.0635],[1.479,.066,.062],
    [1.478,.064,.06],[1.469,.063,.059],[1.446,.061,.058]];
  for(const [j,[h,w,d]] of collar.entries()){
    for(let i=0;i<=n;i++){
      const a=i*2*PI/n,c=cos(a);
      const dip=.036*Math.max(0,c)**3+.009*bell(sin(a),.15)*Math.max(0,c);
      const shade=j>=6?.66:.95;
      point(w*sin(a),h-dip,d*c+.006*Math.max(0,c),.51+.04*sin(a),.4+(h-1.43),j===4||j===5?2:0,shade);
    }
    row(n,j);
  }
  // A rouleau seam curves from the neck to the right side. Compute the
  // depth on the already shaped cloth, including folds and shoulder slope.
  function outer(x,y){
    let k=1;while(k<rows.length-1&&y>rows[k][0])k++;
    const a=rows[k-1],b=rows[k],q=clamp((y-a[0])/(b[0]-a[0]),0,1);
    const r=a.map((v,i)=>lerp(v,b[i],q));
    const t=Math.asin(clamp(Math.sign(x)*pow(abs(x)/r[1],1/.93),-.99,.99));
    return section(r,t)[2]+.0027;
  }
  function stitch(points,radius,dye=2,shade=.82){
    const path=new T.CatmullRomCurve3(points.map(([x,y,d])=>new T.Vector3(x,y,outer(x,y)+(d||0))));
    const tube=new T.TubeGeometry(path,Math.max(14,points.length*2),radius,6,false);
    const a=tube.attributes.position,k=count();
    for(let i=0;i<a.count;i++){
      point(a.getX(i),a.getY(i),a.getZ(i),.52+a.getX(i),.38+a.getY(i)-1,dye,shade);
      if(i%7===0)seams.push(k+i,k+i+6);
    }
    for(const id of tube.index.array)index.push(k+id);
  }
  const edge=[];
  for(let i=0;i<=22;i++){
    const u=i/22;
    edge.push([.139*smoothstep(u,0,1),1.435-.177*u]);
  }
  stitch(edge,.0017);
  for(const [x,y] of [[.005,1.41],[.068,1.349],[.126,1.29]]){
    for(const s of [-1,1])stitch([[x,y,.002],[x+s*.013,y+.005,.002],[x+s*.02,y,.002],
      [x+s*.012,y-.004,.002],[x,y,.001]],.00142,2,.96);
    stitch([[x-.002,y-.002,.002],[x,y+.0026,.004],[x+.0025,y,.004],[x,y-.002,.005]],.00266,2,.88);
  }
  g.addGroup(first,index.length-first,5);
  const hands=index.length;
  guideHands(data,index,bones,count,seams);
  g.addGroup(hands,index.length-hands,1);
  for(const [key,extra] of Object.entries(data)){
    const source=g.attributes[key];
    const buffer=new source.array.constructor(source.array.length+extra.length);
    buffer.set(source.array);buffer.set(extra,source.array.length);
    g.setAttribute(key,new T.BufferAttribute(buffer,source.itemSize,source.normalized));
  }
}
