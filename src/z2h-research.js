import { t, repo } from "./common.js";
import {
  brief,
  figure,
  callout,
  chip,
  term,
  predict,
  underHood,
} from "./pedagogy.js";
import {
  metricSandboxLab,
  leePeelLab,
  bezierToyLab,
  cohortBootstrapLab,
} from "./microviz.js";

export const RESEARCH_INTROS = {
  grid: () =>
    t(
      "Forget specialized software for five minutes. How do you compute the exact volume of a human liver in milliliters using nothing but integer array indices [k, j, i] and three spacing numbers? Let's derive it from scratch—and catch a sneaky DICOM slice-thickness bug that inflates volume by 67%.",
      "暂时忘掉一切医学软件五分钟：只给你三维数组下标 [k, j, i] 和三个间距数字，怎样纯手工算出一颗肝脏的精确毫升数？这一课我们从零推导，顺手抓出一个能把体积多算 67% 的经典 DICOM 坑。",
    ),
  arena: () =>
    t(
      "Model 591 finds 32 of 37 lesions at IoU 0.10 while Model 008 finds only 28. Clear win for 591, right? Not when you look at the false-positive column (21 vs 1) and mean Dice (−0.126 drop)! Let's separate object detection from voxel segmentation with Hungarian optimal matching.",
      "在 IoU 0.10 门槛下，模型 591 命中了 37 个参考目标中的 32 个，比 008 多找到 4 个——591 完胜？先看一眼多报数（21 个 vs 1 个）和平均 Dice（直降 0.126）！这一课我们用三维连通域与匈牙利一对一匹配，彻底拆清「检出」和「分割」两笔账。",
    ),
  graph: () =>
    t(
      "A binary vessel mask is just a dense cloud of blue voxels—you can't ask it 'how many branches?' or 'which twig is longest?'. Here we peel tubes down into a clean mathematical graph (nodes & edges) via Lee thinning, and use the triangle inequality to catch a dramatic VMTK centerline failure on Case 02.",
      "二值血管掩膜只是一团密密麻麻的蓝格子，没法直接回答「有几条分支、哪条最长」。这一课我们用 Lee 细化把管状掩膜剥成干净的数学图（节点 + 图边），再用一条初中几何常识（两点之间直线最短）现场抓出 VMTK 算法在病例 02 上的离谱失灵。",
    ),
  branches: () =>
    t(
      "A tumor sits 6 mm from the centerline of a wide 4 mm-radius vein, and 5 mm from the centerline of a tiny 0.5 mm twig. Which vessel is actually closer to the tumor's wall? Let's unpack the centerline-vs-wall paradox and trace true 3D nearest pairs across slices.",
      "一颗病灶离粗静脉（半径 4 mm）的中心线 6 mm，离旁边细静脉（半径 0.5 mm）的中心线 5 mm——它的壁到底离哪根血管更近？这一课我们拆清「到中心线」与「到管壁」的几何悖论，并用 k-d 树在三维跨层里精准配对最近点。",
    ),
  regions: () =>
    t(
      "Pick one liver voxel on the CT: it simultaneously owns a Couinaud segment, a nearest portal edge, and a nearest hepatic edge. Here we compare our strict tie-reserving Voronoi partition against Slicer-Liver—and perturb one branch by just 2 mm to watch 52,706 voxels flip sides.",
      "在 CT 上随便点一个肝脏体素，它同时戴着三顶帽子：标准 Couinaud 肝段、最近门静脉边、最近肝静脉边。这一课我们把严格留空等距点的几何分区与 Slicer-Liver 逐格对账，再故意把一条分支平移 2 mm，亲眼看 52,706 个体素瞬间「叛变」。",
    ),
  surfaces: () =>
    t(
      "Now we turn surgical cutting planes, 30 mm local spheres, and curved bicubic Bézier sheets into exact signed-distance math on native CT voxels—comparing all four removal strategies side by side and enforcing strict volume conservation.",
      "现在我们把外科平面切、30 mm 局部球切与弯曲的双三次贝塞尔曲面，统统写成原生体素上的带符号距离公式——把四种切除方案摆在同一张桌上，从体积守恒到保留侧病灶逐项对决。",
    ),
  resectogram: () =>
    t(
      "Click a single pixel on the 2D unfolded Resectogram and watch the 2D axial CT crosshair AND the 3D curved sheet cursor jump in exact lockstep. Let's build this three-way coordinate bridge and use horizontal mirroring as a live unit test.",
      "在二维展开图上点一下，轴位 CT 十字和三维曲面光标同时锁死同一个体素！这一课我们打通「展开图 (K, J) ↔ 轴位切片 [K, J, I] ↔ 三维曲面」的双向坐标桥，并用水平镜像做一次活体单元测试。",
    ),
  synthesis: () =>
    t(
      "Time to put on your Principal Investigator hat. Before you trust any surgical simulation or benchmark table, audit the entire evidence chain end-to-end: predict first to beat hindsight bias, check mask provenance, watch your denominators, and export an auditable 1-page review.",
      "戴上课题负责人的审计帽吧！把前面所有模块串成一条完整证据链：先立预测防事后诸葛亮、溯源每张掩膜来自参考还是自动模型、盯紧分母口径防重复扣减，最后导出可独立复核的一页研究报告。",
    ),
  split: () =>
    t(
      "Model 008 lumps Portal and Hepatic veins into one combined blob. Can a lightweight machine-learning classifier separate them automatically—WITHOUT peeking at reference labels? Let's engineer 3D neighborhood geometry features, allow the model to abstain when unsure, and audit for data leakage.",
      "模型 008 把门静脉和肝静脉混成了一团。不偷看专家标签，机器自己能把两套静脉拆开吗？这一课我们从零设计三维邻域几何特征，用 64 棵随机决策树加「不确定就留空」机制做自动分离，并做一次严格的数据泄漏审计。",
    ),
  clicks: () =>
    t(
      "When an automatic model misses a lesion boundary, how far can just TWO clicks take you with interactive AI (nnInteractive v2.0)? Place your own positive/negative clicks first, then reveal the robotic simulator—and witness a shocking case where Click 1 makes Dice plunge from 0.472 to 0.124 before Click 2 rescues it!",
      "当自动分割画歪了边界，只给 AI 两次点击提示（nnInteractive v2.0）能把它救回来多少？先亲手盲点两下，再揭晓确定性模拟器的轨迹——并在病例 01 上见证一个发人深省的反直觉现象：第一下负点竟把 Dice 从 0.472 砸到 0.124，第二下才拉回 0.612！",
    ),
  cohort: () =>
    t(
      "Ten cases build great intuition—now scale up to 197 paired patients. Here we build patient-level bootstrap confidence intervals from scratch, expose how empty predictions silently distort mean HD95, sweep FROC false-positive budgets, and ask the final question every good scientist leaves open.",
      "十个病例帮我们建立了直觉，现在把镜头拉远到 197 例真实配对患者！这一课我们从零搭起按患者重采样的 Bootstrap 95% 置信区间，揭露「空预测让 HD95 样本量缩水」的统计陷阱，扫一遍 FROC 误报预算曲线，再留下好科学家必问的最后一句追问。",
    ),
};

const reproLink = () =>
  `<p style="margin-top:20px"><a href="${repo}/blob/main/research/README.md" target="_blank" rel="noopener">${t("Reproduce every experiment & inspect scripts on GitHub ↗", "在 GitHub 复跑全部研究实验与核对源码 ↗")}</a></p>`;

