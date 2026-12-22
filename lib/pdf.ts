import {
  PDFDocument,
  PDFTextField,
  PDFCheckBox,
  PDFRadioGroup,
  PDFDropdown,
  PDFOptionList,
  PDFSignature,
  PDFName,
  PDFString,
  PDFHexString,
  PDFDict,
  type PDFFont,
  layoutMultilineText,
  layoutSinglelineText,
  TextAlignment,
  rgb,
  drawCheckMark,
  drawText,
  degrees,
} from "pdf-lib";
import type { LayoutReader } from "./pdf-layout";
import fontkit from "@pdf-lib/fontkit";
import type { Answers, FormDocument, Question, FieldLocation } from "./types";
import { MAX_FILE_SIZE, MAX_PAGES, validateAnswers } from "./questions";
export { MAX_FILE_SIZE, validateAnswers, possibleOverflow } from "./questions";

export class FormError extends Error {}

export function humanizeFieldName(name: string): string {
  const leaf = name.split(".").filter(Boolean).at(-1) || name;
  return (
    leaf
      .replace(/\[\d+\]/g, "")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^./, (c) => c.toUpperCase()) || name
  );
}

export async function inspectPdf(
  bytes: Uint8Array,
  name: string,
  options: { readLayout?: LayoutReader } = {},
): Promise<FormDocument> {
  if (bytes.length > MAX_FILE_SIZE)
    throw new FormError("Choose a PDF smaller than 20 MB.");
  if (!new TextDecoder().decode(bytes.slice(0, 1024)).includes("%PDF-"))
    throw new FormError("This file is not a PDF. Please choose a .pdf file.");
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (e) {
    if (String(e).toLowerCase().includes("encrypt"))
      throw new FormError(
        "This PDF is password protected. Unlock a copy before uploading it.",
      );
    throw new FormError(
      "We could not read this PDF. It may be damaged or use an unsupported format.",
    );
  }
  if (doc.getPageCount() > MAX_PAGES)
    throw new FormError("This version supports forms up to 100 pages.");
  const acroForm = doc.catalog.lookup(PDFName.of("AcroForm"));
  if (acroForm instanceof PDFDict && acroForm.has(PDFName.of("XFA")))
    throw new FormError(
      "This PDF uses an XFA form, which is not supported yet. Export it as a standard fillable PDF first.",
    );
  const form = doc.getForm();
  const fields = form.getFields();
  if (
    fields.some(
      (f) => f instanceof PDFSignature && f.acroField.dict.has(PDFName.of("V")),
    )
  )
    throw new FormError(
      "This PDF already contains a digital signature. Use an unsigned copy so the signature stays valid.",
    );
  const pages = doc.getPages();
  const questions: Question[] = [];
  const initialAnswers: Answers = Object.create(null);
  const warnings: string[] = [];
  for (const field of fields) {
    if (field.isReadOnly()) {
      warnings.push(
        `“${humanizeFieldName(field.getName())}” is read-only and will be preserved.`,
      );
      continue;
    }
    let kind: Question["kind"];
    let options: string[] = [];
    let multiline = false;
    let maxLength: number | undefined;
    if (field instanceof PDFTextField) {
      kind = "text";
      multiline = field.isMultiline();
      maxLength = field.getMaxLength();
      if (field.getText()) initialAnswers[field.getName()] = field.getText()!;
    } else if (field instanceof PDFCheckBox) {
      kind = "checkbox";
      if (field.isChecked()) initialAnswers[field.getName()] = true;
    } else if (field instanceof PDFRadioGroup) {
      kind = "radio";
      options = field.getOptions();
      if (field.getSelected())
        initialAnswers[field.getName()] = field.getSelected()!;
    } else if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
      kind = field.isMultiselect() ? "multiselect" : "dropdown";
      options = field.getOptions();
      const selected = field.getSelected();
      if (selected.length)
        initialAnswers[field.getName()] =
          kind === "multiselect" ? selected : selected[0];
    } else {
      warnings.push(
        `“${humanizeFieldName(field.getName())}” is ${field instanceof PDFSignature ? "a signature field; sign the downloaded PDF separately" : "an unsupported field and will be preserved"}.`,
      );
      continue;
    }
    const locations: FieldLocation[] = [];
    for (const widget of field.acroField.getWidgets()) {
      // Invisible/hidden annotations cannot be reliably matched in the preview.
      if ((widget.getFlags() & 3) !== 0) continue;
      const pageRef = widget.P();
      const index = pages.findIndex((p) =>
        pageRef
          ? p.ref.toString() === pageRef.toString()
          : p.node
              .Annots()
              ?.asArray()
              .some((ref) => doc.context.lookup(ref) === widget.dict),
      );
      const r = widget.getRectangle();
      if (index >= 0 && r.width > 0 && r.height > 0)
        locations.push({
          page: index + 1,
          rect: [r.x, r.y, r.x + r.width, r.y + r.height],
        });
    }
    if (!locations.length) {
      warnings.push(
        `“${humanizeFieldName(field.getName())}” has no visible field on a page and will be preserved.`,
      );
      delete initialAnswers[field.getName()];
      continue;
    }
    const tooltip = field.acroField.dict.lookup(PDFName.of("TU"));
    const alt =
      tooltip instanceof PDFString || tooltip instanceof PDFHexString
        ? tooltip.decodeText().trim()
        : "";
    const label = alt || humanizeFieldName(field.getName());
    questions.push({
      id: field.getName(),
      label,
      originalLabel: label,
      kind,
      required: field.isRequired(),
      multiline,
      maxLength,
      options,
      locations,
      needsReview: !alt,
    });
  }
  let mode: FormDocument["mode"] = "fillable";
  if (!questions.length && !fields.length) {
    const { readPdfLayout } = await import("./pdf-layout");
    const { detectPrintedQuestions } = await import("./printed-form");
    const layout = await (options.readLayout || readPdfLayout)(bytes);
    const detected = detectPrintedQuestions(layout);
    questions.push(...detected.questions);
    warnings.push(...detected.warnings);
    mode = "printed";
    if (!questions.length)
      throw new FormError(
        layout.some((p) => p.runs.length)
          ? "We can read the text, but could not identify answer lines or checkbox questions in this PDF. Try a form with clearly labelled blank lines or boxes."
          : "This PDF has no readable text layer. Scanned images need OCR, which is not supported yet.",
      );
  }
  if (!questions.length)
    throw new FormError(
      "No editable fields were found. Existing read-only or unsupported fields are preserved.",
    );
  if (questions.length > 500)
    throw new FormError(
      "This version supports up to 500 questions in one form.",
    );
  questions.sort(
    (a, b) =>
      a.locations[0].page - b.locations[0].page ||
      b.locations[0].rect[3] - a.locations[0].rect[3] ||
      a.locations[0].rect[0] - b.locations[0].rect[0],
  );
  return {
    name,
    bytes: bytes.slice(),
    pageCount: pages.length,
    questions,
    initialAnswers,
    warnings,
    mode,
    pageSizes: pages.map((p) => p.getSize()),
  };
}

