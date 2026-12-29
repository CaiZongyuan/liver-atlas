import { $, t, table, choose, link, saveRecord } from "../common.js";
import { predict } from "../pedagogy.js";
import { teachingPair, reviewPair } from "./pair.js";

const methods = () => ({
  identity: t("Physical coordinates", "原始坐标"),
  rigid: t("Rigid", "刚体"),
  affine: t("Affine", "仿射"),
  deformable: t("Deformable", "形变"),
});
const colors = ["#f5b638", "#47cfda", "#f77b62", "#ac91fc", "#ffd496"];
const fmt = (n) => (n == null ? "—" : n.toFixed(2));
export function guide(data) {
  const rows = Object.entries(data.methods);
  return `<h3>${t("Start with the shift", "先看位置，再看大小")}</h3>
    <p>${t("Two scans can place the same structure on different slices. Switch between the original coordinates and the aligned view. The synthetic case has a known shift of 28, −10 and 8 mm along X, Y and Z. Follow the gold target through the same slice in both views.", "两次扫描时，同一个结构可能落在不同层面。切换原始坐标与对齐视图。合成案例沿 X、Y、Z 分别平移 28、−10 和 8 mm。观察同一层面的金色目标如何移动。")}</p>
    <p>${t("Registration supplies a correspondence. The diameter shown here is the longest axial chord between voxel centres. The volume equals the voxel count times the physical voxel volume. Both measurements come from the visit’s original grid.", "配准提供位置对应。这里的直径取轴位层内体素中心间最长弦长，体积按体素数乘单个体素的物理体积计算。两项量测都来自各次检查的原始网格。")}</p>
    <h3>${t("Measured · paired HCC pilot", "项目实测 · HCC 双时点实验")}</h3>
    <p>${t("Three patients have BAMF automatic liver and mass masks at both time points. The table summarises liver overlap on a 2.5 mm comparison grid. The synthetic controls illustrate the mechanism separately.", "三例患者在两个时点都有 BAMF 自动肝脏与肿块掩膜。表中统计 2.5 mm 对照网格上的肝脏交叠。交互区另用合成案例演示配准原理。")}</p>
    ${table(
      [
        t("Transform", "变换"),
        t("Median Dice", "Dice 中位数"),
        t("Pairs", "候选对"),
        t("No pair", "无配对病例"),
      ],
      rows.map(([key, m]) => [
        methods()[key],
        m.medianDice.toFixed(3),
        m.candidates,
        m.noMatchCases,
      ]),
    )}
    <p>${t("Rigid alignment allows rotation and translation. Affine adds scale and shear. A deformable field permits local motion. Check for folding using the Jacobian determinant and verify landmarks independently.", "刚体允许旋转和平移，仿射再加入缩放和剪切，形变场允许局部运动。用雅可比行列式检查折叠，还要用独立标志点核验对应关系。")}</p>
    <p>${t(`After deformation, ${data.methods.deformable.notSampled} components had no samples in the comparison lattice. Even with improved overlap, a small focus can fall outside the field or between samples. All three pairs await phase review. Tracking precision, recall and landmark error remain unknown.`, `形变后有 ${data.methods.deformable.notSampled} 个连通域在对照网格上没有采样点。即使交叠改善，小目标仍可能落在视野外或采样点之间。三例都待确认增强时相。追踪精确率、召回率和标志点误差未知。`)}</p>
    <h3>${t("One-to-one is a hypothesis", "一对一配对也需要复核")}</h3>
    <p>${t("A global assignment balances transformed centre distance and overlap. We allow an unmatched state and flag possible splits and merges. A new candidate might reflect a missed baseline lesion. The synthetic detector erodes borders and misses the faint focus by design.", "全局匹配同时考虑变换后的中心距离和交叠，允许不配对，并标记可能的分裂或合并。复查才发现的目标也可能来自基线漏检。合成检测器刻意收缩边缘并漏掉低对比度目标。")}</p>
    ${predict({
      id: "track",
      prompt: t(
        "A treated mass shrank. Can we assign mRECIST from this alone?",
        "治疗后肿块缩小，仅凭这一点能给出 mRECIST 结论吗？",
      ),
      options: [
        {
          label: t("Yes, use total volume", "可以，用总体积"),
          correct: false,
          feedback: t(
            "Necrosis can remain within the measured volume.",
            "测出的体积中可能包含坏死组织。",
          ),
        },
        {
          label: t(
            "Check viable enhancement and phase",
            "先查时相与存活强化部分",
          ),
          correct: true,
          feedback: t(
            "The total mass mask does not identify viable enhancing tissue.",
            "总肿块掩膜无法区分仍有强化的存活组织。",
          ),
        },
      ],
    })}
    <p><a href="${link("data-atlas")}">${t("Review the original SEG audit", "回看原始 SEG 审计")}</a> · <a href="https://doi.org/10.5281/zenodo.8345959">BAMF AIMI</a> · <a href="https://doi.org/10.1007/s10278-024-01132-8">Detect-Then-Track</a> · <a href="https://simpleitk.org/">SimpleITK</a> · <a href="https://doi.org/10.1055/s-0030-1247132">mRECIST</a></p>`;
}

