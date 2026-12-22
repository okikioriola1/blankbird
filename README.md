# Blankbird

A mobile-friendly PDF form assistant, built in `/Users/Kikitech/Documents/projects/pdf-filler`.

Upload a fillable or printed PDF → check its questions and answer placements → answer them → review the live PDF → download an editable, filled copy.

## Run locally

Requires Node.js 22.13 or newer.

```sh
npm ci
npm run dev
```

Open the URL printed by the development server (normally http://127.0.0.1:5173).

```sh
npm run typecheck
npm test
npm run build
```

## How it works

- React and TypeScript on the Vinext/Vite starter, with Next-compatible routing.
- For fillable PDFs, `pdf-lib` reads the AcroForm field tree. Each question retains its exact field name, type, choices, required flag, character limit, and widget coordinates.
- For printed PDFs without form fields, PDF.js reads text positions and glyph widths. The local detector identifies underscore answer lines, checkbox symbols, wrapped labels, multi-line addresses, headings, and reference groups. It does not send the document to an AI service.
- Printed questions keep their section context to distinguish repeated names or phone numbers. Yes/No pairs become single-choice questions and day-of-week groups become multiple selections. Signature lines and office-only sections are left blank, with visible notes.
- Every detected printed question is flagged for review. Users can rename it, move/resize its highlighted answer area, switch its page, remove a mistaken question, or add a missing text question. “Edit questions” returns to this review without losing existing answers.
- PDF tooltips become labels when available. Otherwise, internal field names are made readable and flagged for checking. The user confirms or edits labels before answering. There is no AI inference in this first version.
- Questions follow visual page order. Text, multiline text, yes/no checkboxes, radio groups, dropdowns, and multi-select option lists are supported. Existing answers are preserved.
- PDF.js renders the document into a canvas. Interactive overlays show the current question and let users jump from a PDF field to its question. Preview updates are debounced while typing.
- `pdf-lib` fills existing fields, or creates transparent editable fields over the original printed blanks. Single-choice groups remain mutually exclusive in the downloaded PDF, with tick appearances over the original squares. Multi-select choices are independent checkboxes. Printed multiline text uses the detected line spacing. The output is reopened and checked against expected field values before download. The original bytes are never overwritten.
- Desktop: questions and PDF side by side. Mobile: Questions / PDF preview buttons, one full-width panel at a time, with shared answer and navigation state. The PDF has independent zoom and page navigation.
- All PDF processing happens in browser memory. No form upload endpoint, database, account, analytics, external AI call, or cloud persistence. Fonts and the PDF.js worker are served locally. Refreshing or closing the page loses the current session; the user is warned before leaving.

## Current boundaries

- Standard AcroForm PDFs and printed PDFs with readable text, underscore answer lines, and recognizable checkbox symbols. Limits: 20 MB, 100 pages, and 500 supported questions.
- Image-only scans still need OCR. XFA, password-protected files, and already digitally signed PDFs remain unsupported, with distinct explanations. Text-only documents without recognizable answer areas also receive an explanation.
- Read-only, hidden, signature, and unsupported fields are preserved and reported. Signature fields must be signed after download with a suitable signing tool.
- Conditional instructions are not inferred. Users must follow the original document's instructions and skip sections themselves.
- Text that may be crowded gets a review hint. Printed answers that cannot fit legibly are blocked with an instruction to shorten the answer or enlarge the answer area. Detection is heuristic; inspect labels, choices, placements, and the PDF before sending it. Graphic-only checkboxes and unusually encoded text may need manual correction; arbitrary layouts are not guaranteed.
- Noto Sans supports many Latin, Greek, and Cyrillic characters. Unsupported characters are explicitly rejected rather than silently omitted. Full CJK, Arabic shaping, and arbitrary script coverage are future work.
- Download does not submit the form anywhere. There is no cloud draft saving or cross-device resume.

## Project structure

- `app/page.tsx`: upload, field checking, guided questions, review, download, and mobile navigation.
- `app/globals.css`: responsive interface and Beautiful UI-adapted visual system.
- `lib/pdf.ts`: lazy-loaded PDF extraction, transparent field creation, filling, appearance generation, and output verification.
- `lib/pdf-layout.ts`: browser-local PDF.js text and font geometry adapter.
- `lib/printed-form.ts`: printed form question/checkbox detection and section context.
- `components/pdf/PlacementEditor.tsx`: touch-friendly answer placement correction.
- `lib/questions.ts`: lightweight answer validation and overflow hints.
- `components/pdf/PdfPreview.tsx`: PDF.js renderer with linked field overlays.
- `components/atoms/Button.tsx`: adapted Beautiful UI button primitive.
- `public/sample-membership.pdf`: two-page fillable sample.
- `public/sample-printed.pdf`: three-page printed sample, generated from synthetic content; no user document is shipped in public assets.
- `scripts/create-sample.ts`: reproducible sample form generator.
- `tests/pdf.test.ts`: fillable PDF round trips, validation, preservation, unsupported formats, and glyph checks.
- `tests/printed-form.test.ts`: real printed PDF extraction/filling, choices, context, placement corrections, output preservation, and an optional regression against the supplied onboarding form.

## UI and fonts

Uses an adapted [Beautiful UI](https://www.beautifului.dev/) Button primitive and its Approval Card / task progression interaction patterns. Beautiful UI's MIT license is preserved in `docs/BEAUTIFUL-UI-LICENSE.txt`.

DM Sans and Instrument Serif are locally bundled via Fontsource. The embedded PDF font, Noto Sans, includes its OFL license at `public/fonts/OFL.txt`.

## Next phase

OCR for image-only scans, more layout patterns (including graphic-only boxes), and an optional server-side AI layer for ambiguous questions and conditional sections. Any external processing should be introduced with an explicit privacy flow and server-side credentials.

## Printed form regression

The normal test suite generates synthetic PDFs. To also run the regression against the supplied three-page onboarding document, point to your local copy (it is never copied into public assets):

```sh
FORMLY_TEST_PDF="/path/to/ON BOARDING FORM.pdf" npm test
```

The regression checks 42 questions, six Yes/No groups, all seven weekdays, reference context, wrapped expiry-date labels, the signature/office exclusions, and the saved answer values. It writes only synthetic test answers into ignored `tmp/pdfs/` outputs.

Regenerate the public printed sample with `npm run sample:printed`.
