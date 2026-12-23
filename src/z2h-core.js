import { t } from "./common.js";
import {
  brief,
  figure,
  callout,
  chip,
  term,
  predict,
  underHood,
  recipe,
} from "./pedagogy.js";
import {
  huWindowLab,
  unetArchLab,
  metricSandboxLab,
  veinSpacingChartLab,
} from "./microviz.js";

export const CORE_INTROS = {
  slicer: () =>
    t(
      "Open an abdominal CT for the first time and it looks like murky gray fog. Yet a radiologist spots portal veins and tumors in seconds. The secret is that a CT scan is not a photograph—it is a 3D spreadsheet of X-ray attenuation numbers. Let's unpack those numbers from scratch, build CT windowing by hand, and train your eyes to read 3D vessels across 2D slices.",
      "第一次打开腹部 CT，屏幕上往往只有一团灰雾——医生为什么扫一眼就能认出门静脉和病灶？秘密在于：CT 根本不是「照片」，而是一本记录 X 光衰减的三维数字账本。这一课，我们从零拆懂 CT 里的真实数字、亲手调出窗宽窗位，再练出透过二维切片看穿三维血管的直觉。",
    ),
  lesions: () =>
    t(
      "Hand an abdominal CT to TotalSegmentator and within minutes you get a shiny 3D tumor mask and a headline Dice score. Tempting to trust it, right? Not so fast. One huge lesion can inflate overall Dice above 0.85 while the model silently misses an entire small metastasis right next door. Let's inspect predictions lesion by lesion.",
      "把腹部 CT 交给 TotalSegmentator，几分钟就能拿到一份漂亮的肿瘤掩膜和一个总体 Dice 分数。能直接放心用吗？还真不行——一颗大病灶就能把总体 Dice 拉到 0.85 以上，同时模型悄悄漏掉旁边一整颗小转移灶。这一课，我们学会按「逐灶视角」抓出 AI 的漏网之鱼。",
    ),
  reconstruct: () =>
    t(
      "Looking at 120 gray axial slices one by one builds local detail, but surgeons need to see how the portal and hepatic trees interlace in 3D space. Here we walk through how a blocky 0/1 voxel mask turns into a smooth triangulated 3D surface—and why you should NEVER measure volume on that smoothed mesh.",
      "一层层翻看 120 张轴位 CT 能看清局部，但手术前必须一眼看清门静脉和肝静脉在三维空间里怎样交错缠绕。这一课我们拆解「方格掩膜 → 光滑三维网格」的完整管线，并搞懂一个关键反直觉：为什么网格越好看，越不能拿它算体积。",
    ),
  network: () =>
    t(
      "Medical segmentation AI is often presented like a magic box: CT goes in, mask comes out. Yet nnU-Net dominates medical imaging precisely because it avoids magic—almost every number in its architecture is forced by GPU memory arithmetic, 3D scale trade-offs, and human anatomical asymmetry. Let's open up the 3D PlainConvUNet behind models 008 and 570 and see why every piece exists.",
      "医学分割 AI 常被讲成一个黑盒：把 CT 扔进去，掩膜就吐出来了。但 nnU-Net 之所以长期霸榜，恰恰因为它不玩魔术——架构里的几乎每一个数字，都是被显存账本、三维尺度权衡与人体解剖不对称性硬生生逼出来的。这一课，我们亲手拆开 008（血管/病灶）和 570（八肝段）背后的 3D PlainConvUNet，看懂每个设计为什么非这样不可。",
    ),
  segments: () =>
    t(
      "From the outside, the liver looks like one continuous reddish-brown organ. Internally, it is wired like an 8-apartment building: each Couinaud segment has its own portal supply and venous boundary, letting surgeons remove one apartment without cutting off the rest. Let's inspect all eight segments—and see how our model handles unlabeled boundary voxels.",
      "从外表看，肝脏是一整块平滑的红褐色器官；但切开血管一看，它更像一栋 8 户独立水电的公寓——每个 Couinaud 肝段都有独立的门静脉供血与肝静脉界墙，这正是局部切肝而保住其余肝组织的前提。这一课我们逐段认清八肝段，也拆清模型怎么处理边缘漏标体素。",
    ),
  plan: () =>
    t(
      "Liver surgery lives on a razor's edge between two opposing goals: remove every lesion cleanly, yet leave enough healthy liver behind so the patient survives. Let's simulate segment resections in 3D, derive the lesion-excluded remnant fraction from scratch, and compare geometric cuts against a real retrospective clinical remnant.",
      "肝切除手术始终走在一根钢丝上：既要把病灶切干净，又要留下足够多健康肝组织维持生命。这一课我们在三维里亲手演练肝段切除，从零推导出「扣瘤后残肝比例」，并把按段几何推演与真实的回顾性术后保留区正面对比。",
    ),
  compare: () =>
    t(
      "Two AI models can look almost identical on one summary number while behaving wildly differently on a real scan. Volume overlap (Dice) tells you whether the bulk matches; boundary distance (HD95) hunts down the single farthest mistake. Let's break both metrics on an 8×8 pixel board before auditing real 3D liver errors.",
      "两套 AI 模型的某项指标看似差不多，放回 CT 原图上却可能天差地别。Dice 看的是「大块头重合了多少」，HD95 盯的则是「偏得最离谱的那一小块边界有多远」。我们先在一张 8×8 像素画板上亲手把两个指标玩穿，再去右侧核对真实三维重建误差。",
    ),
  veins: () =>
    t(
      "Blood vessels break standard segmentation metrics. Thick central trunks make up the lion's share of vessel voxels—so a model can lose every 1.5 mm peripheral branch and still collect a respectable Dice score. Enter centerline Dice (clDice), our ten-case audit across slice thicknesses, and two experiments testing whether simple post-processing can rescue missing branches.",
      "细长分叉的血管是普通体积指标的「照妖镜」：粗壮主干占掉绝大部分体素，模型哪怕把外周所有 < 2 mm 的细支全漏掉，体积 Dice 依然看着不差。这一课我们从零引出中心线指标 clDice，横向比较十例不同层厚扫描，并实测两种后处理思路到底能不能救回细血管。",
    ),
};

