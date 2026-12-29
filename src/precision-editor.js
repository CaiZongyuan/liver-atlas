import { $, t, table, pct } from "./common.js";
import { surfaceGeometry } from "./plan-spec.js";
import { orient, systems } from "./vascular.js";

export const labels = () => ({
  segments: t("Segments", "肝段"),
  territories: t("PV region", "门静脉几何区"),
  plane: t("Plane", "平面"),
  bezier: t("Bézier", "曲面"),
  sphere: t("Sphere", "球体"),
  ellipsoid: t("Ellipsoid", "椭球"),
  union: t("Union", "组合"),
});
export const parts = (g) =>
  g.kind === "union" ? g.children.flatMap(parts) : [g];
export const selection = (name, values, active) =>
  `<select aria-label="${name}">${values.map(([key, label]) => `<option value="${key}" ${String(key) === String(active) ? "selected" : ""}>${label}</option>`).join("")}</select>`;
const format = (x) => Number(x.toFixed(4));
const num = (key, x, name, minimum = "") =>
  `<label>${name}<input type="number" min="${minimum}" step="any" data-value="${key}" value="${x == null ? "" : format(x)}"></label>`;
const xyz = (name, key, values) =>
  `<div class="coord"><b>${name}</b>${values.map((v, i) => num(key + "." + i, v, "XYZ"[i], key === "radiiMm" ? 0 : "")).join("")}</div>`;
function parameters(g, branch) {
  const side = `<label id="side-select">${t("Remove side", "移除侧")}${selection(
    t("Side", "移除侧"),
    [
      ["negative", t("Negative", "负侧")],
      ["positive", t("Positive", "正侧")],
    ],
    g.removedSide,
  )}</label>`;
  if (g.kind === "segments")
    return `<div class="segment-buttons">${Array.from({ length: 8 }, (_, i) => `<button type="button" data-seg="${i + 1}" aria-pressed="${g.ids.includes(i + 1)}">S${i + 1}</button>`).join("")}</div>`;
  if (g.kind === "territories")
    return `<p>${g.branchIds.join(" · ")}</p><button id="pv-toggle">${g.branchIds.includes(branch) ? t("Remove", "移除") : t("Add", "加入")} ${branch}</button><label><input type="checkbox" id="descendants" ${g.includeDescendants ? "checked" : ""}>${t("Include reviewed descendants", "包含已审核的下游分支")}</label><small>${t("Single-edge regions use geometric proximity. Subtrees require reviewed root paths.", "单边区域按几何近邻划分。选择子树需要先审核根路径。")}</small>`;
  if (g.kind === "bezier")
    return `<label id="height-axis">${t("Height axis (mm)", "高度轴（mm）")}${selection(
      t("Height axis", "高度轴"),
      [
        ["X", "X · Z × Y"],
        ["Y", "Y · X × Z"],
        ["Z", "Z · Y × X"],
      ],
      g.axis || "X",
    )}</label><div class="lattice">${g.controlsMm.map(([x], i) => num("controlsMm." + i + ".0", x, 1 + i)).join("")}</div>${side}`;
  const position = xyz(t("Center mm", "中心 mm"), "pointMm", g.pointMm);
  const place = `<button id="use-point">${t("Use CT cursor", "移至 CT 选点")}</button>`;
  if (g.kind === "plane")
    return (
      position + xyz(t("Normal", "法向量"), "normal", g.normal) + place + side
    );
  return (
    position +
    (g.kind === "sphere"
      ? num("radiusMm", g.radiusMm, t("Radius mm", "半径 mm"), 0)
      : xyz(t("Radii mm", "半轴 mm"), "radiiMm", g.radiiMm)) +
    place
  );
}

