# 观山村的天空与日照

在「小路漫游」选「石阶」，向上拖动视角即可看见屋顶以上的天空。打开右上角天气面板，保持机位，依次调整时刻、晴雨和风速，观察屋檐投影、云层移动和远山能见度。太阳在上午位于东南偏东，面向这侧天空时可以看见日轮和云边透光。

## 光从哪里来

太阳位置来自 `src/world/weather/application/physics.js` 的 `state.sun`。目前采用 `src/world/village/domain/site.js` 的场地配准与年内第 263 天作为演示日期。上午 9 点计算出的太阳高度约为 40.58°，方位约为 111.32°。日轮、体积云、建筑平行光和水面高光共用朝向。平行光每帧先回到相对于目标的 53 米位置，主循环再加上跟随人物或检查点移动的目标位置。

`src/features/sky/rendering/sky-optics.js` 沿球形大气中的视线和入射日光路径，分别估算分子、气溶胶与臭氧的光学厚度。浏览器首次启动时生成两张 144 × 48 半浮点查找表，用于计算单次散射。多次散射用近似的漫射补光补足。实时着色器保留随角度变化的相函数，方法参考 [Eric Bruneton 的大气散射说明](https://ebruneton.github.io/precomputed_atmospheric_scattering/atmosphere/functions.glsl.html)。太阳角半径取约 0.00465 弧度，日轮有临边昏暗与相机亮部压缩。[NASA 太阳参数表](https://radiojove.gsfc.nasa.gov/education/educationalcd/Posters%26Fliers/FactSheets/SunFactSheet.pdf#page=2)

## 云如何随风和日照改变

- 积云位于模型坐标 136 至 200 米高的空间。着色器从相机沿三维射线穿过云层，累积吸收与散射，并向太阳方向采样三处估计云层内部的遮光。程序生成的 64³ 体纹理约占 1 MiB。低视角会增加步数并过滤远处小尺度细节，桌面约 24 至 46 步，窄屏约 14 至 32 步。
- 云底、云顶形状和局部细节由 `src/world/weather/rendering/sky-volume.js` 生成。高空卷云采用独立的薄层近似，移动速度与低层积云不同。两者均使用同一气象风场的高空平流量 `uSkyOffset`，局部翻卷由 `uWindClock` 驱动，停风后这两个量都会停住。建筑附近的风速网格只控制近地绕流。
- 地表遮光和水膜反射通过 `src/world/weather/rendering/climate-cloud.js` 的覆盖图、165 米参考平面和相同风偏移近似云层投影。地面只计算大尺度云影，细碎云丝会有差异。体积着色的思路参考 [Guerrilla 的实时体积云技术说明](https://www.guerrilla-games.com/read/the-real-time-volumetric-cloudscapes-of-horizon-zero-dawn)。
- `air.uHorizon` 采用线性 RGB，晴天上午约为 (0.65, 0.82, 0.975)。远山 `air.uHazeDensity` 约为每米 0.00042，湿度、降雨、云量和日照角度都会改变雾色或能见度。前景保留原场地近距离雾效。原 HDR 环境图用于场景反光，屏幕中的日轮和云层由实时程序生成。

场地注册、积云高度、湿度和天空色彩均为可视化近似。云场没有接入当天气象观测，使用预设的密度变化与平流。高空俯瞰相机超过云底时会保持在云下的观察效果。

## 夜游

天气面板可调全天时刻。选[晴夜观星](../index.html#stars)可在 21:00 从番仔楼上方观察月亮和星空，也可以沿[夜间石阶](../index.html?hour=21#streetlamp)看路灯照明。月球方位由场地和演示时刻近似推算，星点为程序生成。详见[夜景与球场实装说明](night-and-basketball.md)。

## 本地复核

在项目根目录运行以下命令。浏览器检查使用本机 Chrome，顺序执行，每次创建一个离线实例，结果写入 `checks/sky/`。完整村景的调试探针只存在于新建的临时页面中。

```sh
node --test checks/sky/core.mjs checks/weather/core.mjs
node checks/sky/browser.cjs --large
node checks/sky/browser.cjs --mobile
node checks/sky/browser.cjs --village --large
node checks/sky/browser.cjs --village --mobile
```

窄屏测试覆盖手机视口和低采样着色器分支，实际帧率取决于设备。单帧日志包含像素读回与 JPEG 编码时间，不能直接推算整村交互帧率。
