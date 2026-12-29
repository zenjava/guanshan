import * as T from 'three';
import { instancePlane, cloudField } from './snow-weather-sky.js';

const saturate = n => Math.min(1, Math.max(0, n));

export function createPowder(context, uniforms, random) {
  const {scene,env,surface}=context;
  const limit = env.compact ? 520 : 1180;
  const capacity=limit+36+100;
  const geometry = instancePlane(capacity);
  const position = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  const style = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  position.setUsage(T.DynamicDrawUsage);
  style.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('particle', position);
  geometry.setAttribute('style', style);
  const material = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec4 particle, style;
      varying vec2 coord;
      varying vec4 tone;
      varying float altitude;
      void main() {
        vec4 p = viewMatrix * vec4(particle.xyz, 1.);
        float angle = style.z + style.y * 3.52;
        vec2 offset = position.xy;
        offset.x *= 1. + style.x * .48;
        offset.y *= .64 + .34 * abs(sin(angle));
        offset = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * offset;
        p.xy += offset * particle.w;
        altitude = offset.y;
        coord = position.xy;
        tone = style;
        tone.w *= smoothstep(.76, 1.95, -p.z);
        gl_Position = projectionMatrix * p;
        if (tone.w < .005) gl_Position = vec4(2., 2., 2., 1.);
      }
    `,
    fragmentShader: `
      varying vec2 coord;
      varying vec4 tone;
      varying float altitude;
      uniform vec2 weather;
      ${cloudField}
      void main() {
        float r2 = dot(coord, coord);
        if (r2 >= 1.) discard;
        float mask;
        float brightness;
        if (tone.x > .5) {
          vec2 p = coord * 2.2 + tone.z + vec2(-.7, .45) * tone.y;
          vec4 plume = irregular(p);
          float density = .68 * plume.r + .32 * irregular(p * 2.52 + plume.gb * .89).a;
          mask = (1. - smoothstep(.04, .97, r2)) * smoothstep(.18, .71, density);
          // A lit crest and cool, shaded underside remain readable over snow.
          brightness = .46 + 1.03 * smoothstep(-.32, .73, altitude + .35 * (plume.g - .5));
        } else {
          mask = 1. - smoothstep(.41, .98, r2);
          brightness = 1.32 + .76 * sin(tone.z * 21. + 12. * tone.y) + .26 * altitude;
        }
        float alpha = tone.w * mask;
        if (alpha < .008) discard;
        vec3 color = mix(vec3(.87, .978, 1.12), vec3(.73, .862, 1.025), weather.x);
        gl_FragColor = vec4(color * brightness, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = '板刃扬雪、落雪团与粉雾';
  mesh.renderOrder = 25;
  mesh.frustumCulled = false;
  scene.add(mesh);

  const pool = Array.from({ length: limit }, () => ({}));
  const debt = [0, 0];
  let used = 0;
  function emit(state, dt) {
    if (!state.grounded || state.fallen || state.pose === 'ready' || state.pose === 'lift' ||
        !state.boards?.length || state.speed < .48) return;
    const loose = saturate(1 - state.packed);
    const shear = saturate(state.slip * .123);
    const edge = saturate(Math.max(Math.abs(state.edge) * 1.51, Math.abs(state.lean) * 1.42));
    const impact = saturate(state.impact);
    const energy = saturate(.115 + .67 * edge + .74 * shear + .82 * impact);
    const single = state.board === 'snowboard';
    const speed = Math.min(state.speed, 32);
    const outside = Math.sign(Math.abs(state.lateralSlip || 0) > .75 ? state.lateralSlip : -state.edge - .34 * state.lean);
    const flux = (.54 + .87 * loose) * (speed * (17 + 84 * energy) + 846 * impact);
    for (let i = 0; i < state.boards.length; i++) {
      const b = state.boards[i];
      if (!b.grounded || b.pressure < .06) continue;
      debt[i] += dt * flux * Math.min(1.4, b.pressure) * (env.compact ? .53 : 1);
      const amount = Math.floor(debt[i]);
      debt[i] -= amount;
      const sin = Math.sin(b.yaw), cos = Math.cos(b.yaw);
      const grade = Math.tan(b.slope), bank = Math.tan(state.bank);
      for (let j = 0; j < amount && used < limit; j++) {
        const p = pool[used++];
        const cloud = random() < .135 + .16 * energy;
        const side = outside && random() < .56 + .38 * energy ? outside : random() < .5 ? -1 : 1;
        const along = .28 + random() * .43;
        const lateral = side * ((single ? .129 : .063) + .084 * random());
        const eject = side * (.68 + random() * (1.32 + energy * 5.95)) * (.84 + .45 * loose);
        const carry = speed * (.14 + random() * .37);
        const lift = (.63 + random() * (1.01 + 3.48 * energy)) * (.95 + .25 * loose);
        p.x = b.x + cos * lateral - sin * along;
        p.z = b.z + sin * lateral + cos * along;
        p.y = b.y + along * grade + bank * lateral + .026;
        p.vx = cos * eject + sin * carry;
        p.vz = sin * eject - cos * carry;
        p.vy = lift - grade * carry + bank * eject;
        p.life = cloud ? .26 + random() * .49 : Math.min(.72, lift * .204);
        p.t = random() * Math.min(dt, p.life * .33);
        p.radius = cloud ? .089 + .104 * random() + .106 * energy : .008 + .021 * random();
        p.cloud = cloud;
        p.phase = random() * 64;
        p.alpha = cloud ? .43 + .24 * energy : .8 + .2 * random();
      }
    }
  }
  // Use the existing plume batch for snow kicked up by visible neighbours.
  // This analytic wake consumes neither the player's particle pool nor RNG.
  function riders(draw){
    for(const a of context.sprayRiders){
      const turn=Math.abs(a.turn),strength=saturate(a.speed*.067)*(.19+turn);
      const b=a.boards[a.single||a.turn>0?0:1];
      const s=Math.sin(b.yaw),c=Math.cos(b.yaw),grade=Math.tan(b.slope);
      const outside=a.turn>0?-1:1;
      for(let j=0;j<10&&draw<capacity;j++){
        const phase=a.phase+1.73*j;
        const u=(env.time*(2.45+Math.sin(phase)*.44)+j*.1+a.phase)%1;
        const t=u*.38,cloud=j%3===0;
        const r=outside*(.095+strength*t*(2.1+Math.sin(phase)));
        const back=.47+t*a.speed*.72;
        const up=t*(1.85+strength*1.86-4.9*t);
        position.setXYZW(draw,b.x+c*r-s*back+env.wind.x*t*t*.24,
          b.y+grade*back+up,b.z+s*r+c*back+env.wind.z*t*t*.24,
          cloud?.14+.35*u+.11*strength:.012+.014*strength);
        style.setXYZW(draw++,+cloud,u,phase,(1-u)*strength*(cloud?.62:1.13));
      }
    }
    return draw;
  }
  function update(dt, state) {
    const riding=state.pose==='lift'||state.pose==='ready';
    if (riding) {
      used = 0;
      debt[0] = debt[1] = 0;
    }
    const wind = env.wind;
    for (let i = used - 1; i >= 0; i--) {
      const p = pool[i];
      p.t += dt;
      if (p.t >= p.life) {
        pool[i] = pool[--used];
        pool[used] = p;
        continue;
      }
      const drag = Math.min(1, dt * (p.cloud ? 3.56 : 1.18));
      p.vx += (wind.x * (p.cloud ? .38 : .13) - p.vx) * drag;
      p.vz += (wind.z * (p.cloud ? .38 : .13) - p.vz) * drag;
      p.vy -= dt * (p.cloud ? 2.83 : 9.81);
      p.x += dt * p.vx;
      p.y += dt * p.vy;
      p.z += dt * p.vz;
    }
    if (dt > 0) emit(state, dt);
    for (let i = 0; i < used; i++) {
      const p = pool[i], age = p.t / p.life;
      const alpha = p.alpha * (p.cloud ? (1 - age) ** 1.45 : saturate((1 - age) * 4));
      position.setXYZW(i, p.x, p.y, p.z, p.radius * (p.cloud ? 1 + age * 1.59 : 1));
      style.setXYZW(i, +p.cloud, age, p.phase, alpha);
    }
    let draw = used;
    if (!riding&&surface?.clumps) {
      for (const c of surface.clumps) {
        if (draw === limit+36) break;
        const t = c.t;
        position.setXYZW(draw, c.x + c.vx * t, c.y + c.vy * t - 4.905 * t * t,
          c.z + c.vz * t, c.radius);
        style.setXYZW(draw++, 0, t / c.life, c.x + c.z, .96);
      }
    }
    if(context.sprayRiders?.length)draw=riders(draw);
    geometry.instanceCount = draw;
    if (draw) {
      for (const attr of [position, style]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, draw * 4);
        attr.needsUpdate = true;
      }
    }
    return draw;
  }
  return { update, dispose() { scene.remove(mesh); geometry.dispose(); material.dispose(); } };
}