function slicerLesson() {
  const voxelTerm = term(
    "voxel",
    t("voxel", "体素（Voxel）"),
    t("Voxel = 3D pixel", "体素 = 三维像素"),
    t(
      "A tiny 3D rectangular brick in a CT volume. Unlike a flat 2D square pixel, a voxel has physical width, height, and slice thickness in millimeters.",
      "三维 CT 里的最小立方格子。和平面照片的像素不同，每个体素都有真实的物理长、宽和层厚（单位毫米），把它们乘起来就能算出器官体积。",
    ),
  );
  const huTerm = term(
    "hu",
    t("Hounsfield Units (HU)", "亨氏单位（HU）"),
    t("Hounsfield Unit (HU)", "亨氏单位（Hounsfield Unit）"),
    t(
      "A standardized physical scale for X-ray attenuation: pure water is fixed at 0 HU and air at −1000 HU, so a liver at +60 HU means the same physical density on any calibrated CT scanner.",
      "用来度量组织吸收 X 光强弱的统一物理标尺：纯水定死为 0 HU，空气为 −1000 HU。只要机器校准过，+60 HU 在任何医院的 CT 上都代表近似的软组织密度。",
    ),
  );
  const dicomTerm = term(
    "dicom",
    t("DICOM", "DICOM"),
    t("DICOM (.dcm)", "DICOM 医学影像标准格式"),
    t(
      "The clinical file format for CT scans. Beyond the raw pixel grid, every slice header stores physical coordinates, slice spacing, and the slope/intercept needed to recover true HU values.",
      "医院 CT 的标准存储格式。除像素阵列外，每一层文件头都记录了空间坐标、物理层距，以及把原始整数换算成真实 HU 值的斜率与截距。",
    ),
  );

  return (
    brief({
      time: t("~8 min · Zero prerequisites", "约 8 分钟 · 零基础入门"),
      level: t(
        "2 interactive labs · First principles",
        "含 2 个交互实验 · 第一性原理",
      ),
      goals: [
        t(
          "Understand why a CT scan is a 3D array of physical HU numbers, not an 8-bit grayscale photo.",
          "看透 CT 的本质：它不是 8 位灰度照片，而是记录物理密度（HU）的三维数组。",
        ),
        t(
          "Derive and play with Window Width / Window Level (WW / WL) to see why 360 / 75 makes liver vessels pop.",
          "亲手推演并拖动窗宽窗位（WW / WL），明白为什么 360 / 75 能把肝内血管从灰雾里「拎出来」。",
        ),
        t(
          "Build the mental model for tracing 3D branching vessels across 2D axial slices—and verify it on a real TCIA liver case.",
          "建立从连续二维切片脑补三维分叉血管的直觉，并在右侧真实病例 01 上亲手核对。",
        ),
      ],
    }) +
    `<h3>${t("1. A CT scan is not a photo — it is a 3D ledger of density", "一、CT 不是照片，是一摞「三维数字方格纸」")}</h3>` +
    `<p>${t(
      `If you open a regular JPEG, each pixel stores a color from 0 to 255. A CT scan works completely differently. Think of it as hundreds of transparent graph-paper sheets stacked from feet to head. Every tiny 3D cell—called a ${voxelTerm}—holds a single physical measurement in ${huTerm}: how strongly that sliver of tissue blocks X-rays.`,
      `打开一张普通手机照片，每个像素存的是 0 到 255 的亮度。但 CT 完全不同。你可以把它想象成几百张从脚底摞到头顶的透明方格纸：每一个三维小格子——叫做 ${voxelTerm}——里写着一个以 ${huTerm} 为单位的物理数字，代表「这一小块组织有多挡 X 光」。`,
    )}</p>` +
    callout(
      "intuition",
      t("Mental model · The HU ruler", "直觉标尺 · 记住这几个锚点"),
      `<p>${t(
        "The HU scale is anchored to two everyday substances: <b>air is −1,000 HU</b> (X-rays pass straight through) and <b>pure water is 0 HU</b>. Everything inside your abdomen sits along this single number line: aerated lung around <b>−700</b>, fat around <b>−100</b>, normal liver parenchyma around <b>+50 to +70</b>, contrast-filled blood vessels around <b>+130 to +250</b>, and dense spine bone above <b>+400 HU</b>.",
        "HU 标尺靠两个日常锚点定死：<b>空气是 −1,000 HU</b>（X 光畅通无阻），<b>纯水是 0 HU</b>。腹腔里所有组织都排在这根数轴上：含气肺约 <b>−700</b>，脂肪约 <b>−100</b>，正常肝实质挤在 <b>+50 ~ +70</b>，打了造影剂的血管在 <b>+130 ~ +250</b>，而脊柱皮质骨高高挂在 <b>+400 HU</b> 以上。",
      )}</p>`,
    ) +
    `<h3>${t("2. Why everything looks like flat gray mush without windowing", "二、4,000 级数字硬塞进 256 级灰：为什么要「调窗」？")}</h3>` +
    `<p>${t(
      "Here is the bottleneck you hit immediately: a CT scanner easily spans ~4,000 HU levels (from −1,000 to +3,000), while a screen—and your eye—can only resolve roughly 256 shades of gray. If you stretch the entire range linearly onto 0–255, every gray step swallows ~16 HU. A normal liver (+60 HU) and a subtle metastasis (+35 HU) end up less than two gray levels apart. They fuse into indistinguishable fog.",
      "马上就会撞上一个硬件和生理瓶颈：CT 数值横跨约 4,000 级（−1,000 到 +3,000 HU），但你的显示器和人眼只能分辨大约 256 级灰（0 到 255）。如果老老实实把 4,000 级均匀压缩进 256 级，每一级灰要硬吞 16 个 HU——结果正常肝实质（+60 HU）和一个偏暗的转移灶（+35 HU）在屏幕上只差不到两级灰，人眼根本分不出来。",
    )}</p>` +
    `<p>${t(
      "Radiologists solve this with a brutally simple trick called <b>windowing</b>. Instead of showing the whole number line, you aim a narrow spotlight using just two numbers: <b>Window Level (WL)</b> picks the center HU that maps to mid-gray, and <b>Window Width (WW)</b> sets how wide the ramp opens. Anything below <code>WL − WW/2</code> is crushed to pure black; anything above <code>WL + WW/2</code> clips to pure white. All 256 shades of gray are now spent exclusively inside your region of interest.",
      "放射科医生的解法简单到惊人——<b>调窗（Windowing）</b>。既然一口气看全段会糊成一团，不如只拿一束手电筒照亮你关心的区间，只需两个数：<b>窗位（WL）</b>决定手电筒对准哪个中心 HU（映射为中灰 128），<b>窗宽（WW）</b>决定光束张开多宽。低于 <code>WL − WW/2</code> 的全部压成纯黑，高于 <code>WL + WW/2</code> 的全部爆成纯白——于是全部 256 级灰度的「预算」，一分不剩地花在了你真正想看的组织上。",
    )}</p>` +
    huWindowLab() +
    callout(
      "try",
      t("Try breaking it right above", "在上面的模拟器里亲手试三下"),
      `<p>${t(
        "1. Click <b>Full range (2000 / 0)</b> — notice how the entire chest soft tissue turns into muddy, low-contrast soup.<br>2. Click <b>Lung (1500 / −600)</b> — tiny branching airways inside the dark lungs suddenly snap into focus, while the liver/heart blows out to solid white.<br>3. Click <b>Liver / Soft tissue (360 / 75)</b> — the lungs drop to pitch black (clipped below −105 HU), spending every shade of gray between −105 and +255 HU so soft tissue and contrast vessels separate cleanly.",
        "1. 点一下<b>全范围线性 (2000 / 0)</b>——整片软组织立刻糊成没有层次的灰汤。<br>2. 切到<b>肺窗 (1500 / −600)</b>——原本漆黑的肺叶里瞬间浮出细腻纹理，但代价是心脏和软组织全爆成了纯白。<br>3. 切回<b>肝脏 / 软组织窗 (360 / 75)</b>——低于 −105 HU 的肺被干脆压黑，256 级灰全部集中在 −105 到 +255 HU，实质和增强血管瞬间拉开反差。",
      )}</p>`,
    ) +
    underHood({
      title: t(
        "Show the exact 5-line windowing math & NumPy code",
        "展开看：把原始 CT 变成屏幕灰度的 5 行核心代码",
      ),
      tag: "Python · NumPy",
      formula:
        "low = WL − WW / 2   |   gray = round( clip( (HU − low) / WW, 0, 1 ) × 255 )",
      code: `<span class="cm"># 1. Recover physical HU from raw stored DICOM integers</span>
hu = raw_pixels * slope + intercept

<span class="cm"># 2. Map only [WL - WW/2, WL + WW/2] onto [0, 255]</span>
low = wl - ww / <span class="cn">2.0</span>
norm = np.<span class="ck">clip</span>((hu - low) / ww, <span class="cn">0.0</span>, <span class="cn">1.0</span>)
gray_u8 = (norm * <span class="cn">255</span>).<span class="ck">astype</span>(np.uint8)`,
      notes: [
        t(
          "Every case preview in this course (right-hand panel) was pre-rendered with exactly <code>WW = 360, WL = 75</code> for fast browser loading, while all quantitative measurements run on the lossless masks.",
          "右侧浏览器里的十个病例预览，正是用 <code>WW = 360, WL = 75</code> 提前渲染成轻量 WebP 的；而所有体积与距离测量都基于无损原始网格计算。",
        ),
        t(
          "Notice that windowing is purely a <b>display lens</b>—it never mutates the underlying HU numbers stored in the CT volume.",
          "关键直觉：调窗只是戴上不同的「滤镜」，CT 底层存着的真实 HU 数字从来没有被改动过。",
        ),
      ],
    }) +
    `<h3>${t("3. How to see 3D branching vessels inside 2D slices", "三、怎样在二维切片里「脑补」出三维血管？")}</h3>` +
    `<p>${t(
      "Now look over at the real liver CT in the right-hand lab. On any single frozen slice, a contrast-enhanced vein looks like a plain bright circle—almost impossible to tell apart from a tiny calcified speck or bright artifact. That is the #1 rookie trap: <b>staring at one slice</b>.",
      "现在把视线移向右侧真实的病例 01 肝脏 CT。如果你只盯着某一张静止切片看，一根灌满造影剂的静脉看起来不过是个小白圆点——单凭这一帧，很难分清它是血管、钙化点还是伪影。这就是新手阅片最大的坑：<b>盯着单张图死看</b>。",
    )}</p>` +
    `<p>${t(
      "A real vessel is a continuous 3D tree cutting through the stack of slices. As you scroll one slice at a time, its bright cross-section glides smoothly across the liver, stretches into an oval wherever the tube tilts or forks, and splits into two circles right above a bifurcation. A lesion, by contrast, swells out of nowhere, peaks, and disappears without connecting to a trunk.",
      "真正的血管是一棵穿过几十层切片的连续三维树。当你一层一层连续滚动时，它的截面亮点会在画面里平滑游走；遇到斜行或分叉口，圆点会先拉长成椭圆或花生状，紧接着一分为二。相比之下，孤立病灶更像一座悬浮小岛——原地出现、变大、再凭空消失，不连着任何主干。",
    )}</p>` +
    figure({
      src: "./illustrations/ct-slice-vessel.webp",
      alt: t(
        "Diagram showing a 3D Y-shaped vessel cut by three horizontal planes producing a circle, an elongated peanut shape, and two circles on 2D CT slices",
        "三维 Y 形血管被三张水平切片横截，依次在二维 CT 上形成单个圆点、拉长花生形和两个分离圆点的示意图",
      ),
      title: t(
        "From 3D branching tube to 2D axial cross-sections",
        "一图看懂：三维分叉血管怎样「投影」到连续轴位切片",
      ),
      caption: t(
        "Follow the three glass cutting planes from bottom to top: one stem gives a crisp circle; cutting right across the fork stretches it into a peanut shape; slicing above the junction splits it into two separate dots.",
        "从下往上顺着三张水平切面看：底面切过主干是一个亮圆点；中间刚好切过分叉口，截面拉成花生形；顶面同时切到两条子支，变成两个独立圆点。所以阅片的核心口诀只有四个字：连续滚动。",
      ),
      legend: [
        ["#B65B3C", t("3D branching vessel", "三维分叉血管")],
        ["#4ea899", t("Axial CT planes", "水平轴位切面")],
        ["#ffcf4a", t("2D bright cross-sections", "二维切片上的亮斑")],
      ],
    }) +
    predict({
      id: "slicer-vessel",
      prompt: t(
        "As you scroll upward through consecutive liver slices, a small bright dot drifts sideways, briefly stretches into a peanut shape, and then splits into two smaller bright dots. What are you almost certainly looking at?",
        "你一层一层向上翻动肝脏 CT，发现一个亮白小点边移动边拉长成花生状，下一层突然裂成两个小亮点。你看到的十有八九是什么？",
      ),
      options: [
        {
          label: t(
            "A. Two separate spherical lesions that happen to touch each other",
            "A. 两个恰好紧挨在一起的独立球形病灶",
          ),
          correct: false,
          feedback: t(
            "Touching lesions can form a figure-eight on a few slices, but they stay anchored in place and usually appear darker than enhanced liver parenchyma on portal-venous CT—unlike a smoothly drifting bright tube that traces back to a major trunk.",
            "紧挨的病灶确实可能在几层里粘成「8 字形」，但转移灶在门脉期往往比正常肝实质更暗，而且原地生灭、不会像河流一样一路连回大主干。",
          ),
        },
        {
          label: t(
            "B. A 3D contrast-enhanced vessel branching as it rises through the slices",
            "B. 一根在三维空间里向上斜行并发生分叉的增强血管",
          ),
          correct: true,
          feedback: t(
            "Exactly. Continuous drift + elongation + splitting into two daughters is the unmistakable 2D fingerprint of a 3D bifurcation. Radiologists call this 'scrolling the tree'—your brain integrates the Z-axis into 3D.",
            "完全正确！平滑漂移 → 拉长 → 一分为二，正是三维管状分叉在二维切片上的典型指纹。有经验的医生阅片时手指几乎不离滚轮，靠的就是把 Z 轴动态拼接成三维树。",
          ),
        },
        {
          label: t(
            "C. A CT noise artifact caused by choosing too narrow a window width",
            "C. 窗宽设得太窄导致的图像噪点伪影",
          ),
          correct: false,
          feedback: t(
            "Random CT noise flickers unpredictably from one slice to the next—it never marches smoothly across consecutive Z planes and forks into coherent branches.",
            "随机噪声在相邻层之间是毫无规律地乱跳的，绝不会跨越多层平滑位移，更不会工整地分出两条连续分支。",
          ),
        },
      ],
    }) +
    callout(
      "try",
      t(
        "Poke the real TCIA Case 01 on the right",
        "去右侧真实病例 01 上亲手验证",
      ),
      `<p>${t(
        "Use these quick jumps to drive the right-hand CT viewer—first challenge your own eyes in grayscale, then turn on the expert anatomy mask to check your mental 3D map:",
        "点击下方按钮可以直接联动右侧的真实病例 CT：先用纯灰度自己找血管和偏暗病灶，再一键叠上专家标注核对你的眼力：",
      )}</p><div class="z2h-chip-row">${chip(
        t("1. Grayscale at lesion peak", "1. 纯灰度跳到核心层面"),
        { layer: "raw", jump: "tumor" },
      )}${chip(
        t("2. Reveal portal & hepatic veins", "2. 叠上解剖标注核对两套静脉"),
        {
          layer: "reference",
        },
      )}${chip(t("3. Preview Couinaud segments", "3. 预览 Couinaud 八段色块"), {
        layer: "parts",
      })}</div>`,
    ) +
    `<h3>${t("4. Reproducing this locally in 3D Slicer", "四、在自己电脑的 3D Slicer 里动手走一遍")}</h3>` +
    `<p>${t(
      `Everything you just practiced in the browser maps 1-to-1 to <b>3D Slicer</b>, the open-source workstation used across medical imaging research. Expand the recipe below whenever you are ready to load raw ${dicomTerm} data on your own machine.`,
      `刚才在网页里建立的所有直觉，都能一比一搬到科研界最常用的开源软件 <b>3D Slicer</b> 里。当你准备在自己电脑上导入真实 ${dicomTerm} 原图时，点开下面的实操清单照做即可。`,
    )}</p>` +
    recipe({
      title: t(
        "Step-by-step: Load CT, set 360 / 75 window & verify DICOM SEG",
        "展开实操步骤：在 3D Slicer 中加载 CT、调窗与核对参考分割",
      ),
      intro: t(
        "Start with Slicer's built-in sample first so you don't have to download gigabytes just to learn the UI.",
        "第一次上手建议先用 Slicer 自带样例熟悉界面，再下载 TCIA 公开病例。",
      ),
      steps: [
        t(
          "Install <b>3D Slicer</b>, open the <code>Sample Data</code> module, and load <code>CTA Abdomen (Panoramix)</code>. Open the <code>Data</code> module to see the loaded grayscale volume name.",
          "安装并打开 <b>3D Slicer</b>，在 <code>Sample Data</code> 中加载 <code>CTA Abdomen (Panoramix)</code>，随后去 <code>Data</code> 模块确认已载入的灰度体数据名称。",
        ),
        t(
          "In the red axial slice view, hold left-click and drag left/right (Window Width) and up/down (Window Level), or open <code>Volumes → Display</code> and type <b>WW 360, WL 75</b> directly.",
          "在红色轴位视图里按住鼠标左键左右拖（调窗宽）、上下拖（调窗位）感受变化；也可以打开 <code>Volumes → Display</code> 直接输入 <b>窗宽 360、窗位 75</b>。",
        ),
        t(
          "For a real TCIA exercise, download a matched CT series and its <code>DICOM SEG</code> object. Open the <code>DICOM</code> module → click <b>Import</b> on the folder → select the patient and click <b>Load</b>.",
          "要复现 TCIA 病例，下载配对的 CT 序列与 <code>DICOM SEG</code> 标注文件；在 <code>DICOM</code> 模块点 <b>Import</b> 导入目录，选中该序列点 <b>Load</b>。",
        ),
        t(
          "Scroll across all three orthogonal views (Axial, Sagittal, Coronal) to verify that the segmentation outline hugs the liver and vessels cleanly in 3D.",
          "同时滚动轴位、矢状位、冠状位三个视图，确认参考分割轮廓在三个方向都严丝合缝地贴合器官。",
        ),
      ],
      pitfalls: t(
        "<b>Common pitfall:</b> If Slicer refuses to load a <code>DICOM SEG</code> file, open <code>Extension Manager</code>, install <b>QuantitativeReporting</b>, and restart Slicer. Also remember the browser viewer here uses a cropped TCIA scan rather than Panoramix.",
        "<b>常见踩坑：</b>如果 Slicer 无法识别 <code>DICOM SEG</code> 标注，去 <code>Extension Manager</code> 安装 <b>QuantitativeReporting</b> 扩展并重启。另外，网页右侧展示的是独立公开的 TCIA 病例，并非 Slicer 自带的 Panoramix。",
      ),
    }) +
    callout(
      "warning",
      t("What comes next", "下一课预告"),
      `<p>${t(
        "You can now read HU numbers, tune windowing, and trace vessels through Z. In Lesson 02, we hand this exact CT to <b>TotalSegmentator</b> and ask a harder question: when an AI scores a high overall Dice, can it still silently miss a whole lesion?",
        "现在你已经懂了 HU、窗宽窗位和三维血管追踪。下一课我们把这份 CT 交给 <b>TotalSegmentator</b>，来直面一个更尖锐的问题：当 AI 的总体 Dice 分数看起来很漂亮时，它有没有可能悄悄漏掉一整个病灶？",
      )}</p>`,
    )
  );
}

