import * as T from 'three';

// A small periodic field supplies independent octaves to cloud banks, spindrift
// and powder vapour. The texture is generated once per mountain visit.
export function cloudNoise(random) {
  const bytes = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(random() * 256);
  const texture = new T.DataTexture(bytes, 256, 256);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.name = '霁雪岭云雾噪声';
  texture.needsUpdate = true;
  return texture;
}

export const cloudField = `
  uniform sampler2D grains;
  vec4 irregular(vec2 p) {
    vec2 f = fract(p);
    f = f * f * (3. - 2. * f);
    return texture2D(grains, (floor(p) + f + .5) / 256.);
  }
  float billow(vec2 p) {
    const mat2 bend = mat2(1.72, 1.19, -1.19, 1.72);
    float a = .554 * irregular(p).r;
    p = bend * p;
    a += .259 * irregular(p).g;
    p = bend * p;
    a += .126 * irregular(p).b;
    return a + .061 * irregular(bend * p).a;
  }
`;

export function createSnowSky(scene, uniforms) {
  const material = new T.ShaderMaterial({
    uniforms, depthWrite: false, depthTest: true, fog: false,
    vertexShader: `
      varying vec3 skyRay;
      void main() {
        vec3 viewRay = vec3(position.x / projectionMatrix[0][0],
                            position.y / projectionMatrix[1][1], -1.);
        skyRay = viewRay * mat3(viewMatrix);
        gl_Position = vec4(position.xy, 1., 1.);
      }
    `,
    fragmentShader: `
      varying vec3 skyRay;
      uniform vec3 sun, haze;
      uniform vec2 weather, advection;
      uniform float clock;
      ${cloudField}
      void main() {
        vec3 d = normalize(skyRay);
        float elevation = max(0., d.y);
        float mu = clamp(dot(d, sun), -1., 1.);
        float cloud = weather.x;
        float squall = weather.y;
        float angle = length(d - sun);
        float aa = max(.00035, fwidth(angle));
        float disc = 1. - smoothstep(.00465 - .5 * aa, .00465 + .5 * aa, angle);
        vec3 radiance = mix(vec3(.095,.396,.83), vec3(.019,.124,.39),
                            pow(elevation, .62));
        radiance *= .86 + .14 * mu * mu;
        radiance += vec3(.17,.196,.235) * exp(-3.8 * elevation);
        radiance = mix(radiance, vec3(.32,.445,.58), .68 * cloud);
        radiance = mix(radiance, vec3(.125,.182,.272), .78 * squall);
        vec3 sunlight = vec3(1.,.934,.804);
        // Broad forward scattering, compact aureole and a 0.53 degree solar disc.
        radiance += sunlight * (.19 * exp(-angle * 3.8) + .47 * exp(-angle * 13.) +
                    1.34 * exp(-angle * 59.) + disc * 18.) *
                    (1. - .8 * cloud) * (1. - .99 * squall);
        if (d.y > -.035) {
          vec2 origin = cameraPosition.xz - advection;
          // Thin, sheared cirrus above the sunlit cumulus layer.
          vec2 upper = (origin * .00055 + d.xz / (elevation + .102));
          upper = vec2(upper.x + .48 * upper.y, upper.y - .22 * upper.x);
          float cirrus = billow(upper * vec2(1.25, 8.1) + 18.32);
          float thread = irregular(vec2(upper.x, upper.y * 9.) * 4. + cirrus).b;
          float veil = smoothstep(.57, .83, cirrus + .1 * (thread - .5)) *
                       smoothstep(.025, .23, d.y);
          radiance = mix(radiance, vec3(.86,.934,1.), .38 * veil);

          // Advect the lower sheet at its actual altitude. Look up a second,
          // sunward column for shaded cloud cores and a thin illuminated rim.
          vec2 p = (origin + d.xz * (2440. - cameraPosition.y) / (elevation + .105)) * .00121;
          p += vec2(22.4, -26.7);
          vec2 curl = irregular(p * 2.3 + .003 * clock).gb - .5;
          p += curl * .185;
          float cover = .625 - .245 * cloud - .135 * squall;
          float field = billow(p);
          float density = smoothstep(cover - .033, cover + .104, field);
          if (density > .001) {
            float shade = billow(p + sun.xz * .197 - .062 * d.xz);
            float lit = smoothstep(-.057, .136, field - shade + .037);
            float thickness = smoothstep(cover, cover + .25, field);
            vec3 base = mix(vec3(.492,.62,.776), vec3(.22,.296,.393), cloud);
            base = mix(base, vec3(.115,.159,.225), squall);
            vec3 white = mix(vec3(1.23,1.25,1.24), vec3(.755,.815,.9), cloud);
            white *= 1. - .41 * squall;
            vec3 bank = mix(base, white, clamp(.24 + lit * .77 - .38 * thickness, 0., 1.));
            bank += sunlight * (1. - thickness) * exp(-angle * 3.3) * (1. - .87 * cloud);
            radiance = mix(radiance, bank, density * (.89 + .1 * cloud));
          }
        }
        float high = smoothstep(-.016, .195 - .064 * cloud, d.y);
        radiance = mix(haze, radiance, sqrt(high));
        gl_FragColor = vec4(radiance, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const dome = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  dome.frustumCulled = false;
  dome.renderOrder = 10000;
  dome.name = '霁雪岭 · 冰晶日晕和双层云';
  scene.add(dome);
  return {
    dispose() {
      scene.remove(dome);
      dome.geometry.dispose();
      material.dispose();
    },
  };
}

export function instancePlane(amount) {
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(
    [-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3));
  geometry.setIndex([0,1,2, 0,2,3]);
  geometry.instanceCount = amount;
  return geometry;
}

// Independent, depth-tested wisps between ridges and above the forest. Their
// centres are in world space so the gondola actually passes through the layer.
export function createValleyClouds({ scene, route, env }, uniforms, random) {
  const count = env.compact ? 34 : 62;
  const shapes = new Float32Array(count * 4), places = new Float32Array(count * 3);
  const anchor = {};
  for (let i = 0; i < count; i++) {
    const s = i < 8 ? 2460 + 247 * random() : 4750 * random();
    const side = i < 8 ? 22 + random() * 70 : (random() > .5 ? 1 : -1) * (125 + 480 * random());
    route.at(s, 0, {}, anchor);
    places[3 * i] = anchor.x + Math.cos(anchor.yaw) * side;
    places[3 * i + 1] = anchor.y + 16 + (i < 8 ? 24 : 100) * random();
    places[3 * i + 2] = anchor.z + Math.sin(anchor.yaw) * side;
    shapes[4 * i] = 120 + 255 * random();
    shapes[4 * i + 1] = 11 + 54 * random();
    shapes[4 * i + 2] = 100 * random();
    shapes[4 * i + 3] = i < 8 ? .44 : .8 + .32 * random();
  }
  const geometry = instancePlane(count);
  geometry.setAttribute('shape', new T.InstancedBufferAttribute(shapes, 4));
  geometry.setAttribute('anchor', new T.InstancedBufferAttribute(places, 3));
  const material = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float clock;
      uniform vec2 advection;
      attribute vec3 anchor;
      attribute vec4 shape;
      varying vec4 v;
      void main() {
        vec3 center = anchor;
        center.xz += vec2(63., 22.) * sin(shape.z + advection * .003);
        center.y += 3.7 * cos(clock * .04 + shape.z);
        vec4 eye = viewMatrix * vec4(center, 1.);
        float fade = smoothstep(16., 108., -eye.z) * (1. - smoothstep(780., 2340., -eye.z));
        v = vec4(position.xy, shape.z, fade * shape.w);
        eye.xy += position.xy * shape.xy;
        gl_Position = projectionMatrix * eye;
        if (fade <= .001) gl_Position = vec4(2., 2., 2., 1.);
      }
    `,
    fragmentShader: `
      uniform vec2 weather, advection;
      uniform vec3 haze;
      varying vec4 v;
      ${cloudField}
      void main() {
        float weight = (1. - smoothstep(.12, 1., dot(v.xy, v.xy))) * v.w;
        if (weight < .01) discard;
        vec2 p = v.xy * vec2(4.3, 1.52) + v.z - advection * vec2(.012, .003);
        float field = billow(p);
        float amount = smoothstep(.325, .725, field) * weight;
        vec3 cloud = mix(haze, vec3(1.12, 1.15, 1.17), .44 + .36 * v.y - .24 * weather.x);
        gl_FragColor = vec4(cloud, amount * (.375 + .36 * weather.x));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = '雪谷和索道层云';
  mesh.renderOrder = 21;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { dispose() { scene.remove(mesh); geometry.dispose(); material.dispose(); } };
}
