// Offline review keeps individual paired CT previews in the ignored run directory.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, realpathSync } from "node:fs";
import { join, sep } from "node:path";

const read = (path) => readFileSync(path, "utf8");
const folder = realpathSync(process.argv[2]);
if (!folder.startsWith(realpathSync("runs/oncology") + sep))
  throw Error("Expected a local oncology run");
const previews = JSON.parse(read(join(folder, "local-preview.json")));
const sourceHash = createHash("sha256")
  .update(read(join(folder, "manifest.json")))
  .digest("hex");
const assets = {};
for (const file of [
  "cases.json",
  "case01.mesh",
  "cover.webp",
  ...["physiology", "crlm", "hcc-tace", "tracking", "survival"].map(
    (k) => "oncology/" + k + ".json",
  ),
]) {
  assets[file] = readFileSync("public/data/" + file).toString("base64");
}
const report = JSON.parse(read(join(folder, "metrics.json")));
if (
  JSON.stringify(report) !==
  JSON.stringify(JSON.parse(read("public/data/oncology/tracking.json")))
)
  throw Error("Export the selected run before bundling it");
const bundle = await build({
  entryPoints: ["src/oncology/offline.js"],
  write: false,
  format: "esm",
  bundle: true,
  minify: true,
  target: "es2022",
  outdir: folder,
  plugins: [
    {
      name: "offline-files",
      setup(api) {
        api.onLoad(
          { filter: /[\\/]src[\\/](common|viewer)\.js$/ },
          ({ path }) => {
            const source = read(path)
              .replace(
                "await fetch(`./data/${name}`)",
                "new Response(localAsset(name))",
              )
              .replace(
                'src="./data/cover.webp"',
                'src="data:image/webp;base64,${staticFiles["cover.webp"]}"',
              );
            return { contents: source, loader: "js" };
          },
        );
      },
    },
  ],
});
const js = bundle.outputFiles.find((f) => f.path.endsWith(".js")).text;
const styles = ["style", "e00", "pedagogy", "oncology/style"]
  .map((s) => read("src/" + s + ".css"))
  .join(" ")
  .replaceAll('url("/data/cover.webp")', "none");
const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Liver Atlas · Part II</title>
<style>${styles}main.wrap{padding:22px 0}.local-bar{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:16px 0;flex-wrap:wrap}.local-bar .brand{font:italic 30px Georgia;color:var(--clay)}.local-bar .flex{gap:6px}.local-bar a{font-size:14px}.zoom button{font-size:18px;line-height:1}.local-bar .secondary{padding:6px 10px}.local-credit{display:flex;gap:12px;flex-wrap:wrap;font-size:13px}article a{color:var(--clay)}</style></head><body>
<div id="app">Liver Atlas</div><footer class="wrap local-credit">Local research · TCIA · <a href="https://doi.org/10.7937/QXK2-QG03">Simpson et al.</a><a href="https://doi.org/10.7937/TCIA.5FNA-0924">Moawad et al.</a><a href="https://doi.org/10.5281/zenodo.8345959">BAMF AIMI</a><a href="https://doi.org/10.1371/journal.pone.0307815.s008">PLOS ONE</a> · CC BY 4.0</footer>
<script type="module">
const staticFiles=${JSON.stringify(assets)};
globalThis.localTrackingSource=${JSON.stringify(sourceHash)};
globalThis.localTracking=${JSON.stringify(previews).replaceAll("<", "\\u003c")};
function localAsset(name){const s=atob(staticFiles[name]);const bytes=new Uint8Array(s.length);for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);return bytes;}
${js.replaceAll("</script", "<\\/script")}
</script><!--${read("LICENSE") + read("node_modules/three/LICENSE")}--></body></html>`;
const output = join(folder, "Liver-Atlas-L28-L31.html");
writeFileSync(output, html);
console.log(output, Buffer.byteLength(html));
