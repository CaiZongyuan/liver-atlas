import { readFileSync, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { analyzeLabels, volumes } from "../src/review-data.js";
import { defaultPlans, importPlan, unpack } from "../src/precision-data.js";
import { evaluatePlan, makeGrid } from "../src/plan-engine.js";
import { branchEvent, reviewedForest, selectedCodes } from "../src/vascular.js";
import {
  bezierBounds,
  liveGeometry,
  planContext,
  readSegmentPlan,
  segmentGeometry,
  surfaceGeometry,
} from "../src/plan-spec.js";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { checkOncology } from "./check-oncology.mjs";
const folder = "public/data/";
checkOncology(folder + "oncology/");
const cases = JSON.parse(readFileSync(folder + "cases.json"));
assert.equal(Object.keys(cases).length, 10);
const v2 = folder + "v2/";
const manifest = JSON.parse(readFileSync(v2 + "manifest.json"));
assert.equal(manifest.version, 2);
assert.equal(manifest.license, "CC BY 4.0");
assert.deepEqual(manifest.units, ["mm", "mL"]);
assert.deepEqual(
  Object.keys(manifest.sha256).sort(),
  readdirSync(v2)
    .filter((n) => n !== "manifest.json")
    .sort(),
);
for (const [name, hash] of Object.entries(manifest.sha256)) {
  assert.match(
    name,
    /^((split|clicks|cohort)\.json|case(0[1-9]|10)-(models\.(json|bits)|split\.bits)|case0[123]-(graph\.json|(plane|bezier)\.bits|(plans|regions)\.(json|bits)))$/,
  );
  const src = readFileSync(v2 + name);
  assert.equal(createHash("sha256").update(src).digest("hex"), hash, name);
  if (name.endsWith(".json"))
    assert.doesNotMatch(
      src.toString(),
      /PatientID|InstanceUID|DICOM|[A-Z]:\\|User(s)?[/]/i,
    );
}
const cohort = JSON.parse(readFileSync(v2 + "cohort.json"));
const { all, ten, others, thin, thick, single, multiple } = cohort.groups;
assert.equal(cohort.mode, "auto");
assert.equal(cohort.samplingUnit, "patient");
assert.equal(all.n, 197);
assert.equal(ten.n, 10);
assert.deepEqual(cohort.cutoffsMl, [0, 0.01, 0.05, 0.1, 0.5, 1]);
for (const pair of [
  [ten, others],
  [thin, thick],
  [single, multiple],
]) {
  for (const key of ["n", "targets"])
    assert.equal(pair[0][key] + pair[1][key], all[key]);
  for (const i of [0, 1])
    for (const metric of ["tp", "fp", "fn"])
      for (const threshold of ["iou0.1", "iou0.25", "iou0.5"]) {
        assert.equal(
          pair[0][threshold][i][metric] + pair[1][threshold][i][metric],
          all[threshold][i][metric],
        );
      }
}
for (const group of Object.values(cohort.groups)) {
  assert.equal(group.dice.n, group.n);
  assert.equal(group.hd95Mm.n, group.surfaceDice2mm.n);
  for (const i of [0, 1]) {
    assert.ok(group.hd95Mm.n <= group.n - group.empty[i]);
    const { tp, fp } = group["iou0.1"][i];
    assert.deepEqual(group.froc[i][0], [tp, fp]);
    assert.equal(group.froc[i].length, cohort.cutoffsMl.length);
    for (const threshold of ["iou0.1", "iou0.25", "iou0.5"]) {
      const row = group[threshold][i];
      assert.equal(row.tp + row.fn, group.targets);
      assert.equal(
        row.sizes.reduce((s, v) => s + v[0], 0),
        row.tp,
      );
      assert.equal(
        row.sizes.reduce((s, v) => s + v[1], 0),
        group.targets,
      );
    }
  }
}
assert.deepEqual(
  readdirSync(folder + "v3").sort(),
  ["case01", "case02", "case03"].flatMap((id) => [id + ".bits", id + ".json"]),
);
for (const name of readdirSync(folder)) {
  if (["v2", "v3", "oncology"].includes(name)) continue;
  const src = readFileSync(folder + name);
  assert.match(name, /\.(webp|json|mask|mesh|bits)$/);
  if (name.endsWith(".webp")) {
    assert.equal(src.toString("ascii", 8, 12), "WEBP");
    for (let i = 12; i < src.length - 7;) {
      const tag = src.toString("ascii", i, i + 4);
      assert.ok(
        ["VP8 ", "VP8X", "VP8L", "ALPH"].includes(tag),
        name + " metadata: " + tag,
      );
      const n = src.readUInt32LE(i + 4);
      i += 8 + n + (n % 2);
    }
  }
  if (name.endsWith(".mesh")) {
    const mesh = gunzipSync(src);
    let offset = 0;
    while (offset < mesh.length) {
      const n = mesh.readUInt32LE(offset + 8),
        k = mesh.readUInt32LE(offset + 12);
      assert(n > 0 && k % 3 === 0);
      offset += 16 + n * 6;
      for (let j = 0; j < k; j++, offset += 2)
        assert(mesh.readUInt16LE(offset) < n, name);
    }
    assert.equal(offset, mesh.length);
  }
}
for (const [id, c] of Object.entries(cases)) {
  const data = gunzipSync(readFileSync(folder + id + ".mask"));
  const predicted = gunzipSync(readFileSync(v2 + id + "-split.bits"));
  const split = JSON.parse(readFileSync(v2 + "split.json"));
  assert.equal(split.mode, "auto");
  assert.equal(predicted.length * 2, data.length);
  for (const [code, system] of [
    [1, "PV"],
    [2, "HV"],
  ]) {
    let reference = 0,
      positive = 0,
      hit = 0;
    for (let i = 0; i < predicted.length; i++) {
      const tag = data[i * 2];
      if (predicted[i] > 3) throw Error("invalid vessel label");
      if (!(tag & 1)) continue;
      if (tag & (code * 2)) reference++;
      if (predicted[i] === code) {
        positive++;
        if (tag & (code * 2)) hit++;
      }
    }
    assert.ok(
      Math.abs(
        split.scores[id][system].dice - (2 * hit) / (reference + positive),
      ) < 1e-7,
    );
  }
  if (c.whole) {
    const graphs = JSON.parse(readFileSync(v2 + id + "-graph.json"));
    const reportPlans = JSON.parse(readFileSync(v2 + id + "-plans.json"));
    assert.equal(reportPlans.mode, "reference");
    assert.equal(reportPlans.distanceScaleMm, 0.01);
    const masks = gunzipSync(readFileSync(v2 + id + "-plans.bits"));
    assert.equal(masks.length, data.length / 2);
    const [depth, height, width] = c.shape;
    assert.equal(reportPlans.plans.length, 4);
    checkPlanSpec(id, c, reportPlans.plans);
    reportPlans.plans.forEach((p, idx) => {
      let retained = 0,
        removed = 0,
        target = 0;
      for (let n = 0; n < masks.length; n++) {
        const tag = data[2 * n];
        if (!(tag & 1)) {
          if (masks[n]) throw Error("plan outside liver");
          continue;
        }
        if (masks[n] & (1 << idx)) removed++;
        else {
          retained++;
          if (tag & 8) target++;
        }
      }
      assert.equal(retained + removed, c.liver);
      for (const [count, ml] of [
        [retained, p.retainedMl],
        [removed, p.removedMl],
        [target, p.retainedTargetMl],
      ])
        assert.ok(Math.abs(count * c.unit - ml) < 0.001);
      for (const key of ["PV", "HV"]) {
        const crossed = graphs[key].tree.edges.filter(
          (e) =>
            new Set(
              e.kji.map(
                ([k, j, i]) => masks[(k * height + j) * width + i] & (1 << idx),
              ),
            ).size === 2,
        );
        assert.deepEqual(
          crossed.map((e) => e.id),
          p.edges[key].crossed,
        );
      }
      if (!p.slicerMl) return;
      const uv = gunzipSync(
        readFileSync(v2 + id + "-" + p.surface.type + ".bits"),
      );
      const size = depth * height;
      assert.equal(uv.length, size * 10);
      for (let n = 0; n < size; n++) {
        const x = uv.readUInt16LE(2 * n);
        assert.ok(x < width);
        assert.equal(
          uv.readUInt16LE(2 * (size + n)),
          data[2 * (n * width + x)] & 1,
        );
      }
    });
    const report = JSON.parse(readFileSync(v2 + id + "-regions.json"));
    assert.equal(report.mode, "reference");
    const regions = gunzipSync(readFileSync(v2 + id + "-regions.bits"));
    const n = data.length / 2;
    assert.equal(regions.length, 3 * n);
    for (const [offset, system] of [
      [0, "PV"],
      [n, "HV"],
    ]) {
      const rows = report.systems[system].byEdgeSegmentMl;
      assert.equal(rows.length, graphs[system].tree.edges.length + 1);
      const sums = rows.map(() => new Uint32Array(8));
      for (let i = 0; i < n; i++) {
        const code = regions[i + offset];
        if (data[i * 2] & 1) sums[code][(data[i * 2 + 1] & 15) - 1]++;
        else if (code) throw Error("territory outside liver");
      }
      rows.forEach((row, j) =>
        row.forEach((v, s) =>
          assert.ok(Math.abs(sums[j][s] * c.unit - v) < 0.001),
        ),
      );
    }
    for (const [name, bit] of [
      ["PV", 2],
      ["HV", 4],
    ]) {
      const { tree, nearest, vmtk } = graphs[name];
      assert.equal(tree.mode, "reference");
      assert.equal(tree.directed, false);
      assert.equal(tree.system, name);
      const nodes = new Map(tree.nodes.map((n) => [n.id, n.kji]));
      const [, h, w] = c.shape;
      const voxel = ([z, y, x]) => {
        assert.ok(
          z >= 0 && z < c.shape[0] && y >= 0 && y < h && x >= 0 && x < w,
        );
        return data.readUInt16LE(2 * ((z * h + y) * w + x));
      };
      tree.edges.forEach((e, i) => {
        assert.equal(e.id, name + "-" + (i + 1));
        assert.deepEqual(nodes.get(e.source), e.kji[0]);
        assert.deepEqual(nodes.get(e.target), e.kji.at(-1));
        assert.equal(e.radiusMm.length, e.kji.length);
        let length = 0;
        e.kji.forEach((p, j) => {
          assert.ok(voxel(p) & bit);
          if (!j) return;
          const step = p.map((v, d) => Math.abs(v - e.kji[j - 1][d]));
          assert.equal(Math.max(...step), 1);
          length += Math.hypot(...step.map((v, d) => v * c.sp[d]));
        });
        assert.ok(Math.abs(e.lengthMm - length) < 1e-5);
      });
      assert.ok(tree.edges.some((e) => e.id === vmtk.id));
      for (const group of nearest)
        for (const item of group) {
          assert.ok(voxel(item.target) & 8);
          const p = tree.edges[item.edge].kji[item.step];
          assert.ok(
            Math.abs(
              Math.hypot(...p.map((v, d) => (v - item.target[d]) * c.sp[d])) -
                item.distanceMm,
            ) < 0.001,
          );
        }
    }
  }
  const labels = gunzipSync(readFileSync(v2 + id + "-models.bits"));
  const arena = JSON.parse(readFileSync(v2 + id + "-models.json"));
  assert.equal(arena.mode, "auto");
  const clicks = JSON.parse(readFileSync(v2 + "clicks.json"));
  assert.equal(clicks.mode, "reference");
  assert.equal(clicks.cases[id].before, arena.models[0].dice);
  assert.equal(clicks.cases[id].actions.length, 2);
  for (const { kji, dice } of clicks.cases[id].actions) {
    assert.ok(
      kji.every((v, i) => Number.isInteger(v) && v >= 0 && v < c.shape[i]),
    );
    assert.ok(dice >= 0 && dice <= 1);
  }
  assert.equal(labels.length, data.length);
  assert.equal(arena.models.length, 2);
  for (const [i, m] of arena.models.entries()) {
    const size = data.length / 2;
    const counts = new Uint32Array(m.candidates.length + 1);
    let hit = 0;
    for (let j = 0; j < size; j++) {
      const label = labels[i * size + j];
      if (label >= counts.length) throw Error(id + " invalid candidate");
      counts[label]++;
      if (label && data[2 * j] & 8) hit++;
    }
    assert.ok(
      Math.abs(m.dice - (2 * hit) / (size - counts[0] + c.target)) < 1e-9,
    );
    m.candidates.forEach(({ kji: [z, y, x], voxels }, j) => {
      assert.equal(counts[j + 1], voxels);
      assert.equal(
        labels[i * size + (z * c.shape[1] + y) * c.shape[2] + x],
        j + 1,
      );
    });
    for (const threshold of [0.1, 0.25, 0.5]) {
      const { matches, tp, fp, fn } = m["iou" + threshold];
      assert.equal(tp, matches.length);
      assert.equal(tp + fp, m.candidates.length);
      assert.equal(tp + fn, arena.targets.length);
      for (const key of ["candidate", "target"])
        assert.equal(new Set(matches.map((pair) => pair[key])).size, tp);
      assert.ok(matches.every((pair) => pair.iou >= threshold));
    }
  }
  assert.equal(data.length, 2 * c.shape.reduce((x, y) => x * y));
  const counts = Array(8).fill(0);
  let liver = 0,
    hit = 0,
    truth = 0,
    ai = 0;
  for (let i = 0; i < data.length; i += 2) {
    const v = data.readUInt16LE(i);
    liver += v & 1;
    if (v & 6) truth++;
    if (v & 64) ai++;
    if (v & 6 && v & 64) hit++;
    if (c.counts && v & 1) counts[((v >> 8) & 15) - 1]++;
  }
  if (c.counts) {
    const labels = gunzipSync(readFileSync(folder + id + "-labels.bits"));
    const tags = new Uint16Array(data.buffer, data.byteOffset, data.length / 2);
    assert.equal(labels.length, tags.length);
    for (let j = 0; j < tags.length; j++)
      assert.equal(!!labels[j], !!(tags[j] & 8));
    checkSpatial(id, c, tags, labels);
    checkPrecision(id, c, tags, labels);
    const result = analyzeLabels(tags, labels, c);
    assert.equal(result.union, c.target);
    result.rows.forEach((row, i) => {
      assert.equal(row.n, c.lesions[i].n);
      assert.equal(row.hit, c.lesions[i].hit);
    });
    if (id === "case01") {
      assert.equal(result.rows[0].overlaps[0].fraction, 1);
      assert.equal(result.rows[3].overlaps[0].n, 255);
      assert.equal(result.rows[2].hit, 0);
      assert.equal(result.plannedUnion, 1206);
      assert.equal(volumes(c, [5, 6, 7, 8]).tumor, 1206);
    }
  }
  assert.equal(liver, c.liver);
  if (c.counts) assert.deepEqual(counts, c.counts);
  assert(Math.abs((2 * hit) / (truth + ai) - c.veins.base.dice) < 1e-6, id);
}
console.log(
  "Verified ten case volumes and meshes, plus three spatial case labs.",
);
function checkPrecision(id, c, tags, marks) {
  const read = (dir, ext) => readFileSync(folder + dir + "/" + id + ext);
  const hash = (buffer) => createHash("sha256").update(buffer).digest("hex");
  const raw = read("v3", ".json"),
    meta = JSON.parse(raw);
  const packed = read("v3", ".bits");
  assert.equal(hash(packed), meta.territorySha256);
  assert.equal(meta.graphSha256, manifest.sha256[id + "-graph.json"]);
  assert.equal(meta.auto.splitSha256, manifest.sha256[id + "-split.bits"]);
  assert.equal(
    meta.auto.modelSha256,
    JSON.parse(readFileSync(v2 + "split.json")).sha256,
  );
  assert.doesNotMatch(raw.toString(), /PatientID|InstanceUID|DICOM|[A-Z]:\\/i);
  const refs = {
    vascularSha256: hash(raw),
    maskSha256: hash(readFileSync(folder + id + ".mask")),
    labelsSha256: hash(readFileSync(folder + id + "-labels.bits")),
  };
  const data = unpack(
    id,
    c,
    refs,
    meta,
    JSON.parse(read("v2", "-graph.json")),
    Uint8Array.from(gunzipSync(packed)).buffer,
  );
  const grid = makeGrid({ ...data, tags, marks });
  const { plans } = JSON.parse(read("v2", "-plans.json"));
  const expected = gunzipSync(read("v2", "-plans.bits"));
  const [base, region] = defaultPlans(data, plans);
  const r = evaluatePlan(region, grid);
  const index = data.layers.PV.tree.edges.findIndex(
    (e) => e.id === region.geometry.branchIds[0],
  );
  assert.equal(r.volumetry.removedVoxels, data.layers.PV.counts[index + 1]);
  assert.throws(() =>
    importPlan(
      { ...region, geometry: { ...region.geometry, includeDescendants: true } },
      data,
    ),
  );
  assert.throws(() =>
    importPlan(
      { ...region, inputRefs: { ...refs, vascularSha256: "expired" } },
      data,
    ),
  );
  for (const [i, plan] of plans.entries()) {
    const result = evaluatePlan(
      { ...base, geometry: surfaceGeometry(plan.surface) },
      grid,
    );
    for (let n = 0; n < grid.roi.length; n++) {
      if ((result.flags[n] & 1) !== ((expected[grid.roi[n]] >> i) & 1))
        throw Error(id + " voxel mismatch");
    }
    assert.equal(result.volumetry.retainedTargetMl, plan.retainedTargetMl);
    assert.equal(result.vesselImpact.unknownEitherMl, plan.retainedMl);
    for (const s of ["PV", "HV"]) {
      assert.equal(result.vesselImpact[s].atRiskMl, null);
      const events = Object.entries(result.vesselImpact[s].events);
      assert.deepEqual(
        events.filter(([, e]) => e.status === "crossing").map(([id]) => id),
        plan.edges[s].crossed,
      );
    }
  }
}

const phantom = {
  tree: {
    nodes: [{ id: 0, degree: 1, component: 1 }],
    edges: [
      [0, 1],
      [1, 2],
      [1, 3],
    ].map(([source, target], n) => ({ source, target, id: "PV-" + (n + 1) })),
  },
  bridgeIds: ["PV-1", "PV-2", "PV-3"],
};
const review = {
  rootId: 0,
  edgeIds: phantom.bridgeIds,
  evidence: "phantom",
  reviewedAt: "synthetic",
};
const forest = reviewedForest(phantom, [review]);
assert.equal(forest.get("PV-2").parent, "PV-1");
assert.throws(() => reviewedForest(phantom, [review, review]));
assert.throws(() =>
  reviewedForest(phantom, [{ ...review, edgeIds: ["PV-2"] }]),
);
assert.deepEqual(
  [
    ...selectedCodes(phantom, forest, {
      system: "PV",
      includeDescendants: true,
      branchIds: ["PV-1"],
    }),
  ],
  [1, 2, 3],
);
assert.equal(
  branchEvent(
    [
      [0, 0, 0],
      [0, 0, 4],
    ],
    [1, 1, 5],
    [1, 1, 1, 1, 1],
    [0, 1, 0, 1, 0],
  ).crossingsKji.length,
  4,
);

function checkPlanSpec(id, c, plans) {
  const sha = (name) =>
    createHash("sha256")
      .update(readFileSync(folder + name))
      .digest("hex");
  const context = planContext(id, c, {
    maskSha256: sha(id + ".mask"),
    labelsSha256: sha(id + "-labels.bits"),
  });
  const spec = {
    ...context,
    planId: "baseline",
    revision: 1,
    geometry: segmentGeometry([8, 5, 7, 6]),
  };
  const ids = readSegmentPlan(JSON.parse(JSON.stringify(spec)), context);
  const [baseline, plane, sphere, curved] = plans;
  assert.deepEqual(spec.geometry, surfaceGeometry(baseline.surface));
  const preview = volumes(c, ids);
  assert.equal(preview.liver * c.unit, baseline.retainedMl);
  assert.equal(preview.tumor * c.unit, baseline.retainedTargetMl);
  assert.equal(preview.fraction, baseline.nonTumorFraction);
  assert.deepEqual(
    preview.perLabel.map((n) => n * c.unit),
    baseline.byLabel.map((r) => r.retainedMl),
  );
  assert.equal(surfaceGeometry(plane.surface).removedSide, "positive");
  assert.equal(surfaceGeometry(sphere.surface).kind, "sphere");
  const live = liveGeometry(bezierBounds(c, plane), 32, 0);
  assert.equal(live.removedSide, surfaceGeometry(curved.surface).removedSide);
  const controls = curved.surface.controlsMm.flat();
  assert.equal(live.controlsMm.length, 16);
  live.controlsMm
    .flat()
    .forEach((v, i) => assert.ok(Math.abs(v - controls[i]) < 1e-9));
  for (const change of [
    { mode: "auto" },
    { schemaVersion: 2 },
    { caseId: "other" },
    { grid: {} },
    { inputRefs: { ...context.inputRefs, maskSha256: "stale" } },
    { geometry: live },
    { targetLabelIds: [] },
    { revision: 0 },
  ])
    assert.throws(() => readSegmentPlan({ ...spec, ...change }, context));
  for (const invalid of [[0], [9], [true], [1, 1]])
    assert.throws(() => segmentGeometry(invalid));
}

function checkSpatial(id, c, tags, labels) {
  const read = (suffix) => readFileSync(folder + id + suffix);
  const spatial = JSON.parse(read("-spatial.json"));
  const bands = gunzipSync(read("-bands.bits"));
  const faces = gunzipSync(read("-faces.bits"));
  const [depth, h, w] = c.shape;
  function index([k, j, i]) {
    assert(k >= 0 && k < depth && j >= 0 && j < h && i >= 0 && i < w);
    return (k * h + j) * w + i;
  }
  const distance = (a, b) =>
    Math.hypot(...a.map((x, j) => (x - b[j]) * c.sp[j]));
  for (const [name, bit] of [
    ["portal", 2],
    ["hepatic", 4],
  ]) {
    const routes = spatial[name].routes;
    assert.equal(routes.length, c.lesions.length);
    routes.forEach((r, i) => {
      assert(labels[index(r.target)] & (1 << i));
      assert(tags[index(r.vessel)] & bit);
      assert(Math.abs(distance(r.target, r.vessel) - r.mm) < 0.0001);
      assert(r.anchor >= 0 && r.anchor < r.path.length);
      let mm = 0;
      r.path.forEach((pt, k) => {
        const tag = tags[index(pt)];
        assert(tag & bit);
        assert.equal(r.missing[k], Number(!(tag & 64)));
        if (k) {
          assert(pt.every((v, d) => Math.abs(v - r.path[k - 1][d]) <= 1));
          mm += distance(pt, r.path[k - 1]);
        }
      });
      assert(Math.abs(mm - r.length) < 0.006);
      const { start, shape, offset } = spatial.regions[i];
      const [z, y, x] = r.target.map((v, d) => v - start[d]);
      assert.equal(bands[offset + (z * shape[1] + y) * shape[2] + x], 0);
      assert(offset + shape[0] * shape[1] * shape[2] <= bands.length);
    });
  }
  assert.equal(faces.length % 12, 0);
  for (let i = 0; i < faces.length; i += 12) {
    const [a, b, mask, z, y, x] = Array.from({ length: 6 }, (_, j) =>
      faces.readUInt16LE(i + j * 2),
    );
    const lo = index([z >> 1, y >> 1, x >> 1]);
    const hi = index([(z + 1) >> 1, (y + 1) >> 1, (x + 1) >> 1]);
    assert(a !== b && a !== 0 && b !== 0);
    assert.equal((tags[lo] >> 8) & 15, a);
    assert.equal((tags[hi] >> 8) & 15, b);
    assert.equal(tags[lo] & tags[hi] & 6, mask);
  }
}
