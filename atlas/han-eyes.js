import {Color} from 'three';
import {S,L,PI,sin,sides,hypot,smooth as G} from './gold-craft.js';

// A narrow almond-shaped inset below a bowed upper lid. The enamel follows
// a curved chord between the actual inboard edges of the two raised rims.
// Both ends disappear into the canthi. Each iris continues behind the lower
// rim, revealing only its upper sector when seen from the courtyard.
const warm=new Color(0xf3d794),ochre=new Color(0xce9e55);
const iris=new Color(0x83522b),pupil=new Color(0x482617);
const umber=new Color(0x5f371d),light=new Color(0xffdb8c);

export function downcastEyes(k,face,{design,eyeW,eye0},kind,fine){
  const tone=new Color();
  const cols=fine?76:34,rows=fine?10:6;
  const cx=[.454,.47,.452,.462][kind],radius=[.186,.184,.18,.195][kind];
  for(const sign of sides){
    const section=[];
    for(let j=0;j<=cols;j++){
      const t=.006+.988*j/cols,x=eye0+t*eyeW;
      const {top,base}=design(x);
      const h=top-base,fall=sin(PI*t)**.67;
      const sink=.007*fall;
      const outside=fine?.013:.033;
      const low=face(x*sign,base-sink,outside*fall);
      const high=face(x*sign,top+sink,(outside-.005)*fall);
      const bulge=face(x*sign,(base+top)/2,.19*fall);
      section.push({t,h,fall,low,high,bulge});
    }
    k.sheet(cols,rows,(u,v,j)=>{
      const {t,h,fall,low,high,bulge}=section[j];
      // The pupil is fixed in the model, slightly nasal and looking down.
      // No view-facing elements or implausible tracking of the observer.
      const dx=(t-cx)/radius,dy=(v*h+.09)/(radius*eyeW);
      const d=hypot(dx,dy);
      tone.copy(warm).lerp(ochre,.63*v+.29*(1-fall));
      tone.lerp(umber,1-S(d,.945,1.064));
      tone.lerp(iris,1-S(d,.771,.937));
      tone.lerp(pupil,1-S(d,.41,.59));
      tone.lerp(umber,S(v,.738,.976)*.79);
      tone.multiplyScalar((.67+.32*fall)*(.989-.25*v));
      const glint=.118*G(dx,sign*.3,.114)*G(v,.507,.21);
      tone.lerp(light,glint);
      const m=2*v*(1-v);
      return low.map((a,i)=>L(a,high[i],v)+m*(bulge[i]-.5*(a+high[i])));
    },()=>tone,sign<0);
  }
}
