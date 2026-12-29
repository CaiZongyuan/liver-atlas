# Data and methods

## Imaging credit

Simpson AL, Peoples J, Creasy JM, Fichtinger G, Gangai N, Lasso A, Keshava Murthy KN, Shia J, D'Angelica MI, Do RKG (2023). *Preoperative CT and Survival Data for Patients Undergoing Resection of Colorectal Liver Metastases*. The Cancer Imaging Archive. [Dataset DOI](https://doi.org/10.7937/QXK2-QG03) · [Collection](https://www.cancerimagingarchive.net/collection/colorectal-liver-metastases/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Imaging derivatives in `public/data` are provided under CC BY 4.0 with the changes described below. The MIT license covers original project code and teaching text. Third-party components retain their respective terms.

Ten public cases have local sequential labels. The site uses cropped image arrays, relative geometry and derived statistics. The repository excludes original DICOM headers, patient keys, dates, clinical records and source archives. The sample comes from one collection and overlap with model training is unknown.

## Processing

1. Order CT slices by physical position. Verify orientation, pixel spacing and the reference frame before placing each SEG frame on the matching slice. Apply HU slope and intercept.
2. Run TotalSegmentator 2.14.0 in standard mode with `liver_vessels` (008, fold 0) for ten cases and `liver_segments` (570, fold 0) for Cases 01–03. Case 01 also supplies a CT patch for the network viewer.
3. Crop to the region spanning the liver, targets and predictions. Window CT at width 360 HU and level 75 HU. Store row-major tiled WebP previews at quality 66. Keep measurement labels lossless. Produce meshes using Flying Edges, windowed sinc smoothing and quadric decimation. Mesh positions are relative and quantized to 0.01 mm.
4. For the segment exercise, clip predictions to the reference liver and assign missing liver voxels to the closest labeled boundary in physical space. Lesion fragments outside the reference liver are excluded from the simulation. For evaluation, use the original predicted segment union and raw whole-segment exclusions. The published FLR is a retrospective reconstruction on preoperative CT. Transection lines reflect postoperative imaging and/or pathology margin width. It provides one geometric reference. Overlap cannot establish residual disease, pathological margin status or resectability. [Collection methods](https://doi.org/10.1038/s41597-024-02981-2).
5. For veins, restrict both masks to the reference liver. Portal and hepatic coverage use separate reference denominators against the same combined prediction. Extract Lee skeletons. Calculate clDice as the harmonic mean of the two centerline-in-mask fractions. Estimate local radius by distance to background on the native grid. Use the mean of eligible case-level fractions. HD95 uses the larger of the two directional 95th percentiles on six-neighbor boundaries.
6. For the assisted split, use up to one or three reference-guided seeds per tree with a 15 mm minimum within-class separation. Propagate over 26-connected predicted voxels with physical edge lengths. Unreachable and equidistant points are left unlabeled. Threshold growth is a separate experiment restricted to 3 mm from baseline predictions.

## Case conference exercise

Cases 01–03 preserve the individual tumor SEG labels in `caseNN-labels.bits`. Each byte stores one bit per original label on the same cropped grid as the paired mask. `caseNN-labels.mesh` stores the corresponding individual meshes. Label identifiers can overlap or be nested. The exercise computes intersection with the retrospectively reconstructed remnant from the union of labels. Simulation totals use the union inside the reference liver. A geometric intersection cannot establish residual disease after treatment.

The review prompts draw on [Chinese CRLM guidelines, 2025 edition](https://doi.org/10.1007/s44272-026-00062-6), the [European consensus on synchronous disease](https://doi.org/10.1093/bjs/znad124), [Innsbruck consensus](https://doi.org/10.1093/bjs/znad233) and [ERAS liver surgery recommendations](https://pmc.ncbi.nlm.nih.gov/articles/PMC9726826/). The exercise and review states are teaching aids.

## Formats

Run `python scripts/spatial.py` with NumPy, SciPy and scikit-image to regenerate the three spatial exercises. `npm run check` verifies label membership, distances, adjacent skeleton points, prediction gaps and segment faces.

- Challenge marks are locked before reference review. A mark within 3 mm of a labeled voxel center counts toward localization of a zero-coverage label. The tolerance is a teaching convention. Each label is checked for shared voxels, zero AI coverage and overlap with the simulated remnant.
- The vessel map uses veins inside the reference liver. Distances can differ from those in the full-tree lesson. Spatial JSON stores nearest pairs, anchors and paths in KJI order. In the 26-neighbor Lee skeleton, the widest sampled point in the anchor component serves as a geometric root. Follow its shortest-path tree to the anchor and then the longest descendant extension. Red points lie outside the combined AI prediction. Animation illustrates geometry only.
- `-bands.bits` stores a compressed byte per voxel in each padded label box. Values 0–10 denote the first inclusive millimeter band, 11 denotes outside. `-faces.bits` stores six little-endian uint16 values per face, containing two segment IDs, shared vessel bits and doubled KJI coordinates. Several contact faces can belong to one branch.
- Only topics marked discussed count towards completion. Topics marked inapplicable leave the denominator. Clinical eligibility requires independent evaluation.

- `caseNN.mask` contains gzip-compressed little-endian unsigned 16-bit voxels in slice-row-column order. The lowest eight bits represent reference liver, portal, hepatic, tumor, retrospective remnant, predicted tumor, predicted vessels and raw predicted liver. Bits 8–11 encode the adjusted segment and bits 12–15 the original segment. `cases.json` supplies array dimensions and spacing in the same order.
- `*.mesh` contains a gzip stream of records. Each consists of an eight-byte space-padded ASCII name, little-endian uint32 vertex and index counts, signed int16 XYZ triples and uint16 triangle indices.
- `curves.json` contains selected historical scalar training traces from released fold 0 checkpoints. Activation maps use each layer's central slice, mean absolute channel response and independent percentile scaling. The output map is a single patch prediction.

### Recomputable teaching plans

Cases 01–03 support PlanSpec schema 1 on the cropped reference grid. Each plan identifies the case, grid, local XYZ frame, revision, selected label IDs and SHA-256 of the compressed mask and individual label file. The segment layer uses reference-adjusted task 570 labels. The local evaluator saves the two complementary masks, per-label measurements, overlap-aware totals, QC and file hashes under `runs/`. Distances sample shared faces inside the liver. Vascular impact remains unknown for these unrooted graphs. [Reproduction and conventions](research/README.md#planning-v2)

The patient-specific lab exports PlanSpec schema 2. It binds each plan to the SHA-256 of `v3/caseNN.json`, which pins the corresponding v2 graph, teaching masks, automatic split model, and territory bytes. The gzip stream `v3/caseNN.bits` concatenates PV and HV in that order. Each array contains only reference liver voxels in row-major KJI order. Each system declares little-endian uint16 or uint32 codes. Zero means unknown. Positive codes are one-based indices into that graph's edge list, scoped to its revision. The per-edge segment table includes row zero.

The lab displays reference graphs alongside independent QC of the cropped automatic split. Tied closest samples vote only when every closest sample has the same unique edge owner. A direct PV selection measures this geometric region. Subtrees use only reviewed bridges reachable from the recorded root. Adding an operator path record changes the plan mode to `assisted` and retains the reference provenance. HV direction goes outwards from the outlet. Clinical review remains unverified. Cuts follow centerlines through voxel cells. At-risk masks, separate unknown masks, and reported PV/HV overlaps cover retained tissue only. Missing root evidence yields unknown impact. These measurements do not model flow or liver function.

The live K × J map indexes X-direction cut faces on the edited mask. Grey marks multiple crossings. The original fixed distance maps remain in their own lessons. A frozen comparison can include retrospective Dice. The native replay command checks the original masks, spacing and orientation, and writes full-size masks and LPS coordinates locally under `runs/`. No native cache is required to use the public lab.

## Part II · Clinical data

The physiology lesson uses two hand-authored synthetic timelines and the [original ALBI definition](https://doi.org/10.1200/JCO.2014.57.9151). The Case 01 mesh illustrates anatomy independently of both timelines.

Data Atlas reports aggregate counts from the [October 2022 CRLM table](https://doi.org/10.7937/QXK2-QG03) and [Moawad et al., HCC-TACE-Seg, clinical table V2](https://doi.org/10.7937/TCIA.5FNA-0924), both TCIA, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Each workbook is matched separately to the original collection in IDC v26. The audit counts unavailable fields, flags nonpositive follow-up gaps and compares elapsed days. Three HCC scan pairs underwent acquisition and SEG reference checks. All three require phase review. Source workbooks, patient keys, individual events, dates and native images remain local. The public data folder contains only aggregate counts and synthetic observations. [Protocol and results](research/oncology/README.md) · [HCC data paper](https://doi.org/10.1038/s41597-023-01928-3)

### Longitudinal and survival experiments

Lesson 30 uses [BAMF AIMI annotations](https://doi.org/10.5281/zenodo.8345959) on HCC-TACE-Seg in IDC v26. Only series marked AI segmentation enter the analysis. They are machine predictions. Available acquisition numbers and referenced CT instances do not establish contrast phase or longitudinal lesion identity. Public teaching uses an analytic phantom and aggregate QC. Paired image previews and review annotations are local to the experiment. [Tracking protocol](research/oncology/README.md#l30)

Lesson 31 reports separate retrospective Cox analyses of TCIA CRLM, HCC-TACE-Seg and the [PLOS ONE CRLM Radiomics supplement](https://doi.org/10.1371/journal.pone.0307815.s008) (CC BY 4.0). Its two input tables contain 251 matching IDs, while the paper reports 241 participants. Its endpoint, inclusion criteria and time scale require reconciliation before any external validation. Individual predictions, clinical records and fold membership stay local. Only aggregate scores, binned curves, calibration summaries and counts enter the site. [Survival protocol](research/oncology/README.md#l31)

## Model and software credits

- Wasserthal et al., [TotalSegmentator](https://doi.org/10.1148/ryai.230024), [task descriptions and licenses](https://github.com/wasserth/TotalSegmentator).
- Isensee et al., [nnU-Net](https://doi.org/10.1038/s41592-020-01008-z). Published cross-validation summaries from [MSD Liver](https://huggingface.co/MIC-DKFZ/nnUNet_msd-liver/tree/56132f80eedd3023d58fd2310e26e27c9b775f5f) and [MSD HepaticVessel](https://huggingface.co/MIC-DKFZ/nnUNet_msd-hepaticvessel/tree/be5bfaf1a14943c529f3e955a0c3b3483ae8c6d8), label 2 only.
- [Medical Segmentation Decathlon](https://arxiv.org/abs/1902.09063) and [Couinaud segmentation](https://doi.org/10.1007/978-3-030-32692-0_32).
- [3D Slicer](https://www.slicer.org/), [VTK](https://vtk.org/), [Three.js](https://threejs.org/), [Lucide](https://lucide.dev/) and [Fontsource](https://fontsource.org/). See [bundled notices](public/third-party.txt).
