// Fish names are drawn from several freshwater systems. Habitat, scale,
// lure choices and deep forms belong to the game, not a local fauna survey.
export const bands=[
  {name:'芦苇浅湾',at:1.4,depth:4,light:0x7bd3bd},
  {name:'清水石滩',at:7,depth:14,light:0x69c8ce},
  {name:'悬崖上缘',at:26,depth:48,light:0x609fd7},
  {name:'碧蓝断层',at:73,depth:170,light:0x7494d7},
  {name:'幽光水层',at:460,depth:1400,light:0x9988eb},
  {name:'五千米深境',at:3900,depth:5000,light:0xe39e72},
];
export const lures=['谷物','水草','虫饵','虾饵','亮片','夜光'];
const entries=[
  ['鳑鲏',0,'中华鳑鲏 高体鳑鲏 斑条鱊 大鳍鱊 银色颌须鮈 麦穗鱼 青鳉 食蚊鱼 棒花鱼 福建棒花鱼',.21,.32,0x6199a9,0xe97c57,'群游'],
  ['彩鳍',0,'孔雀鱼 剑尾鱼 月光鱼 斑马鱼 红绿灯鱼 宝莲灯鱼 叉尾斗鱼 圆尾斗鱼 暹罗斗鱼 白云金丝鱼',.16,.29,0x308eb4,0xf64736,'群游'],
  ['鲤鲫',1,'鲤鱼 鲫鱼 银鲫 鲮鱼 麦瑞加拉鲮 黄尾鲴 银鲴 细鳞鲴 圆吻鲴 黑尾近红鲌',.68,.31,0xad8b48,0xd85d35,'巡游'],
  ['草食',1,'草鱼 青鱼 鲢鱼 鳙鱼 三角鲂 团头鲂 长春鳊 赤眼鳟 倒刺鲃 中华倒刺鲃',1.03,.29,0x789568,0xbe893e,'巡游'],
  ['溪流',2,'马口鱼 宽鳍鱲 长鳍鱲 白条鱼 贝氏䱗 鳤鱼 银飘鱼 似刺鳊鮈 华鳈 黑鳍鳈',.42,.22,0x6e97a7,0xe6a65b,'急游'],
  ['鳅类',2,'泥鳅 大鳞副泥鳅 大斑花鳅 中华花鳅 宜昌鳅 红唇薄鳅 紫薄鳅 长薄鳅 武昌副沙鳅 中华沙鳅',.35,.16,0x986636,0xedc684,'贴底'],
  ['捕食',3,'鳜鱼 大眼鳜 斑鳜 乌鳢 斑鳢 月鳢 沙塘鳢 河川沙塘鳢 大口黑鲈 尼罗罗非鱼',.82,.3,0x86855b,0x9f9a46,'伏击'],
  ['鲶类',3,'鲶鱼 南方大口鲶 斑点叉尾鮰 黄颡鱼 光泽黄颡鱼 瓦氏黄颡鱼 长吻鮠 乌苏里鮠 大鳍鳠 中华纹胸鮡',.95,.21,0x686745,0xb08a38,'贴底'],
  ['冷水',4,'虹鳟 褐鳟 细鳞鲑 哲罗鲑 溪红点鲑 北极红点鲑 白斑狗鱼 黑斑狗鱼 河鲈 梭鲈',1.19,.235,0x538d91,0xcb5951,'急游'],
  ['银鳞',4,'翘嘴鲌 蒙古鲌 达氏鲌 红鳍原鲌 青梢鲌 鳡鱼 飘鱼 似鳊 太湖新银鱼 大银鱼',.85,.26,0x6083a6,0xf1ac66,'巡游'],
  ['长身',5,'黄鳝 日本鳗鲡 花鳗鲡 刺鳅 大刺鳅 南方长蛇鳅 中华爬岩鳅 台湾缨口鳅 胡子鲶 革胡子鲶',1.12,.135,0x465e6a,0x65e2cb,'贴底'],
  ['巨鳍',5,'西伯利亚鲟 俄罗斯鲟 史氏鲟 达氏鳇 匙吻鲟 巨骨舌鱼 银龙鱼 黑龙鱼 亚洲龙鱼 红尾鲶',2.27,.215,0x6a7195,0xf89355,'巡游'],
];
export const species=entries.flatMap(([family,band,names,size,height,color,fin,style],shape)=>
 names.split(' ').map((name,i)=>{
   const id=shape*10+i;
   return Object.freeze({id,name,band,shape,family,style,base:size*(.73+(i*7%11)*.059),
     height:height*(.9+.02*i),color,fin,spots:(id*11+shape)%6,seed:(id*37+19)%101,
     bait:(i+Math.floor(shape/2))%6,drive:.6+((id*23)%30)/45+(style==='急游'?.38:0),
     difficulty:.15+.12*band+i*.023});
 }));
export const layer=depth=>Math.max(0,bands.findIndex(b=>depth<=b.depth+.001));
export const fishName=id=>species[id]?.name||'';
const params=new URLSearchParams(location.search);
const key='guanshan-pond-collection-v1'+(params.has('inspect')?':inspect:'+(params.get('qa')||'lake'):'');
export function logbook(){
  let list={};
  try{const saved=JSON.parse(localStorage.getItem(key));if(saved&&typeof saved==='object')list=saved}catch{}
  const seen=new Set();
  let dirty=false;
  function note(fish,length=0){
    if(!fish||(!length&&seen.has(fish.id)))return;
    seen.add(fish.id);
    const row=list[fish.id]??={seen:false,caught:0,best:0};
    if(row.seen&&!length)return;
    dirty=true;
    row.seen=true;
    if(length){row.caught++;row.best=Math.max(length,row.best)}
  }
  function save(){
    if(!dirty)return;
    try{localStorage.setItem(key,JSON.stringify(list));dirty=false}catch{}
  }
  return {list,note,save,get status(){
    let caught=0,seen=0,kinds=0;
    for(const f of species){
      const row=list[f.id];if(!row)continue;
      if(row.seen)seen++;
      if(row.caught){caught+=row.caught;kinds++}
    }
    return {caught,kinds,seen,total:species.length};
  }};
}
