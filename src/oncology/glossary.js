import { t } from "../common.js";

export const readings = {
  ALBI: "https://doi.org/10.1200/JCO.2014.57.9151",
  EASL: "https://doi.org/10.1016/j.jhep.2024.08.028",
  ASCO: "https://doi.org/10.1200/JCO.22.01690",
  AASLD:
    "https://www.aasld.org/liver-fellow-network/core-series/back-basics/how-approach-elevated-liver-enzymes",
  ECOG: "https://ecog-acrin.org/resources/ecog-performance-status/",
  BCLC: "https://doi.org/10.1016/j.jhep.2021.11.018",
  TNM: "https://www.cancer.gov/about-cancer/diagnosis-staging/staging",
  RECIST: "https://doi.org/10.1016/j.ejca.2008.10.026",
  mRECIST: "https://doi.org/10.1055/s-0030-1247132",
  ISGLS: "https://doi.org/10.1016/j.surg.2010.10.001",
  CRLM: "https://doi.org/10.1038/s41597-024-02981-2",
  HCC: "https://doi.org/10.1038/s41597-023-01928-3",
  NCI: "https://www.cancer.gov/about-cancer/diagnosis-staging/diagnosis/tumor-markers-fact-sheet",
  FDA: "https://www.fda.gov/regulatory-information/search-fda-guidance-documents/clinical-trial-endpoints-approval-cancer-drugs-and-biologics",
  ICG: "https://doi.org/10.1007/s12664-023-01490-1",
  MedlinePlus: "https://medlineplus.gov/lab-tests/creatinine-test/",
};

