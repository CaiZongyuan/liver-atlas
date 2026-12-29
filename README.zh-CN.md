<p align="center">
  <a href="https://caizongyuan.github.io/liver-atlas/#/zh/home"><img src="docs/images/atlas-zh.webp" width="100%" alt="Liver Atlas 肝脏三维重建实操课。半透明肝脏中，红色为门静脉，蓝色为肝静脉，金色为病灶。"></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong>
  <br><br>
  <a href="https://caizongyuan.github.io/liver-atlas/#/zh/slicer"><strong>开始学习 →</strong></a>　 · 　<a href="https://caizongyuan.github.io/liver-atlas/#/zh/reconstruct">探索三维肝脏</a>　 · 　<a href="https://caizongyuan.github.io/liver-atlas/#/zh/challenge">挑战盲读病例</a>
</p>

**Liver Atlas** 是一门从腹部 CT 阅片到肝脏三维重建的交互课程。你可以跟着教程在 **3D Slicer** 中运行 **TotalSegmentator**，也可以直接用支持 WebGL 的浏览器操作预计算病例，逐层核对 AI 分割结果。

<p align="center"><b>31 节交互课程</b>　 · 　<b>10 例公开 CT</b>　 · 　<b>3 例术前讨论演练</b>　 · 　<b>中英双语</b></p>

