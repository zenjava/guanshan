import { Color, MathUtils } from 'three';

const { sin, cos, PI } = Math;
const { smoothstep } = MathUtils;
const sides = [-1, 1];
const gold = { coat: 0xb86c28, belly: 0xf7cb86, guard: 0x756650, fringe: 0xeead55,
  face: 0x9cc8de, lip: 0xe3e3d5, nose: 0xabcada, palms: 0x49443f };
const silver = { coat: 0x332f30, belly: 0x454045, guard: 0x29282c, fringe: 0x524d4a,
  face: 0x514f54, lip: 0x46454a, nose: 0x414047, palms: 0x37353a };

function fur(palette, saddle = false) {
  return (t, upper, side, p) => {
    const color = new Color(palette.coat).lerp(new Color(palette.belly), 1 - smoothstep(upper, -.78, -.02));
    if (saddle) {
      const back = smoothstep(upper, -.42, .57) * (1 - smoothstep(t+.10*upper, .46, .72));
      color.lerp(new Color(0xaaa9a5), back);
    }
    const grain = sin(145 * p.x - 87 * p.y + 21 * cos(8 * p.z));
    return color.multiplyScalar(1 + .055 * grain + .04 * cos(214 * p.z + 39 * p.x));
  };
}

// Guard hairs lie over the shoulder and fall down the flanks. Construct both
// ends on the torso section so the mantle follows its curvature at every size.
function mantle(g, spine, sections) {
  for (const side of sides) for (let i=0; i<360; i++) {
    const t=.12+.79*((i*.618033989)%1), row=t*(sections.length-1);
    const a=sections[Math.floor(row)], b=sections[Math.ceil(row)], f=row%1;
    const [x,y,,h,w]=a.map((v,j)=>v+(b[j]-v)*f);
    const tilt=Math.atan2(b[1]-a[1],b[0]-a[0]);
    const angle=.16+1.12*((i*.414213562)%1), length=.57+.41*((i*.732050808)%1);
    const lock=(q,width) => {
      const arc=angle+q*length, lift=h*cos(arc);
      return [x-lift*sin(tilt)-q*(.043+.061*t), y+lift*cos(tilt)-.047*q*q,
        side*(w+.003+.012*q)*sin(arc), width];
    };
    const strand=new Color(gold.guard).lerp(new Color(0xdbb370),
      .13+.67*((i*.754877666)%1)+.14*smoothstep(angle,.5,1.2));
    g.feather([lock(0,.28),lock(.33,1),lock(.7,.74),lock(1,.02)],
      [-.1,cos(angle),side*sin(angle)],spine,strand,i*.73,.0043);
  }
}

