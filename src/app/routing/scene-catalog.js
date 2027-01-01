export const sceneGroups = [
  {label:'村庄与山河', scenes:[
    ['guide','村落导览','走读古厝与山野风物','tour-open'],
    ['person','人物行走','沿石阶、古厝和溪边自由探索'],
    ['atlas','山河图','名山、瀑布与空降落点','atlas-open'],
    ['cave','岩洞探险','进入石门，沿地下河探洞'],
    ['plants','植物资源展','近看花叶、树木和林间群落','flora-open'],
    ['stars','屋顶观星','切换月面、银河与烟花'],
    ['drones','云上焰火','观看无人机和烟花联演'],
  ]},
  {label:'水上与天空', scenes:[
    ['ocean','白沙湾','东南海岸 · 拾贝、冲浪和游泳'],
    ['sea-map','山河图 · 远海','从观山村御剑出海，选择战舰降落'],
    ['fleet','舰队指挥','在当前位置指挥福建舰编队'],
    ['lake','青潭','钓鱼、游泳与潜水','lake-open'],
    ['raft','皮筏漂流','顺五叠溪穿过石桥，漂向青潭','raft-open'],
    ['fly','空中巡游','飞越村庄与群山'],
    ['sky','登临空岛','穿云而上，探索空岛','ascend'],
    ['rides','载具','选择车辆或坐骑','ride-open'],
  ]},
  {label:'竞技与挑战', scenes:[
    ['basketball','篮球','在村口球场开局'],
    ['arena','真人 CS','选择战场，步战或骑龙出战'],
    ['hunt','林间猎场','进入猎场，寻找林间动物'],
    ['sky-hunt','林间飞鸟','追踪林间飞行的家燕'],
    ['sword','仙剑三式','演练青锋剑招'],
    ['snow','滑雪','前往霁雪岭','snow-open'],
    ['race','赛马','进入赛马场参加比赛','race-open'],
    ['drift','漂移赛车','挑战黄旗尖的上山与下山赛道','drift-open'],
    ['chick','气鼓鼓小鸡','打开弹射闯关小游戏','chick-open'],
  ]},
];

export const listedScenes = new Set(sceneGroups.flatMap(({scenes}) => scenes.map(([id]) => id)));