function lesionsLesson() {
  const segTerm = term(
    "seg-label",
    t("DICOM SEG labels", "参考 SEG 标签"),
    t("Reference SEG labels", "专家逐灶标注（DICOM SEG）"),
    t(
      "In the TCIA CRLM dataset, radiologists saved each annotated lesion as its own numbered binary channel. Separate channels can overlap or nest inside each other—unlike a single flat AI prediction mask.",
      "在 TCIA 结直肠癌肝转移数据集里，专家把每个标注目标存成独立编号的通道；不同编号之间允许重叠甚至互相包含，和 AI 输出的单张扁平二值掩膜完全不同。",
    ),
  );

  return (
    brief({
      time: t("~7 min · Error auditing intuition", "约 7 分钟 · 病灶复核直觉"),
      level: t("Interactive 8×8 Dice trap sandbox", "含 8×8 指标陷阱沙盒"),
      goals: [
        t(
          "Understand what TotalSegmentator task 008 actually outputs (one flat vessel class + one flat lesion class—no individual lesion IDs).",
          "弄清 TotalSegmentator 008 的真实输出：血管合为一类、病灶合为一类，并不自带「逐灶编号」。",
        ),
        t(
          "See why a single large tumor can push aggregate Dice above 0.90 while an entire small lesion sits at 0% coverage.",
          "亲眼验证为什么一颗大病灶能把总体 Dice 抬到 0.90+，同时另一颗小病灶被彻底漏掉。",
        ),
        t(
          "Audit every row of the right-hand lesion table—including Case 01's zero-coverage label 03—in grayscale across adjacent slices.",
          "在右侧病例 01 的逐灶表里定位 0% 覆盖的 03 号标签，并切到纯灰度前后翻层复核。",
        ),
      ],
    }) +
    `<h3>${t("1. What the AI outputs vs what the expert annotated", "一、AI 吐出来的掩膜，为什么没有「几号病灶」？")}</h3>` +
    `<p>${t(
      `When you run TotalSegmentator's dedicated <code>liver_vessels</code> task (<code>Dataset008</code>), the neural network predicts only two foreground classes: every blood vessel lumped into class 1 (<code>blood vessel</code>), and every suspected tumor lumped into class 2 (<code>neoplasm</code>). It has no concept of "lesion #1" versus "lesion #3". The numbered rows in the right-hand table come from the public ${segTerm}.`,
      `在 3D Slicer 里运行 TotalSegmentator 专项任务 <code>liver: vessels</code>（底层权重 <code>Dataset008</code>）时，神经网络只预测两个前景类别：所有血管统一标 1（<code>blood vessel</code>），所有疑似病灶统一标 2（<code>neoplasm</code>）。AI 根本不知道「1 号灶」和「3 号灶」的区别——右侧表格里一排排编号，其实来自公开的专家 ${segTerm}。`,
    )}</p>` +
    `<h3>${t("2. Why aggregate Dice can lull you into a false sense of security", "二、总体 Dice 的致命盲区：一颗大灶遮住所有小灶")}</h3>` +
    `<p>${t(
      "Suppose a patient has one giant 25 mL metastasis and one subtle 0.4 mL metastasis. Because Dice counts total voxels, the giant lesion carries over <b>60× more voting power</b>. If the AI nails the giant lesion and completely whiffs on the 0.4 mL lesion, the patient's headline Dice still looks stellar—yet leaving that tiny metastasis behind changes the entire surgical plan.",
      "假设患者肝里有一颗 25 mL 的大转移灶，旁边藏着一颗 0.4 mL 的小转移灶。因为总体 Dice 是把全部体素混在一起算比例，大病灶的话语权是小病灶的 <b>60 多倍</b>！只要大病灶框得准，哪怕小病灶 100% 漏掉，整例的 Dice 依然光鲜亮丽——但临床上漏掉一颗小灶，手术方案可能就全盘改写。",
    )}</p>` +
    metricSandboxLab("hidden") +
    callout(
      "aha",
      t(
        "Per-lesion coverage exposes what Dice hides",
        "解药：把总体分数拆成「逐灶覆盖率」",
      ),
      `<p>${t(
        "Instead of trusting one whole-scan number, we inspect <b>per-lesion coverage</b>: for each individual reference label, what fraction of its voxels is touched by any predicted lesion voxel? Sort the table by smallest volume first—that is almost always where AI failures hide.",
        "不要只看整例的一个汇总分，而要看<b>逐灶覆盖率（Coverage）</b>：对每一个参考病灶单独计算，它有多少比例的体素被 AI 预测覆盖到了？拿到表格时先盯体积最小的那几行——AI 漏检几乎总是藏在那里。",
      )}</p>`,
    ) +
    predict({
      id: "lesions-case01",
      prompt: t(
        "Look at Case 01's lesion table on the right: it lists 7 numbered reference labels. Why shouldn't you blindly add their 7 mL volumes together to get 'total tumor volume'?",
        "看右侧病例 01 的病灶表：一共列了 7 个参考标签。为什么不能把这 7 行的 mL 直接加起来当作「总病灶体积」？",
      ),
      options: [
        {
          label: t(
            "A. Because the CT preview is cropped and cuts half the lesions off",
            "A. 因为网页裁切了 CT，把一半病灶切丢了",
          ),
          correct: false,
          feedback: t(
            "The cropped preview explicitly spans the entire liver and all reference labels. The real trap is label overlap!",
            "课程裁切框完整包住了全肝和全部参考标签。真正的原因是参考标签之间存在空间重叠！",
          ),
        },
        {
          label: t(
            "B. Because separate reference SEG channels can overlap or nest inside each other—naive addition double-counts shared voxels",
            "B. 因为不同参考 SEG 标签可能互相重叠或嵌套——直接相加会把共用体素重复算两次",
          ),
          correct: true,
          feedback: t(
            "Spot on! In Case 01, label 02 sits completely inside label 01, and labels 04 & 05 overlap too. Naive addition inflates the total by +15.13 mL; taking the spatial union gives the true 30.64 mL.",
            "完全正确！在病例 01 中，02 号完全包在 01 号里，04 和 05 也有交叠。直接相加会凭空多算 15.13 mL，取空间并集（Union）才是真实的 30.64 mL。",
          ),
        },
        {
          label: t(
            "C. Because AI predictions are always larger than reference masks",
            "C. 因为 AI 预测的体积总是比参考标注更大",
          ),
          correct: false,
          feedback: t(
            "The volume column in the table comes from the reference SEG masks themselves—and on small lesions like label 03, AI predicts zero voxels, not larger ones!",
            "表格里的体积列全部来自参考 SEG 本身；而且对于像 03 号这样的微小目标，AI 往往是漏检（偏小甚至为零）。",
          ),
        },
      ],
    }) +
    callout(
      "try",
      t(
        "Hunt down Case 01's missed target on the right",
        "去右侧亲手抓住病例 01 的漏检目标",
      ),
      `<p>${t(
        "In the right-hand table, click row <b>3 ↗</b> (0% coverage!) to jump straight to its largest slice, then flip between Compare and CT-only grayscale and scroll ±2 slices to see how subtle it looks to the naked eye:",
        "点击右侧表格中的第 <b>3 ↗</b> 行（覆盖率 0%！）跳到它的最大截面，再用下方按钮在「对照」与「纯灰度」之间来回切换，前后滚动两层看看它为什么骗过了 AI：",
      )}</p><div class="z2h-chip-row">${chip(
        t("Compare overlay", "对照模式（橙=漏检）"),
        { layer: "both" },
      )}${chip(t("Raw grayscale CT", "切纯灰度亲自辨认"), {
        layer: "raw",
      })}${chip(t("AI prediction only", "仅看 AI 预测"), {
        layer: "prediction",
      })}</div>`,
    ) +
    underHood({
      title: t(
        "Show the 4-line per-lesion coverage & union math",
        "展开看：逐灶覆盖率与去重并集的 4 行 NumPy 代码",
      ),
      tag: "Python · NumPy",
      formula:
        "Coverage(L_i) = |L_i ∩ Pred| / |L_i|    |    Total_Union = |⋃_i L_i|",
      code: `<span class="cm"># Spatial union prevents double-counting nested SEG labels</span>
tumor_union = np.<span class="ck">logical_or</span>.reduce(label_masks)

