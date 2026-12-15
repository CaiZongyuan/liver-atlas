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
  const target = (chinese() ? "#/en/" : "#/zh/") + route().join("/");
  return `<header><div class="wrap top"><a class="brand" href="${link("home")}"><span class="logo">${icon("layers")}</span>Liver Atlas</a><nav id="nav"><a href="${link("course")}">${t("Course", "课程")}</a><a href="${link("reconstruct")}">${t("3D lab", "三维实验")}</a><a href="${link("veins")}">${t("Evaluation", "误差评估")}</a><a href="${link("review")}">${t("Case review", "术前复核")}</a><a href="${link("sources")}">${t("Resources", "学习资源")}</a></nav><div class="links"><a id="lang" href="${target}">${icon("languages")}${t("简体中文", "English")}</a><a class="git" href="${repo}" aria-label="GitHub">${icon("github")} GitHub ${icon("arrow-up-right")}</a><button id="menu" aria-label="${t("Menu", "菜单")}" aria-expanded="false">${icon("menu")}</button></div></div></header>`;
}
function index() {
  return `<section class="index" id="course"><div class="between"><h2>${t("Course chapters", "课程章节")}</h2><span class="mono">${t("8 interactive lessons", "8 节交互课程")}</span></div><div class="cards">${course()
    .map(
      ([id, title, sub], i) =>
        `<a href="${link(id)}"><div class="tile ${id}"><img loading="lazy" src="./data/${id}.webp" alt=""></div><div class="entry"><span class="mono">${numbers(i)}</span><h3>${title}</h3>${icon("arrow-up-right")}</div><p>${sub}</p></a>`,
    )
    .join(
      "",
    )}</div><a class="review-link" href="${link("review")}"><span><b>${t("Case conference exercise", "多学科讨论演练")}</b>${t("Review overlapping labels and the planned remnant. Print a one-page brief.", "复核标签重叠、保留区交集，打印一页术前讨论单。")}</span>${icon("arrow-right")}</a><div class="station-links">${stations()
    .map(([key, title]) => `<a href="${link(key)}">${title} ↗</a>`)
    .join("")}</div></section>`;
}
function home() {
  return `<div class="hero"><div class="lead"><div class="eyebrow"><i></i>${t("An interactive imaging course", "交互式医学影像课程")}</div><h1>${t("From CT scans to<br><em>3D liver models</em>", "从 CT 切片到<br><em>肝脏三维重建</em>")}</h1><p>${t("Learn to use 3D Slicer and TotalSegmentator to find lesions, reconstruct anatomy, and check your results against expert labels.", "用 3D Slicer 和 TotalSegmentator 识别病灶，重建肝脏与血管，并与专家标注逐层对照。")}</p><div class="flex"><a class="solid" href="${link("slicer")}">${t("Start learning", "开始学习")} ${icon("arrow-right")}</a><a class="secondary" href="${link("course")}">${t("View chapters", "浏览章节")} ${icon("chevron-down")}</a></div></div><div class="specimen">${viewer()}<div class="organ-buttons"></div></div></div>${index()}`;
}
function lesson(slug, idx, id) {
  const lessons = course(),
    [_, name, sub] = lessons[idx];
  const limited = [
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
  return `<div class="lessonBar"><a href="${link("course")}">${icon("arrow-left")}${t("All chapters", "全部章节")}</a><select id="lessonSelect" aria-label="${t("Chapter", "章节")}">${lessons.map(([k, v], i) => `<option value="${k}" ${slug === k ? "selected" : ""}>${numbers(i)}　${v}</option>`).join("")}</select></div><div class="lesson"><article><div class="eyebrow">${t("CHAPTER", "章节")} ${numbers(idx)} / 08</div><h1>${name}</h1><p class="intro">${sub}</p>${["plan", "compare", "lesions"].includes(slug) && cases[id].whole ? `<a class="secondary" href="${link("review/" + id)}">${t("Review this case", "进入本例术前复核")}${icon("arrow-right")}</a>` : ""}${guide(slug)}${slug === "veins" ? vesselResults(cases[id]) : ""}${slug === "plan" ? planning(cases[id]) : ""}</article><aside><div class="between"><b>${t("Interactive lab", "交互实验")}</b>${slug === "network" ? "" : `<select id="case" aria-label="${t("Case", "病例")}">${available.map((k) => `<option value="${k}" ${k === id ? "selected" : ""}>${caseName(k)}</option>`).join("")}</select>`}</div>${hasScene ? viewer() : ""}${slug === "veins" ? `<p class="caption">${t("3D shows combined errors or a selected reference tree. The CT below checks coverage within that tree.", "三维显示合并误差或选定的参考静脉。下方 CT 核对该静脉内的覆盖。")}</p>` : ""}<div id="lab"></div></aside></div>${slug === "veins" || slug === "compare" ? `<div class="research">${benchmark()}</div>` : ""}<div class="between pageEnd"><a href="${link(idx ? lessons[idx - 1][0] : "home")}">${icon("arrow-left")}${t("Previous", "上一页")}</a><a class="solid" href="${link(next?.[0] || "sources")}">${next?.[1] || t("Resources", "学习资源")}${icon("arrow-right")}</a></div>`;
}
async function render() {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  const [part, selected] = route();
  const slug = part || "home",
    idx = course().findIndex((a) => a[0] === slug);
  const id =
    Object.hasOwn(cases, selected) &&
    (["veins", "lesions"].includes(slug) || cases[selected].whole)
      ? selected
      : "case01";
  const station = stations().find(([k]) => k === slug && k !== "review");
  document.documentElement.lang = t("en", "zh-CN");
  document.title =
    "Liver Atlas · " +
    (station
      ? station[1]
      : slug === "review"
        ? t("Case review", "术前复核")
        : course()[idx]?.[1] || t("From CT to 3D", "从 CT 到三维重建"));
  $("#app").innerHTML =
    header(slug) +
    `<main class="wrap">${station ? labPage(id, slug) : slug === "review" ? reviewPage(id, viewer) : idx >= 0 ? lesson(slug, idx, id) : slug === "sources" ? references() : home()}</main><footer class="wrap"><span>${t("For education only. Measurements are illustrative.", "仅供教学，测量结果用于演示。")}</span><a href="${link("sources")}">${t("Data & credits", "数据与署名")}</a><a href="${repo}/blob/main/LICENSE">MIT ${icon("arrow-up-right")}</a></footer>`;
  createIcons({ icons });
  window.scrollTo(0, 0);
  if (slug === "course") $("#course").scrollIntoView();
  document.querySelectorAll("a[href]").forEach((a) => {
    if (a.getAttribute("href") === location.hash)
      a.onclick = () =>
        slug === "course"
          ? $("#course").scrollIntoView()
          : window.scrollTo(0, 0);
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
  if (slug === "challenge") return challenge(id, signal);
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
      return anatomy(idx === -1 ? $(".organ-buttons") : $("#lab"), draw);
  }
  if (slug === "network") await network($("#lab"), signal);
  if (slug === "segments") segments($("#lab"), draw, c);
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
