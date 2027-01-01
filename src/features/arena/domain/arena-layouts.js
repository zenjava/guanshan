// Local metres relative to the same hillside as the village recreation field.
// A single plan drives the selection thumbnails, meshes, AI and ballistics.
export const WORLD='world';
export const WORLD_OPPONENTS=499;
export const HEAVEN='heaven';
export const HEAVEN_OPPONENTS=999;
export const MATCH_SIZES=[8,12,16,31,63,99,WORLD_OPPONENTS,HEAVEN_OPPONENTS];
export const MATCH_RULES = {
  standard: { name: '标准' },
  'infinite-health': { name: '无限血', infiniteHealth: true },
  'infinite-health-ammo': { name: '无限血、无限子弹', infiniteHealth: true, infiniteAmmo: true },
};
export const CLASSIC='meadow';
export const arenas=[
  {id:CLASSIC,name:'山田演武场',tag:'经典',hint:'田埂、石垛与木障，适合近距离交锋。',wide:19,deep:22,max:16,ink:'#a7c785',paper:'#223e33',spawn:17.85},
  {id:'alleys',name:'赤砖古巷',tag:'巷战',hint:'绕过照壁，在四座合院、十字街与长巷间穿插。',wide:46,deep:44,max:99,ink:'#f1ae7a',paper:'#51352d',spawn:37.5},
  {id:'wharf',name:'山海货场',tag:'远射',hint:'穿过集装箱通道，沿装卸场两侧绕到龙门吊后方。',wide:60,deep:52,max:99,ink:'#89c9e1',paper:'#243e4d',spawn:45.5},
  {id:HEAVEN,name:'天庭 · 南天门',tag:'千人',hint:'从南天门穿过云上天宫。持枪天兵、持弓天兵、镇门天将和 15 位天庭神仙守在各处。',wide:96,deep:102,max:HEAVEN_OPPONENTS,spawn:91,ink:'#f7d38c',paper:'#3e5d73'},
];
export const heavenHalls={gate:73,throne:-72,hallX:54,hallZ:-25,towerX:52,towerZ:29};
const world={id:WORLD,name:'观山村全图',hint:'在观山村的原有地形上与 499 名 AI 对战。',max:WORLD_OPPONENTS,spawn:arenas[0].spawn,blocks:[]};
export const mapFor=id=>id===WORLD?world:arenas.find(m=>m.id===id)||arenas[0];
export function matchOptions(id,count){
  const n=MATCH_SIZES.includes(count)?count:8,plan=mapFor(id);
  if(n===HEAVEN_OPPONENTS)return {n,map:HEAVEN};
  if(n===WORLD_OPPONENTS)return {n,map:WORLD};
  if(id===HEAVEN)return {n,map:n<=arenas[0].max?CLASSIC:arenas[1].id};
  return {n,map:id===WORLD||n>plan.max?arenas[1].id:plan.id};
}
export function matchHash(map,n,dragon){
  const name=dragon?'dragon-arena':'arena';
  if(map===CLASSIC)return '#'+name+(dragon&&n===8?'':'-'+n);
  return '#'+name+'-'+map+'-'+(n>16?n+1:n);
}
export function directMatch(key){
  const m=/^(dragon-)?arena(?:-(alleys|wharf|world|heaven))?(?:-(8|12|16|32|64|100|500|1000))?$/.exec(key);
  if(!m)return null;
  const size=Number(m[3]||(m[2]===HEAVEN?1000:8));
  return {...matchOptions(m[2],size>16?size-1:size),dragon:!!m[1]};
}

