import { Group } from 'three';
import { palaceMaterials } from '../../sky/rendering/sky-palace-art.js';
import { createHalls } from '../../sky/rendering/sky-palace-halls.js';
import { workshop } from '../../sky/rendering/sky-palace-mesh.js';
import { createCloudSea } from '../../sky/rendering/sky-aether.js';
import { heavenHalls } from '../domain/arena-layouts.js';

const marble = 0xe8e2d1, jade = 0x398182, gold = 0xf4be53, stone = 0x9fadb1;

export function buildHeaven(scene,x,y,z,plan) {
  const p=workshop(scene,palaceMaterials());
  const {wide:w,deep:d}=plan;
  p.place(x,y,z,0,()=>{
    p.box(0,-4.6,0,2*w+1.6,8.4,2*d+1.6,stone);
    p.box(0,-.38,0,2*w+1.9,.68,2*d+1.9,marble);
    const start=scene.children.length;
    for(let u=-w;u<w;u+=4)for(let v=-d;v<d;v+=4){
      const a=Math.min(4,w-u),b=Math.min(4,d-v);
      const axis=Math.abs(u+a/2)<6, cross=Math.abs(v+b/2)<4;
      const tone=axis||cross?0xf5e6bf:(u+v)%8===0?0xc1d9d8:0xd6e3df;
      p.face([u,0,v+b],[u+a,0,v+b],[u+a,0,v],[u,0,v],tone,1,'paving');
    }
    p.finish('天庭 · 云上广场',false);
    for(const mesh of scene.children.slice(start))mesh.userData.arenaGround=true;
    const halls=createHalls(p,{block(){}},heavenHalls);
    for(const {kind,u,v,w,d,h} of plan.blocks){
      if(kind==='lantern')p.place(u,0,v,0,()=>{
        p.shaft(0,0,0,.32,.52,.48,marble,8);
        p.shaft(0,0,.32,4.39,.23,.17,jade,8);
        p.shaft(0,0,4.38,4.64,.22,.58,gold,8);
        halls.lamp(0,4.36,0,.91);
        halls.finial(0,4.62,0,.25,false);
      });
      if(kind==='balustrade')p.place(u,0,v,w<d?Math.PI/2:0,()=>rail(p,Math.max(w,d),h));
    }
    for(const [u,v,length,angle] of [[0,-d,w*2,0],[0,d,w*2,0],[-w,0,d*2,Math.PI/2],[w,0,d*2,Math.PI/2]]){
      p.place(u,0,v,angle,()=>{
        for(let k=-length/2+2;k<length/2;k+=4)p.place(k,0,0,0,()=>rail(p,4,1.29));
      });
    }
    p.finish('天庭 · 玉栏灯柱');
  });

  const sky=new Group();
  sky.position.set(x,y,z);
  scene.add(sky);
  return createCloudSea(sky,(bank,rand)=>{
    for(const [radius,altitude,width,height,count] of [[127,-31,72,22,24],[385,-50,178,58,20]]){
      for(let i=0;i<count;i++){
        const a=2*Math.PI*(i+rand()*.55)/count, r=radius+rand()*width*.44;
        bank(Math.cos(a)*r,altitude-rand()*height*.27,Math.sin(a)*r,width,height,5,1.5);
      }
    }
  });
}

function rail(p,length,h) {
  p.box(0,.13,0,length,.26,.84,stone);
  p.box(0,.37,0,length,.18,.58,marble);
  p.box(0,h-.13,0,length,.24,.54,marble);
  p.box(0,h-.025,0,length,.05,.58,gold);
  for(let x=-length/2+.43;x<length/2-.13;x+=.88)
    p.shaft(x,0,.42,h-.24,.135,.103,marble,6);
}
