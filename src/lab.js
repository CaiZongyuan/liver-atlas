import {
  t,
  colors,
  dot,
  palette,
  inflate,
  $,
  pct,
  table,
  choose,
  fetchData,
  practiceSelections,
  presets,
  presetNames,
  mean,
} from "./common.js";
import { volumes } from "./review-data.js";
import { planFiles } from "./plan-files.js";
import { segmentGeometry } from "./plan-spec.js";

const fixed = (v) => v.toFixed(3);
export function anatomy(host, draw, signal) {
  const keys = ["liver", "pv", "hv", "tumor"];
  const names = [
    t("Liver", "肝脏"),
    t("Portal vein", "门静脉"),
    t("Hepatic veins", "肝静脉"),
    t("Lesions", "病灶"),
  ];
  host.innerHTML = `<div class="flex">${keys.map((k, i) => `<button aria-pressed="true" data-organ="${k}">${dot(colors[k], names[i])}</button>`).join("")}</div><label>${t("Liver opacity", "肝脏不透明度")} <input type="range" min="0" max="100" value="48"><output>48%</output></label>`;
  const hidden = new Set();
  const slider = host.querySelector("input");
  function update() {
    host.querySelector("output").textContent = slider.value + "%";
    draw({ hidden: [...hidden], opacity: +slider.value / 100 });
  }
  slider.oninput = update;
  host.querySelectorAll("button").forEach(
    (b) =>
      (b.onclick = () => {
        const k = b.dataset.organ;
        if (hidden.has(k)) hidden.delete(k);
        else hidden.add(k);
        b.setAttribute("aria-pressed", !hidden.has(k));
        update();
      }),
  );
  if (signal) {
    window.addEventListener(
      "liver:sync",
      (e) => {
        const d = e.detail || {};
        if (Array.isArray(d.hidden)) {
          hidden.clear();
          d.hidden.forEach((k) => hidden.add(k));
          host
            .querySelectorAll("button[data-organ]")
            .forEach((b) =>
              b.setAttribute(
                "aria-pressed",
                String(!hidden.has(b.dataset.organ)),
              ),
            );
        }
        if (typeof d.opacity === "number") slider.value = d.opacity;
        update();
      },
      { signal },
    );
  }
}
export function segments(host, draw, c, signal) {
  const ml = (n) => (n * c.unit).toFixed(1);
  let focus = 0;
  const names = t(
    [
      "Caudate",
      "Left lateral superior",
      "Left lateral inferior",
      "Left medial",
      "Right anterior inferior",
      "Right posterior inferior",
      "Right posterior superior",
      "Right anterior superior",
    ],
    [
      "尾状叶",
      "左外上段",
      "左外下段",
      "左内侧段",
      "右前下段",
      "右后下段",
      "右后上段",
      "右前上段",
    ],
  );
  host.innerHTML =
    `<p class="caption">${t("Select a row to isolate a segment. Select again to reset.", "选择一行单独观察肝段，再次点击恢复。")}</p>` +
    table(
      [
        t("Segment", "肝段"),
        t("Volume", "体积") + " mL",
        t("Lesions", "病灶") + " mL",
        "%",
      ],
      c.counts.map((n, i) => [
        `<button>${dot(palette[i], "S" + (i + 1) + " · " + names[i])}</button>`,
        ml(n),
        ml(c.burden[i]),
        pct(n / c.liver),
      ]),
    ) +
    `<p class="caption">${t("Boundary fill", "边界补齐")} ${ml(c.filled)} mL · ${t("Reference liver", "参考全肝")} ${ml(c.liver)} mL</p>`;
  const rows = host.querySelectorAll("tbody tr");
  rows.forEach(
    (row, i) =>
      (row.onclick = () => {
        focus = focus === i + 1 ? 0 : i + 1;
        rows.forEach((r, j) => r.classList.toggle("selected", focus === j + 1));
        draw({ focus });
      }),
  );
  if (signal) {
    window.addEventListener(
      "liver:sync",
      (e) => {
        if (typeof e.detail?.focus === "number") {
          focus = e.detail.focus;
          rows.forEach((r, j) =>
            r.classList.toggle("selected", focus === j + 1),
          );
          draw({ focus });
        }
      },
      { signal },
    );
  }
}
export function plan(host, draw, c, signal, id) {
  let removed = practiceSelections.get(id) ?? presets[2],
    progress = 0,
    playing = false,
    start,
    frame;
  const ml = (n) => (n * c.unit).toFixed(2);
  host.innerHTML = `<div class="flex" id="presets">${presetNames()
    .map((n, i) => `<button data-i="${i}">${n}</button>`)
    .join(
      "",
    )}</div><p class="caption">${t("Select segments to remove", "选择模拟移除的肝段")}</p><div class="flex" id="select">${palette.map((_, i) => `<button>S${i + 1}</button>`).join("")}</div><div class="flex"><button class="solid" id="play"></button><input type="range" aria-label="${t("Playback", "播放进度")}" id="timeline" min="0" max="1000" value="0"></div><div class="flex keys">${dot("#399a89", t("Keep", "保留"))}${dot("#d55c3a", t("Remove", "移除"))}${dot("#efae16", t("Remaining lesions", "残留病灶"))}${dot("#a32654", t("Removed lesions", "移除病灶"))}</div><label><input type="checkbox" id="overlay">${dot("#5861b8", t("Overlay reference remnant", "叠加参考保留区"))}</label><div id="report"></div>`;
  function render() {
    draw({ progress, removed, remnant: $("#overlay").checked });
    $("#timeline").value = progress * 1000;
    $("#play").textContent = playing
      ? t("Pause", "暂停")
      : t("Play separation", "播放分离");
  }
  function stop() {
    playing = false;
    cancelAnimationFrame(frame);
  }
  function tick(now) {
    if (signal.aborted) return;
    progress = Math.min((now - start) / 6500, 1);
    if (progress < 1) frame = requestAnimationFrame(tick);
    else stop();
    render();
  }
  function change(ids) {
    stop();
    progress = 0;
    removed = segmentGeometry(ids).ids;
    practiceSelections.set(id, removed);
    render();
    const data = volumes(c, removed);
    const same = (i) =>
      presets[i].length === ids.length &&
      presets[i].every((k) => ids.includes(k));
    host
      .querySelectorAll("#presets button")
      .forEach((btn, i) => btn.setAttribute("aria-pressed", same(i)));
    host
      .querySelectorAll("#select button")
      .forEach((btn, i) =>
        btn.setAttribute("aria-pressed", ids.includes(i + 1)),
      );
    $("#report").innerHTML =
      stats([
        [ml(data.liver), t("Retained mL", "保留 mL")],
        [ml(data.tumor), t("Retained lesion union mL", "保留侧病灶并集 mL")],
        [pct(data.fraction), t("Excluding lesions", "扣瘤后比例")],
      ]) +
      `<p class="caption">${t("Reference remnant", "参考保留区")} ${ml(c.rem)} mL · ${t("Overlapping reference labels", "与保留区相交的标签数")} ${data.perLabel.filter((n) => n > 0).length}/${c.lesions.length}</p>`;
  }
  host
    .querySelectorAll("#presets button")
    .forEach((b, i) => (b.onclick = () => change(presets[i])));
  host
    .querySelectorAll("#select button")
    .forEach(
      (b, i) =>
        (b.onclick = () =>
          change(
            removed.includes(i + 1)
              ? removed.filter((k) => k !== i + 1)
              : [...removed, i + 1],
          )),
    );
  $("#play").onclick = () => {
    if (playing) {
      stop();
      render();
      return;
    }
    if (progress === 1) progress = 0;
    playing = true;
    start = performance.now() - progress * 6500;
    frame = requestAnimationFrame(tick);
  };
  $("#timeline").oninput = (e) => {
    stop();
    progress = e.target.value / 1000;
    render();
  };
  $("#overlay").onchange = render;
  window.addEventListener(
    "liver:sync",
    (e) => {
      const d = e.detail || {};
      if (typeof d.preset === "number" && presets[d.preset]) {
        change(presets[d.preset]);
      }
      if (typeof d.remnant === "boolean") {
        $("#overlay").checked = d.remnant;
        render();
      }
      if (d.play) {
        if (progress === 1) progress = 0;
        playing = true;
        start = performance.now() - progress * 6500;
        frame = requestAnimationFrame(tick);
      }
    },
    { signal },
  );
  signal.addEventListener("abort", stop, { once: true });
  change(removed);
  planFiles(
    host,
    id,
    signal,
    () => ({ geometry: segmentGeometry(removed) }),
    change,
  );
}
export function stats(items) {
  return `<div class="measure">${items.map(([v, k]) => `<div><b>${v}</b><span>${k}</span></div>`).join("")}</div>`;
}
const targets = {
  tumor: [8, 32],
  whole: [1, 128],
  veins: [6, 64],
  pv: [2, 64],
  hv: [4, 64],
};
export async function scan(host, id, c, mode, signal, draw) {
  const [depth, h, w] = c.shape;
  const image = new Image();
  image.src = `./data/${id}.webp`;
  const [buf] = await Promise.all([inflate(id + ".mask"), image.decode()]);
  if (signal.aborted) return;
  const bits = new Uint16Array(buf);
  let type = mode === "veins" ? "veins" : "tumor",
    layer = mode === "slicer" ? "raw" : "both",
    z = mode === "slicer" ? Math.floor(depth * 0.55) : c.tumor.z;
  const isCompare = mode === "compare",
    simple = mode === "slicer";
  host.innerHTML = `<div class="flex" id="target"></div><div class="ct"><canvas width="${w}" height="${h}"></canvas><span>R</span><span>L</span></div><label><output id="slice"></output><input id="z" type="range" min="0" max="${depth - 1}" aria-label="${t("Axial slice", "轴位切片")}"></label><div class="flex" id="layer"></div><div class="keys flex" id="legend"></div><div id="quant"></div>`;
  const ctx = host
    .querySelector("canvas")
    .getContext("2d", { willReadFrequently: true });
  function paint() {
    $("#z").value = z;
    $("#slice").textContent = `${z + 1} / ${depth}`;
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
    const pixels = ctx.getImageData(0, 0, w, h);
    const [refBit, pr] = targets[type],
      pal = palette.map((k) => parseInt(k.slice(1), 16));
    const refView = simple && layer === "reference";
    for (let j = 0; j < w * h; j++) {
      const val = bits[z * w * h + j];
      let col = 0;
      const segment = (val >> 8) & 15;
      if (refView)
        col =
          val & 8
            ? 0xffcc55
            : val & 2
              ? 0xe56850
              : val & 4
                ? 0x74bdf7
                : val & 1
                  ? 0xe6ac8b
                  : 0;
      else if (layer === "parts") col = pal[segment - 1] || 0;
      else if (layer !== "raw") {
        const a = !!(val & refBit),
          b = !!(val & pr) && (!["pv", "hv"].includes(type) || a);
        const nr = layer === "prediction" ? 0 : Number(a),
          np = layer === "reference" ? 0 : Number(b);
        col = [0, 0xff993d, 0x47adee, 0x39d8a0][nr + 2 * np];
      }
      if (col) {
        const opacity = refView && col === 0xe6ac8b ? 0.24 : 0.68;
        for (let n = 0; n < 3; n++)
          pixels.data[4 * j + n] =
            pixels.data[4 * j + n] * (1 - opacity) +
            ((col >> (16 - 8 * n)) & 255) * opacity;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    const ref = layer !== "prediction",
      pred = layer !== "reference";
    $("#legend").innerHTML =
      layer === "raw"
        ? `WW 360 · WL 75 · ${c.sp[0].toFixed(2)} mm`
        : layer === "parts"
          ? palette.map((v, i) => dot(v, "S" + (i + 1))).join("")
          : refView
            ? [
                dot("#e56850", t("Portal", "门静脉")),
                dot("#74bdf7", t("Hepatic", "肝静脉")),
                dot("#ffcc55", t("Lesions", "病灶")),
              ].join("")
            : [
                ref ? dot(colors.miss, t("Reference", "参考")) : "",
                pred ? dot(colors.extra, t("Prediction", "预测")) : "",
                ref && pred ? dot(colors.hit, t("Overlap", "重合")) : "",
              ].join("");
  }
  function measure() {
    const a = c.veins,
      focus = type === "pv" ? a.p : type === "hv" ? a.h : null;
    if (simple) {
      $("#quant").innerHTML =
        `<p class="caption">${t("Voxel spacing", "体素间距")} ${c.sp
          .slice()
          .reverse()
          .map((x) => x.toFixed(2))
          .join(" × ")} mm · ${t("Cropped axial stack", "裁切轴位序列")}</p>`;
      return;
    }
    const m = type === "veins" ? { ...a.base, hd: a.surface[1] } : c[type];
    $("#quant").innerHTML = focus
      ? stats([
          [pct(focus.coverage), t("Coverage", "覆盖率")],
          [focus.miss.toFixed(2), t("Missed mL", "漏分 mL")],
          [pct(focus.center), t("Centerline", "中心线覆盖")],
        ]) +
        `<p class="caption">${t("Prediction is restricted to the selected reference tree. Blue outside the tree is suppressed.", "此视图仅统计指定静脉参考区域内的命中，隐藏区域外预测。")}</p>`
      : stats([
          [fixed(m.dice), "Dice"],
          [m.hd.toFixed(1), "HD95 mm"],
          [
            (type === "veins" ? m.miss : (m.ref - m.hit) * c.unit).toFixed(2),
            t("Missed mL", "漏分 mL"),
          ],
        ]);
    if (type === "tumor") {
      $("#quant").innerHTML +=
        table(
          [
            t("Label", "标签"),
            "mL",
            t("Coverage", "覆盖率"),
            t("Portal¹", "门静脉¹"),
            t("Hepatic¹", "肝静脉¹"),
          ],
          c.lesions.map((v, i) => [
            `<button>${i + 1} ↗</button>`,
            (v.n * c.unit).toFixed(2),
            pct(v.hit / v.n),
            ...v.dist.map((n) => n.toFixed(1)),
          ]),
        ) +
        `<p class="caption">${t("Reference labels may overlap. ¹ Nearest reference voxel centers, mm. A distance alone cannot establish invasion.", "参考标签可能重叠。¹ 最近参考体素中心距，单位毫米。距离本身无法判断侵犯。")}</p>`;
      $("#quant")
        .querySelectorAll("tbody tr")
        .forEach(
          (row, i) =>
            (row.onclick = () => {
              z = c.lesions[i].z;
              paint();
              if (host.getBoundingClientRect().top < 0)
                host.scrollIntoView({ block: "start" });
            }),
        );
    }
  }
  const layers = simple
    ? [
        ["raw", t("CT only", "灰度")],
        ["reference", t("Anatomy", "解剖标注")],
        ["parts", t("Segments", "分段")],
      ]
    : [
        ["both", t("Compare", "对照")],
        ["reference", t("Reference", "参考")],
        ["prediction", t("Prediction", "预测")],
        ["raw", t("CT only", "灰度")],
      ];
  choose($("#layer"), layers, layer, (v) => {
    layer = v;
    paint();
    draw?.({ compare: type, layer: v === "raw" ? "reference" : v });
  });
  const buttons = isCompare
    ? [
        ["tumor", t("Lesions", "病灶")],
        ["whole", t("Liver", "肝脏")],
        ["veins", t("Veins", "静脉")],
      ]
    : mode === "veins"
      ? [
          ["veins", t("Combined", "合并")],
          ["pv", t("Portal", "门静脉")],
          ["hv", t("Hepatic", "肝静脉")],
        ]
      : [];
  function refresh() {
    if (type === "veins") z = c.veins.peak;
    else if (type === "pv" || type === "hv")
      z = c.veins[type === "pv" ? "p" : "h"].peak;
    else if (!simple) z = c[type].z;
    measure();
    paint();
    draw?.({ compare: type, layer: layer === "raw" ? "reference" : layer });
  }
  choose($("#target"), buttons, type, (v) => {
    type = v;
    refresh();
  });
  $("#z").oninput = (e) => {
    z = +e.target.value;
    paint();
  };
  window.addEventListener(
    "liver:sync",
    (e) => {
      const d = e.detail || {};
      let changedType = false;
      if (d.type && buttons.some(([k]) => k === d.type)) {
        type = d.type;
        changedType = true;
        for (const b of $("#target").children)
          b.setAttribute("aria-pressed", String(b.dataset.option === type));
      }
      if (d.layer && layers.some(([k]) => k === d.layer)) {
        layer = d.layer;
        for (const b of $("#layer").children)
          b.setAttribute("aria-pressed", String(b.dataset.option === layer));
      }
      if (changedType) {
        refresh();
        return;
      }
      if (d.jump === "tumor") z = c.tumor.z;
      else if (d.jump === "mid") z = Math.floor(depth * 0.55);
      else if (typeof d.z === "number")
        z = Math.max(0, Math.min(depth - 1, d.z));
      paint();
      draw?.({ compare: type, layer: layer === "raw" ? "reference" : layer });
    },
    { signal },
  );
  refresh();
}
export async function network(host, signal) {
  const curves = await (await fetchData("curves.json")).json();
  if (signal.aborted) return;
  let net = "008",
    stage = "E0",
    metric = "mean_fg_dice";
  host.innerHTML = `<div class="flex" id="model"></div><div class="maps"><figure><img id="input" alt="CT"><figcaption>${t("Input", "输入")}</figcaption></figure><figure><img id="response" alt="${t("Feature map", "特征图")}"><figcaption id="feature"></figcaption></figure></div><div id="stage"></div><h3>${t("Training history", "训练记录")} · fold 0</h3><div class="flex" id="metric"></div><canvas id="plot" width="860" height="310"></canvas><input id="epoch" aria-label="Epoch" type="range" min="1" max="1000" value="1000"><p id="score"></p>`;
  function plot() {
    const values = curves[net][metric];
    const i = +$("#epoch").value - 1,
      ctx = $("#plot").getContext("2d");
    const min = Math.min(0, ...values),
      max = Math.max(...values);
    const y = (n) => 255 - (215 * (n - min)) / (max - min);
    ctx.clearRect(0, 0, 860, 310);
    ctx.font = "21px sans-serif";
    for (let j = 0; j <= 4; j++) {
      const v = min + ((max - min) * j) / 4;
      ctx.strokeStyle = "#dedbd3";
      ctx.beginPath();
      ctx.moveTo(82, y(v));
      ctx.lineTo(835, y(v));
      ctx.stroke();
      ctx.fillStyle = "#655f57";
      ctx.fillText(v.toFixed(metric === "lrs" ? 3 : 2), 4, y(v) + 6);
    }
    ctx.beginPath();
    values.forEach((v, j) => ctx.lineTo(82 + j * 0.75, y(v)));
    ctx.strokeStyle = "#b45336";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#ad4426";
    ctx.beginPath();
    ctx.arc(82 + i * 0.75, y(values[i]), 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText("1", 82, 292);
    ctx.fillText("1000", 790, 292);
    $("#score").textContent =
      `${t("Epoch", "轮次")} ${i + 1}  ·  ${values[i].toFixed(metric === "lrs" ? 7 : 4)}`;
  }
  function maps() {
    $("#input").src = `./data/${net}-input.webp`;
    $("#response").src = `./data/${net}-${stage}.webp`;
    $("#feature").textContent =
      stage === "output"
        ? t("Patch prediction", "局部预测")
        : `${stage} · ${[32, 64, 128, 256, 320, 320][+stage[1]]} ${t("channels", "通道")}`;
  }
  function syncButtons(container, val) {
    for (const b of container.children)
      b.setAttribute("aria-pressed", String(b.dataset.option === String(val)));
  }
  choose(
    $("#model"),
    [
      ["008", "008 · " + t("Vessels", "血管")],
      ["570", "570 · " + t("Segments", "肝段")],
    ],
    net,
    (n) => {
      net = n;
      maps();
      plot();
    },
  );
  choose(
    $("#stage"),
    [
      "E0",
      "E1",
      "E2",
      "E3",
      "E4",
      "E5",
      "D4",
      "D3",
      "D2",
      "D1",
      "D0",
      "output",
    ].map((n) => [n, n === "output" ? t("Out", "输出") : n]),
    stage,
    (v) => {
      stage = v;
      maps();
      window.dispatchEvent(
        new CustomEvent("liver:stage-changed", { detail: { stage } }),
      );
    },
  );
  choose(
    $("#metric"),
    [
      ["mean_fg_dice", t("Validation Dice", "验证 Dice")],
      ["train_losses", t("Loss", "损失")],
      ["lrs", t("Learning rate", "学习率")],
    ],
    metric,
    (m) => {
      metric = m;
      plot();
    },
  );
  $("#epoch").oninput = plot;
  window.addEventListener(
    "liver:sync",
    (e) => {
      const d = e.detail || {};
      if (d.model && (d.model === "008" || d.model === "570")) {
        net = d.model;
        syncButtons($("#model"), net);
      }
      if (d.stage) {
        stage = d.stage;
        syncButtons($("#stage"), stage);
        window.dispatchEvent(
          new CustomEvent("liver:stage-changed", { detail: { stage } }),
        );
      }
      if (
        d.metric &&
        ["mean_fg_dice", "train_losses", "lrs"].includes(d.metric)
      ) {
        metric = d.metric;
        syncButtons($("#metric"), metric);
      }
      if (typeof d.epoch === "number") {
        $("#epoch").value = Math.max(1, Math.min(1000, d.epoch));
      }
      maps();
      plot();
    },
    { signal },
  );
  maps();
  plot();
}
