import * as T from 'three';
import { trailSigns, safetyMesh } from './snow-terrain-signs.js';

const lanes = { main:{}, black:{black:true}, blue:{blue:true} };
const red = 0xd32c24, snow = 0xeaf5ff, steel = 0x38444c;
const colors = [red, 0x1d2630, 0x0078bf];
const { sin, cos, min, max, abs } = Math;
const high = (p, y) => new T.Vector3(p.x, p.y + y, p.z);
const local = (p, x, y, z = 0) => new T.Vector3(
  p.x + x * cos(p.yaw) - z * sin(p.yaw), p.y + y,
  p.z + x * sin(p.yaw) + z * cos(p.yaw));

function textile(atlas, env) {
  const material = new T.MeshStandardMaterial({map:atlas, side:T.DoubleSide, roughness:.87,
    envMapIntensity:.34, emissive:0x727272, emissiveMap:atlas, alphaTest:.4});
  material.name = '赛会旗布与路牌';
  const time = {value:0};
  material.customProgramCacheKey = () => 'ridge-pennants-v1';
  material.onBeforeCompile = shader => {
    shader.uniforms.flagTime = time;
    shader.uniforms.flagWind = {value:env.wind};
    shader.vertexShader = 'attribute float ripple; uniform float flagTime; uniform vec3 flagWind;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float phase = .63 * position.x + position.y * 4.1 + .22 * position.z + flagTime * 5.1;
        float wave = sin(phase) + .41 * sin(2.14 * phase + flagTime);
        float gust = .56 + min(.98, .069 * length(flagWind));
        transformed.z += ripple * (gust * .096 * wave + flagWind.z * .008);
        transformed.y += ripple * (.033 * wave - .046);
        transformed.x += ripple * (.019 * wave + .007 * flagWind.x);
      `);
  };
  return { material, time };
}

function sheets() {
  const position = [], uv = [], index = [], ripple = [];
  function quad(a,b,c,d,rect,wa = 0,wb = 0) {
    const [x,y,r,t] = rect;
    const i = position.length / 3;
    position.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z,d.x,d.y,d.z);
    uv.push(x,y, r,y, r,t, x,t);
    index.push(i,i+1,i+2, i,i+2,i+3);
    ripple.push(wa,wb,wb,wa);
  }
  function build(group, material, name, shadow) {
    if (!index.length) return;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('ripple',new T.Float32BufferAttribute(ripple,1));
    geo.setIndex(index); geo.computeVertexNormals();
    const mesh = new T.Mesh(geo,material);
    mesh.castShadow = mesh.receiveShadow = shadow;
    mesh.name = name;
    group.add(mesh);
  }
  return { quad, build };
}

function fixtureBatch() {
  const fabric = sheets(), web = sheets();
  const square = [], round = [];
  const up = new T.Vector3(0,1,0), axis = new T.Vector3(), q = new T.Quaternion();
  const mid = new T.Vector3(), dims = new T.Vector3();
  function beam(a, b, width, color, depth) {
    axis.subVectors(b,a);
    const length = axis.length();
    if (length < .0001) return;
    q.setFromUnitVectors(up,axis.normalize());
    mid.copy(a).lerp(b,.5);
    dims.set(width,length,depth || width);
    const matrix = new T.Matrix4().compose(mid,q,dims);
    (depth ? square : round).push({matrix,color});
  }
  function plate(p, rect, width, height, y, mirror = false, z = .11) {
    const d = width * .5;
    const patch = mirror ? [rect[2], rect[1], rect[0], rect[3]] : rect;
    fabric.quad(local(p,-d,y,z), local(p,d,y,z), local(p,d,y+height,z), local(p,-d,y+height,z), patch);
  }
  function post(p, height, width, color, pads) {
    beam(high(p,-.33), high(p,height),width,steel);
    beam(high(p,height - .17), high(p,height + .04),width * 1.39,color);
    if (pads) {
      beam(high(p,-.17), high(p,.97),width*2.7,color);
      beam(high(p,.76), high(p,.83),width*2.75,snow);
    }
  }
  function feather(p, side, rect, size) {
    const height = size * 3.18;
    post(p,height,.061,red,true);
    const [u,v,r,t] = rect;
    for (let i = 0; i < 9; i++) {
      const a = i / 9, b = (i + 1) / 9;
      const x = a => side * (.6 + .033 * a - .43 * a ** 9) * size;
      const y = a => height * (.17 + .83 * a);
      const patch = side > 0 ? [u,v+(t-v)*a,r,v+(t-v)*b] : [r,v+(t-v)*a,u,v+(t-v)*b];
      fabric.quad(local(p,0,y(a)),local(p,x(a),y(a)),local(p,x(b),y(b)),local(p,0,y(b)),patch,0,.78);
    }
  }
  function marker(p, side, rect, tint, size) {
    const h = size * 1.88;
    post(p,h,.047,tint,false);
    beam(high(p,.18),high(p,.81),.071,tint);
    beam(high(p,.64),high(p,.76),.073,snow);
    const [u,v,r,t] = rect;
    for (let k = 0; k < 3; k++) {
      const a = k / 3, b = (k + 1) / 3;
      const x = side * size * .87, down = h - size * .39, top = h - .045;
      fabric.quad(local(p,a*x,down,.02),local(p,b*x,down,.02),local(p,b*x,top,.02),
        local(p,a*x,top,.02),[u+a*(r-u),v,u+b*(r-u),t],a,b);
    }
  }
  function board(p, rect, width, height, y) {
    for (const d of [-width*.38,width*.38]) {
      beam(local(p,d,-.35),local(p,d,y+height-.08),.093,0x594237,.091);
    }
    beam(local(p,-width*.5,y+height),local(p,width*.5,y+height),.068,snow,.19);
    beam(local(p,-width*.5,y),local(p,width*.5,y),.059,steel,.14);
    plate(p,rect,width,height,y,false,.078);
  }
  function finish(group, kit) {
    const tint = new T.Color();
    function instances(items, shape) {
      if (!items.length) return;
      const mesh = new T.InstancedMesh(shape,kit.hardware,items.length);
      mesh.name = '雪场设施 · 定桩';
      mesh.castShadow = mesh.receiveShadow = true;
      for (let i=0;i<items.length;i++) {
        mesh.setMatrixAt(i,items[i].matrix);
        mesh.setColorAt(i,tint.set(items[i].color));
      }
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
    instances(square,kit.box);
    instances(round,kit.pole);
    fabric.build(group,kit.fabric,'雪道标识与旗门',true);
    web.build(group,kit.mesh,'防护网',false);
  }
  return { beam, post, feather, marker, plate, board, web, finish };
}

function gantry(batch, route, atlas, finish) {
  const s = finish ? 4650 : -12, p = route.at(s);
  const d = finish ? p.width * .5 + 1.2 : 7.4;
  const half = finish ? 8.2 : 6.2, y = finish ? 5.84 : 4.88;
  const {beam,plate} = batch;
  for (const side of [-1,1]) {
    const u = d*side;
    for (const h of [-.31,.31]) {
      beam(local(p,u,-.37,h), local(p,u,y+2.7,h),.184,steel);
      beam(local(p,u,-.21,h), local(p,u,2.1,h),.47,red);
      for (const v of [1.39,1.69]) beam(local(p,u,v,h),local(p,u,v+.111,h),.48,snow);
    }
    const anchor = local(p,u,y+2.32);
    beam(local(p,u,y+2.58,-.5),local(p,u,y+2.58,.5),.21,steel);
    beam(anchor,local(p,u+3.1*side,-.21,-3),.041,steel);
    beam(anchor,local(p,half*side,y+half*.3),.087,steel);
    beam(local(p,u,y-.21),local(p,half*side,y),.063,steel);
    for (let i=0;i<5;i++) {
      const x = side*(half + (i+.5)*(d-half)/5);
      const a = route.at(s,x);
      a.y=p.y;
      batch.plate(a,atlas.markers[0],min(1.7,(d-half)/5*.86),.59,y-.24);
    }
  }
  beam(local(p,-half,y+half*.3),local(p,half,y+half*.3),.11,steel);
  beam(local(p,-half,y),local(p,half,y),.093,steel);
  plate(p,atlas.banners[+finish],half*2,half*.3,y);
}
function net(batch, route, plan, a, b, side) {
  const count = Math.ceil((b-a)*route.at(a,0,plan).scale / 4.6);
  let prev;
  for (let i=0;i<=count;i++) {
    const s = a + (b-a)*i/count;
    const p = route.at(s,side * (route.at(s,0,plan).width*.5 + 3),plan);
    batch.beam(high(p,-.32),high(p,1.52),.065,0xe74619);
    batch.beam(high(p,1.45),high(p,1.56),.071,snow);
    if (prev) {
      const low = .12, top = 1.37;
      const l = high(prev,top), r = high(p,top);
      batch.beam(l,r,.041,0xed491e);
      batch.beam(high(prev,low),high(p,low),.035,0xee4919);
      batch.web.quad(high(prev,low),high(p,low),r,l,[0,0,l.distanceTo(r)*4.6,6]);
    }
    prev=p;
  }
}

function crossing(batch, route) {
  const oak = 0x805139, dark = 0x58392f;
  const {beam} = batch;
  for (const side of [-1,1]) {
    let prev;
    for (let i=0;i<=32;i++) {
      const s = 4240 + i * 2.5;
      const p = route.at(s, side * (route.at(s).width * .5 + 1.4));
      beam(high(p,-1.02),high(p,1.33),.224,dark,.23);
      beam(high(p,1.33),high(p,1.43),.265,snow,.25);
      if (prev) {
        for (const h of [-.12,.25,1.16]) beam(high(prev,h),high(p,h),.153,oak,.16);
        beam(high(prev,1.267),high(p,1.267),.11,snow,.19);
        beam(high(prev,.28),high(p,1.14),.085,dark,.1);
        beam(high(prev,1.14),high(p,.28),.085,dark,.1);
        beam(local(prev,side*.26,-.51),local(p,side*.26,-.51),.53,dark,.56);
        for (let board=0;board<10;board++) {
          const a = local(prev,-side*1.12,.035).lerp(local(p,-side*1.12,.035),board/10);
          const b = local(prev,side*.43,.035).lerp(local(p,side*.43,.035),board/10);
          beam(a,b,.21,board%3===1?oak:0x9f6746,.18);
        }
      }
      if (!(i % 4)) {
        const foot = local(p,2.92*side,-10.2);
        beam(foot,local(p,2.92*side,-1.18),.48,dark,.57);
        beam(foot,local(p,side*.35,-.54),.43,oak,.43);
        beam(local(p,side*.27,-.52),local(p,side*3.17,-.52),.47,oak,.52);
      }
      prev=p;
    }
  }
}

export function courseFurniture(parent,route,env) {
  const atlas = trailSigns(), cloth = textile(atlas.map,env);
  const kit = {
    fabric:cloth.material, box:new T.BoxGeometry(1,1,1),
    pole:new T.CylinderGeometry(.5,.5,1,7),
    hardware:new T.MeshStandardMaterial({roughness:.69,metalness:.09}),
    mesh:new T.MeshBasicMaterial({map:safetyMesh(),transparent:true,side:T.DoubleSide,
      depthWrite:false,opacity:.79}),
  };
  kit.mesh.forceSinglePass = true;
  const batches = new Map(), groups = [];
  function batch(s) {
    const key = max(0,Math.floor(s / 360));
    if (!batches.has(key)) batches.set(key,fixtureBatch());
    return batches.get(key);
  }
  gantry(batch(0),route,atlas,false);
  gantry(batch(4650),route,atlas,true);
  crossing(batch(4270),route);
  batch(0).board(route.at(10,-13.7),atlas.summit,2.41,1.86,.84);
  for (const side of [-1,1]) {
    batch(0).feather(route.at(0,side*5.23),side,atlas.pennants[0],1.04);
    batch(0).feather(route.at(13,side*9.52),side,atlas.pennants[0],1.13);
    for (let i=0; i<6; i++) {
      const s = 44 + i * 8;
      batch(0).marker(route.at(s,side*(15.2+i*1.67)),side,atlas.markers[0],red,.93);
    }
  }
  for (const [i,s] of [0,540,1530,2130,2895,3870].entries()) {
    if (!s) continue;
    const b = batch(s), d = route.at(s).width*.5;
    b.board(route.at(s,-d+1.1),atlas.names[i],3.65,1.2,1.06);
    for (const side of [-1,1]) {
      for (let k=0;k<2;k++) b.feather(route.at(s-4*k,side*(d-.82+1.9*k)),
        side,atlas.pennants[0],1.22-.23*k);
    }
  }
  // Use the existing board batches, with the challenge wholly outside the
  // groomed width. The last sign gives about 140 actual metres to the merge.
  const challengeBoards = [
    [1616, 1, atlas.names[6], 5.18, 1.81],
    [1765,-1, atlas.names[6], 5.18, 1.81],
    [1958, 1, atlas.slow, 5.42, 1.15],
  ];
  for (const [s,side,rect,w,h] of challengeBoards) {
    const edge = route.at(s,0,lanes.black).width*.5;
    batch(s).board(route.at(s,side*(edge+w*.5+.25),lanes.black),rect,w,h,1.25);
  }
  for (const [i,s] of [1530,2895].entries()) {
    const plan = i ? lanes.blue : lanes.black;
    const b = batch(s);
    b.board(route.at(s-42,route.at(s-42).width*.5-1.3),atlas.forks[i],
      i ? 4.45 : 5.94,i ? 1.43 : 1.92,1.21);
    if (i) b.board(route.at(s+86,route.at(s+86,0,plan).width*.5+1.2,plan),
      atlas.names[7],3.71,1.22,1.08);
    for (let k=0;k<3;k++) {
      const v = s + 22 + k * 8;
      b.feather(route.at(v,route.at(v,0,plan).width*.5+.74,plan),
        1,atlas.pennants[i+1],1.13);
    }
  }
  for (const [lane,first,last,kind] of [['main',29,4660,0],['black',1545,2125,1],['blue',2910,3865,2]]) {
    const plan = lanes[lane];
    for (let s=first;s<last;) {
      const p = route.at(s,0,plan);
      const turn = route.at(min(last,s+33/p.scale),0,plan).yaw-p.yaw;
      const merge = min(abs(s-1530),abs(s-2130),abs(s-2895),abs(s-3870));
      for (const side of [-1,1]) {
        if (s>=4233 && s<=4329) continue;
        if (merge<90 && ((side===1 && !kind) || (side===-1 && kind))) continue;
        if (lane==='black' && challengeBoards.some(([pos,dir])=>dir===side && abs(s-pos)<10)) continue;
        const b = batch(s);
        const p1 = route.at(s,side*(p.width*.5+1.7),plan);
        b.marker(p1,side,atlas.markers[kind],colors[kind],1.07);
        if (side*turn < -.272 && merge>91) {
          b.post(p1,2.63,.073,colors[kind],true);
          b.plate(p1,atlas.arrows[kind],2.28,1.02,1.39,turn<0);
        }
      }
      s += (abs(turn)>.24 || kind===1 ? 22.5 : 35) / p.scale;
    }
    for (const [a,b,side] of route.fences[lane]) net(batch(a),route,plan,a,b,side);
  }
  for (const [id,b] of batches) {
    const group = new T.Group();
    group.name = '赛会设施 · ' + id;
    b.finish(group,kit);
    parent.add(group);
    const bounds = new T.Box3().setFromObject(group);
    groups.push({group,bounds});
  }
  return camera => {
    cloth.time.value = env.time;
    for (const {group,bounds} of groups) group.visible = bounds.distanceToPoint(camera.position) < 875;
  };
}
