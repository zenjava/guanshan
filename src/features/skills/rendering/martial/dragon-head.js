// Dragon local space: +Z points through the muzzle, +Y through the crown.
// Sections are [z, half breadth, dorsal height, ventral height]. The two
// continuous profiles meet at the hinge, leaving a real opening at the snout.
const skull = [
  [-.37,0,0,0],[-.336,.218,.219,-.215],[-.28,.274,.277,-.26],
  [-.193,.332,.345,-.267],[-.091,.389,.399,-.257],[.015,.417,.395,-.246],
  [.107,.43,.363,-.219],[.201,.403,.315,-.176],[.281,.36,.278,-.145],
  [.351,.309,.231,-.123],[.424,.249,.173,-.118],[.5,.213,.127,-.125],
  [.586,.215,.109,-.133],[.661,.235,.125,-.129],[.721,.218,.125,-.127],
  [.78,.165,.092,-.117],[.81,.09,.045,-.101],[.82,0,-.03,-.03],
];
const mandible = [
  [-.165,0,-.17,-.17],[-.078,.238,-.114,-.237],[.056,.312,-.091,-.264],
  [.158,.34,-.111,-.285],[.253,.328,-.144,-.304],[.348,.285,-.186,-.32],
  [.458,.235,-.223,-.348],[.527,.212,-.245,-.36],[.632,.191,-.261,-.354],
  [.702,.156,-.267,-.348],[.746,.094,-.271,-.335],[.76,0,-.302,-.302],
];
const { sin, cos, PI, abs, max, min, sqrt } = Math;
const tau = PI * 2;
const clamp = x => max(0,min(1,x));
const ease = x => (x=clamp(x), x*x*(3-2*x));
const mix = (a,b,k) => a+(b-a)*k;
const round = (x,p) => Math.sign(x)*abs(x)**p;
const gold = { metal:.64, rough:.32 };
const scales = { ...gold, detail:2 };
const crest = { metal:.71, rough:.26, glow:.055 };
const soft = { metal:.085, rough:.51 };
const ivory = { metal:.14, rough:.24, glow:.04 };

function ramp(...colors) {
  // Cache swatches, including all the intermediate bronze/gold values. The
  // shared geometry writer interpolates the resulting colors across each face.
  const stops = colors.map(hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)));
  const swatches = Array.from({length:65},(_,i) => {
    const f = i*(stops.length-1)/64, k = min(stops.length-2,Math.floor(f));
    return '#' + stops[k].map((c,j) => Math.round(mix(c,stops[k+1][j],f-k))
      .toString(16).padStart(2,'0')).join('');
  });
  return t => swatches[Math.round(clamp(t)*64)];
}
const gilt = ramp('#592510','#9e4814','#d8871c','#f3b839','#ffde79','#fff2bd');
const bone = ramp('#b46521','#ebbd73','#ffe4a5','#fff6d8');
const vermilion = ramp('#2c0d14','#651528','#9e2632','#ce5441');

// Evaluate the same cubic on a section for the skin, attached scales and
// fold lines. Keeping z explicit lets the small plates follow the muzzle.
function section(rows,z) {
  let i=0;
  while (i<rows.length-2 && rows[i+1][0]<z) i++;
  const p=rows[max(0,i-1)], a=rows[i], b=rows[i+1], q=rows[min(rows.length-1,i+2)];
  const dz=b[0]-a[0], t=clamp((z-a[0])/dz);
  const value = j => mix(a[j],b[j],ease(t)) + t*(1-t)*dz*
    ((1-t)*(b[j]-p[j])/(b[0]-p[0])-t*(q[j]-a[j])/(q[0]-a[0]));
  return [value(1),value(2),value(3)];
}

// The eye rims use a separate local frame. Limiting the skin in its normal
// direction keeps the eyebrow and the upper lid independent at both corners.
function orbit(s,t,h,d) {
  return [s*(.322+.76*t+.65*d),.148+h+.06*d,.344-.65*t+.76*d];
}
function skin(rows,z,theta,raise=0) {
  const [w,top,bottom]=section(rows,z), p=.92-.16*ease((z-.27)*3);
  const sx=sin(theta), sy=cos(theta);
  let x=round(sx,p)*w+sx*raise;
  let y=mix(bottom,top,(1+round(sy,p))*.5)+sy*raise;
  if (rows===skull && z>.075 && z<.607 && y>-.065) {
    const dx=abs(x)-.322, dz=z-.344, dy=y-.148;
    const t=.76*dx-.65*dz, h=dy-.14*t;
    const r=sqrt((t/.139)**2+(h/.106)**2);
    const cut=max(0,.65*dx+.76*dz+.06*dy+.044)*(1-ease((r-.9)/.54));
    x-=Math.sign(x)*cut*.65;
    y-=cut*.06;
    z-=cut*.76;
  }
  if (rows===skull && z>.70) {
    // The central nasal groove is carved into the muzzle itself. The two
    // pads roll forward a little on each side of the recess above the lip.
    const f=clamp(abs(x)/.135);
    z+=ease((z-.70)/.105)*(.009*sin(PI*f)-.004*(1-f));
  }
  return [x,y,z];
}

