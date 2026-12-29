import { $, t, choose, pct } from "../common.js";
import { stats } from "../lab.js";

function dictionary() {
  return {
    age: [
      t("Age", "年龄"),
      t(
        "Years at surgery for CRLM, at diagnosis for HCC.",
        "单位为岁。CRLM 记录手术时年龄，HCC 记录诊断时年龄。",
      ),
    ],
    chemo_before_liver_resection: [
      t("Prior chemotherapy", "肝切除前化疗"),
      t(
        "A yes/no history. Timing, cycle doses and toxicity cannot be reconstructed.",
        "记录是否接受过化疗。具体时点、周期剂量与毒性无法从该字段推算。",
      ),
    ],
    clinrisk_score: [
      t("Clinical risk score", "临床风险评分"),
      t(
        "The dictionary defines 0–5 as scores and −999 as unavailable. Do not include the sentinel in a mean.",
        "字典将 0–5 定义为评分，−999 代表不可用。计算均值时应排除这个占位值。",
      ),
    ],
    necrosis_percent: [
      t("Necrosis", "坏死比例"),
      t(
        "Resection pathology. Even a fully recorded result would come too late for a preoperative prediction.",
        "来自切除病理。即便记录完整，术前预测时也无法取得。",
      ),
    ],
    total_response_percent: [
      t("Total response", "总反应比例"),
      t(
        "Pathology after resection. The workbook stores fractional values and uses −999 for unavailable results.",
        "来自切除后病理。源表按小数保存比例，部分记录用 −999 表示不可用。",
      ),
    ],
    progression_or_recurrence: [
      t("Any recurrence", "进展或复发"),
      t(
        "A follow-up event indicator. Analyse it together with times and censoring rules.",
        "随访事件标志。分析时需同时核对时间和删失规则。",
      ),
    ],
    months_to_DFS_progression: [
      t("Disease-free interval", "无病生存时间"),
      t(
        "Months. Audit recurrence and vital status separately before choosing a composite endpoint.",
        "单位为月。定义复合终点前要分别核对复发与生存状态。",
      ),
    ],
    overall_survival_months: [
      t("Overall survival", "总生存时间"),
      t(
        "Months. The surgical cohort selection limits early mortality analysis.",
        "单位为月。队列的手术入组条件限制了早期死亡风险分析。",
      ),
    ],
    CPS: [
      t("Child–Pugh class", "Child–Pugh 分级"),
      t(
        "A, B or C. A recorded class does not provide individual laboratory results.",
        "记录为 A、B、C。无法据此还原每一项化验结果。",
      ),
    ],
    Tr_Size: [
      t("Tumour size", "肿瘤大小"),
      t(
        "The source unit is cm. An empty size is unknown.",
        "源表单位为 cm，空白表示未知。",
      ),
    ],
    AFP: [
      t("AFP", "甲胎蛋白"),
      t(
        "ng/mL. A baseline marker needs a date before use in a time-dependent analysis.",
        "单位为 ng/mL。用于纵向分析前需要核实采样时点。",
      ),
    ],
    chemotherapy: [
      t("TACE treatment", "TACE 药物信息"),
      t(
        "Regimen descriptions. The string NA is missing. Numeric dose histories are unavailable.",
        "记录治疗药物描述。NA 视为缺失，无法还原逐周期剂量。",
      ),
    ],
    Interval_FU: [
      t("Follow-up interval", "复查间隔"),
      t(
        "Weeks from baseline CT to follow-up CT. A nonpositive gap needs review.",
        "单位为周，起点是基线 CT，终点是复查 CT。非正间隔须核查。",
      ),
    ],
    "1_mRECIST": [
      t("mRECIST · reader 1", "mRECIST · 读者 1"),
      t(
        "The response label requires a follow-up image. It is an outcome, unavailable at baseline.",
        "疗效标签需要复查影像，属于基线之后才得到的结局。",
      ),
    ],
    "3_mRECIST": [
      t("mRECIST · reader 3", "mRECIST · 读者 3"),
      t(
        "Different readers may have different coverage. Use paired observations to compare readings.",
        "读者之间的记录覆盖率有差异，比较时需要按患者配对。",
      ),
    ],
    TTP: [
      t("Time to progression", "至进展时间"),
      t(
        "Weeks. The accompanying indicator distinguishes progression from censoring. A treatment switch can censor observation.",
        "单位为周。结合进展标志区分事件和删失，治疗方式发生改变也可能导致删失。",
      ),
    ],
    OS: [
      t("Overall survival", "总生存时间"),
      t(
        "Weeks. The companion field codes death as 1, alive or lost to follow-up as 0.",
        "单位为周。配套字段中 1 表示死亡，0 包含仍生存和失访。",
      ),
    ],
  };
}

