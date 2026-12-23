import { t, dot } from "./common.js";
import "./pedagogy.css";

let glossaryFallbackWired = false;

export function brief({ time, level, goals }) {
  return `<div class="z2h-brief">
    <div class="z2h-brief-meta">
      <span class="z2h-brief-badge">${time}</span>
      <span>${level}</span>
    </div>
    <div class="z2h-brief-title">${t("By the end of this lesson, you will build intuition for:", "学完这一节，你会真正搞懂：")}</div>
    <ul>${goals.map((g) => `<li>${g}</li>`).join("")}</ul>
  </div>`;
}

export function figure({ src, alt, title, caption, legend = [] }) {
  const legendHtml = legend.length
    ? `<div class="z2h-figure-legend">${legend.map(([color, label]) => dot(color, label)).join("")}</div>`
    : "";
  return `<figure class="z2h-figure">
    <img src="${src}" alt="${alt}" loading="lazy" width="1280" height="720" />
    <figcaption>
      <strong>${title}</strong>
      <span>${caption}</span>
      ${legendHtml}
    </figcaption>
  </figure>`;
}

export function callout(kind, label, bodyHtml) {
  return `<div class="z2h-callout" data-kind="${kind}">
    <div class="z2h-callout-label">${label}</div>
    ${bodyHtml}
  </div>`;
}

export function chip(label, payload) {
  const safe = JSON.stringify(payload).replace(/"/g, "&quot;");
  return `<button type="button" class="sync-chip" data-sync="${safe}">${label}</button>`;
}

export function term(id, label, title, definition) {
  const popId = `term-${id}`;
  return `<button type="button" class="term-btn" interestfor="${popId}" popovertarget="${popId}" popovertargetaction="show" aria-expanded="false">${label}</button><span id="${popId}" class="term-pop" popover="hint" role="tooltip"><b>${title}</b>${definition}</span>`;
}

export function predict({ id, prompt, options }) {
  const buttons = options
    .map(
      (opt, i) =>
        `<button type="button" class="z2h-predict-opt" data-opt="${i}">${opt.label}</button>`,
    )
    .join("");
  const payload = JSON.stringify(
    options.map((o) => ({ correct: !!o.correct, feedback: o.feedback })),
  ).replace(/"/g, "&quot;");
  return `<div class="z2h-predict" id="predict-${id}" data-predict="${payload}">
    <div class="z2h-predict-eyebrow">${t("Pause & predict", "先停下来猜一下")}</div>
    <p class="z2h-predict-q">${prompt}</p>
    <div class="z2h-predict-options">${buttons}</div>
    <div class="z2h-predict-feedback" aria-live="polite" hidden></div>
  </div>`;
}

export function underHood({ title, tag, formula, code, notes = [] }) {
  return `<details class="z2h-disclosure">
    <summary>${title}<span class="z2h-disclosure-tag">${tag || t("Under the hood", "拆开看原理")}</span></summary>
    <div class="z2h-disclosure-body">
      ${formula ? `<div class="z2h-formula">${formula}</div>` : ""}
      ${code ? `<pre class="z2h-code"><code>${code}</code></pre>` : ""}
      ${notes.length ? `<ul class="z2h-notes">${notes.map((n) => `<li>${n}</li>`).join("")}</ul>` : ""}
    </div>
  </details>`;
}

export function recipe({ title, intro, steps, pitfalls }) {
  return `<details class="z2h-disclosure">
    <summary>${title}<span class="z2h-disclosure-tag">${t("3D Slicer recipe", "3D Slicer 实操步骤")}</span></summary>
    <div class="z2h-disclosure-body">
      ${intro ? `<p style="margin-top:0">${intro}</p>` : ""}
      <ol class="z2h-steps">${steps
        .map(
          (s, i) =>
            `<li><span class="step-no">${i + 1}</span><span>${s}</span></li>`,
        )
        .join("")}</ol>
      ${pitfalls ? `<div class="z2h-pitfalls">${pitfalls}</div>` : ""}
    </div>
  </details>`;
}

function wireGlossaryFallbacks() {
  if (glossaryFallbackWired) return;
  glossaryFallbackWired = true;
  // Modern Web Guidance: where popover="hint" is unsupported, switch toggletips
  // to popover="auto" inside beforetoggle so clicks still light-dismiss cleanly.
  const probe = document.createElement("div");
  probe.setAttribute("popover", "hint");
  if ("popover" in HTMLElement.prototype && probe.popover !== "hint") {
    document.addEventListener(
      "beforetoggle",
      (e) => {
        const target = e.target;
        if (
          e.newState === "open" &&
          target instanceof HTMLElement &&
          target.getAttribute("popover") === "hint" &&
          document.querySelector(`[popovertarget="${CSS.escape(target.id)}"]`)
        ) {
          target.popover = "auto";
        }
      },
      true,
    );
  }
  // Keep aria-expanded on glossary triggers in sync with popover toggle events.
  document.addEventListener(
    "toggle",
    (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement) || !target.id) return;
      const open = target.matches(":popover-open");
      document
        .querySelectorAll(`[popovertarget="${CSS.escape(target.id)}"]`)
        .forEach((btn) => btn.setAttribute("aria-expanded", String(open)));
    },
    true,
  );
}

export function mountPedagogy(root, signal) {
  wireGlossaryFallbacks();

  // Predict-then-Reveal quizzes
  root.querySelectorAll("[data-predict]").forEach((box) => {
    const items = JSON.parse(box.dataset.predict);
    const buttons = [...box.querySelectorAll(".z2h-predict-opt")];
    const fb = box.querySelector(".z2h-predict-feedback");
    buttons.forEach((btn, idx) => {
      btn.addEventListener(
        "click",
        () => {
          const picked = items[idx];
          buttons.forEach((b, j) => {
            if (j === idx)
              b.dataset.state = picked.correct ? "correct" : "wrong";
            else if (items[j].correct) b.dataset.state = "reveal";
            else delete b.dataset.state;
          });
          fb.hidden = false;
          fb.dataset.verdict = picked.correct ? "hit" : "miss";
          fb.innerHTML = `<strong>${
            picked.correct
              ? t("Spot on!", "直觉很准！")
              : t(
                  "Good guess — and here is the subtle twist:",
                  "很好的直觉——不过这里藏着一个关键转折：",
                )
          }</strong>${picked.feedback}`;
        },
        { signal },
      );
    });
  });

  // Sync Action Chips -> drive the sticky right-hand interactive lab
  root.querySelectorAll(".sync-chip[data-sync]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        const detail = JSON.parse(btn.dataset.sync);
        window.dispatchEvent(new CustomEvent("liver:sync", { detail }));
        const aside = document.querySelector(".lesson aside");
        if (aside) {
          aside.classList.remove("lab-pulse");
          void aside.offsetWidth;
          aside.classList.add("lab-pulse");
          if (window.innerWidth <= 820) {
            aside.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
      },
      { signal },
    );
  });
}
