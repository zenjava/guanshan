import {kit,tint} from '../../../world/atlas/rendering/statues/mesh.js';

const {PI,sin,cos}=Math;
const stone=0x605656,iron=0x383340,steel=0xbcbdd2,wood=0x793a28,brass=0xcb8642,edge=0xefd096;
const sides=[-1,1];
function drum(a,r,y,h,c,n=20,tip=r){
  a.pole([0,y,0],[0,y+h,0],r,c,n,tip);
}
function rim(a,r,y,c,t=.05){
  a.ring(0,y,0,r,t,c,[PI/2,0,0],24,5);
}
function chain(a,x,y,z,len,n){
  const d=len/n;
  for(let j=0;j<n;j++)a.ring(x,y-j*d,z,d*.633,.033,iron,[0,j%2?1.34:.13,0],10,4);
}
function shard(a,x,z,h,slope,phase,ice){
  const W=h*(ice?.157:.045);
  const p=(k,t)=>{
    const width=W*(1-t*t*t);
    return [x+t*h*slope+width*cos(phase+k*PI/2),h*t-1.23,z+t*t*h*.109+width*sin(phase+k*PI/2)];
  };
  for(let i=0;i<4;i++){
    a.sheet(1,7,(u,v)=>p(i+u,v),(u,v)=>tint(ice?0x8dbcd5:0xc6ccdb,(i%2?.81:.365)+.34*v));
  }
  if(!ice){
    a.path([0,.2,.42,.68,.86,1].map(t=>p(0,t)),.031,0xf7e4b9,4,7);
    a.block(x+slope*h*.197,h*.197-1.193,z+.004*h,W*3.65,.146,W*.96,brass,phase);
  }
}
function bell(a){
  a.revolve([[.06,1.09],[.18,1.11],[.29,.92],[.523,.784],[1.413,.668],
    [1.65,.625],[1.836,.492],[1.953,.213],[1.964,.05]],brass,32);
  for(const [y,r] of [[.22,1.04],[.45,.841],[1.13,.722],[1.438,.679],[1.635,.638]])rim(a,r,y,edge);
  for(let j=0;j<16;j++)a.oval(.768*sin(j*PI/8),.76,.768*cos(j*PI/8),.074,.081,.074,edge,0,7);
  a.ring(0,2.15,0,.245,.08,iron);
  a.oval(0,-.073,0,.34,.31,.34,iron);
}
function press(a){
  a.block(0,.84,0,2.39,1.68,2.39,stone);
  for(const s of sides){
    a.block(.82*s,.86,0,.16,1.78,2.51,iron);
    a.block(0,.86,.82*s,2.51,1.79,.16,iron);
    chain(a,s*.82,6,0,4.315,17);
  }
  a.ring(0,.84,1.214,.419,.068,brass,0,8);
}
function horntip(a,x,y,z,s){
  const pt=t=>[x+s*(.875*sin(2.2*t)+t*.41),y+2.1*t**2,z-.32*t];
  for(let j=0;j<10;j++)a.pole(pt(j/10),pt((j+1)/10),.316-j*.031,edge,9,.285-j*.031);
}

