import { $, cases, t, table, choose, fetchData } from "./common.js";
import {
  loadScan,
  paintSlice,
  sliceCanvas,
  ring,
  wireSlice,
} from "./conference.js";
import { modelData, pointOnSlice, saveRecord } from "./arena.js";
export async function mountClicks(id, signal) {
  const [scan, model, results] = await Promise.all([
    loadScan(id, false),
    modelData(id),
    fetchData("v2/clicks.json").then((r) => r.json()),
  ]);
  if (signal.aborted) return;
  const c = cases[id];
  const row = results.cases[id];
  const events = [];
  let k = Math.floor(c.shape[0] / 2),
    positive = true,
    shown = false,
    showMask = true;
  const started = performance.now();
  const host = $("#lab");
  host.innerHTML =
    '<div class="flex" id="sign"></div>' +
    sliceCanvas(c) +
    '<div class="flex"><button id="toggleMask">008</button><button id="undoPoint">' +
    t("Undo", "撤销") +
    '</button><button id="savePoints">' +
    t("Export points", "导出提示点") +
    '</button><button id="reveal">' +
    t("Reveal simulation", "揭晓模拟提示") +
    '</button></div><p id="pointInfo"></p><div id="clickResults"></div>';
  function paint() {
    const ctx = paintSlice(c, scan, k, (tag, _, x, y, n) => {
      if (shown && tag & 8) return model.masks[0][n] ? 0x329680 : 0xed8549;
      if ((shown || showMask) && model.masks[0][n]) return 0x4e9cde;
    });
    for (const event of shown ? row.actions : events) {
      const [z, y, x] = event.kji;
      if (z !== k) continue;
      ring(ctx, x, y, 6, event.include ? "#7dffca" : "#ff6666");
      ctx.fillStyle = "#151515";
      ctx.font = "bold 12px monospace";
      ctx.fillText(event.include ? "+" : "−", x - 3, y + 4);
    }
    $("#savePoints").disabled = !events.length;
    $("#undoPoint").disabled = shown || !events.length;
    $("#toggleMask").disabled = shown;
    $("#toggleMask").setAttribute("aria-pressed", showMask);
    $("#pointInfo").textContent = shown
      ? t(
          "Reference prompts on the initial mask. Select a row to locate each click.",
          "初始掩膜上叠加参考提示。点击下表中的步骤定位。",
        )
      : events.length +
        " / 2 · " +
        events
          .map((e) => (e.include ? "+" : "−") + " [" + e.kji.join(", ") + "]")
          .join(" · ");
  }
  choose(
    $("#sign"),
    [
      [1, t("Include +", "添加 +")],
      [0, t("Exclude −", "排除 −")],
    ],
    1,
    (v) => (positive = !!v),
  );
  wireSlice((value) => {
    k = value;
    paint();
  });
  $("#lab canvas").onclick = (e) => {
    const point = pointOnSlice(e, c);
    if (!point || shown || events.length === 2) return;
    events.push({
      kji: [k, ...point],
      include: positive,
      elapsedMs: Math.round(performance.now() - started),
    });
    paint();
  };
  $("#undoPoint").onclick = () => {
    events.pop();
    paint();
  };
  $("#toggleMask").onclick = () => {
    showMask = !showMask;
    paint();
  };
  $("#savePoints").onclick = () =>
    saveRecord(id + "-points", {
      case: id,
      source: model.data.models[0].provenance,
      events: events.map((e) => ({
        ...e,
        kji: e.kji.map((v, d) => v + row.offset[d]),
      })),
    });
  $("#reveal").onclick = () => {
    shown = true;
    $("#reveal").disabled = true;
    $("#sign").hidden = true;
    $("#clickResults").innerHTML =
      "<h3>nnInteractive v2.0 · " +
      t("Reference prompts", "模拟提示") +
      "</h3>" +
      table(
        [t("Step", "步骤"), "Dice", t("CPU seconds", "CPU 秒")],
        [
          ["008", row.before.toFixed(3), "—"],
          ...row.actions.map((a, i) => [
            '<button data-prompt="' +
              i +
              '">' +
              (i + 1) +
              (a.include ? " +" : " −") +
              "</button>",
            a.dice.toFixed(3),
            a.seconds.toFixed(1),
          ]),
        ],
      ) +
      '<p class="caption">' +
      t(
        "Local replay required for your own points.",
        "自选点的模型结果需要在本地复算。",
      ) +
      " · CC BY-NC-SA 4.0</p>";
    for (const b of host.querySelectorAll("[data-prompt]"))
      b.onclick = () => {
        k = row.actions[+b.dataset.prompt].kji[0];
        paint();
      };
    k = row.actions[0]?.kji[0] ?? k;
    paint();
  };
  window.addEventListener(
    "liver:sync",
    (e) => {
      const d = e.detail || {};
      if (typeof d.sign === "number" && !shown) {
        positive = !!d.sign;
        for (const b of $("#sign").children)
          b.setAttribute(
            "aria-pressed",
            String(b.dataset.option === String(d.sign)),
          );
      }
      if (d.toggleMask && !shown) {
        showMask = !showMask;
      }
      paint();
    },
    { signal },
  );
  paint();
}