export async function fillPdf(
  source: Uint8Array,
  questions: Question[],
  answers: Answers,
  fontBytes: Uint8Array,
): Promise<Uint8Array> {
  const errors = validateAnswers(questions, answers);
  if (Object.keys(errors).length) throw new FormError(Object.values(errors)[0]);
  const doc = await PDFDocument.load(source, { updateMetadata: false });
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(fontBytes, { subset: true });
  const supported = new Set(font.getCharacterSet());
  const form = doc.getForm();
  const expected = new Map<string, string | boolean | string[]>();
  const printedIds = new Set<string>();
  for (const q of questions.filter((q) => q.source === "printed")) {
    for (const l of q.locations) {
      const p = doc.getPages()[l.page - 1];
      const [x1, y1, x2, y2] = l.rect;
      if (
        !p ||
        !l.rect.every(Number.isFinite) ||
        x1 < 0 ||
        y1 < 0 ||
        x2 > p.getWidth() + 0.1 ||
        y2 > p.getHeight() + 0.1 ||
        x2 <= x1 ||
        y2 <= y1
      )
        throw new FormError(
          `Check the answer placement for “${q.label}”. It must fit inside its PDF page.`,
        );
    }
    if (!q.locations.length)
      throw new FormError(`“${q.label}” needs an answer placement.`);
    if (form.getFieldMaybe(q.id))
      throw new FormError(
        "A detected field conflicts with an existing PDF field. Please upload the original document again.",
      );
    const location = q.locations[0];
    const [x1, y1, x2, y2] = location.rect;
    const page = doc.getPages()[location.page - 1];
    if (q.kind === "text") {
      const f = form.createTextField(q.id);
      if (q.multiline) f.enableMultiline();
      if (q.maxLength) f.setMaxLength(q.maxLength);
      f.acroField.dict.set(PDFName.of("TU"), PDFHexString.fromText(q.label));
      f.addToPage(page, {
        x: x1,
        y: y1,
        width: x2 - x1,
        height: y2 - y1,
        font,
        borderWidth: 0,
        backgroundColor: undefined,
        borderColor: undefined,
        textColor: rgb(0.08, 0.13, 0.2),
      });
      f.setFontSize(10);
    } else if (q.kind === "radio") {
      const f = form.createRadioGroup(q.id);
      f.acroField.dict.set(PDFName.of("TU"), PDFHexString.fromText(q.label));
      for (const l of q.locations) {
        if (!l.option)
          throw new FormError(`Check the choices for “${q.label}”.`);
        const [x, y, right, top] = l.rect;
        f.addOptionToPage(l.option, doc.getPages()[l.page - 1], {
          x,
          y,
          width: right - x,
          height: top - y,
          borderWidth: 0,
          backgroundColor: undefined,
          borderColor: undefined,
        });
      }
      for(const widget of f.acroField.getWidgets()) {
        const appearance=widget.getOrCreateAppearanceCharacteristics();
        // PDFRadioGroup supplies default white backgrounds even when omitted.
        appearance.dict.delete(PDFName.of('BG'));
        appearance.dict.delete(PDFName.of('BC'));
      }
      const a = answers[q.id];
      if (typeof a === "string" && a) f.select(a);
      f.updateAppearances((_field, widget) => {
        const { width, height } = widget.getRectangle();
        return {
          normal: {
            on: drawCheckMark({
              x: width / 2,
              y: height / 2,
              size: Math.min(width, height) * 0.82,
              thickness: 0.9,
              color: rgb(0.08, 0.13, 0.2),
            }),
            off: [],
          },
        };
      });
      expected.set(q.id, typeof a === "string" ? a : "");
      printedIds.add(q.id);
    } else if (q.kind === "multiselect" || q.kind === "checkbox") {
      // Use transparent square marks over the document's original printed boxes.
      for (let i = 0; i < q.locations.length; i++) {
        const l = q.locations[i];
        const id = `${q.id}.choice${i}`;
        const f = form.createCheckBox(id);
        const [x, y, right, top] = l.rect;
        f.acroField.dict.set(
          PDFName.of("TU"),
          PDFHexString.fromText(`${q.label}: ${l.option || "Yes"}`),
        );
        f.addToPage(doc.getPages()[l.page - 1], {
          x,
          y,
          width: right - x,
          height: top - y,
          borderWidth: 0,
          backgroundColor: undefined,
          borderColor: undefined,
        });
        f.updateAppearances((_field, widget) => ({
          normal: {
            on: drawCheckMark({
              x: (right - x) / 2,
              y: (top - y) / 2,
              size: Math.min(right - x, top - y) * 0.82,
              thickness: 0.9,
              color: rgb(0.08, 0.13, 0.2),
            }),
            off: [],
          },
        }));
        const a = answers[q.id];
        const checked =
          q.kind === "checkbox"
            ? a === true
            : q.kind === "multiselect"
              ? Array.isArray(a) && a.includes(l.option || "")
              : a === l.option;
        checked ? f.check() : f.uncheck();
        expected.set(id, checked);
        printedIds.add(q.id);
      }
    } else
      throw new FormError(
        `The detected question “${q.label}” has an unsupported answer type.`,
      );
  }
  for (const q of questions) {
    const answer = answers[q.id];
    if (answer === undefined) continue; // A skipped field keeps its original PDF value.
    if (printedIds.has(q.id)) continue;
    const field = form.getField(q.id);
    if (field.isReadOnly()) throw new FormError(`“${q.label}” is read-only.`);
    if (field instanceof PDFTextField && typeof answer === "string") {
      for (const ch of answer.replace(/[\n\r\t]/g, ""))
        if (!supported.has(ch.codePointAt(0)!))
          throw new FormError(
            `“${q.label}” contains a character this PDF font cannot display: ${ch}. Please use a supported spelling.`,
          );
      field.setText(answer);
      // Auto-size from the actual field bounds. Never flatten the form.
      field.setFontSize(fittedFontSize(field, q, answer, font));
      if (q.source === "printed") {
        field.updateAppearances(font, (_f, widget) => {
          const { width, height } = widget.getRectangle();
          const size = fittedFontSize(field, q, answer, font);
          const lines = wrapPrintedText(
            answer,
            width - 2,
            font,
            size,
            q.multiline,
          );
          const spacing = q.lineHeight || font.heightAtSize(size) * 1.2;
          const first = q.multiline
            ? height - (q.textBaselineInset || 10)
            : 2.4;
          if (first - (lines.length - 1) * spacing < -0.1)
            throw new FormError(
              `“${q.label}” does not fit in its answer area. Shorten the answer or enlarge its placement in Check questions.`,
            );
          return lines.flatMap((line, i) =>
            drawText(font.encodeText(line), {
              x: 1,
              y: first - i * spacing,
              size,
              font: font.name,
              color: rgb(0.08, 0.13, 0.2),
              rotate: degrees(0),
              xSkew: degrees(0),
              ySkew: degrees(0),
            }),
          );
        });
      } else field.updateAppearances(font);
      expected.set(q.id, answer);
    } else if (field instanceof PDFCheckBox && typeof answer === "boolean") {
      answer ? field.check() : field.uncheck();
      field.updateAppearances();
      expected.set(q.id, answer);
    } else if (field instanceof PDFRadioGroup && typeof answer === "string") {
      if (answer) field.select(answer);
      else field.clear();
      field.updateAppearances();
      expected.set(q.id, answer);
    } else if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
      if (
        (Array.isArray(answer) && answer.length) ||
        (typeof answer === "string" && answer)
      )
        field.select(answer as string | string[]);
      else field.clear();
      field.setFontSize(
        fittedFontSize(
          field,
          q,
          Array.isArray(answer) ? answer.join(" ") : String(answer),
          font,
        ),
      );
      field.updateAppearances(font);
      expected.set(
        q.id,
        Array.isArray(answer) ? answer : answer ? [answer as string] : [],
      );
    }
  }
  const output = await doc.save({ updateFieldAppearances: false });
  // Verify the canonical field tree after serialization, not just the preview.
  const check = (await PDFDocument.load(output)).getForm();
  for (const [id, value] of expected) {
    const f = check.getField(id);
    const actual =
      f instanceof PDFTextField
        ? f.getText() || ""
        : f instanceof PDFCheckBox
          ? f.isChecked()
          : f instanceof PDFRadioGroup
            ? f.getSelected() || ""
            : f instanceof PDFDropdown || f instanceof PDFOptionList
              ? f.getSelected()
              : undefined;
    if (JSON.stringify(actual) !== JSON.stringify(value))
      throw new FormError(
        "The completed PDF did not pass verification. Your original form has been preserved.",
      );
  }
  return output;
}

