import { build } from "esbuild";
import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";

mkdirSync("dist", { recursive: true });

await Promise.all([
  build({
    entryPoints: ["src/index.ts"],
    outfile: "dist/index.mjs",
    bundle: true,
    format: "esm",
    platform: "neutral",
    target: "es2022"
  }),
  build({
    entryPoints: ["src/index.ts"],
    outfile: "dist/index.cjs",
    bundle: true,
    format: "cjs",
    platform: "node",
    target: "node18"
  }),
  build({
    entryPoints: ["src/index.ts"],
    outfile: "dist/mpf-math-core.browser.js",
    bundle: true,
    format: "iife",
    globalName: "HkMpfCore",
    platform: "browser",
    target: "es2020"
  })
]);

execSync("npx tsc -p tsconfig.json", { stdio: "inherit" });
console.log("Built hk-mpf-offsetting-math (mjs + cjs + browser IIFE + d.ts)");
