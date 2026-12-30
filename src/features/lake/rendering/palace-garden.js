import {sculpt,light} from './palace-sculpt.js';
const {cos,sin,PI}=Math,TAU=PI*2;

// Compact groups on the flat shelf, outside the gates and main swimming
// route. Each garden shares a draw across its rock, fronds, fans and polyps.
export function palaceGarden(root,mat,kit){
  let seed=15443;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const palette=[[0x8a2a3e,0xf76556,0xffbd8c],[0x934557,0xff929b,0xffe0c5],[0xb74530,0xf28d3d,0xffdf96]];
  function reef(g,x,z,length,c){
    const rock=(xx,zz,r,h)=>{
      const phase=random()*TAU;
      g.surface((u,v,j)=>[0x132c39,0x224251,0x36545c,0x44716a,0x548987][j],10,4,(u,v)=>{
        const a=TAU*u,q=r*(1+.134*cos(3*a+phase)+.188*cos(5*a+v))*(1-v**2.6);
        return [xx+q*sin(a),h*v*(.93+.156*cos(3*a))-.066,zz+q*cos(a)*.79];
      });
    };
    rock(x,z,length*.44,length*.22);
    for(let i=0;i<7;i++){
      const a=i*TAU/7;
      rock(x+sin(a)*length*.374,z+cos(a)*length*.303,length*(.144+.126*random()),length*(.099+.117*random()));
    }
    const lean=.89*(random()-.5);
    const fan=(p,a,r,w,n)=>{
      const dir=lean+random()*.61-.305,h=a+random()*.42-.21;
      const k=[p[0]+sin(a)*r*.41,p[1]+cos(a)*r*.46,p[2]+sin(dir)*r*.28];
      const end=[k[0]+sin(h)*r*.58,k[1]+cos(h)*r*.59,k[2]+sin(dir)*r*.57];
      g.tube((u,v)=>c[n===0&&v>.74?2:n<2?1:0],[p,k,end],[w,w*.73,w*(n?.64:.29)],0,n>1?7:5,4);
      if(n){
        fan(end,h-.473+random()*.237,r*(.573+.16*random()),w*.683,n-1);
        fan(end,h+.296+random()*.305,r*(.595+.164*random()),w*.679,n-1);
      }else if(random()<.56){
        g.oval(c[2],...end,w*.756,w*1.02,w*.793,h,light,5);
      }
    };
    for(let a=-1;a<=1;a++)fan([x,length*.141,z],.79*a,length*(.27+.124*random()),length*.042,3);
    kit.halo(c[1],x,length*.77,z,length*1.58,.24);
    for(let i=0;i<20;i++){
      const a=i*2.4,h=length*(.087+.387*random()),q=length*(.247+.227*random());
      const xx=x+q*cos(a),zz=z+q*sin(a),tilt=random()*.87+.28;
      const glint=i%7===0;
      g.surface((u,v)=>v>.85?(glint?0xbaefbb:0x4bbf9e):u===.5?0x399583:0x13626b,2,8,(u,v)=>{
        const span=(u-.5)*length*.09*cos((v-.39)*2.56);
        const sweep=(h*tilt*v*v*.57+.056*sin(v*7+a)*v);
        return [xx+span*sin(a)+sweep*cos(a),h*v+.023+.016*sin(u*PI),zz-span*cos(a)+sweep*sin(a)];
      },glint?.87:0,(u,v)=>.123*v*v,true);
    }
    for(let k=0;k<5;k++){
      const a=k*2.41,q=length*.37,xx=x+q*cos(a),zz=z+q*sin(a),r=length*(.021+.024*random());
      const y=length*(.107+.093*random());
      g.surface((u,v)=>v>.84?0x9ffdee:0x267f82,9,4,(u,v)=>{
        const w=r*(.61+v**2*.72)*(.83+.133*sin(4*u*TAU));
        return [xx+w*sin(TAU*u),.049+y*v,zz+w*cos(TAU*u)];
      },.905);
      g.oval(0x81fff0,xx,y+.042,zz,r*.929,.019,r*.872,0,light,8);
    }
  }
  for(const s of [-1,1]){
    const g=sculpt();
    for(const [x,z,length,i] of [
      [5.7,16.53,2.72,1],[6.11,12.6,1.79,2],[8.7,8.11,3.99,0],[9.93,5.4,2.22,1],
      [7.47,1.3,3.23,2],[8.69,-3.74,1.67,0],[12.72,-9.3,4.83,1],[11.5,-13.6,1.89,2],
      [17.29,3.97,3.46,0],[3.69,-18.21,2.7,2],
    ])reef(g,s*(x+random()*.51),z+random()*.47,length*(.96+random()*.08),palette[i]);
    g.mesh(root,mat,s<0?'珊瑚西苑 · 红柳与珠葵':'珊瑚东苑 · 橙霞与水藤');
  }
}
