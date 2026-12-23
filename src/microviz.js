import { t, dot, cases, fetchData, link } from "./common.js";
import { samples as opacitySamples } from "./ray.js";

/* ============================================================================
 * Micro-Viz 1 (Lesson 01: slicer) — Real-HU CT Window / Level Simulator
 * Uses the real Int16 CT slice already shipped in public/e00/ct70.bin (256x256).
 * ========================================================================== */

export function huWindowLab() {
  const presets = [
    [
      360,
      75,
      t("Liver / Soft tissue (360 / 75)", "肝脏 / 软组织窗 (360 / 75)"),
    ],
    [1500, -600, t("Lung (1500 / −600)", "肺窗 (1500 / −600)")],
    [1800, 400, t("Bone (1800 / 400)", "骨窗 (1800 / 400)")],
    [2000, 0, t("Full range (2000 / 0)", "全范围线性 (2000 / 0)")],
  ];
  return `<section class="microviz" id="hu-lab" aria-label="${t("Interactive CT windowing simulator", "交互式 CT 窗宽窗位模拟器")}">
    <div class="microviz-head">
      <h4>${t("Build CT Windowing from Scratch", "亲手调窗：把 4,000 级 HU 压进 256 级灰度")}</h4>
      <span class="microviz-tag">${t("Real Int16 HU data", "真实 Int16 HU 数据")}</span>
    </div>
    <p class="microviz-lead">${t(
      "Click a preset or drag Window Width (WW) and Level (WL). Hover or click anywhere on the real CT slice to inspect its exact HU value and how the linear ramp turns it into a shade of gray.",
      "点选下方预设，或拖动窗宽（WW）和窗位（WL）。把鼠标移到左侧真实 CT 上（手机可点选），实时查看该像素的精确 HU 值怎样经过斜坡函数变成灰度。",
    )}</p>
    <div class="hu-presets">${presets
      .map(
        ([ww, wl, label], i) =>
          `<button type="button" data-ww="${ww}" data-wl="${wl}" aria-pressed="${i === 0}">${label}</button>`,
      )
      .join("")}</div>
    <div class="hu-grid">
      <div class="hu-ct-box">
        <canvas id="hu-ct" width="256" height="256" aria-label="${t("Real CT slice re-windowed live", "实时重调窗的真实 CT 切片")}"></canvas>
        <div class="hu-ct-hint">${t("Hover / click to probe HU", "悬停或点击探测像素 HU")}</div>
      </div>
      <div class="hu-controls">
        <canvas id="hu-ramp" class="hu-ramp-canvas" width="400" height="196" aria-label="${t("HU to grayscale transfer curve", "HU 到灰度线性映射曲线")}"></canvas>
        <label class="hu-slider-row">
          <span>${t("Width (WW)", "窗宽 WW")}</span>
          <input id="hu-ww" type="range" min="80" max="2400" step="10" value="360" />
          <output id="hu-ww-out">360 HU</output>
        </label>
        <label class="hu-slider-row">
          <span>${t("Level (WL)", "窗位 WL")}</span>
          <input id="hu-wl" type="range" min="-800" max="600" step="5" value="75" />
          <output id="hu-wl-out">75 HU</output>
        </label>
        <div class="hu-probe" id="hu-probe" aria-live="polite">
          <div class="hu-swatch" id="hu-swatch"></div>
          <div>
            <div id="hu-probe-main"></div>
            <div class="hu-probe-formula" id="hu-probe-formula"></div>
          </div>
        </div>
      </div>
    </div>
  </section>`;
}

function classifyHu(hu) {
  if (hu < -850) return t("Air", "空气");
  if (hu < -200) return t("Aerated lung", "含气肺组织");
  if (hu < -20) return t("Fat", "脂肪");
  if (hu < 20) return t("Water / fluid", "水 / 液体");
  if (hu < 110) return t("Soft tissue / parenchyma", "软组织 / 器官实质");
  if (hu < 320)
    return t("Contrast vessel / dense tissue", "增强血管 / 高密组织");
  return t("Bone", "骨骼");
}

export async function mountHuWindowLab(host, signal) {
  const root = host.querySelector("#hu-lab");
  if (!root) return;
  let data;
  try {
    const res = await fetch("./e00/ct70.bin", { signal });
    if (!res.ok) throw new Error("ct70");
    data = new Int16Array(await res.arrayBuffer());
    if (data.length !== 65536) throw new Error("size");
  } catch (err) {
    if (signal?.aborted) return;
    root.querySelector("#hu-probe-main").textContent = t(
      "Could not load raw HU slice. Refresh to retry.",
      "原始 HU 切片加载失败，请刷新重试。",
    );
    return;
  }
  if (signal?.aborted) return;

  const ctCanvas = root.querySelector("#hu-ct");
  const ctCtx = ctCanvas.getContext("2d");
  const imgData = ctCtx.createImageData(256, 256);
  const rampCanvas = root.querySelector("#hu-ramp");
  const rCtx = rampCanvas.getContext("2d");
  const wwInput = root.querySelector("#hu-ww");
  const wlInput = root.querySelector("#hu-wl");
  const wwOut = root.querySelector("#hu-ww-out");
  const wlOut = root.querySelector("#hu-wl-out");
  const swatch = root.querySelector("#hu-swatch");
  const probeMain = root.querySelector("#hu-probe-main");
  const probeFormula = root.querySelector("#hu-probe-formula");
  const presetBtns = [...root.querySelectorAll(".hu-presets button")];

  // Default probe placed on a representative soft-tissue / vessel-rich region
  let probeX = 128;
  let probeY = 124;

  const mapGray = (hu, ww, wl) => {
    const low = wl - ww / 2;
    const norm = Math.max(0, Math.min(1, (hu - low) / ww));
    return Math.round(norm * 255);
  };

  function drawRamp(ww, wl, probeHu, probeGray) {
    const w = rampCanvas.width;
    const h = rampCanvas.height;
    const minHu = -1000;
    const maxHu = 1000;
    const padL = 34;
    const padR = 14;
    const padT = 18;
    const padB = 54;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const xOf = (hu) =>
      padL +
      ((Math.max(minHu, Math.min(maxHu, hu)) - minHu) / (maxHu - minHu)) *
        plotW;
    const yOf = (g) => padT + (1 - g / 255) * plotH;

    rCtx.clearRect(0, 0, w, h);
    rCtx.fillStyle = "#191a17";
    rCtx.fillRect(0, 0, w, h);

    const low = wl - ww / 2;
    const high = wl + ww / 2;
    const xLow = xOf(low);
    const xHigh = xOf(high);

    // Highlight active window span
    rCtx.fillStyle = "rgba(174, 73, 44, 0.22)";
    rCtx.fillRect(xLow, padT, Math.max(2, xHigh - xLow), plotH);

    // Subtle tissue landmarks (staggered cleanly so adjacent labels never collide)
    const marks = [
      [-980, t("Air", "空气"), 0],
      [-650, t("Lung", "肺"), 0],
      [-100, t("Fat", "脂肪"), -1],
      [60, t("Liver", "肝"), 0],
      [210, t("Vessel", "血管"), -1],
      [720, t("Bone", "骨"), 0],
    ];
    rCtx.font = "11px 'IBM Plex Mono', 'Microsoft YaHei', monospace";
    rCtx.textAlign = "center";
    for (const [hu, label, tier] of marks) {
      const x = xOf(hu);
      rCtx.strokeStyle = "rgba(255,255,255,0.13)";
      rCtx.lineWidth = 1;
      rCtx.beginPath();
      rCtx.moveTo(x, padT);
      rCtx.lineTo(x, padT + plotH);
      rCtx.stroke();
      rCtx.fillStyle = tier ? "#cfc9bc" : "#b5b0a4";
      rCtx.fillText(label, x, tier ? padT + 12 : h - 22);
    }

    // Horizontal 0 / 255 guides
    rCtx.strokeStyle = "rgba(255,255,255,0.14)";
    rCtx.beginPath();
    rCtx.moveTo(padL, yOf(0));
    rCtx.lineTo(w - padR, yOf(0));
    rCtx.moveTo(padL, yOf(255));
    rCtx.lineTo(w - padR, yOf(255));
    rCtx.stroke();

    rCtx.textAlign = "right";
    rCtx.fillStyle = "#969287";
    rCtx.fillText("255", padL - 6, yOf(255) + 4);
    rCtx.fillText("0", padL - 6, yOf(0) + 4);

    // Grayscale preview strip underneath the plot
    const stripY = padT + plotH + 6;
    for (let px = 0; px < plotW; px += 2) {
      const hu = minHu + (px / plotW) * (maxHu - minHu);
      const g = mapGray(hu, ww, wl);
      rCtx.fillStyle = `rgb(${g},${g},${g})`;
      rCtx.fillRect(padL + px, stripY, 2, 10);
    }
    rCtx.strokeStyle = "rgba(255,255,255,0.22)";
    rCtx.strokeRect(padL, stripY, plotW, 10);

    // Axis ticks
    rCtx.textAlign = "center";
    rCtx.fillStyle = "#8a867c";
    for (const tick of [-1000, -500, 0, 500, 1000]) {
      rCtx.fillText(String(tick), xOf(tick), h - 6);
    }

    // Piecewise linear transfer ramp
    rCtx.strokeStyle = "#f28e64";
    rCtx.lineWidth = 2.6;
    rCtx.beginPath();
    rCtx.moveTo(padL, yOf(mapGray(minHu, ww, wl)));
    if (low > minHu && low < maxHu) rCtx.lineTo(xOf(low), yOf(0));
    if (high > minHu && high < maxHu) rCtx.lineTo(xOf(high), yOf(255));
    rCtx.lineTo(w - padR, yOf(mapGray(maxHu, ww, wl)));
    rCtx.stroke();

    // Window Level (WL) center dot
    if (wl >= minHu && wl <= maxHu) {
      rCtx.fillStyle = "#f28e64";
      rCtx.beginPath();
      rCtx.arc(xOf(wl), yOf(128), 3.5, 0, Math.PI * 2);
      rCtx.fill();
    }

    // Current probed pixel marker
    const px = xOf(probeHu);
    const py = yOf(probeGray);
    rCtx.strokeStyle = "rgba(255, 207, 74, 0.55)";
    rCtx.lineWidth = 1.2;
    rCtx.setLineDash([3, 3]);
    rCtx.beginPath();
    rCtx.moveTo(px, padT);
    rCtx.lineTo(px, padT + plotH);
    rCtx.stroke();
    rCtx.setLineDash([]);

    rCtx.fillStyle = "#ffcf4a";
    rCtx.beginPath();
    rCtx.arc(px, py, 5.5, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.strokeStyle = "#191a17";
    rCtx.lineWidth = 1.6;
    rCtx.stroke();
  }

  function render() {
    const ww = wwInput.valueAsNumber;
    const wl = wlInput.valueAsNumber;
    const low = wl - ww / 2;
    const high = wl + ww / 2;
    wwOut.textContent = `${ww} HU`;
    wlOut.textContent = `${wl} HU`;

    presetBtns.forEach((btn) => {
      btn.setAttribute(
        "aria-pressed",
        String(+btn.dataset.ww === ww && +btn.dataset.wl === wl),
      );
    });

    const buf = imgData.data;
    for (let i = 0; i < 65536; i++) {
      const g = mapGray(data[i], ww, wl);
      const o = i * 4;
      buf[o] = g;
      buf[o + 1] = g;
      buf[o + 2] = g;
      buf[o + 3] = 255;
    }
    ctCtx.putImageData(imgData, 0, 0);

    // Draw crosshair on probed pixel
    ctCtx.strokeStyle = "#ffcf4a";
    ctCtx.lineWidth = 1.5;
    ctCtx.beginPath();
    ctCtx.moveTo(probeX - 9, probeY);
    ctCtx.lineTo(probeX - 3, probeY);
    ctCtx.moveTo(probeX + 3, probeY);
    ctCtx.lineTo(probeX + 9, probeY);
    ctCtx.moveTo(probeX, probeY - 9);
    ctCtx.lineTo(probeX, probeY - 3);
    ctCtx.moveTo(probeX, probeY + 3);
    ctCtx.lineTo(probeX, probeY + 9);
    ctCtx.stroke();

    const hu = data[probeY * 256 + probeX];
    const gray = mapGray(hu, ww, wl);
    const clipTag =
      hu <= low
        ? t(" · clipped black", " · 低于下限，压成纯黑")
        : hu >= high
          ? t(" · clipped white", " · 高于上限，爆成纯白")
          : "";
    swatch.style.background = `rgb(${gray},${gray},${gray})`;
    probeMain.innerHTML = `<strong>${hu} HU</strong> · ${classifyHu(hu)} → ${t("Gray", "灰度")} <strong>${gray}</strong> / 255${clipTag}`;
    probeFormula.textContent = `clamp((${hu} − ${low.toFixed(0)}) / ${ww}, 0, 1) × 255 = ${gray}`;

    drawRamp(ww, wl, hu, gray);
  }

  function pick(e) {
    const rect = ctCanvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * 256);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * 256);
    if (x >= 0 && x < 256 && y >= 0 && y < 256) {
      probeX = x;
      probeY = y;
      render();
    }
  }

  presetBtns.forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        wwInput.value = btn.dataset.ww;
        wlInput.value = btn.dataset.wl;
        render();
      },
      { signal },
    );
  });
  wwInput.addEventListener("input", render, { signal });
  wlInput.addEventListener("input", render, { signal });
  ctCanvas.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "mouse") pick(e);
    },
    { signal },
  );
  ctCanvas.addEventListener("click", pick, { signal });

  render();
}

