# 观山村技术架构

[玩法架构](./village-architecture.md)说明哪个场景接管角色、输入和相机。本文说明这些场景如何共用时间、任务、资源和渲染能力。两套划分可以同时使用。例如，真人 CS 决定何时需要最新的深度采样，渲染层管理 GPU 栅栏，时钟负责保留延后的帧间隔。

## 依赖方向

下图的实线表示主要源码导入方向。运行时的回调通过参数传入。运行时模块无需导入浏览器或 WebGL 实现。

```mermaid
flowchart TD
  entry["入口和装配点<br/>village-entry / main"]
  app["app<br/>玩法策略与场景装配"]
  features["features / world<br/>玩法、世界与场景资源"]
  presentation["presentation<br/>共用界面"]
  resources["resources<br/>资源接口装配"]
  runtime["runtime<br/>帧循环、启动、任务和重试"]
  platform["platform/browser<br/>浏览器与传输"]
  rendering["rendering<br/>设备、预热、栅栏和网格"]
  core["core<br/>时钟、固定步长和并发控制"]
  entry --> app
  entry --> runtime
  entry --> platform
  entry --> rendering
  entry --> resources
  entry --> core
  app --> features
  app --> presentation
  presentation --> platform
  features --> resources
  features --> rendering
  app --> runtime
  app --> rendering
  resources --> runtime
  resources --> platform
  resources --> core
  features --> core
  rendering --> three["Three.js"]
  platform --> gzip["fflate 解压回退"]
```

| 包 | 职责 | 构建允许导入的范围 |
| --- | --- | --- |
| [core](../src/engine/core/) | 数值计算、模拟时间、并发名额 | 同包 |
| [runtime](../src/engine/runtime/) | 生命周期、任务、活动互斥、手势、指针锁、音频会话和存档策略 | 同包、core |
| [platform/browser](../src/engine/platform/browser/) | 帧请求、让出主线程、HTTP、图片解码、Worker 消息、输入事件、音频和存储设备 | platform、core、fflate 解压模块 |
| [rendering](../src/engine/rendering/) | WebGL 设备、预热、栅栏、几何数据转换 | 同包、core、Three.js 主模块 |
| [resources](../src/engine/resources/) | 联接资源读取策略和平台实现，保留启动器与村庄共用的接口 | 同包、core、runtime、platform |
| [presentation](../src/engine/presentation/) | 共享界面与焦点状态 | 同包、core、platform |
| [app](../src/app/) | 玩法策略、场景构建和真实控制器的装配 | 可调用已有玩法和技术包，禁止回引 main.js、village-entry.js、tests、tools |

**依赖由使用方声明，实例由装配点提供。** 例如 [frame-loop](../src/engine/runtime/frame-loop.js) 只需要四个操作，分别是取时间、读可见性、申请帧和取消帧。[main](../src/main.js) 传入 [browserFrames](../src/engine/platform/browser/timing.js) 和村庄自己的暂停判断。测试可传入手动时钟和帧队列。逐帧调用走直接函数引用，避免在循环中扫描服务、分发全局事件或构造依赖容器。

## 运行顺序和所有权

### 从资源到第一帧