function prop(a,light,kind,canopy){
  switch(kind){
    case 'tree':
      for(let j=0;j<21;j++){
        const t=j*2.41,h=1.22+j*.242,r=2.62-j*.066;
        const p=[r*sin(t),h+.61,r*cos(t)];
        a.pole([0,h,0],p,.19,iron,8,.086);
        a.pole(p,[p[0]*1.088,h+1.749,p[2]*1.127],.116,steel,7,.002);
        a.pole([p[0]*.59,h+.33,p[2]*.59],[p[0]*.61,h+.97,p[2]*.713],.102,steel,6,0);
      }
      drum(a,.51,0,7.42,iron,10,.051);break;
    case 'mirror':
      for(let j=0;j<4;j++)a.ring(0,2.37,0,1.65+j*.123,.065,j%2?brass:0x76b6ad,0,36);
      a.pole([0,2.37,-.07],[0,2.37,.05],1.61,0x35677c,36);
      for(let j=-3;j<=3;j++)light.path([[-.91,1.86+j*.17,.06],[-.334,2.14+j*.17,.073],[1.01,2.88+j*.17,.064]],.014,0x80c2cb,4,4);
      for(const s of sides)a.pole([s*1.66,0,0],[s*1.66,2.65,0],.117,brass);
      break;
    case 'steam':
      for(let j=0;j<6;j++){
        drum(a,1.259,j*.54,.519,0xbd8047);
        rim(a,1.265,j*.54+.34,wood);
        for(let k=0;k<8;k++)a.block(1.244*sin(k*PI/4),j*.54+.34,1.244*cos(k*PI/4),.095,.166,.09,brass,k*PI/4);
      }
      drum(a,1.29,3.27,.597,0xde995b,24,.346);
      a.ring(0,3.944,0,.149,.037,iron);
      break;
    case 'column':
      drum(a,.981,0,7.6,0xb04c28);
      for(let i=0;i<13;i++)rim(i%3?light:a,.992,.24+i*.564,i%3?0xf17429:brass,.069);
      for(let j=0;j<12;j++)a.pole([sin(j*PI/6),.4,cos(j*PI/6)],[sin(j*PI/6),7.2,cos(j*PI/6)],.04,brass,6);
      break;
    case 'cauldron':
      drum(a,.69,0,.984,iron,12,1.58);
      rim(a,1.565,1.037,brass,.098);
      drum(light,1.503,.994,.06,0xf88d19);
      for(const s of sides)a.ring(s*1.49,1.023,0,.275,.069,iron);
      for(let i=0;i<26;i++)light.oval(1.134*sin(i*4.16),1.066,.728*cos(i*2.66),.109,.11,.109,0xffc546,0,8);
      break;
    case 'horn':
      a.oval(0,1.01,0,.862,1.1,.954,stone,0,16);
      a.oval(0,.614,.747,.62,.531,.67,iron);
      for(const s of sides){
        horntip(a,.49*s,1.63,.05,s);
        a.oval(s*.37,1.293,.841,.205,.117,.065,brass,[0,.27*s,.199*s]);
        a.oval(s*.251,.647,1.337,.116,.101,.068,iron);
      }
      a.ring(0,.23,1.4,.291,.068,brass);
      break;
    case 'tower':
    case 'pool':{
      const levels=kind==='pool'?2:4;
      for(let j=0;j<levels;j++){
        const w=2.34-.27*j,h=j*2.44;
        a.block(0,h+1.12,0,w*1.372,2.12,w*1.226,iron);
        for(let i=-2;i<=2;i++)light.block(i*w*.221,h+1.046,w*.617,.191,1.069,.071,kind==='pool'?0xf69550:0x82b3a6);
        canopy(a,0,h+2,0,w,w*.962,1.25,false);
      }
      break;
    }
    case 'pestle': case 'mill':
      drum(a,1.05,0,1.01,stone,20,1.28);
      rim(a,1.186,1.018,iron,.09);
      if(kind==='pestle')drum(a,.967,1.01,.014,iron,28);
      break;
    case 'chains':case 'bells':case 'shears':case 'block':
      for(const s of sides){
        a.pole([s*1.668,0,0],[s*1.668,7.1,0],.182,wood);
        a.block(s*1.668,6.27,0,.564,.265,.788,brass);
      }
      a.block(0,6.732,0,4.771,.389,.52,iron);
      if(kind==='bells')chain(a,0,6.44,0,2.83,15);
      if(kind==='chains')for(const s of sides)chain(a,s*.904,6.46,0,3.613,20);
      break;
    case 'flame':case 'saw':
      drum(a,.7,0,3.21,iron,9,.45);
      for(const h of [.34,1.94,2.164,2.94])rim(a,.752-.083*h,h,brass);
      break;
  }
}

