# 随身装备与林间猎场

在「人物行走」模式点左侧「装备」，或按 G 进入装备面板。点「前往林间猎场」会把人物带到林地，面朝第一只目标。如果还没选装备，会带上弓箭。也可从「村落导览」的「风物与漫游」进入。

| 操作 | 桌面 | 触屏 |
| --- | --- | --- |
| 打开装备 | G | 点背包或当前装备 |
| 选择山刀、弓箭、步枪、狙击枪、仙剑 | 依次按 1、2、3、4、5 | 点对应装备 |
| 收起 | 0 | 装备面板的「收起装备」 |
| 补满箭矢与弹药 | T | 装备面板的「补给」 |
| 瞄准 | 按住右键转向，或短按切换 | 点「瞄准」后拖画面 |
| 使用 | 点击左键 | 点「挥刀」「放箭」或「开火」 |
| 收镜 | 再次点右键。村里和猎场也可按 Esc，真人 CS 中 Esc 会暂停并保留开镜状态 | 点「收镜」 |

未举起装备时，拖动画面仍能转向。在猎场直接点左键，会先举起装备，对准画面中心使用一次，再恢复原视角。在村里按空格冲刺、跳跃、御剑、打开地图及切换模式会中止瞄准。[对战时](arena.md)允许奔跑中举枪，瞄准时能横移，步枪可直接按住左键连发，松开停火后保留瞄准。猎场和装备计数只保留在当前页面，刷新后重新开始。

弓弦与弓臂跟随拉弓动作变化。狙击时可用滚轮、双指缩放或「−」「＋」调整倍率。左右键均可拖动，拖到窗口边缘停留会继续转动。按住 Shift 或点「微调」以正常速度的 36% 对准小目标。箭和子弹离开武器后独立飞行，命中前动物仍可能移动。可以在猎场和空中追踪目标，村中的猫和鸡仅供观赏。

## 观山兵器谱

按 G，选「十八般兵器」。选一件兵器即可查看模型和招式。拖动旋转，滚轮或加减按钮缩放，放大后拖动平移，双击复位。点「装备」后，用鼠标左键或屏幕上的招式按钮出招。「随身兵器」一栏也能放大看山刀、弓箭、步枪和狙击枪。数字键 1 到 5 仍对应原来的装备。

以下是为游戏选取的十八件兵器及原创动作。手腕决定主握点，双手兵器还会约束另一只手的握点。切换武器会取消尚未结算的近战动作。天宫擂台保留原有的连击和伤害规则。

| 兵器 | 出招 | 兵器 | 出招 | 兵器 | 出招 |
| --- | --- | --- | --- | --- | --- |
| 柳叶刀 | 回风斩 | 红缨枪 | 探海 | 汉剑 | 白虹贯日 |
| 方天画戟 | 月落长河 | 龙鱼斧 | 劈浪 | 玄月钺 | 满月开山 |
| 虎头钩 | 卷云锁 | 三股叉 | 翻江 | 金节鞭 | 惊雷 |
| 四棱锏 | 横江 | 金瓜锤 | 撼岳 | 飞云爪 | 摘星 |
| 凤翅镗 | 丹凤展翅 | 盘龙棍 | 拨云见日 | 铁脊马槊 | 破阵 |
| 狼牙棒 | 扫千峰 | 如意拐 | 回身拂柳 | 流星锤 | 逐星 |

本地构建村庄后，用浏览器插件访问 `tools/hydro-preview.cjs` 的 `/?view=person&arms=1`，点击「逐件出招」可复核预览像素、装备状态、单次出招结算、收招、卸下装备和主画布错误。测试页采用限帧模式。该检查不计实际命中率。

## 实现

- `src/features/equipment/application/equipment.js` 负责人物装备、输入、使用间隔、消耗、补给和命中反馈。使用事件为 `guanshan-attack`，`detail.kind` 给出对应装备。
- `src/features/equipment/rendering/equipment-models.js` 创建四件原创 Three.js 道具，按材质合批。每件道具约 1,600 至 3,900 个三角形。木纹和金属纹理在本地程序生成。
- `src/features/equipment/ui/equipment-hud.js` 管理触屏、键盘、鼠标通用的面板、提示和瞄准标记。
- `src/features/player/application/walker.js` 与 `src/features/player/rendering/walker-visitor.js` 控制镜头与握持姿态。道具通过 `walker.weaponSocket` 挂接。
- `src/features/equipment/rendering/equipment-projectiles.js` 从实际箭头和枪口出发，使用 `render.pick(0.5, 0.5)` 返回的准星深度来校正视差。每帧将飞行路径分段，按同一时间区间检查动物和飞鸟的相对运动、近处障碍、地面和屋顶。命中或到达最远距离时触发 `guanshan-impact`，使用 `detail.id` 关联发射事件。山刀沿用近身距离判定。
- `src/features/equipment/rendering/equipment-trails.js` 复用同一批三维弹体、箭、尾迹与落点扬尘。速度和亮度是便于观察的游戏参数。
- `src/features/skills/rendering/immortal-sword.js` 使用原青锋剑的几何体，按实例合批。横斩、飞剑和落阵分别在 0.21、0.58 和 0.96 秒触发一次打击回调。可同时播放多招，调用 `clear()` 会取消未结束的技能。

## 验收

在项目根目录运行以下命令。前三项只需要 Node，画面和交互检查需要本机 Chrome。

```sh
node checks/equipment/models.cjs
node checks/equipment/projectiles.cjs
node checks/equipment/sword-arts.cjs
node checks/equipment/blade-frame.cjs
node checks/equipment/gallery.cjs
node checks/equipment/projectile-scene.cjs
node checks/equipment/browser.cjs desktop
node checks/equipment/browser.cjs touch
```

剑法效果使用独立场景和项目的后处理着色器截取关键帧。装备集成检查从当前主入口构建独立的临时 HTML，在断网的 Chrome 中打开。桌面测试包括鼠标左右键同时使用、拖动不误触、切换四件装备、补给、猎场命中、起飞收起和攻击事件。触屏测试包括拉弓、补给、狙击镜和猎场命中，并覆盖十组横竖屏尺寸下的装备按钮位置。测试截图保存在 `checks/equipment/`。