1. [网页启动器](../tools/web-starter.cjs) 可以提前开始材质传输和几何计算。主程序接手已有队列。在线和内嵌包共用 [readPack](../src/engine/runtime/pack-reader.js)，按布局校验长度，以同一缓冲区的视图拆包。只有远程请求重试，最多三次尝试，两次等待分别为 280 和 1100 毫秒。请求超时、流式进度和图片翻转由 [asset-io](../src/engine/platform/browser/asset-io.js) 处理。
2. [scene-resources](../src/world/graphics/scene-resources.js) 决定贴图用途、哪些数据必须先到和并发预算。在线地形包下载与图片解码分开限流。逻辑处理器不超过 4 个时上限分别为 3 和 3，其余设备为 8 和 16。解码失败也要归还名额。场景可提前构建，首帧前仍等待材质完成。
3. [geometry-queue](../src/app/startup/geometry-queue.js) 选择发送哪些缓冲区。调用者仍需使用的数据先截取副本。可移交的数据通过 transfer list 转移所有权。[geometry-packet](../src/engine/rendering/geometry-packet.js) 在两端共用索引、属性和包围体格式，适用于当前带索引和包围球的地形网格。骨骼、交错属性和任意材质分组没有通用序列化保证。
4. [background-jobs](../src/engine/runtime/background-jobs.js) 在一次启动内每种任务只成功提交一次。消费点调用 take 时有结果就接管，未完成就让本地主线程构建。迟到结果不能覆盖本地成果。Worker 故障后停止提交，已经完成的结果仍可领取。
5. [startup](../src/app/startup/startup.js) 决定哪些构建节点可以预热。[调度器](../src/engine/runtime/startup-scheduler.js) 在显式检查点按顺序让出主线程。切片阈值为 13 毫秒，间隔达到 60 毫秒时优先安排普通任务，让网络和 Worker 回调有机会运行。隐藏页面不依赖下一次可见帧。阈值无法强行中断单次同步构建。
6. [warmup](../src/engine/rendering/warmup.js) 等环境贴图就绪后，按首屏相机视锥选择材质，单批上传预算为 8 毫秒。编译后即使抛错也恢复先前的渲染目标。预热只影响提前准备哪些材质，场景绘制仍使用原有相机、阴影和后处理。
7. 主入口解析路由后启动帧循环。启动异常时停止帧请求。成功和异常都经过清理路径，释放几何任务通道、启动消息端口及临时渲染目标。长期使用的渲染器与场景归村庄持有，活动退出时归还相机和控制权。

### 每帧与暂停

| 决策点 | 责任方 | 保持的行为 |
| --- | --- | --- |
| 何时请求下一帧 | [frame-loop](../src/engine/runtime/frame-loop.js) | 同步尝试首绘，最多保留一个待执行帧。暂停取消请求，恢复重设时间基准，帧内暂停再恢复不会开启第二条循环 |
| 当前帧归谁 | [main](../src/main.js) 与 [world-modes](../src/app/routing/world-modes.js) | 先处理独占活动，再处理山河图与岩洞，随后交给当前模式或村庄。篮球保留独立时钟 |
| GPU 是否忙 | [arena-pacing](../src/features/arena/application/arena-pacing.js) 与 [fences](../src/engine/rendering/fences.js) | 仅在短于 11 毫秒的间隔内检查，瞄准取样可选择最近一次提交。零超时轮询，暂停时清理栅栏 |
| 消耗多少时间 | [timeline](../src/engine/core/timeline.js) | interval 只读毫秒，take 更新基准并返回裁剪后的秒数，advance 显式推进模拟时间。跳帧时先检查再消费，重置基准不清空累计时间 |
| 物理如何推进 | [fixed-step](../src/engine/core/fixed-step.js) | 物理步长和绘制频率分开。人物和天气默认 60 Hz、最多追 12 步，雪山为 120 Hz、最多追 24 步。每个求解器单独保存余量 |

## 扩展与验收

- 更换传输方式时，在平台包实现 request、unpack 和 delay，由 [resources/pack-reader](../src/engine/resources/pack-reader.js) 选择来源和装配。资源格式、重试策略和材质名称各自独立。
- 新增后台几何任务时，约定任务键、缓冲区归属和同步回退，分别在生产端、队列装配处和消费点接入。任务生命周期可复用，主线程无需等待完整 Worker 队列。
- 新增玩法时按[活动接入说明](./village-architecture.md)注册。玩法选择时间上限、暂停条件和输入权，不额外启动村庄主循环。需要固定步长时直接引用 core，避免借用其他玩法或天气模块。
- [构建检查](../tools/technical-layers.cjs)读取现有 esbuild 构建生成的依赖图。离线村庄、在线脚本、启动器和几何 Worker 都会检查。越层导入或受管模块之间成环会中止构建并输出路径。编译期常量虚拟节点单独排除。检查器与测试页均不进入游戏包。
- 浏览器回归入口为 [architecture.browser.js](../tests/architecture.browser.js)，通过 [本地预览工具](../tools/architecture-preview.cjs) 的 `/checks` 页面运行。[技术层用例](../tests/technical-layers.browser.js)包括故意越层、人工时钟、请求失败、迟到回包、真实缓冲区转移和模拟 GPU 编译异常。场景回归另用 Chrome 插件检查真实 WebGL 页面。

