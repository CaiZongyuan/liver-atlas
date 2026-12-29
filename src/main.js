import { catalog, overview, mountCatalog } from "./catalog.js";
import { experiment, mountExperiment } from "./e00.js";
import { labPage, stations } from "./conference.js";
import { challenge } from "./challenge.js";
import { riskMap } from "./risk.js";
import { dual } from "./dual.js";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "./style.css";
import { reviewPage, mountReview } from "./review.js";
import {
  createIcons,
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Languages,
  Github,
  Plus,
  Minus,
  RotateCcw,
  Move3d,
  ChevronDown,
  Menu,
  X,
  Layers,
  ScanLine,
  Goal,
  Box,
  Network,
  ChartNoAxesCombined,
  Scissors,
  Waypoints,
  BookOpen,
  Download,
  Expand,
  Shrink,
} from "lucide";
import { chinese, t, repo, link, $, icon, cases, caseName } from "./common.js";
import { course, guide } from "./course.js";
import { z2hIntro, mountZ2h } from "./lessons-z2h.js";
import { scan, anatomy, network, segments, plan } from "./lab.js";
import {
  references,
  benchmark,
  download,
  planning,
  vesselResults,
} from "./research.js";

const icons = {
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Languages,
  Github,
  Plus,
  Minus,
  RotateCcw,
  Move3d,
  ChevronDown,
  Menu,
  X,
  Layers,
  ScanLine,
  Goal,
  Box,
  Network,
  ChartNoAxesCombined,
  Scissors,
  Waypoints,
  BookOpen,
  Download,
  Expand,
  Shrink,
};
const numbers = (i) => String(i + 1).padStart(2, "0");
const route = () => location.hash.split("/").slice(2);
let controller;
const viewer = () =>
  `<div class="scene"><canvas tabindex="0" aria-label="${t("Rotate the liver with the arrow keys or drag", "使用方向键或拖动旋转肝脏")}"></canvas><div class="zoom"><button data-zoom="1.18" aria-label="${t("Zoom in", "放大")}">${icon("plus")}</button><button data-zoom="0.85" aria-label="${t("Zoom out", "缩小")}">${icon("minus")}</button><button data-reset aria-label="${t("Reset", "复位")}">${icon("rotate-ccw")}</button></div><div class="rotate">${icon("move-3d")}${t("Drag to rotate", "拖动旋转")}</div></div>`;