function fittedFontSize(
  field: PDFTextField | PDFDropdown | PDFOptionList,
  q: Question,
  text: string,
  font: PDFFont,
): number {
  const appearance = field.acroField.getDefaultAppearance() || "";
  const match = [...appearance.matchAll(/[^\s]+\s+([\d.]+)\s+Tf/g)].at(-1);
  const original = match && Number(match[1]) > 0 ? Number(match[1]) : 11;
  if (q.source === "printed" && q.multiline) {
    const l = q.locations[0],
      w = l.rect[2] - l.rect[0] - 2,
      h = l.rect[3] - l.rect[1];
    for (let size = original; size >= 6; size -= 0.5) {
      const lines = wrapPrintedText(text, w, font, size, true);
      if (
        (lines.length - 1) * (q.lineHeight || font.heightAtSize(size) * 1.2) <=
        h - (q.textBaselineInset || 10)
      )
        return size;
    }
    return 6;
  }
  if (q.source === "printed" && !q.multiline) {
    const ratios = q.locations.map(({ rect: [x, y, right, top] }) =>
      Math.min(
        (right - x - 2) /
          Math.max(
            1,
            font.widthOfTextAtSize(text.replace(/[\n\r]/g, " "), original),
          ),
        (top - y - 1) /
          Math.max(1, font.heightAtSize(original, { descender: false })),
      ),
    );
    const fitted = Math.min(original, ...ratios.map((r) => r * original));
    if (text.trim() && fitted < 6)
      throw new FormError(
        `“${q.label}” is too long for its answer line. Shorten it or enlarge its placement in Check questions.`,
      );
    return Math.max(6, fitted);
  }
  const sizes = q.locations.map(({ rect: [x1, y1, x2, y2] }) => {
    const bounds = {
      x: 0,
      y: 0,
      width: Math.max(1, x2 - x1 - (q.source === "printed" ? 2 : 6)),
      height: Math.max(1, y2 - y1 - (q.source === "printed" ? 0 : 6)),
    };
    const options = { font, bounds, alignment: TextAlignment.Left };
    const layout = q.multiline
      ? layoutMultilineText(text, options)
      : layoutSinglelineText(text, options);
    return layout.fontSize;
  });
  return Math.max(1, Math.min(original, ...sizes));
}

function wrapPrintedText(
  text: string,
  width: number,
  font: PDFFont,
  size: number,
  multiline: boolean,
): string[] {
  if (!multiline) return [text.replace(/[\n\r]+/g, " ")];
  const lines: string[] = [];
  for (const paragraph of text.replace(/\r/g, "").split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      if (
        font.widthOfTextAtSize(line ? `${line} ${word}` : word, size) <= width
      ) {
        line = line ? `${line} ${word}` : word;
        continue;
      }
      if (line) {
        lines.push(line);
        line = "";
      }
      for (const ch of word) {
        if (line && font.widthOfTextAtSize(line + ch, size) > width) {
          lines.push(line);
          line = "";
        }
        line += ch;
      }
    }
    lines.push(line);
  }
  return lines;
}
