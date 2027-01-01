import {advanceLife,life,decompose} from '../../ecology/domain/life.js';
import {foodWeb} from '../../ecology/domain/food-web.js';
import {islands,random,clamp} from './geography.js';
const list=[
 ['蓝鲸','whale',27,0x597e99,'磷虾',2],['虎鲸','orca',7.2,0x172531,'海豹 海狮 三文鱼',3],
 ['抹香鲸','sperm',15,0x586670,'大王乌贼 章鱼',2],['海豹','seal',1.7,0x968d82,'三文鱼 沙丁鱼'],
 ['海狮','lion',2.2,0x855137,'三文鱼 章鱼'],['海牛','manatee',3.1,0x738a80,''],
 ['海马','horse',.14,0xffb53a,'虾',9,true],['海豚','dolphin',2.7,0x599fbd,'沙丁鱼 虾'],
 ['生蚝','oyster',.14,0xa89a82,'',12],['扇贝','shell',.15,0xff9674,'',12],['鲍鱼','shell',.18,0x6bccc2,'',12],
 ['宝螺','shell',.075,0xcf79ac,'',9],['热带鱼','fish',.26,0x2ebdeb,'虾',18,true],
 ['三文鱼','fish',.76,0xc19181,'磷虾 沙丁鱼',12],['帝王蟹','crab',1.25,0xba3c2a,'扇贝 生蚝'],
 ['螃蟹','crab',.18,0xf3723e,'虾 扇贝'],['龙虾','lobster',.42,0xb95042,'虾 生蚝'],
 ['沙丁鱼','fish',.21,0x85c6d4,'',42],['虾','shrimp',.13,0xffc1b0,'',32],['磷虾','shrimp',.05,0xf28a6a,'',38],
 ['章鱼','octopus',1.1,0xc36b4c,'螃蟹 龙虾 扇贝'],['大王乌贼','squid',10,0xc36557,'三文鱼 沙丁鱼',4],
 ['虎鲨','shark',4,0x79909a,'海豹 章鱼'],['大白鲨','shark',5,0x536e80,'海狮 海豹 三文鱼'],
 ['鲸鲨','shark',10,0x41778a,'磷虾 虾'],['小丑鱼','clown',.095,0xff762a,'虾',14,true],
 ['海葵','anemone',.32,0xe988b0,'虾',8,true],['海胆','urchin',.14,0x513961,'',10,true],
 ['深海端足虫','shrimp',.07,0xd6ac8b,'',18]
];
export const species=list.map(([name,form,size,color,diet,count=6,reef=false])=>({name,form,size,color,partner:({小丑鱼:'海葵',海葵:'小丑鱼'})[name],prey:diet?diet.split(' '):[],count,reef,span:900+size*130}));
export function ecosystem(){
  const rng=random(1337),web=foodWeb(species,rng);
  const animalRng=random(573);
  const habitats=islands.map(o=>{
    const capacity=Math.round(o.scale*.11),animals=Math.round(capacity*.5);
    const birds=Array.from({length:animals},()=>life(1800,animalRng()*1450));
    return {name:o.name,water:.5,plants:.6,animals,capacity,birds};
  });
  let elapsed=0;
  function update(dt,sky){
    elapsed+=dt;
    while(elapsed>=1){
      elapsed--;web.tick(1,19+sky.temperature*.21+sky.solar*4,sky.solar);
      for(const h of habitats){
        h.water=clamp(h.water+.009*sky.rain+.00051*(1-h.water)-.00021*sky.solar-.00015*h.plants);
        h.plants=clamp(h.plants+.0012*(h.water+.25*sky.solar-h.plants)-.00007*h.animals/h.capacity);
        const limit=Math.round(h.capacity*h.plants),newborn=[];
        for(const b of h.birds){
          if(b.dead){decompose(b,1,35);continue}
          const stress=Math.max(0,.26-h.water)+Math.max(0,h.animals-limit)/h.capacity;
          if(advanceLife(b,1,.008+.009*h.plants,stress,animalRng)&&h.animals+newborn.length<limit)
            newborn.push(life(1800));
        }
        h.birds=h.birds.filter(b=>b.decay<1).concat(newborn);
        h.animals=h.birds.filter(b=>!b.dead).length;
        if(!h.animals&&limit>1&&animalRng()<.01){h.birds.push(life(1800,580));h.animals++}
      }
    }
  }
  return {web,habitats,update};
}
