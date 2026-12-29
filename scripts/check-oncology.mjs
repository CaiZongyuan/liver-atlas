import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { albi } from "../src/oncology/albi.js";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));
function keys(data, names) {
  assert.deepEqual(Object.keys(data).sort(), names.slice().sort());
}
function counts(row, names) {
  keys(row, names);
  for (const n of Object.values(row))
    assert.ok(Number.isSafeInteger(n) && n >= 0);
  return Object.values(row).reduce((a, b) => a + b, 0);
}
export function checkOncology(folder) {
  assert.deepEqual(readdirSync(folder).sort(), [
    "crlm.json",
    "hcc-tace.json",
    "physiology.json",
  ]);
  const timeline = read(folder + "physiology.json");
  keys(timeline, ["version", "anchor", "evidence", "cases"]);
  assert.equal(timeline.version, 1);
  assert.equal(timeline.anchor, "diagnosis");
  assert.equal(timeline.evidence, "synthetic");
  keys(timeline.cases, ["CRLM", "HCC"]);
  const stages = {
    CRLM: [
      "diagnosis",
      "imaging",
      "systemic",
      "review",
      "resection",
      "postop",
      "followup",
    ],
    HCC: ["diagnosis", "imaging", "tace", "review", "followup"],
  };
  for (const [disease, visits] of Object.entries(timeline.cases)) {
    assert.deepEqual(
      visits.map((v) => v.stage),
      stages[disease],
    );
    let previous = -1;
    for (const v of visits) {
      keys(v, [
        "stage",
        "day",
        "diameterMm",
        "albuminGL",
        "bilirubinUmolL",
        "albi",
      ]);
      assert.ok(Number.isInteger(v.day) && v.day > previous);
      previous = v.day;
      assert.ok(
        v.diameterMm === null ||
          (Number.isFinite(v.diameterMm) && v.diameterMm > 0),
      );
      const value = albi(v.albuminGL, v.bilirubinUmolL);
      if (value === null) assert.equal(v.albi, null);
      else {
        keys(v.albi, ["grade", "score"]);
        assert.equal(v.albi.grade, value.grade);
        assert.ok(
          Number.isFinite(v.albi.score) &&
            Math.abs(v.albi.score - value.score) < 1e-12,
        );
      }
    }
  }
  assert.deepEqual(albi(4, 1, "g/dL", "mg/dL"), albi(40, 17.1));
  for (const value of [-1, 0, NaN, Infinity, "33"])
    assert.throws(() => albi(value, 20));
  const { datasets } = read("research/oncology/registry.json");
  const fields = {
    crlm: [
      "age",
      "chemo_before_liver_resection",
      "clinrisk_score",
      "necrosis_percent",
      "total_response_percent",
      "progression_or_recurrence",
      "months_to_DFS_progression",
      "overall_survival_months",
    ],
    "hcc-tace": [
      "age",
      "CPS",
      "Tr_Size",
      "AFP",
      "chemotherapy",
      "Interval_FU",
      "1_mRECIST",
      "3_mRECIST",
      "TTP",
      "OS",
    ],
  };
  for (const [name, source] of Object.entries(datasets)) {
    const data = read(folder + name + ".json"),
      crlm = name === "crlm";
    keys(data, [
      "version",
      "dataset",
      "evidence",
      "sourceSha256",
      "flow",
      "ctSeries",
      "segSeries",
      "audited",
      "ageBands",
      "fields",
      ...(crlm ? [] : ["pilot", "intervals"]),
    ]);
    assert.equal(data.version, 1);
    assert.equal(data.dataset, name);
    assert.equal(data.evidence, "measured");
    assert.equal(data.sourceSha256, source.sha256);
    assert.match(data.sourceSha256, /^[0-9a-f]{64}$/);
    counts(data.flow, [
      "clinicalRows",
      "missingKeys",
      "duplicateRows",
      "imagingPatients",
      "matched",
      "imagingOnly",
      "clinicalOnly",
    ]);
    const n = data.flow.matched;
    assert.equal(n, source.patients);
    assert.equal(n, data.flow.imagingPatients);
    assert.equal(n, data.flow.clinicalRows);
    assert.equal(
      data.flow.missingKeys +
        data.flow.duplicateRows +
        data.flow.imagingOnly +
        data.flow.clinicalOnly,
      0,
    );
    assert.equal(data.ctSeries, crlm ? 197 : 572);
    assert.equal(data.segSeries, n);
    assert.equal(data.audited, crlm ? 197 : 3);
    assert.deepEqual(data.ageBands, crlm ? [40, 47, 66, 44] : [6, 23, 24, 52]);
    keys(data.fields, fields[name]);
    for (const row of Object.values(data.fields))
      assert.equal(
        counts(row, ["observed", "missing", "sentinel", "invalid"]),
        n,
      );
    if (crlm) assert.equal(data.fields.clinrisk_score.sentinel, 29);
    else {
      assert.deepEqual(data.intervals, {
        agree: 76,
        discordant: 20,
        ambiguous: 0,
      });
      assert.deepEqual(data.fields.Interval_FU, {
        observed: 96,
        missing: 8,
        invalid: 1,
        sentinel: 0,
      });
      assert.deepEqual(data.pilot, {
        reviewed: 3,
        ctSlices: 1240,
        acquisitions: 18,
        baselineSEG: 3,
        uniqueMapping: 0,
        frames: 964,
        single: 32,
        multiple: 928,
        missing: 4,
        foreignFrameCases: 1,
        reversedCases: 1,
      });
    }
  }
  console.log(
    "Verified synthetic ALBI timelines and the two aggregate-only clinical audits.",
  );
}
