import { t, link } from "./common.js";
import { rayLab } from "./ray.js";
import { spacingExercise, territoryExercise } from "./spatial-exercises.js";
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
import { opacityCurveLab, bezierToyLab } from "./microviz.js";

export const E00_INTROS = {
  e00: () =>
    t(
      "Drag the divider across the spine on the right. Both 3D views come from the exact same 139 CT slices and the exact same camera angle—no segmentation mask was ever created! Why does the spine vanish into reddish haze on the left and snap crystal clear on the right? The secret is exponential ray attenuation.",
      "把右侧的对比滑杆在脊柱上来回拖动：左右两幅三维画面来自完全相同的 139 层 CT 和完全相同的视角，而且全程没画过任何器官掩膜！为什么左边脊柱被一片红雾吞没，右边却根根分明？答案藏在射线穿行时的「指数级衰减」里。",
    ),
  "e00/opacity": () =>
    t(
      "In the last lesson we saw how 20 tiny 7% steps turned the chest wall opaque. Now let's open up the actual transfer functions inside 3D Slicer 5.12.4 and spot the exact ~135 HU crossover where two presets swap roles.",
      "上一课我们亲眼看到 20 个不起眼的 7% 遮挡如何把前胸叠成一堵红墙。这一课我们直接拆开 3D Slicer 5.12.4 里的标量不透明度曲线，找到两套预设在 ~135 HU 强弱反转的秘密交点。",
    ),
  "e00/light": () =>
    t(
      "Switch to cardiac CTA and drag the divider across the ribs. Cinematic rendering suddenly gives you dramatic shadows between ribs—making depth jump off the screen. Let's unpack the physics behind local shading vs multi-bounce path tracing, and learn how not to mistake a lighting shadow for real anatomy.",
      "换到心脏 CTA，把对比滑杆拖过肋骨间隙：右侧电影级渲染瞬间长出了立体的明暗阴影，前后层次跃然纸上。这一课我们拆懂传统局部光照与电影级多跳路径追踪的物理区别，并学会怎样把「光影」和「真实解剖」分开看。",
    ),
  "e00/clip": () =>
    t(
      "Sometimes the fastest way to see deep inside the chest is to slice the front rib cage away with a clipping plane. But look closely into the opening: is a clipped volume the same thing as a 2D oblique CT slice—and can you measure removed volume from it?",
      "想看清胸腔深处的心脏，最直截了当的办法就是架一堵裁切平面把前胸切开。但往切口里仔细瞧：这和一张斜切灰度 CT 切片是一回事吗？能靠这个画面算出切掉了多少毫升组织吗？",
    ),
  "e00/territory": () =>
    t(
      "Every liver voxel needs blood from the portal vein. If you trace two portal branches and assign every voxel to whichever branch sits physically closer, you partition the whole organ into two geometric territories—a 3D Voronoi watershed. Let's build the math and test whether the split has any hidden leaks.",
      "每一格肝组织都需要门静脉供血。如果我们沿着门静脉画出两条分支路径，把全肝每个体素分给物理距离更近的那一条，整颗肝脏就会自然裂成两块几何「流域」。这一课我们动手玩懂最近路径分区，并学会如何严密检验分区有没有重叠或漏洞。",
    ),
  "e00/liver-distance": () =>
    t(
      "Look at the 3D Slicer-Liver scene on the right: the gold tumor looks like it is practically touching both red and blue veins. Can your eye tell which venous tree is actually closer? A 2D projection destroys depth—so we compute a 3D Euclidean Distance Map on a single unified grid instead.",
      "看右侧 Slicer-Liver 的三维视图：金色病灶仿佛同时紧贴着红蓝两套静脉。单凭眼睛看这一个角度，你分得清它离哪一组更近吗？二维投影天生会丢掉纵深——我们得把它们放进同一个物理网格，用三维距离图算清毫米间隔。",
    ),
  "e00/liver": () =>
    t(
      "Surgeons rarely slice a liver with a rigid guillotine plane—curving around a major vein can save tens of milliliters of healthy parenchyma. Drag the live 3D Bézier sliders on the right to flex a real green surgical sheet right inside the liver, watch exact voxel remnant & residual lesion volumes update in milliseconds, and derive why the center bends by exactly 9/16 · Δ.",
      "外科手术很少像铡刀一样切一刀纯平面——沿着大血管稍微拐个弯，就能保住几十毫升宝贵的健康肝组织。直接在右侧拖动实时滑块，亲手把三维肝脏里的绿色手术切面弯出弧度，毫秒级查看保留肝与残留病灶的真实体素变化，并从零推导出曲面中心为何只鼓起 9/16 · Δ。",
    ),
  "e00/map": () =>
    t(
      "Think of a Resectogram as a 'stamp rubbing' of the surgical cut face: pull Lesson 13's curved green 3D blade out of the liver, flatten it onto a table, and see every vessel and tumor safety zone stamped onto the blade! Move your mouse across the live 2D map on the right to glide the yellow ball across the 3D sheet—then hit Flip to watch both the 3D liver and the 2D map mirror in lockstep.",
      "把「切除面展开图（Resectogram）」想成手术刀面的一张「拓印画」：把上一课那块弯弯的绿色三维切面从肝脏里抽出来摊平，直接看这一刀切过、擦过了哪些血管与病灶安全圈！把鼠标滑过右侧 2D 展开图，上方 3D 刀面上的黄球会实时同步移动——再点一下「翻转观察侧」，亲眼看懂镜像为什么是外科刚需。",
    ),
};