// Displace and colour a single skin from the crown through the lips. A shallow
// blend around each orbit lets the lids close without detaching from the cheeks.
function face(g, head, x, y, r, ape) {
  const p = ape ? silver : gold;
  const eyes = sides.map(s => g.joint('eye'+s,head,x+.7*r,y+.16*r,s*.40*r));
  const bell = (u,v) => Math.exp(-u*u-v*v);
  const mask = (d) => 1-smoothstep(d,.78,1.03);
  function bind(u,v,point) {
    const z = (point[2]/r), h = (point[1]-y)/r;
    const orbit = bell((Math.abs(z)-.4)/.27,(h-.16)/.16);
    return [head,eyes[z<0 ? 0 : 1],orbit*smoothstep((point[0]-x)/r,.30,.57)];
  }
  g.patch(172,100,bind,(u,v) => {
    const a=(.5-u)*2*PI, lat=(v-.5)*PI, ring=Math.max(.0005,cos(lat));
    const h=sin(lat), front=cos(a), z=ring*sin(a)*(.94+.06*h);
    const side=Math.abs(z), gaze=side-.40;
    const falloff=smoothstep(front,.05,.7), lower=smoothstep(-h,.2,.85);
    const eyeY=h-.16-.075*gaze;
    const eyeRadius=Math.hypot(gaze/(ape ? .146 : .18),eyeY/(ape ? .067 : .086));
    const brow=ape ? bell(side/.71,(h-.31+.10*side*side)/.13)
      : bell(gaze/.32,(h-.32+.24*gaze*gaze)/.115);
    const orbit=bell(gaze/.25,eyeY/.165);
    const cheek=bell((side-.56)/.28,(h+.17)/.29);
    const noseWidth=ape ? .43 : .19;
    const nose=Math.hypot(side/noseWidth,(h+.095)/(ape ? .19 : .15));
    const nostril=ape ? Math.hypot((side-.235)/.093,(h+.12-.16*side)/.061)
      : Math.hypot((side-.077+.12*h)/.033,(h+.078)/.095);
    const muzzle=Math.hypot(side/(ape ? .61 : .48),(h+.49)/.31);
    const mouthY=-.56+.12*side*side;
    const mouth=bell(side/.41,(h-mouthY)/.035)*(1-smoothstep(side,.31,.49));
    const chin=bell(side/.42,(h+.73)/.22);
    const relief=(ape ? .29 : .14)*brow-.14*orbit+.08*mask(eyeRadius)+.13*cheek
      +(ape ? .20 : .035)*bell(side/.15,(h-.07)/.3)+(ape ? .32 : .12)*Math.exp(-nose*nose)-.09*mask(nostril)
      +(ape ? .58 : .38)*Math.exp(-muzzle*muzzle)+.28*chin-.09*mouth;
    const crest=ape ? .31*Math.max(0,h)**3*(1-.65*side) : .06*h*h;
    const X=x+r*(-.11-.13*h+.96*ring*front+falloff*relief+.16*lower);
    const Y=y+r*(h+crest);
    const furEdge=(ape ? .72 : .67)-.28*lower+.047*cos(7*h)+.015*sin(37*h+8*side);
    const cheekFur=smoothstep(side,furEdge,furEdge+.12);
    const hairline=.53+.13*(1-smoothstep(side,.12,.61))+.028*sin(12*side);
    const eyeMask=Math.hypot((side-.32)/.44,(h-.095-.12*side)/.24);
    const snoutMask=Math.hypot(side/.48,(h+.47)/.43);
    const faceMask=ape ? 1 : Math.max(mask(eyeMask),mask(snoutMask),mask(nose));
    const skin=falloff*(1-cheekFur)*faceMask*(1-smoothstep(h,hairline-.06,hairline+.06));
    const tint=new Color(p.coat).lerp(new Color(p.fringe),.44*cheekFur+.18*lower)
      .lerp(new Color(ape ? 0x78503a : 0xb8601c),smoothstep(h,.46,.93)*.88);
    const skinColor=new Color(p.face).lerp(new Color(ape ? 0x25252a : 0x556d76),.54*orbit+.36*brow)
      .lerp(new Color(p.lip),ape ? .75*mask(muzzle) : .88*mask(snoutMask)).lerp(new Color(p.nose),mask(nose))
      .lerp(new Color(0x241e1b),Math.max(mask(nostril),mouth));
    const iris=Math.hypot(gaze,eyeY);
    const eyeColor=new Color(ape ? 0x594635 : 0x674632)
      .lerp(new Color(0x32251e),smoothstep(iris,.070,.11))
      .lerp(new Color(0x1b1614),1-smoothstep(iris,.038,.055))
      .lerp(new Color(0xf8e7be),mask(Math.hypot((gaze+.025)/.021,(eyeY-.031)/.020)));
    skinColor.lerp(new Color(ape ? 0x302e30 : 0x706a63),mask(eyeRadius*.84));
    skinColor.lerp(eyeColor,mask(eyeRadius));
    tint.lerp(skinColor,skin).multiplyScalar(.96+.04*cos(97*z+15*h));
    return [X,Y,z*r,tint];
  },{wrap:true});

  for (const s of sides) {
    // The helix encloses a recessed concha rather than a solid disc.
    g.patch(36,12,head,(u,v) => {
      const a=s*u*2*PI, rim=bell((v-.78)/.18,0);
      const tint=new Color(p.guard).lerp(new Color(ape ? 0x665349 : 0xc08c68),.85*rim);
      return [x+r*(-.23+.28*v*cos(a)+.07*v*sin(a)),y+r*(.11+.36*v*sin(a)),
        s*r*(.89+.09*rim-.09*v*v),tint];
    },{wrap:true});
    for (let i=0;i<220;i++) {
      const k=i/219, arc=.65+1.80*k, down=.33*sin(i*11.73);
      const ax=.80*cos(arc)-.11, az=.90*sin(arc), ay=.09+.11*cos(arc*2)+down;
      const strand=(dx,dy,dz,w) => [x+(ax+dx)*r,y+(ay+dy)*r,s*(az+dz)*r,w];
      const reach=(ape ? .44 : .64)*(.66+.34*sin(i*4.3)**2);
      g.feather([strand(0,0,0,.28),strand(-.04,-.12,.07,1),strand(-.13,-reach*.67,.085,.72),
        strand(-.23,-reach,.045,.05)],[cos(arc),.12,s*sin(arc)],head,
        new Color(i%5 ? p.coat : p.fringe),i*.43,r*.018);
    }
  }
}

