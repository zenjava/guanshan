# 观山村技术架构

[玩法架构](./village-architecture.md)说明哪个场景接管角色、输入和相机。本文说明这些场景如何共用时间、任务、资源和渲染能力。两套划分可以同时使用。例如，真人 CS 决定何时需要最新的深度采样，渲染层管理 GPU 栅栏，时钟负责保留延后的帧间隔。

## 依赖方向

下图的实线表示主要源码导入方向。运行时的回调通过参数传入。运行时模块无需导入浏览器或 WebGL 实现。

```mermaid
flowchart TD
  entry["入口和装配点<br/>main / startup / scene-resources / geometry-queue"]
  app["app<br/>玩法策略与场景装配"]
  legacy["既有玩法、地形和材质模块"]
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
  app --> legacy
  app --> runtime
  app --> rendering
  resources --> runtime
  resources --> platform
  resources --> core
  legacy --> core
  rendering --> three["Three.js"]
  platform --> gzip["fflate 解压回退"]
```

| 包 | 职责 | 构建允许导入的范围 |
| --- | --- | --- |
| [core](../core/) | 数值计算、模拟时间、并发名额 | 同包 |
| [runtime](../runtime/) | 生命周期、任务状态、失败重试、活动互斥 | 同包、core |
| [platform/browser](../platform/browser/) | 帧请求、让出主线程、HTTP、图片解码、Worker 消息 | platform、core、fflate 解压模块 |
| [rendering](../rendering/) | WebGL 设备、预热、栅栏、几何数据转换 | 同包、core、Three.js 主模块 |
| [resources](../resources/) | 联接资源读取策略和平台实现，保留启动器与村庄共用的接口 | 同包、core、runtime、platform |
| [app](../app/) | 玩法策略、场景构建和真实控制器的装配 | 可调用已有玩法和技术包，禁止回引 main.js、village-entry.js、tests、tools |

**依赖由使用方声明，实例由装配点提供。** 例如 [frame-loop](../runtime/frame-loop.js) 只需要四个操作，分别是取时间、读可见性、申请帧和取消帧。[main](../main.js) 传入 [browserFrames](../platform/browser/timing.js) 和村庄自己的暂停判断。测试可传入手动时钟和帧队列。逐帧调用走直接函数引用，避免在循环中扫描服务、分发全局事件或构造依赖容器。

## 运行顺序和所有权

### 从资源到第一帧

1. [网页启动器](../tools/web-starter.cjs) 可以提前开始材质传输和几何计算。主程序接手已有队列。在线和内嵌包共用 [readPack](../runtime/pack-reader.js)，按布局校验长度，以同一缓冲区的视图拆包。只有远程请求重试，最多三次尝试，两次等待分别为 280 和 1100 毫秒。请求超时、流式进度和图片翻转由 [asset-io](../platform/browser/asset-io.js) 处理。
2. [scene-resources](../scene-resources.js) 决定贴图用途、哪些数据必须先到和并发预算。在线地形包下载与图片解码分开限流。逻辑处理器不超过 4 个时上限分别为 3 和 3，其余设备为 8 和 16。解码失败也要归还名额。场景可提前构建，首帧前仍等待材质完成。
3. [geometry-queue](../geometry-queue.js) 选择发送哪些缓冲区。调用者仍需使用的数据先截取副本。可移交的数据通过 transfer list 转移所有权。[geometry-packet](../rendering/geometry-packet.js) 在两端共用索引、属性和包围体格式，适用于当前带索引和包围球的地形网格。骨骼、交错属性和任意材质分组没有通用序列化保证。
4. [background-jobs](../runtime/background-jobs.js) 在一次启动内每种任务只成功提交一次。消费点调用 take 时有结果就接管，未完成就让本地主线程构建。迟到结果不能覆盖本地成果。Worker 故障后停止提交，已经完成的结果仍可领取。
5. [startup](../startup.js) 决定哪些构建节点可以预热。[调度器](../runtime/startup-scheduler.js) 在显式检查点按顺序让出主线程。切片阈值为 13 毫秒，间隔达到 60 毫秒时优先安排普通任务，让网络和 Worker 回调有机会运行。隐藏页面不依赖下一次可见帧。阈值无法强行中断单次同步构建。
6. [warmup](../rendering/warmup.js) 等环境贴图就绪后，按首屏相机视锥选择材质，单批上传预算为 8 毫秒。编译后即使抛错也恢复先前的渲染目标。预热只影响提前准备哪些材质，场景绘制仍使用原有相机、阴影和后处理。
7. 主入口解析路由后启动帧循环。启动异常时停止帧请求。成功和异常都经过清理路径，释放几何任务通道、启动消息端口及临时渲染目标。长期使用的渲染器与场景归村庄持有，活动退出时归还相机和控制权。

