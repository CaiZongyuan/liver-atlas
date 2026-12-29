import {
  $,
  t,
  cases,
  dot,
  inflate,
  fetchData,
  presetNames,
  presets,
  practiceSelections,
  link,
  pct,
  table,
} from "./common.js";
import { volumes } from "./review-data.js";
import { transport, playback } from "./conference.js";
import { stats } from "./lab.js";
import { planFiles } from "./plan-files.js";
import { segmentGeometry } from "./plan-spec.js";
const comparisons = new Map();
export async function dual(id, viewer, signal) {
  const c = cases[id];
  const ml = (n) => (n * c.unit).toFixed(2);
  if (!comparisons.has(id))
    comparisons.set(id, [
      [...(practiceSelections.get(id) ?? presets[2])],
      [...presets[3]],
    ]);
  const plans = comparisons.get(id);
  const headings = ["A", "B"];
  $("#exercise").innerHTML =
    `<p>${t("Drag or zoom either model. The cameras and timeline move together. Select the segments to remove in each scenario.", "拖动或缩放任意模型，两侧视角与时间轴同步。分别点选两个方案中要移除的肝段。")}</p>
 <div class="flex keys">${dot("#399a89", t("Retained", "保留区"))}${dot("#d55c3a", t("Removed", "移除区"))}${dot("#932043", t("Vein at interface", "静脉跨界"))}${dot("#efae16", t("Retained lesion labels", "保留侧病灶标签"))}</div>
 ${transport(t("Synchronized animation", "同步播放"))}<div class="twoplans">${headings
   .map(
     (k, i) =>
       `<div class="panel" id="side${i}"><div class="between"><h3>${t("Plan ", "方案 ")}${k}</h3><select aria-label="${k}">${presetNames()
         .map((n, j) => `<option value="${j}">${n}</option>`)
         .join(
           "",
         )}<option value="-1" disabled>${t("Custom", "自选")}</option></select></div><div class="segment-buttons">${Array.from({ length: 8 }, (_, j) => `<button data-remove="${j + 1}">S${j + 1}</button>`).join("")}</div>${viewer()}<div class="planNumbers"></div><button class="apply">${t("Review plan ", "带入复核 ")}${k} ↗</button></div>`,
   )
   .join("")}</div>
 <div class="flex"><label><input type="checkbox" checked id="faces">${t("Show segment interface", "显示段间界面")}</label><label><input type="checkbox" id="original">${dot("#5861b8", t("Retrospective remnant", "回顾性重建保留区"))}</label></div><div id="planDelta"></div><div class="method"><h3>${t("Review questions", "待复核问题")}</h3><div id="compareLabels"></div><p>${t("Click a label to inspect its vessel map. Shared faces count adjacent voxels across the segment boundary with the same venous label on both sides. Several faces can belong to one branch. No arterial, biliary or functional data are available.", "点选标签进入对应血管地图。跨界面数统计段界两侧有同类静脉标注的相邻体素公共面。一条分支可能经过多个面。当前缺少动脉、胆道与功能数据。")}</p></div>`;
  const [viewerLib, spatial, meta, raw] = await Promise.all([
    import("./viewer.js"),
    import("./spatial-view.js"),
    fetchData(id + "-spatial.json").then((r) => r.json()),
    inflate(id + "-faces.bits"),
  ]);
  if (signal.aborted) return;
  const sync = new Set(),
    panels = Array.from(document.querySelectorAll(".twoplans .panel"));
  const draw = await Promise.all(
    panels.map((p) =>
      viewerLib.createViewer(
        p.querySelector(".scene"),
        id,
        "dual",
        signal,
        sync,
      ),
    ),
  );
  if (signal.aborted) return;
  const faces = new Uint16Array(raw),
    results = [];
  let progress = 0;
  function update(i) {
    const removed = plans[i],
      panel = panels[i],
      data = volumes(c, removed);
    let portal = 0,
      hepatic = 0;
    const cross = [],
      surface = [];
    for (let j = 0; j < faces.length; j += 6) {
      if (removed.includes(faces[j]) === removed.includes(faces[j + 1]))
        continue;
      const kind = faces[j + 2];
      if (kind & 2) portal++;
      if (kind & 4) hepatic++;
      if (!kind && j % 18) continue;
      const point = spatial.worldPoint(
        [faces[j + 3] / 2, faces[j + 4] / 2, faces[j + 5] / 2],
        c.sp,
        meta.center,
      );
      (kind ? cross : surface).push(point);
    }
    results[i] = { ...data, portal, hepatic, spatial: { surface, cross } };
    panel.querySelector("select").value = presets.findIndex(
      (k) => k.join() === removed.join(),
    );
    panel
      .querySelectorAll("[data-remove]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", removed.includes(+b.dataset.remove)),
      );
    panel.querySelector(".planNumbers").innerHTML =
      stats([
        [ml(data.liver), t("Retained mL", "保留 mL")],
        [ml(data.tumor), t("Lesion mL", "保留侧病灶 mL")],
        [pct(data.fraction), t("Excluding lesions", "扣瘤后比例")],
      ]) +
      `<p class="caption">${t("Interface faces", "跨界面数")} · ${t("Portal", "门静脉")} ${portal} / ${t("Hepatic", "肝静脉")} ${hepatic}</p>`;
  }
  function paint(n) {
    progress = n;
    $(".transport output").textContent = pct(n);
    results.forEach(({ spatial }, i) => {
      spatial.visible = $("#faces").checked && progress < 0.84;
      draw[i]?.({
        progress,
        removed: plans[i],
        spatial,
        remnant: $("#original").checked,
      });
    });
  }
  function compare() {
    const [a, b] = results;
    const delta = (x, y) => `${x > y ? "+" : ""}${ml(x - y)}`;
    $("#planDelta").textContent = t(
      `B minus A · retained liver ${delta(b.liver, a.liver)} mL · retained lesion union ${delta(b.tumor, a.tumor)} mL.`,
      `B 相对 A · 保留肝体积 ${delta(b.liver, a.liver)} mL · 保留侧病灶并集 ${delta(b.tumor, a.tumor)} mL。`,
    );
    $("#compareLabels").innerHTML =
      table(
        [t("Label", "标签"), "A · mL", "B · mL", t("Check", "复核点")],
        c.lesions.map((r, i) => [
          `<a href="${link(`risk/${id}/${i + 1}`)}">${i + 1} ↗</a>`,
          ml(a.perLabel[i]),
          ml(b.perLabel[i]),
          a.perLabel[i] !== b.perLabel[i]
            ? t("Different overlap", "交集变化")
            : a.perLabel[i]
              ? t("Overlap in both", "两侧都有交集")
              : t("No overlap", "无交集"),
        ]),
      ) +
      `<p class="caption">${t("Overlapping labels count once in the totals. Validate the boundaries, drainage and the intention for labels on the retained side.", "汇总体积按标签并集去重。复核段界、引流和保留侧各目标的处置意图。")}</p>`;
  }
  const player = playback($(".transport"), 7, paint, signal);
  panels.forEach((panel, i) => {
    function change(ids) {
      player.stop();
      plans[i] = segmentGeometry(ids).ids;
      update(i);
      compare();
      player.seek(0);
    }
    panel.querySelector("select").onchange = (e) =>
      change(presets[+e.target.value]);
    panel.querySelectorAll("[data-remove]").forEach(
      (b) =>
        (b.onclick = () => {
          const v = +b.dataset.remove;
          change(
            plans[i].includes(v)
              ? plans[i].filter((k) => k !== v)
              : [...plans[i], v],
          );
        }),
    );
    panel.querySelector(".apply").onclick = () => {
      practiceSelections.set(id, [...plans[i]]);
      location.hash = link("review/" + id);
    };
    planFiles(
      panel,
      id,
      signal,
      () => ({ geometry: segmentGeometry(plans[i]) }),
      change,
    );
    update(i);
  });
  $("#faces").onchange = $("#original").onchange = () => paint(progress);
  compare();
  player.seek(0);
}
