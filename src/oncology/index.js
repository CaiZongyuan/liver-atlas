import { $, t, link, fetchData, repo } from "../common.js";
import { mountPedagogy, predict, underHood } from "../pedagogy.js";
import { readings } from "./glossary.js";
import "./style.css";

const paper = (name) =>
  `<a href="${readings[name]}" target="_blank" rel="noopener">${name} ↗</a>`;
function question(id, prompt, answers) {
  return predict({
    id,
    prompt,
    options: answers.map(([label, correct, feedback]) => ({
      label,
      correct,
      feedback,
    })),
  });
}

function physiologyGuide() {
  return `<h3>${t("Two jobs, two signals", "同一次复查，两个不同的问题")}</h3>
    <p>${t("At the first scan the synthetic lesion measures 42 mm. By day 72 it measures 29 mm, yet albumin has fallen and total bilirubin has risen. Which part of this change describes the tumour, and which describes the rest of the liver?", "在合成的结直肠癌肝转移病例中，首次 CT 的病灶直径为 42 mm。第 72 天复查，直径降至 29 mm，白蛋白却下降，总胆红素上升。哪些变化描述肿瘤，哪些变化反映肝脏的状态？")}</p>
    <div id="timeline"></div>
    <h3>${t("Follow blood through the liver", "沿着血流理解肝脏")}</h3>
    <p>${t("Portal blood carries nutrients from the gut. The hepatic artery supplies oxygenated blood. Hepatocytes process these inputs, synthesise albumin and export bilirubin into bile. Hepatic veins drain blood toward the inferior vena cava.", "门静脉带来消化道吸收的营养物质，肝动脉送入富氧血。肝细胞参与代谢、合成白蛋白，并将结合胆红素排入胆汁。血液经肝静脉回流至下腔静脉。")}</p>
    <p>${t("A resection mask gives a geometric volume. Regeneration, blood supply and the condition of the remaining cells also influence recovery. Use the model to locate the vessels, then open the glossary to explore what each measurement captures.", "切除掩膜能量出剩余体积。术后恢复还受肝再生、血液供应和剩余细胞状态影响。在模型中找到两套静脉，再点选指标，看各自能回答什么问题。")} <a href="${link("precision-plan/case01")}">${t("Compare remnant volumes", "比较几何保留量")} ↗</a></p>
    <h3>${t("A primary tumour or a metastasis?", "原发肝癌与肝转移有什么区别？")}</h3>
    <p>${t("CRLM originates in the colorectum. Its timeline can include systemic therapy, resection and surveillance for recurrence. Hepatocellular carcinoma (HCC) starts in hepatocytes, often in chronic liver disease. Transarterial chemoembolisation (TACE) treats a tumour through the arterial supply. Intrahepatic cholangiocarcinoma arises from the biliary epithelium and has its own staging and treatment pathway.", "CRLM 源于结直肠癌，时间线上可出现全身治疗、肝切除和复发随访。肝细胞癌（HCC）源于肝细胞，常伴慢性肝病。经动脉化疗栓塞（TACE）通过肿瘤的动脉供血开展局部治疗。肝内胆管癌源于胆管上皮，有独立的分期和治疗路径。")} ${paper("ASCO")} · ${paper("EASL")}</p>
    ${question(
      "reserve",
      t(
        "The diameter fell. What can we conclude from that measurement alone?",
        "直径缩小了，仅凭这一项可以得出什么结论？",
      ),
      [
        [
          t("Liver reserve improved", "肝功能储备改善"),
          false,
          t(
            "Albumin synthesis and bilirubin clearance require separate measurements.",
            "肝脏合成与排泄能力需要另外的测量。",
          ),
        ],
        [
          t("This measured lesion became smaller", "这个被量测的病灶变小了"),
          true,
          t(
            "The other lesions, new disease and liver function still need separate assessment.",
            "其他病灶、新发病灶和肝功能仍需分别评估。",
          ),
        ],
      ],
    )}
    ${underHood({ title: t("Check ALBI by hand", "手算 ALBI 并核对单位"), tag: "Johnson et al. · 2015", formula: "0.66 × log₁₀(TBil) − 0.085 × ALB", notes: [t("Total bilirubin in µmol/L, albumin in g/L. Multiply mg/dL by 17.1 and g/dL by 10, respectively.", "总胆红素用 µmol/L，白蛋白用 g/L。从 mg/dL 和 g/dL 换算时分别乘 17.1 和 10。"), t("For HCC, grade 1 ≤ −2.60, grade 2 > −2.60 to ≤ −1.39, grade 3 > −1.39. Grade the unrounded score.", "HCC 原分级按未舍入的分数计算。1 级 ≤ −2.60，2 级 > −2.60 且 ≤ −1.39，3 级 > −1.39。"), paper("ALBI")] })}`;
}

