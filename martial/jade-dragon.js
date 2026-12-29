import { Color, Vector3 } from 'three';

const {sin,cos,min,max,PI,sqrt}=Math, TAU=2*PI;
const V=()=>new Vector3(),C=hex=>new Color(hex);
const ink=C('#123f4d'),jade=C('#1aa997'),cyan=C('#6fffe5'),opal=C('#dbfff1');
const gold=C('#ffc450'),light=C('#fff7c9'),clay=C('#bd6718'),pearl=C('#fffbe8');
const palette=[C('#45d9c0'),C('#67c9ff'),C('#ffc458')];
const clamp=x=>min(1,max(x,0));
const segments=33,ribs=10;
const radius=[.36,.81,.99,1,.88,.8,.73,.63,.55,.46,.39,.28,.19,.11,.034];
const knuckles=[[-.31,.52],[-.104,.65],[.109,.612],[.312,.442]];

// The travelling dragon is a tapered, articulated tube, with separate
// cross-sections for the brow, jaw and snout. Transport the side axis along
// the spine so it never inverts when the head pitches past vertical.
export function jadeDragon({add,tint,glow,ring,beam}){
  const rows=Array.from({length:segments+1},()=>({
    p:V(),dir:V(),side:V(),up:V(),vertices:Array.from({length:ribs},V),
  }));
  const headAxis=V(),headUp=V(),headSide=V(),headOrigin=V();
  const a=V(),b=V(),c=V(),d=V(),e=V(),v=V(),step=V(),forward=V(),right=V(),lift=V();
  const start=V(),end=V(),scratch=V(),prev=V(),next=V();
  const upper=Array.from({length:10},V),lower=Array.from({length:10},V);
  const hue=Array.from({length:ribs},(_,i)=>{
    const h=sin(TAU*(i+.5)/ribs);
    if(h<-.65)return h<-.92?light:gold;
    return ink.clone().lerp(jade,.54+.37*h).lerp(cyan,i===2?.69:.04);
  });
  let unit=1,alpha=1;
  const place=(o,x,y,z)=>o.copy(headOrigin).addScaledVector(headSide,unit*x)
    .addScaledVector(headUp,unit*y).addScaledVector(headAxis,unit*z);
  function snout(sections,bright){
    let current=upper,last=lower,hasPrev=false;
    for(const [z,y,w,h] of sections){
      for(let i=0;i<10;i++){
        const phi=TAU*i/10;
        place(current[i],cos(phi)*w,y+sin(phi)*h,z);
      }
      if(hasPrev)for(let i=0;i<10;i++){
        const j=(i+1)%10;
        tint.quad(last[i],last[j],current[j],current[i],bright?(i<5?gold:clay):hue[i],alpha*.94);
      }
      hasPrev=true;
      const temp=last;last=current;current=temp;
    }
  }
  const skull=[[-.71,.03,.42,.38],[-.24,.12,.67,.68],[.19,.12,.71,.627],
    [.55,.09,.593,.43],[.89,.057,.456,.28],[1.29,.081,.468,.258],[1.49,.11,.361,.25],[1.59,.098,.16,.085]];
  const jaw=[[-.239,-.229,.38,.258],[.32,-.42,.497,.182],[.91,-.528,.395,.119],
    [1.31,-.519,.37,.129],[1.46,-.52,.17,.066]];
  function head(row,t,weight,wave){
    unit=weight;
    headOrigin.copy(row.p);headAxis.copy(row.dir);headUp.copy(row.up);headSide.copy(row.side);
    // The jaw leads each turn, briefly showing a profile even when viewed
    // from directly behind the player.
    headAxis.applyAxisAngle(headUp,.76*sin(t*11.6+wave*2.09));
    headSide.crossVectors(headAxis,headUp).normalize();
    snout(skull,false);snout(jaw,true);
    for(let s=-1;s<=1;s+=2){
      // Swept cheek fins and a flame-shaped mane.
      for(let j=0;j<7;j++){
        const h=.74-j*.19,w=s*(.35+.26*sin(j*PI/7)),z=-.06-.05*j;
        place(a,w,h-.12,z);place(b,w*1.51,h+.065,z-.48);
        place(c,w*1.64,h*1.38+.16*cos(t*12+j),z-1.18-.51*sin(j*.47));
        place(d,w*1.21,h-.225,z-.54);
        tint.quad(a,b,c,d,j%3?cyan:gold,.98*alpha,.57*alpha);
        beam(b,c,unit*.043,j%3?opal:light,alpha,0);
      }
      // Bifurcated antlers and swept-back ears.
      place(a,s*.342,.55,0);place(b,s*.52,1.03,-.46);place(c,s*.675,1.25,-1.19);
      place(d,s*.76,1.61,-1.47);place(e,s*.52,1.56,-.624);
      beam(a,b,unit*.156,gold,alpha);beam(b,c,unit*.113,gold,alpha);
      beam(c,d,unit*.057,light,alpha,.41*alpha);beam(b,e,unit*.07,light,alpha,.42*alpha);
      place(a,s*.57,.27,.12);place(b,s*.984,.754,-.671);
      place(c,s*.773,.18,-.34);tint.quad(a,b,c,a,cyan,alpha);
      // Socket, bright iris, pupil and drawn-back brow.
      place(a,s*.664,.218,.174);place(b,s*.566,.145,.623);
      beam(a,b,unit*.279,ink,alpha,alpha,false);
      beam(a,b,unit*.162,gold,alpha);
      place(c,s*.624,.227,.43);place(d,s*.617,.094,.431);beam(c,d,unit*.069,ink,alpha,alpha,false);
      place(a,s*.52,.328,.668);place(b,s*.664,.498,.17);place(c,s*.76,.62,-.39);
      beam(a,b,unit*.127,light,alpha);beam(b,c,unit*.062,gold,alpha,.19*alpha);
      place(a,s*.43,-.122,.673);place(b,s*.4,-.463,.75);
      place(c,s*.465,-.131,.876);tint.quad(a,b,c,a,light,alpha);
      place(a,s*.275,.255,1.255);place(b,s*.303,.26,1.426);
      beam(a,b,unit*.119,ink,alpha,alpha,false);
      // A streaming whisker on each side, curving into the wake.
      place(prev,s*.375,.04,1.31);
      for(let i=1;i<=17;i++){
        const x=i/17;
        place(next,s*(.38+x*1.94+.248*sin(8*x)),.105+x*.73*cos(x*6+t*10+1.4*s),
          1.31-x*x*4.38+.34*sin(x*8));
        beam(prev,next,unit*(.054-.039*x),i<7?light:gold,alpha,alpha*(1-x*.47));
        prev.copy(next);
      }
    }
    // Pearl cupped by the jaws.
    place(a,0,-.256,1.61);place(b,0,-.213,1.79);
    beam(a,b,unit*.331,pearl,alpha);
  }
  function tailAndScales(t){
    for(let i=1;i<=segments;i++){
      const row=rows[i],old=rows[i-1],x=i/segments;
      const opacity=alpha*(1-.58*x*x);
      for(let j=0;j<ribs;j++){
        const k=(j+1)%ribs;
        tint.quad(old.vertices[j],old.vertices[k],row.vertices[k],row.vertices[j],
          j===7&&i%2?gold:hue[j],opacity*.91);
      }
      const width=row.width;
      if(i===6||i===17){
        for(let s=-1;s<=1;s+=2){
          const grasp=sin(t*10+s*1.31+i*.46),fore=i===6;
          a.copy(row.p).addScaledVector(row.side,width*.76*s);
          b.copy(row.p).addScaledVector(row.side,width*1.95*s)
            .addScaledVector(row.up,-width*.86).addScaledVector(row.dir,-width*(fore?.69:1.26));
          c.copy(b).addScaledVector(row.dir,width*(1.51+.39*grasp))
            .addScaledVector(row.up,-width*(.57+.26*grasp));
          beam(a,b,width*.47,jade,opacity,opacity,false);
          beam(b,c,width*.31,cyan,opacity,opacity,false);
          for(let toe=-1;toe<=1;toe++){
            d.copy(c).addScaledVector(row.dir,width*.64).addScaledVector(row.side,width*toe*.48);
            e.copy(d).addScaledVector(row.dir,width*.23).addScaledVector(row.up,-width*.39);
            beam(c,d,width*.103,gold,opacity);beam(d,e,width*.078,light,opacity,.36*opacity);
          }
        }
      }
      if(i>2){
        for(let s=-1;s<=1;s+=2){
          const j=s===1?0:5;
          a.copy(row.vertices[j]).addScaledVector(row.up,.14*width);
          b.copy(row.p).addScaledVector(row.side,s*.92*width).addScaledVector(row.up,.62*width)
            .addScaledVector(row.dir,-.52*width);
          c.copy(row.p).addScaledVector(row.side,s*.6*width).addScaledVector(row.up,.83*width);
          beam(a,b,width*.078,opal,opacity*.56,opacity*.88,false);
          beam(b,c,width*.076,opal,opacity*.88,.41*opacity,false);
        }
      }
      a.copy(old.p).addScaledVector(old.up,old.width*.92);
      b.copy(row.p).addScaledVector(row.up,width*.94);
      c.copy(b).addScaledVector(row.dir,-width*.88).addScaledVector(row.up,width*(i%2?.75:1.2));
      tint.quad(a,b,c,a,i%3?gold:light,opacity,.58*opacity);
      beam(a,b,.031,light,opacity*.79);
      // Belly stripe follows the body with no camera-facing sprite.
      beam(old.vertices[7],row.vertices[7],max(.012,width*.096),gold,.66*opacity,.57*opacity,false);
      if(i%2===0)glow.quad(old.vertices[0],old.vertices[5],row.vertices[5],row.vertices[0],cyan,
        .132*opacity,.054*opacity);
    }
    const tip=rows[segments-2];
    for(let s=-2;s<=2;s++){
      a.copy(tip.p).addScaledVector(tip.side,s*.066);
      b.copy(a).addScaledVector(tip.dir,-.28).addScaledVector(tip.up,.18);
      c.copy(a).addScaledVector(tip.dir,-1.08+.10*s*s)
        .addScaledVector(tip.side,s*.236).addScaledVector(tip.up,.51+.17*sin(t*18+s));
      d.copy(a).addScaledVector(tip.dir,-.28).addScaledVector(tip.up,-.09);
      tint.quad(a,b,c,d,s%2?gold:cyan,alpha*.91,0);
    }
  }
  function spine(x,t,wave,fade){
    const length=start.distanceTo(end),span=min(.94,9.5/max(length,1)),size=min(1,.6+.06*length);
    for(let i=0;i<=segments;i++){
      const row=rows[i],r=i/segments,s=x-r*span;
      const bend=sin(PI*clamp(s))+.38*sin(r*PI),theta=7.6*s+wave*2.09-t*4.46;
      const side=sin(theta)*bend*min(1.55,.21*length);
      const height=(cos(theta)*.61+.68)*bend+.26*sin(r*PI);
      row.p.copy(start).lerp(end,clamp(s)).addScaledVector(right,side)
        .addScaledVector(lift,height);
      if(s<0)row.p.addScaledVector(right,sin(-s*5.5)*.82)
        .addScaledVector(lift,.57*cos(6*s)).addScaledVector(forward,s*.93);
      const z=r*(radius.length-1),k=Math.floor(z);
      row.width=size*(radius[k]+((radius[k+1]??0)-radius[k])*(z-k))*.343;
    }
    alpha=fade;
    for(let i=0;i<=segments;i++){
      const row=rows[i];
      row.dir.subVectors(rows[max(0,i-1)].p,rows[min(i+1,segments)].p);
      if(row.dir.lengthSq()<1e-8)row.dir.copy(forward);else row.dir.normalize();
      row.side.copy(i?rows[i-1].side:right);
      row.side.addScaledVector(row.dir,-row.side.dot(row.dir));
      if(row.side.lengthSq()<.00001)row.side.crossVectors(row.dir,lift);
      row.side.normalize();row.up.crossVectors(row.side,row.dir).normalize();
      for(let j=0;j<ribs;j++){
        const phi=TAU*j/ribs;
        row.vertices[j].copy(row.p).addScaledVector(row.up,row.width*sin(phi))
          .addScaledVector(row.side,row.width*cos(phi));
      }
    }
    tailAndScales(t);
    head(rows[0],t,size*.63,wave);
  }
  function stamp(x,s,alpha,size,color){
    // Six open palms per wave, alternating hands. The five fingertips are
    // separate even on the small trailing stamps, including an angled thumb.
    const set=(o,u,v)=>o.copy(x).addScaledVector(right,size*u*s).addScaledVector(lift,size*v);
    set(a,-.37,-.56);set(b,.316,-.56);set(c,.43,.081);set(d,-.42,.081);
    tint.quad(a,b,c,d,color,alpha);
    glow.quad(a,b,c,d,color,alpha*.37);
    for(const [f,h] of knuckles){
      set(a,f-.087,.058);set(b,f+.087,.058);
      set(c,1.15*f+.064,h);set(d,1.15*f-.064,h);
      tint.quad(a,b,c,d,light,alpha,alpha*.77);
    }
    set(a,-.246,-.41);set(b,-.723,.028);
    set(c,-.658,.137);set(d,-.321,-.09);tint.quad(a,b,c,d,light,alpha);
    set(a,-.217,-.431);set(b,.034,-.11);beam(a,b,size*.05,light,alpha);
  }
  return function cast(skill,p,q){
    const duration=skill.delay+2*skill.interval+.62;
    add(duration,f=>{
      const time=f*duration;
      start.copy(p);start.y+=1.15;
      end.copy(q);end.y+=.83;
      forward.subVectors(end,start).normalize();
      if(!forward.lengthSq())forward.z=-1;
      right.set(-forward.z,0,forward.x).normalize();
      if(!right.lengthSq())right.x=1;
      lift.crossVectors(right,forward).normalize();
      for(let wave=0;wave<3;wave++){
        const t=time-wave*skill.interval;
        if(t<0||t>skill.delay+.62)continue;
        const color=palette[wave],travel=clamp(t/skill.delay),after=max(0,t-skill.delay);
        const fade=min(1,t*16,1-after/.24);
        if(fade>0)spine(.018+.982*travel,t,wave,fade);
        for(let i=0;i<6;i++){
          const beat=(t-i*.051)/(.415-.029*i);
          if(beat<0||beat>=1)continue;
          const side=i%2?1:-1,arc=sin(beat*PI),scale=.25+.32*sqrt(arc);
          step.copy(start).lerp(end,beat).addScaledVector(right,
            side*(.39+arc*(1.42+i*.081))).addScaledVector(lift,(i%3-.5)*.81*arc+.47);
          stamp(step,side,arc,scale,color);
          scratch.copy(step).addScaledVector(forward,-.78*arc);
          beam(step,scratch,.052,color,arc*.92,0);
        }
        if(after<=0)continue;
        const t1=after/.62,r=wave===2?skill.splash:skill.radius;
        ring(q,r*(.37+.63*sqrt(t1)),.127*(1-t1),.076,color,1-t1);
        ring(q,r*(.37+.63*sqrt(t1)),.31,.079,color,.58*(1-t1),0,TAU,glow);
        for(let i=0;i<13;i++){
          const angle=i*2.39996+wave,dist=(.12+t1)*r;
          v.copy(end).addScaledVector(right,sin(angle)*dist).addScaledVector(lift,cos(angle)*dist);
          scratch.copy(v).lerp(end,.22);
          beam(v,scratch,.051,color,1-t1,0);
        }
      }
    });
  };
}