function alleys(put){
  // Broken perimeter blocks and two offset entrances per courtyard.
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const add=(kind,u,v,w,d,h)=>put(kind,sx*u,sz*v,w,d,h);
    add('house',24,29,17,6.4,5.2);
    add('house',sx===sz?11:37,17,5.6,13,4.5);
    add('brick',sx===sz?36:12,20.5,1.05,11,2.6);
    add('brick',sx===sz?34:14,10.2,5,.8,2.3);
    add('brick',19,7.7,10,.85,2.25);
    add('house',32.5,6,7,4.5,3.95);
    add('well',24,17.3,2.4,2.4,1.03);
    add('stones',sx===sz?18:30,22,4.5,1,1.13);
    add('cases',sx===sz?32:17,13,2.2,1.4,1.46);
    add('brick',sx===sz?9:37,34.2,6.4,.85,2.2);
    add('stones',23,36,5.8,1,1.1);
    add('brick',sx===sz?5.3:5.7,16,1,6,2.46);
    add('cases',41.8,sz===sx?23:15,1.7,4.5,1.45);
    add('stones',sx===sz?15:24,2,4.2,.98,1.18);
  }
  put('brick',0,8,6.65,1.05,2.64);
  put('brick',-1,-8,7.2,1.05,2.64);
  put('well',0,0,3.6,3.6,1.15);
  put('cases',-6,-1,2.1,1.6,1.14);
  put('cases',7,2,2.8,1.7,1.14);
  put('stones',-4,29.3,3.85,.9,1.06);
  put('cases',5.2,27.8,2,2,1.16);
  put('stones',3.3,-28,4.55,.95,1.15);
  put('brick',-5,-29,4,.75,2.05);
}
function wharf(put){
  for(const side of [-1,1]){
    // Three long freight lanes with staggered cross-aisles.
    for(let j=0;j<4;j++){
      const z=-34+j*22,odd=(j+(side>0?1:0))%2;
      put('cargo',side*48,z,2.55,12.2,odd?5.2:2.6);
      put('cargo',side*38,z+(odd?-3.6:3.6),12.2,2.55,odd?2.6:5.2);
      put('cargo',side*25,z+(odd?4:-2),2.55,12.2,odd?2.6:5.2);
      put('cargo',side*14,z+(odd?5:-6),12.2,2.55,odd?2.6:5.2);
      put('cargo',side*9,z+(odd?-3.7:3),2.55,6.1,2.6);
      put('cases',side*(odd?33:39),z+(odd?4:-3),3.5,2.35,odd?1.17:2.26);
      put('concrete',side*53,z+(odd?7:-5),1.15,5.4,1.16);
      put('concrete',side*18,z+(odd?-3:4),3.9,1.16,1.16);
    }
    put('hangar',side*39,42,15,7,6.2);
    put('hangar',side*19,-44,13,7.2,5.45);
    put('cargo',side*15,39,12.2,2.55,2.6);
    put('cases',side*5.2,35.3,3.1,2.2,1.18);
    put('concrete',side*6.4,-34,1.2,7,1.3);
    for(const z of [-16,16])put('pier',side*30,z,2.4,2.4,8.2);
  }
  put('concrete',0,16.8,6,1.2,1.28);
  put('cargo',-3.5,6,2.55,12.2,2.6);
  put('cargo',4.1,-4,2.55,12.2,2.6);
  put('cases',0,-15,4,1.85,2.28);
  put('cargo',0,-27,12.2,2.55,5.2);
}
function heaven(put){
  const {gate,throne,hallX,hallZ,towerX,towerZ}=heavenHalls;
  put('palace',0,throne,36,16,11);
  put('roof',0,throne,43,23,22,10.5);
  put('roof',0,gate,24,8.4,16.5,9.2);
  for(const s of [-1,1]){
    put('pillar',s*8.1,gate,1.8,1.8,11.2);
    put('pillar',s*15.8,gate,1.55,1.55,7.6);
    put('roof',s*12.13,gate,11,6.3,11,6.4);
    put('palace',s*hallX,hallZ,10.5,19.2,7);
    put('roof',s*hallX,hallZ,15.3,24.5,15,7);
    put('palace',s*towerX,towerZ,10,10,6.8);
    put('roof',s*towerX,towerZ,15,15,25,6.8);
    for(const v of [-56,-19,17,51]){
      put('balustrade',s*15.6,v,6.2,1,1.24);
      put('balustrade',s*34.4,v+7,1,8.3,1.24);
      put('balustrade',s*74,v,9.2,1,1.24);
    }
    for(const v of [-46,-3,43,67])put('lantern',s*12.3,v,1.1,1.1,5.2);
  }
}
const layouts={alleys,wharf,[HEAVEN]:heaven};
for(const plan of arenas.slice(1)){
  plan.blocks=[];
  layouts[plan.id]((kind,u,v,w,d,h,bottom=0)=>plan.blocks.push({kind,u,v,w,d,h,bottom}));
}
