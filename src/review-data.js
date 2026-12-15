// A bit per original SEG label preserves nested and partially overlapping regions.
export function analyzeLabels(tags, labels, c) {
  const rows = c.lesions.map(() => ({
    n: 0,
    hit: 0,
    portal: 0,
    hepatic: 0,
    planned: 0,
    overlaps: [],
  }));
  const pairs = rows.map(() => rows.map(() => 0));
  let plannedUnion = 0,
    union = 0;
  for (let i = 0; i < labels.length; i++) {
    const mark = labels[i];
    if (!mark) continue;
    union++;
    const v = tags[i];
    if (v & 16) plannedUnion++;
    for (let j = 0; j < rows.length; j++) {
      if (!(mark & (1 << j))) continue;
      const r = rows[j];
      r.n++;
      if (v & 32) r.hit++;
      if (v & 2) r.portal++;
      if (v & 4) r.hepatic++;
      if (v & 16) r.planned++;
      for (let k = 0; k < j; k++) if (mark & (1 << k)) pairs[j][k]++;
    }
  }
  for (let j = 0; j < rows.length; j++)
    for (let k = 0; k < j; k++) {
      const n = pairs[j][k];
      if (!n) continue;
      const fraction = n / Math.min(rows[j].n, rows[k].n);
      rows[j].overlaps.push({ index: k, n, fraction });
      rows[k].overlaps.push({ index: j, n, fraction });
    }
  return { rows, union, plannedUnion };
}
export function volumes(c, removed) {
  const retained = (counts) =>
    counts.reduce((v, n, i) => (removed.includes(i + 1) ? v : v + n), 0);
  const liver = retained(c.counts),
    tumor = retained(c.burden);
  return {
    liver,
    tumor,
    perLabel: c.lesions.map((l) => retained(l.parts)),
    fraction: (liver - tumor) / (c.liver - c.burden.reduce((a, b) => a + b, 0)),
  };
}
