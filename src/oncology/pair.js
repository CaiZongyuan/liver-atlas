// A known translation applied to the whole synthetic volume. Measurements stay in native space.
const shape = [72, 104, 144];
const lesions = [
  [
    [42, 57, 34, 10],
    [75, 42, 36, 7],
    [59, 68, 43, 5],
  ],
  [
    [42, 57, 34, 7],
    [75, 42, 36, 9],
    [90, 56, 28, 4],
  ],
];
const shift = [14, -5, 4];
function phantom(followup, aligned, auto) {
  const [d, h, w] = shape;
  const ct = new Uint8Array(d * h * w),
    overlay = new Uint8Array(ct.length);
  const nodules = lesions[Number(followup)];
  const [dx, dy, dz] = followup && !aligned ? shift : [0, 0, 0];
  let seed = 524;
  for (let k = 0; k < d; k++)
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const n = (k * h + j) * w + i,
          x = i - dx,
          y = j - dy,
          z = k - dz;
        const inside =
          ((x - 69) / 53) ** 2 + ((y - 53) / 34) ** 2 + ((z - 36) / 29) ** 2 <
          1;
        const liver =
          ((x - 51) / 33) ** 2 + ((y - 55) / 26) ** 2 + ((z - 36) / 23) ** 2 <
            1 ||
          ((x - 78) / 31) ** 2 + ((y - 46) / 18) ** 2 + ((z - 36) / 16) ** 2 <
            1;
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        const noise = (seed >>> 27) - 16;
        ct[n] = inside ? (liver ? 158 : 89) + noise : 16;
        if (!liver) continue;
        overlay[n] = 1;
        for (let id = 0; id < nodules.length; id++) {
          const [a, b, c, r] = nodules[id];
          const distance = (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2;
          if (distance <= r * r) ct[n] = (id === 2 ? 130 : 89) + noise;
          if (
            auto ? ct[n] < 111 && distance <= (r - 1) ** 2 : distance <= r * r
          )
            overlay[n] = id + 2;
        }
      }
  return { shape, ct, overlay };
}

export function describeVolume(volume, measurements) {
  const {
    shape: [d, h, w],
    overlay,
  } = volume;
  const objects = new Map(),
    surface = [];
  for (let n = 0; n < overlay.length; n++) {
    if (!overlay[n]) continue;
    const x = n % w,
      y = Math.floor(n / w) % h,
      z = Math.floor(n / (w * h));
    if (
      n % 3 === 0 &&
      (x === 0 ||
        y === 0 ||
        z === 0 ||
        x === w - 1 ||
        y === h - 1 ||
        z === d - 1 ||
        !overlay[n + 1] ||
        !overlay[n - 1] ||
        !overlay[n + w] ||
        !overlay[n - w] ||
        !overlay[n + w * h] ||
        !overlay[n - w * h])
    )
      surface.push([x, y, z]);
    if (overlay[n] === 1) continue;
    const id = overlay[n] - 1;
    if (!objects.has(id)) objects.set(id, { id, count: 0, x: 0, y: 0, z: 0 });
    const p = objects.get(id);
    p.x += x;
    p.y += y;
    p.z += z;
    p.count++;
  }
  for (const p of objects.values()) {
    p.x /= p.count;
    p.y /= p.count;
    p.z /= p.count;
    const native = measurements.find((item) => item.id === p.id);
    p.volumeMl = native.volumeMl;
    p.diameterMm = native.diameterMm;
  }
  const stride = Math.max(1, Math.ceil(surface.length / 2700));
  return {
    ...volume,
    objects,
    surface: surface.filter((_, i) => i % stride === 0),
  };
}

export function teachingPair(aligned, auto) {
  const volumes = [false, true].map((follow) => {
    const v = phantom(follow, aligned, auto);
    const stats = lesions[Number(follow)].map((item, i) => ({
      id: i + 1,
      volumeMl: 0,
      diameterMm: 4 * (item[3] - Number(auto)),
    }));
    for (const code of v.overlay)
      if (code > 1) stats[code - 2].volumeMl += 0.008;
    return describeVolume(v, stats);
  });
  const matches = [1, 2].map((id) => ({
    baseline: id,
    followup: id,
    flags: [],
    review: "synthetic",
  }));
  return { volumes, matches, synthetic: true };
}

async function unpack(shape, encoded) {
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  const data = new Uint8Array(await new Response(stream).arrayBuffer());
  const size = shape.reduce((a, b) => a * b, 1);
  if (data.length !== 2 * size) throw Error("Invalid review grid");
  return { shape, ct: data.subarray(0, size), overlay: data.subarray(size) };
}

export async function reviewPair(record, method) {
  const { methods, shape, visits } = record;
  const volumes = await Promise.all(
    ["baseline", method].map(async (key, i) =>
      describeVolume(await unpack(shape, methods[key].bytes), visits[i]),
    ),
  );
  return {
    volumes,
    matches: methods[method].matches,
    synthetic: false,
    dice: methods[method].dice,
    folds: methods[method].folds,
  };
}
