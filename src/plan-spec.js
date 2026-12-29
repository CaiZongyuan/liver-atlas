// Crop XYZ in millimeters, with KJI [0, 0, 0] at the first voxel center.
export function segmentGeometry(ids) {
  if (
    !Array.isArray(ids) ||
    !ids.every((i) => Number.isInteger(i) && i >= 1 && i <= 8) ||
    new Set(ids).size !== ids.length
  )
    throw Error("Invalid segment selection");
  return { kind: "segments", ids: [...ids].sort((a, b) => a - b) };
}

export function surfaceGeometry({ type, ...parameters }) {
  if (type === "segments") return segmentGeometry(parameters.ids);
  if (type === "plane") parameters.removedSide = "positive";
  else if (type === "bezier") parameters.removedSide = "negative";
  else if (type !== "sphere") throw Error("Unknown surface");
  return { kind: type, ...parameters };
}

export function bezierBounds(c, plan) {
  const [depth, height] = c.shape;
  const [dz, dy] = c.sp;
  return {
    x0: plan.surface.pointMm[0],
    y0: -5,
    y1: dy * (height - 1) + 5,
    z0: -5,
    z1: dz * (depth - 1) + 5,
  };
}

export function liveGeometry(bounds, delta, offset) {
  const { x0, y0, y1, z0, z1 } = bounds;
  const controlsMm = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const inner = row > 0 && row < 3 && col > 0 && col < 3;
      controlsMm.push([
        x0 + offset + (inner ? delta : 0),
        y0 + ((y1 - y0) * col) / 3,
        z0 + ((z1 - z0) * row) / 3,
      ]);
    }
  }
  return { kind: "bezier", controlsMm, removedSide: "negative" };
}

export function planContext(caseId, c, inputRefs) {
  return {
    schemaVersion: 1,
    caseId,
    mode: "reference",
    coordinateFrameId: caseId + ":crop-xyz-mm-v1",
    grid: { shapeKji: c.shape, spacingKjiMm: c.sp },
    inputRefs,
    targetLabelIds: c.lesions.map((_, i) => String(i + 1)),
    researchConstraints: {},
  };
}

// The segment editor can replay only whole-segment plans with all labels selected.
export function matches(value, expected) {
  if (expected === null) return value === null;
  if (typeof expected !== "object") return value === expected;
  return (
    value !== null &&
    typeof value === "object" &&
    Array.isArray(value) === Array.isArray(expected) &&
    Object.keys(value).length === Object.keys(expected).length &&
    Object.keys(expected).every((k) => matches(value[k], expected[k]))
  );
}

export function readSegmentPlan(spec, context) {
  const { planId, revision, geometry, ...saved } = spec;
  if (
    typeof planId !== "string" ||
    !/^[a-zA-Z0-9_.-]{1,128}$/.test(planId) ||
    !Number.isSafeInteger(revision) ||
    revision < 1 ||
    !matches(saved, context) ||
    geometry?.kind !== "segments" ||
    Object.keys(geometry).length !== 2
  )
    throw Error("Incompatible segment plan");
  return segmentGeometry(geometry.ids).ids;
}
