import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { albi } from "../src/oncology/albi.js";
import { teachingPair } from "../src/oncology/pair.js";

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
    "survival.json",
    "tracking.json",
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
  checkTracking(read(folder + "tracking.json"));
  checkSurvival(read(folder + "survival.json"));
  console.log(
    "Verified synthetic ALBI timelines and the two aggregate-only clinical audits.",
  );
}

function probability(v) {
  assert.ok(Number.isFinite(v) && v >= 0 && v <= 1);
}
function checkTracking(data) {
  keys(data, [
    "version",
    "evidence",
    "cases",
    "methods",
    "ambiguousCases",
    "phaseConfirmed",
    "independentTracks",
    "precision",
    "recall",
    "treMm",
    "mRECIST",
  ]);
  assert.equal(data.version, 1);
  assert.equal(data.evidence, "auto");
  assert.equal(data.cases, 3);
  assert.equal(data.ambiguousCases, 1);
  assert.equal(data.phaseConfirmed, 0);
  assert.equal(data.independentTracks, 0);
  for (const key of ["precision", "recall", "treMm", "mRECIST"])
    assert.equal(data[key], null);
  keys(data.methods, ["identity", "rigid", "affine", "deformable"]);
  for (const m of Object.values(data.methods)) {
    const { medianDice, minDice, medianSeconds, ...totals } = m;
    probability(medianDice);
    probability(minDice);
    assert.ok(
      minDice <= medianDice &&
        Number.isFinite(medianSeconds) &&
        medianSeconds > 0,
    );
    counts(totals, [
      "folds",
      "noMatchCases",
      "notSampled",
      "candidates",
      "unmatchedLeft",
      "unmatchedRight",
    ]);
    assert.equal(m.candidates + m.unmatchedLeft, 23);
    assert.equal(m.candidates + m.unmatchedRight, 22);
  }
  const before = teachingPair(false, false),
    after = teachingPair(true, false),
    detector = teachingPair(true, true);
  const first = before.volumes[1].objects.get(1),
    aligned = after.volumes[1].objects.get(1);
  assert.equal(first.volumeMl, aligned.volumeMl);
  assert.equal(first.diameterMm, aligned.diameterMm);
  assert.deepEqual(
    [first.x - aligned.x, first.y - aligned.y, first.z - aligned.z],
    [14, -5, 4],
  );
  assert.equal(after.volumes[0].objects.size, 3);
  assert.equal(detector.volumes[0].objects.size, 2);
}
function checkSurvival(data) {
  const study = read("research/oncology/protocol.json").survival;
  const samples = {
    crlm: [197, 138],
    "hcc-tace": [105, 45],
    radiomics: [251, 164],
  };
  keys(data, ["version", "evidence", "groups"]);
  assert.equal(data.version, 1);
  assert.equal(data.evidence, "retrospective");
  keys(data.groups, Object.keys(samples));
  const audits = {
    crlm: { recurrence: 131, deathWithoutRecurrence: 7, emptyPredictions: 3 },
    "hcc-tace": {
      completeReadings: 93,
      unanimousReadings: 43,
      missingBaselineSize: 9,
    },
    radiomics: { releasedRows: 251, paperSample: 241 },
  };
  for (const [name, row] of Object.entries(data.groups)) {
    keys(row, ["n", "events", "censored", "models", "curve", "audit"]);
    assert.deepEqual([row.n, row.events], samples[name]);
    assert.equal(row.censored, row.n - row.events);
    assert.deepEqual(row.audit, audits[name]);
    assert.equal(row.curve.length, 25);
    let prev = 1;
    row.curve.forEach((p, i) => {
      keys(p, ["survival", "at", "atRisk", "events", "censored"]);
      probability(p.survival);
      assert(p.survival <= prev);
      prev = p.survival;
      assert(Math.abs(p.at - (i * study.horizons[name][2]) / 24) < 1e-8);
      for (const k of ["atRisk", "events", "censored"])
        assert(Number.isInteger(p[k]) && p[k] >= 0 && p[k] <= row.n);
    });
    keys(row.models, ["clinical", "imaging", "combined"]);
    for (const model of Object.values(row.models)) {
      keys(model, ["concordance", "clippedConcordance", "horizons"]);
      probability(model.clippedConcordance);
      assert.deepEqual(
        model.horizons.map((p) => p.at),
        study.horizons[name],
      );
      for (const p of model.horizons) {
        keys(p, ["at", "auc", "brier", "brierCI", "calibration"]);
        probability(p.brier);
        for (const stat of [model.concordance, p.auc]) {
          keys(stat, ["value", "ci95"]);
          probability(stat.value);
        }
        for (const range of [p.brierCI, p.auc.ci95, model.concordance.ci95]) {
          assert.equal(range.length, 2);
          range.forEach(probability);
          assert(range[0] <= range[1]);
        }
        assert.equal(p.calibration.length, 3);
        assert.equal(
          p.calibration.reduce((n, g) => n + g.n, 0),
          row.n,
        );
        for (const cell of p.calibration) {
          keys(cell, ["n", "predicted", "observed"]);
          probability(cell.predicted);
          probability(cell.observed);
          assert(Number.isSafeInteger(cell.n) && cell.n > 0);
        }
      }
    }
  }
}
