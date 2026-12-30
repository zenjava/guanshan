import * as T from 'three';

// The dynamic shadow map follows the skis. Beyond it retain a softer imprint
// of the whole stand: R is sky occlusion, G is the sunward canopy footprint.
// Store only the forest belt, in world XZ, so the same imprint follows the
// actual terrain triangles at every resolution without any coplanar decals.
export function forestShade(layout, route, env, glacier) {
  const material = env.forestGround;
  if (!material) return null;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const sites of layout.patches.values()) for (const p of sites) {
    if (p.kind !== 'tree') continue;
    x0 = Math.min(x0, p.x);
    x1 = Math.max(x1, p.x);
    z0 = Math.min(z0, p.z);
    z1 = Math.max(z1, p.z);
  }
  if (x0 === Infinity) return null;
  x0 -= 44;
  z0 -= 44;
  const dx = x1 + 44 - x0, dz = z1 + 44 - z0;
  const density = Math.min(env.compact ? 1 : 2, 4096 / Math.max(dx, dz));
  const width = Math.ceil(dx * density), height = Math.ceil(dz * density);
  const field = new Uint8Array(width * height * 2);
  function splat(x, z, radius, opacity, channel) {
    const u = (x - x0) * density - .5, v = (z - z0) * density - .5;
    const r = Math.max(1.3, radius * density), inv = 1 / (r * r);
    const left = Math.max(0, Math.ceil(u - r)), right = Math.min(width - 1, Math.floor(u + r));
    const bottom = Math.max(0, Math.ceil(v - r)), top = Math.min(height - 1, Math.floor(v + r));
    for (let j = bottom; j <= top; j++) {
      const row = 1 - (j - v) * (j - v) * inv;
      let index = 2 * (j * width + left) + channel;
      for (let i = left; i <= right; i++, index += 2) {
        const t = row - (i - u) * (i - u) * inv;
        if (t <= 0) continue;
        field[index] += (255 - field[index]) * opacity * t * t;
      }
    }
  }
  const { sun } = env;
  for (const sites of layout.patches.values()) for (const p of sites) {
    const { x, y, z, width:w, height:h } = p;
    if (p.kind === 'rock') {
      if (x < x0 + 2*w || x > x0 + dx - 2*w || z < z0 + 2*w || z > z0 + dz - 2*w) continue;
      splat(x, z, w * 1.73, .82, 0);
      continue;
    }
    splat(x, z, .65 + 1.68*w, .66, 0);
    splat(x, z, .53 + .43*w, .92, 0);
    // Correct the projected length for the slope on the shadow side. A
    // downhill cast can be much longer than a cast running up a snow bank.
    const run = h / sun.y;
    const rise = route.height(x - run * sun.x, z - run * sun.z) - y;
    const length = run * Math.min(1.55, h / Math.max(.5 * h, h + rise));
    const count = Math.max(4, Math.min(14, Math.ceil(length / (w * .94))));
    for (let i = 0; i < count; i++) {
      const t = (i + .5) / count;
      const radius = .36 + 1.6 * w * (1 - .61*t);
      const bend = .1 * w * Math.sin(17*t + p.c * 5);
      splat(x - t*length*sun.x + bend, z - t*length*sun.z + bend, radius,
        (.23 + .29 * Math.sin(t * Math.PI)) * (1 - .23 * t), 1);
    }
  }
  const map = new T.DataTexture(field, width, height, T.RGFormat, T.UnsignedByteType);
  map.name = '霁雪岭 · 林冠天光遮蔽与侧影';
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  const rect = new T.Vector4(x0, z0, density / width, density / height);
  const key = material.customProgramCacheKey, compile = material.onBeforeCompile;
  const sunlight = { value:1 };
  function decorate(shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.boughField = { value:map };
    shader.uniforms.boughRect = { value:rect };
    shader.uniforms.boughSun = sunlight;
    shader.uniforms.screeSheet = { value:glacier.texture };
    shader.uniforms.screeRect = { value:glacier.rect };
    shader.fragmentShader = `
      uniform sampler2D boughField;
      uniform vec4 boughRect;
      uniform float boughSun;
      uniform sampler2D screeSheet;
      uniform vec4 screeRect;
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 underTree = texture2D(boughField,(vMountain-boughRect.xy)*boughRect.zw).rg;
      vec2 screeUV = (vMountain-screeRect.xy)*screeRect.zw;
      if (screeUV.y > 0. && screeUV.y < 1.) {
        vec4 talus = texture2D(screeSheet,screeUV);
        underTree = max(underTree,talus.rg);
        // Lateral wind streaks become more pronounced in a stone's wake.
        // The prepared run and its corduroy stay untouched.
        float offPiste = 1.-smoothstep(.016,.26,vRun.z);
        vec2 striae = vec2(.27*vMountain.x-.068*vMountain.y,
                           .294*vMountain.x+.96*vMountain.y);
        striae.y += 1.17*sin(.068*vMountain.x+.041*vMountain.y);
        vec3 fluting = texture2D(firn,striae*vec2(.0018,.0051)).rgb;
        float scoured = .68*fluting.g + .32*frost.r - .5;
        float boundary = smoothstep(.0,.037,screeUV.y)*(1.-smoothstep(.964,1.,screeUV.y));
        float powder = offPiste*(boundary*.105*scoured-.097*talus.a*(.41+.93*fluting.b));
        diffuseColor.rgb *= 1.+powder*vec3(1.,.88,.54);
        float exposure = talus.b + .42*(frost.g-.5) + .35*(dust.r-.5) + .39*scoured;
        float shard = smoothstep(.32,.61,exposure)*smoothstep(.045,.34,talus.b)*offPiste;
        vec3 slate = vec3(.079,.099,.119)*(.64+.8*fluting.r+.63*dust.b);
        diffuseColor.rgb = mix(diffuseColor.rgb,slate,shard*.89);
      }
      float shadowFade = .27 + .73*smoothstep(14.,33.,distance(cameraPosition.xz,vMountain));
      diffuseColor.rgb *= 1.-underTree.r*vec3(.57,.495,.379);
      diffuseColor.rgb *= 1.-underTree.g*shadowFade*boughSun*vec3(.49,.414,.278);
    `);
  }
  material.customProgramCacheKey = () => key.call(material) + ':spruce-shade-2';
  material.onBeforeCompile = decorate;
  material.needsUpdate = true;
  return {
    update(dt) {
      const target = env.weather === 'storm' ? .2 : env.weather === 'snow' ? .54 : 1;
      sunlight.value += (target - sunlight.value) * (1 - Math.exp(-1.8 * dt));
    },
    dispose() {
      if (material.onBeforeCompile === decorate) {
        material.onBeforeCompile = compile;
        material.customProgramCacheKey = key;
        material.needsUpdate = true;
      }
      map.dispose();
    },
  };
}
