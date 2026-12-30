# 四山金身 · 汉地佛教造像实拍研究

从 155 份可读取的候选图像中选出 **100 张实拍**。其中 29 张拍摄四山目标造像，包括普陀山南海观音 8 张、五台山殊像寺文殊 4 张、九华山地藏 10 张和峨眉山十方普贤 7 张。另有 3 张五台山佛光寺文殊、26 张其他汉地寺院和石窟等造像、42 张克利夫兰艺术博物馆的中国造像馆照。

照片按建模用途分为四组，每组 25 张，17 张作为头部造型的主要参考。同一实物的不同机位分别计数，包含航拍实景帧和局部特写。背面与远景仅用于核对轮廓。

**点编号打开照片，点末列看资料页。** ★ 标记头部造型的主要参考。标有「参阅」的图片没有核实开放许可，版权归权利人，未在游戏或模型中附带。克利夫兰艺术博物馆开放馆照依照逐件馆藏条目的 CC0 标记。部分网页为转载或旅行平台，所列为可定位该图的出处，摄影者以原页署名为准。网站日后可能更改链接或限制外部直连。

复核日期为 2026 年 12 月 29 日。100 个图片链接与 100 个文件的 SHA-256 均互异，分布于 71 个资料页。以 13 × 12 格亮度的水平差分指纹寻找近似图，再逐图目视核实角度。排除相同照片的裁切和重复刊载，保留同件造像的不同机位、光照以及有用的背面。各图像素、来源、摘要、照片与参数对应关系详见 [图像清单](./han-photo-study.json)。

## 造像如何影响头部

以两侧颧宽 W 为单位，扣除双耳、头发和冠饰。面高量到发际，地藏量到颅顶。眼角高度差按外眼角减内眼角计算。下列值是结合多个机位估算的造型目标，受镜头、姿态和反光影响，不代表现场测绘值。完整取值见 [头部比例](../src/world/atlas/rendering/statues/han-study-landmarks.js)。

| 主参考 | 面高 / W | 单眼宽 / W | 眼裂高 / W | 鼻翼宽 / W | 唇宽 / W | 主要形态 |
|---|---:|---:|---:|---:|---:|---|
| 观音 H001、H005 | 1.12 | 0.279 | 0.036 | 0.249 | 0.314 | 外眼角略抬，目光下敛，双峰上唇，面颊圆收 |
| 文殊 H026–H028 | 1.16 | 0.239 | 0.033 | 0.211 | 0.251 | 眼形较平，额前靛蓝发际，鼻翼窄，小朱唇 |
| 地藏 H054、H051 | 1.47 | 0.295 | 0.070 | 0.281 | 0.383 | 宽额光顶，双弓高眉，眼仁藏于上睑，长耳垂近颈侧 |
| 普贤 H077、H076 | 1.08 | 0.269 | 0.022 | 0.226 | 0.284 | 主面颊圆而宽，眼缝近闭，冠下双排珠与侧面共用耳饰 |

- **观音**用 H001 的鼻翼、唇缝与下眼睑，结合 H005 的额发、眉峰和化佛位置。H002 观察颧面的转折，H008 观察披巾如何垂到肩背。
- **文殊**以殊像寺为主。殿内原像的面部在照片中像素较少，H030、H042 的佛光寺骑狮像用于对照眼睑体积和发丝走向。两寺冠饰各自独立。
- **地藏**先按接近平视的 H054 定鼻唇比例，再以 H051 检查低角度下的眉弓、鼻底与长耳。仰拍会让眼尾显得下压。现用地藏面形和耳部均以九华山本尊为准，未沿用其他寺院的混合头部。
- **普贤**按 H077 底层主面估算五官，H076 观察中上层，H080 校核背身。唐宋十一面观音用于观察多首冠面如何围合与收分，峨眉仍保持本尊的十首层次。

同题材各时代造像的脸型差异很大。模型以四座目标实物为先，旁证用于说明局部轮廓、雕刻转折和光影，未把 100 张照片强行平均成一张脸。

## 普陀山南海观音

