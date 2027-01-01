# 七十二变 · 海洋形态

在[村庄](../index.html#person)选择孙悟空，打开「七十二变」选择动物。「家燕」后依次是大王乌贼、蓝鲸和虎鲨，再按一次 `.` 恢复本体。也可以按 O 打开技能面板直接选择。飞行时可直接操作变身下拉框。切换其他角色时解除变身。

在陆地移动或按 V 起飞后，海洋形态脚下有金色云气。可在[东南海域珊瑚礁](../index.html#reef)试游，按「近看人物」后拖动环视。下潜深度受海床限制，换成体厚的形态时可能自动上浮。载具和独立活动沿用各自的输入、物理和战斗规则，具备跨地图技能的场景通过原有角色投影展示变身。

| 形态 | 模型测量 | 游动 | 造型来源 |
| --- | --- | --- | --- |
| 大王乌贼 | 外套膜尖端至长触腕约 10 米 | 喷水推进，腕部随动 | 手工构造外套膜、眼、八腕、两根长触腕和吸盘 |
| 蓝鲸 | 吻端至尾叉 27 米，尾尖略向后伸出 | 上下拍尾，转向最慢 | 19 站体宽截面，手工补充腹褶、口缘和鳍 |
| 虎鲨 | 吻端至尾尖 4 米 | 侧摆推进，快速转向 | 截面重建躯干，重新拟合头部、尾柄、鳃裂、鳍和条纹 |

以上为游戏样本。速度与转向参数用于操作手感。模型按需生成并共享几何体，材质按角色持有动画时钟。陆地与低空沿长轴采样地面和屋面，仅提高外观与镜头。移动碰撞和受击仍以原角色为准，不模拟鲸身撞毁沿途建筑。个别狭窄空间、侧鳍和树冠仍可能相交。

## 数据和授权

- 蓝鲸体宽依据 [Bierlich 等的航测记录](https://github.com/KCBierlich/Body_Condition_Analysis/blob/8b0c80c31fca7cb86fe3e3412e56c28037b9d4d6/data/measurement_inputs.csv) 统计。Blue 组 63 条观测先按体长归一，再按 AID 对 32 个个体分别求中位数，最后跨个体求中位数。仅保留汇总数值。背腹高度、细节与材质为手工拟合。
- 虎鲨截面源自 [CodePawl World Fish](https://huggingface.co/datasets/codepawl/world-fish-glb/tree/12806633e09a2f640674d173f9ac72cac27bec0a/engine) 的 Galeocerdo cuvier，按 [CC0](https://huggingface.co/datasets/codepawl/world-fish-glb/blob/main/LICENSES.md) 发布。排除鳍后按 UV 横坐标聚合鱼身环，取高度中点、半宽、半高，用全长归一。游戏仅带截面参数，无原始 GLB 或贴图。
- 尺寸参考 [MOBS 1.0](https://doi.org/10.1111/geb.70062)，鲸尾运动参考[须鲸运动研究](https://pmc.ncbi.nlm.nih.gov/articles/PMC8317509/)。顶点动画沿体轴推进，源代码和网格生成器随项目许可分发。

## 回归

运行 `node tests/wukong-animal-forms.cjs`、`node tests/stage-combat.cjs` 和 `node tests/ocean-controls.cjs`。浏览器从前埕切为蓝鲸，检查屋面和近看，起飞后按句点切虎鲨，再进入珊瑚礁，切换三种形态并恢复本体。确认镜头随体型调整、触腕在后、鲸尾上下拍动，控制台无着色器错误。
