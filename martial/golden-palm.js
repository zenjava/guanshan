import { Color, Vector3 } from 'three';

const {PI,sin,cos,max,min,pow}=Math, TAU=PI*2;
const V=()=>new Vector3();
const leaf=new Color('#fff2ba'), ivory=new Color('#fffbe0'), gold=new Color('#ffbb45');
const amber=new Color('#c0631f'), white=new Color('#fffceb');
const saturate=x=>min(1,max(0,x));
const ease=x=>x*x*(3-2*x);

// An actual swept hand, in (span, finger length, palm normal) coordinates.
// Build its rings once on first use. Varying the axes lets the same geometry
// flex, turn into a foreshortened strike, then leave a pressed relief.
let template;
function sculpt(){
  const points=[],faces=[],edges=[],folds=[];
  function point(x,y,z){points.push({x,y,z});return points.length-1}
  function sweep(rows,n,finger){
    let prev;
    for(const [x,y,z,w,h,angle=0] of rows){
      const row=[];
      for(let i=0;i<n;i++){
        const a=TAU*i/n;
        row.push(point(x+cos(a)*w*cos(angle),y-sin(angle)*cos(a)*w,z+sin(a)*h));
      }
      if(prev){
        for(let i=0;i<n;i++){
          const j=(i+1)%n,a=TAU*(i+.5)/n;
          // Amber underside, soft raised pads, a burnished key light and
          // screen-independent edge gilding. No lights or texture uploads.
          const shade=.36+.33*sin(a)-.16*cos(a)+.15*cos(2*a)+(finger?.05:0);
          const hot=pow(max(0,cos(a-2.12)),22);
          const tint=amber.clone().lerp(gold,saturate(shade)).lerp(leaf,.36*hot);
          faces.push([prev[i],prev[j],row[j],row[i],tint,sin(a)]);
        }
        edges.push([prev[0],row[0]],[prev[n/2],row[n/2]]);
      }
      prev=row;
    }
  }
  sweep([
    [-.06,-1.03,0,.26,.09],[-.05,-.93,0,.36,.14],[-.06,-.75,0,.39,.159],
    [-.055,-.55,.012,.467,.19],[-.02,-.37,.01,.532,.186],[0,-.18,.009,.55,.162],
    [.018,.018,0,.558,.148],[.022,.131,-.006,.555,.139],[.018,.185,0,.48,.089],
    [.02,.208,.007,.37,.041],
  ],16,false);
  // Proximal, intermediate and distal joints are distinct cross-sections.
  // The little finger starts lower. The thumb is abducted and opposed.
  const fingers=[
    [-.387,.048,-.042,.134,.85,-.118],[-.106,.103,-.008,.145,1.021,-.044],
    [.181,.098,-.012,.138,.955,.041],[.437,.034,-.035,.118,.762,.114],
    [-.365,-.59,.042,.183,.948,-.804],
  ];
  for(let k=0;k<5;k++){
    const [x,y,z,w,length,a]=fingers[k],thumb=k===4;
    const centre=t=>[x+sin(a)*t*length+(thumb?.118*t*t:0),
      y+cos(a)*t*length+(thumb?.134*t*t:0),z+.068*t*t+.016*sin(PI*t)];
    const rows=[];
    for(const [t,r] of [[0,.98],[.11,1.03],[.29,.895],[.415,.94],[.473,.876],
      [.604,.783],[.686,.828],[.745,.76],[.857,.728],[.933,.624],[.985,.37],[1,.033]]){
      rows.push([...centre(t),r*w,r*w*.81,a+(thumb?.39*t:0)]);
    }
    sweep(rows,10,true);
    for(const t of thumb?[.515]:[.39,.678]){
      const [cx,cy,cz]=centre(t);
      folds.push([point(cx-w*.59,cy+w*.51*sin(a),cz+w*.6),
        point(cx,cy-.019,cz+w*.76),point(cx+w*.55,cy-w*.54*sin(a),cz+w*.57)]);
    }
  }
  for(const curve of [
    [[-.448,-.02,.121],[-.23,-.123,.173],[-.14,-.326,.206],[-.145,-.556,.196],[-.195,-.72,.146]],
    [[-.348,.01,.129],[-.10,-.074,.168],[.114,-.089,.155],[.329,-.034,.129],[.464,.008,.093]],
    [[-.391,-.077,.139],[-.18,-.205,.184],[.099,-.29,.196],[.333,-.427,.149]],
    [[-.38,-.817,.066],[-.217,-.843,.131],[.062,-.844,.148],[.259,-.795,.096]],
  ])folds.push(curve.map(p=>point(...p)));
  faces.sort((a,b)=>a[5]-b[5]);
  return {points,faces,edges,folds};
}