<span class="cm"># Per-lesion coverage catches missed tiny targets that Dice hides</span>
coverages = [
  np.<span class="ck">count_nonzero</span>(mask & pred_mask) / np.<span class="ck">count_nonzero</span>(mask)
  <span class="ck">for</span> mask <span class="ck">in</span> label_masks
]`,
      notes: [
        t(
          "Also notice the last two columns in the right-hand table (<code>Portal¹</code> and <code>Hepatic¹</code>): those are nearest Euclidean voxel-center distances in mm—a geometric proximity cue, never standalone proof of vascular invasion.",
          "右侧表最后两列（门静脉¹、肝静脉¹）给出的是参考体素中心之间的最近毫米距离——它是空间邻近提示，不能单独用来判定血管侵犯。",
        ),
      ],
    }) +
    recipe({
      title: t(
        "Step-by-step: Run TotalSegmentator liver_vessels in 3D Slicer",
        "展开实操步骤：在 3D Slicer 里运行 TotalSegmentator",
      ),
      steps: [
        t(
          "Open <code>Extension Manager</code>, search for <b>TotalSegmentator</b>, install it, and restart 3D Slicer.",
          "打开 <code>Extension Manager</code> 搜索并安装 <b>TotalSegmentator</b>，完成后重启 3D Slicer。",
        ),
        t(
          "Open the <code>TotalSegmentator</code> module, pick your original CT as <b>Input volume</b>, choose task <code>liver: vessels</code> and <b>normal speed</b> (avoid <code>--fast</code> when checking small lesions!).",
          "进入 <code>TotalSegmentator</code> 模块，输入选择原始 CT，任务选 <code>liver: vessels</code>，速度保持<b>标准模式</b>（查小病灶时别开快速降采样模式）。",
        ),
        t(
          "Create a new output segmentation and click <b>Apply</b>. The first run downloads the <code>Dataset008</code> weights automatically.",
          "新建一个输出 Segmentation 并点击 <b>Apply</b>，首次运行会自动下载 <code>Dataset008</code> 权重。",
        ),
        t(
          "Expand the result in <code>Data</code> and inspect <code>blood vessel</code> and <code>neoplasm</code> separately against the grayscale slices.",
          "在 <code>Data</code> 树里展开结果，分别单独开关 <code>blood vessel</code> 与 <code>neoplasm</code>，逐层对照灰度 CT 核对。",
        ),
      ],
    })
  );
}

function reconstructLesson() {
  const isoTerm = term(
    "isosurface",
    t("isosurface", "等值面（Isosurface）"),
    t("Isosurface at 0.5", "0.5 等值面提取"),
    t(
      "A binary mask has values 0 outside and 1 inside. Placing a continuous surface wherever the interpolated field crosses 0.5 wraps a watertight triangular skin tightly around the voxels.",
      "二值掩膜外边是 0、里面是 1。在三维空间里找出所有插值恰好等于 0.5 的过渡面，就能用无数小三角形给这团方块套上一层严丝合缝的「皮肤」。",
    ),
  );

  return (
    brief({
      time: t("~7 min · 3D geometry intuition", "约 7 分钟 · 三维重建管线"),
      level: t(
        "Interactive Three.js viewer sync",
        "联动右侧 Three.js 三维肝脏",
      ),
      goals: [
        t(
          "Follow the exact 3-step pipeline that turns a jagged binary CT mask into a clean 3D mesh (Flying Edges → Smoothing → Decimation).",
          "看懂从锯齿方块到丝滑三维肝脏的三步管线：等值面提取 → 平滑 → 网格减面。",
        ),
        t(
          "Know why smoothing makes 3D anatomy easier to read—yet subtly shrinks thin vessels and invalidates mesh-based volume measurements.",
          "搞懂一个工程铁律：平滑让血管更好看，但会悄悄「磨瘦」细分支——所以测量永远要用原始体素掩膜。",
        ),
        t(
          "Peel away the semi-transparent liver parenchyma on the right to separate the portal and hepatic venous trees.",
          "亲手在右侧调低肝脏不透明度、隐藏实质，把红蓝两套静脉树在三维空间里拆清。",
        ),
      ],
    }) +
    `<h3>${t("1. From Lego staircase to glass liver: three geometric steps", "一、从「乐高台阶」到「透明肝脏」：背后到底做了哪三步？")}</h3>` +
    `<p>${t(
      `A segmentation mask is just a 3D grid of 0s and 1s. If you draw every '1' as a solid cube, your liver looks like a Minecraft sculpture—noisy staircases that hide thin vessels. To turn that blocky volume into the crisp interactive model on the right, our pipeline runs three classic computer-graphics steps: first extract a closed ${isoTerm} at <b>0.5</b> with <b>VTK Flying Edges</b>, then apply <b>windowed sinc smoothing</b> to relax stair-steps without collapsing big shapes, and finally run <b>quadric decimation</b> to shed redundant triangles so WebGL spins effortlessly at 60 fps.`,
      `分割算法输出的原始掩膜，本质上是一堆密密麻麻的 0/1 方块——直接画出来就像《我的世界》里的像素台阶，锯齿会把细小血管搅得一团糟。为了变成右侧丝滑旋转的三维肝脏，图形管线干了三件经典的事：先用 <b>VTK Flying Edges</b> 在 <b>0.5</b> 处抽出闭合 ${isoTerm}，再用<b>加窗 Sinc 平滑</b>把台阶磨平，最后用<b>二次误差减面（Quadric Decimation）</b>去掉冗余三角形，让浏览器 WebGL 也能 60 帧丝滑旋转。`,
    )}</p>` +
    figure({
      src: "./illustrations/voxel-to-mesh.webp",
      alt: t(
        "Three-stage left-to-right pipeline from blocky terracotta 3D voxels to a triangular wireframe mesh to a translucent 3D liver revealing portal veins, hepatic veins, and a golden lesion",
        "从左侧砖红色乐高方块体素、经中间三角网格等值面、到右侧半透明肝脏与内部红蓝血管及金色病灶的三步重建示意图",
      ),
      title: t(
        "Binary voxels → Smoothed triangle mesh → Translucent vascular atlas",
        "三步走：体素方块 → 等值面三角网格 → 半透明双静脉三维模型",
      ),
      caption: t(
        "Notice how each stage serves human comprehension: extracting a thin surface lets us drop liver opacity to ~40%, turning solid tissue into a glass window onto the interlacing portal (red) and hepatic (blue) trees.",
        "每一步都在为人眼服务：变成薄薄一层表面网格后，把肝脏调到半透明，红（门静脉）、蓝（肝静脉）、金（病灶）的空间穿插关系立刻一目了然。",
      ),
      legend: [
        ["#AE492C", t("Portal vein (inflow)", "门静脉（供血树）")],
        ["#366B9C", t("Hepatic veins (outflow)", "肝静脉（回流树）")],
        ["#E69D18", t("Lesions", "病灶")],
      ],
    }) +
    `<h3>${t("2. The golden rule of 3D reconstruction: visualize with meshes, measure with voxels", "二、三维重建的黄金铁律：看图用网格，算数回体素")}</h3>` +
    `<p>${t(
      "Here is a mistake even experienced researchers make: after generating a gorgeous smoothed 3D surface, they ask the 3D software for the mesh volume. Why is that risky? Smoothing works like sandpaper—it rounds off sharp corners and slightly pulls thin 1.5 mm vessel tips inward, while decimation simplifies curved boundaries. On a huge 1,500 mL liver the error is tiny; on a 0.3 mL lesion or fine distal vein, smoothing can shave off a noticeable chunk!",
      "很多初学者甚至科研人员都会犯一个错：既然已经重建出这么漂亮的光滑三维模型，直接拿这个网格算病灶体积不就行了？千万别！平滑本质上像砂纸打磨——它把尖角磨圆，同时会把 1.5 mm 粗的细血管末梢悄悄「磨瘦、磨短」。对 1,500 mL 的大肝脏误差微乎其微，但对 0.3 mL 的小病灶或细支静脉，平滑带来的体积缩水非常可观。",
    )}</p>` +
    predict({
      id: "reconstruct-measure",
      prompt: t(
        "You just created a smooth, decimated 3D mesh of a patient's liver and a tiny 0.4 mL metastasis. Which representation should you use to report the tumor's volume in mL?",
        "你刚刚重建出光滑减面后的三维肝脏和一颗 0.4 mL 小病灶。现在要汇报这颗病灶的精确毫升数，你应该拿哪个对象去算？",
      ),
      options: [
        {
          label: t(
            "A. The smoothed 3D triangle mesh—it has no blocky voxel staircases",
            "A. 用平滑后的三维三角网格——因为它消除了方格锯齿",
          ),
          correct: false,
          feedback: t(
            "Smoothing improves visual clarity but alters boundary positions—and tiny high-curvature objects shrink the fastest under surface smoothing!",
            "平滑提升的是人眼观感，但它实质上改变了表面边界——曲率越大的小病灶，被「磨瘦」的相对比例越大！",
          ),
        },
        {
          label: t(
            "B. The original binary voxel mask multiplied by physical voxel spacing (dx × dy × dz / 1000)",
            "B. 回到原始无损二值体素掩膜，用体素数乘三轴物理间距计算",
          ),
          correct: true,
          feedback: t(
            "Exactly right. Keep visual meshes and quantitative masks strictly decoupled: smooth meshes for 3D spatial orientation, lossless binary masks for every volume and distance number.",
            "完全正确！牢记「显示归网格，测量归体素」：平滑网格负责帮人眼建立三维空间感，所有体积、交叠和距离指标必须回到原始二值掩膜计算。",
          ),
        },
      ],
    }) +
    callout(
      "try",
      t("Explore the 3D venous trees on the right", "一键操控右侧三维肝脏"),
      `<p>${t(
        "Note that Dataset008 merges all vessels into one class—the red/blue Portal vs Hepatic distinction here comes from the public expert reference. Try peeling the liver open:",
        "提示：模型 008 输出的是合并血管，右侧红蓝两套静脉区分来自公开专家参考标注。点下方按钮直接驱动三维场景：",
      )}</p><div class="z2h-chip-row">${chip(
        t("Hide liver → bare vessels & tumors", "隐藏肝脏：只看血管树与病灶"),
        { hidden: ["liver"], opacity: 48 },
      )}${chip(t("Ghost liver (22% glass)", "22% 玻璃感透明肝脏"), {
        hidden: [],
        opacity: 22,
      })}${chip(t("Portal tree + lesions only", "只留门静脉 + 病灶"), {
        hidden: ["liver", "hv"],
        opacity: 48,
      })}${chip(t("Reset full view", "恢复全部显示"), {
        hidden: [],
        opacity: 48,
      })}</div>`,
    ) +
    recipe({
      title: t(
        "Step-by-step: Build closed 3D surfaces & save an MRB bundle in 3D Slicer",
        "展开实操步骤：在 3D Slicer 里生成三维模型并保存 MRB",
      ),
      steps: [
        t(
          "Open <code>Segment Editor</code>, select your segmentation, toggle <b>Show 3D</b> on, and click the center-view button in the 3D viewport.",
          "打开 <code>Segment Editor</code>，选中分割对象，点亮 <b>Show 3D</b>，并在三维视图角落点击居中复位图标。",
        ),
        t(
          "Go to <code>Segmentations → Display</code>: lower the liver's 3D opacity to ~35%, and assign contrasting colors to <b>Portal</b> (warm red) and <b>Hepatic</b> (cool blue).",
          "进入 <code>Segmentations → Display</code>：把肝脏 3D 不透明度调到约 35%，分别为 <b>Portal</b>（暖红）和 <b>Hepatic</b>（冷蓝）着色。",
        ),
        t(
          "Save the whole workspace as a single <b>MRB (Medical Reality Bundle)</b> so CT, segmentations, and display settings reopen together cleanly. Export <code>.stl/.obj</code> meshes only when passing geometry to external 3D tools.",
          "将整个场景打包保存为单个 <b>MRB</b> 文件，重新打开核对方向与对齐；只有需要把曲面导入外部 3D 软件时，才单独导出 <code>.stl / .obj</code> 网格。",
        ),
      ],
    })
  );
}

function networkLesson() {
  const instNormTerm = term(
    "instnorm",
    t("Instance Normalization", "实例归一化（InstanceNorm）"),
    t("InstanceNorm vs BatchNorm", "实例归一化 vs 批归一化"),
    t(
      "BatchNorm averages statistics across all samples in a mini-batch—which becomes noisy and unstable when batch size is 2. InstanceNorm normalizes each channel of each single 3D patch independently, working cleanly even at batch size 1 or 2.",
      "BatchNorm 需要跨整个 batch 统计均值和方差，batch 只有 2 时统计噪声极大；InstanceNorm 只在单个样本的单个通道内部做归一化，batch 再小也稳如泰山。",
    ),
  );
  const deepSupTerm = term(
    "deepsup",
    t("deep supervision", "深监督（Deep Supervision）"),
    t("Deep Supervision", "深监督训练机制"),
    t(
      "Instead of computing loss only at the final 192×192 output, nnU-Net downsamples the ground-truth mask and computes auxiliary losses at intermediate decoder scales too—giving deep layers shorter, cleaner gradient paths.",
      "不只在最后一层 192×192 输出算损失，而是把真值掩膜也同步缩小，在解码器多个中间分辨率同时算损失——相当于给深层网络修了几条梯度高速路。",
    ),
  );
  const rfTerm = term(
    "rf",
    t("receptive field", "感受野（Receptive Field）"),
    t("Effective Receptive Field", "感受野"),
    t(
      "The physical span of input CT voxels that can influence a single neuron's decision. Early layers only see a few millimeters; bottleneck layers see a large swath of the liver.",
      "网络里某一个神经元做判断时，实际能「看到」原始 CT 上多大一块三维区域。浅层只能看几毫米边缘，瓶底层能一眼望穿半个肝脏。",
    ),
  );

  return (
    brief({
      time: t("~10 min · Deep learning intuition", "约 10 分钟 · 深度学习拆解"),
      level: t(
        "Interactive 3D U-Net map + live feature maps",
        "含交互式 U-Net 架构图 + 真实特征图联动",
      ),
      goals: [
        t(
          "See how GPU VRAM math forces 3D sliding-window patches (64 × 192 × 192) and batch size 2—which in turn forces InstanceNorm.",
          "算清一笔显存账：明白为什么 3D CT 必须切成 64 × 192 × 192 的小块，以及 batch=2 如何逼出实例归一化。",
        ),
        t(
          "Click through all 12 layers of the 3D PlainConvUNet to watch spatial detail compress into global semantics and snap back via skip connections.",
          "逐层点开 3D PlainConvUNet 的 12 个阶段，亲眼见证特征图如何被压成 6×6 全局语义，再借跳跃连接瞬间还原精细血管。",
        ),
        t(
          "Understand three make-or-break medical training tricks: Dice + CE loss, deep supervision, and why liver segment models must forbid mirroring.",
          "吃透医学分割最容易踩坑的三个设计：Dice + CE 组合损失、深监督，以及为什么肝段模型绝不能开镜像翻转。",
        ),
      ],
    }) +
    `<h3>${t("1. First, do the VRAM math: why 64 × 192 × 192 and batch size 2?", "一、先算一笔显存账：为什么不能一口吃下整张 CT？")}</h3>` +
    `<p>${t(
      "Before looking at any diagram, ask a naive engineering question: why not feed an entire <code>256 × 512 × 512</code> abdominal CT straight into a 3D neural network? Multiply the numbers out: that volume has <b>67 million voxels</b>. Put just 32 float32 feature channels on layer one and a single activation tensor already eats <b>8.6 GB of GPU memory</b>—before gradients, optimizer states, or 320-channel deeper blocks. Your GPU crashes instantly.",
      "别急着背网络结构，先问一个最朴素的工程问题：为什么不把整套 <code>256 × 512 × 512</code> 的腹部 CT 一口塞进三维神经网络？拿计算器按一下就明白了——整套体数据有 <b>6,700 万个体素</b>。第一层哪怕只扩出 32 个 float32 通道，单这一层激活值就要吃掉 <b>8.6 GB 显存</b>，还没算反向传播的梯度和后面 320 通道的深层张量，显卡当场爆掉。",
    )}</p>` +
    `<p>${t(
      "nnU-Net solves this with a dead-simple workaround: <b>3D sliding-window patching</b>. Instead of swallowing the whole body, it cuts out a <code>64 × 192 × 192</code> (Z × Y × X) brick—roughly 2.36 million voxels, nearly 30× smaller. At inference time, it slides this window with 50% overlap across the entire liver and blends predictions using a <b>Gaussian center weight</b>: voxels near the center of a brick enjoy full surrounding context and get high weight, while edge voxels fade out smoothly.",
      "nnU-Net 的解法非常务实：<b>三维滑窗切块（3D Sliding-Window Patch）</b>。一次只切一块 <code>64 × 192 × 192</code>（Z × Y × X）的小砖头喂进去，体素数瞬间降到约 236 万，省出将近 30 倍显存。推理整例 CT 时，它像瓦工铺砖一样让窗口半步重叠地滑过全肝，最后用<b>高斯中心权重</b>把各块拼回整图——越靠近每块中心，四周语境越完整，话语权越大；边缘缺乏上下文的地方则平滑淡出。",
    )}</p>` +
    figure({
      src: "./illustrations/unet-sliding-patch.webp",
      alt: t(
        "Isometric translucent 3D liver inside a wireframe volume with two overlapping 3D sliding patches and one extracted patch glowing softly at its center",
        "透明三维肝脏体数据内标出两个重叠的 3D 滑窗块，并将其中一个三维块抽出展示内部多层切片与中心高亮权重的示意图",
      ),
      title: t(
        "Sliding overlapping 3D patches across a full liver volume",
        "把整肝切成重叠的 64 × 192 × 192 三维块，再用中心高斯权重拼回",
      ),
      caption: t(
        "Both model 008 (vessels/lesions) and model 570 (Couinaud segments) operate on 64 × 192 × 192 bricks. Overlapping neighbors ensure that every boundary voxel near the edge of one brick sits safely near the center of the next.",
        "008（血管/病灶）和 570（八肝段）每次都只看这样一块局部三维砖。让相邻滑窗互相重叠，就能保证这一块边缘看不清的体素，刚好落在下一块的「黄金中心区」里。",
      ),
      legend: [
        ["#AE492C", t("Active 3D patch", "当前推理块")],
        ["#2D7E73", t("Overlapping neighbor", "重叠相邻块")],
        ["#e69d18", t("High center weight", "高斯中心高权重区")],
      ],
    }) +
    callout(
      "aha",
      t(
        "Aha moment · How batch size = 2 forces InstanceNorm",
        "连锁反应 · 为什么 batch = 2 直接逼出了 InstanceNorm？",
      ),
      `<p>${t(
        `Even with 3D patches, memory is tight enough that nnU-Net trains with <b>batch size = 2</b>. Think about what happens if you drop standard 2D vision's favorite layer—BatchNorm—onto just 2 patches: one patch might include bright ribs, the other mostly soft fat, so the batch mean and variance jump wildly every step. Replacing it with ${instNormTerm} fixes the instability immediately, and pairing it with <b>LeakyReLU</b> keeps negative activations alive instead of dying to zero.`,
        `哪怕切成了小块，三维张量依然很重，训练时每批只能塞进 <b>2 块（batch size = 2）</b>。你想想看：如果照搬二维视觉常用的 BatchNorm，靠区区 2 个随机块去估全数据集的均值和方差——这块刚好切到亮白肋骨，那块全是偏暗脂肪，统计值每一步都在剧烈乱晃！于是 nnU-Net 果断换成只看单块内部的 ${instNormTerm}，再配上不会让负梯度死掉的 <b>LeakyReLU</b>。每一个看似晦涩的名词，背后全是算出来的硬因果。`,
      )}</p>`,
    ) +
    `<h3>${t("2. Two competing jobs: asking 'What is this?' vs 'Where is the 1 mm edge?'", "二、U 形架构的灵魂：向下问「是什么」，向上找「在哪里」")}</h3>` +
    `<p>${t(
      `Every stage in this 3D PlainConvUNet runs two <code>3 × 3 × 3</code> convolutions. On the first layer (<code>E0</code>), a single neuron only sees a tiny ~3–5 mm neighborhood—it can spot a bright edge, yet has zero idea whether that edge is a hepatic vein, a rib, or contrast in the aorta. To grow its ${rfTerm} across the whole liver, the <b>Encoder</b> repeatedly halves spatial resolution (<code>192 → 96 → 48 → 24 → 12 → 6</code>) while doubling channel capacity (<code>32 → 64 → 128 → 256 → 320 → 320</code>).`,
      `这个 3D PlainConvUNet 的每一级都包含两次 <code>3 × 3 × 3</code> 卷积。在入口层（<code>E0</code>），每个神经元的 ${rfTerm} 只有几毫米——它能敏锐捕捉每一处亮暗边缘，但根本分不清眼前这根亮条是肝静脉、肋骨还是腹主动脉。为了让视野扩大到整半个肝脏，左侧<b>编码器</b>一路把平面分辨率减半（<code>192 → 96 → 48 → 24 → 12 → 6</code>），同时把通道数翻倍（<code>32 → 64 → 128 → 256 → 320 → 320</code>，在 320 处封顶控显存）。`,
    )}</p>` +
    `<p>${t(
      "By the time the tensor hits the bottleneck <code>E5</code> (just <code>6 × 6</code> across the slice!), the network finally understands global organ context—but it has blurred away every fine millimeter vessel wall. That is why the U-Net draws horizontal <b>skip connections</b> straight from <code>E0..E4</code> across to <code>D0..D4</code>: as the Decoder climbs back up, it fuses global meaning from below with crisp pixel-level geometry saved on the left.",
      "等数据一路压到瓶底 <code>E5</code>（整张切片只剩 <code>6 × 6</code> 个格子！），网络终于看清了全局解剖语境，代价却是所有 1 毫米级的精细血管边界都被糊没了。这就是 U-Net 最天才的发明——<b>跳跃连接（Skip Connection）</b>：直接从左侧 <code>E0..E4</code> 拉五条近道横穿过来，把当年留存的高清边缘细节原样塞给右侧解码器 <code>D0..D4</code>，让「全局判断」与「毫米精边界」迎面汇合。",
    )}</p>` +
    unetArchLab() +
    callout(
      "try",
      t(
        "Watch the skip connections work on Case 01",
        "去右侧病例 01 的真实特征图上眼见为实",
      ),
      `<p>${t(
        "Click these four steps in order and stare at the right-hand activation map (mean absolute channel response on Case 01's center slice):",
        "按顺序点下面四个按钮，盯紧右侧病例 01 真实激活图的变化——对比 E0 和 D0 那一瞬间最震撼：",
      )}</p><div class="z2h-chip-row">${chip(
        t("1. E0: every bright edge fires", "1. 看 E0：全图边缘齐齐点亮"),
        { model: "008", stage: "E0" },
      )}${chip(
        t("2. E5: 6×6 pure global blob", "2. 看 E5：压成 6×6 全局语义"),
        {
          model: "008",
          stage: "E5",
        },
      )}${chip(
        t(
          "3. D0: same 192², now target-only!",
          "3. 看 D0：同样 192²，只剩目标亮起！",
        ),
        { model: "008", stage: "D0" },
      )}${chip(
        t("4. Switch to 570 segments output", "4. 切到 570 八肝段预测输出"),
        {
          model: "570",
          stage: "output",
        },
      )}</div>`,
    ) +
    `<h3>${t("3. Three training choices that separate working medical AI from broken ones", "三、三个「书上一笔带过、实战必踩坑」的训练真相")}</h3>` +
    `<p>${t(
      "Architecture is only half the story. Inside a liver CT patch, vessels and small tumors often occupy <b>less than 1% of all voxels</b>—a brutal class imbalance. On top of that, the released fold-0 models had only <b>303 training entries</b> for 008 and <b>193</b> for 570. Three deliberate training rules keep them from collapsing:",
      "架构只决定了一半胜负。在一块肝脏 CT 里，细小血管和转移灶加起来往往占不到 <b>1% 的体素</b>，正负样本极度失衡；而且发布的 fold 0 配置里，008 仅登记 <b>303 条</b>训练样本，570 仅 <b>193 条</b>。真正让它们在这么少的数据上还能训稳的，是下面三条狠招：",
    )}</p>` +
    `<div class="z2h-compare-cards">
      <div class="z2h-compare-card">
        <strong>${t("Cross-Entropy + Soft Dice Loss", "为什么必须「交叉熵 + Dice」混着用？")}</strong>
        <p>${t(
          "Cross-entropy gives smooth per-voxel gradients early on, but can cheat by predicting all background when lesions are tiny. Soft Dice directly grades overlap ratio—missing a 0.3% lesion hurts immediately. Adding both gets stable gradients AND tiny-object sensitivity.",
          "纯交叉熵早期梯度平滑好收敛，但面对 0.3% 的小病灶，全猜背景分数也很高；Soft Dice 直接按重叠比例打分，漏掉小目标立刻重罚。把两者相加，既保住前期平滑起步，又死死咬住小目标。",
        )}</p>
      </div>
      <div class="z2h-compare-card">
        <strong>${t("Foreground Oversampling + Deep Supervision", "前景过采样 + 深监督")}</strong>
        <p>${t(
          `Randomly cropping CT would yield mostly empty background patches, so nnU-Net forces at least a third of sampled patches to center on foreground targets, while ${deepSupTerm} injects direct loss signals into multiple decoder scales so gradients never fade out.`,
          `纯随机切块会切出一堆空背景，因此 nnU-Net 强制相当比例的训练块必须包含前景目标；同时用 ${deepSupTerm} 在解码器多个中间尺度直接算损失，不让梯度在深层 3D 网络里半路衰减。`,
        )}</p>
      </div>
    </div>` +
    underHood({
      title: t(
        "Show the core U-Net block & compound loss in ~15 lines of PyTorch",
        "展开看：3D U-Net 核心块与 Dice + CE 损失的 15 行极简代码",
      ),
      tag: "PyTorch · Conceptual",
      formula:
        "L_total = Σ_s w_s · ( CrossEntropy(p_s, y_s) + SoftDiceLoss(p_s, y_s) )",
      code: `<span class="ck">def</span> <span class="cn">conv_block</span>(in_ch, out_ch, stride=<span class="cn">1</span>):
  <span class="ck">return</span> nn.Sequential(
    nn.Conv3d(in_ch, out_ch, <span class="cn">3</span>, stride=stride, padding=<span class="cn">1</span>),
    nn.InstanceNorm3d(out_ch, affine=<span class="cn">True</span>),  <span class="cm"># stable even at batch=2!</span>
    nn.LeakyReLU(<span class="cn">0.01</span>, inplace=<span class="cn">True</span>),
    nn.Conv3d(out_ch, out_ch, <span class="cn">3</span>, padding=<span class="cn">1</span>),
    nn.InstanceNorm3d(out_ch, affine=<span class="cn">True</span>),
    nn.LeakyReLU(<span class="cn">0.01</span>, inplace=<span class="cn">True</span>),
  )

