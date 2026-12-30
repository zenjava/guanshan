# 番仔楼附近的阔叶树

`src/world/flora/rendering/trees.js` 负责楼外近景的阔叶树。场地上的坐标、数量和高度由 `src/world/terrain/application/land.js` 提供。树冠形态、枝条、叶序与颜色按环境近似，照片不足以确认每株树的树种及具体枝形。

## 植物纹理和几何

树干及树冠采样点来自 Poly Haven 的 [Tree Small 02](https://polyhaven.com/a/tree_small_02) 和 [Island Tree 01](https://polyhaven.com/a/island_tree_01)。使用项目已有 CC0 资源，无需新增下载。两套模型保留各自的树干贴图和法线。旧版第一种树的细枝使用了失效的 UV 通道，水平方向仅能采到同一列像素。现在沿圆周及生长方向重新铺设树皮，在转折处共用截面。

枝条从树干表面向树冠点云中的不同枝组分叉。两种树分别长出 10,935 和 18,612 枚叶片。单叶使用弯折网格，叶面纹理、法线和透明轮廓均取自 Island Tree 01 的八枚独立叶片。叶柄接在枝条上，按螺旋角展叶。树冠内部按高度与距树冠中心的距离减光，近景补充细叶脉，背光受太阳角度和叶片正反面影响。叶尖可随风摆动，阴影使用相同的风场和叶缘裁切。

## 独立复查

在项目目录执行 `node checks/trees/test.cjs`。脚本只启动一个无头 Chrome，并将浏览器切换为离线模式。测试页及截图都写入 `checks/trees/`，不改动主页面。测试场景使用中性背景、平地、固定直射光和两株等高阔叶树，用于单独观察材质。

| 截图 | 观察内容 |
| --- | --- |
| test0.jpg | 两种树冠剪影和地面投影 |
| test1.jpg、test2.jpg | 两种树的近景枝叶及透光 |
| test3.jpg | 枝梢连接处、树皮和叶脉 |
| test4.jpg、test6.jpg | 同一近景机位的静风和有风状态 |
| test5.jpg | 逆光下的树冠内部 |

## 门前的松树与屋后杉木

`src/world/flora/rendering/conifers.js` 参考 `photos/elevation.jpg` 和 `photos/3-8.jpg` 中的轮廓，按坡面高度放置 4 株松树和 7 株杉木。树种和位置依照照片估算。前景松树长出成对针叶，杉木的枝梢下垂，带有交替生长的扁平尖叶。两者共用项目内的 [Pine Tree 01](https://polyhaven.com/a/pine_tree_01) 枝梢扫描图、法线和透明度，以及树皮纹理。枝梢按原图中的主茎位置弯折，透明度同时用于可见表面和阴影。颜色与阴影使用同一风场，树皮与叶面随积水场变化调整反光。

独立运行 `node checks/trees/conifer.cjs` 可在 `checks/trees/` 得到 10 张截图。测试场景用实际地形高度、浅色地面和建筑占位体检查轮廓。完整建筑和其他植被的遮挡以主页面为准。

| 截图 | 观察内容 |
| --- | --- |
| conifer0.jpg、conifer4.jpg | 复用正面远望和左前航拍机位，检查前后树冠高度 |
| conifer1.jpg、conifer2.jpg | 前坡松树和分叉的枝条 |
| conifer3.jpg、conifer6.jpg、conifer7.jpg | 同一松枝的静风、有风与湿润状态 |
| conifer5.jpg、conifer8.jpg | 后山杉木分布和枝梢近景 |
| conifer9.jpg | 贴坡树干及投影 |
