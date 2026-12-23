import {
  $,
  cases,
  choose,
  fetchData,
  inflate,
  palette,
  t,
  table,
  sum,
} from "./common.js";

export async function loadRegions(id) {
  const c = cases[id];
  const [, h, w] = c.shape;
  const n = h * w * c.shape[0];
  const [report, bytes] = await Promise.all([
    fetchData("v2/" + id + "-regions.json").then((r) => r.json()),
    inflate("v2/" + id + "-regions.bits"),
  ]);
  if (bytes.byteLength !== 3 * n) throw Error("Region grid mismatch");
  const maps = {
    PV: new Uint8Array(bytes, 0, n),
    HV: new Uint8Array(bytes, n, n),
  };
  const test = new Uint8Array(bytes, 2 * n, n);
  const colors = palette.map((color) => parseInt(color.substring(1), 16));
  let view = "edge";
  const ml = (count) => (count * c.unit).toFixed(2);
  function controls(paint) {
    $("#action").innerHTML =
      '<div id="regionMode" class="flex"></div><p class="caption" id="key"></p>';
    const choices = [
      ["edge", t("All edges", "全部图边")],
      ["segments", "S1–S8"],
      ["A", t("Two PV seeds", "双门静脉种子")],
      ["slicer", "Slicer-Liver"],
      ["move", t("Shift A 2 mm", "移动 A 2 mm")],
      ["change", t("Reassigned", "归属改变")],
    ];
    const legend = () => {
      $("#key").textContent =
        view === "edge"
          ? t(
              "Teal marks the selected edge. Grey is unknown. Select tissue to find its edge.",
              "青绿为选中分支，灰色归属未知。点肝内区域可反查图边。",
            )
          : view === "segments"
            ? t("Reference-adjusted Couinaud labels", "参考肝校正的标准肝段")
            : t(
                "PV experiment · Teal A, orange B, grey ties. Red marks reassigned tissue.",
                "门静脉实验 · 青色 A，橙色 B，灰色等距，红色为归属改变。",
              ) +
              " " +
              report.test.edges.join(" / ");
    };
    choose($("#regionMode"), choices, view, (v) => {
      view = v;
      legend();
      paint();
    });
    legend();
  }
  function color(tag, i, system, selected) {
    if (!(tag & 1)) return 0;
    if (view === "segments") return colors[((tag >> 8) & 15) - 1];
    if (view === "edge") {
      const code = maps[system][i];
      return !code ? 0x909090 : code === selected + 1 ? 0x169679 : 0x49628c;
    }
    const flag = test[i];
    if (view === "change")
      return flag & 24
        ? 0x999999
        : Boolean(flag & 1) !== Boolean(flag & 4)
          ? 0xd9413e
          : 0;
    if ((view === "A" && flag & 8) || (view === "move" && flag & 16))
      return 0x999999;
    return flag & { A: 1, slicer: 2, move: 4 }[view] ? 0x169679 : 0xe68b48;
  }
  function describe(system, index) {
    const info = report.systems[system];
    const row = info.byEdgeSegmentMl[index + 1];
    const test = report.test;
    return (
      "<p>" +
      system +
      "-" +
      (index + 1) +
      " · " +
      sum(row).toFixed(2) +
      " mL · " +
      t("Unknown across liver", "全肝未知") +
      " " +
      info.unknownMl.toFixed(2) +
      " mL</p>" +
      table(
        row.map((_, i) => "S" + (i + 1)),
        [row.map((v) => v.toFixed(2))],
      ) +
      "<h3>" +
      t("Two portal seeds", "双门静脉种子") +
      " · " +
      test.edges.join(" / ") +
      "</h3>" +
      table(
        [t("Method", "方法"), "A mL", "B mL", t("Ties", "等距格数")],
        [
          ["A/B", test.plainA, test.ties],
          ["Slicer-Liver", test.slicerA, 0],
          ["+2 mm", test.movedA, test.movedTies],
        ].map(([name, a, ties]) => [name, ml(a), ml(c.liver - a - ties), ties]),
      ) +
      "<p>" +
      t("Disagreement on non-ties", "非等距分歧") +
      " " +
      test.disagreements +
      " / " +
      test.known +
      " · " +
      t("Reassigned", "归属改变") +
      " " +
      ml(test.movedVoxels) +
      " mL</p>"
    );
  }
  function cloud(system, index, point) {
    const points = [];
    const codes = maps[system];
    let count = 0;
    const stride = Math.max(
      1,
      Math.round(
        sum(report.systems[system].byEdgeSegmentMl[index + 1]) / c.unit / 4500,
      ),
    );
    for (let i = 0; i < n; i++)
      if (codes[i] === index + 1 && count++ % stride === 0)
        points.push(
          point([Math.floor(i / (h * w)), Math.floor(i / w) % h, i % w]),
        );
    return points;
  }
  function edgeAt(system, i) {
    if (view === "edge" && maps[system][i]) return maps[system][i] - 1;
  }
  return { color, describe, cloud, controls, edgeAt };
}
