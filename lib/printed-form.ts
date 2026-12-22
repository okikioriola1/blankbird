import type { FieldLocation, Question } from "./types";
import type { LayoutPage, TextRun } from "./pdf-layout";

type PositionedChar = {
  char: string;
  x: number;
  y: number;
  width: number;
  height: number;
};
type Line = {
  chars: PositionedChar[];
  text: string;
  y: number;
  height: number;
  x: number;
  right: number;
};
const BOX = /[☐□▢❏]/u;
export function cleanPrintedText(text: string): string {
  return text
    .replace(/Veri[ϐβ]ication/g, "Verification")
    .normalize("NFKC")
    .replace(/Ɵ/g, "ti")
    .replace(/Ʃ/g, "tt")
    .replace(/Ō/g, "ft")
    .replace(/ϐ/g, "fi")
    .replace(/^[\s•·–—-]+/u, "")
    .replace(/\s+/g, " ")
    .trim();
}
function makeLines(runs: TextRun[]): Line[] {
  const lines: Line[] = [];
  for (const run of [...runs].sort((a, b) => b.y - a.y || a.x - b.x)) {
    let line = lines.find(
      (l) => Math.abs(l.y - run.y) < Math.max(2, run.height * 0.18),
    );
    if (!line) {
      line = {
        chars: [],
        text: "",
        y: run.y,
        height: run.height,
        x: run.x,
        right: run.x + run.width,
      };
      lines.push(line);
    }
    let x = run.x;
    Array.from(run.text).forEach((char, i) => {
      const width = run.advances[i] ?? run.width / Array.from(run.text).length;
      line!.chars.push({ char, x, y: run.y, width, height: run.height });
      x += width;
    });
    line.height = Math.max(line.height, run.height);
    line.x = Math.min(line.x, run.x);
    line.right = Math.max(line.right, run.x + run.width);
  }
  for (const line of lines) {
    const chars = line.chars.sort((a, b) => a.x - b.x);
    const spaced: PositionedChar[] = [];
    for (const ch of chars) {
      const prev = spaced.at(-1);
      if (
        prev &&
        ch.x - (prev.x + prev.width) > Math.max(1, ch.height * 0.12) &&
        prev.char !== " " &&
        ch.char !== " "
      )
        spaced.push({
          char: " ",
          x: prev.x + prev.width,
          y: ch.y,
          width: ch.x - prev.x - prev.width,
          height: ch.height,
        });
      spaced.push(ch);
    }
    line.chars = spaced;
    line.text = spaced.map((c) => c.char).join("");
  }
  return lines.sort((a, b) => b.y - a.y || a.x - b.x);
}
function label(text: string) {
  return cleanPrintedText(text).replace(/[:\s-]+$/, "");
}
function blankLocation(chars: PositionedChar[], page: number): FieldLocation {
  const first = chars[0],
    last = chars.at(-1)!;
  return {
    page,
    rect: [
      first.x,
      first.y - 1.4,
      last.x + last.width,
      first.y + first.height * 0.95,
    ],
  };
}
function checkboxLocation(
  char: PositionedChar,
  page: number,
  option: string,
): FieldLocation {
  // The square is inset within the symbol's advance width and sits above baseline.
  const size = Math.min(char.width * 0.74, char.height * 0.72);
  return {
    page,
    option,
    rect: [
      char.x + char.width * 0.12,
      char.y + char.height * 0.02,
      char.x + char.width * 0.12 + size,
      char.y + char.height * 0.02 + size,
    ],
  };
}

