# 村庄源码导航

从[入口](./village-entry.js)选择村庄或造像展示页。[村庄主程序](./main.js)装配对象并推进帧循环。找玩法先到 `features`，找世界实体先到 `world`，再按职责进入子目录。

| 目录 | 放什么 | 示例 |
| --- | --- | --- |
| [app](./app/) | 启动、路由、全局输入、跨场景声音 | [活动装配](./app/routing/activities.js) · [村庄输入](./app/input/village-input.js) |
| [features](./features/) | 玩家可进入的活动、角色与交互系统 | [篮球](./features/basketball/) · [真人 CS](./features/arena/) · [天宫](./features/sky/) · [载具](./features/rides/) |
| [world](./world/) | 地形、村落、水文、气候、植物、山河图地标及场景共用图形资源 | [流体计算](./world/water/domain/) · [植物外观](./world/flora/rendering/) · [场景材质](./world/graphics/) |
| [engine](./engine/) | 不依赖具体玩法的技术能力 | [浏览器适配](./engine/platform/browser/) · [运行时](./engine/runtime/) · [渲染](./engine/rendering/) |

## 以篮球为例

```text
features/basketball/
├── domain/        投篮、碰撞、裁判、AI、回放数据
├── application/   开赛、暂停、退出和球场占用
├── input/         按键和手势映射
├── rendering/     人物骨骼、相机、灯光、球场
├── ui/            比分、操作提示和样式
├── audio/         赛场音效
└── storage/       比赛记录和数据表
```

各玩法按需设置子目录。改进球判定看[裁判](./features/basketball/domain/basketball-referee.js)，改回放视角看[相机](./features/basketball/rendering/basketball-camera.js)，改保留场次数看[历史记录](./features/basketball/storage/basketball-history.js)。浏览器数据库的连接、事务和关闭集中在[数据库适配器](./engine/platform/browser/database.js)。

## 从玩法跟到技术实现

- [讲解交互](./features/tour/application/heritage-hosts.js)决定谁能发起对话。[输入](./features/tour/input/host-input.js)处理按键和手势，[界面](./features/tour/ui/host-session.js)控制提示与焦点，[渲染](./features/tour/rendering/host-stage.js)处理取景和人物可见性。
- [无人机演出](./features/fireworks/application/drone-show.js)根据[编队](./features/fireworks/domain/drone-formations.js)插值。[渲染](./features/fireworks/rendering/drone-stage.js)维护实例缓冲、远近切换和资源释放。

## 技术分层

- `engine/core` 提供时钟、步进和队列。上线时无需注册全局服务。
- `engine/runtime` 管理手势、指针锁、音频会话、存档读写策略和帧循环。浏览器能力通过参数传入。
- `engine/platform/browser` 对接事件、音频设备、存储、网络和 Worker。
- `engine/resources` 组合读取策略和设备接口，向游戏提供共用实例。
- [engine/spatial](./engine/spatial/) 提供空间向量、旋转、射线和包围盒。逐帧计算复用调用方的可变对象。
- [engine/rendering](./engine/rendering/) 管理 WebGL 设备、预热、栅栏、网格传输、投影恢复、视锥查询和静态实例分区。
- `engine/presentation` 处理共用界面、焦点与可访问性。具体玩法的界面留在对应的 `ui` 目录。

[构建检查](../tools/technical-layers.cjs)读取打包器解析的实际依赖。玩法和世界模块不能回引应用装配层。`features/*/application` 不能直接导入 Three.js、插件或读取网格材质。角色造型与材质处理见[动物渲染](./features/hunting/rendering/animal-stage.js)，地形网格读取见[行走表面](./features/player/rendering/walk-surfaces.js)。规则目录只允许依赖规则、核心计算和 Three.js 主模块，后者用于向量、曲线等计算。检查器无法判断具体使用了哪些 Three.js 类。详细规则和扩展方式见[技术架构](../docs/technical-architecture.md)和[玩法接入](../docs/village-architecture.md)。

独立页面保留各自入口，包括[小鸡](../chick/)、[开场](../intro/)和[造像展示](../portraits/)。打包工具、浏览器用例和资源文件分别保留在仓库根目录的 `tools`、`tests` 和 `assets`。
