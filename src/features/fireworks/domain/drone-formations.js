// Original flight drawings in the local coordinate system of the viewing
// gallery. Paths allocate aircraft by arc length, with separate depth layers.
const tau = Math.PI*2;
const gold = [1,.58,.12], amber = [1,.265,.046], pearl = [1,.86,.56];
const red = [1,.047,.048], pink = [1,.12,.34], violet = [.42,.17,1];
const jade = [.045,1,.60], aqua = [.10,.76,1], blue = [.08,.29,1], ice = [.63,.97,1];
const size = 512;

function curve([x,y],[a,b],[c,d],[p,q]) {
  const knots = [];
  for (let i=0; i<=20; i++) {
    const t = i/20, s = 1-t;
    knots.push([x*s**3+3*a*s*s*t+3*c*s*t*t+p*t**3,y*s**3+3*b*s*s*t+3*d*s*t*t+q*t**3]);
  }
  return knots;
}

function formation(draw) {
  const paths = [];
  let total = 0;
  function line(points,from,to=from,z=0,weight=1,wing=false) {
    const lengths = [0];
    for (let i=1; i<points.length; i++) {
      const [x,y] = points[i-1], [a,b] = points[i];
      lengths.push(lengths[i-1]+Math.hypot(x-a,y-b));
    }
    const length = lengths[lengths.length-1];
    total += weight*length;
    paths.push({points,lengths,length,from,to,z,wing,total});
  }
  function pair(points,...args) {
    line(points,...args);
    line(points.map(([x,y])=>[-x,y]),...args);
  }
  function loop(x,y,rx,ry,...args) {
    const nodes = [];
    for (let i=0; i<=48; i++) nodes.push([x+rx*Math.sin(i*tau/48),y+ry*Math.cos(i*tau/48)]);
    line(nodes,...args);
  }
  draw({line,pair,loop});
  const points = [];
  for (const path of paths) {
    const {length,lengths,from,to} = path;
    const n = Math.round(size*path.total/total)-points.length;
    let edge = 1;
    for (let i=0; i<n; i++) {
      const t = (i+.5)/n, d = length*t;
      while (edge<lengths.length-1 && lengths[edge]<d) edge++;
      const [a,b] = path.points[edge-1], [c,e] = path.points[edge];
      const f = (d-lengths[edge-1])/(lengths[edge]-lengths[edge-1]);
      const x = a+(c-a)*f, y = b+(e-b)*f;
      let z = path.z+.037*x*x+.015*Math.cos(t*tau);
      // At a projected stroke crossing the two lights are on separate levels.
      for (const p of points) {
        if ((p.x-x)**2+(p.y-y)**2 < .023**2 && Math.abs(z-p.z)<.022) z = p.z+.024;
      }
      const flap = path.wing ? Math.max(0,Math.abs(x)-.075) : 0;
      points.push({x,y,z,flap,r:from[0]+(to[0]-from[0])*t,
        g:from[1]+(to[1]-from[1])*t,b:from[2]+(to[2]-from[2])*t});
    }
  }
  return points;
}

function water({line},y) {
  line(curve([-.94,y],[-.41,y+.13],[.21,y-.105],[.93,y+.04]),blue,ice,.065,.86);
  line(curve([-.75,y-.052],[-.35,y+.044],[.12,y-.168],[.77,y-.033]),aqua,jade,.013,.76);
}

function moonlit(h) {
  const {line,loop} = h;
  loop(-.44,.343,.123,.123,gold,pearl,.155,1.23);
  line([[-.98,-.18],[-.78,.04],[-.66,-.025],[-.46,.142],[-.355,.036],[-.116,.24],
    [-.037,.179],[.109,.358],[.395,.099],[.52,.214],[.667,.032],[.754,.097],[.972,-.128]],
    blue,aqua,.108);
  line([[-.037,.179],[.043,.188],[.121,.259],[.16,.226],[.208,.253]],ice,jade,.09);
  line(curve([-.97,-.255],[-.577,.179],[-.386,-.131],[-.121,-.18]),jade,aqua,-.097);
  line([[-.912,-.245],[-.442,-.088],[-.298,-.129],[-.14,.025],[-.036,-.046],[.141,.090],
    [.346,-.107],[.539,.046],[.694,-.056],[.915,-.189]],aqua,jade,-.035,1.08);
  line(curve([-.38,-.135],[-.13,-.335],[.395,.038],[.912,-.213]),blue,ice,-.117);
  line([[.397,.325],[.473,.296],[.526,.361]],pearl,ice,.04);
  line([[.58,.388],[.661,.357],[.722,.43]],pearl,ice,.04);
  for(let i=0;i<4;i++) {
    const dx = .126-i*.019, y = -.226-.04*i;
    line([[-.44-dx,y],[-.44+dx,y]],gold,amber,-.06,.95);
  }
  water(h,-.388);
}

