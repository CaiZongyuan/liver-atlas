import { cases, fetchData } from "./common.js";
import { sha256 } from "./plan-files.js";
import { labelCenters, unpack } from "./precision-data.js";
import { requireValid } from "./vascular.js";

async function bytes(name, expected) {
  const buffer = await (await fetchData(name)).arrayBuffer();
  if (expected) requireValid((await sha256(buffer)) === expected, "hash");
  return buffer;
}
const parse = (buffer) => JSON.parse(new TextDecoder().decode(buffer));
async function inflate(name, expected) {
  const compressed = await bytes(name, expected);
  const stream = new Blob([compressed])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}
export async function loadPrecision(id) {
  const c = cases[id];
  const image = new Image();
  image.src = "./data/" + id + ".webp";
  const [raw, manifest] = await Promise.all([
    bytes("v3/" + id + ".json"),
    fetchData("v2/manifest.json").then((r) => r.json()),
  ]);
  const meta = parse(raw),
    { maskSha256, labelsSha256 } = meta;
  const [vascularSha256, mask, labels, packed, graphData, reportData, source] =
    await Promise.all([
      sha256(raw),
      inflate(id + ".mask", maskSha256),
      inflate(id + "-labels.bits", labelsSha256),
      inflate("v3/" + id + ".bits", meta.territorySha256),
      bytes("v2/" + id + "-graph.json", meta.graphSha256),
      bytes("v2/" + id + "-plans.json", manifest.sha256[id + "-plans.json"]),
      fetchData(id + "-spatial.json").then((r) => r.json()),
      image.decode(),
    ]);
  const bundle = parse(graphData),
    report = parse(reportData);
  requireValid(
    report.mode === "reference" &&
      report.version === 2 &&
      meta.graphSha256 === manifest.sha256[id + "-graph.json"],
    "version",
  );
  const grid = unpack(
    id,
    c,
    { maskSha256, labelsSha256, vascularSha256 },
    meta,
    bundle,
    packed,
  );
  const tags = new Uint16Array(mask),
    marks = new Uint8Array(labels);
  const offsets = new Uint32Array(c.shape[0] + 1);
  const size = c.shape[1] * c.shape[2];
  for (let k = 0; k < c.shape[0]; k++) {
    let count = offsets[k];
    for (let n = k * size; n < (k + 1) * size; n++) count += tags[n] & 1;
    offsets[k + 1] = count;
  }
  requireValid(
    offsets.at(-1) === c.liver &&
      marks.length === tags.length &&
      tags.length === size * c.shape[0],
    "mask",
  );
  return {
    grid: { ...grid, tags, marks },
    image,
    meta,
    bundle,
    offsets,
    plans: report.plans,
    origin: source.center,
    centers: labelCenters(marks, c),
  };
}