## 输入、声音与持久化

- [浏览器输入](../src/engine/platform/browser/input.js)维护监听范围与焦点。[指针锁](../src/engine/runtime/pointer-lock.js)区分主动释放、意外丢失和迟到的授权。[村庄输入](../src/app/input/village-input.js)决定快捷键优先级，具体玩法保留自己的映射。
- [声音会话](../src/engine/runtime/audio-session.js)处理解锁、暂停、静音与页面隐藏。[混音器](../src/engine/platform/browser/audio-mixer.js)创建声道、管理同时播放的声音。[村庄声场](../src/app/audio/soundscape.js)决定听众和环境位置，[声音面板](../src/engine/presentation/audio-panel.js)只处理界面。
- [存档策略](../src/engine/runtime/save-store.js)处理可降级的偏好读写。[赛马票据](../src/features/race/storage/tickets.js)依赖能报告写入失败的存储，避免将未完成的写入当成有效记录。[篮球历史](../src/features/basketball/storage/basketball-history.js)保留表结构与保留策略，事务交给[浏览器数据库](../src/engine/platform/browser/database.js)。
- 场景切换时，[界面状态](../src/engine/presentation/scene-surface.js)保存并恢复交互与可访问性属性，[投影状态](../src/engine/rendering/scene-state.js)管理借用的相机参数。岩洞的[地形计算](../src/features/cave/domain/survey.js)接收[渲染层](../src/features/cave/rendering/geology.js)提供的网格构造函数。

## 检查边界

[源码目录导航](../src/README.md)列出实际目录。[浏览器用例](../tests/ports.browser.js)覆盖输入、音频、持久化、退出重入与目录违规。构建检查覆盖构建图中的村庄模块。引擎各包、规则层及应用装配参与环检查。玩法与世界模块不得回引应用层。规则层可以导入规则、核心计算和 Three.js 主模块，供向量和曲线计算使用。

检查器无法识别全局变量访问、单个 Three.js 类型或所有玩法间的环。现有部分控制器仍直接使用相机、场景对象和 DOM。更换渲染后端时仍需适配这些调用。

## 目录迁移验证记录

本地对照版本为 `3408149ebeb3` 和 `075cecc72caa`。使用 Chrome 扩展、单标签页、2451 × 1285 画布，保持默认场景和画质。主界面出现后预热 12 帧，再取 144 次帧间隔。下表统计后 96 帧，单位为毫秒，越小越好。测试探针只加在本地对照页。

| 打开顺序 | 旧版 P50 | 新版 P50 | 旧版 P95 | 新版 P95 |
| --- | ---: | ---: | ---: | ---: |
| 旧、新 | 33.4 | 33.4 | 50.0 | 91.8 |
| 新、旧 | 33.3 | 41.7 | 83.4 | 133.3 |
| 暂停渲染后再测新、旧 | 33.8 | 33.3 | 50.1 | 66.7 |

新版三轮 P95 都偏高。第二轮等待新版报告超时，稍后在同一页面读取到完整结果。样本量有限，尚未定位长帧来源。该对照无法代表线上冷启动、战斗或低端设备表现。

浏览器架构检查共 55 项通过。另在最终包核对了岩洞、登云、悬停、返回村庄及小鸡关卡入口。按 `src/features/*/application` 统计，仍有 40 个文件直接导入 Three.js，10 个文件访问 `document`，两项有重叠。继续迁移时优先拆出导览和技能面板，将角色与武器的视觉更新留在各自的渲染目录。
