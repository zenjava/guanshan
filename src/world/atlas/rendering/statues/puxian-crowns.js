import {sculptFace} from './gold-head.js';
import {profile,sin,cos,PI,TAU,sides,S,abs,smooth as G,metal as g,stroke,span} from './gold-craft.js';
import {gold as c} from './puxian-craft.js';
import {lace,sweptTemple} from './puxian-openwork.js';
import {templeSeam} from './puxian-temples.js';

// Four + four + two. The upper four look into the gaps of the lower row.
// The armature narrows between each cantilevered coronet. The last pair
// faces the two chest panels, in line with the top of the reliquary.
// https://livechina.ipanda.com/2016/08/17/ARTINYK5mF3jkSvVa8D1hWJZ160817.shtml
// https://www.sohu.com/a/80241398_355516
// H077 and H099 show a more deeply bowed pair of side profiles, with
// chins slightly higher than the central face. H076 and H079 show the
// intermediate heads looking down between them and a more upright pair
// under the finial. Keep the shared earrings on the exact bisectors.
// Per face: pitch, turn off the radial axis, roll, jaw lift, breadth
// of the lower jaw and fullness below the cheekbone (local head units).
const neckRise=2.64;
const tiers=[
  {y:55.76+neckRise,s:.865,R:4.57,N:4,az:0,pitch:.107,faces:[
    [.111,0,0,0,.036,.08],[.189,-.051,.014,.63,.021,.152],
    [.132,.008,-.007,.09,.044,.098],[.202,.044,-.019,.69,.027,.132]
  ]},
  {y:70.89+neckRise,s:.712,R:3.71,N:4,az:PI*.25,pitch:.056,faces:[
    [.119,-.028,.016,.032,.042,.133],[.15,.022,-.018,.127,.024,.104],
    [.133,-.018,.013,.069,.039,.12],[.098,.031,-.016,.006,.032,.151]
  ]},
  {y:81.86+neckRise,s:.646,R:2.04,N:2,az:0,pitch:0,faces:[
    [.03,-.006,-.008,0,.012,.072],[.052,.011,.009,.064,.023,.09]
  ]}
];

function direction({y,s,R,pitch,faces},a,i){
  const [bow,turn,roll,lift,breadth,fullness]=faces[i];
  // Pivot about the brow band. Tipping around the base of the head
  // instead would push the forehead through the double row of pearls.
  const h=8.65*cos(bow)-5.38*sin(bow),d=8.65*sin(bow)+5.38*cos(bow);
  const tangent=s*(h*sin(roll)*cos(turn)-d*sin(turn));
  const radius=R+s*(8.65*sin(pitch)+5.38*cos(pitch)-d*cos(turn)-h*sin(roll)*sin(turn));
  const base=y+s*(8.65*cos(pitch)-5.38*sin(pitch)-h*cos(roll));
  // Work on the posed copy of each casting, leaving the shared sampled
  // surface intact. The whole eye and its inlay receive the same lift.
  function adjust(x,h,d){
    if(h>8.65)return [x,h,d];
    const raised=lift*(1-S(h,.36,8.65));
    if(h>5.55||d<0)return [x,h+raised,d];
    const u=abs(x),front=S(d,0,3.36)*(1-S(h,4.54,5.55));
    const jaw=front*(1-S(h,.28,3.32));
    // A broad chin rolls into a short muzzle. Round the projecting nose
    // into the two alar wings, especially at grazing angles on H077.
    const cheek=G(u,2.89,1.62)*G(h,3.14,1.64);
    const chin=G(u,0,1.85)*G(h,.56,.97);
    const muzzle=G(u,0,1.49)*G(h,2.41,.824);
    const nose=G(h,3.86,.46)*(.091*G(u,.84,.42)-.178*G(u,0,.818));
    return [x*(1+breadth*jaw+.013*front*cheek),h+raised,
      d+front*(fullness*cheek+.133*chin+.079*muzzle+nose)];
  }
  return {x:sin(a)*radius+cos(a)*tangent,y:base,z:cos(a)*radius-sin(a)*tangent,
    scale:s,yaw:a+turn,roll,bow,adjust,ears:false};
}
// Every moulding shares the same closed vertical section. The plates
// have a rolled lip, a full return face and an underside, so neither
// low-angle nor aerial views reveal floating strands or open backs.
const peaks=profile([[0,7.14],[.19,6.01],[.29,5.16],[.41,5.42],
  [.56,4.37],[.72,4.89],[.84,4.53],[1,5.65]]);
