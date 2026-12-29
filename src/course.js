import { t } from "./common.js";
import { researchChapters, researchGuide } from "./chapters.js";
import { z2hGuide } from "./lessons-z2h.js";
export const curriculum = () => [
  [
    t("Reading and reconstruction", "阅片与重建"),
    [
      [
        "slicer",
        t("Explore CT in 3D Slicer", "用 3D Slicer 浏览 CT"),
        t(
          "Load a series, set the window and follow a vessel through adjacent slices.",
          "导入序列、调节窗宽窗位，逐层追踪血管。",
        ),
      ],
      [
        "lesions",
        t("Find and review lesions", "识别与复核病灶"),
        t(
          "Run TotalSegmentator and check individual lesions against reference labels.",
          "运行 TotalSegmentator，对照参考标注逐灶复核。",
        ),
      ],
      [
        "reconstruct",
        t("Build a 3D liver", "重建三维肝脏"),
        t(
          "Turn masks into surfaces and expose the two venous trees.",
          "将掩膜转成表面，分别查看两套静脉。",
        ),
      ],
      [
        "network",
        t("Inside nnU-Net", "理解 nnU-Net"),
        t(
          "Follow one CT patch through the network and explore its training history.",
          "观察 CT 块在网络中的逐层变化和训练曲线。",
        ),
      ],
    ],
  ],
  [
    t("CT rendering", "CT 体渲染"),
    [
      [
        "e00",
        t("Compare chest presets", "比较胸部 CT 预设"),
        "3D Slicer · CTChest",
      ],
      [
        "e00/opacity",
        t("Read an opacity curve", "读懂不透明度曲线"),
        t("Sample six HU values.", "对照六个 HU 采样值，解释脊柱为何显现。"),
      ],
      [
        "e00/light",
        t("Classic and cinematic rendering", "传统与电影级体渲染"),
        "NiiVue · WebGPU / WebGL2",
      ],
      [
        "e00/clip",
        t("Clip the chest wall", "用裁切平面观察胸腔"),
        t(
          "Compare Clip 0 and Clip 2.",
          "切换 Clip 0 与 Clip 2，观察前胸遮挡。",
        ),
      ],
    ],
  ],
  [
    t("Anatomy and distances", "肝段、血管与病灶"),
    [
      [
        "segments",
        t("Map the eight segments", "辨认肝脏八段"),
        t(
          "Isolate Couinaud segments and measure their volumes.",
          "单独观察 Couinaud 肝段并计算体积。",
        ),
      ],
      [
        "e00/territory",
        t("Map portal territories", "划分门静脉供区"),
        t(
          "Check coverage by two nearest-path regions.",
          "检验两条路径划分的区域是否覆盖全肝。",
        ),
      ],
      [
        "e00/liver-distance",
        t(
          "Measure tumour proximity and volume",
          "测量病灶到静脉的距离与病灶体积",
        ),
        "Slicer-Liver · Distance Map / Volumetry",
      ],
    ],
  ],
  [
    t("Virtual resection", "虚拟切除与推演"),
    [
      [
        "plan",
        t("Simulate a resection", "模拟肝段切除"),
        t(
          "Animate a selection and calculate how much tissue and lesion volume remains.",
          "播放肝段分离过程，计算保留组织与病灶体积。",
        ),
      ],
      [
        "e00/liver",
        t("Compare flat and curved cuts", "比较平面与曲面切除"),
        t(
          "Check the simulated remnant volume.",
          "切换平面与曲面，核对模拟保留量。",
        ),
      ],
      [
        "e00/map",
        t("Read a resectogram", "读懂切除面展开图"),
        t(
          "Check contour orientation in the mirror view.",
          "用镜像核对 Resectogram 上的血管方向。",
        ),
      ],
    ],
  ],
  [
    t("Validation", "重建验证"),
    [
      [
        "compare",
        t("Audit the reconstruction", "复核重建误差"),
        t(
          "Compare predictions and reference masks in 3D and on axial slices.",
          "在三维和轴位切片上比较原始预测与参考标注。",
        ),
      ],
      [
        "veins",
        t("Test vessel coverage", "验证血管覆盖率"),
        t(
          "Explore ten cases and measure where fine vessels disappear.",
          "查看十例数据，量化细血管的遗漏。",
        ),
      ],
    ],
  ],
  [t("Research workshop", "从数据到实验"), researchChapters()],
  [
    t("Part II · Time and liver function", "Part II · 纵向随访与肝功能"),
    [
      [
        "physiology",
        t(
          "When a tumour shrinks, what happens to liver function?",
          "肿瘤缩小了，肝功能就好转了吗？",
        ),
        t(
          "Follow two synthetic timelines and calculate ALBI from albumin and bilirubin.",
          "沿两条合成时间线，观察病灶直径、白蛋白和胆红素，动手计算 ALBI。",
        ),
      ],
      [
        "data-atlas",
        t(
          "Data Atlas · Who enters the cohort?",
          "数据图谱 · 哪些病例能进入研究？",
        ),
        t(
          "Match clinical tables to imaging and investigate missing values and timing in two TCIA cohorts.",
          "核对两套 TCIA 队列的临床表与影像，追查缺失值和时间错位。",
        ),
      ],
      [
        "tracking",
        t("Is this the same lesion?", "复查时，还是同一个病灶吗？"),
        t(
          "Align two scans, inspect candidate pairs and measure each lesion on its own grid.",
          "对齐两次扫描，检查候选配对，回到各自原始网格量测病灶。",
        ),
      ],
      [
        "survival",
        t(
          "What does a survival curve tell us?",
          "一条生存曲线能告诉我们什么？",
        ),
        t(
          "Explore censoring, compare held-out predictions and check calibration across three separate cohorts.",
          "移动随访时点，观察删失，在三个独立分析的队列中比较折外预测与校准。",
        ),
      ],
    ],
  ],
];
export const course = () => curriculum().flatMap(([, items]) => items);

