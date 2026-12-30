# 村庄的启动和活动调度

[源码目录导航](../src/README.md)按玩法与职责列出入口。底层时间、资源、Worker 和渲染能力的依赖方向与释放时机见[技术架构](./technical-architecture.md)。

## 从哪里改起

| 要改的行为 | 负责模块 | 边界 |
| --- | --- | --- |
| 资源传输、重试、拆包、解压、图片解码 | [资源装配](../src/engine/resources/pack-reader.js)、[读取策略](../src/engine/runtime/pack-reader.js)、[浏览器实现](../src/engine/platform/browser/asset-io.js) | 不依赖场景、活动或材质名称 |
| 资源用途、材质并发、哪些资源必须提前到齐 | [scene-resources](../src/world/graphics/scene-resources.js) | 继续导出原读取接口，供启动脚本和离线包复用 |
| 渲染器、阴影、灯光、后处理 | [village-renderer](../src/app/startup/village-renderer.js) | 只在启动时创建，特写焦距通过回调实时读取 |
| 海拔、山溪、建筑、植被、游览点 | [build-landscape](../src/app/startup/build-landscape.js) | 复用已提交的几何任务，缺少结果时走原有回退路径 |
| 地址变化与当前场景的优先级 | [navigation](../src/app/routing/navigation.js) | 处理面板、地图和活动对地址的占用，剩余地址交给村庄 |
| 活动创建、按钮、直链、调试状态 | [activities](../src/app/routing/activities.js) | 组合实际控制器和适配器，保留既有外部名称 |
| 每项活动的步长、转场、特殊按键和技能 | [activity-adapters](../src/app/routing/activity-adapters.js) | 只依赖注入的控制器，可独立验证 |
| 互斥、保存、退出、恢复、输入分发 | [activity-host](../src/engine/runtime/activity-host.js) | 不依赖浏览器、Three.js 或具体玩法 |
| 标识、别名与活动状态 | [mode-registry](../src/engine/runtime/mode-registry.js) | 两类活动共用，只在装配时建立索引 |
| 天宫、篮球、真人 CS 和载具 | [world-systems](../src/app/routing/world-systems.js) 与 [world-modes](../src/app/routing/world-modes.js) | 前者连接实际控制器，后者选择当前帧、导航与输入的处理者 |
| 技能窗口和场景间的操作交接 | [skill-session](../src/features/skills/application/skill-session.js) | 分离技能界面和战斗暂停、装备、飞行及坐骑状态 |
| 附近球场入口 | [court-presence](../src/features/basketball/application/court-presence.js) | 处理球场局部坐标、进入范围和提示可见性 |
| 对战快捷键和名牌 | [arena-input](../src/features/arena/input/arena-input.js) 与 [arena-markers](../src/features/arena/ui/arena-markers.js) | 分离对战按键、坐标投影和遮挡筛选 |
| 应用装配、村庄镜头和每帧调用次序 | [main](../src/main.js) | 持有共享时钟、主循环和视角快照 |

启动时，地形构建先等待 CPU 要采样的数据。其余材质可以在装配角色期间继续解码。第一帧前仍等待 materials.complete。几何任务在完成或启动异常后关闭。

## 接入一个独占活动

1. 控制器提供实时 active、enter(leave)、key(event)、keepRoute() 和 clearInput()。也可以用 clearSkillInput() 清理技能输入。按需提供 resize、skillStage、skillContext 和 status。
2. 在 activities 中创建控制器，传给 activity-adapters 中对应的活动组。简单活动只需声明唯一 id、controller 和 tick。直链别名使用 matches，特殊调用签名使用 start 和 navigate。状态为 active 时，控制器独占事件和帧更新。
3. 在 [page.html](../page.html) 放置 id 为「活动标识-open」的按钮，绑定逻辑自动接入。山河图上的地理标记、导览文案等内容仍由各自模块维护。
4. 控制器退出时先解除占用、移除自己的监听并还原共用相机，再调用 leave。普通退出由调度器恢复快照。finish 只有在已处理返回时才返回真值。跨活动用 transfer 传递原始返回点，避免把中转现场保存成新的起点。

调度器只读取控制器的实时状态。单次退出回调重复触发不会覆盖后续场景。未生成过人物时，环绕视角的恢复跳过人物放置，避免把初始零坐标作为出生点。

## 时间和相机

