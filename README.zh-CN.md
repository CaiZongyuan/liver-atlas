# Liver Atlas · 肝脏三维重建实操课

[进入简体中文课程](https://caizongyuan.github.io/liver-atlas/#/zh/home) · [English](README.md) · [数据与方法](DATA.md)

从腹部 CT 开始，学习怎样用 **3D Slicer** 和 **TotalSegmentator** 进行病灶识别、肝脏三维重建与误差复核。课程提供十例公开影像的预计算结果，可在任意章节切换英文与简体中文。

[![三维肝脏、门静脉、肝静脉及病灶](public/data/cover.webp)](https://caizongyuan.github.io/liver-atlas/#/zh/reconstruct)

## 术前复核练习

[病例挑战](https://caizongyuan.github.io/liver-atlas/#/zh/challenge) · [血管风险地图](https://caizongyuan.github.io/liver-atlas/#/zh/risk) · [双方案推演](https://caizongyuan.github.io/liver-atlas/#/zh/dual) · [准备完整性](https://caizongyuan.github.io/liver-atlas/#/zh/review)

先在 CT 上标记疑点，再锁定标记并逐标签核查。沿血管骨架追踪目标附近的分支，同步比较两种肝段组合，并把其中一个方案带入六项术前讨论。

[进入三例多学科讨论演练](https://caizongyuan.github.io/liver-atlas/#/zh/review)。点选标签，联动 CT 切片与三维定位。核对重叠标注，比较公开术前保留区和当前模拟，打印一页讨论单。练习记录随页面刷新清空。

## 八个交互章节

| 章节 | 练习 |
| --- | --- |
| [3D Slicer](https://caizongyuan.github.io/liver-atlas/#/zh/slicer) | 导入 DICOM，逐层追踪血管走向。 |
| [病灶复核](https://caizongyuan.github.io/liver-atlas/#/zh/lesions) | 定位每个病灶，比较模型覆盖率。 |
| [三维重建](https://caizongyuan.github.io/liver-atlas/#/zh/reconstruct) | 旋转肝脏、调节不透明度、独立显示两套静脉。 |
| [nnU-Net](https://caizongyuan.github.io/liver-atlas/#/zh/network) | 逐层观察网络响应，阅读训练曲线。 |
| [Couinaud 八段](https://caizongyuan.github.io/liver-atlas/#/zh/segments) | 用参考轮廓调整分区，计算八段体积。 |
| [体积模拟](https://caizongyuan.github.io/liver-atlas/#/zh/plan) | 播放几何分离动画，对比保留区与病灶体积。 |
| [误差图谱](https://caizongyuan.github.io/liver-atlas/#/zh/compare) | 对比三维表面、漏分区域和边界距离。 |
| [血管评估](https://caizongyuan.github.io/liver-atlas/#/zh/veins) | 检查十例血管预测并导出 CSV。 |

请使用支持 WebGL 的现代浏览器。课程用于影像技术教学和测量方法验证，临床决策需要独立的专业评估。

## 本地运行

使用 Node.js 24 和 npm。

```sh
npm ci
npm run dev
```

`npm run check` 检查教学素材并复算体积与血管重叠指标。`npm run build` 生成静态站点，`npm run preview` 在本地预览。合并到 main 后由 GitHub Actions 部署至 GitHub Pages。

## 课程扩展

`src/course.js` 管理章节与双语文案，`src/lab.js` 实现切片叠加和体积模拟，`src/viewer.js` 渲染三维网格。增加案例时，请写明公开来源、许可和测量口径，原始临床记录保留在仓库之外。

## 许可与致谢

项目代码与原创课程文字采用 [MIT 许可](LICENSE)。公开影像衍生素材源自 Simpson 等人发布于 The Cancer Imaging Archive 的 [Colorectal Liver Metastases](https://doi.org/10.7937/QXK2-QG03)，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。处理方法与模型来源详见 [DATA.md](DATA.md)。
