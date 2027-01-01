# 人物资源

本目录收录观山村人物试演与游戏共用的素材。原创素材随项目许可分发。耳廓基础网格的出处和许可见下文。

- `face.webp` 和 `hand.webp` 是为本项目生成并整理的脸部与手部纹理图集。程序根据头部曲面、眼眶开口和手部网格分配坐标。眼球、眼睑、毛发和甲胄单独生成。
- `person*.jpg` 是同一批人物设计的选择缩略图。编号 4、5、6 对应孙悟空、雷神、三刀游侠，9、10、11 对应持枪天兵、持弓天兵、镇门天将。游戏运行不加载这些缩略图。
- `palm.gz` 来自 [手部生成器](../../tools/build-human-hand.cjs)。在仓库根目录运行 `node tools/build-human-hand.cjs` 可重建。解压后先放两个小端 32 位无符号整数，分别为顶点数和索引数。每个顶点用三个 16 位有符号整数表示，每单位为 0.01 毫米。顶点数低于 65,536 时使用 16 位索引，否则使用 32 位索引。压缩字节可能随 Node.js 版本变化。

[资源打包器](../../tools/human-pack.cjs)把两张图集、耳廓和手部网格放在同一数据包中。网页版按需请求，离线版内嵌，均不依赖私人实拍照片。试演里的参考链接只供主动查阅，运行时不会加载外部图片。


## 耳廓网格

[MakeHuman hm08 的 base.obj](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj) 在文件头声明该素材于 2020 年 9 月以 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/legalcode) 释出。原权利人为 Data Collection AB、Joel Palmius、Jonas Hauquier。[来源清单](../human-sources.json) 记录了文件摘要与改动，随离线和网页入口一并分发。

[生成器](../../tools/build-human-ear.cjs) 只提取一侧外耳及相邻连接环。在 324 个四边形上分别执行 1 次和 3 次 Catmull–Clark 细分，依据[褶皱控制曲线](../../tools/ear-folds.cjs) 调整耳轮、内褶、耳屏和耳垂，再从 172 个方向采样环境遮蔽。仓库只分发生成的 `ear.gz`，常规构建无需下载源模型。重建时提供与清单 SHA-256 相符的文件。

```sh
node tools/build-human-ear.cjs path/to/base.obj
```

解压后依次为行走、近看两档。每档先放小端 16 位顶点数和根部环长、32 位四边形数、16 位根部环索引。四边形按四个角分别对上一面做 16 位差分，低字节和高字节分列。每个顶点最后占 9 字节，前三个有符号 16 位整数以 1/960 毫米为单位，后三个字节存接缝、耳根与遮蔽权重。运行时按脸型贴合镜像两侧，共享不可变几何和纹理，独立观察耳后时才生成内侧封面。
