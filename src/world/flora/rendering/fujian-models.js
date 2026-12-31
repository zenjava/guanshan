import {flowerSize, flowerSpray} from './fujian-flowers.js';
import {offset, PlantMesh, plantRandom, point, radial, turn, up} from './fujian-mesh.js';

const {sin,cos,PI}=Math;
const spiral=2.39996, stem=0x63753f, petiole=0x7e8a49;

function simpleLeaf(mesh,s,p,a,size,lift,tone=s.green){
  const heel=mesh.close?offset(p,a,size*.16,lift*size*.09):p;
  const tip=offset(heel,a,size,lift*size);
  if(mesh.close)mesh.stem(p,heel,size*.016,s.leaf==='maple'?0xa16747:petiole);
  mesh.blade(heel,tip,up,size*s.width,size*.16,tone,s.leaf);
  return heel.clone().lerp(tip,.50);
}

function leaf(mesh,s,p,a,size,lift,rand,tone=s.green){
  if(!s.pairs)return simpleLeaf(mesh,s,p,a,size,lift,tone);
  const end=offset(p,a,size,lift*size),mid=offset(p,a,size*.52,lift*size*.65+size*.11);
  mesh.tube([p,mid,end],[size*.014,size*.010,size*.004],petiole,4);
  for(let j=0;j<s.pairs;j++){
    const t=(j+1)/(s.pairs+1),q=t<.5?p.clone().lerp(mid,t*2):mid.clone().lerp(end,t*2-1);
    const l=size*(.38+.08*sin(PI*t)-.13*t);
    for(const side of [-1,1]){
      const dir=a+side*(1.04+.22*t);
      if(s.bipinnate){
        const sub=offset(q,dir,l,.19*l);
        mesh.stem(q,sub,l*.016,petiole);
        for(let k=1;k<=2;k++)for(const sign of [-1,1]){
          const at=q.clone().lerp(sub,k/2.6);
          simpleLeaf(mesh,s,at,dir+.83*sign,l*(.69-.094*k),.12,tone);
        }
      }else simpleLeaf(mesh,s,q,dir,l,rand(-.31,.35),tone);
    }
  }
  return simpleLeaf(mesh,s,end,a,size*.29,lift*.62,tone);
}

const fruits={
  lychee:{tone:0xb7483a,size:.029,n:7,rough:.09},
  longan:{tone:0xb69059,size:.022,n:9,rough:.025},
  loquat:{tone:0xe39a34,size:.029,n:5,rough:.015,lift:1.33},
  bayberry:{tone:0x942446,size:.023,n:3,rough:.12},
  sweetgum:{tone:0x786642,size:.027,n:1,rough:.16},
  acorn:{tone:0xae8241,size:.024,n:2,rough:.018,lift:1.45},
  nandina:{tone:0xd44733,size:.012,n:19,rough:.02},
  ivy:{tone:0x333c62,size:.011,n:7,rough:.03},
  mock:{tone:0xc63b33,size:.013,n:1,rough:.08},
};

function fruitCluster(mesh,key,p,a,rand){
  const {tone,size,n,rough,lift=1}=fruits[key];
  for(let j=0;j<n;j++){
    const dir=a+j*spiral,r=size*rand(.76,1.12);
    const raised=key==='nandina'||key==='mock';
    const q=offset(p,dir,size*rand(1,4.2),size*rand(.78,3.5)*(raised?1:-1));
    mesh.stem(p,q,r*.10,stem);
    mesh.fruit(q,r,r*lift,tone,rough);
    if(key==='acorn')mesh.fruit(q.clone().addScaledVector(up,r*.71),r*1.14,r*.49,0x726343,.16);
    if(key==='loquat')mesh.fruit(q.clone().addScaledVector(up,-r*1.13),r*.29,r*.075,0x695036,.09);
    if(key==='sweetgum'){
      for(let k=0;k<(mesh.close?23:9);k++){
        const y=1-2*(k+.5)/23;
        const tip=q.clone().add(radial(k*spiral,r*Math.sqrt(1-y*y)*1.40,r*y*1.4));
        mesh.stem(q.clone().lerp(tip,.64),tip,r*.085,0x826c48,r*.013);
      }
    }
    mesh.detail(q,r);
  }
}

