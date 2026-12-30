import * as T from 'three';
import { plantMountain } from '../domain/snow-forest-layout.js';
import { meshData } from './snow-forest-mesh.js';
import { stoneModels } from './snow-forest-rocks.js';
import { stoneFinish, stoneDepth, makeScree } from './snow-forest-relief.js';
import { forestShade } from './snow-forest-shade.js';
import { glacierApron } from './snow-forest-glacier.js';
import { boughAtlas } from './snow-forest-textures.js';
import { treeModels } from './snow-forest-trees.js';
import { macroSprigs } from './snow-forest-sprigs.js';
import { projectCrown } from './snow-forest-profiles.js';
import { foliage, plantWindGLSL } from '../../../world/flora/domain/plant-response.js';
import { distantCrown, spruceFinish } from './snow-forest-light.js';

// The ground itself stays continuous. A rim of intercepted powder with a
// cool occluded inner lip forms the tree well on the local tangent plane.
function treeWell() {
  const mesh = meshData(), n = 18;
  const profile = [[.046, -.078, .16], [.17, .06, .25], [.3, .119, .49],
    [.5, .162, .75], [.77, .076, .81], [1, -.084, .87]];
  for (let j = 0; j < profile.length; j++) {
    const [radius, h, shade] = profile[j];
    for (let i = 0; i < n; i++) {
      const a = 2 * Math.PI * i / n;
      const r = radius * (1 + .08 * Math.sin(3*a) + .12 * Math.cos(5*a));
      mesh.vertex(r * Math.cos(a), h * (1 + .36 * Math.sin(3*a)) - .014 * Math.cos(7*a),
        r * Math.sin(a), .709*shade, .799*shade, .915*(.29 + .71*shade));
    }
    if (j) for (let i = 0; i < n; i++) {
      const a = (j - 1) * n + i, b = (j - 1) * n + (i + 1) % n;
      mesh.quad(a, b, b + n, a + n);
    }
  }
  return mesh.finish();
}