function profile(g,rows,segments) {
  const n=rows.length-1, upper=rows===skull;
  g.grid(segments,2*n,(u,v) => {
    const k=min(n-1,Math.floor(v*n));
    return skin(rows,mix(rows[k][0],rows[k+1][0],v*n-k),-tau*u);
  },(u,v) => {
    const y=cos(tau*u), fold=sin(3*tau*u)**2;
    return gilt((upper ? .425 : .395)+(upper ? .17 : -.165)*y+.038*fold+.072*sin(PI*v)
      -.135*(upper?max(0,-y):max(0,y))*ease((v-.33)*4));
  },{...gold,wrap:true,poles:true,jaw:!upper});
}

// Embossed crown and snout scutes. Broad rounded trailing ends taper into
// pointed overlapping edges and each plate has its own bevel and central keel.
function scute(g,z,theta,length,arc,height,tone) {
  g.grid(6,5,(u,v) => {
    const a=u*2-1, span=(.035+.965*sin(PI*v)**.59)*(1.26-.54*v);
    const relief=sin(PI*u)**.7*sin(PI*v)**.52;
    return skin(skull,z+length*(.55-v),theta+arc*a*span,
      -.004+height*relief*(1+.24*(1-abs(a))**5));
  },(u,v) => gilt(tone+.12*(1-abs(2*u-1))-.24*cos(PI*u)**8
    +.17*sin(PI*v)**.5-.21*(1-v)**6),scales);
}

function crown(g) {
  for (let j=0;j<5;j++) {
    const z=.217-j*.112;
    for(let i=-2;i<=2;i++) {
      const a=i*.335+(j%2 ? .145 : 0);
      scute(g,z-.019*abs(i),a,.173,.207,.024,.43+.05*cos(i*2+j));
    }
  }
  for(let j=0;j<5;j++) {
    const z=.65-j*.085;
    scute(g,z,0,.138,.286,.02,.5);
    for (const s of [-1,1]) scute(g,z-.033,s*.426,.129,.21,.019,.412);
  }
  scute(g,.75,0,.11,.362,.012,.43);
  // A low, swept central blaze grows out of the bridge, without standing up
  // like a third horn. Its sides drop into the brow and the first crown row.
  g.grid(12,15,(u,v) => {
    const a=2*u-1, t=sin(PI*v);
    return skin(skull,.441-.504*v,a*(.029+.209*t**.64),
      -.004+t**.61*(.047*(1-a*a)+.024*(1-abs(a))**3));
  },(u,v) => gilt(.44+.28*sin(PI*u)**.5+.16*(1-abs(2*u-1))+.064*sin(PI*v)),crest);
}

// Local helpers mirror a single sculpt across the sagittal plane. All radii
// are actual geometry so the silhouette holds up in a backlit profile.
function sideTools(g,s) {
  const tube=(path,radii,color,segments,rings,material=gold) =>
    g.tube(path.map(([x,y,z])=>[s*x,y,z]),radii,color,{...material,segments,rings});
  const oval=([x,y,z],radii,color,segments,rings,material=gold,rotate=[0,0,0]) =>
    g.ellipsoid([s*x,y,z],radii,color,{...material,segments,rings,
      rotate:[rotate[0],s*rotate[1],s*rotate[2]]});
  return {tube,oval};
}

