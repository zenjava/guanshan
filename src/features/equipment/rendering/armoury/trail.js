import * as T from 'three';
import { erlangSpear } from '../../domain/forms.js';
import { thrustFrame, thrustIndex, thrusts } from '../../domain/erlang-sequence.js';

// A ruled surface sampled from the *actual* IK-limited grip and the moving
// tip. No extra emitters or per-frame objects while walking or shooting.
export function glint(scene) {
  const size = 14, positions = new Float32Array(size*6), colors = new Float32Array(size*8);
  const g = new T.BufferGeometry(), indices = [];
  for (let i=0; i<size-1; i++) {
    const j = i*2;
    indices.push(j,j+1,j+2,j+1,j+3,j+2);
  }
  g.setIndex(indices);
  g.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
  g.setAttribute('color',new T.BufferAttribute(colors,4).setUsage(T.DynamicDrawUsage));
  const m = new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    side:T.DoubleSide,forceSinglePass:true,toneMapped:false,
  });
  const ribbon = new T.Mesh(g,m);
  ribbon.frustumCulled = ribbon.visible = false;
  ribbon.name = '兵刃 · 余晖';
  scene.add(ribbon);
  const ages = new Float32Array(size), tip = new T.Vector3(), hilt = new T.Vector3();
  let count = 0, previous = 0, last = null;
  function clear() {
    ribbon.visible = false;
    count = previous = 0;
    last = null;
  }
  function update(dt, model, form, phase) {
    if (!form || phase < 0 || last !== form || phase < previous) clear();
    if (!form || phase < 0 || dt <= 0) return;
    const stage = form === erlangSpear ? thrustIndex(phase) : -1;
    if (stage >= 0 && stage !== thrustIndex(previous)) count = 0;
    last = form;
    previous = phase;
    while (count && ages[count-1]+dt > .136) count--;
    for (let i=0;i<count;i++) ages[i]+=dt;
    const beat = thrusts[stage], frame = beat ? thrustFrame(phase) : 0;
    const active = beat ? frame >= beat.contact - (stage === 3 ? 15 : 10) &&
      frame <= beat.contact + 5 : phase > .19 && phase < .82;
    if (active) {
      model.updateWorldMatrix(true,false);
      hilt.setFromMatrixPosition(model.matrixWorld);
      if (model.userData.tip) tip.copy(model.userData.tip);
      else tip.set(0,0,form.tip);
      tip.applyMatrix4(model.matrixWorld);
      hilt.lerp(tip,beat ? .69 : form.id==='liuxing' ? .88 : .57);
      if (count && Math.hypot(tip.x-positions[3],tip.y-positions[4],tip.z-positions[5])>3) count = 0;
      positions.copyWithin(6,0,(size-1)*6);
      ages.copyWithin(1,0,size-1);
      ages[0]=0;
      hilt.toArray(positions);tip.toArray(positions,3);
      count = Math.min(size,count+1);
    }
    ribbon.visible = count>1;
    if (!ribbon.visible) return;
    m.color.setHex(beat?.color ?? form.color);
    for (let i=0;i<count;i++) {
      const f = i===count-1 ? 0 : Math.pow(1-ages[i]/.136,1.55)*.69;
      const k=i*8;
      colors[k]=colors[k+1]=colors[k+2]=colors[k+4]=colors[k+5]=colors[k+6]=1;
      colors[k+3]=0;colors[k+7]=f;
    }
    g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true;
    g.setDrawRange(0,6*(count-1));
  }
  return {clear,update,dispose(){ribbon.removeFromParent();g.dispose();m.dispose()}};
}
