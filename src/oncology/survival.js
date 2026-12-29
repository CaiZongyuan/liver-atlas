import { $, t, link, choose, table, pct } from "../common.js";
import { predict } from "../pedagogy.js";
import { stats } from "../lab.js";

const names = () => ({
  crlm: "CRLM",
  "hcc-tace": "HCC · TACE",
  radiomics: "CRLM Radiomics",
});
const models = () => ({
  clinical: t("Clinical", "临床"),
  imaging: t("Imaging", "影像"),
  combined: t("Combined", "联合"),
});
const units = () => ({
  crlm: t("months", "月"),
  "hcc-tace": t("weeks", "周"),
  radiomics: t("source units", "源表时间单位"),
});
const fmt = (x) => x.toFixed(3);
const interval = (range) => range.map(fmt).join(" – ");

export function guide() {
  return `<h3>${t("Five people at risk", "从五个人开始")}</h3>
  <p>${t("Everyone enters together. At month 2 one person has an event. At month 4 one loses contact, and at month 6 a second event occurs. What remains in the denominator at month 6?", "五个人同时进入观察。第 2 个月有一人发生事件，第 4 个月有一人失访，第 6 个月又有一人发生事件。最后一次计算的分母还剩几人？")}</p>
  <div id="km-example" class="clinical-source"><b>${t("Synthetic example", "合成练习")}</b><label><input type="checkbox" checked>${t("Lose contact at month 4", "第 4 个月失访一人")}</label><div aria-live="polite"></div></div>
  <p>${t("Kaplan–Meier multiplies the conditional probabilities of surviving each event time. A censored patient leaves later risk sets. The patient’s later outcome is unknown. This calculation assumes censoring is independent of event risk under the analysis conditions.", "Kaplan–Meier 把每个事件时点的条件存活概率相乘。发生删失的人退出后续风险集，此后的结局未知。这项估计依赖于分析条件下删失与事件风险独立的假设。")}</p>
  <div id="endpoint"></div>
  <h3>${t("From ranking to absolute risk", "从排序看向绝对风险")}</h3>
  <p>${t("A C-index of 0.6 means the model orders about six in ten comparable pairs correctly, with half credit for ties. Dynamic AUC asks a different question at a selected horizon. The Brier score measures squared probability error. Lower is better. We weight observable outcomes by inverse probabilities of remaining uncensored.", "C 指数为 0.6 表示模型对约六成可比较的患者对排序正确，同分计一半。动态 AUC 在选定时点区分已发生事件和仍在观察且无事件的人。Brier 分数衡量概率的平方误差，越低越好。这里使用未删失概率的倒数加权。")}</p>
  <p>${t("Each person is held out once in five folds. Imputation, scaling, censoring weights and the ridge Cox fit use training data only. Compare models within the same cohort. The 95% intervals resample held-out patients within folds and keep the fitted models fixed.", "五折中每人恰好留出一次。填补、标准化、删失权重和带惩罚的 Cox 拟合只使用训练折。比较时应固定队列。95% 区间来自折内重采样留出患者，保持已拟合模型固定。")}</p>
  ${predict({
    id: "survival",
    prompt: t(
      "The combined model scores higher in one cohort. Does this establish a treatment benefit?",
      "某个队列中联合模型的分数较高，能由此推断治疗获益吗？",
    ),
    options: [
      {
        label: t("Yes, it identifies the better therapy", "可以，据此选择治疗"),
        correct: false,
        feedback: t(
          "The cohort records outcomes under treatment actually received.",
          "队列仅记录实际接受治疗后的结局。",
        ),
      },
      {
        label: t(
          "No, the alternative outcome is unobserved",
          "不能，另一种治疗下的结局未知",
        ),
        correct: true,
        feedback: t(
          "A counterfactual comparison requires a separate design and confounding assumptions.",
          "反事实比较还需要研究设计与混杂控制假设。",
        ),
      },
    ],
  })}
  <p><a href="${link("data-atlas")}">${t("Check feature timing", "核对字段可见时间")}</a> · <a href="https://doi.org/10.1080/01621459.1958.10501452">Kaplan–Meier</a> · <a href="https://doi.org/10.1111/j.2517-6161.1972.tb00899.x">Cox</a> · <a href="https://scikit-survival.readthedocs.io/en/stable/user_guide/evaluating-survival-models.html">IPCW</a></p>`;
}

