import { clamp } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { starStream, STAR, GLITTER, ROCKET, FLASH, SMOKE } from '../rendering/fireworks-flame.js';
import { freshSeed, randomScore, rearScore } from './fireworks-score.js';
import { droneShow } from './drone-show.js';

const tau = 2*Math.PI;
const vector = (...xyz) => vec3(...xyz);
const vertical = vector(0,1,0);

// Linear radiances. Pairs describe the change in colour as a star burns.
const ruby = [1,.028,.068], rose = [1,.092,.37], gold = [1,.51,.096];
const copper = [1,.22,.034], pearl = [1,.84,.58], ice = [.52,.86,1];
const mint = [.067,1,.55], blue = [.048,.34,1], violet = [.44,.12,1];
const palettes = [
  [ruby,gold,pearl], [blue,mint,ice], [violet,rose,pearl],
  [gold,pearl,copper], [mint,blue,gold], [rose,ruby,gold],
  [ice,violet,mint], [copper,rose,blue],
];

// Seconds from first ignition, rack and height offsets, spread, fuse, shell, colour.
// Leave quiet air around silhouettes and overlap the salvos in the finale.
const score = [
  [0,     0,   .06, 1.04, 1.64, 'peony',0],
  [1.47, -.66,-.02,  .81, 1.59, 'peony',1],
  [1.94,  .66, .08,  .86, 1.73, 'peony',2],
  [3.68,  0,   .09, 1.09, 1.66, 'rings',4],
  [5.10, -.87,-.08,  .60, 1.44, 'peony',3],
  [5.47,  .87,-.08,  .60, 1.41, 'peony',3],
  [7.08,  0,   .08, 1.10, 1.74, 'heart',5],
  [9.53, -.18, .06, 1.12, 1.69, 'star', 3],
  [11.74, .13, .08, 1.09, 1.69, 'spiral',6],
  [13.55,-.86,-.07,  .64, 1.42, 'peony',2],
  [13.78, 0,   .01,  .79, 1.53, 'peony',1],
  [14.05, .86,-.07,  .64, 1.42, 'peony',5],
  [16.12, 0,   .10, 1.03, 1.77, 'split',7],
  [18.73, 0,   .14, 1.12, 1.84, 'willow',3],
  [21.06,-.71, .04,  .75, 1.65, 'rings',1],
  [21.50, .71, .04,  .75, 1.65, 'rings',2],
  [23.32, 0,   .06, 1.10, 1.75, 'heart',0],
  [25.45,-.53, .02,  .86, 1.56, 'spiral',4],
  [25.81, .53, .09,  .86, 1.61, 'spiral',2],
  [27.59, 0,   .09, 1.07, 1.67, 'star',3],
  [29.01,-.86,-.09,  .67, 1.37, 'peony',5],
  [29.26, .86,-.09,  .67, 1.37, 'peony',1],
  [29.53, 0,   .04,  .84, 1.56, 'peony',4],
  [30.29,-.64, .10,  .84, 1.70, 'split',2],
  [30.55, .64, .10,  .84, 1.70, 'split',7],
  [31.82, 0,   .13, 1.06, 1.81, 'peony',0],
  [32.17,-.86,-.05,  .67, 1.39, 'peony',1],
  [32.61, .86,-.05,  .67, 1.39, 'peony',2],
  [33.42, 0,   .14, 1.14, 1.85, 'willow',3],
  [34.16,-.70, .01,  .65, 1.58, 'peony',0],
  [34.39, .70, .01,  .65, 1.58, 'peony',0],
];

function sequence(seed) {
  // Keep the show independent of gameplay and procedural world seeds.
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed/4294967296;
  };
}

// Integrate dv/dt = -k(v-wind) - g. Solving for v0 makes the opening
// exactly coincide with the shell even when several fuses overlap a frame.
function range(k,t) { return -Math.expm1(-k*t)/k; }
function trajectory(origin,velocity,wind,k,t) {
  const a = range(k,t);
  const p = origin.clone().addScaledVector(velocity,a).addScaledVector(wind,t-a);
  p.y -= 9.81*(t-a)/k;
  return p;
}
function launchVelocity(origin,target,wind,k,t) {
  const a = range(k,t);
  const v = target.clone().sub(origin).addScaledVector(wind,a-t);
  v.y += 9.81*(t-a)/k;
  return v.divideScalar(a);
}

