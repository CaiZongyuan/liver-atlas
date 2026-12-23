import {
  $,
  t,
  cases,
  choose,
  table,
  dot,
  inflate,
  fetchData,
} from "./common.js";
import { loadScan, paintSlice, sliceCanvas, wireSlice } from "./conference.js";

export async function mountSplit(id, signal) {
  const c = cases[id];
  const [scan, buffer, report] = await Promise.all([
    loadScan(id, false),
    inflate("v2/" + id + "-split.bits"),
    fetchData("v2/split.json").then((r) => r.json()),
  ]);
  if (signal.aborted) return;
  const mask = new Uint8Array(buffer);
  const row = report.scores[id];
  const area = c.shape[1] * c.shape[2];
  const errors = new Uint32Array(c.shape[0]);
  for (let n = 0; n < mask.length; n++) {
    const tag = scan.tags[n];
    if (tag & 1 && ((tag >> 1) & 3) !== mask[n]) errors[Math.floor(n / area)]++;
  }
  const peak = errors.indexOf(Math.max(...errors));
  let z = peak,
    view = "auto";
  const pv = 0x98413d,
    hv = 0x366b9c,
    unknown = 0xc7a35c;
  $("#lab").innerHTML =
    '<div class="flex" id="splitMode"></div>' +
    sliceCanvas(c) +
    '<div class="keys flex" id="splitKey"></div><div class="flex"><button id="peak">' +
    t("Most disagreements", "分歧最多层") +
    "</button></div>" +
    table(
      [
        t("System", "系统"),
        "Dice",
        "clDice",
        t("Precision", "中心线精度"),
        t("Recall", "中心线召回"),
      ],
      ["PV", "HV"].map((s) => [
        s,
        ...["dice", "clDice", "precision", "recall"].map(
          (k) => row[s][k]?.toFixed(3) ?? "—",
        ),
      ]),
    ) +
    '<p class="caption">' +
    t("Unclassified in reference liver", "参考肝内未分类") +
    " " +
    row.unknownMl.toFixed(2) +
    " mL · 008 + ExtraTrees</p>";
  function paint() {
    $("#splitKey").innerHTML =
      view === "diff"
        ? dot("#ed8549", t("Missed", "漏掉")) +
          dot("#994386", t("Wrong system", "分错系统")) +
          dot("#329680", t("Extra", "多出")) +
          dot("#c7a35c", t("Uncertain", "不确定"))
        : view === "raw"
          ? ""
          : dot("#98413d", "PV") +
            dot("#366b9c", "HV") +
            dot("#c7a35c", t("Unknown", "未知"));
    paintSlice(c, scan, z, (tag, _, x, y, n) => {
      if (view === "raw" || !(tag & 1)) return 0;
      const ref = (tag >> 1) & 3,
        pred = mask[n];
      if (view === "diff") {
        if (pred === 3 || ref === 3) return unknown;
        if (ref === pred) return 0;
        if (!pred) return 0xed8549;
        return !ref ? 0x329680 : 0x994386;
      }
      return [0, pv, hv, unknown][view === "auto" ? pred : ref];
    });
  }
  choose(
    $("#splitMode"),
    [
      ["auto", t("Prediction", "自动预测")],
      ["ref", t("Reference", "参考")],
      ["diff", t("Disagreements", "分歧")],
      ["raw", t("CT only", "灰度")],
    ],
    view,
    (v) => {
      view = v;
      paint();
    },
  );
  $("#peak").onclick = () => {
    z = peak;
    paint();
  };
  wireSlice((k) => {
    z = k;
    paint();
  });
  window.addEventListener(
    "liver:sync",
    (e) => {
      const d = e.detail || {};
      if (d.view && ["auto", "ref", "diff", "raw"].includes(d.view)) {
        view = d.view;
        for (const b of $("#splitMode").children)
          b.setAttribute("aria-pressed", String(b.dataset.option === view));
      }
      if (d.peak) z = peak;
      paint();
    },
    { signal },
  );
  paint();
}