export function e00Guide(slug) {
  switch (slug) {
    case "e00": {
      const dvrTerm = term(
        "dvr",
        t("Direct Volume Rendering (DVR)", "直接体绘制（DVR）"),
        t("Direct Volume Rendering", "直接体绘制 / 光线投射"),
        t(
          "Instead of extracting triangle meshes from binary masks, DVR shoots a virtual ray through every screen pixel directly across the 3D CT array, accumulating color and opacity at hundreds of points along the ray.",
          "不需要先分割出器官、也不用提取三角网格，而是直接从屏幕每个像素发射一条射线穿过整套三维 CT，沿路逐点累加颜色与不透明度，直接「照」出三维画面。",
        ),
      );
      return (
        brief({
          time: t("~7 min · Ray-casting physics", "约 7 分钟 · 体绘制物理直觉"),
          level: t(
            "Interactive ray profile + transmittance curve",
            "含交互式射线剖面 + 透射率衰减曲线",
          ),
          goals: [
            t(
              "Contrast Surface Rendering (Lesson 03: requires masks) with Direct Volume Rendering (shoots rays straight through raw HU values).",
              "分清「表面重建（先画掩膜再抽网格）」与「直接体绘制（射线直穿原始 CT）」的本质区别。",
            ),
            t(
              "See how a seemingly tiny 7.23% opacity at 50 HU compounds over 20 steps into a 78% light-blocking curtain.",
              "亲手算懂：为什么单点仅 7.23% 的微弱遮挡，连续穿 20 层就能吃掉将近 78% 的光线。",
            ),
          ],
        }) +
        `<h3>${t("1. No segmentation mask at all—just rays marching through HU", "一、连器官都没分割，三维胸廓是怎么凭空「照」出来的？")}</h3>` +
        `<p>${t(
          `In Lesson 03, we needed a labeled organ mask first so we could wrap triangles around it. Here, 3D Slicer skips segmentation altogether and runs ${dvrTerm}. For every single pixel on your monitor, the renderer fires a viewing ray straight through all 139 CT slices. As the ray steps from the front of the chest toward the spine, a lookup curve—called a <b>preset</b> (transfer function)—converts each sample's HU value into a tiny speck of color and opacity.`,
          `在第 03 课里，我们得先标出肝脏掩膜才能套上表面网格。而这一次，3D Slicer 压根没分割任何器官，直接用了 ${dvrTerm}：屏幕上每个像素都会发射一条视线，径直穿透全部 139 层 CT。射线从前胸一步步走向后背，每走一格就查一张映射表（也就是所谓「预设」），把当前格子的 HU 值翻译成一点颜色和一点不透明度，一路叠加起来。`,
        )}</p>` +
        figure({
          src: "./illustrations/ray-casting-dvr.webp",
          alt: t(
            "Diagram showing an eye shooting a golden ray through a 2D pixel grid into a translucent 3D CT cube containing ribs and spine, collecting translucent, clear, and opaque sample beads along the ray",
            "左侧视线穿过二维屏幕单个像素，射入半透明三维 CT 胸廓体数据并沿途采样半透明胸壁点、透明空气环和致密脊柱亮点的体绘制示意图",
          ),
          title: t(
            "Ray Casting: one pixel accumulates every voxel along its line of sight",
            "光线投射（Ray Casting）：屏幕一个像素 = 沿视线穿过的所有体素叠加",
          ),
          caption: t(
            "Even without a separate chest-wall model, dozens of semi-transparent soft-tissue samples near the front of the ray can swallow most of the light before the ray ever reaches the vertebrae in back.",
            "就算根本没有画「胸壁模型」，只要射线在前半程连续经过几十个带一点点不透明度的胸壁软组织点，光线还没走到后背脊柱就已经消耗殆尽了。",
          ),
          legend: [
            ["#f28e64", t("Front chest samples", "前胸软组织采样")],
            ["#ffcf4a", t("Deep bone samples", "深处脊柱骨骼采样")],
          ],
        }) +
        `<h3>${t("2. Why a tiny 7% difference at one point transforms the whole image", "二、单点只差 7%，为什么整片脊柱突然清楚了？")}</h3>` +
        `<p>${t(
          "Move the slider on the right all the way left to inspect <code>CT-Chest-Contrast-Enhanced</code>, fix your eyes on one horizontal gap between two vertebrae, then slowly drag right to <code>CT-Bone</code>. Notice the rib cage never shifts—yet the spine fades behind a reddish veil. Here is the multiplicative math behind that curtain: at <b>50 HU</b> (soft tissue), <code>CT-Bone</code> gives each sample <b>7.23%</b> opacity, meaning <b>92.77%</b> of light passes through. After just <b>20 consecutive soft-tissue samples</b>, remaining light drops to <code>0.9277²⁰ ≈ 22.3%</code>! Meanwhile, <code>CT-Chest-Contrast-Enhanced</code> sets 50 HU opacity to <b>0%</b>—so after 20 steps, <b>100%</b> of the light sails right through to the spine.",
          "把右侧分界线先拖到最左看 <code>CT-Chest-Contrast-Enhanced</code>，盯住两节椎骨之间的一道横缝，再慢慢往右拖回 <code>CT-Bone</code>。肋骨位置纹丝不动，椎骨却渐渐沉进一层红雾里！背后是一条无情的连乘定律：在 <b>50 HU</b>（前胸软组织）处，<code>CT-Bone</code> 给单点设了 <b>7.23%</b> 不透明度（透光 92.77%），连续穿 <b>20 步</b>后剩余透射率暴跌到 <code>0.9277²⁰ ≈ 22.3%</code>；而胸部增强预设在 50 HU 干脆设为 <b>0%</b>，穿 20 步依然 <b>100%</b> 畅通无阻！",
        )}</p>` +
        rayLab() +
        underHood({
          title: t(
            "Show the 5-line Front-to-Back Alpha Compositing loop",
            "展开看：体绘制光线合成的 5 行核心代码",
          ),
          tag: "Graphics · Ray Marching",
          formula:
            "C ← C + T · α(HU) · color(HU)     |     T ← T · (1 − α(HU))",
          code: `color, transmittance = <span class="cn">0.0</span>, <span class="cn">1.0</span>   <span class="cm"># start with 100% light</span>
<span class="ck">for</span> hu <span class="ck">in</span> ray_samples_front_to_back:
  a = opacity_curve(hu)             <span class="cm"># e.g. 0.0723 at 50 HU in CT-Bone</span>
  color += transmittance * a * color_curve(hu)
  transmittance *= (<span class="cn">1.0</span> - a)        <span class="cm"># exponential decay!</span>`,
          notes: [
            t(
              "Look at the brand-new transmittance decay curves at the bottom of the ray lab above: watch the orange <code>CT-Bone</code> curve plummet as soon as the ray hits the front chest wall, while the teal <code>Chest</code> curve stays flat at 100% until it hits dense structures!",
              "看上面射线实验最下方新增的「透射率衰减双曲线」：橙色 <code>CT-Bone</code> 一撞上前胸软组织就断崖式下跌，而青色胸部增强预设稳稳保持在 100%，直奔脊柱而去！",
            ),
          ],
        }) +
        callout(
          "warning",
          t(
            "Preset names are NOT tissue classifiers",
            "别把预设名字当成组织分类",
          ),
          `<p>${t(
            "A volume preset simply maps scalar HU values to color and opacity—it has no anatomical intelligence. Any two completely different tissues sharing 50 HU receive the exact same opacity.",
            "预设只是死板的「CT 值 → 颜色/不透明度」查表器，完全不懂解剖。任何两种恰好同为 50 HU 的不同组织，都会被画成一模一样的透明度。",
          )}</p>`,
        )
      );
    }

    case "e00/opacity":
      return (
        brief({
          time: t(
            "~6 min · Transfer function intuition",
            "约 6 分钟 · 传递函数曲线",
          ),
          level: t("Continuous dual-curve explorer", "含连续双曲线交叉探索器"),
          goals: [
            t(
              "Read a scalar opacity transfer function as a continuous curve mapping physical HU to per-sample opacity.",
              "把零散的六个读数连成连续传递函数曲线，直观读懂每一段 HU 是被「隐藏」还是被「点亮」。",
            ),
            t(
              "Locate the ~135 HU crossover where CT-Bone and CT-Chest-Contrast-Enhanced invert dominance—and see why a global transparency slider can never replicate it.",
              "找到 ~135 HU 的强弱反转点，彻底明白为什么统一调低整图透明度做不到「藏软组织、显脊柱」。",
            ),
          ],
        }) +
        `<h3>${t("1. Why a single global opacity slider can never do this job", "一、为什么把整幅图统一调透明，绝对换不出同样的效果？")}</h3>` +
        `<p>${t(
          "It is tempting to think: 'if the front chest wall is hiding the spine in CT-Bone, just cut overall opacity in half!' Try comparing <b>100 HU</b> vs <b>200 HU</b> on the continuous curve below and you will immediately see why that fails. At <code>50–100 HU</code>, <code>CT-Bone</code> is MORE opaque than <code>CT-Chest</code>; right around <b>135 HU</b>, the two curves <b>cross over</b>—by <code>200–400 HU</code>, <code>CT-Chest</code> actually becomes MORE opaque than <code>CT-Bone</code>! It simultaneously suppresses soft tissue to zero AND boosts contrast-filled vessels & dense bone.",
          "新手常会想：「既然 CT-Bone 的前胸太挡光，把整张图的不透明度统一砍半不就行了吗？」看下面这两条来自 Slicer 5.12.4 的真实连续曲线，立刻就能破除这个误区：在 <code>50–100 HU</code> 软组织区，<code>CT-Bone</code> 更不透明；可一旦越过 <b>~135 HU</b>，两条曲线<b>迎面交叉、强弱反转</b>——到了 <code>200–400 HU</code>，胸部增强预设反而比骨骼预设更不透明！它一手把软组织按死在 0%，一手把高密度骨与增强血管拉得更亮。",
        )}</p>` +
        opacityCurveLab() +
        callout(
          "try",
          t(
            "Test both sides of the crossover on the right-hand readout",
            "一键跳到反转点两侧核对六个实测采样点",
          ),
          `<div class="z2h-chip-row">${chip(
            t("50 HU: Chest = 0% (invisible!)", "50 HU：胸部增强完全透明"),
            { hu: 50 },
          )}${chip(t("100 HU: Bone still leads", "100 HU：骨骼预设仍更高"), {
            hu: 100,
          })}${chip(t("200 HU: Chest overtakes!", "200 HU：胸部增强反超！"), {
            hu: 200,
          })}${chip(t("400 HU: 45.3% vs 58.8%", "400 HU：高密结构强对比"), {
            hu: 400,
          })}</div>`,
        ) +
        predict({
          id: "e00-opacity-flip",
          prompt: t(
            "You want a chest CT volume render where 50 HU chest-wall muscle becomes completely invisible while 400 HU cortical bone shines even brighter than in CT-Bone. Can scaling CT-Bone's whole opacity curve by 0.5× achieve this?",
            "如果你想让 50 HU 的前胸肌肉彻底隐身、同时让 400 HU 的骨头比 CT-Bone 更醒目——把 CT-Bone 整条曲线统一乘以 0.5 能做到吗？",
          ),
          options: [
            {
              label: t(
                "A. No—scaling uniformly still leaves 50 HU nonzero (3.6%) AND dims 400 HU bone by half; you must reshape the curve's slope",
                "A. 不能——统一乘 0.5 既无法把 50 HU 归零（还剩 3.6%），又会把 400 HU 骨头一起变暗，必须改变曲线形状",
              ),
              correct: true,
              feedback: t(
                "Exactly! That is the whole superpower of a piecewise transfer function: setting a sharp knee (0% up to ~50 HU, then climbing steeply past 135 HU) acts like a selective density bandpass filter.",
                "完全正确！这就是分段传递函数的威力：在 50 HU 以下设一个干脆的「死区归零」，越过 ~135 HU 再陡峭爬升，才能实现选择性透视。",
              ),
            },
            {
              label: t(
                "B. Yes—halving opacity always increases bone contrast",
                "B. 能——调低全局透明度总能增强骨骼对比度",
              ),
              correct: false,
              feedback: t(
                "Halving the whole curve scales 400 HU bone down from 45.3% to 22.7% while leaving 50 HU muscle still blocking light (0.964²⁰ ≈ 48% attenuation!).",
                "全局砍半会把 400 HU 骨骼从 45.3% 削到 22.7%，而 50 HU 肌肉的 3.6% 遮挡连乘 20 次依然会挡掉一半光线！",
              ),
            },
          ],
        }) +
        recipe({
          title: t(
            "Step-by-step: Inspect scalar opacity curves live in 3D Slicer",
            "展开实操步骤：在 3D Slicer 里亲眼看这两条曲线",
          ),
          steps: [
            t(
              "Open <code>Sample Data</code> and load <code>CTChest</code>. Wait for the axial slices to appear.",
              "打开 <code>Sample Data</code> 加载 <code>CTChest</code>，等待轴位切片出现。",
            ),
            t(
              "Switch to <code>Volume Rendering</code>, select <code>CTChest</code>, toggle the eye icon on, and center the 3D viewport.",
              "进入 <code>Volume Rendering</code>，选中胸部体数据，点亮眼睛，居中三维视图。",
            ),
            t(
              "Toggle between <code>CT-Bone</code> and <code>CT-Chest-Contrast-Enhanced</code> without moving the camera, then expand <b>Advanced → Scalar Opacity Mapping</b> to drag control knots yourself.",
              "保持镜头不动，在 <code>CT-Bone</code> 与 <code>CT-Chest-Contrast-Enhanced</code> 之间切换，展开 <b>Advanced → Scalar Opacity Mapping</b> 即可亲手拖动曲线节点。",
            ),
          ],
          pitfalls: `<a href="./e00/slicer.webp" target="_blank" rel="noopener">${t("Enlarge the Slicer controls capture ↗", "放大查看本机 Slicer 曲线操作面板 ↗")}</a>`,
        })
      );

    case "e00/light":
      return (
        brief({
          time: t(
            "~6 min · Volumetric shading physics",
            "约 6 分钟 · 光照与路径追踪",
          ),
          level: t(
            "Classic vs Cinematic physics diagram",
            "含局部光照 vs 路径追踪物理图解",
          ),
          goals: [
            t(
              "Understand why Classic Phong shading looks flat inside rib crevices while Cinematic path tracing creates natural depth cues.",
              "看懂为什么传统 Phong 光照在肋骨缝里显得发平，而电影级路径追踪能长出逼真的深浅层次。",
            ),
            t(
              "Learn the scientific discipline of separating lighting artifacts from true anatomical boundaries (and why changing color palettes confounds A/B checks).",
              "掌握一个科研好习惯：怎么区分「阴影」与「真实解剖间隙」，以及为什么同时换配色会导致对照失真。",
            ),
          ],
        }) +
        `<h3>${t("1. One bounce vs many bounces: why crevices suddenly look 3D", "一、单次反射 vs 多跳散射：为什么肋骨缝突然有了纵深？")}</h3>` +
        `<p>${t(
          "In <b>Classic volume rendering</b>, each sample computes brightness using only its local density gradient (like a tiny mirror tilting toward one light bulb). It has no idea whether another rib sits right in front blocking the light—so sheltered gaps between ribs stay artificially bright and flat. <b>Cinematic rendering</b> uses Monte Carlo path tracing: virtual rays scatter and bounce across neighboring structures. Deep crevices trap fewer rays and darken naturally (ambient occlusion), telling your visual cortex instantly which rib sits in front.",
          "在<b>传统体渲染（Classic）</b>中，每个点只看自己局部的密度梯度朝向来算明暗，压根不知道头顶是不是有另一根肋骨挡住了光——所以肋间深缝照样亮堂堂，缺乏前后层次。而<b>电影级渲染（Cinematic）</b>模拟多跳光线散射与阴影遮蔽：藏在深缝里的组织很难照进光，自然变暗（环境光遮蔽），大脑瞬间就能分辨哪根肋骨在前、哪根在后。",
        )}</p>` +
        figure({
          src: "./illustrations/classic-vs-cinematic.webp",
          alt: t(
            "Two-panel physics diagram comparing single straight Phong reflection on flat ribs (left) against multi-bounce scattered light rays creating soft shaded crevices between ribs (right)",
            "左右双栏物理图解：左侧传统渲染单条光线直进直出、肋间无阴影；右侧电影级渲染多条光线在肋骨之间散射遮挡、沟壑形成柔和立体阴影",
          ),
          title: t(
            "Classic local shading (left) vs Multi-bounce volumetric path tracing (right)",
            "物理本质对比：局部单次光照（左）vs 多跳散射与环境光遮蔽（右）",
          ),
          caption: t(
            "Cinematic depth looks dramatic—but requires heavy parallel ray sampling on WebGPU and takes a few seconds of progressive accumulation to clear grain after you release the mouse.",
            "电影级阴影虽然赏心悦目，但需要 WebGPU 并行发射海量光线并在松手后渐进降噪——而且一定要警惕：变暗的可能是阴影，不一定是空腔！",
          ),
        }) +
        predict({
          id: "e00-light-shadow",
          prompt: t(
            "Looking at the right-hand Cinematic capture, you spot a dark band tucked beneath a rib. How can you verify in the live NiiVue viewer whether it is a real low-density anatomical gap or just a cast shadow?",
            "在右侧 Cinematic 画面里，你看到一根肋骨下方有一条暗带。打开实时演示后，最靠谱的验证办法是哪一个？",
          ),
          options: [
            {
              label: t(
                "A. Keep the camera fixed and rotate lightAzimuth—if the dark band slides or brightens, it was a cast shadow, not missing tissue",
                "A. 固定镜头不动，只转动光源方位（lightAzimuth）——如果暗区跟着移动或变亮，说明那是阴影而不是解剖空腔",
              ),
              correct: true,
              feedback: t(
                "Brilliant scientific control! Changing only the light angle keeps anatomy 100% frozen while moving every illumination artifact. Also note that in the static comparison on the right, color lookup changed too—so static captures alone never isolate lighting.",
                "标准的控制变量法！固定视角只动光源，解剖结构纹丝不动，只有纯光影会移动。同时留意右侧两张静态截图连配色也一起变了，不能把全部差异都归功于光照。",
              ),
            },
            {
              label: t(
                "B. Zoom in closer on the static screenshot—shadows look smoother than anatomy",
                "B. 把静态截图放大看——阴影一定比解剖边缘更平滑",
              ),
              correct: false,
              feedback: t(
                "Soft tissue edges and partial-volume gaps can look just as smooth as shadows on a single frozen frame. You must perturb the light source (or inspect the underlying CT slices!).",
                "单张静态图上，部分容积效应形成的柔和边缘和阴影看起来极其相似——必须转动光源或回到原始 CT 切片读 HU 才作数。",
              ),
            },
          ],
        }) +
        callout(
          "try",
          t(
            "Test progressive WebGPU rendering live in NiiVue",
            "去 NiiVue 实时网页里亲手转光源",
          ),
          `<p>${t(
            "1. Open the live demo below, pick <code>angio</code> + <code>Clip 0</code>, drag to rotate, then release and watch the noise refine over ~8 seconds.<br>2. Lock the camera and sweep <code>lightAzimuth</code> to watch shadows swing across the ribs.<br>3. Check the backend badge at bottom-right (if WebGPU is unavailable, use Classic with WebGPU unchecked).",
            "1. 打开下方实时演示，选 <code>angio</code> 和 <code>Clip 0</code>，拖动旋转后松手静看 8 秒，观察噪点如何收敛。<br>2. 固定镜头，拖动 <code>lightAzimuth</code> 看暗区是否随光源漂移。<br>3. 若本机不支持 WebGPU，切到 Classic 并取消勾选 WebGPU。",
          )}</p><p style="margin-top:8px"><a href="https://niivue.com/examples/cinematic.html" target="_blank" rel="noopener">${t("Open the live NiiVue cinematic demo ↗", "打开 NiiVue 实时电影级渲染演示 ↗")}</a></p>`,
        )
      );

    case "e00/clip":
      return (
        brief({
          time: t(
            "~5 min · Spatial clipping vs slicing",
            "约 5 分钟 · 裁切平面与斜切片",
          ),
          level: t(
            "Half-space ray skipping intuition",
            "理解半空间裁切与体积测量的界限",
          ),
          goals: [
            t(
              "Understand what a clipping plane actually does inside a ray marcher (a half-space visibility skip, never deleting data).",
              "看清裁切平面在渲染器里的真实动作：只是跳过半空间里的采样点，并未修改底层数据。",
            ),
            t(
              "Distinguish a 3D clipped opening (still shows multiple depths!) from a 2D oblique CT slice (samples exactly one plane).",
              "分清「3D 裁切切口（仍能看到多层纵深）」与「2D 斜切片（只采样一个薄平面上的 HU 值）」。",
            ),
          ],
        }) +
        `<h3>${t("1. A clipping plane is an invisible curtain, not a surgical knife", "一、裁切平面只是一块「隐身幕布」，并没有真的切掉组织")}</h3>` +
        `<p>${t(
          "Drag the slider on the right between <b>Clip 0</b> and <b>Clip 2</b>. As the front rib cage melts away, the outline of the heart emerges cleanly behind it. Under the hood, a clipping plane is just a single vector test along every ray: if a sample sits on the camera-facing side of the plane (<code>dot(p − p₀, n) < 0</code>), the renderer simply skips it and keeps marching deeper. Turn Clip back to 0 and every single voxel returns untouched.",
          "把右侧对比滑杆在 <b>Clip 0</b> 和 <b>Clip 2</b> 之间拖动：前胸肋骨消失，中央心脏轮廓立刻露了出来。在渲染器内部，裁切平面不过是一行简单的点积判断（<code>dot(p − p₀, n) < 0</code>）：凡是落在平面「隐藏侧」的采样点直接跳过，射线继续往深处走。把 Clip 调回 0，数据分毫未损。",
        )}</p>` +
        `<h3>${t("2. Clipped 3D opening vs 2D oblique CT slice", "二、从切口往里看，和看一张斜切 CT 切片有什么不同？")}</h3>` +
        `<p>${t(
          "Look right into the clipped chest opening on the right: you still see ribs, vessels, and deep heart chambers layered at multiple depths behind the cut plane. A <b>2D oblique CT slice</b> does the exact opposite—it interpolates raw HU values strictly <em>on</em> that one flat mathematical plane so you can read exact tissue densities at the cut edge.",
          "往右侧 Clip 2 的切口里仔细看：你看到的依然是切面背后层层叠叠、不同深度的立体结构。而一张<b>二维斜切 CT（Oblique MPR）</b>恰恰相反——它只把那个数学薄平面上的原始 HU 值重采样成一张平面灰度图，用来精确检查切缘密度。",
        )}</p>` +
        predict({
          id: "e00-clip-volume",
          prompt: t(
            "You switched from Clip 0 to Clip 2 and visually hid the entire anterior chest wall. Can you read off the removed volume in mL from this clipped view alone?",
            "切到 Clip 2 后，前胸壁从画面里消失了。单凭这个裁切渲染画面，能算出被裁掉组织的毫升体积吗？",
          ),
          options: [
            {
              label: t(
                "A. No—clipping only hides ray samples visually; computing volume requires a labeled organ mask, physical spacing, and an explicit voxel-assignment rule",
                "A. 不能——裁切只是视觉跳过采样点；算体积必须有目标结构掩膜、体素物理间距，以及每个体素归哪一侧的明确定义",
              ),
              correct: true,
              feedback: t(
                "Exactly right! That exact half-space rule—applied to a binary liver mask instead of a visual camera ray—is how we build real millimeter resection planes in Lesson 22!",
                "完全正确！把同样这行半空间点积公式，从「渲染跳过」改用到「肝脏二值掩膜分类」上，就是第 22 课里真正的毫米级切除平面！",
              ),
            },
            {
              label: t(
                "B. Yes—count how many screen pixels turned black and multiply by slice thickness",
                "B. 能——数一下屏幕上变黑的像素个数，乘以层厚就行",
              ),
              correct: false,
              feedback: t(
                "Screen pixels are 2D perspective projections that merge arbitrary depths along each ray—they have no 1-to-1 correspondence with 3D voxel counts.",
                "屏幕像素是带透视投影的二维结果，每个像素背后叠着不同数量的体素，无法反推三维体积。",
              ),
            },
          ],
        }) +
        callout(
          "try",
          t("Bridge back to surface opacity", "回到肝脏三维模型做个对比"),
          `<p>${t(
            "In Lesson 03's liver viewer, lowering liver opacity from 48% makes the <em>labeled liver surface mesh</em> transparent while leaving vessels opaque—because those objects were explicitly segmented first.",
            "对比第 03 课的三维肝脏：在那里拉低肝脏不透明度，变透明的只是事先分割出来的肝脏外壳，而红蓝静脉丝毫不受影响——这就是「先分割再渲染」和「直接体绘制」的根本区别。",
          )}</p><p style="margin-top:6px"><a href="${link("reconstruct/case01")}">${t("Revisit liver case 01 →", "回到三维肝脏病例 01 →")}</a></p>`,
        )
      );

    case "e00/territory":
      return (
        brief({
          time: t(
            "~6 min · 3D Voronoi watersheds",
            "约 6 分钟 · 门静脉几何供区",
          ),
          level: t(
            "Interactive 2D nearest-branch toy + partition audit",
            "含交互式二维分界沙盒 + 漏洞校验",
          ),
          goals: [
            t(
              "Build geometric intuition for nearest-path territory partitioning (Voronoi regions in physical mm).",
              "建立「最近路径分区（三维 Voronoi 流域）」的几何直觉，看清分界线为何只移动分支位移的一半。",
            ),
            t(
              "Understand why checking '|A| + |B| == |Liver|' is NOT enough to prove a leak-free partition.",
              "懂透一个经典程序验证陷阱：为什么两个区域体素总数加起来等于全肝，依然可能同时藏着重叠与漏标！",
            ),
          ],
        }) +
        `<h3>${t("1. Turn two portal branches into two watersheds", "一、从两条门静脉路径，长出两块肝组织「流域」")}</h3>` +
        `<p>${t(
          "How does Slicer-Liver split a 2,806.86 mL liver into teal Territory A (2,048.95 mL) and orange Territory B (757.91 mL)? Pick any single voxel inside the liver. Measure its physical millimeter distance to every sampled point along Portal Path A and Portal Path B. Whichever path wins the shortest distance claims that voxel. Repeat for all <b>9,462,447</b> liver voxels—and a crisp boundary emerges right along the ridge where distances tie.",
          "Slicer-Liver 怎么把一颗 2,806.86 mL 的肝脏切成青绿色 A 区（2,048.95 mL）和橙色 B 区（757.91 mL）？算法极其干净：任取肝内一个体素，分别算出它到门静脉路径 A 和路径 B 所有采样点的物理毫米距离，离谁更近就归谁。把全肝 <b>9,462,447</b> 个体素全部算一遍，两派势力势均力敌的等距脊线，就自然画出了分界面。",
        )}</p>` +
        territoryExercise() +
        `<h3>${t("2. Testing a partition like an engineer: why sums alone can lie", "二、像工程师一样做验收：为什么「总数相等」并不够？")}</h3>` +
        `<p>${t(
          "In this sample, Region A contains <code>6,907,396</code> voxels and Region B contains <code>2,555,051</code> voxels. Add them up: <code>9,462,447</code>—an exact match to the whole liver! Done? <b>Not yet.</b> Imagine 500 voxels were accidentally counted in BOTH A and B while 500 different voxels were left unlabeled—their sum would STILL match <code>9,462,447</code> to the exact integer! You must test both conditions voxel by voxel: <code>(A & B) == 0</code> (zero overlap) and <code>(A | B) == Liver</code> (zero gaps). On this clinical sample, both checks pass with zero errors.",
          "本例中 A 区有 <code>6,907,396</code> 格，B 区有 <code>2,555,051</code> 格，相加刚好等于全肝 <code>9,462,447</code> 格！验完了吗？<b>远远不够！</b>试想有 500 格被错分给了两边（重叠），同时另外 500 格被漏掉了（空洞）——两数相加依然一模一样！严谨的检验必须逐体素同时查两条：<code>(A & B) == 0</code>（零重叠）且 <code>(A | B) == Liver</code>（零空洞）。本例两项逐格核验均为零。",
        )}</p>` +
        underHood({
          title: t(
            "Show the 6-line nearest-path territory & leak check in Python",
            "展开看：最近路径分区与逐格零漏洞校验的 6 行 NumPy 代码",
          ),
          tag: "Python · SciPy",
          code: `<span class="cm"># Nearest sampled branch point in physical mm via cKDTree</span>
tree = cKDTree(branch_points_kji * spacing)
_, idx = tree.<span class="ck">query</span>(liver_voxels_kji * spacing)
owner = branch_ids[idx]

<span class="cm"># Strict partition invariants: zero overlap AND zero gaps</span>
<span class="ck">assert</span> np.count_nonzero(mask_a & mask_b) == <span class="cn">0</span>
<span class="ck">assert</span> np.array_equal(mask_a | mask_b, liver_mask)`,
        }) +
        callout(
          "warning",
          t("Geometry vs living perfusion", "几何供区 ≠ 真实血流灌注"),
          `<p>${t(
            "Nearest-path partitioning depends entirely on which portal paths you trace—pick a slightly different branch cut and the territory shifts. True postoperative perfusion and liver function always require independent clinical evidence.",
            "这套分区完全取决于你选中了哪两条门静脉路径——路径一换，流域随之移动。真实活体血流灌注与术后肝功能仍需独立临床评估。",
          )}</p><p style="margin-top:6px"><a href="${link("dual/case01")}">${t("Compare two segment plans on Atlas Case 01 →", "去病例 01 对比两组肝段方案 →")}</a></p>`,
        )
      );

    case "e00/liver-distance":
      return (
        brief({
          time: t(
            "~6 min · 3D distance maps & voxel volume",
            "约 6 分钟 · 三维距离图与体积复算",
          ),
          level: t(
            "Interactive slice-spacing volume sandbox",
            "含层间距体积交互复算器",
          ),
          goals: [
            t(
              "See why a 2D screenshot hides depth—and how a 3D Euclidean Distance Map finds exact tumor-to-vein clearance in O(1) lookup.",
              "看破二维截图的纵深错觉，理解三维欧氏距离图怎样一步查出病灶到血管的最近毫米间距。",
            ),
            t(
              "Understand why sub-voxel differences (0.32 mm on a 0.60 mm slice grid) cannot prove vascular invasion.",
              "明白为什么比一层 CT 还薄的距离差（0.32 mm vs 0.60 mm 层距）绝不能拿来断定血管侵犯。",
            ),
          ],
        }) +
        `<h3>${t("1. Projection destroys depth — Distance Maps restore it", "一、屏幕投影会「压扁」纵深，三维距离图把真实间距救回来")}</h3>` +
        `<p>${t(
          "Look at the gold lesion on the right: its silhouette sits right on top of the red portal trunk and blue hepatic vein. In 2D projection, two objects separated by 2 cm along your viewing direction look glued together. Instead of eyeballing angles, Slicer-Liver computes a <b>3D Euclidean Distance Map</b>: for every voxel in the whole volume, store its exact physical millimeter distance to the nearest labeled vein. Then simply mask that map with the gold tumor and read off the minimum value!",
          "盯住右侧那颗金色病灶：从这个视角看，它仿佛同时骑在红色门静脉和蓝色肝静脉上。二维投影天生会把沿视线方向相隔 2 厘米的物体拍成「挨在一起」。Slicer-Liver 的解法彻底摆脱视角依赖：先为整套体数据里的每一个体素预计算它到最近血管标签的毫米距离（得到一张三维距离图），再只取金色病灶掩膜里的最小读数，一秒出结果！",
        )}</p>` +
        callout(
          "aha",
          t(
            "Grid alignment bug & sub-voxel honesty",
            "先对齐网格，再保持对小数点的敬畏",
          ),
          `<p>${t(
            "In this Slicer-Liver sample, the four exported labels initially carried different crop origins—indexing them directly would pair completely wrong voxels until all four were resampled onto one shared reference grid. Once aligned, minimum voxel-center clearance reads <b>0.60 mm</b> to hepatic veins and <b>0.92 mm</b> to portal veins. Pause on that difference: <b>0.32 mm is smaller than a single slice spacing (0.60 mm)!</b> Moving one segmentation boundary by a single voxel flips the answer—so a distance map flags proximity for review, never proves vascular invasion.",
            "实操中有一个极易踩的坑：这四个标签最初导出时的裁剪原点不同，直接按数组下标对减会严重错位，必须先统一到同一个参考网格！统一后测得病灶到肝静脉最近约 <b>0.60 mm</b>、到门静脉约 <b>0.92 mm</b>。请盯住这个差值：<b>0.32 mm 比单层间距（0.60 mm）还小</b>！只要分割边缘抖动半格，结论就可能翻盘——所以距离图是高危预警雷达，绝非血管侵犯的诊断书。",
          )}</p>`,
        ) +
        `<h3>${t("2. Verify the tumor volume by hand (and watch spacing dominate)", "二、亲手复算病灶体积：体素数不变，层距翻倍会怎样？")}</h3>` +
        `<p>${t(
          "This tumor occupies <b>27,143 voxels</b> on a grid with spacing <code>0.703125 × 0.703125 × 0.60000038 mm</code>. Multiply count by single-voxel volume and divide by 1,000 mm³/mL: <code>27,143 × 0.703125² × 0.60 ÷ 1,000 ≈ 8.05 mL</code>—matching Slicer-Liver's <code>LiverVolumetry</code> table. Drag the hypothetical slice-spacing slider below to feel how dramatically grid geometry changes volume even when the pixel count stays frozen:",
          "这颗病灶共占 <b>27,143 个体素</b>，网格间距为 <code>0.703125 × 0.703125 × 0.60000038 mm</code>。代入公式：<code>27,143 × 0.703125² × 0.60 ÷ 1,000 ≈ 8.05 mL</code>，与 LiverVolumetry 表格丝毫不差。拖动下方假想层距滑块，感受同一个体素计数在不同网格下体积如何成倍变化：",
        )}</p>` +
        spacingExercise() +
        `<p><a href="./e00/module.webp" target="_blank" rel="noopener">${t("Inspect the Slicer-Liver module & 4-label settings ↗", "放大查看 Slicer-Liver 模块与四标签设置 ↗")}</a></p>`
      );

    case "e00/liver":
      return (
        brief({
          time: t(
            "~7 min · Live 3D curved resection",
            "约 7 分钟 · 实时 3D 曲面切肝",
          ),
          level: t(
            "Real-time 3D Bézier sheet + exact voxel volume",
            "含实时 3D 弯曲刀面 + 毫秒级体素重算",
          ),
          goals: [
            t(
              "Drag a real 4×4 bicubic Bézier cutting sheet live inside a 3D liver and watch retained parenchyma vs residual tumor respond instantly.",
              "在右侧实时拖动 4×4 贝塞尔切面的弯曲度与左右位置，亲眼看三维绿面变形、轴位白线弯曲、残肝与残留病灶实时联动。",
            ),
            t(
              "Derive from Bernstein weights why moving the 4 inner pink control dots by Δ bends the surface center by exactly (3/4)² · Δ = 9/16 · Δ.",
              "用三次 Bernstein 权重手算明白：为什么粉色控制点拖 Δ mm，绿色曲面正中央只鼓起 9/16 · Δ。",
            ),
            t(
              "Compare live exact voxel-center math against the original Slicer-Liver two-seed capture (and solve where the ~8 mL unassigned gap goes).",
              "对照原版 Slicer-Liver 实测数据，搞懂「逐体素半空间守恒」和「双种子连通生长留出 ~8 mL 未归属」的底层差异。",
            ),
          ],
        }) +
        `<h3>${t("1. Bend a real surgical cut live in 3D", "一、亲手在右侧把平面切弯成曲面，看看保住了多少肝？")}</h3>` +
        `<p>${t(
          "In Lesson 12 you could only toggle rigid whole Couinaud segments. Now grab the <b>Center bend Δ</b> and <b>Plane shift</b> sliders on the right: you are deforming a real <b>4 × 4 bicubic Bézier surface</b> right inside Case 01's 3D liver, while the browser recomputes exact voxel-level retained liver and residual lesion volumes in under a millisecond—and bends the white cut line on the axial CT slice below in real time! Notice also the four colored borders (cyan, orange, purple, green) framing the green sheet—they are the orientation compass we will unfold in Lesson 14.",
          "第 12 课只能一整段一整段地「大块移除」，真实手术却常常需要绕开关键静脉走一条流畅弧线。现在直接去拉右侧的<b>中央四点弯曲 Δ</b>和<b>切面平移</b>滑块：绿色 4×4 贝塞尔手术切面会在真实三维肝脏里实时鼓起或凹陷，下方的轴位 CT 白线同步弯折，浏览器在不到 1 毫秒内重算精确到单个体素的保留肝和残留病灶！顺便留意绿色方板四周的青/橙/紫/绿四色边框——下一课展开它时它们就是防迷路的指南针。",
        )}</p>` +
        callout(
          "try",
          t(
            "Test three live 3D cut shapes on Case 01",
            "一键在右侧 3D 肝脏里切换三种实时切面",
          ),
          `<div class="z2h-chip-row">${chip(
            t("Flat Plane (Δ = 0 mm)", "平面切 (Δ = 0 mm)"),
            { delta: 0, offset: 0 },
          )}${chip(t("Convex Curve (Δ = +32 mm)", "右凸曲面 (Δ = +32 mm)"), {
            delta: 32,
            offset: 0,
          })}${chip(
            t("Concave Liver-Sparing (Δ = −28 mm)", "左凹保肝 (Δ = −28 mm)"),
            {
              delta: -28,
              offset: 0,
            },
          )}${chip(t("Try Case 02", "换病例 02 试试"), { caseId: "case02" })}</div>`,
        ) +
        `<h3>${t("2. Why the surface center moves only 9/16 as far as the 4 pink spheres", "二、为什么中间四个粉球移动 Δ，曲面正中只鼓起 9/16 · Δ？")}</h3>` +
        `<p>${t(
          "Watch the four bright pink inner spheres in the 3D scene as you drag Δ from 0 to +32 mm: the spheres jump out ahead of the green mesh! Why doesn't the green surface touch those inner control points? Because a cubic Bézier curve blends all four points along each axis with midpoint weights <code>(1/8, 3/8, 3/8, 1/8)</code>. The two moved inner points carry <code>6/8 = 3/4</code> along U and <code>3/4</code> along V—so in 2D, the exact center bend is <code>(3/4)² = 9/16 = 56.25%</code> of Δ (<code>+32 mm → +18.00 mm</code> on Case 01; <code>+22.5 mm → +12.66 mm</code> in the Slicer-Liver reference capture below!).",
          "把 Δ 拖到 +32 mm，转一下右侧 3D 肝脏：你会发现中央那四个亮粉色控制球居然悬空跑在了绿色曲面前面！为什么曲面没有贴上粉色球？因为三次贝塞尔曲线在中点的四个权重是 <code>1/8, 3/8, 3/8, 1/8</code>：外圈两个固定点拉住边缘，中间两个平移点合计只占 <code>6/8 = 3/4</code>。纵横两个方向相乘就是 <code>(3/4)² = 9/16 = 56.25%</code>——所以病例 01 上控制点移 <b>32 mm</b>，曲面中心只鼓 <b>18.00 mm</b>；在下方折叠的 Slicer-Liver 原版样例里移 <b>22.5 mm</b>，中心只鼓 <b>12.66 mm</b>！",
        )}</p>` +
        bezierToyLab(32) +
        predict({
          id: "e00-liver-missing",
          prompt: t(
            "Open the collapsible 'Original Slicer-Liver capture' at the bottom of the right panel. Its curved cut reports 2,371.32 mL Retained + 427.87 mL Removed = 2,799.19 mL—yet the whole liver is 2,806.86 mL! Why does our live browser lab above have 0.00 mL unassigned while Slicer-Liver leaves 7.66 mL unassigned?",
            "展开右侧最底部的「原版 Slicer-Liver 实测截图」：曲面方案写着保留 2,371.32 + 切除 427.87 = 2,799.19 mL，可全肝是 2,806.86 mL！为什么上方浏览器实时计算是 0 遗漏，而 Slicer-Liver 会多出 7.66 mL「未归属」？",
          ),
          options: [
            {
              label: t(
                "A. Our live lab classifies every voxel strictly by its center (x <= xCut vs x > xCut), whereas Slicer-Liver rasterizes a 1-voxel barrier wall and grows connected components from two seeds—leaving wall voxels and isolated pockets unassigned",
                "A. 上方实时计算直接按体素中心在曲面哪一侧一刀两断（严格守恒）；而 Slicer-Liver 先把曲面光栅化成 1 格厚的「隔离墙」再从两侧种子连通生长，压在墙上或被隔断的小孤岛不会被任一边收编",
              ),
              correct: true,
              feedback: t(
                "Bullseye! That explains both numbers cleanly: Slicer-Liver's seed-growth method gives 2,371.32 mL (+88.34 mL over flat) with 7.66 mL unassigned, while pure voxel-center classification on that same sample recovers 2,375.02 mL with zero gap.",
                "彻底破案！同一例数据，Slicer-Liver 种子生长得 2,371.32 mL（比平面多保 88.34 mL，余 7.66 mL 未归属），而纯体素中心判别得 2,375.02 mL 且零遗漏。读软件报表时一定要把「未归属余量」单列出来！",
              ),
            },
            {
              label: t(
                "B. Floating-point rounding error when multiplying voxel spacing",
                "B. 乘法过程中的浮点舍入误差",
              ),
              correct: false,
              feedback: t(
                "Floating-point drift is millionths of a mL—7.66 mL is tens of thousands of real voxels sitting along the rasterized barrier wall or disconnected corners!",
                "浮点误差只有百万分之一毫升量级——7.66 mL 可是实打实的几万个体素，它们正好压在切面墙或孤立小角上。",
              ),
            },
          ],
        })
      );

    case "e00/map":
      return (
        brief({
          time: t(
            "~7 min · Live 3D ↔ 2D Resectogram",
            "约 7 分钟 · 3D ↔ 2D 实时展开图",
          ),
          level: t(
            "Interactive stamp & heatmap + synchronized 3D flip",
            "含拓印/热力图切换 + 3D 联动翻面",
          ),
          goals: [
            t(
              "Decode every single ink color on a Resectogram in 30 seconds using the 'surgical blade stamp rubbing' mental model.",
              "用「手术刀面拓印画」直觉，30 秒看穿展开图上黑框、黑斑、红圈、蓝线和四色边框各自代表什么。",
            ),
            t(
              "Hover anywhere on the live 2D Resectogram to glide the yellow cursor across the 3D cutting sheet and read real millimeter clearances.",
              "把鼠标滑过右侧 2D 展开图，实时驱动上方 3D 绿色刀面上的黄球，并读取此处距病灶/门脉/肝脉的精确毫米数。",
            ),
            t(
              "Click 'Flip viewing side' to watch the 3D camera swing to the back of the cut sheet while the 2D map mirrors—making left/right orientation crystal clear.",
              "亲手点一次「翻转观察侧」：看 3D 视角转到切面背面、2D 展开图同步镜像，一秒悟透为什么彩色边框能防左右迷失。",
            ),
          ],
        }) +
        `<h3>${t("1. First, decode the mystery: what IS that flat colored drawing?", "一、先彻底看懂：那张白底黑块红圈蓝线的图，到底在画什么？")}</h3>` +
        `<p>${t(
          "If you saw Slicer-Liver's Resectogram cold, it looks like abstract modern art. Here is the one-sentence mental model that unlocks it forever: <b>imagine pulling Lesson 13's curved green 3D cutting sheet straight out of the liver, laying it flat on a desk, and looking at the ink 'stamp' left on the blade by every structure it cut or grazed!</b>",
          "第一次看到 Slicer-Liver 那张展开图，十个人里有九个会觉得像抽象画。记住这一句大白话，立刻彻底打通：<b>把第 13 课里那块弯弯的绿色三维手术刀面从肝脏里抽出来、平铺在桌面上，看看这一刀切下去，在刀面上「拓印」出了哪些器官的印子！</b>",
        )}</p>` +
        `<div class="rmap-decode-grid">
          <div class="rmap-decode-item">
            <span class="rmap-swatch" style="background:linear-gradient(135deg,#2fd4d4 50%,#f07c19 50%)"></span>
            <div><b>${t("Four Colored Borders (Cyan / Orange / Purple / Green)", "四周青 / 橙 / 紫 / 绿彩色边框")}</b>${t("Matches the exact four edges of the 3D green sheet above—your compass so you never lose track of left vs right after flipping.", "直接照搬上方 3D 绿色刀板的四条定位边——无论怎么翻转，认准彩色边框绝不迷路。")}</div>
          </div>
          <div class="rmap-decode-item">
            <span class="rmap-swatch" style="background:#1c1b18"></span>
            <div><b>${t("Black Outline + Solid Black Danger Blob", "黑色细外框 + 实心黑斑（切缘警报）")}</b>${t("The thin black loop is where the blade exits the liver (white outside = air). Any solid black patch means the cut came closer than your safety margin (e.g. ≤ 12 mm) to a tumor! Drag the margin slider on the right to watch it breathe.", "黑细框是刀面切过肝脏外壳留下的断面轮廓（外白 = 肝外空气）。<b>实心大黑斑</b>代表此处离病灶太近（小于你设定的安全切缘，如 12 mm）——拖动右侧「安全切缘阈值」滑块，黑斑会实时变大变小！")}</div>
          </div>
          <div class="rmap-decode-item">
            <span class="rmap-swatch" style="background:#d6523e"></span>
            <div><b>${t("Red Rings / Dots (Portal Vein)", "红橙色圆圈 / 斑点（门静脉）")}</b>${t("When a red portal branch pierces straight through the cutting sheet, its cross-section stamps a crisp red circle onto the blade.", "红色门静脉管子几乎垂直扎穿刀面时，断面印在刀面上的就是一个个红圈。")}</div>
          </div>
          <div class="rmap-decode-item">
            <span class="rmap-swatch" style="background:#2494d6"></span>
            <div><b>${t("Blue Curves / Arcs (Hepatic Vein)", "蓝色长曲线（肝静脉）")}</b>${t("When a blue hepatic vein runs nearly parallel right alongside the cut sheet, it drags a long blue streak across the blade.", "蓝色肝静脉几乎平行贴着刀面走过一段路时，在刀面上擦出的就是一条长蓝弧线。")}</div>
          </div>
        </div>` +
        `<h3>${t("2. Hover the 2D map, watch the 3D yellow ball, then flip sides!", "二、滑鼠标联动 3D 黄球，再亲手「翻面」看懂镜像")}</h3>` +
        `<p>${t(
          "Move your mouse across the live 2D Resectogram on the right: the glowing <b>yellow sphere on the 3D green cutting sheet</b> glides to the exact millimeter spot inside the liver, while the box below reports exact distances to Tumor, Portal, and Hepatic veins. Now think like a surgeon after splitting a liver in two: holding up the <b>resected specimen</b> to inspect its cut face vs looking down at the <b>patient's remnant</b> cut face are exact mirror images of each other! Hit <b>Flip viewing side</b> on the right—the 3D camera swings 180° to the back of the sheet while the 2D map and its four colored borders flip in exact unison.",
          "把鼠标在右侧 2D 展开图上四处移动（手机可点选）：上方 3D 绿色刀面里的<b>黄色定位球</b>会严丝合缝地跟着跑，下方实时报出该点到病灶、门静脉、肝静脉的毫米距离。现在代入术中视角：肝脏劈成两半后，端详<b>切下来那半块</b>的断面，和低头看<b>留在病人腹腔里那半块</b>的断面，左右恰好互为镜子！点一下右侧的<b>翻转观察侧</b>——3D 镜头会直接转到刀面背面，2D 展开图和四色边框同步翻转，一秒彻底悟透镜像！",
        )}</p>` +
        callout(
          "try",
          t(
            "Drive the live 3D ↔ 2D Resectogram studio on the right",
            "一键操控右侧 3D ↔ 2D 展开图实验室",
          ),
          `<div class="z2h-chip-row">${chip(
            t(
              "Slicer Stamp view (≤12 mm black zone)",
              "Slicer 拓印风（12 mm 切缘黑斑）",
            ),
            { mode: "stamp", margin: 12 },
          )}${chip(t("Tighten margin to 5 mm", "收紧切缘到 5 mm 看黑斑缩小"), {
            mode: "stamp",
            margin: 5,
          })}${chip(t("Switch to Tumor Heatmap", "切到病灶连续距离热力图"), {
            mode: "tumor",
          })}${chip(
            t(
              "⇄ Flip viewing side (Mirror + 3D turn)",
              "⇄ 翻转观察侧（镜像 + 3D 翻面）",
            ),
            {
              toggleMirror: true,
            },
          )}${chip(t("Compare Flat Plane vs Curved", "对比平面切的刀面拓印"), {
            shape: "plane",
          })}</div>`,
        ) +
        callout(
          "warning",
          t("Watch out for Mercator stretch", "别在展开图上直接拿尺子量长度"),
          `<p>${t(
            "Just like flattening a round globe into a flat world map stretches Greenland, flattening a curved Bézier patch onto uniform <code>(K, J)</code> pixels stretches areas where the sheet bends steeply. Use the 2D Resectogram to spot proximity and trace contours; always rely on the 3D physical coordinates (and voxel volume tables) for exact millimeter lengths and mL volumes.",
            "就像把地球仪铺平会拉大格陵兰一样，把弯曲贝塞尔曲面铺进规则方格后，弯曲陡峭处的面积比例会被拉伸。看血管贴没贴近、切缘安不安全用展开图；量精确长度和体积，永远以 3D 物理坐标与体素统计表为准。",
          )}</p>`,
        ) +
        predict({
          id: "e00-map-mirror",
          prompt: t(
            "Hit 'Flip viewing side' on the right so the view mirrors. Watch a red portal vein spot or black tumor zone that sat right next to the ORANGE border. Where does it go after mirroring?",
            "点击右侧的「翻转观察侧」让画面镜像。盯紧原本挨着「橙色边框」的一处红点或黑斑——翻转之后它去哪了？",
          ),
          options: [
            {
              label: t(
                "A. It flips to the opposite side of your screen—AND stays glued right next to the ORANGE border, which moved to top-left with it",
                "A. 它移到了屏幕另一侧，但依然死死贴着一起翻到左上角的橙色边框",
              ),
              correct: true,
              feedback: t(
                "Exactly! Look at both the 3D sheet and the 2D frame together: flipping viewing side reverses screen left/right, while physical adjacency to the colored borders never breaks. That is how surgical teams stay oriented on both halves of the liver.",
                "完全通透了！同时看 3D 刀板和 2D 外框：翻面只对调屏幕左右，器官与彩色定位边的物理邻接关系永恒不变。这就是外科团队看清两半断面而不左右搞反的秘密。",
              ),
            },
            {
              label: t(
                "B. It detaches from the orange border and jumps over to the cyan border",
                "B. 它离开橙色边框，跳到了对面的青色边框旁边",
              ),
              correct: false,
              feedback: t(
                "Look at the 3D sheet swinging around 180° above—turning a transparent page over brings the orange border AND everything near it to the opposite side together!",
                "看着上方 3D 刀面转过 180°：就像把一张透明胶片翻到背面，橙色边框和靠近它的血管是一起翻到另一边的！",
              ),
            },
          ],
        })
      );

    default:
      return null;
  }
}
