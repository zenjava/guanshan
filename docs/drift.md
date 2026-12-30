# 黄旗尖漂移赛车

村庄顶部的「漂移赛车」和 `#drift` 都会进入选车页。用手指或鼠标拖动车身，查看每辆车的灯组、翼面和轮毂。选择上山或下山，再选择「第三人称」追车或「第一人称」驾驶舱，点「开始比赛」。首次进入默认第三人称。

## 怎么跑

起步倒数 3 秒，可提前按住油门。发车后计时 300 秒。左上角显示前方线形、弯向、距离和海拔。红色提示出现时先刹车，入弯后轻点手刹，同时向弯心转向，松开手刹并回正或反打方向。轻巧后驱车更容易起漂，四驱车的抓地力更强。第一人称能看到指针、方向盘、握持动作和车头，第三人称可看清车尾与路面。

每个发卡弯的两个来车方向都设有 80 米、40 米预告牌。接近弯道时，小地图会按当前行驶方向提示左、右发卡弯和游戏建议弯速。若前面还有反向 S 弯，先按近处提示过弯。弯心两条磨胎印能帮助判断收线位置，经过时不会改变抓地力或得分。

驾驶舱内，方向盘顶部的浅色标记随轮圈旋转，可用于观察反打和回正。左表按各车的红线转速绘制，右表显示时速。手机竖屏驾驶时，数字速度显示在计时器下方。

| 动作 | 键盘 | 触屏 |
| --- | --- | --- |
| 选车 | 数字 1–5 | 点击车款 |
| 起步 | Enter | 开始比赛 |
| 油门与制动 | W 和 S，或上下方向键 | 油门、刹车 |
| 转向 | A 和 D，或左右方向键 | 左右箭头 |
| 手刹漂移 | 空格 | 按住手刹，配合方向和油门 |
| 第一、第三视角互切 | C | 第一人称、第三人称 |
| 在当前里程处复位 | R | 复位 |
| 暂停、继续 | P 或 Esc | 暂停、继续比赛 |
| 技能选择、释放 | O 和 Y | 右侧技能按钮 |

计分按前进的米数加漂移分计算。漂移分同时看行进距离、侧滑角和连漂时间，最高可获得五倍漂移加成。撞护栏会损失速度、打断连漂并扣 20 分，得分下限为零。计时结束后可重赛、回车库换车换方向或回村。暂停菜单也可直接退出。切换标签或窗口失焦时自动暂停，技能选择时沿用村庄暂停机制。上山与下山分别保存本机最高分，使用浏览器同源 localStorage 的 `guanshan.hill.v1.1` 与 `guanshan.hill.v1.-1`，不可写时仍可比赛。

## 赛道与车辆依据