function twig(mesh,s,p,q,a,count,rand,bark){
  const mid=offset(p.clone().lerp(q,.52),a+.8,p.distanceTo(q)*.088,-p.distanceTo(q)*.08);
  const thick=Math.min(.027,p.distanceTo(q)*.026);
  mesh.tube([p,mid,q],[thick,thick*.56,thick*.12],bark);
  const first=s.habit==='rosette'?.48:.19;
  for(let j=0;j<count;j++){
    const t=first+(1-first)*j/count;
    const bud=t<.52?p.clone().lerp(mid,t/.52):mid.clone().lerp(q,(t-.52)/.48);
    const az=a+(s.paired?(j%2?-.98:.98):j*spiral);
    const size=s.size*rand(.69,1.31);
    const tone=s.tip&&rand()<.19?s.tip:s.green;
    const target=leaf(mesh,s,bud,az,size,rand(-.46,.54),rand,tone);
    if(!s.bloom&&!s.fruit&&j%3===0)mesh.detail(target,size*.56);
  }
}

function crown(mesh,s,rand,tree){
  const {h,habit}=s, spread=h*s.spread, bark=s.bark??0x765d45;
  const phase=rand(0,turn),trunkRadius=h*(habit==='banyan'?.042:.026);
  const roots=habit==='banyan'?8:tree?5:0;
  for(let j=0;j<roots;j++){
    const a=phase+j*spiral;
    const q=radial(a,trunkRadius*rand(3.1,5.3),-.06);
    mesh.tube([point(0,h*.047,0),q.clone().lerp(point(),.49).addScaledVector(up,h*.012),q],
      [trunkRadius*.62,trunkRadius*.38,trunkRadius*.048],bark);
  }
  const rise=tree?(habit==='banyan'?.70:.91):.57;
  const trunk=[point(0,-.13,0),radial(phase,h*.024,h*.24),radial(phase+.7,h*.050,h*rise*.72),radial(phase-.8,h*.040,h*rise)];
  mesh.tube(trunk,[trunkRadius,trunkRadius*.74,trunkRadius*.43,trunkRadius*.07],bark,mesh.close?12:7);
  const boughs=tree?({banyan:18,spire:19,open:13}[habit]||16):habit==='canes'?9:12;
  for(let i=0;i<boughs;i++){
    const t=(i+.35)/boughs,a=phase+i*spiral+rand(-.21,.21);
    const width={
      banyan:.93-.47*t*t, dome:.62+.37*sin(PI*t), round:.45+.55*sin(PI*t),
      rosette:.77+.24*sin(PI*t), spire:1-.81*t, tiers:1-.69*t,
      open:.52+.46*sin(PI*t*.91), canes:.6+.48*t,
    }[habit];
    const top=tree?(habit==='banyan'?.58+.27*t:.47+.46*t):.36+.56*t;
    const p=tree
      ? (t<.57?trunk[1].clone().lerp(trunk[2],t/.57):trunk[2].clone().lerp(trunk[3],(t-.57)/.43))
      : radial(a,h*.051,h*.018);
    const q=radial(a,spread*width*rand(.70,.99),h*top*rand(.94,1.04));
    const bend=p.clone().lerp(q,.56);
    bend.y+=h*(habit==='canes'?.013:habit==='banyan'?.065:-.018);
    const r=trunkRadius*(tree?.64-.31*t:.43);
    mesh.tube([p,bend,q],[r,r*.55,r*.11],bark);
    const twigs=tree?(s.bipinnate?3:s.pairs?5:8):habit==='canes'?4:6;
    for(let j=0;j<twigs;j++){
      const u=(j+.7)/twigs,start=u<.56?p.clone().lerp(bend,u/.56):bend.clone().lerp(q,(u-.56)/.44);
      const angle=a+(j%2?1:-1)*rand(.43,1.55);
      const reach=tree?spread*rand(.17,.36)*(1-.48*t):spread*rand(.22,.51);
      const end=offset(start,angle,reach,h*rand(.018,.114)*(habit==='banyan'?.64:1));
      twig(mesh,s,start,end,angle,s.bipinnate?2:s.pairs?4:tree?10:7,rand,bark);
      if(tree&&habit!=='open'&&j%2===0){
        const fork=start.clone().lerp(end,.48),forkAngle=angle+(i%2?-.86:1.06);
        const tip=offset(fork,forkAngle,reach*.86,h*rand(.034,.084));
        twig(mesh,s,fork,tip,forkAngle,s.pairs?3:6,rand,bark);
      }
      const fertile=j%3===1&&((tree?1:0)+i)%2===0 || j===twigs-1&&i%4===0;
      if(fertile&&s.bloom)flowerSpray(mesh,s.bloom,end,angle,flowerSize[s.bloom],rand);
      if(fertile&&s.fruit)fruitCluster(mesh,s.fruit,end,angle,rand);
    }
    if(habit==='banyan'&&i%2===0){
      for(let j=0;j<3;j++){
        const start=q.clone().lerp(bend,j*.12);
        const foot=offset(start,a+j*1.8,.16+j*.20,0);
        foot.y=j===1?-.075:rand(.18,1.26);
        mesh.tube([start,start.clone().lerp(foot,.35).add(radial(a-.9,.18)),
          start.clone().lerp(foot,.73).add(radial(a+1.8,.14)),foot],
          [h*.0058,h*.0041,h*.0035,h*(j===1?.007:.0010)],bark);
      }
    }
  }
}