function brow(g,s,{tube}) {
  // The dark bowl stops below the separate eye surface. At the outside,
  // roll a narrow gilt rim back into the cheek rather than leaving a flat disk.
  const rim=[
    [.01,-.032],[.74,-.027],[.94,-.023],[1.03,-.013],
    [1.095,-.006],[1.16,-.017],[1.23,-.047],[1.315,-.119],
  ];
  g.grid(24,rim.length-1,(u,v) => {
    const [r,d]=rim[Math.round(v*(rim.length-1))];
    const a=u*tau, t=.133*r*cos(a);
    return orbit(s,t,.096*r*sin(a)+.14*t,d);
  },(u,v) => v<.46?'#421910':gilt(.17+.34*sin((v-.46)*PI*1.9)),{...gold,wrap:true});

  // A fluted, swept brow rather than a round rod. The undercut is deepest at
  // the bridge. At the temple the two raised ridges peel off like flames.
  const arch=(a,v) => {
    const k=(.012+sin(PI*v)**.59)*(1.42-.8*v);
    const c=cos(a), q=sin(a), h=k*.058*c;
    const d=k*(.056*q+.01*cos(4*a)-.006*sin(3*a));
    const angle=v*1.58;
    return [
      .101+.344*sin(1.64*v)+sin(angle)*d-.22*h,
      .148+.246*v+.024*sin(tau*v)+.015*sin(2*tau*v+.48)+h,
      .425-.489*(1-cos(angle))+cos(angle)*d-.24*h,
    ];
  };
  g.grid(16,18,(u,v)=>{
    const [x,y,z]=arch(tau*u,v);
    return [s*x,y,z];
  },(u,v)=>gilt(.309+.24*v+.143*cos(tau*u)+.098*cos(4*tau*u)
    +.053*sin(PI*v)),{...gold,wrap:true});
  for (const layer of [0,1]) {
    const path=Array.from({length:11},(_,i)=>{
      const t=i/10;
      const [x,y,z]=arch(PI*(.51-.22*layer)+.28*sin(tau*t),t);
      const end=ease((t-.63)/.37);
      return [x+end*(layer ? -.04 : .053),y+end*(layer ? .071 : -.025),z+end*.052];
    });
    tube(path,layer
      ? [.001,.008,.014,.015,.014,.011,.015,.018,.016,.01,.001]
      : [.001,.006,.009,.012,.009,.011,.009,.012,.01,.007,.001],
      (u,v)=>gilt(.455+.26*v+.12*cos(tau*u)),7,15,crest);
  }
  tube([[.188,.24,.394],[.253,.296,.339],[.285,.334,.24],
    [.319,.347,.171],[.372,.356,.136],[.394,.391,.118]],
    [.002,.023,.028,.031,.018,.001],(u,v)=>gilt(.26+.47*v),8,12);
  tube([[.208,.079,.393],[.271,.043,.37],[.35,.04,.309],
    [.413,.077,.225],[.448,.137,.126]],
    [.004,.03,.039,.033,.003],(u,v)=>gilt(.28+.37*sin(v*PI)),9,12);
}

function muzzle(g,s,{tube,oval}) {
  // A pair of flared alae with a rolled, asymmetric nostril wall. The inner
  // points are recessed towards the alar pad, not painted on its front face.
  oval([.162,.036,.705],[.096,.093,.078], '#e19b2d',22,14,{...gold,detail:10},[-.28,.33,-.24]);
  const nostril=(a,r,depth) => {
    // The inner, septal corner tapers to a point. Roll the outer ala
    // down into the cheek; the outside is a continuous pad, not a pipe.
    const q=cos(a),k=sin(a),throat=.93+.06*k+.11*q;
    const w=.050*r*q*(1+.082*k), h=.033*r*k*throat+.22*w-.003*r*q*q;
    const join=ease((r-1.16)/.62);
    depth+=.006*r*k+.003*sin(2*a)*r-.022*join*(1-.44*k);
    return [s*(.174+.908*w-.225*h+.35*depth+join*(.011*q-.008)),
      .076+.843*h+.538*depth-.010*join,.764-.418*w-.49*h+.77*depth];
  };
  const layers=[
    [0,.032,'#16090b'],[.64,.033,'#220909'],[.86,.035,'#501d0d'],
    [.91,.046,'#77330d'],[.96,.054,'#a15c1a'],[1.05,.058,'#e3972a'],[1.16,.060,'#ffed96'],[1.27,.057,'#ffdc74'],
    [1.47,.044,'#ebb237'],[1.76,.026,'#d88c23'],[1.98,-.016,'#ac6014'],[2.10,-.036,'#884216'],
  ];
  g.grid(36,layers.length-1,(u,v)=>{
    const [r,z]=layers[Math.round(v*(layers.length-1))];
    return nostril(u*tau,r,z+sin(u*tau)*.007*min(1,r));
  },(u,v)=>layers[Math.round(v*(layers.length-1))][2],
  {wrap:true,metal:(u,v)=>.57*ease((v-.19)*3),rough:.39,glow:0,detail:9});
  tube([[.033,.052,.799],[.092,.111,.764],[.16,.142,.68],[.197,.11,.62],
    [.173,.082,.531]],[.003,.022,.024,.018,.002],(u,v)=>gilt(.46+.3*sin(PI*v)),8,10);
  tube([[.202,.117,.701],[.254,.072,.683],[.245,.016,.632],
    [.216,.003,.531],[.239,.028,.425],[.268,.04,.375]],
    [.003,.019,.027,.024,.018,.004],(u,v)=>gilt(.36+.24*sin(PI*v)),8,12);
  // Whisker insertion and the tiny gold folds carried along the upper lip.
  oval([.213,-.047,.657],[.048,.05,.065],'#dc8b25',10,6);
  for(let k=0;k<3;k++) {
    const z=.609-k*.053;
    tube([[.183,.054,z-.02],[.221,.021,z],[.222,-.023,z+.012],[.201,-.066,z+.002]],
      [.002,.011,.013,.002],k===0?'#f8bd48':'#efab37',6,6);
  }
}

