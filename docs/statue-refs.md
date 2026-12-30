# 四座道场的造像与实景比对

前期整理了以下 55 个图片条目。按照片的可见角度分组，同一原始网页可能包含多张照片。点击角度可看图片来源网页，站点更新、授权或加载条件可能影响显示。照片只用于观察，三维造型由几何网格构成，运行时不向这些网站请求贴图。

[四山造像图录](../statues.html#compare-figure)默认显示实景造型，可以切换到百米立像。百米版统一按足底至头顶或最高冠饰 100 米建模，莲台、锡杖和背光另计。两套造型共用观山村世界的方位和殿前广场。实地的殿宇、造像和地形相对位置各不相同。图录可切换面容、冠面、侧面、全身、背面和基座，也可单独看地藏托珠的左手。

## 实景造型的比例依据

| 道场 | 建模基准 | 复原范围 |
| --- | --- | --- |
| 浙江普陀山 | [普陀山资料](https://www.zgs.org.tw/ebook/book13/book13.pdf#page=121) | 18 米金身、2 米仰莲和 13 米台基共 33 米。结合[正面](https://www.topchinatravel.com/china-attractions/putuo-mountain.htm)和[斜上方](https://www.asiaodysseytravel.com/putuoshan-tours/2-days-putuoshan-tour-from-shanghai.html)观察三座拱门、栏板与转角。 |
| 山西五台山 | [故宫学刊，图一](https://www.dpm.org.cn/Uploads/File/2022/03/09/u6228283859ac9.pdf#page=6) | 殊像寺文殊骑狮，按含狮 9.87 米塑形。右膝盘起，左足垂在小莲台上。模型含背光高约 11.73 米。未包含殿内胁侍。 |
| 安徽九华山 | [九华山地藏铜像](https://news.12371.cn/2012/11/18/ARTI1353169746314127.shtml) | 金身与莲台合计 99 米。按照片估算二者分别为 84 和 15 米，最高的锡杖另计。右手握杖，左掌托浅色摩尼宝珠。 |
| 四川峨眉山 | [央视金顶资料](https://livechina.ipanda.com/2016/08/17/ARTINYK5mF3jkSvVa8D1hWJZ160817.shtml)和[凤凰网佛教](https://fo.ifeng.com/c/8HqpokcRJiZ) | 按通高 48 米塑造四方六牙象与十首双身坐像，正面持如意，背面结定印。 |

这些数值用于确定建模比例。面部表情、金属反光和衣纹均经人工调整。背面、鬓角、手指内侧和衣袖遮挡处含推测，不能作为测绘依据。图录会缩放每个机位以便观察，比较实际大小请查看 GLB 的米制坐标。

## 本轮头部重塑

[第二轮的 100 张实拍清单](./han-photo-study.md)包含 29 张目标造像、3 张五台山其他寺庙、26 张其他寺院与石窟、42 张馆藏中国造像的不同照片，按图片去重。与前期索引有交集，不把两个数字相加。其中 17 张用于估算四组眉眼、口鼻与颌面的[比例](../src/world/atlas/rendering/statues/han-study-landmarks.js)。实拍保留各自表情。游戏按创作要求统一垂眸下视，上睑低垂，眼缝最宽处约为眼长的 6%。深铜色瞳仁下缘隐于下睑。十方普贤的十个头面都使用各自朝向的实体眼睑与眼仁。

两件公开的馆藏三维资料使用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。它们为观音、普贤、文殊提供曲面参考。地藏头面单独按九华山大愿文化园本尊实拍重塑，取自第二轮清单 H051 至 H056 和 H058。

| 馆藏三维资料 | 取用方式 |
| --- | --- |
| [明尼阿波利斯艺术博物馆 · 观音坐像](https://zenodo.org/records/10358128) | 切取眉弓、颧骨、下颌过渡面 |
| [克利夫兰艺术博物馆 · 十一面观音](https://zenodo.org/records/10222415) | 第二组面部横截面，为各尊调整颊面和颏部收分 |

两组人脸数据分别在 49 × 25 个位置取样，并以双三次 B 样条拟合。[本地四像对照](../statues.html#compare)和[可编辑的 GLB](./export-statues.md)从同一套游戏近景几何生成。

## 浙江舟山 · 普陀山 · 南海观音

保留化佛高冠、覆肩披巾、右手施无畏印、左手托法轮的组合。依据胸前近景刻画轮辐、璎珞、腕饰和衣襟。 [舟山南海观音造像资料](https://www.fjdh.cn/ffzt/fjhy/ahsy2012/11/103458194186.html)

| 编号 | 观察角度和细节 | 原网页 |
| --- | --- | --- |
| 1 | 侧面衣摆与身姿 | [sg.trip.com](https://sg.trip.com/things-to-do/detail/66131725/) |
| 2 | 右前三分之二视角 | [www.sohu.com](https://www.sohu.com/a/826887646_120291281) |
| 3 | 正面与侧面同框 | [www.finigate-cn.com](https://www.finigate-cn.com/cn/news/company_news/10_1.html) |
| 4 | 仰观莲台 | [www.walksmart.ai](https://www.walksmart.ai/tour/buddhist-bliss-a-healing-journey) |
| 5 | 化佛冠与手印 | [gs.ctrip.com](https://gs.ctrip.com/html5/you/sight/zhoushan479/16855.html) |
| 6 | 海上看平台 | [www.chinatoursnet.com](https://www.chinatoursnet.com/hangzhou-travel-guide/attraction/mount-putuo.html) |
| 7 | 航拍正面 | [k.sina.cn](https://k.sina.cn/article_6435177112_17f91029800100kizx.html) |
| 8 | 日落侧后轮廓 | [www.trip.com](https://www.trip.com/moments/detail/zhoushan-479-143533342/) |
| 9 | 正面中轴 | [www.putuo.org.cn](https://www.putuo.org.cn/) |
| 10 | 衣领与面部比例 | [www.lifeweek.com.cn](https://www.lifeweek.com.cn/h5/article/detail?artId=70002) |
| 11 | 背海而立 | [www.kkday.com](https://www.kkday.com/ja/product/146196) |
| 12 | 掌心、法轮与璎珞 | [fo.china.com](https://fo.china.com/fovideo/20001228/20220127/25528130.html) |
| 13 | 正面衣褶 | [www.tahuatravel.com](https://www.tahuatravel.com/content/16930/putuoshan-guanyin) |
| 14 | 白石台基 | [www.travelchinaguide.com](https://www.travelchinaguide.com/attraction/zhejiang/hangzhou/mt-putuoshan.htm) |

## 山西忻州 · 五台山 · 殊像寺文殊骑狮像

采用殊像寺五佛冠、斜持如意、尖拱背光和青狮的造型。按青狮实景区分蓝身、绿鬃和朱红颈饰。实景造型保留骑狮坐姿。百米版改为站姿，青狮安置在莲座前。 [故宫学刊图 1 与文字考证](https://www.dpm.org.cn/Uploads/File/2022/03/09/u6228283859ac9.pdf#page=6)

| 编号 | 观察角度和细节 | 原网页 |
| --- | --- | --- |
| 1 | 狮鬃与侧面坐姿 | [www.xinzhou.tv](https://www.xinzhou.tv/index.php?c=show&id=824) |
| 2 | 右前方全像 | [kyotojournal.org](https://kyotojournal.org/blog-highlights/glimpses-of-wutai-shan/) |
| 3 | 侧面背光与如意 | [blog.udn.com](https://blog.udn.com/e0938767770/129282486) |
| 4 | 狮面、日轮斑点 | [note.com](https://note.com/super_eagle301/n/n25514e6303aa) |
| 5 | 狮口、头部与胸铃 | [min.news](https://min.news/en/buddhism/f55175e6a041421bacffff15f2ebfcba.html) |
| 6 | 殿中全像 | [www.sohu.com](https://www.sohu.com/a/775793062_121123754) |
| 7 | 五佛冠与如意 | [fo.china.com](https://fo.china.com/fonews/20001205/20220427/25608458.html) |
| 8 | 侧面衣饰与狮首 | [zhongce.sina.com.cn](https://zhongce.sina.com.cn/article/view/33241/) |

## 安徽池州 · 九华山 · 大愿文化园地藏菩萨

取大愿文化园光头长耳的比丘立相，依近照重做右手锡杖、左手明珠、胸前袈裟和两侧长袖。缺少无遮挡的正背面实拍，背部褶线按侧面延伸。 [大愿文化园实景与尺寸](https://www.fobao.cn/mobile/news/show-7652.html)

| 编号 | 观察角度和细节 | 原网页 |
| --- | --- | --- |
| 1 | 握杖与胸前宝珠 | [gs.ctrip.com](https://gs.ctrip.com/html5/you/sight/qingyang2613/145680019.html) |
| 2 | 侧前上方近全景 | [www.chinadiscovery.com](https://www.chinadiscovery.com/anhui-tours/huangshan-mount-jiuhua-tour.html) |
| 3 | 阶前仰观 | [www.sohu.com](https://www.sohu.com/a/733548280_121492536) |
| 4 | 中轴远观 | [mia.vn](https://mia.vn/cam-nang-du-lich/cuu-hoa-son-trung-hoa-18414) |
| 5 | 山谷光线 | [min.news](https://min.news/en/travel/1404c0fd270921428dbd2dfcbf08e571.html) |
| 6 | 仰观长袖 | [gs.ctrip.com](https://gs.ctrip.com/html5/you/sight/qingyang2613/141721.html) |
| 7 | 袈裟与垂褶 | [hk.trip.com](https://hk.trip.com/moments/detail/qingyang-2613-123140375/) |
| 8 | 杖头、手势与面部 | [gs.ctrip.com](https://gs.ctrip.com/html5/you/sight/qingyang2613/145680019.html) |
| 9 | 台阶与莲瓣 | [model.ibw.cn](https://model.ibw.cn/case/mk0012/trsy/info.asp?second_id=1001) |
| 10 | 正面手势 | [touch.travel.qunar.com](https://touch.travel.qunar.com/comment/10157292950) |
| 11 | 山谷中体量 | [inf.news](https://inf.news/en/travel/5bbb7e1c0c56be3af61c8b0ed1af9ffa.html) |
| 12 | 侧面看莲台 | [www.sohu.com](https://www.sohu.com/picture/456880133) |
| 13 | 侧上方全身 | [www.asiaodysseytravel.com](https://www.asiaodysseytravel.com/mount-jiuhua-tours/) |
| 14 | 台阶仰观全像 | [h.cywlly.com](https://h.cywlly.com/product/line/detail/id/18326) |

## 四川乐山 · 峨眉山 · 金顶十方普贤

按金顶三层十首的四、四、二布局，保留前后双身、正面持如意、背面结定印与四方六牙象。实景造型保留坐姿。百米版改为站姿，象群与环台按山顶空间收拢。 [十方普贤的三层十首形制](https://www.sohu.com/a/114741141_355516)

| 编号 | 观察角度和细节 | 原网页 |
| --- | --- | --- |
| 1 | 象座侧面 | [you.ctrip.com](https://you.ctrip.com/travels/emeishan24/4020385.html) |
| 2 | 侧面十首与宝顶 | [www.chinadiscovery.com](https://www.chinadiscovery.com/reviews-on-tripadvisor/jefry-l.html) |
| 3 | 仰看象群 | [hk.trip.com](https://hk.trip.com/travel-guide/destination/emeishan-24/) |
| 4 | 低角度象座 | [www.sucaisucai.com](https://www.sucaisucai.com/sucai/07605442.html) |
| 5 | 背面手印 | [ph.trip.com](https://ph.trip.com/moments/poi-emei-mountain-91796/) |
| 6 | 正身如意 | [dp.pconline.com.cn](https://dp.pconline.com.cn/photo/1632447_9.html) |
| 7 | 斜侧光色 | [touch.travel.qunar.com](https://touch.travel.qunar.com/comment/10157541398) |
| 8 | 双身背面 | [you.ctrip.com](https://you.ctrip.com/travels/sichuan100009/3967860.html) |
| 9 | 象首与长牙 | [www.sohu.com](https://www.sohu.com/a/208557888_100303) |
| 10 | 正身全像 | [www.pelago.com](https://www.pelago.com/en-SG/activity/pfn8eqxnq-private-day-tour-mount-emei-tour-by-high-speed-train-from-chengdu-chengdu/) |
| 11 | 侧面层次 | [phoenixtrails.home.blog](https://phoenixtrails.home.blog/2021/08/29/a-tale-of-two-buddhas/) |
| 12 | 航拍台基 | [www.chinadiscovery.com](https://www.chinadiscovery.com/weather/autumn/september.html) |
| 13 | 背身手印与垂褶 | [www.sohu.com](https://www.sohu.com/a/581595627_120415486) |
| 14 | 雪景斜俯角 | [sg.trip.com](https://sg.trip.com/things-to-do/detail/59041749/) |
| 15 | 侧面冠饰 | [www.pata.org](https://www.pata.org/blog/enjoy-nature-enjoy-yourself-top-attractions-in-leshan-china) |
| 16 | 云海轮廓 | [www.kkday.com](https://www.kkday.com/ja/product/574691) |
| 17 | 殿顶与广场 | [finance.sina.cn](https://finance.sina.cn/2022-09-01/detail-imiziraw0620772.d.html) |
| 18 | 象座俯角 | [portuguese.cri.cn](https://portuguese.cri.cn/2025/07/22/PHOA1753165301353355) |
| 19 | 三面近景 | [activity.eztravel.com.tw](https://activity.eztravel.com.tw/detail/TKNKL-140610) |