export function goldenPalm({beam,ring,tint,glow,polar,add}){
  const {points,faces,edges,folds}=template??=sculpt();
  const transformed=points.map(V),origin=V(),across=V(),along=V(),normal=V(),up=V();
  const a=V(),b=V(),c=V(),d=V(),trail=V(),pre=V();
  const place=(out,x,y,z,scale)=>out.copy(origin)
    .addScaledVector(across,x*scale).addScaledVector(up,y*scale).addScaledVector(normal,z*scale);
  function hand(scale,tilt,flex,alpha,depth){
    const co=cos(tilt),si=sin(tilt);
    up.copy(along).multiplyScalar(si);up.y=co;
    normal.copy(along).multiplyScalar(-co);normal.y=si;
    for(let i=0;i<points.length;i++){
      const {x,y,z}=points[i],bend=max(0,y-.21);
      place(transformed[i],x*(1-flex*.09),y-bend*bend*.28*flex,
        (z+bend*bend*.27*flex)*depth,scale);
    }
    for(const [i,j,k,l,color,nz] of faces){
      tint.quad(transformed[i],transformed[j],transformed[k],transformed[l],color,
        alpha*(nz<0?.32:.89));
    }
    for(const [i,j] of edges)beam(transformed[i],transformed[j],.019*scale,ivory,alpha*.96);
    for(const curve of folds)for(let i=1;i<curve.length;i++){
      const p=transformed[curve[i-1]],q=transformed[curve[i]];
      beam(p,q,.022*scale,amber,.74*alpha,.62*alpha,false);
      beam(p,q,.008*scale,leaf,.83*alpha);
    }
    // Double aureole and a carved lotus centred on the thenar pad.
    for(let k=0;k<2;k++){
      const r=k?.186:.235;
      place(a,.06+r,-.436,.211*depth,scale);
      for(let i=1;i<=28;i++){
        const phi=TAU*i/28;
        place(b,.06+r*cos(phi),-.436+r*sin(phi),.213*depth,scale);
        beam(a,b,(k?.008:.015)*scale,k?gold:ivory,alpha*.95);
        a.copy(b);
      }
    }
    for(let i=0;i<8;i++){
      const phi=TAU*i/8;
      place(a,.06,-.436,.222*depth,scale);
      place(b,.06+.092*cos(phi-.38),-.436+.092*sin(phi-.38),.224*depth,scale);
      place(c,.06+.164*cos(phi),-.436+.164*sin(phi),.222*depth,scale);
      place(d,.06+.092*cos(phi+.38),-.436+.092*sin(phi+.38),.224*depth,scale);
      tint.quad(a,b,c,d,white,alpha*.82);
      glow.quad(a,b,c,d,gold,alpha*.63);
    }
  }
  function bed(q,radius,t,alpha){
    // A separate ring of petals lifts off the ground on impact.
    for(let i=0;i<16;i++){
      const phi=TAU*i/16,odd=i%2;
      const r=radius*(odd?.88:1),height=.06+t*(odd?.39:.56);
      polar(a,q,phi,.32*r,.038);
      polar(b,q,phi-.165,r*.677,height*.49);
      polar(c,q,phi,r,height);
      polar(d,q,phi+.165,r*.677,height*.49);
      tint.quad(a,b,c,d,odd?gold:ivory,alpha*.31,alpha*.08);
      beam(b,c,.037,leaf,alpha*.72,alpha);
      beam(c,d,.037,gold,alpha,alpha*.66);
    }
  }
  return function cast(skill,p,q){
    const delay=skill.delay,total=delay+skill.interval+.61;
    const path=q.clone().sub(p).setY(0);
    if(path.lengthSq()<1e-6)path.z=-1;
    path.normalize();
    const distance=p.distanceTo(q),h=min(4.36,max(2.52,distance*.243));
    add(total,f=>{
      const t=f*total,u=saturate(t/delay),after=max(0,t-delay);
      const approach=ease(saturate((u-.04)/.7)),turn=ease(saturate((u-.48)/.5));
      const dive=pow(saturate((u-.5)*2),2.36),decay=saturate(1-after/.59);
      along.copy(path);across.set(-along.z,0,along.x);
      // Start beyond the hand, rise to show the five fingers, flatten just
      // before contact and leave a shallow gold impression as the light dies.
      origin.copy(p).lerp(q,.09+.91*approach);
      origin.y+=1.16*(1-approach)+h*approach*(1-dive)+.104;
      const handSize=min(1.96,1.08+.085*distance);
      const size=(.21+handSize*ease(saturate(u*1.62)))*(1+.084*sin(after*13));
      const opacity=min(1,u*8)*decay;
      if(u<1){
        const angle=turn*1.4+.11;
        for(let i=0;i<5;i++){
          const phi=TAU*i/5+u*1.52;
          for(let j=0;j<=14;j++){
            const r=j/14,theta=phi+r*1.27;
            trail.copy(origin).addScaledVector(across,size*cos(theta)*(.93-r*.45));
            trail.y+=size*(sin(theta)*.99+r*.6+turn*r*1.3);
            trail.addScaledVector(along,-.54*r);
            if(j)beam(pre,trail,.05*(1-.67*r),i%2?leaf:gold,opacity*(1-r),opacity*(1-r));
            pre.copy(trail);
          }
        }
        hand(size,angle,1-approach,opacity,1);
        ring(q,skill.radius*(1.18-.18*u),.056,.046,gold,.68*u);
        ring(q,skill.core,.044,.055,leaf,.82*u);
      }else{
        const x=saturate(after/skill.interval),s=saturate((after-skill.interval)/.6);
        const edge=skill.radius+(skill.ripple-skill.radius)*ease(x);
        if(decay>0)hand(size,PI*.5,0,decay,.22);
        bed(q,edge*.82,ease(x),1-s);
        ring(q,edge,.129,.077,white,.94*(1-s));
        ring(q,edge+.08,.382,.066,gold,.61*(1-s),0,TAU,glow);
        ring(q,edge-.54,.044,.072,gold,.86*(1-s));
        if(s>0)ring(q,skill.ripple+1.05*ease(s),.067,.081,leaf,1-s);
        // Thin ballistic chips, each with its own drag and flight time.
        for(let i=0;i<38;i++){
          const phase=2.39996*i,v=saturate(after/(.32+(i%7)*.076));
          if(v>=1)continue;
          const radius=.51+(2.24+i%9*.39)*(1-(1-v)**2);
          polar(a,q,phase,radius,.09+v*(1-v)*(2.4+1.1*(i%6)));
          polar(b,q,phase+.016,radius+.114,.12+a.y-q.y-.24*v);
          beam(a,b,i%3?.038:.089,i%4?gold:white,1-v,.16);
        }
      }
    });
  };
}
