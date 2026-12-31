import { cp, mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");

async function exists(target) {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

await rm(distDir, { recursive: true, force: true });
await mkdir(distDir, { recursive: true });

await Promise.all([
  build({
    entryPoints: [path.join(rootDir, "app.js")],
    bundle: true,
    minify: true,
    target: ["es2020"],
    outfile: path.join(distDir, "app.js"),
  }),
  build({
    entryPoints: [path.join(rootDir, "style.css")],
    bundle: true,
    minify: true,
    outfile: path.join(distDir, "style.css"),
  }),
  cp(path.join(rootDir, "index.html"), path.join(distDir, "index.html")),
]);

const headersPath = path.join(rootDir, "_headers");
if (await exists(headersPath)) {
  await cp(headersPath, path.join(distDir, "_headers"));
}

const assetsPath = path.join(rootDir, "assets");
if (await exists(assetsPath)) {
  await cp(assetsPath, path.join(distDir, "assets"), { recursive: true });
}

console.log("Build complete -> dist/");
