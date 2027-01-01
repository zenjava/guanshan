# 观山村番仔楼

[贡献指南](./CONTRIBUTING.md) · [仓库规则与专项规范](./AGENTS.md) · [质量验收](./docs/quality-standards.md)

[源码目录导航](./src/README.md) · [玩法系统](./src/features/) · [世界场景](./src/world/) · [技术引擎](./src/engine/) · [应用装配](./src/app/)

[东南海域玩法](./docs/ocean.md) · [白沙湾](./index.html#ocean) · [远海图](./index.html#sea-map) · [舰队指挥](./index.html#fleet)

项目原创代码和随附文档使用 [MIT 许可证](./LICENSE)，版权所有 © 2026 zenjava。

第三方内容沿用各自的许可和署名。马善政字体按 [SIL OFL 1.1](./intro/OFL.txt) 分发。可查阅[材质与环境](./assets/credits.json)、[山地和地形](./assets/geo-sources.json)、[林下植被](./assets/understory-sources.json)和[村落纹理](./assets/valley-sources.json)的来源记录。外部照片、音视频及链接内容的权利归各自权利人。独立 HTML 在文件末尾保留许可说明。

使用 Node.js 20 或更高版本。先运行 `npm ci`，再运行 `npm run build`，最后用支持 WebGL 2 的浏览器打开 [index.html](./index.html)。构建同时生成 [小鸡](./chick/index.html)、[开场动画](./intro.html)和[四山造像](./statues.html)三个独立页面。生成页面可离线运行，原报道链接需要联网。

公开仓库保留[照片出处](./src/features/tour/ui/photos.js)、[古厝资料](./src/features/tour/application/tour-places.js)和[相机参数](./sculta/views.json)。44 张取景照片未随仓库分发。如有授权，按对应的照片键名把主相册放到 `photos/<键名>.jpg`，把院落照片放到 `photos/courts/<键名>.jpg`，重新构建即可启用实拍对照。无本地照片时保留场景视角、说明与来源链接。

如需通过局域网提供服务，可参考 [服务文件](./tools/guanshan-view.service)。默认只监听本机，可在 `~/.config/guanshan-view.env` 中单独配置 `GUANSHAN_HOST` 和 `PORT`。

新增玩法可查阅[村庄架构与活动接入](./docs/village-architecture.md)。调整启动、时钟、资源、Worker 或 GPU 调度时，请参阅[技术分层与依赖规则](./docs/technical-architecture.md)。

## 网页分包发布

运行 `npm ci` 和 `npm run build:web`。构建结果位于 `checks/web/`。离线打开仍使用根目录的 `index.html`。

使用 [静态服务](./tools/host.cjs) 时，先同步新版服务文件，再按下面的顺序更新。旧版服务只支持单文件，无法提供分包资源。

1. 读取 `checks/web/manifest.json` 的 `v` 作为版本号。只将 `assets` 清单中列出的文件从 `checks/web/assets/<名称>.gz` 复制到服务目录的 `assets/<名称>.gz`。保留已发布且仍被使用的文件。
2. 将 `checks/web/index.html.gz` 放入服务目录的 `releases/<版本号>/index.html.gz`。用清单里的 `gzip` 字段核对压缩文件的 SHA-256。第一次换用分包服务时，重启该静态服务。
3. 先访问 `/v/<版本号>/#person` 核对人物和实景对照。确认配套小鸡已发布，再将服务目录的 `current` 文件原子替换为新版本号。保留上一版本号便于回退。

## 山河图

[打开山河图](./index.html#atlas) · [御剑看瀑布山](./index.html#fly-falls) · [小溪入潭](./index.html#inlet) · [雪山](./index.html#fly-snow) · [地底岩洞](./index.html#cave) · [四山造像的参考资料](./docs/statue-refs.md)

[山河图](./docs/atlas-airdrop.md)默认御剑直达，点地名或圈内空地即可飞往并落地。也可切换空降或观景。沿溪寻景可在山巅、飞瀑、石桥和青潭之间切换。进入石庙可选择金身的面容、冠面、侧面、背面、全身或莲座视角。

[四像对照](./index.html?portraits=1#compare) · [单独看造像的离线页](./statues.html#compare) · [100 张造像实拍](./docs/han-photo-study.md) · [可编辑的四山造像](./docs/export-statues.md) · [瀑布皮筏漂流](./docs/rafting.md)

村庄按 **O** 打开武学与仙法，装备「降龙十八掌」后按 **Y** 释放。运行 `npm run preview:dragon` 会生成 [金龙单招演示](./checks/降龙十八掌.html)，可以慢放、环视或切到龙首特写。运行 `npm run preview:skills` 会生成[观山武录](./checks/观山武录.html)，可查看玩家与擂台对手的不同招式。详见[技能时序与操作](./docs/martial-skills.md)。

## 村中活动

从村庄左侧的「场景」进入玩法。可搜索地点和分支，点亮星标收藏，或从「最近」重返上次路线。真人 CS 可直接选地图、步战或骑龙。按反引号打开场景，O 打开技能，Shift + P 在玩法中打开按键设置，Esc 返回。独立的气鼓鼓小鸡仍使用自己的操作和存档。

「快捷键」可搜索通用移动、视角、界面、战斗、专属玩法和场景直达。点主键或副键，按键盘或用屏幕键盘选择，支持 Shift 组合键。选键或清除后点「确定」保存，点「取消」或按 Esc 放弃修改。相同场景的冲突会提示，允许安全交换时可点「交换按键」。设置保存在当前浏览器，恢复默认不会改变游戏存档。专属玩法中同名按键按当前玩法生效，例如 J 在村庄打开空投地图，在载具上开火。以下表格列出默认键位。

| 入口 | 操作 |
| --- | --- |
| [武学与仙法](./index.html#person) | 已掌握的招式默认全部挂出，点击即发。按 O 学习或装备，Y 施放主招。两门掌法默认可用。[场景与书册规则](./docs/martial-skills.md) |
| [皮筏漂流](./index.html#raft) | 选五瀑、主瀑或瀑脚，A、D 转向，W 加速，S 刹桨。[漂流路线](./docs/rafting.md) |
| [沙田赛马日](./index.html#race) | 选马和途程，W 提速，A、D 变线，空格冲刺。马币仅限本地游戏。[骑手和马票](./docs/horse-racing.md) |
| [黄旗尖漂移赛车](./index.html#drift) | 五车竞速与 4 位 AI 按各自发车位起算的净里程排名，单人漂移保留计分。每场 300 秒，上下山分开记录。WASD 驾驶，空格手刹，C 切视角，P 查看排名。 |

## 番仔楼开场动画

[重播开场动画](./intro.html) · [进入新版村庄](./index.html#orbit)

开场从番仔楼的轮廓线起笔，依次显出石阶、双层拱廊、左侧厢房和四坡瓦顶。外形参考了 `photos/3-8.jpg`、`photos/elevation.jpg`、`photos/porch.jpg` 和全景镜头。山色、日出与燕子采用插画处理。

村庄页会在读取大体积素材之前显示开场。进度条标记加载阶段，首帧绘制后自动淡出。系统启用「减少动态效果」时直接展示完整插画。独立预览只播放开场，点击「进入村庄」才加载三维场景。

`intro/build.cjs` 生成内联插画、样式和加载提示。先运行 `node build.cjs` 更新村庄，再运行 `node intro/preview.cjs` 生成独立的 `intro.html`，线上通过固定入口返回最新村庄。本地预览与村庄页面放在同一目录。

## 气鼓鼓小鸡

[打开观山村](./index.html#orbit) · [直接续玩小鸡](./chick/index.html)

在「场景与玩法」中点「气鼓鼓小鸡」。入口显示这个浏览器上次玩的关卡，点击即可继续。未玩过从第 1 关开始。游戏右上角和弹窗里的「回村」都返回最新的番仔楼全景。进度使用同一站点的本机存档。

[本地小鸡](./chick/index.html)与[本地村庄](./index.html)需保留相对路径。修改小鸡源码后先运行 `node chick/build.cjs`，然后构建村庄。村庄构建会将小鸡 HTML 的 SHA-256 前 12 位写入入口。照准发布时分别上传两个版本，小鸡页面先上传。使用 `node chick/tools/serve.cjs` 可在同一来源预览两个页面。详见[玩法和本地验证](./chick/README.md)。

本次照准村庄页面 SHA-256 为 `103eaeb436eaf21f491c03edba503e18579b8785fb221fca8d38b99252fbb35c`。

## 进入场景

离开云城时，神龙或仙剑会在一万米处悬停。途中按 X 悬停，WASD 移动，F 切换俯瞰，空格上升，Q 下降。按住 Z 快升、B 快降，松开制动。按 Shift 加空格继续登云，按 V 自动回到起飞处。

| 目的 | 操作 | 直达入口 |
| --- | --- | --- |
| 实拍与模型对照 | 选择机位，拖动分界线。点「自由环看番仔楼」可回到村庄 | [石阶转角](./index.html#sculta) · [主副楼](./index.html#sculta-3-8) · [楼后](./index.html#sculta-xin) · [屋顶](./index.html#sculta-3-7) |
| 听古厝讲解 | 全景中按 B 选古厝，点「找讲解员」。也可以收起武器步行到门前，按 N 或点击提示 | [番仔楼讲解](./index.html#host-fanzai) · [讲解点说明](./docs/heritage-hosts.md) |
| 查找院落 | B 打开村落导览。选择古厝，切换全景、门前细节或步行。靠近可开合的木门时，门扇会让行 | [古厝导览](./index.html#guide) |
| 查找原小学附近 | 在导览中选择原观山小学线索、山间球场 | [红框地块](./index.html#school) · [山间球场](./index.html#court-ground) |
| 近看植物和鸟 | 点选茶园、松针、檐下家燕或林下白鹇 | [茶树](./index.html#tea) · [松树](./index.html#pine) · [家燕](./index.html#swallow) |
| 人物试演 | 在人物行走中点「近看人物 → 人物试演」。拖动环视，滚轮或双指缩放，空格暂停，左右方向键逐帧，支持 0.25 倍速 | [眼球和眼睑](./index.html?human=1#eyes) · [造型](./index.html?human=1#heroes) · [守军](./index.html?human=1#guards) · [斜刘海](./index.html?human=1#hair) · [手部](./index.html?human=1#hands) · [跑姿](./index.html?human=1#run) |
| 人物漫游 | WASD 移动，按住空格跑，K 跳，C 蹲，Z 趴，L 切换视角锁定，J 选择落点 | [人物](./index.html#person) · [屋顶](./index.html#roof) |
| 筋斗云 | 孙悟空本体按 V 默认腾云，其他角色按 I 选择「筋斗云 · 起飞」。巡航留下宽尾迹，疾飞出现金色喷流。飞行高度栏可选择本机配乐，随速度变速，落地暂停 | [村庄](./index.html#person) |
| 御剑 | V 起降，WASD 飞行，空格或 E 上升，Q 下降，Shift 加速。持续上升会逐渐提速，Shift + 空格启动约 20 秒的万米登云 | [御剑](./index.html#fly) · [空岛](./index.html#sky) |
| 载具 | 按 I，数字 1–6 选择，回车出发。WASD 操纵，Shift 加速，X 制动，R 换乘，E 离开。御剑、骑龙和战机都能按住 Z 快升、B 快降 | [选车](./index.html#rides) · [摩托车](./index.html#motorcycle) · [马](./index.html#horse) · [神龙](./index.html#dragon) · [99B 坦克](./index.html#tank) · [跑车](./index.html#car) · [六代概念机](./index.html#jet) |
| 载具演练 | J 或左键开火，T 换靶。战机按 K 切换空对空和空对地导弹，从左右机翼交替发射。骑龙时 H 进入狩猎，F 拾取，C 进入对战，N 下潜或出水 | [战机](./index.html#jet) · [骑龙狩猎](./index.html#dragon-hunt) · [骑龙对战](./index.html#dragon-arena) |
| 百亩青潭 | 村里点「青潭」，或在空投地图点「青潭」选水面落点。按 R 看鱼谱和近看鱼，F 抛竿和收线。水中 G 巡航至潭底，Q 下潜，空格上浮，Z / B 快升快潜，游到浅水时 E 上岸 | [码头](./index.html#lake) · [全景](./index.html#pond) · [入潭口](./index.html#inlet) · [瀑布](./index.html#falls) · [溪源俯瞰](./index.html#headwater) · [钓鱼](./index.html#fishing) · [潜水艇](./index.html#submarine) · [骑龙下潜](./index.html#dragon-dive) · [玩法和范围](./docs/pond.md) |
| 霁雪岭 | 村里点「滑雪」，选单双板。W 出发，A D 转弯，S 控速，X 刹停，Shift 收身，按住空格蓄力后松开起跳。M 选路线或瞬移，E 乘索道，C 切天气，V 换视角 | [开始滑雪](./index.html#snow) · [时速 120 挑战](./index.html#snow-fast) · [玩法与实测](./docs/snow-release.md) |
| 天阙切磋 | 按 R 拜访 15 位神仙，G 换装，T 补给。Q、E、X 使用剑法。擂台 J 攻击，K 闪避，L 施法。获胜后学习技能书。战斗时按 O 打开技能选择，按 Y 施放 | [御剑登云](./index.html#sky) · [操作和资料](./docs/cloud-city.md) |
| 春景 | 从村落导览中选「风物与漫游」。桃花近摄定位到林中一段实枝，可以拖动环绕、滚轮拉远 | [油菜花](./index.html#canola) · [梯田全貌](./index.html#canola-air) · [桃花近摄](./index.html#peach-flower) · [进桃林](./index.html#peach) · [俯瞰桃林](./index.html#peach-air) · [樱花大道](./index.html#sakura) · [竹径](./index.html#bamboo) |
| 林间猎场 | G 打开装备栏。1 至 5 选择山刀、弓箭、步枪、狙击枪和仙剑。右键瞄准，左键使用。F 拾取 | [林间猎场](./index.html#hunt) · [家燕停栖点](./index.html#sky-hunt) |
| 真人 CS | 选地图、步战或骑龙和总人数。天庭千人局有持枪天兵、持弓天兵、镇门天将和 15 位天宫神仙。进入对战默认第一人称，V 切换人称，R 回身，长按左键连发。Esc 暂停释放鼠标，继续后恢复视角并重新请求锁定。P 切换锁定 | [选图大厅](./index.html#cs) · [山田演武场](./index.html#arena-8) · [赤砖古巷百人局](./index.html#arena-alleys-100) · [骑龙打山海货场](./index.html#dragon-arena-wharf-100) · [南天门千人局](./index.html#arena-heaven-1000) |
| 天气与声音 | 点右上角天气改变风向、风速、阳光和降水，U 切换声音。首次操作后浏览器才可播放 | [天光与云](./index.html#clouds) |
| 夜游 | 选「晴夜观星」到屋顶，拖动环顾。「推移」让时间连续前进，「回到原视角」保留夜色 | [屋顶观星](./index.html#stars) · [夜间石阶](./index.html?hour=21#streetlamp) |
| 观星与烟花 | 从村庄右上角的天气按钮进入「晴夜观星」，选好节目后点「燃放烟花」。三个烟花直达链接打开后自动开演 | [月面](./index.html#moon) · [银河](./index.html#galaxy) · [无人机联演](./index.html#drones) · [随机烟花](./index.html#random-fireworks) · [经典烟花](./index.html#fireworks) |
| 雷雨 | 露天行走或低空御剑时留意预警。主动引雷可观察坠落与复活 | [引雷试炼](./index.html#thunder) |
| 山间球场 | WASD 移动，空格站投，J 跳投。篮下 F 灌篮。防守时 J 盖帽，E 断球。Esc 暂停 | [白天打球](./index.html#basketball) · [夜场](./index.html?hour=21#basketball) |

拖动观察，滚轮或双指缩放。全景浏览时缩放会参考指针处的表面深度。点「实景对照」可按左右箭头切换照片和估算机位。H 隐藏或恢复界面，R 回到当前视角起点，附近没有可拾取猎物时 F 切换全屏。

## 模型与资料

霁雪岭为原创雪山，参考古尔马尔格的三站标高和高山雪场的地貌。查看[设计依据与参考影像](./docs/snow-mountain-plan.md)、[六段滑降路线图](./docs/snow-route.svg)和[操作与实测记录](./docs/snow-release.md)。

- [Sculta 建模和实拍机位校准](./sculta/README.md) · [结构 GLB](./sculta/fanzai.glb) · [精细 GLB](./sculta/fanzai-detailed.glb)

- [逐栋院落登记](./docs/heritage-refs.md)与[命名依据](./docs/heritage-aliases.md)区分了多图核对、位置推定和只有屋面轮廓的地点。番仔楼、功藏厝和另外 21 组共 23 个古厝导览点。数量和门牌尚未全村实测。
- [小学附近影像](./docs/schoolyard.md)记录了已辨认的屋顶和球场。仍未取得足以认定原教学楼的照片。
- [地形来源](./assets/geo-sources.json)、[村屋对照](./docs/opposite-refs.md)、[近景植被](./docs/trees.md)、[天气物理](./docs/physics.md)与[天空](./docs/sky.md)记录各项数据的范围。山体、田地、树种和被遮挡的建筑细节有推估成分。
- [人物](./docs/walker.md)、[装备](./docs/equipment.md)、[动物](./docs/wildlife.md)、[对战](./docs/arena.md)说明场景操作。演武场、猎场、仙剑和 NPC 均为游戏创作。

[离线植物素材册](./checks/plant-library/index.html)和[植物素材压缩包](./checks/guanshan-plants.zip)可用 `node tools/plant-pack.cjs` 生成。查阅[演武场新旧版实测](./checks/arena/movement.html)可切换走位并查看同一时刻的血量。

## 球场与夜游

[操作、规则和验收记录](./docs/night-and-basketball.md)列出了目前可以玩的内容和模拟范围。下列文档保留了设计阶段的分工和验收计划。

- [山间球场篮球玩法](./docs/basketball-plan.md) · [一次跳投示意图](./docs/basketball-play.svg) · [运球与关节动作](./docs/basketball-dribble.md) · [篮球物理](./docs/basketball-physics.md) · [镜头与进球集锦](./docs/basketball-camera.md)
- [夜景与星空方案](./docs/night-sky-plan.md) · [天空与日照](./docs/sky.md)
- [霁雪岭滑雪地图规划](./docs/snow-mountain-plan.md) · [路线与高程图](./docs/snow-route.svg)。可从村庄的「滑雪」入口进入。

## 照片能核对哪些地方

以南安眉山乡观山村池塘湖番仔楼为对象。以下列出最早的 8 个机位，完整清单和各栋房屋的机位说明见 [photos.js](./src/features/tour/ui/photos.js)。

| 编号 | 参考 | 建模依据与局限 |
| --- | --- | --- |
| 01、04、05、06 | [海峡乡村杂志社](https://www.peopleapp.com/rmharticle/30049139039) | 正面主副楼关系、右后角、对面梯田与村屋、石阶两侧低墙。坡度与尺寸未经测量。 |
| 02、07 | [闽南网《泉州记忆》](https://www.mnw.cn/nanan/ml/2478156.html) | 转角石柱、砖拱、台阶。依据俯拍图上可见的转折点布置道路、溪桥和建筑轮廓。树冠下的路段采用插值。 |
| 03 | [新华网，成冬冬摄](https://www.zytzb.gov.cn/zytzb/2024-12/23/article_2024122309344930724.shtml) | 参考右后侧木护栏、石墙、排水构件。不同照片所见护栏状态有差异。 |
| 08 | [东南网，林婕](https://qz.fjsen.com/wap/2020-12/11/content_30573238_0.htm) | 二层石栏、砖柱、外廊地面和灯笼。结合文字资料，主楼按每层四面、每面七个拱位建模。 |

建筑细节还参考了[南安电视台采访](https://www.sohu.com/a/350470863_673065)和[《石狮日报》](https://ssrb.fjdaily.com/pc/con/202311/10/content_318959.html)。

公开照片未完整覆盖背立面、左侧夹巷、连接处及所有门窗。模型按画面比例推估，日照、植被、远处建筑和田块只还原大致分布。实拍对照的四个机位使用建筑标注点拟合相机，其余机位由目视估算。实地通行条件请以现场为准。

## 本地开发

使用 Node.js 20 运行 `npm ci`，再运行 `npm run build`。安装 Chrome 后可用 `npm test` 在断网浏览器中验证交互。页面模板为 `page.html`，交互与镜头在 `src/main.js`，图片来源与机位在 `src/features/tour/ui/photos.js`，建筑在 `src/world/village/rendering/house.js`，材质、地形与光影分别在 `src/world/graphics/model.js`、`src/world/terrain/application/land.js` 和 `src/world/graphics/atmosphere.js`。字体及 Three.js 许可在 HTML 末尾。

专项检查包括 `node test.cjs complete`、`node test.cjs gates`、`node test.cjs scope`、`node test.cjs huntplay`。另见[对战回归](./docs/arena.md)和[性能实测](./docs/scene-performance.md)。
