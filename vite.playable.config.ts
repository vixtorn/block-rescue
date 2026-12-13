import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, parse } from "node:path";

// Rolldown keeps Vite's hashed preload sentinels even with splitting disabled.
// Normalize those known sentinels before the single-file plugin handles the chunk.
function standalonePreparation(): Plugin {
  const notices = new Map<string, string>();
  return {
    name: "standalone-preparation",
    transformIndexHtml: { order: "pre", handler(html) { return html.replace(/>\s+</g, "><").trim(); } },
    generateBundle(_options, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type === "asset") {
          if (output.fileName.endsWith(".css") && /<\/style[\s/>]/i.test(String(output.source))) this.error("Unsafe style closing tag in CSS");
          continue;
        }
        output.code = output.code.replace(/\b__VITE_PRELOAD__[a-f0-9]{32}\b/g, "void 0");
        if (output.code.includes("__VITE_PRELOAD__")) this.error("Unrecognized Vite preload marker");
        for (const match of output.code.matchAll(/<\/script[\s/>]/gi)) {
          if (match[0] !== "</script>") this.error("Unsupported script closing tag in JavaScript");
        }
        for (const id of output.moduleIds) {
          if (!id.includes("/node_modules/")) continue;
          let dir = dirname(id.split("?")[0]!);
          while (dir !== parse(dir).root && !existsSync(join(dir, "package.json"))) dir = dirname(dir);
          if (!dir.includes("node_modules")) continue;
          const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { name: string; version: string };
          if (notices.has(pkg.name)) continue;
          const file = ["LICENSE", "LICENSE.md", "LICENSE.txt", "LICENCE", "LICENCE.md"].map(name => join(dir, name)).find(existsSync);
          if (!file) this.error(`Missing license file for bundled dependency ${pkg.name}`);
          notices.set(pkg.name, `${pkg.name} ${pkg.version}\n${readFileSync(file!, "utf8")}`);
        }
      }
    },
    api: notices,
  };
}
const preparation = standalonePreparation();
const notices = preparation.api as Map<string, string>;
const inlineNotices: Plugin = {
  name: "standalone-notices",
  enforce: "post",
  generateBundle: { order: "post", handler(_options, bundle) {
    const html = bundle["index.html"];
    if (!html || html.type !== "asset" || typeof html.source !== "string") this.error("Standalone HTML missing");
    if (!notices.size) this.error("No bundled dependency notices were collected");
    const text = [...notices.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, value]) => value).join("\n\n").replaceAll("--", "- -");
    html.source = html.source.replace("<!doctype html>", `<!doctype html>\n<!-- Bundled dependency notices:\n${text}\n-->`);
  } },
};

export default defineConfig({
  plugins: [preparation, viteSingleFile(), inlineNotices],
  build: {
    outDir: "dist-playable",
    target: ["chrome67", "safari14"],
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    sourcemap: false,
    modulePreload: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
