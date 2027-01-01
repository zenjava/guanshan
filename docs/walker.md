# 观山村人物行走与御剑

## 行走

进入「人物行走」后，拖动画面转动镜头，滚轮、双指或右侧加减键调节距离。W、A、S、D 和方向键按镜头朝向控制移动，组合键可斜向移动。单独按住空格会朝镜头前方跑，跑动时可用方向键或 WASD 转向。松开空格后，仍按着方向键就减速到步行，松开全部按键则逐步刹停。Shift 配合方向键快走。左下摇杆从中心往外推会加速，推到边缘进入跑步，另一只手仍可拖动视角。

按 K 或点摇杆旁的「跳跃」可以原地跳、助跑跳和从屋檐跳下。平时走到檐边会自动减速。人物起跳后保留水平速度，空中仍能小幅调节方向，落点可以是另一层屋面、桥面或地面。接近屋檐，面朝外侧后按 K 可以主动跳下。回到屋面后可以再次起飞。

按 C 蹲下，蹲姿下可以移动。按 Z 趴下，趴着移动会贴地爬行，松开方向键就保持趴姿。再按一次同一个键会起身。触屏可用「蹲」「趴」「跳」按钮。

选用雷神时，各玩法的 Z 键改为施放「雷暴天气」。暴雨立即开始，持续 30 秒。雷神先升空，连续放出至多十道闪电，每道攻击一名不同的附近敌人。随后全身发出半径 10 米的蓝光，身后显现透明的巨大雷神。巨像显现后每秒落雷一次，只攻击当前场景中的蒙面黑衣人或敌方角色。结束后恢复原先的天气。

在可操作的地图里按 O 打开「武学与仙法」，可选择英雄和武器，并查看招式快捷键。按 `]` 施展英雄技能，孙悟空按 `.` 轮换七十二变。按 `[` 施展武器招式，金箍棒可点按连招或长按蓄力。装备金箍棒或三尖两刃刀时，按 N 使用擎天镇山或法天象地。

村庄、猎场、演武场、岩洞与酆都、云城和篮球场的徒步角色都可使用这些动作。在天宫八卦擂台，N 默认为跳跃，装备金箍棒或三尖两刃刀时优先施放大招。K 用于闪避。篮球场按 Shift 配合方向键跑动，K 原地或移动跳跃，J 用于跳投或封盖。篮球持球跳跃时人物会先收球。

「近看人物」打开正面近景。拖动画面可查看侧脸、背面或高低角度，滚轮和双指可以推近及拉远。点「返回行走」或直接移动可以恢复跟随。若人物站在门板前，打开时会自动寻找最近的无遮挡角度。起点菜单可切换前埕、一楼回廊、二楼回廊、楼后小巷、后山连桥、下山石阶、田边村道和溪上石桥。复位回到前埕。地图可以另选落点。

孙悟空本体按 V 默认乘筋斗云。其他角色可按 I 选择「筋斗云 · 起飞」，这次乘云结束后恢复角色默认飞行方式。主动乘云会解除动物形态。按 W 巡航，按住 Shift 加速，按 V 落地。高度栏的「选配乐」读取本地音频，随速度从 0.94 倍过渡到 1.08 倍。落地暂停，刷新后重新选择。

