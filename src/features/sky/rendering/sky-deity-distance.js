import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, DoubleSide } from 'three';

const { PI, sin, cos, hypot }=Math, tau=PI*2;

// One vertex-colour batch per distant figure. The distinctive outline is
// preserved at the scale of a plaque, without a skeleton or any textures.
export function silhouette(kit) {
  const { id, skin, cloth, metal, dark, lining, hair, gem, lady, elder, robe, hands, trim }=kit;
  const pos=[],rgb=[],index=[],paint=new Color();
  // A stack of elliptical sections along an arbitrary spine. Cross-sections
  // can be sheared, e.g. to suggest a swept wing or a trailing robe.
  function bands(color,rows,n=8) {
    const start=pos.length/3;
    for (let j=0;j<rows.length;j++) {
      const [x,y,z,r,d=r,shade=1]=rows[j];
      paint.setHex(color).multiplyScalar(shade);
      for(let i=0;i<n;i++){
        const a=i*tau/n;
        pos.push(x+sin(a)*r,y,z+cos(a)*d);
        rgb.push(paint.r,paint.g,paint.b);
        if(!j)continue;
        const l=start+(j-1)*n+i,h=start+(j-1)*n+((i+1)%n);
        index.push(l,h,l+n,l+n,h,h+n);
      }
    }
  }
  function pipe(color,a,b,r,t=r,n=6){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const d=hypot(dx,dy,dz)||1;
    const l=hypot(dx,dy);
    const ux=l?dy/l:1,uy=l?-dx/l:0;
    const vx=-uy*dz/d,vy=ux*dz/d,vz=(uy*dx-ux*dy)/d;
    const start=pos.length/3;
    paint.setHex(color);
    for(let j=0;j<2;j++)for(let i=0;i<n;i++){
      const [x,y,z]=j?b:a,angle=i*tau/n,c=cos(angle)*(j?t:r),s=sin(angle)*(j?t:r);
      pos.push(x+ux*c+vx*s,y+uy*c+vy*s,z+vz*s);
      rgb.push(paint.r,paint.g,paint.b);
      if(j)continue;
      const k=start+i,m=start+(i+1)%n;
      index.push(k,m,k+n,m,m+n,k+n);
    }
  }
  function orbit(color,x,y,z,r,w,flat=false,n=16) {
    for(let i=0;i<n;i++) {
      const a=tau*i/n,b=a+tau/n;
      const point=u=>[x+r*sin(u),y+(flat?0:r*cos(u)),z+(flat?r*cos(u):0)];
      pipe(color,point(a),point(b),w,w,4);
    }
  }
  // At the far threshold the palm-sized objects still span several pixels.
  // Keep the holes in the shears, pagoda eaves and coloured stones legible.
  const bearer=['yun','jing','taiyi','bi','longji','gongming','deng'].includes(id);
  if(bearer){
    const x=.364,z=.364;
    const rows=(color,sections)=>bands(color,sections.map(([y,r])=>[x,y,z,r]));
    if(id==='deng'||id==='gongming'){
      const stones=[0x62dcc8,0xe95e55,0xf2c257,0xebeff5,0x33579c];
      const count=id==='deng'?5:24,r=count===5?.042:.023;
      for(let i=0;i<count;i++){
        const a=tau*i/count,lat=count===5?0:.91*sin(i*2.4);
        const u=x+.15*sin(a)*cos(lat),h=1.425+.15*cos(a)*cos(lat),w=z+.15*sin(lat);
        bands(count===5?stones[i]:i%2?gem:0xbdf1e5,[[u,h-r,w,0],[u,h,w,r],[u,h+r,w,0]],5);
      }
    }else if(id==='bi'){
      for(const s of [-1,1]){
        orbit(metal,x-.071*s,1.336,z,.068,.012,false,9);
        pipe(metal,[x-.071*s,1.397,z],[x,1.475,z],.018);
        pipe(trim,[x,1.475,z],[x+.116*s,1.8,z],.035,.002);
      }
    }else if(id==='jing'){
      rows(0x943927,[[1.237,.109],[1.689,.048],[1.747,.006]]);
      for(let k=0;k<7;k++){
        const h=1.267+k*.066,r=.133-k*.011;
        rows(metal,[[h,r],[h+.043,r*.63]]);
      }
    }else if(id==='longji'){
      rows(trim,[[1.282,.059],[1.358,.092],[1.46,.027],[1.502,.046]]);
      rows(lining,[[1.348,.095],[1.374,.093]]);
    }else if(id==='yun'){
      rows(metal,[[1.313,.062],[1.435,.142],[1.443,.111]]);
      rows(gem,[[1.418,.013],[1.467,.048],[1.509,.012]]);
    }else{
      rows(metal,[[1.252,.182],[1.276,.181],[1.459,.096],[1.496,.03]]);
      rows(lining,[[1.293,.177],[1.422,.122]]);
    }
  }
  const hem=robe?.086:id==='nezha'?.65:.48,flare=robe?.316:.26;
  bands(robe?cloth:dark,[[0,hem,-.061,flare,flare*.78],[0,hem+.044,-.053,flare,flare*.78],
    [0,.834,-.01,.226,.182],[0,1.028,0,.162,.144,.75]],12);
  bands(metal,[[0,hem,-.061,flare+.006,flare*.78+.006],[0,hem+.033,-.058,flare+.006,flare*.78+.006]],12);
  bands(dark,[[0,hem+.06,.238*flare/.316-.049,.112,.022],
    [0,.876,.177,.079,.024],[0,1.006,.13,.067,.012]],6);
  bands(cloth,[[0,.99,0,.148,.119],[0,1.167,0,lady?.135:.172,.124],
    [0,1.302,0,lady?.168:.203,.143],[0,1.385,0,lady?.17:.203,.12],[0,1.456,0,.071,.068]]);
  bands(lining,[[0,.986,0,.18,.149],[0,1.081,0,.167,.146]]);
  for(const h of [.994,1.071])bands(metal,[[0,h,0,.174,.152],[0,h+.009,0,.174,.152]]);
  pipe(metal,[0,1.021,.149],[0,1.069,.149],.039);
  pipe(gem,[0,1.031,.181],[0,1.061,.181],.022);
  if(!robe) {
    bands(dark,[[0,1.09,0,.167,.136],[0,1.246,0,.186,.166],[0,1.305,0,.192,.149]]);
    bands(metal,[[0,1.205,.166,.011],[0,1.261,.169,.067,.023],[0,1.328,.159,.011]]);
    pipe(gem,[0,1.236,.19],[0,1.281,.19],.023);
  }
  for(const s of [-1,1]) {
    const x=s*(robe?.132:.168),arm=s*(lady?.175:.199),grip=hands>=(s<0?1:2);
    const z=-s*(robe?.038:.078);
    const ankle=[x,.063,z], knee=[s*.127,.49,z*.51];
    if(!robe) {
      pipe(dark,ankle,knee,.056,.076);
      pipe(lining,knee,[s*.096,.85,0],.063,.097);
      pipe(metal,[s*.132,.398,z*.53],[s*.132,.42,z*.53],.078);
      pipe(metal,[x,.168,z+.058],[s*.13,.416,z*.52+.058],.014,.036);
    }
    bands(dark,[[x,0,z+.046,.066,.142],[x,.07,z+.046,.064,.134],[x,.118,z,.046,.064]]);
    const shoulder=[arm,1.393,0],elbow=[s*.294,1.146,.084];
    const hand=s>0&&bearer?[.328,1.184,.304]:
      [s*.322,grip?1.095:robe?1.126:.952,grip||robe?.276:.164];
    pipe(cloth,shoulder,elbow,.085,.082);
    pipe(robe?cloth:dark,elbow,hand,.081,robe?.102:.05);
    pipe(metal,[hand[0],hand[1],hand[2]-.022],hand,robe?.111:.051);
    pipe(skin,hand,[hand[0],hand[1]-.045,hand[2]+.055],.041,.031);
    pipe(metal,[s*.067,1.437,.078],[0,1.19,.157],.014);
    pipe(lining,[s*.097,1.412,.084],[s*.021,1.219,.144],.013);
    pipe(metal,[s*.069,.261+hem*.74,.179],[s*.074,.986,.159],.007);
    if(!robe){
      bands(cloth,[[s*.239,1.249,.043,.094,.105],[s*.223,1.361,.016,.098,.109],
        [s*.194,1.417,0,.066,.086],[s*.17,1.433,0,.021,.027]]);
      bands(metal,[[s*.23,1.3,.038,.10,.113],[s*.227,1.313,.036,.10,.113]]);
      if(id!=='lei'&&id!=='nezha')bands(lining,[[s*.191,.389,-.452,.186,.031],
        [s*.186,.924,-.239,.143,.041],[s*.131,1.429,-.112,.112,.036]]);
    }
    if(id==='lei') {
      for(let j=0;j<7;j++) {
        const u=j/6;
        pipe(j%2?lining:cloth,[s*(.156+.574*u),1.319+.438*u,-.239],
          [s*(.417+1.054*u),.644+1.345*u,-.519],.159,.004);
      }
      pipe(metal,[.148*s,1.321,-.141],[1.122*s,1.856,-.369],.06,.012);
    }
    if(id==='nezha'||lady&&robe) {
      const w=id==='nezha'?.682:.541;
      pipe(lining,[.068*s,1.404,-.069],[s*w,1.478,-.207],.032,.043);
      pipe(lining,[s*w,1.478,-.207],[s*(w-.142),.694,-.263],.043,.018);
      if(id==='nezha')orbit(metal,x,.039,.046,.15,.018,true);
    }
    if(id==='nezha'&&s>0)orbit(metal,.421,.836,.343,.24,.016);
    else if(id==='tuxing'&&s>0)orbit(metal,.332,.902,.341,.134,.021);
    else if(grip){
      const pole=id==='lei'||id==='nezha'||id==='yang'||id==='huang'||id==='tuxing';
      const peak=pole?1.126:id==='ziya'?.983:.65;
      const tip=[s*(.31+.178*peak),1.095+peak,.315+.231*peak];
      pipe(metal,[s*(pole?.196:.29),pole?.425:.927,pole?.145:.292],tip,.022);
      pipe(trim,tip,[tip[0]+s*.054,tip[1]+(pole?.432:.182),tip[2]+.102],pole?.061:.032,.003);
    }
    if(lady)pipe(hair,[s*.063,1.626,.014],[s*.083,1.415,.042],.018,.004);
    if(id==='nezha')bands(hair,[[s*.076,1.672,-.035,.032],[s*.076,1.732,-.035,.052],[s*.076,1.794,-.035,.012]]);
  }
  bands(skin,[[0,1.433,0,.051],[0,1.493,.006,.047,.053,.81],
    [0,1.507,.041,.046,.048],[0,1.556,.014,.067,.078],
    [0,1.584,0,.076,.095],[0,1.644,0,.076,.092],[0,1.712,0,.052,.069]],12);
  bands(hair,[[0,1.627,-.031,.083,.066],[0,1.678,-.014,.084,.11],
    [0,1.712,-.014,.07,.093],[0,1.744,-.028,.043,.053],[0,1.793,-.028,.014,.017]]);
  for(const s of [-1,1]){
    pipe(0x321e1d,[s*.015,1.606,.094],[s*.052,1.609,.072],.0047,.0061,5);
    pipe(hair,[s*.014,1.624,.092],[s*.053,1.627,.072],.0047,.0036,5);
    pipe(hair,[s*.069,1.691,.032],[s*.071,1.549,.036],.019,.006);
    if(lady||elder)pipe(hair,[s*.052,1.66,-.038],[s*.085,1.131,-.173],.046,.027);
  }
  pipe(skin,[0,1.568,.099],[0,1.614,.088],.014,.007);
  pipe(0x913e38,[-.021,1.538,.089],[.021,1.538,.089],.0042);
  if(kit.beard||elder)pipe(hair,[0,1.532,.062],[0,1.498-(kit.beard||.318),.189],.047,.002);
  if(id!=='nezha'&&id!=='ziya') {
    bands(metal,[[0,1.657,-.012,.082,.111],[0,1.685,-.012,.091,.113]]);
    for(let i=-2;i<=2;i++)pipe(i%2?trim:metal,[0,1.671,.088],[i*.057,1.804-.033*Math.abs(i),-.014],.018,.003);
    pipe(gem,[0,1.67,.099],[0,1.696,.095],.016);
    if(id==='deng'||id==='jing'||id==='huang') {
      pipe(lining,[0,1.741,-.043],[0,1.89,-.151],.021,.039);
      pipe(lining,[0,1.89,-.151],[0,1.632,-.352],.039,.011);
    }
  }
  if(robe&&id!=='qiong')orbit(metal,0,1.58,-.274,.331,.009);
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setAttribute('color',new Float32BufferAttribute(rgb,3));
  g.setIndex(index);g.computeVertexNormals();
  const mesh=new Mesh(g,new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.77}));
  mesh.name=kit.name+' · 远景';
  mesh.scale.set(...kit.size);
  mesh.receiveShadow=true;
  return mesh;
}
