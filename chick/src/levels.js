// All measurements are in the same world units used by the physics engine.
// Each line in the campaign is a designed arrangement, not a seeded reroll.
export const PER_CHAPTER=12;
export const chapters=[
 ['风车牧场','草地上的第一跳','#609f37'],
 ['蜜桃果园','打破粉色脆纸箱','#ce5373'],
 ['松果木谷','让滚木帮忙捎玉米','#317862'],
 ['蘑菇花园','借弹垫飞过高墙','#c55032'],
 ['棉花云岛','瞄准漂浮的气球','#7d65b2'],
 ['湖畔风车','让风把小鸡送远','#107f9c'],
 ['糖霜雪乡','蓝色冰台推不动','#357ac4'],
 ['星光营地','绕开障碍找近路','#67529d'],
 ['丰收庆典','用上你学会的本领','#be4a25']
].map(([name,goal,ink],i)=>({name,goal,ink,i,first:PER_CHAPTER*i}));
const B=(x,y,w,h,d=1.35,m=1,yaw=0,skin='plain')=>({kind:'box',x,y,w,h,d,m,yaw,skin});
const C=(x,base=0)=>({kind:'corn',x,y:base+.46});
const F=(x,y)=>({...C(x),y,float:true});
const L=(x=-.89,r=.79)=>({kind:'log',x,y:r,r});
const S=(x)=>B(x,.16,1.6,.32,1.54,0,0,'spring');
const ice=(x,h=1.34,w=1.24,top=false)=>[B(x,h/2,w,h,1.36,0,0,'ice'),...(top?[C(x,h)]:[])];
// Piles read from the ground up. Lowercase blocks are different cuts of
// cardboard. A pink 'f' has a tear strip. An asterisk puts a cob on top.
const cuts={
 b:[1.32,1.23,1.36,1.06], s:[1.06,.87,1.13,.79], w:[1.70,1.16,1.39,1.15],
 t:[1.13,1.66,1.25,1.11], h:[1.34,.55,1.28,.61], f:[1.26,1.14,1.33,.75]
};
function P(x,pattern='b*'){
 let y=0,items=[];
 for(const key of pattern){
  if(key==='*'){items.push(C(x,y));continue}
  const [w,h,d,m]=cuts[key];items.push(B(x,y+h/2,w,h,d,m,0,key==='f'?'fragile':'plain'));y+=h;
 }
 return items;
}
// Twin piers and a movable beam. Some bridge levels ask for the crop under
// the deck, some for the crop on the deck, and others for both.
function bridge(left,pattern='b',top=1,under=true,span=2.98){
 const a=P(left,pattern),b=P(left+span,pattern);
 // High doorways have a perforated front pier: a low shot opens a lane.
 if(pattern==='t'&&under)a[0].skin='fragile';
 const y=a.at(-1).y+a.at(-1).h*.5,cx=left+span/2;
 const beam=B(cx,y+.23,span+1.3,.46,1.46,1.23,0,'plank');
 return [a,b,beam,under?C(cx):[],top===1?C(cx,y+.46):top===2?[C(left+.2,y+.46),C(left+span-.2,y+.46)]:[]];
}
// The marked door can only be opened with a rolling log. There is no
// invisible scoring trigger: a rolling log or the chick has to touch the cob.
function fort(g=2.19,log=-.89,roof=0){
 return [L(log),B(g,.96,1.22,1.92,1.52,0,0,'gate'),B(g+2.99,.96,1.16,1.92,1.49,1.38),
  B(g+1.49,2.32,4.31,.8,1.53,1.21,0,'roof'),C(g+1.47),
  roof===1?C(g+1.49,2.72):roof===2?[C(g+.13,2.72),C(g+2.86,2.72)]:[]];
}
const breeze=wind=>({kind:'wind',wind});
function stage(name,...parts){
 const items=parts.flat(Infinity);
 const wind=items.find(o=>o.kind==='wind')?.wind||0;
 const layout=items.filter(o=>o.kind!=='wind');
 const corn=layout.filter(o=>o.kind==='corn').length;
 const gate=layout.some(o=>o.skin==='gate'),log=layout.some(o=>o.kind==='log');
 const hints=[];
 if(gate)hints.push('推滚木撞开纸门');
 else if(log)hints.push('推滚木也能收玉米');
 if(layout.some(o=>o.skin==='spring'))hints.push('落在蘑菇垫上再弹起');
 if(layout.some(o=>o.skin==='ice'))hints.push('抛高一点，越过冰台');
 if(layout.some(o=>o.skin==='fragile'))hints.push('粉色纸箱一撞就散');
 if(layout.some(o=>o.float))hints.push('飞到气球下方碰玉米');
 if(wind)hints.push(wind>0?'顺风飞得远，少拉一点':'逆风时多拉一点');
 const task=gate?'借滚木撞开堡垒':hints[0]||('收齐 '+corn+' 根玉米');
 return {name,layout,corn,wind,log,gate,task,hints,tip:hints[0]||('找到 '+corn+' 根玉米，一根都别落下')};
}
export const stages=[
 // 01 – 12  风车牧场
 stage('草地上的纸箱',B(3.03,.86,1.79,1.72,1.61,1.2,-.085),C(3.03,1.72)),
 stage('摇摇纸箱塔',B(2.01,.7,1.45,1.4,1.46,1.14,.03),B(3.59,.7,1.49,1.4,1.5,1.16,-.03),B(3.53,2.10,1.40,1.4,1.4,.97,.07),C(1.94,1.4),C(3.5,2.8)),
 stage('滚木破堡垒',fort()),
 stage('田埂双宝',C(.85),P(4.32,'s*')),
 stage('小小跨栏',P(.65,'s'),C(2.42),P(4.64,'b*')),
 stage('跷跷台阶',P(1.4,'h*'),P(2.93,'b'),P(4.41,'bs*')),
 stage('独脚高台',P(2.5,'ts*'),C(4.86)),
 stage('守门小队',P(1.27,'b'),C(2.94),P(4.59,'b*')),
 stage('双层麦仓',P(.47,'s*'),P(3.3,'bb*'),P(4.87,'s')),
 stage('谷仓小桥',bridge(1.43,'b',1)),
 stage('错落风车',P(.58,'b*'),C(2.66),P(4.71,'ws*')),
 stage('农场大丰收',P(.24,'s*'),P(2.25,'bs*'),P(4.37,'t*')),
 // 13 – 24  蜜桃果园
 stage('撕开桃花纸',P(1.55,'f'),C(3.63)),
 stage('一碰就开',P(2.93,'fs*'),C(4.89)),
 stage('粉色夹心',P(.62,'f*'),P(2.67,'sf'),P(4.58,'s*')),
 stage('摇晃的果篮',bridge(1.65,'f',1)),
 stage('蜜桃三明治',P(1.78,'bfs*'),P(4.41,'w*')),
 stage('藏在后面',P(.02,'f'),P(1.55,'f'),C(3.05),P(4.96,'t*')),
 stage('花瓣小路',P(.42,'h*'),P(2.05,'f*'),P(4.44,'fs*')),
 stage('桃园长凳',bridge(1.03,'f',2,false,3.56)),
 stage('果酱小屋',P(.02,'f'),bridge(2.12,'b',1)),
 stage('双子果树',P(1.04,'tf*'),P(3.78,'ft*'),C(5.56)),
 stage('叶底藏金',P(.19,'s*'),bridge(2.07,'f',1)),
 stage('满筐蜜桃',bridge(1.22,'fs',2,true,3.48)),
 // 25 – 36  松果木谷
 stage('第一圈年轮',L(-.61),C(2.68),C(4.86)),
 stage('木轮下坡',L(-1,.65),P(1.72,'f'),C(3.84)),
 stage('栅栏背后',L(-.58),C(1.6),P(3.65,'t*')),
 stage('松木门闩',fort(1.63,-1.16,1)),
 stage('林中阶梯',L(-1.25,.68),P(1,'s*'),P(2.56,'f'),P(4.41,'bs*')),
 stage('树洞探险',L(-.99,.58),bridge(1.32,'s',1,false,3.24)),
 stage('贴地滑行',L(-.38,.68),C(1.46),C(3.06),P(5.13,'b*')),
 stage('劈开木墙',L(-1.57),P(1.14,'f*'),C(2.83),P(4.86,'ws*')),
 stage('松果瞭望台',L(-.97),P(1.67,'t*'),P(3.7,'ff*')),
 stage('林场吊桥',L(-1.2,.62),bridge(1.38,'t',2,true,3.23)),
 stage('翻滚接力',fort(2.62,-1.52,1),C(.56)),
 stage('松林双门楼',fort(1.84,-1.04,2)),
 // 37 – 48  蘑菇花园
 stage('弹弹红蘑菇',S(-1.14),P(2.15,'bb*')),
 stage('跳过篱笆',S(-.47),P(1.49,'t'),C(3.53),P(5.37,'s*')),
 stage('小伞排排站',S(-1.42),S(.44),P(3.47,'tb*'),C(5.42)),
 stage('顶上有玉米',S(-.83),P(1.35,'s*'),P(3.11,'sb*')),
 stage('弹跳小桥',S(-.89),bridge(1.3,'t',1,true,3.32)),
 stage('蘑菇村口',S(-.48),P(1.17,'f*'),P(2.86,'tt*'),P(4.5,'f')),
 stage('纸箱跷跷板',P(-.51,'f*'),S(1.24),P(4.01,'fs*')),
 stage('弹射双塔',S(-1.57),P(.87,'ts*'),P(3.84,'bb*')),
 stage('轻轻一跳',S(-1.34),C(.58),S(2.06),P(4.87,'ws*')),
 stage('屋檐之上',S(.06),bridge(2.12,'f',2,true)),
 stage('蘑菇迷宫',P(-.55,'s*'),S(1.18),P(2.93,'ft*'),C(5.24)),
 stage('红伞大舞台',S(-1.12),P(.77,'f*'),P(2.58,'bs*'),P(4.65,'bbb*')),

 // 49 – 60  棉花云岛
 stage('玉米也会飞',F(2.76,3.09),C(4.52)),
 stage('云朵滑梯',F(.37,3.22),P(3.85,'w*')),
 stage('高低气球',F(1.04,2.02),F(4.64,3.58)),
 stage('风筝线',P(.54,'b'),F(2.29,3.64),P(4.7,'h*')),
 stage('云间小路',F(-.07,2.86),F(2.41,3.22),F(4.97,2.61)),
 stage('追着气球跑',L(-.61),C(2.56),F(3.27,2.39),C(4.83)),
 stage('弹进云朵',S(-.74),P(1.47,'s*'),F(2.43,3.61),P(4.34,'s*')),
 stage('越过望远塔',P(.45,'ts'),F(2.68,1.46),F(4.92,3.72)),
 stage('一点点星光',F(-.6,3.01),P(1.28,'f*'),P(4.56,'tb*')),
 stage('云桥之下',F(.03,3.26),bridge(1.85,'t',1)),
 stage('天上地下',fort(2,-1.46),F(.66,3.55),F(4.73,3.72)),
 stage('串起彩虹',F(-.15,2.01),F(1.63,3.51),F(3.65,1.94),F(5.31,3.51)),
 // 61 – 72  湖畔风车
 stage('顺风出发',breeze(2.6),P(2.04,'b*'),P(5.17,'b*')),
 stage('逆风而行',breeze(-2.85),P(1.27,'w*'),F(4.23,2.74)),
 stage('小帆船',breeze(3.25),bridge(1.87,'t',2,false)),
 stage('芦苇之中',breeze(-2.17),P(.64,'f*'),P(2.46,'s'),C(3.92),P(5.33,'bs*')),
 stage('追风少年',breeze(3.92),L(-1.36),C(.81),P(2.31,'f*'),P(4.9,'t*')),
 stage('湖上来信',breeze(-3.06),F(.69,3.04),F(3.15,1.5),P(5.23,'s*')),
 stage('涟漪跳板',breeze(2.82),S(-.11),P(1.93,'ts*'),F(4.38,2.68)),
 stage('穿过风车',breeze(-3.71),P(.02,'f'),F(1.98,3.32),P(4.09,'bs*')),
 stage('迎风木船',breeze(-2.72),fort(2.46,-1.13,1)),
 stage('双帆起航',breeze(4.03),P(.38,'fs*'),P(2.49,'h*'),F(5.21,3.54)),
 stage('岸边纸堡',breeze(-3.18),P(.12,'f*'),bridge(1.94,'s',2,false,3.07)),
 stage('风车接力',breeze(3.09),S(-1.61),P(.17,'b*'),F(2.03,3.36),P(3.6,'h*'),P(5.33,'ss*')),
 // 73 – 84  糖霜雪乡
 stage('冰糖方块',ice(1.51,1.3),P(4.2,'b*')),
 stage('滑过雪坡',ice(.16,1.09,1.42,true),C(2.45),P(4.55,'ts*')),
 stage('糖霜阶梯',ice(.17,.67,1.28,true),ice(2.26,1.73,1.24,true),ice(4.58,2.72,1.34,true)),
 stage('冰洞里的光',ice(1.37,2.12),C(3.04),F(4.96,2.53)),
 stage('跳跳雪团',S(-1.3),ice(.77,1.63),P(2.36,'b*'),F(4.88,3.52)),
 stage('隔岸相望',P(.16,'f*'),ice(1.84,1.8,1.23,true),P(4.36,'h*')),
 stage('蓝莓冰沙',L(-1.04,.66),C(1.19),ice(3.01,1.4,1.25,true),F(4.8,3.69)),
 stage('穿越雪松',breeze(2.68),ice(.35,1.24),P(2.25,'tf*'),ice(4.41,.88,1.49,true)),
 stage('冰原风筝',breeze(-2.45),F(.12,2.61),ice(1.95,1.96),F(3.62,1.36),P(5.26,'ss*')),
 stage('雪人小屋',ice(.14,.96,1.13,true),bridge(1.96,'t',1,true,3.27)),
 stage('碎雪弹射',P(-.67,'f*'),S(1.04),ice(2.86,2.07,1.11,true),F(5.05,2.47)),
 stage('冰晶皇冠',ice(-.05,1.06,1.16,true),F(1.59,3.06),ice(3.06,1.07,1.09,true),P(5.23,'tb*')),
 // 85 – 96  星光营地
 stage('萤火虫',F(.19,2.7),P(2.18,'f*'),F(4.58,2.39)),
 stage('纸箱帐篷',bridge(1.41,'ft',1),F(-.29,2.96)),
 stage('月牙小船',breeze(-1.76),L(-1.61),P(.61,'f'),C(2.09),F(2.7,2.06),C(4.87)),
 stage('篝火余温',S(-1.37),P(.42,'s'),P(2.57,'ff*'),P(4.48,'t*')),
 stage('影子迷藏',F(-.34,3.15),ice(1.43,1.35),C(3.18),P(5.08,'bs*')),
 stage('月光列车',breeze(3.23),fort(2.34,-1.52,1),C(.36)),
 stage('银河帐篷',bridge(.89,'b',2,true,3.23),F(5.75,3.23)),
 stage('晚风荡秋千',breeze(-3.08),F(.09,2.46),S(1.03),ice(3.12,1.87,1.4,true),C(5.27)),
 stage('星星糖',P(.09,'f*'),P(1.68,'s*'),P(3.43,'fs*'),F(5.49,3.74)),
 stage('松林夜巡',L(-1.29,.67),P(.74,'f'),bridge(2.46,'t',1),F(1.62,3.64)),
 stage('一闪一闪',breeze(-2.42),F(-.81,2.4),F(1.18,3.46),F(3.01,2.77),F(5.12,2.07)),
 stage('晚安星光',fort(2.29,-1.46,2),F(.18,2.82)),
 // 97 – 108  丰收庆典
 stage('开场锣鼓',S(-1.26),P(.61,'ff*'),P(2.52,'b*'),P(4.92,'tt*')),
 stage('纸花漫天',P(-.1,'f*'),bridge(1.86,'f',2,true,3.14)),
 stage('灯笼串串',breeze(2.09),F(-.28,2.86),P(1.57,'fs*'),F(3.51,3.47),P(5.29,'f*')),
 stage('百发百中',L(-1.69),C(.48),P(1.97,'f*'),C(3.47),P(5.12,'ss*')),
 stage('翻过彩门',ice(.31,1.63,1.27,true),S(1.92),P(3.57,'sf*'),F(5.48,2.71)),
 stage('满天小花火',breeze(-3.58),P(.17,'sb*'),F(2.09,3.62),P(3.56,'s*'),P(5.14,'f*')),
 stage('木轮游行',breeze(3.71),fort(2.26,-1.3,2),C(.24)),
 stage('踩高跷',P(.04,'t*'),P(1.68,'fb*'),P(3.31,'ts*'),P(4.96,'bbs*')),
 stage('甜心弹跳赛',breeze(2.65),S(-1.42),F(.09,3.17),ice(1.94,1.75,1.23,true),C(3.58),P(5.19,'ff*')),
 stage('双层大戏台',P(-.54,'f*'),bridge(1.46,'ft',2,true,3.45)),
 stage('盛典前夜',breeze(-2.56),fort(2.41,-1.41,1),F(.06,2.69),F(5.37,3.47)),
 stage('玉米大团圆',fort(2.07,-1.7,2),C(.06),F(.79,3.13))
];
for(const [i,l] of stages.entries()){
 l.id=i+1;l.chapter=Math.floor(i/PER_CHAPTER);
}
stages[0].tip='向后拖动小鸡，松手发射';
stages[0].task='撞倒纸箱，拿回玉米';
stages[1].tip='瞄准箱塔中间，收集两根玉米';
stages[1].task='推倒箱塔，收集两根玉米';
stages[2].tip='推滚木撞开纸门，让它带回玉米';

