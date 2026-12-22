export type Answer = string | boolean | string[];
export type Answers = Record<string, Answer>;
export type FieldKind =
  "text" | "checkbox" | "radio" | "dropdown" | "multiselect";
export type FieldLocation = {
  page: number;
  rect: [number, number, number, number];
  option?: string;
};
export type Question = {
  id: string;
  label: string;
  originalLabel: string;
  kind: FieldKind;
  required: boolean;
  multiline: boolean;
  maxLength?: number;
  options: string[];
  locations: FieldLocation[];
  needsReview: boolean;
  source?: "printed";
  section?: string;
  helpText?: string;
  lineHeight?: number;
  textBaselineInset?: number;
};
export type FormDocument = {
  name: string;
  bytes: Uint8Array;
  pageCount: number;
  questions: Question[];
  initialAnswers: Answers;
  warnings: string[];
  mode?: "printed" | "fillable";
  pageSizes?: { width: number; height: number }[];
};
export function isAnswered(value: Answer | undefined): boolean {
  return (
    typeof value === "boolean" ||
    (Array.isArray(value)
      ? value.length > 0
      : typeof value === "string" && value.trim().length > 0)
  );
}
export function answerText(value: Answer | undefined): string {
  if (
    value === undefined ||
    value === "" ||
    (Array.isArray(value) && !value.length)
  )
    return "Not answered";
  return typeof value === "boolean"
    ? value
      ? "Yes"
      : "No"
    : Array.isArray(value)
      ? value.join(", ")
      : value;
}