### 每帧与暂停

| 决策点 | 责任方 | 保持的行为 |
| --- | --- | --- |
| 何时请求下一帧 | [frame-loop](../runtime/frame-loop.js) | 同步尝试首绘，最多保留一个待执行帧。暂停取消请求，恢复重设时间基准，帧内暂停再恢复不会开启第二条循环 |
| 当前帧归谁 | [main](../main.js) 与 [world-modes](../app/world-modes.js) | 先处理独占活动，再处理山河图与岩洞，随后交给当前模式或村庄。篮球保留独立时钟 |
| GPU 是否忙 | [arena-pacing](../arena-pacing.js) 与 [fences](../rendering/fences.js) | 仅在短于 11 毫秒的间隔内检查，瞄准取样可选择最近一次提交。零超时轮询，暂停时清理栅栏 |
| 消耗多少时间 | [timeline](../core/timeline.js) | interval 只读毫秒，take 更新基准并返回裁剪后的秒数，advance 显式推进模拟时间。跳帧时先检查再消费，重置基准不清空累计时间 |
| 物理如何推进 | [fixed-step](../core/fixed-step.js) | 物理步长和绘制频率分开。人物和天气默认 60 Hz、最多追 12 步，雪山为 120 Hz、最多追 24 步。每个求解器单独保存余量 |

## 扩展与验收

- 更换传输方式时，在平台包实现 request、unpack 和 delay，由 [resources/pack-reader](../resources/pack-reader.js) 选择来源和装配。资源格式、重试策略和材质名称各自独立。
- 新增后台几何任务时，约定任务键、缓冲区归属和同步回退，分别在生产端、队列装配处和消费点接入。任务生命周期可复用，主线程无需等待完整 Worker 队列。
- 新增玩法时按[活动接入说明](./village-architecture.md)注册。玩法选择时间上限、暂停条件和输入权，不额外启动村庄主循环。需要固定步长时直接引用 core，避免借用其他玩法或天气模块。
- [构建检查](../tools/technical-layers.cjs)读取现有 esbuild 构建生成的依赖图。离线村庄、在线脚本、启动器和几何 Worker 都会检查。越层导入或受管模块之间成环会中止构建并输出路径。编译期常量虚拟节点单独排除。检查器与测试页均不进入游戏包。
- 浏览器回归入口为 [architecture.browser.js](../tests/architecture.browser.js)，通过 [本地预览工具](../tools/architecture-preview.cjs) 的 `/checks` 页面运行。[技术层用例](../tests/technical-layers.browser.js)包括故意越层、人工时钟、请求失败、迟到回包、真实缓冲区转移和模拟 GPU 编译异常。场景回归另用 Chrome 插件检查真实 WebGL 页面。

## 迁移范围

本轮检查覆盖构建实际解析到的六个目录。它能约束模块导入，无法检查直接访问浏览器全局变量，也无法发现经过未迁移根目录模块绕回的所有环。根目录仍有部分装配逻辑和直接使用 Three.js、DOM、音频与本地存储的玩法。当前渲染边界支持分离设备与调度，整体替换图形后端仍需适配已有场景对象和材质。

后续优先按资源所有权迁移。先把输入监听、指针锁和失焦清理收敛到浏览器适配器，保留各玩法的键位和优先级。再把存档读写、音频设备与场景策略拆开。每迁移一条路径，先补退出、重入和失败恢复用例，再收紧对应包的依赖规则。
