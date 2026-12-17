import { t } from "./common.js";

export function spacingExercise() {
  return `<div class="exercise"><h3>${t("Change the slice spacing", "改变层间距")}</h3><p>${t("Keep the count of 27,143 voxels and the in-plane spacing fixed. Double the spacing between slices. This hypothetical grid shows how geometry affects the same count.", "固定 27,143 个体素和 0.703125 mm 的面内间距。把层间距从 0.60 调到 1.20 mm，观察同样数量的体素会占多少空间。这里改变的是假想网格。")}</p><label>${t("Spacing", "层间距")}<input id="spacing" type="range" min="0.3" max="2.4" step="0.1" value="0.6"><output></output></label><p aria-live="polite" id="volume-calc"></p></div>`;
}
export function territoryExercise() {
  return `<div class="exercise"><h3>${t("Shift one branch", "移动一条分支")}</h3><p>${t("Move the orange branch across this simplified grid. Each cell takes the colour of its nearest path. Watch the dividing line move halfway with the branch. The clinical sample above stays fixed.", "在这张简化的二维网格中移动橙色分支。每个格子都归入离它最近的路径。注意分界线只移动了分支位移的一半。这里的比例仅描述示意网格。")}</p><canvas id="territory-demo" width="600" height="232" aria-label="${t("Nearest branch partition", "按最近分支划分区域")}"></canvas><label>${t("Branch B", "B 分支")}<input id="branch" type="range" min="30" max="95" value="75"><output></output></label><p id="zone-share" aria-live="polite"></p></div>`;
}
export function mountSpacing() {
  const input = document.querySelector("#spacing");
  input.oninput = () => {
    const dz = input.valueAsNumber;
    input.nextElementSibling.value = dz.toFixed(2) + " mm";
    document.querySelector("#volume-calc").innerHTML =
      `27,143 × 0.703125² × ${dz.toFixed(2)} ÷ 1,000 = <b>${((27143 * 0.703125 ** 2 * dz) / 1000).toFixed(2)} mL</b>`;
  };
  input.oninput();
}
export function mountTerritory() {
  const canvas = document.querySelector("#territory-demo");
  const ctx = canvas.getContext("2d");
  const input = document.querySelector("#branch");
  input.oninput = () => {
    const b = input.valueAsNumber;
    input.nextElementSibling.value = b + "%";
    const boundary = (15 + b) / 2;
    ctx.fillStyle = "#c5e5de";
    ctx.fillRect(0, 0, 600, 232);
    ctx.fillStyle = "#fddcc3";
    ctx.fillRect(boundary * 6, 0, 600, 232);
    ctx.fillStyle = "#ffffff69";
    for (let x = 0; x < 600; x += 12) ctx.fillRect(x, 0, 1, 232);
    for (let y = 0; y < 232; y += 12) ctx.fillRect(0, y, 600, 1);
    ctx.fillStyle = "#53514c";
    ctx.fillRect(boundary * 6 - 1, 0, 2, 232);
    for (const [x, color, name] of [
      [15, "#096456", "A"],
      [b, "#b04517", "B"],
    ]) {
      ctx.fillStyle = color;
      ctx.fillRect(x * 6 - 5, 48, 10, 184);
      ctx.font = "bold 24px sans-serif";
      ctx.fillText(name, x * 6 - 8, 34);
    }
    document.querySelector("#zone-share").textContent =
      `A · ${boundary}%     /     B · ${100 - boundary}%`;
  };
  input.oninput();
}
