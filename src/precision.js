import { $, t, dot, pct, table, palette, saveRecord, link } from "./common.js";
import { paintSlice, sliceCanvas, wireSlice, ring } from "./conference.js";
import { stats } from "./lab.js";
import { pointOnSlice } from "./arena.js";
import { createViewer } from "./viewer.js";
import { worldPoint } from "./spatial-view.js";
import { loadPrecision } from "./precision-load.js";
import { prepare, indexOf } from "./plan-engine.js";
import { assignment, systems } from "./vascular.js";
import { defaultPlans, importPlan, comparisons } from "./precision-data.js";
import {
  branchPanel,
  editPanel,
  labels,
  selection,
  parts,
} from "./precision-editor.js";
import "./precision.css";

const slots = ["A", "B", "C", "D"];
const ml = (v) => (v == null ? "—" : v.toFixed(2));
const ratio = (n) => (n == null ? "—" : pct(n));
const unknown = () => t("Unknown", "未知");
const riskMl = (v) => (v == null ? unknown() : ml(v));
const statusText = () => ({
  met: t("Met", "满足"),
  unmet: t("Unmet", "未满足"),
  unknown: unknown(),
});
const modeNames = () => [
  ["cut", t("Cut", "切除分区")],
  ["segments", "S1–8"],
  ["PV", t("PV region", "门静脉区")],
  ["HV", t("HV region", "肝静脉区")],
  ["impact", t("Impact", "影响估算")],
  ["raw", t("CT only", "灰度")],
];
function layout(c, viewer) {
  return `<div class="precision">
    <div class="between"><div class="flex" id="tabs"></div><div class="flex" id="history">
    <button id="undo">${t("Undo", "撤销")}</button><button id="redo">${t("Redo", "重做")}</button><button id="restore">${t("Reset", "重置")}</button>
    <label>${t("Copy to", "复制到")}<select id="destination"></select></label><button id="duplicate">${t("Copy", "复制")}</button></div></div>
    <div class="between"><small>${t("Teaching crop · reference liver and lesion labels · research simulation", "教学裁剪网格 · 参考肝与病灶标签 · 科研模拟")} · ${c.sp.join(" × ")} mm</small><span id="compute" class="mono" role="status"></span></div>
    <p id="plan-error" role="alert"></p>
    <div class="precision-grid">
     <fieldset class="panel" id="edit-panel"></fieldset>
     <div class="precision-imaging">
      <div class="precision-pair"><div><div class="between"><b>3D</b><small>${t("Select a vessel or cut point", "点击血管或切面点")}</small></div>${viewer()}
      <div class="flex keys">${dot("#087f70", t("Branch", "选中分支"))}${dot("#258d80", t("Cut", "切面"))}${dot("#c43257", t("Crossing", "跨界"))}${dot("#efae16", t("Target", "目标"))}</div></div>
      <div><div class="between"><b>${t("Axial CT", "轴位 CT")}</b><span id="layer">${selection(t("CT layer", "CT 图层"), modeNames(), "cut")}</span></div>${sliceCanvas(c)}<div class="flex keys" id="slice-key"></div></div></div>
      <div id="read-point" class="caption"></div><div id="numbers"></div>
      <details id="live-map"><summary>${t("Live cut map · K × J", "实时切面展开图 · K × J")}</summary>
       <canvas width="${c.shape[1]}" height="${c.shape[0]}" id="projection"></canvas>
       <small>${t("One X crossing per row. Gold touches a lesion, magenta a vein, grey indicates multiple crossings. Click a unique crossing to locate it.", "沿 X 方向逐行查找界面。金色接触病灶，紫红接触静脉，灰色存在多个交点。点击唯一交点定位。")}</small></details>
     </div>
    </div>
    <div class="precision-bottom"><fieldset class="panel" id="branch-panel"></fieldset>
     <div class="panel"><h3>${t("Target evidence", "目标证据")}</h3><div id="evidence-table"></div>
     <h3>${t("Retained tissue · mL", "保留侧组织 · mL")}</h3><div id="impact-table"></div>
     <small>${t("Geometric connectivity only. Arteries, bile ducts, collateral drainage, flow and liver function are unmeasured.", "仅估算几何连通性。缺少动脉、胆道、侧支回流、血流和肝功能数据。")}</small></div>
    </div>
    <div class="between"><h2>${t("Compare plans", "方案对照")}</h2><label><input id="freeze" type="checkbox">${t("Freeze & compare retrospective remnant", "冻结方案并对照回顾性保留肝")}</label></div>
    <details id="grid-search"><summary>${t("Compare local resections at four radii", "按四个半径比较多目标局部切除")}</summary>
    <p class="caption">${t("Each plan uses one sphere per selected label centroid, with the current targets and constraints. Replaces A–D. Undo in each slot to restore its previous plan.", "沿用当前目标和约束，在各选中标签质心处构造球体并取并集。此操作替换 A–D，可分方案撤销。")}</p>
    <div class="flex">${slots.map((s) => `<label>${s} <input type="number" min="0" step="any" aria-label="${s} mm"> mm</label>`).join("")}
    <button id="generate">${t("Generate A–D", "生成 A–D")}</button><span role="status" id="generate-error"></span></div></details>
    <div id="compare-results"></div>
    <div class="mini-plans">${slots.map((s, i) => `<section><button data-choose="${i}">${s} · ${t("Edit", "编辑")}</button>${viewer()}<canvas class="mini-ct" width="${c.shape[2]}" height="${c.shape[1]}"></canvas></section>`).join("")}</div>
    <p class="caption">${t("Pareto comparison uses less removed liver and less retained target union for identical targets and constraints. Unresolved constraints are excluded. No clinical ranking.", "仅对目标与约束相同且约束满足的方案，比较移除肝体积与保留侧目标并集两项几何指标的帕累托关系。临床优劣未知。")}</p>
    <div class="flex" id="files"><button id="save-spec" class="solid">${t("Export plan", "导出计划")} JSON</button><button id="save-set">${t("Export all four", "导出四方案")} JSON</button><button id="load-spec">${t("Import JSON", "导入 JSON")}</button><input type="file" accept="application/json,.json" hidden>
    <button id="save-csv">CSV</button><button id="print-report">${t("Print report", "打印报告")}</button>
    <a href="${link("plan/" + c.id)}">${t("Segment lesson", "肝段课程")} ↗</a></div>
    <details><summary>${t("Grid and input revisions", "网格与输入版本")}</summary><pre id="source"></pre></details>
    <p class="caption">${t("Reference-based teaching simulation. Operator notes do not establish clinical validation.", "基于参考标签的教学模拟。操作者记录仅供复核，临床有效性尚待验证。")}</p></div>`;
}