// Place an actual rack of launch sites on the terrain once. Rotating the
// camera afterwards leaves the launch tubes, bursts and their smoke in place.
function sites(camera,ground,random,programme,rear) {
  const eye = camera.getWorldPosition(vector());
  const axis = camera.getWorldDirection(vector());
  const pitch = clamp(Math.asin(axis.y),.25,.88);
  axis.y = 0;
  if (axis.lengthSq()<.0001) axis.set(0,0,-1);
  axis.normalize();
  const right = vector().crossVectors(axis,vertical);
  const rise = vertical.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(axis,-Math.sin(pitch));
  const halfHeight = Math.tan(camera.getEffectiveFOV()*Math.PI/360);
  const halfWidth = halfHeight*camera.aspect;
  const spread = clamp(.48*Math.min(halfHeight,halfWidth),.13,.316);
  const width = clamp(.59*halfWidth,.19,.75);
  return programme.map(([time,side,height,size,fuse,kind,colour]) => {
    const distance = rear ? 211+random()*14 : 132+random()*23;
    const depth = distance/Math.cos(pitch);
    let radius = spread*depth*size;
    const target = eye.clone().addScaledVector(axis,distance);
    target.y += distance*Math.tan(pitch);
    const pad = eye.clone().addScaledVector(axis,rear?190:138);
    if (rear) {
      // Wide views have two side galleries. On a phone lift the fireworks
      // above the main drawing and keep the ascent paths at its outer edges.
      const high = halfWidth<.849;
      const sideX = high ? halfWidth*.635 : Math.min(.77,halfWidth*.795);
      const level = high ? .435*halfHeight+.46*(height-.1) : height;
      const reach = high ? Math.min(.146,halfWidth*.186) : Math.min(.164,(sideX-.53)*.75);
      radius = reach*depth*size;
      target.addScaledVector(right,side*sideX*depth).addScaledVector(rise,level*depth);
      pad.addScaledVector(right,side*depth*(high?halfWidth*.81:sideX*.91));
    } else {
      target.addScaledVector(right,side*width*depth);
      target.y += depth*(.085+height);
      pad.addScaledVector(right,side*width*depth*.66);
    }
    pad.y = ground(pad.x,pad.z)+1.25;
    target.y = Math.max(target.y, pad.y+radius+24, ground(target.x,target.z)+radius+18);
    // Align shaped breaks with the initial gallery. Individual stars still
    // have depth, fly on independent arcs and can be viewed from the side.
    const forward = target.clone().sub(eye).normalize();
    const across = vector().crossVectors(forward,vertical).normalize();
    const up = vector().crossVectors(across,forward);
    return {time,side,size,fuse,kind,colour,radius,target,pad,forward,across,up};
  });
}