function evidence(name, group) {
  const a = group.audit;
  if (name === "crlm")
    return [
      t("Recurrence or death after resection", "切除后进展、复发或死亡"),
      t(
        `The composite uses the recorded disease-free interval. ${a.recurrence} had recurrence or progression and ${a.deathWithoutRecurrence} died without recorded recurrence. Early postoperative deaths were excluded by study design. Age, sex and prior chemotherapy are compared with the 008 predicted volume and component count. ${a.emptyPredictions} empty predictions are retained. Exact release times for clinical fields are unverified.`,
        `使用记录中的无病生存时间。${a.recurrence} 人发生进展或复发，${a.deathWithoutRecurrence} 人死亡前未记录复发。原研究排除了术后早期死亡者。临床侧用年龄、性别、术前化疗史，影像侧用 008 自动预测体积和连通域数，保留 ${a.emptyPredictions} 个空预测。临床字段的确切可见时间尚未核实。`,
      ),
      "https://doi.org/10.1038/s41597-024-02981-2",
    ];
  if (name === "hcc-tace")
    return [
      t("Time to progression after TACE", "TACE 后至进展时间"),
      t(
        `The source censors death before progression. Baseline age, sex, Child–Pugh class and AFP are compared with reader 1’s baseline RECIST measurement (${a.missingBaselineSize} missing). At follow-up, ${a.unanimousReadings} of ${a.completeReadings} complete mRECIST reader triples agree. Code meanings and time windows need review. Follow-up readings are excluded from baseline inputs.`,
        `源表将进展前死亡记为删失。临床侧用年龄、性别、Child–Pugh 分级及 AFP，影像侧用读者 1 的基线 RECIST 测量，缺失 ${a.missingBaselineSize} 条。复查时有 ${a.completeReadings} 例具备三位读者的 mRECIST 编码，其中 ${a.unanimousReadings} 例完全一致。编码含义及时间窗待复核。基线预测已排除随访读数。`,
      ),
      "https://doi.org/10.1038/s41597-023-01928-3",
    ];
  return [
    t("Time to recurrence in the released table", "公开附件中的至复发时间"),
    t(
      `The paper describes ${a.paperSample} patients. Its supplement has ${a.releasedRows} unique paired records. This separate analysis uses all released rows, CRS and two largest-lesion shape features. The sample discrepancy and time unit remain unresolved. Compare methods within this table only.`,
      `论文报告 ${a.paperSample} 人，补充材料有 ${a.releasedRows} 个唯一配对编号。本次以全部公开记录独立建模，比较临床风险评分与最大病灶的体积、三维最大径。样本差异及时间单位待核实。仅在这张表内比较方法。`,
    ),
    "https://doi.org/10.1371/journal.pone.0307815",
  ];
}

