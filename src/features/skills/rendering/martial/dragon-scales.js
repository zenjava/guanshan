// Body coordinates use the local neck radius as unit length. Z is the
// rest-space distance used to derive smooth normals. The shader transports
// the section along the sampled centreline instead of stretching each plate.
const {PI,sin,cos,max,min,sqrt}=Math,TAU=PI*2;
const skin=(angle,r,h)=>[r*sin(angle),r*cos(angle)*.947,-h*.55];
const gold=['#cc7420','#e59626','#c77a24','#e6992e','#d68719','#dfa537'];
export function sculptScales(g){
  g.grid(40,96,(u,v)=>skin(u*TAU,1,v*64),(u)=>cos(u*TAU)<-.65?'#ac6223':'#793a11',
    {row:(u,v)=>v*64,wrap:true,metal:.65,rough:.46,detail:1});
  // Staggered overlapping fans. Each has a domed crown, a turned-down
  // lip and a narrow bright rim. Keep the belly free for the ventral bands.
  const pitch=1.31,arc=TAU/15;
  for(let i=0;i<48;i++){
    const root=.05+i*pitch;
    const count=i%2===0?11:10;
    for(let k=0;k<count;k++){
      const start=(k-(count-1)*.5)*arc;
      const row=(u,v)=>root+pitch*(v*(1.55-.415*(2*u-1)**2));
      const tint=gold[(k*7+i*13+Math.floor(4*sin(5*i+7*k))+6)%6];
      g.grid(6,4,(u,v)=>{
        const x=2*u-1;
        const r=1.005+.058*(1-x*x)*sin(PI*v)+.056*v+.022*v*v;
        const angle=start+x*arc*(.4+.179*sqrt(v));
        return skin(angle,r,row(u,v));
      },(u,v)=>v===1?'#ffdc78':v<.01?'#773909':u===0||u===1?'#944611':tint,
      {row,rough:.305,metal:.83,glow:.106,detail:2});
    }
  }
  for(let i=0;i<52;i++){
    const row=(u,v)=>(i+v*1.06+.135*cos((u-.5)*PI))*1.201;
    g.grid(16,4,(u,v)=>skin(PI+(u-.5)*2.27,1.052+.03*sin(v*PI)-.026*v**5-.081*Math.abs(2*u-1)**5,row(u,v)),
      (u,v)=>v===1?'#ac5521':v===0?'#ffd373':'#ffdea0',
      {row,metal:.58,rough:.42,glow:.085,detail:3});
  }
  // Flattened, curved dorsal quills, bladed on top with a wider base.
  for(let i=0;i<32;i++){
    const root=2.8+i*1.78;
    const row=(u,v)=>root+v*2.25+.58*cos(u*TAU)*(1-v);
    g.grid(8,6,(u,v)=>{
      const size=1.05+.19*cos(i*.8);
      const s=row(u,v);
      return [.15*sin(u*TAU)*(1-v)+.08*sin(v*PI+i*.43),
        .84+size*(v*(1.79-v))+.16*sin(v*PI)-.128*cos(u*TAU)*(1-v),-.55*s];
    },(u,v)=>v>.79?'#ffefbd':v>.42?'#ffc349':v>.11?'#be5615':'#692008',
    {row,wrap:true,glow:(u,v)=>.04+.39*v,metal:.73,rough:.32,detail:4});
  }
  // Silk-like terminal plume. Use a separate width floor because the
  // vertebral radius vanishes at the tip.
  for(let i=0;i<11;i++){
    const angle=(i-5)*.41,base=52.8+.46*Math.abs(i-5);
    const row=(u,v)=>base+v*(64-base-.184*Math.abs(i-5));
    g.grid(6,14,(u,v)=>{
      const t=v*PI, width=(.36+.10*cos(i*9))*sin(t)**.8;
      const theta=angle+.2*sin(4*v+i);
      const r=.31+(1.65+.56*sin(i*16))*v**.81+width*.69*sin(u*TAU);
      const p=skin(theta,r,row(u,v));
      p[0]+=width*cos(u*TAU)*cos(theta);p[1]-=width*cos(u*TAU)*sin(theta);
      return p;
    },(u,v)=>v>.72?'#ffe6a2':i%2?'#ffc64a':'#e47414',
    {row,wrap:true,glow:(u,v)=>.18+.3*v,metal:.63,rough:.4,detail:5,
      flow:(u,v)=>v*v,phase:angle});
  }
}
