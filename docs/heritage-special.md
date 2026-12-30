# 四处民居的实拍对应与场景限制

[清新眉山的古厝照片](https://www.sohu.com/a/147018120_761456)按图注区分四栋建筑。[东南网的石印厝图文](https://qz.fjsen.com/wap/2020-12/11/content_30573238_0.htm)补充了转角、墙脚石雕和内部视角。[南安融媒的航拍](https://www.sohu.com/a/350470863_673065)可辨石印厝主门及邻近屋顶的相对位置。坐标沿用 [heritage-sites.js](../src/world/village/domain/heritage-sites.js)，其中八角楼、雨伞厝和永胜居的具体位置待核。

| 建筑 | 直接依据 | 建模细节与推定范围 |
| --- | --- | --- |
| 石印厝 H10 | [侧面](../checks/provincial/site-14.png)、[转角](../checks/refs/5-10.jpg)、[雕刻](../checks/refs/5-11.jpg)、[室内](../checks/refs/5-12.jpg)、[远景](../checks/refs/3-5.jpg)、[航拍](../checks/heritage/report-23.jpg) | 砖方柱折廊、暗灰石墙裙、木山花星饰、通风山花、栅窗、墙上空调和洗涤池。背后的浅色红顶楼保留两处凸出山墙。墙脚人物仅示意浅浮雕，内部参考圆柱与台阶，后院和主建筑的准确连接关系待核。 |
| 八角楼 H15 | [右前方](../checks/provincial/site-12.png) | 五跨拱廊与端部侧拱、叠砌柱头、四扇侧窗、菱形石砌和深色台基。左端及背面遮挡，侧廊另一端按对称关系推断。 |
| 雨伞厝 H16 | [后上方](../checks/provincial/site-13.png) | 两片高度和脊长不同的四坡屋顶、倾斜石砌、砖通风带、侧巷覆板与边门。正面门窗和两顶之下的关系为推定。 |
| 永胜居 H18 | [正面远景](../checks/provincial/site-15.png) | 前低后高的白边燕尾脊、绿棂窗、左侧双层廊楼、红瓦翼楼、角亭及石栏。入口开间、左廊深度和后楼层高按远景比例推定，前面高坎由共用场地模块表达。 |

## 独立复核

[预览脚本](../checks/heritage-special/check.cjs)使用实际地块、公共平台和项目材质，分别渲染四栋。周边草坡仅作预览背景。入口通行和可走屋面通过[几何检测](../checks/heritage-special/probe.mjs)复核。检查范围包括所有顶点、各平台边界、各栋一条走进廊下再横穿的路径，以及主体内部间距 0.1 米的屋面抽样。楼内房间、阁楼和后楼的完整室内动线没有对应照片，未开放。

| 建筑 | 独立模型三角面 | 屋面分组 | 预览 |
| --- | ---: | ---: | --- |
| 石印厝 | 18,324 | 8 | [三分之二侧视](../checks/heritage-special/H10.jpg) · [木山花](../checks/heritage-special/H10side.jpg) · [正面](../checks/heritage-special/H10front.jpg) · [石雕](../checks/heritage-special/H10stone.jpg) |
| 八角楼 | 11,610 | 1 | [转角](../checks/heritage-special/H15.jpg) · [拱下](../checks/heritage-special/H15arc.jpg) |
| 雨伞厝 | 8,817 | 2 | [后坡](../checks/heritage-special/H16.jpg) · [侧巷](../checks/heritage-special/H16lane.jpg) |
| 永胜居 | 29,084 | 12 | [正面](../checks/heritage-special/H18.jpg) · [门前](../checks/heritage-special/H18gate.jpg) · [左廊](../checks/heritage-special/H18wing.jpg) |
