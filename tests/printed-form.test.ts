import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { inspectPdf, fillPdf } from "../lib/pdf";
import { readPdfLayout } from "../lib/pdf-layout";
import { detectPrintedQuestions, cleanPrintedText } from "../lib/printed-form";
import { makePrintedFixture } from "../scripts/printed-fixture";
import type { Answers } from "../lib/types";
const options = {
  readLayout: (b: Uint8Array) =>
    readPdfLayout(b, pdfjs, {
      standardFontDataUrl: new URL(
        "../node_modules/pdfjs-dist/standard_fonts/",
        import.meta.url,
      ).pathname,
    }),
};
const font = async () =>
  new Uint8Array(await readFile("public/fonts/NotoSans-Regular.ttf"));

test("a printed PDF is read into contextual questions without pre-existing widgets", async () => {
  const source = await makePrintedFixture();
  assert.equal(
    (await PDFDocument.load(source)).getForm().getFields().length,
    0,
  );
  const form = await inspectPdf(source, "printed.pdf", options);
  assert.equal(form.mode, "printed");
  assert.equal(form.pageCount, 3);
  assert.equal(form.questions.length, 14);
  assert.ok(
    form.questions.every((q) => q.source === "printed" && q.needsReview),
  );
  const refs = form.questions.filter((q) => q.label === "Phone Number");
  assert.equal(refs.length, 3);
  assert.match(refs[1].section!, /Reference 1/);
  assert.match(refs[2].section!, /Reference 2/);
  assert.equal(
    form.questions.find((q) => q.label === "Home Address")!.multiline,
    true,
  );
  assert.ok(form.questions.some((q) => q.label === "Available Hours"));
  assert.ok(
    form.questions.some((q) => q.label === "Expiry Date (if applicable)"),
  );
  assert.ok(
    !form.questions.some((q) =>
      /Signature|Verified By|Documents Verified/i.test(q.label),
    ),
  );
  assert.ok(form.warnings.some((w) => w.includes("signature")));
  assert.ok(form.warnings.some((w) => w.includes("Office")));
  const declaration = form.questions.find((q) => q.label === "Employee Name")!;
  assert.match(declaration.helpText!, /I confirm/);
  const days = form.questions.find((q) => q.kind === "multiselect")!;
  assert.deepEqual(days.options, ["Monday", "Tuesday", "Wednesday"]);
  assert.equal(days.locations.length, 3);
  const yesNo = form.questions.find((q) => q.kind === "radio")!;
  assert.deepEqual(yesNo.options, ["Yes", "No"]);
});

test("printed form answers create editable fields and only the selected boxes are checked", async () => {
  const bytes = await makePrintedFixture();
  const untouched = bytes.slice();
  const form = await inspectPdf(bytes, "printed.pdf", options);
  const answers: Answers = {};
  for (const q of form.questions)
    answers[q.id] =
      q.kind === "radio"
        ? "No"
        : q.kind === "multiselect"
          ? ["Monday", "Wednesday"]
          : q.multiline
            ? "12 Example Road\nLondon"
            : "Alex Example";
  const out = await fillPdf(bytes, form.questions, answers, await font());
  assert.deepEqual(bytes, untouched);
  const result = await PDFDocument.load(out);
  assert.equal(result.getPageCount(), 3);
  const fields = result.getForm();
  for (const q of form.questions) {
    if (q.kind === "text")
      assert.equal(fields.getTextField(q.id).getText(), answers[q.id]);
    else if (q.kind === "radio")
      assert.equal(fields.getRadioGroup(q.id).getSelected(), answers[q.id]);
    else
      for (const [i, l] of q.locations.entries())
        assert.equal(
          fields.getCheckBox(`${q.id}.choice${i}`).isChecked(),
          l.option !== "Tuesday",
        );
  }
  for(const field of fields.getFields()) for(const widget of field.acroField.getWidgets()) assert.equal(widget.getAppearanceCharacteristics()?.getBackgroundColor(),undefined,'printed answer fields must remain transparent');
  assert.ok(
    fields
      .getFields()
      .every((f) =>
        f.acroField.getWidgets().every((w) => !!w.getNormalAppearance()),
      ),
  );
  await mkdir("tmp/pdfs/printed-tests", { recursive: true });
  await writeFile("tmp/pdfs/printed-tests/filled-fixture.pdf", out);
});