/* ============================================================================
 * Micro-Viz 2 (Lesson 04: network) — Interactive 3D PlainConvUNet Architecture
 * Bidirectionally synced with the right-hand real Case 01 feature map viewer.
 * Verified slice resolutions from public/data/008-*.webp:
 *   E0:192, E1:96, E2:48, E3:24, E4:12, E5:6, D4:12, D3:24, D2:48, D1:96, D0:192
 * ========================================================================== */

const UNET_STAGES = [
  {
    id: "E0",
    side: "enc",
    level: 0,
    slice: "192 × 192",
    ch: 32,
    rf: 8,
    skip: 0,
    x: 42,
    y: 26,
    w: 76,
    fill: "#e5f0ed",
    role: () =>
      t(
        "Full-resolution entry. Two 3×3×3 convolutions act like local contrast & edge detectors — vessels and liver borders light up crisply, while each voxel only sees a tiny neighborhood.",
        "全分辨率入口层。两次 3×3×3 卷积就像局部边缘与亮暗探测器——血管亮斑和肝包膜边界立刻被点亮，但此时每个体素只看得见周围几毫米。",
      ),
  },
  {
    id: "E1",
    side: "enc",
    level: 1,
    slice: "96 × 96",
    ch: 64,
    rf: 18,
    skip: 1,
    x: 68,
    y: 74,
    w: 82,
    fill: "#dceae6",
    role: () =>
      t(
        "First stride-2 downsampling halves X and Y while doubling channels to 64. Small bright dots start grouping into short tubular segments and local texture.",
        "第一次步长 2 下采样把平面分辨率砍半、通道翻倍到 64。孤立的亮点开始被组合成短管状纹理与小范围对比模式。",
      ),
  },
  {
    id: "E2",
    side: "enc",
    level: 2,
    slice: "48 × 48",
    ch: 128,
    rf: 34,
    skip: 2,
    x: 96,
    y: 122,
    w: 88,
    fill: "#d3e4df",
    role: () =>
      t(
        "At 48×48 with 128 channels, fine millimeter noise dissolves and medium-scale anatomy emerges: main portal trunks, larger lesions, and the rib-cage border.",
        "降到 48×48、128 通道后，像素级噪点基本消失，中尺度解剖轮廓浮现：主干门静脉、较大病灶以及肝缘走势变得清晰。",
      ),
  },
  {
    id: "E3",
    side: "enc",
    level: 3,
    slice: "24 × 24",
    ch: 256,
    rf: 54,
    skip: 3,
    x: 126,
    y: 170,
    w: 96,
    fill: "#cae0da",
    role: () =>
      t(
        "Spatial detail is coarse (24×24), but 256 channels now carry rich semantic identity: is this dark patch inside the liver (possible lesion) or outside (stomach/fluid)?",
        "空间网格已经粗到 24×24，但 256 个通道装满了高层语义：这团偏暗区域究竟在肝内（疑似病灶），还是肝外的胃或积液？",
      ),
  },
  {
    id: "E4",
    side: "enc",
    level: 4,
    slice: "12 × 12",
    ch: 320,
    rf: 78,
    skip: 4,
    x: 160,
    y: 218,
    w: 102,
    fill: "#c1dad3",
    role: () =>
      t(
        "Channels hit nnU-Net's 320-channel cap to keep 3D VRAM bounded. Every cell summarizes a huge chunk of the liver lobe.",
        "通道数触及 nnU-Net 的 320 上限（刻意封顶以锁死三维显存）。此时每个格子都在概括一大片肝叶的全局上下文。",
      ),
  },
  {
    id: "E5",
    side: "bot",
    level: 5,
    slice: "6 × 6",
    ch: 320,
    rf: 100,
    skip: null,
    x: 274,
    y: 266,
    w: 132,
    fill: "#f5dfd5",
    role: () =>
      t(
        "The bottleneck (6×6 in plane, 320 channels). Look at the right-hand feature map: almost all exact pixel positions are gone, replaced by whole-patch global context ('where am I in the liver?').",
        "整个 U 形网络的最深瓶底（平面仅剩 6×6，320 通道）。看右侧特征图：精确像素位置几乎全部抹平，换来的是整个输入块的全局语境（‘我正处在肝脏的哪一侧’）。",
      ),
  },
  {
    id: "D4",
    side: "dec",
    level: 4,
    slice: "12 × 12",
    ch: 320,
    rf: 86,
    skip: 4,
    x: 418,
    y: 218,
    w: 102,
    fill: "#f8e9e1",
    role: () =>
      t(
        "First upsampling step out of the bottleneck. It concatenates the E4 skip features and receives its own deep-supervision loss signal during training.",
        "走出瓶底的第一步上采样：把全局语义放大回 12×12，同时拼入来自 E4 的跳跃连接特征，并在训练时接入深监督损失。",
      ),
  },
  {
    id: "D3",
    side: "dec",
    level: 3,
    slice: "24 × 24",
    ch: 256,
    rf: 68,
    skip: 3,
    x: 458,
    y: 170,
    w: 96,
    fill: "#f8e4d9",
    role: () =>
      t(
        "Merges coarse organ-level decisions from D4 with E3's mid-level anatomy. Major hepatic territories and big lesion silhouettes lock into place.",
        "把 D4 的全局判断与 E3 的中尺度解剖特征融在一起，大片肝叶分区与较大病灶的大致轮廓开始锁定。",
      ),
  },
  {
    id: "D2",
    side: "dec",
    level: 2,
    slice: "48 × 48",
    ch: 128,
    rf: 48,
    skip: 2,
    x: 496,
    y: 122,
    w: 88,
    fill: "#f7ded1",
    role: () =>
      t(
        "Skips from E2 inject back the branching layout of medium vessels. Watch the right-hand feature map suddenly sharpen around the vascular tree.",
        "E2 的跳跃连接把中等血管的分叉排布重新送回解码器。留意右侧特征图——血管树的走向在这里突然清晰起来。",
      ),
  },
  {
    id: "D1",
    side: "dec",
    level: 1,
    slice: "96 × 96",
    ch: 64,
    rf: 30,
    skip: 1,
    x: 530,
    y: 74,
    w: 82,
    fill: "#f6d8c9",
    role: () =>
      t(
        "96×96 refinement. Global context ('this is a vein, not a rib') meets E1's crisp local borders to trace fine branches without spilling into adjacent tissue.",
        "96×96 精细雕刻阶段。高层语义（‘这是肝内静脉，不是肋骨’）与 E1 的锐利边缘汇合，沿着细小分支勾勒边界。",
      ),
  },
  {
    id: "D0",
    side: "dec",
    level: 0,
    slice: "192 × 192",
    ch: 32,
    rf: 18,
    skip: 0,
    x: 562,
    y: 26,
    w: 76,
    fill: "#f5d1bf",
    role: () =>
      t(
        "Back to full 192×192 resolution via the E0 skip connection. Compare E0 vs D0 on the right: E0 lights up every bright edge everywhere; D0 lights up ONLY the target anatomy.",
        "借助 E0 跳跃连接回到完整 192×192 分辨率。试着在右侧来回对比 E0 和 D0：E0 把全图所有亮边缘都点亮了，而 D0 只在真正的目标解剖结构上高亮。",
      ),
  },
  {
    id: "output",
    side: "out",
    level: 0,
    slice: "192 × 192",
    ch: 3,
    rf: 100,
    skip: null,
    x: 646,
    y: 26,
    w: 58,
    fill: "#25241f",
    role: () =>
      t(
        "Final 1×1×1 convolution turns the 32 channels at each voxel into class probabilities (e.g., background / vessel / lesion for 008, or S1–S8 for 570), producing the single-patch mask.",
        "最后一层 1×1×1 卷积把每个体素的 32 维特征压成类别概率（008 输出背景/血管/病灶，570 输出 S1–S8），得到这一块的最终预测掩膜。",
      ),
  },
];

