# 古厝群周围四处普通民居

建筑位置沿用 `footprintRings()` 中的四个多边形。坐标取四角平均值，单位为米。表中图点为 [山坡底图](../checks/school/study.jpg) 的图像像素，原点在左上角。编号取自原始轮廓数组，仅供排查。

|原编号|场景中心 (x, z)|底图像素 (u, v)|依据与推定范围|
|---|---|---|---|
|0|−60.93, −156.87|307.5, 432.2|[下新厝前](../checks/refs/3-5.jpg) 和 [侧景](../checks/refs/5-4.jpg) 的白色两层楼。按可见位置做平顶、红色檐边、凹廊、横窗栅和前栏。右侧低矮附屋超出该轮廓，未另建。|
|15|7.95, −249.26|88.9, 415.7|[右上坡](../checks/refs/3-5.jpg)、[上方中部](../checks/refs/5-5.jpg) 和 [左上角](../checks/heritage/report-23.jpg) 的粉色三层楼。按岔路和屋面相对位置推定对应关系。两层偏侧阳台、三层通廊、红色坡瓦顶及部分裸砖按照片表现。|
|9|−102.91, −196.49|285.9, 530.9|[H15 视角](../checks/neighbors/H15.jpg) 左侧坡地的白楼。底图可辨楼顶，未找到可确认对应的立面近照。保留原模型的三层规模，门窗、金属栏杆、楼顶小间和水箱参照同村民居。|
|44|−103.72, −347.11|43.6, 671.3|[H01 视角](../checks/neighbors/H01.jpg) 左上方远楼。沿用原三层楼尺度及平屋顶，凹阳台与浅色外墙为同村类比。|

四处都缺少完整的后立面实拍。窗位、排水管、门扇、防盗栏、台基高差和部分屋面构造是根据村内同类房屋补全的。门前石阶沿坡地高差放在原建筑轮廓内，保留原有碰撞，内部不开放。坡瓦顶、平屋顶和楼梯间顶板单独纳入屋顶落脚检测。

## 接入和复核

- 在 `src/world/terrain/rendering/mountains.js` 的 `distantHomes` 遍历原始轮廓时用 `replaceNearHome(ring)` 跳过这四栋，勿在 `src/world/terrain/application/relief.js` 删除轮廓。
- 在 `buildHeritage({ground})` 后调用 `buildHeritageNeighbors({ground})` 一次。
- `node --no-warnings checks/neighbors/verify.mjs` 验证四栋匹配、6,084 个屋顶采样点、几何属性及道路和古厝院落缓冲范围。当前独立结果为 29,768 个三角面、11 个材质批次，采样屋面距地最小 0.94 米，0.215 米缓冲范围内道路与院落相交计数均为零。
- `node checks/neighbors/check.cjs` 使用离线 Chromium 单独渲染民居和古厝。可看 [白楼正面](../checks/neighbors/front.jpg)、[红瓦粉楼](../checks/neighbors/rose.jpg)、[另一栋白楼](../checks/neighbors/white.jpg)、[背坡](../checks/neighbors/rear.jpg) 和 [H03 视角](../checks/neighbors/H03.jpg)。这些检查图未叠加全部植被、远山和道路。