// The last column selects an anatomical teaching layer, independent of the simulated values.
export function glossary() {
  return [
    [
      "ALBI",
      t("Albumin–bilirubin grade (2015)", "白蛋白–胆红素分级（2015）"),
      t(
        "Combine albumin in g/L and total bilirubin in µmol/L. The HCC model needs both results.",
        "由白蛋白 g/L、总胆红素 µmol/L 计算。原模型研究对象为 HCC，两项缺一则结果未知。",
      ),
      "ALBI",
      "liver",
    ],
    [
      "ALT / AST",
      t("Aminotransferases", "转氨酶"),
      t(
        "U/L. These enzymes may rise with cell injury. AST can also come from muscle.",
        "单位 U/L。细胞受损可引起酶升高，AST 还可来自肌肉。单靠酶值无法量化储备。",
      ),
      "AASLD",
      "liver",
    ],
    [
      "TBil",
      t("Total bilirubin", "总胆红素"),
      t(
        "µmol/L or mg/dL. Clearance involves uptake, conjugation and excretion into bile. Obstruction and haemolysis also affect the result.",
        "单位 µmol/L 或 mg/dL。胆红素经历肝细胞摄取、结合、胆汁排泄，梗阻与溶血也会影响结果。",
      ),
      "AASLD",
      "liver",
    ],
    [
      "ALB",
      t("Albumin", "白蛋白"),
      t(
        "g/L or g/dL. Synthesised by the liver. Inflammation, losses and dilution can lower its concentration.",
        "单位 g/L 或 g/dL。白蛋白由肝脏合成，炎症、丢失、稀释均可使浓度降低。",
      ),
      "AASLD",
      "liver",
    ],
    [
      "INR",
      t("International normalised ratio", "国际标准化比值"),
      t(
        "Unitless marker of coagulation. Anticoagulation and vitamin K status affect interpretation.",
        "无量纲。反映凝血过程，抗凝药物和维生素 K 状态影响解释。",
      ),
      "ISGLS",
      "liver",
    ],
    [
      "PLT",
      t("Platelets", "血小板"),
      t(
        "10⁹/L. Portal hypertension can cause splenic sequestration. Other causes of a low count include marrow suppression.",
        "单位 10⁹/L。门静脉高压时脾脏滞留可使计数降低，骨髓抑制也能产生相同表现。",
      ),
      "EASL",
      "pv",
    ],
    [
      "Cr",
      t("Creatinine", "肌酐"),
      t(
        "µmol/L or mg/dL. Consider renal filtration and muscle mass when interpreting a change.",
        "单位 µmol/L 或 mg/dL。评估肾脏滤过时还需考虑肌肉量。",
      ),
      "MedlinePlus",
      "liver",
    ],
    [
      "AFP / CEA",
      t("Tumour markers", "肿瘤标志物"),
      t(
        "Often reported in ng/mL. AFP is followed in some HCC cases and CEA in colorectal cancer. Interpret trends alongside imaging.",
        "常用 ng/mL。部分 HCC 随访观察 AFP，结直肠癌随访常观察 CEA。趋势需与影像合看。",
      ),
      "NCI",
      "tumor",
    ],
    [
      "ECOG",
      t("Performance status", "体能状态"),
      t(
        "Ordinal scale 0–5. Record the assessment date. Grouped historical values may hide the original grade.",
        "等级 0–5。记录评估时间。历史队列的合并分组可能无法还原原始等级。",
      ),
      "ECOG",
      "liver",
    ],
    [
      "Child–Pugh",
      t("Cirrhosis severity", "肝硬化严重程度"),
      t(
        "Classes A–C use bilirubin, albumin, coagulation, ascites and encephalopathy. Missing clinical signs cannot be assumed absent.",
        "分为 A–C 级，涉及胆红素、白蛋白、凝血、腹水及肝性脑病。未记录的体征应保留未知。",
      ),
      "EASL",
      "liver",
    ],
    [
      "ICG",
      t("Indocyanine green clearance", "吲哚菁绿清除"),
      t(
        "ICG-R15 is the percentage retained at 15 minutes. Interpretation depends on hepatic circulation and excretion.",
        "ICG-R15 指 15 分钟滞留率，单位 %。清除过程受肝血流和排泄能力影响。",
      ),
      "ICG",
      "hv",
    ],
    [
      "FLR",
      t("Future liver remnant", "预计剩余肝脏"),
      t(
        "mL or a fraction with an explicit denominator. The CRLM remnant is retrospective. Regional function requires other evidence.",
        "单位 mL 或注明分母的比例。CRLM 保留区为回顾性重建，区域功能需要另外的证据。",
      ),
      "CRLM",
      "liver",
    ],
    [
      "TNM",
      t("Anatomical stage", "解剖分期"),
      t(
        "Primary tumour, regional lymph nodes and distant metastases. Record cancer type and edition before comparing stages.",
        "关注原发肿瘤、区域淋巴结和远处转移。比较分期前需确认病种及版本。",
      ),
      "TNM",
      "tumor",
    ],
    [
      "BCLC",
      t("HCC staging", "肝细胞癌分期"),
      t(
        "The 2022 update combines tumour burden, liver function and performance status. The TCIA glossary cites the 1999 version.",
        "2022 版结合肿瘤负荷、肝功能及体能。TCIA 字段字典引用的是 1999 版。",
      ),
      "BCLC",
      "tumor",
    ],
    [
      "RECIST",
      t("Size response, version 1.1", "尺寸反应，1.1 版"),
      t(
        "Compare target diameter sums in mm with the correct baseline or nadir. New and non-target lesions also matter.",
        "以 mm 比较靶病灶径线之和，按反应类型选基线或最低值作参照，还要检查新发和非靶病灶。",
      ),
      "RECIST",
      "tumor",
    ],
    [
      "mRECIST",
      t("Viable HCC response, 2010", "HCC 存活肿瘤反应，2010 版"),
      t(
        "Measure viable enhancing portions on suitable arterial phase imaging. A single overall diameter cannot recover that measurement.",
        "在合适动脉期影像上测量强化的存活部分。仅凭肿瘤总径无法还原该测量。",
      ),
      "mRECIST",
      "tumor",
    ],
    [
      "OS / PFS / RFS",
      t("Time-to-event endpoints", "生存与复发终点"),
      t(
        "OS counts death. PFS usually counts progression or death. RFS uses a protocol-defined recurrence endpoint. Check origin, units, events and censoring before comparing weeks or months.",
        "OS 关注死亡，PFS 通常关注进展或死亡，RFS 依方案定义复发相关事件。比较周数或月数前，核对起点、事件与删失规则。",
      ),
      "FDA",
      "tumor",
    ],
  ];
}
