import { matches, planContext, surfaceGeometry } from "./plan-spec.js";
import { prepare, kji } from "./plan-engine.js";
import { requireValid, systems } from "./vascular.js";

export function unpack(id, c, refs, meta, bundle, packed) {
  const context = planContext(id, c, refs);
  context.schemaVersion = 2;
  requireValid(
    meta.mode === "reference" &&
      meta.version === 3 &&
      meta.caseId === id &&
      meta.liverVoxels === c.liver &&
      meta.maskSha256 === refs.maskSha256 &&
      meta.labelsSha256 === refs.labelsSha256 &&
      meta.grid.shapeKji.join() === c.shape.join() &&
      meta.grid.spacingKjiMm.join() === c.sp.join(),
    "source",
  );
  const layers = {};
  let offset = 0;
  for (const key of systems) {
    const { tree } = bundle[key];
    const info = meta.systems[key];
    requireValid(
      tree.mode === "reference" &&
        tree.system === key &&
        ["<u2", "<u4"].includes(info.dtype),
      "tree",
    );
    const Type = info.dtype === "<u2" ? Uint16Array : Uint32Array;
    const bytes = Type.BYTES_PER_ELEMENT * c.liver;
    const codes = new Type(packed.slice(offset, offset + bytes));
    offset += bytes;
    const counts = new Uint32Array(tree.edges.length + 1);
    for (let i = 0; i < codes.length; i++) counts[codes[i]]++;
    requireValid(
      codes.length === c.liver &&
        counts.every(
          (n, i) => info.bySegmentVoxels[i].reduce((s, x) => s + x, 0) === n,
        ),
      "territories",
    );
    layers[key] = { tree, codes, bridgeIds: info.bridgeIds, counts };
  }
  requireValid(offset === packed.byteLength, "length");
  return { context, layers, c };
}

export function labelCenters(marks, c) {
  const centers = c.lesions.map(() => [0, 0, 0]);
  for (let n = 0; n < marks.length; n++) {
    const value = marks[n];
    if (!value) continue;
    const p = kji(n, c.shape);
    centers.forEach((sum, label) => {
      if (value & (1 << label)) for (let d = 0; d < 3; d++) sum[d] += p[d];
    });
  }
  return centers.map((sum, i) =>
    sum.map((x, d) => (x * c.sp[d]) / c.lesions[i].n).reverse(),
  );
}

export function defaultPlans(data, plans) {
  const { tree, counts } = data.layers.PV;
  const edge = tree.edges.reduce(
    (a, b, i) => (counts[i + 1] > counts[a + 1] ? i : a),
    0,
  );
  const geometries = [
    surfaceGeometry(plans[0].surface),
    {
      kind: "territories",
      system: "PV",
      branchIds: [tree.edges[edge].id],
      includeDescendants: false,
    },
    surfaceGeometry(plans[3].surface),
    surfaceGeometry(plans[2].surface),
  ];
  return geometries.map((geometry) => ({
    ...structuredClone(data.context),
    planId: crypto.randomUUID(),
    revision: 1,
    vascularReview: {},
    geometry,
  }));
}

export function importPlan(raw, data) {
  let spec = structuredClone(raw);
  if (spec.schemaVersion === 1) {
    requireValid(
      spec.mode === "reference" &&
        typeof spec.planId === "string" &&
        /^[a-zA-Z0-9_.-]{1,128}$/.test(spec.planId) &&
        Number.isSafeInteger(spec.revision) &&
        spec.revision > 0 &&
        Object.keys(spec.researchConstraints).every(
          (key) => key === "requestedMarginMm",
        ) &&
        !("vascularReview" in spec) &&
        spec.inputRefs &&
        !("vascularSha256" in spec.inputRefs),
      "source",
    );
    const compatible = (g) =>
      g.kind === "union"
        ? g.children.every(compatible)
        : ["segments", "plane", "sphere", "bezier"].includes(g.kind);
    requireValid(compatible(spec.geometry), "source");
    spec.schemaVersion = 2;
    spec.inputRefs.vascularSha256 = data.context.inputRefs.vascularSha256;
    spec.vascularReview = {};
    spec.planId = crypto.randomUUID();
    spec.revision = 1;
  }
  prepare(spec, data);
  return spec;
}

export function comparisons(plans) {
  const eligible = plans.filter(
    (p) =>
      p.result &&
      !p.result.constraintChecks.some((check) => check.status !== "met") &&
      p.spec.targetLabelIds.length,
  );
  return plans.map((p) => {
    if (!eligible.includes(p)) return null;
    const targets = [...p.spec.targetLabelIds].sort().join();
    const a = p.result.volumetry;
    return !eligible.some((q) => {
      if (
        [...q.spec.targetLabelIds].sort().join() !== targets ||
        !matches(p.spec.researchConstraints, q.spec.researchConstraints)
      )
        return false;
      const b = q.result.volumetry;
      return (
        b.removedVoxels <= a.removedVoxels &&
        b.retainedTargetMl <= a.retainedTargetMl &&
        (b.removedVoxels < a.removedVoxels ||
          b.retainedTargetMl < a.retainedTargetMl)
      );
    });
  });
}