// All parts use the same *root* distance, so snow and its supporting
// branch move and hand off together. Prefer filtered coverage over a
// screen-door pattern that crawls across the snow during fast descents.
function canopyProgram(material, uniforms, far = false, depth = false, detail = '') {
  const ridge=detail==='ridge', close=detail.startsWith('close');
  const bough=detail==='pine'||detail==='limb'||detail==='tip';
  const bud=detail==='close-bud';
  const powder=detail==='snow'||detail==='tip', fiber=detail==='close'||bud;
  material.customProgramCacheKey = () => 'ridge-tree-5-' + far + '-' + depth + detail;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    if(bud)shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      vec3 twigSize=vec3(length(instanceMatrix[0].xyz),instanceMatrix[1].y,length(instanceMatrix[2].xyz));
      vec3 along=normalize(sprigDelta.xyz*twigSize);
      vec3 across=normalize(cross(abs(along.y)>.94?vec3(0.,0.,1.):vec3(0.,1.,0.),along));
      mat3 twigAxes=mat3(across,along,cross(across,along));
      objectNormal=(twigAxes*normal)*twigSize;
    `);
    shader.vertexShader = plantWindGLSL+`
      uniform float pineTime,pineLoad;
      uniform vec2 pineWind;
      uniform vec4 pineRange;
      varying float pineBlend,pineMacro,pineDetail;
      ${far?'varying vec3 pineNext; varying vec2 pineLayers;':''}
      ${fiber||powder?'varying vec3 pineSite;':''}
      ${bud?'attribute vec4 sprigStart,sprigDelta; attribute vec2 sprigGrowth;':''}
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 rootPos = instanceMatrix[3].xyz;
      float stemHeight = instanceMatrix[1].y;
      vec2 east = instanceMatrix[0].xz, south = instanceMatrix[2].xz;
      float spread2 = dot(east,east);
      vec3 pivot = rootPos + vec3(0.,.45*stemHeight,0.);
      float limit = pineRange.x + pineRange.y * stemHeight;
      float dPine=distance(pivot,cameraPosition);
      pineBlend = smoothstep(limit-9.,limit,dPine);
      float dLens=dPine/pineRange.w;
      pineMacro=1.-smoothstep(1.8+.27*stemHeight,4.4+.37*stemHeight,dLens);
      ${bough?`
        float closeLimit=min(pineRange.z,11.+1.86*stemHeight);
        pineDetail=1.-smoothstep(closeLimit-5.5,closeLimit-.82,dPine);
      `:''}
      ${powder?'pineSite=position*vec3(sqrt(spread2),stemHeight,sqrt(spread2));':''}
      ${fiber?'pineSite=vec3(uv,0.);':''}
      ${bud?`
        transformed=sprigStart.xyz+sprigDelta.xyz*position.y+
          twigAxes*vec3(position.x,sprigGrowth.x,position.z)/twigSize;
        float snowChance=.22*sprigStart.w+.125*pineLoad;
        float frost=1.-smoothstep(snowChance-.05,snowChance+.05,sprigGrowth.y);
        vColor.rgb=mix(vColor.rgb,vec3(.42,.544,.626),frost)*clamp(sprigDelta.w,.46,1.43);
      `:''}
      ${far ? `
        pineLayers=vec2(smoothstep(172.,239.,dPine),position.z);
        vec2 rel=cameraPosition.xz-rootPos.xz;
        vec2 axis=vec2(rel.y,-rel.x);
        vec2 cardX=normalize(vec2(dot(axis,east),dot(axis,south))+vec2(.0001));
        transformed.xz=position.x*cardX+vec2(-cardX.y,cardX.x)*position.z*.447;
        float aspect=atan(cardX.y,cardX.x)*1.273239545;
        float a=floor(aspect),b=a+1.;
        vec2 uvA=vec2(mix(.003,.997,vMapUv.x),mix(.002,.998,vMapUv.y));
        vec2 uvB=uvA;
        float flipA=step(4.,mod(a,8.)),flipB=step(4.,mod(b,8.));
        float rowA=${ridge?'3.':'1.+position.z*(1.-2.*flipA)'};
        float rowB=${ridge?'3.':'1.+position.z*(1.-2.*flipB)'};
        vMapUv=vec2(.25*(mod(a,4.)+mix(uvA.x,1.-uvA.x,flipA)),(rowA+uvA.y)*.25);
        pineNext=vec3(.25*(mod(b,4.)+mix(uvB.x,1.-uvB.x,flipB)),(rowB+uvB.y)*.25,smoothstep(.18,.82,fract(aspect)));
      ` : ''}
      float phase = dot(rootPos.xz,vec2(.071,.043));
      float gust = .64 + .22*sin(1.79*pineTime+phase) + .14*sin(.83*pineTime-1.9*phase);
      float h = max(0.,transformed.y);
      transformed.xz += vec2(.18*sin(phase*2.86),.12*cos(phase*3.1))*h;
      // The same individual deformation survives across all detail levels.
      float growth = sin(phase*5.4+transformed.y*18.+transformed.z*1.8);
      transformed.xz *= 1.+.128*growth;
      transformed.y += h*(1.-h)*(.23*sin(phase*2.4)+.066*growth);
      // Feed free displacement in world metres to the same compliance
      // response used by the village; then undo this instance's scale.
      float reach=clamp(dot(transformed.xz,transformed.xz),0.,1.);
      float pulse=.00132*stemHeight*h*h*gust*(1.+.32*reach);
      vec3 bend=plantBend(vec3(pineWind.x,0.,pineWind.y)*pulse,${foliage.needle.flex},0.,pineLoad);
      transformed.xz += vec2(dot(east,bend.xz),dot(south,bend.xz))/spread2;
      transformed.y+=bend.y/stemHeight;
      ${far?'if(pineBlend<=0.||(abs(position.z)>.5&&pineLayers.x>=1.))transformed=vec3(0.);':''}
    `);
    if (depth) return;
    shader.fragmentShader='varying float pineBlend,pineMacro,pineDetail;uniform float pineLoad;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>',`
        #ifdef ALPHA_TO_COVERAGE
          // The real crown and the projected slices overlap briefly. Never
          // leave an empty sample between their slightly different outlines.
          diffuseColor.a*=${far?'smoothstep(0.,.69,pineBlend)':'1.-smoothstep(.31,1.,pineBlend)'};
          if(diffuseColor.a<.012)discard;
        #else
          if(pineBlend${far?'<':'>='}.5)discard;
        #endif
        #include <opaque_fragment>
      `);
    if(far)distantCrown(shader,ridge);
    else {
      // Keep broad cutouts out of the macro closer than the solid needles.
      // Fade over the existing multisample coverage rather than dropping
      // one entire set of branches as the skier crosses a range boundary.
      const fade=detail==='spray'?'mix(1.,smoothstep(2.2,6.4,length(vViewPosition)),pineMacro)':
        detail==='close-pine'?'pineMacro*smoothstep(1.22,2.14,length(vViewPosition))':
        detail==='pine'?'pineDetail*mix(1.,smoothstep(1.18,2.67,length(vViewPosition)),pineMacro)':
        bud?'pineMacro*(1.-smoothstep(1.55,2.25,length(vViewPosition)))':
        close?'pineMacro':bough?'pineDetail':'';
      if(fade)shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
        diffuseColor.a*=${fade};
        #include <alphatest_fragment>
        if(diffuseColor.a<.016)discard;
      `);
      spruceFinish(shader,detail);
    }
  };
  return material;
}