function resultNotes(result) {
  const {
    byTarget,
    faceSamplingBoundMm,
    vesselImpact: v,
    constraintChecks,
  } = result;
  $("#evidence-table").innerHTML =
    (byTarget.length
      ? table(
          [
            t("Label", "标签"),
            t("Covered", "覆盖率"),
            t("Retained mL", "保留 mL"),
            t("Outside mL", "肝外 mL"),
            t("Signed mm", "带符号 mm"),
          ],
          byTarget.map((row, i) => [
            `<button data-label="${row.labelId}">#${row.labelId}</button>`,
            ratio(row.coverage),
            ml(row.retainedMl),
            ml(row.outsideLiverMl),
            row.evidence
              ? `<button data-evidence="${i}">${ml(row.signedMinMm)} ↗</button>`
              : "—",
          ]),
        )
      : `<p>${t("No targets selected", "尚未选择目标")}</p>`) +
    `<small>${t("Signed minimum to internal face centers, positive on the removed side. Sampling bound", "到肝内切割面中心的最小有符号距离，移除侧为正。面中心采样误差上界")} ${(Math.ceil(faceSamplingBoundMm * 100) / 100).toFixed(2)} mm</small>` +
    constraintChecks
      .map(
        (x) =>
          `<p class="caption">${x.branchId || "#" + (x.labelId || "—")} · ${{ protectedBranchIds: t("Geometric protection", "几何保护"), minimumCoverage: t("Coverage", "覆盖率"), requestedMarginMm: t("Margin", "几何切缘") }[x.name]} · ${statusText()[x.status]}</p>`,
      )
      .join("");
  $("#impact-table").innerHTML =
    table(
      [
        t("System", "系统"),
        t("Crossing edges", "跨界分支"),
        t("Potential impact", "潜在影响"),
        unknown(),
      ],
      systems.map((key) => {
        const r = v[key];
        const keys = Object.keys(r.events).filter(
          (k) => r.events[k].status === "crossing",
        );
        return [
          key,
          keys.length
            ? `<button data-jump="${key}">${keys.length} ↗</button>`
            : "0",
          riskMl(r.atRiskMl),
          ml(r.unknownMl),
        ];
      }),
    ) +
    `<p class="caption">${t("Observed union / overlap", "已观测并集 / 交集")} ${riskMl(v.observedUnionMl)} / ${riskMl(v.observedIntersectionMl)} · ${t("Either unknown", "任一系统未知")} ${ml(v.unknownEitherMl)} mL</p>`;
}