export function detectPrintedQuestions(pages: LayoutPage[]): {
  questions: Question[];
  warnings: string[];
} {
  const questions: Question[] = [];
  const warnings: string[] = [];
  let section = "";
  let subsection = "";
  let office = false;
  for (const page of pages) {
    if (page.rotation !== 0) {
      warnings.push(
        `Page ${page.page} is rotated. Check the detected placements carefully.`,
      );
    }
    const lines = makeLines(page.runs);
    let lastQuestion: Question | undefined;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const text = cleanPrintedText(line.text);
      if (/for\s+office\s+use\s+only/i.test(text)) {
        office = true;
        warnings.push("The “For Office Use Only” section is left blank.");
        continue;
      }
      if (/^section\s+\d+\s*:/i.test(text)) {
        section = text.replace(/^section\s+\d+\s*:\s*/i, "");
        subsection = "";
        office = false;
        lastQuestion = undefined;
        continue;
      }
      if (office) continue;
      if (/^reference\s+\d+\b/i.test(text) && !/_|[☐□▢❏]/u.test(text)) {
        subsection = text;
        lastQuestion = undefined;
        continue;
      }
      const isSignature = /^(?:employee\s+)?signature\s*:/i.test(text);
      if (isSignature && /_{3,}/.test(line.text)) {
        warnings.push(
          "The signature line is left blank. Sign the downloaded PDF separately.",
        );
        lastQuestion = undefined;
        continue;
      }
      const add = (
        name: string,
        kind: Question["kind"],
        locations: FieldLocation[],
        options: string[] = [],
        helpText?: string,
      ) => {
        const q: Question = {
          id: `formly.printed.p${page.page}.q${questions.length + 1}`,
          label: name,
          originalLabel: name,
          kind,
          required: false,
          multiline: false,
          options,
          locations,
          needsReview: true,
          source: "printed",
          textBaselineInset:
            kind === "text"
              ? Math.max(1, locations[0].rect[3] - locations[0].rect[1] - 2.4)
              : undefined,
          section: [section, subsection].filter(Boolean).join(" / "),
          helpText,
        };
        questions.push(q);
        lastQuestion = q;
        return q;
      };
      const boxes = line.chars
        .map((c, index) => (BOX.test(c.char) ? index : -1))
        .filter((index) => index >= 0);
      if (boxes.length) {
        const prefix = label(
          line.chars
            .slice(0, boxes[0])
            .map((c) => c.char)
            .join(""),
        );
        const previous = lines[i - 1];
        const previousText =
          previous &&
          line.y < previous.y &&
          previous.y - line.y < line.height * 2.6
            ? label(previous.text)
            : "";
        const title = prefix || previousText;
        const options: string[] = [];
        const locations: FieldLocation[] = [];
        for (let b = 0; b < boxes.length; b++) {
          const start = boxes[b] + 1,
            end = boxes[b + 1] ?? line.chars.length;
          let option = label(
            line.chars
              .slice(start, end)
              .map((c) => c.char)
              .join(""),
          );
          if (!option && b === boxes.length - 1) {
            const next = lines[i + 1];
            if (
              next &&
              line.y - next.y < line.height * 1.8 &&
              /^No$/i.test(cleanPrintedText(next.text))
            ) {
              option = cleanPrintedText(next.text);
            }
          }
          if (!option) continue;
          options.push(option);
          locations.push(
            checkboxLocation(line.chars[boxes[b]], page.page, option),
          );
        }
        if (title && options.length) {
          const yesNo =
            options.length === 2 && options.every((o) => /^(yes|no)$/i.test(o));
          add(
            title,
            yesNo
              ? "radio"
              : /tick all|select all|days available/i.test(title)
                ? "multiselect"
                : options.length === 1
                  ? "checkbox"
                  : "multiselect",
            locations,
            options,
          );
        } else
          warnings.push(
            `Some checkbox choices on page ${page.page} could not be matched. Review the PDF and add a missing question if necessary.`,
          );
        continue;
      }
      const blanks = [...line.text.matchAll(/_{3,}/g)];
      if (!blanks.length) continue;
      for (let b = 0; b < blanks.length; b++) {
        const blank = blanks[b],
          index = blank.index!;
        let prefix = label(
          line.text.slice(
            b ? blanks[b - 1].index! + blanks[b - 1][0].length : 0,
            index,
          ),
        );
        let location = blankLocation(
          line.chars.slice(index, index + blank[0].length),
          page.page,
        );
        // A following bare underline is a second address row, or the answer to a label above.
        if (!prefix) {
          const previous = lines[i - 1];
          if (
            lastQuestion?.kind === "text" &&
            lastQuestion.locations[0].page === page.page &&
            previous &&
            previous.y - line.y < line.height * 1.8 &&
            /_{3,}/.test(previous.text)
          ) {
            const r = lastQuestion.locations[0].rect;
            const x1 = Math.max(r[0], location.rect[0]),
              x2 = Math.min(r[2], location.rect[2]);
            if (x2 - x1 > 30) {
              lastQuestion.locations = [
                { page: page.page, rect: [x1, location.rect[1], x2, r[3]] },
              ];
              lastQuestion.multiline = true;
              lastQuestion.lineHeight = previous.y - line.y;
            }
            continue;
          }
          if (
            previous &&
            previous.y - line.y < line.height * 2 &&
            /:\s*$/.test(previous.text)
          )
            prefix = label(previous.text);
        }
        // Wrapped labels such as “Document Expiry Date” / “(if applicable): ____”.
        if (/^\([^)]*\)$/.test(prefix) && i > 0) {
          const previous = lines[i - 1];
          const tail = previous.text.slice(
            previous.text.lastIndexOf("_") + 1 || 0,
          );
          const candidate = label(tail);
          if (candidate && previous.y - line.y < line.height * 2)
            prefix = `${candidate} ${prefix}`;
        }
        if (!prefix) {
          warnings.push(
            `An unlabelled answer line on page ${page.page} needs manual review.`,
          );
          continue;
        }
        const prior = lines
          .slice(Math.max(0, i - 7), i)
          .filter(
            (l) =>
              !/[☐□▢❏_]/u.test(l.text) &&
              !/^section\b/i.test(cleanPrintedText(l.text)),
          )
          .map((l) => cleanPrintedText(l.text));
        const declaration = /declaration|consent/i.test(section)
          ? prior
              .filter(
                (t) =>
                  !/signature|name|date/i.test(t) || /confirm|consent/i.test(t),
              )
              .join(" ")
          : undefined;
        add(prefix, "text", [location], [], declaration || undefined);
      }
    }
  }
  return { questions, warnings: [...new Set(warnings)] };
}
