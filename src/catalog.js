import { t, link, icon } from "./common.js";
import { course, curriculum } from "./course.js";
import { stations } from "./conference.js";
import "./catalog.css";

function paths() {
  return [
    [
      "course",
      t("All lessons", "全部课程"),
      "data/reconstruct",
      t("From CT to a 3D liver", "从 CT 到三维肝脏"),
      t(
        "Read a scan, inspect AI labels and check the reconstruction against the original slices.",
        "从逐层阅片开始，学习 AI 分割、三维重建和误差复核。",
      ),
    ],
    [
      "course/labs",
      t("3DCG labs", "3DCG 实验"),
      "e00/hep",
      t("Rendering and spatial analysis", "体渲染与空间分析"),
      t(
        "Explore E00 with 3D Slicer, NiiVue and Slicer-Liver. Compare real captures and measurements.",
        "用 E00 的实测图像和数据，探索体渲染、切除曲面和血管供区。",
      ),
    ],
    [
      "course/cases",
      t("Case practice", "病例演练"),
      "data/plan",
      t("A case conference", "从盲读到病例讨论"),
      t(
        "Work through five tasks on cases 01–03, from marking a finding to preparing a review sheet.",
        "用病例 01–03 完成五项任务，从盲读标记到整理讨论单。",
      ),
    ],
  ];
}
export function overview() {
  return `<section class="overview"><h2>${t("Course directory", "教程目录")}</h2><div>${paths()
    .map(
      ([url, title, image, , intro]) =>
        `<a href="${link(url)}"><img loading="lazy" src="./${image}.webp" alt=""><h3>${title}${icon("arrow-right")}</h3><p>${intro}</p></a>`,
    )
    .join("")}</div></section>`;
}
function groups(path) {
  if (path === "course/part-ii") return curriculum().slice(-1);
  if (path === "course/cases") {
    const descriptions = {
      challenge: t(
        "Mark suspicious areas before revealing the reference.",
        "先标记疑点，再揭晓参考标签。",
      ),
      risk: t(
        "Trace nearby veins through adjacent slices.",
        "沿血管中心线回看相邻切片。",
      ),
      dual: t(
        "Compare remnant volumes and label overlap.",
        "比较保留量与病灶标签交叠。",
      ),
      "precision-plan": t(
        "Edit local cuts, inspect branch territories and compare four plans.",
        "编辑局部切除区域，复核血管分支归属，并排比较四套方案。",
      ),
      review: t(
        "Check the evidence and print a discussion sheet.",
        "核对标签与证据，打印讨论单。",
      ),
    };
    return [
      [
        t("Case workflow", "病例讨论流程"),
        stations().map(([id, name]) => [id, name, descriptions[id]]),
      ],
    ];
  }
  if (path === "course/labs")
    return curriculum()
      .map(([heading, items]) => [
        heading,
        items.filter(([id]) => id.startsWith("e00")),
      ])
      .filter(([, items]) => items.length);
  return curriculum();
}
export function catalog(selected) {
  const options = paths();
  const [base, , , , intro] =
    options.find(([url]) => url === "course/" + selected) || options[0];
  const path = selected === "part-ii" ? "course/part-ii" : base;
  const sections = groups(path);
  const order = path === "course/cases" ? stations() : course();
  const cases = path === "course/cases";
  const previews = {
    e00: "bone",
    "e00/opacity": "chest",
    "e00/light": "cinematic",
    "e00/clip": "cut",
    "e00/territory": "zones",
    "e00/liver-distance": "hep",
    "e00/liver": "bent",
    "e00/map": "rmap",
  };
  const practice = {
    grid: "slicer",
    arena: "lesions",
    split: "veins",
    clicks: "lesions",
    cohort: "compare",
    physiology: "reconstruct",
    "data-atlas": "compare",
    tracking: "lesions",
    survival: "compare",
    graph: "veins",
    branches: "reconstruct",
    regions: "segments",
    surfaces: "plan",
    resectogram: "veins",
    synthesis: "compare",
    challenge: "slicer",
    risk: "veins",
    dual: "plan",
    "precision-plan": "plan",
    review: "lesions",
  };
  function row([id, name, desc]) {
    const src = previews[id]
      ? "e00/" + previews[id]
      : "data/" + (practice[id] || id);
    return `<a href="${link(id)}"><span class="mono">${String(order.findIndex(([key]) => key === id) + 1).padStart(2, "0")}</span><img src="./${src}.webp" loading="lazy" alt=""><div><h3>${name}</h3><p>${desc}</p></div>${icon("arrow-right")}</a>`;
  }
  return `<section class="catalog"><div class="curriculum"><div class="cover">
 <h1>${cases ? t("Case practice", "病例演练") : t("Course directory", "课程目录")}</h1>
 <p>${cases ? intro : selected === "part-ii" ? t("Explore liver function, clinical timelines and cohort selection.", "从肝功能、临床时间线与队列选择开始。") : t("Follow the course in order or jump to a topic.", "从第一课开始，或按主题选择练习。")}</p>
 ${
   cases
     ? ""
     : `<div class="paths">${options
         .slice(0, 2)
         .map(
           ([url, label]) =>
             `<a href="${link(url)}" ${url === path ? 'aria-current="page"' : ""}>${label}</a>`,
         )
         .join(
           "",
         )}<a href="${link("course/part-ii")}" ${path === "course/part-ii" ? 'aria-current="page"' : ""}>Part II</a></div>`
 }
 <div class="topics">${sections.map(([heading, items], i) => `<button data-group="${i}">${heading}<span>${items.length}</span></button>`).join("")}</div>
 <a class="solid" href="${link(sections[0][1][0][0])}">${t("Start here", "从这里开始")}${icon("arrow-right")}</a></div>
 <div>${sections.map(([heading, items], i) => `<section class="chapter-group" id="group-${i}"><h2>${heading}</h2>${items.map(row).join("")}</section>`).join("")}</div></div></section>`;
}
export function mountCatalog(signal) {
  const buttons = [...document.querySelectorAll(".topics button")];
  const groups = [...document.querySelectorAll(".chapter-group")];
  buttons.forEach((btn, i) => (btn.onclick = () => groups[i].scrollIntoView()));
  function update() {
    const current =
      window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2
        ? groups.length - 1
        : Math.max(
            0,
            groups.findLastIndex(
              (group) => group.getBoundingClientRect().top <= 120,
            ),
          );
    buttons.forEach((btn, i) =>
      btn.setAttribute("aria-current", i === current ? "location" : "false"),
    );
  }
  window.addEventListener("scroll", update, { signal, passive: true });
  update();
}
