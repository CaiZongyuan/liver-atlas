import {
  t,
  $,
  cases,
  caseName,
  pct,
  table,
  mean,
  link,
  repo,
  presetNames,
} from "./common.js";
import { stats } from "./lab.js";
const all = Object.values(cases),
  vs = all.map((c) => c.veins);
const fixed = (x) => x.toFixed(3);
const avg = (fn) => mean(vs.map(fn));
export function vesselResults(c) {
  const v = c.veins;
  const score = (arr, j) =>
    mean(
      vs
        .filter((x) => x[arr].size[j][1])
        .map((x) => x[arr].size[j][0] / x[arr].size[j][1]),
    );
  return `<h2>${t("Where the branches disappear", "血管在哪里消失")}</h2>${stats(
    [
      [pct(avg((x) => x.p.coverage)), t("Portal coverage", "门静脉覆盖")],
      [pct(avg((x) => x.h.coverage)), t("Hepatic coverage", "肝静脉覆盖")],
      [fixed(avg((x) => x.base.dice)), t("Combined Dice", "合并 Dice")],
    ],
  )}<p>${t("Each case contributes equally. Bars show centerline coverage by local radius, estimated from distance to background. Slice spacing varies from 1.5 to 7.5 mm. The largest bin includes nine cases per tree.", "各例等权。按到背景的距离估计局部半径，柱长为中心线覆盖率。层距为 1.5 至 7.5 mm。最大分组每种静脉各有 9 例。")}</p>${["< 2 mm", "2–4 mm", "≥ 4 mm"].map((lab, j) => `<div class="bargroup"><b>${lab}</b>` + ["p", "h"].map((k) => `<div class="bar"><span>${k === "p" ? t("Portal", "门静脉") : t("Hepatic", "肝静脉")}</span><i style="width:${pct(score(k, j))};background:${k === "p" ? "#a6503b" : "#5684a1"}"></i><b>${pct(score(k, j))}</b></div>`).join("") + "</div>").join("")}
 <h3>${t("Within 10 mm of a lesion", "距病灶 10 mm 内")}</h3><p>${t("Among the seven eligible cases per tree, portal coverage was 54.4% near lesions and 67.8% farther away. Hepatic coverage was 63.1% and 67.2%. Distances use reference voxel centers. This small paired comparison cannot establish a cause.", "每种血管各 7 例在近处和远处均有标注。近、远门静脉覆盖率为 54.4% 和 67.8%，肝静脉为 63.1% 和 67.2%。按参考体素中心测距，小样本配对结果无法确定原因。")}</p>
 <h3>${t("Does region growing help?", "区域生长有效吗？")}</h3><p>${t("Grow from the raw prediction within 3 mm, inside the reference liver, using 26-neighbor connectivity. Each threshold starts from the same mask. At 150 HU only two cases improved Dice.", "在参考肝轮廓内，用 26 邻域从原始预测向 3 mm 内扩张。每档使用相同初始掩膜。150 HU 下仅两例 Dice 提高。")}</p>${table(
   [t("Threshold", "阈值"), "Dice", "clDice", t("Extra mL", "额外 mL")],
   [0, 175, 150, 125].map((n, i) => {
     const values = (k) => avg((x) => (i ? x.growth[i - 1] : x.base)[k]);
     return [
       n ? n + " HU" : t("Baseline", "基线"),
       fixed(values("dice")),
       fixed(values("cl")),
       values("over").toFixed(2),
     ];
   }),
 )}
 <h3>${t("Separating veins with reference seeds", "借助参考种子分离静脉")}</h3><p>${t("For this case, shortest paths along predicted voxels assign each point to the nearest reference seed. Unreachable or tied points remain unassigned. Seeds are at least 15 mm apart within each class. This measures assisted labeling.", "本例按预测血管上的最短路径将体素分给最近的参考种子。不可达或等距点保留为未归属。同类种子相距至少 15 mm。这项实验依赖人工参考。")}</p>${table(
   [
     t("Seeds / tree", "每类种子"),
     t("Portal Dice", "门静脉 Dice"),
     t("Hepatic Dice", "肝静脉 Dice"),
     t("Unassigned", "未归属"),
   ],
   [1, 3].map((n) => [
     "≤ " + n,
     ...v["split" + n].rows.map((r) => fixed(r.dice)),
     pct(v["split" + n].undecided),
   ]),
 )}`;
}
export function benchmark() {
  return `<h2>${t("Ten scans, one protocol", "相同流程下的十例结果")}</h2><p>${t("Choose a case to open the venous overlay. Labels are evaluated at native resolution. The table reports raw predictions from TotalSegmentator 2.14.0, fold 0.", "选择病例打开静脉对照。指标按原分辨率计算，使用 TotalSegmentator 2.14.0 的 fold 0 原始预测。")}</p>${table(
    [
      t("Case", "病例"),
      t("Lesion Dice", "病灶 Dice"),
      t("Vein Dice", "血管 Dice"),
      t("Portal", "门静脉覆盖"),
      t("Hepatic", "肝静脉覆盖"),
      "HD95 mm",
    ],
    Object.entries(cases).map(([id, c]) => [
      `<a href="${link("veins/" + id)}">${caseName(id)} ↗</a>`,
      fixed(c.tumor.dice),
      fixed(c.veins.base.dice),
      pct(c.veins.p.coverage),
      pct(c.veins.h.coverage),
      c.veins.surface[1].toFixed(2),
    ]),
  )}<p class="caption">${t("HD95 refers to combined veins. These public cases share one source. Training overlap is unknown.", "HD95 针对合并静脉。病例来自同一公开数据源，未核实预训练重叠。")}</p><button id="csv">${t("Download measurements", "下载指标")} ↓ CSV</button>`;
}
export function download() {
  const data = [
    [
      "case",
      "lesion_dice",
      "vein_dice",
      "portal_coverage",
      "hepatic_coverage",
      "vein_hd95_mm",
      "vein_cldice",
      "missed_ml",
      "extra_ml",
    ],
    ...all.map((c, i) => [
      i + 1,
      c.tumor.dice,
      c.veins.base.dice,
      c.veins.p.coverage,
      c.veins.h.coverage,
      c.veins.surface[1],
      c.veins.base.cl,
      c.veins.base.miss,
      c.veins.base.over,
    ]),
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data.map((v) => v.join(",")).join("\r\n")], { type: "text/csv" }),
  );
  a.download = "vein-metrics.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function planning(c) {
  return `<h3>${t("How close is a whole-segment model?", "按整段模拟与回顾性重建相差多少？")}</h3><p>${t("For an independent comparison, remove each selection from the raw eight-label prediction and compare with the retrospectively reconstructed remnant. The animation uses the reference-adjusted partition, which has a different outer contour.", "这里从未经修正的八段预测中移除各组肝段，与回顾性重建的保留区比较。动画使用按参考肝脏调整的分区，因此外轮廓有所不同。")}</p>${table(
    [t("Removed", "移除"), t("Retained mL", "保留 mL"), "Dice", "HD95 mm"],
    c.plans.map((a, i) => [
      presetNames()[i],
      (a.pred * c.unit).toFixed(1),
      fixed(a.dice),
      a.hd.toFixed(2),
    ]),
  )}`;
}
export function references() {
  return `<div class="paper"><p class="eyebrow">${t("Field guide", "学习指南")}</p><h1>${t("Methods & sources", "方法与资料")}</h1><h2>${t("Practice in 3D Slicer", "在 3D Slicer 中练习")}</h2><p>${t("Start with the sample data module. For the same kind of CT and reference segmentations used here, download a case from TCIA, then load the CT and SEG together. The online labs use precomputed results. All display and volume arithmetic run in your browser.", "从 Sample Data 开始。要使用与本课程同源的数据，可从 TCIA 获取 CT 与 SEG 并一起加载。在线实验使用预计算结果，显示和体积运算在浏览器内完成。")}</p><p><a href="https://download.slicer.org/">3D Slicer ↗</a> · <a href="https://github.com/lassoan/SlicerTotalSegmentator">SlicerTotalSegmentator ↗</a> · <a href="https://slicer.readthedocs.io/en/latest/user_guide/modules/segmentstatistics.html">Segment Statistics ↗</a></p>
 <h2>${t("Data and attribution", "数据与署名")}</h2><p>Simpson AL et al. (2023). <a href="https://doi.org/10.7937/QXK2-QG03">Preoperative CT and Survival Data for Patients Undergoing Resection of Colorectal Liver Metastases</a>. The Cancer Imaging Archive. <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p><p>${t("Ten public scans were cropped and windowed for display. The underlying meshes, segmentation overlays, feature maps and measurements are derived for teaching. Local case numbers are assigned for this atlas. The first three cases include eight-segment predictions.", "十例公开 CT 经过裁切与调窗。网页展示由此生成的教学网格、分割叠加、特征图和指标。病例使用课程内编号。前三例含八段预测。")}</p>
 <h2>${t("How to interpret the numbers", "如何理解指标")}</h2><p>${t("Model 008 uses 303 registered training entries and 570 uses 193. The study used a single public source and a small convenience sample. Results depend on contrast, acquisition and the definition of reference labels. Internal Couinaud boundaries lack a separate ground truth here.", "008 与 570 的训练登记条目分别为 303 和 193。本课程采用单一来源的小型便利样本。增强情况、采集方式与标签定义都影响结果。本数据没有独立的 Couinaud 内部段界金标准。")}</p><p>${t("Published tumor-only cross-validation Dice, read from label 2 in the five-fold summaries below. Conditions differ from the atlas.", "以下为五折交叉验证汇总中标签 2 的肿瘤 Dice。公开验证条件与本课程不同。")}</p>
 ${table(
   [t("Dataset", "数据集"), "nnU-Net", "ResEnc M", "ResEnc L"],
   [
     [
       '<a href="https://huggingface.co/MIC-DKFZ/nnUNet_msd-liver">MSD Task03</a>',
       "0.6315",
       "0.6715",
       "0.6708",
     ],
     [
       '<a href="https://huggingface.co/MIC-DKFZ/nnUNet_msd-hepaticvessel">MSD Task08</a>',
       "0.7165",
       "0.7274",
       "0.7144",
     ],
   ],
 )}
 <h2>${t("Further reading", "延伸阅读")}</h2><ul><li><a href="https://arxiv.org/abs/1505.04597">Ronneberger et al. · U-Net</a></li><li><a href="https://doi.org/10.1038/s41592-020-01008-z">Isensee et al. · nnU-Net</a></li><li><a href="https://doi.org/10.1148/ryai.230024">Wasserthal et al. · TotalSegmentator</a></li><li><a href="https://arxiv.org/abs/2003.07311">Shit et al. · clDice</a></li></ul><a href="${repo}/blob/main/DATA.md">${t("Asset provenance and licenses", "素材来源与许可")} ↗</a></div>`;
}
