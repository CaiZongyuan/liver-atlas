import { cases, fetchData, saveRecord, t } from "./common.js";
import { planContext, readSegmentPlan } from "./plan-spec.js";

async function assetHash(name) {
  const bytes = await (await fetchData(name)).arrayBuffer();
  return sha256(bytes);
}

export async function sha256(bytes) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

export function planFiles(host, id, signal, snapshot, applySegments) {
  const bar = document.createElement("div");
  bar.className = "flex";
  bar.innerHTML =
    '<button type="button">' +
    t("Export plan JSON", "导出计划 JSON") +
    "</button>" +
    (applySegments
      ? '<button type="button">' +
        t("Import segment plan", "导入肝段计划") +
        '</button><input hidden type="file" accept=".json,application/json">'
      : "") +
    '<span class="caption" role="status"></span>';
  host.append(bar);
  const [save, load] = bar.querySelectorAll("button");
  const status = bar.querySelector("span");
  let saved, context;

  async function transfer(file) {
    const current = snapshot();
    const key = JSON.stringify(current);
    save.disabled = true;
    if (load) load.disabled = true;
    status.textContent = t("Checking inputs…", "正在核对输入…");
    try {
      if (!context) {
        const [maskSha256, labelsSha256] = await Promise.all([
          assetHash(id + ".mask"),
          assetHash(id + "-labels.bits"),
        ]);
        context = planContext(id, cases[id], { maskSha256, labelsSha256 });
      }
      const spec = file && JSON.parse(await file.text());
      if (signal.aborted) return;
      if (key !== JSON.stringify(snapshot())) {
        status.textContent = t(
          "Plan changed. Try again.",
          "计划已修改，请重试。",
        );
        return;
      }
      if (file) {
        const ids = readSegmentPlan(spec, context);
        applySegments(ids);
        saved = {
          planId: spec.planId,
          revision: spec.revision,
          key: JSON.stringify(snapshot()),
        };
      } else {
        if (
          !saved ||
          (saved.revision === Number.MAX_SAFE_INTEGER && saved.key !== key)
        )
          saved = { planId: crypto.randomUUID(), revision: 1, key };
        if (saved.key !== key)
          saved = { ...saved, revision: saved.revision + 1, key };
        const { planId, revision } = saved;
        saveRecord(id + "-" + current.geometry.kind + "-r" + revision, {
          ...context,
          planId,
          revision,
          ...current,
        });
      }
      status.textContent =
        (file ? t("Loaded", "已导入") : t("Exported", "已导出")) +
        " · r" +
        saved.revision;
    } catch {
      status.textContent = !context
        ? t(
            "Cannot verify inputs. Check the connection and use HTTPS or localhost.",
            "无法校验输入，请检查网络并使用 HTTPS 或 localhost。",
          )
        : file
          ? t(
              "Choose a matching segment plan for this case and grid.",
              "请选择与当前病例、网格和输入版本匹配的肝段计划。",
            )
          : t("Could not export the plan.", "计划导出失败。");
    } finally {
      save.disabled = false;
      if (load) load.disabled = false;
    }
  }
  save.onclick = () => transfer();
  if (load) {
    const input = bar.querySelector("input");
    load.onclick = () => input.click();
    input.onchange = () => {
      const [file] = input.files;
      input.value = "";
      if (file) transfer(file);
    };
  }
}
