// Bundle PDF.js runtime assets locally; worker and library versions must match.
import { cpSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
mkdirSync(resolve(root, "public"), { recursive: true });
for (const [source, target] of [
  ["build/pdf.worker.min.mjs", "pdf.worker.min.mjs"],
  ["standard_fonts", "pdf-fonts"],
  ["cmaps", "cmaps"],
]) {
  cpSync(
    resolve(root, "node_modules/pdfjs-dist", source),
    resolve(root, "public", target),
    { recursive: true, force: true },
  );
}
