import { Color, Vector3 } from 'three';
import { sourceHeight, targetHeight } from '../accents.js';
import { profile } from '../strokes.js';

const { sin, cos, PI, min, max, exp, sqrt } = Math;
const tau = 2 * PI;
const V = () => new Vector3(), C = hex => new Color(hex);
const clamp = t => min(1, max(0, t));
function smooth(t) {
  t = clamp(t);
  return t * t * (3 - 2 * t);
}
const ink = C('#08132a'), coal = C('#071226'), navy = C('#0e3962'), ocean = C('#006492');
const blue = C('#0fabd4'), ice = C('#67ebff'), milk = C('#b4fffd'), white = C('#fffefa');
const bronze = C('#85441d'), amber = C('#e19a36'), gold = C('#ffcd72'), satin = C('#fff3bd');
const spectrum = [ice, C('#a098ff'), C('#6decc6')];
const enamel = [ink, gold, satin, bronze, navy, ice, ink];
const lidEdge = [0, .018, .044, .064, .088, .121, .134];
const ridge = [.012, .032, .054, .042, .035, .015, -.01];
const fibres = Array.from({ length: 80 }, (_, i) => {
  const a = tau * i / 80;
  const grain = .5 + .29 * cos(i * 2.43) + .21 * sin(i * 1.91);
  return { x:cos(a), y:sin(a), grain, rim:.5 + .5 * cos(a * 11 + sin(a * 5)) };
});