// One blended sleeve per limb. The palms and curled or extended fingers follow the wrist.
function limb(g, spine, s, fore, points, widths, palette, knuckles) {
  const key = (fore ? 1 : -1)+':'+s;
  const rows = points.map(([x,y,z],i) => [x,y,s*z,...widths[i]]);
  const joint = (name,parent,i) => g.joint(name+key,parent,...rows[i].slice(0,3));
  const leg=joint('leg',spine,1), shin=joint('shin',leg,3), foot=joint('foot',shin,5);
  g.loft(rows, t => t < .50 ? [leg,shin,smoothstep(t,.31,.50)] : [shin,foot,smoothstep(t,.68,.87)],
    fur(palette), {seg:20,steps:4,hair:.009,fuzz:.28});
  const [x,y,z] = rows[5], w = widths[4][1];
  const fist = knuckles && fore;
  g.round(x+.23*w,.44*w,z,w*(fist ? .96 : 1.28),.42*w,w,foot,palette.palms,15);
  for (let i=0;i<4;i++) {
    const offset = (i-1.5)*w*.40, end = x+w*((fist ? 1.13 : 1.84)-.14*(i-1.5)**2);
    g.stroke([[x+.42*w,.51*w,z+offset],[end,.32*w,z+1.13*offset],
      [end+(fist ? -.18 : .19)*w,.12*w,z+1.18*offset]],
    [.21*w,.19*w,.105*w],foot,palette.palms,8);
  }
  g.stroke([[x,y*.73,z-s*w*.58],[x+.28*w,.37*w,z-s*w],[x+.76*w,.19*w,z-s*w*1.13]],
    [w*.30,w*.24,w*.12],foot,palette.palms,9);
}

export function monkey(g) {
  const spine=g.joint('spine',null,0,.46), head=g.joint('head',spine,.269,.627);
  const torso=[[-.37,.43,0,.016,.024],[-.30,.43,0,.142,.146],[-.18,.45,0,.19,.164],
    [-.03,.47,0,.163,.143],[.10,.51,0,.187,.164],[.18,.56,0,.156,.14],[.25,.62,0,.088,.10]];
  const goldenFur=fur(gold);
  g.loft(torso,spine,(t,a,b,p)=>goldenFur(t,a,b,p).lerp(new Color(gold.guard),
    .75*smoothstep(a,-.1,.76)*(1-smoothstep(t,.82,1))),{seg:32,steps:4,hair:-.013,fuzz:.55});
  mantle(g,spine,torso);
  face(g,head,.28,.675,.158,false);
  for (const s of sides) {
    limb(g,spine,s,true,[[.09,.58,.08],[.145,.54,.13],[.16,.39,.158],[.125,.282,.167],
      [.177,.157,.17],[.215,.055,.17],[.227,.035,.17]],
    [[.061,.056],[.073,.066],[.054,.045],[.046,.041],[.037,.038],[.028,.032],[.012,.018]],gold,false);
    limb(g,spine,s,false,[[-.257,.53,.067],[-.244,.45,.109],[-.196,.35,.123],[-.156,.255,.133],
      [-.253,.147,.14],[-.281,.046,.143],[-.26,.03,.145]],
    [[.053,.067],[.108,.09],[.091,.079],[.062,.058],[.043,.046],[.034,.037],[.021,.023]],gold,false);
  }
  const tail=g.joint('tail',spine,-.30,.46), mid=g.joint('mid',tail,-.54,.65);
  const tip=g.joint('tip',mid,-.76,.79);
  g.loft([[-.30,.46,0,.052,.055],[-.41,.49,.014,.052,.05],[-.49,.603,.035,.047,.045],
    [-.56,.744,.066,.042,.040],[-.67,.819,.108,.036,.035],[-.775,.792,.148,.031,.030],
    [-.843,.668,.168,.025,.024],[-.864,.493,.17,.014,.015],[-.873,.396,.161,.002,.002]],
    t => t < .53 ? [tail,mid,smoothstep(t,.26,.53)] : [mid,tip,smoothstep(t,.60,.86)],
    t => new Color(gold.fringe).lerp(new Color(gold.guard),smoothstep(t,.42,.95)),
    {seg:18,steps:4,hair:-.016});
}

