import { CORE_INTROS, coreGuide } from "./z2h-core.js";
import { E00_INTROS, e00Guide } from "./z2h-e00.js";
import { RESEARCH_INTROS, researchZ2hGuide } from "./z2h-research.js";
import { mountPedagogy } from "./pedagogy.js";
import {
  mountHuWindowLab,
  mountUnetArchLab,
  mountMetricSandboxLab,
  mountOpacityCurveLab,
  mountBezierToyLab,
  mountLeePeelLab,
  mountVeinSpacingChartLab,
  mountCohortBootstrapLab,
} from "./microviz.js";

export function z2hIntro(slug) {
  const fn = CORE_INTROS[slug] || E00_INTROS[slug] || RESEARCH_INTROS[slug];
  return fn ? fn() : null;
}

export function z2hGuide(slug) {
  return coreGuide(slug) || e00Guide(slug) || researchZ2hGuide(slug);
}

export function mountZ2h(slug, root, signal) {
  if (!root) return;
  mountPedagogy(root, signal);
  if (slug === "slicer") mountHuWindowLab(root, signal);
  if (slug === "network") mountUnetArchLab(root, signal);
  if (["lesions", "compare", "veins", "arena"].includes(slug)) {
    mountMetricSandboxLab(root, signal);
  }
  if (slug === "veins") mountVeinSpacingChartLab(root, signal);
  if (slug === "e00/opacity") mountOpacityCurveLab(root, signal);
  if (["e00/liver", "surfaces"].includes(slug)) mountBezierToyLab(root, signal);
  if (slug === "graph") mountLeePeelLab(root, signal);
  if (slug === "cohort") mountCohortBootstrapLab(root, signal);
}
