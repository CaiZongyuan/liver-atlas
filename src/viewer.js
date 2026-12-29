import { overlays } from "./spatial-view.js";
import * as T from "three";
import { colors, inflate, palette, t } from "./common.js";

function decode(buffer) {
  const names = new TextDecoder(),
    arrays = {};
  let offset = 0;
  while (offset < buffer.byteLength) {
    const name = names.decode(new Uint8Array(buffer, offset, 8)).trim();
    offset += 8;
    const header = new DataView(buffer, offset, 8);
    const n = header.getUint32(0, true),
      k = header.getUint32(4, true);
    offset += 8;
    const raw = new Int16Array(buffer, offset, n * 3);
    offset += n * 6;
    const coords = new Float32Array(n * 3);
    for (let i = 0; i < coords.length; i += 3) {
      coords[i] = raw[i] / 100;
      coords[i + 1] = raw[i + 2] / 100;
      coords[i + 2] = -raw[i + 1] / 100;
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.BufferAttribute(coords, 3));
    geom.setIndex(new T.BufferAttribute(new Uint16Array(buffer, offset, k), 1));
    geom.computeVertexNormals();
    offset += k * 2;
    arrays[name] = geom;
  }
  return arrays;
}

export async function createViewer(host, id, mode, signal, sync) {
  const hero = mode === "home";
  const canvas = host.querySelector("canvas");
  const bundles = [mode === "veins" ? id + "-veins" : id];
  if (["review", "risk", "precision"].includes(mode))
    bundles.push(id + "-labels");
  if (["segments", "plan", "review", "dual"].includes(mode))
    bundles.push(id + "-parts");
  if (mode === "compare" || mode === "plan") bundles.push(id + "-error");
  const payloads = await Promise.all(bundles.map((x) => inflate(x + ".mesh")));
  if (signal.aborted) return;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
  } catch {
    host.innerHTML = `<img class="fallback" src="./data/cover.webp" alt="${t("Reference liver", "肝脏示意图")}"><p>${t("Enable WebGL for interactive 3D.", "开启 WebGL 以使用三维交互。")}</p>`;
    return;
  }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-140, 140, 140, -140, 1, 1200),
    model = new T.Group();
  scene.add(model);
  camera.position.z = 560;
  scene.add(new T.HemisphereLight(0xfff9ed, 0xe7bdb5, 1.6));
  for (const [x, y, z, strength] of [
    [-3, 4, 3, 2.2],
    [4, 1, -2, 2.6],
    [0, -4, 1, 0.45],
  ]) {
    const light = new T.DirectionalLight(0xffffff, strength);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const objects = {};
  for (const buf of payloads) {
    for (const [name, geometry] of Object.entries(decode(buf))) {
      const mat = new T.MeshPhongMaterial({
        shininess: 28,
        specular: 0x363534,
      });
      objects[name] = new T.Mesh(geometry, mat);
      model.add(objects[name]);
    }
  }
  const shell = objects.liver;
  // Increase opacity at grazing angles to reveal the outer contour without hiding the veins.
  if (shell)
    shell.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `diffuseColor.a *= 0.52 + 1.32 * pow(1.0 - abs(dot(normalize(vViewPosition), normalize(normal))), 1.5);\n#include <opaque_fragment>`,
      );
    };
  const bounds = new T.Box3().setFromObject(shell || model),
    center = bounds.getCenter(new T.Vector3()),
    size = bounds.getSize(new T.Vector3());
  for (const obj of Object.values(objects))
    obj.geometry.translate(-center.x, -center.y, -center.z);
  if (mode === "review") {
    const ring = new T.Mesh(
      new T.RingGeometry(1, 1.1, 48),
      new T.MeshBasicMaterial({
        color: 0xac4022,
        depthTest: false,
        transparent: true,
        side: T.DoubleSide,
      }),
    );
    ring.renderOrder = 5;
    objects.cursor = ring;
    model.add(ring);
  }
  const overlay = [
    "risk",
    "dual",
    "graph",
    "surface",
    "bezier",
    "precision",
  ].includes(mode)
    ? overlays(model, center)
    : null;
  let pitch = mode === "bezier" ? 0.1 : 0.12,
    yaw = mode === "bezier" ? -1.22 : -0.35,
    zoom = 1,
    drag = null,
    active = {};
  function render() {
    if (!signal.aborted) renderer.render(scene, camera);
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const ratio = w / h;
    camera.top = Math.max(size.y * 0.58, (size.x * 0.56) / ratio);
    camera.bottom = -camera.top;
    camera.right = camera.top * ratio;
    camera.left = -camera.right;
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    render();
  }
  function show(name, color, alpha = 1, order = 0) {
    const o = objects[name];
    if (!o || alpha <= 0) return;
    o.visible = true;
    o.material.color.set(color);
    o.material.opacity = alpha;
    o.material.transparent = alpha < 1;
    o.material.depthWrite = alpha === 1;
    o.renderOrder = order;
    return o;
  }
  function draw(opt = active) {
    active = opt;
    const {
      opacity = 0.48,
      hidden = [],
      focus = 0,
      removed = [],
      progress = 0,
      compare = "whole",
      layer = "both",
    } = opt;
    for (const m of Object.values(objects)) {
      m.visible = false;
      m.position.set(0, 0, 0);
    }
    if (typeof opt.yaw === "number") yaw = opt.yaw;
    if (typeof opt.pitch === "number") pitch = opt.pitch;
    model.rotation.set(
      pitch,
      yaw + Math.sin(progress * Math.PI) * 0.65,
      0,
      "YXZ",
    );
    if (mode === "review") {
      if (layer === "plan") {
        for (let i = 1; i <= 8; i++)
          if (!removed.includes(i)) show("S" + i, colors.hit, 0.33, 1);
      } else {
        show("liver", colors.liver, 0.21, 2);
        show("pv", colors.pv, 0.54, 1);
        show("hv", colors.hv, 0.54, 1);
      }
      if (focus) {
        const target = show("L" + (focus - 1), "#ffb50b", 1, 3);
        target.material.emissive.setHex(0x633400);
        target.geometry.computeBoundingSphere();
        const bounds = target.geometry.boundingSphere;
        const ring = objects.cursor;
        ring.position.copy(bounds.center);
        ring.scale.setScalar(Math.max(10, bounds.radius + 3));
        ring.quaternion.copy(model.quaternion).invert();
        ring.visible = true;
      }
    } else if (mode === "bezier") {
      show("liver", colors.liver, 0.14, 2);
      show("tumor", colors.tumor, 0.95, 2);
      show("pv", colors.pv, 0.72, 1);
      show("hv", colors.hv, 0.72, 1);
    } else if (mode === "surface") {
      show("liver", colors.liver, 0.12, 2);
      show("tumor", colors.tumor, 0.9, 2);
      show("pv", colors.pv, 0.32, 1);
      show("hv", colors.hv, 0.32, 1);
    } else if (mode === "precision") {
      show("liver", colors.liver, 0.1, 2);
      show("pv", colors.pv, opt.system === "PV" ? 0.35 : 0.08, 1);
      show("hv", colors.hv, opt.system === "HV" ? 0.35 : 0.08, 1);
      for (const key of Object.keys(objects)) {
        if (key.startsWith("L"))
          show(
            key,
            colors.tumor,
            opt.targets?.includes(String(Number(key.slice(1)) + 1)) ? 1 : 0.18,
            2,
          );
      }
    } else if (mode === "graph") {
      show("liver", colors.liver, 0.13, 2);
      show("tumor", colors.tumor, 0.76, 2);
      if (opt.system)
        show(
          opt.system.toLowerCase(),
          colors[opt.system.toLowerCase()],
          0.22,
          1,
        );
    } else if (mode === "risk") {
      show("liver", colors.liver, 0.15, 2);
      show("pv", colors.pv, opt.tree === "portal" ? 0.5 : 0.07, 1);
      show("hv", colors.hv, opt.tree === "hepatic" ? 0.5 : 0.07, 1);
      for (const key of Object.keys(objects))
        if (key.startsWith("L")) {
          show(key, colors.tumor, key === "L" + (focus - 1) ? 1 : 0.26, 2);
        }
    } else if (mode === "segments") {
      palette.forEach((c, i) =>
        show("S" + (i + 1), c, !focus || i === focus - 1 ? 1 : 0.055),
      );
    } else if (mode === "plan" || mode === "dual") {
      const travel = T.MathUtils.smoothstep(progress, 0.35, 0.85),
        fade = 1 - T.MathUtils.smoothstep(progress, 0.64, 0.95);
      const dx = removed.some((i) => i > 4) ? -1 : 1;
      for (let i = 1; i <= 8; i++) {
        const cut = removed.includes(i);
        const piece = show(
          "S" + i,
          cut ? "#d55c3a" : "#399a89",
          cut ? 0.38 * fade : 0.41,
          2,
        );
        const lesion = show(
          "T" + i,
          cut ? "#a32654" : "#efae16",
          cut ? fade : 1,
        );
        if (cut)
          for (const obj of [piece, lesion])
            if (obj) obj.position.set(dx * travel * 65, travel * 16, 0);
      }
      if (opt.remnant) show("rem", "#5861b8", 0.43, 3);
    } else if (mode === "veins") {
      if (layer === "both" && compare === "veins")
        for (const k of ["miss", "extra", "hit"]) show(k, colors[k]);
      else if (layer === "prediction") show("pred", colors.extra);
      else {
        if (compare !== "hv") show("pv", colors.pv);
        if (compare !== "pv") show("hv", colors.hv);
      }
    } else if (mode === "compare") {
      const [refs, pred] = {
        whole: [["liver"], "whole"],
        tumor: [["tumor"], "ai"],
        veins: [["pv", "hv"], "vessels"],
      }[compare];
      if (layer !== "prediction")
        for (const k of refs) show(k, colors.miss, layer === "both" ? 0.68 : 1);
      if (layer !== "reference")
        show(pred, colors.extra, layer === "both" ? 0.58 : 1, 1);
    } else {
      for (const [k, c] of Object.entries(colors))
        if (!hidden.includes(k))
          show(k, c, k === "liver" ? opacity : 1, k === "liver" ? 2 : 0);
    }
    overlay?.update(opt.spatial);
    render();
  }
  const receive = (p, y, z) => {
    pitch = p;
    yaw = y;
    zoom = z;
    resize();
    draw();
  };
  sync?.add(receive);
  function changed() {
    if (sync) for (const listener of sync) listener(pitch, yaw, zoom);
    else {
      resize();
      draw();
    }
  }
  let travelPixels = 0;
  canvas.onpointerup = (e) => {
    if (!drag || travelPixels > 4 || !active.onPick) return;
    const rect = canvas.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) * 2) / rect.width - 1,
        1 - ((e.clientY - rect.top) * 2) / rect.height,
      ),
      camera,
    );
    if (mode === "surface") {
      ray.params.Points.threshold = 2;
      const hit = ray.intersectObjects(overlay.cuts(), false)[0];
      if (hit) active.onPick(hit.index);
      return;
    }
    if (mode === "graph" || mode === "precision") {
      ray.params.Line.threshold = 2;
      const hit = ray.intersectObjects(overlay.paths(), false)[0];
      if (hit) active.onPick(hit.object.userData.edge, hit.index);
      else if (mode === "precision") {
        ray.params.Points.threshold = 2;
        const face = ray.intersectObjects(overlay.cuts(), false)[0];
        if (face) active.onCut?.(face.index);
      }
      return;
    }
    const targets = Object.entries(objects).filter(([key]) =>
      key.startsWith("L"),
    );
    const hit = ray.intersectObjects(
      targets.map(([, obj]) => obj),
      false,
    )[0];
    if (hit)
      active.onPick(
        Number(targets.find(([, obj]) => obj === hit.object)[0].slice(1)),
      );
  };
  canvas.onpointerdown = (e) => {
    travelPixels = 0;
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY];
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    travelPixels += Math.hypot(e.clientY - drag[1], e.clientX - drag[0]);
    pitch += (e.clientY - drag[1]) * 0.01;
    yaw += (e.clientX - drag[0]) * 0.01;
    drag = [e.clientX, e.clientY];
    changed();
  };
  canvas.onlostpointercapture = () => (drag = null);
  const scale = (delta) => {
    zoom = T.MathUtils.clamp(zoom * delta, 0.6, 4);
    changed();
  };
  canvas.onwheel = (e) => {
    if (hero && !e.ctrlKey) return;
    e.preventDefault();
    scale(Math.exp(-e.deltaY * 0.001));
  };
  canvas.onkeydown = (e) => {
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      yaw += e.key === "ArrowLeft" ? -0.2 : e.key === "ArrowRight" ? 0.2 : 0;
      pitch += e.key === "ArrowUp" ? -0.2 : e.key === "ArrowDown" ? 0.2 : 0;
      changed();
    }
  };
  host
    .querySelectorAll("[data-zoom]")
    .forEach((b) => (b.onclick = () => scale(+b.dataset.zoom)));
  host.querySelector("[data-reset]").onclick = () => {
    pitch = mode === "bezier" ? 0.1 : 0.12;
    yaw = mode === "bezier" ? -1.22 : -0.35;
    zoom = 1;
    changed();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  draw();
  resize();
  host.classList.add("loaded");
  signal.addEventListener(
    "abort",
    () => {
      observer.disconnect();
      sync?.delete(receive);
      overlay?.clear();
      for (const m of Object.values(objects)) {
        m.geometry.dispose();
        m.material.dispose();
      }
      renderer.dispose();
      renderer.forceContextLoss();
    },
    { once: true },
  );
  return draw;
}
