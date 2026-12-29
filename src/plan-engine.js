import { matches, segmentGeometry } from "./plan-spec.js";
import {
  requireValid,
  systems,
  reviewedForest,
  selectedCodes,
  impact,
} from "./vascular.js";

const vector = (x) =>
  Array.isArray(x) && x.length === 3 && x.every(Number.isFinite);
const object = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const basis = (u) => [
  (1 - u) ** 3,
  3 * u * (1 - u) ** 2,
  3 * u * u * (1 - u),
  u ** 3,
];
const epsilon = 1e-9;

function heightField(points, c) {
  requireValid(
    Array.isArray(points) && points.length === 16 && points.every(vector),
    "bezier",
  );
  const [, y0, z0] = points[0],
    [, y1, z1] = points[15];
  const [d, h] = c.shape,
    [dz, dy] = c.sp;
  requireValid(
    y1 > y0 &&
      z1 > z0 &&
      y0 <= 0 &&
      z0 <= 0 &&
      y1 >= (h - 1) * dy &&
      z1 >= (d - 1) * dz,
    "bounds",
  );
  for (const [n, [, y, z]] of points.entries()) {
    requireValid(
      Math.abs(y - y0 - ((y1 - y0) * (n % 4)) / 3) < 1e-8 &&
        Math.abs(z - z0 - ((z1 - z0) * Math.floor(n / 4)) / 3) < 1e-8,
      "lattice",
    );
  }
  const columns = Array.from({ length: h }, (_, j) =>
    basis((j * dy - y0) / (y1 - y0)),
  );
  const rows = new Float64Array(d * h);
  for (let k = 0; k < d; k++) {
    const v = basis((k * dz - z0) / (z1 - z0));
    for (let j = 0; j < h; j++) {
      let x = 0;
      for (let n = 0; n < 16; n++)
        x += points[n][0] * columns[j][n % 4] * v[n >> 2];
      requireValid(Number.isFinite(x), "bezier");
      rows[k * h + j] = x;
    }
  }
  return rows;
}

const fields = {
  segments: 1,
  plane: 3,
  sphere: 2,
  ellipsoid: 2,
  bezier: 2,
  territories: 3,
  union: 1,
};
function compile(g, c, layer, forest) {
  requireValid(
    object(g) &&
      typeof g.kind === "string" &&
      Object.hasOwn(fields, g.kind) &&
      Object.keys(g).length ===
        fields[g.kind] + 1 + Number(g.kind === "bezier" && "axis" in g),
    "geometry",
  );
  const [dz, dy, dx] = c.sp;
  if (g.kind === "union") {
    requireValid(Array.isArray(g.children) && g.children.length, "union");
    const parts = g.children.map((child) => compile(child, c, layer, forest));
    return (k, j, i, tag, pv) => {
      for (const predicate of parts)
        if (predicate(k, j, i, tag, pv)) return true;
      return false;
    };
  }
  if (g.kind === "segments") {
    const bits = segmentGeometry(g.ids).ids.reduce((s, id) => s | (1 << id), 0);
    return (k, j, i, tag) => Boolean(bits & (1 << ((tag >> 8) & 15)));
  }
  if (g.kind === "territories") {
    const codes = selectedCodes(layer, forest, g);
    return (k, j, i, tag, pv) => codes.has(pv);
  }
  const side = g.removedSide === "negative" ? -1 : 1;
  if (g.kind === "plane" || g.kind === "bezier")
    requireValid(["positive", "negative"].includes(g.removedSide), "side");
  if (g.kind === "bezier") {
    const axis = g.axis === undefined ? "X" : g.axis;
    requireValid(["X", "Y", "Z"].includes(axis), "axis");
    const [d, h, w] = c.shape;
    if (axis === "Y") {
      const y = heightField(g.controlsMm, {
        shape: [w, d, h],
        sp: [dx, dz, dy],
      });
      return (k, j, i) => side * (j * dy - y[i * d + k]) >= -epsilon;
    }
    if (axis === "Z") {
      const z = heightField(g.controlsMm, {
        shape: [h, w, d],
        sp: [dy, dx, dz],
      });
      return (k, j, i) => side * (k * dz - z[j * w + i]) >= -epsilon;
    }
    const x = heightField(g.controlsMm, c);
    return (k, j, i) => side * (i * dx - x[k * h + j]) >= -epsilon;
  }
  requireValid(vector(g.pointMm), "point");
  const [x, y, z] = g.pointMm;
  if (g.kind === "plane") {
    requireValid(vector(g.normal), "normal");
    const length = Math.hypot(...g.normal);
    requireValid(length > 0 && Number.isFinite(length), "normal");
    const [a, b, d] = g.normal.map((v) => (side * v) / length);
    return (k, j, i) =>
      (i * dx - x) * a + (j * dy - y) * b + (k * dz - z) * d >= -epsilon;
  }
  if (g.kind === "sphere") {
    requireValid(Number.isFinite(g.radiusMm) && g.radiusMm > 0, "radius");
    const r2 = (g.radiusMm + epsilon) ** 2;
    return (k, j, i) =>
      (i * dx - x) ** 2 + (j * dy - y) ** 2 + (k * dz - z) ** 2 <= r2;
  }
  requireValid(vector(g.radiiMm) && Math.min(...g.radiiMm) > 0, "radii");
  const [rx, ry, rz] = g.radiiMm;
  return (k, j, i) =>
    ((i * dx - x) / rx) ** 2 +
      ((j * dy - y) / ry) ** 2 +
      ((k * dz - z) / rz) ** 2 <=
    1 + 1e-12;
}