<span class="cm"># Inside Decoder stage s: upsample + concat encoder skip</span>
x = torch.<span class="ck">cat</span>([upsample(x), skip_features[s]], dim=<span class="cn">1</span>)
x = decoder_stage[s](x)

<span class="cm"># Compound loss: smooth gradients (CE) + class-imbalance guard (Dice)</span>
loss = F.cross_entropy(logits, target) + soft_dice_loss(logits, target)`,
      notes: [
        t(
          "Real nnU-Net runs Nesterov SGD starting at <code>lr = 0.01</code> with polynomial decay <code>(1 − epoch / 1000)^0.9</code>, 250 updates per epoch × 1,000 epochs = 250,000 gradient steps.",
          "实际训练使用 Nesterov SGD，初始学习率 <code>0.01</code>，按多项式 <code>(1 − epoch / 1000)^0.9</code> 衰减；每轮 250 步 × 1,000 轮 = 整整 25 万次参数更新。",
        ),
        t(
          "Deep supervision weights decay by half at coarser scales (e.g. <code>w_s ∝ 1 / 2^s</code>), letting full-resolution <code>D0</code> dominate while keeping coarser layers aligned.",
          "深监督权重随分辨率降低逐级减半，既让高分辨率输出层占主导，又能督促深层特征提前对齐目标。",
        ),
      ],
    }) +
    predict({
      id: "network-mirror",
      prompt: t(
        "To stretch ~200–300 scans further, nnU-Net applies random 3D rotation, scaling, and intensity augmentation. Yet look closely at the configs: model 008 (vessels/lesions) enables random left-right mirroring, while model 570 (Couinaud segments) explicitly DISABLES mirroring. Why?",
        "为了把两三百例数据榨出更多泛化能力，nnU-Net 开启了旋转、缩放和亮度增强。但翻开配置会发现一个关键差异：血管/病灶模型 008 开启了随机左右镜像翻转，而 Couinaud 八肝段模型 570 却专门「禁用了镜像」。你觉得最根本的原因是什么？",
      ),
      options: [
        {
          label: t(
            "A. Flipping 8-class segmentation masks slows down GPU data loading too much",
            "A. 8 类别的掩膜做三维翻转太耗时，会拖慢 GPU 数据读取",
          ),
          correct: false,
          feedback: t(
            "Flipping a 3D array along an axis takes microseconds—speed is not the bottleneck. The real reason is pure human anatomy: flipping swaps left liver segments (S2–S4) onto the right side where S5–S8 belong!",
            "沿坐标轴翻转数组只花微秒级时间，根本不是算力问题。真正的原因是人体解剖的左右手性——一翻转，左肝 S2–S4 跑到了右肝 S5–S8 的位置，标签语义彻底颠倒！",
          ),
        },
        {
          label: t(
            "B. Human livers are anatomically asymmetric—mirroring turns left-lobe S2/S3 into right-lobe positions and corrupts the labels",
            "B. 人体肝脏左右高度不对称——一镜像，左叶 S2/S3 就跑去了右叶位置，标签语义直接错乱",
          ),
          correct: true,
          feedback: t(
            "Nail on the head! A mirrored blood vessel is still a blood vessel and a mirrored tumor is still a tumor, so 008 gets free extra variety from flipping. But Couinaud segment numbers bake in anatomical left vs right—flipping the image while keeping the old segment IDs literally teaches the network garbage.",
            "一针见血！血管镜像完还是血管、病灶镜像完还是病灶，所以 008 可以白嫖翻倍的数据多样性；但 Couinaud 八段的编号天生绑定了「左肝/右肝」的解剖方位，把翻转后的图仍标成原段号，等于亲手教坏模型。",
          ),
        },
        {
          label: t(
            "C. Model 570 has fewer training scans (193 vs 303), so it should use less augmentation",
            "C. 因为 570 的样本更少（193 例 vs 303 例），所以应该减少数据增强",
          ),
          correct: false,
          feedback: t(
            "Usually smaller datasets need MORE augmentation to avoid overfitting—never less. Mirroring is disabled specifically because segment labels are NOT invariant to reflection.",
            "恰恰相反，样本越少通常越需要增强来防过拟合；这里禁用镜像只有一个原因：肝段标签不满足「镜像不变性」。",
          ),
        },
      ],
    }) +
    figure({
      src: "./illustrations/liver-mirror-trap.webp",
      alt: t(
        "Side-by-side diagram of an anatomically valid liver with large terracotta right lobe and smaller teal left lobe reflected across a vertical dashed mirror axis into an invalid mirrored liver",
        "左侧为正常解剖方位肝脏（宽大橙红右叶与尖细青绿左叶），经中央虚线镜像轴水平翻转后，右侧左右颠倒并标出错误警告的示意图",
      ),
      title: t(
        "The Mirroring Trap: why label symmetry dictates data augmentation",
        "镜像陷阱：数据增强前，先问一句「翻转后标签还成立吗？」",
      ),
      caption: t(
        "Left: true anatomical orientation (bulky right lobe S5–S8 vs compact left lobe S2–S4). Right: after a horizontal mirror flip, left and right swap—destroying segment identity unless you remap every label.",
        "左图是正常解剖方位（宽大的右叶 S5–S8 与尖细的左叶 S2–S4）。右图水平镜像后左右彻底倒置——如果不重写标签语义，镜像增强反而会破坏模型对左右肝界限的认知。",
      ),
      legend: [
        ["#D57A54", t("Right lobe (S5–S8)", "右肝（S5–S8）")],
        ["#3B8F83", t("Left lobe (S2–S4)", "左肝（S2–S4）")],
      ],
    }) +
    `<h3>${t("4. Reading the 1,000-epoch training history without getting fooled", "四、读懂右侧那条 1,000 轮曲线，别被「漂亮高分」骗了")}</h3>` +
    `<p>${t(
      "Scroll to the bottom of the right-hand lab and explore the real fold-0 training logs for both models. Scrub the epoch slider from 1 to 1,000 and switch between <b>Validation Dice</b>, <b>Loss</b>, and <b>Learning rate</b>:",
      "把右侧实验面板往下滑，里面存着 008 和 570 真实的 fold 0 训练日志。点下面几个快捷按钮，感受一下网络是怎么从一片混沌练到收敛的：",
    )}</p>` +
    callout(
      "try",
      t(
        "Scrub the real training logs on the right",
        "一键联动右侧 1,000 轮训练曲线",
      ),
      `<div class="z2h-chip-row">${chip(
        t("Epoch 15: fast early jump", "第 15 轮：大轮廓迅速成型"),
        { model: "008", metric: "mean_fg_dice", epoch: 15 },
      )}${chip(t("Epoch 1000: long-tail polish", "第 1000 轮：长尾精修收敛"), {
        model: "008",
        metric: "mean_fg_dice",
        epoch: 1000,
      })}${chip(t("Polynomial LR decay", "查看学习率多项式衰减"), {
        model: "008",
        metric: "lrs",
        epoch: 500,
      })}${chip(t("Compare 570 training loss", "切换 570 肝段训练损失"), {
        model: "570",
        metric: "train_losses",
        epoch: 250,
      })}</div>`,
    ) +
    predict({
      id: "network-epochs",
      prompt: t(
        "Look at model 008's Validation Dice curve: most of the climb happens in the first ~100 epochs, and by epoch 500 the curve looks nearly flat while learning rate drifts toward zero. Why does nnU-Net still insist on running all 1,000 epochs?",
        "观察右侧 008 的验证 Dice 曲线：前 100 轮几乎涨完了绝大部分分数，到了第 500 轮曲线看起来已经很平、学习率也在慢慢趋近 0。为什么 nnU-Net 依然坚持跑满 1,000 轮？",
      ),
      options: [
        {
          label: t(
            "A. Pure habit—stopping at epoch 150 produces identical clinical masks",
            "A. 纯粹凑整数——第 150 轮早停拿到的血管和病灶掩膜完全一样",
          ),
          correct: false,
          feedback: t(
            "Big structures stabilize early and dominate the headline curve, but fine 1–2 mm vessel branches and tiny lesions keep sharpening quietly during the long low-LR cooldown.",
            "大病灶和主干血管确实很早就稳定并主导了曲线高度，但真正决定外科价值的 1–2 毫米细小血管末梢与微小病灶，恰恰依赖后半段极低学习率的漫长精修。",
          ),
        },
        {
          label: t(
            "B. Big organs stabilize early, while the long low-LR tail steadily polishes fine vessel tips and small lesion boundaries",
            "B. 大块结构前期就稳了，后半段低学习率主要用来打磨细血管末梢和小病灶边界",
          ),
          correct: true,
          feedback: t(
            "Right on. Because aggressive 3D augmentations create a huge variety of distorted patches, a long cosine/poly cooldown lets the network settle into sharper boundaries for thin structures that barely move the aggregate curve.",
            "完全正确！高强度的 3D 数据增强让每个样本都在不断变形，配合漫长的低学习率退火，网络才能把细支血管和模糊边缘越抠越细——即使总体均值曲线上只多出零点零几。",
          ),
        },
        {
          label: t(
            "C. Validation metrics are only computed after epoch 500",
            "C. 因为前 500 轮根本没算验证分数",
          ),
          correct: false,
          feedback: t(
            "Drag the slider to epoch 1 on the right—pseudo-Dice is logged at every single epoch from the very start.",
            "把右侧滑块拉到第 1 轮就能看到，每一轮都实时记录了验证分数。",
          ),
        },
      ],
    }) +
    callout(
      "warning",
      t(
        "Reality check · Two caveats when reading the right-hand viewer",
        "冷静复盘 · 读右侧图像与曲线时别忽略两件事",
      ),
      `<p>${t(
        "<b>1. Feature maps are contrast-stretched per layer:</b> each map displays the mean of absolute channel responses on the central slice of one Case 01 patch, stretched independently to 0–255. Bright means strong activation relative to that layer—not high HU.<br><b>2. Validation curves are patch scores, not whole-case clinical audits:</b> the plotted Dice is computed on foreground-sampled validation patches during training. Real whole-volume inference still combines overlapping sliding windows, and missed fine vessels or tiny lesions only reveal themselves when we audit full cases in <b>Lessons 15–18 & 27</b>.",
        "<b>1. 特征图是逐层独立拉伸的：</b>右侧每层展示的是病例 01 单个输入块中间切片上，所有通道响应绝对值的均值，再各自独立拉伸对比度。亮只代表「在该层相对激活更强」，不是 HU 亮度。<br><b>2. 训练曲线是滑块分数，不等于整例实测：</b>曲线上记录的是训练期间在前景抽样块上的验证伪 Dice。整套 CT 的真实表现还要经过滑窗融合，而且细血管断没断、小病灶漏没漏，必须回到后面<b>第 15–18 课和第 27 课</b>的整例审计里见真章。",
      )}</p>`,
    )
  );
}

function segmentsLesson() {
  const couinaudTerm = term(
    "couinaud",
    t("Couinaud classification", "Couinaud 八段分类"),
    t("Couinaud Functional Segments", "Couinaud 功能肝段"),
    t(
      "Named after French surgeon Claude Couinaud (1957). Rather than cutting along surface ligaments, it divides the liver by internal vascular plumbing—three hepatic veins vertically, portal bifurcation horizontally.",
      "由法国外科医生 Claude Couinaud 于 1957 年提出。它不按肝脏表面的韧带划分，而是顺着内部「水电管网」切分：三条肝静脉作竖向界墙，门静脉左右干平面作横向赤道。",
    ),
  );

  return (
    brief({
      time: t("~6 min · Functional liver anatomy", "约 6 分钟 · 功能肝脏解剖"),
      level: t("Interactive 3D segment isolation", "联动右侧三维八肝段"),
      goals: [
        t(
          "Build a clean spatial map of S1 (caudate), S2–S4 (functional left), and S5–S8 (functional right) using hepatic & portal veins as landmarks.",
          "用肝静脉和门静脉当坐标系，一眼记住 S1（尾状叶）、S2–S4（功能左肝）和 S5–S8（功能右肝）。",
        ),
        t(
          "Understand how our teaching atlas guarantees every single reference-liver voxel is accounted for via nearest-boundary fill.",
          "看懂「边界补齐（Boundary fill）」怎么把 AI 漏标的外缘体素按物理距离归位，保证八段体积之和严格等于全肝。",
        ),
        t(
          "Recognize why volume conservation still does NOT verify internal segment planes without independent anatomical ground truth.",
          "分清一个重要界限：八段加起来等于全肝，不等于内部段界已经过金标准验证。",
        ),
      ],
    }) +
    `<h3>${t("1. Why surgeons care about plumbing, not surface creases", "一、为什么外科不按表面切，而要按内部「水电管网」分八段？")}</h3>` +
    `<p>${t(
      `Look at an anatomical textbook and you might expect "left lobe vs right lobe" to follow the visible ligament crease on the liver's surface. In surgery, that crease is misleading. The ${couinaudTerm} splits the liver into eight self-contained functional units: three <b>hepatic veins</b> act like vertical walls dividing four sectors, while the horizontal <b>portal vein plane</b> slices upper from lower. Each unit gets its own portal inflow and bile duct—so a surgeon can resect S6 + S7 while S1–S5 and S8 stay completely perfused.`,
      `只看肝脏外表，很容易以为顺着表面的镰状韧带就能分清左右肝。但在肝外科里，真正决定「切哪块不会让邻居缺血坏死」的是内部血管！${couinaudTerm}把肝脏分成八户独立供水排水的公寓：三条<b>肝静脉</b>像竖直承重墙切出四个扇区，<b>门静脉主干平面</b>像楼板切出上下两层。<b>S1（尾状叶）</b>最特殊，直接引流进下腔静脉；<b>S2–S4</b> 构成功能左肝，<b>S5–S8</b> 构成功能右肝。`,
    )}</p>` +
    figure({
      src: "./illustrations/couinaud-anatomy.webp",
      alt: t(
        "Frontal anatomical diagram of the liver partitioned into eight muted color-coded Couinaud segments organized around three vertical blue hepatic veins and a horizontal terracotta portal trunk",
        "正面视角肝脏解剖图：围绕三条竖向蓝色肝静脉与一条横向砖红色门静脉，清晰分出八个不同柔和色块的 Couinaud 肝段",
      ),
      title: t(
        "The liver's internal architecture: hepatic walls & portal plumbing",
        "一图记住 Couinaud 八段：肝静脉作「墙」，门静脉入「户」",
      ),
      caption: t(
        "Every segment sits in its own vascular compartment. Click any row in the right-hand table—or use the chips below—to isolate individual segments on Case 01's 3D liver.",
        "每个肝段都是独立血管单元。点击右侧表格任意一行，或点下方快捷按钮，可以在病例 01 的真实三维肝脏上单独拎出各个肝段。",
      ),
      legend: [
        ["#9877b0", "S1"],
        ["#6093c2", "S2–S4 (" + t("Left", "左肝") + ")"],
        ["#db8443", "S5–S8 (" + t("Right", "右肝") + ")"],
      ],
    }) +
    callout(
      "try",
      t(
        "Isolate segments on the 3D liver on the right",
        "一键在右侧三维肝脏上拎出关键肝段",
      ),
      `<div class="z2h-chip-row">${chip(
        t("Isolate S1 (Caudate)", "单独看 S1 尾状叶"),
        { focus: 1 },
      )}${chip(t("Isolate S4 (Left medial)", "单独看 S4 左内叶"), {
        focus: 4,
      })}${chip(t("Isolate S8 (Right ant. sup.)", "单独看 S8 右前上段"), {
        focus: 8,
      })}${chip(t("Show all 8 segments", "恢复八段全景"), { focus: 0 })}</div>`,
    ) +
    `<h3>${t("2. Accounting for every voxel: what 'Boundary fill' actually does", "二、每个体素都要有归属：什么是「边界补齐」？")}</h3>` +
    `<p>${t(
      "When TotalSegmentator's CT segment model (<code>Dataset570</code>) predicts S1–S8, its outer liver contour rarely matches the expert whole-liver reference mask pixel for pixel—some border voxels inside the reference liver get predicted as background, while some predicted voxels spill outside. To make volume math cleanly conservative in this teaching atlas, we <b>clip</b> predictions to the reference liver and assign any missing interior voxel to whichever segment boundary sits closest in physical millimeters.",
      "当你用 TotalSegmentator 的 <code>Dataset570</code> 预测八肝段时，AI 勾出的肝脏外轮廓和专家画的全肝参考轮廓不可能百分百严丝合缝——边缘总会多出几格，也会漏标几格。为了让后面的切除体积算账完全守恒，教学模型先将预测<b>裁剪</b>在参考全肝内，再把参考肝内空缺的体素，按真实物理毫米距离分给最近的肝段边界（表格底部的「边界补齐」就是这部分体积）。",
    )}</p>` +
    predict({
      id: "segments-gt",
      prompt: t(
        "In Case 01, the volumes of S1 through S8 add up to 100.0% of the expert reference liver volume. Does that mean the internal boundaries between S5, S6, S7, and S8 are ground-truth verified?",
        "在右侧病例 01 里，S1 到 S8 八个肝段的体积加起来严格等于专家参考全肝的 100.0%。这能说明 S5、S6、S7、S8 之间的内部段界也是专家金标准吗？",
      ),
      options: [
        {
          label: t(
            "A. Yes—exact volume conservation proves the eight segments are clinically exact",
            "A. 能——体积严丝合缝守恒，说明每个内部段界都准确无误",
          ),
          correct: false,
          feedback: t(
            "Careful! Clipping + boundary fill only guarantees the outer envelope matches the whole-liver reference mask. The TCIA dataset provides NO separate ground-truth masks for internal Couinaud planes—those remain Dataset570 predictions requiring expert visual check against the hepatic veins!",
            "千万别掉进这个坑！裁剪加边界补齐只保证了「外壳」对齐参考全肝。TCIA 公开数据并没有单独标注内部 Couinaud 段界，内部切分依然来自 Dataset570 模型预测，需要结合肝静脉走向人工复核。",
          ),
        },
        {
          label: t(
            "B. No—only the outer whole-liver envelope came from the reference; internal Couinaud planes are still AI predictions",
            "B. 不能——只有外轮廓来自专家全肝标注，内部段界仍是 AI 预测结果",
          ),
          correct: true,
          feedback: t(
            "Exactly right. Knowing what is measured truth versus what is modeled partition is essential scientific hygiene before running any virtual resection!",
            "非常清醒！在做虚拟切除前，必须清清楚楚分清哪部分是参考真值、哪部分是模型推演。",
          ),
        },
      ],
    }) +
    recipe({
      title: t(
        "Step-by-step: Generate Couinaud segments in 3D Slicer",
        "展开实操步骤：在 3D Slicer 中运行肝段分割",
      ),
      steps: [
        t(
          "In <code>TotalSegmentator</code>, select the original CT as input and choose task <code>liver: segments</code> (<code>Dataset570</code>).",
          "在 <code>TotalSegmentator</code> 中选择原始 CT，任务选 <code>liver: segments</code>（权重 <code>Dataset570</code>）。",
        ),
        t(
          "Create a fresh segmentation output so it stays separate from your vessel/lesion output, then click <b>Apply</b>.",
          "新建独立的输出分割对象（别覆盖血管/病灶层），点击 <b>Apply</b>。",
        ),
        t(
          "Open <code>Segment Statistics</code> to compute per-segment mL tables and cross-check that hepatic veins run right along the borders between sectors.",
          "打开 <code>Segment Statistics</code> 统计各段体积，并叠回静脉视图核对三条肝静脉是否正好走在段界上。",
        ),
      ],
    })
  );
}

function planLesson() {
  const flrTerm = term(
    "flr",
    t("Future Liver Remnant (FLR)", "预留残肝比例（FLR）"),
    t("Future Liver Remnant (FLR)", "预留残肝体积比例"),
    t(
      "The percentage of healthy, tumor-free liver parenchyma left behind after simulated resection. Leaving too little functional remnant risks post-hepatectomy liver failure.",
      "模拟切掉目标肝段后，留下来、且扣除病灶之后的健康肝实质占比。残肝留得太少，术后可能发生肝功能衰竭。",
    ),
  );

  return (
    brief({
      time: t(
        "~7 min · Surgical volume arithmetic",
        "约 7 分钟 · 虚拟切除算账",
      ),
      level: t(
        "Interactive 3D resection animation sync",
        "联动右侧三维分离动画",
      ),
      goals: [
        t(
          "Play with classic anatomic resections (Right lobe S5–8, Right posterior S6–7, Left lobe S2–4) and watch remnant vs residual tumor trade off in real time.",
          "亲手切换经典切肝方案（右半肝、右后区、左半肝），实时看保留肝体积与残留病灶的拉锯战。",
        ),
        t(
          "Derive why surgeons exclude tumor volume from BOTH numerator and denominator when computing healthy remnant fraction.",
          "从零推导出「扣瘤后比例」为什么分子分母都要扣掉病灶，明白直接除以全肝会怎么骗人。",
        ),
        t(
          "Distinguish an idealized whole-segment simulation from TCIA's retrospective postoperative remnant reconstruction.",
          "看清「整段几何模拟」与「术后回顾性重建保留区」这两种完全不同的定义。",
        ),
      ],
    }) +
    `<h3>${t("1. The surgeon's trade-off: clear the tumor, spare the liver", "一、外科最硬的算术题：切掉多少才既干净又安全？")}</h3>` +
    `<p>${t(
      `Every liver resection balances two rival numbers: remove enough segments so zero tumor stays behind, yet keep enough functioning liver—the ${flrTerm}—to sustain life. On the right, try comparing a <b>Right lobe (S5–8)</b> removal against a <b>Right posterior (S6, S7)</b> removal on Case 01. Play the 3D separation animation: every lesion fragment travels with the segment it sits inside, making residual tumor immediately visible in bright gold.`,
      `每一次切肝都在两项指标之间走钢丝：切得多，病灶清得更干净，但留给患者的健康肝越少；切得少，${flrTerm} 更充裕，却可能把病灶留在保留侧。在右侧病例 01 上，你可以一键对比「右半肝（S5–8）」和「右后区（S6、S7）」，点击播放三维分离动画——病灶片段会跟着各自所在的肝段一起移开，残留在保留区的病灶会以醒目金色亮出来。`,
    )}</p>` +
    callout(
      "try",
      t(
        "Run three resection plans on Case 01 right now",
        "一键在右侧播放并对比三种切肝方案",
      ),
      `<div class="z2h-chip-row">${chip(
        t("Right lobe (S5–8) + animate", "右半肝 (S5–8) 并播放分离"),
        { preset: 2, play: true },
      )}${chip(t("Right posterior (S6, S7)", "右后区 (S6, S7)"), {
        preset: 3,
      })}${chip(t("Left lobe (S2–4)", "左半肝 (S2–4)"), {
        preset: 1,
      })}${chip(
        t("Toggle retrospective remnant overlay", "叠加参考保留区轮廓"),
        {
          remnant: true,
        },
      )}</div>`,
    ) +
    `<h3>${t("2. Why we subtract tumor from BOTH numerator and denominator", "二、算残肝比例，为什么要「扣瘤」？")}</h3>` +
    `<p>${t(
      "Suppose a 1,600 mL liver contains a massive 300 mL tumor inside the right lobe, leaving 1,300 mL of actual working liver tissue. If you resect the right lobe (taking the entire 300 mL tumor with it) and keep 520 mL of clean left liver, what percentage of the patient's <em>healthy</em> liver did you preserve? Naive division gives <code>520 / 1600 = 32.5%</code>—which looks dangerously low only because the dead tumor inflated the denominator! Excluding tumor from both sides gives the true functional fraction: <code>520 / (1600 − 300) = 40.0%</code>.",
      "打个比方：一颗 1,600 mL 的肝脏里，右叶长了一颗 300 mL 的大肿瘤，真正能干活的健康肝实质其实只有 1,300 mL。现在切掉右叶（把 300 mL 肿瘤一并拿掉），留下 520 mL 干干净净的左肝。如果你拿 520 直接除以全肝 1,600，算出来只有 <code>32.5%</code>，吓人一跳——其实是被切掉的大肿瘤把分母撑虚胖了！分子分母同时扣掉病灶，才是真实的健康肝保留率：<code>520 / (1600 − 300) = 40.0%</code>。",
    )}</p>` +
    underHood({
      title: t(
        "Show exact volume conservation & lesion-excluded FLR formula",
        "展开看：体积守恒与扣瘤后残肝比例公式",
      ),
      tag: "Arithmetic",
      formula:
        "mL = voxels × (dx × dy × dz) / 1000   |   FLR_clean = (L_keep − B_keep) / (L_all − B_all)",
      notes: [
        t(
          "<code>L_keep</code> is the retained segment volume, <code>B_keep</code> is the tumor union inside the retained segments, and <code>B_all</code> is the total intra-hepatic tumor union.",
          "<code>L_keep</code> 为保留肝段体积，<code>B_keep</code> 为保留区内病灶并集体积，<code>B_all</code> 为参考全肝内总病灶并集体积。",
        ),
        t(
          "Because nested SEG labels overlap, <code>B_keep</code> and <code>B_all</code> always use the spatial <b>union</b> so no tumor voxel is subtracted twice.",
          "因为参考 SEG 标签可能重叠，扣除时始终使用空间<b>并集</b>，绝不重复扣减。",
        ),
      ],
    }) +
    predict({
      id: "plan-remnant-def",
      prompt: t(
        "Turn on the purple 'Overlay reference remnant' checkbox on the right. Notice it rarely matches any whole-segment preset 100%. Why?",
        "勾选右侧的紫色「叠加参考保留区」——你会发现它和任何一组整段预设都很难 100% 严丝合缝。为什么？",
      ),
      options: [
        {
          label: t(
            "A. Real surgeons often perform non-anatomic or curved resections tailored to vessel proximity and pathology margins—so the retrospective remnant doesn't follow idealized whole-segment lines",
            "A. 真实手术往往会围绕血管与病理切缘走非规则/曲面切线，因此根据术后影像重建的保留区不会死板对齐整段边界",
          ),
          correct: true,
          feedback: t(
            "Exactly. The purple overlay is reconstructed retrospectively on the preoperative CT from actual postoperative scans and/or pathology margins. Whole-segment toggles are clean geometric exercises—in Lessons 13 and 22 we upgrade to curved Bézier cuts!",
            "完全正确！紫色轮廓是研究者依据术后 CT 和病理切缘在术前 CT 上回顾性还原出来的真实保留区。按整段勾选只是几何热身——第 13 课和第 22 课我们就会进阶到弯曲的贝塞尔手术切面！",
          ),
        },
        {
          label: t(
            "B. The purple overlay comes from a different patient",
            "B. 紫色轮廓来自另一位患者的肝脏",
          ),
          correct: false,
          feedback: t(
            "It belongs to the exact same patient on the same preoperative CT—it simply reflects the real surgical transection plane rather than rigid whole-segment boundaries.",
            "它来自同一位患者的同一份术前 CT，只是反映了真实的手术切线，而非理想化的整段界限。",
          ),
        },
      ],
    }) +
    recipe({
      title: t(
        "Step-by-step: Simulate segment removal with Logical Operators in 3D Slicer",
        "展开实操步骤：在 3D Slicer 里用布尔运算复算残肝",
      ),
      steps: [
        t(
          "Duplicate your segmentation in <code>Data</code> and set <code>Segment Editor → Masking</code> to <b>Allow overlap</b>.",
          "在 <code>Data</code> 中复制一份分割，在 <code>Segment Editor → Masking</code> 里开启<b>允许重叠（Allow overlap）</b>。",
        ),
        t(
          "Use <code>Logical operators → Union</code> to merge your chosen removed segments into one removal mask.",
          "用 <code>Logical operators → Union</code> 把选定要切除的几个肝段合并为一个移除掩膜。",
        ),
        t(
          "<code>Subtract</code> that removal mask from the whole liver to obtain the retained region, then <code>Intersect</code> the retained region with the lesion mask to find remaining tumor volume.",
          "从全肝中 <code>Subtract</code> 掉移除掩膜得到保留区，再与病灶掩膜做 <code>Intersect</code> 求保留侧残留病灶体积。",
        ),
      ],
    }) +
    callout(
      "warning",
      t("Clinical boundary", "临床边界提醒"),
      `<p>${t(
        "Volume percentage alone never clears a patient for surgery. Liver parenchymal quality (cirrhosis/chemo injury), inflow perfusion, venous outflow drainage, and microscopic resection margins all require separate clinical evaluation.",
        "单纯的几何体积百分比绝不能单独判定能否手术。肝实质质量（有无肝硬化或化疗损伤）、动脉/门脉灌注、肝静脉回流及病理切缘都必须独立评估。",
      )}</p>`,
    )
  );
}

function compareLesson() {
  const hd95Term = term(
    "hd95",
    t("HD95 (95th-percentile Hausdorff Distance)", "HD95（95% 豪斯多夫距离）"),
    t("Symmetric HD95 in mm", "双向第 95 百分位边界距离"),
    t(
      "For every boundary voxel of A, find the nearest boundary voxel of B in mm and take the 95th percentile. Repeat from B to A, then keep the larger of the two. Immune to a single noisy speck yet ruthless against a distant missed lesion.",
      "对 A 的每个边界体素找离 B 边界最近的毫米距离，取第 95 百分位；反过来从 B 到 A 再算一次，取两者较大值。既容忍个别毛刺，又能狠狠揪出远处整灶漏检。",
    ),
  );

  return (
    brief({
      time: t(
        "~7 min · Quantitative error auditing",
        "约 7 分钟 · 分割误差审计",
      ),
      level: t(
        "Interactive 8×8 HD95 outlier sandbox + real Python code",
        "含 8×8 HD95 沙盒 + 真实源码",
      ),
      goals: [
        t(
          "Feel the opposite personalities of Dice (bulk overlap) vs HD95 (worst-case boundary error) on an interactive 8×8 pixel grid.",
          "在 8×8 像素画板上亲手感受 Dice（看大块重合）与 HD95（盯最远边界失误）截然相反的脾气。",
        ),
        t(
          "Understand why HD95 MUST be computed in BOTH directions and why we take the 95th percentile instead of 100% max.",
          "懂透 HD95 为什么必须「双向计算取大值」，以及为什么取第 95 百分位而非最大值。",
        ),
        t(
          "Read the exact 8-line SciPy implementation from this repository and audit real orange/blue/green disagreements on the right.",
          "读懂本仓库真实的 8 行 SciPy 实现，再去右侧把 3D 误差和 2D 橙/蓝/绿切片一一对照。",
        ),
      ],
    }) +
    `<h3>${t("1. Why one metric is never enough: Dice vs HD95", "一、为什么一个分数永远不够？——Dice 和 HD95 的「性格反差」")}</h3>` +
    `<p>${t(
      `<b>Dice</b> asks a cozy bulk question: <code>2 × |A ∩ B| / (|A| + |B|)</code>—what fraction of the total volume agrees? That makes it blind to spatially tiny errors far away from the main organ. ${hd95Term} asks the exact opposite question: walk along every surface boundary voxel in millimeters—how far away is the worst 5% tail of boundary mistakes? Try flipping the single stray blue pixel in the bottom-right corner of the sandbox below and watch both numbers react.`,
      `<b>Dice</b> 问的是一个宽容的体积问题：<code>2 × 交集 / (参考 + 预测)</code>——大块头重合了多少？所以它对远离主体的零星失误几乎视而不见。${hd95Term} 问的恰好相反：沿着两者的外表面逐点量毫米距离，错得最离谱的那 5% 边界到底偏出去了多远？点掉下面画板右下角那一格蓝色噪点，亲眼看两个数字天壤之别的反应。`,
    )}</p>` +
    metricSandboxLab("outlier") +
    callout(
      "aha",
      t(
        "Why BOTH directions (A→B and B→A)?",
        "为什么必须算「双向距离」再取较大值？",
      ),
      `<p>${t(
        "Imagine the AI predicts ONLY the left half of the liver perfectly, and leaves the entire right half blank. Every predicted boundary voxel sits right on top of the true liver, so one-way distance <code>Pred → Ref</code> is nearly <b>0 mm</b>! Only when you also measure <code>Ref → Pred</code> do the missed right-lobe voxels scream out a massive 80 mm error. Taking <code>max(P95(A→B), P95(B→A))</code> guarantees neither false positives nor huge misses can hide.",
        "想象 AI 只把左半肝预测得完美无缺，却把整个右半肝忘得一干二净。此时每个预测点都紧贴参考肝，单向测「预测 → 参考」距离几乎是 <b>0 mm</b>！只有反过来测「参考 → 预测」，被漏掉的右肝边界才会报出几十毫米的巨额误差。所以必须双向都算、取更大者，让多报和漏检谁也藏不住。",
      )}</p>`,
    ) +
    underHood({
      title: t(
        "Show the real 8-line HD95 implementation from research/atlas/metrics.py",
        "展开看：本仓库 research/atlas/metrics.py 里的真实 8 行 HD95 代码",
      ),
      tag: "Python · SciPy",
      formula:
        "HD95(A, B) = max( percentile_95(d(∂A → ∂B)),  percentile_95(d(∂B → ∂A)) )",
      code: `<span class="cm"># Extract 6-neighbor surface voxels and scale to physical mm</span>
