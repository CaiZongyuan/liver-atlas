export const systems = ["PV", "HV"];

export function requireValid(condition, reason) {
  if (!condition) throw Error(reason);
}

// Only bridges admit an unambiguous path. No edits are made to the source graph.
export function orient(layer, rootId, allowed = layer.bridgeIds) {
  const adjacent = new Map();
  const ids = new Set(allowed);
  for (const { id, source, target } of layer.tree.edges) {
    if (!ids.has(id) || !layer.bridgeIds.includes(id)) continue;
    for (const [from, to] of [
      [source, target],
      [target, source],
    ]) {
      if (!adjacent.has(from)) adjacent.set(from, []);
      adjacent.get(from).push({ to, id });
    }
  }
  const forest = new Map();
  const queue = [{ node: rootId, parent: null, depth: 1 }];
  for (const { node, parent, depth } of queue) {
    for (const { id, to } of adjacent.get(node) || []) {
      if (id === parent) continue;
      requireValid(!forest.has(id), "cycle");
      forest.set(id, {
        rootId,
        parent,
        depth,
        proximal: node,
        distal: to,
        children: [],
      });
      if (parent) forest.get(parent).children.push(id);
      queue.push({ node: to, parent: id, depth: depth + 1 });
    }
  }
  return forest;
}

export function reviewedForest(layer, reviews = []) {
  const components = new Set();
  const forest = new Map();
  for (const review of reviews) {
    const { rootId, edgeIds, evidence, reviewedAt } = review;
    const root = layer.tree.nodes.find((n) => n.id === rootId);
    requireValid(
      Object.keys(review).length === 4 &&
        root?.degree &&
        !components.has(root.component) &&
        Array.isArray(edgeIds) &&
        edgeIds.length &&
        typeof evidence === "string" &&
        evidence.trim() &&
        typeof reviewedAt === "string" &&
        reviewedAt.trim(),
      "review",
    );
    components.add(root.component);
    const paths = orient(layer, rootId, edgeIds);
    requireValid(paths.size === edgeIds.length, "unreachable");
    for (const [id, entry] of paths)
      forest.set(id, { ...entry, component: root.component });
  }
  return forest;
}

export function selectedCodes(layer, forest, geometry) {
  const ids = new Set(geometry.branchIds);
  requireValid(
    geometry.system === "PV" &&
      Array.isArray(geometry.branchIds) &&
      ids.size &&
      ids.size === geometry.branchIds.length &&
      typeof geometry.includeDescendants === "boolean",
    "territory",
  );
  if (geometry.includeDescendants) {
    for (const id of ids) requireValid(forest.has(id), "unreachable");
    for (const [id, entry] of forest) if (ids.has(entry.parent)) ids.add(id);
  }
  const codes = new Set();
  layer.tree.edges.forEach((edge, i) => {
    if (ids.has(edge.id)) codes.add(i + 1);
  });
  requireValid(codes.size === ids.size, "branch");
  return codes;
}

// Visit every voxel with a positive-length intersection, skipping corner-only contacts.
function* traverse(path) {
  yield [path[0], null];
  for (let s = 1; s < path.length; s++) {
    const start = path[s - 1],
      delta = path[s].map((x, i) => x - start[i]);
    const times = new Set([1]);
    for (const d of delta)
      for (let i = 0; i < Math.abs(d); i++) times.add((i + 0.5) / Math.abs(d));
    const sorted = [...times].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) {
      const t = sorted[i - 1],
        mid = (sorted[i] + t) / 2;
      yield [
        start.map((x, d) => Math.floor(x + delta[d] * mid + 0.5)),
        start.map((x, d) => x + delta[d] * t),
      ];
    }
  }
}

export function branchEvent(path, shape, tags, removed) {
  const [, h, w] = shape;
  let previous;
  const crossingsKji = [];
  for (const [point, boundary] of traverse(path)) {
    const [k, j, i] = point,
      n = (k * h + j) * w + i;
    if (point.some((x, d) => x < 0 || x >= shape[d]) || !(tags[n] & 1))
      return { status: "unknown", crossingsKji: [] };
    const cut = removed[n];
    if (previous !== undefined && previous !== cut) crossingsKji.push(boundary);
    previous = cut;
  }
  return {
    status: crossingsKji.length
      ? "crossing"
      : previous
        ? "fullyRemoved"
        : "intact",
    crossingsKji,
  };
}

export function impact(layer, forest, shape, tags, removed) {
  const events = {};
  for (const edge of layer.tree.edges)
    events[edge.id] = branchEvent(edge.kji, shape, tags, removed);
  const states = new Map([[null, 0]]);
  for (const [id, node] of forest) {
    const upstream = states.get(node.parent);
    const status = events[id].status;
    states.set(
      id,
      upstream === 2 || status === "unknown"
        ? 2
        : Number(upstream === 1 || status !== "intact"),
    );
  }
  const lookup = Uint8Array.from([
    2,
    ...layer.tree.edges.map((e) => states.get(e.id) ?? 2),
  ]);
  return { events, lookup };
}

export function assignment(layer, point, spacing) {
  const nearest = layer.tree.edges
    .map((edge) => {
      let squared = Infinity;
      for (const p of edge.kji) {
        let distance = 0;
        for (let d = 0; d < 3; d++)
          distance += ((p[d] - point[d]) * spacing[d]) ** 2;
        squared = Math.min(squared, distance);
      }
      return { id: edge.id, mm: Math.sqrt(squared) };
    })
    .sort((a, b) => a.mm - b.mm);
  return nearest.slice(0, 2);
}
