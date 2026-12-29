// Eight smaller blades pin the seal. The large blade alone owns the impact.
// Geometry and all motion are sampled from the same cast clock as the hit.
const {sin,cos,PI,exp,min,max}=Math,TAU=2*PI;
const octant=PI/4;
const cinnabar=[1,.137,.034],ice=[.36,.82,1],brass=[.82,.36,.074];

export default function heaven({
  V,ease,smooth,out,seeds,mist,jade,gold,amber,white,
  disc,stroke,line,sweep,sword,scatter,camera
}){
  const A=V(),B=V(),C=V(),D=V(),E=V(),tip=V(),down=V(0,-1,0);
  const across=V(),normal=V(),axis=V(),radial=V();
  let o,t,after,theta,fade,impact,force,scale,roll,bladeLight;
  let sector,sign,loop,reach,crest,base,radius,aperture;
  // Stroke and sweep read their sample functions synchronously. Keep one set
  // per renderer so the eight lobes do not allocate new curves per frame.
  function polar(p,a,r,y){
    return p.set(o.x+r*cos(a),o.y+y,o.z+r*sin(a));
  }
  function moulding(u,p){
    const bow=sin(PI*u);
    polar(p,sector+.086+.613*u,radius*(.878-.053*bow),.116+.061*bow);
  }
  function leaf(u,p,q){
    const h=sin(u*PI),r=radius*(.45+.55*u);
    polar(p,sector,r,.101+.07*h);
    polar(q,sector+sign*(.094+.024*cos(PI*u))*h,r,.093);
    return h**.63;
  }
  function cartouche(u,p){
    // A pair of tapering cloud scrolls winds into each outer socket.
    const a=u*6.71,rad=.164*(1-.88*u);
    polar(p,sector+sign*(.14+.054*cos(a)*(1-.88*u)),
      radius*(.93-rad*sin(a)*.49),.116);
  }
  function formation(charge){
    radius=3.85*(.23+.77*charge);
    const power=charge*fade;
    if(power<.001)return;
    for(let i=0;i<8;i++){
      sector=theta+i*octant;
      const ink=power*(i%2?.76:1);
      const lit=.76+.24*cos(24*t-i*octant);
      for(sign=-1;sign<=1;sign+=2){
        sweep(10,leaf,sign<0?gold:jade,ink*(.72+.58*impact));
        stroke(10,cartouche,.036,sign<0?amber:gold,lit*ink,1);
        polar(A,sector,radius*.45,.14);
        polar(B,sector+.096*sign,radius*.736,.17);
        polar(C,sector,radius,.121);
        line(A,B,.043,jade,0,ink);
        line(B,C,.059,gold,ink,ink*.67);
      }
      disc(C,.187,gold,(lit+impact)*ink);
      stroke(15,moulding,.065,i%2?mist:jade,ink,1);
      // The open and solid lines differ in each of the eight engravings.
      // Segments sit between the blades, leaving a clear centre.
      for(let j=0;j<3;j++){
        const r=radius*(.598+.061*j),a=sector+octant*.5;
        const split=(i>>j)&1;
        polar(A,a-.122,r,.123);
        polar(B,a+.122,r,.123);
        if(split){
          polar(C,a-.029,r,.123);
          polar(D,a+.029,r,.123);
          line(A,C,.052,gold,ink*.62,ink);
          line(D,B,.052,gold,ink,ink*.62);
        }else line(A,B,.052,gold,ink*.77);
      }
    }
  }

  // The rift lies across the aim direction in scene space. Its two banks
  // separate before the point emerges and close behind the falling pommel.
  function bank(u,p,q){
    const x=u*2-1,lens=sin(PI*u),width=3.22*aperture;
    const rough=.049*sin(17*x+.8)+.047*sin(32*x+2.1)+.021*sin(85*x);
    const y=5.03+.58*x*x+rough-.24*x;
    const depth=sign*lens*(.72*aperture+.069*sin(6*x-8*t));
    p.copy(o).addScaledVector(radial,x*width).addScaledVector(axis,depth);
    p.y+=y+.46*depth;
    q.copy(p).addScaledVector(axis,sign*lens*(.65+.42*cos(x*8-3*t)));
    q.y+=sign*lens*(.39+.23*sin(x*6+1.2));
    return lens**.52;
  }
  function torn(u,p){bank(u,p,E)}
  function rift(){
    aperture=smooth((t-.07)/.231)*(1-smooth((after+.195)/.335));
    if(aperture<.001)return;
    for(sign=-1;sign<=1;sign+=2){
      sweep(52,bank,sign>0?mist:jade,.87*aperture);
      stroke(52,torn,.071,sign>0?ice:gold,aperture,1);
      for(let i=0;i<18;i++){
        const {u,v,w}=seeds[i+(sign<0?20:0)];
        bank(u,A,B);
        const phase=(v+t*1.6)%1;
        A.lerp(B,.24*phase);
        A.y-=phase*phase*(.61+w);
        C.copy(A);C.y+=.076+.25*phase;
        line(A,C,.012+.018*w,i%3?ice:gold,sin(PI*phase)*aperture,0);
      }
    }
  }
  function pins(){
    for(let i=0;i<8;i++){
      const lag=(i%2)*.043;
      const born=smooth((t-.045-lag)/.305);
      const p=born*(1-smooth((after-.095-lag)/.427));
      if(p<=.001)continue;
      const close=ease((after+.424-lag)/.424);
      const k=close*close;
      const a=i*octant+theta-.26*(1-k);
      const r=2.86+.4*(1-k)+.15*sin(PI*close);
      const h=.174+(2.43+.47*cos(i*PI)+.25*sin(4*t+i))*(1-k);
      polar(A,a,r,h);
      B.set(-cos(a)*.29*(1-k),-1,-sin(a)*.29*(1-k));
      sword(A,B,.54*born,.32*cos(a*3+t),p,i%2?.2:.81);
      if(k>0&&k<1){
        polar(C,a-.079*k,r+.24*k,h+2.77*k);
        D.copy(C).lerp(A,.48);
        line(A,C,.168,i%2?jade:gold,p*.76,0);
        line(A,D,.042,white,p,0);
      }
      if(k>.94)disc(A,.49,gold,p*.81);
    }
  }

  // Reconstruct the same transverse basis used by bladeBatch. The inlay
  // stays on the ridge at every roll angle, even when viewed from above.
  function onBlade(p,x,h,offset){
    p.copy(tip).addScaledVector(across,x*scale).addScaledVector(normal,offset*scale);
    p.y+=h*scale;
    return p;
  }
  function inlay(){
    normal.subVectors(camera.position,tip);
    across.crossVectors(normal,down);
    if(across.lengthSq()<1e-7)across.set(1,0,0);
    across.normalize().applyAxisAngle(down,roll);
    normal.crossVectors(down,across);
    const brightness=.89*bladeLight;
    for(let j=0;j<7;j++){
      const h=.52+.281*j,w=.044+j*.007;
      const shine=.51+.44*cos(j*1.32+16*t);
      onBlade(A,0,h-.13,.046);onBlade(B,w,h,.042);
      onBlade(C,0,h+.13,.046);onBlade(D,-w,h,.042);
      line(A,B,.020,gold,brightness*.3,brightness);
      line(A,D,.020,gold,brightness*.3,brightness);
      line(B,C,.023,white,brightness,.11*brightness);
      line(D,C,.023,white,brightness,.11*brightness);
      onBlade(B,0,h,.049);
      disc(B,.062*scale,amber,brightness*shine);
    }
    // Silk streams upward under acceleration and whips past the hilt
    // after arrest. Arc length is fixed by advancing along unit tangents.
    onBlade(D,0,3.46,.02);
    for(let i=0;i<5;i++){
      const angle=TAU*i/5;
      A.copy(D);
      for(let j=1;j<=11;j++){
        const u=j/11,delay=after-u*.062;
        const catchUp=delay<0?0:exp(-6.8*delay)*sin(21*delay);
        const tilt=.22+.53*u+.064*i+.54*sin(t*7-2.5*u)
          -.92*force+2.83*catchUp+smooth((delay+.01)/.18)*1.77;
        const yaw=angle+.61*sin(4*t-2*u)+.24*u;
        const length=(.069+.003*i)*scale;
        B.set(cos(yaw)*sin(tilt),cos(tilt),sin(yaw)*sin(tilt)).multiplyScalar(length).add(A);
        line(A,B,(.024+.004*i)*(1-.61*u),i===2?gold:cinnabar,
          bladeLight*(1-.59*u),bladeLight*(1-.68*u));
        A.copy(B);
      }
    }
  }
  function spiral(u,p,w){
    const r=(.26+1.41*u+.34*sin(PI*u))*(1-.58*force)+w;
    const a=TAU*loop/3+u*1.08*TAU-t*4.09;
    p.set(tip.x+cos(a)*r,tip.y+u*3.11*scale,tip.z+sin(a)*r);
  }
  function spiralRibbon(u,p,q){
    spiral(u,p,0);spiral(u,q,.14+.19*u);q.y-=.34;
    return sin(PI*u);
  }
  function spiralRim(u,p){spiral(u,p,0)}
  function greatBlade(){
    const emerge=smooth((t-.168)/.283);
    bladeLight=emerge*(1-smooth((after-.25)/.512));
    if(bladeLight<=.001)return;
    // A short windup lifts the blade. During the plunge gravity contributes
    // half g·dt²; a growing downward thrust supplies the remaining distance.
    const pull=smooth((t-.405)/.232);
    const flight=.323,dt=flight*ease(1+after/flight);
    force=dt/flight;
    const drop=4.905*dt*dt+(4.36-4.905*flight*flight)*force**3;
    const recoil=after<0?0:.075*exp(-14*after)*sin(39*after);
    const height=.104+4.36-drop-.43*(1-pull)+recoil;
    tip.copy(o);tip.y+=height;
    scale=1.81*min(1,bladeLight*1.84);
    roll=.25*sin(4*t)+recoil*.49;
    sword(tip,down,scale,roll,bladeLight*1.29,.96);
    inlay();
    for(loop=0;loop<3;loop++){
      sweep(33,spiralRibbon,loop?jade:gold,.66*bladeLight);
      stroke(35,spiralRim,.049,loop?mist:gold,.72*bladeLight,1);
    }
    if(after<0){
      for(let i=0;i<34;i++){
        const {x,z,u,v,w}=seeds[i];
        const phase=(u+.77*t+.28*force)%1;
        const r=(1.38+2.31*v)*(1-.72*phase);
        const y=.13+phase*(1+3.78*w)*(1-.71*force);
        B.set(o.x+x*r,o.y+y,o.z+z*r);
        C.copy(B);C.y-=.074+.207*phase;
        line(C,B,.018+.013*v,i%2?gold:jade,0,bladeLight*sin(PI*phase));
      }
    }
  }

  function wave(u,p,v){
    const s=2*u-1,a=sector+s*.361;
    const r=reach*(1-.074*s*s)-v*min(.67+.14*sin(PI*u),reach*.89);
    polar(p,a,r,.13+crest*(1-s*s)*(.32+.55*v));
  }
  function wash(u,p,q){wave(u,p,0);wave(u,q,1);return sin(u*PI)}
  function foam(u,p){wave(u,p,0)}
  function shock(){
    A.copy(o);A.y+=.28;
    scatter(A,after/base,2.99,gold,79);
    B.copy(A);B.y+=7.3;
    line(A,B,.69,white,impact*.79,0);
    for(let j=0;j<8;j++){
      const k=(after-j%2*.043)/.769;
      if(k<0||k>=1)continue;
      sector=theta+j*octant;
      reach=.31+3.54*out(k);
      crest=(1.15+.92*seeds[j].v)*sin(PI*k)**1.44;
      const brightness=fade*(1-smooth(k));
      sweep(15,wash,j%2?jade:gold,brightness);
      stroke(15,foam,.112,j%2?gold:white,brightness,1);
    }
    // Faceted chips shed from the advancing pressure front. Time to the
    // first impact is solved analytically, followed by a low restitution hop.
    for(let j=0;j<29;j++){
      const {x,z,u,v,w}=seeds[41+j];
      const age=after-.022-.17*v;
      if(age<0)continue;
      const rise=1.19+2.29*w,land=2*rise/9.81;
      const hop=max(0,age-land);
      if(hop>land*.27)continue;
      const y=age<=land?age*(rise-4.905*age):hop*(.27*rise-4.905*hop);
      const r=.63+1.78*v+(.91+1.53*u)*(min(age,land)+hop*.51);
      const shape=.041+.054*v,spin=j*1.96+age*(9+13*u);
      A.set(o.x+x*r,o.y+.106+y,o.z+z*r);
      B.set(-z*cos(spin),sin(spin),x*cos(spin)).multiplyScalar(shape).add(A);
      C.set(A.x-x*shape*1.24,A.y-.47*shape,A.z-z*shape*1.24);
      D.set(A.x+x*shape*.98,A.y+.51*shape,A.z+z*shape*.98);
      const ink=fade*(1-hop/(land*.27));
      line(B,C,shape*.89,j%2?brass:mist,.51*ink,ink);
      line(C,D,shape*.57,j%2?gold:jade,ink,.21*ink);
      line(D,B,shape*.36,white,.1*ink,ink);
    }
  }
  return current=>{
    o=current.target;t=current.t;after=t-current.hit;
    base=current.end-current.hit;
    axis.set(current.fx,0,current.fz);
    radial.set(current.fz,0,-current.fx);
    const cue=current.cue;
    impact=cue.impact;fade=cue.fade;
    theta=.10+.81*smooth(t/.61)-.14*smooth((cue.travel-.53)/.47)**1.86;
    formation(cue.charge);
    rift();
    pins();
    greatBlade();
    if(after>=0)shock();
  };
}
