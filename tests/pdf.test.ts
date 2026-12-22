import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { PDFDocument, PDFName, PDFString, PDFDict } from "pdf-lib";
import {
  inspectPdf,
  fillPdf,
  validateAnswers,
  possibleOverflow,
} from "../lib/pdf";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { readPdfLayout } from "../lib/pdf-layout";
import { isAnswered } from "../lib/types";
const sample = () =>
  readFile("public/sample-membership.pdf").then((b) => new Uint8Array(b));
const font = () =>
  readFile("public/fonts/NotoSans-Regular.ttf").then((b) => new Uint8Array(b));

test("sample is analyzed in visual order with tooltips, field types, and required flags", async () => {
  const result = await inspectPdf(await sample(), "sample.pdf");
  assert.equal(result.pageCount, 2);
  assert.equal(result.questions.length, 9);
  assert.deepEqual(
    result.questions.slice(0, 4).map((q) => q.id),
    [
      "personal.full_name",
      "personal.email_address",
      "personal.phone_number",
      "personal.home_address",
    ],
  );
  assert.equal(result.questions[0].label, "Full name");
  assert.equal(result.questions[0].required, true);
  assert.equal(result.questions[4].kind, "radio");
  assert.deepEqual(result.questions[4].options, [
    "Individual",
    "Household",
    "Student",
  ]);
  assert.equal(result.questions[5].kind, "dropdown");
  assert.equal(result.questions[8].kind, "checkbox");
  assert.equal(result.questions[6].locations[0].page, 2);
});

test("round trip fills all supported sample types across pages and preserves editable widgets", async () => {
  const source = await sample();
  const before = source.slice();
  const result = await inspectPdf(source, "sample.pdf");
  const answers = {
    "personal.full_name": "Zoë García",
    "personal.email_address": "zoe@example.test",
    "personal.phone_number": "+44 7700 900123",
    "personal.home_address": "12 Example Road\nLondon\nAB1 2CD",
    "membership.type": "Household",
    "membership.contact_preference": "Email",
    "about.interests": "Gardening and neighbourhood events.",
    "about.accessibility": "Step-free access, please.",
    "updates.opt_in": true,
  };
  assert.equal(
    Object.keys(validateAnswers(result.questions, answers, true)).length,
    0,
  );
  const out = await fillPdf(source, result.questions, answers, await font());
  assert.deepEqual(source, before, "original bytes must not be mutated");
  const reopened = await PDFDocument.load(out);
  const f = reopened.getForm();
  assert.equal(reopened.getPageCount(), 2);
  assert.equal(f.getFields().length, 9);
  assert.equal(f.getTextField("personal.full_name").getText(), "Zoë García");
  assert.equal(
    f.getTextField("personal.home_address").getText(),
    "12 Example Road\nLondon\nAB1 2CD",
  );
  assert.equal(f.getRadioGroup("membership.type").getSelected(), "Household");
  assert.deepEqual(
    f.getDropdown("membership.contact_preference").getSelected(),
    ["Email"],
  );
  assert.equal(f.getCheckBox("updates.opt_in").isChecked(), true);
  for (const field of f.getFields())
    for (const widget of field.acroField.getWidgets())
      assert.ok(widget.getNormalAppearance());
  await mkdir("tmp/pdfs", { recursive: true });
  await writeFile("tmp/pdfs/completed-sample.pdf", out);
});

test("pre-existing text and checked boxes are extracted and skipped fields remain intact", async () => {
  const original = await PDFDocument.load(await sample());
  original
    .getForm()
    .getTextField("personal.full_name")
    .setText("Existing Person");
  original.getForm().getCheckBox("updates.opt_in").check();
  const source = await original.save();
  const result = await inspectPdf(source, "prefilled.pdf");
  assert.equal(result.initialAnswers["personal.full_name"], "Existing Person");
  assert.equal(result.initialAnswers["updates.opt_in"], true);
  const out = await fillPdf(
    source,
    result.questions,
    { "personal.email_address": "new@example.test", "updates.opt_in": false },
    await font(),
  );
  const f = (await PDFDocument.load(out)).getForm();
  assert.equal(
    f.getTextField("personal.full_name").getText(),
    "Existing Person",
  );
  assert.equal(f.getCheckBox("updates.opt_in").isChecked(), false);
});

