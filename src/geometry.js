import { $, cases, t, choose, fetchData, table, dot } from "./common.js";
import {
  loadScan,
  paintSlice,
  sliceCanvas,
  wireSlice,
  ring,
} from "./conference.js";
import { stats } from "./lab.js";
import { createViewer } from "./viewer.js";
import { worldPoint } from "./spatial-view.js";
import { pointOnSlice } from "./arena.js";

export async function mountGeometry(slug, id, viewer, signal) {
  const c = cases[id];
  const [scan, graphs, source] = await Promise.all([
    loadScan(id),
    fetchData("v2/" + id + "-graph.json").then((r) => r.json()),
    fetchData(id + "-spatial.json").then((r) => r.json()),
  ]);
  if (signal.aborted) return;
  const point = (kji) => worldPoint(kji, c.sp, source.center);
  let system = "PV",
    index = 0,
    step = 0,
    z = 0,
    target = 0,
    pair,
    overlay,
    edges;
  const search = slug === "branches";
  const regions =
    slug === "regions"
      ? await (await import("./regions.js")).loadRegions(id)
      : null;
  if (signal.aborted) return;
  const host = $("#lab");
  host.innerHTML =
    '<div class="flex" id="system"></div><div class="between"><select id="branch" aria-label="' +
    t("Edge", "图边") +
    '"></select><button id="longest">' +
    t("Compare longest path", "对照最长路径") +
    "</button></div>" +
    viewer() +
    '<div class="flex keys">' +
    dot("#087f70", t("Selected edge", "当前图边")) +
    dot("#ffbf36", t("Sample", "采样点")) +
    dot("#c14285", "VMTK") +
    "</div><label>" +
    t("Along edge", "沿图边") +
    '<input id="sample" type="range" min="0"><output id="step"></output></label><div id="metrics"></div><div id="action"></div>' +
    sliceCanvas(c) +
    '<div id="audit"></div>';
  const draw = await createViewer($("#lab .scene"), id, "graph", signal);
  if (signal.aborted) return;
  const active = () => graphs[system].tree.edges[index];
  function paint() {
    const edge = active();
    const [k, j, i] = edge.kji[step];
    $("#step").textContent = step + 1 + " / " + edge.kji.length;
    $("#sample").value = step;
    $("#metrics").innerHTML =
      stats([
        [edge.lengthMm.toFixed(2), t("Length mm", "长度 mm")],
        [edge.radiusMm[step].toFixed(2), t("Radius mm", "半径 mm")],
        [edge.kji.length, t("Samples", "点数")],
      ]) +
      '<p class="caption">' +
      t("Reference graph", "参考图") +
      " · " +
      edge.id +
      " · KJI [" +
      [k, j, i].join(", ") +
      "] " +
      edge.qcFlags
        .map(
          (flag) =>
            ({
              outsideLargestComponent: t("Disconnected", "非最大分量"),
              loop: t("Loop", "环路"),
              singleStep: t("Single step", "单步边"),
            })[flag],
        )
        .join(" · ") +
      "</p>";
    const ctx = paintSlice(c, scan, z, (tag, label, x, y, n) =>
      regions
        ? regions.color(tag, n, system, index)
        : label & (1 << target)
          ? 0xe69d18
          : tag & (system === "PV" ? 2 : 4)
            ? 0x4e9cde
            : 0,
    );
    ctx.fillStyle = "#58ffe5";
    for (const [slice, y, x] of edge.kji)
      if (slice === z) ctx.fillRect(x - 1, y - 1, 3, 3);
    if (z === k) ring(ctx, i, j, 6, "#ffbf36");
    if (pair && z === pair.target[0])
      ring(ctx, pair.target[2], pair.target[1], 5);
    overlay.current = edges[index][step];
    draw?.({ system, spatial: overlay, onPick: select });
  }
  function select(n, s, near) {
    index = n;
    pair = near;
    const edge = active();
    const { tree, vmtk } = graphs[system];
    step = s ?? Math.floor(edge.kji.length / 2);
    z = edge.kji[step][0];
    $("#branch").selectedIndex = n;
    $("#sample").max = edge.kji.length - 1;
    overlay = { index, edges, point: edges[index][step] };
    if (pair) overlay.pair = [point(pair.target), edges[index][step]];
    const start = edges[index][0].distanceTo(edges[index].at(-1));
    let description = stats([
      [tree.components, t("Components", "连通分量")],
      [tree.edges.length, t("Edges", "图边")],
      [tree.cycleRank, t("Cycle rank", "独立环数")],
    ]);
    if (edge.id === vmtk.id) {
      overlay.comparison = vmtk.xyzMm.map((xyz) =>
        point([...xyz].reverse().map((v, d) => v / c.sp[d])),
      );
      description +=
        table(
          [
            t("Method", "方法"),
            t("Length mm", "长度 mm"),
            t("Median radius mm", "半径中位数 mm"),
          ],
          [
            ["Lee", edge.lengthMm.toFixed(2), vmtk.leeRadiusMm.toFixed(2)],
            ["VMTK", vmtk.lengthMm.toFixed(2), vmtk.medianRadiusMm.toFixed(2)],
          ],
        ) +
        "<p>" +
        t("Endpoint distance", "端点直线距离") +
        " " +
        start.toFixed(2) +
        " mm · HD95 " +
        vmtk.hd95Mm.toFixed(2) +
        " mm</p>";
      if (vmtk.lengthMm < start)
        description +=
          "<b>" +
          t(
            "QC failed. VMTK does not span these endpoints.",
            "核验失败。VMTK 路径未跨越这两个端点。",
          ) +
          "</b>";
    }
    $("#audit").innerHTML = regions
      ? regions.describe(system, index)
      : description;
    if (regions) overlay.surface = regions.cloud(system, index, point);
    paint();
  }
  function nearest() {
    const rows = graphs[system].nearest[target];
    const action = $("#action");
    action.innerHTML =
      "<label>" +
      t("Source label", "原始标签") +
      '<select id="target">' +
      c.lesions
        .map(
          (_, i) => "<option>" + String(i + 1).padStart(2, "0") + "</option>",
        )
        .join("") +
      '</select></label><div class="flex" id="near"></div><button id="targetSlice">' +
      t("Go to label point", "查看标签近点") +
      "</button>";
    $("#target").selectedIndex = target;
    $("#target").onchange = (e) => {
      target = e.target.selectedIndex;
      nearest();
    };
    for (const row of rows) {
      const b = document.createElement("button");
      b.textContent =
        graphs[system].tree.edges[row.edge].id +
        " · " +
        row.distanceMm.toFixed(2) +
        " mm";
      b.onclick = () => select(row.edge, row.step, row);
      $("#near").append(b);
    }
    $("#targetSlice").onclick = () => {
      if (!pair) select(rows[0].edge, rows[0].step, rows[0]);
      z = pair.target[0];
      paint();
    };
    select(rows[0].edge, rows[0].step, rows[0]);
  }
  function longest() {
    select(
      graphs[system].tree.edges.findIndex(
        (e) => e.id === graphs[system].vmtk.id,
      ),
    );
  }
  function switchSystem(value) {
    system = value;
    const group = graphs[system].tree.edges;
    edges = group.map((edge) => edge.kji.map(point));
    $("#branch").replaceChildren(
      ...group.map(
        (e) => new Option(e.id + " · " + e.lengthMm.toFixed(1) + " mm"),
      ),
    );
    if (search) nearest();
    else longest();
  }
  choose(
    $("#system"),
    [
      ["PV", t("Portal", "门静脉")],
      ["HV", t("Hepatic", "肝静脉")],
    ],
    system,
    switchSystem,
  );
  $("#branch").onchange = (e) => select(e.target.selectedIndex);
  $("#longest").onclick = longest;
  $("#sample").oninput = (e) => {
    step = +e.target.value;
    z = active().kji[step][0];
    paint();
  };
  wireSlice((slice) => {
    z = slice;
    paint();
  });
  $("#lab .ct canvas").onclick = (e) => {
    const p = pointOnSlice(e, c);
    if (!p) return;
    if (regions) {
      const edge = regions.edgeAt(
        system,
        (z * c.shape[1] + p[0]) * c.shape[2] + p[1],
      );
      if (edge !== undefined) {
        const path = graphs[system].tree.edges[edge].kji;
        const closest = path.reduce(
          (best, q, i) =>
            Math.abs(q[0] - z) < Math.abs(path[best][0] - z) ? i : best,
          0,
        );
        const slice = z;
        select(edge, closest);
        z = slice;
        paint();
        return;
      }
    }
    let best = Infinity,
      match;
    graphs[system].tree.edges.forEach((edge, n) =>
      edge.kji.forEach(([k, j, i], s) => {
        if (k !== z) return;
        const distance = Math.hypot((p[0] - j) * c.sp[1], (p[1] - i) * c.sp[2]);
        if (distance < best) {
          best = distance;
          match = [n, s];
        }
      }),
    );
    if (match && best <= 8) select(...match);
  };
  if (regions) regions.controls(paint);
  window.addEventListener(
    "liver:sync",
    (e) => {
      const d = e.detail || {};
      if (d.system === "PV" || d.system === "HV") {
        for (const b of $("#system").children)
          b.setAttribute("aria-pressed", String(b.dataset.option === d.system));
        switchSystem(d.system);
      }
      if (d.longest) longest();
    },
    { signal },
  );
  switchSystem(system);
}