export function prepare(spec, { context, c, layers }) {
  const {
    geometry,
    planId,
    revision,
    targetLabelIds,
    researchConstraints,
    vascularReview,
    mode,
    ...fixed
  } = spec;
  const {
    targetLabelIds: labels,
    mode: baseMode,
    researchConstraints: defaults,
    ...identity
  } = context;
  requireValid(
    matches(fixed, identity) &&
      typeof planId === "string" &&
      /^[a-zA-Z0-9_.-]{1,128}$/.test(planId) &&
      Number.isSafeInteger(revision) &&
      revision > 0,
    "identity",
  );
  const unique = (values, all) =>
    Array.isArray(values) &&
    new Set(values).size === values.length &&
    values.every((x) => all.includes(x));
  requireValid(unique(targetLabelIds, labels), "labels");
  requireValid(
    object(vascularReview) &&
      Object.entries(vascularReview).every(
        ([s, r]) => systems.includes(s) && Array.isArray(r) && r.length,
      ) &&
      mode === (Object.keys(vascularReview).length ? "assisted" : baseMode),
    "mode",
  );
  const forests = {};
  for (const key of systems)
    forests[key] = reviewedForest(layers[key], vascularReview[key]);
  const constraints = researchConstraints;
  requireValid(
    object(constraints) &&
      Object.keys(constraints).every((key) =>
        ["requestedMarginMm", "minimumCoverage", "protectedBranchIds"].includes(
          key,
        ),
      ),
    "constraints",
  );
  for (const key of ["requestedMarginMm", "minimumCoverage"])
    if (key in constraints) {
      const value = constraints[key];
      requireValid(
        Number.isFinite(value) &&
          value >= 0 &&
          (key !== "minimumCoverage" || value <= 1),
        "threshold",
      );
    }
  if ("protectedBranchIds" in constraints)
    requireValid(
      unique(
        constraints.protectedBranchIds,
        systems.flatMap((s) => layers[s].tree.edges.map((e) => e.id)),
      ),
      "branches",
    );
  return { forests, contains: compile(geometry, c, layers.PV, forests.PV) };
}

// Split face centers at the midpoint of their widest physical extent. Bounds prune distant faces.
function faceIndex(points, spacing) {
  if (points.length <= 16) return { points };
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (const p of points)
    for (let d = 0; d < 3; d++) {
      lo[d] = Math.min(lo[d], p[d]);
      hi[d] = Math.max(hi[d], p[d]);
    }
  const width = lo.map((x, d) => (hi[d] - x) * spacing[d]);
  const axis = width.indexOf(Math.max(...width));
  const center = (lo[axis] + hi[axis]) / 2;
  const left = [],
    right = [];
  for (const p of points) (p[axis] < center ? left : right).push(p);
  return {
    axis,
    center,
    left: faceIndex(left, spacing),
    right: faceIndex(right, spacing),
  };
}
function nearest(node, p, spacing, best) {
  if (node.points) {
    for (const q of node.points) {
      let squared = 0;
      for (let d = 0; d < 3; d++) squared += ((p[d] - q[d]) * spacing[d]) ** 2;
      if (squared < best.squared) {
        best.squared = squared;
        best.point = q;
      }
    }
    return;
  }
  const delta = (p[node.axis] - node.center) * spacing[node.axis];
  nearest(delta < 0 ? node.left : node.right, p, spacing, best);
  if (delta * delta < best.squared)
    nearest(delta < 0 ? node.right : node.left, p, spacing, best);
}

