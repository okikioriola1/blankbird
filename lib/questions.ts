import type { Answers, Question } from "./types";
import { isAnswered } from "./types";
export const MAX_FILE_SIZE = 20 * 1024 * 1024;
export const MAX_PAGES = 100;

export function validateAnswers(
  questions: Question[],
  answers: Answers,
  requireComplete = false,
): Record<string, string> {
  const errors: Record<string, string> = Object.create(null);
  for (const q of questions) {
    const a = answers[q.id];
    if (!isAnswered(a)) {
      if (requireComplete && q.required)
        errors[q.id] = "This field is required by the PDF.";
      continue;
    }
    if (q.kind === "checkbox") {
      if (typeof a !== "boolean") errors[q.id] = "Choose Yes or No.";
      else if (requireComplete && q.required && !a)
        errors[q.id] =
          "The PDF marks this checkbox as required. Select Yes to continue.";
    } else if (q.kind === "multiselect") {
      if (!Array.isArray(a) || a.some((v) => !q.options.includes(v)))
        errors[q.id] = "Choose from the listed options.";
    } else if (typeof a !== "string") errors[q.id] = "Enter a text answer.";
    else if (q.kind !== "text" && !q.options.includes(a))
      errors[q.id] = "Choose from the listed options.";
    else if (q.maxLength && a.length > q.maxLength)
      errors[q.id] = `Use ${q.maxLength} characters or fewer.`;
  }
  return errors;
}

export function possibleOverflow(
  q: Question,
  answer: Answers[string] | undefined,
): boolean {
  if (q.kind !== "text" || typeof answer !== "string" || !answer) return false;
  // Conservative visual-review hint, not a guarantee of typographic fit.
  return q.locations.some(({ rect: [x1, y1, x2, y2] }) => {
    const charsPerLine = Math.max(1, Math.floor((x2 - x1 - 6) / 4));
    const lines = q.multiline ? Math.max(1, Math.floor((y2 - y1 - 4) / 10)) : 1;
    return (
      answer
        .split("\n")
        .reduce(
          (sum, s) => sum + Math.max(1, Math.ceil(s.length / charsPerLine)),
          0,
        ) > lines
    );
  });
}
