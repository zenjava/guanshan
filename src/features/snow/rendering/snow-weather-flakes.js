import * as T from 'three';
import { cloudField, instancePlane } from './snow-weather-sky.js';

export function createFlurries({ scene, env }, uniforms, random) {
  const count = env.compact ? 6300 : 13500;
  const geometry = instancePlane(count);
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = random();
  geometry.setAttribute('birth', new T.InstancedBufferAttribute(seed, 4));
  const material = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec4 birth;
      uniform float clock, fallOffset;
      uniform vec2 advection, weather;
      uniform vec3 wind, rider, wake, travel;
      varying vec2 sheet;
      varying vec4 frost;
      varying vec4 crystal;
      void main() {
        float phase = birth.w * 31.42;
        float flutter = clock * (2. + birth.x * 4.2) + phase;
        float fall = .59 + birth.z * 1.01;
        float layer = fract(birth.w * 13.73);
        float box = layer < .21 ? 11. : layer < .63 ? 30. : 85.;
        float drag = .76 + birth.x * .38;
        vec3 world = birth.xyz * box;
        world.xz += advection * drag + vec2(sin(flutter), cos(.64 * flutter)) * .175;
        world.y -= clock * fall + fallOffset + .145 * sin(.8 * flutter);
        // The volume wraps in world space. Fade before crossing a wrap plane,
        // so orbiting the camera never carries flakes along with the lens.
        vec3 relative = mod(world - cameraPosition + .5 * box, box) - .5 * box;
        float range = length(relative);
        float fade = (1. - smoothstep(.39, .498, range / box)) * smoothstep(.68, 2.03, range);
        world = cameraPosition + relative;
        // All crystals in a gust drift and tumble together. Its front passes
        // through the camera rather than remaining fixed on the screen.
        vec2 column = world.xz - advection * .91;
        float wave = sin(dot(column, vec2(.302, .114)) + .35 * clock + world.y * .18);
        float curl = sin(dot(column, vec2(.144, -.197)) - .61 * clock + .44 * world.y);
        float gust = smoothstep(-1., 1., wave + .59 * curl);
        float intensity = weather.x * (.37 + .63 * weather.y);
        world.xz += vec2(curl, wave) * (.18 + .4 * weather.y) * intensity;
        world.y += .41 * curl * intensity;
        vec3 velocity = wind * drag * (1. + .28 * gust * weather.y) - travel;
        velocity.y += 1.54 * wave * intensity;
        velocity.y -= fall + .35 * weather.y;
        vec3 delta = world - rider;
        vec2 right = vec2(wake.y, wake.x);
        float across = dot(right, delta.xz);
        float along = dot(vec2(wake.x, -wake.y), delta.xz);
        float side = sign(across + .06 * sin(phase));
        float torso = 1. - smoothstep(.33, 1.34, abs(delta.y - .86));
        float blade = (1. - smoothstep(.06, .48, abs(delta.y))) * 1.4;
        float impulse = min(1., wake.z * .075) * (1. - smoothstep(.22, 1.28, abs(across))) *
                        smoothstep(-3.6, -.55, along) * (1. - smoothstep(.05, 1.42, along)) *
                        max(torso, blade);
        world.xz += right * side * impulse * (.41 + .21 * sin(flutter));
        world.y += impulse * (.24 + .18 * cos(flutter));
        velocity.xz += right * side * impulse * 5.6;
        velocity.y += 2.7 * impulse;
        vec4 eye = viewMatrix * vec4(world, 1.);
        vec3 move = mat3(viewMatrix) * velocity;
        vec2 projected = move.xy - eye.xy * move.z / min(-.3, eye.z);
        float roll = flutter + 4.7 * impulse + 2.14 * curl * intensity;
        vec2 axis = normalize(projected + vec2(cos(roll), sin(roll)) * 2.3 + vec2(.0001, 0.));
        vec2 lateral = vec2(axis.y, -axis.x);
        // Keep distant grains resolved at the output pixel size and bound the
        // projected shutter trail near the lens, even on a high-speed turn.
        float radius = max(.0045 + .011 * birth.w, .00091 * range);
        float swollen = max(.007 + .016 * birth.w * birth.w, range * (.00151 + .00136 * birth.y));
        float clusterSize=mix(.92,1.54,smoothstep(.79,.98,birth.w));
        radius = min(.0106 * range, mix(radius, swollen*clusterSize, weather.x));
        float exposure = .00127 + .00103 * weather.x + .00267 * weather.y;
        float sweep = min(min(.0135 * range, 4.8 * radius), length(projected) * exposure);
        sweep *= .72 + .44 * gust;
        float width = (.64 + .36 * abs(sin(roll))) / (1. + impulse * .27);
        eye.xy += lateral * position.x * radius * width +
                  axis * position.y * (radius + sweep + impulse * .011);
        gl_Position = projectionMatrix * eye;
        if (fade <= .004 || eye.z >= -.25) gl_Position = vec4(2., 2., 2., 1.);
        sheet = position.xy;
        float detail = smoothstep(.0036,.0071,radius/max(.1,range))*weather.x;
        crystal=vec4(cos(roll),sin(roll),detail,fract(birth.z*26.74));
        float highlight = pow(abs(cos(roll)), 8.);
        float cluster = mix(1., .45 + .94 * gust, intensity);
        float opacity = (.46 + .38 * birth.w + .22 * weather.x) * cluster;
        float shade = smoothstep(.12, .27, fract(birth.z * 19.5));
        float light = mix(.71 + birth.w * .43, .265 + 1.48 * shade, weather.x);
        frost = vec4(min(.98, fade * opacity), light + highlight * .73, impulse,
                     weather.x * min(1., sweep / max(.001, 2.8 * radius)));
      }
    `,
    fragmentShader: `
      varying vec2 sheet;
      varying vec4 frost;
      varying vec4 crystal;
      void main() {
        vec2 p = abs(vec2(sheet.x * (1. - .25 * sheet.y * frost.w), sheet.y));
        float hex = max(p.x, dot(p, vec2(.5, .8660254)));
        float flake = (1. - smoothstep(.32, .965, hex)) * (1. + .32 * sheet.y * frost.w);
        if (crystal.z>.01) {
          // Fold a tumbling crystal into a 60 degree sector. Forks are only
          // resolved near the lens. Far flakes retain the filtered footprint.
          vec2 q=abs(mat2(crystal.x,crystal.y,-crystal.y,crystal.x)*sheet);
          if(q.y>.57735*q.x)q=abs(vec2(.5*q.x+.8660254*q.y,.8660254*q.x-.5*q.y));
          float twig=min(abs(q.y-.69*(q.x-.26)),abs(q.y-.72*(q.x-.58)));
          float dist=min(q.y,max(twig,q.y-.18));
          float ridge=(1.-smoothstep(.022,.113+.044*crystal.w,dist))*(1.-smoothstep(.76,.97,q.x));
          flake=mix(flake,.23*flake+.96*ridge,crystal.z*(1.-.67*frost.w));
        }
        float split = 1. - .57 * frost.z * (1. - smoothstep(.05, .28, abs(p.y - .39)));
        float alpha = min(1., flake * frost.x * split);
        if (alpha < .012) discard;
        gl_FragColor = vec4(vec3(.884, .96, 1.035) * frost.y, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = '随风翻转的近雪与远雪';
  mesh.frustumCulled = false;
  mesh.renderOrder = 26;
  scene.add(mesh);
  function update(weather) {
    geometry.instanceCount = weather ? Math.round(count * (.003 + .612 * weather.x + .385 * weather.y)) : 0;
    return geometry.instanceCount;
  }
  return { update, dispose() { scene.remove(mesh); geometry.dispose(); material.dispose(); } };
}

// A second draw on the same terrain anchors carries broad, broken curtains.
// Their depth lets a near tree or rider stay sharp as a distant bend disappears.
function curtainMaterial(uniforms) {
  return new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform vec2 advection, weather;
      uniform vec3 wind;
      uniform float clock;
      attribute vec3 origin, tangentX;
      attribute vec4 dimensions;
      varying vec4 band;
      void main() {
        float cycle = fract(dimensions.z * 1.331 + advection.x / 76.);
        float gust = .5 + .5 * sin(.98 * clock - .0105 * origin.z + .9 * sin(clock * .45));
        float seed = fract(dimensions.z * 2.317);
        vec3 center = origin + tangentX * ((cycle - .5) * 76.);
        center.y += 1.5 + 5.3 * seed + 1.15 * gust;
        vec4 eye = viewMatrix * vec4(center, 1.);
        float fade = smoothstep(7., 22., -eye.z) * (1. - smoothstep(97., 164., -eye.z));
        fade *= sin(cycle * 3.14159265) * (.24 + .76 * gust) * step(.01, dimensions.w);
        vec3 velocity = mat3(viewMatrix) * vec3(wind.x, -.91, wind.z);
        vec2 axis = normalize(vec2(abs(velocity.x) + .65, clamp(velocity.y, -.97, .97)));
        float radius = 12. + 11. * seed;
        float height = 2.3 + 3.8 * seed + 1.8 * weather.y;
        eye.xy += axis * position.x * radius + vec2(-axis.y, axis.x) * position.y * height;
        band = vec4(position.xy, dimensions.z, fade);
        gl_Position = projectionMatrix * eye;
        if (fade < .01) gl_Position = vec4(2., 2., 2., 1.);
      }
    `,
    fragmentShader: `
      uniform vec2 weather, advection;
      varying vec4 band;
      ${cloudField}
      void main() {
        float weight = band.w * (1. - smoothstep(.07, 1., dot(band.xy, band.xy)));
        if (weight < .016) discard;
        vec2 p = band.xy * vec2(2.7, 3.6) + band.z - advection * vec2(.057, .027);
        vec4 curl = irregular(p);
        vec4 detail = irregular(p * vec2(2.28, 6.76) + curl.ba * .89);
        float field = smoothstep(.215, .756, .56 * curl.r + .28 * detail.g + .16 * detail.a);
        float alpha = field * weight * weather.x * (.24 + .387 * weather.y);
        vec3 ice = mix(vec3(.61,.734,.883), vec3(1.31,1.45,1.57), curl.g);
        gl_FragColor = vec4(ice, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

// Short, cross-slope plumes lie in the tangent plane of the snow, with wisps
// lifting clear of the ground. Positions are deterministic in course space.
export function createSpindrift({ scene, route, env }, uniforms) {
  const count = env.compact ? 16 : 28, geometry = instancePlane(count);
  const anchors = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  const basis = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  const shape = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  geometry.setAttribute('origin', anchors);
  geometry.setAttribute('tangentX', basis);
  geometry.setAttribute('dimensions', shape);
  const material = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    vertexShader: `
      uniform vec2 advection, weather;
      uniform vec3 wind;
      attribute vec3 origin, tangentX;
      attribute vec4 dimensions;
      varying vec4 vapour;
      void main() {
        float cycle = fract(dimensions.z + advection.x * .034);
        float pulse = sin(cycle * 3.14159265);
        float speed = .26 + .74 * min(1., length(wind.xz) * .13);
        float lift = .58 + .36 * weather.x + 1.26 * weather.y;
        vec3 p = origin + tangentX * ((cycle - .5) * 22. + position.x * dimensions.x);
        p.y += (position.y + .74) * dimensions.y * lift + .24 * pulse;
        float range = distance(cameraPosition, p);
        float fade = smoothstep(3., 17., range) * (1. - smoothstep(87., 168., range));
        float exposure = mix(dimensions.w, step(.01, dimensions.w), weather.y);
        vapour = vec4(position.xy, dimensions.z, pulse * speed * fade * exposure);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }
    `,
    fragmentShader: `
      uniform vec2 weather, advection;
      varying vec4 vapour;
      ${cloudField}
      void main() {
        float taper = (1. - smoothstep(.04, 1., dot(vapour.xy, vapour.xy))) * vapour.w;
        if (taper < .01) discard;
        vec2 p = vapour.xy * vec2(3.2, 2.1) + vapour.z - advection * vec2(.37, .16);
        float wisps = smoothstep(.31, .71, billow(p));
        vec3 tint = mix(vec3(1.31, 1.45, 1.6), vec3(1.14, 1.31, 1.49), weather.x);
        gl_FragColor = vec4(tint, taper * wisps * (.24 + .18 * weather.x + .32 * weather.y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.renderOrder = 22;
  mesh.name = '山脊贴地吹雪';
  mesh.frustumCulled = false;
  const curtains = new T.Mesh(geometry, curtainMaterial(uniforms));
  curtains.name = '横风雪幕';
  curtains.renderOrder = 23;
  curtains.frustumCulled = false;
  scene.add(mesh, curtains);
  const point = {}, liftPoint = {};
  const spacing = 260 / count;
  let start, previousPlan;
  function update(state) {
    curtains.visible = uniforms.weather.value.x > .035;
    const riding = state.pose === 'lift';
    const focus = riding ? route.sample(state.x, state.z, state.plan, liftPoint) : state;
    const first = Math.floor((focus.s - (riding ? 182 : 78)) / spacing);
    const id = focus.lane;
    if (start === first && previousPlan === id) return;
    start = first;
    previousPlan = id;
    for (let i = 0; i < count; i++) {
      const n = first + i, k = ((n % count) + count) % count;
      const s = n * spacing + 3 * Math.sin(13.7 * n);
      if (s < -18 || s > 4805) { shape.setXYZW(k, 0, 0, 0, 0); continue; }
      route.at(s, 0, state.plan, point);
      const width = point.width || 32;
      const d = width * .38 * Math.sin(n * 4.08 + .5);
      route.at(s, d, state.plan, point);
      anchors.setXYZ(k, point.x, point.y + .035, point.z);
      basis.setXYZ(k, Math.cos(point.yaw), Math.tan(point.bank), Math.sin(point.yaw));
      const exposure = .27 + .73 * Math.min(1, Math.max(0, (point.y - 125) / 880));
      shape.setXYZW(k, 6.2 + 2.4 * Math.sin(n * 2.5), .54 + .27 * Math.cos(6.93 * n),
        n * .381966, exposure);
    }
    anchors.needsUpdate = basis.needsUpdate = shape.needsUpdate = true;
  }
  return {
    update,
    dispose() {
      scene.remove(mesh, curtains);
      geometry.dispose();
      material.dispose();
      curtains.material.dispose();
    },
  };
}