function cutoffLab() {
  const events = [
    [t("Baseline CT", "基线 CT"), -36, -30],
    [t("Bilirubin", "胆红素"), -3, 2],
    [t("Pathology", "切除病理"), 0, 48],
    [t("Outside report", "外院报告"), -24, null],
  ];
  $("#cutoff").innerHTML =
    `<label>${t("Cutoff relative to surgery", "相对手术的截止时间")}<input type="range" min="-48" max="72" value="-1" step="1"><output></output></label><div id="known"></div>`;
  const input = $("#cutoff input");
  const hours = (v) => (v == null ? "—" : (v > 0 ? "+" : "") + v + " h");
  input.oninput = () => {
    const now = input.valueAsNumber;
    $("#cutoff output").textContent = hours(now);
    $("#known").innerHTML =
      `<div><b>${t("Event", "事件")}</b><b>${t("Sample", "取得")}</b><b>${t("Released", "可见")}</b><b>${t("Status", "状态")}</b></div>` +
      events
        .map(([name, collected, available]) => {
          const ready = available != null && available <= now;
          const label =
            available == null
              ? t("Unknown", "未知")
              : ready
                ? t("Visible", "可见")
                : collected <= now
                  ? t("Pending", "待报告")
                  : t("Future", "未来");
          return `<div><span>${name}</span><span>${hours(collected)}</span><span>${hours(available)}</span><strong class="${ready ? "visible" : ""}">${label}</strong></div>`;
        })
        .join("");
  };
  input.oninput();
}

function story(data) {
  const { intervals, pilot, fields, flow } = data;
  const crlm = data.dataset === "crlm";
  const body = crlm
    ? t(
        `${data.audited} surgical cases passed source SEG and native mask checks. The cohort excluded deaths within 90 days. It supports a retrospective study of recurrence among selected patients, with limited evidence about early postoperative mortality.`,
        `${data.audited} 例手术病例通过源 SEG 和原图掩膜核对。入组时排除了术后 90 天内死亡者。这组资料适合研究入选患者的复发，早期术后死亡风险存在选择偏倚。`,
      )
    : t(
        `Of ${flow.matched} linked records, ${fields.Interval_FU.observed} have a positive follow-up interval. Comparing clinical weeks × 7 with the gap between distinct imaging dates, ${intervals.agree} agree within one day and ${intervals.discordant} differ by more. These discrepancies require review before time-dependent analysis.`,
        `${flow.matched} 条配对记录中，${fields.Interval_FU.observed} 条复查间隔为正。把临床周数乘 7 与影像日期差对照，${intervals.agree} 条相差不超过 1 天，另有 ${intervals.discordant} 条超过 1 天。后者进入时间相关分析前需要复核。`,
      );
  const qc = crlm
    ? t(
        "The published remnant was reconstructed retrospectively. Keep it out of preoperative predictors.",
        "公开保留区来自术后回顾性重建，应排除在术前模型输入之外。",
      )
    : t(
        `The ${pilot.reviewed}-case pilot found ${pilot.ctSlices} CT slices across ${pilot.acquisitions} acquisitions. Of ${pilot.frames} baseline SEG frames, ${pilot.multiple} cite multiple images, ${pilot.single} cite one and ${pilot.missing} lack references. In ${pilot.foreignFrameCases} case the coordinate frame also differs. Contrast phases remain unconfirmed. There are no verified follow-up contours in this pilot.`,
        `首批 ${pilot.reviewed} 例的 ${pilot.ctSlices} 张 CT 分属 ${pilot.acquisitions} 组采集。${pilot.frames} 个基线分割帧中，${pilot.multiple} 个引用多张图，${pilot.single} 个仅引用一张，${pilot.missing} 个没有引用。另有 ${pilot.foreignFrameCases} 例坐标参考系不一致。增强相位仍待确认，首批病例缺少已核实的随访轮廓。`,
      );
  $("#dataset-story").innerHTML =
    `<div class="clinical-source"><b>${crlm ? "TCIA CRLM" : "HCC-TACE-Seg"} · ${t("Measured", "项目实测")}</b><p>${body}</p><p>${qc}</p><a href="https://www.cancerimagingarchive.net/collection/${crlm ? "colorectal-liver-metastases" : "hcc-tace-seg"}/" target="_blank" rel="noopener">${t("Clinical table and dictionary", "临床表与数据字典")} ↗</a></div>`;
}