云体参考 [Three.js 体积云示例](https://github.com/mrdoob/three.js/blob/r180/examples/webgl_volume_cloud.html)（MIT），首次乘云时生成三维密度和透光纹理，同一页面内复用。

[海洋形态与试游](./wukong-marine.md)包括大王乌贼、蓝鲸、虎鲨。变身后可在陆地腾云、起飞、入水和恢复本体。

## 人物试演

点「近看人物 → 人物试演」在新标签页打开实时三维场景。杨戬、访客、孙悟空、雷神和三刀游侠会沿用当前选择。试演中的调光、风雨和动作设置只在本页生效，回到游戏可继续原来的行程。

- 打开[五官](../index.html?human=1#features)，或从「眼神」选择「五官」。切到「独立耳廓」拖动查看耳后，可高亮耳轮、内褶、耳甲和耳垂。鼻子与嘴巴可拆开部件，拖动滑杆观察鼻翼、双唇、下牙弓和舌体。点「恢复动画」继续播放。
- [眼神](../index.html?human=1#gaze)默认展示完整面部。[双眼近景](../index.html?human=1#eyes)可放大观察。八秒的「自然注视」包括直视、循声、扫视、看近处、回眸与点头。眼球先转向，七节颈椎和头部随后跟进。选择「原试演」可重放原有的四秒眼球练习。
- 拖动光点，或聚焦光点后按方向键，即可指定目标。拉动「目标距离」，从 45 厘米拉到 4 米，单眼会聚角会从约 4.19° 减至约 0.47°。还可以改变注视幅度、主光方位和眼睑闭合程度。按 B 或点「眨一次」看左右眼睑先后闭合。选择「眼球分层」可拆开再合拢巩膜、虹膜与瞳孔、透明角膜。
- 在[角色造型](../index.html?human=1#heroes)中查看孙悟空的额毛、面中绒毛和颊毛，检查雷神的赤铜长发与无须下颌，或切换三刀游侠的佩刀视角。[天兵天将](../index.html?human=1#guards)可查看盔甲、披风、握持和巡走。
- 在[斜刘海](../index.html?human=1#hair)中切换 8 万、10 万或 12 万根发丝并调整风雨。在[手部肌理](../index.html?human=1#hands)中翻转手掌，单指弯曲并比较肌肉起伏。在[奔跑摆臂](../index.html?human=1#run)中按落地、蹬离等阶段逐帧核对肩、肘和手腕。
- [掌侧与拇指](../index.html?human=1#hand)默认以四分之一速度播放开合。选择「张开」「对指」「握拳」或「握杆」定格，可单看小指掌缘、食指根部、虎口背面和拇指比例。点「查看开掌剖面」检查虎口厚度。握杆时可切换杆身实色、半透和隐藏。
- 拖动旋转，按住 Shift 拖动平移，双击恢复视角。空格播放或暂停，左右方向键逐帧，时间轴可直接定位。放慢速度后仍可切换角度。离线文件与网页支持相同的试演入口。

### 全身动作与四段突刺

- 在[动作拆解](../index.html?human=1#motion)切换 12 个形体，检查呼吸、行走、奔跑、跳跃、侧闪、下蹲、转头、握拳、出掌、持械和巡走。点阶段按钮可单独播放或循环一小段。空格暂停，左右方向键逐帧检查。骨架透视可单看颈部或手指。转头片段允许对七节颈椎和枕骨单独叠加角度。
- 在[四段突刺](../index.html?human=1#combo)可播放全套、四个单段或三个衔接。按「实战」使用 1.56 秒时间线，按「原速」查看 144 帧、2.40 秒的动作源。下方数字按钮停在判定帧。「刀迹」显示拟合后刀尖和两侧刃的实际路径。「范围」沿起手朝向显示战斗规则的判定区。试演不会对任何目标造成伤害。
- 跑姿以同侧足着地为零相位。平地向前跑时共用足踝曲线，游戏按实际步幅缩放，保留坡地和屋面的接触求解。手腕旋转沿前臂分解，握点由武器驱动。跳跃保持原控制器的起跳冲量、落地和墙面检测。天宫侧闪由原有 0.29 秒闪避进度驱动，不改无敌窗口。戏台上的位移和起跳高度仅用于分解动作。
- 地面金点显示分段重心估算，权重参考 [de Leva 的成人身体分段参数](https://pubmed.ncbi.nlm.nih.gov/8872282/)。不含武器、甲衣和背包质量。握点使用[两骨反向运动学](https://www.theorangeduck.com/page/simple-two-joint)约束，接触时刻采用[单调三次插值](https://docs.scipy.org/doc/scipy/reference/generated/scipy.interpolate.PchipInterpolator.html)。动作、曲线和刀迹均由本项目实现。
- `node tests/body-motion.cjs` 检查关键帧、动作间切换与角色的关节数，`node tests/erlang-thrust.cjs` 检查战斗接触和时序。`node tests/digital-human.cjs` 验证人物装配、第一人称握点、变身和天兵。

## 人物造型

人物近看可以选择杨戬、山行访客、孙悟空、雷神和三刀游侠。前往 `?human=1&figure=0#cast` 查看银甲杨戬，切换上身、背面和侧风，检查额饰、肩甲和双飘带。选择「分解动作」可保留当前人物，再逐帧检查持械和步态。按「四段突刺」进入杨戬的实战连招。

- 杨戬使用编号 0 的共用骨架。加载人物图集时显示原有轻量角色，加载完成后仅显示新造型。肩甲随上臂转动，双飘带从肩背取固定点。回看突刺时按当前帧与前六帧的位移差估算飘带拖尾，向后拖动进度条也可复现。
- 山行访客的侧分刘海、雷神赤发和三刀游侠束发使用同一套发丝引导线。风向换算到头部局部坐标，湿度改变发束聚拢、光泽和摆幅。孙悟空面部短毛沿四个方向分区生长，近景绘制 173,500 根。
- 三刀游侠装备剑时使用白鞘弯刀。切换人物会还原对应剑身，招式、伤害与冷却沿用原来的剑位。主刀出鞘时隐藏鞘口刀柄，发动三刀招式时同时隐藏两个副刀柄。使用 `?inspect=1#person` 可从 `villageStatus().gear.modelName` 核对当前兵器模型。

## 人物与物理

- 人物行走沿用 `walker-visitor.js` 的足底接触、身体姿态和武器握点。人物外观与地形同时加载。皮肤完成解码、网格通过校验后才装配人物，首帧画好后再揭开开场画面。外观包连续加载失败时，点「重试加载」即可保留已经构建的场景。切换人形时共用同一份外观包。`characters/rendering/human/player.js` 把姿态映射到试演共用的 71 个关节，包括七节颈椎和双手十条指链。空手跑动按同侧脚落地的相位摆臂，持械与施法保留各自的动作约束。第一人称隐藏头发、头部和躯干。
- 近景人物的双手使用连续网格。手指弯曲时，指节褶皱、掌部肌肉和虎口随之移动。戴手套的模型沿用相同指链。眼睛由球面、凹入的虹膜、瞳孔、角膜和滑动眼睑组成。
- 正面近看和试演使用同一套五官。每侧耳廓近看 41,472 个三角面，回到跟随视角后使用同源的 2,592 面网格。鼻翼随呼吸外扩，鼻前庭边缘与开口共用形变。嘴唇与牙弓分开，闭口时跳过口腔内部绘制。天庭战场的分级守军沿用简化头部与眼睑，只装配轻量耳廓。
- 人类发型默认绘制 10 万根发丝。近看时每根用 24 段，普通跟随视角用 6 段。发根固定，发梢响应当地风场、转头和雨水。孙悟空另有四区共 173,500 根面毛，普通视距抽样 12%，近看和试演绘制全量。
- 在村庄第三人称和近看视角下，人物也会自然注视和眨眼。奔跑时减小转头幅度，持械、瞄准和趴伏时由动作系统控制朝向。注视动画只修改显示骨架，保持相机、瞄准方向和命中判定不变。
- `?inspect=1#person` 下的 `villageStatus().human` 可核对模型编号、关节数、眼球角度、左右眼睑闭合程度、头部转角、注视距离、瞳孔比例、单眼会聚角、单耳三角面数、呼吸与张口权重、发丝数量、分段数和湿度。动物变身、未加载或其他独立模型返回空值。`?human=1&inspect=1#eyes` 开启试演检测接口。相关素材来源与重建方式见[人物资源说明](../assets/human/README.md)。
- `src/features/player/application/walker.js` 在共享的 60 Hz 固定步长工具上计算运动。平地步行速度为 1.53 米每秒，快走为 2.04 米每秒。奔跑会按实际速度和步频调节步幅，在脚落地后短暂固定足底接触位置。侧向加速度上限为 0.62 倍重力加速度，制动和转向共用摩擦力，坡向和地表湿度影响速度与抓地力。镜头跟随速度逐渐拉开，不改变视角。腿部逆运动学按鞋跟、鞋掌和鞋尖两侧的地面采样结果调整膝踝。站立有呼吸和轻微转头，落地有 0.38 秒屈膝缓冲。
- `src/features/player/domain/walker-sprint.js` 按柏林男子百米纪录的分段时间，用三次 Hermite 插值计算平坦、干燥、无障碍直线的目标距离。按键即开始蹬地准备动作，0.146 秒后向前加速，过百米后逐渐降速。屋面的奔跑上限为 3.46 米每秒。百米成绩见[世界田联记录](https://worldathletics.org/athletes/jamaica/usain-bolt-14201847)，十米分段和反应时间见[研究论文表 I](https://arxiv.org/pdf/0911.1952#page=8)。转弯、障碍、湿度、瓦面、长距离降速等参数是本场景的交互设计。
- `src/features/player/application/walker-world.js` 在首次进入时为古厝及溪桥附近的静态三角形建立局部空间索引。直立胶囊半径为 0.23 米，每次水平扫掠分段不超过 0.038 米。踏步高度上限约 0.27 米，连续落差超过约 0.48 米时停在边缘。墙、柱、栏杆和主要树干参与碰撞。镜头中线和两侧各有一道射线限制最大距离，侧前方的预探射线让镜头在靠近廊柱时平缓收近。紧贴墙面时会暂时隐藏几何体，拉开距离后恢复。
- 远处沿用 `src/world/terrain/application/map-ground.js` 的渲染地表和禁行区域，在脚底附近按 0.25 米间距缓存高度。树冠、草叶、装饰性细线和远处单个植株无独立碰撞体。模型是游览体验，可达性和尺寸不能代替现场测量。

## 主程序接口

- `createWalker({scene,camera,ground,isBlocked,roofAt})` 创建控制器，`setActive(true)` 进入行走，`turn(dx,dy)` 和 `zoom(factor)` 接收相机输入，`update(dt)` 以秒为单位更新。另提供 `reset()`、`teleport(key)` 和 `togglePortrait()`。
- `dropAt(x,z,floorY,roof=false,exact=false)` 返回是否落地成功。普通落点优先可站立的上层面，有高度提示时优先对应楼层，受阻则搜索附近可站立点。`roof=true` 选择 `roofAt` 命中的建筑，脚下高度跟随真实三角面。`exact=true` 严格保留水平坐标，适用于飞剑垂直降落。`supportAt(x,z)` 可读取可见支撑高度，含桥面和溪水水面。溪水可降落及重新起飞，通常不允许沿水面行走。
- `jump()` 触发一次起跳，返回成功与否。`position` 是脚下坐标，`heading` 使用弧度。`running`、`airborne`、`onRoof` 分别表示跑步、跳跃在空中和站在屋顶。`stepCount` 为单调递增的脚步计数，摆动脚进入支撑阶段时加一，适合触发脚步音效。跳跃落地可从 `airborne` 变化识别。
- `setFlight(true)` 隐藏地面站点和近看按钮，将键盘交给主程序。`flightStick()` 返回摇杆向量，向右为正 x，向前为正 y。`flyPose(dt,pos,yaw,roll,pitch,speed)` 将访客放在剑面，人体和剑体的局部前方均为 +Z，欧拉角使用 `(-pitch,yaw,roll,'YXZ')`，速度为米每秒。镜头、飞剑和飞行轨迹由主程序控制。着地调用 `setFlight(false)` 及 `dropAt(...)`。
- 失焦、隐藏标签页、打开地图或面板、切换模式会清空移动输入。人物行走期间截获空格，以免触发焦点按钮。表单和地图保留自身键盘操作。

## 验收

在项目根目录执行以下命令。

```sh
node checks/walker/visitor.cjs
node checks/walker/physics.cjs
node checks/walker/navigation.cjs
node checks/walker/sprint.cjs
node checks/walker/look.cjs --studio
node checks/walker/look.cjs
```

前四项验证几何、运动和速度。后两项使用已安装的 Chrome 和 Playwright，离线构建临时预览并把截图写入 `checks/walker/`。预览使用独立取景和光照。完整页面的声音、天气及飞行控制由主程序接入。

### 奔跑和脚步

每秒 60 帧的平地连续直跑实测百米用时 9.5805 秒，峰值 12.36 米每秒，第 20 秒约 5.10 米每秒。测试另覆盖每秒 12、24、120 帧及不规则帧间隔，按相邻帧间过线位置插值后，用时 9.5805 至 9.5857 秒。比较加速、转向、急停组成的同一输入序列，各帧率在相同模拟时刻测得的位置和速度差均小于 0.000001。测试使用固定物理步长，未计入设备绘制超时。

第 4 至 9.5 秒内，按鞋底距地高度独立测得 25 次接触，与脚步事件计数一致，折算每秒约 4.52 步。连续接触的 27 对相邻帧中，鞋底中心平均水平位移 6.93 毫米。在测试斜坡上从约 4.45 米每秒减速，干燥条件下 38 帧停下，制动距离约 1.38 米。完全湿润时 67 帧停下，距离约 2.40 米。

### 地面和屋面

- 双向路线覆盖 23,594 个采样位置，包括溪桥至前埕、后巷与副楼间窄道、两层回廊、侧面石阶和后山连桥。八个起点各以 5° 间隔环视一周，共 576 个角度。另测 3,650 米外高程落点、桥面、溪面、二楼回廊及禁止通行区域。
- 逐帧检查两个鞋底采样点集合相对地面的最低高度。前埕上阶 174 帧为 −2 至 17 毫米，下山石阶 168 帧为 −13 至 17 毫米。六条奔跑路线共计 1,021 帧，人物可见性未切换，镜头朝向保持稳定。扣除人物的水平位移后，镜头单帧最大位移 3.5 厘米，头部为 4.7 厘米。该测量不包含最终页面的阴影和后处理。
- 主楼实际屋面有六处测试落点，另测 72 个环视角度。原地跳峰值约 0.617 米。主楼前檐往外跳，经 103 个物理步落至前埕，落差约 8.43 米。另以合成屋面检查高低屋面接触、同高度相邻建筑和边缘止步。御剑姿态连续测试 180 帧，双脚在剑局部空间的抽样点高度误差小于 6 毫米，外部相机未移动。

### 开发预览截图

- [正面](../checks/walker/front-detail.jpg)、[斜侧](../checks/walker/three-quarter.jpg)、[侧面](../checks/walker/side-detail.jpg)、[背面](../checks/walker/back-detail.jpg)、[奔跑](../checks/walker/running-profile.jpg)、[跳跃](../checks/walker/jump-profile.jpg)、[御剑](../checks/walker/sword-flight.jpg)
- [前埕近看](../checks/walker/court-portrait.jpg)、[按住空格恢复跟随](../checks/walker/court-run.jpg)、[前门石阶](../checks/walker/steps.jpg)、[二楼回廊](../checks/walker/upper.jpg)、[溪桥](../checks/walker/bridge.jpg)、[屋面](../checks/walker/roof-walk.jpg)、[越檐](../checks/walker/roof-jump.jpg)、[落地](../checks/walker/roof-land.jpg)
- [模拟手机行走](../checks/walker/mobile-walk.jpg)、[摇杆跑步](../checks/walker/mobile-run.jpg)、[点击跳跃](../checks/walker/mobile-jump.jpg)。测试使用 390 × 844 视口及 Chrome 模拟触屏事件，未使用实体手机。

## 面部纹理来源

`assets/walker-skin.webp` 是内置图片生成工具默认模式创建的虚构成年人物肤色与五官纹理，使用 `cwebp -q 91 -m 5` 编码。三维人物及动画均由项目代码生成，未引用现成角色模型。以下是生成纹理时使用的提示词。

> Create one square photographic skin texture reference for an original physically modelled 3D game character. A single straight-on orthographic face of a fictional handsome adult Chinese man aged 29, outdoorsy modern traveler from Fujian, healthy neutral light-medium golden-tan complexion, masculine well-defined slightly angular jaw, straight natural black brows, dark brown almond-shaped eyes, tapered double eyelids, full defined lips closed with just a faint natural hint of smile, straight medium-width nose. Original person unrelated to any celebrity, natural imperfections, clean-shaven, extremely subtle stubble around jaw and philtrum. Short black hair pushed neatly UP and away from forehead, entire forehead and ears uncovered. Head perfectly upright, exact symmetry axis down center of frame, looking straight forward, nose tip pointing directly at lens, both ears equally visible. Extreme close-up square texture reference: entire face from chin to hairline occupies 82 percent of image height. The chin should be near bottom, top hair can be slightly cropped. No shoulders, no hands. Completely even, neutral, cross-polarized diffuse studio lighting from all around, no specular sheen, NO dramatic side lighting, no strong nose shadow, no bokeh, no depth of field, uniform warm beige background. Photogrammetry source quality, crisp realistic pores and micro hairs, natural colors, unretouched skin, flat diffuse albedo, in sharp focus. No text, no labels, no signs, no logos, no makeup, no glasses, no face accessories. Exactly one person, one front view filling frame.


## 地图人物与训练木偶

村庄、猎场、湖畔、篮球场、普通真人 CS、岩洞各厅和地府庭院、天庭步行区、雪场、赛马和漂移场共用地图人物系统。黑衣人戴兜帽和面巾，村民背竹篓，训练木偶有分节木身和胸靶。每种造型各复用一套 71 关节近景骨架，远处保留分节的手臂、膝盖和脚。原有的玩家、主持人、守军与赛事选手各自保留独立动作。

人物在落点附近巡走，会看向下一段路、转弯、短暂停步，再继续走。步长由实际位移决定，落地时脚底固定在地形上。每次选择短路段前，先查地面、前方和两侧能否落脚，再避开同伴和玩家。球场人物沿边线外活动。赛马大厅、车库和篮球菜单只推进场边人物，比赛计时和暂停状态独立。

原有黑衣人和普通人的数量配置不变。在有可用落点时另放一个训练木偶。木偶与普通人一样只受狙击命中，不加入红队和黑衣人的技能、车辆结算。倒地后停止寻路，保留原先 30 秒清理时间。抛射物按子步内人物与弹体的相对位移检查当前模型。

可在 `?inspect=1&hour=12#hunt` 或 `?inspect=1&hour=12#cave` 查看。对应的 `villageStatus().people` 和 `villageStatus().cave.people` 列出人物编号、造型、位置、累计行走米数、朝向、速度和近景关节数。运行 `node tests/people-patrol.cjs` 检查地形、邻距、支撑脚、切图、倒地、场边移动和命中。
