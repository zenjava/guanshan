import {waterPass} from '../../../world/graphics/underwater.js';
import * as T from 'three';
import {vessel} from './shipyard.js';
import {group,ball,box,rod,bake} from './models.js';
import {oceanSurface} from '../../../world/ocean/rendering/surface.js';
import {islandEcology} from './island-ecology.js';
import {shoreline} from './shore-life.js';
import {fleetView} from './fleet-view.js';
import {marineLife} from './marine.js';
import {extension,clamp,random} from '../../../world/ocean/domain/geography.js';
export function oceanView(scene,geo,waves,eco,fleet,air){
  const root=group(scene);
  root.name='观山 · 东南外海';root.visible=false;
  const surface=oceanSurface(root,geo,waves,air),beach=shoreline(root,geo,waves);
  const islands=islandEcology(root,geo,eco);
  const fleetTick=fleetView(root,fleet,waves),fauna=marineLife(root,eco,geo,waves);
  const destination=group(root);
  const beacon=new T.MeshBasicMaterial({color:0xffd479,side:T.DoubleSide});
  const ring=new T.Mesh(new T.RingGeometry(29,32,48),beacon);
  ring.rotation.x=-Math.PI/2;
  const pole=new T.Mesh(new T.CylinderGeometry(1.4,1.4,72,8),beacon);
  pole.position.y=36;
  destination.add(ring,pole);
  const boat=group(root),berth=new T.Vector3(),board=group(root),tackle=group(root);
  ball(board,0xffb23f,0,0,0,.8,.18,3.25);box(board,0xf6fffd,0,.078,0,.15,.026,2.1);
  rod(tackle,0x945021,[0,1.1,0],[1.38,2.65,3],.036);
  rod(tackle,0xe7efe8,[1.38,2.65,3],[2,.1,6],.01);ball(tackle,0xf34713,2,.1,6,.12,.24,.12);
  bake(tackle);
  const mist=new T.Mesh(new T.SphereGeometry(115,32,20),new T.MeshBasicMaterial({side:T.BackSide,fog:false}));
  root.add(mist);
  const lamp=new T.SpotLight(0xe9faff,380,70,.68,.55,1.4);root.add(lamp,lamp.target);
  const pass=waterPass(scene,root),rng=random(328);
  const dustGeo=new T.BufferGeometry(),pts=new Float32Array(900*3);
  for(let i=0;i<pts.length;i++)pts[i]=rng()*16-8;
  dustGeo.setAttribute('position',new T.BufferAttribute(pts,3));
  const dust=new T.Points(dustGeo,new T.ShaderMaterial({
    uniforms:{time:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float time;varying float strength;void main(){
      vec3 d=mod(position-cameraPosition+vec3(time*.052,time*.023,.06*sin(time*.4+position.y))+8.,16.)-8.;
      vec4 v=viewMatrix*vec4(cameraPosition+d,1.);
      gl_Position=projectionMatrix*v;gl_PointSize=clamp(7./max(.4,-v.z),1.,6.);
      strength=(1.-smoothstep(1.,8.,length(d)))*.19*smoothstep(.3,1.,length(d));}`,
    fragmentShader:`varying float strength;void main(){gl_FragColor=vec4(.66,.94,1.,strength*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5))));}`
  }));
  dust.frustumCulled=false;root.add(dust);
  let lastTime=0;
  function update(t,camera,walker,s){
    const dt=Math.min(.15,t-lastTime);lastTime=t;
    const p=walker.position,target=s.navigation?.target;
    destination.visible=!!target;
    if(target)destination.position.set(target.x,waves.state.mean+2,target.z);
    root.visible=true;fleetTick(t,camera);surface(camera);beach.update(t,p,s.mode==='walk'&&!walker.airborne&&!walker.flying);
    const depth=(fleet.mission?.follow||extension(p.x,p.z))?Math.max(0,waves.state.mean-camera.position.y):0;
    fauna(p,camera,t,depth);
    dust.visible=depth>.45&&depth<65;dust.material.uniforms.time.value=t;
    pass.camera=camera;pass.depth=depth;pass.time=t;pass.day=1-air.uNight.value;
    islands.activate(t,camera);
    mist.visible=depth>.45;lamp.visible=depth>20;
    if(mist.visible){
      mist.position.copy(camera.position);
      mist.material.color.set(0x177f97).multiplyScalar(.025+.9*Math.exp(-depth*.018));
      scene.fog.color.copy(mist.material.color);scene.fog.density=.028;
      lamp.position.copy(camera.position);camera.getWorldDirection(lamp.target.position).multiplyScalar(15).add(lamp.position);
    }
    boat.visible=s.mode==='boat';board.visible=s.mode==='surf';
    if(boat.visible||board.visible){
      const m=boat.visible?boat:board,w=waves.sample(p.x,p.z);
      if(boat.visible){
        if(!boat.children.length)boat.add(vessel(6));
        // The visitor stands on the aft teak deck. Pitch about the same
        // contact point so feet and tackle stay attached as the hull rolls.
        const ease=1-Math.exp(-dt*1.1);
        const pitch=clamp(w.dz*.18,-.07,.07),roll=clamp(-w.dx*.18,-.07,.07);
        m.rotation.set(m.rotation.x+(pitch-m.rotation.x)*ease,s.angle,m.rotation.z+(roll-m.rotation.z)*ease,'ZXY');
        m.position.copy(p).sub(berth.set(0,1.94,-9.22).applyQuaternion(m.quaternion));
      }else{
        m.position.set(p.x,w.y,p.z);
        m.rotation.set(clamp(w.dz,-.35,.35),s.angle,clamp(-w.dx,-.35,.35),'ZXY');
      }
    }
    tackle.visible=!!s.cast;
    if(tackle.visible){tackle.position.copy(p);tackle.rotation.y=s.angle+(boat.visible?2.38:0)}
  }
  return {root,beach,update,fauna:fauna.stats,forest:islands.stats};
}
