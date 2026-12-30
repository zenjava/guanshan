export const kingRoute='dragon-king';
export const court=[
 {id:'king',name:'澜衡',title:'青潭龙王',x:0,y:1.12,z:-12.69,face:5.13,lines:[
   '五千米深处，难得有人来访。请看我掌中的潮生珠。',
   '它随潭上的风雨明灭。你若见水面泛起金鳞，便是这颗珠子在换气。',
   '出了含珠殿，循地上的星纹向前，两座盘龙柱之间就是归路。']},
 {id:'turtle',name:'沧砚',title:'龟丞相',x:-2.93,y:1.12,z:-10.66,face:3.21,yaw:.42,lines:[
   '这卷水志从山泉记到潭底，整整写了八百年。','想看龙宫全景，再点一次「龙宫」，便能俯看七重飞檐。']},
 {id:'lady',name:'绡月',title:'奉珠使',x:2.93,y:1.12,z:-10.66,face:3.08,yaw:-.42,lines:[
   '珠光落在袖底，会绣成一尾鱼。','今夜轮到我掌灯。请慢行，别惊着檐下的小鱼。']},
 ...[-1,1].flatMap(s=>[
   {id:s<0?'fan':'flute',name:s<0?'青蘅':'朱汐',title:s<0?'执扇侍者':'司乐侍者',x:s*5.92,y:.05,z:-3.55,face:2.01,yaw:-s*.58,
     lines:s<0?['过了玉阶就是含珠殿。','向前游近龙座，就能听龙王说起潮生珠。']:['水里听见的笛声，传到潭上就是风。','瞧，殿前的星盘连着十二道水脉。']},
   {id:s<0?'shrimp':'crab',name:s<0?'赤翎':'横岳',title:s<0?'巡庭虾兵':'镇阙蟹将',x:s*4.11,y:0,z:6.47,face:2.34,yaw:-s*.34,
     lines:s<0?['奉命迎客，穿过双龙阙便是星潮庭。','进殿请走中间，两侧有盘龙柱。']:['看清脚下的金线，那条路通往龙宫正殿。','需要回去时，点「码头」即可。']},
 ]),
];
export function nearbyCourt(x,y,z){
  let best=Infinity,who=null;
  for(const person of court){
    const d=(x-person.x)**2+(y-person.face)**2+(z-person.z)**2;
    const king=person.id==='king';
    if(d<best&&d<(king?7.44:4.5)**2&&(!king||z>person.z)){
      who=person;best=d;
    }
  }
  return who;
}