function chart(canvas, points, index, unit) {
  const ctx = canvas.getContext("2d");
  const x = (n) => 76 + (n * 674) / (points.length - 1),
    y = (v) => 22 + (1 - v) * 250;
  ctx.clearRect(0, 0, 800, 350);
  ctx.font = "22px system-ui";
  ctx.textAlign = "right";
  for (let i = 0; i <= 4; i++) {
    const v = i / 4;
    ctx.fillStyle = "#625f53";
    ctx.fillText(Math.round(v * 100) + "%", 65, y(v) + 7);
    ctx.strokeStyle = "#dedbd2";
    ctx.beginPath();
    ctx.moveTo(x(0), y(v));
    ctx.lineTo(x(points.length - 1), y(v));
    ctx.stroke();
  }
  ctx.textAlign = "center";
  for (let i = 0; i < points.length; i += 6)
    ctx.fillText(Number(points[i].at.toFixed(1)), x(i), 305);
  ctx.fillText(unit, 410, 341);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#217d70";
  ctx.beginPath();
  ctx.moveTo(x(0), y(1));
  points.slice(1).forEach((p, i) => {
    ctx.lineTo(x(i + 1), y(points[i].survival));
    ctx.lineTo(x(i + 1), y(p.survival));
  });
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#b04b2a";
  ctx.beginPath();
  ctx.moveTo(x(index), 22);
  ctx.lineTo(x(index), 272);
  ctx.stroke();
  ctx.fillStyle = "#b04b2a";
  ctx.beginPath();
  ctx.arc(x(index), y(points[index].survival), 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1;
}

export function mount([data]) {
  let cohort = "crlm",
    active = "combined",
    horizon = 1;
  const toggle = $("#km-example input");
  toggle.onchange = () => {
    const n = toggle.checked ? 3 : 4;
    $("#km-example div").textContent =
      `(4 / 5) × (${n - 1} / ${n}) = ${pct((0.8 * (n - 1)) / n)}`;
  };
  toggle.onchange();
  $("#lab").innerHTML =
    `<div id="study-tabs" class="flex"></div><h3 id="event-name"></h3><p id="study-n" class="caption"></p>
    <div class="km"><canvas width="800" height="350" aria-label="Kaplan–Meier"></canvas><label>${t("Follow-up", "随访")}<input id="timepoint" type="range" min="0" max="24" value="12"><output></output></label><div id="at-risk" aria-live="polite"></div></div>
    <small>${t("Event-free Kaplan–Meier estimate sampled at 25 points. Risk set just before the selected time.", "无事件概率曲线取 25 个时点。风险集按所选时点前一刻计算。")}</small>
    <h3>${t("Held-out performance", "折外预测表现")}</h3><div class="flex" id="horizons"></div><div id="scores"></div><div id="calibration"></div>`;
  const input = $("#timepoint");
  function move() {
    const group = data.groups[cohort],
      n = +input.value,
      row = group.curve[n];
    chart($(".km canvas"), group.curve, n, units()[cohort]);
    input.nextElementSibling.textContent =
      Number(row.at.toFixed(2)) + " " + units()[cohort];
    $("#at-risk").innerHTML = stats([
      [pct(row.survival), t("Event-free", "无事件概率")],
      [row.atRisk, t("At risk", "风险集人数")],
      [row.censored, t("Censored so far", "累计删失")],
    ]);
  }
  function compare() {
    const scores = data.groups[cohort].models;
    $("#scores").innerHTML = table(
      [t("Features", "特征"), "C-index", "AUC", "Brier"],
      Object.entries(scores).map(([key, row]) => {
        const m = row.horizons[horizon];
        return [
          `<button data-model="${key}" aria-pressed="${key === active}">${models()[key]}</button>`,
          fmt(row.concordance.value),
          fmt(m.auc.value),
          fmt(m.brier),
        ];
      }),
    );
    const row = scores[active],
      m = row.horizons[horizon];
    $("#calibration").innerHTML =
      `<p class="caption">${models()[active]} · 95% CI<br>C ${interval(row.concordance.ci95)} · AUC ${interval(m.auc.ci95)}<br>Brier ${interval(m.brierCI)} · ${t("C after clipping", "截尾后 C")} ${fmt(row.clippedConcordance)}</p>
      <h3>${t("Calibration · event probability", "校准 · 事件概率")}</h3><div class="risk-bars">${m.calibration.map((p, i) => `<div><small>${["I", "II", "III"][i]} · n=${p.n}</small><div><i style="width:${p.predicted * 100}%"></i><i style="width:${p.observed * 100}%"></i></div><span>${pct(p.predicted)} / ${pct(p.observed)}</span></div>`).join("")}</div>
      <small>${t("Green: predicted. Blue: 1 − KM within each third of the risk ranking.", "绿条为平均预测值，蓝条为组内 1 − KM。按预测风险从低到高等分为三组。")}</small>`;
  }
  function select(name) {
    cohort = name;
    horizon = 1;
    const group = data.groups[name];
    const [title, explanation, url] = evidence(name, group);
    $("#endpoint").innerHTML =
      `<h3>${names()[name]} · ${title}</h3><p>${explanation} <a href="${url}">${t("Data paper", "数据论文")} ↗</a></p>`;
    $("#event-name").textContent = title;
    $("#study-n").textContent =
      `n = ${group.n} · ${t("Events", "事件")} ${group.events} · ${t("Censored", "删失")} ${group.censored}`;
    const options = group.models[active].horizons.map((h, i) => [
      String(i),
      h.at + " " + units()[name],
    ]);
    choose($("#horizons"), options, String(horizon), (value) => {
      horizon = +value;
      compare();
    });
    move();
    compare();
  }
  $("#scores").onclick = (e) => {
    const b = e.target.closest("button");
    if (b) {
      active = b.dataset.model;
      compare();
    }
  };
  input.oninput = move;
  choose($("#study-tabs"), Object.entries(names()), cohort, select);
  select(cohort);
}