// A two-sided third eye above the cast hand. Only the floating lens banks
// toward the viewer. Its focus, the pierce line and the tip stay in the
// collision frame, even while following moving targets on horseback.
export default function yang({ add, beam, tint, glow, camera, right, up }) {
  const a=V(), b=V(), c=V(), d=V(), e=V(), f=V(), h=V(), k=V();
  const x=V(), y=V(), z=V(), normal=V(), center=V(), pupil=V();
  const cardA=V(), cardB=V(), cardC=V(), cardD=V();
  const prev=Array.from({ length:10 }, V), next=Array.from({ length:10 }, V);
  const prior=Array.from({ length:10 }, () => new Color());
  const shade=Array.from({ length:10 }, () => new Color());
  let size=1, open=0;

  function card(p, w, v, color, power, shape=profile.bloom) {
    if (power < .002) return;
    cardA.copy(p).addScaledVector(right,-w).addScaledVector(up,-v);
    cardB.copy(p).addScaledVector(right, w).addScaledVector(up,-v);
    cardC.copy(p).addScaledVector(right, w).addScaledVector(up, v);
    cardD.copy(p).addScaledVector(right,-w).addScaledVector(up, v);
    glow.quad(cardA, cardB, cardC, cardD, color, power, power, shape);
  }
  function eye(out, u, v, depth) {
    return out.copy(center).addScaledVector(x,u*size)
      .addScaledVector(y,v*size).addScaledVector(z,depth*size);
  }
  // The arch, canthi and iris share one aperture. Closing the lids really
  // clips the iris and its highlights instead of shrinking the whole globe.
  function edge(u, sign) {
    const arch = max(0, 1-u*u);
    const seam = .105*u*u - .011;
    return seam + arch * open * (sign > 0 ? .422 : -.347);
  }
  const bulge = (u,v) => .235 * max(0, 1-u*u-2.48*v*v);
  function cornea(out,u,v,dz) {
    const t = min(edge(u,1), max(edge(u,-1),v));
    eye(out,u,t,bulge(u,t)+dz);
  }
  // Adjacent strips share endpoints and colours. The two scratch columns
  // are reused by the wet surface, radial iris fibres and sculpted rims.
  function strip(j, bands, opacity) {
    if (j) for (let i=0; i<bands; i++) {
      tint.gouraud(prev[i],next[i],next[i+1],prev[i+1],
        prior[i],shade[i],shade[i+1],prior[i+1],opacity);
    }
    for (let i=0; i<=bands; i++) {
      prev[i].copy(next[i]);
      prior[i].copy(shade[i]);
    }
  }
  function sclera(opacity) {
    for (let j=0; j<=44; j++) {
      const u=-cos(j*PI/44), lo=edge(u,-1), hi=edge(u,1);
      for (let i=0; i<=7; i++) {
        const t=i/7, v=lo+(hi-lo)*t;
        eye(next[i],u,v,bulge(u,v));
        const light = max(0, 1-u*u) * (.24+.76*sin(t*PI)) * (1-.61*t*t);
        shade[i].copy(navy).lerp(ice,light).lerp(white,light*light);
      }
      strip(j,7,opacity);
    }
  }
  function iris(opacity, focus, drift, pitch, age) {
    const radius=.335, width=.157-.102*focus, height=.246-.07*focus;
    const turn=.037*sin(11*age) + .065*focus;
    const cs=cos(turn), sn=sin(turn);
    for (let j=0; j<=80; j++) {
      const fiber=fibres[j%80];
      const u=fiber.x*cs-fiber.y*sn, v=fiber.y*cs+fiber.x*sn;
      const px=u*width, py=v*height, dx=radius*u-px, dy=radius*v-py;
      const grain=fiber.grain, rim=fiber.rim;
      const shine=.5+.5*cos(4*u+age*7)*sin(6*v-age*4);
      cornea(next[0],drift,pitch,.056);
      cornea(next[1],drift+px,pitch+py,.047);
      shade[0].copy(coal);
      shade[1].copy(ink).lerp(navy,.14+.32*max(0,-v));
      for (let i=2; i<=9; i++) {
        let t;
        switch(i) {
          case 2: t=.053; shade[i].copy(amber).lerp(satin,.4+.56*grain); break;
          case 3: t=.143+.07*rim; shade[i].copy(bronze).lerp(gold,grain); break;
          case 4: t=.23+.15*grain; shade[i].copy(ocean).lerp(milk,.2+.73*grain); break;
          case 5: t=.49+.11*rim; shade[i].copy(navy).lerp(ice,grain*.79); break;
          case 6: t=.67+.13*grain; shade[i].copy(blue).lerp(white,shine*.41+.41*grain); break;
          case 7: t=.86; shade[i].copy(navy).lerp(ocean,.27+.7*rim); break;
          case 8: t=.959; shade[i].copy(ink); break;
          default: t=1; shade[i].copy(navy).lerp(blue,.6);
        }
        cornea(next[i],drift+px+t*dx,pitch+py+t*dy,.047-.043*t*t);
      }
      strip(j,9,opacity);
    }
    cornea(pupil,drift,pitch,.057);
    // A broad skylight reflection with one hard corner, plus a smaller
    // bounce on the opposite side. The iris remains dark through the flash.
    const sx=drift*.5-.092+normal.dot(x)*.121;
    const sy=pitch*.5+.102+normal.dot(y)*.117;
    for (let i=0; i<2; i++) {
      const cx=i ? .119+drift*.5 : sx, cy=i ? -.072+pitch*.5 : sy;
      const scale=i ? .021 : .041;
      const strength=opacity*smooth((edge(cx,1)-cy+.018)/.079)*smooth((cy-edge(cx,-1)+.018)/.079);
      if(strength<=.003) continue;
      cornea(a,cx,cy,.064);
      for(let j=0; j<=12; j++) {
        const angle=j*tau/12, dx=cos(angle)*scale;
        cornea(b,cx+dx,cy+.18*dx+.77*scale*sin(angle),.064);
        if(j) tint.quad(a,c,b,a,i ? milk : white,strength);
        c.copy(b);
      }
      card(a,scale*2,scale*2,white,strength*.48);
    }
  }
  function filigree(opacity,age) {
    for(let sign=-1; sign<=1; sign+=2) {
      for(let j=0; j<=44; j++) {
        const u=-cos(PI*j/44), v=edge(u,sign);
        const w=(.09+.91*sqrt(max(0,1-u*u))) * (sign>0 ? 1 : .76);
        const flash=max(0,cos(5.2*u+sign*.4-.46*sin(12*age)))**12;
        for(let i=0; i<=6; i++) {
          const t=lidEdge[i], lift=v+sign*t*w;
          eye(next[i],u*(1+.54*t),lift,bulge(u,v)+ridge[i]*w+.012);
          shade[i].copy(enamel[i]).lerp(white,flash*(i===2 ? .78 : i===1 ? .4 : .08));
        }
        if(j) card(next[5],.118*size,.076*size,ice,opacity*(.042+.097*flash));
        strip(j,6,opacity);
      }
    }
    // Winged corners unfold with the lids. Each tapered plume has a
    // bright chamfer and a contrasting face below it.
    for(let side=-1; side<=1; side+=2) for(let wing=0; wing<3; wing++) {
      const high=wing===1 ? -1 : 1;
      const root=wing===2 ? .28 : .58, length=wing===2 ? .94 : .87;
      const tip=(wing===2 ? .68 : wing===1 ? -.27 : .39)*(.36+.64*open);
      const base=edge(root,high)+high*.082;
      for(let j=0; j<=18; j++) {
        const t=j/18, taper=sin(PI*t);
        const u=root+length*t;
        const lift=base*(1-t)+tip*t*t+high*(.065+.047*open)*taper+.042*sin(t*tau+age*8)*t;
        const thick=(.02+.068*taper)*(1-t*t), depth=bulge(root,base)*(1-t)-.22*t*t;
        eye(next[0],side*u,lift-high*thick,depth);
        eye(next[1],side*u,lift,depth+.05*taper);
        eye(next[2],side*u,lift+high*thick*.52,depth);
        shade[0].copy(navy);
        shade[1].copy(wing===2 ? amber : blue).lerp(milk,.68*taper);
        shade[2].copy(wing===2 ? satin : ice).lerp(white,taper*.8);
        strip(j,2,opacity*(1-.38*t));
      }
      card(prev[1],.12*size,.12*size,ice,opacity*.6);
    }
    // A small, gold-set lozenge rides the upper lid. The crown catches
    // light on a different facet as the refracting eye changes direction.
    const base=edge(0,1)+.098, depth=bulge(0,base)+.08;
    for (let j=0; j<=12; j++) {
      const t=j*tau/12, u=cos(t), v=sin(t);
      const dx=u*(.08-.021*v*v), dy=v*(.153-.038*u*u);
      const gleam=max(0,.73*v-.68*u+.22*normal.dot(x));
      eye(next[0],0,base+.036,depth+.108);
      eye(next[1],dx*.58,base+.036+dy*.59,depth+.076);
      eye(next[2],dx*.76,base+.036+dy*.78,depth+.053);
      eye(next[3],dx,base+.036+dy,depth);
      shade[0].copy(milk);
      shade[1].copy(navy).lerp(ice,gleam);
      shade[2].copy(gold).lerp(white,gleam);
      shade[3].copy(bronze);
      strip(j,3,opacity);
    }
    card(prev[0],.195*size,.075*size,ice,.62*opacity,profile.glint);
  }
  return (skill,from,to,cue,zones) => {
    const start=from.clone(), end=(zones?.[0]?.end ?? to).clone();
    start.y+=sourceHeight.yang;
    end.y+=targetHeight.yang;
    const axis=V().subVectors(end,start), length=axis.length();
    if (length<1e-6) axis.set(0,0,-1);
    else axis.multiplyScalar(1/length);
    const side=V().set(axis.z,0,-axis.x);
    if (side.lengthSq()<1e-6) side.set(1,0,0);
    side.normalize();
    const lift=V().crossVectors(axis,side);
    function ray(p,t,u=0,v=0) {
      return p.lerpVectors(start,end,t).addScaledVector(side,u).addScaledVector(lift,v);
    }
    add(cue.duration,() => {
      const { age, charge, travel, delay, impact }=cue;
      const after=age-delay, settle=max(0,after);
      const fade=cue.fade*smooth(age/.033);
      if (fade<.001) return;
      const shut=smooth((after-.35)/.167);
      const blink=smooth((after-.089)/.053)*(1-smooth((after-.148)/.093));
      const focus=clamp(.85*smooth(charge)+.15*travel)*exp(-8*settle);
      open=(.03+.97*smooth(charge*1.31))*(1-blink)*(1-shut);
      size=(.77+.27*charge-.08*impact-.24*shut)*(.87+.13*smooth(length*.4));
      // Raised just above a standing caster, with a brief axial recoil.
      ray(center,min(.21,.27/max(.27,length))*(1-.47*impact),0,.85+.131*charge-.12*shut);
      normal.subVectors(camera.position,center).normalize();
      z.copy(normal).addScaledVector(axis,.87*normal.dot(axis)).normalize();
      x.set(z.z,0,-z.x);
      if (x.lengthSq()<1e-5) x.copy(right);
      x.normalize();
      y.crossVectors(z,x).normalize();
      const near=smooth((camera.position.distanceTo(start)-.64)/1.66);
      const visible=fade*near*(1-smooth((after-.43)/.171));
      const power=fade*smooth(travel*6)*(1-smooth((after-.026)/.265));
      if (power>.001 && length>.001) {
        // Linear core matches the combat ray. Opposing polarisations wind
        // around it and separate by wavelength as the rear edge collapses.
        const rear=smooth((after-.031)/.26);
        const reach=max(0,travel-rear), radius=min(1,length*.43);
        const twist=tau*min(3,.79+length*.077);
        for(let band=0; band<3; band++) {
          const hue=spectrum[band], angle=tau*band/3-age*13;
          const split=smooth(settle/.29)*(.42+.12*band);
          for(let j=0; j<=32; j++) {
            const t=j/32, at=rear+t*reach;
            const phi=angle+at*twist, co=cos(phi), si=sin(phi);
            const spread=sin(t*PI), gain=power*(near+(1-near)*smooth(at*3.2));
            const widen=(.054+(.138+.051*sin(9*at+age*21)+split)*spread)*radius;
            const w=(.031+.058*spread)*radius;
            ray(a,at,co*widen,si*widen);
            ray(b,at,co*widen-si*w,si*widen+co*w);
            if (j) {
              tint.quad(c,d,b,a,hue,gain*.37,gain*.53);
              beam(c,a,.024+.017*spread,hue,.87*gain,.87*gain,band===0);
            }
            c.copy(a);
            d.copy(b);
          }
        }
        if (reach>0) {
          ray(a,rear);
          ray(b,travel);
          const root=near+(1-near)*smooth(rear*3);
          beam(a,b,.226,blue,.66*root*power,.72*power);
          beam(a,b,.091,white,root*power,power);
          const tip=power*smooth((camera.position.distanceTo(b)-.76)/1.11);
          card(b,.43,.43,ice,tip);
          card(b,.84,.061,white,.96*tip,profile.glint);
        }
      }
      if (visible>.002 && z.lengthSq()>.1) {
        // The gaze corrects once at lock-on, with a smaller counter-motion
        // as the eye recovers. Both motions use cast seconds, never wall time.
        const drift=.074*(1-charge)-.027*sin(PI*travel)+.021*sin(settle*30)*exp(-7*settle);
        const pitch=.046-.09*focus+.022*impact;
        if (open>.009) {
          sclera(visible);
          iris(visible,focus,drift,pitch,age);
        } else eye(pupil,0,0,.29);
        filigree(visible,age);
        // Two rays refract through the lens and converge at the true origin.
        const intake=visible*charge*(1-smooth((after+.021)/.117));
        if(intake>.001) for(let i=-1; i<=1; i+=2) {
          for(let j=0; j<=14; j++) {
            const t=j/14;
            e.lerpVectors(pupil,start,t).addScaledVector(x,i*.315*sin(PI*t))
              .addScaledVector(axis,.21*sin(PI*t));
            if(j) beam(f,e,.032,i>0 ? ice : gold,intake*t,intake*t);
            f.copy(e);
          }
        }
      }
      if(after<0) return;
      // Sheared, prismatic shards at the exit point. They decelerate in
      // the air and fall as the split colours dissolve.
      const spread=1-exp(-6*settle), lag=max(0,settle-.048);
      const past=1-exp(-6*lag);
      for(let i=0; i<21; i++) {
        const theta=i*2.39996, speed=.78+.48*cos(17*i), r=spread*speed;
        const sx=cos(theta), sy=sin(theta), shine=fade*(1-spread*.73);
        const offset=.4*sin(11*i);
        h.copy(end).addScaledVector(side,r*sx).addScaledVector(lift,r*sy)
          .addScaledVector(axis,spread*offset);
        h.y+=settle*(1.22-4.905*settle);
        k.copy(end).addScaledVector(side,past*speed*sx).addScaledVector(lift,past*speed*sy)
          .addScaledVector(axis,past*offset);
        k.y+=lag*(1.22-4.905*lag);
        beam(k,h,.032,spectrum[i%3],0,shine);
        if(i%3===1)card(h,.135,.056,white,shine,profile.glint);
      }
    });
  };
}