export function unetArchLab() {
  const skipLines = [0, 1, 2, 3, 4]
    .map((lvl) => {
      const enc = UNET_STAGES.find((s) => s.side === "enc" && s.level === lvl);
      const dec = UNET_STAGES.find((s) => s.side === "dec" && s.level === lvl);
      const y = enc.y + 17;
      return `<line class="unet-skip" data-skip="${lvl}" x1="${enc.x + enc.w}" y1="${y}" x2="${dec.x}" y2="${y}" />`;
    })
    .join("");

  const nodes = UNET_STAGES.map((s) => {
    const isOut = s.id === "output";
    const textFill = isOut ? "#faf9f5" : "#25241f";
    const subFill = isOut ? "#d8d4c8" : "#5a574f";
    const label = isOut ? t("Out", "输出") : s.id;
    const sub = isOut ? "192²" : `${s.slice.split(" ")[0]}² · ${s.ch}c`;
    return `<g class="unet-node" role="button" tabindex="0" data-stage="${s.id}" aria-pressed="${s.id === "E0"}">
      <rect x="${s.x}" y="${s.y}" width="${s.w}" height="36" rx="7" fill="${s.fill}" stroke="${isOut ? "#25241f" : "#b8b1a2"}" stroke-width="1.3" />
      <text x="${s.x + s.w / 2}" y="${s.y + 15.5}" text-anchor="middle" fill="${textFill}" font-family="'IBM Plex Mono', monospace" font-size="12.5" font-weight="650">${label}</text>
      <text x="${s.x + s.w / 2}" y="${s.y + 29.5}" text-anchor="middle" fill="${subFill}" font-family="'IBM Plex Mono', monospace" font-size="10">${sub}</text>
    </g>`;
  }).join("");

  return `<section class="microviz" id="unet-lab" aria-label="${t("Interactive 3D PlainConvUNet architecture", "交互式 3D PlainConvUNet 架构图")}">
    <div class="microviz-head">
      <h4>${t("Interactive 3D U-Net Map (Click Any Stage)", "交互式 3D U-Net 拆解图（点击任意层联动右侧特征图）")}</h4>
      <span class="microviz-tag">64 × 192 × 192 → 6 × 6</span>
    </div>
    <p class="microviz-lead">${t(
      "Click down the left Encoder (E0 → E5) and up the right Decoder (D4 → D0 → Out). Watch the spatial grid shrink, channels widen, skip connections fire, and the real Case 01 feature map on the right update in lockstep.",
      "沿着左侧编码器（E0 → E5）一路点到瓶底，再沿右侧解码器（D4 → D0 → 输出）爬回来。观察分辨率收缩、通道翻倍、虚线跳跃连接点亮，右侧病例 01 的真实特征图会同步切换。",
    )}</p>
    <div class="unet-svg-wrap">
      <svg class="unet-svg" viewBox="0 0 716 316" xmlns="http://www.w3.org/2000/svg">
        <text x="42" y="16" fill="#1f675d" font-family="'IBM Plex Mono', 'Microsoft YaHei', monospace" font-size="12" font-weight="600">${t("ENCODER · WHAT?", "编码器 · 压缩看全局")}</text>
        <text x="698" y="16" text-anchor="end" fill="#8f361b" font-family="'IBM Plex Mono', 'Microsoft YaHei', monospace" font-size="12" font-weight="600">${t("DECODER · WHERE?", "解码器 · 还原精边界")}</text>
        <text x="348" y="16" text-anchor="middle" fill="#777268" font-family="'IBM Plex Mono', 'Microsoft YaHei', monospace" font-size="11">${t("← skip connections →", "← 跳跃连接传递细节 →")}</text>
        ${skipLines}
        <path d="M 80 62 L 106 74 M 109 110 L 138 122 M 140 158 L 172 170 M 174 206 L 208 218 M 212 254 L 274 280" stroke="#6f8d87" stroke-width="1.6" fill="none" />
        <path d="M 406 280 L 462 254 M 472 218 L 504 206 M 508 170 L 538 158 M 542 122 L 568 110 M 574 74 L 598 62 M 638 44 L 646 44" stroke="#b97862" stroke-width="1.6" fill="none" />
        ${nodes}
      </svg>
    </div>
    <div class="unet-inspector" id="unet-inspector" aria-live="polite">
      <div class="unet-inspector-top">
        <span class="unet-stage-pill" id="unet-pill">E0</span>
        <span class="unet-tensor-shape" id="unet-shape"></span>
      </div>
      <p id="unet-desc"></p>
      <div class="unet-rf-bar">
        <span>${t("Local detail", "局部边缘")}</span>
        <span class="unet-rf-track"><i id="unet-rf-fill" style="width:8%"></i></span>
        <span>${t("Global context", "全局语义")}</span>
      </div>
    </div>
  </section>`;
}