function emitters(stream,random,small) {
  const density = small ? .68 : 1;
  const zero = vector();
  const jitter = () => random()*2-1;
  const count = n => Math.ceil(n*density);
  function emit(p,v,born,life,wind,drag,from,to,radius,trail,kind=STAR) {
    stream.add(p,v,born,life,wind,drag,from,to,radius,trail,kind,random());
  }
  function glow(p,time,wind,r,tint) {
    emit(p,zero,time,.46,wind,1.2,pearl,tint,.56*r,0,FLASH);
    const fumes = tint.map((c,i) => c*.033+pearl[i]*.009);
    const cool = [.013,.012,.016];
    for (let i=0; i<5; i++) {
      const v = vector(jitter(),jitter()*.73+.25,jitter()).multiplyScalar(r*.48);
      emit(p,v,time+random()*.08,1.93+random(),wind,1.68,fumes,cool,r*(.32+random()*.37),0,SMOKE);
    }
  }
  function launch(shell,wind) {
    const {pad,target,time,fuse} = shell;
    const k = .65;
    const lift = launchVelocity(pad,target,wind,k,fuse);
    emit(pad,lift,time,fuse,wind,k,pearl,gold,.49,.45,ROCKET);
    const sparks = count(54);
    for (let i=0; i<sparks; i++) {
      const t = fuse*(i+random())/sparks;
      const p = trajectory(pad,lift,wind,k,t);
      const v = vector(2.3*jitter(),2.9+4.3*jitter(),2.3*jitter());
      emit(p,v,time+t,.27+.55*random(),wind,1.53,gold,copper,.12+.12*random(),.17,GLITTER);
    }
  }
  function burst(shell,wind) {
    const {target:center,radius:r,across,up,forward,kind} = shell;
    const time = shell.time+shell.fuse;
    const [first,last,accent] = palettes[shell.colour];
    glow(center,time,wind,r,first);
    const area = clamp(.51+.49*shell.size,.81,1.03);
    // A jittered Fibonacci lattice avoids the clumps of uniformly sampled
    // latitude and gives the spherical peonies a clean outer edge.
    function sphere(n,radius,from,to,life,tail) {
      const offset = random()*tau;
      for (let i=0; i<n; i++) {
        const z = 1-2*(i+.5)/n;
        const a = i*2.39996323+offset+jitter()*.042;
        const h = Math.sqrt(1-z*z);
        const k = 1.18+.14*jitter();
        const speed = radius*(1+.085*jitter())/range(k,1.36);
        const v = vector(h*Math.cos(a),z,h*Math.sin(a)).multiplyScalar(speed);
        emit(center,v,time+.041*random(),life*(1+.16*jitter()),wind,k,from,to,
          .205+.139*random(),tail*(1+.36*jitter()),i%6===0?GLITTER:STAR);
      }
    }
    function shaped(x,y,z,from,to,delay=0) {
      const k = 1.25;
      const v = across.clone().multiplyScalar(x).addScaledVector(up,y).addScaledVector(forward,z);
      v.multiplyScalar(r*(1+.014*jitter())/range(k,1.29));
      emit(center,v,time+delay,1.86+.54*random(),wind,k,from,to,.266+.104*random(),.26+.12*random());
    }
    if (kind==='peony') {
      sphere(count(197*area),r,first,last,1.87,.44);
      sphere(count(51*area),r*.49,accent,first,1.48,.25);
    } else if (kind==='rings') {
      sphere(count(83*area),.34*r,accent,last,1.68,.27);
      const n = count(98*area);
      for (let i=0; i<n; i++) {
        const a = i*tau/n;
        for (const sign of [-1,1]) {
          const x = Math.cos(a), y = .49*Math.sin(a);
          shaped(.91*x-.414*sign*y,.414*sign*x+.91*y,.86*sign*Math.sin(a),
            sign<0?first:last,sign<0?accent:ice);
        }
      }
    } else if (kind==='heart') {
      const n = count(153);
      for (let i=0; i<n; i++) {
        const a = i*tau/n;
        if (i%2 && Math.abs(Math.sin(a))<.23) continue;
        const x = Math.sin(a)**3;
        const y = (13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)+2)/16;
        shaped(x,y,.09*Math.sin(2*a),first,last);
        if (!(i%2)) shaped(x*.73,y*.73,-.13,accent,rose,.09);
      }
    } else if (kind==='star') {
      const edge = count(15);
      function tip(i) {
        const a = i*tau/10, d = i%2 ? .45 : 1;
        return [Math.sin(a)*d,Math.cos(a)*d];
      }
      for (let i=0; i<10; i++) {
        const [x0,y0] = tip(i), [x1,y1] = tip(i+1);
        for (let j=0; j<edge; j++) {
          const t = j/edge;
          shaped(x0+(x1-x0)*t,y0+(y1-y0)*t,.14*Math.sin((i+t)*Math.PI),
            first,last);
        }
      }
      sphere(count(39),r*.23,blue,violet,1.55,.24);
    } else if (kind==='spiral') {
      const n = count(70*area);
      const shades = [first,last,accent];
      for (let i=0; i<n; i++) {
        const u = i/n, radius = .12+.9*u;
        for (let j=0;j<3;j++) {
          const a = tau*(j/3+1.03*u*(shell.side<0?-1:1));
          shaped(radius*Math.cos(a),radius*Math.sin(a),.4*(u-.5),
            shades[j],shades[(j+1)%3],.42*u);
        }
      }
    }
    // Long-lived gold branches and the second break of a split shell.
    if (kind==='willow' || kind==='split') {
      const willow = kind==='willow';
      const n = willow ? count(173) : 12;
      if (willow) sphere(count(68),r*.42,blue,ice,1.79,.43);
      else sphere(count(87),r*.59,accent,first,1.82,.39);
      for (let i=0; i<n; i++) {
        const a = i*2.39996323;
        const z = 1-2*(i+.5)/n;
        const h = Math.sqrt(1-z*z);
        const k = willow ? .72+.1*jitter() : 1.12;
        const speed = r*(1+.13*jitter())/range(k,1.48);
        const v = across.clone().multiplyScalar(h*Math.cos(a))
          .addScaledVector(up,h*Math.sin(a)).addScaledVector(forward,z);
        if (willow) v.y = v.y*.77+.26;
        v.multiplyScalar(speed);
        const delay = .91+.29*random();
        emit(center,v,time,willow?4.05+.97*random():delay,wind,k,first,last,
          willow ? .238 : .41,willow ? 1.26+.43*random() : .56,willow ? GLITTER : STAR);
        if (willow) {
          for (let j=0; j<3; j++) {
            const t = .36+j*.95+.77*random();
            const p = trajectory(center,v,wind,k,t);
            const drift = vector(jitter(),-1.57+1.46*jitter(),jitter());
            emit(p,drift,time+t,.58+.95*random(),wind,1.09,pearl,copper,.15,.28,GLITTER);
          }
        } else {
          const p = trajectory(center,v,wind,k,delay);
          emit(p,zero,time+delay,.27,wind,1,pearl,first,r*.14,0,FLASH);
          const m = count(19);
          for (let j=0; j<m; j++) {
            const s = vector(jitter(),jitter(),jitter()).normalize().multiplyScalar(r*.31);
            s.addScaledVector(v,.066);
            emit(p,s,time+delay,1.09+.54*random(),wind,1.33,i%2?first:last,pearl,.217,.29,GLITTER);
          }
        }
      }
    }
  }
  return {launch,burst};
}