a = np.<span class="ck">argwhere</span>(ref ^ ndi.binary_erosion(ref)) * spacing
b = np.<span class="ck">argwhere</span>(pred ^ ndi.binary_erosion(pred)) * spacing

<span class="cm"># Fast nearest-boundary lookup in BOTH directions via cKDTree</span>
ab = cKDTree(b).<span class="ck">query</span>(a)[<span class="cn">0</span>]
ba = cKDTree(a).<span class="ck">query</span>(b)[<span class="cn">0</span>]
hd95_mm = <span class="ck">float</span>(<span class="ck">max</span>(np.percentile(ab, <span class="cn">95</span>), np.percentile(ba, <span class="cn">95</span>)))`,
      notes: [
        t(
          "<code>mask ^ binary_erosion(mask)</code> is a gorgeous 1-line trick: eroding strips the 1-voxel outer skin, and XOR recovers ONLY that exact skin!",
          "<code>mask ^ binary_erosion(mask)</code> 是非常精妙的一行技巧：腐蚀剥掉最外层 1 格表皮，再和原掩膜异或，剩下的正好就是纯边界点！",
        ),
        t(
          "Multiplying voxel indices by <code>spacing</code> converts `[k, j, i]` into true physical millimeters before querying the k-d tree.",
          "在建 k-d 树之前先把索引乘上三轴 <code>spacing</code>，查出来的就是直接可用的物理毫米距离。",
        ),
      ],
    }) +
    callout(
      "try",
      t(
        "Audit all three organs on the right-hand 3D + CT view",
        "一键在右侧三维与切片上切换三类误差",
      ),
      `<p>${t(
        "Color legend on the right: <b>green = overlap</b>, <b>orange = reference only (missed)</b>, <b>blue = prediction only (extra)</b>. Notice that whole-liver comparison uses the raw uncorrected union of predicted segments, while vessel scoring is scoped inside the reference liver:",
        "右侧色彩含义：<b>绿色 = 重合</b>，<b>橙色 = 仅参考（漏检）</b>，<b>蓝色 = 仅预测（多报）</b>。注意全肝对照使用未经修正的八段预测并集，血管评估则限定在参考肝脏内：",
      )}</p><div class="z2h-chip-row">${chip(
        t("Audit Lesions", "核对病灶误差"),
        { type: "tumor", layer: "both" },
      )}${chip(t("Audit Whole Liver", "核对全肝外轮廓误差"), {
        type: "whole",
        layer: "both",
      })}${chip(t("Audit Veins", "核对血管误差"), {
        type: "veins",
        layer: "both",
      })}${chip(t("Check raw CT slice", "切回纯灰度核对原图"), {
        layer: "raw",
      })}</div>`,
    )
  );
}

function veinsLesson() {
  const cldiceTerm = term(
    "cldice",
    t("clDice (Centerline Dice)", "clDice（中心线 Dice）"),
    t("Topology-aware Centerline Dice", "关注血管连通性的中心线 Dice"),
    t(
      "Extracts the 1-voxel skeleton of both prediction and reference, measures how much predicted skeleton sits inside the reference mask (precision) and how much reference skeleton sits inside the predicted mask (recall), then takes their harmonic mean.",
      "分别提取预测和参考的 1 格宽骨架：看预测骨架落入参考掩膜的比例（精度）与参考骨架落入预测掩膜的比例（召回），再取调和平均——哪怕粗主干全对，断掉细枝也会立刻扣分。",
    ),
  );

  return (
    brief({
      time: t(
        "~9 min · Vascular topology & benchmark",
        "约 9 分钟 · 血管拓扑与十例评测",
      ),
      level: t(
        "Interactive 10-case spacing chart + clDice code",
        "含十例层距散点图 + 真实 clDice 源码",
      ),
      goals: [
        t(
          "Understand why volume Dice masks snapped 1.5 mm peripheral branches—and how centerline Dice (clDice) exposes topological breaks.",
          "明白为什么体积 Dice 会掩盖 < 2 mm 细支断裂，以及 clDice 怎样一针见血地揪出拓扑断枝。",
        ),
        t(
          "Explore all ten public cases plotted against slice spacing (1.5 to 7.5 mm) to see where portal vs hepatic coverage drops.",
          "在十例全景散点图上对照 CT 层距（1.5–7.5 mm）与门/肝静脉覆盖率，点击任意病例直接深入查错。",
        ),
        t(
          "Evaluate two classic post-processing ideas below—HU region growing and reference-seed splitting—and see why shortcuts have hard limits.",
          "读懂下方两组真实对照实验（HU 区域生长与参考种子分离），看清「简单后处理」为什么救不了缺失细枝。",
        ),
      ],
    }) +
    `<h3>${t("1. Why a 0.96 Dice vessel model can still snap a branch in half", "一、为什么体积 Dice 0.96 的血管模型，依然可能把细支截断？")}</h3>` +
    `<p>${t(
      `A blood vessel's cross-sectional area grows with the <b>square of its radius</b> (πr²). That means a 6 mm central trunk contains <b>16× more voxels per millimeter</b> than a 1.5 mm peripheral branch! Standard volume Dice weights every voxel equally, so nailing the thick central trunks guarantees a flattering score even if every tiny distal twig vanishes. ${cldiceTerm} flips the voting system: shrink every tube down to a 1-voxel-wide centerline via Lee thinning so a 1 mm peripheral branch gets the <em>exact same vote per millimeter</em> as the main trunk.`,
      `血管截面积与半径平方成正比（πr²）——一根 6 mm 粗的主干，每毫米包含的体素数是 1.5 mm 细支的 <b>16 倍</b>！普通体积 Dice 按体素数平权投票，只要粗主干画准，哪怕外周细枝全断光，分数依然很好看。${cldiceTerm} 彻底改写了投票规则：先用 Lee 细化把粗主干和细末梢全都压成 1 格宽的中心线，于是每毫米细支拥有和粗主干完全相同的话语权！`,
    )}</p>` +
    metricSandboxLab("vessel") +
    underHood({
      title: t(
        "Show the real 10-line clDice implementation from research/atlas/metrics.py",
        "展开看：本仓库 research/atlas/metrics.py 里的真实 10 行 clDice 代码",
      ),
      tag: "Python · scikit-image",
      formula:
        "tprec = |Skel(P) ∩ R| / |Skel(P)|   |   trec = |Skel(R) ∩ P| / |Skel(R)|   |   clDice = 2·tprec·trec / (tprec + trec)",
      code: `reference = (portal | hepatic) & liver
