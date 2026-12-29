<p align="center">
  <a href="https://caizongyuan.github.io/liver-atlas/"><img src="docs/images/atlas-en.webp" width="100%" alt="Liver Atlas — From abdominal CT to 3D reconstruction. A transparent liver reveals the portal vein in red, hepatic veins in blue and lesions in gold."></a>
</p>

<p align="center">
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a>
  <br><br>
  <a href="https://caizongyuan.github.io/liver-atlas/#/en/slicer"><strong>Start the course →</strong></a>　 · 　<a href="https://caizongyuan.github.io/liver-atlas/#/en/reconstruct">Explore in 3D</a>　 · 　<a href="https://caizongyuan.github.io/liver-atlas/#/en/challenge">Take the challenge</a>
</p>

**Liver Atlas** is a hands-on course in reading abdominal CT, building 3D models and checking AI segmentations. Follow along in **3D Slicer** with **TotalSegmentator**, or open the interactive examples in a WebGL browser. The browser uses precomputed results, so you can start without installing the imaging software.

<p align="center"><b>31 lessons</b>　 · 　<b>10 public CT cases</b>　 · 　<b>3 case conferences</b>　 · 　<b>2 languages</b></p>

**[Start Part II · Time and liver function →](https://caizongyuan.github.io/liver-atlas/#/en/course/part-ii)** Follow two synthetic timelines, calculate the albumin–bilirubin score, then explore field coverage and timing discrepancies in two independently audited TCIA cohorts. [Local experiments](research/oncology/README.md)

## Compare four resections on one CT

Open **Case practice → Patient-specific planning** for Cases 01–03. Try a segment selection, a portal branch region, a curved cut or several local shapes. Click the CT to inspect both vascular systems, then compare the four plans at the same slice and camera angle. Export the plans for local voxel-level replay. Branch territories are geometric estimates. Downstream impact stays unknown on unreviewed paths. [Open Case 01 →](https://caizongyuan.github.io/liver-atlas/#/en/precision-plan/case01) · [Methods and limitations](DATA.md#recomputable-teaching-plans)

## Can you spot what the model missed?

Start with **Case 01**. Scroll through the CT and mark any sites the AI may have missed. Lock your marks, reveal the reference masks and check each label against adjacent slices. Then follow a nearby vein back to the image.

[![Case 01 showing a hepatic vein centerline beside its matching axial CT slice](docs/images/trace-en.webp)](https://caizongyuan.github.io/liver-atlas/#/en/risk/case01/1)

*Case 01 · Label 01.* In the [vessel map](https://caizongyuan.github.io/liver-atlas/#/en/risk/case01/1), select **Hepatic → Anchor** to find the view above. Play the trace to follow the centerline through successive slices. Red points show where the AI missed the reference centerline.

<details>
<summary><strong>After the challenge · Why seven labels can mislead you</strong></summary>

In Case 01, label 02 lies entirely inside label 01. Labels 04 and 05 also share voxels. Adding all seven volumes would double-count **15.13 mL**. Their union measures **30.64 mL**.

Label 03 has **zero overlap** with the AI prediction. Open [case review](https://caizongyuan.github.io/liver-atlas/#/en/review/case01), select 03 and switch between **AI check** and **CT only**. The reference labels identify regions to inspect. Their count alone cannot establish the number of distinct lesions.

</details>

## Compare two segment selections

[![Animated comparison of removing S5 through S8 in plan A and S6 and S7 in plan B](docs/images/plans.webp)](https://caizongyuan.github.io/liver-atlas/#/en/dual/case01)

Teal shows the retained liver and coral shows the selected segments moving away. The two values beneath each model give the retained liver volume and the lesion volume inside that region.

| Case 01 exercise | Segments removed | Retained liver | Retained lesion union |
| --- | --- | ---: | ---: |
| A · Right lobe | S5–S8 | 778.25 mL | 1.13 mL |
| B · Right posterior | S6–S7 | 1,583.51 mL | 3.25 mL |

[Open the synchronized lab →](https://caizongyuan.github.io/liver-atlas/#/en/dual/case01) Toggle S5 in one view. Which labels change sides? Send either selection to the [case conference](https://caizongyuan.github.io/liver-atlas/#/en/review/case01) to compare it with the retrospectively reconstructed remnant and print a one-page brief. Review progress stays in the tab until refresh.

> These exercises teach spatial reasoning and model evaluation. A geometric overlap cannot establish vascular invasion, postoperative function or the suitability of a procedure.

## Course guide

| Lesson | What you will do |
| --- | --- |
| **01**　[Read CT in 3D Slicer](https://caizongyuan.github.io/liver-atlas/#/en/slicer) | Import DICOM, adjust the window and follow a vessel across slices. |
| **02**　[Review lesions](https://caizongyuan.github.io/liver-atlas/#/en/lesions) | Check how much of each reference label the model captured. |
| **03**　[Reconstruct the liver](https://caizongyuan.github.io/liver-atlas/#/en/reconstruct) | Rotate the surface, adjust opacity and isolate each venous tree. |
| **04**　[Look inside nnU-Net](https://caizongyuan.github.io/liver-atlas/#/en/network) | Inspect feature maps and explore 1,000 epochs of training history. |
| **05**　[Compare chest presets](https://caizongyuan.github.io/liver-atlas/#/en/e00) | 3D Slicer · CTChest |
| **06**　[Read an opacity curve](https://caizongyuan.github.io/liver-atlas/#/en/e00/opacity) | Sample six HU values. |
| **07**　[Classic and cinematic rendering](https://caizongyuan.github.io/liver-atlas/#/en/e00/light) | NiiVue · WebGPU / WebGL2 |
| **08**　[Clip the chest wall](https://caizongyuan.github.io/liver-atlas/#/en/e00/clip) | Compare Clip 0 and Clip 2. |
| **09**　[Map Couinaud segments](https://caizongyuan.github.io/liver-atlas/#/en/segments) | Isolate each of the eight regions and check its volume. |
| **10**　[Map portal territories](https://caizongyuan.github.io/liver-atlas/#/en/e00/territory) | Check coverage by two nearest-path regions. |
| **11**　[Measure tumour proximity and volume](https://caizongyuan.github.io/liver-atlas/#/en/e00/liver-distance) | Slicer-Liver · Distance Map / Volumetry |
| **12**　[Simulate a resection](https://caizongyuan.github.io/liver-atlas/#/en/plan) | Change a selection and recalculate the retained fraction. |
| **13**　[Compare flat and curved cuts](https://caizongyuan.github.io/liver-atlas/#/en/e00/liver) | Check the simulated remnant volume. |
| **14**　[Read a resectogram](https://caizongyuan.github.io/liver-atlas/#/en/e00/map) | Check contour orientation in the mirror view. |
| **15**　[Audit the reconstruction](https://caizongyuan.github.io/liver-atlas/#/en/compare) | Compare surface distances, reference masks and prediction errors. |
| **16**　[Evaluate vessel coverage](https://caizongyuan.github.io/liver-atlas/#/en/veins) | Compare ten cases by vessel size and export the measurements as CSV. |
| **17**　[Voxel to volume](https://caizongyuan.github.io/liver-atlas/#/en/grid) | KJI → mm → mL |
| **18**　[E01 · Lesion models](https://caizongyuan.github.io/liver-atlas/#/en/arena) | 008 vs 591 · IoU · Dice · HD95 |
| **19**　[From masks to graphs](https://caizongyuan.github.io/liver-atlas/#/en/graph) | Lee · VMTK |
| **20**　[Nearest branches](https://caizongyuan.github.io/liver-atlas/#/en/branches) | PV · HV · KJI |
| **21**　[Branch territories](https://caizongyuan.github.io/liver-atlas/#/en/regions) | PV / HV · Slicer-Liver |
| **22**　[Compare resection masks](https://caizongyuan.github.io/liver-atlas/#/en/surfaces) | S5–8 · 30 mm · Bézier |
| **23**　[Linked resectogram](https://caizongyuan.github.io/liver-atlas/#/en/resectogram) | KJI ↔ 3D |
| **24**　[Review a complete case](https://caizongyuan.github.io/liver-atlas/#/en/synthesis) | PDF · JSON |
| **25**　[Classify two venous systems](https://caizongyuan.github.io/liver-atlas/#/en/split) | ExtraTrees · PV / HV |
| **26**　[Two clicks to revise a mask](https://caizongyuan.github.io/liver-atlas/#/en/clicks) | nnInteractive v2.0 |
| **27**　[197 paired scans](https://caizongyuan.github.io/liver-atlas/#/en/cohort) | FROC · 95% CI |
| **28**　[Liver function over time](https://caizongyuan.github.io/liver-atlas/#/en/physiology) | Synthetic CRLM and HCC timelines · ALBI |
| **29**　[Data Atlas](https://caizongyuan.github.io/liver-atlas/#/en/data-atlas) | Patient linkage, missing values and prediction cutoffs |
| **30**　[Longitudinal lesion tracking](https://caizongyuan.github.io/liver-atlas/#/en/tracking) | Align paired volumes, inspect candidate IDs and review an HCC registration pilot. |
| **31**　[Response and survival](https://caizongyuan.github.io/liver-atlas/#/en/survival) | Explore censoring, Kaplan–Meier curves and held-out Cox calibration. |

All ten cases support lesion and vessel review. Cases 01–03 also include individual label masks, eight-segment predictions and five case conference exercises. Use the language switcher to keep your place when changing languages.

## Run locally

[![Course site](https://github.com/CaiZongyuan/liver-atlas/actions/workflows/pages.yml/badge.svg)](https://github.com/CaiZongyuan/liver-atlas/actions/workflows/pages.yml)

Use **Node.js 24** and npm. The teaching assets are included in the repository.

```sh
git clone https://github.com/CaiZongyuan/liver-atlas.git
cd liver-atlas
npm ci
npm run dev
```

Open the local URL printed by Vite. Run `npm run check` to verify the data, `npm run build` to create `dist/` and `npm run preview` to inspect the production build. GitHub Actions checks pull requests and deploys `main` to GitHub Pages.

<details>
<summary><strong>Extend the course or reproduce the measurements</strong></summary>

| Area | Starting points |
| --- | --- |
| Lessons and translations | [Course text](src/course.js) · [Navigation](src/main.js) |
| Slices and meshes | [Interactive labs](src/lab.js) · [Three.js viewer](src/viewer.js) |
| Case conference | [Challenge](src/challenge.js) · [Vessel map](src/risk.js) · [A/B comparison](src/dual.js) · [Review](src/review.js) |
| Spatial analysis | [Asset generator](scripts/spatial.py) · [Checks](scripts/check.mjs) · [Formats and metrics](DATA.md) |
| Local research | [Native CT inference, ten-case regression and spatial experiments](research/README.md) |

To regenerate spatial data from the distributed masks, install NumPy, SciPy and scikit-image, then run `python scripts/spatial.py` and `npm run check`. For new cases, document the public source, license and measurement conventions. Keep raw clinical records outside the repository.

</details>

## Data and license

The course uses cropped CT previews, derived meshes and reference labels from Simpson et al., [Colorectal Liver Metastases](https://doi.org/10.7937/QXK2-QG03), The Cancer Imaging Archive. The ten teaching cases come from one collection. See [Data & methods](DATA.md) for preprocessing, model credits and evaluation limits.

[MIT · Code and original course text](LICENSE)　 · 　[CC BY 4.0 · Imaging derivatives](https://creativecommons.org/licenses/by/4.0/)　 · 　[Third-party notices](public/third-party.txt)