export function createFireworks({scene,camera,onSound,ground=()=>0,air}) {
  let stream, show, drones, running = false, time = 0, cursor = 0, edition = 0;
  let mode='classic', duration=40.4;
  const cues = [], wind = vector();
  const last = {launch:-1,burst:-1,crackle:-1};
  function stop() {
    running = false;
    drones?.dispose();
    drones = null;
    stream?.dispose();
    stream = null;
    cues.length = cursor = 0;
    show = null;
  }
  function start(selection='classic') {
    if (running) stop();
    mode = selection==='random' || selection==='drone' ? selection : 'classic';
    const rear = mode==='drone';
    duration = rear ? 49.6 : 40.4;
    const random = sequence(mode==='random' ? freshSeed() : 0x5eed1927 + 131*edition++);
    const programme = rear ? rearScore() : mode==='random' ? randomScore(random) : score;
    const small = Math.min(globalThis.innerWidth,globalThis.innerHeight)<760;
    stream = starStream(small);
    if (rear) drones = droneShow(scene,camera);
    show = emitters(stream,random,small);
    for (const shell of sites(camera,ground,random,programme,rear)) {
      const t = shell.time+shell.fuse;
      cues.push({type:'launch',time:shell.time,shell},{type:'burst',time:t,shell});
      if (shell.kind==='willow' || shell.kind==='split')
        cues.push({type:'crackle',time:t+(shell.kind==='willow'?1.68:1.01),shell});
    }
    cues.sort((a,b)=>a.time-b.time);
    last.launch = last.burst = last.crackle = -1;
    time = 0;
    running = true;
    scene.add(stream.mesh);
    update(0);
  }
  function update(dt=0) {
    if (!running) return;
    time += Math.max(0,dt);
    if (time>=duration) { stop(); return; }
    drones?.move(time);
    stream.tick(time,air?.uHazeDensity?.value ?? .00041);
    if (cursor===cues.length || time<cues[cursor].time) return;
    const flow = air?.uVelocity?.value;
    wind.set(flow?.x??0,0,flow?.y??0).clampLength(0,9);
    stream.begin(time);
    while (cursor<cues.length && time>=cues[cursor].time) {
      const cue = cues[cursor++];
      const {type,shell} = cue;
      if (type!=='crackle') show[type](shell,wind);
      if (type==='burst') drones?.pulse(shell.side,cue.time);
      if (onSound && time-last[type]>.18 && time-cue.time<.25) {
        last[type] = time;
        const scale = type==='launch' ? .57 : type==='crackle' ? .7 : 1;
        onSound(type,Math.min(1,scale*shell.size),(type==='launch'?shell.pad:shell.target).clone());
      }
    }
    stream.commit();
  }
  return {
    start, stop, update,
    get active() { return running; },
    get elapsed() { return time; },
    get mode() { return mode; },
    get duration() { return duration; },
    get droneCount() { return drones?.count || 0; },
    dispose:stop,
  };
}
