import {
  mountSpacing,
  spacingExercise,
  territoryExercise,
  mountTerritory,
} from "./spatial-exercises.js";
import { samples, mountRay, rayLab } from "./ray.js";
import { t, link } from "./common.js";
import "./e00.css";

function compare(left, right, a, b, caption) {
  return `<figure class="wipe">
    <div class="wipe-frame">
      <img src="./e00/${right}.webp" alt="${b}">
      <img src="./e00/${left}.webp" alt="${a}">
      <span aria-hidden="true">↔</span>
      <input type="range" value="50" aria-label="${t("Compare", "拖动对比")} ${a} / ${b}">
    </div>
    <figcaption><b>${a}</b><b>${b}</b></figcaption>
    <p>${caption}</p>
  </figure>`;
}

export function experiment(key) {
  switch (key) {
    case "e00":
      return {
        label: t("Preset comparison", "预设对照"),
        source: "3D Slicer · CTChest",
        intro: t(
          "Find the stack of vertebrae just right of centre. Drag the divider across it. Both images come from the same 139 slices, viewed from the same angle. Which preset lets you count more vertebrae?",
          "找到画面中间偏右、像积木一样叠起来的椎骨。把分界线来回拖过它。两边用的是同一组 139 层 CT，角度也一样。哪边更容易数出椎骨？",
        ),
        body: `<h3>${t("One scan, two views", "同一组 CT，为什么脊柱突然清楚了？")}</h3><p>${t("In the reconstruction lesson we drew the outer surface of a labelled organ. Here Slicer looks into all 139 CT slices. Each pixel collects colour along a line through the scan. The front chest wall can therefore hide the spine even when no separate chest model exists.", "在三维重建课里，我们先标出器官，再提取外表面。这次 Slicer 直接读取 139 层 CT。屏幕上的一个像素，会汇集一条视线经过的许多采样点。即使没有单独画出胸壁模型，前胸的组织也能挡住更深处的脊柱。")}</p><h3>${t("Trace one vertebra", "把视线固定在一节椎骨上")}</h3><p>${t("Move the divider all the way left to see the chest preset. Locate the stack of vertebrae just right of centre, behind the ribs. Slowly move the divider right. The horizontal gaps fade into the reddish foreground even though the shape of the rib cage stays registered.", "先把分界线拖到最左端，露出胸部增强预设。沿肋骨向中间偏右看，找到一节节叠起来的椎骨。记住其中一道横向缝隙，再把分界线慢慢向右拖。肋骨的位置始终相同，缝隙却逐渐被红褐色的前景遮住。")}</p><h3>${t("How foreground opacity builds up", "前景怎样遮挡脊柱")}</h3><p>${t("The spine is clearer on the right. Each ray accumulates colour and opacity along its path. Even a faint contribution from many samples in front can hide the spine. A preset maps CT intensity to colour and opacity. Its name does not tell you which tissue each voxel belongs to.", "右图的椎骨更清楚。渲染器沿着视线穿过 CT，逐点累积颜色和不透明度。前方很多点即使各自只遮住一点光，叠起来也会挡住脊柱。预设用一套传递函数给不同 CT 值分配颜色和不透明度。仅凭预设名无法判定一个点属于哪种组织。")}</p>${rayLab()}<h3>${t("Why a small difference matters", "单点只差 7%，为什么整片都变了？")}</h3><p>${t("Imagine twenty identical samples at 50 HU. With CT-Bone each transmits 92.77% of the incoming contribution. After twenty steps only about 22% remains. The chest preset assigns zero opacity at 50 HU, letting the full contribution through. The next lesson lets you inspect both curves.", "假设射线连续经过 20 个 50 HU 的采样点。CT-Bone 下，每个点留下 92.77% 的透射率，连乘 20 次后约剩 22%。胸部增强预设将 50 HU 的不透明度设为零，同样的 20 步后仍有 100%。下一课可以直接比较两套曲线的读数。")}</p>`,
        lab: `${compare("bone", "chest", "CT-Bone", "CT-Chest-Contrast-Enhanced", t("Slicer CTChest · Drag or use the arrow keys to compare captures.", "Slicer CTChest · 拖动分界线对比截图，或聚焦后按左右键。"))}`,
      };
    case "e00/opacity":
      return {
        label: t("Opacity samples", "不透明度采样"),
        source: "3D Slicer · 5.12.4",
        intro: t(
          "Choose an intensity in Hounsfield units (HU). The bars show the scalar opacity at one sample, read from both presets in Slicer 5.12.4.",
          "选一个 CT 值，单位是亨氏单位（HU）。横条显示从 Slicer 5.12.4 两套预设读出的单点不透明度。",
        ),
        body: `<h3>${t("From density to opacity", "从 CT 值到不透明度")}</h3><p>${t("HU measures X-ray attenuation relative to water. The scalar opacity curve maps that measurement to a display property. A point at 50 HU receives the same value anywhere in the image when this curve is used alone, even if the tissues are different.", "HU 表示组织相对水的 X 射线衰减。渲染时，标量不透明度曲线把这个物理量转换成一个显示参数。只用这条曲线时，胸壁和器官中两个同为 50 HU 的采样点会得到相同的不透明度。")}</p><h3>${t("Where the two curves cross", "两套预设的强弱会反转")}</h3><p>${t("Compare 100 and 200 HU. At 100, Bone is more opaque. At 200, Chest is more opaque. Lowering the opacity of every point by the same factor would miss this reversal. The six measured values are landmarks along a continuous curve.", "比较 100 和 200 HU。在 100 HU 时，骨骼预设遮得更多。到了 200 HU，胸部增强预设反而更不透明。把整幅图的透明度统一调低，无法做到这种选择性强调。这里的六个点是从连续曲线上读取的样本。")}</p><p>${t("Try 50 HU, then 400 HU. Which preset suppresses the first while emphasizing the second?", "先试 50 HU，再试 400 HU。哪套预设能让前者完全透明，同时让后者更显眼？")}</p> <h3>${t("Reproduce it in 3D Slicer", "在 3D Slicer 里复现")}</h3>
      <ol><li>${t("Open Sample Data and load CTChest. Wait for the axial slices.", "打开 Sample Data（示例数据），加载 CTChest，等轴位图像出现。")}</li>
      <li>${t("In Volume Rendering, select the chest volume and click the eye. Centre the 3D view and zoom out until the rib cage fits.", "进入 Volume Rendering（体绘制），选中胸部数据，点亮眼睛。将三维视图居中，缩小到能看见整个胸廓。")}</li>
      <li>${t("Choose CT-Bone and then CT-Chest-Contrast-Enhanced. Keep the camera still. Expand Advanced to inspect scalar opacity.", "依次选择 CT-Bone 和 CT-Chest-Contrast-Enhanced。保持视角固定，展开 Advanced（高级）查看标量不透明度曲线。")}</li></ol>
      <h3>${t("Compare the retained volume", "50 HU 和 400 HU 怎样影响画面")}</h3><p>${t("The chest preset drops from 7.23% to 0% at 50 HU and rises from 45.31% to 58.77% at 400 HU compared with CT-Bone. These are single samples. Many samples contribute to each pixel.", "从 CT-Bone 换到胸部增强预设后，50 HU 从 7.23% 降到 0%，400 HU 从 45.31% 升至 58.77%。这些读数描述单个采样点，一个像素会汇集沿途许多点的贡献。")}</p><a href="./e00/slicer.webp" target="_blank" rel="noopener">${t("Enlarge the Slicer controls", "放大查看本机 Slicer 操作面板")} ↗</a>`,
        lab: `      <div class="samples">${samples.map(([hu]) => `<button aria-pressed="${hu === 50}">${hu} HU</button>`).join("")}</div>
      <div aria-live="polite" id="opacity-readout"></div>`,
      };
    case "e00/light":
      return {
        label: t("Lighting comparison", "光照对照"),
        source: "NiiVue · CTA",
        intro: t(
          "Switch to a second sample, CT_Abdo (cardiac CTA). Trace a rib on the right from its lit edge into the darker gap. Look at the colour change too. This compares two complete rendering modes.",
          "现在换用另一份样例 CT_Abdo（心脏 CTA）。顺着右侧一根肋骨，从亮边看到肋间暗处。注意颜色也变了，这里对比的是两套完整的渲染模式。",
        ),
        body: `<h3>${t("Look inside a gap", "先看两根肋骨之间")}</h3><p>${t("Start on the bright edge of a rib on the right. Move the divider across the space beneath it. Cinematic rendering darkens sheltered regions, giving a cue to which rib is in front. Follow the same edge in Classic to check that it still connects to the same structure.", "选右侧一根肋骨，从最亮的外缘往下看。把分界线拖过它下方的空隙，观察被遮挡处怎样变暗。这种明暗过渡能提示前后层次。再切回 Classic，沿同一条边缘追踪，确认它连接到哪里。")}</p><h3>${t("Separate lighting from anatomy", "把阴影和解剖边界分开看")}</h3><p>${t("Rotate the live view and change the light direction while keeping the camera fixed. A moving shadow reveals the light source. Here the two modes also change colour, so comparing the captures alone cannot isolate a lighting effect.", "打开下方演示，转到一个容易辨认肋骨的角度。固定镜头，改变 lightAzimuth，观察暗区是否随光源移动。两张截图中的颜色也发生了变化，因此只看这组对照，无法把全部差异归因于光照。")}</p>      <ol><li>${t("Select angio with Clip 0. Drag to rotate, release and watch for eight seconds.", "选择 angio 和 Clip 0，拖动旋转，松手后观察 8 秒。")}</li><li>${t("Switch between Classic and Cinematic. Read the backend at bottom right. If WebGPU is unavailable, try Classic with WebGPU unchecked.", "切换 Classic 与 Cinematic，读右下角的渲染后端。如果 WebGPU 不可用，选 Classic 并取消勾选 WebGPU。")}</li></ol>
      <a href="https://niivue.com/examples/cinematic.html" target="_blank" rel="noopener">${t("Open the live NiiVue demo", "打开 NiiVue 实时演示")} ↗</a>`,
        lab: `${compare("classic", "cinematic", "Classic", "Cinematic", t("NiiVue · WebGPU · angio · Clip 0", "NiiVue 实测 · WebGPU · angio · Clip 0"))}`,
      };
    case "e00/clip":
      return {
        label: t("Clipping comparison", "裁切对照"),
        source: "NiiVue · bone",
        intro: t(
          "In Cinematic, choose bone. Change Clip from 0 to 2 and back again. Watch the front of the chest and the central outline.",
          "在 Cinematic 下换成 bone，把 Clip 从 0 改到 2，再切回 0。留意前胸的肋骨和中央结构的轮廓。",
        ),
        body: `<h3>${t("Which samples reach the screen?", "裁切改变了哪些采样点？")}</h3><p>${t("A clipping plane divides space into two sides. The renderer skips samples on the hidden side. Follow a front rib across the divider and notice where the outline of the heart becomes visible. Returning to Clip 0 restores the original data in view.", "裁切平面把空间分成两侧，渲染器跳过被隐藏一侧的采样点。沿着前胸的一根肋骨移动分界线，留意中央心脏的轮廓从哪里露出来。调回 Clip 0，原先被隐藏的部分又会出现。")}</p><h3>${t("A cut surface and a CT slice", "切口和灰度切片有什么区别？")}</h3><p>${t("Look into the opening. You can still see structures at several depths. An oblique CT image would instead sample just one plane. To check density at the exposed edge, place a slice along that plane and read its values.", "从切口看进去，仍能看到不同深度的结构。灰度斜切片只取指定平面上的 CT 值。如果想查切口边缘的密度，需要沿该平面重采样，再回到影像上读数。")}</p>      <h3>${t("Can you measure removed tissue here?", "能从这个画面读出切掉的体积吗？")}</h3><p>${t("Clipping hides samples. Returning to 0 brings them back. A volume calculation needs the structure mask, voxel spacing and a rule for assigning voxels to each side. An oblique CT slice also requires resampling on a plane.", "裁切让一部分采样点暂时隐藏，调回 0 就会再出现。要算体积，还得知道结构掩膜、体素间距，以及如何判断每个体素属于哪一侧。若想看这个方向的灰度 CT，还需要在平面上重新采样。")}</p>
      <p>${t("Back in the liver atlas, lower liver opacity from 48% and follow a vessel. Which object becomes transparent there?", "回到肝脏网格，把肝脏不透明度从 48% 调低，沿一条血管观察。此时变透明的是哪个对象？")}</p>
      <a href="${link("reconstruct/case01")}">${t("Explore liver case 01", "回到肝脏病例 01")} →</a>`,
        lab: `${compare("nv-bone", "cut", "Clip 0", "Clip 2", "NiiVue · Cinematic · bone")}`,
      };
    case "e00/liver-distance":
      return {
        label: t("Tumour and veins", "病灶与静脉"),
        source: "Slicer-Liver · 000",
        intro: t(
          "In this Slicer-Liver sample, find the gold tumour. Compare the blue hepatic veins and the red portal veins. Can you judge the gap from this angle?",
          "换到 Slicer-Liver 官方肝脏样例。找到金色病灶，观察蓝色肝静脉和红色门静脉。单凭这个角度，你能判断哪一组更近吗？",
        ),
        body: `<h3>${t("A projection loses depth", "投影会丢掉深度")}</h3><p>${t("Two silhouettes can overlap while the objects are separated in depth. Start with the gold lesion and trace the blue and red branches. Rotation helps with orientation. To measure a gap we need coordinates for both structures in the same physical space.", "金色病灶和红色血管在屏幕上看起来挨在一起，前后仍可能隔着一段距离。旋转有助于理解方位。要量出间隔，得把病灶与血管放到同一个物理坐标系里。")}</p><h3>${t("How a distance map works", "距离图怎样给出最近距离")}</h3><p>${t("For each voxel, store its distance to the closest labelled vein. Read the map only inside the tumour mask and take the minimum. Repeat with the second vein class. Different crop origins would pair the wrong voxels, so all four labels were exported onto one reference grid.", "先为每个体素写入它到最近血管标签的距离。接着只读取病灶掩膜内的值，取最小值。对另一组静脉重复一次。实验中各标签最初的裁剪原点不同，直接按数组下标对照会错位，统一参考网格后才能比较。")}</p>      <h3>${t("Check the distance map", "从距离图读取间隔")}</h3><p>${t("The nearest labelled voxel centres are 0.60 mm apart for the hepatic veins and 0.92 mm for the portal veins. The difference is smaller than one slice spacing (0.60 mm). These measurements depend on the labels and grid and cannot establish invasion.", "按标签体素中心计算，病灶到肝静脉最近约 0.60 mm，到门静脉约 0.92 mm。差值比一层的间距（0.60 mm）还小，结果对分割边界很敏感，无法据此判断血管侵犯。")}</p>
      <h3>${t("Reproduce the tumour volume", "动手复算病灶体积")}</h3><p>${t("Multiply the voxel count by the three spacings in mm, then divide by 1,000. Compare with the LiverVolumetry table.", "用病灶体素数乘三个方向的间距，再将立方毫米换算为毫升。与 LiverVolumetry 表中的 tumor1 行核对。")}</p><p>27,143 × 0.703125 × 0.703125 × 0.60000038 ÷ 1,000 ≈ 8.05 mL</p>
      ${spacingExercise()}<a href="./e00/module.webp" target="_blank" rel="noopener">${t("Inspect the Liver module settings", "放大查看 Liver 模块与四个标签设置")} ↗</a>`,
        lab: `<figure class="wipe"><div class="wipe-frame"><img src="./e00/hep.webp" alt="${t("Gold tumour near the blue and red venous trees", "金色病灶与蓝、红两组静脉的三维位置")}"></div><p>Slicer-Liver · LiverSegmentation000 · 3D Slicer 5.11.0</p></figure>`,
      };
    case "e00/liver":
      return {
        label: t("Resection comparison", "切面与保留量"),
        source: "Slicer-Liver · 000",
        intro: t(
          "Watch the four inner pink points. We moved them 22.5 mm and kept the twelve edge points fixed. The green surface bends by up to 12.66 mm. Before switching, predict the change in the volume on the retained side.",
          "盯住中间四个粉色控制点。保持边缘十二点不动，将中间四点平移 22.5 mm，绿色曲面中心随之偏移约 12.66 mm。先猜猜保留侧体积会怎么变，再切换实测图。",
        ),
        body: `<h3>${t("Why the centre moves less", "控制点移动 22.5 mm，中心只偏移 12.66 mm")}</h3><p>${t("A cubic Bézier patch uses sixteen control points in four rows. At the centre, the inner pair along each axis has a combined weight of 3/4. Moving the inner four points together moves the surface centre by 22.5 × 3/4 × 3/4 mm. The fixed outer ring holds the boundary in place.", "三次贝塞尔曲面由四行四列控制点定义。在曲面中心，每个方向上中间两点的权重合计为 3/4。两个方向相乘，中央四点的总权重是 9/16。将它们一起移动 22.5 mm，中心移动 22.5 × 9/16 ≈ 12.66 mm，外缘仍在原位。")}</p><h3>${t("Read the volume balance", "把两侧体积加起来")}</h3><p>${t("Compare both measurements against 2,806.86 mL. The unassigned volume is the gap between the whole mask and the two connected regions. Keep that difference separate when comparing the retained fractions.", "先把保留侧和模拟移除侧相加，再与全肝 2,806.86 mL 相减。差额对应两侧连通区域都没有包含的体素。比较保留比例时，两套方案都用完整肝脏体积作分母。")}</p><h3>${t("From segments to a surface", "从整段移除到调整边界")}</h3><p>${t("In the previous lesson you selected whole segments. Here we use Slicer-Liver sample 000. Keep both seed points fixed and compare the two cuts within this sample.", "上一课按肝段选择移除范围。这一课换用 Slicer-Liver 样例 000，固定两侧标记点，只改变切面形状。请在这份样例内比较保留量。")}</p><h3>${t("Check your prediction", "保留量相差多少")}</h3><p>${t("The retained volume rises by 88.34 mL. In the next lesson, follow the vessels across this same curved surface.", "从平面切到曲面，模拟保留量增加 88.34 mL。下一课将展开这张曲面，沿着血管轮廓核对方向。")}</p><h3>${t("Where did the missing volume go?", "两侧相加为什么少了一点？")}</h3><p>${t("The plugin marks the cut on the voxel grid and grows a connected region from each seed. Some voxels remain outside both regions. Counting every voxel by its centre instead gives 2,375.02 mL retained for the curved cut.", "插件把曲面投影到体素网格，再从两边的标记点分别寻找连通区域。切面和未连通的体素可能落在两区之外。另按体素中心逐个判断属于哪一侧，曲面保留量为 2,375.02 mL。")}</p>`,
        lab: `        <div class="samples" id="cut-options"><button>${t("Plane", "平面")}</button><button>${t("Curved surface", "曲面")}</button></div>
        <div id="cut-values" aria-live="polite"></div><figure class="wipe"><div class="wipe-frame"><img id="cut-view" src="./e00/flat.webp" alt=""></div><p>${t("Same camera and two fixed seeds · whole liver 2,806.86 mL", "固定镜头和两侧标记点 · 全肝 2,806.86 mL")}</p></figure>`,
      };
    case "e00/map":
      return {
        label: t("Surface orientation", "切面方向"),
        source: "Resectogram",
        intro: t(
          "Drag the divider all the way across. Find the blue hepatic and red portal contours, then follow the orange border. Switching the viewing side reverses left and right while the cut stays fixed.",
          "把分界线拖到两端，找出蓝色肝静脉与红色门静脉轮廓，再看橙色边框移到了哪一侧。镜像会对调左右方向，切面位置保持固定。",
        ),
        body: `<h3>${t("Match the coloured edges", "先认边框，再认血管")}</h3><p>${t("Find the orange corner and follow it as you switch sides. A branch near the orange edge stays near that edge after mirroring. Its position on your screen changes. This is why a screen direction alone cannot determine patient left and right.", "先看橙色边框。原方向里它在右上，镜像后移到左上。靠近橙边的分支仍然靠近橙边，但屏幕上的左右发生了变化。要判断患者左右，还得回到带有方向标记的三维视图。")}</p><h3>${t("From a patch to a square", "弯曲的表面如何铺成方形")}</h3><p>${t("The two axes follow rows and columns of the Bézier patch. Equal steps on the diagram can span different distances on a bent surface. A ruler placed on this image would therefore give misleading distances.", "展开图的横纵轴沿贝塞尔曲面的两个参数方向延伸。曲面弯曲后，图上相同的步长可能对应不同的实际长度。可以沿图追踪轮廓，量毫米距离时要用对应的三维点。")}</p><h3>${t("What does this map encode?", "图上的位置代表什么？")}</h3><p>${t("Each point corresponds to a location on the curved surface. Slicer samples the four distance channels there. Use the coloured edges for orientation and the original 3D grid for measurements.", "图上每个点都对应曲面上的一个位置。插件在该处采样四个距离通道。用彩色边框核对方向，测距要回到三维物理坐标。")}</p>`,
        lab: `${compare("rmap", "mirror", t("Original", "原方向"), t("Mirrored", "镜像"), t("Curved cut · four distance channels", "同一曲面 · 四通道距离图"))}`,
      };
    case "e00/territory":
      return {
        label: t("Portal territories", "门静脉分区"),
        source: "Slicer-Liver · 000",
        intro: t(
          "We traced two paths through the portal vein mask. Slicer-Liver assigns each liver voxel to the nearest sampled path point. The teal region measures 2,048.95 mL and the orange region 757.91 mL.",
          "从门静脉标签中提取两条路径，Slicer-Liver 把每个肝脏体素分给最近的路径采样点。青绿色 A 区占 2,048.95 mL，橙色 B 区占 757.91 mL。",
        ),
        body: `<h3>${t("From a branch to a region", "从两条路径到两个区域")}</h3><p>${t("Choose one point inside the liver. Measure its physical distance to all samples on the two portal paths. The closest sample determines the colour. Repeating this across the mask produces a boundary where the two distances are nearly equal.", "在肝内任选一个体素，分别量出它到两条门静脉路径上各采样点的物理距离。最近的采样点决定颜色。对整个肝脏重复计算，就会在两组距离接近的位置形成分界。")}</p><h3>${t("Test the partition", "怎样检查分区有没有漏洞")}</h3><p>${t("A covers 6,907,396 voxels and B covers 2,555,051. The sum matches the liver count. Check overlap separately because a duplicated voxel can cancel a missing one. Comparing the two masks voxel by voxel found neither overlaps nor gaps.", "A 区有 6,907,396 个体素，B 区有 2,555,051 个。两者相加与全肝总数相同。总数相等仍可能有一处重复、另一处漏掉，所以还要把掩膜逐点相加。本例逐点检查的重叠和遗漏均为零。")}</p>      <h3>${t("Does this predict perfusion?", "这能说明实际供血范围吗？")}</h3><p>${t("All 9,462,447 liver voxels were assigned exactly once. The split depends on path selection. Actual perfusion and postoperative liver function require separate evidence.", "逐体素核对后，9,462,447 个肝脏体素各归入一个区域。改变选取的路径会改变分区。实际灌注和术后功能需要其他证据。")}</p>
      ${territoryExercise()}<a href="${link("dual/case01")}">${t("Compare segment choices in Atlas case 01", "换到 Atlas 病例 01，比较两组肝段方案")} →</a>`,
        lab: `<figure class="wipe"><div class="wipe-frame"><img src="./e00/zones.webp" alt="${t("Two geometric territories in teal and orange", "青绿和橙色的两个几何供区")}"></div><p>LiverSegmentation000 · ${t("Nearest-path partition", "按最近路径划分")}</p></figure>`,
      };
  }
}
function mountCut() {
  const cuts = [
    ["flat", "2,282.98", "81.34", "515.65", "8.23"],
    ["bent", "2,371.32", "84.48", "427.87", "7.66"],
  ];
  const choices = document.querySelectorAll("#cut-options button");
  function selectCut(index) {
    const [image, kept, percent, removed, rest] = cuts[index];
    choices.forEach((button, i) =>
      button.setAttribute("aria-pressed", i === index),
    );
    const view = document.querySelector("#cut-view");
    view.src = `./e00/${image}.webp`;
    view.alt = choices[index].textContent;
    document.querySelector("#cut-values").innerHTML =
      `<strong>${t("Retained", "保留侧")} ${kept} mL · ${percent}%</strong><p>${t("Removed", "模拟移除侧")} ${removed} mL · ${t("Unassigned", "未归入两侧")} ${rest} mL</p>`;
  }
  choices.forEach((button, i) => (button.onclick = () => selectCut(i)));
  selectCut(0);
}
export function mountExperiment(key) {
  if (key === "e00/liver-distance") return mountSpacing();
  if (key === "e00/territory") return mountTerritory();
  const ray = document.querySelector(".ray");
  if (ray)
    mountRay(ray).catch(() => {
      ray.textContent = t(
        "Reload to retrieve the CT slice.",
        "切片未加载，请刷新重试。",
      );
    });
  if (key === "e00/liver") return mountCut();
  document.querySelectorAll(".wipe input").forEach((input) => {
    input.oninput = () =>
      input.parentElement.style.setProperty("--split", input.value + "%");
  });
  if (key !== "e00/opacity") return;
  const buttons = document.querySelectorAll(
    ".samples:not(#cut-options) button",
  );
  function select(index) {
    buttons.forEach((button, i) =>
      button.setAttribute("aria-pressed", i === index),
    );
    document.querySelector("#opacity-readout").innerHTML = samples[index]
      .slice(1)
      .map(
        (value, i) =>
          `<div>${i ? "CT-Chest-Contrast-Enhanced" : "CT-Bone"} <strong>${value}%</strong><div><i style="width:${value}%"></i></div></div>`,
      )
      .join("");
  }
  buttons.forEach((button, i) => (button.onclick = () => select(i)));
  select(1);
}
