import { t } from "./common.js";

// 3D Slicer 5.12.4 scalar opacity samples, in percent. See docs/E00.md.
export const samples = [
  [0, 1.79, 0],
  [50, 7.23, 0],
  [100, 12.67, 8],
  [200, 23.55, 32.25],
  [400, 45.31, 58.77],
  [800, 71.5, 62.38],
];

export function rayLab() {
  return `<div class="ray"><h3>${t("Follow a ray through the chest", "沿一条射线穿过胸腔")}</h3>
<p>${t("Slide across the slice. Move the depth marker from the front of the chest towards the back. The dot on the profile follows the same sample.", "左右移动取样线，再把深度标记从前胸移向后背。曲线上的圆点和切片上的十字对应同一个位置。")}</p>
<canvas width="512" height="536" aria-label="${t("Axial chest slice, HU profile and transmittance decay", "胸部横断面、HU 曲线与透射率衰减曲线")}"></canvas>
<label>${t("Column", "取样列")}<input type="range" min="0" max="255" value="127"><output></output></label>
<label>${t("Depth", "深度")}<input type="range" min="0" max="255" value="135"><output></output></label>
<div class="ray-value"></div><p class="caption">${t("CTChest · slice 70 of 139. Teaching model using six opacity samples. Values below 0 HU are transparent and values above 800 HU use the last sample.", "CTChest 第 70 / 139 层。示意计算在六个采样点之间线性插值，低于 0 HU 视为透明，高于 800 HU 用末点值。")}</p></div>`;
}

function alpha(hu, column) {
  if (hu < 0) return 0;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1],
      b = samples[i];
    if (hu <= b[0])
      return (
        (a[column] + ((hu - a[0]) / (b[0] - a[0])) * (b[column] - a[column])) /
        100
      );
  }
  return samples.at(-1)[column] / 100;
}
export async function mountRay(host) {
  const response = await fetch("./e00/ct70.bin");
  const data = new Int16Array(await response.arrayBuffer());
  if (!response.ok || data.length !== 65536) throw Error("CTChest");
  if (!host.isConnected) return;
  const ctx = host.querySelector("canvas").getContext("2d");
  const image = ctx.createImageData(256, 256);
  data.forEach((hu, i) => {
    const shade = ((hu + 950) * 255) / 1550;
    image.data.set([shade, shade, shade, 255], i * 4);
  });
  const slice = document.createElement("canvas");
  slice.width = slice.height = 256;
  slice.getContext("2d").putImageData(image, 0, 0);
  const [column, depth] = host.querySelectorAll("input");
  function draw() {
    const x = column.valueAsNumber,
      y = depth.valueAsNumber;
    column.nextElementSibling.value = x + 1;
    depth.nextElementSibling.value = (y * 1.523438).toFixed(0) + " mm";
    ctx.fillStyle = "#11191b";
    ctx.fillRect(0, 0, 512, 536);
    ctx.drawImage(slice, 96, 0, 320, 320);
    const line = 96 + (x + 0.5) * 1.25,
      level = (y + 0.5) * 1.25;
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#f4ab66";
    ctx.beginPath();
    ctx.moveTo(line, 0);
    ctx.lineTo(line, 320);
    ctx.moveTo(line - 10, level);
    ctx.lineTo(line + 10, level);
    ctx.stroke();
    const profile = Array.from({ length: 256 }, (_, j) => data[j * 256 + x]);
    const height = (hu) => 381 - Math.min(950, Math.max(-1000, hu)) * 0.046;
    ctx.fillStyle = "#f6f4ee";
    ctx.font = "16px 'IBM Plex Mono', monospace";
    ctx.fillText(profile[y] + " HU", 16, 26);
    ctx.strokeStyle = "#4a5556";
    ctx.beginPath();
    ctx.moveTo(16, 381);
    ctx.lineTo(496, 381);
    ctx.stroke();
    ctx.strokeStyle = "#7ddac6";
    ctx.beginPath();
    profile.forEach((hu, j) => ctx.lineTo(16 + (j * 480) / 255, height(hu)));
    ctx.stroke();
    ctx.fillStyle = "#f4ab66";
    ctx.beginPath();
    ctx.arc(16 + (y * 480) / 255, height(profile[y]), 6, 0, Math.PI * 2);
    ctx.fill();

    // Dual transmittance decay curve (100% -> 0%) along ray depth
    const tBase = 516;
    const tHeight = 68;
    ctx.strokeStyle = "#313d3f";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(16, tBase);
    ctx.lineTo(496, tBase);
    ctx.moveTo(16, tBase - tHeight);
    ctx.lineTo(496, tBase - tHeight);
    ctx.stroke();
    ctx.font = "12px 'IBM Plex Mono', monospace";
    ctx.fillStyle = "#95a5a7";
    ctx.fillText(
      t("Transmittance 100% → 0%", "射线剩余透射率 100% → 0%"),
      16,
      tBase - tHeight - 6,
    );
    const traceCurve = (ch, color) => {
      let light = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let j = 0; j < 256; j++) {
        if (j > 0) light *= 1 - alpha(profile[j - 1], ch);
        const px = 16 + (j * 480) / 255;
        const py = tBase - light * tHeight;
        if (j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    };
    traceCurve(1, "#e87a53");
    traceCurve(2, "#59c3b3");
    ctx.strokeStyle = "rgba(244,171,102,0.7)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16 + (y * 480) / 255, tBase - tHeight);
    ctx.lineTo(16 + (y * 480) / 255, tBase);
    ctx.stroke();

    const remaining = (channel) =>
      (
        100 *
        profile
          .slice(0, y)
          .reduce((light, hu) => light * (1 - alpha(hu, channel)), 1)
      ).toFixed(2) + "%";
    host.querySelector(".ray-value").innerHTML =
      `${t("Remaining light at this depth", "到达此深度还剩多少透射光")}<br><span style="color:#ae492c">● CT-Bone <b>${remaining(1)}</b></span> · <span style="color:#1f6e63">● ${t("Chest", "胸部增强")} <b>${remaining(2)}</b></span>`;
  }
  column.oninput = depth.oninput = draw;
  draw();
}