export function mountUnetArchLab(host, signal) {
  const root = host.querySelector("#unet-lab");
  if (!root) return;
  const nodes = [...root.querySelectorAll(".unet-node")];
  const skips = [...root.querySelectorAll(".unet-skip")];
  const pill = root.querySelector("#unet-pill");
  const shape = root.querySelector("#unet-shape");
  const desc = root.querySelector("#unet-desc");
  const rfFill = root.querySelector("#unet-rf-fill");

  function setStage(stageId, notifyLab = true) {
    const info = UNET_STAGES.find((s) => s.id === stageId) || UNET_STAGES[0];
    nodes.forEach((n) =>
      n.setAttribute("aria-pressed", String(n.dataset.stage === info.id)),
    );
    skips.forEach((line) =>
      line.classList.toggle(
        "active",
        info.skip !== null && +line.dataset.skip === info.skip,
      ),
    );
    pill.textContent = info.id === "output" ? t("Output", "输出层") : info.id;
    shape.textContent =
      info.id === "output"
        ? t(
            "Slice 192 × 192 · per-voxel class logits",
            "中心切片 192 × 192 · 逐体素类别概率",
          )
        : t(
            `Slice ${info.slice} · ${info.ch} feature channels`,
            `中心切片 ${info.slice} · ${info.ch} 个特征通道`,
          );
    desc.textContent = info.role();
    rfFill.style.width = info.rf + "%";
    if (notifyLab) {
      window.dispatchEvent(
        new CustomEvent("liver:sync", { detail: { stage: info.id } }),
      );
    }
  }

  nodes.forEach((node) => {
    const pick = () => setStage(node.dataset.stage, true);
    node.addEventListener("click", pick, { signal });
    node.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          pick();
        }
      },
      { signal },
    );
  });

  // Listen when the user clicks stage buttons on the right-hand lab directly
  window.addEventListener(
    "liver:stage-changed",
    (e) => {
      if (e.detail?.stage) setStage(e.detail.stage, false);
    },
    { signal },
  );

  setStage("E0", false);
}

/* ============================================================================
 * Micro-Viz 3 (Lessons 02, 15, 16, 18) — Interactive 8x8 Pixel Metric Sandbox
 * Paint/erase prediction pixels to see Dice, IoU, HD95 & topology react live.
 * ========================================================================== */

const SANDBOX_PRESETS = {
  hidden: {
    label: () => t("Big lesion hides missed small one", "大灶掩盖漏检小灶"),
    ref: [
      [1, 1],
      [1, 2],
      [1, 3],
      [1, 4],
      [2, 1],
      [2, 2],
      [2, 3],
      [2, 4],
      [3, 1],
      [3, 2],
      [3, 3],
      [3, 4],
      [4, 1],
      [4, 2],
      [4, 3],
      [4, 4],
      [6, 6],
      [6, 7],
    ],
    pred: [
      [1, 1],
      [1, 2],
      [1, 3],
      [1, 4],
      [2, 1],
      [2, 2],
      [2, 3],
      [2, 4],
      [3, 1],
      [3, 2],
      [3, 3],
      [3, 4],
      [4, 1],
      [4, 2],
      [4, 3],
      [4, 4],
    ],
    note: () =>
      t(
        "Notice: aggregate Dice is a glowing 0.941—yet the small lesion in the bottom-right corner has 0% coverage! Click the two orange cells at bottom-right to rescue it.",
        "看数字：总体 Dice 高达 0.941——但右下角那颗独立小病灶覆盖率是 0%（彻底漏检）！点一下右下角那两格橙色就能把它救回来。",
      ),
  },
  outlier: {
    label: () =>
      t("1 distant false pixel explodes HD95", "1 格远处噪点引爆 HD95"),
    ref: [
      [1, 1],
      [1, 2],
      [1, 3],
      [2, 1],
      [2, 2],
      [2, 3],
      [3, 1],
      [3, 2],
      [3, 3],
    ],
    pred: [
      [1, 1],
      [1, 2],
      [1, 3],
      [2, 1],
      [2, 2],
      [2, 3],
      [3, 1],
      [3, 2],
      [3, 3],
      [7, 7],
    ],
    note: () =>
      t(
        "Only ONE stray blue pixel sits in the far corner. Dice stays at 0.947 (barely flinches!), while HD95 jumps from 0 mm to over 11 mm. Click the blue pixel at bottom-right to erase it.",
        "右下角只多了一格孤立蓝点：Dice 稳在 0.947 几乎纹丝不动，HD95 却从 0 mm 瞬间炸到 11+ mm！点一下右下角蓝格把它擦掉试试。",
      ),
  },
  vessel: {
    label: () =>
      t(
        "1-pixel vessel break (high Dice, snapped branch)",
        "细血管断 1 格：高 Dice 却断枝",
      ),
    ref: [
      [1, 1],
      [1, 2],
      [2, 1],
      [2, 2],
      [3, 1],
      [3, 2],
      [4, 1],
      [4, 2],
      [5, 1],
      [5, 2],
      [3, 3],
      [3, 4],
      [3, 5],
      [3, 6],
      [3, 7],
    ],
    pred: [
      [1, 1],
      [1, 2],
      [2, 1],
      [2, 2],
      [3, 1],
      [3, 2],
      [4, 1],
      [4, 2],
      [5, 1],
      [5, 2],
      [3, 3],
      [3, 5],
      [3, 6],
      [3, 7],
    ],
    note: () =>
      t(
        "The thick vertical trunk dominates volume, so snapping ONE pixel on the thin right branch leaves Dice at 0.966—yet the predicted tree splits into 2 disconnected pieces! Click that single orange gap to reconnect it.",
        "左侧粗主干占了绝大部分体积，右侧细支哪怕断掉关键 1 格，体积 Dice 依然高达 0.966——但连通树已经断成 2 截！点一下中间那个橙格即可重新接通。",
      ),
  },
  iou: {
    label: () =>
      t(
        "IoU 0.40 threshold flip (Dice stays fixed)",
        "IoU 0.40 临界翻转（Dice 不动）",
      ),
    ref: [
      [2, 2],
      [2, 3],
      [2, 4],
      [2, 5],
      [3, 2],
      [3, 3],
      [3, 4],
      [3, 5],
    ],
    pred: [
      [2, 4],
      [2, 5],
      [2, 6],
      [3, 4],
      [3, 5],
      [3, 6],
    ],
    note: () =>
      t(
        "8 reference cells, 6 predicted, 4 shared → IoU = 4/10 = 0.400, Dice = 0.571. It counts as a HIT at IoU ≥ 0.25, and flips to 1 Miss + 1 Extra at IoU ≥ 0.50 without moving a single pixel!",
        "参考 8 格、预测 6 格、重合 4 格 → IoU = 4/10 = 0.400，Dice = 0.571。门槛 0.25 时算命中；升到 0.50，一个像素都没改却瞬间变成 1 漏检 + 1 多报！",
      ),
  },
};

function countComponents8(grid) {
  const seen = new Uint8Array(64);
  let count = 0;
  for (let i = 0; i < 64; i++) {
    if (!grid[i] || seen[i]) continue;
    count++;
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const cur = stack.pop();
      const r = cur >> 3;
      const c = cur & 7;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
          const ni = (nr << 3) | nc;
          if (grid[ni] && !seen[ni]) {
            seen[ni] = 1;
            stack.push(ni);
          }
        }
      }
    }
  }
  return count;
}

function boundaryPoints(grid) {
  const pts = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (!grid[(r << 3) | c]) continue;
      const edge =
        r === 0 ||
        r === 7 ||
        c === 0 ||
        c === 7 ||
        !grid[((r - 1) << 3) | c] ||
        !grid[((r + 1) << 3) | c] ||
        !grid[(r << 3) | (c - 1)] ||
        !grid[(r << 3) | (c + 1)];
      if (edge) pts.push([r, c]);
    }
  }
  return pts;
}

function computeHd95(ref, pred, cellMm = 2) {
  const a = boundaryPoints(ref);
  const b = boundaryPoints(pred);
  if (!a.length || !b.length) return null;
  const dir = (src, dst) => {
    const dists = src.map(([r1, c1]) => {
      let best = Infinity;
      for (const [r2, c2] of dst) {
        const d = Math.hypot(r1 - r2, c1 - c2) * cellMm;
        if (d < best) best = d;
      }
      return best;
    });
    dists.sort((x, y) => x - y);
    const idx = Math.min(
      dists.length - 1,
      Math.floor(0.95 * (dists.length - 1)),
    );
    return dists[idx];
  };
  return Math.max(dir(a, b), dir(b, a));
}

export function metricSandboxLab(defaultPreset = "outlier") {
  const keys = Object.keys(SANDBOX_PRESETS);
  return `<section class="microviz" id="metric-sandbox" data-default="${defaultPreset}" aria-label="${t("Interactive segmentation metrics sandbox", "交互式分割指标像素沙盒")}">
    <div class="microviz-head">
      <h4>${t("8×8 Pixel Metric Sandbox (Click Cells to Edit Prediction)", "8×8 像素指标沙盒（点击格子增删预测，实时看四个指标怎么变）")}</h4>
      <span class="microviz-tag">1 cell = 2 mm</span>
    </div>
    <p class="microviz-lead">${t(
      "Orange = missed reference, Blue = extra prediction, Green = overlap. Pick a trap preset below, then click any cell to flip the AI prediction on or off.",
      "橙色 = 漏掉的参考，蓝色 = 多出的预测，绿色 = 重合。先点下方经典反例预设，再亲手点击任意方格增删预测，观察各指标为何会「撒谎」或「报警」。",
    )}</p>
    <div class="hu-presets">${keys
      .map(
        (k) =>
          `<button type="button" data-preset="${k}" aria-pressed="${k === defaultPreset}">${SANDBOX_PRESETS[k].label()}</button>`,
      )
      .join("")}</div>
    <div class="ms-grid-wrap">
      <div>
        <div class="ms-board" id="ms-board"></div>
        <div class="keys flex" style="margin-top:8px">${dot("#329680", t("Hit", "重合"))}${dot("#ed8549", t("Missed", "漏掉"))}${dot("#4e9cde", t("Extra", "多出"))}</div>
      </div>
      <div>
        <div class="ms-stats" id="ms-stats" aria-live="polite"></div>
        <div class="ms-verdict" id="ms-verdict"></div>
      </div>
    </div>
  </section>`;
}