function header(slug) {
  const inCases =
    stations().some(([id]) => id === slug) ||
    location.hash.endsWith("/course/cases");
  const active = inCases
    ? "course/cases"
    : slug === "sources"
      ? "sources"
      : slug === "home"
        ? ""
        : "course";
  const pages = [
    ["course", t("Course", "全部课程")],
    ["course/cases", t("Case practice", "病例演练")],
    ["sources", t("Resources", "学习资源")],
  ];
  const links = pages
    .map(
      ([id, label]) =>
        `<a href="${link(id)}" ${id === active ? 'aria-current="page"' : ""}>${label}</a>`,
    )
    .join("");

  const target = (chinese() ? "#/en/" : "#/zh/") + route().join("/");
  return `<header><div class="wrap top"><a class="brand" href="${link("home")}"><span class="logo">${icon("layers")}</span>Liver Atlas</a><nav id="nav">${links}</nav><div class="links"><a id="lang" href="${target}">${icon("languages")}${t("简体中文", "English")}</a><a class="git" href="${repo}" aria-label="GitHub">${icon("github")} GitHub ${icon("arrow-up-right")}</a><button id="menu" aria-label="${t("Menu", "菜单")}" aria-expanded="false">${icon("menu")}</button></div></div></header>`;
}
function home() {
  return `<div class="hero"><div class="lead"><div class="eyebrow"><i></i>${t("An interactive imaging course", "交互式医学影像课程")}</div><h1>${t("From CT scans to<br><em>3D liver models</em>", "从 CT 切片到<br><em>肝脏三维重建</em>")}</h1><p>${t("Learn to use 3D Slicer and TotalSegmentator to find lesions, reconstruct anatomy, and check your results against expert labels.", "用 3D Slicer 和 TotalSegmentator 识别病灶，重建肝脏与血管，并与专家标注逐层对照。")}</p><div class="flex"><a class="solid" href="${link("slicer")}">${t("Start learning", "开始学习")} ${icon("arrow-right")}</a><a class="secondary" href="${link("course")}">${t("Course directory", "教程目录")} ${icon("arrow-right")}</a></div></div><div class="specimen">${viewer()}<div class="organ-buttons"></div></div></div>${overview()}`;
}
function lesson(slug, idx, id) {
  const lessons = course(),
    [_, name, sub] = lessons[idx];
  const limited = [
    "surfaces",
    "resectogram",
    "synthesis",
    "regions",
    "graph",
    "branches",
    "segments",
    "plan",
    "compare",
    "slicer",
    "reconstruct",
  ].includes(slug);
  const available = Object.keys(cases).slice(0, limited ? 3 : 10);
  const hasScene = [
    "reconstruct",
    "segments",
    "plan",
    "compare",
    "veins",
  ].includes(slug);
  const next = lessons[idx + 1];
  const oncology = {
    physiology: [
      t("Liver function lab", "肝功能实验"),
      t("Synthetic labs", "合成化验值"),
    ],
    "data-atlas": [t("Cohort audit", "队列核验"), "TCIA · IDC v26"],
    tracking: [
      t("Longitudinal lesion lab", "纵向病灶追踪"),
      t("Paired scans", "双时点"),
    ],
    survival: [
      t("Response and survival", "疗效与生存"),
      t("Retrospective", "回顾性分析"),
    ],
  }[slug];
  const lab = oncology
    ? {
        label: oncology[0],
        source: oncology[1],
        body: '<div id="oncology-notes"></div>',
        lab: t("Loading…", "载入中…"),
      }
    : experiment(slug);
  return `<div class="lessonBar"><a href="${link("course")}">${icon("arrow-left")}${t("All chapters", "全部章节")}</a><select id="lessonSelect" aria-label="${t("Chapter", "章节")}">${lessons.map(([k, v], i) => `<option value="${k}" ${slug === k ? "selected" : ""}>${numbers(i)}　${v}</option>`).join("")}</select></div><div class="lesson${lab ? " volume-lab" : ""}"><article><div class="eyebrow">${t("CHAPTER", "章节")} ${numbers(idx)} / ${lessons.length}</div><h1>${name}</h1><p class="intro">${lab?.intro ?? z2hIntro(slug) ?? sub}</p>${["plan", "compare", "lesions"].includes(slug) && cases[id].whole ? `<a class="secondary" href="${link("review/" + id)}">${t("Review this case", "进入本例术前复核")}${icon("arrow-right")}</a>` : ""}${lab?.body ?? guide(slug)}${slug === "veins" ? vesselResults(cases[id]) : ""}${slug === "plan" ? planning(cases[id]) : ""}</article><aside><div class="between"><b>${lab?.label ?? t("Interactive lab", "交互实验")}</b>${lab ? `<span class="mono">${lab.source}</span>` : ["network", "cohort"].includes(slug) ? "" : `<select id="case" aria-label="${t("Case", "病例")}">${available.map((k) => `<option value="${k}" ${k === id ? "selected" : ""}>${caseName(k)}</option>`).join("")}</select>`}</div>${hasScene ? viewer() : ""}${slug === "veins" ? `<p class="caption">${t("3D shows combined errors or a selected reference tree. The CT below checks coverage within that tree.", "三维显示合并误差或选定的参考静脉。下方 CT 核对该静脉内的覆盖。")}</p>` : ""}<div id="lab">${lab?.lab ?? ""}</div></aside></div>${slug === "veins" || slug === "compare" ? `<div class="research">${benchmark()}</div>` : ""}<div class="between pageEnd"><a href="${link(idx ? lessons[idx - 1][0] : "home")}">${icon("arrow-left")}${lessons[idx - 1]?.[1] ?? t("Home", "首页")}</a><a class="solid" href="${link(next?.[0] || "sources")}">${next?.[1] || t("Resources", "学习资源")}${icon("arrow-right")}</a></div>`;
}
async function render() {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  const [part, selected] = route();
  const slug = part === "e00" && selected ? "e00/" + selected : part || "home",
    idx = course().findIndex((a) => a[0] === slug);
  const id =
    Object.hasOwn(cases, selected) &&
    (["veins", "lesions", "grid", "arena", "split", "clicks"].includes(slug) ||
      cases[selected].whole)
      ? selected
      : "case01";
  const station = stations().find(([k]) => k === slug && k !== "review");
  document.documentElement.lang = t("en", "zh-CN");
  document.title =
    "Liver Atlas · " +
    (slug === "course"
      ? t("Course directory", "教程目录")
      : station
        ? station[1]
        : slug === "review"
          ? t("Case review", "术前复核")
          : course()[idx]?.[1] || t("From CT to 3D", "从 CT 到三维重建"));
  $("#app").innerHTML =
    header(slug) +
    `<main class="wrap">${slug === "course" ? catalog(selected) : station ? labPage(id, slug) : slug === "review" ? reviewPage(id, viewer) : idx >= 0 ? lesson(slug, idx, id) : slug === "sources" ? references() : home()}</main><footer class="wrap"><span>${t("For education only. Measurements are illustrative.", "仅供教学，测量结果用于演示。")}</span><a href="${link("sources")}">${t("Data & credits", "数据与署名")}</a><a href="${repo}/blob/main/LICENSE">MIT ${icon("arrow-up-right")}</a></footer>`;
  createIcons({ icons });
  window.scrollTo(0, 0);
  document.querySelectorAll("a[href]").forEach((a) => {
    if (a.getAttribute("href") === location.hash)
      a.onclick = () => window.scrollTo(0, 0);
  });
  $("#menu").onclick = () =>
    $("#menu").setAttribute(
      "aria-expanded",
      $("#nav").classList.toggle("open"),
    );
  if ($("#lessonSelect"))
    $("#lessonSelect").onchange = (e) => (location.hash = link(e.target.value));
  if ($("#case"))
    $("#case").onchange = (e) =>
      (location.hash = link(`${slug}/${e.target.value}`));
  if ($("#csv")) $("#csv").onclick = download;
  if (slug === "course") return mountCatalog(signal);
  if ($("#oncology-notes")) {
    const { mountOncology } = await import("./oncology/index.js");
    if (!signal.aborted) await mountOncology(slug, signal, viewer);
    if (!signal.aborted) createIcons({ icons });
    return;
  }
  if (idx >= 0) mountZ2h(slug, $("article"), signal);
  if (part === "e00") {
    await mountExperiment(slug, signal, viewer);
    if (!signal.aborted) createIcons({ icons });
    return;
  }
  if (slug === "cohort") {
    const { mountCohort } = await import("./cohort.js");
    if (!signal.aborted) return mountCohort(signal);
    return;
  }
  if (slug === "clicks") {
    const { mountClicks } = await import("./clicks.js");
    if (!signal.aborted) return mountClicks(id, signal);
    return;
  }
  if (slug === "split") {
    const { mountSplit } = await import("./split.js");
    if (!signal.aborted) return mountSplit(id, signal);
    return;
  }
  if (["surfaces", "resectogram", "synthesis"].includes(slug)) {
    const { mountPlanning } = await import("./planning.js");
    if (!signal.aborted) return mountPlanning(slug, id, viewer, signal);
    return;
  }
  if (["graph", "branches", "regions"].includes(slug)) {
    const { mountGeometry } = await import("./geometry.js");
    if (!signal.aborted) return mountGeometry(slug, id, viewer, signal);
    return;
  }
  if (["grid", "arena"].includes(slug)) {
    const { mountArena } = await import("./arena.js");
    if (!signal.aborted) return mountArena(slug, id, signal);
    return;
  }
  if (slug === "challenge") return challenge(id, signal);
  if (slug === "precision-plan") {
    const { mountPrecision } = await import("./precision.js");
    if (!signal.aborted) await mountPrecision(id, viewer, signal);
    if (!signal.aborted) createIcons({ icons });
    return;
  }
  if (slug === "risk" || slug === "dual") {
    const panel = $("#exercise");
    panel.inert = true;
    panel.setAttribute("aria-busy", "true");
    try {
      await (slug === "risk" ? riskMap : dual)(id, viewer, signal);
    } finally {
      panel.inert = false;
      panel.removeAttribute("aria-busy");
    }
    if (!signal.aborted) createIcons({ icons });
    return;
  }
  if (slug === "review") return mountReview(id, signal);
  const c = cases[id];
  let draw;
  if ($(".scene")) {
    const { createViewer } = await import("./viewer.js");
    if (signal.aborted) return;
    draw = await createViewer($(".scene"), id, slug, signal);
    if (signal.aborted) return;
    if (!draw && !["compare", "veins"].includes(slug)) return;
    if (idx === -1 || slug === "reconstruct")
      return anatomy(
        idx === -1 ? $(".organ-buttons") : $("#lab"),
        draw,
        signal,
      );
  }
  if (slug === "network") await network($("#lab"), signal);
  if (slug === "segments") segments($("#lab"), draw, c, signal);
  if (slug === "plan") plan($("#lab"), draw, c, signal, id);
  if (["compare", "slicer", "veins", "lesions"].includes(slug))
    await scan($("#lab"), id, c, slug, signal, draw);
}
function start() {
  render().catch((err) => {
    console.error(err);
    const panel =
      $("#exercise") || $("#reviewLoading") || $("#lab") || $(".specimen");
    if (panel)
      panel.textContent = t(
        "Could not load the case. Refresh to retry.",
        "病例加载失败，请刷新重试。",
      );
  });
}
window.addEventListener("hashchange", start);
start();
