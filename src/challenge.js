import {
  $,
  t,
  link,
  dot,
  cases,
  practiceSelections,
  presets,
  pct,
} from "./common.js";
import { analyzeLabels, volumes } from "./review-data.js";
import {
  loadScan,
  paintSlice,
  ring,
  sliceCanvas,
  wireSlice,
} from "./conference.js";

const attempts = new Map();
export async function challenge(id, signal) {
  const c = cases[id],
    scan = await loadScan(id);
  if (signal.aborted) return;
  const removed = practiceSelections.get(id) ?? presets[2],
    planKey = removed.join();
  const sessionKey = id + ":" + planKey;
  const fresh = () => ({
    stage: 0,
    pins: [],
    z: Math.floor(c.shape[0] / 2),
    selected: 0,
    answers: c.lesions.map(() => [false, false, false]),
  });
  let state = attempts.get(sessionKey) ?? fresh();
  attempts.set(sessionKey, state);
  const { rows } = analyzeLabels(scan.tags, scan.marks, c),
    summary = volumes(c, removed);
  const criteria = [
    t("Zero AI overlap", "AI 零覆盖"),
    t("Shared label voxels", "标签重叠"),
    t("In simulated remnant", "涉及模拟保留区"),
  ];
  const truth = rows.map((r, i) => [
    !r.hit,
    r.overlaps.length > 0,
    summary.perLabel[i] > 0,
  ]);
  const number = (i) => String(i + 1).padStart(2, "0");
  function draw() {
    const focus = 1 << state.selected;
    const ctx = paintSlice(c, scan, state.z, (v, m) => {
      if (!state.stage) return v & 32 && $("#showAI").checked ? 0x40aaff : 0;
      const selected = !!(m & focus),
        mode = $("#evidence").value;
      if (mode === "plan") {
        const s = (v >> 8) & 15;
        return selected ? 0xffc83c : s && !removed.includes(s) ? 0x41c4a1 : 0;
      }
      const other = mode === "ai" ? v & 32 : m & ~focus;
      return selected ? (other ? 0x49d4a3 : 0xffa631) : other ? 0x40aaff : 0;
    });
    for (const pin of state.pins)
      if (pin.z === state.z) ring(ctx, pin.x, pin.y, 6);
  }
  function jump(z) {
    state.z = z;
    draw();
  }
  function go(i) {
    state.selected = i;
    state.z = c.lesions[i].z;
    render();
  }
  function pinMatch(i, p) {
    const [d, h, w] = c.shape,
      [sz, sy, sx] = c.sp;
    for (
      let z = Math.max(0, p.z - Math.ceil(3 / sz));
      z < d && z <= p.z + 3 / sz;
      z++
    )
      for (
        let y = Math.max(0, p.y - Math.ceil(3 / sy));
        y < h && y <= p.y + 3 / sy;
        y++
      )
        for (
          let x = Math.max(0, p.x - Math.ceil(3 / sx));
          x < w && x <= p.x + 3 / sx;
          x++
        )
          if (
            scan.marks[(z * h + y) * w + x] & (1 << i) &&
            Math.hypot((z - p.z) * sz, (y - p.y) * sy, (x - p.x) * sx) <= 3
          )
            return true;
    return false;
  }
  function grade() {
    const missed = truth.flatMap((r, i) => (r[0] ? [i] : [])),
      located = missed.filter((i) => state.pins.some((p) => pinMatch(i, p)));
    const unmatched = state.pins.filter(
      (pin) => !missed.some((i) => pinMatch(i, pin)),
    ).length;
    const correct = truth.filter((r, i) =>
      r.every((v, j) => v === state.answers[i][j]),
    ).length;
    return `<div class="score" aria-live="polite"><b>${t("Exact label checks", "三项均答对的标签")} ${correct} / ${rows.length}</b><p>${missed.length ? t(`Blind marks within 3 mm of zero-coverage labels: ${located.length} / ${missed.length}.`, `盲读标记落在零覆盖标签 3 mm 内的数量为 ${located.length} / ${missed.length}。`) : t("This case has no zero-coverage labels.", "本例没有 AI 零覆盖标签。")} ${t("The 3 mm tolerance is for this exercise only.", "3 mm 是练习定位容差。")}</p><p>${t(`Marks away from zero-coverage labels: ${unmatched} of ${state.pins.length}.`, `未落在零覆盖标签附近的标记为 ${unmatched} / ${state.pins.length}。`)}</p></div>`;
  }
  function render() {
    const blind = state.stage === 0,
      done = state.stage === 2;
    $("#exercise").innerHTML =
      `<p>${blind ? t("Scroll through CT with optional AI predictions. Mark any sites you think the AI missed. Reference labels appear after you lock your marks.", "浏览 CT，可叠加 AI 预测。点击标记可能漏检的位置。锁定后再查看参考轮廓。") : t("Inspect each label under three overlays. Mark all statements that apply. An empty row means none apply.", "在三种叠加图下核对每个标签，勾选所有符合的描述。留空表示三项都不符合。")}</p>
   <div class="practice-grid"><div class="panel"><div class="between"><strong>${blind ? t("Blind read", "盲读") : t("Label ", "标签 ") + number(state.selected)}</strong>${blind ? `<label><input id="showAI" type="checkbox" checked>${dot("#40aaff", t("AI prediction", "AI 预测"))}</label>` : `<select id="evidence" aria-label="${t("Overlay", "叠加方式")}"><option value="ai">${t("AI overlap", "AI 对照")}</option><option value="labels">${t("Label pairs", "标签关系")}</option><option value="plan">${t("Remnant", "保留区")}</option></select>`}</div>${sliceCanvas(c)}<div id="key" class="flex caption"></div></div>
   <div class="panel"><b class="eyebrow">${state.stage + 1} / 3</b>${
     blind
       ? `<h3>${t("Your marks", "我的标记")}</h3><div id="pins"></div><button id="lock" class="solid">${t("Lock marks & inspect labels", "锁定标记，进入核对")}</button>`
       : `${done ? grade() : ""}<p class="caption">${t("Segments removed", "模拟移除段")} · ${removed.map((n) => "S" + n).join(", ") || t("None", "无")}</p><div class="challenge-matrix"><b>${t("Label", "标签")}</b>${criteria.map((s) => `<b>${s}</b>`).join("")}${rows
           .map(
             (r, i) =>
               `<button data-jump="${i}" aria-pressed="${state.selected === i}">${number(i)}</button>` +
               criteria
                 .map((name, j) => {
                   const a = state.answers[i][j],
                     expected = truth[i][j];
                   if (done)
                     return `<span class="${a === expected ? "correct" : "wrong"}">${a === expected ? (a ? "✓" : "–") : expected ? t("Missed", "漏选") : t("Extra", "多选")}</span>`;
                   return `<label><input aria-label="${number(i)} ${name}" type="checkbox" data-answer="${i}-${j}" ${a ? "checked" : ""}></label>`;
                 })
                 .join(""),
           )
           .join(
             "",
           )}</div>${done ? `<p class="caption">✓ ${t("Correct flag", "正确标记")} · – ${t("Correct blank", "正确留空")}</p><p id="why"></p><a class="solid" href="${link("review/" + id)}">${t("Open case review", "进入术前复核")}</a>` : `<button class="solid" id="submitAnswer">${t("Submit & reveal", "提交并显示答案")}</button>`}`
   }
   <button id="restart">${t("Start over", "重新挑战")}</button></div></div>`;
    wireSlice(jump);
    if (blind) {
      function pins() {
        $("#pins").innerHTML = state.pins.length
          ? state.pins
              .map(
                (p, i) =>
                  `<div class="between"><button data-pin="${i}">${t("Mark", "标记")} ${i + 1} · ${t("Slice", "层")} ${p.z + 1}</button><button data-remove="${i}">${t("Remove", "移除")}</button></div>`,
              )
              .join("")
          : `<p class="caption">${t("No marks. You can continue if no sites appear suspicious.", "暂无标记。若无疑点可直接继续。")}</p>`;
      }
      pins();
      $("#showAI").onchange = draw;
      $("#pins").onclick = (e) => {
        const { pin, remove } = e.target.dataset;
        if (pin !== undefined) jump(state.pins[pin].z);
        if (remove !== undefined) {
          state.pins.splice(+remove, 1);
          pins();
          draw();
        }
      };
      const canvas = $("#exercise canvas");
      canvas.style.cursor = "crosshair";
      canvas.onclick = (e) => {
        const b = canvas.getBoundingClientRect(),
          s = Math.min(b.width / canvas.width, b.height / canvas.height),
          x = Math.floor(
            (e.clientX - b.left - b.width / 2) / s + canvas.width / 2,
          ),
          y = Math.floor(
            (e.clientY - b.top - b.height / 2) / s + canvas.height / 2,
          );
        if (x >= 0 && x < canvas.width && y >= 0 && y < canvas.height) {
          state.pins.push({ x, y, z: state.z });
          pins();
          draw();
        }
      };
      $("#lock").onclick = () => {
        state.stage = 1;
        go(0);
      };
    } else {
      function overlay() {
        const plan = $("#evidence").value === "plan";
        $("#key").innerHTML =
          dot("#ffa631", t("Target", "目标")) +
          (plan
            ? dot("#41c4a1", t("Retained", "保留"))
            : dot(
                "#40aaff",
                $("#evidence").value === "ai"
                  ? t("Prediction", "预测")
                  : t("Other labels", "其他标签"),
              ) + dot("#49d4a3", t("Shared", "重合")));
        draw();
      }
      $("#evidence").value = state.overlay || "ai";
      $("#evidence").onchange = () => {
        state.overlay = $("#evidence").value;
        overlay();
      };
      overlay();
      for (const b of document.querySelectorAll("[data-jump]"))
        b.onclick = () => go(+b.dataset.jump);
      for (const b of document.querySelectorAll("[data-answer]"))
        b.onchange = () => {
          const [i, j] = b.dataset.answer.split("-");
          state.answers[i][j] = b.checked;
        };
      if (!done)
        $("#submitAnswer").onclick = () => {
          state.stage = 2;
          render();
        };
      else {
        const r = rows[state.selected];
        $("#why").textContent = t(
          `Label ${number(state.selected)} · AI coverage ${pct(r.hit / r.n)} · shared with ${r.overlaps.map((x) => number(x.index)).join(", ") || "none"} · ${(summary.perLabel[state.selected] * c.unit).toFixed(2)} mL retained.`,
          `标签 ${number(state.selected)} · AI 覆盖 ${pct(r.hit / r.n)} · 交叠标签 ${r.overlaps.map((x) => number(x.index)).join("、") || "无"} · 保留区交集 ${(summary.perLabel[state.selected] * c.unit).toFixed(2)} mL。`,
        );
      }
    }
    $("#restart").onclick = () => {
      state = fresh();
      attempts.set(sessionKey, state);
      render();
    };
    draw();
  }
  render();
}
