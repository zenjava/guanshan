// An original folklore route below the surveyed cave. Independent of the
// five sample slots and their saved indices. Each chamber is a separate deck.
export const courts=[
  ['酆都城','审判庭','过忘川，穿城门。殿内阎罗王执笔，众使者分列两厢。','city',0xe8ad64],
  ['拔舌狱','缄言台','铁链系着一枚枚铜铃。每响一声，便有人想起一句失言。','bells',0xd8ac7e],
  ['剪刀狱','断缘关','交剪开合，把挑拨离间的旧书信裁成细片。','shears',0xf29866],
  ['铁树狱','铁棘林','枝梢尽是倒钩。守林人说，挑起的纷争会在这里生根。','tree',0x85bcac],
  ['孽镜狱','照影廊','斜镜中浮着旧事。传说镜子照见人心，不看衣冠。','mirror',0x8de2df],
  ['蒸笼狱','云汽窟','蒸屉层层叠起，白雾从竹篾间升入洞顶。','steam',0xf0cda0],
  ['铜柱狱','赤铜阵','炉火沿铜柱向上攀行，深红的铸纹时隐时现。','column',0xff7c43],
  ['刀山狱','千刃峰','沿石脊走过刀山。高低错落的刀锋映着地火。','blade',0xd1dff7],
  ['冰山狱','寒魄谷','幽蓝冰棱倒映两岸青灯，火光到了这里也冷了。','ice',0x94e5ff],
  ['油锅狱','沸油津','玄铁大釜架在火口，油面不断鼓起细泡。','cauldron',0xffb04e],
  ['牛坑狱','犄角道','石牛守着深坑，铜环留着牵引过的痕迹。','horn',0xc8a16f],
  ['石压狱','悬石关','巨岩沿铁链沉降，落下的影子盖过两旁灯塔。','block',0xb2b6ae],
  ['舂臼狱','石臼坪','木杵交错起落，石臼边缘已经磨得发亮。','pestle',0xea995c],
  ['血池狱','赤潭渡','绯色的池水在桥下翻卷，旧城的倒影沉在池底。','pool',0xf0525a],
  ['枉死狱','枉死城','城阙里空无一人，家书挂在一盏盏长明灯下。','tower',0x8fcebd],
  ['磔刑狱','缚锁台','灰石台上只剩空置的刑架，锁链随风轻摆。','chains',0xb5867e],
  ['火山狱','无边火海','熔岩从裂口涌出，火舌越过崖岸，石桥穿过整片火海。','flame',0xff7535],
  ['石磨狱','转轮坊','花岗石磨盘绕着铜轴缓转，刻痕划出一圈又一圈。','mill',0xdcc3a2],
  ['刀锯狱','轮回关','锯轮尽处有一扇归门。循着门上的灯，回到酆都审判庭。','saw',0xffca80]
].map(([name,place,note,kind,tone],index)=>({name,place,note,kind,tone,index}));
export const wardens=[
  ['黑无常','黑衣高帽，执锁引路。过桥之后，前方是鬼门关。',-3.1,-9.5,'black'],
  ['白无常','白袍长幡，手执哭丧棒。审判庭在城门正北。',3.1,-9.5,'white'],
  ['牛头','我看守城门左侧。要去刀山，选第七层。',-3.9,-24.4,'ox'],
  ['马面','我看守城门右侧。第十六层的火海，要从桥上过。',3.9,-24.4,'horse'],
  ['阎罗王','生死簿在案。判善恶，须先听两方证词，再对孽镜查验。',0,-51,'king'],
  ['执灯小鬼','借你一盏灯，沿青石路进殿吧。',-5.4,-32,'imp'],
  ['捧卷小鬼','案卷已送到堂前。殿内可以升堂听审。',5.4,-32,'imp']
].map(([name,line,x,z,kind])=>({name,line,x,z,kind}));
export const floorY=(x,z)=>z< -38?Math.min(1.2,Math.floor((-38-z)/.5)*.15):0;
export const courtLimit=z=>z> -20?2.41:z< -38?7.85:10.7;
export function occupant(x,z){
  let near=null,d=4.7;
  for(const actor of wardens){
    const r=Math.hypot(x-actor.x,z-actor.z);
    if(r<d){near=actor;d=r}
  }
  return near;
}
