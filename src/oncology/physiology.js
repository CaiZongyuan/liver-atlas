import { $, t, choose, link, colors, dot } from "../common.js";
import { createViewer } from "../viewer.js";
import { glossary, readings } from "./glossary.js";
import { albi } from "./albi.js";

const stages = () => ({
  diagnosis: t("Diagnosis", "诊断"),
  imaging: t("CT", "影像"),
  systemic: t("Systemic therapy", "全身治疗"),
  tace: "TACE",
  review: t("Restaging", "复查"),
  resection: t("Resection", "切除"),
  postop: t("Post-op", "术后"),
  followup: t("Follow-up", "随访"),
});
function observation(disease, stage) {
  const notes = {
    diagnosis: t(
      "Set diagnosis as day zero. Lesion size and laboratory values have not yet been recorded.",
      "把诊断日定为第 0 天。病灶大小与化验结果尚未记录。",
    ),
    imaging: t(
      "Record the baseline scan, the measurement method and the lab units.",
      "记录首次扫描、径线量法和化验单位，作为复查时的参照。",
    ),
    systemic: t(
      "An exposure is recorded. No new CT or lab result is available at this visit.",
      "这一站记录了治疗暴露，没有新的 CT 或化验结果。",
    ),
    tace: t(
      "The procedure is recorded. Assessment of viable tumour requires a subsequent contrast study.",
      "已记录栓塞操作，后续需用增强影像评估肿瘤存活部分。",
    ),
    review:
      disease === "CRLM"
        ? t(
            "Diameter fell by 13 mm. Albumin fell by 8 g/L and bilirubin rose by 15 µmol/L. Check the score alongside the scan.",
            "直径减少 13 mm。白蛋白下降 8 g/L，总胆红素上升 15 µmol/L。把化验变化与 CT 分开读。",
          )
        : t(
            "Only the overall diameter is available. Viable enhancing diameter and new lesions remain unknown.",
            "此处只有肿瘤总径，存活强化部分的径线和新发病灶情况均未知。",
          ),
    resection: t(
      "Surgery marks a new time origin. Pathology and recovery data are still pending.",
      "手术成为新的时间起点。病理结果和术后恢复情况待确认。",
    ),
    postop: t(
      "Day 5 after surgery. Assessing postoperative liver failure also requires INR and clinical context.",
      "术后第 5 天。判定术后肝衰竭仍需 INR 和临床背景。",
    ),
    followup:
      disease === "HCC"
        ? t(
            "Total bilirubin is missing. The previous result belongs to a different time.",
            "本次缺少总胆红素。上次结果属于另一个时点。",
          )
        : t(
            "A lab result is available. Recurrence status requires separate follow-up evidence.",
            "本次记录了化验结果，复发状态仍需独立随访证据。",
          ),
  };
  return notes[stage];
}

function field(id, label, units) {
  return `<div><label for="${id}">${label}</label><div class="unit-input"><input type="number" inputmode="decimal" step="any" id="${id}" placeholder="—"><select id="${id}-unit" aria-label="${label} ${t("unit", "单位")}">${units.map((u) => `<option>${u}</option>`).join("")}</select></div></div>`;
}