function house({line,pair,loop}) {
  // Forked swallowtail finials, swept ridgelines and red tiled roof.
  pair(curve([0,.302],[.244,.30],[.353,.326],[.485,.507]),gold,pearl,.08,1.3);
  pair(curve([.327,.353],[.40,.403],[.433,.425],[.54,.438]),gold,amber,.06,1.15);
  pair(curve([.383,.372],[.481,.193],[.545,.116],[.691,.158]),red,gold,.045,1.11);
  pair(curve([0,.066],[.355,.059],[.589,.088],[.691,.158]),pearl,gold,-.102,1.27);
  pair(curve([0,.013],[.298,.015],[.493,.023],[.635,.101]),amber,red,-.075);
  for (let i=0; i<4; i++) {
    const x = .068+i*.085;
    pair([[x,.28+i*.009],[1.3*x,.095+i*.008]],amber,red,-.018,.78);
  }
  loop(0,.393,.061,.061,amber,gold,.035,1.06);
  // Arcade and side chambers. The two red lanterns hang below the eaves.
  pair([[.543,.059],[.543,-.317]],gold,red,-.049);
  pair([[.145,.016],[.145,-.317]],red,amber,-.049);
  pair([[.087,-.317],[.087,-.145],[.061,-.091],[0,-.067]],amber,pearl,-.008);
  pair([[.237,-.223],[.237,-.084],[.292,-.045],[.394,-.045],[.448,-.084],[.448,-.223],[.237,-.223]],
    amber,gold,.08);
  pair([[.344,-.046],[.344,-.218]],pearl,gold,.09,.78);
  pair(curve([.54,-.043],[.713,-.09],[.823,-.111],[.969,.035]),red,gold,.136);
  pair([[.875,-.046],[.875,-.317]],amber,red,.122);
  for (const sign of [-1,1]) {
    loop(.704*sign,-.164,.053,.074,red,amber,.049,1.23);
    line([[.704*sign,-.241],[.704*sign,-.294]],gold,red,.02);
  }
  line([[-.95,-.317],[.95,-.317]],amber,gold,.002,1.13);
  pair([[.187,-.317],[.251,-.424]],gold,pearl,-.071);
  line([[-.912,-.379],[.912,-.379]],gold,amber,-.066);
  line([[-.27,-.428],[.27,-.428]],pearl,gold,-.094);
}

function phoenix({line,pair,loop}) {
  // A continuous moving wing per side. A signed depth fan separates the
  // layered primaries even when viewed from well outside the viewing gallery.
  const wings = [
    [[.062,.084],[.364,.314],[.689,.18],[.966,.451]],
    [[.098,.028],[.391,.209],[.715,.109],[.95,.255]],
    [[.095,-.018],[.376,.11],[.688,.059],[.864,.082]],
    [[.11,-.066],[.36,.011],[.54,-.004],[.705,-.061]],
    [[.126,-.093],[.285,-.084],[.39,-.085],[.54,-.184]],
  ];
  for (let i=0;i<wings.length;i++) {
    const [base,a,b,tip] = wings[i];
    const z = -.087+i*.042;
    pair(curve(base,a,b,tip),i===0?pearl:gold,i<2?amber:red,z,1.04,true);
    pair(curve(tip,[tip[0]-.043,tip[1]-.067],[b[0],b[1]-.04],[b[0]-.067,b[1]-.049]),
      i<3?pink:amber,i===0?gold:red,z-.018,.91,true);
  }
  // Crown, curved beak, eye, neck and breast.
  line(curve([-.147,.367],[-.093,.266],[.076,.35],[.14,.229]),pink,gold,-.003);
  line([[-.109,.26],[-.036,.248],[.055,.276],[.123,.246],[.18,.181],[.101,.19]],pearl,amber,-.041);
  loop(.078,.225,.014,.014,ice,ice,-.087);
  line(curve([.101,.19],[-.018,.159],[.202,-.009],[0,-.182]),gold,amber,-.06,1.11);
  line(curve([.006,.244],[-.12,.112],[-.103,-.034],[0,-.182]),pearl,red,-.071,1.12);
  pair(curve([.043,-.124],[.185,-.207],[.342,-.18],[.517,-.404]),gold,pink,.033);
  pair(curve([.002,-.137],[.016,-.41],[.309,-.47],[.317,-.29]),amber,gold,.113);
  pair(curve([.019,-.209],[.073,-.328],[.146,-.418],[.052,-.526]),aqua,blue,.089);
  pair(curve([.056,-.152],[.17,-.322],[.364,-.254],[.436,-.409]),jade,aqua,.004);
  for (const sign of [-1,1]) loop(.452*sign,-.423,.029,.045,aqua,ice,-.03);
}

