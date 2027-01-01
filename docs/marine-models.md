# 潜水场景的野生海洋生物

[珊瑚礁](../index.html#reef)和[远海](../index.html#trench)共用一套 29 种野生动物模型。每种动物在网格包里有远、中、近三档几何体。运行时按投影尺寸选档，同物种同档次合批绘制。大型动物按局部水深和空间分布筛选，食物网仍跟踪全部个体。尺寸为游戏代表值，幼体缩小到成年体的 58%。

## 数据和授权

蓝鲸使用[航测体宽统计](wukong-marine.md#数据和授权)。鲸鲨、大白鲨和虎鲨使用鱼体截面重建。三文鱼、热带鱼和沙丁鱼保留原始贴图并调整鱼鳍。六种鱼的输入来自 [CodePawl World Fish](https://huggingface.co/datasets/codepawl/world-fish-glb/tree/12806633e09a2f640674d173f9ac72cac27bec0a/engine)，使用 [CC0](https://huggingface.co/datasets/codepawl/world-fish-glb/blob/main/LICENSES.md)。其他模型由项目代码构造。背部贴图可能有拉伸，游动使用顶点形变。

## 重建与验证

日常构建直接读取 assets/marine.pack。重新生成时，在仓库根目录执行 `node tools/marine/build.cjs <GLB目录>`。目录内应有 rhincodon_typus.glb、carcharodon_carcharias.glb、galeocerdo_cuvier.glb、salmo_salar.glb、paracanthurus_hepatus.glb 和 sardina_pilchardus.glb。脚本使用 meshoptimizer 按表面颜色或 UV 简化网格，量化后写入压缩包。

执行 `node tests/marine-pack.cjs` 核对尺寸、索引、顶点和三档网格。运行 `node tests/ocean.mjs` 和 `node tests/ocean-controls.cjs` 检查海洋逻辑和操作。浏览器打开带 ?inspect=1#reef 的构建页面，检查 villageStatus().ocean.fauna.ready，切换到 #trench 查看大型海洋动物，检查控制台和截图。

## 水下光照

主镜头进入海面下 0.45 米后，使用现有深度缓冲计算水中光程，模拟分色衰减、水面光斑和散射光束。悬浮颗粒跟随海域时钟。镜头离开水下、回村或切换到其他场景后恢复正常光照。

从远海打开「海况」，依次选择 30 米、200 米和返回水面，观察潜水灯和自然光过渡，最后回村检查颜色。运行 `node --test tests/underwater.mjs` 检查相机隔离和状态恢复。