function buildMotion(a,k,s){
  switch(k){
    case 'bells':bell(a);break;
    case 'block':press(a);break;
    case 'pestle':
      drum(a,.443,0,1.12,stone,16,.48);drum(a,.252,1.12,4.36,wood,14);rim(a,.449,.897,brass);
      break;
    case 'mill':
      drum(a,1.224,0,.657,stone);rim(a,1.221,.233,iron);
      drum(a,.182,.657,.23,wood);
      a.block(0,.866,0,3.02,.123,.16,wood);
      for(let j=0;j<19;j++)a.block(.801*sin(j*PI/9.5),.67,.801*cos(j*PI/9.5),.06,.035,.79,iron,j*PI/9.5);
      break;
    case 'saw':
      a.pole([0,0,-.124],[0,0,.124],1.73,steel,28);
      a.ring(0,0,.158,1.36,.049,iron);
      for(let i=0;i<28;i++){
        const t=i*PI/14;
        a.pole([1.68*sin(t),1.68*cos(t),0],[2.14*sin(t+.095),2.14*cos(t+.095),0],.196,steel,4,.004);
        if(i%4===0)a.oval(.864*sin(t),.864*cos(t),.126,.214,.214,.043,iron);
      }
      a.pole([0,0,-.277],[0,0,.277],.246,brass,10);
      break;
    case 'shears':
      a.ring(0,-1.754,.136*s,.434,.126,brass,0,18);
      a.block(0,-.628,.137*s,.259,1.573,.204,iron);
      a.oval(0,0,.173*s,.212,.212,.198,brass);
      a.pole([0,0,.149*s],[.146*s,2.64,.149*s],.279,steel,5,.012);
      break;
    case 'chains':
      a.ring(0,0,0,.322,.11,brass);
      chain(a,0,-.45,0,1.777,10);
      break;
  }
}

export function buildOrdeals(a,light,room,group,mat,rng,canopy){
  const {kind:k}=room;
  const moves=[],stations=[],propCount=k==='blade'||k==='ice'?0:7;
  for(const s of sides){
    if(!propCount){
      for(let i=0;i<167;i++){
        const x=4.09+15*rng(),z=-51*rng();
        const h=(x-2.9)*(.51+rng()*.85)+1.85;
        shard(a,x*s,z,h,s*(rng()*.46-.161),rng()*6,k==='ice');
      }
      continue;
    }
    for(let i=0;i<propCount;i++){
      const x=s*(5.79+rng()*1.34),z=-6-i*6.035,turn=-s*.813;
      stations.push({x,y:0,z,yaw:turn});
      a.rock(x,-2.164,z,3.45,2.17,3.117,stone,[.15,.1,0],1);
      a.pole([x,-.89,z],[x,.128,z],2.156,iron,8);
      a.ring(x,.128,z,1.975,.057,brass,[PI*.5,0,0],8,5);
      a.place([x,.13,z],1,()=>light.place([x,.13,z],1,()=>prop(a,light,k,canopy),turn),turn);
    }
  }
  if(['bells','block','pestle','mill','saw','shears','chains'].includes(k)){
    for(const flank of k==='shears'||k==='chains'?sides:[1]){
      const shape=kit();buildMotion(shape,k,flank);
      const mesh=shape.make(mat,room.name+' · 机括');
      // Share the same geometry along each gallery. Only the transform changes.
      const positions=stations;
      let i=0;
      for(const p of positions){
        const obj=i?mesh.clone():mesh;
        obj.position.set(p.x,p.y,p.z);obj.rotation.order='YXZ';obj.rotation.y=p.yaw;
        if(k==='chains')obj.translateX(flank*.904);
        group.add(obj);
        moves.push({obj,phase:i++*1.17,flank});
      }
    }
  }
  return t=>{
    for(const {obj,phase,flank} of moves){
      const f=t*1.3+phase;
      switch(k){
        case 'bells':obj.position.y=1.57;obj.rotation.z=.132*sin(f);break;
        case 'shears':obj.position.y=3.367;obj.rotation.z=flank*(.276+.257*cos(f*1.47));break;
        case 'pestle':obj.position.y=1.211+1.544*(.5+.5*sin(f));break;
        case 'block':obj.position.y=.147+2.161*(.5+.5*sin(f));break;
        case 'mill':obj.position.y=1.182;obj.rotation.y=t*.507+phase;break;
        case 'saw':obj.position.y=3.456;obj.rotation.z=t*1.64;break;
        case 'chains':obj.position.y=2.973;obj.rotation.z=.182*sin(f+flank);break;
      }
    }
  };
}