// All meshes at one detail level share the instance buffers. Only compact
// active ranges are uploaded when the camera crosses a spatial threshold.
function instances(parent, name, capacity, parts) {
  const meshes = [];
  for (const [geometry, material, casts, depth] of parts) {
    const mesh = new T.InstancedMesh(geometry, material, Math.max(1, capacity));
    mesh.name = name + ' / ' + material.name;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = mesh.visible = false;
    mesh.castShadow = !!casts;
    mesh.receiveShadow = !material.isMeshBasicMaterial;
    if (depth) mesh.customDepthMaterial = depth;
    if (meshes.length) {
      mesh.instanceMatrix = meshes[0].instanceMatrix;
      mesh.instanceColor = meshes[0].instanceColor;
    } else {
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(3 * Math.max(1, capacity)), 3);
      mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    }
    parent.add(mesh);
    meshes.push(mesh);
  }
  let n = 0;
  const { instanceMatrix, instanceColor } = meshes[0];
  function add(matrix, tone, warmth = 0) {
    meshes[0].setMatrixAt(n, matrix);
    instanceColor.setXYZ(n, tone * (1 + warmth), tone, .12 + (.88 - .52 * warmth) * tone);
    n++;
  }
  function finish() {
    for (const mesh of meshes) {
      mesh.count = n;
      mesh.visible = n > 0;
    }
    if (n) for (const attr of [instanceMatrix, instanceColor]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, n * attr.itemSize);
      attr.needsUpdate = true;
    }
    n = 0;
  }
  function copy(tile){
    instanceMatrix.array.set(tile.matrices,n*16);
    instanceColor.array.set(tile.tints,n*3);
    n+=tile.count;
  }
  return { add, finish,copy };
}

// Batches stay shared across the valley. Repack only when a whole patch
// crosses the frustum margin, the fog horizon or the parallax threshold.
function crownRegions(layout,trees,transform){
  const regions=[];
  const point=new T.Vector3();
  for(const sites of layout.patches.values()){
    const layers=[],bounds=new T.Box3();
    for(const site of sites){
      if(site.kind!=='tree')continue;
      const {x,y,z,model,width,height,shade}=site;
      const warmth=site.warmth=.115*Math.sin(.033*x-.021*z+site.c*3);
      const r=width*(model.extent+.4);
      bounds.expandByPoint(point.set(x-r,y-height*.1,z-r));
      bounds.expandByPoint(point.set(x+r,y+height*1.1,z+r));
      const layer=layers[model.id]??={model,matrices:[],tints:[],count:0};
      transform(site).toArray(layer.matrices,16*layer.count++);
      layer.tints.push(shade*(1+warmth),shade,.12+(.88-.52*warmth)*shade);
    }
    if(!layers.length)continue;
    for(const layer of layers)if(layer){
      layer.matrices=new Float32Array(layer.matrices);
      layer.tints=new Float32Array(layer.tints);
    }
    regions.push({bounds,box:bounds.clone().expandByScalar(7),layers:layers.filter(Boolean),tier:0});
  }
  return (eye,frustum,visibility)=>{
    let changed=false;
    for(const patch of regions){
      const distance=patch.bounds.distanceToPoint(eye);
      const tier=distance>visibility||!frustum.intersectsBox(patch.box)?0:
        distance<(patch.tier===1?277:246)?1:2;
      if(tier!==patch.tier){patch.tier=tier;changed=true}
    }
    if(!changed)return;
    for(const patch of regions)if(patch.tier)for(const layer of patch.layers)
      (patch.tier===1?layer.model.far:layer.model.ridge).copy(layer);
    for(const m of trees){m.far.finish();m.ridge.finish()}
  };
}