const moulding=[
  [0,-.09,c.shaded],[-.075,.053,c.incised],[.03,.183,c.satin],[.146,.19,c.edge],
  [.218,.055,c.shaded],[.29,.221,c.edge],[.383,.264,c.highlight],[.488,.17,c.middle],
  [.53,.055,c.shaded],[1.134,.048,c.middle],[1.2,.211,c.edge],[1.33,.261,c.highlight],
  [1.456,.168,c.satin],[1.52,.04,c.incised],[2.28,.051,c.shaded],
  [2.364,.212,c.edge],[2.513,.254,c.satin],[2.636,.062,c.shaded]
];
// The tapered leaves are solid lenticular castings. Their central fold
// becomes a ridge when seen from the front, a high bevel at grazing angles.
function leaf(k,place,x0,h0,x1,h1,bend,width,depth,lift,col,n=8,m=6){
  const dx=x1-x0,dh=h1-h0,len=Math.hypot(dx,dh);
  const nx=dh/len,ny=-dx/len;
  k.sheet(n,m,(u,v)=>{
    const theta=TAU*(u-.5),f=cos(theta),lateral=sin(theta);
    const arch=Math.max(0,sin(PI*v));
    const taper=arch**.61*(1.29-.61*v);
    const w=bend*arch+width*lateral*taper;
    const keel=f>0?f*(1-.442*lateral*lateral):f;
    return place(x0+dx*v+nx*w,h0+dh*v+ny*w,
      lift+depth*(keel*taper-.19*(1-arch)));
  },(u,v)=>v<.15||v>.95?c.shaded:Math.abs(u-.5)<.18?col:c.middle);
}
function flower(k,place,side){
  const petal=(...args)=>leaf(k,place,...args);
  if(side){
    petal(0,2.29,0,5.55,0,1.05,.57,.113,c.edge,10,8);
    for(const d of sides){
      petal(.22*d,2.47,1.93*d,4.34,-d*.43,.51,.499,.21,c.satin);
      petal(.13*d,2.39,1.98*d,3.25,d*.26,.36,.374,.288,c.edge);
    }
    return;
  }
  // A flame-shaped backplate supports a rosette and paired curled leaves.
  petal(0,2.32,0,6.94,0,3.06,.573,.129,c.shaded,16,10);
  for(const d of sides){
    petal(.18*d,2.41,2.72*d,5.64,.734*d,.74,.514,.291,c.satin,10,8);
    petal(1.76*d,2.36,4.37*d,5.21,.668*d,.772,.473,.234,c.edge,10,8);
    petal(3.21*d,2.42,5.76*d,4.14,-.72*d,.574,.428,.241,c.satin);
    petal(4.65*d,2.33,6.86*d,3.84,.198*d,.476,.409,.219,c.edge);
    petal(.12*d,2.43,3.24*d,3.39,.307*d,.374,.37,.486,c.edge);
    petal(.06*d,4.64,1.36*d,6.06,-.23*d,.439,.373,.352,c.edge);
  }
  petal(0,4.57,0,6.97,0,.574,.47,.32,c.edge,10,8);
  for(let j=0;j<8;j++){
    const a=j*TAU/8,x=sin(a),h=cos(a);
    const length=j%2?1.41:1.67;
    petal(x*.21,4.26+h*.21,x*length,4.26+h*length,
      .097,.463,.353,.618,j%2?c.satin:c.edge);
  }
  petal(0,3.53,0,5.03,0,.541,.472,.938,c.highlight,14,9);
}

