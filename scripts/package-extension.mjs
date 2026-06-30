import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const distDir = resolve(root, "dist");
const outputDir = resolve(root, "releases");
const zipPath = resolve(outputDir, "applypilot-chrome-extension.zip");

if (!existsSync(distDir)) {
  throw new Error("dist folder not found. Run the build first.");
}

mkdirSync(outputDir, { recursive: true });
if (existsSync(zipPath)) {
  rmSync(zipPath);
}

execFileSync("zip", ["-r", zipPath, "."], {
  cwd: distDir,
  stdio: "inherit"
});

console.log(`Packaged Chrome extension at ${zipPath}`);
