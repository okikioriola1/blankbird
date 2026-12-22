import type * as PdfJs from "pdfjs-dist";

export type TextRun = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  font: string;
  advances: number[];
};
export type LayoutPage = {
  page: number;
  width: number;
  height: number;
  rotation: number;
  runs: TextRun[];
};
export type LayoutReader = (bytes: Uint8Array) => Promise<LayoutPage[]>;

/** Read original text positions and font widths; no document leaves the browser. */
export async function readPdfLayout(
  bytes: Uint8Array,
  engine?: typeof PdfJs,
  settings: { standardFontDataUrl?: string } = {},
): Promise<LayoutPage[]> {
  const pdfjs = engine || (await import("pdfjs-dist"));
  if (typeof window !== "undefined")
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({
    data: bytes.slice(),
    ...settings,
    ...(typeof window !== "undefined"
      ? {
          standardFontDataUrl: "/pdf-fonts/",
          cMapUrl: "/cmaps/",
          cMapPacked: true,
        }
      : {}),
  });
  const pages: LayoutPage[] = [];
  try {
    const doc = await task.promise;
    for (let pageNo = 1; pageNo <= doc.numPages; pageNo++) {
      const page = await doc.getPage(pageNo);
      const content = await page.getTextContent({ disableNormalization: true });
      const operators = await page.getOperatorList();
      const widths = new Map<string, Map<string, number>>();
      let font = "";
      for (let i = 0; i < operators.fnArray.length; i++) {
        if (operators.fnArray[i] === pdfjs.OPS.setFont)
          font = operators.argsArray[i][0];
        if (operators.fnArray[i] !== pdfjs.OPS.showText) continue;
        for (const glyph of operators.argsArray[i][0] || []) {
          if (!glyph || typeof glyph !== "object" || !glyph.unicode) continue;
          if (!widths.has(font)) widths.set(font, new Map());
          widths.get(font)!.set(glyph.unicode, glyph.width);
        }
      }
      const runs: TextRun[] = [];
      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim() || item.height <= 0) continue;
        // Unrotated text only; unsupported orientation is flagged by the detector.
        if (
          Math.abs(item.transform[1]) > 0.01 ||
          Math.abs(item.transform[2]) > 0.01
        )
          continue;
        const glyphs = widths.get(item.fontName);
        const estimates = Array.from(item.str).map(
          (ch) => glyphs?.get(ch) ?? (ch === " " ? 250 : 500),
        );
        const total = estimates.reduce((a, b) => a + b, 0) || 1;
        runs.push({
          text: item.str,
          x: item.transform[4],
          y: item.transform[5],
          width: item.width,
          height: item.height,
          font: item.fontName,
          advances: estimates.map((w) => (w / total) * item.width),
        });
      }
      pages.push({
        page: pageNo,
        width: page.view[2],
        height: page.view[3],
        rotation: page.rotate,
        runs,
      });
      page.cleanup();
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