- 滑雪和漂移保留原始非负帧间隔。技能步长上限分别为 0.20 秒与 0.16 秒，漂移在车辆更新回调中推进技能。
- 赛马、漂流和青潭单帧最多推进 0.16 秒。漂流与青潭共享村庄时钟和水面绘制。页面隐藏时停止推进物理，赛马与漂流仍以零步长刷新技能。
- 岩洞和山河图共用导航状态。山河图打开时优先处理地图操作。

## 接入使用村庄角色或相机的玩法

在 world-systems 中装配控制器，在 world-modes 中注册描述对象。每项提供 id、controller、enter，可以按需设置 matches、frame、pilot、stage、clear、key 等行为。普通活动的返回依赖快照。借用角色或坐骑的玩法由原控制器管理归还，保留原有的物理求解和摄像机切换。

| 模式 | 帧处理 | 状态交接 |
| --- | --- | --- |
| 篮球 | ownClock 直接接收帧时间戳。负步长只刷新技能，零步长仍绘制 | 菜单和静止回放可跳过绘制，尺寸变化标记重绘 |
| 天宫 | frame 推进一次村庄时间，离开当帧不再更新天宫音频 | 升空时暂停原载具，支持高空悬停、返村或进入对战大厅 |
| 真人 CS | busy 在更新时间之前检查瞄准时的 GPU 栅栏。骑龙时由 pilot 接管移动 | 已暂停的对局关闭技能窗口后仍保持暂停。普通对局只恢复由技能窗口触发的暂停 |
| 载具 | pilot 更新驾驶，进入青潭后立即结束当前村庄帧 | 取消选择恢复原视角。已有神龙与对战直链的临时神龙使用各自的归还方式 |

每次读取当前模式都以控制器的 active 为准，避免同步维护第二份状态。技能上下文为空字符串表示当前禁止使用技能，只有缺少上下文时才回退到村庄。村庄的狩猎和剑法仍会使用战斗冷却计时。战斗界面隐藏时跳过面板数据组装，可见时复用投影缓冲并按需更新标签。

## 浏览器验证

安装依赖后，在项目根目录运行 `node tools/architecture-preview.cjs`，用 Chrome 打开 [本机检查页](http://127.0.0.1:54589/checks)。脚本只在本机提供页面，检查在浏览器执行，无需创建 WebGL 上下文。更改检查用例后重启服务并刷新。检查页不进入生产构建。

真实 3D 验证另需按 [网页分包发布](../README.md#网页分包发布) 在本机 checks/web 准备好版本目录和 current，或使用已有预览。先从全景环视直接进入青潭和漂流并退出，确认原地址恢复。再逐个进入赛马、赛车和滑雪。最后切换到人物行走，分别从山河图和直链进入活动，确认返回后视角、按键和技能窗口可用。

第二轮检查覆盖加载和恢复、菜单与回放时钟、升空、神龙借用、百人场景路由、名牌复用、技能暂停和 GPU 调度。手动检查时从篮球自由练投打开技能，关闭后暂停并返回。再从载具选择神龙，骑龙进入真人 CS，按 Esc 后打开并关闭技能，确认对局保持暂停。退出应回到原神龙。登云后悬停，继续到万米天宫，返回应先停留在高空，再降回村庄并下龙。

## 第二轮本地验收记录

Chrome 插件单标签页串行测试。上一轮构建为 `e54fc02e6dd5`，本轮为 `a253fcc29a6d`。两版各有 175 个资源文件，仅主程序脚本不同。独立浏览器检查 28 项通过。百人场景使用路由和模拟名牌验证，实机对战采用玩家与 8 名对手。

性能抽样使用本地预览副本和同一全景环视相机，画布为 2378 × 1324。主界面显示后预热 12 帧，再通过 requestAnimationFrame 采集连续 144 个可见帧间隔。下表为毫秒，P95 表示 95% 的样本不超过该值。临时测量界面不进入正式构建。

| 顺序 | 版本 | 前 48 帧均值 | 后 96 帧均值 | 后 96 帧中位数 | 后 96 帧 P95 |
| --- | --- | ---: | ---: | ---: | ---: |
| 第一轮先测 | 旧 | 38.18 | 72.45 | 33.40 | 82.40 |
| 第一轮后测 | 新 | 37.59 | 39.24 | 34.00 | 74.90 |
| 第二轮先测 | 新 | 40.97 | 50.96 | 41.60 | 142.50 |
| 第二轮后测 | 旧 | 35.07 | 50.35 | 40.60 | 108.40 |

后 96 帧的中位数分别增加 0.60 和 1.00 毫秒。两轮均值及 P95 波动较大，样本不足以确认所有玩法下性能持平。此处只记录最终构建的两轮完整对照，调试中间版本和未完成采样的页面未计入。
