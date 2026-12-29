# 观山村番仔楼重建

打开[实拍对照](../index.html#sculta)后，左侧保留原始照片和水印，右侧是村里的实时三维场景。拖动分界线，或选「实拍」「模型」看单侧。点击「自由环看番仔楼」回到三维浏览。按 Esc 可回实拍相册。

## 模型文件

- [Sculta 工程](./fanzai.pipe)和[结构 GLB](./fanzai.glb)由同一份[参数定义](./architecture.mjs)生成。房屋以米为单位，主楼中心为平面原点。Sculta 的 Pipe 使用 Z 轴向上，导出后为 Y 轴向上，+Z 朝向前院。
- [带材质的完整建筑 GLB](./fanzai-detailed.glb)可导入 Blender。包含主楼、副楼、栏杆、券石、屋瓦、窗棂、室内木作和题字。局部污渍、日照、间接光和湿润效果使用网页着色器，独立文件只携带便携的 PBR 材质。楼外山体、石阶、植物与人物属于村庄场景。
- [结构检查结果](./inspection.json)记录 234 种独立构件和 4,005 次布置。每种构件检查闭合性、朝向、单连通分量和正体积等条件，另验主楼 56 道拱及山花孔洞数量。楼体采用装配方式，未将相接的部件布尔并集成一块实体。此模型供游览和外观研究使用。

## 实拍校准

| 机位与原照 | 对照项目 | 标注点数 | 中位偏差 | 最大偏差 |
| --- | --- | ---: | ---: | ---: |
| [石阶转角](../index.html#sculta-8-2) · [闽南网](https://www.mnw.cn/nanan/ml/2478156.html) | 两侧柱头、转角、楼板与出檐 | 31 | 8.5 px | 27.5 px |
| [主楼与副楼](../index.html#sculta-3-8) · [海峡乡村杂志社](https://www.peopleapp.com/rmharticle/30049139039) | 副楼双脊、主楼开间和屋脊 | 24 | 9.1 px | 22.4 px |
| [楼后石墙](../index.html#sculta-xin) · [新华网，成冬冬摄](https://www.zytzb.gov.cn/zytzb/2024-12/23/article_2024122309344930724.shtml) | 后角、围廊与瓦顶边缘 | 28 | 9.3 px | 32.3 px |
| [四坡瓦顶](../index.html#sculta-3-7) · [海峡乡村杂志社](https://www.peopleapp.com/rmharticle/30049139039) | 屋面、脊线和二层拱间距 | 19 | 6.9 px | 19.7 px |

[相机拟合](../tools/fit-fanzai.cjs)以手工标注的 102 个二维点及其三维对应位置拟合摄像机、焦距和主点偏移。[每个机位的参数与误差](./views.json)按原始照片像素计算。这些数字只描述参与拟合的标注点，无法据此推断房屋尺寸精度。实拍年代与光照有差异。上层柱身按[廊道近照](../photos/grille.jpg)表现斜向烟烧纹，一层按[回廊实拍](../photos/walk.jpg)表现水痕。遮挡面、树冠、周边房屋相对位置仍有推估成分。

## 构建与复核

在项目根目录执行。构建时调用 sculta-3d 0.5.1 的实际 WASM 内核，以严格模式求值两次，分别校验构件和导出整楼。浏览器读取从该 GLB 派生的模型数据，运行时不加载建模器。

```sh
npm ci
npm run build
node tools/check-registration.cjs
node tools/heritage-host-check.cjs
node tools/export-detail.cjs
```

三维验证与导出脚本使用本机 Chrome。精细模型导出会重新用 GLTFLoader 打开成品，核对完整的 308,871 个三角形、16 个几何批次、4 处题字，以及纹理是否内嵌。修改几何后用下列命令刷新间接光，再执行构建。烘焙网格为 130 × 50 × 112。

```sh
mkdir -p checks
node tools/build-fanzai.mjs
node tools/export-light.cjs
c++ -std=c++17 -O3 -pthread tools/bake.cpp -o checks/guanshan-bake
checks/guanshan-bake
node -e "const fs=require('fs'),b=fs.readFileSync('checks/probes.bin');require('assert/strict').equal(b.length,130*50*112*4);fs.writeFileSync('assets/lightField.gz',require('zlib').gzipSync(b,{level:9}))"
npm run build
```