export function gorilla(g) {
  const spine=g.joint('spine',null,0,.91), head=g.joint('head',spine,.39,1.21);
  g.loft([[-.53,.72,0,.06,.09],[-.44,.75,0,.236,.23],[-.25,.81,0,.287,.25],
    [-.05,.89,0,.33,.28],[.13,.99,0,.384,.36],[.28,1.067,0,.368,.39],
    [.37,1.15,0,.262,.31],[.43,1.22,0,.14,.19]],spine,fur(silver,true),
    {seg:38,steps:5,hair:-.025,fuzz:.59});
  face(g,head,.456,1.304,.224,true);
  for (const s of sides) {
    limb(g,spine,s,true,[[.18,1.28,.185],[.249,1.13,.314],[.185,.94,.399],[.114,.687,.419],
      [.229,.432,.431],[.337,.101,.428],[.359,.069,.428]],
    [[.11,.12],[.227,.181],[.19,.154],[.139,.121],[.157,.128],[.102,.103],[.074,.087]],silver,true);
    limb(g,spine,s,false,[[-.35,.895,.11],[-.361,.738,.188],[-.28,.553,.205],[-.208,.403,.22],
      [-.38,.235,.22],[-.434,.079,.213],[-.402,.049,.213]],
    [[.114,.109],[.19,.16],[.165,.139],[.113,.102],[.095,.084],[.071,.074],[.044,.057]],silver,true);
  }
}

function gait(ape) {
  const stride=ape ? .98 : .67, height=ape ? .91 : .46;
  return {stride,pose({joints:j,t,phase,speed,placeFeet}) {
    const move=smoothstep(speed,.025,ape ? 1.18 : .79), run=smoothstep(speed,1.7,3.4);
    const dip=(ape ? .032 : .021)*move*(.8+.2*cos(2*phase));
    j.spine.position.y=height-dip;
    j.spine.scale.z=1+.009*sin(t*2.7);
    j.head.rotation.y=(ape ? .11 : .24)*sin(t*1.52)*cos(t*.7)*(1-.65*move);
    j.head.rotation.z=.026*sin(t*2.1)+.047*move*cos(phase*2);
    const blink=1-.95*Math.max(0,cos(t*2.37+1.6))**142;
    for (const s of sides) {
      j['eye'+s].scale.y=blink;
      for (const sign of sides) {
        const key=sign+':'+s;
        const step=phase+(s*sign<0 ? PI : 0)+sign*(ape ? .30 : .15);
        placeFeet('primate',j.spine,j['leg'+key],j['shin'+key],j['foot'+key],
          step,move,run,stride,dip,sign);
      }
    }
    if (!ape) {
      j.tail.rotation.y=.16*sin(t*1.9)+.13*move*sin(phase);
      j.mid.rotation.y=.15*sin(t*1.9-.65);
      j.tip.rotation.z=.12*cos(t*1.9-1)+.12*move*cos(phase-.5);
    }
    return 0;
  }};
}
export const primateMotion = { monkey:gait(false), gorilla:gait(true) };