function mouth(g) {
  // The lining is bound to the jaw surfaces. Roll the red edges back into
  // their beds just behind the gum line, including the ridges in the palate.
  for (const rows of [skull,mandible]) {
    const roof=rows===skull;
    g.grid(roof?16:14,roof?12:9,(u,v)=>{
      const z=mix(.298,roof ? .801 : .737,v), a=(2*u-1)*(1.08-.14*v);
      const ripple=roof ? .004*cos(11*PI*v) : 0;
      const depth=-.006+(.024+ripple)*sin(PI*u)**.62*sin(PI*v)**.35;
      return skin(rows,z,roof?PI+a:a,depth);
    },(u,v)=>vermilion(.12+.41*v+.14*abs(2*u-1)),{...soft,jaw:!roof});
  }
  // Soft palate, tongue and the crease between its lobes end well behind the
  // lips. Negative space at the front separates the canines in profile.
  g.ellipsoid([0,-.166,.298],[.264,.084,.197],'#441018',
    {...soft,segments:20,rings:9,rotate:[.133,0,0]});
  g.ellipsoid([0,-.233,.502],[.155,.043,.186],(u,v)=>vermilion(.59+.31*sin(PI*v)),
    {...soft,jaw:true,segments:18,rings:9,rotate:[.19,0,0]});
  g.tube([[0,-.19,.49],[0,-.201,.546],[0,-.219,.601],[0,-.244,.671]],
    [.002,.004,.004,.001],'#86192b',{...soft,jaw:true,segments:5,rings:6});
}

function lips(g) {
  const top=[[.324,-.107,.192],[.295,-.099,.267],[.252,-.091,.342],
    [.208,-.094,.45],[.191,-.103,.556],[.21,-.091,.649],[.194,-.09,.724],
    [.133,-.082,.784],[.053,-.076,.805],[0,-.083,.807]];
  const bottom=[[.309,-.153,.182],[.296,-.163,.266],[.247,-.19,.349],
    [.194,-.222,.465],[.172,-.246,.559],[.164,-.26,.641],[.126,-.275,.704],
    [.065,-.277,.733],[0,-.276,.742]];
  // Each lip runs continuously from corner to corner. One transported frame
  // across the midline avoids a shadow seam and leaves no open tube ends.
  for(const path of [top,bottom]) {
    const direction=path===top?-1:1, n=path.length-1;
    const arc=path.concat(path.slice(0,-1).reverse().map(([x,y,z])=>[-x,y,z]));
    const gums=arc.map(([x,y,z])=>[x*.86,y+direction*.012,z-.017]);
    g.tube(gums,arc.map((_,i)=>i && i<2*n ? .033 : .011),
      (u,v)=>vermilion(.195+.234*sin(PI*v)),{...soft,jaw:path===bottom,segments:7,rings:30});
    g.tube(arc,arc.map((_,i)=>.011+.02*ease(min(i,2*n-i)/2)+.004*sin(PI*i/n)**2),
      (u,v)=>gilt(.33+.238*sin(PI*v)+.077*cos(tau*u)),{...gold,jaw:path===bottom,segments:10,rings:34});
  }
}