| 编号 | 对象与地点 | 机位或局部 | 观察和建模用途 | 来源与许可 |
|---|---|---|---|---|
| [H001](https://mts-audio.huawangzhixun.com/image/20220127/fo/71941e1f-1b4f-4f58-96c6-014a55e54040.jpg) ★ | 本尊 · 浙江舟山 · 普陀山 · 南海观音立像 | 正面近摄 | 两内眼角之间的鼻根较窄，鼻翼向下收，双峰上唇下为丰厚下唇。 | [fo.china.com · 参阅](https://fo.china.com/fovideo/20001228/20220127/25528130.html) |
| [H002](https://q0.itc.cn/images01/20241115/c6d68f8f600f4afca16875da4b5cbb4d.png) ★ | 本尊 · 浙江舟山 · 普陀山 · 南海观音立像 | 斜上半身 | 眉峰与鼻根连续，眼皮高点突出，外眼尾轻挑，侧颊有大片缓转面。 | [sohu.com · 参阅](https://www.sohu.com/a/826887646_120291281) |
| [H003](https://image.makewebeasy.net/makeweb/m_1920x0/PVJmH4XVO/b11/nanhai.jpg) ★ | 本尊 · 浙江舟山 · 普陀山 · 南海观音立像 | 正面低机位 | 眉弓弧顶、冠下发带及披巾内外两条边，仰视仍可见眼仁。 | [tahuatravel.com · 参阅](https://www.tahuatravel.com/content/16930/putuoshan-guanyin) |
| [H004](https://n.sinaimg.cn/sinacn10112/130/w720h1010/20190802/7909-iaqfzyw1916569.jpg) ★ | 本尊 · 浙江舟山 · 普陀山 · 南海观音立像 | 侧下仰拍 | 下颌圆收，鼻非尖锥，耳垂掩在披巾内，检验侧面明暗交界。 | [k.sina.com.cn · 参阅](https://k.sina.com.cn/article_7068803094_p1a555601600100h24j.html) |
| [H005](https://zdimg.lifeweek.com.cn/bg/20190306/1551802850774sdtyt.jpg) ★ | 本尊 · 浙江舟山 · 普陀山 · 南海观音立像 | 航拍正面微俯 | 额前发股从中心分卷，眉头低、眉尾细，冠中化佛与披巾共轮廓。 | [lifeweek.com.cn · 参阅](https://www.lifeweek.com.cn/h5/article/detail?artId=70002) |
| [H006](https://n.sinaimg.cn/front/90/w939h751/20190117/nNW4-hrsechc9220361.png) | 本尊 · 浙江舟山 · 普陀山 · 南海观音立像 | 斜前航拍 | 垂首幅度与披巾前缘，核对头部同躯干的纵向关系。 | [k.sina.cn · 参阅](https://k.sina.cn/article_6435177112_17f91029800100kizx.html) |
| [H007](https://p4.itc.cn/q_70/images03/20220512/12ca984120884cde816bb6c062b007d7.jpeg) | 本尊 · 浙江舟山 · 普陀山 · 南海观音立像 | 正面全像 | 中轴对正额毫、鼻尖与法轮，检验眉冠及立像远观比例。 | [sohu.com · 参阅](https://www.sohu.com/a/546160341_121124416) |
| [H008](https://www.chinatoursnet.com/uploads/main/litimg/2019-04-24/5cbfda9421acd.jpg) | 本尊 · 浙江舟山 · 普陀山 · 南海观音立像 | 侧后航拍 | 检查披巾从冠顶垂到肩背的厚度及颈后弧线。 | [chinatoursnet.com · 参阅](https://www.chinatoursnet.com/hangzhou-travel-guide/attraction/mount-putuo.html) |
| [H009](https://www.scsqw.cn/upload/main/contentmanage/article/image/436b1ad1551e41a2a1aa999bf664d8f4.png) | 旁证 · 四川安岳 · 毗卢洞 · 紫竹观音像 | 洞内正面广角 | 高冠正中化佛与微倾头颈，下缘两侧垂带和长耳错开。 | [scsqw.cn · 参阅](https://www.scsqw.cn/scyx/scly/content_47873) |
| [H010](https://5b0988e595225.cdn.sohucs.com/q_70%2Cc_zoom%2Cw_640/images/20180106/fb2f1fbab4844ae9826b84241eb888d6.jpg) | 旁证 · 四川安岳 · 毗卢洞 · 紫竹观音像 | 斜前上身 | 眼裂外侧渐尖，眉峰与发际保持窄带，鬓发围耳一周。 | [sohu.com · 参阅](https://www.sohu.com/a/215097492_772510) |
| [H011](https://newbbs-fd.zol-img.com.cn/t_s800x5000/g7/M00/00/0F/ChMkK2X-ORiIEKQLABSYd5NpeGsAAcE6gOZRnMAFJiP152.jpg) | 旁证 · 四川安岳 · 毗卢洞 · 紫竹观音像 | 大角度侧观 | 鼻尖较唇先探出，下颌向颈侧收，长耳厚度与冠带相互区分。 | [bbs.zol.com.cn · 参阅](https://bbs.zol.com.cn/dcbbs/d17_80890.html) |
| [H012](https://newbbs-fd.zol-img.com.cn/t_s1200x5000/g7/M00/00/0F/ChMkLGX-OZSIVRp-AB2mtUzbqsMAAcE6wDpBwUAHabN257.jpg) | 旁证 · 四川安岳 · 毗卢洞 · 紫竹观音像 | 正面半身特写 | 额中冠珠、发际中央分缝，以及弯眉下渐收的长眼。 | [bbs.zol.com.cn · 参阅](https://bbs.zol.com.cn/dcbbs/d17_80890.html) |
| [H013](https://contentcenter-drcn.dbankcdn.cn/img/pub_1/Browser_bigCard_1269_8/1a/v3/10512698652186/7522926f43ef4243a28ffca4e3e12300_1_0/hd.webp) | 旁证 · 山西平遥 · 双林寺 · 多臂观音彩塑 | 仰视上身 | 低视角的小唇与圆颏，耳垂下端内卷，颈下浅褶可见。 | [feeds-drcn.cloud.huawei.com.cn · 参阅](https://feeds-drcn.cloud.huawei.com.cn/landingpage/latest?channel=-1&cpid=666&ctype=news&docid=10512698652186&dy_scenario=relate&r=CN&tn=1f335b36e51a5408e5e4671fcca8480a566e8d23cf36b470fc16654a4b648023&to_app=hwbrowser) |
| [H014](https://lib.zafu.edu.cn/__local/E/9D/8E/35E1887B11A4E0AB0D08CFE1EB4_2A0CE23B_1244F.jpg) | 旁证 · 山西大同 · 云冈石窟 · 佛教石刻 | 菩萨斜前特写 | 额发向太阳穴收束，冠饰外展，耳廓和颈纹位于相邻深浅面。 | [lib.zafu.edu.cn · 参阅](https://lib.zafu.edu.cn/info/1148/4235.htm) |
| [H015](https://n.sinaimg.cn/sinakd2020329s/566/w600h766/20200329/c05f-irpunah0004807.jpg) | 旁证 · 山西大同 · 云冈石窟 · 佛教石刻 | 佛面斜前 | 刻线绕眉脊，上睑盖过眼槽，下唇细亮边和嘴角暗窝相接。 | [k.sina.com.cn · 参阅](https://k.sina.com.cn/article_5044281310_12ca99fde020018gcb.html) |
| [H016](https://libweb.zju.edu.cn/_upload/article/images/ea/f3/9eb2b7a645fa87e501f9c73ceeea/e34e6a81-324b-4a48-bee4-513b2182ec99.jpg) | 旁证 · 山西大同 · 云冈石窟第六窟 · 佛面石刻 | 佛面侧逆光 | 侧面有鼻根平台、内收鼻翼与唇下的小凹折，颏端自然后退。 | [libweb.zju.edu.cn · 参阅](https://libweb.zju.edu.cn/2014/0430/c39497a1666409/page.htm) |
| [H017](https://openaccess-cdn.clevelandart.org/1915.77/1915.77_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 北魏石雕观音首 | 正面观察冠首 | 中分发额下眉头对称相收，鼻翼分别起棱。 | [馆藏 1915.77 · CC0](https://clevelandart.org/art/1915.77) |
| [H018](https://openaccess-cdn.clevelandart.org/1915.77/1915.77_alt0_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 北魏石雕观音首 | 向右侧面 | 比较眼窝内凹和鼻尖凸出，冠边高于额线。 | [馆藏 1915.77 · CC0](https://clevelandart.org/art/1915.77) |
| [H019](https://openaccess-cdn.clevelandart.org/1915.77/1915.77_alt1_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 北魏石雕观音首 | 向左侧面 | 比较颏底、嘴唇与鼻尖的前后层次。 | [馆藏 1915.77 · CC0](https://clevelandart.org/art/1915.77) |
| [H020](https://openaccess-cdn.clevelandart.org/1915.77/1915.77_alt4_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 北魏石雕观音首 | 自颏向上 | 颌下横向宽度与两侧圆转，检验仰视遮挡。 | [馆藏 1915.77 · CC0](https://clevelandart.org/art/1915.77) |
| [H021](https://openaccess-cdn.clevelandart.org/1950.579/1950.579_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 明清之际福建德化白瓷南海观音 | 德化白瓷正面 | 纯色釉面下仍能看清细长眼线、鼻翼和微抿的唇。 | [馆藏 1950.579 · CC0](https://clevelandart.org/art/1950.579) |
| [H022](https://openaccess-cdn.clevelandart.org/1950.579/1950.579_alt0_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 明清之际福建德化白瓷南海观音 | 白瓷右向斜前 | 注意下睑渐隐的末端和下颌饱满体积。 | [馆藏 1950.579 · CC0](https://clevelandart.org/art/1950.579) |
| [H023](https://openaccess-cdn.clevelandart.org/1950.579/1950.579_alt1_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 明清之际福建德化白瓷南海观音 | 白瓷左向斜前 | 外耳轮、耳垂和冠下发缕逐层套合。 | [馆藏 1950.579 · CC0](https://clevelandart.org/art/1950.579) |
| [H024](https://openaccess-cdn.clevelandart.org/1950.579/1950.579_alt3_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 明清之际福建德化白瓷南海观音 | 白瓷纯侧 | 额上冠饰向前伸出，耳廓内两层环线。 | [馆藏 1950.579 · CC0](https://clevelandart.org/art/1950.579) |
| [H025](https://openaccess-cdn.clevelandart.org/1950.579/1950.579_alt4_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 明清之际福建德化白瓷南海观音 | 白瓷后面 | 耳垂距离颈肩的间隙，后冠额带与垂珠连接。 | [馆藏 1950.579 · CC0](https://clevelandart.org/art/1950.579) |

## 五台山文殊

| 编号 | 对象与地点 | 机位或局部 | 观察和建模用途 | 来源与许可 |
|---|---|---|---|---|
| [H026](https://img3.utuku.imgcdc.com/640x0/fo/20220427/83d5e8d0-d6e8-4b99-800e-81d2f481a775.jpg) ★ | 本尊 · 山西忻州 · 五台山殊像寺 · 文殊骑狮像 | 殿内正面仰观 | 额际靛蓝发带，小朱唇及饱满颧部，五佛冠穴与尖拱背光分离。 | [fo.china.com · 参阅](https://fo.china.com/fonews/20001205/20220427/25608458.html) |
| [H027](https://g.udn.com.tw/upfiles/B_E0/e0938767770/PSN_PHOTO/109/f_25009109_1.jpg) ★ | 本尊 · 山西忻州 · 五台山殊像寺 · 文殊骑狮像 | 斜下仰拍 | 颌部向颈根回转，耳垂贴面延展，观察耳旁花饰和冠带。 | [blog.udn.com · 参阅](https://blog.udn.com/e0938767770/129282486) |
| [H028](https://m1.aboluowang.com/uploadfile/2022/1210/20221210090757357.jpg) ★ | 本尊 · 山西忻州 · 五台山殊像寺 · 文殊骑狮像 | 殿前斜仰 | 额毫与双眉间距，鼻翼下的小唇，核对侧光下脸部体积。 | [aboluowang.com · 参阅](https://www.aboluowang.com/2022/1210/1840187.html) |
| [H029](https://q3.itc.cn/q_70/images03/20240502/8556e1ed2fe74d5196ff78c8d6d8bc28.jpeg) | 本尊 · 山西忻州 · 五台山殊像寺 · 文殊骑狮像 | 殿中轴远观 | 测冠饰相对于青狮和背光的尺度，不据此估测细小五官。 | [sohu.com · 参阅](https://www.sohu.com/a/775793062_121123754) |
| [H030](https://shilun.xafa.edu.cn/__local/F/CA/2E/F586C89152B68B8E3F6C77B30C7_8EE2A80E_2FE16.jpeg) | 同山 · 山西忻州 · 五台山佛光寺 · 骑狮文殊像 | 半身侧仰 | 佛光寺骑狮文殊的眉根转折、上睑弧面和穿孔耳垂，另分辨朱唇边缘。 | [shilun.xafa.edu.cn · 参阅](https://shilun.xafa.edu.cn/info/1036/3738.htm) |
| [H031](https://imagepphcloud.thepaper.cn/pph/image/100/725/994.jpg) | 同山 · 山西忻州 · 五台山佛光寺 · 骑狮文殊像 | 群像正面 | 佛光寺骑狮文殊与胁侍的头冠尺度不同，比较额际发色与冠下阴影。 | [m.thepaper.cn · 参阅](https://m.thepaper.cn/newsDetail_forward_10143234) |
| [H032](https://k.sinaimg.cn/n/sinacn04/247/w450h597/20180824/c70c-hicsiav9937388.jpg/w700d1q75cms.jpg) | 旁证 · 山西大同 · 华严寺 · 合掌露齿菩萨 | 左向斜仰 | 双手合掌上方，额毫、眼睑、颧面和口旁暗部连续过渡。 | [k.sina.cn · 参阅](https://k.sina.cn/article_6515378722_18458ca22001009mim.html) |
| [H033](https://k.sinaimg.cn/n/sinacn04/251/w451h600/20180824/1086-hicsiav9938788.jpg/w700d1q75cms.jpg) | 旁证 · 山西大同 · 华严寺 · 合掌露齿菩萨 | 右向侧前 | 侧光下细长鼻梁、半启双唇与耳前鬓发弧线。 | [k.sina.cn · 参阅](https://k.sina.cn/article_6515378722_18458ca22001009mim.html) |
| [H034](https://imagepphcloud.thepaper.cn/pph/image/213/346/674.jpg) | 旁证 · 山西大同 · 华严寺 · 合掌露齿菩萨 | 殿内群像近摄 | 红褐底上细额发和冠缘高光，下颏折面与唇隙清楚。 | [m.thepaper.cn · 参阅](https://m.thepaper.cn/baijiahao_19670782) |
| [H035](https://p9.itc.cn/images01/20201011/41361c839ecf47369be4ba177d127291.jpeg) | 旁证 · 山西平遥 · 双林寺 · 菩萨彩塑 | 微俯近摄 | 冠下两股卷发对卷，半露的眼珠遮在上眼皮内，双唇边界轻。 | [sohu.com · 参阅](https://www.sohu.com/a/423919336_466973) |
| [H036](https://k.sinaimg.cn/n/sinacn04/100/w690h1010/20181125/9274-hmhhnqt6182510.jpg/w700d1q75cms.jpg) | 旁证 · 山西平遥 · 双林寺 · 菩萨彩塑 | 斜仰特写 | 比较靛青发际的细股、半睁黑眼、薄朱唇及中间一层小圆颏。 | [k.sina.cn · 参阅](https://k.sina.cn/article_3708475122_pdd0ad6f202700cqff.html) |
| [H037](https://cdn.yrdart.com/uploads/ueditor/20230123/3-230123151644433.jpg?x-oss-process=image%2Fresize%2Cm_mfit%2Cw_500%2Fquality%2CQ_80) | 旁证 · 山东青州 · 龙兴寺造像相关展览 · 菩萨石刻 | 菩萨正面半身 | 对称弧眉、眼睑中部弓起及颏部圆面，冠带下的分缕发片。 | [m.yrdart.com · 参阅](https://m.yrdart.com/guandian/2318.html) |
| [H038](https://ums.eeo.com.cn/ufs/file-parser/a4/images/00016.jpeg) | 旁证 · 山东青州 · 龙兴寺造像相关展览 · 菩萨石刻 | 菩萨正面立像 | 冠和额际被水平分带衔接，下垂的眼角在正面投下浅影。 | [eeo.com.cn · 参阅](https://www.eeo.com.cn/2024/0417/652723.shtml) |
| [H039](https://imagecloud.thepaper.cn/thepaper/image/287/494/804.jpg) | 旁证 · 山东青州 · 龙兴寺造像相关展览 · 菩萨石刻 | 唇颏正面局部 | 上唇中央两峰与微收唇角，下唇下缘的小窝和颏底浅弧。 | [thepaper.cn · 参阅](https://www.thepaper.cn/newsDetail_forward_26067285) |
| [H040](https://imgpai.thepaper.cn/newpai/image/1737361682000_bPBA31_1737362881258.jpg?x-oss-process=image%2Fresize%2Cw_1024) | 旁证 · 山东青州 · 龙兴寺造像相关展览 · 菩萨石刻 | 菩萨略俯近照 | 宝冠扣接分髻，长眼在外眼角处窄收，耳旁垂带与脸分开。 | [thepaper.cn · 参阅](https://www.thepaper.cn/newsDetail_forward_29976102?commTag=true) |
| [H041](https://openaccess-cdn.clevelandart.org/1923.54/1923.54_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 宋金木雕菩萨首 | 木雕正面 | 眉弓到鼻根呈一体，眼裂外侧细而上扬，额前发股分层。 | [馆藏 1923.54 · CC0](https://clevelandart.org/art/1923.54) |
| [H042](https://ak-d.tripcdn.com/images/1mi6u12000rme01rw0DA3.jpg?proc=source%2Ftrip) | 同山 · 山西忻州 · 五台山佛光寺 · 骑狮文殊像 | 青狮前仰角近拍 | 额前两道青蓝卷发，耳后红结与金色耳垂层次分明，唇峰略翘。 | [tw.trip.com · 参阅](https://tw.trip.com/moments/poi-foguang-temple-77098/) |
| [H043](https://openaccess-cdn.clevelandart.org/1962.162/1962.162_alt0_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 北齐末至隋初彩砂岩观音 | 纯侧逆光 | 眉骨比眼睑略向前，鼻尖、唇尖、颏尖逐层回落。 | [馆藏 1962.162 · CC0](https://clevelandart.org/art/1962.162) |
| [H044](https://openaccess-cdn.clevelandart.org/1962.217/1962.217_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 隋鎏金铜观音 | 金铜正视 | 观察冠沿、眉尾与眼角之间的高光反差。 | [馆藏 1962.217 · CC0](https://clevelandart.org/art/1962.217) |
| [H045](https://openaccess-cdn.clevelandart.org/1966.364/1966.364_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 唐石灰岩观音立像 | 正面侧光 | 耳侧飘带与颈部之间有空隙，颈褶受侧光分层。 | [馆藏 1966.364 · CC0](https://clevelandart.org/art/1966.364) |
| [H046](https://openaccess-cdn.clevelandart.org/1980.80/1980.80_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 南宋木雕观音立像 | 高冠立像正面 | 冠顶分层而中部最高，比较狭眼与额下柔和体积。 | [馆藏 1980.80 · CC0](https://clevelandart.org/art/1980.80) |
| [H047](https://openaccess-cdn.clevelandart.org/1980.80/1980.80_alt2_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 南宋木雕观音立像 | 向左纯侧 | 高冠后束、鬓角与侧面垂发形成不同厚度层。 | [馆藏 1980.80 · CC0](https://clevelandart.org/art/1980.80) |
| [H048](https://openaccess-cdn.clevelandart.org/2006.140/2006.140_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 明鎏金彩绘观音坐像 | 正面鎏金像 | 观察冠叶内的小坐像及多层冠沿的光影分界。 | [馆藏 2006.140 · CC0](https://clevelandart.org/art/2006.140) |
| [H049](https://openaccess-cdn.clevelandart.org/2006.140/2006.140_alt0_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 明鎏金彩绘观音坐像 | 右向斜前 | 冠叶各有厚度和夹角，沿着发际绕向耳后，眼面用高光刻出。 | [馆藏 2006.140 · CC0](https://clevelandart.org/art/2006.140) |
| [H050](https://openaccess-cdn.clevelandart.org/2006.140/2006.140_alt2_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 明鎏金彩绘观音坐像 | 背面 | 冠叶相接处、束发下摆与肩头发缕在背后的走向。 | [馆藏 2006.140 · CC0](https://clevelandart.org/art/2006.140) |

## 九华山地藏

| 编号 | 对象与地点 | 机位或局部 | 观察和建模用途 | 来源与许可 |
|---|---|---|---|---|
| [H051](https://dimg04.c-ctrip.com/images/0102i12000exbhr7z8078_W_750_0.jpg?proc=autoorient) ★ | 本尊 · 安徽池州 · 九华山大愿文化园 · 地藏菩萨立像 | 台前低角度仰摄 | 高弓眉、重上睑、暗眼仁与长耳外翻，核对仰视鼻翼底面。 | [gs.ctrip.com · 参阅](https://gs.ctrip.com/html5/you/sight/qingyang2613/145680019.html) |
| [H052](https://p6.itc.cn/images01/20230429/b4b6167d55644084a5caa6bbc7f9a884.jpeg) ★ | 本尊 · 安徽池州 · 九华山大愿文化园 · 地藏菩萨立像 | 略俯正面全像 | 看颅顶宽度、耳廓下端位置与胸口宝珠的中轴关系。 | [ecywang.com · 参阅](https://ecywang.com/pic/99%E7%B1%B3%E5%9C%B0%E8%97%8F%E5%A4%A7%E4%BD%9B/) |
| [H053](https://media-cdn.tripadvisor.com/media/attractions-splice-spp-674x446/16/27/54/85.jpg) ★ | 本尊 · 安徽池州 · 九华山大愿文化园 · 地藏菩萨立像 | 远摄正面略仰 | 核对长耳外沿、宽鼻翼和上唇转折，避免把仰角透视当作比例。 | [tripadvisor.de · 参阅](https://www.tripadvisor.de/AttractionProductReview-g303685-d33404139-Jiuhua_Mountain_Ksitigarbha_Bodhisattva_Temple_Day_Tour-Huangshan_Anhui.html) |
| [H054](https://i0.hdslb.com/bfs/archive/2eb805d3a8dd259b7e1cb9455381ff8cf8eb57a2.jpg) ★ | 本尊 · 安徽池州 · 九华山大愿文化园 · 地藏菩萨立像 | 正面近乎平视 | 作为地藏的主要比例参考，颅顶宽和、眉弓从鼻根分叉，外眼角略升。 | [6li6.com · 参阅](https://6li6.com/bilibili/view-89850) |
| [H055](https://dimg04.c-ctrip.com/images/0100o12000exbifiy343A_W_750_0.jpg?proc=autoorient) | 本尊 · 安徽池州 · 九华山大愿文化园 · 地藏菩萨立像 | 正面平远 | 核对耳垂与颈褶衔接和眉眼在深阴影里的识别度。 | [gs.ctrip.com · 参阅](https://gs.ctrip.com/html5/you/sight/qingyang2613/145680019.html) |
| [H056](https://p0.itc.cn/images01/20210323/747163122fde47f7943d45f40c94a720.jpeg) | 本尊 · 安徽池州 · 九华山大愿文化园 · 地藏菩萨立像 | 斜侧全身 | 看杖身在侧前方的遮挡，核对面向及颌端外突。 | [sohu.com · 参阅](https://www.sohu.com/picture/456880133) |
| [H057](https://n.sinaimg.cn/sinakd20200518ac/133/w2000h1333/20200518/d66a-itvqcaz9821256.jpg) | 本尊 · 安徽池州 · 九华山大愿文化园 · 地藏菩萨立像 | 晴天正仰 | 额头受光带、眼窝与方宽下颌在远观时的层次。 | [k.sina.com.cn · 参阅](https://k.sina.com.cn/article_2017970915_7847cae300100p10o.html) |
| [H058](https://img.pconline.com.cn/images/upload/upc/tx/itbbs/2110/12/c6/280521901_1634014742176.jpg) | 本尊 · 安徽池州 · 九华山大愿文化园 · 地藏菩萨立像 | 石阶仰视 | 逆光时耳垂离开颈部有明确亮缝，耳梢不直接粘在肩上。 | [dp.pconline.com.cn · 参阅](https://dp.pconline.com.cn/photo/list_5175846.html) |
| [H059](https://www.yufotemple.com/cn/view/static/upload/dt_dzd_1.jpg) | 旁证 · 上海 · 玉佛禅寺地藏殿 · 地藏菩萨铜像 | 铜像侧下特写 | 眼仁退于上睑后，鼻翼下卷，耳轮与对耳轮分层，观察铜面反光。 | [yufotemple.com · 参阅](https://www.yufotemple.com/cn/view/156) |
| [H060](https://www.gscn.com.cn/pic/003/018/830/00301883061_eca4f2c8.jpg) | 旁证 · 甘肃天水 · 麦积山石窟 · 微笑沙弥像 | 斜前侧光 | 核对剃发后颅顶的曲率和外耳轮廓，笑纹不直接转用。 | [gansu.gscn.com.cn · 参阅](https://gansu.gscn.com.cn/system/2024/10/17/013217347.shtml) |
| [H061](https://x0.ifengimg.com/ucms/2025_43/E4420C93C64ADC102FFE5647DBA3087E0D8C7475_size381_w458_h740.jpg) | 旁证 · 甘肃天水 · 麦积山石窟 · 微笑沙弥像 | 斜上暖光 | 核对眼尾、眉骨两端起伏，延伸颞侧面至圆颅。 | [gswbj.gov.cn · 参阅](https://www.gswbj.gov.cn/a/2025/10/22/26420.html) |
| [H062](https://bkimg.cdn.bcebos.com/pic/8b13632762d0f703918f44ac38b4463d269759ee6f26?x-bce-process=image%2Fformat%2Cf_auto) | 旁证 · 甘肃天水 · 麦积山石窟 · 微笑沙弥像 | 略俯近照 | 观察头顶与前额的自然过渡，额角和耳上方的转面。 | [wapbaike.baidu.com · 参阅](https://wapbaike.baidu.com/tashuo/browse/content?id=d276fc8fea0edb5c74e76809) |
| [H063](https://lib.hifa.edu.cn/__local/1/A9/3B/DB6EB85E7E4D209A4797518D4DF_DFBCE057_E539.jpg) | 旁证 · 山西大同 · 云冈石窟 · 佛教石刻 | 佛像侧下近景 | 内眼角、弓眉和宽扁耳垂，鼻梁边界至翼端转折清楚。 | [lib.hifa.edu.cn · 参阅](https://lib.hifa.edu.cn/info/1083/1419.htm) |
| [H064](https://imagecloud.thepaper.cn/thepaper/image/102/490/973.jpg) | 旁证 · 山西大同 · 云冈石窟 · 佛教石刻 | 佛像正仰 | 仰视宽颊、上下唇的分面与长耳外缘，仅看轮廓和眼神。 | [thepaper.cn · 参阅](https://www.thepaper.cn/newsDetail_forward_10272493) |
| [H065](https://openaccess-cdn.clevelandart.org/1923.97/1923.97_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 北齐河北北响堂山南洞佛首 | 石雕正面 | 看温和眼睑、宽鼻翼和双峰唇的衔接，地藏不采用螺发。 | [馆藏 1923.97 · CC0](https://clevelandart.org/art/1923.97) |
| [H066](https://openaccess-cdn.clevelandart.org/1917.293/1917.293_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 明陶罗汉首 | 正面法相 | 双耳从眼睑上方垂至颏底，只参考耳形和鼻翼，不挪用怒容。 | [馆藏 1917.293 · CC0](https://clevelandart.org/art/1917.293) |
| [H067](https://openaccess-cdn.clevelandart.org/1917.293/1917.293_alt1_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 明陶罗汉首 | 斜前耳部 | 仿照耳甲与对耳轮的深浅关系，收束耳后沟槽。 | [馆藏 1917.293 · CC0](https://clevelandart.org/art/1917.293) |
| [H068](https://openaccess-cdn.clevelandart.org/1917.293/1917.293_alt2_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 明陶罗汉首 | 纯右向侧面 | 耳垂下段向前弯，颈部向后脑勺收束，观察侧视厚度。 | [馆藏 1917.293 · CC0](https://clevelandart.org/art/1917.293) |
| [H069](https://openaccess-cdn.clevelandart.org/1917.293/1917.293_alt3_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 明陶罗汉首 | 纯左向侧面 | 从另一侧看长耳下端和外轮的厚薄变化，削弱棍状感。 | [馆藏 1917.293 · CC0](https://clevelandart.org/art/1917.293) |
| [H070](https://openaccess-cdn.clevelandart.org/1917.293/1917.293_alt4_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 明陶罗汉首 | 正后方 | 量感检查，长耳与枕部之间保留沟，颈侧不能完全平直。 | [馆藏 1917.293 · CC0](https://clevelandart.org/art/1917.293) |
| [H071](https://openaccess-cdn.clevelandart.org/1962.213/1962.213_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 北魏鎏金铜合掌僧 | 正面立像 | 小尺度鎏金像的秃顶、眉窝和鼻上的高光表现。 | [馆藏 1962.213 · CC0](https://clevelandart.org/art/1962.213) |
| [H072](https://openaccess-cdn.clevelandart.org/1973.26/1973.26_alt1_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 明木雕布袋和尚 | 斜前立像 | 单看耳下半部变宽和颞侧弧度，不搬用布袋和尚的笑口。 | [馆藏 1973.26 · CC0](https://clevelandart.org/art/1973.26) |
| [H073](https://openaccess-cdn.clevelandart.org/1973.26/1973.26_alt3_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 明木雕布袋和尚 | 侧面立像 | 观察耳根位于颅顶与下颌之间的高度，核对头部前倾。 | [馆藏 1973.26 · CC0](https://clevelandart.org/art/1973.26) |
| [H074](https://www.asiaodysseytravel.com/images/china-tours/group-tours/dizang-buddha-2.jpg) | 本尊 · 安徽池州 · 九华山大愿文化园 · 地藏菩萨立像 | 正面远景俯视 | 核对远处辨识地藏所依赖的头部和锡杖间的轮廓空隙。 | [asiaodysseytravel.com · 参阅](https://www.asiaodysseytravel.com/mount-jiuhua-tours/) |
| [H075](https://img.pconline.com.cn/images/upload/upc/tx/itbbs/2110/12/c6/280521995_1634014740643_mthumb.jpg) | 本尊 · 安徽池州 · 九华山大愿文化园 · 地藏菩萨立像 | 阴天远摄 | 阴天低反差下仍有上额光带和较暗的眼窝，复查远景色阶。 | [dp.pconline.com.cn · 参阅](https://dp.pconline.com.cn/photo/list_5175846.html) |

## 峨眉山十方普贤

| 编号 | 对象与地点 | 机位或局部 | 观察和建模用途 | 来源与许可 |
|---|---|---|---|---|
| [H076](https://dimg04.c-ctrip.com/images/0EQ4e12000pbhmxav3493_W_640_10000.jpg?proc=autoorient) ★ | 本尊 · 四川乐山 · 峨眉山金顶 · 十方普贤像 | 斜下近摄上两层 | 额前卷发、中上层冠板起伏、垂耳及层间颈柱的受光关系。 | [you.ctrip.com · 参阅](https://you.ctrip.com/sight/emeishancity24/4326.html) |
| [H077](https://x0.ifengimg.com/res/2019/EC30D4B2FA87A5143F16BBB173D37330F85325DD_size62_w950_h625.jpeg) ★ | 本尊 · 四川乐山 · 峨眉山金顶 · 十方普贤像 | 底层三面近照 | 以中央面作比例主参考，眯目、双起伏唇、双层缘珠及透雕冠叶。 | [ishare.ifeng.com · 参阅](https://ishare.ifeng.com/c/s/7qTVbpYomZR) |
| [H078](https://www.daophatngaynay.com/vn/files/images/2010/quy4/PhoHien5_163020751.jpg) ★ | 本尊 · 四川乐山 · 峨眉山金顶 · 十方普贤像 | 正身低角斜仰 | 三层面错开，圆耳坠压在相邻轮廓之间，观察眉弓与鼻背转面。 | [minhmancusi.blogspot.com · 参阅](https://minhmancusi.blogspot.com/2013/10/nga-mi-son.html) |
| [H079](https://i0.wp.com/themindcircle.com/wp-content/uploads/2023/05/Impressive-Buddhist-Temples-on-Mount-Emei-in-China-2-531x664.jpg) ★ | 本尊 · 四川乐山 · 峨眉山金顶 · 十方普贤像 | 雪后航拍斜俯 | 上首、次首与底层的朝向差，检验主冠轮廓和前后错位。 | [themindcircle.com · 参阅](https://themindcircle.com/mount-emei/) |
| [H080](https://www.cathaypacific.com/content/dam/focal-point/cx/inspiration/2024/11/Wellness_Amazing_Chinese_Hikes-Mount_Emei-breath10-Gettyimages-1.renditionimage.900.600.jpg) ★ | 本尊 · 四川乐山 · 峨眉山金顶 · 十方普贤像 | 背身斜前 | 由结印背身分辨后向主面，核对层间连接柱及侧光脸部。 | [cathaypacific.com · 参阅](https://www.cathaypacific.com/cx/en_GB/inspiration/wellness/7-amazing-hikes-china.html) |
| [H081](https://img.pconline.com.cn/images/upload/upc/tx/photoblog/1402/12/c0/31177471_31177471_1392165387890_mthumb.jpg) | 旁证 · 重庆大足 · 宝顶山 · 华严三圣 | 三尊侧摄 | 检查高冠、鼻尖和唇颏前后落差以及低垂视线的侧面表现。 | [dp.pconline.com.cn · 参阅](https://dp.pconline.com.cn/photo/3260087.html) |
| [H082](https://5b0988e595225.cdn.sohucs.com/images/20191014/a4dcdb90367143ed9b525c69dc458455.jpeg) | 旁证 · 山西大同 · 云冈石窟 · 佛教石刻 | 佛面略俯 | 卷发与额部有明确分界，弯眉向内收束，长眼睑贴合眼窝。 | [sohu.com · 参阅](https://www.sohu.com/picture/346960826) |
| [H083](https://p6.itc.cn/q_70/images03/20201223/405a162056694ff7b9d63a3d2af1010d.png) | 旁证 · 山西大同 · 云冈石窟 · 佛教石刻 | 菩萨侧仰 | 耳前鬓发与侧后冠带分开，面颊、下颌相接呈圆转。 | [sohu.com · 参阅](https://www.sohu.com/a/440037248_809037) |
| [H084](https://openaccess-cdn.clevelandart.org/1959.129/1959.129_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 唐砂岩十一面观音 | 正面半身 | 辅助观察多首层冠下主面圆颊、闭目和波状唇，冠首数量仍据峨眉。 | [馆藏 1959.129 · CC0](https://clevelandart.org/art/1959.129) |
| [H085](https://openaccess-cdn.clevelandart.org/1959.129/1959.129_alt3_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 唐砂岩十一面观音 | 斜前半身 | 多首叠置时，额带、侧髻与辅面下颏衔接紧密。 | [馆藏 1959.129 · CC0](https://clevelandart.org/art/1959.129) |
| [H086](https://openaccess-cdn.clevelandart.org/1959.129/1959.129_alt8_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 唐砂岩十一面观音 | 右向侧面 | 观察上层面容与下层发髻的前后收分。 | [馆藏 1959.129 · CC0](https://clevelandart.org/art/1959.129) |
| [H087](https://openaccess-cdn.clevelandart.org/1970.66/1970.66_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 唐木雕十一面观音 | 木雕正面 | 多首冠下宽脸和主次层次，校验低照度轮廓。 | [馆藏 1970.66 · CC0](https://clevelandart.org/art/1970.66) |
| [H088](https://openaccess-cdn.clevelandart.org/1970.66/1970.66_alt1_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 唐木雕十一面观音 | 木雕侧面 | 观察冠内侧的朝向变化，辅面下方留出发束和耳根。 | [馆藏 1970.66 · CC0](https://clevelandart.org/art/1970.66) |
| [H089](https://openaccess-cdn.clevelandart.org/1970.66/1970.66_alt3_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 唐木雕十一面观音 | 木雕斜前 | 主面上方的小面随冠弧转向，垂带从耳后下行。 | [馆藏 1970.66 · CC0](https://clevelandart.org/art/1970.66) |
| [H090](https://openaccess-cdn.clevelandart.org/1970.66/1970.66_alt4_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 唐木雕十一面观音 | 木雕反侧斜前 | 比较侧面主脸眼睑、耳坠与上方辅面轮廓。 | [馆藏 1970.66 · CC0](https://clevelandart.org/art/1970.66) |
| [H091](https://openaccess-cdn.clevelandart.org/1981.53/1981.53_alt1_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 宋金木雕彩绘十一面观音 | 木雕背面半身 | 观察镂空背部两侧高髻根、耳侧长发和下端的圆收。 | [馆藏 1981.53 · CC0](https://clevelandart.org/art/1981.53) |
| [H092](https://openaccess-cdn.clevelandart.org/1981.53/1981.53_alt15_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 宋金木雕彩绘十一面观音 | 正面均匀照明 | 眉眼弧与内眼角浅沟，额毫、眉心至鼻尖沿中轴对齐。 | [馆藏 1981.53 · CC0](https://clevelandart.org/art/1981.53) |
| [H093](https://openaccess-cdn.clevelandart.org/1981.53/1981.53_alt17_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 宋金木雕彩绘十一面观音 | 右向斜前 | 耳前发束绕过耳轮，眼尾平顺伸向太阳穴。 | [馆藏 1981.53 · CC0](https://clevelandart.org/art/1981.53) |
| [H094](https://openaccess-cdn.clevelandart.org/1981.53/1981.53_alt25_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 宋金木雕彩绘十一面观音 | 左向斜前 | 看另一侧颧部的转面与发束拖到肩头的位置。 | [馆藏 1981.53 · CC0](https://clevelandart.org/art/1981.53) |
| [H095](https://openaccess-cdn.clevelandart.org/1981.53/1981.53_alt26_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 宋金木雕彩绘十一面观音 | 正面强侧光 | 眉弓、鼻翼与上唇受强光后的投影，发股从中向侧后卷伸。 | [馆藏 1981.53 · CC0](https://clevelandart.org/art/1981.53) |
| [H096](https://openaccess-cdn.clevelandart.org/1984.70/1984.70_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 宋金木雕彩绘观音坐像 | 正面高冠 | 髻下冠心、卷边及两侧分股发纹，眼缝外段渐细。 | [馆藏 1984.70 · CC0](https://clevelandart.org/art/1984.70) |
| [H097](https://openaccess-cdn.clevelandart.org/1984.70/1984.70_alt1_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 宋金木雕彩绘观音坐像 | 斜前侧面 | 眉脊前突，唇颏间浅窝、耳饰与披带的前后层次。 | [馆藏 1984.70 · CC0](https://clevelandart.org/art/1984.70) |
| [H098](https://openaccess-cdn.clevelandart.org/1997.116/1997.116_web.jpg) | 馆藏 · 克利夫兰艺术博物馆 · 中国砂岩菩萨残首 | 石雕斜前 | 透过风化面仍可辨眼窝、半闭眼睑和小唇，检查远景轮廓。 | [馆藏 1997.116 · CC0](https://clevelandart.org/art/1997.116) |
| [H099](https://ak-d.tripcdn.com/images/1i6292215c07imwptF50D.jpg?proc=source%2Ftrip) | 本尊 · 四川乐山 · 峨眉山金顶 · 十方普贤像 | 低角度近仰 | 主面两侧耳坠与辅面共边，仰视会压缩层间的颈柱。 | [trip.com · 参阅](https://www.trip.com/travel-guide/destination/emeishan-24/) |
| [H100](https://p1.ssl.qhimg.com/t01ecc18af969db0681.png) | 本尊 · 四川乐山 · 峨眉山金顶 · 十方普贤像 | 远摄正仰 | 检查三层十首、最上尖顶、底层冠张开度与象首的比例。 | [baike.so.com · 参阅](https://baike.so.com/gallery/list?eid=5397458&ghid=first&pic_idx=1&sid=24957349) |
