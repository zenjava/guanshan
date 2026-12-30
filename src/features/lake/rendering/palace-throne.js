import {Color} from 'three';
import {silk,metal,light} from './palace-sculpt.js';
const {sin,cos,PI}=Math,TAU=2*PI;
const bronze=0x975427,gold=0xe6ab57,mint=0x77edd3,jade=0x176566,ink=0x122c3d,vermilion=0x982d25;
const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));

// All fittings are in throne-local coordinates. The silk, cage and base
// share the existing static throne batch. Only the existing halo is additive.
export function lotusLamp(g,x){
  const {surface,tube,band,form,oval}=g;
  const foot=(y,w)=>[y,w,w,0,x];
  form((u,v)=>v<.24?bronze:v<.81?jade:gold,[
    foot(1.223,.364),foot(1.337,.408),foot(1.476,.314),foot(1.508,.341),
    foot(1.585,.331),foot(1.709,.211),foot(1.788,.159),foot(1.825,.094),
    foot(2.48,.076),foot(2.536,.132),foot(2.63,.132),foot(2.713,.075),
    foot(3.579,.076),foot(3.682,.148),foot(3.891,.146),foot(3.946,.244)
  ],28,metal);
  for(const [y,r] of [[1.564,.332],[1.717,.221],[2.516,.125],[2.667,.116],[3.694,.141],[3.914,.223]])
    band(gold,x,y,0,r,r,.017,metal,22);
  const lamp=(a,t,o=0)=>{
    const r=.124+.119*sin(t*PI)**.758+o;
    return [x+r*sin(a),3.973+.595*t,r*cos(a)];
  };
  const russet=new Color(0xb34219),honey=new Color(0xffc767),warm=new Color();
  surface((u,v)=>warm.copy(russet).lerp(honey,.136+.86*sin(v*PI)**.626)
    .multiplyScalar(.524-.041*cos(u*TAU*10)),40,15,(u,v)=>lamp(u*TAU,v),light);
  for(let j=0;j<10;j++){
    const a=j*TAU/10;
    tube(bronze,seq(12,t=>lamp(a,t,.002)),.006,metal,5,13);
    // One petal starts at the calyx and turns back along its centre rib.
    const blade=(u,v)=>{
      const b=a+.325*cos(u*PI)*sin(v*PI)**.613;
      const r=.096+.245*v+.044*sin(PI*v)+.021*sin(u*PI)*sin(v*PI);
      return [x+r*sin(b),3.77+.414*v-.064*sin(PI*v),r*cos(b)];
    };
    surface((u,v)=>u===0||u===1||v>.861?gold:j%2?jade:0x206979,6,8,blade,metal,0,true);
    tube(gold,seq(9,t=>blade(.5,t)),[.001,.009,.003],metal,5,10);
    oval(mint,...blade(.5,1),.017,.024,.017,0,light,7);
  }
  for(const v of [.08,.874])tube(gold,seq(32,u=>lamp(u*TAU,v,.003)),.011,metal,6,32);
  form((u,v)=>v<.348||v>.926?gold:ink,[foot(4.529,.15),foot(4.576,.238),
    foot(4.616,.158),foot(4.648,.093),foot(4.69,.038)],24,metal);
  band(bronze,x,4.583,0,.229,.229,.009);
  oval(gold,x,4.73,0,.046,.086,.046,0,metal,11);
  for(const s of [-1,1]){
    const k=x+s*.318;
    tube(gold,[[x+s*.116,3.764,0],[x+s*.304,3.694,0],[k,3.756,0],[x+s*.282,3.782,0]],
      [.013,.02,.01,.002],metal,6,11);
    tube(bronze,[[k,3.733,0],[k,3.482,0]],.005,metal,5);
    for(let i=0;i<3;i++)oval(i===1?bronze:mint,k,3.657-.053*i,0,.017,.022,.017,0,metal,8);
    for(let i=-2;i<3;i++)tube(i%2?vermilion:bronze,[[k,3.494,0],[k+i*.008,3.423,0],
      [k+i*.015,3.273+.014*cos(i),.02]],[.003,.009,.002],silk,5,7,(u,v)=>v*v*.027);
  }
}

export function aureole(g){
  const {surface,tube,oval}=g;
  const pt=(a,r,z)=>[sin(a)*r,4.287+cos(a)*r,z-.89];
  for(let j=0;j<32;j++){
    const a=TAU*j/32;
    const blade=(u,v)=>{
      const b=a+.071*cos(PI*u)*sin(PI*v)**.711*(1.14-.77*v);
      return pt(b,2.278+v*(j%2?.412:.649),.036+sin(PI*v)*(.012+.056*sin(PI*u)));
    };
    surface((u,v)=>u===0||u===1||v>.897?gold:j%2?jade:ink,8,10,blade,metal,0,true);
    for(const edge of [.032,.968])tube(gold,seq(10,t=>blade(edge,t)),[.004,.011,.001],metal,5,11);
    tube(bronze,seq(10,t=>blade(.5,t)),[.001,.009,.001],metal,5,11);
    oval(bronze,...pt(a,2.413,.062),.074,.073,.041,0,metal,10);
    oval(j%2?gold:mint,...pt(a,2.413,.095),.047,.047,.023,0,j%2?metal:light,10);
  }
}