**[进入 Part II · 纵向随访与肝功能 →](https://caizongyuan.github.io/liver-atlas/#/zh/course/part-ii)** 沿两条合成时间线计算白蛋白–胆红素评分，再分别核查两个 TCIA 队列的字段缺失和复查间隔差异。[本地实验记录](research/oncology/README.md)

## 在同一例 CT 上比较四套切除方案

进入**病例演练 → 个体化切除规划**，选择病例 01–03。可以按肝段、门静脉几何区、曲面或多个局部区域编辑方案。点击 CT 查询两套静脉的归属，在相同切片和视角下比较四套方案，导出后可在本地逐体素复算。分支区域来自几何估算，未经审核的路径保留下游影响未知状态。[打开病例 01 →](https://caizongyuan.github.io/liver-atlas/#/zh/precision-plan/case01) · [复算方法与局限](research/README.md#planning-v2)

## 你能发现 AI 漏掉的病灶吗？

从**病例 01** 开始。滚动 CT 切片，标记你认为 AI 可能漏掉的位置。锁定标记后，打开参考轮廓，逐个检查标签，再沿着病灶附近的静脉回看对应切片。

[![病例 01 的肝静脉中心线和对应轴位 CT 切片](docs/images/trace-zh.webp)](https://caizongyuan.github.io/liver-atlas/#/zh/risk/case01/1)

*病例 01 · 标签 01*　打开[血管风险地图](https://caizongyuan.github.io/liver-atlas/#/zh/risk/case01/1)，选择**肝静脉 → 近邻锚点**，即可定位到图中的层面。点击播放，观察中心线如何穿过相邻切片。红点表示 AI 未覆盖的参考骨架点。

<details>
<summary><strong>挑战后展开 · 为什么不能把七个标签直接当成七个病灶？</strong></summary>

病例 01 中，02 号标签完全包含在 01 号内，04 和 05 也有部分重叠。将七个体积直接相加会多算 **15.13 mL**，取空间并集后为 **30.64 mL**。

另一个值得复核的目标是 03 号，它与 AI 病灶预测的交集为零。进入[术前复核](https://caizongyuan.github.io/liver-atlas/#/zh/review/case01)，点选 03，在 **AI 对照**和**灰度**之间切换，检查该位置及相邻层面。独立病灶的数量仍需结合原始影像确认。

</details>

## 同一例肝脏，两种肝段组合

[![双方案同步动画。方案 A 模拟移除 S5 至 S8，方案 B 模拟移除 S6、S7。](docs/images/plans.webp)](https://caizongyuan.github.io/liver-atlas/#/zh/dual/case01)

青绿色表示保留区，橙红色表示模拟移除的肝段。每个模型下方依次显示保留肝体积、保留区与病灶标签并集的交叠体积。

| 病例 01 | 模拟移除 | 保留肝体积 | 保留区内病灶并集 |
| --- | --- | ---: | ---: |
| A · 右半肝 | S5–S8 | 778.25 mL | 1.13 mL |
| B · 右后区 | S6、S7 | 1,583.51 mL | 3.25 mL |

[进入双方案推演 →](https://caizongyuan.github.io/liver-atlas/#/zh/dual/case01) 试着在一侧切换 S5，看看哪些标签的交叠体积发生了变化。把任一方案带入[术前复核](https://caizongyuan.github.io/liver-atlas/#/zh/review/case01)，与回顾性重建的保留区对照，打印一页讨论单。练习进度保存在当前标签页，刷新后清空。

> 课程用于学习影像解剖与模型评估。几何交叠无法单独判定血管侵犯、术后肝功能或手术可行性。

## 课程目录

| 章节 | 动手练习 |
| --- | --- |
| **01**　[用 3D Slicer 浏览 CT](https://caizongyuan.github.io/liver-atlas/#/zh/slicer) | 导入 DICOM、调节窗宽窗位，逐层追踪血管。 |
| **02**　[识别与复核病灶](https://caizongyuan.github.io/liver-atlas/#/zh/lesions) | 逐个检查参考标签与模型预测的覆盖比例。 |
| **03**　[重建三维肝脏](https://caizongyuan.github.io/liver-atlas/#/zh/reconstruct) | 旋转模型、调节不透明度，分别显示门静脉和肝静脉。 |
| **04**　[理解 nnU-Net](https://caizongyuan.github.io/liver-atlas/#/zh/network) | 观察逐层特征图，回看 1,000 轮训练曲线。 |
| **05**　[比较胸部 CT 预设](https://caizongyuan.github.io/liver-atlas/#/zh/e00) | 3D Slicer · CTChest |
| **06**　[读懂不透明度曲线](https://caizongyuan.github.io/liver-atlas/#/zh/e00/opacity) | 对照六个 HU 采样值，解释脊柱为何显现。 |
| **07**　[传统与电影级体渲染](https://caizongyuan.github.io/liver-atlas/#/zh/e00/light) | NiiVue · WebGPU / WebGL2 |
| **08**　[用裁切平面观察胸腔](https://caizongyuan.github.io/liver-atlas/#/zh/e00/clip) | 切换 Clip 0 与 Clip 2，观察前胸遮挡。 |
| **09**　[辨认 Couinaud 八段](https://caizongyuan.github.io/liver-atlas/#/zh/segments) | 单独显示各个肝段并核对体积。 |
| **10**　[划分门静脉供区](https://caizongyuan.github.io/liver-atlas/#/zh/e00/territory) | 检验两条路径划分的区域是否覆盖全肝。 |
| **11**　[测量病灶到静脉的距离与病灶体积](https://caizongyuan.github.io/liver-atlas/#/zh/e00/liver-distance) | Slicer-Liver · Distance Map / Volumetry |
| **12**　[模拟肝段切除](https://caizongyuan.github.io/liver-atlas/#/zh/plan) | 调整肝段选择，复算保留比例。 |
| **13**　[比较平面与曲面切除](https://caizongyuan.github.io/liver-atlas/#/zh/e00/liver) | 切换平面与曲面，核对模拟保留量。 |
| **14**　[读懂切除面展开图](https://caizongyuan.github.io/liver-atlas/#/zh/e00/map) | 用镜像核对 Resectogram 上的血管方向。 |
| **15**　[复核重建误差](https://caizongyuan.github.io/liver-atlas/#/zh/compare) | 对照参考掩膜，查看漏分区域和表面距离。 |
| **16**　[验证血管覆盖率](https://caizongyuan.github.io/liver-atlas/#/zh/veins) | 按血管粗细比较十例结果，下载 CSV 指标表。 |
| **17**　[从体素到体积](https://caizongyuan.github.io/liver-atlas/#/zh/grid) | KJI → mm → mL |
| **18**　[E01 · 病灶模型对照](https://caizongyuan.github.io/liver-atlas/#/zh/arena) | 008 vs 591 · IoU · Dice · HD95 |
| **19**　[从掩膜到血管图](https://caizongyuan.github.io/liver-atlas/#/zh/graph) | Lee · VMTK |
| **20**　[查询邻近分支](https://caizongyuan.github.io/liver-atlas/#/zh/branches) | PV · HV · KJI |
| **21**　[分支区域](https://caizongyuan.github.io/liver-atlas/#/zh/regions) | PV / HV · Slicer-Liver |
| **22**　[切除体积对照](https://caizongyuan.github.io/liver-atlas/#/zh/surfaces) | S5–8 · 30 mm · Bézier |
| **23**　[联动切除面展开图](https://caizongyuan.github.io/liver-atlas/#/zh/resectogram) | KJI ↔ 3D |
| **24**　[病例研究复核](https://caizongyuan.github.io/liver-atlas/#/zh/synthesis) | PDF · JSON |
| **25**　[分辨两套静脉](https://caizongyuan.github.io/liver-atlas/#/zh/split) | ExtraTrees · PV / HV |
| **26**　[用两次点击修正掩膜](https://caizongyuan.github.io/liver-atlas/#/zh/clicks) | nnInteractive v2.0 |
| **27**　[197 例配对评价](https://caizongyuan.github.io/liver-atlas/#/zh/cohort) | FROC · 95% CI |
| **28**　[肿瘤缩小了，肝功能就好转了吗？](https://caizongyuan.github.io/liver-atlas/#/zh/physiology) | CRLM、HCC 合成时间线与 ALBI 计算 |
| **29**　[数据图谱](https://caizongyuan.github.io/liver-atlas/#/zh/data-atlas) | 患者配对、缺失值与预测截止点 |
| **30**　[复查时，还是同一个病灶吗？](https://caizongyuan.github.io/liver-atlas/#/zh/tracking) | 双时点切片与三维联动、候选配对、HCC 配准实验 |
| **31**　[一条生存曲线能告诉我们什么？](https://caizongyuan.github.io/liver-atlas/#/zh/survival) | 删失、Kaplan–Meier、Cox 折外预测和校准 |

十个病例均支持病灶和血管复核。病例 01–03 另有独立标注掩膜、八段预测及五项术前讨论练习。页面顶栏可切换语言并保留当前章节。

## 本地运行

[![站点构建与部署](https://github.com/CaiZongyuan/liver-atlas/actions/workflows/pages.yml/badge.svg)](https://github.com/CaiZongyuan/liver-atlas/actions/workflows/pages.yml)

使用 **Node.js 24** 和 npm。仓库已包含课程所需的教学素材。

```sh
git clone https://github.com/CaiZongyuan/liver-atlas.git
cd liver-atlas
npm ci
npm run dev
```

打开 Vite 输出的本地地址。`npm run check` 校验数据，`npm run build` 生成静态站点 `dist/`，`npm run preview` 用于预览构建结果。GitHub Actions 在拉取请求中运行检查，并将 `main` 分支部署到 GitHub Pages。

<details>
<summary><strong>扩展课程或复现实验</strong></summary>

| 内容 | 源码入口 |
| --- | --- |
| 课程与翻译 | [双语文案](src/course.js) · [页面导航](src/main.js) |
| 切片与网格 | [交互实验](src/lab.js) · [Three.js 查看器](src/viewer.js) |
| 术前讨论 | [盲读挑战](src/challenge.js) · [血管地图](src/risk.js) · [双方案对照](src/dual.js) · [术前复核](src/review.js) |
| 空间分析 | [素材生成脚本](scripts/spatial.py) · [校验脚本](scripts/check.mjs) · [数据格式与指标](DATA.md) |
| 本地研究 | [CT 原图推理、十例回归与三例空间实验](research/README.md) |

要从仓库内的掩膜重新生成空间数据，请安装 NumPy、SciPy 和 scikit-image，再运行 `python scripts/spatial.py` 和 `npm run check`。新增病例时，请记录公开来源、许可及测量口径，原始临床记录保留在仓库之外。

</details>

## 数据与许可

课程使用的 CT 预览、三维网格和参考标签来自 Simpson 等人发布于 The Cancer Imaging Archive 的 [Colorectal Liver Metastases](https://doi.org/10.7937/QXK2-QG03) 数据集。十例教学数据来自同一公开来源。预处理方法、模型出处和评估局限详见[数据与方法](DATA.md)。

[MIT · 代码和原创课程文字](LICENSE)　 · 　[CC BY 4.0 · 影像衍生素材](https://creativecommons.org/licenses/by/4.0/)　 · 　[第三方许可](public/third-party.txt)
