import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const tau = Math.PI * 2, up = new T.Vector3(0, 1, 0);
const sphere = new T.SphereGeometry(1, 14, 9), smallSphere = new T.SphereGeometry(1, 7, 5);
const primateSphere = new T.SphereGeometry(1, 16, 12), facet = new T.IcosahedronGeometry(1, 1);
export const sides = [-1, 1];

// Shapes are authored in metres in each joint's local frame (+Z is forward).
// Keep a single vertex-coloured batch per joint, including the distant copies.
export function sculpt({distant = false, primate = false} = {}) {
  const parts = new Map();
  const eggShape = primate ? primateSphere : distant ? smallSphere : sphere;
  const variation = primate ? .05 : .03;
  function add(part, geometry, color) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    g.deleteAttribute('uv');
    if (!g.hasAttribute('color')) tintGeometry(g,color);
    if (!parts.has(part)) parts.set(part, []);
    parts.get(part).push(g);
  }
  function tintGeometry(g,color) {
    const {r, g: green, b} = new T.Color(color), pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const shade = 1 - variation + variation * Math.sin(pos.getX(i)*29 + pos.getY(i)*43 + pos.getZ(i)*37);
      colors[i*3] = r * shade;
      colors[i*3+1] = green * shade;
      colors[i*3+2] = b * shade;
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
  }
  function solid(shape, part, color, position, size, rotation = [0,0,0]) {
    const g = shape.clone().scale(...size);
    g.rotateX(rotation[0]).rotateY(rotation[1]).rotateZ(rotation[2]).translate(...position);
    add(part, g, color);
  }
  function surface(part, color, vertices, indices, doubleSided = false) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    if (doubleSided) {
      const back = g.clone();
      const faces = back.index.array;
      for (let i=0; i<faces.length; i+=3) [faces[i],faces[i+2]] = [faces[i+2],faces[i]];
      back.computeVertexNormals();
      add(part, back, color);
    }
    add(part, g, color);
  }
  // Rows from bottom to top: centre x/y/z, half-width, half-depth.
  // Open arcs give a garment an actual opening around the chest or legs.
  function shell(part, color, rows, {count=16, from=0, to=tau, folds=0, power=1}={}) {
    const n = distant ? Math.max(4, Math.ceil(count*.53)) : count;
    const closed = to-from >= tau-1e-6, stride = closed ? n : n+1;
    const vertices = [], indices = [];
    for (const [cx,y,cz,w,d] of rows) {
      for (let j=0; j<stride; j++) {
        const a=from+(to-from)*j/n, s=Math.sin(a), c=Math.cos(a);
        const ripple=1+folds*Math.cos(a*10+.45*y);
        vertices.push(cx+w*Math.sign(s)*Math.pow(Math.abs(s),power)*ripple, y,
          cz+d*Math.sign(c)*Math.pow(Math.abs(c),power)*ripple);
      }
    }
    for (let row=1; row<rows.length; row++) for (let j=0; j<n; j++) {
      const a=(row-1)*stride+j, b=(row-1)*stride+(j+1)%stride;
      indices.push(a,b,b+stride,a,b+stride,a+stride);
    }
    if (closed) {
      for (const row of [0,rows.length-1]) {
        const center=vertices.length/3;
        vertices.push(...rows[row].slice(0,3));
        for(let j=0;j<n;j++) {
          const a=row*stride+j,b=row*stride+(j+1)%stride;
          if (row) indices.push(center,a,b);
          else indices.push(center,b,a);
        }
      }
    }
    surface(part,color,vertices,indices,!closed);
  }
  // Sweep two edges and a raised centre ridge through arbitrary 3D stations.
  function ribbon(part, color, sections, ridge=.006) {
    const vertices=[],indices=[];
    for (const [left,right] of sections) {
      vertices.push(...left,(left[0]+right[0])/2,(left[1]+right[1])/2,(left[2]+right[2])/2+ridge,...right);
    }
    for (let j=0;j<sections.length-1;j++) for (let i=0;i<2;i++) {
      const a=j*3+i; indices.push(a,a+3,a+1,a+1,a+3,a+4);
    }
    surface(part,color,vertices,indices,true);
  }
  function tube(part,color,points,r,segments=10) {
    const path = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    add(part,new T.TubeGeometry(path,distant?Math.max(3,Math.ceil(segments/2)):segments,r,distant?4:7,false),color);
  }
  function rod(part,color,start,end,bottom,top=bottom) {
    const a=new T.Vector3(...start),b=new T.Vector3(...end),axis=b.clone().sub(a);
    const g=new T.CylinderGeometry(top,bottom,axis.length(),distant?6:12);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,axis.normalize()));
    g.translate(...a.lerp(b,.5)); add(part,g,color);
  }
  return {
    distant, shell, ribbon, tube, rod, add,
    egg: (...args)=>solid(eggShape,...args),
    plate: (...args)=>solid(facet,...args),
    finish() {
      return Object.fromEntries([...parts].map(([part,pieces])=>{
        const geometry=mergeGeometries(pieces);
        for (const piece of pieces) piece.dispose();
        return [part,geometry];
      }));
    },
  };
}

// Cuffed trouser legs, articulated boots and curled hands share the walker's
// knee, ankle, elbow and palm pivots. Shoulder, sleeve and bracer vary by suit.
export function limbs({shell,egg,tube,distant}, { sleeve, forearm=sleeve, trousers, boot, sole, skin, cuff }) {
  for (const s of sides) {
    shell('arm'+s,sleeve,[[s*.043,-.288,0,.049,.052],[s*.037,-.216,.004,.061,.065],
      [s*.026,-.132,.008,.078,.084],[s*.014,-.057,-.004,.084,.088],[0,.012,-.005,.060,.069]]);
    shell('elbow'+s,forearm,[[0,-.245,0,.038,.041],[0,-.183,.004,.043,.05],[0,-.080,.009,.061,.067],[0,-.009,0,.054,.058]]);
    shell('leg'+s,trousers,[[0,-.425,0,.061,.068],[0,-.344,.002,.077,.084],
      [s*.005,-.174,-.005,.095,.107],[0,-.035,0,.095,.101],[0,.014,0,.074,.081]],{folds:.035});
    shell('shin'+s,boot,[[0,-.420,-.01,.058,.062],[0,-.32,-.015,.060,.069],
      [0,-.19,-.02,.078,.087],[0,-.083,0,.078,.082],[0,-.012,.008,.065,.075]]);
    shell('shin'+s,cuff,[[0,-.106,0,.080,.085],[0,-.081,0,.081,.086]]);
    shell('foot'+s,sole,[[0,-.080,.048,.070,.136],[0,-.065,.050,.075,.145]],{power:.74});
    shell('foot'+s,boot,[[0,-.064,.049,.074,.142],[0,-.044,.055,.073,.136],
      [0,-.018,.025,.068,.103],[0,.024,-.010,.058,.061]],{power:.82});
    shell('hand'+s,skin,[[0,-.110,.011,.028,.027],[0,-.079,.009,.045,.038],
      [0,-.041,0,.044,.038],[0,-.010,0,.036,.034]]);
    egg('hand'+s,skin,[-s*.033,-.052,.028],[.018,.039,.017],[.32,0,-s*.18]);
    if (!distant) for(let i=0;i<3;i++){
      const y=-.060-i*.015;
      tube('hand'+s,skin,[[s*.039,y,0],[s*.030,y-.009,.028],[s*.007,y-.008,.036]],.008,5);
    }
  }
}