export function guide(id) {
  const upgraded = z2hGuide(id);
  if (upgraded) return upgraded;
  if (researchChapters().some(([key]) => key === id)) return researchGuide(id);
  const block = (a, b, c, d) => `<h3>${t(a, b)}</h3><p>${t(c, d)}</p>`;
  switch (id) {
    case "slicer":
      return (
        block(
          "Open the sample volume",
          "打开示例体数据",
          "Install 3D Slicer. In Sample Data choose CTA Abdomen (Panoramix). In Data, check the name of the gray volume displayed in the slice views. The browser example uses a separate public TCIA scan.",
          "安装 3D Slicer。在 Sample Data 中选 CTA Abdomen (Panoramix)，在 Data 核对切片显示的灰度体名称。网页展示另一套 TCIA 公开数据。",
        ) +
        block(
          "Import a DICOM series",
          "导入 DICOM 序列",
          "For a TCIA exercise, download a CT series with its SEG object. In DICOM choose Import, select the folder, then Load the matching series. Install QuantitativeReporting if needed for DICOM SEG support. Confirm the segmentation follows the organ across all three planes.",
          "练习 TCIA 病例时，下载匹配的 CT 和 SEG。在 DICOM 点 Import 选择目录，加载对应序列。如需 DICOM SEG 支持可安装 QuantitativeReporting。在三个方向检查标注是否与轮廓对齐。",
        ) +
        block(
          "Read consecutive slices",
          "浏览连续切片",
          "Try a window width of 360 HU and level of 75 HU. Scroll one slice at a time. A vessel often appears as a bright dot that moves and branches. Toggle the reference overlay to check your interpretation. The browser shows a cropped, fixed-window preview.",
          "试用 360 HU 窗宽、75 HU 窗位。逐层滚动，观察亮点是否延续和分叉。切换参考标注核对。网页显示固定窗位的裁切预览。",
        )
      );
    case "lesions":
      return (
        block(
          "Run a dedicated task",
          "运行专项任务",
          "Install TotalSegmentator from Extension Manager and restart Slicer. Select the original CT as input. Choose liver: vessels, normal speed, create a new segmentation and click Apply. The first run downloads model weights.",
          "在扩展管理器安装 TotalSegmentator 并重启。输入原始 CT，选择 liver: vessels 和标准速度，新建分割后点 Apply。首次运行会下载权重。",
        ) +
        block(
          "Inspect one target at a time",
          "逐个目标检查",
          "Expand the output in Data. Check blood vessel and neoplasm separately. Dataset008 assigns one class to vessels and another to lesions. The individual lesion numbers here come from the reference SEG. Select a row to jump to the largest cross-section.",
          "展开 Data 中的输出，分别检查 blood vessel 和 neoplasm。Dataset008 将血管合为一类，病灶为另一类。此处逐灶编号来自参考 SEG，点击一行跳到该灶最大截面。",
        ) +
        block(
          "Look beyond aggregate Dice",
          "检查每个病灶",
          "Coverage is the fraction of each reference lesion occupied by any predicted lesion. A large lesion can dominate Dice. Check the smallest row and inspect adjacent slices before deciding whether it has been missed.",
          "覆盖率是每个参考病灶被任意病灶预测覆盖的体素比例。大病灶会主导总体 Dice。选中最小病灶并查看相邻切片，检查是否遗漏。",
        )
      );
    case "reconstruct":
      return (
        block(
          "Create closed surfaces",
          "创建闭合表面",
          "Select the segmentation in Segment Editor, turn on Show 3D and center the 3D view. In Segmentations → Display, reduce liver opacity and assign distinct colors to Portal and Hepatic. Those two labels come from the public reference.",
          "在 Segment Editor 选中分割，打开 Show 3D 并居中。在 Segmentations → Display 降低肝脏不透明度，为 Portal 与 Hepatic 分别着色。这两个标签来自公开参考。",
        ) +
        block(
          "Check what smoothing changes",
          "检查平滑影响",
          "This viewer extracts an isosurface at 0.5 with VTK Flying Edges, smooths the surface and reduces triangle count. Rotate the model and hide the liver to inspect branches. Use the original binary masks for measurements.",
          "网页用 VTK Flying Edges 在 0.5 处提取等值面，再平滑和减面。旋转模型并隐藏肝脏观察分支，测量时使用原始二值掩膜。",
        ) +
        block(
          "Save a reusable scene",
          "保存可复用场景",
          "Save the CT and segmentations as an MRB bundle. Reopen it and verify visibility, orientation and alignment. Export individual meshes only when you need surface geometry.",
          "将 CT 与分割保存为 MRB，重新打开并核对可见性、方向和对齐。需要表面几何时可单独导出网格。",
        )
      );
    case "network":
      return (
        block(
          "Follow the resolution",
          "追踪分辨率变化",
          "Dataset008 and Dataset570 use a 3D PlainConvUNet with six encoder stages, five decoder stages and skip connections. The input block is 64 × 192 × 192 in Z, Y, X. Feature widths are 32, 64, 128, 256, 320 and 320 channels. Each stage uses two 3³ convolutions with instance normalization and LeakyReLU.",
          "008 和 570 都用六级编码器、五级解码器与跳跃连接的三维 PlainConvUNet。按 Z、Y、X 输入 64 × 192 × 192，通道依次为 32、64、128、256、320、320。每级两次 3³ 卷积，配合实例归一化和 LeakyReLU。",
        ) +
        block(
          "What training optimized",
          "训练目标",
          "The released fold 0 configurations list 303 training entries for 008 and 193 for 570. The trainer uses batch size 2, 250 updates per epoch, foreground sampling, rotation, scale and intensity augmentation. Deep supervision combines Dice and cross-entropy. Nesterov SGD starts at 0.01 with polynomial decay. The segment model disables mirroring.",
          "发布配置中 008 登记 303 条训练样本，570 登记 193 条。批量为 2，每轮 250 步，包含前景采样、旋转、缩放和强度增强。深监督结合 Dice 与交叉熵。Nesterov SGD 初始学习率 0.01，采用多项式衰减。肝段模型禁用镜像。",
        ) +
        block(
          "Interpret the display",
          "理解图像",
          "The patch is centered in Case 01. Maps show the channel mean of absolute responses on each central slice with independent contrast scaling. A bright region reflects activation strength. Full-volume inference combines overlapping windows. The curves use recorded patch validation scores.",
          "输入块取自病例 01。每层取中间切片，对通道响应绝对值求均值并独立拉伸。亮度表示激活强度。整例推理还要融合重叠滑窗。曲线展示训练时记录的验证块分数。",
        )
      );
    case "segments":
      return (
        block(
          "Produce the segment labels",
          "生成肝段标签",
          "Run liver: segments on the CT and choose a fresh output. The CT model Dataset570 produces eight foreground classes. S1 is the caudate lobe. S2–S4 form the functional left liver and S5–S8 form the right.",
          "在 CT 上运行 liver: segments，新建输出。CT 模型 Dataset570 生成八个前景类别。S1 为尾状叶，S2–S4 为功能左肝，S5–S8 为右肝。",
        ) +
        block(
          "Account for every voxel",
          "核对每个体素",
          "The teaching model clips predictions to the reference liver. Unlabeled liver voxels take the closest segment boundary label by physical distance. Volumes sum to the reference liver. The dataset supplies a whole-liver mask, so internal segment boundaries still need expert review.",
          "教学模型将预测限制到参考肝脏内，空缺体素按毫米距离分给最近段界。各段体积合计等于参考全肝。数据仅提供全肝轮廓，内部段界仍需专家复核。",
        )
      );
    case "plan":
      return (
        block(
          "Try a geometric exercise",
          "做一次几何练习",
          "Select segments to remove. During playback each lesion fragment moves with its assigned segment. In Slicer, duplicate the segmentation and use Logical operators → Union for selected segments, Subtract from the liver, then Intersect the retained area with the lesion mask. Allow overlapping segments.",
          "选中要移除的肝段。播放时病灶片段跟随对应肝段。Slicer 里复制分割并允许重叠，用 Logical operators → Union 合并目标段，再从全肝 Subtract，最后用 Intersect 求保留区与病灶交集。",
        ) +
        block(
          "Check volume conservation",
          "核对体积守恒",
          "Multiply voxel count by spacing along all three axes and divide by 1,000 to get mL. The lesion-excluded fraction divides retained non-lesion tissue by all non-lesion tissue inside the reference liver.",
          "体素数乘三轴间距，再除以 1000 得到 mL。扣瘤后比例为保留区非病灶体积除以参考全肝非病灶体积。",
        ) +
        block(
          "Compare two definitions",
          "区分两种定义",
          "The overlay shows the remnant reconstructed on preoperative CT using postoperative imaging and/or pathology margins. Segment selection simulates volume. Liver function, margins, perfusion and drainage require separate evaluation.",
          "叠加层展示依据术后影像和／或病理切缘在术前 CT 上回顾性重建的保留区。按段选择仅为体积练习。肝功能、切缘、灌注和回流需要另行评估。",
        )
      );
    case "compare":
      return (
        block(
          "Read the disagreement",
          "读懂误差",
          "Dice is twice the intersection divided by the sum of the volumes. HD95 takes the larger of the two directional 95th percentiles of nearest boundary distances in millimeters. A distant missed lesion can inflate that number.",
          "Dice 为两倍交集除以体积之和。HD95 取两个方向边界最近距离的第 95 百分位中较大者，单位毫米。远处整灶漏检会使它增大。",
        ) +
        block(
          "Revisit the source",
          "回到原图",
          "The whole-liver comparison uses the raw union of predicted segments. Vessel scores use the reference liver as the shared evaluation region. Orange marks reference-only voxels, blue marks prediction-only voxels, and green marks overlap in the slice view.",
          "全肝比较使用未经修正的八段预测并集。血管评估限定在参考肝脏内。切片中橙色为仅参考，蓝色为仅预测，绿色为重合。",
        )
      );
    case "veins":
      return (
        block(
          "Trace a fine branch",
          "追踪细支",
          "The reference distinguishes portal and hepatic veins. Dataset008 outputs their combined prediction. Coverage measures which reference voxels intersect that prediction. The separate seed experiment borrows known labels.",
          "参考区分门静脉和肝静脉，008 输出合并预测。覆盖率计算参考体素与预测的交集占比。种子分离实验借用了已知标注。",
        ) +
        block(
          "Compare centerlines",
          "比较中心线",
          "Lee thinning extracts the skeleton. clDice combines the fraction of the predicted skeleton inside the reference and the fraction of the reference skeleton inside the prediction using their harmonic mean. Connectivity also depends on voxel spacing and the crop.",
          "Lee 细化提取骨架。clDice 对预测骨架落入参考的比例和参考骨架落入预测的比例取调和平均。连通性还受间距和裁切影响。",
        )
      );
  }
}