赛道属于原创山地限时挑战，全程中心线长 20.306 公里，包含 25 处变半径发卡弯、连续 S 弯和起伏路段。上下山沿同一条路反向行驶。成绩取决于五分钟内的驾驶表现，无需整条跑完。茶垄景观参考观山村眉峰的茶园环境，沿用用户指定的「黄旗尖」场景名。路线、高程、标志物位置均为玩法设计，不能作为现实导航资料。[观山村皇旗尖休闲茶庄园](https://www.ly.com/scenery/BookSceneryTicket_471779.html)

选车范围参考《头文字D》系列公开车型表。下表的长、宽、高、轴距为所选量产款比例基准，单位为毫米，各年款及改装件会有差别。

| 车型与系列车表 | 长 × 宽 × 高 | 轴距 | 尺寸来源与外形参考 |
| --- | --- | ---: | --- |
| [Toyota Sprinter Trueno AE86](https://initiald.sega.jp/inid8/sp_car_toyota.html) | 4205 × 1625 × 1335 | 2400 | [丰田车型沿革](https://www.toyota-global.com/company/history_of_toyota/75years/vehicle_lineage/car/id60009032/) · [三门车实拍](https://www.goo-net-exchange.com/usedcars/TOYOTA/SPRINTER_TRUENO/700050038130241013001/) |
| [Mazda RX-7 FD3S](https://initiald.sega.jp/inid8/sp_car_mazda.html) | 4285 × 1760 × 1230 | 2425 | [2000 年车型资料](https://www.nengun.com/oem/mazda/rx-7-fd3s/rx-7-november-2000-brochure) · [车身实拍](https://www.carphotographers.com.au/gallery/mazda-rx7-fd3s-for-sale) |
| [Nissan Skyline GT-R BNR32](https://initiald.sega.jp/inid8/sp_car_nissan.html) | 4545 × 1755 × 1340 | 2615 | [日产典藏](https://www.nissan-global.com/EN/HERITAGE_COLLECTION/skyline_gt-r_1989.html) · [车尾实拍](https://rmsothebys.com/auctions/az17/lots/r241-1989-nissan-skyline-gtr/) |
| [Mitsubishi Lancer Evolution III CE9A](https://initiald.sega.jp/inid8/sp_car_mitsubishi.html) | 4310 × 1695 × 1420 | 2510 | [量产车数据](https://response.jp/assistance/catalog/model/MI/S022/F001/M003/G001/) · [三菱参赛车照片](https://www.mitsubishi-motors.com/jp/brand/motorsports/wrc/1996/) |
| [Honda S2000 AP1](https://initiald.sega.jp/inid8/sp_car_honda.html) | 4135 × 1750 × 1285 | 2400 | [本田技术资料](https://www.honda.co.jp/factbook/auto/s2000/199904/050.html) · [敞篷车实拍](https://auctions.hampsonauctions.com/auction/lot/lot-52---1999-honda-s2000-jdm-spec/?lot=2562&sd=1) |

三维车壳、车手、车牌、涂装、轮圈、仪表和赛道均由本项目代码生成。发动机、制动和轮胎声由 Web Audio 合成，接到原有动作音量总线。无外部音乐、角色、贴图下载或其他游戏模型。车重影响、抓地力、扭矩、变速点与驾驶辅助均作游戏化简化。

驾驶舱的左右后视镜有各自的后向相机。可见的镜片按当前车辆姿态绘制车身侧面、身后的路段和远山。静止时复用上一帧，快速转弯时及时更新。镜像中只绘制选定的物体和附近路段，未重复计算动态阴影和主画面的后处理。退出时释放渲染目标。

## 开发与检查

- `src/features/drift/domain/course.js` 按水平弧长积分道路切线，每 2 米保存一行中心线、坡度、曲率和横向基向量。弯道两端通过渐变曲率过渡。
- `src/features/drift/domain/handling.js` 用固定 1/120 秒步长积分简化自行车模型，考虑坡度、车速阻力、油门与制动时的横向抓地、手刹降低后轮抓地和车身滑角。键盘保留少量方向辅助，碰撞边界按车身投影宽度计算。长帧最多补算 0.25 秒运动，比赛时钟单独按可玩时间计时。
- `src/features/drift/rendering/pass.js` 按 80 米区块载入附近路段，同时保留不超过 6 段。护栏、植被、标线分材质合批，岩壁使用实例几何。沿用村庄 HDR 和已有植物、岩石纹理。
- `src/features/drift/rendering/cars.js`、`src/features/drift/rendering/mesh.js` 生成车身曲面、轮拱、车胎和仪表。`src/features/drift/rendering/stage.js` 使用独立相机与场景、村庄现有 WebGL 渲染器和后处理。车库静止、暂停及结算时按需重绘，退出后释放独有资源。
- `src/features/drift/application/index.js` 管理入口、时钟、输入、状态和技能兼容，`src/features/drift/ui/interface.js` 提供触屏与键盘界面，`src/features/drift/audio/sound.js` 处理发动机和摩擦声。
- 本地浏览器扩展检查页中点击「验收漂移」可用相同固定步长代码加速走完五分钟。检查五车选择、双向共用路形、按键和多点触控、视角、漂移、暂停、复位、计时、护栏、重赛和退出。另有车库、驾驶舱、追车三个画面按钮。检查脚本 `tools/drift-checks.cjs` 不随产品页面载入。
- 仅带 `inspect` 的页面提供只读快照 `window.villageStatus().drift`。加速接口 `window.driftStep(seconds)` 仅出现在同时带 `inspect` 和 `qa=hydro` 的检查 iframe 中，不写入比赛最高分。
