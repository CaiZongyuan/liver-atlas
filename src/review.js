import { switcher } from "./conference.js";
import {
  $,
  t,
  caseName,
  link,
  cases,
  pct,
  dot,
  inflate,
  choose,
  presetNames,
  practiceSelections,
  presets,
  table,
  icon,
} from "./common.js";
import { analyzeLabels, volumes } from "./review-data.js";
import "./review.css";

const number = (i) => String(i + 1).padStart(2, "0");
const sessions = new Map();
const tasks = () => [
  t(
    "Radiology · Match targets across scans and resolve overlapping labels",
    "影像科 · 核对治疗前后影像，澄清重叠标签",
  ),
  t(
    "Surgery · Account for every target, including intraoperative ultrasound questions",
    "外科 · 逐灶核对处理意图和术中超声待确认点",
  ),
  t(
    "Surgery & radiology · Check inflow, venous outflow and biliary drainage",
    "外科与影像科 · 核对动脉、门静脉供血，静脉回流和胆道引流",
  ),
  t(
    "Oncology · Confirm primary disease, extrahepatic staging and treatment timeline",
    "肿瘤科 · 核对原发灶、肝外分期及系统治疗时间线",
  ),
  t(
    "Liver team · Review functional reserve and treatment-related liver injury",
    "肝病团队 · 复核肝功能储备及治疗相关肝损伤",
  ),
  t(
    "Anesthesia & care team · Review fitness, medications, nutrition and patient goals",
    "麻醉及主诊团队 · 核对耐受性、用药、营养与患者目标",
  ),
];
const statuses = () => [
  t("To review", "待复核"),
  t("Missing data", "需补资料"),
  t("Discussed", "已讨论"),
  t("Not applicable", "不适用"),
];
const selectOptions = (items, k) =>
  items
    .map(
      (v, i) =>
        `<option value="${i}" ${i === k ? "selected" : ""}>${v}</option>`,
    )
    .join("");
const evidence =
  () => `<details class="evidence"><summary>${t("Why these questions matter · Reading list", "为什么要复核这些问题 · 指南与研究")}</summary>
 <p>${t("This exercise uses a single preoperative CT. Compare prior imaging, particularly after systemic therapy. An absent AI mask does not establish that a lesion has disappeared.", "当前练习仅有一次术前 CT。尤其在系统治疗后，需对照既往影像。AI 零覆盖无法证明病灶已经消失。")}</p>
 <a href="https://doi.org/10.1007/s44272-026-00062-6">${t("Chinese CRLM guidelines, 2025 edition", "中国结直肠癌肝转移指南（2025 版）")} ↗</a> · <a href="https://doi.org/10.1016/S1470-2045(23)00572-7">CAMINO ↗</a>
 <p>${t("Assess arterial and portal inflow, hepatic venous drainage and bile drainage in the proposed remnant. This exercise lacks arterial and biliary labels, functional testing and complete staging. A volume alone cannot establish operability.", "需核对保留肝的动脉和门静脉供血、静脉回流与胆汁引流。本练习缺少动脉与胆道标注、功能检查和完整分期。单一体积比例无法判断手术可行性。")}</p>
 <a href="https://doi.org/10.1093/bjs/znad124">${t("European multisocietal consensus", "欧洲多学会共识")} ↗</a> · <a href="https://doi.org/10.1093/bjs/znad233">${t("Innsbruck consensus", "术前肝功能评估共识")} ↗</a> · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9726826/">ERAS ↗</a>
 </details>`;
