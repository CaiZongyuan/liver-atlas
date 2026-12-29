import { mountOncology } from "./index.js";
import { $, t, link } from "../common.js";
import { course } from "../course.js";

const viewer = () =>
  `<div class="scene"><canvas tabindex="0" aria-label="${t("Rotate", "旋转")}"></canvas><div class="zoom"><button data-zoom="1.18">+</button><button data-zoom="0.85">−</button><button data-reset>↺</button></div><div class="rotate">${t("Drag to rotate", "拖动旋转")}</div></div>`;
let current;
async function open() {
  current?.abort();
  current = new AbortController();
  const { signal } = current;
  const slug = location.hash.split("/")[2];
  const lessons = course().slice(27, 31),
    i = lessons.findIndex(([key]) => key === slug);
  if (i === -1) {
    location.replace("#/zh/tracking");
    return;
  }
  const [, name, intro] = lessons[i];
  const labels = t(
    ["Function", "Data", "Tracking", "Survival"],
    ["肝功能", "数据", "追踪", "生存"],
  );
  document.title = name + " | Liver Atlas";
  document.documentElement.lang = t("en", "zh-CN");
  $("#app").innerHTML =
    `<header><div class="wrap local-bar"><div class="brand">Liver Atlas</div><div class="flex">${lessons.map(([key], n) => `<a class="${i === n ? "solid" : "secondary"}" href="${link(key)}">${28 + n} ${labels[n]}</a>`).join("")}<a href="#/${t("zh", "en")}/${slug}">${t("中文", "English")}</a></div></div></header>
   <main class="wrap"><div class="lesson volume-lab"><article><div class="eyebrow">Part II · ${i + 28}</div><h1>${name}</h1><p class="intro">${intro}</p><div id="oncology-notes"></div></article>
   <aside><div class="between"><b>${labels[i]}</b><small>${t("Local teaching copy", "本地教学副本")}</small></div><div id="lab"></div></aside></div></main>`;
  window.scrollTo(0, 0);
  await mountOncology(slug, signal, viewer);
  if (signal.aborted) return;
  for (const a of document.querySelectorAll("main a")) {
    if (a.hash.includes("/risk/") || a.hash.includes("/precision-plan/"))
      a.href = "https://caizongyuan.github.io/liver-atlas/" + a.hash;
    a.href = a.href.replace(
      "liver-atlas/blob/main/research/oncology/",
      "liver-atlas/blob/part-ii-tracking-survival/research/oncology/",
    );
  }
}
window.addEventListener("hashchange", open);
open();