predicted = combined & liver

<span class="cm"># Topology precision: predicted centerline inside reference mask</span>
tprec = fraction(np.<span class="ck">count_nonzero</span>(skeletonize(predicted, method=<span class="cs">'lee'</span>) & reference),
                 np.<span class="ck">count_nonzero</span>(skeletonize(predicted, method=<span class="cs">'lee'</span>)))

<span class="cm"># Topology recall: reference centerline inside predicted mask</span>
trec  = fraction(np.<span class="ck">count_nonzero</span>(skeletonize(reference, method=<span class="cs">'lee'</span>) & predicted),
                 np.<span class="ck">count_nonzero</span>(skeletonize(reference, method=<span class="cs">'lee'</span>)))

cldice = <span class="cn">2</span> * tprec * trec / (tprec + trec)`,
      notes: [
        t(
          "Notice how Dataset008 outputs a single combined vessel class, while the expert reference splits Portal (PV) and Hepatic (HV). We measure each tree's coverage separately against that shared prediction inside the reference liver.",
          "注意 008 输出的是合并血管掩膜，而参考标注区分了门静脉与肝静脉；因此我们在参考肝范围内分别统计每棵参考树被合并预测覆盖了多少。",
        ),
      ],
    }) +
    `<h3>${t("2. Ten cases side by side: where do fine branches actually vanish?", "二、把十例放在一起看：细血管到底丢在了哪里？")}</h3>` +
    `<p>${t(
      "Look at the interactive 10-case chart below and the radius breakdown underneath it. Across all ten public scans, coverage drops sharpest on branches with local radius <code>< 2 mm</code>, and thick-slice scans (5.0–7.5 mm spacing) blur thin horizontal branches right between consecutive slices—no single pixel ever holds full vessel contrast (partial-volume effect).",
      "看下面这张十例全景图和紧随其后的按管径分组柱状图：几乎所有病例的失分重灾区都集中在局部半径 <code>< 2 mm</code> 的细支；当扫描层距拉宽到 5.0–7.5 mm 时，水平走向的细血管容易落进两层之间的「部分容积效应」里，亮度被周围肝实质摊平而隐身。",
    )}</p>` +
    veinSpacingChartLab() +
    callout(
      "try",
      t(
        "Inspect Portal vs Hepatic coverage separately on the right",
        "在右侧三维与 CT 上分别查门静脉和肝静脉",
      ),
      `<div class="z2h-chip-row">${chip(
        t("Combined errors", "查看合并血管误差"),
        { type: "veins", layer: "both" },
      )}${chip(t("Portal tree coverage", "仅核对门静脉覆盖"), {
        type: "pv",
        layer: "both",
      })}${chip(t("Hepatic tree coverage", "仅核对肝静脉覆盖"), {
        type: "hv",
        layer: "both",
      })}</div>`,
    ) +
    predict({
      id: "veins-grow",
      prompt: t(
        "Since missing vessels are often slightly bright on contrast CT, someone proposes a quick fix: grow the AI mask outward by up to 3 mm into any neighboring voxel brighter than 150 HU. Before checking the table below, what happens across our 10 cases?",
        "有人提议一个看似聪明的补救法：既然漏掉的细血管在增强 CT 上通常偏亮，不如从 AI 预测往外扩张 3 mm，把邻居里超过 150 HU 的体素统统收进来！先猜猜看，在十例实测里结果如何？",
      ),
      options: [
        {
          label: t(
            "A. Dice jumps sharply on almost every scan—simple thresholding solves missing twigs",
            "A. 几乎每例的 Dice 都大幅飙升——简单阈值生长就能解决漏枝",
          ),
          correct: false,
          feedback: t(
            "Check the 'Does region growing help?' table below: at 150 HU only 2 of 10 cases improved Dice! Bright liver parenchyma, noisy edges, and nearby contrast streaks flood the grown mask with false positives faster than it rescues real vessels.",
            "看下面「区域生长有效吗？」的实测表：150 HU 下十例里只有 2 例 Dice 略升！周围偏亮的肝实质与造影边缘会顺着 26 邻域涌入大量多报，反而把整体精度拉低。",
          ),
        },
        {
          label: t(
            "B. It leaks into bright liver tissue and adds extra false-positive mL—only 2 of 10 cases actually improve Dice at 150 HU",
            "B. 很容易泄进偏亮的肝实质造成大量多报——150 HU 下十例中只有 2 例 Dice 真正提升",
          ),
          correct: true,
          feedback: t(
            "Spot on! Intensity alone is too ambiguous near vessel walls. That is why Lesson 25 builds a proper geometric + neighborhood classifier to separate veins instead of raw HU thresholding.",
            "一针见血！紧贴管壁处单纯靠 HU 亮度根本分不清血管壁和偏亮实质——这正是第 25 课要用多维邻域几何特征来训练分类器的原因。",
          ),
        },
      ],
    })
  );
}

export function coreGuide(slug) {
  switch (slug) {
    case "slicer":
      return slicerLesson();
    case "lesions":
      return lesionsLesson();
    case "reconstruct":
      return reconstructLesson();
    case "network":
      return networkLesson();
    case "segments":
      return segmentsLesson();
    case "plan":
      return planLesson();
    case "compare":
      return compareLesson();
    case "veins":
      return veinsLesson();
    default:
      return null;
  }
}