function drawSlice(canvas, volume, z, selected, color) {
  const [, h, w] = volume.shape;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d"),
    pixels = ctx.createImageData(w, h);
  const base = z * w * h;
  for (let i = 0; i < w * h; i++) {
    const n = base + i,
      code = volume.overlay[n];
    const edge =
      code && [1, -1, w, -w].some((step) => volume.overlay[n + step] !== code);
    const tint = code > 1 ? parseInt(color(code - 1).slice(1), 16) : 0x37c4a3;
    const alpha = edge
      ? 0.98
      : code > 1
        ? code - 1 === selected
          ? 0.8
          : 0.42
        : 0;
    for (let c = 0; c < 3; c++)
      pixels.data[i * 4 + c] =
        volume.ct[n] * (1 - alpha) + alpha * ((tint >> (16 - 8 * c)) & 255);
    pixels.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
}

function drawCloud(canvas, volume, angle, z, selected, color) {
  const ctx = canvas.getContext("2d");
  const [depth, h, w] = volume.shape;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const scale = canvas.width / (w * 1.12);
  function project(x, y, k) {
    x -= w / 2;
    y -= h / 2;
    const horizontal = x * Math.cos(angle) - y * Math.sin(angle);
    const back = x * Math.sin(angle) + y * Math.cos(angle);
    return [
      canvas.width / 2 + scale * horizontal,
      canvas.height / 2 + scale * ((depth / 2 - k) * 0.88 + back * 0.31),
    ];
  }
  ctx.fillStyle = "#25897b60";
  for (const p of volume.surface) ctx.fillRect(...project(...p), 2.7, 2.7);
  ctx.strokeStyle = "#a24b3088";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const [x, y] of [
    [8, 8],
    [w - 8, 8],
    [w - 8, h - 8],
    [8, h - 8],
  ])
    ctx.lineTo(...project(x, y, z));
  ctx.closePath();
  ctx.stroke();
  for (const p of volume.objects.values()) {
    ctx.beginPath();
    ctx.arc(
      ...project(p.x, p.y, p.z),
      Math.max(4, Math.cbrt(p.count) * scale * 0.55),
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = color(p.id);
    ctx.fill();
    if (p.id === selected) {
      ctx.strokeStyle = "#493629";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
}

export function mount([data], viewer, signal) {
  const local =
    location.protocol === "file:" ? globalThis.localTracking : undefined;
  const host = $("#lab");
  host.innerHTML = `<div id="pair-case" class="flex"></div><p class="caption" id="pair-source"></p>
    <div id="pair-method" class="flex"></div><label id="simulate"><input type="checkbox">${t("Show simulated detector", "显示模拟检测结果")}</label>
    <div class="paired-ct">${[t("Baseline", "基线"), t("Follow-up", "复查")].map((label) => `<section><b>${label}</b><canvas class="pair-slice" aria-label="${label}"></canvas><canvas class="pair-cloud" width="420" height="258" aria-label="3D ${label}"></canvas></section>`).join("")}</div>
    <label>${t("Linked slice", "同步切片")}<input type="range" id="pair-z" min="0"><output></output></label>
    <label>${t("Rotate 3D", "旋转三维")}<input type="range" id="pair-yaw" min="-180" max="180" value="-18"></label>
    <label>${t("Visit", "检查时点")}<input type="range" id="pair-visit" min="0" max="1" value="0"><output></output></label>
    <div id="pair-objects" class="flex"></div><div id="pair-readout" aria-live="polite"></div><div id="pair-assessment"></div><p class="caption" id="pair-quality"></p>`;
  const reviews = new Map();
  const z = $("#pair-z"),
    yaw = $("#pair-yaw"),
    visit = $("#pair-visit"),
    detector = $("#simulate input");
  const slices = host.querySelectorAll(".pair-slice"),
    clouds = host.querySelectorAll(".pair-cloud");
  let pair,
    choice = 0,
    side = 0,
    index = 1,
    method = "rigid",
    generation = 0;
  const relation = (s, id) =>
    pair.matches.find((m) => m[s ? "followup" : "baseline"] === id);
  function color(s, id) {
    const match = relation(s, id);
    return match ? colors[(match.baseline - 1) % colors.length] : "#ea714c";
  }
  function paint() {
    if (!pair) return;
    const linked = relation(side, index);
    const chosen = [linked?.baseline, linked?.followup];
    chosen[side] = index;
    z.nextElementSibling.textContent = `${+z.value + 1} / ${+z.max + 1}`;
    visit.nextElementSibling.textContent = side
      ? t("Follow-up", "复查")
      : t("Baseline", "基线");
    pair.volumes.forEach((v, s) => {
      slices[s].parentElement.classList.toggle("active", side === s);
      drawSlice(slices[s], v, +z.value, chosen[s], (id) => color(s, id));
      drawCloud(
        clouds[s],
        v,
        (+yaw.value * Math.PI) / 180,
        +z.value,
        chosen[s],
        (id) => color(s, id),
      );
    });
    const rows = pair.volumes.map((v, s) => {
      const item = v.objects.get(chosen[s]);
      return [
        s ? t("Follow-up", "复查") : t("Baseline", "基线"),
        item ? "#" + item.id : "—",
        fmt(item?.diameterMm),
        fmt(item?.volumeMl),
      ];
    });
    const a = pair.volumes[0].objects.get(chosen[0]),
      b = pair.volumes[1].objects.get(chosen[1]);
    if (a && b)
      rows.push([
        "Δ",
        "",
        fmt(b.diameterMm - a.diameterMm),
        fmt(b.volumeMl - a.volumeMl),
      ]);
    const status = linked
      ? pair.synthetic
        ? t("Known synthetic pair", "合成已知配对")
        : t("Candidate · review required", "候选配对 · 需复核")
      : side
        ? t(
            "Unmatched · possible new focus or prior miss",
            "未匹配 · 可能新出现或基线漏检",
          )
        : t(
            "Unmatched · check visibility at follow-up",
            "未匹配 · 复核随访可见性",
          );
    $("#pair-readout").innerHTML =
      `<b>${index ? status : t("No sampled candidates", "当前视野无采样目标")}</b>${table([t("Visit", "时点"), "ID", "mm", "mL"], rows)}`;
  }
  function assessment() {
    const target = $("#pair-assessment");
    target.replaceChildren();
    if (!choice) return;
    const item = relation(side, index);
    const key = item
      ? [local[choice - 1].alias, method, item.baseline, item.followup].join(
          "/",
        )
      : null;
    if (item) {
      const warnings = {
        lowOverlap: t("Low overlap", "低交叠"),
        possibleMerge: t("Possible merge", "可能合并"),
        possibleSplit: t("Possible split", "可能分裂"),
      };
      const info = document.createElement("p");
      info.textContent = [
        `IoU ${item.iou.toFixed(3)}`,
        `${fmt(item.distanceMm)} mm`,
        ...item.flags.map((f) => warnings[f]),
      ].join(" · ");
      const label = document.createElement("label");
      label.textContent = t("Operator review", "操作者复核");
      const input = document.createElement("select");
      input.add(new Option(t("Pending", "待核实"), "pending"));
      input.add(new Option(t("Same candidate", "同一候选"), "same"));
      input.add(new Option(t("Different candidates", "不同候选"), "different"));
      input.value = reviews.get(key)?.status || "pending";
      input.onchange = () => {
        if (input.value === "pending") reviews.delete(key);
        else
          reviews.set(key, {
            alias: local[choice - 1].alias,
            method,
            baseline: item.baseline,
            followup: item.followup,
            status: input.value,
            updated: new Date().toISOString(),
          });
        assessment();
      };
      label.append(input);
      target.append(info, label);
    }
    if (reviews.size) {
      const save = document.createElement("button");
      save.textContent =
        t("Save review notes", "保存复核记录") + " (" + reviews.size + ")";
      save.onclick = () =>
        saveRecord("tracking-review", {
          source: globalThis.localTrackingSource,
          mode: "assisted",
          reviews: [...reviews.values()],
        });
      target.append(save);
    }
  }
  function select(id, locate = true) {
    index = id;
    const objects = pair.volumes[side].objects;
    if (locate && objects.has(index))
      z.value = Math.round(objects.get(index).z);
    choose(
      $("#pair-objects"),
      [...objects.keys()]
        .sort((a, b) => a - b)
        .map((n) => [
          String(n),
          `<i style="background:${color(side, n)}"></i>#${n}`,
        ]),
      String(index),
      (n) => select(+n),
    );
    paint();
    assessment();
  }
  function setVisit(s, id) {
    if (!pair) return;
    const previous = relation(side, index);
    side = s;
    visit.value = s;
    const objects = pair.volumes[s].objects;
    const desired = id ?? previous?.[s ? "followup" : "baseline"];
    select(
      objects.has(desired)
        ? desired
        : [...objects.keys()].sort((a, b) => a - b)[0],
      id !== undefined,
    );
  }
  async function load() {
    const token = ++generation;
    pair = null;
    host.setAttribute("aria-busy", "true");
    $("#pair-assessment").replaceChildren();
    $("#pair-objects").replaceChildren();
    $("#pair-readout").textContent = t("Loading…", "载入中…");
    $("#pair-quality").textContent = "";
    for (const canvas of [...slices, ...clouds])
      canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
    let next;
    try {
      next = choice
        ? await reviewPair(local[choice - 1], method)
        : teachingPair(method !== "identity", detector.checked);
    } catch {
      if (signal.aborted || generation !== token) return;
      host.setAttribute("aria-busy", "false");
      $("#pair-readout").textContent = t(
        "Unable to decode this pair. Select a different pair or rebuild the local preview.",
        "无法解码这组影像，请选择其他病例或重新生成本地预览。",
      );
      return;
    }
    if (signal.aborted || generation !== token) return;
    pair = next;
    host.setAttribute("aria-busy", "false");
    z.max = pair.volumes[0].shape[0] - 1;
    const objects = pair.volumes[side].objects;
    const best = [...objects.values()].sort(
      (a, b) => b.volumeMl - a.volumeMl,
    )[0];
    z.value = Math.floor(+z.max / 2);
    select(objects.has(index) ? index : best?.id);
    $("#pair-quality").textContent = choice
      ? `Dice ${pair.dice.toFixed(3)} · ${t("Folds", "折叠体素")} ${pair.folds} · ${t("Phase unconfirmed · AI masks · mRECIST unknown. Display may omit small foci. Save notes before leaving.", "时相未核 · 自动掩膜 · mRECIST 未知。预览可能漏掉小目标，离开前请保存复核记录。")}`
      : t(
          "Synthetic CT-like volumes · native 2 mm voxels. Orange marks an unmatched focus. The dots show sampled liver surfaces and approximate centres.",
          "合成体模 · 原网格体素边长 2 mm。橙色为未匹配目标。点云显示肝表面采样与目标中心示意。",
        );
  }
  function change(key) {
    choice = Number(key);
    side = 0;
    visit.value = "0";
    index = 1;
    method = "rigid";
    $("#simulate").hidden = !!choice;
    $("#pair-source").textContent = choice
      ? t(
          "Local HCC review · AI labels · 3 mm display",
          "本地 HCC 复核 · AI 标注 · 显示网格 3 mm",
        ) +
        (local[choice - 1].ambiguous
          ? t(" · Multiple CT references", " · 存在多重 CT 引用")
          : "")
      : t("Synthetic reference · known translation", "合成参考 · 已知平移");
    const options = choice
      ? Object.entries(methods())
      : [
          ["identity", t("Before alignment", "对齐前")],
          ["rigid", t("Known shift corrected", "校正已知平移")],
        ];
    choose($("#pair-method"), options, method, (k) => {
      method = k;
      load();
    });
    load();
  }
  if (local)
    choose(
      $("#pair-case"),
      [
        ["0", t("Synthetic phantom", "合成体模")],
        ...local.map((item, i) => [
          String(i + 1),
          "HCC " + item.alias.slice(-2),
        ]),
      ],
      "0",
      change,
    );
  else $("#pair-case").remove();
  change("0");
  z.oninput = yaw.oninput = paint;
  visit.oninput = () => setVisit(+visit.value);
  detector.onchange = load;
  slices.forEach(
    (canvas, s) =>
      (canvas.onclick = (e) => {
        if (!pair) return;
        const v = pair.volumes[s],
          [, height, width] = v.shape,
          rect = canvas.getBoundingClientRect();
        const i = Math.floor(((e.clientX - rect.left) * width) / rect.width),
          j = Math.floor(((e.clientY - rect.top) * height) / rect.height);
        const code = v.overlay[(+z.value * height + j) * width + i];
        setVisit(s, code > 1 ? code - 1 : undefined);
      }),
  );
}
