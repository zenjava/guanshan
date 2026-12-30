import * as T from 'three';
import {tiles} from '../../graphics/surfaces.js';
import {kit,painted,randFor,tint} from './statues/mesh.js';

// The outer portal is visible from the forest. Nested ribs continue into
// the rock, falling into shadow before the entrance to the playable shaft.
export function arch(tile){
  const dark=kit(),stone=kit(),timber=kit(),metal=kit(),light=kit(),soil=kit();
  const {sin,cos,PI}=Math;
  const {group}=tile;
  const seed=randFor(555);
  const bank=0xb5ae9f;
  for(const side of [-1,1]){
    for(let i=0;i<44;i++){
      const v=seed()*17-11,u=side*(5.4+seed()*8.7),r=1.34+seed()*3.41;
      stone.rock(u,seed()*7.4,v,r*.65,r*1.44,r,tint(bank,seed()*.49+.58),
        [.297*seed(),seed(),seed()*.8],1);
    }
  }
  for(let i=0;i<79;i++){
    const x=seed()*23-11.5,r=1.8+seed()*3.21;
    stone.rock(x,9.36+seed()*5.8,-seed()*15+2,r,r*.79,r*1.22,
      tint(bank,seed()*.53+.62),[0,.1+seed(),seed()-.5],1);
  }
  for(let i=0;i<=16;i++){
    const t=i*PI/16;
    stone.block(Math.cos(t)*4.73,2.2+Math.sin(t)*4.73,3.97,1.49,.936,1.67,tint(0xc1bfb7,seed()*.25+.71),[0,0,t]);
  }
  for(const a of [-1,1]){
    for(let i=0;i<3;i++)stone.block(a*4.73,.362+i*.747,3.97,1.48,.72,1.71,0xb4ada3);
    for(let j=-9;j<=5;j+=1.2)stone.block(a*4.14,1.13,j,1.2,2.53,1.21,0x7b7268);
    for(let z=4.84;z<16;z+=2.4){
      soil.rock(a*(3.72+seed()*.55),.24,z,.4+seed()*.36,.47,.61,0x837560,.62,1);
    }
    for(const z of [5.6,10.1,14.2]){
      const x=a*(z===5.6?4.06:3.26);
      stone.block(x,.39,z,.53,.94,.53,0x827b6f);
      stone.block(x,.79,z,.69,.17,.69,0xad9c80);
      metal.block(x,1.07,z,.34,.56,.33,0x423524);
      light.block(x,1.13,z,.39,.41,.39,0xffe3a0);
      metal.block(x,1.39,z,.56,.14,.56,0x312b21);
      for(const c of [-.202,.202])for(const b of [-.202,.202])
        metal.pole([x+c,.86,z+b],[x+c,1.37,z+b],.025,0x392b1c,6);
    }
  }
  for(let z=3;z>-9;z-=2.62){
    const c=tint(0x694634,Math.max(.12,(z+7)*.112));
    for(const a of [-1,1]){
      timber.pole([a*3.28,0,z],[a*3.09,4.4,z],.154,c);
      timber.pole([a*3.16,3.22,z],[a*2.21,4.35,z],.129,c);
      light.block(a*3,2.6,z,.21,.34,.21,0xe59140);
    }
    timber.block(0,4.4,z,6.64,.33,.33,c);
  }
  dark.block(0,2.98,-6.6,8.96,7,.36,0x0a0c0f);
  stone.sheet(32,9,(u,v)=>[3.81*cos(PI*u),2.5+3.72*sin(PI*u),3.5-v*10],
    (u,v)=>tint(bank,.58*(1-v)+.01),false,[3,3]);
  for(let i=0;i<38;i++)for(let u=-2;u<3;u++){
    const z=16-i*.555,w=1.14;
    stone.block(w*u,.016+seed()*.012,z,w-.024,.067,.544,tint(0xa89983,Math.max(.04,.55+.18*seed()+.4*Math.min(1,z*.13))));
  }
  stone.make(painted({map:tiles.rock,normalMap:tiles['rock-n']}),'岩门 · 花岗岩',group);
  timber.make(painted(),'石门 · 支架',group);
  soil.make(painted(),'石门 · 碎石',group);
  metal.make(painted({metalness:.44}),'铜灯',group);
  dark.make(new T.MeshBasicMaterial({vertexColors:true}),'岩门 · 暗道',group);
  light.make(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),'洞口 · 引路灯',group);
}
