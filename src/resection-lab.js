import * as T from "three";
import { $, cases, caseName, dot, fetchData, inflate, t } from "./common.js";
import { createViewer } from "./viewer.js";
import { stats } from "./lab.js";
import { planFiles } from "./plan-files.js";
import { bezierBounds, liveGeometry } from "./plan-spec.js";

const CASE_IDS = ["case01", "case02", "case03"];

function buildRowPrefixes(tags, shape) {
  const [D, H, W] = shape;
  const rows = D * H;
  const rowMap = new Int32Array(rows).fill(-1);
  let activeRows = 0;
  for (let r = 0; r < rows; r++) {
    const base = r * W;
    let has = false;
    for (let i = 0; i < W; i++) {
      if (tags[base + i] & 1) {
        has = true;
        break;
      }
    }
    if (has) rowMap[r] = activeRows++;
  }
  const liverPref = new Uint16Array(activeRows * W);
  const tumorPref = new Uint16Array(activeRows * W);
  let totalLiver = 0;
  let totalTumor = 0;
  for (let r = 0; r < rows; r++) {
    const slot = rowMap[r];
    if (slot < 0) continue;
    const base = r * W;
    const dst = slot * W;
    let lc = 0;
    let tc = 0;
    for (let i = 0; i < W; i++) {
      const v = tags[base + i];
      if (v & 1) {
        lc++;
        if (v & 8) tc++;
      }
      liverPref[dst + i] = lc;
      tumorPref[dst + i] = tc;
    }
    totalLiver += lc;
    totalTumor += tc;
  }
  return { rowMap, liverPref, tumorPref, totalLiver, totalTumor };
}

function slicerComparisonAccordion(mode) {
  if (mode === "liver") {
    return `<details class="z2h-disclosure rlab-slicer-ref">
      <summary>${t("Reference: Original Slicer-Liver capture (LiverSegmentation000)", "对照：原版 Slicer-Liver 实测截图（LiverSegmentation000）")}<span class="z2h-disclosure-tag">2,806.86 mL</span></summary>
      <div class="z2h-disclosure-body">
        <div class="samples" id="slicer-cut-ref"><button type="button" aria-pressed="true">${t("Plane", "平面")}</button><button type="button" aria-pressed="false">${t("Curved (Δ=22.5 mm)", "曲面 (Δ=22.5 mm)")}</button></div>
        <div id="slicer-cut-vals" class="caption" style="margin-bottom:8px"></div>
        <figure class="wipe"><div class="wipe-frame"><img id="slicer-cut-img" src="./e00/flat.webp" alt=""></div><p>${t("Same camera & two seeds · whole liver 2,806.86 mL", "固定镜头与两侧种子 · 全肝 2,806.86 mL")}</p></figure>
      </div>
    </details>`;
  }
  return `<details class="z2h-disclosure rlab-slicer-ref">
    <summary>${t("Reference: Original Slicer-Liver Resectogram captures", "对照：原版 Slicer-Liver 展开图截图（原方向 / 镜像）")}<span class="z2h-disclosure-tag">rmap / mirror</span></summary>
    <div class="z2h-disclosure-body">
      <figure class="wipe">
        <div class="wipe-frame">
          <img src="./e00/mirror.webp" alt="${t("Mirrored", "镜像")}">
          <img src="./e00/rmap.webp" alt="${t("Original", "原方向")}">
          <span aria-hidden="true">↔</span>
          <input type="range" value="50" aria-label="${t("Compare Original / Mirrored", "拖动对比原方向与镜像")}">
        </div>
        <figcaption><b>${t("Original", "原方向")}</b><b>${t("Mirrored", "镜像")}</b></figcaption>
        <p>${t("Black outline = liver cut · Black blob = ≤12 mm tumor margin · Red rings = portal veins · Blue arcs = hepatic veins.", "黑细框 = 肝断面 · 实心黑块 = ≤12 mm 病灶切缘警报 · 红圈 = 扎穿的门静脉 · 蓝弧线 = 贴行的肝静脉。")}</p>
      </figure>
    </div>
  </details>`;
}