test("required answers, enum membership, answer types, and max lengths are validated", async () => {
  const { questions } = await inspectPdf(await sample(), "sample.pdf");
  const empty = validateAnswers(questions, {}, true);
  assert.deepEqual(Object.keys(empty), [
    "personal.full_name",
    "personal.email_address",
    "membership.type",
  ]);
  assert.ok(
    validateAnswers(questions, { "membership.type": "Invented" })[
      "membership.type"
    ],
  );
  assert.ok(
    validateAnswers(questions, { "personal.full_name": "x".repeat(91) })[
      "personal.full_name"
    ],
  );
  assert.ok(
    validateAnswers(questions, { "updates.opt_in": "yes" })["updates.opt_in"],
  );
  assert.equal(isAnswered(false), true);
  assert.equal(possibleOverflow(questions[0], "A".repeat(200)), true);
});

test("invalid files, flat forms, XFA, and signed PDFs fail with useful errors", async () => {
  await assert.rejects(
    () => inspectPdf(new TextEncoder().encode("not a pdf"), "bad.pdf"),
    /not a PDF/,
  );
  const flat = await PDFDocument.create();
  flat.addPage();
  await assert.rejects(
    async () =>
      inspectPdf(new Uint8Array(await flat.save()), "flat.pdf", {
        readLayout: (b) =>
          readPdfLayout(b, pdfjs, {
            standardFontDataUrl: new URL(
              "../node_modules/pdfjs-dist/standard_fonts/",
              import.meta.url,
            ).pathname,
          }),
      }),
    /no readable text layer/,
  );
  const xfa = await PDFDocument.load(await sample());
  xfa.getForm().acroForm.dict.set(PDFName.of("XFA"), PDFString.of("xfa"));
  await assert.rejects(
    async () =>
      inspectPdf(
        new Uint8Array(await xfa.save({ updateFieldAppearances: false })),
        "xfa.pdf",
      ),
    /XFA/,
  );
  const signed = await PDFDocument.load(await sample());
  const f = signed.getForm().getTextField("personal.full_name");
  f.acroField.dict.set(PDFName.of("FT"), PDFName.of("Sig"));
  f.acroField.dict.set(PDFName.of("V"), PDFDict.withContext(signed.context));
  await assert.rejects(
    async () =>
      inspectPdf(
        new Uint8Array(await signed.save({ updateFieldAppearances: false })),
        "signed.pdf",
      ),
    /digital signature/,
  );
});

test("multi-selection options are preserved as arrays and read-only fields are left unchanged", async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  const form = doc.getForm();
  const opts = form.createOptionList("interests");
  opts.addOptions(["Art", "Music", "Sport"]);
  opts.enableMultiselect();
  opts.addToPage(page, { x: 30, y: 400, width: 220, height: 100 });
  const locked = form.createTextField("locked");
  locked.setText("Keep me");
  locked.enableReadOnly();
  locked.addToPage(page, { x: 30, y: 300, width: 200, height: 30 });
  const source = await doc.save();
  const result = await inspectPdf(source, "choices.pdf");
  assert.equal(result.questions.length, 1);
  assert.equal(result.questions[0].kind, "multiselect");
  assert.match(result.warnings[0], /read-only/);
  const out = await fillPdf(
    source,
    result.questions,
    { interests: ["Art", "Sport"] },
    await font(),
  );
  const f = (await PDFDocument.load(out)).getForm();
  assert.deepEqual(f.getOptionList("interests").getSelected(), [
    "Art",
    "Sport",
  ]);
  assert.equal(f.getTextField("locked").getText(), "Keep me");
});

test("unsupported Unicode is rejected instead of silently dropping characters", async () => {
  const result = await inspectPdf(await sample(), "sample.pdf");
  await assert.rejects(
    async () =>
      fillPdf(
        result.bytes,
        result.questions,
        { "personal.full_name": "Hello 🐧" },
        await font(),
      ),
    /cannot display/,
  );
});

test("PDF field names cannot collide with JavaScript object properties", async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  for (const [i, name] of ["__proto__", "constructor"].entries()) {
    const field = doc.getForm().createTextField(name);
    field.enableRequired();
    field.setText("Existing " + i);
    field.addToPage(page, { x: 30, y: 400 - i * 50, width: 220, height: 30 });
  }
  const result = await inspectPdf(await doc.save(), "unusual-names.pdf");
  assert.equal(result.initialAnswers["__proto__"], "Existing 0");
  assert.equal(result.initialAnswers["constructor"], "Existing 1");
  const errors = validateAnswers(result.questions, {}, true);
  assert.equal(typeof errors["__proto__"], "string");
  assert.equal(typeof errors["constructor"], "string");
  const out = await fillPdf(
    result.bytes,
    result.questions,
    { ["__proto__"]: "Replaced", constructor: "Updated" },
    await font(),
  );
  const form = (await PDFDocument.load(out)).getForm();
  assert.equal(form.getTextField("__proto__").getText(), "Replaced");
  assert.equal(form.getTextField("constructor").getText(), "Updated");
});