function jaws({tube}) {
  tube([[.32,-.126,.244],[.304,-.138,.276],[.258,-.164,.342],[.229,-.189,.38]],
    [.013,.022,.023,.006],'#63111b',7,8,soft);
  tube([[.24,-.232,.402],[.211,-.263,.474],[.189,-.294,.56],
    [.143,-.314,.67],[.045,-.318,.741]],
    [.003,.019,.018,.012,.002],(u,v)=>gilt(.36+.33*sin(PI*v)),7,10,{...gold,jaw:true});

  // Each upper and lower canine arcs in a different plane so the tips pass
  // one another instead of meeting. Shorter teeth recede towards the hinge.
  const enamel=(u,v)=>bone(.16+.84*ease(v*1.55));
  tube([[.154,-.075,.676],[.173,-.12,.679],[.187,-.173,.666],
    [.196,-.211,.634],[.197,-.233,.613]],
    [.026,.038,.029,.014,.001],enamel,10,10,ivory);
  tube([[.134,-.282,.556],[.158,-.236,.565],[.182,-.193,.558],
    [.2,-.16,.535],[.201,-.145,.518]],
    [.027,.031,.022,.011,.001],enamel,10,10,{...ivory,jaw:true});
  const tooth=(x,y,z,r,h,bend) => {
    const root=y-.027*Math.sign(h);
    tube([[x*.96,root,z],[x,y+h*.25,z+.002],[x+.003,y+h*.71,z+bend*.35],[x,y+h,z+bend]],
      [r*.87,r,r*.59,.001],enamel,6,5,{...ivory,jaw:h>0});
  };
  tooth(.212,-.093,.391,.017,-.078,-.018);
  tooth(.186,-.096,.464,.019,-.086,-.022);
  tooth(.171,-.111,.545,.018,-.068,-.017);
  tooth(.105,-.088,.761,.017,-.082,-.01);
  tooth(.048,-.086,.783,.016,-.071,-.012);
  tooth(.182,-.221,.431,.016,.055,-.013);
  tooth(.128,-.263,.641,.017,.075,.006);
  tooth(.079,-.27,.704,.018,.074,.009);
  tooth(.026,-.27,.719,.016,.068,.009);
}

// Cupped ear: a folded leaf, with the hollow facing forwards and out. The
// rolled perimeter catches the light on the outer and the reverse surfaces.
function ear(g,s,{tube}) {
  function point(a,t) {
    const c=cos(a), q=sin(a), k=sin(PI*t)**.64*(1.25-.56*t);
    const across=.11*k*c, depth=k*(.033*q+.046*c*c);
    return [.328+.252*t+.044*sin(PI*t)+.83*depth,
      .145+.135*t+.025*sin(tau*t)+across,
      -.066-.385*t+.55*depth-.032*k*c];
  }
  g.grid(20,12,(u,v) => {
    const [x,y,z]=point(tau*u,v);
    return [s*x,y,z];
  },(u,v)=>gilt(.25+.33*cos(tau*u)**4+.156*v-.105*sin(tau*u)),{...gold,wrap:true});
  for(const a of [0,PI]) {
    const edge=Array.from({length:8},(_,i)=>point(a,i/7));
    tube(edge,[.009,.021,.019,.017,.015,.011,.007,.001],
      (u,v)=>gilt(.41+.38*v),7,13,crest);
  }
  tube([[.36,.145,-.1],[.428,.172,-.159],[.473,.181,-.239],
    [.487,.232,-.285],[.546,.229,-.365]],
    [.004,.017,.013,.008,.001],'#df9431',6,9);
}

