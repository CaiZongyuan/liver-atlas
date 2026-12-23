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
  [
    "surfaces",
    t("E05 · Compare cuts in millimeters", "E05 · 用毫米定义切除边界"),
    t(
      "Classify one voxel, then compare all four removal masks.",
      "先判断一个体素在哪一侧，再比较四种切除范围。",
    ),
  ],
  [
    "resectogram",
    t("E06 · Unfold the cut surface", "E06 · 把曲面展开，点回原图"),
    t(
      "Use one point to connect a map, the axial slice and the 3D model.",
      "点一个位置，把展开图、轴位切片和三维肝脏对齐。",
    ),
  ],
  [
    "synthesis",
    t("E07 · Audit a complete case", "E07 · 独立复核一例研究结果"),
    t(
      "Follow one case from segmentation errors to geometry, then print a one-page review.",
      "沿着一个病例从预测误差查到切除几何，打印一页研究复核单。",
    ),
  ],
  [
    "split",
    t("Can a model separate the two venous systems?", "机器能分清两套静脉吗？"),
    t(
      "Train a voxel classifier on 40 cases and inspect its errors on ten others.",
      "用 40 例训练体素分类器，再用另外十例找出错误。",
    ),
  ],
  [
    "clicks",
    t("Two clicks to revise a mask", "用两次点击修正掩膜"),
    t(
      "Record a positive or negative point and compare it with a simulated correction.",
      "在 CT 上记录正负提示，对照两次模拟修正的轨迹。",
    ),
  ],
  [
    "cohort",
    t("From ten cases to 197 paired scans", "从十例走到 197 例配对评价"),
    t(
      "Build a paired comparison, vary two thresholds and audit missing distances.",
      "从一个配对差值出发，读懂置信区间、误报预算和缺失距离。",
    ),
  ],
];