test("changed placements and removed questions control the exported PDF", async () => {
  const bytes = await makePrintedFixture();
  const form = await inspectPdf(bytes, "printed.pdf", options);
  const first = form.questions[0];
  const adjusted = {
    ...first,
    locations: [
      {
        ...first.locations[0],
        rect: [100, 350, 350, 367] as [number, number, number, number],
      },
    ],
  };
  const out = await fillPdf(
    bytes,
    [adjusted],
    { [first.id]: "Moved answer" },
    await font(),
  );
  const f = (await PDFDocument.load(out)).getForm();
  assert.equal(f.getFields().length, 1);
  const r = f.getTextField(first.id).acroField.getWidgets()[0].getRectangle();
  assert.equal(r.x, 100);
  assert.equal(r.y, 350);
  assert.equal(r.width, 250);
  await assert.rejects(
    () =>
      fillPdf(
        bytes,
        [{ ...adjusted, locations: [{ page: 1, rect: [-100, 0, 0, 20] }] }],
        { [first.id]: "Bad bounds" },
        new Uint8Array(),
      ),
    /font|Unknown|PDF|signature|format/i,
  );
});

test("image-only and text-only documents get distinct actionable explanations", async () => {
  const blank = await PDFDocument.create();
  blank.addPage();
  await assert.rejects(
    async () =>
      inspectPdf(new Uint8Array(await blank.save()), "scan.pdf", options),
    /no readable text layer/,
  );
  const plain = await PDFDocument.create();
  plain.addPage().drawText("A document without form questions");
  await assert.rejects(
    async () =>
      inspectPdf(new Uint8Array(await plain.save()), "plain.pdf", options),
    /can read the text/,
  );
  assert.deepEqual(detectPrintedQuestions([]).questions, []);
  assert.equal(
    cleanPrintedText("Veriϐication and RelaƟonship"),
    "Verification and Relationship",
  );
});

const realPath = process.env.FORMLY_TEST_PDF;
test(
  "real onboarding form: all sections, split choices, wrapped labels, and output round trip",
  { skip: !realPath },
  async () => {
    const bytes = new Uint8Array(await readFile(realPath!));
    const form = await inspectPdf(bytes, "onboarding.pdf", options);
    assert.equal(form.mode, "printed");
    assert.equal(form.questions.length, 42);
    assert.equal(form.pageCount, 3);
    assert.equal(form.questions.filter((q) => q.kind === "radio").length, 6);
    const days = form.questions.find((q) => /Days Available/i.test(q.label))!;
    assert.deepEqual(days.options, [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ]);
    assert.ok(
      form.questions.some(
        (q) => q.label === "Document Expiry Date (if applicable)",
      ),
    );
    assert.ok(
      form.questions.some(
        (q) => q.section?.endsWith("Reference 1") && q.label === "Phone Number",
      ),
    );
    assert.ok(
      form.questions.some(
        (q) => q.section?.includes("Reference 2") && q.label === "Phone Number",
      ),
    );
    assert.ok(
      form.questions
        .find((q) => /duties and responsibilities/i.test(q.label))
        ?.options.includes("No"),
    );
    assert.ok(
      form.questions
        .find((q) => q.label === "Employee Name")
        ?.helpText?.includes("I consent"),
    );
    const answers: Answers = {};
    for (const q of form.questions)
      answers[q.id] =
        q.kind === "radio"
          ? "No"
          : q.kind === "multiselect"
            ? ["Tuesday", "Thursday"]
            : q.multiline
              ? "12 Example Road\nLondon, AB1 2CD"
              : /email/i.test(q.label)
                ? "alex@example.test"
                : /phone/i.test(q.label)
                  ? "07700 900123"
                  : /date|birth/i.test(q.label)
                    ? "08/11/2026"
                    : /number|code/i.test(q.label)
                      ? "12345678"
                      : "Alex Example";
    const out = await fillPdf(bytes, form.questions, answers, await font());
    const check = (await PDFDocument.load(out)).getForm();
    assert.equal(check.getFields().length, 48);
    for (const q of form.questions) {
      if (q.kind === "text")
        assert.equal(check.getTextField(q.id).getText(), answers[q.id]);
      else if (q.kind === "radio")
        assert.equal(check.getRadioGroup(q.id).getSelected(), answers[q.id]);
      else
        for (const [i, l] of q.locations.entries())
          assert.equal(
            check.getCheckBox(`${q.id}.choice${i}`).isChecked(),
            ["Tuesday", "Thursday"].includes(l.option!),
          );
    }
    await mkdir("tmp/pdfs/onboarding-analysis", { recursive: true });
    await writeFile("tmp/pdfs/onboarding-analysis/filled-test.pdf", out);
  },
);