export function mountMetricSandboxLab(host, signal) {
  const root = host.querySelector("#metric-sandbox");
  if (!root) return;
  const board = root.querySelector("#ms-board");
  const statsBox = root.querySelector("#ms-stats");
  const verdictBox = root.querySelector("#ms-verdict");
  const presetBtns = [...root.querySelectorAll("[data-preset]")];
  let ref = new Uint8Array(64);
  let pred = new Uint8Array(64);
  let activeKey = root.dataset.default || "outlier";

  board.innerHTML = Array.from(
    { length: 64 },
    (_, i) =>
      `<button type="button" class="ms-cell" data-i="${i}" aria-label="cell ${i}"></button>`,
  ).join("");
  const cells = [...board.querySelectorAll(".ms-cell")];

  function loadPreset(key) {
    activeKey = key;
    const p = SANDBOX_PRESETS[key] || SANDBOX_PRESETS.outlier;
    ref = new Uint8Array(64);
    pred = new Uint8Array(64);
    for (const [r, c] of p.ref) ref[(r << 3) | c] = 1;
    for (const [r, c] of p.pred) pred[(r << 3) | c] = 1;
    presetBtns.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.preset === key)),
    );
    verdictBox.textContent = p.note();
    render();
  }

  function render() {
    let tp = 0,
      rCount = 0,
      pCount = 0;
    for (let i = 0; i < 64; i++) {
      const r = ref[i];
      const p = pred[i];
      if (r) rCount++;
      if (p) pCount++;
      if (r && p) tp++;
      cells[i].dataset.v = r && p ? "hit" : r ? "miss" : p ? "extra" : "bg";
    }
    const dice = rCount + pCount ? (2 * tp) / (rCount + pCount) : 0;
    const union = rCount + pCount - tp;
    const iou = union ? tp / union : 0;
    const hd95 = computeHd95(ref, pred, 2);
    const refComp = countComponents8(ref);
    const predComp = countComponents8(pred);

    statsBox.innerHTML = `
      <div class="ms-stat"><b>${dice.toFixed(3)}</b><span>Dice = 2·${tp} / (${rCount}+${pCount})</span></div>
      <div class="ms-stat"><b>${iou.toFixed(3)}</b><span>IoU = ${tp} / ${union}</span></div>
      <div class="ms-stat"><b>${hd95 === null ? "—" : hd95.toFixed(1) + " mm"}</b><span>${t("Symmetric HD95", "双向 HD95")}</span></div>
      <div class="ms-stat"><b>${predComp} / ${refComp}</b><span>${t("Pred / Ref pieces", "预测 / 参考连通块")}</span></div>
    `;
  }

  board.addEventListener(
    "click",
    (e) => {
      const btn = e.target.closest(".ms-cell");
      if (!btn) return;
      const i = +btn.dataset.i;
      pred[i] = pred[i] ? 0 : 1;
      render();
    },
    { signal },
  );
  presetBtns.forEach((b) =>
    b.addEventListener("click", () => loadPreset(b.dataset.preset), { signal }),
  );
  loadPreset(activeKey);
}

/* ============================================================================
 * Micro-Viz 4 (Lesson 06: e00/opacity) — Continuous Transfer Function Dual Curve
 * ========================================================================== */

export function opacityCurveLab() {
  return `<section class="microviz" id="opacity-curve-lab" aria-label="${t("Continuous scalar opacity transfer curves", "连续标量不透明度传递函数曲线")}">
    <div class="microviz-head">
      <h4>${t("Continuous Transfer Functions: Spot the ~135 HU Crossover", "连续传递函数双曲线：一眼看清 ~135 HU 的强弱反转点")}</h4>
      <span class="microviz-tag">Slicer 5.12.4</span>
    </div>
    <p class="microviz-lead">${t(
      "Drag the HU probe across the entire 0–800 HU range. Below ~135 HU, CT-Bone blocks more light; above ~135 HU, CT-Chest-Contrast-Enhanced overtakes it—selective filtering no global slider can imitate.",
      "拖动下方 HU 滑块连续扫描 0–800 HU。在 ~135 HU 左侧，CT-Bone 遮挡更强；越过交叉点后，胸部增强预设反超——这种选择性压低软组织、拔高血管/骨骼的反转，是统一调透明度做不到的。",
    )}</p>
    <canvas id="tf-canvas" class="mv-canvas" width="560" height="230"></canvas>
    <label class="hu-slider-row" style="margin-top:10px">
      <span>${t("Probe HU", "探测 CT 值")}</span>
      <input id="tf-hu" type="range" min="0" max="800" step="5" value="135" />
      <output id="tf-hu-out">135 HU</output>
    </label>
    <div class="mv-readout" id="tf-readout" aria-live="polite"></div>
  </section>`;
}

