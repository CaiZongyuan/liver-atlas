export const chinese = () => location.hash.startsWith("#/zh/");
export const t = (en, zh) => (chinese() ? zh : en);
export const link = (slug) => `#/${t("en", "zh")}/${slug}`;
export const repo = "https://github.com/CaiZongyuan/liver-atlas";
export const $ = (selector) => document.querySelector(selector);
export const pct = (n) => `${(n * 100).toFixed(1)}%`;
export const sum = (a) => a.reduce((s, x) => s + x, 0);
export const mean = (a) => sum(a) / a.length;
export const icon = (name) =>
  `<i data-lucide="${name}" aria-hidden="true"></i>`;
export const dot = (color, label) =>
  `<span class="key"><i style="background:${color}"></i>${label}</span>`;
export const table = (headers, rows) =>
  `<div class="scroll"><table><thead><tr>${headers.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
export const palette = [
  "#9877b0",
  "#6093c2",
  "#4ea899",
  "#de8b96",
  "#db8443",
  "#93a561",
  "#dfb551",
  "#c45d52",
];
export const colors = {
  liver: "#b65b3c",
  pv: "#98413d",
  hv: "#366b9c",
  tumor: "#e69d18",
  hit: "#329680",
  miss: "#ed8549",
  extra: "#4e9cde",
};
export async function fetchData(name) {
  const res = await fetch(`./data/${name}`);
  if (!res.ok) throw Error(`Asset ${res.status}`);
  return res;
}
export function saveRecord(filename, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.download = filename + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export async function inflate(name) {
  const res = await fetchData(name);
  return new Response(
    res.body.pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}
export function choose(container, choices, selected, onChange) {
  container.innerHTML = choices
    .map(
      ([value, label]) =>
        `<button data-option="${value}" aria-pressed="${value === selected}">${label}</button>`,
    )
    .join("");
  container.onclick = (e) => {
    const btn = e.target.closest("[data-option]");
    if (!btn) return;
    for (const b of container.children)
      b.setAttribute("aria-pressed", b === btn);
    onChange(btn.dataset.option);
  };
}
export const cases = await (await fetchData("cases.json")).json();
export const caseName = (k) => t("Case ", "病例 ") + k.slice(-2);
export const presetNames = () => [
  t("Left lateral", "左外叶"),
  t("Left lobe", "左半肝"),
  t("Right lobe", "右半肝"),
  t("Right posterior", "右后区"),
];
export const practiceSelections = new Map();
export const presets = [
  [2, 3],
  [2, 3, 4],
  [5, 6, 7, 8],
  [6, 7],
];