function name(h) {
  const {line} = h;
  // Hand-drawn centre strokes keep the glyphs independent of installed fonts.
  line([[-.884,.23],[-.56,.23]],pearl,gold,-.06,1.14);
  line(curve([-.56,.23],[-.594,.048],[-.718,-.17],[-.909,-.243]),gold,pearl,-.06,1.18);
  line(curve([-.84,.111],[-.711,-.021],[-.627,-.102],[-.531,-.226]),pearl,gold,.032,1.2);
  line([[-.468,-.073],[-.468,.314],[-.111,.314],[-.111,-.067]],pearl,gold,.027,1.13);
  line(curve([-.286,.216],[-.286,-.043],[-.291,-.174],[-.538,-.305]),gold,pearl,-.027,1.2);
  line([[-.239,-.008],[-.239,-.228],[-.217,-.266],[-.08,-.266],[-.049,-.237],[-.027,-.155]],
    gold,pearl,-.033,1.15);
  line([[.13,.156],[.13,-.239],[.819,-.239]],pearl,gold,.021,1.17);
  line([[.469,.339],[.469,-.239]],pearl,gold,-.006,1.23);
  line([[.819,.164],[.819,-.302]],pearl,gold,.027,1.23);
  line([[.126,.325],[.227,.289],[.314,.389]],aqua,ice,.106,.87);
  line([[.604,.39],[.728,.351],[.811,.443]],ice,aqua,.127,.87);
  water(h,-.431);
}

function fleet() {
  return Array.from({length:size},(_,i)=>{
    const x = (i%32-15.5)/17;
    const y = -.42+.036*(Math.floor(i/32)-7.5)+.083*Math.cos(4.2*x);
    const z = (i%5-2)*.054;
    return {x,y,z,flap:0,r:.16,g:.67,b:1};
  });
}

// Recursive spatial matching limits distances. Swap two assignments whenever
// their straight tracks are cheaper uncrossed, independent of the frame rate.
function connect(source,target) {
  const ids = source.map((_,i)=>i);
  const sorted = new Array(source.length);
  function split(indices,goals) {
    if (indices.length===1) { sorted[indices[0]]=goals[0]; return; }
    let minX=Infinity, minY=Infinity, maxX=-Infinity, maxY=-Infinity;
    for (const p of goals) {
      minX=Math.min(minX,p.x); minY=Math.min(minY,p.y);
      maxX=Math.max(maxX,p.x); maxY=Math.max(maxY,p.y);
    }
    const key = maxX-minX > maxY-minY ? 'x' : 'y';
    indices.sort((i,j)=>source[i][key]-source[j][key]);
    goals.sort((a,b)=>a[key]-b[key]);
    const half = indices.length>>1;
    split(indices.slice(0,half),goals.slice(0,half));
    split(indices.slice(half),goals.slice(half));
  }
  split(ids,target);
  for(let round=0;round<4;round++) {
    let changed = false;
    for(let i=0;i<source.length;i++) {
      const a = source[i];
      for(let j=0;j<i;j++) {
        const b=source[j], p=sorted[i], q=sorted[j];
        if ((a.x-b.x)*(p.x-q.x)+(a.y-b.y)*(p.y-q.y)+(a.z-b.z)*(p.z-q.z)<0) {
          sorted[i]=q; sorted[j]=p; changed=true;
        }
      }
    }
    if(!changed) break;
  }
  return sorted;
}

export function formations() {
  const frames = [{at:0,leave:0,points:fleet()}];
  function add(at,leave,points) {
    const previous = frames[frames.length-1];
    frames.push({at,leave,points:connect(previous.points,points)});
  }
  add(5.18,8.65,formation(moonlit));
  add(13.63,18.31,formation(house));
  add(24.47,30.49,formation(phoenix));
  add(36.53,44.01,formation(name));
  add(49.35,49.6,fleet());
  return frames;
}