function retrospective(tags, result) {
  let count = 0,
    overlap = 0,
    r = 0;
  for (const tag of tags) {
    if (tag & 16) count++;
    if (tag & 1) {
      if (tag & 16 && !(result.flags[r] & 1)) overlap++;
      r++;
    }
  }
  return {
    dice: (2 * overlap) / (count + result.volumetry.retainedVoxels),
    delta: result.volumetry.retainedVoxels - count,
  };
}

export async function mountPrecision(id, viewer, signal) {
  const start = performance.now();
  const assets = await loadPrecision(id);
  if (signal.aborted) return;
  const { grid, plans, meta, offsets, centers } = assets;
  const { tags, marks, c, layers } = grid;
  const [d, h, w] = c.shape,
    slice = h * w;
  const initial = defaultPlans(grid, plans);
  const create = (spec) => ({
    spec: structuredClone(spec),
    past: [],
    future: [],
    result: null,
  });
  const items = initial.map(create);
  const host = $("#exercise");
  host.inert = true;
  host.innerHTML = layout({ ...c, id }, viewer);
  const sync = new Set();
  const scenes = [...host.querySelectorAll(".scene")];
  const [draw, ...mini] = await Promise.all(
    scenes.map((scene, i) =>
      createViewer(scene, id, i ? "surface" : "precision", signal, sync),
    ),
  );
  if (signal.aborted) return;
  const elapsed = Math.round(performance.now() - start);
  $("#source").textContent = JSON.stringify(
    {
      caseId: id,
      grid: grid.context.grid,
      inputRefs: grid.context.inputRefs,
      graph: meta.graphSha256,
      territories: meta.territorySha256,
      method: meta.method,
      autoModel: meta.auto.modelSha256,
      segments: "TotalSegmentator 2.14.0 · 570 · reference fill",
      loadMs: elapsed,
    },
    null,
    2,
  );
  const point = (p) => worldPoint(p, c.sp, assets.origin);
  const paths = {};
  for (const key of systems)
    paths[key] = layers[key].tree.edges.map((e) => e.kji.map(point));
  const worker = new Worker(new URL("./plan-worker.js", import.meta.url), {
    type: "module",
  });
  signal.addEventListener("abort", () => worker.terminate(), { once: true });
  let active = 0,
    serial = 0,
    busy = null,
    mode = "cut",
    overlay,
    editing = 0,
    failed = false;
  const current = () => items[active];
  const message = (text) => ($("#plan-error").textContent = text);
  const frozen = () => $("#freeze").checked;
  const view = {
    current,
    message,
    system: "PV",
    part: 0,
    indices: {
      PV: layers.PV.tree.edges.findIndex(
        (e) => e.id === initial[1].geometry.branchIds[0],
      ),
      HV: 0,
    },
    root: {},
    cursor: centers[0]
      .slice()
      .reverse()
      .map((x, d) => Math.round(x / c.sp[d])),
    edit,
    goto,
    select,
  };
  function queue() {
    if (busy || failed || signal.aborted) return;
    const item = [current(), ...items].find((p) => !p.result && !p.error);
    if (!item) return;
    busy = { item, token: ++serial, spec: item.spec };
    worker.postMessage({ token: serial, spec: item.spec });
  }
  function failure() {
    failed = true;
    message(
      t(
        "Computation failed. Reload the case to retry.",
        "计算失败，请刷新病例重试。",
      ),
    );
    $("#compute").textContent = t("Unavailable", "不可用");
  }
  worker.onmessage = ({ data }) => {
    if (signal.aborted) return;
    if (!busy || busy.token !== data.token) return failure();
    const { item, spec } = busy;
    busy = null;
    if (item.spec === spec && items.includes(item)) {
      item.error = data.error;
      item.result = data.result;
      item.ms = data.ms;
      if (item === current()) {
        if (item.error)
          message(
            t("Invalid plan or missing evidence.", "计划无效或证据不足。"),
          );
        updateResults();
        branchPanel(view, assets);
        paint();
      }
      compare();
      renderMini();
    }
    queue();
  };
  worker.onerror = failure;
  worker.postMessage({ grid });

  function refresh() {
    const item = current();
    $("#tabs").innerHTML = slots
      .map(
        (key, i) =>
          `<button data-choose="${i}" aria-pressed="${i === active}">${key} · ${labels()[items[i].spec.geometry.kind]}</button>`,
      )
      .join("");
    $("#destination").replaceChildren(
      ...slots.flatMap((s, i) => (i === active ? [] : [new Option(s, i)])),
    );
    $("#undo").disabled = frozen() || !item.past.length;
    $("#redo").disabled = frozen() || !item.future.length;
    for (const id of [
      "restore",
      "duplicate",
      "generate",
      "load-spec",
      "edit-panel",
      "branch-panel",
    ])
      $("#" + id).disabled = frozen();
    view.part = Math.min(view.part, parts(item.spec.geometry).length - 1);
    editPanel(view, assets);
    branchPanel(view, assets);
    updateResults();
    compare();
    paint();
    renderMini();
    queue();
  }
  function updateResults() {
    const { result, spec, ms, error } = current();
    overlay = null;
    $("#compute").textContent =
      slots[active] +
      " · r" +
      spec.revision +
      " · " +
      (spec.mode === "assisted"
        ? t("Assisted", "人工辅助")
        : t("Reference", "参考")) +
      " · " +
      (result
        ? Math.round(ms) + " ms"
        : error || failed
          ? t("Unavailable", "不可用")
          : t("Computing…", "计算中…"));
    $("#projection").getContext("2d").clearRect(0, 0, h, d);
    if (!result) {
      $("#numbers").textContent =
        $("#impact-table").textContent =
        $("#evidence-table").textContent =
          "—";
      return;
    }
    const v = result.volumetry;
    $("#numbers").innerHTML = stats([
      [
        ml(v.retainedMl),
        t("Retained mL", "保留肝 mL") + " · " + pct(v.retainedFraction),
      ],
      [ml(v.removedMl), t("Removed mL", "移除肝 mL")],
      [ml(v.retainedTargetMl), t("Target left mL", "保留侧目标并集 mL")],
    ]);
    resultNotes(result);
  }
  function assign(item, next) {
    next.revision = item.spec.revision + 1;
    if (!Number.isSafeInteger(next.revision)) {
      next.revision = 1;
      next.planId = crypto.randomUUID();
    }
    item.spec = next;
    item.result = null;
    item.error = null;
  }
  function edit(fn) {
    if (frozen()) return;
    const item = current(),
      next = structuredClone(item.spec);
    try {
      fn(next);
      prepare(next, grid);
    } catch (e) {
      message(
        e.message === "unreachable"
          ? t(
              "Review the entire root path first or use the single-edge region.",
              "请先审核完整根路径，或只使用单边几何区。",
            )
          : t(
              "Check the geometry, normal, radii and constraints.",
              "请检查几何参数、法向量、半径或约束。",
            ),
      );
      editPanel(view, assets);
      branchPanel(view, assets);
      return;
    }
    if (JSON.stringify(next) === JSON.stringify(item.spec)) return;
    item.past.push(item.spec);
    item.future = [];
    assign(item, next);
    message("");
    refresh();
  }
  function history(from, to) {
    const item = current();
    if (!item[from].length || frozen()) return;
    item[to].push(item.spec);
    assign(item, structuredClone(item[from].pop()));
    message("");
    refresh();
  }
  $("#undo").onclick = () => history("past", "future");
  $("#redo").onclick = () => history("future", "past");
  $("#restore").onclick = () =>
    edit((next) =>
      Object.assign(next, structuredClone(initial[active]), {
        planId: next.planId,
        revision: next.revision,
      }),
    );
  $("#duplicate").onclick = () => {
    const n = +$("#destination").value,
      previous = items[n],
      clone = structuredClone(current().spec);
    clone.planId = previous.spec.planId;
    previous.past.push(previous.spec);
    previous.future = [];
    active = n;
    view.part = 0;
    assign(previous, clone);
    message("");
    refresh();
  };
  $("#generate").onclick = () => {
    const radii = [...host.querySelectorAll("#grid-search input")].map(
      (input) => input.valueAsNumber,
    );
    const source = current().spec;
    if (
      !source.targetLabelIds.length ||
      radii.some((r) => !Number.isFinite(r) || r <= 0) ||
      new Set(radii).size !== 4
    ) {
      $("#generate-error").textContent = t(
        "Select targets and enter four distinct positive radii.",
        "请选择目标，并输入四个不同的正半径。",
      );
      return;
    }
    $("#generate-error").textContent = "";
    items.forEach((item, i) => {
      const next = structuredClone(source);
      next.planId = item.spec.planId;
      const children = source.targetLabelIds.map((key) => ({
        kind: "sphere",
        pointMm: centers[key - 1],
        radiusMm: radii[i],
      }));
      next.geometry =
        children.length === 1 ? children[0] : { kind: "union", children };
      item.past.push(item.spec);
      item.future = [];
      assign(item, next);
    });
    view.part = 0;
    message("");
    refresh();
  };
  function changeSlot(n) {
    active = n;
    view.part = 0;
    view.root = {};
    message("");
    refresh();
  }
  function goto(p) {
    view.cursor = [...p];
    paint();
    renderMini();
  }
  function select(system, index, step) {
    view.indices[system] = index;
    view.system = system;
    const edge = layers[system].tree.edges[index];
    if (systems.includes(mode)) {
      mode = system;
      $("#layer select").value = system;
    }
    view.cursor = [...edge.kji[step ?? Math.floor(edge.kji.length / 2)]];
    overlay = null;
    editPanel(view, assets);
    branchPanel(view, assets);
    paint();
    renderMini();
  }
  function regionInfo(n, ordinal) {
    if (!(tags[n] & 1)) return t("Outside liver", "肝外");
    const groups = systems.map((s) => {
      const layer = layers[s],
        code = layer.codes[ordinal],
        edge = layer.tree.edges[code - 1];
      const distances = assignment(layer, view.cursor, c.sp);
      const gap =
        distances.length === 2 ? ml(distances[1].mm - distances[0].mm) : "—";
      return `<button data-edge="${s}" ${edge ? "" : "disabled"} value="${code - 1}">${edge?.id || s + " " + unknown()}</button> Δ ${gap} mm`;
    });
    return "S" + ((tags[n] >> 8) & 15) + " · " + groups.join(" · ");
  }
  function paintMap(result) {
    if (!result || !$("#live-map").open) return;
    const ctx = $("#projection").getContext("2d"),
      image = ctx.createImageData(h, d);
    result.map.forEach((i, row) => {
      const tag = tags[row * w + i] | tags[row * w + i + 1];
      const color =
        i === -1
          ? [35, 36, 32]
          : i === -2
            ? [126, 127, 120]
            : tag & 8
              ? [255, 192, 54]
              : tag & 6
                ? [210, 57, 107]
                : [51, 153, 135];
      image.data.set([...color, 255], row * 4);
    });
    ctx.putImageData(image, 0, 0);
    ring(ctx, view.cursor[1], view.cursor[0], 3);
  }
  function paint() {
    const { spec, result } = current(),
      [z, y, x] = view.cursor;
    const n = indexOf(view.cursor, c.shape);
    let ordinal = offsets[z];
    const s = view.system,
      selected = view.indices[s];
    const targetBits = spec.targetLabelIds.reduce(
      (bits, k) => bits | (1 << (k - 1)),
      0,
    );
    const preview = result ? null : prepare(spec, grid).contains;
    const selectedCode = selected + 1;
    const ctx = paintSlice(
      c,
      { image: assets.image, tags, marks },
      z,
      (tag, mark, i, j, index) => {
        if (!(tag & 1)) return 0;
        const r = ordinal++;
        if (mode === "raw") return 0;
        if (mode === "segments")
          return parseInt(palette[((tag >> 8) & 15) - 1].slice(1), 16);
        if (systems.includes(mode)) {
          const code = layers[s].codes[r];
          return code === 0
            ? 0x979692
            : code === selectedCode
              ? 0x1aa897
              : 0x486184;
        }
        const value = result
          ? result.flags[r]
          : Number(preview(z, j, i, tag, layers.PV.codes[r]));
        if (mode === "impact") {
          if (value & 1) return 0xce704b;
          if (!result) return 0;
          if ((value & 10) === 10) return 0x912e74;
          if (value & 2) return 0xdf9242;
          if (value & 8) return 0x406cb6;
          return value & 20 ? 0x999893 : 0x33877e;
        }
        if (frozen() && tag & 16) return 0x7662c5;
        if (mark & targetBits) return 0xffbd28;
        return value & 1 ? 0xe37249 : 0x2a9587;
      },
    );
    if (mode !== "raw") {
      ctx.fillStyle = "#3affe0";
      for (const [k, j, i] of layers[s].tree.edges[selected].kji)
        if (k === z) ctx.fillRect(i - 1, j - 1, 3, 3);
    }
    ring(ctx, x, y, 5);
    let at = offsets[z];
    for (let p = z * slice; p < n; p++) at += tags[p] & 1;
    $("#read-point").innerHTML =
      `KJI [${view.cursor.join(", ")}] · ${regionInfo(n, at)}<br>${t("Δ is the distance gap between the nearest two edges. Geometric assignment only.", "Δ 为最近两条不同图边的距离差，仅表示几何归属。")}`;
    const legend =
      mode === "cut"
        ? [
            ["#2a9587", t("Keep", "保留")],
            ["#e37249", t("Remove", "移除")],
            ["#ffbd28", t("Target", "目标")],
            ...(frozen()
              ? [["#7662c5", t("Retrospective", "回顾性参考")]]
              : []),
          ]
        : mode === "impact"
          ? [
              ["#ce704b", t("Removed", "移除")],
              ["#df9242", "PV"],
              ["#406cb6", "HV"],
              ["#912e74", t("Both", "两者")],
              ["#999893", unknown()],
              ["#33877e", t("Connected", "连通")],
            ]
          : systems.includes(mode)
            ? [
                ["#1aa897", t("Selected", "选中")],
                ["#486184", t("Other", "其他")],
                ["#979692", unknown()],
              ]
            : [];
    $("#slice-key").innerHTML = legend.map((args) => dot(...args)).join("");
    if (!overlay) {
      const events = result?.vesselImpact[s].events || {};
      const crossed = new Set();
      layers[s].tree.edges.forEach((e, i) => {
        if (events[e.id]?.status === "crossing") crossed.add(i);
      });
      const surface = [];
      if (systems.includes(mode)) {
        const codes = layers[s].codes;
        let r = 0;
        const skip = Math.max(
          1,
          Math.ceil(layers[s].counts[selectedCode] / 1600),
        );
        let matched = 0;
        for (let n = 0; n < tags.length; n++)
          if (tags[n] & 1) {
            if (codes[r++] === selectedCode && matched++ % skip === 0)
              surface.push(
                point([Math.floor(n / slice), Math.floor(n / w) % h, n % w]),
              );
          }
      }
      overlay = {
        edges: paths[s],
        index: selected,
        crossed,
        surface,
        point: point(view.cursor),
        cutCloud: (result?.cut || []).map(point),
        cross: Object.values(events).flatMap((e) => e.crossingsKji.map(point)),
      };
    }
    overlay.current = point(view.cursor);
    draw?.({
      system: s,
      spatial: overlay,
      targets: spec.targetLabelIds,
      onPick: (i, step) => select(s, i, step),
      onCut: (i) => goto(result.cut[i].map(Math.round)),
    });
    paintMap(result);
  }
  $("#layer select").onchange = (e) => {
    mode = e.target.value;
    if (systems.includes(mode)) {
      view.system = mode;
      branchPanel(view, assets);
      editPanel(view, assets);
    }
    overlay = null;
    paint();
  };
  wireSlice((k) => goto([k, ...view.cursor.slice(1)]));
  $(".precision .ct canvas").onclick = (e) => {
    const p = pointOnSlice(e, c);
    if (p) goto([view.cursor[0], ...p]);
  };
  $("#live-map").ontoggle = () => paintMap(current().result);
  $("#projection").onclick = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const j = Math.floor(((e.clientX - box.left) * h) / box.width),
      k = Math.floor(((e.clientY - box.top) * d) / box.height);
    const i = current().result?.map[k * h + j];
    if (i >= 0) goto([k, j, i]);
  };

  function compare() {
    const front = comparisons(items);
    const heading = [
      t("Plan", "方案"),
      t("Retained mL", "保留 mL"),
      t("Excl. lesions", "扣病灶后"),
      t("Targets left mL", "保留目标 mL"),
      t("All labels left mL", "保留全部标签 mL"),
      t("PV / HV impact mL", "PV / HV 影响 mL"),
      t("Unknown mL", "未知 mL"),
      t("Constraints", "约束"),
      "Pareto",
    ];
    if (frozen()) heading.push("Dice", "Δ mL");
    const rows = items.map(({ spec, result, comparison }, i) => {
      const name = `<button data-choose="${i}" aria-pressed="${i === active}">${slots[i]} · r${spec.revision}</button>`;
      if (!result) return [name, ...heading.slice(1).map(() => "…")];
      const {
        volumetry: v,
        vesselImpact: r,
        constraintChecks: checks,
      } = result;
      const status = checks.some((x) => x.status === "unmet")
        ? "unmet"
        : checks.some((x) => x.status === "unknown")
          ? "unknown"
          : "met";
      return [
        name,
        ml(v.retainedMl),
        ratio(v.nonTumorFraction),
        ml(v.retainedTargetMl),
        ml(v.retainedLesionUnionMl),
        riskMl(r.PV.atRiskMl) + " / " + riskMl(r.HV.atRiskMl),
        ml(r.unknownEitherMl),
        checks.length ? statusText()[status] : "—",
        front[i] === null
          ? "—"
          : front[i]
            ? t("Front", "前沿")
            : t("Dominated", "受支配"),
        ...(frozen()
          ? [comparison.dice.toFixed(3), ml(comparison.delta * c.unit)]
          : []),
      ];
    });
    $("#compare-results").innerHTML = table(heading, rows);
    const waiting = items.some((i) => !i.result);
    for (const id of ["save-set", "save-csv", "freeze", "print-report"])
      $("#" + id).disabled = waiting;
  }
  const thumbnails = [...host.querySelectorAll(".mini-ct")];
  function renderMini() {
    const z = view.cursor[0];
    items.forEach((item, i) => {
      const ctx = thumbnails[i].getContext("2d", { willReadFrequently: true });
      if (!item.result) {
        ctx.clearRect(0, 0, w, h);
        if (item.spatial !== null) {
          item.spatial = null;
          mini[i]?.({
            spatial: {
              cut: [],
              cross: [],
              point: point(view.cursor),
              current: point(view.cursor),
            },
          });
        }
        return;
      }
      if (!item.spatial)
        item.spatial = {
          cut: item.result.cut.map(point),
          cross: [],
          point: point(view.cursor),
        };
      item.spatial.current = point(view.cursor);
      mini[i]?.({
        spatial: item.spatial,
        onPick: (n) => goto(item.result.cut[n].map(Math.round)),
      });
      ctx.drawImage(
        assets.image,
        (z % c.cols) * w,
        Math.floor(z / c.cols) * h,
        w,
        h,
        0,
        0,
        w,
        h,
      );
      const image = ctx.getImageData(0, 0, w, h);
      let r = offsets[z];
      for (let p = 0; p < slice; p++) {
        const n = z * slice + p;
        if (!(tags[n] & 1)) continue;
        const cut = item.result.flags[r++] & 1;
        const color = marks[n] ? 0xffbf35 : cut ? 0xe37249 : 0x2a9587;
        for (let channel = 0; channel < 3; channel++)
          image.data[4 * p + channel] =
            image.data[4 * p + channel] * 0.3 +
            ((color >> (16 - 8 * channel)) & 255) * 0.7;
      }
      ctx.putImageData(image, 0, 0);
      ring(ctx, view.cursor[2], view.cursor[1], 5);
    });
  }
  $("#freeze").onchange = () => {
    if (frozen()) {
      for (const item of items)
        item.comparison = retrospective(tags, item.result);
      mode = "cut";
      $("#layer select").value = mode;
    } else for (const item of items) delete item.comparison;
    refresh();
  };
  host.addEventListener(
    "click",
    (event) => {
      const b = event.target.closest("button");
      if (!b) return;
      const { choose, label, evidence, edge, jump } = b.dataset;
      if (choose !== undefined) changeSlot(+choose);
      if (label)
        goto(
          centers[label - 1]
            .slice()
            .reverse()
            .map((x, d) => Math.round(x / c.sp[d])),
        );
      if (evidence !== undefined)
        goto(current().result.byTarget[+evidence].evidence.cropKji);
      if (edge) select(edge, +b.value);
      if (jump) {
        const tree = layers[jump].tree;
        const events = current().result.vesselImpact[jump].events;
        const indices = tree.edges.flatMap((e, i) =>
          events[e.id].status === "crossing" ? [i] : [],
        );
        const i =
          indices[(indices.indexOf(view.indices[jump]) + 1) % indices.length];
        select(jump, i);
        goto(events[tree.edges[i].id].crossingsKji[0].map(Math.round));
      }
    },
    { signal },
  );
  $("#save-spec").onclick = () =>
    saveRecord(
      id + "-" + slots[active] + "-r" + current().spec.revision,
      current().spec,
    );
  $("#save-set").onclick = () =>
    saveRecord(id + "-comparison", {
      version: 1,
      caseId: id,
      grid: "teaching",
      clinicalReview: "unreviewed",
      plans: items.map(({ spec }) => spec),
      results: items.map(({ result, comparison }) => {
        const { flags, map, cut, ...report } = result;
        return comparison
          ? {
              ...report,
              retrospective: {
                dice: comparison.dice,
                deltaMl: comparison.delta * c.unit,
              },
            }
          : report;
      }),
    });
  const file = $("#files input");
  $("#load-spec").onclick = () => file.click();
  file.onchange = async () => {
    const [source] = file.files;
    file.value = "";
    if (!source) return;
    const index = active,
      before = items.map((item) => item.spec),
      token = ++editing;
    try {
      const raw = JSON.parse(await source.text());
      if (signal.aborted || token !== editing) return;
      if (
        frozen() ||
        index !== active ||
        items.some((item, i) => item.spec !== before[i])
      )
        throw Error("changed");
      if (raw.plans) {
        if (
          raw.version !== 1 ||
          raw.caseId !== id ||
          !Array.isArray(raw.plans) ||
          raw.plans.length !== slots.length
        )
          throw Error("set");
        const batch = raw.plans.map((value) => create(importPlan(value, grid)));
        if (
          new Set(batch.map((item) => item.spec.planId)).size !== slots.length
        )
          throw Error("duplicates");
        items.splice(0, items.length, ...batch);
      } else {
        const next = importPlan(raw, grid);
        if (
          items.some(
            (item, i) => i !== active && item.spec.planId === next.planId,
          )
        )
          next.planId = crypto.randomUUID();
        items[active] = create(next);
      }
      changeSlot(active);
    } catch {
      if (!signal.aborted)
        message(
          t(
            "Cannot load this plan. Check case, version, hashes, geometry and path reviews.",
            "导入失败，请核对病例、版本、摘要、几何参数与路径审核。",
          ),
        );
    }
  };
  $("#save-csv").onclick = () => {
    const rows = [
      [
        "case",
        "slot",
        "revision",
        "mode",
        "removedMl",
        "retainedMl",
        "nonTumorFraction",
        "retainedTargetMl",
        "retainedLesionUnionMl",
        "observedPVml",
        "observedHVml",
        "unknownEitherMl",
        "retrospectiveDice",
      ],
    ];
    items.forEach(({ spec, result, comparison }, i) => {
      const v = result.volumetry,
        r = result.vesselImpact;
      rows.push([
        id,
        slots[i],
        spec.revision,
        spec.mode,
        v.removedMl,
        v.retainedMl,
        v.nonTumorFraction,
        v.retainedTargetMl,
        v.retainedLesionUnionMl,
        r.PV.atRiskMl ?? "unknown",
        r.HV.atRiskMl ?? "unknown",
        r.unknownEitherMl,
        comparison?.dice ?? "",
      ]);
    });
    const a = document.createElement("a");
    a.download = id + "-comparison.csv";
    a.href = URL.createObjectURL(
      new Blob([rows.map((row) => row.join(",")).join("\r\n")], {
        type: "text/csv",
      }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $("#print-report").onclick = () => window.print();
  refresh();
  host.inert = false;
}