function wireSlicerCutRef(root) {
  const cuts = [
    ["flat", "2,282.98", "81.34", "515.65", "8.23"],
    ["bent", "2,371.32", "84.48", "427.87", "7.66"],
  ];
  const btns = [...root.querySelectorAll("#slicer-cut-ref button")];
  if (!btns.length) return;
  const pick = (idx) => {
    const [img, kept, pctVal, rem, rest] = cuts[idx];
    btns.forEach((b, i) => b.setAttribute("aria-pressed", String(i === idx)));
    root.querySelector("#slicer-cut-img").src = `./e00/${img}.webp`;
    root.querySelector("#slicer-cut-vals").innerHTML =
      `<b>${t("Retained", "保留侧")} ${kept} mL (${pctVal}%)</b> · ${t("Removed", "切除侧")} ${rem} mL · ${t("Unassigned", "未归属")} ${rest} mL`;
  };
  btns.forEach((b, i) => (b.onclick = () => pick(i)));
  pick(0);
}

/* ============================================================================
 * Lesson 13 (e00/liver) — Live 3D Interactive Bézier Resection Studio
 * ========================================================================== */

export async function mountLiveBezierLab(host, viewerHtml, signal) {
  let caseId = "case01";
  let delta = 32;
  let offset = 0;
  let sliceK = 60;
  let activeCtrl = null;

  host.innerHTML = `
    <div class="rlab-bar">
      <div class="flex" id="rlab-cases">${CASE_IDS.map((id) => `<button type="button" data-case="${id}" aria-pressed="${id === caseId}">${caseName(id)}</button>`).join("")}</div>
      <div class="flex" id="rlab-presets">
        <button type="button" data-delta="0">${t("Plane (0 mm)", "平面 (0 mm)")}</button>
        <button type="button" data-delta="32" aria-pressed="true">${t("Convex (+32 mm)", "右凸 (+32 mm)")}</button>
        <button type="button" data-delta="-28">${t("Concave (−28 mm)", "左凹保肝 (−28 mm)")}</button>
      </div>
    </div>
    <div id="rlab-3d">${viewerHtml()}</div>
    <div class="keys flex" style="margin:8px 0 10px">
      ${dot("#26c485", t("Bézier cut sheet", "贝塞尔切面"))}
      ${dot("#ff5e98", t("Inner 4 control pts", "中央 4 控制点"))}
      ${dot("#98413d", t("Portal", "门静脉"))}
      ${dot("#366b9c", t("Hepatic", "肝静脉"))}
      ${dot("#e69d18", t("Lesions", "病灶"))}
    </div>
    <div class="rlab-sliders">
      <label class="hu-slider-row">
        <span>${t("Center bend Δ", "中央四点弯曲 Δ")}</span>
        <input id="rlab-delta" type="range" min="-40" max="40" step="1" value="${delta}" />
        <output id="rlab-delta-out">+32 mm</output>
      </label>
      <label class="hu-slider-row">
        <span>${t("Plane shift", "切面左右平移")}</span>
        <input id="rlab-offset" type="range" min="-35" max="35" step="1" value="${offset}" />
        <output id="rlab-offset-out">0 mm</output>
      </label>
    </div>
    <div id="rlab-stats" aria-live="polite"></div>
    <div id="rlab-plan"></div>
    <div class="rlab-axial-box">
      <div class="between" style="margin-bottom:6px">
        <span class="mono">${t("LIVE AXIAL CUT PREVIEW", "实时轴位切面剖视")}</span>
        <span class="keys flex">${dot("#329680", t("Keep", "保留"))}${dot("#ed8549", t("Remove", "移除"))}${dot("#ffcf38", t("Lesion", "病灶"))}</span>
      </div>
      <div class="ct rlab-ct"><canvas id="rlab-axial"></canvas><span>R</span><span>L</span></div>
      <label class="hu-slider-row" style="margin-top:6px">
        <span>${t("Axial slice", "轴位层号")}</span>
        <input id="rlab-z" type="range" min="0" max="119" value="60" />
        <output id="rlab-z-out">61 / 120</output>
      </label>
    </div>
    ${slicerComparisonAccordion("liver")}
  `;

  wireSlicerCutRef(host);

  const deltaInput = host.querySelector("#rlab-delta");
  const offsetInput = host.querySelector("#rlab-offset");
  const zInput = host.querySelector("#rlab-z");
  const axialCanvas = host.querySelector("#rlab-axial");
  const axialCtx = axialCanvas.getContext("2d", { willReadFrequently: true });

  let state = null; // { c, bounds, origin, pref, uTerm, vTerm, img, tags, draw }

  async function loadCase(id) {
    activeCtrl?.abort();
    state = null;
    const files = host.querySelector("#rlab-plan");
    files.replaceChildren();
    activeCtrl = new AbortController();
    const s = activeCtrl.signal;
    signal.addEventListener("abort", () => activeCtrl.abort(), { once: true });

    caseId = id;
    host
      .querySelectorAll("#rlab-cases button")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.case === id)),
      );

    const c = cases[id];
    const [D, H, W] = c.shape;
    const [dz, dy, dx] = c.sp;

    host.querySelector("#rlab-3d").innerHTML = viewerHtml();
    const img = new Image();
    img.src = `./data/${id}.webp`;

    const [maskBuf, spatial, plans, draw] = await Promise.all([
      inflate(`${id}.mask`),
      fetchData(`${id}-spatial.json`).then((r) => r.json()),
      fetchData(`v2/${id}-plans.json`).then((r) => r.json()),
      createViewer(host.querySelector("#rlab-3d .scene"), id, "bezier", s),
      img.decode(),
    ]);
    if (s.aborted || signal.aborted) return;

    const tags = new Uint16Array(maskBuf);
    const pref = buildRowPrefixes(tags, c.shape);
    const bounds = bezierBounds(c, plans.plans[1]);
    const uTerm = new Float64Array(H);
    const vTerm = new Float64Array(D);
    for (let j = 0; j < H; j++) {
      const u = (j * dy - bounds.y0) / (bounds.y1 - bounds.y0);
      uTerm[j] = 3 * u * (1 - u);
    }
    for (let k = 0; k < D; k++) {
      const v = (k * dz - bounds.z0) / (bounds.z1 - bounds.z0);
      vTerm[k] = 3 * v * (1 - v);
    }

    sliceK = Math.min(D - 1, c.tumor.z);
    axialCanvas.width = W;
    axialCanvas.height = H;
    zInput.max = String(D - 1);
    zInput.value = String(sliceK);

    state = {
      c,
      bounds,
      origin: spatial.center,
      pref,
      uTerm,
      vTerm,
      img,
      tags,
      draw,
    };
    planFiles(files, id, s, () => ({
      geometry: liveGeometry(bounds, delta, offset),
    }));
    update();
  }

  function update() {
    if (!state) return;
    const { c, bounds, origin, pref, uTerm, vTerm, img, tags, draw } = state;
    const [D, H, W] = c.shape;
    const dx = c.sp[2];
    const baseX = bounds.x0 + offset;

    host.querySelector("#rlab-delta-out").textContent =
      `${delta > 0 ? "+" : ""}${delta} mm`;
    host.querySelector("#rlab-offset-out").textContent =
      `${offset > 0 ? "+" : ""}${offset} mm`;
    host.querySelectorAll("#rlab-presets button").forEach((b) => {
      b.setAttribute(
        "aria-pressed",
        String(+b.dataset.delta === delta && offset === 0),
      );
    });

    // Exact voxel-level volume recomputation in ~0.2 ms via row prefix sums!
    let remLiver = 0;
    let remTumor = 0;
    const { rowMap, liverPref, tumorPref, totalLiver, totalTumor } = pref;
    for (let k = 0; k < D; k++) {
      const vk = delta * vTerm[k];
      const rowBase = k * H;
      for (let j = 0; j < H; j++) {
        const slot = rowMap[rowBase + j];
        if (slot < 0) continue;
        const xCutMm = baseX + vk * uTerm[j];
        const iCut = Math.floor((xCutMm + 1e-9) / dx);
        if (iCut < 0) continue;
        const ci = iCut >= W ? W - 1 : iCut;
        const idx = slot * W + ci;
        remLiver += liverPref[idx];
        remTumor += tumorPref[idx];
      }
    }

    const keepLiver = totalLiver - remLiver;
    const keepTumor = totalTumor - remTumor;
    const keepMl = keepLiver * c.unit;
    const remMl = remLiver * c.unit;
    const keepPct = (keepLiver / totalLiver) * 100;
    const keepTumorMl = keepTumor * c.unit;
    const centerBend = delta * 0.5625;

    host.querySelector("#rlab-stats").innerHTML =
      stats([
        [
          `${keepMl.toFixed(1)} mL`,
          `${t("Retained", "保留肝")} (${keepPct.toFixed(1)}%)`,
        ],
        [`${remMl.toFixed(1)} mL`, t("Removed", "模拟切除")],
        [`${keepTumorMl.toFixed(2)} mL`, t("Lesion left", "保留侧病灶")],
      ]) +
      `<p class="caption">${t("Surface center bend", "曲面正中偏移")}: <b>${centerBend >= 0 ? "+" : ""}${centerBend.toFixed(2)} mm</b> (9/16 × ${delta} mm) · ${t("Whole liver", "全肝")} ${(totalLiver * c.unit).toFixed(1)} mL · ${t("Zero unassigned voxels", "全肝逐体素守恒（零遗漏）")}</p>`;

    // Update 3D Bézier sheet
    draw?.({
      spatial: {
        bezier: {
          ...bounds,
          offset,
          delta,
          sp: c.sp,
          origin,
          showControls: true,
        },
      },
    });

    // Paint live 2D axial slice with curved cut line
    host.querySelector("#rlab-z-out").textContent = `${sliceK + 1} / ${D}`;
    axialCtx.drawImage(
      img,
      (sliceK % c.cols) * W,
      Math.floor(sliceK / c.cols) * H,
      W,
      H,
      0,
      0,
      W,
      H,
    );
    const frame = axialCtx.getImageData(0, 0, W, H);
    const px = frame.data;
    const sliceOffset = sliceK * H * W;
    const vkSlice = delta * vTerm[sliceK];
    const cutCols = new Int16Array(H);
    for (let j = 0; j < H; j++) {
      const iCut = Math.floor((baseX + vkSlice * uTerm[j] + 1e-9) / dx);
      cutCols[j] = iCut;
      const rowOff = sliceOffset + j * W;
      for (let i = 0; i < W; i++) {
        const tag = tags[rowOff + i];
        let col = 0;
        if (tag & 8) col = 0xffcf38;
        else if (tag & 1) col = i <= iCut ? 0xed8549 : 0x329680;
        if (col) {
          const o = (j * W + i) * 4;
          const a = tag & 8 ? 0.78 : 0.48;
          px[o] = px[o] * (1 - a) + ((col >> 16) & 255) * a;
          px[o + 1] = px[o + 1] * (1 - a) + ((col >> 8) & 255) * a;
          px[o + 2] = px[o + 2] * (1 - a) + (col & 255) * a;
        }
      }
    }
    axialCtx.putImageData(frame, 0, 0);
    // Draw crisp white curved surgical cut line
    axialCtx.strokeStyle = "#ffffff";
    axialCtx.lineWidth = 2;
    axialCtx.beginPath();
    for (let j = 0; j < H; j++) {
      const x = Math.max(0, Math.min(W - 1, cutCols[j]));
      if (j === 0) axialCtx.moveTo(x, j);
      else axialCtx.lineTo(x, j);
    }
    axialCtx.stroke();
  }

  host.querySelectorAll("#rlab-cases button").forEach((b) => {
    b.addEventListener("click", () => loadCase(b.dataset.case), { signal });
  });
  host.querySelectorAll("#rlab-presets button").forEach((b) => {
    b.addEventListener(
      "click",
      () => {
        delta = +b.dataset.delta;
        offset = 0;
        deltaInput.value = String(delta);
        offsetInput.value = "0";
        update();
      },
      { signal },
    );
  });
  deltaInput.addEventListener(
    "input",
    () => {
      delta = deltaInput.valueAsNumber;
      update();
    },
    { signal },
  );
  offsetInput.addEventListener(
    "input",
    () => {
      offset = offsetInput.valueAsNumber;
      update();
    },
    { signal },
  );
  zInput.addEventListener(
    "input",
    () => {
      sliceK = zInput.valueAsNumber;
      update();
    },
    { signal },
  );

  window.addEventListener(
    "liver:sync",
    (e) => {
      const d = e.detail || {};
      if (d.caseId && CASE_IDS.includes(d.caseId) && d.caseId !== caseId) {
        loadCase(d.caseId);
        return;
      }
      if (d.cut === 0) {
        delta = 0;
        offset = 0;
      } else if (d.cut === 1) {
        delta = 32;
        offset = 0;
      }
      if (typeof d.delta === "number") delta = d.delta;
      if (typeof d.offset === "number") offset = d.offset;
      deltaInput.value = String(delta);
      offsetInput.value = String(offset);
      update();
    },
    { signal },
  );

  await loadCase(caseId);
}

