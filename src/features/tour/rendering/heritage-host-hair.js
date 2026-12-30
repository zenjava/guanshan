import * as T from 'three';

import {skullPoint} from '../../player/rendering/walker-head.js';
const {sin,cos,PI}=Math;
const {lerp,clamp}=T.MathUtils;
// One geometry per cut, shared by every guide wearing it. Sizes are in
// millimetres in the Head frame. Front is +Z. Even at the back and in
// profile, the hair, wisps, parting, tie and hairpins have real depth.
export const cuts=['long','bob','braid','ponytail','bun','half','lob','twin'];

function style(cut){
  const pos=[],colors=[],faces=[],uv=[];
  let seed=51984;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const ink=[0x31261f,0x392b25,0x2e2423,0x3a2c27,0x332721].map(c=>new T.Color(c));
  const warm=new T.Color(0xb4624a), gold=new T.Color(0xdcb675), pearl=new T.Color(0xfff2d6);
  const v=(...p)=>new T.Vector3(...p);
  const pt=(p,c,f,u=.16,v=.11)=>{
    uv.push(u,v);
    pos.push(p.x*.001,p.y*.001,p.z*.001);
    colors.push(c.r*f,c.g*f,c.b*f);
  };
  // A tapered lock uses a parallel family of elliptical cross sections.
  // Fine, irregular light-catching ridges follow the same curve, including
  // where it bends round an ear or over a shoulder.
  function lock(points,width,depth,axis,options={}){
    const {steps=14,sides=10,shine=4,tint=ink[Math.floor(rand()*ink.length)],tip=.035,root=.5,
      curve=.87,roll=0}=options;
    const path=new T.CatmullRomCurve3(points.map(p=>v(...p)));
    const d=v(),normal=v(...axis),lat=v(),n=v(),point=v(),p=v(),prev=v();
    const start=pos.length/3;
    const phase=rand()*PI*2;
    const ribbons=[];
    for(let i=0;i<shine;i++){
      ribbons.push([.2+2.73*(i+rand())/shine,.09*(rand()-.5),.65+rand()*1.7]);
    }
    const stride=sides+shine*2;
    for(let j=0;j<=steps;j++){
      const t=j/steps;
      path.getPoint(t,point);path.getTangent(t,d);
      lat.crossVectors(normal,d);
      if(lat.lengthSq()<.0001)lat.copy(prev);
      lat.normalize();
      if(j&&lat.dot(prev)<0)lat.negate();
      prev.copy(lat);
      n.crossVectors(d,lat);
      const radius=lerp(root,1,Math.min(1,t*5))*(1-(1-tip)*T.MathUtils.smoothstep(t,curve,1));
      const w=width*radius,r=depth*radius;
      const angle=t*roll+.022*sin(t*8+phase);
      const along=.81+.22*sin(t*PI)+.085*cos(11*t+phase);
      const row=start+j*stride;
      function add(theta,out,shade){
        p.copy(point).addScaledVector(lat,(w+out)*cos(theta)).addScaledVector(n,(r+out)*sin(theta));
        pt(p,tint,along*shade,theta*.37,.04+t*.38);
      }
      for(let k=0;k<sides;k++){
        const a=2*PI*k/sides;
        add(a+angle,0,.94+.123*sin(a*11.5+phase)+.1*cos(a*5));
        if(j){
          const i=row+k,b=row+(k+1)%sides;
          faces.push(i-stride,b-stride,i,b-stride,b,i);
        }
      }
      for(let k=0;k<ribbons.length;k++){
        const [base,bend,light]=ribbons[k];
        const a=base+bend*sin(3*t+phase)+angle;
        const size=Math.min(.14,.27/width);
        add(a-size,.085*radius,light);
        add(a+size,.085*radius,light);
        if(j){
          const i=row+sides+2*k;
          faces.push(i-stride,i+1-stride,i,i+1-stride,i+1,i);
        }
      }
    }
  }
  function bead(x,y,z,rx,ry,rz,tint=pearl){
    const start=pos.length/3,steps=12;
    for(let j=0;j<=8;j++)for(let i=0;i<steps;i++){
      const a=i*PI*2/steps,b=PI*(j/8-.5);
      pt(v(x+rx*cos(b)*sin(a),y+ry*sin(b),z+rz*cos(b)*cos(a)),tint,.88+.12*sin(b));
      if(j){
        const k=start+j*steps+i,l=start+j*steps+(i+1)%steps;
        faces.push(k-steps,l-steps,k,l-steps,l,k);
      }
    }
  }


  // Loft a continuous sheet along the part. Each station goes from the
  // part over one side of the crown, then either to the nape or the ends.
  // Loose locks are wisps on top of this surface, not separate cylinders.
  const fringe=cut==='bob'||cut==='ponytail'||cut==='twin';
  const low=cut==='long'||cut==='lob'||cut==='half'||cut==='bob';
  const centre=fringe?4:cut==='braid'?19:cut==='long'?-13:cut==='bun'?6:-21;
  const H=cut==='bob'?31:cut==='lob'?89:cut==='long'?249:185;
  const base=new T.Color(0x382b25);
  const smooth=T.MathUtils.smoothstep;
  const K=PI*2;
  function panel(w,h,dir,sample){
    const start=pos.length/3;
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      sample(i/w,j/h,i,j);
      if(j&&i){
        const b=start+j*(w+1)+i,a=b-w-1;
        if(dir<0)faces.push(a-1,b-1,a,b-1,b,a);
        else faces.push(a-1,a,b-1,b-1,a,b);
      }
    }
  }
  // Soft graduated baby hairs, particularly along the temples. The scalp
  // follows the same sagittal landmarks as the head beneath it.
  panel(112,16,1,(u,t)=>{
    const a=u*K,d=cos(a),s=sin(a),temple=1-smooth(d,.18,.9);
    const row=212+11*cos(a*5+.4)+2.6*sin(a*75)+3.8*cos(a*31)+134*temple+393*(1-smooth(d,.19,.5))
      +173*(1-smooth(d,-.25,.09))+164*smooth(-d,.07,1);
    const p=skullPoint(a,lerp(row,-185,t),false);
    const puff=1.46+4*smooth(t,0,.22)+.38*sin(a*27+5*t);
    const x=p.x*1000, y=(p.y-1.527)*978;
    pt(v(x+s*puff*(1-t),y+3*t,p.z*1000+d*puff*(1-t)),
      base,.65+.18*sin(a*41+t*6),10*u,.065+.3*t);
  });
  for(const s of [-1,1]){
    const P=centre*s;
    const curtain=low&&(cut==='half'||cut==='long'&&s===1);
    const swept=cut==='long'||cut==='lob';
    const leading=swept?24:7;
    const front=swept?12:0;
    // x, y, z in the head frame. The extra row at the nape lets a tie or
    // braid leave the head along a tangent without uncovering the ears.
    const guides=[
      [[P,139,84],[P+15,140,89],[44+.27*P,135,79],[64,121,60],[72,101,39],[74,81,26]],
      [[P,148,86],[P+21,153,88],[50+.21*P,142,79],[68,126,59],[77,99,38],[76,74,26]],
      [[P,161,83],[P+22,164,82],[52+.19*P,153,71],[69,133,58],[78,103,36],[79,71,22]],
      [[P*.96,178,73],[P+24,179,74],[53+.21*P,163,63],[73,138,47],[82,104,31],[81,69,17]],
      [[P*.88,196,52],[P*.8+28,192,51],[57,176,45],[77,144,34],[84,108,19],[85,67,10]],
      [[P*.75,207,24],[P*.67+33,203,23],[62,184,21],[79,149,16],[86,110,5],[88,64,-1]],
      [[P*.62,211,-7],[P*.52+34,205,-12],[63,185,-9],[79,151,-12],[86,110,-15],[87,65,-16]],
      [[P*.42,206,-29],[P*.32+33,199,-32],[58,180,-37],[74,144,-42],[81,106,-42],[82,61,-39]],
      [[P*.31,195,-55],[P*.28+31,190,-58],[53,169,-64],[66,135,-66],[72,99,-64],[73,57,-62]],
      [[P*.22,180,-73],[P*.17+25,175,-77],[43,153,-85],[53,126,-86],[56,93,-85],[58,55,-82]],
      [[P*.09,161,-91],[P*.1+18,153,-94],[32,138,-98],[36,116,-101],[39,85,-99],[41,52,-96]],
      [[0,145,-100],[11,138,-103],[18,125,-106],[19,103,-108],[19,77,-107],[21,49,-102]],
      [[0,131,-106],[0,122,-109],[0,108,-110],[0,92,-110],[0,69,-110],[0,45,-104]]
    ];
    for(let k=0;k<guides.length;k++){
      const track=guides[k],u=k/12,back=smooth(u,.18,.89);
      const [rx,ry,rz]=track[5],w=1-smooth(u,0,.38);
      if(low){
        const h=H*(.91+.1*cos(u*7))-(k===0?front:0);
        const frontLayer=curtain?w:0;
        const z=lerp(rz-6,42,frontLayer);
        track.push([rx+3,26,z],[rx+3+frontLayer*6,-h*.18,lerp(z-5,76,frontLayer)],
          [(rx+1+frontLayer*6)*(1+.058*sin(8*u)), -h*.59,lerp(z-12,106,frontLayer)],
          [(rx-3+frontLayer*7)*(.97+.04*cos(7*u)), -h*.85,lerp(z-11,120,frontLayer)],
          [Math.max(0,rx-(cut==='bob'?14:6)+frontLayer*6),-h,lerp(z-6,117,frontLayer)]);
        if(k===12)for(const point of track)point[0]=0;
        if(!k)for(let n=6;n<track.length;n++)track[n][0]-=5*(n-5)/5;
      }else{
        const pony=cut==='ponytail'||cut==='bun',tieY=pony?133:22;
        // Pull the sides to the back in one uninterrupted sweep. The
        // leading contour tucks behind the ear, the rear rises to the tie.
        for(let j=2;j<6;j++){
          const q=smooth(j,1,6),d=track[j];
          const ht=pony?57:6;
          d[0]*=1-.082*q*back;
          d[1]+=q*(ht*(.49+.5*back)+8);
          d[2]-=q*leading*(1-back);
        }
        track.push([rx*.92,lerp(60,tieY,.26+.5*back),lerp(rz,-90,.45)],
          [rx*.74,tieY-13*back,lerp(rz,-103,.78)],
          [rx*.36,tieY-10,-101],[rx*.13,tieY,-106]);
      }
    }
    const curves=guides.map(row=>new T.CatmullRomCurve3(row.map(a=>v(a[0]*s,a[1],a[2]))));
    // A compact grid also serves as the interpolation basis for flyaways.
    const n=60,m=low?34:26,grid=[],normals=[],direction=new T.Vector3();
    const nx=x=>smooth(x,0,.14)*(1-smooth(x,.89,1));
    const growth=(x,y)=>.7*sin(67*x+4*y)+.48*sin(111*x-5*y)+.39*cos(29*x+5*y);
    for(let j=0;j<=m;j++){
      const t=j/m;
      const row=new T.CatmullRomCurve3(curves.map(c=>c.getPoint(t)));
      for(let i=0;i<=n;i++){
        const u=i/n,p=row.getPoint(u);
        direction.set(p.x,Math.max(0,p.y-108),p.z+7).normalize();
        const root=.34+.66*smooth(t,0,.1);
        const sway=(low?Math.max(0,.22*sin(1+u*11)+.62):.06)*smooth(t,.54,.99);
        p.addScaledVector(direction,(growth(u,t)*root+2.1*sin(16*u+4*t)*sway)*nx(u));
        if(low&&u<.93)p.y+=sway*(6.9*sin(55*u)+6.2*cos(147*u));
        if(!fringe&&u<.24){
          p.y-=smooth(t,.01,.48)*(1-smooth(t,.58,.89))*front*(1-smooth(u,.04,.22));
        }
        grid.push(p);
      }
    }
    const at=(x,y)=>grid[clamp(y,0,m)*(n+1)+clamp(x,0,n)];
    const normal=v(),along=v(),tmp=v();
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      along.subVectors(at(i,j+1),at(i,j-1));
      normal.subVectors(at(i+1,j),at(i-1,j)).cross(along).normalize();
      const p=at(i,j);
      tmp.set(p.x,Math.max(0,p.y-118),p.z+7);
      if(normal.dot(tmp)<0)normal.negate();
      normals.push(normal.clone());
    }
    panel(n,m,-s,(u,t,i,j)=>{
      const shade=.78+.145*sin(109*u+2*t)+.095*cos(37*u+3*t);
      pt(at(i,j),base,shade*(.79+.21*smooth(t,0,.12)),u*11,.055+.39*t);
    });
    function layer(u,t,offset){
      const fx=clamp(u*n,0,n-.00001),fy=clamp(t*m,0,m-.00001),i=fx|0,j=fy|0;
      const l=j*(n+1)+i;
      const a=v().lerpVectors(grid[l],grid[l+1],fx-i);
      const b=v().lerpVectors(grid[l+n+1],grid[l+n+2],fx-i);
      return a.lerp(b,fy-j).addScaledVector(normals[l],offset);
    }
    for(let i=0;i<56;i++){
      const u0=(rand()+i)/56,width=.004+rand()*.017;
      const phase=rand()*K,lift=.27+rand()*2.3;
      const start=i%4?.002:.15*rand(),end=.86+.14*rand(),tint=.69+.56*rand();
      panel(2,18,-s,(x,t)=>{
        const u=u0+(x-.5)*width+.007*sin(phase+5*t);
        const p=layer(u,lerp(start,end,t),(.25+sin(t*PI)*lift)*(.79+x*(1-x)));
        if(t>.85&&low)p.y-=9*smooth(t,.85,1);
        pt(p,base,tint,(x*.9+.05),.523+.436*t);
      });
    }
    // A few finer free ends at the jaw soften the outline in profile.
    for(let k=0;k<12;k++){
      const q=k/12,h=7+22*rand(),w=.3+rand()*.98;
      const path=new T.CatmullRomCurve3([v(s*(58+14*q),143,64-18*q),
        v(s*(73+4*q),103,45-17*q),v(s*(73+4*q),71,39-12*q),
        v(s*(69+6*q),39,36-6*q),v(s*(65+7*q),h,43-9*q)]);
      panel(1,14,1,(x,t)=>{
        const p=path.getPoint(t);
        p.x+=(x-.5)*w*1.53;
        p.z-=s*(x-.5)*w;
        pt(p,base,.94,.2+.53*x,.528+.422*t);
      });
    }
  }
  // Surface wisps tuck into the temples. Give the two sides different
  // radii, root positions and lengths, with the tips following the cheek.
  function wisp(points,width,angle,shade,coverage=.96,from=.565){
    const path=new T.CatmullRomCurve3(points.map(p=>v(...p)));
    const offset=rand()*.21;
    panel(4,16,-1,(u,t)=>{
      const p=path.getPoint(t),q=width*(u-.5)*(.86+.23*sin(t*PI))*(1-.86*smooth(t,.64,1));
      const b=angle*(.42+.6*t);
      p.x+=q*cos(b);p.z-=q*sin(b);
      p.z+=1.65*u*(1-u);
      pt(p,base,shade,offset+u*.58,lerp(from,coverage,t));
    });
  }
  for(const s of [-1,1]){
    if(!fringe){
      for(let i=0;i<17;i++){
        const q=i/16,m=10*rand(),front=6+22*q;
        const P=centre*s;
        const drop=(cut==='long'||cut==='lob'?22:cut==='braid'?14:6)*(P<0?1:.72);
        const x=s*(44+q*9+P*.38);
        const fall=drop*(1-q);
        wisp([[centre-s*m*.2,153+front,86-q*12],[centre+s*16,144+front,91-q*7],
          [x,138+front*.62-fall,88-7*q-P*.18],[s*(63+q*6),120+15*q-.92*fall,66+1.3*m-8*q],
          [s*(71+4*q),91+q*21-fall,47+m-11*q],[s*(75+5*q),62+q*26-fall,29+m-12*q]],
          8+rand()*6,s*1.05,.73+rand()*.53,.914,.328);
      }
      for(let i=0;i<6;i++){
        const d=rand();
        wisp([[centre,152+d*9,88],[centre+s*19,135+d*14,92],
          [s*(47+centre*s*.36),127+d*6-(s*centre<0?13:4),82+4*d],
          [s*(61+8*d),93-16*d,64],[s*(64+6*d),59-12*d,54],[s*(63+8*d),22,46]],
          .42+1.1*rand(),s*.7,1.09,.949,.61);
      }
    }
    if(low){
      for(let i=0;i<10;i++){
        const q=i/10,drop=cut==='bob'?16:cut==='lob'?39:70;
        wisp([[s*60,155,62-11*q],[s*74,117,51-12*q],[s*(74+10*q),71,42-11*q],
          [s*(71+14*q),35,41-11*q],[s*(70+18*q),7-drop*.48,48-9*q],[s*(56+24*q),-drop+14*rand(),64-17*q]],
          3+rand()*4.1,s*.8,.64+rand()*.54,.964,.505);
      }
    }
  }
  if(fringe){
    const shift=cut==='twin'?-16:cut==='bob'?10:-5;
    for(let i=0;i<39;i++){
      const a=(i-19)/19,x=a*67;
      const length=98-15*a*a+6*rand()+5*sin(4*a)+(cut==='bob'?-4:2);
      const q=4*sin(a*9)+rand()*3;
      wisp([[.23*x+shift,207,8],[.53*x+shift,187,69-14*a*a],
        [x*.82+shift*.6,158,92-24*a*a],[x+q*.62,128,97-36*a*a],
        [x+q*1.2+5*sin(a),length,96-43*a*a]],
        7.2+4*rand(),a*1.05,.79+.48*rand(),.953,.321);
    }
  }
  if(cut==='bun'||cut==='half'){
    const h=cut==='bun'?151:113;
    bead(0,h,-112,43,40,38,ink[1]);
    for(let j=0;j<10;j++){
      const a=PI*2*j/10,x=sin(a),y=cos(a);
      lock([[41*x,h+41*y,-99],[42*sin(a+.39),h+41*cos(a+.39),-124],
        [29*sin(a+.71),h+29*cos(a+.71),-147],[6*sin(a+1.4),h+6*cos(a+1.4),-145]],
        15,9,[x,y,-.48],{curve:.83,tip:.21,steps:11});
    }
    lock([[-64,h-11,-100],[-10,h,-125],[55,h+17,-116]],2,2,[0,0,-1],{tint:gold,shine:0,root:1,tip:.8});
    bead(55,h+17,-116,6,6,6);
  }
  if(cut==='ponytail'){
    bead(0,143,-107,30,25,23,warm);
    function pony(x,t,d){
      const a=K*x,b=sin(a),c=cos(a);
      const r=1+.056*sin(a*13+t*4)+.02*cos(a*21-3*t);
      return new T.CatmullRomCurve3([
        v(17*b,144,-110+13*c),v(34*b,157,-145+22*c),
        v(43*b,114,-160+30*c),v(47*b,51,-151+30*c),
        v(39*b+6,-26,-150+31*c),v(31*b+9,-101,-154+27*c),
        v(30*b+17,-156,-161+23*c),v(24*b+31,-186+9*cos(a*16),-168+20*c)
      ].map(p=>p.addScaledVector(v(b,0,c),d+(r-1)*20))).getPoint(t);
    }
    panel(54,25,-1,(x,t)=>pt(pony(x,t,0),base,.88+.18*sin(x*113),x*7,.06+.89*t));
    for(let i=0;i<29;i++){
      const u=i/29,q=rand()*1.8;
      panel(2,15,-1,(x,t)=>pt(pony(u+x*.036,t,.4+q),base,.91,x*.73,.52+.445*t));
    }
  }
  if(cut==='braid'||cut==='twin'){
    for(const s of cut==='twin'?[-1,1]:[1]){
      // The plait is modelled as three intertwining locks with a fabric tie.
      const length=cut==='twin'?158:209;
      if(cut==='braid'){
        for(let k=0;k<5;k++)lock([[0,62,-93],[s*57,31,-70],[s*(72+k*5),9,-31],[s*(75+k*4),2,29]],
          14,12,[s,.2,0],{tip:.54,steps:14});
      }
      for(let k=0;k<3;k++){
        const path=[];
        for(let j=0;j<=39;j++){
          const t=j/39,a=t*PI*5+2*PI*k/3;
          const z=lerp(9,119,Math.min(1,t*2.3)),r=1-.52*t;
          path.push([s*(83+sin(PI*t)*16+15*cos(a)*r),23-length*t,z+10*sin(2*a)*r]);
        }
        lock(path,14.8,11.5,[.2,0,1],{root:.93,tip:.62,curve:.44,steps:62,shine:6});
      }
      bead(s*83,23-length,119,15,7,14,warm);
      lock([[s*83,23-length,119],[s*82,4-length,124],[s*72,-23-length,125]],
        11,9,[0,0,1],{tip:.04,root:.83,curve:.32});
    }
  }
  // Small osmanthus pins on some styles, off-centre and clear of the glasses.
  if(cut==='long'||cut==='bob'||cut==='twin'){
    const sign=cut==='long'?-1:1;
    for(let j=0;j<2;j++){
      const x=sign*(76+4*j),y=110+j*13,z=58-7*j;
      for(let k=0;k<5;k++){
        const a=2*k*PI/5;
        bead(x+3.3*cos(a),y+4.4*sin(a),z-3.3*cos(a)*sign,3.25,3.25,3.25);
      }
      bead(x+sign*2,y,z+2,3.2,3.2,3.2,gold);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(faces);g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}

// A small shared strand texture. The lower strip is dense, the upper
// strip breaks up to individual fibres at the hairline and free tips.
function fibres(){
  const w=256,h=256,bytes=new Uint8Array(w*h*4);
  let state=331;
  const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const tones=Array.from({length:w},()=>.24+rnd()*.64);
  const ends=Array.from({length:w},()=>rnd());
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const t=y/h,alpha=t>.5;
    const j=(x+w+Math.round(1.3*sin(t*13)+1.4*cos(t*4)+1.3*sin(x*PI*2/w+t*3)))%w;
    const k=(y*w+x)*4;
    const b=tones[j]+.058*sin(j*.133+t*4)+.044*sin(j*.49+t*5)+.045*rnd();
    bytes[k]=bytes[k+1]=bytes[k+2]=Math.round(255*b);
    bytes[k+3]=alpha?255*clamp((ends[x]-.042-Math.max(0,(t-.825)*6.3)-.3*Math.pow(Math.abs(x/w-.5)*2,7))*7,0,1):255;
  }
  const map=new T.DataTexture(bytes,w,h);
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipMapLinearFilter;
  map.wrapS=T.RepeatWrapping;map.wrapT=T.ClampToEdgeWrapping;map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  return map;
}

export function guideHair(){
  const made=new Map();
  const map=fibres();
  const material=new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,roughness:.64,alphaTest:.42,bumpMap:map,bumpScale:.00016});
  return {
    wear(bone,previous,index,mirror){
      if(previous)previous.removeFromParent();
      const cut=cuts[index];
      if(!made.has(cut))made.set(cut,style(cut));
      const mesh=new T.Mesh(made.get(cut),material);
      mesh.name='发型 · '+cut;
      mesh.scale.x=mirror?-1:1;
      mesh.castShadow=mesh.receiveShadow=true;
      bone.add(mesh);
      return mesh;
    },
    dispose(){
      map.dispose();material.dispose();
      for(const g of made.values())g.dispose();
      made.clear();
    }
  };
}