export function createSnowForest({ scene, camera, route, lift, env,renderer,tiles = {} }) {
  const group = new T.Group();
  group.name = '霁雪岭 · 风剪松、云杉和冰碛石';
  const atlas = boughAtlas(), trees = treeModels(), stones = stoneModels();
  const layout = plantMountain(route, lift, trees, stones);
  const glacier = glacierApron(layout, route, lift, env);
  const shade = forestShade(layout, route, env, glacier);
  const uniforms = {
    pineTime:{ value:0 },
    pineWind:{ value:new T.Vector2() },
    pineRange:{ value:new T.Vector4() },
    pineLoad:{value:0},
    pineSun:{value:env.sun},
  };
  const canopy = (mat, far, depth, detail) => canopyProgram(mat, uniforms, far, depth, detail);
  const attributes = { vertexColors:true };
  const wood = canopy(new T.MeshStandardMaterial({ ...attributes, name:'鳞片树皮',
    map:tiles.bark || null, normalMap:tiles['bark-n'] || null, normalScale:new T.Vector2(.89,.89),
    color:tiles.bark ? 0xc7c9cd : 0x46362b, roughness:.96,alphaToCoverage:true }));
  const limb=canopy(wood.clone(),false,false,'limb');
  const rock=stoneFinish(tiles), rockClose=stoneFinish(tiles,true);
  const cap=stoneFinish(tiles,false,true), capClose=stoneFinish(tiles,true,true), rockDepth=stoneDepth();
  const snow = new T.MeshLambertMaterial({ ...attributes, name:'积雪' });
  const crown = canopy(new T.MeshStandardMaterial({ ...attributes, name:'枝头雪',
    roughness:.82,alphaToCoverage:true }),false,false,'snow');
  const tip=canopy(crown.clone(),false,false,'tip');
  const green = canopy(new T.MeshLambertMaterial({ ...attributes, name:'冬青垂枝',
    side:T.DoubleSide, map:atlas, alphaTest:.21, alphaToCoverage:true }),false,false,'spray');
  const fibers = canopy(new T.MeshStandardMaterial({ ...attributes, name:'针叶、球果',
    side:T.DoubleSide, alphaToCoverage:true }),false,false,'close');
  const macro=macroSprigs(group,canopy(fibers.clone(),false,false,'close-bud'));
  const needles = canopy(new T.MeshStandardMaterial({ ...attributes, name:'松针束',
    normalMap:tiles['pine_tree_01-n']||null, normalScale:new T.Vector2(.36,.36), roughness:.82,
    map:tiles.pine_tree_01 || null, alphaMap:tiles['pine_tree_01-alpha'] || null,
    alphaTest:.23, side:T.DoubleSide, alphaToCoverage:true }),false,false,'pine');
  const sprayClose=canopy(needles.clone(),false,false,'close-pine');
  const depth = canopy(new T.MeshDepthMaterial({ depthPacking:T.RGBADepthPacking }), false, true);
  const branchDepth = canopy(new T.MeshDepthMaterial({ depthPacking:T.RGBADepthPacking,
    map:atlas, alphaTest:.26, side:T.DoubleSide }), false, true);
  const batches = [], distant = [];
  const ledges = [];
  for (const [index, data] of glacier.bands) {
    const patch = new T.Mesh(data.finish(), rock);
    patch.name = '侧碛 · 断裂片岩';
    patch.matrixAutoUpdate = false;
    patch.receiveShadow = true;
    group.add(patch);
    ledges.push({ mesh:patch, z:(index + .5)*185 });
  }
  glacier.bands.clear();
  function batch(name, count, parts) {
    const b = instances(group, name, count, parts);
    batches.push(b);
    return b;
  }
  const matrix = new T.Matrix4();
  function transform(site) {
    const { c, s, width:w, height:h, x, y, z } = site;
    return matrix.set(c*w, 0, s*w, x, 0, h, 0, y, -s*w, 0, c*w, z, 0, 0, 0, 1);
  }
  const well = batch('树穴', trees.reduce((n, m) => n + m.count, 0), [[treeWell(), snow]]);
  const addScree=makeScree(route,batch,rock,stones.reduce((n,m)=>n+m.count,0));
  for (const m of stones) {
    m.batch = batch('岩块', m.count, [[m.rock, rock, true], [m.cap, cap, true]]);
    m.near = batch('近岩',m.count,[[m.nearBody,rockClose,true,rockDepth],[m.nearCap,capClose,true,rockDepth]]);
  }
  for (const m of trees) {
    const name = ['风剪松', '云杉', '雪松'][m.id];
    m.distant=projectCrown(m,renderer,tiles,atlas,env.compact);
    const far = canopy(new T.MeshBasicMaterial({ name:'远林', map:m.distant.texture,
      side:T.DoubleSide, alphaTest:.264,alphaToCoverage:true }), true);
    const ridge=canopy(far.clone(),true,false,'ridge');
    distant.push(far,ridge);
    m.far = instances(group, name, m.count, [[m.card, far]]);
    const profile=new T.PlaneGeometry(2*m.extent,1.12,1,4);
    profile.translate(0,.495,0);
    m.ridge=instances(group,name,m.count,[[profile,ridge]]);
    m.batch = batch(name, m.count, [[m.wood, wood, true, depth],
      [m.green, green, true, branchDepth], [m.snow, crown]]);
    const parts = [[m.limbs, limb], [m.tips, tip]];
    if (tiles.pine_tree_01 && tiles['pine_tree_01-alpha']) parts.push([m.shoots, needles]);
    else m.shoots.dispose();
    m.near = batch(name, m.count, parts);
    const fine=[[m.fibers,fibers]];
    if (tiles.pine_tree_01&&tiles['pine_tree_01-alpha']) fine.push([m.sprigs,sprayClose]);
    else m.sprigs.dispose();
    m.fine=batch(name,m.count,fine);
  }
  const projectRegions=crownRegions(layout,trees,transform);
  scene.add(group);

  const frustum = new T.Frustum(), sphere = new T.Sphere(), clip = new T.Matrix4();
  const last = new T.Vector3(Infinity, Infinity, Infinity), previous = new T.Quaternion();
  const up = new T.Vector3(0, 1, 0), normal = new T.Vector3(), scale = new T.Vector3();
  const orientation = new T.Quaternion(), root = new T.Vector3();
  let compact, aspect = 0, fov = 0, horizon = 0;
  function addWell(site) {
    const { x, y, z } = site;
    if (!site.well) {
      const gx = route.height(x + .5, z) - route.height(x - .5, z);
      const gz = route.height(x, z + .5) - route.height(x, z - .5);
      const size = Math.min(1.6, .34 + .42 * site.width);
      normal.set(-gx, 1, -gz).normalize();
      orientation.setFromUnitVectors(up, normal);
      site.well = new T.Matrix4().compose(root.set(x,y,z), orientation, scale.set(size, size, size));
    }
    well.add(site.well, 1);
  }
  function update(dt = 0) {
    shade?.update(dt);
    uniforms.pineTime.value = env.time;
    uniforms.pineLoad.value=env.snowPack||0;
    uniforms.pineWind.value.set(env.wind.x, env.wind.z);
    const weather = env.weather === 'storm' ? .69 : env.weather === 'snow' ? .83 : 1;
    for (const mat of distant) mat.color.setRGB(.93*weather, .98*weather, 1.03*weather);
    const eye = camera.position;
    const visibility=Math.min(6000,2.52/(scene.fog?.density||.00015));
    if (last.distanceToSquared(eye) < .56 && Math.abs(previous.dot(camera.quaternion)) > .99989 &&
        compact === env.compact && aspect === camera.aspect && Math.abs(fov - camera.fov) < 1&&
        Math.abs(horizon-visibility)<90) return;
    horizon=visibility;
    compact = env.compact;
    aspect = camera.aspect;
    fov = camera.fov;
    last.copy(eye);
    previous.copy(camera.quaternion);
    const range = uniforms.pineRange.value;
    // A close-up resolves smaller needles at a greater camera distance.
    // Keep the regular riding distances unchanged and cap the telephoto gain.
    const zoom=T.MathUtils.clamp(.405/Math.tan(fov*Math.PI/360),1,1.24);
    if (compact) range.set(24, 1.32,23,zoom);
    else range.set(33, 1.81,35,zoom);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    projectRegions(eye,frustum,visibility);
    const r = compact ? 275 : 440;
    for (const ledge of ledges) ledge.mesh.visible = Math.abs(ledge.z - eye.z) < r + 160;
    const { patch, address, patches } = layout;
    const u0 = Math.floor((eye.x - r) / patch), u1 = Math.floor((eye.x + r) / patch);
    const v0 = Math.floor((eye.z - r) / patch), v1 = Math.floor((eye.z + r) / patch);
    for (let u = u0; u <= u1; u++) for (let v = v0; v <= v1; v++) {
      const sites = patches.get(address(u, v));
      if (!sites) continue;
      for (const site of sites) {
        const { x, y, z, width, height, model } = site;
        const tree = site.kind === 'tree';
        const limit = tree ? range.x + range.y * height + 1 : Math.min(r, 104 + width * 75);
        const d2 = (x - eye.x) ** 2 + (y + .45 * height - eye.y) ** 2 + (z - eye.z) ** 2;
        if (d2 > limit * limit) continue;
        // Include nearby off-axis shadow casters as well as a yaw margin.
        if (d2 > 26 * 26) {
          sphere.center.set(x, y + height*.45, z);
          sphere.radius = .65 * height + width * model.extent + 2 + Math.sqrt(d2) * .075;
          if (!frustum.intersectsSphere(sphere)) continue;
        }
        const bucket=!tree&&d2<(2+Math.min(58,18+7*width))**2?model.near:model.batch;
        bucket.add(transform(site), site.shade, site.warmth);
        if (!tree&&d2<72*72) addScree(site);
        if (tree) {
          if (d2 < Math.min(range.z, 11 + 1.86*height) ** 2) {
            model.near.add(matrix, site.shade, site.warmth);
            if (d2 < ((4.4+.37*height)*zoom+.8)**2) {
              model.fine.add(matrix,site.shade,site.warmth);
              macro.collect(site,eye,frustum);
            }
          }
          if (d2 < (compact ? 36 : 54) ** 2) addWell(site);
        }
      }
    }
    for (const b of batches) b.finish();
    macro.finish(transform);
  }
  function dispose() {
    scene.remove(group);
    layout.dispose();
    shade?.dispose();
    glacier.texture.dispose();
    const materials = new Set([depth, branchDepth, needles,sprayClose, rockDepth]);
    for (const mesh of group.children) {
      materials.add(mesh.material);
      mesh.geometry.dispose();
      mesh.dispose?.();
    }
    for (const mat of materials) mat.dispose();
    for (const m of trees) m.distant.dispose();
    atlas.dispose();
    group.clear();
  }
  function subject(kind,mark) {
    let choice,score=Infinity;
    for (const list of layout.patches.values()) for (const p of list) {
      if (p.kind!==kind) continue;
      const cost=Math.hypot(mark.x-p.x,mark.z-p.z)+p.edge*1.9+
        (kind==='tree'?(p.model.id===1?0:75)+Math.abs(p.height-13)*2.4:Math.abs(p.width-5)*16);
      if (cost<score){choice=p;score=cost}
    }
    return choice;
  }
  return { update, sweep:layout.sweep, subject, sun:env.sun, dispose };
}