export function reviewPage(id, viewer) {
  const available = Object.keys(cases).filter((k) => cases[k].whole);
  return `<div class="review"><div class="lessonBar"><a href="${link("course")}">${icon("arrow-left")}${t("All chapters", "全部章节")}</a><div class="flex"><select id="case" aria-label="${t("Case", "病例")}">${available.map((k) => `<option value="${k}" ${k === id ? "selected" : ""}>${caseName(k)}</option>`).join("")}</select><button class="solid" id="printReview" disabled>${t("Print brief", "打印讨论单")}</button></div></div>
 ${switcher(id, "review")}<div class="eyebrow">${t("Case conference exercise", "多学科讨论演练")} · ${caseName(id)}</div><h1>${t("Preoperative review", "术前复核")}</h1>
 <p class="review-intro">${t("Select a reference label. Check the axial CT, then compare a segment-based exercise with the remnant reconstructed from postoperative imaging and/or pathology margins.", "选择一个参考标签，回看轴位 CT，再比较按肝段模拟的保留区与依据术后影像和／或病理切缘回顾性重建的保留区。")}</p>
 <div id="reviewLoading" role="status">${t("Loading case…", "正在载入病例…")}</div>
 <div class="review-body" hidden>
  <div class="review-grid">
   <div class="queue"><div class="between"><h3>${t("Reference labels", "参考标签")}</h3><small id="progress"></small></div><div id="reviewList"></div><p id="union" class="caption"></p></div>
   <div class="review-panel"><div class="between"><h3 id="labelTitle"></h3><div class="flex" id="reviewMode"></div></div>
    <div class="review-views"><div>${viewer()}<small id="view3d"></small></div><div><div class="ct"><canvas></canvas><span>R</span><span>L</span></div><div class="flex" id="sliceLine"><input type="range" id="reviewSlice" aria-label="${t("Slice", "层号")}"><output id="sliceValue"></output><button id="jump">${t("Locate", "定位")}</button></div></div></div>
    <div class="flex keys" id="reviewLegend"></div><div class="review-question"><div id="issue"></div><button id="mark"></button></div>
   </div>
  </div>
  <section class="remnant"><div class="between"><h2>${t("Compare retained regions", "对照保留区")}</h2><label>${t("Simulated removal", "模拟移除")}<select id="reviewPlan"></select></label></div><div id="remnantRows"></div><p id="volumeNote" class="caption"></p></section>
  <section class="discussion"><div class="between"><h2>${t("Prepare the team discussion", "准备多学科讨论单")}</h2><button id="resetReview">${t("Reset this exercise", "重置此练习")}</button></div><p>${t("Changes stay in this tab until refresh. Changing the scenario resets the discussion statuses.", "练习记录仅保留到页面刷新。切换模拟方案时，讨论状态会重置。")}</p><div id="readiness" class="readiness" aria-live="polite"></div><div id="duties"></div>${evidence()}</section>
 </div><div id="reviewPrint"></div></div>`;
}

