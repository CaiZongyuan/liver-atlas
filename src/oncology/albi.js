export function albi(
  albumin,
  bilirubin,
  albuminUnit = "g/L",
  bilirubinUnit = "µmol/L",
) {
  if (
    !["g/L", "g/dL"].includes(albuminUnit) ||
    !["µmol/L", "mg/dL"].includes(bilirubinUnit)
  )
    throw new RangeError("Unsupported units");
  for (const value of [albumin, bilirubin]) {
    if (value !== null && (!Number.isFinite(value) || value <= 0))
      throw new RangeError("Expected a positive value");
  }
  if (albumin === null || bilirubin === null) return null;
  const a = albumin * (albuminUnit === "g/dL" ? 10 : 1);
  const b = bilirubin * (bilirubinUnit === "mg/dL" ? 17.1 : 1);
  const score = 0.66 * Math.log10(b) - 0.085 * a;
  if (!Number.isFinite(score)) throw new RangeError("Invalid score");
  return { score, grade: score <= -2.6 ? 1 : score <= -1.39 ? 2 : 3 };
}
