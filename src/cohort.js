import { $, t, table, pct, fetchData, choose } from "./common.js";
import { stats } from "./lab.js";
import { saveRecord } from "./arena.js";

function plot(c, group, volumes, active) {
  const ctx = c.getContext("2d");
  const w = c.width,
    h = c.height;
  ctx.clearRect(0, 0, w, h);
  const max = Math.max(
    1,
    ...group.froc.map((points) => Math.ceil(points[0][1] / group.n)),
  );
  ctx.font = "20px system-ui";
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#ded9ce";
  ctx.fillStyle = "#514d43";
  ctx.textAlign = "right";
  for (let i = 0; i <= 4; i++) {
    const y = 32 + (h - 115) * (1 - i / 4);
    ctx.fillText(i * 25 + "%", 68, y + 6);
    ctx.beginPath();
    ctx.moveTo(78, y);
    ctx.lineTo(w - 30, y);
    ctx.stroke();
  }
  ctx.textAlign = "center";
  for (let i = 0; i <= 4; i++)
    ctx.fillText(((max * i) / 4).toFixed(2), 78 + ((w - 108) * i) / 4, h - 49);
  ctx.fillText(
    t("Unmatched predictions per case", "每例多报数"),
    w / 2,
    h - 10,
  );
  group.froc.forEach((points, model) => {
    const coords = points.map(([tp, fp]) => [
      78 + ((w - 108) * fp) / group.n / max,
      32 + (h - 115) * (1 - tp / group.targets),
    ]);
    ctx.strokeStyle = ctx.fillStyle = model ? "#b14f26" : "#157c70";
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (const [x, y] of coords) ctx.lineTo(x, y);
    ctx.stroke();
    coords.forEach(([x, y], i) => {
      ctx.beginPath();
      ctx.arc(x, y, volumes[i] === active ? 10 : 4, 0, Math.PI * 2);
      ctx.fill();
    });
  });
}

export async function mountCohort(signal) {
  const data = await fetchData("v2/cohort.json").then((r) => r.json());
  if (signal.aborted) return;
  const groups = {
    all: t("All scans", "全部病例"),
    ten: t("Course cases", "教学十例"),
    others: t("Other cases", "其余病例"),
    thin: t("Spacing ≤2 mm", "层距 ≤2 mm"),
    thick: t("Spacing >2 mm", "层距 >2 mm"),
    single: t("One target", "单个参考连通域"),
    multiple: t("Multiple targets", "多个参考连通域"),
  };
  const host = $("#lab");
  host.innerHTML =
    "<label>" +
    t("Group", "分组") +
    '<select id="subset">' +
    Object.entries(groups)
      .map(([k, v]) => '<option value="' + k + '">' + v + "</option>")
      .join("") +
    '</select></label><div id="pairing"></div><div id="iou" class="flex"></div><div id="detection"></div><h3>FROC · IoU ≥ 0.10</h3><p><b style="color:#157c70">008</b> · <b style="color:#b14f26">591</b> · ' +
    t("Component recall", "参考连通域召回率") +
    '</p><canvas width="700" height="390" style="width:100%" id="curve"></canvas><label>' +
    t("Minimum candidate volume", "候选最小体积") +
    '<input id="volume" type="range" min="0" value="0" max="' +
    (data.cutoffsMl.length - 1) +
    '"><output></output></label><div id="sweep"></div><div class="flex"><button id="exportCohort">JSON</button><button id="exportCsv">CSV</button></div>';
  let threshold = "0.1";
  const group = () => data.groups[$("#subset").value];
  const counts = (tp, fp) => [
    tp + " / " + group().targets,
    pct(tp / group().targets),
    (fp / group().n).toFixed(2),
  ];
  const names = ["008", "591"];
  const headings = [
    t("Model", "模型"),
    t("Hits", "命中"),
    t("Recall", "召回率"),
    t("Extra / case", "多报 / 例"),
  ];
  function sweep() {
    const idx = +$("#volume").value;
    const value = data.cutoffsMl[idx];
    $("#lab output").textContent = value + " mL";
    plot($("#curve"), group(), data.cutoffsMl, value);
    $("#sweep").innerHTML = table(
      headings,
      names.map((label, i) => [label, ...counts(...group().froc[i][idx])]),
    );
  }
  function update() {
    const g = group(),
      models = g["iou" + threshold];
    const fields = [
      ["dice", "Dice"],
      ["hd95Mm", "HD95 mm"],
      ["surfaceDice2mm", "SD 2 mm"],
      ["modelSeconds", t("Seconds", "秒")],
      ["vramMiB", "MiB"],
    ];
    const fix = (x) => x.toFixed(3);
    $("#pairing").innerHTML =
      stats([
        [g.n, t("Patients", "病例")],
        [g.targets, t("Targets", "参考连通域")],
        [g.empty.join(" / "), t("Empty 008 / 591", "空预测 008 / 591")],
      ]) +
      table(
        ["", "n", ...names, "Δ [95%]"],
        fields.map(([field, label]) => {
          const row = g[field];
          return row.n
            ? [
                label,
                row.n,
                ...row.means.map(fix),
                fix(row.delta) + " [" + row.paired95.map(fix).join(", ") + "]",
              ]
            : [label, 0, "—", "—", "—"];
        }),
      );
    $("#detection").innerHTML =
      table(
        headings,
        models.map(({ tp, fp }, i) => [names[i], ...counts(tp, fp)]),
      ) +
      table(
        [t("Diameter", "等效直径"), ...names],
        ["≤10 mm", "10–20 mm", ">20 mm"].map((name, i) => [
          name,
          ...models.map((m) => m.sizes[i].join(" / ")),
        ]),
      );
    sweep();
  }
  $("#subset").onchange = update;
  choose(
    $("#iou"),
    ["0.1", "0.25", "0.5"].map((v) => [v, "IoU ≥ " + v]),
    threshold,
    (v) => {
      threshold = v;
      update();
    },
  );
  $("#volume").oninput = sweep;
  $("#exportCohort").onclick = () => saveRecord("cohort", data);
  $("#exportCsv").onclick = () => {
    const rows = ["group,n,model,iou,tp,fp,fn,dice"];
    for (const [key, g] of Object.entries(data.groups))
      for (const limit of ["0.1", "0.25", "0.5"])
        g["iou" + limit].forEach(({ tp, fp, fn }, i) =>
          rows.push(
            [key, g.n, names[i], limit, tp, fp, fn, g.dice.means[i]].join(","),
          ),
        );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([rows.join(String.fromCharCode(10))], { type: "text/csv" }),
    );
    a.download = "cohort.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  window.addEventListener(
    "liver:sync",
    (e) => {
      const d = e.detail || {};
      if (d.subset && groups[d.subset]) {
        $("#subset").value = d.subset;
        update();
      }
    },
    { signal },
  );
  update();
}