export function researchZ2hGuide(slug) {
  switch (slug) {
    case "grid":
      return (
        brief({
          time: t(
            "~7 min · Medical geometry from zero",
            "约 7 分钟 · 从零建立空间几何",
          ),
          level: t(
            "Interactive [k, j, i] voxel explorer",
            "联动右侧 [k, j, i] 切片探针",
          ),
          goals: [
            t(
              "Read any CT mask as a 3D binary array indexed by [k, j, i] and convert voxel counts into exact mm² area and mL volume.",
              "把 CT 掩膜看透为 [k, j, i] 三维 0/1 数组，只用乘法把格子数算成面积（mm²）和体积（mL）。",
            ),
            t(
              "Catch the classic 67% volume-inflation trap: DICOM SliceThickness vs physical center-to-center slice spacing.",
              "认出医学影像最阴险的 67% 算错坑：DICOM 层厚（SliceThickness）与物理中心层距（Spacing）的差别。",
            ),
          ],
        }) +
        `<h3>${t("1. Start with one address [k, j, i] and one ruler", "一、从一个下标 [k, j, i] 出发，给方格配一把毫米尺")}</h3>` +
        `<p>${t(
          "Strip away all medical jargon and a CT volume is simply a 3D NumPy array indexed by <code>[k, j, i]</code> (slice, row, column, starting at 0; the UI slider counts from 1). A binary liver mask stores <code>1</code> inside the liver and <code>0</code> outside. Click anywhere on the right-hand CT slice, step forward by 1 slice, and verify that <b>only k changes</b>. Now attach physical dimensions: if each cell spans <code>0.8 × 0.8 mm</code> in-plane (footprint <code>0.64 mm²</code>) and consecutive slice centers sit <code>1.5 mm</code> apart, one voxel brick holds <code>0.96 mm³</code>—so 1,000 bricks equal <code>0.96 mL</code>.",
          "撕掉所有医学术语，CT 不过是一个按 <code>[k, j, i]</code>（层、行、列，从 0 计数）索引的三维数组；掩膜则在肝内写 1、肝外写 0。点一下右侧切片，再往后翻一层，验证是不是<b>只有 k 加了 1</b>。接着给方格配尺：如果平面每格 <code>0.8 × 0.8 mm</code>（底面积 <code>0.64 mm²</code>）、相邻层中心距 <code>1.5 mm</code>，一格体积就是 <code>0.96 mm³</code>——一千格正好 <code>0.96 mL</code>。",
        )}</p>` +
        figure({
          src: "./illustrations/anisotropic-voxel.webp",
          alt: t(
            "Architectural diagram showing a tall rectangular anisotropic 3D CT voxel brick beside a flat square 2D pixel on the left, and three slightly overlapping horizontal CT slice slabs showing wider slice thickness vs narrower center-to-center spacing on the right",
            "左侧展示细高长方体各向异性体素与扁平二维像素的对比；右侧展示三层略微重叠的 CT 切片厚度宽于相邻中心层距的建筑草图",
          ),
          title: t(
            "Anisotropic voxel bricks (left) & why overlapping slabs break SliceThickness (right)",
            "各向异性体素砖（左）与「层厚 ≠ 层距」的 67% 体积陷阱（右）",
          ),
          caption: t(
            "CT voxels are rarely neat cubes—vertical spacing dz can be 2× to 8× larger than in-plane dx/dy. Worse, adjacent CT reconstructions can overlap (right), so center-to-center spacing is strictly smaller than SliceThickness!",
            "CT 体素很少是正方体，层距 dz 往往比面内像素大好几倍。更隐蔽的是（右图）：相邻重建层可以部分重叠——所以物理中心距往往小于标称层厚！",
          ),
        }) +
        `<h3>${t("2. Break the calculation on purpose: the 67% spacing bug", "二、故意算错一次：代入层厚为什么会把体积多算 67%？")}</h3>` +
        `<p>${t(
          "Compare Case 01 (<code>dz = 1.5 mm</code>) and Case 03 (<code>dz = 5.0 mm</code>): stepping two slices moves 3 mm in one scan and 10 mm in the other. In an overlapping reconstruction scan where <code>SliceThickness = 2.5 mm</code> while actual center-to-center spacing along the slice normal is only <code>1.5 mm</code>, blindly multiplying by SliceThickness inflates every volume by <code>2.5 / 1.5 − 1 = +67%</code>! That is why real pipelines recover the slice normal via the cross product of DICOM's two orientation vectors and sort positions along that normal.",
          "在右侧切换病例 01（层距 <code>1.5 mm</code>）和病例 03（层距 <code>5.0 mm</code>）：同样翻两层，前者走了 3 mm，后者跨了 10 mm！而在层厚 <code>2.5 mm</code>、中心间距仅 <code>1.5 mm</code> 的重叠重建扫描里，如果错把层厚当层距代入公式，算出的体积会凭空虚胖 <code>2.5 / 1.5 − 1 = +67%</code>！所以严谨的代码必须用 DICOM 两个方向向量的叉乘算出法向，再按投影差值测真实层距。",
        )}</p>` +
        predict({
          id: "grid-zero-slice",
          prompt: t(
            "Switch the right-hand explorer to 'Lesion union' and scrub until the slice area reads 0.00 mm² (0 pixels). Can you conclude the patient has zero liver lesions?",
            "把右侧切换到「病灶并集」，拖滑块找到一张本层面积显示 0.00 mm² 的切片。能据此说这例患者没有病灶吗？",
          ),
          options: [
            {
              label: t(
                "A. No—a single axial slice only samples one Z-plane; check the 'All mL' total across the full 3D stack before concluding anything",
                "A. 不能——单张切片只代表一个 Z 平面，必须看整套三维堆栈的「全体 mL」并逐层浏览",
              ),
              correct: true,
              feedback: t(
                "Simple, yet a classic reporting trap: a single clean screenshot hides lesions sitting two slices above or below. Also remember overlapping SEG labels: across 197 original TCIA scans (524 labels), 25 cases had overlapping tumor labels—always take the spatial union!",
                "道理朴素，却是临床和论文截图最常见的盲区。同时别忘了重叠标签：在我们审计的 197 例原始 SEG（524 个肿瘤标签）里，有 25 例存在标签交叠——算总体积必须先取并集！",
              ),
            },
            {
              label: t(
                "B. Yes—if a central slice has 0 lesion pixels, the whole liver is clean",
                "B. 能——中心层没有病灶像素就说明全肝无灶",
              ),
              correct: false,
              feedback: t(
                "Look at the 'All mL' box right next to 'Slice mL' on the right—even on an empty slice, the 3D liver still carries the full lesion volume elsewhere along Z!",
                "瞄一眼右侧「本层 mL」旁边的「全体 mL」——本层是 0，三维全肝其他层照样藏着几十毫升病灶！",
              ),
            },
          ],
        }) +
        callout(
          "try",
          t(
            "Toggle masks on the right-hand grid probe",
            "一键切换右侧网格探针的掩膜",
          ),
          `<div class="z2h-chip-row">${chip(
            t("Inspect Liver mask", "看全肝体素与面积"),
            { bit: 1 },
          )}${chip(t("Inspect Lesion union", "切到病灶并集"), { bit: 8 })}</div>`,
        ) +
        underHood({
          title: t(
            "Show the 6-line DICOM spacing & union volume arithmetic",
            "展开看：DICOM 法向层距与体素体积的 6 行 NumPy 代码",
          ),
          tag: "Python · NumPy",
          code: `<span class="cm"># Recover physical slice spacing from DICOM orientation + positions</span>
normal = np.<span class="ck">cross</span>(row_cos, col_cos)
z_pos = np.sort([np.dot(p, normal) <span class="ck">for</span> p <span class="ck">in</span> image_positions])
dz = <span class="ck">float</span>(np.median(np.diff(z_pos)))   <span class="cm"># true center-to-center spacing!</span>

unit_ml = (dz * dy * dx) / <span class="cn">1000.0</span>
liver_ml = np.count_nonzero(liver_mask) * unit_ml`,
        }) +
        reproLink()
      );

    case "arena":
      return (
        brief({
          time: t(
            "~8 min · Detection vs Segmentation",
            "约 8 分钟 · 检出与分割的对照实验",
          ),
          level: t(
            "8×8 IoU threshold sandbox + real Hungarian matching code",
            "含 IoU 门槛沙盒 + 真实匈牙利匹配源码",
          ),
          goals: [
            t(
              "Turn flat binary masks into discrete 3D objects using 26-neighbor connectivity and one-to-one Hungarian matching.",
              "用 26 邻域连通域把扁平掩膜拆成一个个独立对象，再用匈牙利算法实现公平的一对一匹配。",
            ),
            t(
              "See why raising IoU threshold flips TP / FP / FN while leaving voxel-level Dice 100% frozen.",
              "验证为什么调高 IoU 门槛会让命中/多报/漏检剧变，而像素级 Dice 纹丝不动。",
            ),
            t(
              "Read the ten-case paired verdict comparing model 008 vs model 591 without getting misled by raw hit counts.",
              "读懂 008 与 591 在十例上的配对胜负：多找到 4 个目标，却付出了 21 个多报与 Dice 大跌的代价。",
            ),
          ],
        }) +
        `<h3>${t("1. First build a tiny detector by hand: IoU vs Dice", "一、先拿 8×8 方格手算：IoU 门槛怎么让同一张预测翻脸？")}</h3>` +
        `<p>${t(
          "Suppose a reference target occupies 8 squares and an AI predicts 6 squares with 4 overlapping. Their union is <code>8 + 6 − 4 = 10</code>, giving <b>IoU = 4/10 = 0.400</b> and <b>Dice = 2×4 / (8+6) = 0.571</b>. Set the detection hit threshold to <code>IoU ≥ 0.25</code> and this is a clean <b>Hit (TP = 1)</b>. Raise the bar to <code>IoU ≥ 0.50</code> and—without changing a single pixel!—the exact same prediction turns into <b>1 Miss (FN) + 1 Extra (FP)</b> while Dice remains frozen at 0.571.",
          "假设参考目标占 8 格，预测占 6 格、重合 4 格：并集是 <code>8 + 6 − 4 = 10</code> 格，因此 <b>IoU = 4/10 = 0.400</b>，<b>Dice = 2×4 / (8+6) = 0.571</b>。把命中门槛定在 <code>IoU ≥ 0.25</code> 时，它是一次漂亮<b>命中</b>；可一旦把门槛提到 <code>IoU ≥ 0.50</code>，一个像素都没变，它瞬间跌成 <b>1 次漏检 + 1 次多报</b>，而 Dice 纹丝不动！",
        )}</p>` +
        metricSandboxLab("iou") +
        `<h3>${t("2. Why 1-to-1 Hungarian matching prevents 'double-dipping'", "二、为什么必须用匈牙利一对一匹配，防止一团大预测「一鱼两吃」？")}</h3>` +
        `<p>${t(
          "We group touching 3D foreground voxels (sharing any face, edge, or corner—up to <b>26 neighbors</b>) into discrete connected components. If you let a huge smeared prediction claim every reference lesion it barely grazes, one sloppy blob could collect two hits! Instead, we run <b>Hungarian optimal assignment</b> (<code>linear_sum_assignment</code>): each predicted component can match at most ONE reference target, maximizing total valid pairs first and summed IoU second.",
          "在三维里把共面、共边、共顶点的格子（最多 <b>26 个邻居</b>）连成独立连通域。如果允许一大团糊成一片的预测同时匹配它蹭到的两颗小灶，它就能「一鱼两吃」骗两分！所以我们用<b>匈牙利算法</b>强制一对一匹配：每个预测块最多配一个参考目标，优先让达标配对总数最多，其次让配对 IoU 之和最大。",
        )}</p>` +
        underHood({
          title: t(
            "Show the real 12-line Hungarian matching code from research/atlas/metrics.py",
            "展开看：research/atlas/metrics.py 里的真实 12 行匈牙利匹配源码",
          ),
          tag: "Python · SciPy",
          code: `<span class="cm"># 26-neighbor 3D connected components</span>
ref_ids, n_ref = ndi.<span class="ck">label</span>(reference, structure=np.ones((<span class="cn">3</span>, <span class="cn">3</span>, <span class="cn">3</span>)))
pred_ids, n_pred = ndi.<span class="ck">label</span>(predicted, structure=np.ones((<span class="cn">3</span>, <span class="cn">3</span>, <span class="cn">3</span>)))

<span class="cm"># Pairwise IoU matrix between every reference and predicted component</span>
iou = hits / (ref_sizes[:, <span class="ck">None</span>] + pred_sizes - hits)

<span class="cm"># Maximize hit count first (offset by min_dim+1), then break ties by IoU</span>
scores = np.where(iou >= threshold, <span class="ck">min</span>(iou.shape) + <span class="cn">1</span> + iou, <span class="cn">0</span>)
pairs = <span class="ck">zip</span>(*linear_sum_assignment(scores, maximize=<span class="ck">True</span>))`,
          notes: [
            t(
              "Adding <code>min(iou.shape) + 1</code> to every eligible cell is a neat mathematical trick: it guarantees the optimizer ALWAYS prefers 3 valid matches over 2 high-IoU matches!",
              "给达标格子统一加上 <code>min(iou.shape) + 1</code> 是极妙的线性规划技巧：它保证算法永远优先凑出更多合法配对，再在配对数相同时挑 IoU 总和最高的组合！",
            ),
          ],
        }) +
        predict({
          id: "arena-case08-iou",
          prompt: t(
            "Switch to Case 08 and Model 591 on the right. At IoU ≥ 0.10, the single reference lesion is matched (Hit = 1). If you click IoU ≥ 0.25, which number changes—and what happens to Dice (0.169)?",
            "在右侧切到病例 08、模型 591：IoU ≥ 0.10 时参考目标算命中。如果把门槛调到 IoU ≥ 0.25，哪些数字会变？Dice（0.169）会跟着变吗？",
          ),
          options: [
            {
              label: t(
                "A. Hit drops from 1 → 0 (and Miss / Extra each rise by 1), while Dice stays pinned at 0.169 because no voxels moved",
                "A. 命中从 1 跌成 0（漏检和多报各加 1），而 Dice 稳在 0.169 丝毫不变，因为预测体素没动过",
              ),
              correct: true,
              feedback: t(
                "Spot on! And across all ten paired scans: at IoU 0.10, 591 hits 32/37 targets vs 008's 28/37—at the price of 21 extra false positives (vs 1 for 008) and mean Dice dropping from 0.7857 to 0.6595 (95% paired bootstrap CI: −0.2655 to −0.0122).",
                "完全正确！放眼十例配对总结：IoU 0.10 下 591 虽比 008 多命中 4 个目标（32 vs 28），代价却是 21 个多报（008 仅 1 个）以及平均 Dice 从 0.7857 跌到 0.6595（配对差值 95% 区间 −0.2655 至 −0.0122）。",
              ),
            },
            {
              label: t(
                "B. Both Hit count and Dice drop together",
                "B. 命中数和 Dice 会同时下降",
              ),
              correct: false,
              feedback: t(
                "Voxel-level Dice has no IoU threshold parameter—only object-level TP/FP/FN respond when you toggle the matching bar!",
                "体素级 Dice 压根不依赖 IoU 门槛——调门槛只改变对象级配对结果。",
              ),
            },
          ],
        }) +
        callout(
          "try",
          t(
            "Compare 008 vs 591 live on the right-hand arena",
            "一键切换右侧模型与 IoU 门槛",
          ),
          `<p>${t(
            "Note: removing a candidate in the 'Reference-guided correction' box below is an assisted exercise—the frozen automatic score table stays untouched to preserve scientific honesty.",
            "提示：下方「参考辅助修正」里手动剔除候选属于看过答案后的练习，自动评价表始终锁定原始结果，绝不混为一谈。",
          )}</p><div class="z2h-chip-row">${chip("Model 008", {
            model: 0,
          })}${chip("Model 591", { model: 1 })}${chip("IoU ≥ 0.10", {
            threshold: "0.1",
          })}${chip("IoU ≥ 0.25", { threshold: "0.25" })}${chip("IoU ≥ 0.50", {
            threshold: "0.5",
          })}</div>`,
        ) +
        reproLink()
      );

    case "graph":
      return (
        brief({
          time: t(
            "~8 min · Skeletonization & failure forensics",
            "约 8 分钟 · 血管骨架建图与失败排查",
          ),
          level: t(
            "Interactive Lee onion-peel animator + real graph.py code",
            "含 Lee 剥洋葱动画 + 真实源码",
          ),
          goals: [
            t(
              "Watch Lee thinning peel a 3D vessel down to a 1-voxel centerline without snapping junctions, then compress degree-2 chains into clean graph edges.",
              "看懂 Lee 细化怎样像剥洋葱一样留下 1 格骨架，并按邻居数（度）把几十个点压成干净的图边。",
            ),
            t(
              "Use one elementary necessary condition—Euclidean endpoint distance—to catch VMTK's catastrophic 1.47 mm failure on Case 02 hepatic veins.",
              "用一条初中几何公理（两点之间直线最短），亲手抓住 VMTK 在病例 02 肝静脉上仅返回 1.47 mm 的严重翻车。",
            ),
          ],
        }) +
        `<h3>${t("1. Peel a tube into a line, then compress degree-2 chains", "一、先把管子剥成线，再按邻居数把线压成图")}</h3>` +
        `<p>${t(
          "Imagine seven stacked slices all stamped with a 5×5 blue square. Peel off the outer 1-voxel ring on every slice; peel again; what survives is a crisp 1-voxel spine of 7 points. In real 3D vessels, blind peeling would snap thin branches right off—so the <b>Lee algorithm</b> tests local 26-neighbor connectivity before deleting every voxel. Once thinned, simply count each voxel's neighbors: <b>1 = endpoint</b>, <b>2 = pass-through point</b>, <b>≥ 3 = bifurcation junction</b>. Compress every degree-2 chain into one edge—and an entire dense cloud becomes a compact graph!",
          "想象七张连续切片上都涂满 5×5 的蓝方块：先削掉最外一圈，再削一圈，最后只留中间一根 7 格长的细芯。在真实分叉血管里，瞎削会把细枝削断，所以 <b>Lee 细化算法</b>每次删除体素前都检查局部 26 邻域连通性。剥完之后只要数每个点的邻居：<b>1 个是端点</b>，<b>2 个是中间通路</b>，<b>3 个以上是分叉口</b>。把中间度为 2 的长串压成一条边，整棵血管树立刻变成轻量图结构！",
        )}</p>` +
        leePeelLab() +
        underHood({
          title: t(
            "Show the real graph-compression & length code from research/atlas/graph.py",
            "展开看：research/atlas/graph.py 里的真实图压缩与毫米测长代码",
          ),
          tag: "Python · SciPy / skimage",
          formula:
            "step_mm = √( (Δk·dz)² + (Δj·dy)² + (Δi·dx)² )    |    cycleRank = |E| − |V| + C",
          code: `skeleton = <span class="ck">skeletonize</span>(mask, method=<span class="cs">'lee'</span>)
points = np.argwhere(skeleton)
<span class="cm"># Connect all 26-neighbors (Euclidean grid distance <= sqrt(3))</span>
<span class="ck">for</span> a, b <span class="ck">in</span> cKDTree(points).<span class="ck">query_pairs</span>(np.sqrt(<span class="cn">3</span>) + <span class="cn">1e-8</span>):
  neighbors[a].add(b); neighbors[b].add(a)

<span class="cm"># Endpoints (deg=1) and junctions (deg>=3) become graph nodes</span>
nodes = {i <span class="ck">for</span> i, links <span class="ck">in</span> enumerate(neighbors) <span class="ck">if</span> len(links) != <span class="cn">2</span>}
<span class="cm"># Local radius at each centerline point via 3D distance transform</span>
radius = ndi.<span class="ck">distance_transform_edt</span>(mask, sampling=spacing)[tuple(points.T)]`,
        }) +
        `<h3>${t("2. Catching a silent algorithm failure with elementary geometry", "二、用「两点之间直线最短」抓住一次致命算法失败")}</h3>` +
        `<p>${t(
          "To cross-check our Lee centerlines, we ran <b>VMTK</b> (a classic vascular toolkit that routes minimum-cost <code>1/R</code> paths through wide vessel interiors) between the two projected surface endpoints of the longest Lee edge in each system. Now switch to <b>Case 02 → Hepatic veins (HV)</b> and look at the magenta path: the two endpoints sit <b>66.27 mm</b> apart in straight-line distance—yet VMTK returned a path of only <b>1.47 mm</b>! A curve cannot connect two cities 66 km apart in 1.47 km. Without an automated triangle-inequality check (<code>length >= endpoint_distance</code>), trusting VMTK's radius table would silently corrupt downstream analysis.",
          "为了交叉验证 Lee 中心线，我们在每棵参考血管树上挑最长的 Lee 边，把两端投到血管表面后跑了经典的 <b>VMTK</b>（按 <code>1/R</code> 代价偏好走宽大管腔）。现在换到<b>病例 02 → 肝静脉（HV）</b>，盯紧紫红色路径：两个端点的直线距离足足有 <b>66.27 mm</b>，VMTK 返回的路径却只有 <b>1.47 mm</b>！两点之间直线最短，1.47 毫米绝对不可能走完 66 毫米的路程。如果没有这条自动几何核验，拿它的半径中位数做论文对比就会全盘跑偏。",
        )}</p>` +
        predict({
          id: "graph-y-edges",
          prompt: t(
            "Suppose a clean Y-shaped vessel has 10 skeleton points on each of its three arms. If you rescan at 2× higher resolution so every arm now has 20 skeleton points, how many compressed graph edges survive?",
            "一根干净的 Y 形血管，三条臂上各有 10 个骨架点。如果换更高清 CT 让每条臂变成 20 个骨架点，压缩后的图里还剩几条边？",
          ),
          options: [
            {
              label: t(
                "A. Still exactly 3 edges—doubling resolution only adds degree-2 pass-through points inside each edge",
                "A. 依然整整 3 条边——分辨率翻倍只是在每条边内部多了更多「度=2」的通路点",
              ),
              correct: true,
              feedback: t(
                "Exactly! That is why graph compression is resolution-invariant for clean trees: topology (nodes & edges) stays fixed while sample density increases smoothly along each polyline.",
                "完全正确！这就是图压缩最优雅的性质：分辨率变高只增加每条边里的采样点密度，而拓扑结构（节点与边数）保持不变。",
              ),
            },
            {
              label: t(
                "B. 6 edges—twice as many points always doubles the edge count",
                "B. 6 条边——点数翻倍，边数必然翻倍",
              ),
              correct: false,
              feedback: t(
                "Only junctions (degree ≥ 3) and endpoints (degree 1) create graph nodes. Extra samples along a straight or curved tube have degree 2 and get folded right back into the same 3 edges!",
                "只有端点（度=1）和分叉口（度≥3）才会产生节点；沿管子多出来的采样点邻居数都是 2，全会被合并进原先那 3 条边里！",
              ),
            },
          ],
        }) +
        callout(
          "try",
          t(
            "Inspect PV vs HV graphs on the right",
            "一键在右侧切换门/肝静脉并核对最长路径",
          ),
          `<div class="z2h-chip-row">${chip(
            t("Portal graph (PV)", "查看门静脉图 (PV)"),
            {
              system: "PV",
            },
          )}${chip(t("Hepatic graph (HV)", "查看肝静脉图 (HV)"), {
            system: "HV",
          })}${chip(t("Jump to longest VMTK check", "定位最长路径 VMTK 对照"), {
            longest: true,
          })}</div>`,
        ) +
        reproLink()
      );

    case "branches":
      return (
        brief({
          time: t(
            "~6 min · Centerline vs wall proximity",
            "约 6 分钟 · 中心线距与管壁距",
          ),
          level: t(
            "Wall-vs-centerline paradox illustration + 3D pair lookup",
            "含几何悖论图解 + 三维最近点联动",
          ),
          goals: [
            t(
              "Never confuse centerline distance with vessel wall distance—see how two different branches can win the two questions.",
              "彻底分清「到中心线的距离」和「到血管壁的距离」，看懂为什么两条不同分支可以分别拿第一。",
            ),
            t(
              "Understand why a 2D axial ruler systematically underestimates true 3D separation whenever endpoints lie on different slices.",
              "明白为什么两端不在同一张轴位切片上时，二维平面尺子一定会低估真实三维距离。",
            ),
          ],
        }) +
        `<h3>${t("1. First ask a precise question: centerline or vessel wall?", "一、先把问题问准：你量的是「到管轴」还是「到管壁」？")}</h3>` +
        `<p>${t(
          "Picture a gold tumor sitting between two veins: on the left, a thick 4 mm-radius trunk whose axis is 6 mm away (so its outer <b>wall is only 2 mm away</b>!); on the right, a skinny 0.5 mm twig whose axis is 5 mm away (so its wall is 4.5 mm away). Ask 'which branch has the nearest <em>centerline</em>?' and the skinny twig wins. Ask 'which branch has the nearest <em>wall</em>?' and the thick trunk wins by more than 2×! Always check the definition: this lesson queries <b>sampled centerline axes</b> via a k-d tree, whereas Case Practice's Vessel Map measures to <b>labeled vessel wall voxels</b>.",
          "想象一颗金色病灶夹在两根血管中间：左边是半径 4 mm 的粗主干，病灶离它中心轴 6 mm，但离它<b>管壁只有 2 mm</b>；右边是半径 0.5 mm 的细枝，病灶离它中心轴 5 mm，但离它管壁还有 4.5 mm！问「哪条中心线最近」，细枝赢；问「哪条管壁最近」，粗主干赢出一倍多！本课用 k-d 树量到<b>中心线采样点</b>，病例演练的血管地图则量到<b>血管壁体素</b>——看数前先看口径。",
        )}</p>` +
        figure({
          src: "./illustrations/wall-vs-centerline.webp",
          alt: t(
            "2D geometric diagram showing a golden lesion between a thick steel-blue vessel and a thin terracotta vessel, with a short solid teal calliper to the blue vessel wall and dashed terracotta callipers showing the thin vessel centerline is closer than the blue centerline",
            "几何剖面图：金色病灶夹在左侧粗蓝血管与右侧细红血管之间，青色实线标出到粗蓝管壁的最短距离，虚线对比显示细红中心点反倒更近",
          ),
          title: t(
            "The Centerline-vs-Wall Paradox: two questions, two different winning branches",
            "几何悖论图解：最近的管壁（青线）与最近的中心轴（虚线）可以属于不同分支",
          ),
          caption: t(
            "When a surgeon asks about vascular safety margin, wall clearance matters most; when matching graph topology, centerline proximity anchors the branch. Always report local radius alongside centerline distance.",
            "外科关心切缘安全时看管壁净距，图算法检索拓扑邻支时看中心线距——所以汇报中心线距时，务必同时盯一眼当前半径和切片层距！",
          ),
          legend: [
            ["#2a7c70", t("Shortest wall gap", "最短管壁距")],
            ["#c45d52", t("Centerline distances", "到两根中心线的距离")],
            ["#E69D18", t("Lesion", "病灶")],
          ],
        }) +
        predict({
          id: "branches-3d-ruler",
          prompt: t(
            "On the right, click a nearby branch distance, note the slice number of the yellow centerline ring, then click 'Go to label point'. The slice number changes by 3 slices (e.g. 4.5 mm along Z). What happens if you measure the gap with a 2D ruler on one axial slice?",
            "在右侧点选一条近邻分支，记下黄圈所在层号，再点「查看标签近点」，发现两端隔了 3 层（Z 轴相差 4.5 mm）。如果你只在一张轴位 CT 上拉一把二维尺子量距离，结果会怎样？",
          ),
          options: [
            {
              label: t(
                "A. It systematically underestimates true 3D distance because it drops the Δz² leg of the Pythagorean theorem",
                "A. 一定会低估真实三维距离——因为它凭空丢掉了三维勾股定理里的 Δz² 那条直角边",
              ),
              correct: true,
              feedback: t(
                "Right! True 3D distance is √(Δx² + Δy² + Δz²). Also watch out for shared-junction ties: if three edges meet at the exact same bifurcation node, all three can report identical minimum distance pointing to one shared voxel!",
                "完全正确！真实三维距离是 √(Δx² + Δy² + Δz²)。另外还要警惕「共用分叉点」：三条边交汇在同一个分叉节点时，表格里出现三个一模一样的最近距离，其实指的可能是同一个点！",
              ),
            },
            {
              label: t(
                "B. It gives the exact same value as 3D distance as long as the slices are parallel",
                "B. 只要切片互相平行，二维尺子和三维距离就完全一样",
              ),
              correct: false,
              feedback: t(
                "Parallel slices still separate endpoints vertically by Δz = Δk × dz—projecting onto a single plane always collapses that vertical leg to zero!",
                "平行切片之间依然隔着垂直高度 Δz = 层数差 × 层距——拍平到单层等于强行把 Δz 算成 0！",
              ),
            },
          ],
        }) +
        callout(
          "try",
          t(
            "Compare Portal vs Hepatic nearest branches on the right",
            "一键在右侧切换两套静脉查近邻分支",
          ),
          `<div class="z2h-chip-row">${chip(
            t("Query Portal (PV)", "查询门静脉近邻"),
            {
              system: "PV",
            },
          )}${chip(t("Query Hepatic (HV)", "查询肝静脉近邻"), {
            system: "HV",
          })}</div>`,
        ) +
        reproLink()
      );

    case "regions":
      return (
        brief({
          time: t(
            "~7 min · Multi-label territories & sensitivity",
            "约 7 分钟 · 分支归属与边界敏感度",
          ),
          level: t(
            "Interactive 3D branch Voronoi + 2 mm perturbation audit",
            "联动右侧 3D 分支供区 + 2 mm 扰动实验",
          ),
          goals: [
            t(
              "See how one liver voxel carries three distinct geometric labels (Couinaud S1–S8, nearest PV edge, nearest HV edge).",
              "看懂同一个肝脏体素为何同时对应三个不同归属（标准八段、最近门脉边、最近肝脉边）。",
            ),
            t(
              "Understand why reserving equidistant ties in an explicit 'Unknown' bucket is more honest than silently breaking ties.",
              "理解为什么把共用分叉点和等距点显式留作「未知区」，比偷偷随便分给一边更诚实。",
            ),
            t(
              "See why net volume change hides half the instability when a vessel seed shifts by just 2 mm.",
              "看破「净体积变化」的伪装：把种子平移 2 mm，52,706 个体素换了归属，可净增量却把一进一出互相抵消了！",
            ),
          ],
        }) +
        `<h3>${t("1. One point, three answers—and explicit honesty about ties", "一、一个位置三顶帽子，以及对「等距平局」的诚实处理")}</h3>` +
        `<p>${t(
          "Click any colored territory on the right-hand CT slice and watch the matching vessel edge and 3D parenchymal cloud light up together. Toggle between <b>Portal</b>, <b>Hepatic</b>, and <b>S1–S8</b>: the exact same tissue belongs to an anatomical Couinaud segment, a nearest portal branch, and a nearest hepatic drainage branch. Whenever a voxel lies equidistant from two branches—or closest to a shared junction node belonging to multiple edges—our algorithm refuses to guess and puts it into an explicit <b>Unknown</b> bucket. In the fixed two-seed comparison on Case 02, Slicer-Liver silently breaks 11 exact ties; drop those 11 voxels and both implementations agree 100% voxel-for-voxel!",
          "在右侧轴位 CT 的彩色区域随便点一下，三维里对应的图边和那团肝组织会立刻同步亮起。在<b>门静脉</b>、<b>肝静脉</b>和 <b>S1–S8</b> 间切换：同一块肝组织同时对应标准解剖段和两种几何邻近流域。凡是遇到共用分叉点或精确等距的平局，我们的算法拒绝瞎猜，统一归入显式的「未知」桶；对比病例 02 的双种子实验，Slicer-Liver 悄悄把 11 个等距格分了边，去掉这 11 格，两边结果逐体素 100% 吻合！",
        )}</p>` +
        underHood({
          title: t(
            "Show the 8-line tie-preserving territory voter from research/atlas/graph.py",
            "展开看：research/atlas/graph.py 里保留未知区的 8 行归属代码",
          ),
          tag: "Python · SciPy",
          code: `<span class="cm"># Track which edges own each skeleton point; junctions have len(ids) > 1</span>
owners = defaultdict(set)
<span class="ck">for</span> edge_id, edge <span class="ck">in</span> enumerate(tree[<span class="cs">'edges'</span>], <span class="cn">1</span>):
  <span class="ck">for</span> pt <span class="ck">in</span> edge[<span class="cs">'kji'</span>]: owners[tuple(pt)].add(edge_id)

<span class="cm"># Only uniquely owned samples can vote; shared junctions vote 0 (unknown)</span>
codes = np.array([next(iter(ids)) <span class="ck">if</span> len(ids) == <span class="cn">1</span> <span class="ck">else</span> <span class="cn">0</span> <span class="ck">for</span> ids <span class="ck">in</span> owners.values()])
_, nearest = cKDTree(coords * spacing).<span class="ck">query</span>(liver_pts * spacing)
labels = codes[nearest]`,
        }) +
        `<h3>${t("2. Perturb one branch by 2 mm: why net gain hides boundary churn", "二、动一条分支 2 mm：为什么只看「净增量」会低估一半不稳定？")}</h3>` +
        `<p>${t(
          "On Case 01, shift every point of seed branch A by just <b>2 mm</b> along local X. Switch the right-hand mode to <b>Reassigned</b>: a whopping <b>52,706 voxels</b> flip sides! Now compare that churned volume against the net volume change of A. Because A steals tissue along one border while surrendering tissue along another curved border, the two movements partially cancel out—a tiny net volume change can mask a huge spatial boundary shift.",
          "在病例 01 上，把种子分支 A 的每个点沿局部 X 轴轻轻挪动 <b>2 mm</b>，切换到右侧的「归属改变」视图：足足有 <b>52,706 个体素</b>瞬间换了阵营！但如果你只看 A 的净体积增减，一侧划进来的和另一侧划出去的互相抵消，净变化看起来温和得多——永远要看「总翻转体素数」，别被净增量骗了。",
        )}</p>` +
        predict({
          id: "regions-net-vs-churn",
          prompt: t(
            "After nudging branch A by 2 mm, Territory A gains 30 mL on its left boundary and loses 28 mL on its right boundary. What is the net volume change vs the true reassigned tissue volume?",
            "把分支 A 平移 2 mm 后，A 区在左边界多占了 30 mL，在右边界丢掉了 28 mL。净体积变化和真实发生归属翻转的组织体积分别是多少？",
          ),
          options: [
            {
              label: t(
                "A. Net change is only +2 mL, while 58 mL of liver tissue actually changed assignment!",
                "A. 净变化只有 +2 mL，但实际有足足 58 mL 肝组织改变了归属！",
              ),
              correct: true,
              feedback: t(
                "Exactly! A 29× difference between net change and total boundary churn—that is why spatial sensitivity audits must always measure symmetric voxel flips (XOR), not just summary volumes.",
                "一针见血！净变化只有 2 mL，背后却藏着 58 mL 的大搬家——做几何敏感度分析时，必须用逐格异或（XOR）算总翻转量。",
              ),
            },
            {
              label: t(
                "B. Both equal +2 mL because gains and losses cancel physically",
                "B. 两者都是 +2 mL，因为多占和丢失物理上抵消了",
              ),
              correct: false,
              feedback: t(
                "Physically those are two completely different chunks of liver parenchyma with different vessels and tumors—losing 28 mL on one side never cancels gaining 30 mL somewhere else!",
                "物理上那是两块位置完全不同的肝组织，包含着不同的血管和病灶，绝不能互相抵消！",
              ),
            },
          ],
        }) +
        reproLink()
      );

    case "surfaces":
      return (
        brief({
          time: t(
            "~7 min · Millimeter-defined cut surfaces",
            "约 7 分钟 · 用毫米公式定义切面",
          ),
          level: t(
            "Interactive 32 mm Bézier toy + 4-plan comparison sync",
            "含 32 mm 贝塞尔交互玩具 + 四方案联动",
          ),
          goals: [
            t(
              "Express Plane, 30 mm Sphere, and Bicubic Bézier cuts as clean signed half-space tests on every voxel.",
              "把平面、30 mm 局部球体和双三次贝塞尔曲面统统写成清晰的体素半空间判别式。",
            ),
            t(
              "Predict the 18 mm center bend of a 32 mm control-point shift and check all 4 removal plans against both remnant volume and retained lesions.",
              "手算验证 32 mm 控制点偏移产生 18 mm 中心鼓起，并横向比较四种切除方案的保肝与控瘤表现。",
            ),
          ],
        }) +
        `<h3>${t("1. From half-space planes to bent Bézier height fields", "一、从一张平面纸，弯成一条拒绝折返的贝塞尔曲面")}</h3>` +
        `<p>${t(
          "Start dead simple: pick one point <code>p₀</code> (the liver centroid) and a unit normal vector <code>n</code> pointing toward the removed side. For every liver voxel center <code>p</code>, compute the dot product <code>dot(p − p₀, n)</code>—nonnegative means <b>removed</b>, negative means <b>retained</b>. Now upgrade that flat sheet into a 4×4 bicubic Bézier surface: pin the 12 rim points and push the 4 middle points by <b>32 mm</b> along X. Using the midpoint Bernstein weights <code>(1/8, 3/8, 3/8, 1/8)</code>, the center bends by exactly <code>32 × (6/8)² = 18.00 mm</code>! Because our height field returns one unique <code>X</code> for every <code>(Y, Z)</code> (rejecting folded lattices), every liver voxel lands cleanly on one side: <code>retained + removed === whole liver</code>.",
          "先从最朴素的平面出发：定一个过全肝质心的点 <code>p₀</code> 和指向切除侧的单位法向量 <code>n</code>，对每个体素中心算点积 <code>dot(p − p₀, n) ≥ 0</code> 就归移除侧。接着把这张纸升级为 4×4 双三次贝塞尔曲面：外圈 12 点固定，中央 4 点沿 X 方向平移 <b>32 mm</b>。按中点权重 <code>(1/8, 3/8, 3/8, 1/8)</code> 计算，曲面正中正好鼓起 <code>32 × (6/8)² = 18.00 mm</code>！由于我们采用单值高度场 <code>X(Y, Z)</code>（拒绝自相折返网格），每个肝内体素必归唯一一侧，严格满足 <code>保留量 + 切除量 === 全肝体积</code>。",
        )}</p>` +
        bezierToyLab(32) +
        `<h3>${t("2. Local sphere vs whole lobe: reading signed minimum distance", "二、局部 30 mm 球切 vs 右半肝：读懂「带符号最小距离」")}</h3>` +
        `<p>${t(
          "Now try the <b>Sphere</b> plan (30 mm radius centered on Label 1). On Case 02 it preserves nearly 94% of the liver—sounds amazing until you check the <b>Target left</b> column and the <b>Signed minimum distance</b>! Under Plane, Sphere, and Bézier cuts, a <b>negative signed minimum</b> means at least one sampled voxel of that lesion sits on the <em>retained</em> side (the cut sliced straight through or missed the lesion!). Dragging the exercise threshold slider only shifts your comparison benchmark; geometric distance never substitutes for pathology margins.",
          "切到以 1 号标签质心为中心、半径 30 mm 的<b>球体</b>局部切除方案：在病例 02 里它保住了将近 94% 的肝脏！别急着欢呼，马上看一眼<b>保留侧病灶</b>和<b>带符号最小距离</b>——只要带符号最小距离为负，就意味着该标签至少有一个体素落在了保留侧（切穿或漏切了病灶）！拖动练习阈值只改变对比基准线，几何距离无法替代病理切缘。",
        )}</p>` +
        callout(
          "try",
          t(
            "Compare all four resection geometries on the right",
            "一键在右侧三维与 CT 上切换四种切除几何",
          ),
          `<div class="z2h-chip-row">${chip("S5–8", { plan: 0 })}${chip(
            t("Plane", "平面切"),
            { plan: 1 },
          )}${chip(t("30 mm Sphere", "30 mm 球体"), { plan: 2 })}${chip(
            t("Bézier curved cut", "贝塞尔曲面切"),
            { plan: 3 },
          )}</div>`,
        ) +
        reproLink()
      );

    case "resectogram":
      return (
        brief({
          time: t(
            "~6 min · Linked 2D ↔ 3D coordinates",
            "约 6 分钟 · 三图实时联动坐标桥",
          ),
          level: t(
            "Interactive Resectogram ↔ CT ↔ 3D sync",
            "展开图 ↔ 轴位 CT ↔ 三维曲面联动",
          ),
          goals: [
            t(
              "Understand the exact bijective coordinate map: Resectogram (row K, col J) + Cut height I(K, J) = Axial CT [K, J, I] = 3D point.",
              "看穿三图联动的底层坐标公式：展开图 (K, J) 加上曲面给出的列号 I(K, J)，直接还原轴位 CT 与三维点。",
            ),
            t(
              "Use horizontal mirroring as a live invariance unit test: display position flips, yet underlying KJI and mm distance MUST stay rock solid.",
              "用水平镜像做一次活体单元测试：屏幕圆圈翻转到对称位置，底层的 KJI 地址和毫米距离必须纹丝不动。",
            ),
          ],
        }) +
        `<h3>${t("1. How one click locks three completely different views together", "一、点一下展开图，三个视图是怎么精确对齐到同一个体素的？")}</h3>` +
        `<p>${t(
          "Think of a height-field cut surface as a function <code>I = cut(K, J)</code>. Every row of the colorful Resectogram on the right is an axial slice index <code>K</code>, and every column is a CT row index <code>J</code>. The cut surface itself supplies the missing third coordinate <code>I</code>! So the moment you click any colored point <code>(K, J)</code> on the unfold map, the browser looks up <code>I = cut(K, J)</code>, draws the white ring at <code>[K, J, I]</code> on the axial CT slice, AND drops the yellow cursor onto that exact physical millimeter point in the 3D liver.",
          "高度场切面本质上是一个函数 <code>I = cut(K, J)</code>。右侧彩色展开图的每一行对应轴位层号 <code>K</code>，每一列对应 CT 行号 <code>J</code>，还缺的第三个列号 <code>I</code> 正好由切面函数直接给出！所以你在展开图上随便点一个彩色点，浏览器立刻查出 <code>[K, J, I]</code>，瞬间把轴位 CT 白线上的圆圈和三维肝脏里的黄点锁到完全同一个物理位置！",
        )}</p>` +
        `<h3>${t("2. Distance map reconstruction & the mirror unit test", "二、颜色是怎么算出来的？再用镜像做一次「单元测试」")}</h3>` +
        `<p>${t(
          "At every surface point <code>[K, J, I]</code>, we measure the physical millimeter distance to the nearest labeled voxel of <b>Lesions</b>, <b>PV</b>, or <b>HV</b> (red = 0 mm danger, blue = ≥ 30 mm safe, black = outside liver; stored at 0.01 mm precision, though true resolution is bounded by CT spacing). Now run a live software unit test: click any bright red hotspot on the map, memorize its <code>KJI</code> and millimeter readout, then toggle <b>Mirror horizontally</b>. Column <code>J</code> jumps across the canvas to <code>height − 1 − J</code>, yet the anatomy, KJI address, and millimeter distance MUST stay 100% unchanged!",
          "曲面上每个点都会计算它到最近病灶、门静脉或肝静脉体素中心的毫米距离（红 = 0 mm 紧贴，蓝 = ≥ 30 mm 远离，黑 = 肝外；存储精度 0.01 mm，实际分辨能力仍受 CT 体素间距限制）。现在做一次活体单元测试：点一个亮红热点，记住 KJI 和毫米读数，再勾选「水平镜像」——圆圈会跳到对称列 <code>height − 1 − J</code>，但解剖位置、KJI 和毫米数必须纹丝不动！",
        )}</p>` +
        predict({
          id: "resectogram-index",
          prompt: t(
            "Hold your clicked Resectogram coordinate (K, J) fixed and switch the right-hand plan from 'Plane' to 'Bézier'. Which index of [K, J, I] changes?",
            "保持你在展开图上选中的 (K, J) 不动，把右侧方案从「平面」切到「曲面」。三元组 [K, J, I] 里哪一个下标会变？",
          ),
          options: [
            {
              label: t(
                "A. Only I changes—because K and J index the Resectogram grid, while the cut surface bends along X (column I)",
                "A. 只有 I 会变——因为 (K, J) 是展开图的固定网格坐标，曲面沿 X 方向（列号 I）鼓起",
              ),
              correct: true,
              feedback: t(
                "Spot on! Watch the white cut line on the axial CT slice bow sideways while K and J stay pinned. Also remember: stretching a curved patch onto uniform (K, J) pixels distorts area—always use the voxel table for volumes, and note that multiple crossings of one vessel edge still count as 1 crossed edge.",
                "非常精准！看着轴位 CT 上那条白线横向弯出去，而 K 和 J 稳稳钉在原地。另外记住：铺平弯曲曲面会拉伸面积比例，比体积请回体素统计表；同一条血管边反复进出切面多次，跨界边仍只计 1 次。",
              ),
            },
            {
              label: t(
                "B. All three K, J, and I change equally",
                "B. K、J、I 三个下标都会一起改变",
              ),
              correct: false,
              feedback: t(
                "Because the unfold map is parameterized directly by (K, J), switching height fields X(K, J) only shifts the returned column I!",
                "展开图的纵横轴本身就是 (K, J)，切换曲面高度场只改变函数返回的列号 I！",
              ),
            },
          ],
        }) +
        callout(
          "try",
          t(
            "Test the three-way link & distance channels on the right",
            "一键测试右侧展开图通道与镜像",
          ),
          `<div class="z2h-chip-row">${chip(
            t("Lesion distance", "看病灶距离图"),
            {
              channel: 2,
            },
          )}${chip(t("Portal (PV) distance", "看门静脉距离图"), {
            channel: 3,
          })}${chip(t("Hepatic (HV) distance", "看肝静脉距离图"), {
            channel: 4,
          })}${chip(t("Compare Plane cut", "切到平面展开图"), {
            plan: 1,
          })}${chip(t("Compare Bézier cut", "切到曲面展开图"), {
            plan: 3,
          })}</div>`,
        ) +
        reproLink()
      );

    case "synthesis":
      return (
        brief({
          time: t(
            "~6 min · End-to-end research audit",
            "约 6 分钟 · 全链路病例复核审计",
          ),
          level: t(
            "Printable 1-page review + JSON export",
            "导出可审计一页报告与 JSON",
          ),
          goals: [
            t(
              "Defeat hindsight bias by ranking resection plans BEFORE inspecting the summary table.",
              "先写下自己的预测排序再看汇总表，克服「事后诸葛亮」偏差。",
            ),
            t(
              "Audit mask provenance cleanly: know which numbers come from automatic AI predictions vs expert reference masks.",
              "理清上游证据链：分清哪些数字是自动模型评测，哪些下游几何计算使用的是专家参考掩膜。",
            ),
            t(
              "Spot the classic double-counting trap when reporting uncertain PV and HV territory volumes.",
              "避开报告里最容易犯的重复计数坑：绝不把门静脉未知区和肝静脉未知区直接相加！",
            ),
          ],
        }) +
        `<h3>${t("1. Predict first, then trace the entire provenance chain", "一、先写预测防事后诸葛亮，再沿着证据链往回查")}</h3>` +
        `<p>${t(
          "On Case 01, pause before scrolling down to the right-hand summary table: predict which of the four plans retains the most liver, then click <b>Sphere</b> and <b>S5–8</b>. Now flip your primary criterion to <b>Target left (retained lesions)</b>—does your ranking reverse? Next, audit upstream provenance: the top table grades automatic models 008 and 591 (Dice, HD95, FP), while the resection plans below run strictly on <b>expert reference masks</b> and the reference-adjusted segment map. If you swapped in a raw AI mask upstream, every single downstream volume, distance, and crossed-edge count would have to be recomputed from scratch!",
          "在病例 01 上，先别急着看右侧底部的汇总表——心里排个序，哪套方案保肝最多？点一下<b>球体</b>和 <b>S5–8</b> 验证完后，再把目光转到<b>保留侧病灶</b>那一列：原先的排名是不是瞬间翻转了？紧接着查一遍上游出身：顶部的 Dice/HD95 评的是自动模型 008 和 591，而下方四套切除几何算的却是<b>专家参考掩膜</b>——一旦把上游掩膜换成自动预测，整条下游证据链（体积、跨界边、距离图）全都要推倒重算！",
        )}</p>` +
        predict({
          id: "synthesis-double-count",
          prompt: t(
            "In the right-hand Research Review table, suppose PV Unknown territory is 18 mL and HV Unknown territory is 22 mL. Can you add them together and report '40 mL of uncertain liver tissue'?",
            "看右侧研究复核表：假设门静脉（PV）未知区是 18 mL，肝静脉（HV）未知区是 22 mL。能直接相加写成「共有 40 mL 归属不明的肝组织」吗？",
          ),
          options: [
            {
              label: t(
                "A. No—PV and HV are two independent overlays on the same liver; a voxel can be uncertain in BOTH layers, so adding them double-counts overlap",
                "A. 不能——PV 和 HV 是叠在同一颗肝脏上的两层独立分区，同一块组织可能在两层都未知，直接相加会重复计算",
              ),
              correct: true,
              feedback: t(
                "Sharp catch! Always report PV-unknown and HV-unknown on separate rows (or compute their 3D union if you ever need a combined figure). Similarly, check both whole-liver % and lesion-excluded non-tumor % on the same plan!",
                "极其敏锐！两套系统的未知体积必须分行汇报；如果要算合并未知量，必须回到三维体素取并集。同理，同一方案也要把「占全肝比例」和「扣病灶后比例」分开看清分母。",
              ),
            },
            {
              label: t(
                "B. Yes—PV and HV are separate vascular trees so their unknown regions never intersect",
                "B. 能——门静脉和肝静脉是两套不同血管，未知区不可能相交",
              ),
              correct: false,
              feedback: t(
                "The blood vessels are separate trees, but their Voronoi territories both cover the exact same shared liver parenchyma—so uncertain patches in PV and HV readily overlap!",
                "血管树本身分开，但两者的供区/引流区都铺满同一颗肝实质，所以两层的未知区域完全可能重叠在同一块肝组织上！",
              ),
            },
          ],
        }) +
        callout(
          "try",
          t(
            "Compare the two extremes & export your auditable review",
            "对比两个极端方案并导出可复算报告",
          ),
          `<p>${t(
            "Hand your printed 1-page summary and exported JSON to a second reader so they can independently verify case ID, mask provenance, grid spacing, excluded tumor union, and crossed edges. Remember: TCIA's retrospective remnant is a geometric reference only—functional reserve, collateral drainage, arterial anatomy, and bile ducts remain unmeasured here.",
            "把底部打印的一页对照表和导出的 JSON 交给另一位同事复核，让他核对病例号、掩膜来源、网格间距与跨界边。记住：TCIA 回顾性保留区只作几何参考，肝功能储备、替代引流、动脉与胆道仍属未知。",
          )}</p><div class="z2h-chip-row">${chip(
            t("Inspect Sphere plan", "查看球体局部方案"),
            {
              plan: 2,
            },
          )}${chip(t("Inspect S5–8 plan", "查看 S5–8 右半肝方案"), {
            plan: 0,
          })}</div>`,
        ) +
        reproLink()
      );

    case "split":
      return (
        brief({
          time: t(
            "~8 min · Feature engineering & abstention",
            "约 8 分钟 · 几何特征分类与留空策略",
          ),
          level: t(
            "Interactive PV/HV disagreement viewer sync",
            "联动右侧分歧视图与高误差层",
          ),
          goals: [
            t(
              "Build a 2nd-stage voxel classifier from scratch using local 3D geometry (HU, relative position, 12-NN & 96-NN spread and tube direction).",
              "不靠玄学，亲手用局部三维几何特征（HU、相对位置、12/96 近邻亮度分布与管轴方向）把两套静脉拆开。",
            ),
            t(
              "Understand selective abstention (leaving voxels 'Unknown' below 0.60 vote confidence) and why Stage-1 misses cap Stage-2 forever.",
              "理解「置信度不够 0.60 就坦白留空」的克制设计，以及为什么第一步漏掉的血管第二步永远救不回来。",
            ),
            t(
              "Explain how Case 02 HV achieves 0.96 centerline precision yet only 0.34 recall—and verify strict train/test leakage hygiene.",
              "换分母看透病例 02 肝静脉「精度 0.96、召回 0.34」的巨大反差，并学会审计数据泄漏。",
            ),
          ],
        }) +
        `<h3>${t("1. Turn every candidate vessel voxel into a geometric feature vector", "一、第一步漏掉的永远进不了第二步；剩下的点怎么拆？")}</h3>` +
        `<p>${t(
          "Model 008 writes a <code>1</code> wherever it sees <em>any</em> vessel—it never tells Portal (PV) from Hepatic (HV). Notice the hard cascade ceiling first: any branch missed in Stage 1 is permanently unreachable in Stage 2. For every predicted vessel voxel that survives, how can a classifier guess PV vs HV without peeking at reference labels? We turn each voxel into a compact physical feature vector available straight from the CT + combined mask: its <b>HU value</b>, its <b>3D position relative to the vessel cloud median</b> (hepatic veins fan down from the top IVC; portal veins enter centrally from the hilum!), plus the <b>brightness, spread, and principal tube direction</b> across its nearest <b>12</b> and <b>96</b> predicted vessel neighbors in millimeters.",
          "008 在某个格子里写下 1，只说明这里大概率是血管，没说它姓门还是姓肝。先认清级联天花板：第一步漏掉的血管，第二步神仙也救不回来。对留下的候选点，在不偷看参考答案的前提下，我们从 CT 和合并掩膜里提取一串纯几何特征：该点 <b>HU 亮度</b>、<b>相对血管质心的三维位置</b>（肝静脉从顶部下腔静脉往下散开，门静脉从中部肝门进入！），以及最近 <b>12 个</b>和 <b>96 个</b>预测血管邻居（按毫米距离）的亮度均值、分散程度与主轴走向。",
        )}</p>` +
        `<h3>${t("2. Train 64 ExtraTrees, allow abstention, and audit for leakage", "二、64 棵随机树投票 + 允许留空 + 严防数据泄漏")}</h3>` +
        `<p>${t(
          "We train <b>64 randomized decision trees (ExtraTrees)</b> on <b>40 separate patients</b> (≤ 1,500 labeled voxels per class per subject), keeping all <b>10 teaching cases strictly held out</b>. At inference, the classifier receives ONLY the CT and combined 008 mask—the reference liver is touched solely at scoring time. Crucially, if neither PV nor HV wins at least <b>60%</b> of the 64 tree votes, the model refuses to bluff and marks that voxel <b>Unknown (yellow)</b>. Across the 10 held-out scans, mean Dice reaches <b>0.528 (PV)</b> and <b>0.511 (HV)</b>—promising as a baseline, yet still too uncertain to replace expert labels in our earlier surgical graph lessons!",
          "我们在<b>另外 40 名患者</b>上训练 64 棵随机决策树（ExtraTrees，每例每类最多采 1,500 点），把十个教学病例<b>严格隔绝在训练集之外</b>；推理只输入 CT 和合并血管预测，评分显示时才套参考肝。更关键的是克制设计：如果 PV 和 HV 票数都没过 <b>0.60</b>，宁可标成黄色<b>未知</b>也不硬蒙！十例独立测试平均 Dice 为门静脉 <b>0.528</b>、肝静脉 <b>0.511</b>——足以说明思路可行，但也诚实解释了为什么前面图实验仍继续使用参考血管。",
        )}</p>` +
        predict({
          id: "split-prec-recall",
          prompt: t(
            "In Case 02, hepatic vein centerline precision is ~0.96 while centerline recall is only ~0.34. How can a model be 96% precise yet miss two-thirds of the tree?",
            "病例 02 的肝静脉中心线精度高达 ~0.96，召回却只有 ~0.34。为什么能同时出现「几乎百发百中」和「漏掉三分之二」？",
          ),
          options: [
            {
              label: t(
                "A. They swap denominators: predicting just one short, dead-accurate trunk puts 96% of predicted skeleton inside truth (high precision) while covering only 34% of the true tree (low recall)",
                "A. 两者换了分母：只要画准一小截粗主干、其余全不敢画，预测骨架 96% 都落对（高精度），却只覆盖了参考全树的 34%（低召回）",
              ),
              correct: true,
              feedback: t(
                "Crystal clear! Precision asks 'of what I predicted, how much is right?'; Recall asks 'of what truly exists, how much did I catch?'. That is why reporting precision alone can make a timid model look near-perfect!",
                "非常通透！精度问「我画出来的对了几成」，召回问「真实存在的我抓了几成」。只报精度能让一个极其保守的模型看起来近乎满分！",
              ),
            },
            {
              label: t(
                "B. That is mathematically impossible—precision and recall must stay close to each other",
                "B. 数学上不可能——精度和召回应该大致相等",
              ),
              correct: false,
              feedback: t(
                "Whenever a model abstains aggressively or Stage 1 misses peripheral branches, precision can soar near 1.0 while recall stays tiny!",
                "只要模型非常保守（大量留空）或第一步漏掉大批细支，高精度配低召回就会立刻出现！",
              ),
            },
          ],
        }) +
        callout(
          "try",
          t(
            "Inspect PV/HV predictions & yellow abstentions on the right",
            "一键在右侧查看预测、分歧与黄色不确定点",
          ),
          `<div class="z2h-chip-row">${chip(
            t("Auto PV / HV", "看自动分离预测"),
            {
              view: "auto",
            },
          )}${chip(
            t("Disagreements view", "切分歧视图（紫=分错，黄=不确定）"),
            {
              view: "diff",
            },
          )}${chip(t("Jump to peak errors", "直跳分歧最多层"), {
            peak: true,
          })}${chip(t("Raw CT", "切纯灰度对比"), { view: "raw" })}</div>`,
        ) +
        reproLink()
      );

    case "clicks":
      return (
        brief({
          time: t(
            "~7 min · Interactive AI under a 2-click budget",
            "约 7 分钟 · 两击交互式修正实验",
          ),
          level: t(
            "Blind human click studio + nnInteractive v2.0 replay",
            "亲手盲点两下 + 揭晓真实模型轨迹",
          ),
          goals: [
            t(
              "Experience interactive segmentation under a strict 2-click budget before revealing ground truth.",
              "在揭晓参考答案前，亲手在蓝色的 008 预测上只给两次正/负提示，体会人机协作修正。",
            ),
            t(
              "Understand how a deterministic robotic simulator generates reproducible clicks via XOR + 3D distance transform.",
              "看懂确定性模拟器怎样用「异或最大错团 + 距离变换最远中心点」实现可完全复现的点击基准。",
            ),
            t(
              "Learn from Case 01's shocking non-monotonic dip (0.472 → 0.124 → 0.612) why you must ALWAYS log intermediate states.",
              "从病例 01 令人意外的过山车轨迹（0.472 → 0.124 → 0.612）吸取教训：绝不要只存最终分数而隐藏中间崩塌！",
            ),
          ],
        }) +
        `<h3>${t("1. First, test yourself blindly with just two clicks", "一、先给自己严格限额：只点两次，别偷看答案")}</h3>` +
        `<p>${t(
          "Look at the blue <code>008</code> prediction on the right. Toggle the mask off to read the clean grayscale CT, spot the most suspicious missed edge or false blob, and place at most <b>2 clicks</b>: a green <b>Include (+)</b> point asks the model to add tissue; a red <b>Exclude (−)</b> point asks it to carve tissue out. Export your JSON <em>before</em> hitting Reveal—it saves click sign, elapsed time, and native CT voxel coordinates so you can replay your own blinded prompts locally with <code>nnInteractive v2.0</code>. Remember: clicking again after seeing the answer is no longer blinded human performance!",
          "从右侧蓝色的 <code>008</code> 初始预测出发，先隐藏掩膜看纯灰度 CT，找一处最可疑的漏检或假阳性边界，最多点 <b>2 次</b>：<b>添加 (+)</b> 告诉模型把这里补进来，<b>排除 (−)</b> 让它把这里剔出去。揭晓前记得先点「导出提示点」保存你的真实盲读 JSON（含正负号、耗时和原始网格坐标）——看过参考答案再重来，就不能算盲读人类表现了！",
        )}</p>` +
        `<h3>${t("2. Building a reproducible robotic opponent", "二、怎样设计一个「别人能 100% 复现」的模拟点击对手？")}</h3>` +
        `<p>${t(
          "To benchmark <code>nnInteractive v2.0</code> fairly without human randomness, we build a deterministic simulator that sees both prediction and reference: (1) take <code>XOR(pred, ref)</code> to isolate every error voxel; (2) pick the <b>largest 3D connected error component</b>; (3) run a physical millimeter distance transform inside that error blob and click the voxel <b>farthest from its boundary</b> (dead center of the worst mistake!). Missing tissue gets a <code>+</code> click; extra tissue gets a <code>−</code> click. Run inference once, recompute the new error, and repeat for Click 2.",
          "为了排除人类手抖的随机性、做出可复现基准，模拟器按一套冷酷确定的规则出牌：① 取预测与参考的<b>异或</b>找出全部错格；② 锁定最大的三维错误连通团；③ 对这团错误做物理毫米距离变换，精准点在离错误边界<b>最远的中心点</b>（漏掉给 <code>+</code>，多出给 <code>−</code>）；④ 跑完一次模型推理，重算最新误差，再点第二下。",
        )}</p>` +
        predict({
          id: "clicks-nonmonotonic",
          prompt: t(
            "On Case 01, initial 008 Dice is 0.472. The robotic simulator places Click 1 as a negative (−) click inside an extra false region. Before hitting 'Reveal simulation' on the right, predict what happens to Dice right after Click 1!",
            "在病例 01 上，008 初始 Dice 是 0.472。模拟器第一下给了一个精准的排除负点（−）去删掉多报区域。先别点右侧「揭晓」，猜猜第一下跑完 Dice 会怎么变？",
          ),
          options: [
            {
              label: t(
                "A. It plunges sharply (0.472 → 0.124!) before Click 2 rescues it to 0.612—one local click can ripple across the entire 3D patch",
                "A. 竟然暴跌（0.472 → 0.124！），直到第二下才拉回到 0.612——一个局部负点可能连锁掀翻整块预测",
              ),
              correct: true,
              feedback: t(
                "What a lesson! Interactive neural networks process clicks across a global 3D receptive field, so one negative prompt can accidentally suppress valid nearby lesions too. If you only saved the final 0.612 score, you would completely hide a dangerous intermediate collapse!",
                "太经典的真实教训！交互式神经网络在整块三维感受野里消化提示点，一个局部负点可能顺带把附近对的病灶也给误杀了。如果论文只报最终的 0.612，就会彻底遮住第一步的惊险翻车！",
              ),
            },
            {
              label: t(
                "B. Every accurate prompt guarantees Dice climbs monotonically (Step 0 < Step 1 < Step 2)",
                "B. 只要点得准，每增加一次提示 Dice 必然单调上升",
              ),
              correct: false,
              feedback: t(
                "Hit 'Reveal simulation' on the right (Case 01) and see it with your own eyes: 0.472 → 0.124 → 0.612! Non-monotonic updates are one of the biggest real-world failure modes in promptable medical AI.",
                "现在点右侧「揭晓模拟提示」亲眼看表：0.472 → 0.124 → 0.612！非单调回退正是交互式医学 AI 实战里最棘手的现象之一。",
              ),
            },
          ],
        }) +
        callout(
          "try",
          t(
            "Quick controls for the right-hand click lab",
            "快捷操作右侧两击实验",
          ),
          `<div class="z2h-chip-row">${chip(
            t("Mode: Include (+)", "切换：添加 +"),
            {
              sign: 1,
            },
          )}${chip(t("Mode: Exclude (−)", "切换：排除 −"), {
            sign: 0,
          })}${chip(t("Toggle 008 overlay", "开关 008 蓝色掩膜"), {
            toggleMask: true,
          })}</div>`,
        ) +
        reproLink()
      );

    case "cohort":
      return (
        brief({
          time: t(
            "~9 min · Clinical statistics & FROC mastery",
            "约 9 分钟 · 197 例配对统计与 FROC 终章",
          ),
          level: t(
            "Interactive Forest Plot + live Bootstrap simulator",
            "含置信区间森林图 + 实时 Bootstrap 抽样演示",
          ),
          goals: [
            t(
              "Understand why paired differences (591 − 008 on the exact same patient) dramatically tighten statistical precision.",
              "看懂为什么要在同一位患者上算配对差值（591 − 008），把病例间难度波动彻底抵消掉。",
            ),
            t(
              "Build patient-level 5,000-resample Bootstrap 95% confidence intervals—and know why resampling individual lesions cheats.",
              "亲手演示按患者重采样的 5,000 轮 Bootstrap 置信区间，明白为什么按病灶拆开抽样会破坏相关性。",
            ),
            t(
              "Catch the 'Missing HD95 n < N' trap caused by empty predictions, read FROC curves, and keep healthy humility about external generalization.",
              "揪出「空预测导致 HD95 样本量 n 缩水」的统计暗坑，读懂 FROC 误报预算曲线与单中心泛化边界。",
            ),
          ],
        }) +
        `<h3>${t("1. Pair every patient, then resample whole slips of paper", "一、先在同一位患者上相减，再把「整行纸条」放回袋子里重抽")}</h3>` +
        `<p>${t(
          "One row equals one patient. Run both 008 and 591 on the exact same native CT and SEG, then subtract <code>591 − 008</code>. Lesion count, slice spacing, and contrast timing cancel out identically on both sides! Now write those 197 patient differences on 197 slips of paper, toss them in a hat, draw 197 slips <em>with replacement</em>, and record their mean. Repeat <b>5,000 times</b> (seed 0), sort the 5,000 means, and keep the middle 95% (2.5th to 97.5th percentiles). Why whole patients instead of individual lesions? Because five lesions inside one patient share the same scanner, contrast phase, and liver cirrhosis—treating them as independent inflates fake certainty!",
          "表格一行就是一名患者：在同一份原始 CT 和参考 SEG 上同时跑 008 和 591，计算配对差值 <code>591 − 008</code>——于是病灶个数、层厚、造影时机这些病例差异在相减时瞬间抵消！接着把 197 个差值写在 197 张纸条上放进帽子，每次有放回地抽满 197 张算平均，重复 <b>5,000 轮</b>（随机种子 0），排序取第 2.5 与 97.5 百分位，就是表里的 95% 置信区间。必须按整位患者抽样——同一人体内的多颗病灶共享同一套扫描与肝硬化背景，拆开抽会虚报统计把握！",
        )}</p>` +
        cohortBootstrapLab() +
        `<h3>${t("2. Catch the invisible bias: why does HD95's sample size n shrink?", "二、最容易骗过审稿人的坑：为什么 HD95 那一行的 n 比病例总数小？")}</h3>` +
        `<p>${t(
          "Look closely at the <code>Empty 008 / 591</code> card on the right, then compare column <code>n</code> in the <b>Dice</b> row versus the <b>HD95 mm</b> row. Whenever a model outputs a completely <b>empty mask</b> on a tumor-positive patient, Dice cleanly scores <code>0.000</code> and every lesion counts as missed. Yet an empty mask has <b>no predicted boundary</b>—so nearest-boundary distance (HD95) and surface Dice are mathematically <em>undefined</em>! They can only be paired over patients where BOTH models predicted at least one voxel. Always check <code>n</code> alongside the mean!",
          "盯住右侧「空预测 008 / 591」卡片，再对照表格里 <b>Dice</b> 行和 <b>HD95 mm</b> 行的样本数 <code>n</code>！当模型在阳性病例上输出全空掩膜时，Dice 老老实实记 0 分、所有病灶记漏检；可全空掩膜根本没有「预测边界」，最近边界距离 HD95 在数学上<b>没有定义</b>！所以 HD95 和表面 Dice 只能在两边都非空的病例上配对——不先看 <code>n</code> 就看均值，极易被误导！",
        )}</p>` +
        predict({
          id: "cohort-hd95-empty",
          prompt: t(
            "Model A outputs empty masks on the 15 hardest scans (scoring 0 Dice on all 15), while Model B bravely tries on all 197 scans and gets noisy 25 mm boundaries on those 15 hard scans. If a paper compares each model's mean HD95 only over its own non-empty cases without showing n, what deceptive illusion appears?",
            "模型 A 在最难的 15 例上直接交白卷（空预测，Dice 全为 0），模型 B 在全部 197 例上都努力预测、但在那 15 例难题上边界偏了 25 mm。如果只对各自非空病例算平均 HD95 且不报样本数 n，会出现什么荒唐假象？",
          ),
          options: [
            {
              label: t(
                "A. Model A can look artificially BETTER (lower mean HD95) simply because its 15 total failures were silently dropped from the average!",
                "A. 模型 A 的平均 HD95 反而可能看起来更低（更好）——仅仅因为它交白卷的那 15 次彻底失败被悄悄踢出了分母！",
              ),
              correct: true,
              feedback: t(
                "Bingo! That is why our cohort table pairs HD95 strictly over the shared non-empty intersection AND prints both n and Empty counts prominently right above the table.",
                "一语道破！这正是本表强制在「两边均非空」的交集上配对算 HD95，并且把 n 和空预测数放在最醒目位置的根本原因。",
              ),
            },
            {
              label: t(
                "B. Empty predictions automatically get assigned HD95 = 0 mm",
                "B. 空预测会自动记成 HD95 = 0 mm",
              ),
              correct: false,
              feedback: t(
                "Assigning 0 mm to a total miss would be even worse! An empty prediction has an undefined boundary distance and must be tracked explicitly via Empty count and paired n.",
                "把整例漏检记成 0 mm 误差会更荒谬！空预测的边界距离本身无定义，必须通过空预测计数和配对 n 显式披露。",
              ),
            },
          ],
        }) +
        `<h3>${t("3. Two controls, equivalent diameters, and one open scientific question", "三、两个滑块、等效直径，以及最后追问一句")}</h3>` +
        `<p>${t(
          "On the right, the <b>IoU buttons</b> change what counts as a hit, whereas the <b>Minimum candidate volume slider</b> sweeps the <b>FROC curve</b> (fixing IoU at 0.10 while discarding predicted blobs smaller than the cutoff): X-axis = unmatched false positives per patient, Y-axis = recall across all reference components. Try tuning both models under <code>≤ 1 extra prediction/case</code> and compare recall! For the size table, equivalent sphere diameter converts volume <code>V</code> (mL) via <code>(6000 V / π)^(1/3)</code>—so <code>0.524 mL ≈ 10 mm</code> (remembering that thin elongated shapes share the same volume bin as spheres).",
          "右侧上方 <b>IoU 按钮</b>改的是命中门槛；下方<b>候选最小体积滑块</b>则固定 IoU=0.10、过滤掉小于阈值的预测连通域来扫描 <b>FROC 曲线</b>：横轴是每例多报数，纵轴是参考连通域召回率——试着把两套模型都压到「每例多报 ≤ 1 个」再比召回！下方的尺寸分组把体积 <code>V</code>（mL）按等体积球反推直径 <code>(6000 V / π)^(1/3)</code>（<code>0.524 mL ≈ 10 mm</code>），细长目标与圆球只要等体积就会落在同一档。",
        )}</p>` +
        callout(
          "try",
          t(
            "Explore subgroups on the right-hand 197-case benchmark",
            "一键切换右侧 197 例队列分组",
          ),
          `<div class="z2h-chip-row">${chip(t("All 197 scans", "全部 197 例"), {
            subset: "all",
          })}${chip(t("Course 10 scans", "回到教学 10 例核对 E01"), {
            subset: "ten",
          })}${chip(t("Thin slice (≤2 mm)", "薄层扫描 (≤2 mm)"), {
            subset: "thin",
          })}${chip(t("Thick slice (>2 mm)", "厚层扫描 (>2 mm)"), {
            subset: "thick",
          })}</div>`,
        ) +
        callout(
          "warning",
          t(
            "Leave one honest question open (Zero → Hero)",
            "Zero to Hero 的最后一课：永远留一句诚实的追问",
          ),
          `<p>${t(
            "This FROC curve uses candidate volume as a proxy score (neither model outputs calibrated lesion probabilities), each task runs its own default cropping pipeline, and all 197 scans come from one selected surgical cohort. Even a razor-tight 95% confidence interval inside one hospital can never guarantee how a model behaves at a brand-new institution with different scanners, protocols, and disease prevalence. Real scientific rigor begins right where the table ends.",
            "这条 FROC 曲线用体积代替候选置信度（两套掩膜都没提供校准概率），各自采用默认裁剪流程，而且 197 例全部来自同一机构筛选后的手术队列。哪怕单中心内部 95% 置信区间再窄，也无法自动证明模型换到另一家医院、另一台机器、另一群患者身上同样稳健——真正的科学严谨，恰恰从看懂表格的边界开始。",
          )}</p>`,
        ) +
        reproLink()
      );

    default:
      return null;
  }
}