function groundFlower(mesh,s,rand){
  const {h,habit}=s,phase=rand(0,turn);
  const shoots=habit==='branched'?5:habit==='fan'?3:s.bloom==='hosta'?3:4;
  const branch=[];
  for(let i=0;i<shoots;i++){
    const a=phase+i*spiral;
    const b=radial(a,h*rand(.035,.28),-.041),q=radial(a,h*rand(.13,habit==='runner'?.94:.44),h*rand(.63,.95));
    const mid=b.clone().lerp(q,.62).add(radial(a-.72,h*.056));
    branch.push([b,mid,q]);
    if(habit==='runner'){
      const runner=radial(a,h*.91,.016);
      mesh.tube([point(0,.013),runner.clone().lerp(point(),.47).addScaledVector(up,.015),runner],[.005,.004,.003],stem);
      b.copy(runner);mid.copy(b).lerp(q,.55);
    }
    mesh.tube([b,mid,q],[h*.015,h*.011,h*.006],stem);
    if(s.bloom==='hosta'){
      for(let j=0;j<5;j++){
        const at=mid.clone().lerp(q,j/5),bell=offset(at,a+j*1.1,.044,-.015);
        mesh.stem(at,bell,h*.006,stem);
        flowerSpray(mesh,s.bloom,bell,a+j*1.1,flowerSize[s.bloom]*rand(.68,1.01),rand);
      }
      mesh.fruit(q,.011,.022,0xd4dfbc);
    }else flowerSpray(mesh,s.bloom,q,a,flowerSize[s.bloom],rand);
    if(s.fruit)fruitCluster(mesh,s.fruit,mid,a,rand);
  }
  const bladeAxis=radial(phase);
  for(let j=0;j<s.leaves;j++){
    const a=phase+j*spiral,l=s.size*rand(.72,1.17);
    const [b,mid,end]=branch[j%shoots];
    if(habit==='fan'||habit==='bulb'){
      const t=j/(s.leaves-1)*2-1;
      const p=habit==='fan'?bladeAxis.clone().multiplyScalar(t*.12):radial(a,h*.125,-.025);
      const tip=habit==='fan'
        ?p.clone().addScaledVector(bladeAxis,t*l*.63).addScaledVector(up,l*(1-.26*t*t))
        :offset(p,a,l*rand(.23,.72),l*rand(.53,.91));
      mesh.blade(p,tip,radial(phase+PI/2),l*s.width,l*.16,s.green,s.leaf);
    }else if(habit==='runner'){
      const p=b.clone().lerp(mid,.27);
      for(let k=-1;k<=1;k++)simpleLeaf(mesh,s,p,a+k*.85,l,.33);
    }else{
      const p=habit==='branched'?mid.clone().lerp(j%2?end:b,j/s.leaves*.75):radial(a,h*.13,.01);
      simpleLeaf(mesh,s,p,a,l,habit==='rosette'?rand(.15,.55):rand(-.18,.43));
    }
  }
}