function antlers(g,s,{tube,oval}) {
  // Uneven deer-like bifurcations. The bases flare below the bone, while
  // the smaller forward brow tine leaves sky between itself and the stem.
  // Start each fork with the same patina as the parent at its insertion.
  const horn=start=>(u,v) => {
    const t=mix(start,1,v);
    return gilt(.265+.56*sqrt(t)+.05*cos(4*tau*u+3*t)+.04*(1-t)**2*sin(9*tau*t));
  };
  oval([.241,.312,-.046],[.108,.1,.12],'#ad611d',14,8,gold,[-.4,.13,-.41]);
  tube([[.221,.269,-.006],[.252,.35,-.061],[.307,.447,-.173],
    [.367,.519,-.265],[.41,.561,-.386],[.427,.624,-.512],
    [.437,.727,-.604],[.48,.864,-.699]],
    [.08,.092,.076,.071,.063,.047,.026,.001],horn(0),14,24,crest);
  tube([[.301,.427,-.149],[.305,.505,-.169],[.289,.59,-.145],
    [.27,.681,-.136],[.284,.789,-.164]],
    [.056,.053,.042,.022,.001],horn(.27),10,13,crest);
  tube([[.362,.515,-.265],[.46,.566,-.299],[.551,.635,-.319],
    [.591,.736,-.38],[.595,.79,-.44]],
    [.048,.055,.039,.018,.001],horn(.42),10,13,crest);
  tube([[.424,.602,-.485],[.455,.635,-.562],
    [.508,.673,-.652],[.567,.749,-.712]],
    [.035,.036,.021,.001],horn(.68),9,9,crest);
  // Ringed burr. Each ring lies normal to the horn shaft and recedes into
  // the flared stem. The varying height breaks up a machined, uniform rim.
  g.grid(16,9,(u,v) => {
    const a=tau*u, t=.109*v;
    const r=.106-.021*v+.006*cos(5*PI*v)+.004*sin(a*7)-.035*abs(2*v-1)**14;
    return [s*(.238+.366*t+r*.92*cos(a)),
      .325+.692*t+r*(-.275*cos(a)+.68*sin(a)),
      -.043-.628*t+r*(.242*cos(a)+.733*sin(a))];
  },(u,v)=>gilt(.401+.205*cos(5*PI*v)+.08*cos(7*tau*u)),{...gold,wrap:true});
  tube([[.304,.374,-.05],[.369,.438,-.129],[.413,.517,-.236],
    [.466,.568,-.39],[.465,.63,-.514],[.462,.726,-.604]],
    [.006,.011,.011,.009,.006,.001],'#ffd977',6,14,crest);
}

function cheek(g,s,{tube}) {
  // Three successively shorter swept gill plates. Their concave edges and
  // embossed ribs wrap around the cheek and overlap the roots of the mane.
  for(let j=0;j<3;j++) {
    const blade=(a,v) => {
      const w=sin(PI*v)**.68*(1.26-.67*v);
      const q=cos(a), r=w*(.059*sin(a)+.012*cos(4*a));
      return [
        .295-j*.018+(.215-.016*j)*v+.027*sin(PI*v)+r*.88,
        .029-j*.077+(.125-.079*j)*v-.03*sin(tau*v)+.082*w*q,
        .307-.024*j-(.44-.047*j)*v+.48*r-.036*q*w,
      ];
    };
    g.grid(14,10,(u,v) => {
      const [x,y,z]=blade(tau*u,v);
      return [s*x,y,z];
    },(u,v)=>gilt(.18+.41*v+.142*cos(4*tau*u)+.105*sin(tau*u)),{...gold,wrap:true});
    const spine=Array.from({length:7},(_,i)=>blade(PI/2,i/6));
    tube(spine,[.002,.01,.016,.014,.009,.007,.001],
      (u,v)=>gilt(.41+.42*v),7,10,crest);
  }
  tube([[.232,-.065,.449],[.289,-.048,.354],[.342,-.036,.293],
    [.403,.002,.215],[.45,.077,.117],[.465,.108,.026]],
    [.002,.017,.035,.037,.028,.002],(u,v)=>gilt(.35+.29*v),10,13);
  tube([[.247,-.081,.417],[.302,-.079,.329],[.355,-.062,.264],
    [.398,-.022,.217]], [.002,.009,.012,.002],'#8c4012',6,8);
  for(let i=0;i<2;i++) {
    tube([[.238,.016-.027*i,.42],[.29,.001-.028*i,.373],
      [.342,-.009-.027*i,.322],[.407,.021-.033*i,.241],
      [.453,.092-.037*i,.17],[.462,.144-.026*i,.132]],
      [.002,.009,.015,.012,.009,.001],(u,v)=>gilt(.28+.24*i+.16*sin(PI*v)),7,12);
  }
  for(let j=0;j<3;j++) {
    for(let i=0;i<3;i++) {
      const z=.134-.105*j-.028*i;
      scute(g,z,s*(.816+.284*i-.042*j),.158,.194,.024,.385+.045*i);
    }
  }
}

export function sculptHead(g) {
  profile(g,skull,40);
  profile(g,mandible,28);
  crown(g);
  mouth(g);
  lips(g);
  for(const s of [-1,1]) {
    const tools=sideTools(g,s);
    brow(g,s,tools);
    muzzle(g,s,tools);
    jaws(tools);
    cheek(g,s,tools);
    ear(g,s,tools);
    antlers(g,s,tools);
  }
}
