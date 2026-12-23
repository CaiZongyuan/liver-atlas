import { mountSpacing, mountTerritory } from "./spatial-exercises.js";
import { samples, mountRay } from "./ray.js";
import { $, t } from "./common.js";
import { E00_INTROS, e00Guide } from "./z2h-e00.js";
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
  if (!E00_INTROS[key]) return;
  const intro = E00_INTROS[key]();
  const body = e00Guide(key);
  switch (key) {
    case "e00":
      return {
        label: t("Preset comparison", "预设对照"),
        source: "3D Slicer · CTChest",
        intro,
        body,
        lab: `${compare("bone", "chest", "CT-Bone", "CT-Chest-Contrast-Enhanced", t("Slicer CTChest · Drag or use the arrow keys to compare captures.", "Slicer CTChest · 拖动分界线对比截图，或聚焦后按左右键。"))}`,
      };
    case "e00/opacity":
      return {
        label: t("Opacity samples", "不透明度采样"),
        source: "3D Slicer · 5.12.4",
        intro,
        body,
        lab: `<div class="samples">${samples.map(([hu]) => `<button aria-pressed="${hu === 50}">${hu} HU</button>`).join("")}</div>
      <div aria-live="polite" id="opacity-readout"></div>`,
      };
    case "e00/light":
      return {
        label: t("Lighting comparison", "光照对照"),
        source: "NiiVue · CTA",
        intro,
        body,
        lab: `${compare("classic", "cinematic", "Classic", "Cinematic", t("NiiVue · WebGPU · angio · Clip 0", "NiiVue 实测 · WebGPU · angio · Clip 0"))}`,
      };
    case "e00/clip":
      return {
        label: t("Clipping comparison", "裁切对照"),
        source: "NiiVue · bone",
        intro,
        body,
        lab: `${compare("nv-bone", "cut", "Clip 0", "Clip 2", "NiiVue · Cinematic · bone")}`,
      };
    case "e00/liver-distance":
      return {
        label: t("Tumour and veins", "病灶与静脉"),
        source: "Slicer-Liver · 000",
        intro,
        body,
        lab: `<figure class="wipe"><div class="wipe-frame"><img src="./e00/hep.webp" alt="${t("Gold tumour near the blue and red venous trees", "金色病灶与蓝、红两组静脉的三维位置")}"></div><p>Slicer-Liver · LiverSegmentation000 · 3D Slicer 5.11.0</p></figure>`,
      };
    case "e00/liver":
      return {
        label: t("Live 3D Bézier resection", "实时 3D 贝塞尔切肝实验"),
        source: "Case 01–03 · WebGL",
        intro,
        body,
        lab: `<p class="caption">${t("Loading 3D liver and voxel grid…", "正在载入三维肝脏与体素网格…")}</p>`,
      };
    case "e00/map":
      return {
        label: t("Live 3D ↔ 2D Resectogram", "3D ↔ 2D 实时切除面展开图"),
        source: "Case 01–03 · Resectogram",
        intro,
        body,
        lab: `<p class="caption">${t("Loading 3D cutting sheet and distance maps…", "正在载入三维切面与距离展开图…")}</p>`,
      };
    case "e00/territory":
      return {
        label: t("Portal territories", "门静脉分区"),
        source: "Slicer-Liver · 000",
        intro,
        body,
        lab: `<figure class="wipe"><div class="wipe-frame"><img src="./e00/zones.webp" alt="${t("Two geometric territories in teal and orange", "青绿和橙色的两个几何供区")}"></div><p>LiverSegmentation000 · ${t("Nearest-path partition", "按最近路径划分")}</p></figure>`,
      };
  }
}

export async function mountExperiment(key, signal, viewerHtml) {
  if (key === "e00/liver-distance") return mountSpacing();
  if (key === "e00/territory") return mountTerritory();
  if (key === "e00/liver") {
    const { mountLiveBezierLab } = await import("./resection-lab.js");
    if (!signal.aborted)
      return mountLiveBezierLab($("#lab"), viewerHtml, signal);
    return;
  }
  if (key === "e00/map") {
    const { mountLiveResectogramLab } = await import("./resection-lab.js");
    if (!signal.aborted)
      return mountLiveResectogramLab($("#lab"), viewerHtml, signal);
    return;
  }
  const ray = document.querySelector(".ray");
  if (ray)
    mountRay(ray).catch(() => {
      ray.textContent = t(
        "Reload to retrieve the CT slice.",
        "切片未加载，请刷新重试。",
      );
    });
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
  window.addEventListener(
    "liver:sync",
    (e) => {
      if (typeof e.detail?.hu === "number") {
        const idx = samples.findIndex(([hu]) => hu === e.detail.hu);
        if (idx >= 0) select(idx);
      }
    },
    { signal },
  );
  select(1);
}