export async function mountReview(id, signal) {
  const c = cases[id],
    [d, h, w] = c.shape;
  const image = new Image();
  image.src = `./data/${id}.webp`;
  const [volume, marks, viewer] = await Promise.all([
    inflate(`${id}.mask`),
    inflate(`${id}-labels.bits`),
    import("./viewer.js"),
    image.decode(),
  ]);
  if (signal.aborted) return;
  const bits = new Uint16Array(volume),
    labels = new Uint8Array(marks);
  const { rows, union, plannedUnion } = analyzeLabels(bits, labels, c);
  const initial = rows.findIndex((v) => !v.hit);
  const linked = Number(location.hash.split("/")[4]) - 1;
  if (!sessions.has(id))
    sessions.set(id, {
      choice: 2,
      index: Math.max(0, initial),
      checked: new Set(),
      statuses: tasks().map(() => 0),
    });
  const state = sessions.get(id);
  if (rows[linked]) state.index = linked;
  const options = [...presets],
    names = presetNames();
  const previous = practiceSelections.get(id) ?? presets[2];
  if (!options.some((arr) => arr.join() === previous.join())) {
    options.push(previous);
    names.push(
      previous.length
        ? t("Custom", "自选") + " " + previous.map((i) => "S" + i).join(" ")
        : t("None", "不移除"),
    );
  }
  if (state.selection !== undefined && state.selection !== previous.join())
    state.statuses.fill(0);
  state.selection = previous.join();
  state.choice = options.findIndex((arr) => arr.join() === state.selection);
  function syncPlan() {
    practiceSelections.set(id, options[state.choice]);
    state.selection = options[state.choice].join();
  }
  let summary = volumes(c, options[state.choice]);
  const ml = (n) => (n * c.unit).toFixed(2);
  const ctx = $(".review .ct canvas").getContext("2d", {
    willReadFrequently: true,
  });
  ctx.canvas.width = w;
  ctx.canvas.height = h;
  const slider = $("#reviewSlice");
  slider.max = d - 1;
  const draw = await viewer.createViewer(
    $(".review .scene"),
    id,
    "review",
    signal,
  );
  if (signal.aborted) return;
  $("#reviewLoading").remove();
  $(".review-body").hidden = false;
  $("#printReview").disabled = false;
  const modes = [
    ["model", t("AI check", "AI 对照")],
    ["labels", t("Labels", "标签关系")],
    ["vessel", t("Veins", "静脉")],
    ["plan", t("Remnant", "保留区")],
    ["raw", t("CT only", "灰度")],
  ];
  let mode = "model";
  function setMode(next) {
    mode = next;
    choose($("#reviewMode"), modes, mode, setMode);
    paint();
  }
  function paint() {
    const z = +slider.value,
      i = state.index,
      focus = 1 << i,
      removed = options[state.choice];
    draw?.({ focus: i + 1, layer: mode, removed });
    const legends = {
      model: [
        t("Reference only", "仅参考"),
        t("AI only", "仅 AI"),
        t("Overlap", "重合"),
      ],
      labels: [
        t("Selected", "当前标签"),
        t("Other labels", "其他标签"),
        t("Shared voxels", "标签重叠"),
      ],
      vessel: [
        t("Portal", "门静脉"),
        t("Hepatic", "肝静脉"),
        t("Shared with target", "与目标重叠"),
        t("Selected", "当前标签"),
      ],
      plan: [
        t("Reference only", "仅参考区"),
        t("Simulation only", "仅模拟"),
        t("Both retained", "共同保留"),
        t("Selected", "当前标签"),
      ],
      raw: [],
    };
    const colors = ["#ed8a38", "#3dacf0", "#40cf97", "#ffdb38"];
    const nums = colors.map((v) => parseInt(v.slice(1), 16));
    ctx.drawImage(
      image,
      (z % c.cols) * w,
      Math.floor(z / c.cols) * h,
      w,
      h,
      0,
      0,
      w,
      h,
    );
    const im = ctx.getImageData(0, 0, w, h);
    let x0 = w,
      x1 = -1,
      y0 = h,
      y1 = -1;
    for (let j = 0; j < w * h; j++) {
      const n = z * h * w + j,
        m = labels[n],
        v = bits[n],
        selected = !!(m & focus),
        s = (v >> 8) & 15;
      if (selected) {
        const x = j % w,
          y = Math.floor(j / w);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      let k = 0;
      if (mode === "model") k = Number(!!m) + 2 * Number(!!(v & 32));
      if (mode === "labels") k = Number(selected) + 2 * Number(!!(m & ~focus));
      if (mode === "vessel")
        k = selected ? (v & 6 ? 3 : 4) : v & 2 ? 1 : v & 4 ? 2 : 0;
      if (mode === "plan")
        k = selected
          ? 4
          : Number(!!(v & 16)) + 2 * Number(s > 0 && !removed.includes(s));
      if (!k) continue;
      const alpha = mode === "plan" && k !== 4 ? 0.36 : 0.76;
      for (let u = 0; u < 3; u++)
        im.data[4 * j + u] =
          im.data[4 * j + u] * (1 - alpha) +
          ((nums[k - 1] >> (16 - 8 * u)) & 255) * alpha;
    }
    ctx.putImageData(im, 0, 0);
    if (x1 >= 0 && mode !== "raw") {
      ctx.strokeStyle = "white";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(x0 - 4, y0 - 4, x1 - x0 + 9, y1 - y0 + 9);
    }
    $("#sliceValue").textContent = `${z + 1} / ${d}`;
    $("#reviewLegend").innerHTML =
      legends[mode].map((n, k) => dot(colors[k], n)).join("") +
      `<small>${x1 < 0 ? t("Selected label outside this slice", "当前切片无所选标签") : mode === "raw" ? "WW 360 · WL 75" : t("Dashed box · selected label", "虚线框 · 所选标签")}</small>`;
    $("#view3d").textContent = draw
      ? t("3D · ring surrounds selected label", "三维 · 圆圈标出所选标签") +
        (mode === "plan"
          ? t(" · teal marks simulated remnant", " · 青绿为模拟保留区")
          : t(" · reference veins", " · 参考静脉"))
      : "";
  }
  function flag(i) {
    const r = rows[i];
    return [
      !r.hit ? t("No AI overlap", "AI 零覆盖") : "",
      r.overlaps.length ? t("Shared labels", "标签重叠") : "",
      r.portal + r.hepatic ? t("Vein overlap", "静脉交叠") : "",
      r.planned ? t("Reference overlap", "参考区交集") : "",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  function question(i) {
    const a = rows[i];
    const overlaps = a.overlaps.map((o) =>
      t(
        `Labels ${number(i)} and ${number(o.index)} share ${pct(o.fraction)} of the smaller mask. Confirm their identities before counting.`,
        `标签 ${number(i)} 与 ${number(o.index)} 的交集占较小标签的 ${pct(o.fraction)}，计数前需确认是否重复。`,
      ),
    );
    return [
      !a.hit
        ? t(
            "No predicted voxel overlaps this label. Check other phases and earlier scans.",
            "预测与该标注没有交集。请核对其他期相及治疗前影像。",
          )
        : "",
      ...overlaps,
      a.portal + a.hepatic
        ? t(
            `Shared voxels with portal and hepatic labels: ${a.portal} and ${a.hepatic}. Overlap alone cannot establish invasion.`,
            `与门静脉、肝静脉分别有 ${a.portal}、${a.hepatic} 个重合体素。标签交叠无法判定侵犯。`,
          )
        : "",
      a.planned || summary.perLabel[i]
        ? t(
            "Which part falls in the retained region? Clarify the intended management and any additional imaging needed.",
            "哪些部分落在保留区？需核对计划如何处理这一目标，以及还需要哪些影像。",
          )
        : t(
            "Review the margins on adjacent slices and confirm the intended management.",
            "查看相邻层面的轮廓，确认该目标的处理意图。",
          ),
    ]
      .filter(Boolean)
      .join(" ");
  }
  function list() {
    $("#progress").textContent =
      `${state.checked.size} / ${rows.length} ${t("viewed", "已查看")}`;
    $("#reviewList").innerHTML = rows
      .map(
        (r, i) =>
          `<button data-row="${i}" aria-pressed="${state.index === i}"><b>${number(i)}${state.checked.has(i) ? " ✓" : ""}</b><span>${ml(r.n)} mL · AI ${pct(r.hit / r.n)}<small>${flag(i) || t("Inspect boundaries", "复核边界")}</small></span></button>`,
      )
      .join("");
    const selected = $("#reviewList [aria-pressed=true]");
    const strip = $("#reviewList");
    if (strip.scrollWidth > strip.clientWidth)
      strip.scrollLeft +=
        selected.getBoundingClientRect().left -
        strip.getBoundingClientRect().left;
    $("#mark").textContent = state.checked.has(state.index)
      ? t("Undo review", "撤销已查看")
      : t("Mark viewed", "标为已查看");
  }
  function details() {
    const i = state.index,
      r = rows[i];
    $("#labelTitle").textContent = t("Label ", "标签 ") + number(i);
    $("#issue").innerHTML =
      `<b>${t("Overlap with retained regions", "与保留区的交集")}</b><p>${t("Retrospective reference", "回顾性参考区")} ${ml(r.planned)} mL · ${t("Simulation", "模拟")} ${ml(summary.perLabel[i])} mL</p><p>${question(i)}</p><a href="${link(`risk/${id}/${i + 1}`)}">${t("Trace nearby veins", "追踪邻近静脉")} ↗</a>`;
  }
  function select(i) {
    state.index = i;
    list();
    details();
    slider.value = c.lesions[i].z;
    const r = rows[i];
    setMode(
      !r.hit
        ? "model"
        : r.overlaps.length
          ? "labels"
          : r.portal + r.hepatic
            ? "vessel"
            : r.planned
              ? "plan"
              : "model",
    );
  }
  const duplicate = rows.reduce((s, r) => s + r.n, 0) - union;
  $("#union").textContent = t(
    `Label union ${ml(union)} mL. Summing separately would double-count ${ml(duplicate)} mL.`,
    `标签并集 ${ml(union)} mL。直接相加会重复计算 ${ml(duplicate)} mL。`,
  );
  $("#reviewList").onclick = (e) => {
    const button = e.target.closest("button");
    if (button) select(+button.dataset.row);
  };
  $("#mark").onclick = () => {
    if (state.checked.has(state.index)) state.checked.delete(state.index);
    else state.checked.add(state.index);
    list();
    brief();
  };
  $("#jump").onclick = () => {
    slider.value = c.lesions[state.index].z;
    paint();
  };
  slider.oninput = paint;
  function volumesView() {
    const data = [
      [t("Retrospective reference", "回顾性参考区"), c.rem, plannedUnion],
      [names[state.choice], summary.liver, summary.tumor],
    ];
    $("#remnantRows").innerHTML = data
      .map(
        ([name, n, count]) =>
          `<div><b>${name}</b><span class="length"><i style="width:${Math.min(100, (n * 100) / c.liver)}%"></i></span><span>${ml(n)} mL · ${pct(n / c.liver)}</span><span>${t("Label overlap", "标签交集")} ${ml(count)} mL</span></div>`,
      )
      .join("");
    $("#volumeNote").textContent = t(
      `Bars use reference liver volume (${ml(c.liver)} mL). After excluding the union of intrahepatic lesions, the simulation retains ${pct(summary.fraction)}. Overlap describes geometry on the preoperative CT. The scan alone cannot establish postoperative residual disease or function.`,
      `进度条以参考全肝 ${ml(c.liver)} mL 为分母。扣除肝内病灶并集后，模拟保留比例为 ${pct(summary.fraction)}。交集仅描述术前 CT 上的空间关系，不能据此推定术后残留或功能。`,
    );
  }
  function duties() {
    $("#duties").innerHTML = tasks()
      .map(
        (v, i) =>
          `<label>${v}<select data-task="${i}">${selectOptions(statuses(), state.statuses[i])}</select></label>`,
      )
      .join("");
  }
  function readiness() {
    const names = [
      t("Imaging", "影像"),
      t("Targets", "病灶"),
      t("Anatomy", "解剖"),
      t("Treatment", "治疗历史"),
      t("Liver function", "肝功能"),
      t("Team review", "团队讨论"),
    ];
    const pending = state.statuses.filter((x) => x === 0).length,
      missing = state.statuses.filter((x) => x === 1).length;
    const done = state.statuses.filter((x) => x === 2).length,
      total = pending + missing + done;
    const summary = t(
      `${done} of ${total} applicable topics discussed · ${pending} pending · ${missing} missing data`,
      `已讨论 ${done} / ${total} 个适用主题 · ${pending} 项待复核 · ${missing} 项需补资料`,
    );
    const next = state.statuses
      .map((s, i) => (s === 1 ? names[i] : null))
      .filter(Boolean);
    const remaining = rows
      .map((_, i) => (state.checked.has(i) ? null : number(i)))
      .filter(Boolean);
    $("#readiness").innerHTML =
      `<div class="check-summary"><b>${summary}</b><span>${state.checked.size} / ${rows.length} ${t("labels viewed", "个标签已查看")}</span></div>` +
      names
        .map((name, i) => {
          const status = state.statuses[i];
          return `<div class="ready-line ${["pending", "missing", "done", "na"][status]}"><strong>${name}</strong><div class="ready-track"><i style="width:${status === 2 ? 100 : 0}%"></i></div><span>${statuses()[status]}</span></div>`;
        })
        .join("") +
      `<div class="ready-next">${t("Labels to inspect", "待查看标签")} · ${remaining.join(", ") || t("None", "无")}<br>${t("Data requested", "需补资料")} · ${next.join(", ") || t("None marked", "尚未标记")}</div><p class="caption">${t("Only Discussed counts toward progress. Not applicable is excluded. This tracks activity only. Clinical eligibility requires separate assessment.", "只有已讨论计入完成数，不适用项从分母中排除。进度仅反映练习记录，无法判断手术安全性。")}</p>`;
    return summary;
  }
  function brief() {
    const progress = readiness();
    $("#reviewPrint").innerHTML =
      `<h3>${caseName(id)} · ${t("Teaching case conference", "术前讨论演练")}</h3><p>${t("Simulated removal", "模拟移除")} ${names[state.choice]} · ${options[state.choice].map((x) => "S" + x).join(", ")} · ${t("Teaching use only", "仅供教学")}</p>` +
      table(
        [
          t("Label", "标签"),
          "mL",
          t("AI coverage", "AI 覆盖"),
          t("Reference ∩ label", "参考区交集"),
          t("Simulation ∩ label", "模拟交集"),
          t("Check", "复核点"),
        ],
        rows.map((r, i) => [
          number(i) + (state.checked.has(i) ? " ✓" : ""),
          ml(r.n),
          pct(r.hit / r.n),
          ml(r.planned),
          ml(summary.perLabel[i]),
          flag(i),
        ]),
      ) +
      `<p>${$("#union").textContent} ${t("✓ means viewed. The last two volumes are in mL.", "✓ 表示已查看。两列交集体积均为 mL。")}</p><h3>${t("Discussion status", "讨论状态")}</h3><p>${progress}</p>` +
      tasks()
        .map((v, i) => `<p>［${statuses()[state.statuses[i]]}］ ${v}</p>`)
        .join("") +
      `<p>${t("Arterial and biliary labels, functional assessment, staging and longitudinal data are missing.", "缺少动脉及胆道标注、肝功能评估、完整分期及纵向影像。")}</p><p>Simpson et al. · TCIA · CC BY 4.0 · 10.7937/QXK2-QG03</p>`;
  }
  $("#reviewPlan").innerHTML = selectOptions(names, state.choice);
  $("#reviewPlan").onchange = (e) => {
    state.choice = +e.target.value;
    syncPlan();
    state.statuses.fill(0);
    summary = volumes(c, options[state.choice]);
    setMode("plan");
    details();
    volumesView();
    duties();
    brief();
  };
  $("#duties").onchange = (e) => {
    state.statuses[+e.target.dataset.task] = +e.target.value;
    brief();
  };
  $("#resetReview").onclick = () => {
    state.checked.clear();
    state.statuses.fill(0);
    state.choice = 2;
    syncPlan();
    $("#reviewPlan").value = 2;
    summary = volumes(c, presets[2]);
    select(Math.max(0, initial));
    duties();
    volumesView();
    brief();
  };
  $("#printReview").onclick = () => window.print();
  select(state.index);
  volumesView();
  duties();
  brief();
}
