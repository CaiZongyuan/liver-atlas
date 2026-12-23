import { t, repo } from "./common.js";

export const researchChapters = () => [
  [
    "grid",
    t("From a voxel to a volume", "从一个体素算到整肝体积"),
    t(
      "Click a slice. Recover distances, areas and volumes using only indices and spacing.",
      "点选一张切片，只用数组下标和间距，算出距离、面积与体积。",
    ),
  ],
  [
    "arena",
    t(
      "E01 · Do more detections mean better masks?",
      "E01 · 找到更多病灶，分割就更好吗？",
    ),
    t(
      "Run a controlled comparison of two models on the same ten scans.",
      "把两套模型放在相同的十例 CT 上，分别检验检出和边界。",
    ),
  ],
];

const guides = {
  grid: [
    [
      "Start with a single number",
      "先看一个数",
      "A CT is a stack of arrays. Pick a point. Its address [k, j, i] counts slices, rows and columns from zero. The slider counts from one. Move up one slice. Only k should change. A mask stores a yes or no at each address. You can measure a liver by adding up the yeses.",
      "把 CT 想成一摞方格纸。点一个位置，读出地址 [k, j, i]，依次是层、行、列，从 0 开始。界面层号从 1 开始。向后翻一层，预测哪个数字会变，再动手验证。现在给每个格子加一位，肝内写 1，肝外写 0。把所有的 1 相加，就知道肝脏占多少格。",
    ],
    [
      "Give the grid a ruler",
      "给方格配一把尺",
      "Suppose a cell spans 0.8 × 0.8 mm and planes are 1.5 mm apart. Its footprint is 0.64 mm². Its volume is 0.96 mm³. A thousand such cells occupy 0.96 mL. Multiply the highlighted pixel count by the in-plane area, then by plane spacing. Sum these slabs to obtain the whole volume.",
      "假设格子长宽都是 0.8 mm，相邻层中心相距 1.5 mm。一个格子的底面积是 0.64 mm²，乘上层距得到 0.96 mm³。一千格刚好 0.96 mL。选中肝脏，先用本层格数算面积，乘层距得到这一层贡献的体积，最后对所有层求和。",
    ],
    [
      "Try to break the calculation",
      "故意算错一次",
      "Compare Cases 01 and 03. Move by two slices. At 1.5 mm spacing you moved 3 mm. At 5 mm you moved 10 mm. In the extra scan, using the 2.5 mm slice thickness instead of the measured 1.5 mm center spacing would inflate volume by 67%. Adjacent reconstructions can overlap.",
      "切换病例 01 和 03，各翻两层。前者走了 3 mm，后者走了 10 mm。再看调试病例，层厚 2.5 mm，中心间距只有 1.5 mm。代入层厚会把体积多算约 67%。原因就在于相邻的重建层可以重叠。",
    ],
    [
      "Reconstruct the original coordinates",
      "还原扫描仪坐标",
      "In DICOM, cross the two orientation vectors to obtain a normal. Order positions by their dot product with that normal. Reject inconsistent steps. Match each SEG frame by source instance and physical position. The full affine adds the origin and rotates the scaled indices. This cropped preview reports local distances.",
      "回到原始 DICOM，把两个方向向量叉乘得到层面法向，切片位置与法向点乘，再按投影排序。检查相邻差值是否均匀。SEG 的每一帧同时核对来源实例和位置。完整的仿射变换还要旋转缩放后的坐标并加上原点。这里的裁剪预览只显示局部距离。",
    ],
    [
      "Count a union once",
      "重叠标签怎么算",
      "Imagine two masks containing 8 and 6 cells with 3 shared cells. Their union has 11. In 197 original SEG objects we found 524 tumour labels. In 25 cases some labels shared voxels. Switch to the tumour union and find a slice where its area vanishes. Can you conclude the whole volume is empty?",
      "两个标签分别占 8 格和 6 格，共用 3 格。并集只有 11 格。我们检查的 197 例原始 SEG 共含 524 个肿瘤标签，其中 25 例存在标签间重叠。切到病灶并集，找到面积为零的一层。保持这一层，看看整组体积，想想单张截图会漏掉什么。",
    ],
  ],
  arena: [
    [
      "Build a tiny detector by hand",
      "用纸笔做一个检测器",
      "Draw a target of 8 squares. Predict 6 squares, 4 inside it. The union contains 8 + 6 − 4 = 10. Intersection over union (IoU) is 4/10. Dice counts shared squares twice, 2 × 4 / (8 + 6) = 0.571. At IoU 0.25 this is a hit. At 0.50 the same mask yields one miss and one extra prediction.",
      "在纸上圈出 8 格目标。再用另一种颜色预测 6 格，其中 4 格重合。并集有 8 + 6 − 4 = 10 格，交并比 IoU 为 4/10。Dice 给重叠部分计两次，得到 2 × 4 ÷ (8 + 6) ≈ 0.571。门槛设为 0.25 时命中。升到 0.50，同一张图就有一次漏检和一次多报。",
    ],
    [
      "Make the objects explicit",
      "从掩膜中找出一个个对象",
      "Connect cells sharing a face, edge or corner in 3D. There are 26 possible neighbors. Match each predicted component to at most one reference component. First maximize the number of eligible pairs, then their summed IoU. This prevents one large blob from earning two hits. Touching targets and fragments still need review.",
      "在三维中把共面、共边、共顶点的格子连起来，一个格子最多有 26 个邻居。每个预测连通域最多配一个参考连通域。先让达标的配对数最多，再让它们的 IoU 之和最大。这样一大团预测就无法同时拿两分。粘连的目标和碎片仍需人工复核。",
    ],
    [
      "Predict the result before changing IoU",
      "先猜，再动手",
      "Choose Case 08 and task 591. Find the largest disagreement. At 0.10 the reference component is matched. Raise the threshold to 0.25. Which number changed? Dice stays at 0.169 because the voxels stayed fixed. Step through the extra candidates and check adjacent CT slices.",
      "选病例 08 和任务 591，跳到差异最大层。IoU 设为 0.10 时唯一的参考连通域已命中。现在调到 0.25，猜一猜哪一项会变。Dice 仍是 0.169，因为预测格子没有动。逐个点开多报候选，前后翻两层，检查它们在灰度图上的连续性。",
    ],
    [
      "Change one assumption at a time",
      "一次只改变一个条件",
      "On Case 01, compare 008 and 591 on the same plane. Green is shared, orange is missed, blue is extra. Try removing a candidate. The edit is a separate assisted exercise. The automatic table stays frozen. Reviewing the answer before editing makes this a reference-guided exercise.",
      "换到病例 01，在同一层切换 008 和 591。绿色表示共同覆盖，橙色表示漏掉，蓝色表示多出。试着移除一个候选，观察修正后的 Dice。下方自动评价表固定使用原始结果。看到参考后所做的修改属于参考辅助练习，必须单独记录。",
    ],
    [
      "Read the ten paired results",
      "把十例放在一起看",
      "At 0.10, 591 matches 32 of 37 components and adds 21 unmatched predictions. 008 matches 28 and adds one. At 0.25 both match 28. Mean Dice changes from 0.7857 to 0.6595. Resampling the same ten patient pairs 5,000 times gives a 95% interval of −0.2655 to −0.0122 for 591 minus 008. Training overlap is unknown.",
      "在 0.10 门槛下，591 匹配了 37 个参考连通域中的 32 个，另有 21 个多报。008 匹配了 28 个，另有 1 个多报。提高到 0.25 后都命中 28 个。平均 Dice 从 0.7857 降到 0.6595。每次有放回抽取十对患者结果，重复 5,000 次，591 减 008 的差值区间为 −0.2655 至 −0.0122（95%）。这是开发集，训练数据重叠情况未知。",
    ],
  ],
};
export function researchGuide(id) {
  return (
    guides[id]
      .map(([a, b, c, d]) => "<h3>" + t(a, b) + "</h3><p>" + t(c, d) + "</p>")
      .join("") +
    '<p><a href="' +
    repo +
    '/blob/main/research/README.md">' +
    t("Reproduce the experiment and inspect the data", "复跑实验与核对数据") +
    " ↗</a></p>"
  );
}