export async function mount([data], viewer, signal) {
  const host = $("#lab");
  const dictionary = glossary();
  const organs = [
    ["liver", t("Liver", "肝脏")],
    ["pv", t("Portal", "门静脉")],
    ["hv", t("Hepatic veins", "肝静脉")],
    ["tumor", t("Lesions", "病灶")],
  ];
  let disease = "CRLM",
    selected = 3,
    focus = "liver",
    draw;
  $("#timeline").innerHTML =
    `<div class="between"><b>${t("Synthetic timeline", "合成时间线")}</b><div class="flex" id="disease"></div></div><div id="visits"></div><div id="visit-note" aria-live="polite"></div>`;
  host.innerHTML = `<div class="between"><h3>ALBI</h3><button id="reset-labs">${t("Restore visit", "恢复本次化验")}</button></div><p class="caption" id="visit-title"></p>
    <div class="lab-values">${field("albumin", t("Albumin", "白蛋白"), ["g/L", "g/dL"])}${field("bilirubin", t("Total bilirubin", "总胆红素"), ["µmol/L", "mg/dL"])}</div>
    <div class="albi-result" id="albi-score" aria-live="polite"></div>
    <div class="between"><h3>${t("Anatomical reference", "解剖定位")}</h3><a href="${link("risk/case01/1")}">${t("Trace vessels", "追踪血管")} ↗</a></div>
    <div id="physiology-model">${viewer()}</div><div class="flex organ-picks"></div>
    <small>${t("Public CRLM Case 01 for orientation. The synthetic values have no patient link.", "模型取自公开 CRLM 病例 01，仅作定位。合成指标独立于这例 CT。")}</small>
    <div class="between"><h3>${t("Marker glossary", "指标词典")}</h3><select id="marker" aria-label="${t("Marker", "指标")}">${dictionary.map(([key], n) => `<option value="${n}">${key}</option>`).join("")}</select></div><div id="marker-note"></div>`;
  const timeline = $("#timeline");
  const anchor = timeline.previousElementSibling;
  const narrow = window.matchMedia("(max-width: 820px)");
  function placeTimeline() {
    if (narrow.matches) host.prepend(timeline);
    else anchor.after(timeline);
  }
  narrow.addEventListener("change", placeTimeline, { signal });
  placeTimeline();
  function showOrgan(key) {
    focus = key;
    draw?.({
      opacity: key === "liver" ? 0.45 : 0.14,
      hidden: organs
        .map(([k]) => k)
        .filter((k) => k !== "liver" && key !== "liver" && k !== key),
    });
    choose(
      $(".organ-picks"),
      organs.map(([k, name]) => [k, dot(colors[k], name)]),
      key,
      showOrgan,
    );
  }
  function explain() {
    const [, name, description, source, organ] =
      dictionary[$("#marker").selectedIndex];
    $("#marker-note").innerHTML =
      `<b>${name}</b><p>${description} <a href="${readings[source]}" target="_blank" rel="noopener">${source} ↗</a></p>`;
    showOrgan(organ);
  }
  $("#marker").onchange = explain;
  const standard = { albumin: 10, bilirubin: 17.1 };
  const read = (id) =>
    $("#" + id).value === "" ? null : $("#" + id).valueAsNumber;
  function score() {
    const output = $("#albi-score");
    try {
      const result = albi(
        read("albumin"),
        read("bilirubin"),
        $("#albumin-unit").value,
        $("#bilirubin-unit").value,
      );
      if (!result) {
        output.textContent = t(
          "Missing measurement · score unavailable",
          "化验值缺失，评分未知",
        );
        return;
      }
      const grade =
        disease === "HCC"
          ? t("HCC grade ", "HCC 分级 ") + result.grade
          : t("Formula practice · CRLM", "CRLM · 仅演示公式");
      output.innerHTML = `<div class="between"><strong>${result.score.toFixed(3)}</strong><span>${grade}</span></div><small>0.66 × log₁₀(TBil) − 0.085 × ALB · ${t("original units", "按标准单位计算")}</small>`;
    } catch {
      output.textContent = t(
        "Both measurements must be positive finite numbers.",
        "两项化验值均须为大于零的有限数。",
      );
    }
  }
  for (const id of ["albumin", "bilirubin"]) {
    const input = $("#" + id),
      units = $("#" + id + "-unit");
    input.oninput = score;
    units.onchange = () => {
      if (read(id) != null)
        input.value = Number(
          (units.selectedIndex
            ? read(id) / standard[id]
            : read(id) * standard[id]
          ).toPrecision(12),
        );
      score();
    };
  }
  function visit(n) {
    selected = n;
    const timeline = data.cases[disease];
    const current = timeline[n],
      names = stages();
    const display = (v, u) => (v === null ? "—" : v + " " + u);
    $("#visits").innerHTML = timeline
      .map(
        (v, i) =>
          `<button aria-pressed="${i === selected}" data-step-index="${i}"><small>D${v.day}</small>${names[v.stage]}</button>`,
      )
      .join("");
    $("#visit-note").innerHTML =
      `<div class="visit-values"><span>${t("Diameter", "直径")} <b>${display(current.diameterMm, "mm")}</b></span><span>ALB <b>${display(current.albuminGL, "g/L")}</b></span><span>TBil <b>${display(current.bilirubinUmolL, "µmol/L")}</b></span></div><p>${observation(disease, current.stage)}</p>`;
    $("#visit-title").textContent =
      `${disease} · D${current.day} · ${names[current.stage]}`;
    $("#albumin-unit").selectedIndex = $("#bilirubin-unit").selectedIndex = 0;
    $("#albumin").value = current.albuminGL ?? "";
    $("#bilirubin").value = current.bilirubinUmolL ?? "";
    score();
  }
  $("#reset-labs").onclick = () => visit(selected);
  $("#visits").onclick = (e) => {
    const b = e.target.closest("button");
    if (b) visit(+b.dataset.stepIndex);
  };
  choose(
    $("#disease"),
    [
      ["CRLM", "CRLM"],
      ["HCC", "HCC"],
    ],
    disease,
    (key) => {
      disease = key;
      visit(3);
    },
  );
  visit(selected);
  explain();
  draw = await createViewer(
    $("#physiology-model .scene"),
    "case01",
    "reconstruct",
    signal,
  );
  if (!signal.aborted) showOrgan(focus);
}
