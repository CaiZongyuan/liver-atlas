# Liver Atlas

[Open the course](https://caizongyuan.github.io/liver-atlas/) · [简体中文](README.zh-CN.md) · [Data & methods](DATA.md)

Learn to turn abdominal CT scans into 3D liver models and check what the reconstruction missed. Eight interactive lessons pair a **3D Slicer** and **TotalSegmentator** walkthrough with real, precomputed examples from ten public scans. Switch between English and Simplified Chinese from any chapter.

[![Explore the liver, portal vein, hepatic veins and lesions](public/data/cover.webp)](https://caizongyuan.github.io/liver-atlas/#/en/reconstruct)

## Case conference exercise

[Blind challenge](https://caizongyuan.github.io/liver-atlas/#/en/challenge) · [Vessel map](https://caizongyuan.github.io/liver-atlas/#/en/risk) · [Synchronized A/B lab](https://caizongyuan.github.io/liver-atlas/#/en/dual) · [Discussion checklist](https://caizongyuan.github.io/liver-atlas/#/en/review)

Mark potential misses on CT before revealing the reference labels. Trace adjacent veins and compare two segment selections. Bring either selection into the review and track unresolved questions across six topics.

[Review three public cases](https://caizongyuan.github.io/liver-atlas/#/en/review). Select a label to link its CT slice and 3D location. Check overlapping annotations, compare the published remnant with the current simulation, and print a one-page discussion brief. The checklist is local to the open tab and resets on refresh.

## Try a lesson

| Topic | Exercise |
| --- | --- |
| [3D Slicer](https://caizongyuan.github.io/liver-atlas/#/en/slicer) | Import DICOM and follow a vessel between axial slices. |
| [Lesion review](https://caizongyuan.github.io/liver-atlas/#/en/lesions) | Locate individual lesions and compare their coverage. |
| [3D reconstruction](https://caizongyuan.github.io/liver-atlas/#/en/reconstruct) | Rotate the liver, change its opacity and isolate either venous tree. |
| [nnU-Net](https://caizongyuan.github.io/liver-atlas/#/en/network) | Inspect encoder and decoder responses and the released training traces. |
| [Couinaud segments](https://caizongyuan.github.io/liver-atlas/#/en/segments) | Measure the eight regions in a reference-adjusted partition. |
| [Volume simulation](https://caizongyuan.github.io/liver-atlas/#/en/plan) | Play a geometric separation and compare remaining volumes. |
| [Error atlas](https://caizongyuan.github.io/liver-atlas/#/en/compare) | Review 3D surfaces, missed voxels and boundary distances. |
| [Vessel evaluation](https://caizongyuan.github.io/liver-atlas/#/en/veins) | Explore all ten cases and download the metrics as CSV. |

The site runs in a modern browser with WebGL. The exercises illustrate imaging methods and measurement uncertainty. They do not establish clinical safety or recommend a procedure.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

`npm run check` validates the public assets and recomputes volume and overlap checks. `npm run build` produces a static site in `dist/`. Use `npm run preview` to inspect it. GitHub Actions builds on pull requests and deploys `main` to GitHub Pages.

## Extend the course

The lesson sequence and bilingual text live in `src/course.js`. `src/lab.js` handles slice overlays and simulation. `src/viewer.js` renders the compressed meshes. Add new examples with a public source, asset license and a documented measurement convention. Keep raw clinical records outside the repository.

## License and credit

The project code and original course text are available under the [MIT License](LICENSE). The public imaging derivatives credit Simpson et al., The Cancer Imaging Archive, [Colorectal Liver Metastases](https://doi.org/10.7937/QXK2-QG03), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [DATA.md](DATA.md) for modifications, model sources and limitations.
