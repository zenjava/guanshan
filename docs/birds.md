# 观山村番仔楼的鸟类

## 可以确认到哪里

[南安市人民政府的眉山乡概况](https://www.nanan.gov.cn/zjna/xzjdgk/ms/)把观山村、太山村列为同乡两个行政村。尚未找到可定位到观山村番仔楼的这两种鸟的实拍资料。模型中的数量、栖位、飞行路径和缆线都属于场景创作。

- **白鹇（Lophura nycthemera）有乡内记录。** 2026 年 11 月，太山村村民发现受伤白鹇，乡林业站参与接收救护。[海峡都市报](https://www.hxdsb.com/html/content/qz/45bf1d034b7a4346a9c8452ff4116fc0.shtml)和[泉州晚报](https://www.qzwb.com/gb/content/2026-12/04/content_9265367.htm)报道了同一起事件。建模选用成雄鸟的形态，没有推定获救个体的性别，也没有据此判断当地种群数量。
- **家燕（Hirundo rustica）有南安市域记录。** 2004 年 9 月的[厦门观鸟会南安淗江及沿途观察帖](https://xmbirds.cn/bbs/index.php?mode=linearplus&showtopic=22958)列有家燕。该地点无法证明眉山乡或观山村有家燕。两只家燕用于表现闽南乡村的暖季景象。

## 外观与动作参考

1. 家燕依据[生物多样性知识平台](https://wiki.biodiversity.cern.ac.cn/index.php/%E5%AE%B6%E7%87%95)、[停栖照片](https://www.watchinese.com/article/2022/26100)和[飞行照片](https://dofbasen.dk/danmarksfugle/art/09920)，用蓝黑背羽、栗色额喉、深胸带、浅腹及有白斑的深叉尾区分。两只错时起飞，沿楼侧出檐，掠过田边再减速回到缆线上。起飞、滑翔、转弯、收翅时改变手部飞羽弯曲、尾羽开合及身体侧倾。
2. 白鹇依据[国家林草局](https://www.forestry.gov.cn/lyj/1/dfdt/20260901/686788.html)、[昆明动物研究所](https://datacenter.kiz.ac.cn/DataBase/BirdDetail/380)和[物种照片](https://birdsoftheworld.org/bow/species/silphe/cur/multimedia?media=photos)，表现后披黑冠、红色面部裸皮、黑色腹羽、带深色细纹的白羽、白色中央长尾羽及红足。默认在楼后林缘活动，间或低头、步行或短距离振翅。
3. 照片只作外形参考。翅膀、尾羽、喙、足爪和躯干均由三维几何生成。羽轴、羽枝、颜色分区和受潮光泽在材质里计算。网页无须下载或分发上述照片。

## 家燕成鸟造型

参考[香港观鸟会的家燕成鸟照片](https://avifauna.hkbws.org.hk/species/0300/036500)与 [Birdfact 飞行照片](https://www.birdfact.com/birds/swallow)。调整额头到短喙的过渡、鼻孔、嘴角刚毛和眼缘，收窄胸带中央，腹部保留暖白色。两翼各有三层羽片，收翼、展翼与腕部弯曲共用顶点顺序。十二根尾羽中最外侧一对逐渐收细，白斑在羽片自身的纹理坐标上绘制，展尾时随羽片转动。比例为游戏造型，照片仅供观察。

## 家燕飞行动力学

[野外觅食研究](https://pmc.ncbi.nlm.nih.gov/articles/PMC4992715/)测得平均空速 9.5 m/s、平均转弯半径 5.1 m，6.6 Hz 是含滑翔的全程平均拍频。[风洞实验](https://pubmed.ncbi.nlm.nih.gov/11533124/)中两只家燕的拍频最低点分别在 8.9 和 8.7 m/s，低速时抬身、展尾。社区项目 [Flappy](https://github.com/purdue-biorobotics/flappy) 供动力学分解参考，未引入外部仿真器。

村庄与猎场共用 `src/features/hunting/domain/swallow-flight.js`。沿已有航线以最多 1/120 秒的子步积分地速，用地速向量减水平风得到相对空速。根据推力、空速平方阻力、转弯附加阻力和重力沿航线的分量调速。前视 1.5 米估算水平转弯，按 atan(v²κ/g) 计算目标侧倾。逆风爬升时补拍，下降或快速过弯时允许停拍，进近按剩余距离限制速度。扑翼频率以 8.8 m/s 为低点，停拍期间逐渐降低振幅，落脚前伸腿、展尾再收翅。推阻系数、拍频曲线、切换阈值与刹车距离是为游戏选取的近似参数，未逐帧拟合野外轨迹。

## 场景接入

`createBirds(scene, ground)` 返回 `tick(time, camera, air)`。时间单位为秒，`ground(x, z)` 返回地面高度。读取 `air.uVelocity.value` 的水平风、`air.uRain.value` 的降雨强度和 `air.uWet.value` 的湿润程度。静风下照常飞行，起雨后家燕飞完当段回到檐下并暂停起飞，白鹇转往林下。飞行动画采用弧长参数曲线、迎风变速和转弯侧倾，风场影响速度和漂移。

| 观察对象 | 锁定与释放 | 取景中心 | 建议相机相对位移 |
| --- | --- | --- | --- |
| 家燕 | `tick.watchSwallow(true / false)` | `tick.swallowTarget` | `[0.132, 0.064, 0.325]` |
| 白鹇 | `tick.watch(true / false)` | `tick.target` | `[0.29, 0.248, 1.55]` |

取景建议用约 29° 垂直视角。进入观察时会将该个体放回预设观察点并暂停离开，保留呼吸、眨眼和转头。退出后恢复日常活动。

## 林间停栖点

番仔楼附近的家燕与林间四只家燕分别活动。选择「装备」里的「飞鸟」进入[树枝停栖点](../index.html#sky-hunt)。新开场时，第一只在树枝上收翅，第二只在地面觅食，其余两只继续飞行。枝条的局部位置、爪下高度和地面坡度参与脚部定位。栖位和停留时长用于游戏体验，没有将其当成当地的鸟类调查数据。

## 验证范围

- `node tests/swallow-flight.cjs` 覆盖两只村庄家燕和四只猎场家燕，分别检查静风、2.2 m/s 和 7 m/s 下的位移、旋转、拍滑转换、展尾落脚及猎场射线检测。

- `node checks/birds/motion.cjs` 按每秒 60 帧模拟 0、2.2 和 7 米每秒三档风速，每档 72 秒，第 58 秒后降雨。记录家燕中心对场景地表的高度差、主楼包围盒相交、旋转步长、回线和观察锁定。此测试不覆盖每一片树叶、每根屋檐构件和飞羽的精细碰撞。
- `node checks/birds/render.cjs swallow` 与 `node checks/birds/render.cjs` 用离线 Chrome 分别渲染家燕、白鹇的近景与动态姿态。独立检查图仅含鸟类、缆线和测试地面，完整场景的遮挡及光照以网页为准。