export function kji(n, shape) {
  const [, h, w] = shape;
  return [Math.floor(n / (h * w)), Math.floor(n / w) % h, n % w];
}
export function indexOf([k, j, i], shape) {
  return (k * shape[1] + j) * shape[2] + i;
}
export function makeGrid(data) {
  const { c, tags, marks, layers } = data;
  const roi = new Uint32Array(c.liver);
  requireValid(
    tags.length === c.shape.reduce((n, x) => n * x, 1) &&
      marks.length === tags.length,
    "size",
  );
  let count = 0,
    lesions = 0;
  const labelPoints = c.lesions.map(() => []);
  for (let n = 0; n < tags.length; n++) {
    const tag = tags[n];
    if (Boolean(tag & 8) !== Boolean(marks[n])) throw Error("labels");
    if (tag & 1) {
      roi[count++] = n;
      if (tag & 8) {
        lesions++;
        const p = kji(n, c.shape);
        labelPoints.forEach((points, i) => {
          if (marks[n] & (1 << i)) points.push(p);
        });
      }
    }
  }
  requireValid(
    count === c.liver && systems.every((s) => layers[s].codes.length === count),
    "grid",
  );
  const labelTrees = labelPoints.map((points) =>
    points.length ? faceIndex(points, c.sp) : null,
  );
  return { ...data, roi, lesions, labelTrees };
}

function crossingEvidence(events, data) {
  const evidence = {};
  for (const [key, event] of Object.entries(events)) {
    if (!event.crossingsKji.length) continue;
    evidence[key] = event.crossingsKji.map((p) => {
      const distances = data.labelTrees.map((tree) => {
        const best = { squared: Infinity };
        if (tree) nearest(tree, p, data.c.sp, best);
        return Math.sqrt(best.squared);
      });
      const distanceMm = Math.min(...distances);
      const labelIds = distances.flatMap((value, i) =>
        Math.abs(value - distanceMm) <= 1e-8 ? [String(i + 1)] : [],
      );
      return {
        labelIds,
        distanceMm: Number.isFinite(distanceMm) ? distanceMm : null,
      };
    });
  }
  return evidence;
}

function constraints(spec, rows, events, bound) {
  const checks = [];
  for (const name of ["requestedMarginMm", "minimumCoverage"]) {
    const threshold = spec.researchConstraints[name];
    if (threshold === undefined) continue;
    for (const row of rows.length ? rows : [null]) {
      const value =
        name === "minimumCoverage" ? row?.coverage : row?.signedMinMm;
      const error = name === "minimumCoverage" ? 0 : bound;
      let status = "unknown";
      if (value != null && value + error < threshold) status = "unmet";
      if (value != null && value - error >= threshold) status = "met";
      checks.push({ name, labelId: row?.labelId ?? null, status });
    }
  }
  for (const branchId of spec.researchConstraints.protectedBranchIds || []) {
    const event = events[branchId.split("-")[0]].events[branchId];
    checks.push({
      name: "protectedBranchIds",
      branchId,
      status:
        event.status === "intact"
          ? "met"
          : event.status === "unknown"
            ? "unknown"
            : "unmet",
    });
  }
  return checks;
}

