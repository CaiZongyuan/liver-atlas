import {
  $,
  cases,
  t,
  choose,
  fetchData,
  inflate,
  table,
  dot,
  pct,
  link,
  caseName,
} from "./common.js";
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
import { pointOnSlice, saveRecord } from "./arena.js";
import { planFiles } from "./plan-files.js";
import { surfaceGeometry } from "./plan-spec.js";

const names = () => [
  t("S5–8", "S5–8"),
  t("Plane", "平面"),
  t("Sphere", "球体"),
  t("Bézier", "曲面"),
];
const ml = (v) => v.toFixed(2) + " mL";
const read = (name) => fetchData(name + ".json").then((r) => r.json());
function comparison(plans) {
  return table(
    [
      t("Removal", "移除"),
      t("Retained", "保留"),
      t("Excl. lesions", "扣病灶后"),
      t("Target left", "保留侧病灶"),
      "PV / HV",
    ],
    plans.map((p, i) => [
      names()[i],
      ml(p.retainedMl) + " · " + pct(p.retainedFraction),
      pct(p.nonTumorFraction),
      ml(p.retainedTargetMl),
      p.edges.PV.crossed.length + " / " + p.edges.HV.crossed.length,
    ]),
  );
}
function sampleCut(labels, c, plan) {
  const [d, h, w] = c.shape;
  const result = [];
  const bit = 1 << plan;
  for (let k = 0; k < d; k++)
    for (let j = 0; j < h; j += 2)
      for (let i = 0; i < w; i++) {
        const n = (k * h + j) * w + i;
        if (!(labels[n] & bit)) continue;
        if (
          !(labels[n + 1] & bit) ||
          !(labels[n - 1] & bit) ||
          !(labels[n + w] & bit) ||
          !(labels[n - w] & bit)
        )
          result.push([k, j, i]);
      }
  return result;
}
export async function mountPlanning(slug, id, viewer, signal) {
  const c = cases[id];
  const [d, h, w] = c.shape;
  const map = slug === "resectogram";
  const summary = slug === "synthesis";
  const prefix = "v2/" + id + "-";
  const [scan, report, graph, source, packed, plane, bent, models, regions] =
    await Promise.all([
      loadScan(id),
      read(prefix + "plans"),
      read(prefix + "graph"),
      read(id + "-spatial"),
      inflate(prefix + "plans.bits"),
      map && inflate(prefix + "plane.bits"),
      map && inflate(prefix + "bezier.bits"),
      summary && read(prefix + "models"),
      summary && read(prefix + "regions"),
    ]);
  if (signal.aborted) return;
  const labels = new Uint8Array(packed);
  const { plans } = report;
  let plan = map ? 3 : 1,
    k = c.lesions[0].z,
    j = Math.floor(h / 2),
    i = Math.floor(w / 2),
    label = 0,
    channel = 2,
    mirror = false,
    margin = 5;
  let overlay, cut;
  const point = (p) => worldPoint(p, c.sp, source.center);
  const host = $("#lab");
  host.innerHTML =
    '<div class="flex" id="plans"></div>' +
    viewer() +
    '<div class="keys flex">' +
    dot("#208478", t("Sampled boundary", "采样边界")) +
    dot("#bb1c3d", t("Crossing", "跨界")) +
    dot("#ffcf38", t("Cursor", "选点")) +
    '</div><div id="mapTools"></div>' +
    sliceCanvas(c) +
    '<div class="flex keys">' +
    dot("#329680", t("Retained", "保留")) +
    dot("#ed8549", t("Removed", "移除")) +
    dot("#e7aa13", t("Selected label", "选中标签")) +
    '</div><div id="numbers"></div><div id="targets"></div><div id="detail"></div><div id="summary"></div>';
  const draw = await createViewer($("#lab .scene"), id, "surface", signal);
  if (signal.aborted) return;
  const maps = map
    ? { 1: new Uint16Array(plane), 3: new Uint16Array(bent) }
    : null;
  const size = d * h;
  const uvIndex = () => k * h + j;
  const volume = (k, j, i) => (k * h + j) * w + i;
  const crossing = () =>
    ["PV", "HV"].flatMap((key) => plans[plan].edges[key].crossed);
  function mapView() {
    const data = maps[plan],
      canvas = $("#uv"),
      ctx = canvas.getContext("2d");
    const pixels = ctx.createImageData(h, d);
    for (let n = 0; n < size; n++) {
      const offset = 4 * (mirror ? Math.floor(n / h) * h + h - 1 - (n % h) : n);
      const dist = data[channel * size + n] * report.distanceScaleMm;
      const frac = Math.min(dist / 30, 1);
      const color = data[size + n]
        ? [245 - 200 * frac, 95 + 60 * frac, 60 + 115 * frac]
        : [26, 27, 30];
      pixels.data.set([...color, 255], offset);
    }
    ctx.putImageData(pixels, 0, 0);
    ring(ctx, mirror ? h - 1 - j : j, k, 4);
    const n = uvIndex();
    $("#readout").textContent =
      "KJI [" +
      [k, j, i].join(", ") +
      "] · " +
      (data[size + n]
        ? (data[channel * size + n] * report.distanceScaleMm).toFixed(2) + " mm"
        : t("Outside liver", "肝外"));
  }
  function paint() {
    if (map) {
      i = maps[plan][uvIndex()];
      mapView();
    }
    const ctx = paintSlice(c, scan, k, (tag, mark, x, y, n) => {
      if (mark & (1 << label)) return 0xe7aa13;
      if (!(tag & 1)) return 0;
      if (labels[n] & (1 << plan)) return 0xed8549;
      return 0x329680;
    });
    if (map) {
      ctx.fillStyle = "#ffffff";
      for (let row = 0; row < h; row++)
        ctx.fillRect(maps[plan][k * h + row], row, 1, 1);
    }
    ring(ctx, i, j, 5);
    overlay.current = point([k, j, i]);
    draw?.({
      spatial: overlay,
      onPick: (n) => {
        [k, j, i] = cut[n];
        paint();
      },
    });
  }
  function detail() {
    const p = plans[plan],
      row = p.byLabel[label];
    const m = row.signedMinMm;
    let message =
      t("Label intersection on retained side", "保留侧标签交集") +
      " " +
      ml(row.retainedMl);
    if (m !== null)
      message +=
        " · " +
        t("Signed minimum", "带符号最小距离") +
        " " +
        m.toFixed(2) +
        " mm · " +
        t("Difference from exercise threshold", "与练习阈值之差") +
        " " +
        (m - margin).toFixed(2) +
        " mm";
    if (p.slicerMl)
      message +=
        "<p>Slicer-Liver · " +
        t("Retained", "保留") +
        " " +
        ml(p.slicerMl.retained) +
        " · " +
        t("Unassigned by two seeds", "两种子未分配") +
        " " +
        ml(p.liverMl - p.slicerMl.retained - p.slicerMl.removed) +
        "</p>";
    if (map) {
      const qc = p.uvCheck;
      message +=
        "<p>Slicer-Liver · " +
        qc.samples +
        " " +
        t("in-liver samples", "个肝内采样点") +
        "</p>" +
        table(
          [t("Distance", "距离"), "P95 Δ mm", "Max Δ mm"],
          [t("Lesions", "病灶"), "PV", "HV"].map((v, n) => [
            v,
            qc.p95Mm[n].toFixed(3),
            qc.maxMm[n].toFixed(3),
          ]),
        );
    }
    $("#detail").innerHTML =
      "<p>" +
      message +
      "</p><details><summary>" +
      t("Crossed graph edges", "跨界图边") +
      "</summary>" +
      crossing().join(", ") +
      "</details>";
  }
  function change(value) {
    plan = value;
    const p = plans[plan];
    if (map) {
      cut = [];
      for (let z = 0; z < d; z++)
        for (let y = 0; y < h; y++) {
          const n = z * h + y;
          if (maps[plan][size + n]) cut.push([z, y, maps[plan][n]]);
        }
    } else cut = sampleCut(labels, c, plan);
    const cross = [];
    for (const key of ["PV", "HV"])
      for (const edge of graph[key].tree.edges) {
        if (!p.edges[key].crossed.includes(edge.id)) continue;
        const path = edge.kji;
        for (let n = 1; n < path.length; n++)
          if (
            (labels[volume(...path[n])] ^ labels[volume(...path[n - 1])]) &
            (1 << plan)
          )
            cross.push(point(path[n]));
      }
    overlay = { cut: cut.map(point), cross, point: point([k, j, i]) };
    $("#numbers").innerHTML = stats([
      [ml(p.retainedMl), t("Retained", "保留")],
      [pct(p.retainedFraction), t("Of whole liver", "占全肝")],
      [ml(p.retainedTargetMl), t("Target left", "保留侧病灶")],
      [crossing().length, t("Crossed edges", "跨界边")],
    ]);
    detail();
    paint();
  }
  if (map) {
    $("#mapTools").innerHTML =
      '<div class="flex" id="distance"></div><label><input type="checkbox" id="mirror">' +
      t("Mirror horizontally", "水平镜像") +
      '</label><canvas id="uv" width="' +
      h +
      '" height="' +
      d +
      '" style="width:100%;height:auto;cursor:crosshair" aria-label="Resectogram"></canvas><p id="readout" class="mono"></p><p class="caption">' +
      t(
        "Red 0 mm · blue ≥30 mm · black outside liver. Columns J, rows K.",
        "红色 0 mm · 蓝色 ≥30 mm · 黑色肝外。横轴 J，纵轴 K。",
      ) +
      "</p>";
    choose(
      $("#distance"),
      [
        [2, t("Lesions", "病灶")],
        [3, "PV"],
        [4, "HV"],
      ],
      channel,
      (x) => {
        channel = x;
        mapView();
      },
    );
    $("#mirror").onchange = (e) => {
      mirror = e.target.checked;
      mapView();
    };
    $("#uv").onclick = (e) => {
      const x = Math.floor((e.offsetX * h) / e.target.clientWidth);
      j = mirror ? h - 1 - x : x;
      k = Math.floor((e.offsetY * d) / e.target.clientHeight);
      paint();
    };
  }
  $("#targets").innerHTML =
    "<label>" +
    t("Label", "标签") +
    "<select>" +
    c.lesions
      .map(
        (l, n) =>
          "<option>#" + (n + 1) + " · " + ml(l.n * c.unit) + "</option>",
      )
      .join("") +
    "</select></label><label>" +
    t("Exercise threshold", "练习阈值") +
    '<input type="range" min="0" max="15" value="5"><output>5 mm</output></label>';
  $("#targets select").onchange = (e) => {
    label = e.target.selectedIndex;
    k = c.lesions[label].z;
    detail();
    paint();
  };
  $("#targets input").oninput = (e) => {
    margin = +e.target.value;
    $("#targets output").textContent = margin + " mm";
    detail();
  };
  choose(
    $("#plans"),
    names()
      .map((name, n) => [n, name])
      .filter(([n]) => !map || n === 1 || n === 3),
    plan,
    change,
  );
  wireSlice((value) => {
    k = value;
    paint();
  });
  $("#lab .ct canvas").onclick = (e) => {
    const p = pointOnSlice(e, c);
    if (p) {
      [j, i] = p;
      paint();
    }
  };
  $("#summary").innerHTML =
    comparison(plans) +
    '<p class="caption">' +
    t("Reference liver", "参考全肝") +
    " " +
    ml(plans[0].liverMl) +
    " · " +
    t(
      "Non-tumour percentage excludes the lesion union from both volumes.",
      "扣病灶比例的分子、分母都已扣除肝内病灶并集。",
    ) +
    "</p>";
  planFiles($("#summary"), id, signal, () => ({
    geometry: surfaceGeometry(plans[plan].surface),
    researchConstraints:
      plans[plan].surface.type === "segments"
        ? {}
        : { requestedMarginMm: margin },
  }));
  if (summary) {
    const brief = $("#summary");
    brief.insertAdjacentHTML(
      "afterbegin",
      "<h3>" +
        caseName(id) +
        " · " +
        t("Research review", "研究复核") +
        "</h3>" +
        table(
          ["Auto", "Dice", "HD95 mm", "FP"],
          models.models.map((row, n) => [
            n ? "591" : "008",
            row.dice.toFixed(3),
            row.hd95Mm.toFixed(2),
            row["iou0.1"].fp,
          ]),
        ) +
        table(
          ["System", t("Components", "连通分量"), t("Unknown", "未知区域")],
          ["PV", "HV"].map((key) => [
            key,
            graph[key].tree.components,
            ml(regions.systems[key].unknownMl),
          ]),
        ),
    );
    brief.insertAdjacentHTML(
      "beforeend",
      "<p>" +
        t(
          "Reference simulation. Flow, functional reserve and pathological margins are unknown. Research use only.",
          "参考标签模拟。血流、功能储备、病理切缘均未知。仅供研究教学。",
        ) +
        '</p><button id="printStudy">' +
        t("Print one page", "打印一页总结") +
        '</button> <button id="saveStudy">JSON</button> <a href="' +
        link("review/" + id) +
        '">' +
        t("Case conference", "病例复核") +
        " ↗</a>",
    );
    $("#printStudy").onclick = () => window.print();
    $("#saveStudy").onclick = () =>
      saveRecord(id + "-study", {
        case: id,
        models,
        regions,
        plans,
        selected: plan,
        marginMm: margin,
        mode: "reference",
        dataset: "TCIA CRLM",
        limitations: ["geometric estimates", "unknown perfusion"],
      });
  }
  window.addEventListener(
    "liver:sync",
    (e) => {
      const d = e.detail || {};
      if (
        typeof d.plan === "number" &&
        (!map || d.plan === 1 || d.plan === 3)
      ) {
        for (const b of $("#plans").children)
          b.setAttribute(
            "aria-pressed",
            String(b.dataset.option === String(d.plan)),
          );
        change(d.plan);
      }
      if (
        map &&
        typeof d.channel === "number" &&
        [2, 3, 4].includes(d.channel)
      ) {
        channel = d.channel;
        for (const b of $("#distance").children)
          b.setAttribute(
            "aria-pressed",
            String(b.dataset.option === String(channel)),
          );
        mapView();
      }
    },
    { signal },
  );
  change(plan);
}