export function mountOpacityCurveLab(host, signal) {
  const root = host.querySelector("#opacity-curve-lab");
  if (!root) return;
  const canvas = root.querySelector("#tf-canvas");
  const ctx = canvas.getContext("2d");
  const slider = root.querySelector("#tf-hu");
  const out = root.querySelector("#tf-hu-out");
  const readout = root.querySelector("#tf-readout");

  function interp(hu, col) {
    if (hu <= opacitySamples[0][0]) return opacitySamples[0][col];
    for (let i = 1; i < opacitySamples.length; i++) {
      const a = opacitySamples[i - 1];
      const b = opacitySamples[i];
      if (hu <= b[0]) {
        return a[col] + ((hu - a[0]) / (b[0] - a[0])) * (b[col] - a[col]);
      }
    }
    return opacitySamples.at(-1)[col];
  }

  function draw() {
    const hu = slider.valueAsNumber;
    out.textContent = `${hu} HU`;
    const w = canvas.width;
    const h = canvas.height;
    const padL = 44,
      padR = 20,
      padT = 22,
      padB = 34;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const xOf = (v) => padL + (v / 800) * pw;
    const yOf = (pctVal) => padT + (1 - pctVal / 80) * ph;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#191a17";
    ctx.fillRect(0, 0, w, h);

    // Grid
    ctx.font = "11px 'IBM Plex Mono', monospace";
    for (const p of [0, 20, 40, 60, 80]) {
      const y = yOf(p);
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillStyle = "#959086";
      ctx.textAlign = "right";
      ctx.fillText(p + "%", padL - 6, y + 4);
    }
    ctx.textAlign = "center";
    for (const tick of [0, 100, 200, 400, 600, 800]) {
      const x = xOf(tick);
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + ph);
      ctx.stroke();
      ctx.fillStyle = "#959086";
      ctx.fillText(String(tick), x, h - 12);
    }

    // Crossover annotation (~135 HU, 16.5%)
    const cx = xOf(134.9);
    const cy = yOf(16.47);
    ctx.strokeStyle = "rgba(255, 207, 74, 0.45)";
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(cx, padT);
    ctx.lineTo(cx, padT + ph);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#ffcf4a";
    ctx.textAlign = "left";
    ctx.fillText(t("Crossover ~135 HU", "反转点 ~135 HU"), cx + 6, padT + 14);

    // Draw both piecewise curves + sample dots
    const series = [
      [1, "#e87a53", "CT-Bone"],
      [2, "#59c3b3", "CT-Chest-Contrast-Enhanced"],
    ];
    for (const [col, color] of series) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      opacitySamples.forEach((pt, idx) => {
        const x = xOf(pt[0]);
        const y = yOf(pt[col]);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.fillStyle = color;
      for (const pt of opacitySamples) {
        ctx.beginPath();
        ctx.arc(xOf(pt[0]), yOf(pt[col]), 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Active HU vertical cursor & dots
    const bx = xOf(hu);
    const vBone = interp(hu, 1);
    const vChest = interp(hu, 2);
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(bx, padT);
    ctx.lineTo(bx, padT + ph);
    ctx.stroke();

    for (const [val, color] of [
      [vBone, "#e87a53"],
      [vChest, "#59c3b3"],
    ]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(bx, yOf(val), 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#191a17";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Legend top-right
    ctx.textAlign = "right";
    ctx.fillStyle = "#e87a53";
    ctx.fillText("● CT-Bone", w - padR, padT + 14);
    ctx.fillStyle = "#59c3b3";
    ctx.fillText("● CT-Chest", w - padR, padT + 30);

    const t20Bone = (Math.pow(1 - vBone / 100, 20) * 100).toFixed(1);
    const t20Chest = (Math.pow(1 - vChest / 100, 20) * 100).toFixed(1);
    readout.innerHTML = `
      <b>${hu} HU</b> ·
      <span style="color:#ae492c">CT-Bone <b>${vBone.toFixed(2)}%</b></span>
      (${t("20-step light left", "穿 20 点剩光")} ${t20Bone}%) ·
      <span style="color:#1f6e63">CT-Chest <b>${vChest.toFixed(2)}%</b></span>
      (${t("20-step light left", "穿 20 点剩光")} ${t20Chest}%)
    `;
  }

  slider.addEventListener("input", draw, { signal });
  window.addEventListener(
    "liver:sync",
    (e) => {
      if (typeof e.detail?.hu === "number") {
        slider.value = e.detail.hu;
        draw();
      }
    },
    { signal },
  );
  draw();
}

/* ============================================================================
 * Micro-Viz 5 (Lessons 13 & 22) — Cubic Bézier Control-Point & Bernstein Toy
 * ========================================================================== */

export function bezierToyLab(defaultMm = 22.5) {
  return `<section class="microviz" id="bezier-toy" data-mm="${defaultMm}" aria-label="${t("Interactive cubic Bezier bend simulator", "交互式三次贝塞尔曲面弯折演示")}">
    <div class="microviz-head">
      <h4>${t("Why Moving Control Points by Δ Only Bends the Center by 9/16 · Δ", "动手拉控制点：为什么拖 Δ 毫米，曲面中心只鼓起 9/16 · Δ？")}</h4>
      <span class="microviz-tag">Cubic Bézier · 4×4</span>
    </div>
    <p class="microviz-lead">${t(
      "Keep the outer rim points P0 & P3 pinned, and drag the inner control pair (P1, P2). Watch the curve stay strictly inside its control polygon—at the midpoint, Bernstein weights are 1/8, 3/8, 3/8, 1/8.",
      "外圈边界 P0、P3 钉死不动，拖动中间控制点 P1、P2。注意曲线永远被「拉紧」在控制多边形里面——中点处的三次 Bernstein 权重正好是 1/8、3/8、3/8、1/8。",
    )}</p>
    <canvas id="bz-canvas" class="mv-canvas-light" width="560" height="190"></canvas>
    <label class="hu-slider-row" style="margin-top:10px">
      <span>${t("Inner shift Δ", "中间控制点平移 Δ")}</span>
      <input id="bz-shift" type="range" min="-40" max="40" step="0.5" value="${defaultMm}" />
      <output id="bz-out">${defaultMm} mm</output>
    </label>
    <div class="mv-bar-row">
      <div class="mv-weight-pill">P0 (${t("pinned", "固定")})<strong>1/8</strong></div>
      <div class="mv-weight-pill active">P1 (${t("moved", "平移")})<strong>3/8</strong></div>
      <div class="mv-weight-pill active">P2 (${t("moved", "平移")})<strong>3/8</strong></div>
      <div class="mv-weight-pill">P3 (${t("pinned", "固定")})<strong>1/8</strong></div>
    </div>
    <div class="mv-readout" id="bz-readout" aria-live="polite"></div>
  </section>`;
}

export function mountBezierToyLab(host, signal) {
  const root = host.querySelector("#bezier-toy");
  if (!root) return;
  const canvas = root.querySelector("#bz-canvas");
  const ctx = canvas.getContext("2d");
  const slider = root.querySelector("#bz-shift");
  const out = root.querySelector("#bz-out");
  const readout = root.querySelector("#bz-readout");

  function draw() {
    const delta = slider.valueAsNumber;
    out.textContent = `${delta.toFixed(1)} mm`;
    const w = canvas.width;
    const h = canvas.height;
    const baseY = h * 0.54;
    const scaleY = 1.65; // px per mm
    const xs = [64, 210, 350, 496];
    const ys = [baseY, baseY - delta * scaleY, baseY - delta * scaleY, baseY];

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#f7f4ec";
    ctx.fillRect(0, 0, w, h);

    // Baseline (flat plane)
    ctx.strokeStyle = "#cbc5b8";
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(xs[0], baseY);
    ctx.lineTo(xs[3], baseY);
    ctx.stroke();

    // Control polygon
    ctx.strokeStyle = "#d9927b";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(xs[0], ys[0]);
    for (let i = 1; i < 4; i++) ctx.lineTo(xs[i], ys[i]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 1D Cubic Bezier curve (center = 3/4 * delta)
    ctx.strokeStyle = "#2a7c70";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(xs[0], ys[0]);
    ctx.bezierCurveTo(xs[1], ys[1], xs[2], ys[2], xs[3], ys[3]);
    ctx.stroke();

    // 2D Bicubic patch center slice curve (center = 9/16 * delta)
    const mid2dY = baseY - delta * 0.5625 * scaleY;
    ctx.strokeStyle = "#ae492c";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(xs[0], baseY);
    ctx.bezierCurveTo(
      xs[1],
      baseY - delta * 0.75 * scaleY,
      xs[2],
      baseY - delta * 0.75 * scaleY,
      xs[3],
      baseY,
    );
    ctx.stroke();

    // Control dots
    ctx.font = "11.5px 'IBM Plex Mono', monospace";
    ctx.textAlign = "center";
    xs.forEach((x, i) => {
      const active = i === 1 || i === 2;
      ctx.fillStyle = active ? "#d9648a" : "#68665e";
      ctx.beginPath();
      ctx.arc(x, ys[i], active ? 6.5 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#47443d";
      ctx.fillText(`P${i}`, x, ys[i] + (delta >= 0 ? -11 : 17));
    });

    // Midpoint marker on 2D surface
    const midX = (xs[0] + xs[3]) / 2;
    ctx.fillStyle = "#ae492c";
    ctx.beginPath();
    ctx.arc(midX, mid2dY, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Legend
    ctx.textAlign = "left";
    ctx.fillStyle = "#2a7c70";
    ctx.fillText(t("— 1D curve (3/4 · Δ)", "— 一维曲线 (3/4 · Δ)"), 14, 20);
    ctx.fillStyle = "#ae492c";
    ctx.fillText(
      t("— 2D patch center (9/16 · Δ)", "— 二维曲面中心 (9/16 · Δ)"),
      195,
      20,
    );

    const bend1d = delta * 0.75;
    const bend2d = delta * 0.5625;
    readout.innerHTML = `${t("1D curve center", "一维中点偏移")}: ${delta.toFixed(1)} × 6/8 = <b>${bend1d.toFixed(2)} mm</b> &nbsp;·&nbsp; ${t("2D 4×4 patch center", "二维 4×4 曲面正中偏移")}: ${delta.toFixed(1)} × (6/8)² = <b>${bend2d.toFixed(2)} mm</b>`;
  }

  slider.addEventListener("input", draw, { signal });
  draw();
}

/* ============================================================================
 * Micro-Viz 6 (Lesson 19: graph) — Lee 3D/2D Skeleton "Onion-Peel" Animator
 * ========================================================================== */

const PEEL_GRID = [
  "001110000011100",
  "001210000012100",
  "000121000121000",
  "000012101210000",
  "000001232100000",
  "000001232100000",
  "000000121000000",
  "000000121000000",
  "000000121000000",
  "000000111000000",
];
// Exact 1-px skeleton coordinates [row, col, role: 'end' | 'mid' | 'junc']
const PEEL_SKEL = [
  [0, 3, "end"],
  [1, 3, "mid"],
  [2, 4, "mid"],
  [3, 5, "mid"],
  [0, 11, "end"],
  [1, 11, "mid"],
  [2, 10, "mid"],
  [3, 9, "mid"],
  [4, 7, "junc"],
  [4, 6, "mid"],
  [4, 8, "mid"],
  [5, 7, "mid"],
  [6, 7, "mid"],
  [7, 7, "mid"],
  [8, 7, "mid"],
  [9, 7, "end"],
];

export function leePeelLab() {
  const steps = [
    t("0 · Raw vessel mask", "0 · 原始血管掩膜"),
    t("1 · Peel outer shell", "1 · 剥掉最外一圈"),
    t("2 · Final Lee skeleton", "2 · 剩 1 格连通骨架"),
    t("3 · Classify degrees → 3 edges", "3 · 按邻居数压缩成 3 条边"),
  ];
  return `<section class="microviz" id="lee-peel-lab" aria-label="${t("Step-by-step Lee skeleton thinning", "Lee 细化剥洋葱分步演示")}">
    <div class="microviz-head">
      <h4>${t("Watch Lee Thinning Peel a Y-Vessel into 3 Graph Edges", "分步剥洋葱：把一根 Y 形血管压成 4 个节点、3 条边")}</h4>
      <span class="microviz-tag">Lee Thinning → Graph</span>
    </div>
    <p class="microviz-lead">${t(
      "Step through the four stages. Notice how thinning deletes outer voxels ONLY when removing them will not break connectivity—and how 16 skeleton voxels compress into just 3 edges.",
      "依次点击四个阶段。注意 Lee 算法每剥一圈都会检查「删掉这一格会不会把管子弄断」；最后 16 个骨架点被干净地压缩成 3 条边、4 个节点。",
    )}</p>
    <div class="hu-presets">${steps
      .map(
        (s, i) =>
          `<button type="button" data-peel="${i}" aria-pressed="${i === 0}">${s}</button>`,
      )
      .join("")}</div>
    <canvas id="peel-canvas" class="mv-canvas-light" width="540" height="270"></canvas>
    <div class="mv-readout" id="peel-readout" aria-live="polite"></div>
  </section>`;
}

export function mountLeePeelLab(host, signal) {
  const root = host.querySelector("#lee-peel-lab");
  if (!root) return;
  const canvas = root.querySelector("#peel-canvas");
  const ctx = canvas.getContext("2d");
  const readout = root.querySelector("#peel-readout");
  const btns = [...root.querySelectorAll("[data-peel]")];
  const skelMap = new Map(PEEL_SKEL.map(([r, c, role]) => [`${r},${c}`, role]));

  const descriptions = [
    () =>
      t(
        "<b>Stage 0 (Raw mask):</b> Every blue cell is inside the vessel. It has thickness, not a graph—we cannot yet count branches or measure centerline length.",
        "<b>阶段 0（原始掩膜）：</b>所有蓝色格子都是血管掩膜。此时它只是一团有粗细的体素，还没法数出有几条分支。",
      ),
    () =>
      t(
        "<b>Stage 1 (Peel layer 1):</b> Outer boundary cells (faded gray) are safely peeled away while keeping the Y-junction completely connected.",
        "<b>阶段 1（剥去外圈）：</b>最外层（浅灰）被安全削掉，同时算法保证中间的分叉口不被削断。",
      ),
    () =>
      t(
        "<b>Stage 2 (1-voxel Lee skeleton):</b> Only a 1-cell-wide centerline survives (16 voxels). Every branch's topology is preserved.",
        "<b>阶段 2（1 格宽 Lee 骨架）：</b>只剩 1 格宽的中心线（共 16 格），完整保留了整棵血管树的拓扑分叉。",
      ),
    () =>
      t(
        "<b>Stage 3 (Graph compression):</b> Count neighbors: <b>3 teal endpoints (deg 1)</b>, <b>1 terracotta junction (deg 3)</b>, and 12 gray pass-through points (deg 2) compressed into exactly <b>3 graph edges</b>!",
        "<b>阶段 3（按邻居数建图）：</b>数每个点的邻居：<b>3 个青色端点（度=1）</b>、<b>1 个砖红分叉点（度=3）</b>，中途 12 个「度=2」的通路点全部合并——最终压缩成整整 <b>3 条图边</b>！",
      ),
  ];

  function draw(step) {
    btns.forEach((b, i) => b.setAttribute("aria-pressed", String(i === step)));
    const rows = PEEL_GRID.length;
    const cols = PEEL_GRID[0].length;
    const cell = 24;
    const ox = (canvas.width - cols * cell) / 2;
    const oy = (canvas.height - rows * cell) / 2;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#f7f4ec";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const val = +PEEL_GRID[r][c];
        const key = `${r},${c}`;
        const role = skelMap.get(key);
        const x = ox + c * cell;
        const y = oy + r * cell;

        let fill = "#ede9df";
        if (val > 0) {
          if (step === 0) fill = "#4e9cde";
          else if (step === 1)
            fill = val === 1 && !role ? "#d6d0c4" : "#3a84c6";
          else if (step === 2) fill = role ? "#25241f" : "#e3ded3";
          else {
            fill =
              role === "end"
                ? "#2a7c70"
                : role === "junc"
                  ? "#ae492c"
                  : role === "mid"
                    ? "#68665e"
                    : "#e8e4da";
          }
        }
        ctx.fillStyle = fill;
        ctx.fillRect(x + 1.5, y + 1.5, cell - 3, cell - 3);
      }
    }

    if (step === 3) {
      // Draw the 3 compressed graph edges connecting junction (4,7) to endpoints
      ctx.strokeStyle = "#ae492c";
      ctx.lineWidth = 2.5;
      const cx = (c) => ox + c * cell + cell / 2;
      const cy = (r) => oy + r * cell + cell / 2;
      const chains = [
        [
          [0, 3],
          [1, 3],
          [2, 4],
          [3, 5],
          [4, 6],
          [4, 7],
        ],
        [
          [0, 11],
          [1, 11],
          [2, 10],
          [3, 9],
          [4, 8],
          [4, 7],
        ],
        [
          [4, 7],
          [9, 7],
        ],
      ];
      for (const pts of chains) {
        ctx.beginPath();
        pts.forEach(([r, c], idx) => {
          if (idx === 0) ctx.moveTo(cx(c), cy(r));
          else ctx.lineTo(cx(c), cy(r));
        });
        ctx.stroke();
      }
    }
    readout.innerHTML = descriptions[step]();
  }

  btns.forEach((b, i) =>
    b.addEventListener("click", () => draw(i), { signal }),
  );
  draw(0);
}

/* ============================================================================
 * Micro-Viz 7 (Lesson 16: veins) — 10-Case Coverage vs Slice Spacing Scatter
 * ========================================================================== */

export function veinSpacingChartLab() {
  return `<section class="microviz" id="vein-spacing-lab" aria-label="${t("Ten-case vessel coverage versus slice spacing", "十例血管覆盖率与层距关系图")}">
    <div class="microviz-head">
      <h4>${t("Ten Cases at a Glance: Slice Spacing vs Vessel Coverage", "十例全景图：CT 层距越厚，细血管越容易丢？")}</h4>
      <span class="microviz-tag">${t("Click a case to inspect", "点击圆点跳到该病例")}</span>
    </div>
    <p class="microviz-lead">${t(
      "Each vertical dumbbell is one public case: terracotta = Portal coverage, steel blue = Hepatic coverage, plotted against native axial slice spacing (1.5 to 7.5 mm).",
      "每根竖线代表一例真实病例：砖红 = 门静脉覆盖率，钢蓝 = 肝静脉覆盖率，横轴是该例 CT 的原始层距（1.5 至 7.5 mm）。悬停查看明细，点击直接切换该病例。",
    )}</p>
    <canvas id="vein-scatter" class="mv-canvas-light" width="560" height="230" style="cursor:pointer"></canvas>
    <div class="mv-readout" id="vein-scatter-readout" aria-live="polite"></div>
  </section>`;
}

export function mountVeinSpacingChartLab(host, signal) {
  const root = host.querySelector("#vein-spacing-lab");
  if (!root) return;
  const canvas = root.querySelector("#vein-scatter");
  const ctx = canvas.getContext("2d");
  const readout = root.querySelector("#vein-scatter-readout");
  const entries = Object.entries(cases).map(([id, c]) => ({
    id,
    num: id.slice(-2),
    dz: c.sp[0],
    pv: c.veins.p.coverage * 100,
    hv: c.veins.h.coverage * 100,
    dice: c.veins.base.dice,
  }));
  let hovered = null;

  const padL = 46,
    padR = 24,
    padT = 22,
    padB = 36;
  const pw = canvas.width - padL - padR;
  const ph = canvas.height - padT - padB;
  // Slightly jitter duplicate spacings deterministically so every case is clickable
  const seenDz = new Map();
  const pts = entries.map((e) => {
    const count = seenDz.get(e.dz) || 0;
    seenDz.set(e.dz, count + 1);
    const xVal = e.dz + (count - 0.5) * 0.12;
    return {
      ...e,
      x: padL + ((Math.max(1, Math.min(8, xVal)) - 1) / 7) * pw,
      yPv: padT + (1 - e.pv / 100) * ph,
      yHv: padT + (1 - e.hv / 100) * ph,
    };
  });

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#f7f4ec";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.font = "11px 'IBM Plex Mono', monospace";
    for (const yv of [0, 25, 50, 75, 100]) {
      const y = padT + (1 - yv / 100) * ph;
      ctx.strokeStyle = "#e3ddd0";
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(canvas.width - padR, y);
      ctx.stroke();
      ctx.fillStyle = "#68665e";
      ctx.textAlign = "right";
      ctx.fillText(yv + "%", padL - 7, y + 4);
    }
    ctx.textAlign = "center";
    for (const xv of [1.5, 3, 5, 7.5]) {
      const x = padL + ((xv - 1) / 7) * pw;
      ctx.fillStyle = "#68665e";
      ctx.fillText(xv + " mm", x, canvas.height - 12);
    }

    for (const p of pts) {
      const isHov = hovered?.id === p.id;
      ctx.strokeStyle = isHov ? "#25241f" : "#bdb6a6";
      ctx.lineWidth = isHov ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.yPv);
      ctx.lineTo(p.x, p.yHv);
      ctx.stroke();

      for (const [y, col] of [
        [p.yPv, "#a6503b"],
        [p.yHv, "#366b9c"],
      ]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(p.x, y, isHov ? 7 : 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#faf9f5";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.fillStyle = isHov ? "#25241f" : "#78736a";
      ctx.fillText(p.num, p.x, Math.min(p.yPv, p.yHv) - 10);
    }

    ctx.textAlign = "right";
    ctx.fillStyle = "#a6503b";
    ctx.fillText(
      "● " + t("Portal", "门静脉"),
      canvas.width - padR,
      padT + ph - 24,
    );
    ctx.fillStyle = "#366b9c";
    ctx.fillText(
      "● " + t("Hepatic", "肝静脉"),
      canvas.width - padR,
      padT + ph - 8,
    );

    const active = hovered || pts[0];
    readout.innerHTML = `<b>${t("Case", "病例")} ${active.num}</b> · ${t("Slice spacing", "层距")} <b>${active.dz.toFixed(2)} mm</b> · ${t("Portal", "门静脉")} <b>${active.pv.toFixed(1)}%</b> · ${t("Hepatic", "肝静脉")} <b>${active.hv.toFixed(1)}%</b> · Dice <b>${active.dice.toFixed(3)}</b>`;
  }

  function nearest(e) {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const my = ((e.clientY - rect.top) / rect.height) * canvas.height;
    let best = null,
      bestD = 32;
    for (const p of pts) {
      const d = Math.min(
        Math.hypot(mx - p.x, my - p.yPv),
        Math.hypot(mx - p.x, my - p.yHv),
      );
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  canvas.addEventListener(
    "pointermove",
    (e) => {
      const m = nearest(e);
      if (m !== hovered) {
        hovered = m;
        draw();
      }
    },
    { signal },
  );
  canvas.addEventListener(
    "click",
    (e) => {
      const m = nearest(e);
      if (m) location.hash = link("veins/" + m.id);
    },
    { signal },
  );
  draw();
}

/* ============================================================================
 * Micro-Viz 8 (Lesson 27: cohort) — Paired 95% CI Forest Plot + Live Bootstrap
 * ========================================================================== */

export function cohortBootstrapLab() {
  return `<section class="microviz" id="cohort-ci-lab" aria-label="${t("Paired Dice confidence interval forest plot", "配对 Dice 95% 置信区间森林图")}">
    <div class="microviz-head">
      <h4>${t("Forest Plot: Paired Δ Dice (591 − 008) with 95% Bootstrap CIs", "森林图：五个分组下的配对 Δ Dice（591 − 008）与 95% 置信区间")}</h4>
      <span class="microviz-tag">5,000 Patient Resamples</span>
    </div>
    <p class="microviz-lead">${t(
      "Every horizontal bar is a 95% percentile bootstrap interval across patients. Notice the vertical dashed zero line: in every single subgroup, the entire interval lies to the LEFT of 0—meaning 591 consistently trails 008 in voxel-level Dice.",
      "每条横杠都是一组患者的 95% Bootstrap 置信区间。盯住中间的虚线「0 差值线」：全部五个分组的整条区间都落在 0 左侧——说明在像素级 Dice 上，591 在各子群中都系统性地落后于 008。点击下面按钮还可以演示一次有放回抽样。",
    )}</p>
    <canvas id="forest-canvas" class="mv-canvas-light" width="560" height="215"></canvas>
    <div class="hu-presets" style="margin-top:10px;margin-bottom:0">
      <button type="button" id="bs-once">${t("Draw 1 bootstrap sample (n=197)", "模拟抽一轮 Bootstrap（有放回抽 197 人）")}</button>
      <button type="button" id="bs-many">${t("Draw 200 samples", "连抽 200 轮看区间成形")}</button>
    </div>
    <div class="mv-readout" id="bs-readout" aria-live="polite"></div>
  </section>`;
}

export async function mountCohortBootstrapLab(host, signal) {
  const root = host.querySelector("#cohort-ci-lab");
  if (!root) return;
  let data;
  try {
    data = await fetchData("v2/cohort.json").then((r) => r.json());
  } catch {
    return;
  }
  if (signal?.aborted) return;

  const canvas = root.querySelector("#forest-canvas");
  const ctx = canvas.getContext("2d");
  const readout = root.querySelector("#bs-readout");
  const rows = [
    ["all", t("All 197", "全部 197 例")],
    ["ten", t("Course 10", "教学 10 例")],
    ["others", t("Others 187", "其余 187 例")],
    ["thin", t("Spacing ≤2mm", "层距 ≤2 mm")],
    ["thick", t("Spacing >2mm", "层距 >2 mm")],
  ].map(([k, label]) => ({
    label,
    n: data.groups[k].n,
    delta: data.groups[k].dice.delta,
    lo: data.groups[k].dice.paired95[0],
    hi: data.groups[k].dice.paired95[1],
  }));

  const allStats = rows[0];
  const simMean = allStats.delta;
  const simStd = (allStats.hi - allStats.lo) / 3.92;
  const draws = [];

  function draw() {
    const w = canvas.width;
    const h = canvas.height;
    const padL = 154,
      padR = 20,
      padT = 22,
      padB = 34;
    const pw = w - padL - padR;
    const minX = -0.32,
      maxX = 0.08;
    const xOf = (v) => padL + ((v - minX) / (maxX - minX)) * pw;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#f7f4ec";
    ctx.fillRect(0, 0, w, h);

    // Zero line
    const x0 = xOf(0);
    ctx.strokeStyle = "#8a857b";
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, padT);
    ctx.lineTo(x0, h - padB);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = "11px 'IBM Plex Mono', 'Microsoft YaHei', monospace";
    ctx.textAlign = "center";
    for (const tick of [-0.3, -0.2, -0.1, 0, 0.05]) {
      ctx.fillStyle = "#68665e";
      ctx.fillText(tick.toFixed(2), xOf(tick), h - 12);
    }

    const rowH = (h - padT - padB) / rows.length;
    rows.forEach((r, i) => {
      const y = padT + rowH * (i + 0.5);
      ctx.textAlign = "right";
      ctx.fillStyle = "#3a3832";
      ctx.fillText(`${r.label} (n=${r.n})`, padL - 10, y + 4);

      const xLo = xOf(r.lo);
      const xHi = xOf(r.hi);
      const xPt = xOf(r.delta);

      ctx.strokeStyle = i === 0 ? "#ae492c" : "#2a7c70";
      ctx.lineWidth = i === 0 ? 3 : 2.2;
      ctx.beginPath();
      ctx.moveTo(xLo, y);
      ctx.lineTo(xHi, y);
      ctx.moveTo(xLo, y - 5);
      ctx.lineTo(xLo, y + 5);
      ctx.moveTo(xHi, y - 5);
      ctx.lineTo(xHi, y + 5);
      ctx.stroke();

      ctx.fillStyle = i === 0 ? "#ae492c" : "#2a7c70";
      ctx.beginPath();
      ctx.arc(xPt, y, i === 0 ? 5.2 : 4.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Plot simulated bootstrap dots along top row if user clicked
    if (draws.length) {
      const yTop = padT + rowH * 0.5;
      ctx.fillStyle = "rgba(174, 73, 44, 0.28)";
      for (const d of draws.slice(-200)) {
        const x = xOf(Math.max(minX, Math.min(maxX, d)));
        ctx.beginPath();
        ctx.arc(x, yTop - 9, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function gaussian() {
    let u = 0,
      v = 0;
    while (!u) u = Math.random();
    while (!v) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function sample(n) {
    for (let i = 0; i < n; i++) draws.push(simMean + gaussian() * simStd);
    const sorted = [...draws].sort((a, b) => a - b);
    const lo = sorted[Math.floor(sorted.length * 0.025)];
    const hi =
      sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.975))];
    readout.innerHTML = `${t("Simulated resamples", "已模拟重采样")} <b>${draws.length}</b> ${t("times", "轮")} · ${t("Latest mean Δ", "最新一轮均值")} <b>${draws.at(-1).toFixed(4)}</b> · ${t("Empirical 95% span", "当前 95% 分位区间")} <b>[${lo.toFixed(4)}, ${hi.toFixed(4)}]</b> (${t("published 5,000-run CI", "正式 5,000 轮实测区间")}: [${allStats.lo.toFixed(4)}, ${allStats.hi.toFixed(4)}])`;
    draw();
  }

  readout.innerHTML = `${t("All 197 paired Δ Dice (591 − 008)", "全部 197 例配对 Δ Dice（591 − 008）")}: <b>${allStats.delta.toFixed(4)}</b> · 95% CI <b>[${allStats.lo.toFixed(4)}, ${allStats.hi.toFixed(4)}]</b>`;
  root
    .querySelector("#bs-once")
    .addEventListener("click", () => sample(1), { signal });
  root
    .querySelector("#bs-many")
    .addEventListener("click", () => sample(200), { signal });
  draw();
}