export function evaluatePlan(spec, data) {
  const { c, tags, marks, layers, roi, lesions } = data;
  const { contains, forests } = prepare(spec, data);
  const [depth, h, w] = c.shape,
    slice = h * w;
  const removed = new Uint8Array(tags.length);
  const flags = new Uint8Array(roi.length);
  const rows = spec.targetLabelIds.map((labelId) => ({
    labelId,
    inLiverVoxels: 0,
    retainedVoxels: 0,
    signedMinMm: null,
    evidence: null,
  }));
  const targetBits = rows.reduce((bits, r) => bits | (1 << (r.labelId - 1)), 0);
  let retainedVoxels = 0,
    retainedLesions = 0,
    retainedTargets = 0,
    removedTargets = 0;
  for (let r = 0; r < roi.length; r++) {
    const n = roi[r];
    const cut = contains(
      Math.floor(n / slice),
      Math.floor(n / w) % h,
      n % w,
      tags[n],
      layers.PV.codes[r],
    );
    if (cut) {
      removed[n] = 1;
      flags[r] = 1;
    } else {
      retainedVoxels++;
      if (marks[n]) retainedLesions++;
    }
    if (marks[n] & targetBits) {
      if (cut) removedTargets++;
      else retainedTargets++;
    }
  }
  const impactBySystem = {};
  for (const key of systems) {
    const info = impact(layers[key], forests[key], c.shape, tags, removed);
    impactBySystem[key] = {
      ...info,
      crossingEvidence: crossingEvidence(info.events, data),
      atRisk: 0,
      unknown: 0,
    };
  }
  const { PV, HV } = impactBySystem;
  let union = 0,
    intersection = 0,
    unknownEither = 0;
  const faces = [];
  const map = new Int32Array(depth * h).fill(-1);
  for (let r = 0; r < roi.length; r++) {
    const n = roi[r],
      i = n % w,
      j = Math.floor(n / w) % h,
      k = Math.floor(n / slice);
    if (!removed[n]) {
      const pv = PV.lookup[layers.PV.codes[r]],
        hv = HV.lookup[layers.HV.codes[r]];
      if (pv === 1) PV.atRisk++;
      if (hv === 1) HV.atRisk++;
      if (pv === 2) PV.unknown++;
      if (hv === 2) HV.unknown++;
      if (pv === 1 || hv === 1) union++;
      if (pv === 1 && hv === 1) intersection++;
      if (pv === 2 || hv === 2) unknownEither++;
      flags[r] = (pv << 1) | (hv << 3);
    }
    if (i + 1 < w && tags[n + 1] & 1 && removed[n] !== removed[n + 1]) {
      faces.push([k, j, i + 0.5]);
      const row = k * h + j;
      map[row] = map[row] === -1 ? i : -2;
    }
    if (j + 1 < h && tags[n + w] & 1 && removed[n] !== removed[n + w])
      faces.push([k, j + 0.5, i]);
    if (
      k + 1 < depth &&
      tags[n + slice] & 1 &&
      removed[n] !== removed[n + slice]
    )
      faces.push([k + 0.5, j, i]);
  }
  const tree = faces.length ? faceIndex(faces, c.sp) : null;
  for (let r = 0; r < roi.length; r++) {
    const n = roi[r];
    if (!(marks[n] & targetBits)) continue;
    const p = kji(n, c.shape),
      best = { squared: Infinity };
    if (tree) nearest(tree, p, c.sp, best);
    const signed = Math.sqrt(best.squared) * (removed[n] ? 1 : -1);
    for (const row of rows) {
      if (!(marks[n] & (1 << (row.labelId - 1)))) continue;
      row.inLiverVoxels++;
      if (!removed[n]) row.retainedVoxels++;
      if (tree && (row.signedMinMm === null || signed < row.signedMinMm)) {
        row.signedMinMm = signed;
        row.evidence = {
          cropKji: p,
          interfacePointMm: best.point.map((x, d) => x * c.sp[d]).reverse(),
        };
      }
    }
  }
  for (const row of rows) {
    row.removedVoxels = row.inLiverVoxels - row.retainedVoxels;
    row.coverage = row.inLiverVoxels
      ? row.removedVoxels / row.inLiverVoxels
      : null;
    row.retainedMl = row.retainedVoxels * c.unit;
    row.removedMl = row.removedVoxels * c.unit;
    row.outsideLiverMl =
      (c.lesions[row.labelId - 1].n - row.inLiverVoxels) * c.unit;
  }
  for (const key of systems) {
    const layer = impactBySystem[key];
    layer.knownVoxels = retainedVoxels - layer.unknown;
    layer.atRiskMl = layer.knownVoxels ? layer.atRisk * c.unit : null;
    layer.unknownMl = layer.unknown * c.unit;
    layer.forest = Object.fromEntries(forests[key]);
    delete layer.lookup;
  }
  const both = PV.knownVoxels && HV.knownVoxels;
  const bound = Math.hypot(...[...c.sp].sort((a, b) => b - a).slice(0, 2)) / 2;
  const step = Math.max(1, Math.ceil(faces.length / 2600));
  return {
    flags,
    map,
    cut: faces.filter((_, i) => i % step === 0),
    byTarget: rows,
    faceSamplingBoundMm: bound,
    planId: spec.planId,
    revision: spec.revision,
    constraintChecks: constraints(spec, rows, impactBySystem, bound),
    vesselImpact: {
      PV,
      HV,
      unknownEitherMl: unknownEither * c.unit,
      observedUnionMl: both ? union * c.unit : null,
      observedIntersectionMl: both ? intersection * c.unit : null,
    },
    volumetry: {
      liverVoxels: c.liver,
      retainedVoxels,
      removedVoxels: c.liver - retainedVoxels,
      retainedFraction: retainedVoxels / c.liver,
      retainedMl: retainedVoxels * c.unit,
      removedMl: (c.liver - retainedVoxels) * c.unit,
      retainedLesionUnionMl: retainedLesions * c.unit,
      retainedTargetMl: retainedTargets * c.unit,
      removedTargetMl: removedTargets * c.unit,
      nonTumorDenominatorMl: (c.liver - lesions) * c.unit,
      nonTumorFraction:
        c.liver === lesions
          ? null
          : (retainedVoxels - retainedLesions) / (c.liver - lesions),
    },
  };
}
