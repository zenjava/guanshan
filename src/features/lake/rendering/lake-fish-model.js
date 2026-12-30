import * as T from 'three';
const {PI,min,max,sin,cos,pow,abs,sqrt}=Math;
const tau=PI*2;
const rgb=c=>new T.Color(c);
const v=(...xyz)=>new T.Vector3(...xyz);
const {smoothstep,lerp}=T.MathUtils;

// The collection uses the same rig and colour recipe as the schools. The
// individual on the line or under inspection has finer rings and fin rays.
const coats={
  '斑马鱼':[0x537ba5,0xb7c9ab,0xe0e6ca],'红绿灯鱼':[0x1f70ae,0xe83835,0x9afdf1],
  '宝莲灯鱼':[0x1183bf,0xe53238,0x6bfff7],'孔雀鱼':[0x177ca9,0xf16628,0xffe099],
  '暹罗斗鱼':[0x2a4399,0xcb2242,0x53bcd2],'白云金丝鱼':[0x9d9c71,0xe34e35,0xffe5a5],
  '青鱼':[0x435762,0x293943,0xb7cad3],'草鱼':[0x7b8054,0x58603c,0xe8d296],
  '鲤鱼':[0x9a8350,0xbc6227,0xead494],'鲫鱼':[0x898978,0x716d61,0xe2ddbd],
  '鳜鱼':[0xa6a562,0x94875d,0xb9a462],'乌鳢':[0x516052,0x384133,0x968872],
  '大口黑鲈':[0x677f43,0x59683c,0xe0df99],'黄颡鱼':[0xb99834,0xc79122,0xffe896],
  '虹鳟':[0x6d8f7a,0x956e67,0xe0768c],'褐鳟':[0x917443,0x8c653c,0xd34031],
  '黄鳝':[0xa88232,0x805029,0xf2c65f],'日本鳗鲡':[0x394951,0x3d443e,0xe0ddcc],
  '银龙鱼':[0xa0bfc1,0x96b7b6,0xe9e3cf],'黑龙鱼':[0x3e5375,0x283344,0xdba852],
  '亚洲龙鱼':[0xb3944d,0xce4617,0xffe07c],'巨骨舌鱼':[0x447063,0x964336,0xfb4d32],
  '红尾鲶':[0x353937,0xd94816,0xffe1a8],'史氏鲟':[0x505b60,0x55554b,0xe4e0ce],
};
export function buildFish(f,fine=false){
  const verts=[],cols=[],ix=[],details=[];
  const {shape,id}=f;
  const coat=coats[f.name];
  const tint=coat?rgb(coat[0]):rgb(f.color).offsetHSL((f.seed-50)*.00145,.024,.014);
  const fin=coat?rgb(coat[1]):rgb(f.fin).lerp(tint,.26);
  const accent=rgb(coat?.[2]??0xe4dec1),silver=rgb(0xe7e4cd),dark=rgb(0x101a19);
  const eel=shape===10&&id<108,loach=shape===5,long=loach||eel;
  const cat=shape===7||id===108||id===109||id===119,sturgeon=id>=110&&id<=114;
  const barbels=cat||loach||sturgeon||id===20;
  const dragon=id>=116&&id<=118;
  const veil=id===10||id===18;
  const deep=shape===3||shape===0;
  const height=cat?.22:dragon?.24:eel?.107:sturgeon?.158:f.height;
  const H=height*.48;
  const bodyLength=veil?.665:eel?.974:long?.89:sturgeon?.793:.797+(f.seed%6)*.006;
  const base=.5-bodyLength;
  const scales=cat||long?-1:sturgeon?12:dragon?18:deep?25:30+(id%9);
  const add=(x,y,z,c,u=0,v=0,k=0)=>{
    const n=verts.length/3;
    verts.push(x,y,z);cols.push(c.r,c.g,c.b);details.push(u,v,k);
    return n;
  };
  const stitch=(i,stride)=>ix.push(i-stride-1,i-1,i,i-stride-1,i,i-stride);
  const point=(p,c)=>add(p.x,p.y,p.z,c);
  function strand(path,color,radius){
    const n=fine?6:3;
    const side=v(),up=v();
    for(let i=0;i<path.length;i++){
      const p=path[i],d=path[min(i+1,path.length-1)].clone().sub(path[max(0,i-1)]).normalize();
      up.set(0,abs(d.y)<.9?1:0,abs(d.y)<.9?0:1);
      side.crossVectors(d,up).normalize();up.crossVectors(side,d);
      const r=radius*(1-.61*i/path.length);
      for(let j=0;j<=n;j++){
        const k=point(p.clone().addScaledVector(side,cos(tau*j/n)*r).addScaledVector(up,sin(tau*j/n)*r),color);
        if(i&&j)stitch(k,n+1);
      }
    }
  }
  function section(u){
    const a=max(.00002,sin(PI*u));
    const fore=cat?.35:eel?.37:sturgeon?.92:loach?.46:.62;
    const bulge=pow(a,fore)*(eel?1.18-.44*u:1.25-.57*u);
    const taper=eel?1-.96*pow(u,5):1-.46*smoothstep(u,.56,.99);
    const b=(bulge*taper+(.13+.018*(id%4))*u*(eel?.12:1));
    const h=H*b,w=h*(cat?1.09-.36*u:deep?.478:long?.873:dragon?.427:.622);
    const y=sturgeon?-.014*cos(PI*u):dragon?.027*(1-u):-.004;
    return {h,w,y,z:.5-bodyLength*u};
  }
  const rows=fine?66:25,n=fine?36:15;
  for(let i=0;i<=rows;i++){
    const u=i/rows,{z,h,w,y}=section(u);
    for(let j=0;j<=n;j++){
      const angle=tau*j/n,t=cos(angle),s=sin(angle);
      const c=tint.clone().lerp(silver,smoothstep(-t,-.14,.87)*(cat?.8:.91));
      const ink=sin(12.4*u+f.seed+sin(5*t))*cos(t*8+sin(26*u));
      if(i>rows*.17&&i<rows*.97){
        const line=abs(t-.024*sin(u*11));
        if(id===13)c.lerp(accent,smoothstep(sin(t*20),-.2,.6)*.79);
        else if(id===14||id===15)c.lerp(line<.24?accent:fin,t<.21&&t>-.6&&u>(id===14?.46:.16)?.94:line<.24?.88:.07);
        else if(id===119)c.lerp(accent,smoothstep(-t,-.017,.17));
        else if(id===80)c.lerp(accent,.87*(1-smoothstep(line,.04,.34)));
        else if(sturgeon)c.lerp(accent,abs(t-.06)<.083||t>.95?.82:0);
        else if(id===115)c.lerp(accent,smoothstep(u,.55,.95)*.83);
        else if(long||cat)c.lerp(dark,smoothstep(ink,.36,.78)*.79);
        else if(f.spots===0)c.lerp(dark,.62*(1-smoothstep(line,.05,.22)));
        else if(f.spots===1)c.lerp(dark,.56*smoothstep(sin(40*u+t+f.seed),.04,.74));
        else if(f.spots===2)c.lerp(dark,.72*smoothstep(ink,.27,.68));
        else if(f.spots===3)c.lerp(dark,.48*smoothstep(sin(t*11)*cos(47*u),.24,.56));
        else if(f.spots===4)c.lerp(fin,.68*(1-smoothstep(line,.12,.38)));
        else if(f.spots===5)c.lerp(dark,.53*smoothstep(u,.68,.86)*(1-smoothstep(line,.2,.45)));
      }
      c.multiplyScalar((.99-.39*max(0,t))*(.81+.19*min(1,abs(u-.211)*69)));
      const k=add(w*s,y+h*t,z,c,u,j/n,scales);
      if(i&&j)stitch(k,n+1);
    }
  }
  // A connected fan with a rounded trailing edge. Fine fin rays radiate
  // outwards from the peduncle rather than a row of isolated spikes.
  function fan(n,edge,color){
    const rows=fine?5:2;
    for(let i=0;i<=n;i++)for(let j=0;j<=rows;j++){
      const u=i/n,a=j/rows,p=edge(u,a);
      const col=color.clone().lerp(silver,a*a*.24).multiplyScalar(.88+(i%2?.12:.31)*a);
      const k=add(p.x,p.y,p.z,col,u,a,-2);
      if(i&&j)stitch(k,rows+1);
    }
  }
  const caudal=cat?.84:sturgeon?.96:veil?1.37:eel?.13:1.04+(f.seed%7)*.035;
  const fork=eel||cat||dragon||veil?0:.35+.034*(id%6);
  fan(fine?36:12,(u,a)=>{
    const t=u*2-1;
    const end=-.502+(.52-bodyLength*.5)*fork*.78*(1-t*t)+.002*cos(t*17)
      +(veil?.064:cat||dragon?.044:.013)*t**4;
    return v(.013*a*sin(9*t),section(1).y+t*H*lerp(.13,caudal,a)+(sturgeon?.043*a:0),lerp(base+.044,end,a));
  },fin);
  const from=sturgeon?.58:cat?.21:dragon?.54:eel?.26:.24+(id%4)*.027;
  const until=cat?.59:eel||dragon?.995:sturgeon?.85:.76;
  fan(fine?48:16,(u,a)=>{
    const k=lerp(from,until,u),{h,y,z}=section(k);
    const top=(eel?.155:cat?.92:sturgeon?.66:dragon?.48:.69)*(1.2-u*.53)*pow(max(0,sin(PI*u)),.53);
    return v(.007*sin(5*u)*a,y+h*.86+H*a*top*(.965+.035*sin(42*u)),z-a*(.04+.034*sin(PI*u)));
  },id===119?tint:fin);
  for(const s of [-1,1]){
    for(const [u,h] of [[.245,.6],[.527,.29]]){
      if(eel&&u>.3)continue;
      const m=section(u);
      fan(fine?24:6,(k,a)=>{
        const sweep=pow(max(0,sin(PI*k)),.73);
        return v(s*(m.w*(u<.3?.89:.51)+H*h*a*(.31+.68*sweep)),
          m.y-m.h*((u<.3?.05:.63)+.23*k)-a*H*(.115+.51*k+.13*sweep),
          m.z-.052*k-.149*a*sweep-.039*a*k);
      },cat?tint:fin.clone().lerp(tint,.23));
    }
    const eye=section(sturgeon?.156:.104),er=min(.025,H*(cat?.128:long?.177:.211));
    for(const [r,offset,c] of [[er*1.2,.001,tint.clone().multiplyScalar(.49)],[er,.002,rgb(0x1a1a14)],
      [er*.89,.003,rgb(0xad8c53)],[er*.74,.004,rgb(0x6d582c)],[er*.61,.005,rgb(0x040806)],
      [er*.114,.007,rgb(0xe5fffc)]]){
      const x=(eye.w*.978+offset)*s,y=eye.y+eye.h*.247+(offset>.006?.27*er:0),z=eye.z+(offset>.006?.3*er:0);
      const center=add(x+.00081*s,y,z,c),n=fine?24:9;
      let last;
      for(let j=0;j<=n;j++){
        const k=add(x,y+r*sin(tau*j/n),z+r*cos(tau*j/n),c);
        if(j)ix.push(center,last,k);
        last=k;
      }
    }
    if(barbels)for(let i=0;i<(cat?3:1);i++){
      const whisker=[];
      for(let j=0;j<=7;j++){
        const a=j/7;
        whisker.push(v(s*(.018+a*(cat?.154:.071)*(1-.25*i)),.003-.013*i-.078*a*a,.467+.056*a-(cat?.21:.044)*a*a+.068*i*a));
      }
      strand(whisker,cat?rgb(0xe9dab0):rgb(0x675939),.0031);
    }
    if(fine){
      const line=[],gill=[];
      for(let i=0;i<=22;i++){
        const t=i/22,m=section(.051*(1-t));
        line.push(v(m.w*s*1.014,m.y-.009*sin(PI*t),m.z+.001));
        const a=section(.205+.016*sin(PI*t)),angle=PI*(.24+.53*t);
        gill.push(v((a.w+.0011)*s*sin(angle),a.y+a.h*cos(angle),a.z));
      }
      strand(gill,dark.clone().lerp(tint,.36),.0023);strand(line,dark,.0024);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  g.setAttribute('anatomy',new T.Float32BufferAttribute(details,3));
  g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}