export function editPanel(view, assets) {
  const { grid, centers, plans } = assets;
  const { c, layers } = grid;
  const { spec } = view.current();
  const leaves = parts(spec.geometry);
  const names = labels();
  const current = Math.min(view.part, leaves.length - 1);
  const g = leaves[current];
  const pv = layers.PV.tree.edges[view.indices.PV].id;
  const branch = layers[view.system].tree.edges[view.indices[view.system]].id;
  const constraints = spec.researchConstraints;
  const panel = $("#edit-panel");
  const criteriaOpen = $("#criteria")?.open;
  panel.innerHTML = `<div class="between"><b>${t("Targets", "目标标签")}</b><small>${spec.targetLabelIds.length} / ${c.lesions.length}</small></div>
    <div class="flex">${c.lesions.map((_, i) => `<button data-target="${i + 1}" aria-pressed="${spec.targetLabelIds.includes(String(i + 1))}">${i + 1}</button>`).join("")}</div>
    <h3>${t("Removal geometry", "切除区域")}</h3>
    <div class="flex">${leaves.map((part, i) => `<button type="button" data-part="${i}" aria-pressed="${i === current}">${i + 1} · ${names[part.kind]}</button>`).join("")}<button id="add-part">+ ${t("Union", "并集")}</button></div>
    <div class="flex" id="kind">${selection(
      t("Geometry", "几何类型"),
      Object.entries(names).filter(([key]) => key !== "union"),
      g.kind,
    )}${leaves.length > 1 ? `<button id="drop-part">${t("Delete part", "删除此区域")}</button>` : ""}</div>
    <div id="parameters">${parameters(g, pv)}</div>
    <details id="criteria" ${criteriaOpen ? "open" : ""}><summary>${t("Research constraints", "研究约束")}</summary>
    ${num("requestedMarginMm", constraints.requestedMarginMm, t("Margin mm", "几何切缘 mm"), 0)}
    ${num("minimumCoverage", constraints.minimumCoverage, t("Coverage 0–1", "覆盖率 0–1"), 0)}
    <button id="protect" aria-pressed="${constraints.protectedBranchIds?.includes(branch) || false}">${t("Protect", "保护")} ${branch}</button>
    <p class="caption">${constraints.protectedBranchIds?.join(" · ") || ""}</p></details>`;
  const atCursor = () => view.cursor.map((x, d) => x * c.sp[d]).reverse();
  const newPart = (kind) => {
    if (kind === "territories")
      return { kind, system: "PV", branchIds: [pv], includeDescendants: false };
    if (kind === "ellipsoid")
      return { kind, pointMm: atCursor(), radiiMm: [10, 10, 10] };
    if (kind === "sphere") return { kind, pointMm: atCursor(), radiusMm: 10 };
    return surfaceGeometry(plans.find((p) => p.surface.type === kind).surface);
  };
  function replace(list, selected = current) {
    view.part = Math.max(0, Math.min(list.length - 1, selected));
    view.edit((draft) => {
      draft.geometry =
        list.length === 1 ? list[0] : { kind: "union", children: list };
    });
  }
  function mutate(fn) {
    view.edit((draft) => fn(parts(draft.geometry)[current]));
  }
  function toggle(list, key) {
    return list.includes(key) ? list.filter((x) => x !== key) : [...list, key];
  }
  panel.querySelectorAll("[data-target]").forEach(
    (b) =>
      (b.onclick = () => {
        const id = b.dataset.target;
        const center = centers[id - 1];
        view.cursor = center
          .slice()
          .reverse()
          .map((x, d) => Math.round(x / c.sp[d]));
        view.edit((draft) => {
          draft.targetLabelIds = toggle(draft.targetLabelIds, id).sort(
            (a, b) => a - b,
          );
        });
      }),
  );
  panel.querySelectorAll("[data-part]").forEach(
    (b) =>
      (b.onclick = () => {
        view.part = +b.dataset.part;
        editPanel(view, assets);
      }),
  );
  panel.querySelectorAll("[data-seg]").forEach(
    (b) =>
      (b.onclick = () =>
        mutate((part) => {
          part.ids = toggle(part.ids, +b.dataset.seg).sort();
        })),
  );
  $("#kind select").onchange = (e) =>
    replace(leaves.with(current, newPart(e.target.value)));
  $("#add-part").onclick = () =>
    replace([...leaves, newPart("sphere")], leaves.length);
  if ($("#drop-part"))
    $("#drop-part").onclick = () =>
      replace(leaves.filter((_, i) => i !== current));
  if ($("#use-point"))
    $("#use-point").onclick = () =>
      mutate((part) => {
        part.pointMm = atCursor();
      });
  if ($("#height-axis select"))
    $("#height-axis select").onchange = (e) =>
      mutate((part) => {
        const old = "XYZ".indexOf(part.axis || "X");
        const axis = "XYZ".indexOf(e.target.value);
        const center = plans[1].surface.pointMm;
        const lengths = c.shape.map((n, d) => (n - 1) * c.sp[d] + 10).reverse();
        part.axis = e.target.value;
        part.controlsMm = part.controlsMm.map(([height], n) => [
          height - center[old] + center[axis],
          -5 + (lengths[(axis + 1) % 3] * (n % 4)) / 3,
          -5 + (lengths[(axis + 2) % 3] * Math.floor(n / 4)) / 3,
        ]);
      });
  if ($("#side-select select"))
    $("#side-select select").onchange = (e) =>
      mutate((part) => {
        part.removedSide = e.target.value;
      });
  if ($("#pv-toggle")) {
    $("#pv-toggle").disabled =
      g.branchIds.length === 1 && g.branchIds[0] === pv;
    $("#pv-toggle").onclick = () =>
      mutate((part) => {
        part.branchIds = toggle(part.branchIds, pv);
      });
    $("#descendants").onchange = (e) =>
      mutate((part) => {
        part.includeDescendants = e.target.checked;
      });
  }
  $("#protect").onclick = () =>
    view.edit((draft) => {
      const values = toggle(constraints.protectedBranchIds || [], branch);
      if (values.length) draft.researchConstraints.protectedBranchIds = values;
      else delete draft.researchConstraints.protectedBranchIds;
    });
  panel.querySelectorAll("[data-value]").forEach(
    (input) =>
      (input.onchange = () => {
        const path = input.dataset.value.split(".");
        const key = path.pop();
        const value = input.valueAsNumber;
        if (input.closest("#criteria"))
          view.edit((draft) => {
            if (!input.value) delete draft.researchConstraints[key];
            else draft.researchConstraints[key] = value;
          });
        else
          mutate((part) => {
            let obj = part;
            for (const k of path) obj = obj[k];
            obj[key] = value;
          });
      }),
  );
}

