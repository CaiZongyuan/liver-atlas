import { $, cases, t, link, icon, caseName, inflate } from "./common.js";
import "./conference.css";

export function stations() {
  return [
    ["challenge", t("Case challenge", "病例挑战")],
    ["risk", t("Vessel map", "血管风险地图")],
    ["dual", t("Plan A vs B", "双方案推演")],
    ["precision-plan", t("Patient-specific planning", "个体化切除规划")],
    ["review", t("Review & readiness", "复核与完整性")],
  ];
}
export function switcher(id, slug) {
  return `<div class="station-links">${stations()
    .map(
      ([key, name]) =>
        `<a href="${link(key + "/" + id)}" ${key === slug ? 'aria-current="page"' : ""}>${name}</a>`,
    )
    .join("")}</div>`;
}
export function labPage(id, slug) {
  const titles = stations();
  const title = titles.find(([key]) => key === slug)[1];
  return `<div class="conference"><div class="lessonBar"><a href="${link("course")}">${icon("arrow-left")}${t("All chapters", "全部章节")}</a><select id="case" aria-label="${t("Case", "病例")}">${Object.keys(
    cases,
  )
    .filter((k) => cases[k].whole)
    .map(
      (k) =>
        `<option value="${k}" ${k === id ? "selected" : ""}>${caseName(k)}</option>`,
    )
    .join("")}</select></div>
 ${switcher(id, slug)}<h1>${title}</h1><div id="exercise" role="region" aria-label="${title}">${t("Loading case…", "正在载入病例…")}</div></div>`;
}
export async function loadScan(id, needLabels = true) {
  const image = new Image();
  image.src = `./data/${id}.webp`;
  const [mask, marks] = await Promise.all([
    inflate(`${id}.mask`),
    needLabels ? inflate(`${id}-labels.bits`) : null,
    image.decode(),
  ]);
  return {
    image,
    tags: new Uint16Array(mask),
    marks: marks && new Uint8Array(marks),
  };
}
export function sliceCanvas(c) {
  const [d, h, w] = c.shape;
  return `<div class="ct"><canvas width="${w}" height="${h}" aria-label="${t("Axial CT", "轴位 CT")}"></canvas><span>R</span><span>L</span></div><div class="slice-controls"><button data-step="-1" aria-label="${t("Previous slice", "上一层")}">−</button><input type="range" id="axial" min="0" max="${d - 1}" aria-label="${t("Slice", "层号")}"><button data-step="1" aria-label="${t("Next slice", "下一层")}">+</button><output id="sliceNo"></output></div>`;
}
export function wireSlice(update) {
  const input = $("#axial");
  input.oninput = () => update(+input.value);
  for (const b of document.querySelectorAll("[data-step]"))
    b.onclick = () => {
      input.stepUp(+b.dataset.step);
      update(+input.value);
    };
}
export function paintSlice(c, scan, z, color) {
  const [, h, w] = c.shape,
    ctx = $("#exercise .ct canvas, #lab .ct canvas").getContext("2d", {
      willReadFrequently: true,
    });
  $("#axial").value = z;
  $("#sliceNo").textContent = `${z + 1} / ${c.shape[0]}`;
  ctx.drawImage(
    scan.image,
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
  for (let j = 0; j < w * h; j++) {
    const n = z * w * h + j,
      col = color(scan.tags[n], scan.marks?.[n], j % w, Math.floor(j / w), n);
    if (!col) continue;
    for (let k = 0; k < 3; k++)
      im.data[j * 4 + k] =
        0.3 * im.data[j * 4 + k] + 0.7 * ((col >> (16 - 8 * k)) & 255);
  }
  ctx.putImageData(im, 0, 0);
  return ctx;
}
export function ring(ctx, x, y, r = 9, stroke = "#fff") {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = "#27241e";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}
export function playback(container, seconds, onChange, signal) {
  const input = container.querySelector("input"),
    button = container.querySelector("button");
  let start, frame;
  function stop() {
    cancelAnimationFrame(frame);
    frame = null;
    button.textContent = t("Play", "播放");
  }
  function seek(n) {
    input.value = Math.round(1000 * n);
    onChange(n);
  }
  function tick(now) {
    if (signal.aborted) return;
    const n = Math.max(0, Math.min(1, (now - start) / (seconds * 1000)));
    seek(n);
    if (n < 1) frame = requestAnimationFrame(tick);
    else stop();
  }
  button.onclick = () => {
    if (frame) return stop();
    if (+input.value === 1000) input.value = 0;
    start = performance.now() - seconds * input.value;
    button.textContent = t("Pause", "暂停");
    frame = requestAnimationFrame(tick);
  };
  input.oninput = () => {
    stop();
    seek(+input.value / 1000);
  };
  signal.addEventListener("abort", stop, { once: true });
  stop();
  return { stop, seek };
}
export function transport(label) {
  return `<div class="transport"><button class="solid"></button><input type="range" min="0" max="1000" value="0" aria-label="${label}"><output></output></div>`;
}
