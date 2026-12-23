import {
  $,
  cases,
  choose,
  dot,
  fetchData,
  inflate,
  table,
  t,
} from "./common.js";
import {
  loadScan,
  paintSlice,
  ring,
  sliceCanvas,
  wireSlice,
} from "./conference.js";
import { stats } from "./lab.js";

export function saveRecord(filename, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.download = filename + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function pointOnSlice(event, c) {
  const rect = event.currentTarget.getBoundingClientRect();
  const [, h, w] = c.shape;
  const scale = Math.min(rect.width / w, rect.height / h);
  const x = Math.floor(
    (event.clientX - rect.left - rect.width / 2) / scale + w / 2,
  );
  const y = Math.floor(
    (event.clientY - rect.top - rect.height / 2) / scale + h / 2,
  );
  if (x >= 0 && x < w && y >= 0 && y < h) return [y, x];
}

function grid(c, scan, signal) {
  const [, , w] = c.shape;
  const [dz, dy, dx] = c.sp;
  let k = c.tumor.z,
    bit = 1;
  let [j, i] = c.shape.slice(1).map((n) => Math.floor(n / 2));
  $("#lab").innerHTML =
    '<div class="flex" id="which"></div>' +
    sliceCanvas(c) +
    '<div id="sizes"></div>';
  function draw() {
    let count = 0;
    const ctx = paintSlice(c, scan, k, (v) => {
      if (v & bit) {
        count++;
        return 0x329680;
      }
    });
    ring(ctx, i, j, 4);
    const area = count * dx * dy;
    const value = scan.tags[(k * c.shape[1] + j) * w + i];
    $("#sizes").innerHTML =
      '<p class="mono">[' +
      [k, j, i].join(", ") +
      "] → " +
      Number(!!(value & bit)) +
      "</p>" +
      stats([
        [count, t("Pixels", "本层格数")],
        [area.toFixed(2), t("Area", "面积") + " mm²"],
        [((area * dz) / 1000).toFixed(2), t("Slice", "本层") + " mL"],
        [
          ((bit === 1 ? c.liver : c.target) * c.unit).toFixed(2),
          t("All", "全体") + " mL",
        ],
      ]) +
      '<p class="caption">' +
      t("Slice × row × column", "层距 × 行距 × 列距") +
      " · " +
      c.sp.map((x) => x.toFixed(3)).join(" × ") +
      " mm</p>";
  }
  choose(
    $("#which"),
    [
      [1, t("Liver", "肝脏")],
      [8, t("Lesion union", "病灶并集")],
    ],
    bit,
    (key) => {
      bit = key;
      draw();
    },
  );
  wireSlice((n) => {
    k = n;
    draw();
  });
  $("#lab canvas").onclick = (e) => {
    const p = pointOnSlice(e, c);
    if (p) {
      [j, i] = p;
      draw();
    }
  };
  window.addEventListener(
    "liver:sync",
    (e) => {
      if (e.detail?.bit === 1 || e.detail?.bit === 8) {
        bit = e.detail.bit;
        for (const b of $("#which").children)
          b.setAttribute(
            "aria-pressed",
            String(b.dataset.option === String(bit)),
          );
        draw();
      }
    },
    { signal },
  );
  draw();
}

export async function modelData(id) {
  const path = "v2/" + id + "-models";
  const [data, buffer] = await Promise.all([
    fetchData(path + ".json").then((r) => r.json()),
    inflate(path + ".bits"),
  ]);
  const n = cases[id].shape.reduce((a, b) => a * b);
  if (buffer.byteLength !== 2 * n) throw Error("Model grid");
  return {
    data,
    masks: [new Uint8Array(buffer, 0, n), new Uint8Array(buffer, n, n)],
  };
}

export async function mountArena(slug, id, signal) {
  const c = cases[id];
  const [scan, bundle] = await Promise.all([
    loadScan(id, false),
    slug === "arena" ? modelData(id) : null,
  ]);
  if (signal.aborted) return;
  if (slug === "grid") return grid(c, scan, signal);
  const { data, masks } = bundle;
  const names = ["008", "591"];
  const host = $("#lab");
  host.innerHTML =
    '<div class="flex" id="model"></div>' +
    sliceCanvas(c) +
    '<div class="flex keys">' +
    dot("#329680", t("Shared", "共同")) +
    dot("#ed8549", t("Missed", "漏掉")) +
    dot("#4e9cde", t("Extra", "多出")) +
    '</div><div class="flex" id="threshold"></div><div id="scores"></div><div class="flex" id="errors"></div><div id="edit"></div>';
  let k = data.peak,
    model = 1,
    threshold = "0.1",
    focus = null;
  const edits = [new Set(), new Set()],
    history = [];
  const start = performance.now();
  function paint() {
    const ctx = paintSlice(c, scan, k, (tag, _, x, y, index) => {
      if (model === 2) return;
      const label = masks[model][index];
      const prediction = label && !edits[model].has(label);
      if (tag & 8) return prediction ? 0x329680 : 0xed8549;
      if (prediction) return 0x4e9cde;
    });
    if (focus && focus[0] === k) ring(ctx, focus[2], focus[1]);
  }
  function render() {
    const key = "iou" + threshold;
    $("#scores").innerHTML = table(
      [
        t("Auto", "自动"),
        "Dice",
        t("Hit", "命中"),
        t("Extra", "多报"),
        t("Miss", "漏检"),
        "HD95 mm",
      ],
      data.models.map((m, i) => [
        names[i],
        m.dice.toFixed(3),
        m[key].tp,
        m[key].fp,
        m[key].fn,
        m.hd95Mm?.toFixed(1) ?? "—",
      ]),
    );
    const errors = $("#errors");
    errors.replaceChildren();
    function jump(name, point) {
      const b = document.createElement("button");
      b.textContent = name;
      b.onclick = () => {
        focus = point;
        k = point?.[0] ?? data.peak;
        paint();
      };
      errors.append(b);
    }
    jump(t("Peak difference", "差异最大层"), null);
    const edit = $("#edit");
    edit.replaceChildren();
    if (model !== 2) {
      const row = data.models[model];
      const hits = row[key].matches;
      for (const [name, list, field] of [
        [t("Extra", "多报"), row.candidates, "candidate"],
        [t("Miss", "漏检"), data.targets, "target"],
      ]) {
        list.forEach((item, i) => {
          if (!hits.some((pair) => pair[field] === i + 1))
            jump(name + " " + (i + 1), item.kji);
        });
      }
      let total = 0,
        hit = 0;
      const labels = masks[model];
      for (let n = 0; n < labels.length; n++)
        if (labels[n] && !edits[model].has(labels[n])) {
          total++;
          if (scan.tags[n] & 8) hit++;
        }
      edit.innerHTML =
        "<h3>" +
        t("Reference-guided correction", "参考辅助修正") +
        " · Dice " +
        ((2 * hit) / (c.target + total)).toFixed(3) +
        '</h3><div class="flex"><select aria-label="' +
        t("Candidate", "候选") +
        '">' +
        row.candidates
          .map(
            (item, i) =>
              '<option value="' +
              (i + 1) +
              '">#' +
              (i + 1) +
              " · " +
              (item.voxels * c.unit).toFixed(3) +
              " mL " +
              (edits[model].has(i + 1) ? "×" : "") +
              "</option>",
          )
          .join("") +
        '</select><button id="toggleCandidate">' +
        t("Remove / restore", "移除或恢复") +
        '</button><button id="record">' +
        t("Save edits", "导出修正记录") +
        "</button></div>";
      const select = edit.querySelector("select");
      select.onchange = () => {
        focus = row.candidates[+select.value - 1].kji;
        k = focus[0];
        paint();
      };
      $("#toggleCandidate").onclick = () => {
        const value = +select.value;
        const remove = !edits[model].has(value);
        if (remove) edits[model].add(value);
        else edits[model].delete(value);
        history.push({
          task: names[model],
          candidate: value,
          remove,
          kji: row.candidates[value - 1].kji,
          elapsedMs: Math.round(performance.now() - start),
        });
        select.onchange();
        render();
        $("#edit select").value = value;
      };
      $("#record").onclick = () =>
        saveRecord(id + "-edits", {
          case: id,
          mode: "reference-guided",
          source: data.models.map((m) => m.provenance),
          history,
        });
    }
    paint();
  }
  choose(
    $("#model"),
    [
      [0, "008"],
      [1, "591"],
      [2, t("CT only", "灰度")],
    ],
    model,
    (v) => {
      model = v;
      focus = null;
      render();
    },
  );
  choose(
    $("#threshold"),
    ["0.1", "0.25", "0.5"].map((v) => [v, "IoU ≥ " + v]),
    threshold,
    (v) => {
      threshold = v;
      focus = null;
      render();
    },
  );
  wireSlice((z) => {
    k = z;
    paint();
  });
  window.addEventListener(
    "liver:sync",
    (e) => {
      const d = e.detail || {};
      if (typeof d.model === "number") {
        model = d.model;
        focus = null;
        for (const b of $("#model").children)
          b.setAttribute(
            "aria-pressed",
            String(b.dataset.option === String(model)),
          );
      }
      if (d.threshold && ["0.1", "0.25", "0.5"].includes(String(d.threshold))) {
        threshold = String(d.threshold);
        focus = null;
        for (const b of $("#threshold").children)
          b.setAttribute(
            "aria-pressed",
            String(b.dataset.option === threshold),
          );
      }
      render();
    },
    { signal },
  );
  render();
}