function tiara(k,tier,detail){
  const {y,s,R,N,az}=tier;
  const n=N*(detail?(s>.8?44:32):10);
  const ht=y+s*9.201;
  const shell=(a,b,d)=>{
    const plane=cos(N*(a-az));
    const h=b+.165*plane;
    const seam=(1-plane)*.5;
    const seat=N===4?6.74-2.73*seam:5.74-3.08*seam;
    const fan=N===4?.345+.42*seam:.39+.14*seam;
    const flare=Math.max(0,b-2.84)**2*(.037+.034*(1-seam));
    const radius=R+(seat+fan*b+flare+d)*s;
    return [radius*sin(a),ht+s*h,radius*cos(a)];
  };
  // Put the join behind a temple leaf. Short guard segments match the
  // tangent at the two copies of that vertex, including the metallic rim.
  function sweep(rows,fn,tone,flip=false){
    const seam=az+PI/N;
    k.sheet(n+2,rows,(u,v,j,i)=>{
      const t=j===0?0:j===1?.00005:j===n+1?.99995:j===n+2?1:(j-1)/n;
      return fn(seam+TAU*t,v,i);
    },tone,flip);
  }
  sweptTemple(k,tier,detail);
  if(detail&&s>.8){lace(k,tier,shell,sweep);return}
  const trim=detail?moulding:[moulding[0],moulding[6],moulding[15],moulding[17]];
  const rim=detail?[
    [0,.062,c.shaded],[.234,.031,c.middle],[.68,.036,c.shaded],[.881,.094,c.satin],
    [.926,.19,c.edge],[.973,.162,c.satin],[1,.014,c.edge],[.983,-.264,c.middle],
    [.902,-.442,c.shaded],[.439,-.458,c.middle],[0,-.417,c.shaded]
  ]:[[0,.062,c.shaded],[.93,.115,c.edge],[1,0,c.edge],[.87,-.312,c.satin],[0,-.417,c.shaded]];
  const rows=trim.length+rim.length-2;
  sweep(rows,(a,v,i)=>{
    if(i<trim.length)return shell(a,trim[i][0],trim[i][1]);
    const [f,d]=rim[i-trim.length+1];
    const m=Math.acos(cos((a-az)*N))/PI;
    const top=peaks(m)[1];
    return shell(a,2.636+(top-2.636)*f,d);
  },(u,v)=>{
    const i=Math.round(v*rows);
    return (i<trim.length?trim[i]:rim[i-trim.length+1])[2];
  });
  sweep(detail?6:3,(a,v)=>{
    const [x,h,z]=shell(a,2.636,-.417);
    const rise=2.73*(1-(1-v)**5)+.118*sin(PI*v)*cos(a*N*5);
    return [x*(1-v),h+s*rise,z*(1-v)];
  },c.shaded);
  sweep(1,(a,v)=>{
    const [x,h,z]=shell(a,0,-.09);
    return [x*(1-.65*v),h+1.94*v,z*(1-.65*v)];
  },c.shaded,true);
  if(!detail)return;
  const mount=a=>(x,h,d)=>shell(a+x/(N===4?14:10.9),h,d);
  for(let j=0;j<N*2;j++)flower(k,mount(az+j*PI/N),j%2);
  for(let i=0;i<N*6;i++){
    const at=mount(az+i*TAU/(N*6));
    for(const d of sides)
      leaf(k,at,.04*d,1.53,1.11*d,2.243,.167*d,.212,.223,.128,c.edge,6,4);
  }
  // The bottoms of these hemispherical studs are embedded in the band.
  for(let j=0;j<12*N;j++){
    const a=az+j*TAU/(12*N);
    k.sheet(10,3,(u,v)=>{
      const t=v*PI*.5;
      return shell(a+.022*sin(t)*sin(TAU*u),.842+.26*sin(t)*cos(TAU*u),.029+.253*cos(t));
    },(u,v)=>v>.92?c.shaded:c.edge);
  }
}
export function tenDirections(k,p,detail){
  const n=detail?48:16;
  const stack=(rows,tone)=>k.revolve(rows.map(([y,r])=>[y+neckRise,r]),tone,n);
  // Narrow carved central shaft, with rounded neck folds between tiers.
  // The throat and its three folds belong to the mantle. Keep this
  // hidden core inside even the narrower, independently scaled sitter.
  const shaft=[[52.31,3.44],[55.67,3.52],[59,5.53],[64.12,6.2],
    [65.58,5.24],[66.51,4.23],[67.18,4.19],[67.28,4.3],[67.39,4.19],
    [70.08,4.17],[70.9,4.38],[74.34,5.21],[78.18,4.69],[79.22,3.81],
    [80.32,3.24],[80.52,3.35],[80.63,3.22],[82.32,3.27],[83.61,3.43],[88.32,3.29],[91.03,2.68]];
  stack(shaft,c.flesh);
  // H076. Double ogee mouldings run around the neck between tiers.
  // The lower rim disappears into the cap under each pierced diadem.
  if(detail)for(const [h,rise] of [[66.86,3.701],[79.99,2.106]]){
    for(let j=0;j<4;j++)for(const width of [1,.855]){
      const path=span(28,t=>{
        const b=2*t-1,a=PI*.5*j+b*.704*width;
        const curve=Math.sqrt(1-b**4)-.099*G(b,0,.23);
        const y=h+rise*width*curve;
        // Follow the same linear sections as revolve, embedding half
        // the bead into the neck even where it flares below the jaw.
        const edge=shaft.findIndex(([v])=>v>=y);
        const [lo,r0]=shaft[edge-1],[hi,r1]=shaft[edge];
        const r=r0+(r1-r0)*(y-lo)/(hi-lo)+.013;
        return [r*sin(a),y+neckRise,r*cos(a)];
      });
      stroke(k,path,width===1?.134:.081,width===1?c.edge:c.shaded,6,28);
    }
  }
  let center=0;
  for(const [j,tier] of tiers.entries()){
    const {N,az}=tier;
    for(let i=0;i<N;i++){
      const a=az+i*TAU/N;
      const h=k.part('普贤 · 第'+(j+1)+'层 · 头面'+(i+1),
        ()=>sculptFace(k,p.kind,detail,direction(tier,a,i)));
      templeSeam(k,tier,a+PI/N,detail);
      if(!i&&!j)center=h.centerY;
    }
    k.part('普贤 · 第'+(j+1)+'层花冠',()=>tiara(k,tier,detail));
  }
  stack([[90.43,2.98],[91.18,3.3],[91.83,3.23],[92.2,2.77],
    [92.77,1.94],[93.17,1.97],[93.67,1.29],[94.2,.89],[99.53,.085],[100,.012]],
  c.edge);
  if(detail){
    // Stacked chatra rings follow the exact taper of the finial.
    for(let i=0;i<12;i++){
      const t=i/12;
      k.ring(0,neckRise+94.15+t*5.31,0,.982-.869*t,.113-.067*t,g.sun,[PI*.5,0,0],20,5);
    }
    k.oval(0,neckRise+99.6,0,.138,.196,.138,c.satin,0,10);
  }
  return center;
}