function vine(mesh,s,rand){
  const {h,habit}=s;
  const width=h*.69, bark=0x796046, rail=0x916c43;
  for(const x of [-width*.55,width*.55]){
    mesh.tube([point(x,-.22,0),point(x,h+.11,0)],[.050,.040],rail,7,5);
  }
  for(const y of [.22,.49,.76,1]){
    mesh.tube([point(-width*.61,y*h,0),point(width*.61,y*h,0)],[.023,.018],rail,6,5);
  }
  for(let i=0;i<5;i++){
    const phase=rand(0,turn),sign=i%2?1:-1,side=habit==='adhesive'?.049:.08;
    const start=point(sign*width*rand(.09,.33),-.08,side);
    const height=h*(i<2?1:.87+rand(0,.16));
    const nodes=[];
    for(let j=0;j<=17;j++){
      const t=j/17,a=phase+t*(habit==='twine'?turn*3.1:turn);
      const x=start.x+sign*width*.57*sin(t*2.28+i*.31)*t+cos(a)*.085*t;
      nodes.push(point(x,height*t-.08,side*(.91+.66*sin(a))));
    }
    mesh.tube(nodes,nodes.map((_,j)=>.022*(1-j*.049)),bark);
    for(let j=2;j<nodes.length;j++){
      const p=nodes[j],a=phase+j*spiral;
      const q=offset(p,j%2?0:PI,width*rand(.11,.28),rand(-.072,.18));
      twig(mesh,s,p,q,a,s.pairs?2:4,rand,bark);
      if(habit==='adhesive'&&j%3===1){
        const cup=point(p.x+.043,p.y-.037,.012);
        mesh.stem(p,cup,.0036,stem);
        mesh.fruit(cup,.009,.006,0x6b5c47);
      }
      if(j>7&&j%3===i%3&&s.bloom)flowerSpray(mesh,s.bloom,q,a,flowerSize[s.bloom],rand);
      if(j>7&&j%6===3&&s.fruit)fruitCluster(mesh,s.fruit,q,a,rand);
    }
  }
}

function fern(mesh,s,rand,phase){
  const narrow=s.id==='sword-fern';
  for(let i=0;i<s.leaves;i++){
    const a=phase+i*spiral,l=s.size*rand(.53,1.15),raise=rand(.54,.94);
    const n=narrow?15:7;
    const joints=Array.from({length:n+1},(_,j)=>{
      const t=j/n;
      return radial(a,l*t*(narrow?.88:.67),l*(raise*sin(t*1.93)-.27*t*t)-.025);
    });
    mesh.tube(joints,joints.map((_,k)=>l*(.011-.009*k/n)),petiole,4);
    for(let j=2;j<=n;j++){
      const t=j/n, reach=l*(narrow?.185:.47)*(1-.90*t**1.41);
      for(const side of [-1,1]){
        const angle=a+side*(narrow?1.21:1.04);
        const tip=offset(joints[j],angle,reach,reach*rand(-.12,.24));
        mesh.blade(joints[j],tip,up,reach*s.width,reach*.16,s.green,s.leaf);
        if(!narrow&&j===2){
          const from=joints[j].clone().lerp(tip,.37);
          mesh.blade(from,offset(from,angle+side*.72,reach*.52,.015),up,reach*.095,reach*.08,s.green,'lance');
        }
        if(j===Math.floor(n*.64))mesh.detail(tip.clone().lerp(joints[j],.30),l*.26);
      }
    }
  }
  if(narrow){
    for(let j=0;j<3;j++){
      const base=radial(phase+j*spiral,.063,.015),top=base.clone().addScaledVector(up,s.h*rand(.4,.63));
      const loop=Array.from({length:13},(_,k)=>{
        const t=k/12,a=t*turn*.89-.65,r=.052*(1-.81*t);
        return offset(top,phase+j*spiral,r*cos(a),r*sin(a));
      });
      mesh.tube([base,base.clone().lerp(top,.52),...loop],[.010,.009,...loop.map((_,k)=>.008-k*.00044)],0x789c48,6);
    }
  }
}

