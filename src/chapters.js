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
  [
    "graph",
    t("E02 · Build a vascular graph", "E02 · 从血管掩膜走到分支图"),
    t(
      "Trace a line through a vessel and test two centerline methods.",
      "沿着血管走一遍，找出两种中心线算法在哪一步分开。",
    ),
  ],
  [
    "branches",
    t("E03 · Find nearby branches", "E03 · 哪条分支离病灶最近？"),
    t(
      "Locate the closest pair of points and distinguish wall distance from centerline distance.",
      "找到一对最近点，分清到血管掩膜和到中心线的距离。",
    ),
  ],
  [
    "regions",
    t("E04 · Which branch is closest?", "E04 · 一个体素属于哪条分支？"),
    t(
      "Move a seed by 2 mm and measure how much tissue changes assignment.",
      "把一条种子平移 2 mm，逐层查看哪些体素改变归属。",
    ),
  ],
];

const guides = {
  regions: [
    [
      "Three labels at one point",
      "一个位置，三个答案",
      "Select a colored area on the CT. The associated edge lights up in 3D. Switch between portal and hepatic veins, then S1–S8. A voxel can have a Couinaud label, a nearest portal edge and a nearest hepatic edge. These answer different questions about anatomy and geometric proximity.",
      "先在轴位图的蓝色区域点一下。观察哪条边和哪一团肝组织在三维里亮起来。切换门静脉、肝静脉，再切到 S1–S8。同一个位置有一个标准肝段编号，还可以各自找到最近的门静脉边和肝静脉边。三个答案分别描述标准解剖分区和两种几何邻近关系。",
    ],
    [
      "Draw the first boundary",
      "先在纸上画一条分界线",
      "Place A at 0 mm and B at 10 mm on a ruler. A point at 4 is closer to A. At 5 the distances tie. Move A to 2. The boundary moves to 6. For a curved vessel, measure to every sampled point on each branch and keep the smallest distance for each branch.",
      "在尺上 0 mm 和 10 mm 处各放一个点，叫 A 和 B。4 mm 更靠近 A，5 mm 恰好等距。现在把 A 挪到 2 mm，分界移到了 6 mm。换成弯曲的血管，先量到一条分支上每个采样点的距离，取最小值，再把各条分支的最小值放在一起比较。",
    ],
    [
      "Check conservation",
      "把每一格都算一次",
      "In all-edge mode we reserve a separate bucket for shared junctions, isolated points and equidistant samples. Sum the S1–S8 row in mL to recover the selected volume. Sum every edge and the unknown bucket to recover the liver. The 3D cloud samples the region for display. Volumes use all labeled voxels.",
      "全部图边模式下，共用分叉点、孤点和等距采样点都留作未知。横向相加 S1–S8 八列的毫升数，应得到选中区域的体积。再把每条图边的区域和未知区相加，应得到全肝。三维点云为显示抽样，量测使用全部标注体素。",
    ],
    [
      "Hold the seeds fixed",
      "固定种子，换一种算法",
      "The two-seed experiment uses the two longest portal edges. Compare the assignments with Slicer-Liver. Case 02 has 11 ties. Our rule reserves them, while Slicer assigns a side. On the remaining voxels the two algorithms agree. This checks geometry. No perfusion was measured.",
      "双种子实验固定为最长的两条门静脉图边。对照 Slicer-Liver，注意病例 02 有 11 格正好等距。我们把它们留空，Slicer 给出了归属。去掉这些点，两边的结果逐格一致。这项对照核验了几何算法。真实灌注还需要独立测量。",
    ],
    [
      "Perturb one input",
      "动一处，看两种体积",
      "On Case 01 shift every point of A by 2 mm along local X. In the reassigned view, 52,706 voxels have switched sides. Compare that volume to the net gain in A. A can gain tissue on one boundary while losing it on another, so the net change hides some of the instability.",
      "在病例 01，沿局部 X 轴把 A 的每个点平移 2 mm。切换到「归属改变」，共有 52,706 格换了边。用这个数乘体素体积，再与 A 的净增量比较。某一侧划进来的体积可能被另一侧划出去的抵消，只看净变化就会低估边界移动。",
    ],
  ],
  graph: [
    [
      "Thin a tube",
      "把一根管子变成线",
      "Imagine a filled 5 × 5 square repeated across seven slices. Peel off its outer ring on each slice. Repeat. What remains is a column of seven points. The Lee algorithm tests local connectivity as it thins a volume. The blue vessel cross-section in the CT gives the starting mask. The highlighted dots show samples on one surviving edge.",
      "想象七张连续的切片，每一张都涂满同一个 5 × 5 方块。先擦去方块的外圈，剩下 3 × 3，再擦一圈，只余一个点。七张合起来就是一条线。碰到分叉，直接擦可能把细枝擦断。Lee 细化算法删除体素时会检查局部连通性。蓝色截面是起点，亮色的点是最后留下的一条边。",
    ],
    [
      "Count neighbors",
      "用邻居数命名节点",
      "A point has up to 26 neighbors. One suggests an endpoint, two a through path, three or more a junction. Compress chains of degree two into one edge. A ring with no junction needs an anchor. If a Y splits into three arms, how many edges survive? Three, even if you double the number of samples per arm.",
      "从一个点出发，数周围最多 26 个邻居。只有一个通常是端点，两个可以继续往前，三个以上可能遇到了分叉。把中途只有两个邻居的点串成一条边。纯环没有分叉，需要保留一个锚点。试着画一个 Y，每条臂的采样数翻倍，压缩之后依然只有三条边。",
    ],
    [
      "Walk in millimeters",
      "算一步有多长",
      "Move the sample slider. The 3D dot and axial slice follow the same KJI point. A diagonal move of one slice and one column at 5 and 0.8 mm costs √(25 + 0.64) ≈ 5.06 mm. Add all the steps. The local radius comes from the closest background voxel center. The direction of the slider is just the order of storage.",
      "拖动沿图边滑块，观察三维黄点和轴位图是否跟着同一个 KJI 移动。假如层距是 5 mm、列距是 0.8 mm，一步同时跨一层一列，就走了 √(25 + 0.64) ≈ 5.06 mm。沿路累加得到长度。当前半径取到最近背景体素中心的距离。滑块方向只反映存储顺序。",
    ],
    [
      "Test a necessary condition",
      "用直线距离抓住一次失败",
      "For the longest Lee edge in each reference system, project its endpoints to the vessel surface. VMTK favors paths through wide interiors using a 1/R cost. Switch to Case 02, hepatic veins. The Lee endpoints are 66.27 mm apart, but the returned line measures only 1.47 mm. It cannot span the original endpoints. Check the magenta result before using its radius.",
      "每棵参考图选最长的 Lee 边，将两端投到血管表面。VMTK 用 1/R 作为代价，偏好管腔较宽的路径。换到病例 02 的肝静脉，原端点直线距离 66.27 mm，紫色路径却只有 1.47 mm。它显然没走完这段路。再看半径表，想想为什么此时比较两条线的平均粗细会误导你。",
    ],
    [
      "Keep a record of breaks",
      "把断裂记录下来",
      "Switch between PV and HV. Each disconnected component gets its own identity. A tiny bridge can merge components and introduce a cycle. A diagonal contact can also create a triangle. Check adjacent slices before joining paths. These graphs come from reviewed reference masks. Anatomical roots and flow are unknown.",
      "切换门静脉和肝静脉，观察连通分量数。一个细小的桥可能合并两团血管，也可能绕出一个环。斜角接触甚至会生成三角环。逐层核对再判断是否应该连接。这里使用公开参考掩膜，解剖根节点和真实血流方向未知。",
    ],
  ],
  branches: [
    [
      "Ask a precise question",
      "先把问题问准",
      "Take a tube of radius 4 mm and a point 6 mm from its axis. For a straight circular tube, its wall is about 2 mm away. The nearest centerline and the nearest wall can belong to different branches. This exercise measures distances to sampled axes. The vessel map in case practice measures distances to labeled voxels.",
      "一根半径 4 mm 的直管，某点到管轴 6 mm。假设截面为圆，点到管壁大约只有 2 mm。再在旁边放一根更细的管子，最近的轴和最近的壁就可能属于两条不同的分支。本课量到中心线采样点，病例演练的血管地图则量到血管标注体素。",
    ],
    [
      "Find the closest pair",
      "把两组点配起来",
      "List every voxel center of one label, then the samples on one edge. Compute the distance between each pair in millimeters and take the minimum. A k-d tree speeds up this search. Repeat for every edge, sort by distance and keep the first three.",
      "列出某个病灶标签的全部体素中心，再列出一条图边的采样点。逐对计算毫米距离，取最小值。点很多时，用 k-d 树查找最近邻节省时间。对每条边重复这个过程，排序，留下前三名。",
    ],
    [
      "Check both slices",
      "回到两个端点",
      "Choose a label, then click a distance. The yellow ring marks the centerline sample. Jump to the label point and compare slice numbers. If they differ, a ruler on one axial image misses part of the separation. Rotate the liver to see the joining segment.",
      "选择标签，再点一条距离记录。黄圈定位到中心线采样点，点「查看标签近点」会跳到另一端的层面。两端层号不同，单张轴位图上的尺子就会少算一个方向。转动肝脏，在三维里找到连接两点的线段。",
    ],
    [
      "Try a counterexample",
      "想一想反例",
      "Several edges can share the same junction and therefore the same minimum. Equal values can describe one shared point. A zero only records coincidence on this grid. To investigate uncertainty, move one sample along the branch and compare the local radius and slice spacing.",
      "几条边可以共用同一个分叉点，于是最近距离完全相同。三条同距记录可能只对应同一个位置。零距离只说明采样位置重合。沿着分支挪一个点，对比半径和层距，再思考把距离写到小数点后两位是否代表同等测量精度。",
    ],
  ],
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