export function mount(datasets) {
  const info = dictionary();
  $("#lab").innerHTML =
    `<div id="cohorts" class="flex"></div><div id="flow"></div><div class="between"><h3>${t("Field coverage", "字段覆盖")}</h3><label><input id="missing" type="checkbox">${t("Gaps only", "只看缺口")}</label></div>
    <div id="field-rows"></div><div id="field-info" aria-live="polite"></div><h3>${t("Age distribution · patients", "年龄分布 · 人数")}</h3><div id="ages"></div><p id="age-note" class="caption"></p>`;
  function load(key) {
    const data = datasets.find((d) => d.dataset === key);
    const { flow, ageBands, fields } = data;
    const n = flow.matched;
    story(data);
    $("#flow").innerHTML =
      stats([
        [flow.clinicalRows, t("Clinical rows", "临床记录")],
        [flow.imagingPatients, t("Imaging patients", "影像患者")],
        [n, t("Unique matches", "一对一匹配")],
      ]) +
      `<p class="caption">${t("Duplicate rows", "重复行")} ${flow.duplicateRows} · ${t("Unpaired rows", "未配对行")} ${flow.imagingOnly + flow.clinicalOnly + flow.missingKeys} · CT ${data.ctSeries} / SEG ${data.segSeries} ${t("series", "序列")}</p>`;
    let active = key === "crlm" ? "clinrisk_score" : "Interval_FU";
    const gaps = $("#missing");
    function select(code) {
      active = code;
      $("#field-rows")
        .querySelectorAll("button")
        .forEach((b) =>
          b.setAttribute("aria-pressed", b.dataset.code === code),
        );
      const row = fields[code];
      $("#field-info").innerHTML =
        `<b>${info[code][0]} · ${pct(row.observed / n)}</b><p>${info[code][1]}</p><small>${t("Missing", "空白或 NA")} ${row.missing} · −999 × ${row.sentinel} · ${t("Invalid", "无效")} ${row.invalid}</small>`;
    }
    function bars() {
      const visible = Object.keys(fields).filter(
        (k) => !gaps.checked || fields[k].observed < n,
      );
      $("#field-rows").innerHTML = visible
        .map(
          (k) =>
            `<button data-code="${k}"><span>${info[k][0]}</span><i><i style="width:${(fields[k].observed / n) * 100}%"></i></i><span>${fields[k].observed} / ${n}</span></button>`,
        )
        .join("");
      if (visible.length)
        select(visible.includes(active) ? active : visible[0]);
      else
        $("#field-info").textContent = t(
          "All listed fields are complete.",
          "所列字段均有记录。",
        );
    }
    $("#field-rows").onclick = (e) => {
      const b = e.target.closest("button");
      if (b) select(b.dataset.code);
    };
    gaps.onchange = bars;
    bars();
    $("#ages").innerHTML = ageBands
      .map(
        (count, i) =>
          `<div><b>${count}</b><i style="height:${Math.round((count / Math.max(...ageBands)) * 62)}px"></i><span>${["<50", "50–59", "60–69", "≥70"][i]}</span></div>`,
      )
      .join("");
    $("#age-note").textContent = info.age[1];
  }
  choose(
    $("#cohorts"),
    [
      ["crlm", "CRLM"],
      ["hcc-tace", "HCC-TACE-Seg"],
    ],
    "crlm",
    load,
  );
  load("crlm");
  cutoffLab();
}