function seedHead(mesh,kind,p,a,rand){
  const style={
    silver:{l:.33,n:10,c:0xd1c4a7,feather:.104},
    reed:{l:.40,n:14,c:0x9b806e,feather:.127},
    cogon:{l:.18,n:10,c:0xe4ddc1,feather:.021},
    fountain:{l:.24,n:12,c:0xa88a75,feather:.037},
    foxtail:{l:.107,n:10,c:0x94ab52,feather:.023},
    flag:{l:.092,n:10,c:0xa1a24f,feather:.014},
  }[kind];
  const arch={silver:.36,reed:.27,cogon:.11,fountain:.69,foxtail:.43,flag:.58}[kind];
  const {l,n,c,feather}=style;
  const tip=offset(p,a,l*arch,l*(1-.71*arch));
  if(kind==='flag'){
    const stalk=p.clone().lerp(tip,.22),middle=p.clone().lerp(tip,.60);
    mesh.tube([p,stalk,middle,tip],[.004,.007,.010,.004],petiole,9);
    for(let j=0;j<22;j++){
      const base=stalk.clone().lerp(tip,(j+.15)/22);
      mesh.fruit(offset(base,j*spiral,.008,0),.0037,.0038,c);
    }
    mesh.detail(middle,l*.52);
    return;
  }
  if(kind==='cogon'||kind==='fountain'||kind==='foxtail'){
    // An arched, densely packed spike. The hulls branch from it and the
    // free bristles follow the taper, so the outline survives at a distance.
    const archPoint=t=>offset(p,a,l*arch*t*t,l*(1-.71*arch)*t);
    const profile=t=>.24+.76*sin(PI*(.08+.87*t))**.72;
    const radii=[0,.22,.48,.71,.89,1];
    mesh.tube(radii.map(archPoint),radii.map(t=>feather*.23*profile(t)),c,mesh.close?10:6,2);
    const count=mesh.close?62:30;
    for(let j=0;j<count;j++){
      const t=(j+.5)/count,angle=a+j*spiral,r=feather*profile(t);
      const root=archPoint(t),hull=offset(root,angle,r*.42,r*.27);
      const tip=offset(hull,angle,r*.66,r*(kind==='cogon'?.92:.48));
      mesh.blade(root,hull,up,r*.29,r*.053,c,'spoon',2);
      mesh.blade(hull,tip,up,r*(kind==='cogon'?.26:.11),r*.09,
        kind==='cogon'?0xf0e8d3:kind==='fountain'?0xbfa78f:0xa1ae62,'lance',2);
    }
    mesh.detail(archPoint(.66),l*.6);
    return;
  }
  mesh.stem(p,tip,.004,petiole,.0014);
  for(let j=0;j<n;j++){
    const t=(j+.3)/n,phase=a+j*spiral;
    const q=p.clone().lerp(tip,t);
    const r=feather*(.34+.66*sin(PI*t+.12))*(1-.44*t);
    const ray=offset(q,phase,r,l*(.41-.31*t));
    mesh.stem(q,ray,.0016,c,.0008);
    const grains=7;
    for(let k=0;k<grains;k++){
      const root=q.clone().lerp(ray,(k+1)/grains);
      const g=offset(root,phase+k*spiral,feather*rand(.24,.48),r*rand(.48,.74));
      if(!mesh.close&&k%2)continue;
      mesh.blade(root,g,up,kind==='silver'?.009:.0074,.002,c,'lance',2);
      if(mesh.close)mesh.stem(root,offset(g,phase,.01,.012),.00074,c,.00025);
    }
  }
  mesh.detail(p.clone().lerp(tip,.61),l*.55);
}

function grass(mesh,s,rand){
  const {h,habit}=s,phase=rand(0,turn);
  if(habit==='fern')return fern(mesh,s,rand,phase);
  const shoots=habit==='reed'?7:habit==='fan'?4:6;
  const stalks=[];
  for(let i=0;i<shoots;i++){
    const a=phase+i*spiral,b=radial(a,rand(.031,.128),-.045);
    const q=offset(b,a,h*rand(.08,habit==='reed'?.18:.36),h*rand(.70,.90)-(habit==='reed'?.26:.13));
    const mid=b.clone().lerp(q,.52);mid.x-=.026;
    mesh.tube([b,mid,q],[.010,.0075,.0043],stem,6);
    if(habit==='reed'){
      for(const t of [.31,.62,.81]){
        const p=t<.52?b.clone().lerp(mid,t/.52):mid.clone().lerp(q,(t-.52)/.48);
        const end=p.clone().addScaledVector(up,.015);
        mesh.tube([p,end],[.0135,.011],0x80894b,7);
      }
    }
    seedHead(mesh,s.head,q,a,rand);
    stalks.push([b,mid,q]);
  }
  for(let j=0;j<s.leaves;j++){
    const [b,mid,q]=stalks[j%shoots],a=phase+j*spiral;
    const rise=habit==='reed'?.64:habit==='fan'?.10:.32;
    const p=j%3===0?mid.clone().lerp(q,rand(.04,rise)):b.clone().lerp(mid,rand(0,rise));
    const len=s.size*rand(.56,1.14);
    const t=2*j/(s.leaves-1)-1;
    const tip=habit==='fan'?offset(p,phase,t*len*.44,len*(1-.29*t*t)):offset(p,a,len*rand(.53,.99),len*rand(.05,.47));
    mesh.blade(p,tip,habit==='fan'?radial(phase+PI/2):up,len*s.width,len*(habit==='fan'?.13:.37),s.green,s.leaf);
  }
}

export function fujianModel(s,kind,seed,close){
  const mesh=new PlantMesh(close),rand=plantRandom(seed);
  if(kind==='tree'||kind==='shrub')crown(mesh,s,rand,kind==='tree');
  if(kind==='flower')groundFlower(mesh,s,rand);
  if(kind==='vine')vine(mesh,s,rand);
  if(kind==='grass')grass(mesh,s,rand);
  return {geometry:mesh.finish(),details:mesh.details};
}