function cohortGuide() {
  return `<h3>${t("What does a match establish?", "匹配成功，能说明什么？")}</h3>
    <p>${t("A clinical row and a CT series can describe the same person but different moments. First verify the source collection and unique key. Next check which scan the segmentation cites. Only then ask what was known at the prediction time.", "同一患者的临床记录与 CT 可能来自不同时间。先核对数据集与唯一键，再看分割引用的是哪一次扫描，最后判断在预测当时能看到哪些信息。")}</p>
    <div id="dataset-story"></div>
    <h3>${t("When did the result become available?", "结果在什么时候才可见？")}</h3>
    <p>${t("Neither workbook records when each result was released. Move the cutoff in this synthetic example. The blood draw happens before surgery, but the lab releases the result later. Using it too early leaks future information.", "这两张临床表都缺少逐项结果发布时间。在合成示例中移动预测截止点。采血早于手术，但化验结果发布较晚。过早使用它会让模型提前看到未来信息。")}</p>
    <div id="cutoff"></div>
    ${question(
      "availability",
      t(
        "Which field could leak future information into a preoperative model?",
        "哪个字段会把未来信息带入术前模型？",
      ),
      [
        [
          t(
            "A preoperative CT already read at the cutoff",
            "截止前已完成判读的术前 CT",
          ),
          false,
          t(
            "That scan was already available. Its later retrospective annotations need a separate check.",
            "此时扫描已经可见，但后来追加的回顾性标注需要单独核查。",
          ),
        ],
        [
          t("Necrosis in the resected specimen", "切除标本中的坏死比例"),
          true,
          t(
            "The specimen is collected at surgery. A complete column can still be unusable at baseline.",
            "手术时才获得标本。即使该列完整，术前也无法使用。",
          ),
        ],
      ],
    )}
    <h3>${t("Follow-up, censoring and access", "随访、删失与数据权限")}</h3>
    <p>${t("A single CT is a snapshot. Repeated observations need a shared time origin and an explicit endpoint. Censoring marks when observation ends. The event may still happen later. Both cohorts are observational. Disease severity can affect treatment and follow-up. Random allocation in trials helps reduce confounding.", "单次 CT 描述一个时点。纵向观察需要统一起点并明确结局。删失记录截至何时仍有信息，之后事件仍可能发生。两组均为观察性队列，治疗选择和随访可能受严重程度影响。随机试验通过随机分配干预降低混杂。")}</p>
    <p>${t("The two public TCIA releases use CC BY 4.0. Clinical records stay local. The web lesson reads aggregate counts. MIMIC-IV and INSPIRE require individual credentials and signed data agreements.", "两套 TCIA 数据采用 CC BY 4.0，临床记录保留在本地，网页读取汇总计数。MIMIC-IV 与 INSPIRE 需要个人资质和签署数据协议。")} <a href="${repo}/blob/main/research/oncology/registry.json">${t("Access registry", "访问登记表")} ↗</a></p>
    <p>${paper("CRLM")} · ${paper("HCC")} · <a href="https://build.fhir.org/ig/HL7/fhir-mCODE-ig/">mCODE</a> · <a href="https://www.cdisc.org/standards">CDISC</a></p>`;
}

export async function mountOncology(slug, signal, viewer) {
  const first = slug === "physiology";
  const notes = $("#oncology-notes");
  notes.closest(".lesson").classList.add("oncology");
  const read = (name) =>
    fetchData("oncology/" + name + ".json").then((r) => r.json());
  const loaders = {
    physiology: () => [import("./physiology.js"), read("physiology")],
    "data-atlas": () => [
      import("./data-atlas.js"),
      read("crlm"),
      read("hcc-tace"),
    ],
    tracking: () => [import("./tracking.js"), read("tracking")],
    survival: () => [import("./survival.js"), read("survival")],
  };
  const [module, ...data] = await Promise.all(loaders[slug]());
  if (signal.aborted) return;
  notes.innerHTML =
    (module.guide
      ? module.guide(data[0])
      : first
        ? physiologyGuide()
        : cohortGuide()) +
    `<p><a href="${repo}/blob/main/research/oncology/README.md">${t("Run the local experiment", "在本地复现实验")} ↗</a></p>`;
  mountPedagogy(notes, signal);
  await module.mount(data, viewer, signal);
}
