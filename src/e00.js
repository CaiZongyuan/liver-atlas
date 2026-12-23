import { mountSpacing, mountTerritory } from "./spatial-exercises.js";
import { samples, mountRay } from "./ray.js";
import { t } from "./common.js";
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
        label: t("Resection comparison", "切面与保留量"),
        source: "Slicer-Liver · 000",
        intro,
        body,
        lab: `<div class="samples" id="cut-options"><button>${t("Plane", "平面")}</button><button>${t("Curved surface", "曲面")}</button></div>
        <div id="cut-values" aria-live="polite"></div><figure class="wipe"><div class="wipe-frame"><img id="cut-view" src="./e00/flat.webp" alt=""></div><p>${t("Same camera and two fixed seeds · whole liver 2,806.86 mL", "固定镜头和两侧标记点 · 全肝 2,806.86 mL")}</p></figure>`,
      };
    case "e00/map":
      return {
        label: t("Surface orientation", "切面方向"),
        source: "Resectogram",
        intro,
        body,
        lab: `${compare("rmap", "mirror", t("Original", "原方向"), t("Mirrored", "镜像"), t("Curved cut · four distance channels", "同一曲面 · 四通道距离图"))}`,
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

function mountCut(signal) {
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
  window.addEventListener(
    "liver:sync",
    (e) => {
      if (typeof e.detail?.cut === "number" && cuts[e.detail.cut]) {
        selectCut(e.detail.cut);
      }
    },
    { signal },
  );
  selectCut(0);
}

export function mountExperiment(key, signal) {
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
  if (key === "e00/liver") return mountCut(signal);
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
