import { readFileSync, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { analyzeLabels, volumes } from "../src/review-data.js";
import assert from "node:assert/strict";
const folder = "public/data/";
const cases = JSON.parse(readFileSync(folder + "cases.json"));
assert.equal(Object.keys(cases).length, 10);
for (const name of readdirSync(folder)) {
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