/* ============================================================================
 * Lesson 14 (e00/map) — Live 3D ↔ 2D Linked Resectogram Studio
 * ========================================================================== */

export async function mountLiveResectogramLab(host, viewerHtml, signal) {
  let caseId = "case01";
  let shapeMode = "bezier"; // "plane" | "bezier"
  let displayMode = "stamp"; // "stamp" | "tumor" | "pv" | "hv"
  let mirror = false;
  let marginMm = 12;
  let selK = 0;
  let selJ = 0;
  let activeCtrl = null;

  host.innerHTML = `
    <div class="rlab-bar">
      <div class="flex" id="rmap-cases">${CASE_IDS.map((id) => `<button type="button" data-case="${id}" aria-pressed="${id === caseId}">${caseName(id)}</button>`).join("")}</div>
      <div class="flex" id="rmap-shape">
        <button type="button" data-shape="bezier" aria-pressed="true">${t("Curved cut", "贝塞尔曲面")}</button>
        <button type="button" data-shape="plane" aria-pressed="false">${t("Flat plane", "平面切")}</button>
      </div>
    </div>
    <div id="rmap-3d">${viewerHtml()}</div>
    <div class="rlab-flip-row">
      <button type="button" class="solid" id="rmap-mirror">⇄ ${t("Flip viewing side (Mirror + 3D turn)", "翻转观察侧（2D 镜像 + 3D 转到切面背面）")}</button>
      <span class="mono" id="rmap-side-tag">${t("Side: Remnant view", "当前视角：保留侧正面")}</span>
    </div>
    <div class="flex" id="rmap-mode" style="margin:10px 0 8px">
      <button type="button" data-mode="stamp" aria-pressed="true">${t("Slicer Stamp (Contours)", "Slicer 拓印风（轮廓+黑斑）")}</button>
      <button type="button" data-mode="tumor" aria-pressed="false">${t("Tumor Heatmap", "病灶热力图")}</button>
      <button type="button" data-mode="pv" aria-pressed="false">${t("Portal (PV)", "门静脉")}</button>
      <button type="button" data-mode="hv" aria-pressed="false">${t("Hepatic (HV)", "肝静脉")}</button>
    </div>
    <label class="hu-slider-row" id="rmap-margin-row" style="margin-bottom:10px">
      <span>${t("Tumor danger margin", "病灶安全切缘黑斑阈值")}</span>
      <input id="rmap-margin" type="range" min="2" max="24" step="1" value="${marginMm}" />
      <output id="rmap-margin-out">${marginMm} mm</output>
    </label>
    <div class="rmap-frame" id="rmap-frame">
      <canvas id="rmap-canvas" aria-label="${t("Interactive 2D Resectogram", "交互式二维切除面展开图")}"></canvas>
    </div>
    <div class="keys flex" style="margin:8px 0 6px" id="rmap-legend"></div>
    <div class="mv-readout" id="rmap-readout" aria-live="polite"></div>
    ${slicerComparisonAccordion("map")}
  `;

  host.querySelectorAll(".wipe input").forEach((input) => {
    input.oninput = () =>
      input.parentElement.style.setProperty("--split", input.value + "%");
  });

  const canvas = host.querySelector("#rmap-canvas");
  const ctx = canvas.getContext("2d");
  const frameEl = host.querySelector("#rmap-frame");
  const marginRow = host.querySelector("#rmap-margin-row");
  const marginInput = host.querySelector("#rmap-margin");
  const marginOut = host.querySelector("#rmap-margin-out");
  const readout = host.querySelector("#rmap-readout");
  const legendEl = host.querySelector("#rmap-legend");
  const sideTag = host.querySelector("#rmap-side-tag");
  const mirrorBtn = host.querySelector("#rmap-mirror");

  let state = null; // { c, bounds, origin, maps, scale, draw }

  function pickHotspot(maps, D, H, shape) {
    const data = maps[shape];
    const size = D * H;
    let bestD = Infinity;
    let bestK = Math.floor(D / 2);
    let bestJ = Math.floor(H / 2);
    for (let k = 0; k < D; k++) {
      for (let j = 0; j < H; j++) {
        const n = k * H + j;
        if (!data[size + n]) continue;
        const dTumor = data[2 * size + n];
        if (dTumor < bestD) {
          bestD = dTumor;
          bestK = k;
          bestJ = j;
        }
      }
    }
    return [bestK, bestJ];
  }

  async function loadCase(id) {
    activeCtrl?.abort();
    activeCtrl = new AbortController();
    const s = activeCtrl.signal;
    signal.addEventListener("abort", () => activeCtrl.abort(), { once: true });

    caseId = id;
    host
      .querySelectorAll("#rmap-cases button")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.case === id)),
      );

    const c = cases[id];
    const [D, H] = c.shape;
    host.querySelector("#rmap-3d").innerHTML = viewerHtml();

    const [spatial, plans, planeBuf, bezierBuf, draw] = await Promise.all([
      fetchData(`${id}-spatial.json`).then((r) => r.json()),
      fetchData(`v2/${id}-plans.json`).then((r) => r.json()),
      inflate(`v2/${id}-plane.bits`),
      inflate(`v2/${id}-bezier.bits`),
      createViewer(host.querySelector("#rmap-3d .scene"), id, "bezier", s),
    ]);
    if (s.aborted || signal.aborted) return;

    const maps = {
      plane: new Uint16Array(planeBuf),
      bezier: new Uint16Array(bezierBuf),
    };
    const bounds = bezierBounds(c, plans.plans[1]);
    canvas.width = H;
    canvas.height = D;
    canvas.style.aspectRatio = String((H * c.sp[1]) / (D * c.sp[0]));
    [selK, selJ] = pickHotspot(maps, D, H, shapeMode);

    state = {
      c,
      bounds,
      origin: spatial.center,
      maps,
      scale: plans.distanceScaleMm || 0.01,
      draw,
    };
    renderAll(true);
  }

  function renderAll(updateCamera = false) {
    if (!state) return;
    const { c, bounds, origin, maps, scale, draw } = state;
    const [D, H] = c.shape;
    const [dz, dy, dx] = c.sp;
    const size = D * H;
    const data = maps[shapeMode];

    frameEl.classList.toggle("mirrored", mirror);
    mirrorBtn.setAttribute("aria-pressed", String(mirror));
    sideTag.textContent = mirror
      ? t(
          "Side: Resected specimen view (Mirrored)",
          "当前视角：切下侧背面（镜像）",
        )
      : t(
          "Side: Patient remnant view (Original)",
          "当前视角：保留侧正面（原方向）",
        );
    marginRow.hidden = displayMode !== "stamp";
    marginOut.textContent = `${marginMm} mm`;

    // Paint 2D Resectogram (top = k=D-1 superior/head, bottom = k=0 inferior/feet)
    const imgData = ctx.createImageData(H, D);
    const px = imgData.data;

    for (let k = 0; k < D; k++) {
      const rowCanvas = D - 1 - k;
      for (let j = 0; j < H; j++) {
        const colCanvas = mirror ? H - 1 - j : j;
        const n = k * H + j;
        const inLiver = data[size + n] > 0;
        const o = (rowCanvas * H + colCanvas) * 4;

        if (displayMode === "stamp") {
          if (!inLiver) {
            px[o] = 252;
            px[o + 1] = 251;
            px[o + 2] = 248;
            px[o + 3] = 255;
            continue;
          }
          // Check outer liver boundary (4-neighbor)
          const isEdge =
            k === 0 ||
            k === D - 1 ||
            j === 0 ||
            j === H - 1 ||
            !data[size + (k - 1) * H + j] ||
            !data[size + (k + 1) * H + j] ||
            !data[size + k * H + (j - 1)] ||
            !data[size + k * H + (j + 1)];

          const dTumor = data[2 * size + n] * scale;
          const dPv = data[3 * size + n] * scale;
          const dHv = data[4 * size + n] * scale;

          if (isEdge) {
            px[o] = 28;
            px[o + 1] = 27;
            px[o + 2] = 24;
            px[o + 3] = 255;
          } else if (dTumor <= marginMm) {
            // Solid charcoal-black safety margin danger patch (exact Slicer-Liver metaphor!)
            const core = dTumor <= 2.5;
            px[o] = core ? 18 : 42;
            px[o + 1] = core ? 17 : 40;
            px[o + 2] = core ? 16 : 36;
            px[o + 3] = 255;
          } else if (dPv <= 2.6) {
            // Crimson-red Portal vein crossing contour
            px[o] = 214;
            px[o + 1] = 82;
            px[o + 2] = 62;
            px[o + 3] = 255;
          } else if (dHv <= 2.6) {
            // Steel-blue Hepatic vein contour
            px[o] = 36;
            px[o + 1] = 148;
            px[o + 2] = 214;
            px[o + 3] = 255;
          } else {
            // Safe parenchyma cut face
            px[o] = 243;
            px[o + 1] = 240;
            px[o + 2] = 231;
            px[o + 3] = 255;
          }
        } else {
          // Continuous heatmap mode (0 mm red -> 30 mm cool blue)
          if (!inLiver) {
            px[o] = 26;
            px[o + 1] = 27;
            px[o + 2] = 30;
            px[o + 3] = 255;
          } else {
            const ch =
              displayMode === "tumor" ? 2 : displayMode === "pv" ? 3 : 4;
            const dist = data[ch * size + n] * scale;
            const frac = Math.min(dist / 30, 1);
            px[o] = Math.round(245 - 200 * frac);
            px[o + 1] = Math.round(95 + 60 * frac);
            px[o + 2] = Math.round(60 + 115 * frac);
            px[o + 3] = 255;
          }
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);

    // Draw aspect-corrected circular crosshair on selected (selK, selJ)
    const cx = mirror ? H - 1 - selJ : selJ;
    const cy = D - 1 - selK;
    const rx = 5.5;
    const ry = rx * (dy / dz);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "#27241e";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#ffcf38";
    ctx.stroke();

    // Legend
    legendEl.innerHTML =
      displayMode === "stamp"
        ? dot(
            "#1c1b18",
            t(
              "Liver cut edge / ≤margin tumor zone",
              "肝断面黑框 / 病灶切缘黑斑",
            ),
          ) +
          dot("#d6523e", t("Portal vein (≤2.6 mm)", "门静脉截面")) +
          dot("#2494d6", t("Hepatic vein (≤2.6 mm)", "肝静脉轨迹"))
        : dot("#f55f3c", "0 mm") +
          dot("#2d9baf", "≥30 mm") +
          dot("#1a1b1e", t("Outside liver", "肝外"));

    // Readout for selected point
    const nSel = selK * H + selJ;
    const selI = data[nSel];
    const inside = data[size + nSel] > 0;
    const dt = data[2 * size + nSel] * scale;
    const dp = data[3 * size + nSel] * scale;
    const dh = data[4 * size + nSel] * scale;
    const danger = inside && dt <= marginMm;

    readout.innerHTML = `
      <div><b>KJI [${selK}, ${selJ}, ${selI}]</b> · ${
        inside
          ? t("Inside liver cut face", "肝实质切面内")
          : t("Outside liver (air)", "肝外空气")
      }</div>
      <div style="margin-top:4px">
        ${t("Tumor", "距病灶")} <b style="color:${danger ? "#ae492c" : "inherit"}">${dt.toFixed(1)} mm${danger ? " ⚠" : ""}</b> ·
        ${t("Portal", "距门静脉")} <b style="color:#98413d">${dp.toFixed(1)} mm</b> ·
        ${t("Hepatic", "距肝静脉")} <b style="color:#2b6da3">${dh.toFixed(1)} mm</b>
      </div>
    `;

    // Sync 3D cutting sheet + glowing yellow cursor sphere (+ flip camera if toggled!)
    const deltaVal = shapeMode === "bezier" ? 32 : 0;
    const cursorPt = new T.Vector3(
      (selI - origin[2]) * dx,
      (selK - origin[0]) * dz,
      -(selJ - origin[1]) * dy,
    );
    const drawOpts = {
      spatial: {
        bezier: {
          ...bounds,
          offset: 0,
          delta: deltaVal,
          sp: c.sp,
          origin,
          showControls: false,
          cursorPt,
        },
      },
    };
    if (updateCamera) {
      drawOpts.yaw = mirror ? 1.85 : -1.25;
      drawOpts.pitch = 0.08;
    }
    draw?.(drawOpts);
  }

  function pickCanvas(e) {
    if (!state) return;
    const [D, H] = state.c.shape;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(
      0,
      Math.min(H - 1, Math.floor(((e.clientX - rect.left) / rect.width) * H)),
    );
    const y = Math.max(
      0,
      Math.min(D - 1, Math.floor(((e.clientY - rect.top) / rect.height) * D)),
    );
    selJ = mirror ? H - 1 - x : x;
    selK = D - 1 - y;
    renderAll(false);
  }

  canvas.addEventListener("click", pickCanvas, { signal });
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (e.buttons === 1 || e.pointerType === "mouse") pickCanvas(e);
    },
    { signal },
  );

  host.querySelectorAll("#rmap-cases button").forEach((b) => {
    b.addEventListener("click", () => loadCase(b.dataset.case), { signal });
  });
  host.querySelectorAll("#rmap-shape button").forEach((b) => {
    b.addEventListener(
      "click",
      () => {
        shapeMode = b.dataset.shape;
        host
          .querySelectorAll("#rmap-shape button")
          .forEach((btn) =>
            btn.setAttribute("aria-pressed", String(btn === b)),
          );
        if (state) {
          const [D, H] = state.c.shape;
          [selK, selJ] = pickHotspot(state.maps, D, H, shapeMode);
        }
        renderAll(false);
      },
      { signal },
    );
  });
  host.querySelectorAll("#rmap-mode button").forEach((b) => {
    b.addEventListener(
      "click",
      () => {
        displayMode = b.dataset.mode;
        host
          .querySelectorAll("#rmap-mode button")
          .forEach((btn) =>
            btn.setAttribute("aria-pressed", String(btn === b)),
          );
        renderAll(false);
      },
      { signal },
    );
  });
  marginInput.addEventListener(
    "input",
    () => {
      marginMm = marginInput.valueAsNumber;
      renderAll(false);
    },
    { signal },
  );
  mirrorBtn.addEventListener(
    "click",
    () => {
      mirror = !mirror;
      renderAll(true);
    },
    { signal },
  );

  window.addEventListener(
    "liver:sync",
    (e) => {
      const d = e.detail || {};
      let cam = false;
      if (d.caseId && CASE_IDS.includes(d.caseId) && d.caseId !== caseId) {
        loadCase(d.caseId);
        return;
      }
      if (d.shape === "plane" || d.shape === "bezier") {
        shapeMode = d.shape;
        host
          .querySelectorAll("#rmap-shape button")
          .forEach((btn) =>
            btn.setAttribute(
              "aria-pressed",
              String(btn.dataset.shape === shapeMode),
            ),
          );
      }
      if (d.mode && ["stamp", "tumor", "pv", "hv"].includes(d.mode)) {
        displayMode = d.mode;
        host
          .querySelectorAll("#rmap-mode button")
          .forEach((btn) =>
            btn.setAttribute(
              "aria-pressed",
              String(btn.dataset.mode === displayMode),
            ),
          );
      }
      if (typeof d.margin === "number") {
        marginMm = d.margin;
        marginInput.value = String(marginMm);
      }
      if (typeof d.mirror === "boolean") {
        mirror = d.mirror;
        cam = true;
      } else if (d.toggleMirror) {
        mirror = !mirror;
        cam = true;
      }
      renderAll(cam);
    },
    { signal },
  );

  await loadCase(caseId);
}
