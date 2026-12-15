import { $, cases, t, dot, fetchData, inflate, link } from "./common.js";
import {
  loadScan,
  sliceCanvas,
  paintSlice,
  ring,
  wireSlice,
  transport,
  playback,
} from "./conference.js";
import { stats } from "./lab.js";

export async function riskMap(id, viewer, signal) {
  const c = cases[id],
    [, h, w] = c.shape;
  const [data, packed, scan, graphics, spatial] = await Promise.all([
    fetchData(id + "-spatial.json").then((r) => r.json()),
    inflate(id + "-bands.bits"),
    loadScan(id),
    import("./viewer.js"),
    import("./spatial-view.js"),
  ]);
  if (signal.aborted) return;
  const bands = new Uint8Array(packed),
    coord = (p) => spatial.worldPoint(p, c.sp, data.center);
  const chosen = +(location.hash.split("/")[4] || 1) - 1;
  let label = c.lesions[chosen] ? chosen : 0,
    kind = "portal",
    radius = 5,
    z,
    route,
    region,
    overlay;
  $("#exercise").innerHTML =
    `<p>${t("Click a gold label or use the selector, then choose a vein. Locate the closest pair of labeled voxels, then trace one connected centerline.", "点选金色标签或使用下拉框，再选择静脉。定位最近的一对标注体素，沿连通的中心线追踪。")}</p>
 <div class="between risk-tools"><label>${t("Target", "目标")}<select id="riskTarget">${c.lesions.map((v, i) => `<option value="${i}" ${label === i ? "selected" : ""}>${String(i + 1).padStart(2, "0")} · ${(v.n * c.unit).toFixed(2)} mL</option>`).join("")}</select></label><div class="flex"><button data-tree="portal"></button><button data-tree="hepatic"></button></div><label>${t("Distance band", "距离包络")}<input id="radius" type="range" min="0" max="10" value="5"><output id="rvalue"></output></label></div>
 <div class="practice-grid"><div class="panel">${viewer()}<div class="flex keys">${dot("#ffae16", t("Target", "目标"))}${dot("#f37f38", t("Nearby veins", "包络内静脉"))}${dot("#183539", t("Centerline", "中心线"))}${dot("#d9413e", t("AI gap", "AI 未覆盖"))}</div><div id="trace">${transport(t("Path", "路径"))}<div class="flex"><button id="proximal">${t("Root", "根端")}</button><button id="anchor">${t("Anchor", "近邻锚点")}</button><button id="distal">${t("Distal end", "远端")}</button><button id="gap">${t("Next AI gap", "下一处遗漏")}</button></div></div><small id="traceInfo"></small></div>
 <div class="panel">${sliceCanvas(c)}<div class="flex"><button id="toTarget"></button><button id="toVessel"></button><button id="plain">${t("CT only", "灰度")}</button></div><p class="caption" id="sliceHelp"></p></div></div>
 <div id="riskStats"></div><div class="method"><h3>${t("How to read this map", "如何解读风险地图")}</h3><p>${t("The black line joins reference voxel centers. Rings mark their own slices. The yellow band includes centers up to the selected distance from the target. Red trace points fall outside the combined AI mask. A zero distance means that labels intersect. It cannot establish invasion.", "黑线连接参考标签最近的两个体素中心。圆圈分别出现在各自层面。黄色包络按目标体素的最近距离计算。路径红点落在合并血管预测之外。0 mm 表示标签相交，无法据此判断侵犯。")}</p><p>${t("Each reference vein is clipped to the liver. The path follows a 26-neighbor skeleton from the widest sampled point in one component through a nearby anchor to a distal node. Orientation is geometric. Disconnected components are kept separate.", "参考静脉限于肝内。按 26 邻域构造骨架，从同一连通域的最粗采样点，经邻近锚点到远端节点。方向表示几何顺序，不能反映真实血流。断开的分支分别处理。")}</p></div>`;
  const draw = await graphics.createViewer(
    $("#exercise .scene"),
    id,
    "risk",
    signal,
  );
  if (signal.aborted) return;
  let raw = false;
  function band(k, j, i) {
    const [a, b, c] = region.start,
      [D, H, W] = region.shape;
    if (k < a || j < b || i < c || k >= a + D || j >= b + H || i >= c + W)
      return 11;
    return bands[region.offset + ((k - a) * H + j - b) * W + i - c];
  }
  function render() {
    draw?.({
      tree: kind,
      focus: label + 1,
      spatial: overlay,
      onPick: selectTarget,
    });
    const ctx = paintSlice(c, scan, z, (v, m, x, y) => {
      if (raw) return 0;
      const d = band(z, y, x),
        vein = v & (kind === "portal" ? 2 : 4);
      if (m & (1 << label)) return vein ? 0x2eddbc : 0xffb81a;
      if (vein)
        return d <= radius ? 0xff7c30 : kind === "portal" ? 0xd34836 : 0x3594d9;
      if (radius && d === radius) return 0xf0ce6c;
      return 0;
    });
    if (!raw) {
      for (const [i, [k, y, x]] of [route.target, route.vessel].entries())
        if (k === z) ring(ctx, x, y, i ? 5 : 10, i ? "#6bffeb" : "#ffde50");
      const [k, y, x] = route.path[overlay.step];
      if (overlay.trace && k === z) ring(ctx, x, y, 5, "white");
    }
    $("#plain").textContent = raw
      ? t("Show overlays", "恢复叠加")
      : t("CT only", "灰度");
    $("#sliceHelp").textContent = overlay.trace
      ? t("White ring follows the centerline.", "白圈跟随骨架位置。")
      : t(
          "Gold ring marks the target. Mint marks the vein.",
          "金圈为目标端，薄荷色圈为静脉端。",
        );
  }
  const player = playback(
    $("#trace .transport"),
    6,
    (n) => {
      overlay.trace = true;
      overlay.step = Math.round(n * (route.path.length - 1));
      z = route.path[overlay.step][0];
      $("#trace output").textContent =
        `${overlay.step + 1} / ${route.path.length}`;
      render();
    },
    signal,
  );
  function seekPoint(i) {
    raw = false;
    player.stop();
    player.seek(i / (route.path.length - 1));
  }
  function go(k) {
    player.stop();
    overlay.trace = false;
    z = k;
    render();
  }
  function load() {
    player.stop();
    route = data[kind].routes[label];
    region = data.regions[label];
    raw = false;
    const path = route.path.map(coord),
      missing = path.filter((_, i) => route.missing[i]);
    const shell = [],
      near = [],
      [D, H, W] = region.shape,
      [a, b, e] = region.start;
    for (let j = 0; j < D * H * W; j++) {
      const d = bands[region.offset + j];
      if (d > radius) continue;
      const k = a + Math.floor(j / (W * H)),
        y = b + (Math.floor(j / W) % H),
        x = e + (j % W);
      if (scan.tags[(k * h + y) * w + x] & (kind === "portal" ? 2 : 4))
        near.push(coord([k, y, x]));
      if (radius && d === radius) shell.push(coord([k, y, x]));
    }
    overlay = {
      path,
      missing,
      pair: [coord(route.target), coord(route.vessel)],
      near,
      shell,
      trace: false,
      step: 0,
    };
    $("#trace input").value = 0;
    $("#trace output").textContent = "1 / " + path.length;
    $("#trace").hidden = path.length === 1;
    $("#gap").disabled = missing.length === 0;
    $("#proximal").onclick = () => seekPoint(0);
    $("#anchor").onclick = () => seekPoint(route.anchor);
    $("#distal").onclick = () => seekPoint(path.length - 1);
    $("#gap").onclick = () => {
      const next = route.missing.findIndex((v, i) => v && i > overlay.step);
      seekPoint(next < 0 ? route.missing.indexOf(1) : next);
    };
    $("#rvalue").textContent = radius + " mm";
    $("#traceInfo").textContent =
      path.length === 1
        ? t(
            "Isolated skeleton point. No connected path here.",
            "孤立骨架点，此处没有可连续追踪的路径。",
          )
        : t(
            `${path.length} centerline samples · ${missing.length} outside AI · ${data[kind].components} components in this tree`,
            `${path.length} 个路径点 · ${missing.length} 个未被 AI 覆盖 · 该树共 ${data[kind].components} 个连通域`,
          );
    for (const btn of document.querySelectorAll("[data-tree]")) {
      const k = btn.dataset.tree;
      btn.textContent =
        (k === "portal" ? t("Portal", "门静脉") : t("Hepatic", "肝静脉")) +
        " " +
        data[k].routes[label].mm.toFixed(2) +
        " mm";
      btn.setAttribute("aria-pressed", k === kind);
    }
    $("#riskStats").innerHTML = stats([
      [route.mm.toFixed(2) + " mm", t("Closest centers", "最近体素中心")],
      [
        (near.length * c.unit).toFixed(3) + " mL",
        t("Vein inside band", "包络内静脉"),
      ],
      [route.length.toFixed(1) + " mm", t("Connected path", "连通路径")],
    ]);
    $("#toTarget").textContent =
      t("Target", "目标端") + " · " + (route.target[0] + 1);
    $("#toVessel").textContent =
      t("Vein", "静脉端") + " · " + (route.vessel[0] + 1);
    go(route.target[0]);
  }
  $("#riskTarget").onchange = (e) => selectTarget(+e.target.value);
  function selectTarget(index) {
    label = index;
    $("#riskTarget").value = index;
    history.replaceState(null, "", link(`risk/${id}/${label + 1}`));
    $("#lang").hash = location.hash.replace(
      /^#\/(en|zh)\//,
      t("#/zh/", "#/en/"),
    );
    load();
  }
  $("#radius").oninput = (e) => {
    radius = +e.target.value;
    load();
  };
  for (const b of document.querySelectorAll("[data-tree]"))
    b.onclick = () => {
      kind = b.dataset.tree;
      load();
    };
  $("#toTarget").onclick = () => {
    raw = false;
    go(route.target[0]);
  };
  $("#toVessel").onclick = () => {
    raw = false;
    go(route.vessel[0]);
  };
  $("#plain").onclick = () => {
    raw = !raw;
    render();
  };
  wireSlice(go);
  load();
}