export function branchPanel(view, assets) {
  const { grid, meta, bundle } = assets,
    { c, layers } = grid;
  const s = view.system,
    layer = layers[s],
    index = view.indices[s];
  const { tree, counts } = layer,
    edge = tree.edges[index],
    row = meta.systems[s];
  const { spec, result } = view.current();
  const event = result?.vesselImpact[s].events[edge.id];
  const reviews = spec.vascularReview[s] || [];
  const component = tree.nodes.find((n) => n.id === edge.source).component;
  const existing = reviews.find(
    (r) => tree.nodes.find((n) => n.id === r.rootId).component === component,
  );
  const nodes = tree.nodes.filter(
    (n) => n.component === component && n.degree > 0,
  );
  const chosen =
    nodes.find((n) => n.id === view.root[s]) ||
    nodes.find((n) => n.id === existing?.rootId);
  const paths = chosen ? orient(layer, chosen.id) : new Map();
  const path = [];
  if (paths.has(edge.id))
    for (let key = edge.id; key; key = paths.get(key).parent) path.push(key);
  const forest = result?.vesselImpact[s].forest || {};
  const entry = forest[edge.id];
  const qc = row.auto.comparison;
  const failed = bundle[s].vmtk;
  const e = tree.edges.find((e) => e.id === failed.id);
  const short =
    failed.lengthMm <
    Math.hypot(...e.kji[0].map((x, d) => (x - e.kji.at(-1)[d]) * c.sp[d]));
  const ml = (count) => (count * c.unit).toFixed(2) + " mL";
  const status = {
    crossing: t("Crossing", "跨界"),
    fullyRemoved: t("Removed", "已移除"),
    intact: t("Intact", "完整"),
    unknown: t("Unknown", "未知"),
  };
  const reviewOpen = $("#root-review")?.open;
  $("#branch-panel").innerHTML =
    `<div class="flex">${systems.map((key) => `<button data-system="${key}" aria-pressed="${key === s}">${key}</button>`).join("")}
    <span id="pick-edge">${selection(
      t("Branch", "分支"),
      tree.edges.map((e, i) => [
        i,
        e.id + " · " + e.lengthMm.toFixed(1) + " mm",
      ]),
      index,
    )}</span>
    <button id="locate">${t("Locate", "定位")}</button></div>
    <p>${edge.id} · ${ml(counts[index + 1])} · ${event ? status[event.status] : "…"} · ${entry ? `${t("Depth", "深度")} ${entry.depth} · ${entry.parent || t("Root", "根")}` : t("Path unknown", "根路径未知")}</p>
    <div class="flex">${(event?.crossingsKji || [])
      .map((p, i) => {
        const near = result.vesselImpact[s].crossingEvidence[edge.id][i];
        const text = near.labelIds.length
          ? ` · #${near.labelIds.join("/")} · ${near.distanceMm.toFixed(2)} mm`
          : "";
        return `<button data-cross="${i}">KJI ${p.join(" / ")}${text}</button>`;
      })
      .join("")}</div>
    <small>${t("Components", "连通分量")} ${tree.components} · ${t("Cycle rank", "环秩")} ${tree.cycleRank} · ${t("Unassigned", "几何归属未知")} ${ml(counts[0])}</small>
    <details><summary>${t("Overlap with adjusted segments", "与校正肝段的交叠")}</summary>${table(
      ["S1–8", "mL"],
      row.bySegmentVoxels[index + 1].map((n, i) => [
        "S" + (i + 1),
        (n * c.unit).toFixed(2),
      ]),
    )}</details>
    <details id="root-review" ${reviewOpen ? "open" : ""}><summary>${t("Review a root path", "审核根节点与路径")}</summary>
    <p class="caption">${s === "PV" ? t("Verify the hilar inlet on CT.", "在 CT 上确认肝门入口。") : t("Verify the outlet to the IVC. Paths run outwards from the outlet.", "在 CT 上核实下腔静脉连接。路径从流出端向外计算。")} ${t("Only confirm the inspected path. Other paths stay unknown.", "只确认已复核路径。其余路径保留未知状态。")}</p>
    <div id="node-pick">${selection(t("Root node", "根节点"), [["", t("Root unknown", "根未知")], ...nodes.map((n) => [n.id, "#" + n.id + " · KJI " + n.kji.join(", ")])], chosen?.id ?? "")}</div>
    <p>${path.slice().reverse().join(" → ") || t("No unique bridge path", "无已选的唯一根路径")}</p>
    <label>${t("CT evidence", "CT 证据")}<input id="evidence" type="text" maxlength="300"></label>
    <div class="flex"><button id="confirm-path" ${path.length ? "" : "disabled"}>${t("Record reviewed path", "记录已审核路径")}</button><button id="clear-path" ${existing ? "" : "disabled"}>${t("Clear component review", "清除此分量的审核")}</button></div><p class="caption" id="previous-review"></p></details>
    <details><summary>${t("Reference and automatic graph QC", "参考图与自动图质控")}</summary>
    <p>${t("Reference Lee-26, automatic 008 + ExtraTrees. Geometric overlap only.", "参考图 Lee-26，自动图 008 + ExtraTrees。仅比较几何覆盖。")}</p>
    <p>${t("Auto components / cycles", "自动图分量 / 环秩")} ${row.auto.components} / ${row.auto.cycleRank} · ${t("Branch coverage within 2 mm", "当前分支 2 mm 内覆盖率")} ${qc.edgeCoverage2mm ? pct(qc.edgeCoverage2mm[index]) : "—"}</p>
    <p>VMTK ${failed.id} · ${short ? t("Failed endpoint span", "未跨越两端点") : t("Spans endpoint distance", "路径长度达到端点间距")}</p>
    <small>${t("Same-edge ties recovered", "同边等距恢复体素")} ${row.qc.sameEdgeTies} · ${t("Ambiguous ties", "歧义等距")} ${row.qc.ambiguousTies}</small></details>`;
  const draftKey = [spec.planId, s, chosen?.id, edge.id].join("/");
  const evidenceInput = $("#evidence");
  if (view.note?.key === draftKey) evidenceInput.value = view.note.text;
  evidenceInput.oninput = () => {
    view.note = { key: draftKey, text: evidenceInput.value };
  };
  $("#previous-review").textContent = existing
    ? existing.reviewedAt + " · " + existing.evidence
    : "";
  $("#branch-panel")
    .querySelectorAll("[data-system]")
    .forEach(
      (b) =>
        (b.onclick = () =>
          view.select(b.dataset.system, view.indices[b.dataset.system])),
    );
  $("#pick-edge select").onchange = (e) => view.select(s, +e.target.value);
  $("#locate").onclick = () => view.select(s, index);
  $("#branch-panel")
    .querySelectorAll("[data-cross]")
    .forEach(
      (b) =>
        (b.onclick = () =>
          view.goto(event.crossingsKji[+b.dataset.cross].map(Math.round))),
    );
  $("#node-pick select").onchange = (e) => {
    const root = e.target.value === "" ? null : +e.target.value;
    view.root[s] = root;
    if (root != null) view.goto(tree.nodes.find((n) => n.id === root).kji);
    branchPanel(view, assets);
  };
  function record(add) {
    const evidence = $("#evidence").value.trim();
    if (add && !evidence) {
      view.message(t("Record CT evidence first.", "请先填写 CT 复核证据。"));
      return;
    }
    view.note = null;
    view.edit((draft) => {
      const updated = reviews.filter((r) => r !== existing);
      if (add) {
        const prior = existing?.rootId === chosen.id ? existing : null;
        updated.push({
          rootId: chosen.id,
          edgeIds: [...new Set([...(prior?.edgeIds || []), ...path])],
          evidence: prior ? prior.evidence + " / " + evidence : evidence,
          reviewedAt: new Date().toISOString(),
        });
      }
      if (updated.length) draft.vascularReview[s] = updated;
      else delete draft.vascularReview[s];
      draft.mode = Object.keys(draft.vascularReview).length
        ? "assisted"
        : "reference";
    });
  }
  $("#confirm-path").onclick = () => record(true);
  $("#clear-path").onclick = () => record(false);
}