const guides = {
  cohort: [
    [
      "Build one row first",
      "先写出一行数据",
      "One row represents one patient. Run 008 and 591 on the same original CT and verify that both evaluations used the same SEG. If a row contains Dice 0.8 and 0.7, its difference is −0.1. Pairing keeps the number and location of targets the same on both sides of that subtraction.",
      "表格每一行放一名患者。在同一份原始 CT 上跑 008 和 591，核对两边用的是同一个 SEG。假如一行写着 0.8 和 0.7，按 591 减 008 得到 −0.1。这次相减里，病灶数量、位置、难度都相同。先切换到教学十例，核对 E01 的数字，再选其余病例。",
    ],
    [
      "Resample whole patients",
      "把整行放回袋子里",
      "Write the differences on slips of paper. Draw as many slips as there are patients, returning each one before drawing again. Average them. Repeat 5,000 times with seed 0. The middle 95% of the averages gives the displayed percentile interval. Sampling individual lesions would give patients with many targets more weight.",
      "把差值写在纸条上。每次抽一张，记下数字，放回去再抽。抽满该组人数后计算平均。固定随机种子 0，重复 5,000 轮，将均值排序，取第 2.5 和 97.5 百分位。按患者抽样可以保留同一病例中多个病灶之间的关联。",
    ],
    [
      "Look for missing distances",
      "为什么 HD95 的 n 会变小？",
      "An empty prediction on a positive case yields zero Dice and all targets are missed. With no predicted boundary the nearest-boundary distance is undefined. HD95 and surface Dice are averaged only on pairs where both tasks have boundaries. Compare n with the patient count before drawing a conclusion.",
      "阳性病例的预测全空时，Dice 为 0，所有参考目标都算漏检。预测边界根本不存在，最近边界距离就没有定义。HD95 和表面 Dice 只对两边都能量测的病例配对。先比较表里的 n 和患者总数，然后再看均值。",
    ],
    [
      "Two different controls",
      "两个阈值分别动了什么？",
      "Changing IoU changes the definition of a hit. Changing the volume cutoff discards small predicted components for an exploratory sweep, then recomputes one-to-one matching at IoU 0.10. Move the slider and watch the marked points. Horizontal distance measures extra predictions per patient. Vertical position measures recall across all reference components.",
      "上方 IoU 按钮改变命中定义。下方体积滑块只作用于 FROC 曲线，暂时去掉小于指定体积的预测连通域，固定 IoU 为 0.10，重新一对一匹配。横轴是每例多报数，纵轴是所有参考连通域中的命中比例。试着让两种模型都控制在每例多报 1 个以内，再比较召回率。",
    ],
    [
      "Read the size bins",
      "把体积换成等效直径",
      "For volume V in mL, a sphere of equal volume has diameter (6000 V / π) to the power 1/3 in mm. A lesion of 0.524 mL is close to 10 mm by this convention. A long thin shape of the same volume falls into the same bin. The groups describe connected components and can include fragments.",
      "若 V 用 mL 表示，先乘 1,000 换成 mm³，再由球体体积公式反推直径，得到 (6000 V / π) 的立方根。0.524 mL 大约对应 10 mm。细长形状和圆球只要等体积就分在同一组。本表按参考连通域分组，碎片和粘连都可能影响计数。",
    ],
    [
      "Leave one question open",
      "最后追问一句",
      "The curve uses volume as a proxy score. The masks have no calibrated lesion confidence. Both models use their own predicted crop. The 197 scans come from the same selected surgical cohort. Variation within it cannot answer how the models will perform at another institution.",
      "这条曲线用体积代替候选分数，掩膜没有给出经过校准的病灶置信度。两种模型分别使用各自默认的预测裁剪流程。197 例都来自同一来源、经过筛选的手术队列。即使区间很窄，也还需要其他机构的数据来检验泛化。",
    ],
  ],
  clicks: [
    [
      "Choose a budget",
      "只给自己两次机会",
      "Starting with the blue 008 prediction, find a suspicious boundary. Toggle 008 to inspect the grayscale CT. A positive point asks for inclusion. A negative point asks for exclusion. Place up to two points on the slices. Export the JSON before revealing the reference. It records sign, time and native voxel address.",
      "从蓝色的 008 预测出发，找一处可疑边界。点 008 暂时隐藏掩膜，用灰度图检查相邻层。正点表示希望纳入，负点表示希望排除。在 CT 上最多点两次。揭晓前可以导出 JSON，里面有正负号、经过的时间和还原到原始网格的体素地址。",
    ],
    [
      "Specify a reproducible opponent",
      "让另一位实验者能重复你的操作",
      "A simulator sees both the prediction and the reference. It takes the largest connected error region, then clicks the voxel farthest from the background of that error. A missed voxel gets a positive point. An extra voxel gets a negative point. After inference it recomputes the error and repeats once.",
      "模拟器能同时看到预测和参考答案。先取两者的异或，找最大的三维错误连通域。再用毫米距离变换，找离这团错误的背景最远的一格。漏掉的格子给正点，多出的格子给负点。跑完一次模型，重新计算错误，再点一次。",
    ],
    [
      "Audit the intermediate state",
      "别跳过中间一步",
      "In Case 01 guess whether a negative click improves Dice. Reveal the simulated steps. It falls from 0.472 to 0.124, then rises to 0.612. A local prompt can cause changes throughout the prediction patch. Inspect all three numbers. Saving just the last result hides an adverse first update.",
      "在病例 01，先猜一个负点是否会提高 Dice。揭晓后逐步看，分数从 0.472 降至 0.124，再升到 0.612。一个局部提示会影响整块预测区域。假如只存最后的结果，第一次修正造成的下降就消失了。",
    ],
    [
      "Keep two records",
      "区分两种提示来源",
      "The table shows a CPU replay using the reference labels. Your own clicks stay in the browser until exported. The linked protocol runs them on the same native CT with nnInteractive v2. Compare costs and scores in separate rows. Repeated visits after seeing the answers cannot establish blinded human performance.",
      "表格是参考标签驱动的 CPU 实测结果。你的点保留在浏览器内，导出后可按下方复跑说明，在同一原图上运行 nnInteractive v2。把两种来源的耗时和得分分别记录。看过答案以后再次点选，不能当作盲读研究。",
    ],
  ],
  split: [
    [
      "Start with the combined mask",
      "从合并的血管开始",
      "A foreground bit in 008 tells us where a vessel might be. We still need a class. Pick a slice and look at the grayscale CT. For each candidate voxel we will ask a classifier to choose portal, hepatic or uncertain. Any vessel missed in the first stage is out of reach for this second stage.",
      "008 在某个格子里写下 1，只回答这里可能有血管。现在还要判断它属于门静脉、肝静脉，还是证据不足。切到灰度，试着只看一个点做判断。第一步漏掉的血管根本进不了第二步。",
    ],
    [
      "Turn a point into a feature vector",
      "把点变成一串数字",
      "Record its HU and position relative to the median predicted vessel position. Find the nearest 12 and 96 predicted points in millimeters. For each neighborhood measure brightness, spread and direction. A long tube spreads farther along its axis. These features are available before opening the reference.",
      "先写下该点的 HU，再写下相对于预测血管中位位置的坐标。按毫米距离分别找最近的 12 个点和 96 个点。计算邻域平均亮度、分散程度和方向。一根长管子沿轴方向延伸得更多。这些输入在打开参考标注之前就能得到。",
    ],
    [
      "Train and abstain",
      "训练，也允许留空",
      "We sampled at most 1,500 labeled points from each system per training subject. Sixty-four randomized decision trees vote using these features. If neither class reaches 0.60 the point stays unknown. A vote fraction is an experimental score. Switch to disagreements and find a yellow point.",
      "每名训练患者每类最多抽取 1,500 个有标注的点，用 64 棵随机决策树学习特征与类别的关系。两类得分都低于 0.60 就留作未知。这个阈值只用于本实验。切到分歧视图，找一处黄色的点。",
    ],
    [
      "Change the denominator",
      "换分母，解释两个分数",
      "In Case 02 the hepatic centerline precision is about 0.96 and recall about 0.34. Precision asks how much predicted skeleton falls inside the reference mask. Recall reverses the question. A short but accurately placed path can have high precision and low recall. Step through adjacent slices to see what disappeared.",
      "病例 02 的肝静脉中心线精度约 0.96，而召回约 0.34。前者问预测骨架有多少落在参考掩膜里，后者反过来，问参考骨架有多少落在预测掩膜里。只画准一小段就可能出现这样的组合。逐层翻看，找找消失的分支。",
    ],
    [
      "Audit leakage",
      "查找参考泄漏",
      "Forty patients supplied training labels. The ten teaching cases were excluded from fitting. Inference receives CT and the combined prediction. The reference liver is applied only when scoring and displaying the comparison. Mean Dice was 0.528 for PV and 0.511 for HV. The earlier graph lessons keep their reference source because branch identity remains uncertain.",
      "训练使用 40 名患者的标签，十例教学病例独立于本次拟合。推理只接收 CT 和合并血管预测，评分和显示对照时才应用参考肝掩膜。十例平均 Dice 为门静脉 0.528、肝静脉 0.511。分支身份仍有较大不确定性，前面的图实验继续使用参考血管。",
    ],
  ],
  surfaces: [
    [
      "Start with a plane",
      "从一张平面开始",
      "Pick a point on a sheet and a normal pointing into the removed side. Subtract the point from each voxel center and take the dot product with the unit normal. A nonnegative result means removal. Here the plane passes through the liver centroid and the normal points toward decreasing X. Follow the orange region through the stack.",
      "在一张纸上定一个点，再画一根指向切除侧的垂直箭头。用体素中心减去这个点，与单位箭头做点积。结果大于或等于零就移除。这里平面经过全肝质心，箭头沿局部 X 减小的方向。拖动层号，看看橙色区域怎样穿过肝脏。",
    ],
    [
      "Bend the sheet",
      "把纸弯起来",
      "Place four rows of four control points over the sheet. Keep the rim fixed. Move the four middle points 32 mm along X. At the midpoint the cubic Bernstein weights are 1/8, 3/8, 3/8, 1/8. The displaced points carry 6/8 of the weight in each direction. Predict the bend. It is 32 × (6/8)² = 18 mm.",
      "把 16 个控制点排成四行四列。外圈固定，中间四个点沿 X 方向移动 32 mm。猜一下正中央会鼓起多高。三次贝塞尔曲线在中点的四个权重是 1/8、3/8、3/8、1/8。中间两项合计 6/8，两个方向各乘一次，最后是 32 × (6/8)² = 18 mm。保持同一层切换平面与曲面，检查颜色向哪边扩展。",
    ],
    [
      "Account for every voxel",
      "从体积守恒检查实现",
      "Our height field has one X at every Y,Z. We reject folded lattices. The native voxel partition must satisfy retained + removed = liver. The 3D dots sample the mask boundary. The Slicer-Liver check uses two interior seeds. Sum its two volumes. A nonzero remainder tells you how much tissue that procedure did not assign.",
      "给定 Y、Z，这张曲面只返回一个 X。代码拒绝折返的控制网格。每个肝内体素都要分到一侧，因此保留量加切除量等于全肝体积。三维点云只抽样显示掩膜边界。Slicer-Liver 对照使用两侧各一个内部种子。把它返回的两个体积相加，再从全肝中减掉，看看有多少体素未被这两个种子覆盖。",
    ],
    [
      "Try a local cut",
      "试着只移除局部",
      "The 30 mm sphere is centered on label 1. In Case 02 it retains almost 94% of the liver. How much of the target union remains? Change the label selector. For planes, spheres and the curved sheet, a negative signed minimum means at least one sampled label voxel lies on the retained side. The slider changes the comparison threshold only.",
      "球形方案以参考标签 1 的质心为中心，半径 30 mm。病例 02 保留了接近 94% 的肝脏，同时保留侧还有多少病灶并集？逐个切换标签看。平面、球体和曲面下，带符号最小距离为负表示至少一个肝内标签体素中心位于保留侧。拖动阈值只改变比较基准。曲面距离使用 0.5 mm 采样，几何量不能确定病理切缘。",
    ],
  ],
  resectogram: [
    [
      "Choose two coordinates",
      "先给曲面编地址",
      "Each row of this map is one axial slice K. Each column is a CT row J. The cut supplies the missing column I. The map starts at K=0,J=0. Click inside the colored region, then read KJI below. The CT ring is at the nearest column center.",
      "展开图每一行对应轴位层 K，每一列对应 CT 的行 J。还缺一个列号 I，正好由切除面提供。未镜像时左上角是 K=0、J=0。点彩色区域，记下图下方的 KJI，再看 CT 白线上的圆圈。圆圈落在最接近曲面的体素列中心。",
    ],
    [
      "Rebuild a distance map",
      "亲手想一遍距离图的算法",
      "For each surface point compute the nearest labeled voxel center in millimeters. Repeat for the lesion union, portal and hepatic vessels. The colors saturate at 30 mm. The readout uses distances quantized to 0.01 mm. Actual resolution depends on voxel spacing. Black samples fall outside the liver.",
      "把曲面上的一点换成毫米坐标，找到距离它最近的病灶标签体素中心，写下距离。对整张图重复，再把查询对象换成门静脉和肝静脉。颜色在 30 mm 饱和，读数按 0.01 mm 存储。实际分辨能力受体素间距影响。黑色表示对应采样落在肝外。",
    ],
    [
      "Check the mirror",
      "用镜像做一次单元测试",
      "Click a red point and note its KJI and distance. Flip the horizontal display. A column J now appears at height − 1 − J. The marked anatomy, address and distance must stay fixed. Click the CT to choose a different row on this slice, or select the 3D sheet. Switch to the curved cut. Only I should change for a fixed K,J.",
      "点一个红色位置，记下 KJI 和距离。打开水平镜像，J 会显示在「总列数减一再减 J」的位置。圆圈应跟着翻转，解剖位置、地址和距离保持不变。点 CT 可选中本层另一行，点三维曲面可以改选采样点。固定 K、J 切换到曲面，预测哪个下标会变。",
    ],
    [
      "Interpret the projection",
      "理解展开的代价",
      "The axes are sample indices. Stretching a curved patch onto a regular grid changes apparent area. Use the volume table for volume comparisons. The red 3D points mark sampled transitions along graph edges. Multiple transitions on one edge count once.",
      "图的横纵轴是采样下标。弯曲的表面铺成规则方格后，面积比例会改变。比较体积时请回到体素统计表。三维红点标记图边上两侧状态发生变化的位置。同一条边穿过边界多次，跨界边仍只计一次。",
    ],
  ],
  synthesis: [
    [
      "Write down a prediction",
      "先写下你的预测",
      "Start with Case 01. Before looking at the table, predict which plan will retain the most tissue. Pick the sphere, then S5–8. Check the target intersection on the retained side. Would you still rank the plans in the same order if that were your first measurement?",
      "从病例 01 开始。先别看表，写下你认为保留量最大的方案。依次点球体和 S5–8。观察保留侧的病灶交集。假如先比较这一列，原先的排序还成立吗？",
    ],
    [
      "Trace the evidence",
      "沿着证据链往回走",
      "Review the two automatic Dice and HD95 scores. E01 lets you inspect each error and export a separate edit log. Here the plans use reference masks and the adjusted segment map. Neither automatic prediction feeds these volume estimates. Replacing one mask would require recomputing the whole chain.",
      "查看两项自动模型的 Dice 和 HD95。回到 E01 可以逐项复核错误，另存修正记录。本页几何计算使用参考掩膜和经过参考肝校正的肝段。两套自动预测只用于评价。假如用其中一套预测替代参考输入，需要重新计算哪些下游结果？",
    ],
    [
      "Change a denominator",
      "换一次分母",
      "On the same plan compare retained volume divided by whole-liver volume with retained non-tumour volume divided by total non-tumour volume. Overlapping labels are counted once. Read the unknown PV and HV volumes separately. An uncertain region can occur in both layers. Adding them would double count tissue.",
      "同一方案先算保留区除以全肝，再从分子和分母各自扣掉所在区域的肝内病灶并集。重叠标签只扣一次。分别读出门静脉和肝静脉的未知体积。同一块组织可能在两层都未知，把两列直接相加会重复计算。",
    ],
    [
      "Make the result auditable",
      "交给另一个人复算",
      "Print the one-page comparison and save the JSON. Ask a second reader to check the case, source masks, grid, excluded volume and crossed edges. A retrospective remnant is a comparison region. Functional reserve, alternative drainage, arterial anatomy and bile ducts remain unknown.",
      "打印一页对照表并保存 JSON。请另一位读者核对病例、掩膜来源、网格、扣除量和跨界图边。TCIA 保留区根据术后影像和／或病理切缘回顾性重建，只作几何对照。肝功能储备、替代引流、动脉与胆道情况仍然未知。",
    ],
  ],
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
