"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCheck,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  FileCheck2,
  FileText,
  FolderOpen,
  LayoutPanelLeft,
  LoaderCircle,
  LockKeyhole,
  Plus,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
  AlertCircle,
  PencilLine,
  Eye,
} from "lucide-react";
import { Button } from "@/components/atoms/Button";
import PlacementEditor from "@/components/pdf/PlacementEditor";
import PdfPreview from "@/components/pdf/PdfPreview";
import {
  validateAnswers,
  possibleOverflow,
  MAX_FILE_SIZE,
} from "@/lib/questions";
import { answerText, isAnswered } from "@/lib/types";
import type { Answer, Answers, FormDocument, Question } from "@/lib/types";

type Stage = "upload" | "map" | "answer" | "review" | "done";
const STEPS = [
  { label: "Upload your form", short: "Upload", icon: Upload },
  { label: "Check the questions", short: "Check", icon: ClipboardList },
  { label: "Answer at your pace", short: "Answer", icon: PencilLine },
  { label: "Review & download", short: "Review", icon: FileCheck2 },
];
let fontPromise: Promise<Uint8Array> | undefined;
function loadFont() {
  return (fontPromise ||= fetch("/fonts/NotoSans-Regular.ttf")
    .then((r) => {
      if (!r.ok)
        throw new Error("The PDF font could not be loaded. Please try again.");
      return r.arrayBuffer();
    })
    .then((b) => new Uint8Array(b))
    .catch((e) => {
      fontPromise = undefined;
      throw e;
    }));
}
function download(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function Modal({
  kind,
  onClose,
  onReset,
}: {
  kind: "help" | "reset";
  onClose: () => void;
  onReset: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="modal"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-top">
        <span className="eyebrow">
          {kind === "help" ? "A LITTLE GUIDANCE" : "START FRESH"}
        </span>
        <Button
          variant="quiet"
          size="sm"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X size={18} />
        </Button>
      </div>
      {kind === "help" ? (
        <>
          <h2>Paperwork, made simple.</h2>
          <p>
            Upload a fillable or printed PDF. Blankbird finds its answer areas,
            lets you check the questions, and walks you through your answers.
          </p>
          <ol className="help-list">
            <li>
              <b>Your original layout stays intact.</b> Answers go into the
              original PDF’s fields or detected blank lines and checkboxes. The
              downloaded form remains editable.
            </li>
            <li>
              <b>You’re in control.</b> Skip a question, go back, or click a
              highlighted PDF field to edit its answer.
            </li>
            <li>
              <b>On your phone.</b> Switch between Questions and Preview. Your
              current question and answers stay in place.
            </li>
            <li>
              <b>Your files stay here.</b> PDFs and answers are processed in
              this browser’s memory. Refreshing or closing the page clears your
              session. There is no account or cloud storage.
            </li>
          </ol>
          <div className="notice">
            <AlertCircle size={17} />
            <p>
              This version supports fillable PDFs and printed forms with
              readable text, up to 20 MB and 100 pages. Image-only scans still
              need OCR. Automatic conditional logic and digital signing are not
              included.
            </p>
          </div>
          <Button variant="primary" onClick={onClose}>
            Got it <Check size={16} />
          </Button>
        </>
      ) : (
        <>
          <h2>Start a new form?</h2>
          <p>
            This will clear the current PDF and your answers from this session.
            Download your completed form first if you want to keep it.
          </p>
          <div className="modal-actions">
            <Button onClick={onClose}>Keep working</Button>
            <Button variant="primary" onClick={onReset}>
              Start new form <Plus size={16} />
            </Button>
          </div>
        </>
      )}
    </dialog>
  );
}
function UploadArtwork() {
  return (
    <div className="upload-art" aria-hidden="true">
      <div className="art-top">
        <span className="tiny-dot" /> A SIMPLER WAY THROUGH
      </div>
      <div className="art-sheet">
        <div className="art-sheet-brand">
          <span className="art-logo" /> THE EVERYDAY STUFF
        </div>
        <div className="art-sheet-title">Application form</div>
        <div className="art-sheet-sub">Let’s make this the easy part.</div>
        <div className="art-rule" />
        <span className="art-label">01 &nbsp; Your details</span>
        <div className="art-field">
          <span>Full name</span>
          <i />
        </div>
        <div className="art-two">
          <div className="art-field">
            <span>Email address</span>
            <i />
          </div>
          <div className="art-field">
            <span>Phone number</span>
            <i />
          </div>
        </div>
        <span className="art-label art-label-second">
          02 &nbsp; A little about you
        </span>
        <div className="art-lines">
          <i />
          <i />
          <i />
        </div>
        <div className="art-check">
          <Check size={12} /> All the right answers. All in the right places.
        </div>
      </div>
      <div className="art-question">
        <div className="art-question-symbol">
          <Sparkles size={16} />
        </div>
        <div>
          <span>Let’s start with you.</span>
          <b>What’s your full name?</b>
          <div className="art-answer">
            Your answer <span>↵</span>
          </div>
        </div>
        <div className="art-question-check">
          <Check size={12} />
        </div>
      </div>
      <div className="art-bottom">
        <span>One question at a time.</span>
        <span>
          One less thing to do. <ArrowRight size={14} />
        </span>
      </div>
    </div>
  );
}
function QuestionInput({
  question: q,
  value,
  onChange,
}: {
  question: Question;
  value: Answer | undefined;
  onChange: (answer: Answer) => void;
}) {
  if (q.kind === "checkbox")
    return (
      <fieldset className="choices">
        <legend className="sr-only">{q.label}</legend>
        {[true, false].map((option) => (
          <label
            key={String(option)}
            className={`choice ${value === option ? "selected" : ""}`}
          >
            <input
              type="radio"
              name={q.id}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            <span>{option ? "Yes" : "No"}</span>
            <span className="choice-circle">
              {value === option && <Check size={13} />}
            </span>
          </label>
        ))}
      </fieldset>
    );
  if (q.kind === "radio" || q.kind === "multiselect")
    return (
      <fieldset className="choices">
        <legend className="sr-only">{q.label}</legend>
        {q.options.map((option) => {
          const selected =
            q.kind === "multiselect"
              ? Array.isArray(value) && value.includes(option)
              : value === option;
          return (
            <label
              key={option}
              className={`choice ${selected ? "selected" : ""}`}
            >
              <input
                type={q.kind === "multiselect" ? "checkbox" : "radio"}
                name={q.id}
                checked={selected}
                onChange={() =>
                  onChange(
                    q.kind === "multiselect"
                      ? selected
                        ? (value as string[]).filter((v) => v !== option)
                        : [...(Array.isArray(value) ? value : []), option]
                      : option,
                  )
                }
              />
              <span>{option}</span>
              <span
                className={`choice-circle ${q.kind === "multiselect" ? "square" : ""}`}
              >
                {selected && <Check size={13} />}
              </span>
            </label>
          );
        })}
      </fieldset>
    );
  if (q.kind === "dropdown")
    return (
      <select
        id="current-answer"
        className="answer-input"
        value={typeof value === "string" ? value : ""}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Select an option</option>
        {q.options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  return q.multiline ? (
    <textarea
      id="current-answer"
      className="answer-input answer-textarea"
      placeholder="Write your answer here…"
      value={typeof value === "string" ? value : ""}
      maxLength={q.maxLength}
      onChange={(e) => onChange(e.target.value)}
      rows={4}
    />
  ) : (
    <input
      id="current-answer"
      className="answer-input"
      placeholder="Type your answer here…"
      value={typeof value === "string" ? value : ""}
      maxLength={q.maxLength}
      autoComplete="off"
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
export default function Home() {
  const [stage, setStage] = useState<Stage>("upload");
  const [form, setForm] = useState<FormDocument | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [current, setCurrent] = useState(0);
  const [page, setPage] = useState(1);
  const [mobileView, setMobileView] = useState<"questions" | "preview">(
    "questions",
  );
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [previewBytes, setPreviewBytes] = useState<Uint8Array | null>(null);
  const [updating, setUpdating] = useState(false);
  const [completed, setCompleted] = useState<Uint8Array | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [modal, setModal] = useState<"help" | "reset" | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const sessionGeneration = useRef(0);
  const sampleParamHandled = useRef(false);
  const step =
    stage === "upload" ? 0 : stage === "map" ? 1 : stage === "answer" ? 2 : 3;
  const questions = form?.questions || [];
  const active = questions[current];
  const answered = questions.filter((q) => isAnswered(answers[q.id])).length;
  const validation = validateAnswers(questions, answers, true);
  const missing = Object.keys(validation).length;
  const overflow = questions.filter((q) => possibleOverflow(q, answers[q.id]));
  const outputName = form
    ? form.name.replace(/\.pdf$/i, "") + "-filled.pdf"
    : "completed-form.pdf";

  async function openFile(file: File) {
    const generation = ++sessionGeneration.current;
    setError("");
    setBusy(true);
    try {
      if (file.size > MAX_FILE_SIZE)
        throw new Error("Choose a PDF smaller than 20 MB.");
      const { inspectPdf } = await import("@/lib/pdf");
      const loaded = await inspectPdf(
        new Uint8Array(await file.arrayBuffer()),
        file.name,
      );
      if (generation !== sessionGeneration.current) return;
      setForm(loaded);
      setAnswers(loaded.initialAnswers);
      setPreviewBytes(loaded.bytes);
      setCurrent(0);
      setPage(loaded.questions[0].locations[0].page);
      setStage("map");
      setMobileView("questions");
      setReviewed(false);
      setShowErrors(false);
      setCompleted(null);
    } catch (e) {
      if (generation === sessionGeneration.current)
        setError(
          e instanceof Error
            ? e.message
            : "Something went wrong reading the PDF. Please try again.",
        );
    } finally {
      if (generation === sessionGeneration.current) setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }
  async function openSample(printed = false) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch(
        printed ? "/sample-printed.pdf" : "/sample-membership.pdf",
      );
      if (!r.ok)
        throw new Error("The sample could not be loaded. Please try again.");
      await openFile(
        new File(
          [await r.blob()],
          printed ? "printed-volunteer-form.pdf" : "community-membership.pdf",
          {
            type: "application/pdf",
          },
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open the sample.");
    } finally {
      setBusy(false);
    }
  }
  // Landing page "Try a sample form" links here with ?sample=1 (or
  // ?sample=printed). Open that sample once on arrival.
  useEffect(() => {
    if (sampleParamHandled.current) return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has("sample")) return;
    sampleParamHandled.current = true;
    void openSample(params.get("sample") === "printed");
    // openSample is stable enough for this one-shot arrival effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!form || !Object.keys(answers).length) {
      if (form) setPreviewBytes(form.bytes);
      return;
    }
    let cancelled = false;
    setUpdating(true);
    const timer = setTimeout(async () => {
      try {
        const { fillPdf } = await import("@/lib/pdf");
        const bytes = await fillPdf(
          form.bytes,
          form.questions,
          answers,
          await loadFont(),
        );
        if (!cancelled) {
          setPreviewBytes(bytes);
          setPreviewError("");
        }
      } catch (e) {
        if (!cancelled)
          setPreviewError(
            e instanceof Error
              ? e.message
              : "The preview could not be updated.",
          );
      } finally {
        if (!cancelled) setUpdating(false);
      }
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form, answers]);
  useEffect(() => {
    if (!form) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [form]);
  function reset() {
    sessionGeneration.current++;
    setForm(null);
    setAnswers({});
    setPreviewBytes(null);
    setCompleted(null);
    setStage("upload");
    setModal(null);
    setError("");
    setPreviewError("");
    setCurrent(0);
    setReviewed(false);
    setShowErrors(false);
    setBusy(false);
    setUpdating(false);
  }
  function selectQuestion(id: string, enterAnswer = false) {
    const index = questions.findIndex((q) => q.id === id);
    if (index < 0) return;
    setCurrent(index);
    setPage(questions[index].locations[0].page);
    setMobileView("questions");
    setError("");
    if (enterAnswer || stage === "review" || stage === "done") {
      setStage("answer");
      setReviewed(false);
    }
    if (stage === "answer" || enterAnswer)
      requestAnimationFrame(() => questionHeading.current?.focus());
  }
  function moveTo(index: number) {
    if (index >= questions.length) {
      setStage("review");
      setMobileView("questions");
      return;
    }
    selectQuestion(questions[index].id);
  }
  function changeAnswer(value: Answer) {
    setAnswers((prev) => ({ ...prev, [active.id]: value }));
    setReviewed(false);
    setError("");
  }
  function updateQuestion(q: Question) {
    const old = questions.find((x) => x.id === q.id);
    const changed = q.locations.find(
      (l, i) => JSON.stringify(l) !== JSON.stringify(old?.locations[i]),
    );
    setForm((f) =>
      f
        ? { ...f, questions: f.questions.map((x) => (x.id === q.id ? q : x)) }
        : f,
    );
    setCurrent(questions.findIndex((x) => x.id === q.id));
    setPage((changed || q.locations[0]).page);
    setReviewed(false);
  }
  function removeQuestion(id: string) {
    if (!form || questions.length <= 1) return;
    const next = questions.filter((q) => q.id !== id);
    const index = Math.min(current, next.length - 1);
    setForm({ ...form, questions: next });
    setCurrent(index);
    setPage(next[index].locations[0].page);
    setAnswers((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([key]) => key !== id)),
    );
    setReviewed(false);
  }
  function addQuestion() {
    if (!form?.pageSizes) return;
    const size = form.pageSizes[page - 1];
    const x = Math.min(72, size.width * 0.1),
      y = Math.max(10, size.height - 180);
    const q: Question = {
      id: `blankbird.manual.${crypto.randomUUID()}`,
      label: "New text question",
      originalLabel: "New text question",
      kind: "text",
      required: false,
      multiline: false,
      options: [],
      locations: [
        {
          page,
          rect: [
            x,
            y,
            Math.min(size.width - 10, x + 220),
            Math.min(size.height - 10, y + 16),
          ],
        },
      ],
      source: "printed",
      section: "Added by you",
      needsReview: true,
    };
    setForm({ ...form, questions: [...questions, q] });
    setCurrent(questions.length);
    setReviewed(false);
  }
  async function finish() {
    if (!form || busy) return;
    setShowErrors(true);
    setError("");
    if (missing || !reviewed) return;
    const generation = sessionGeneration.current;
    setBusy(true);
    try {
      const { fillPdf } = await import("@/lib/pdf");
      const bytes = await fillPdf(
        form.bytes,
        questions,
        answers,
        await loadFont(),
      );
      if (generation !== sessionGeneration.current) return;
      setCompleted(bytes);
      setPreviewBytes(bytes);
      download(bytes, outputName);
      setStage("done");
    } catch (e) {
      if (generation === sessionGeneration.current)
        setError(
          e instanceof Error
            ? e.message
            : "The completed PDF could not be created. Your answers are still here.",
        );
    } finally {
      if (generation === sessionGeneration.current) setBusy(false);
    }
  }

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <aside className="sidebar">
        <a
          className="brand"
          href="/"
          onClick={(e) => {
            if (!form) return; e.preventDefault();
            form ? setModal("reset") : reset();
          }}
          aria-label="Blankbird home"
        >
          <span className="brand-icon">
            <span />
            <span />
            <span />
          </span>
          blankbird<span className="brand-period">.</span>
        </a>
        <span className="workspace-label">YOUR PAPERWORK, SIMPLIFIED</span>
        <Button
          className="new-form"
          onClick={() =>
            form ? setModal("reset") : fileInput.current?.click()
          }
        >
          <Plus size={17} /> New form <span className="key-hint">＋</span>
        </Button>
        <div className="sidebar-section-label">WORKSPACE</div>
        <div className="sidebar-file">
          <FolderOpen size={17} />
          <span>{form ? form.name : "New document"}</span>
          {form && <i />}
        </div>
        <nav className="workflow" aria-label="Form progress">
          {STEPS.map((s, i) => (
            <div
              key={s.label}
              className={`workflow-row ${step === i ? "current" : ""} ${step > i ? "complete" : ""}`}
              aria-current={step === i ? "step" : undefined}
            >
              <span className="step-node">
                {step > i ? <Check size={12} /> : i + 1}
              </span>
              <span>{s.label}</span>
              {step === i && <span className="step-current-dot" />}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-card">
            <span className="privacy-icon">
              <ShieldCheck size={18} />
            </span>
            <b>Your form. Your business.</b>
            <p>
              Files stay on your device.
              <br />
              No uploads to a server.
            </p>
            <span className="privacy-foot">
              Private by design <LockKeyhole size={11} />
            </span>
          </div>
          <button className="help-button" onClick={() => setModal("help")}>
            <CircleHelp size={16} /> How Blankbird works <ChevronRight size={14} />
          </button>
          <div className="sidebar-credit">
            A little less paperwork. <span>↗</span>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            <LayoutPanelLeft size={16} />
            <span>Workspace</span>
            <ChevronRight size={12} />
            <b>
              {stage === "upload"
                ? "New form"
                : stage === "done"
                  ? "All done"
                  : "Your form"}
            </b>
          </div>
          <div className="topbar-right">
            <span className="device-status">
              <span /> Processed on your device
            </span>
            <Button
              className="topbar-help"
              variant="quiet"
              size="sm"
              aria-label="How Blankbird works"
              onClick={() => setModal("help")}
            >
              <CircleHelp size={18} />
            </Button>
          </div>
        </header>
        <main id="main-content" className={`main-content stage-${stage}`}>
          <input
            ref={fileInput}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            aria-label="Upload a PDF form"
            disabled={busy}
            onChange={(e) => {
              if (e.target.files?.[0]) void openFile(e.target.files[0]);
            }}
          />
          {stage === "upload" ? (
            <>
              <div className="intro">
                <span className="eyebrow">
                  <span className="tiny-dot" /> LESS FRICTION. MORE FINISHED.
                </span>
                <h1>
                  A little less <em>paperwork.</em>
                </h1>
                <p>
                  Your form becomes simple questions.
                  <br className="mobile-break" /> Your answers go right where
                  they belong.
                </p>
              </div>
              <div className="upload-layout">
                <div className="upload-column">
                  <div
                    className={`dropzone ${dragging ? "dragging" : ""} ${busy ? "busy" : ""}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (!busy) setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragging(false);
                      if (!busy && e.dataTransfer.files[0])
                        void openFile(e.dataTransfer.files[0]);
                    }}
                  >
                    <div className="upload-glyph">
                      {busy ? (
                        <LoaderCircle size={27} className="spin" />
                      ) : (
                        <Upload size={27} strokeWidth={1.5} />
                      )}
                    </div>
                    <h2>
                      {busy
                        ? "Getting to know your form…"
                        : dragging
                          ? "Drop it here. We’ll take it from there."
                          : "Start with your PDF"}
                    </h2>
                    <p>Drop your form here, or choose a file.</p>
                    <Button
                      variant="primary"
                      onClick={() => fileInput.current?.click()}
                      disabled={busy}
                    >
                      {busy ? "Reading your form" : "Choose a PDF"}
                      {busy ? (
                        <LoaderCircle size={15} className="spin" />
                      ) : (
                        <ArrowRight size={16} />
                      )}
                    </Button>
                    <span className="file-limits">
                      Fillable & printed PDFs · Up to 20 MB · No sign-up
                    </span>
                  </div>
                  {error && (
                    <div className="error-banner" role="alert">
                      <AlertCircle size={18} />
                      <span>{error}</span>
                      <button
                        aria-label="Dismiss error"
                        onClick={() => setError("")}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}
                  <button
                    className="sample-card"
                    disabled={busy}
                    onClick={() => void openSample()}
                  >
                    <span className="sample-icon">
                      <FileText size={20} strokeWidth={1.6} />
                    </span>
                    <span>
                      <b>Just looking around?</b>
                      <span>Try it with a sample form. No file needed.</span>
                    </span>
                    <ArrowRight size={17} />
                  </button>
                  <Button
                    className="printed-sample-button"
                    size="sm"
                    variant="quiet"
                    disabled={busy}
                    onClick={() => void openSample(true)}
                  >
                    <FileText size={13} /> Try a printed form instead{" "}
                    <ArrowRight size={13} />
                  </Button>
                  <div className="upload-reassurance">
                    <LockKeyhole size={13} /> Your PDF never leaves this
                    browser.
                  </div>
                </div>
                <UploadArtwork />
              </div>
              <div className="how-it-works">
                <div className="how-heading">
                  {/* <span className="eyebrow">FROM TO-DO TO TA-DA</span> */}
                  <span>Three small steps. One finished form.</span>
                </div>
                <div className="how-steps">
                  {[
                    {
                      n: "01",
                      title: "Bring your form",
                      text: "We find the fields. You check the questions.",
                      icon: FileText,
                    },
                    {
                      n: "02",
                      title: "Make it a conversation",
                      text: "Answer at your pace, one question at a time.",
                      icon: Sparkles,
                    },
                    {
                      n: "03",
                      title: "Consider it done",
                      text: "Review, download, and get on with your day.",
                      icon: CheckCheck,
                    },
                  ].map((s) => (
                    <div className="how-step" key={s.n}>
                      <span className="how-number">{s.n}</span>
                      <s.icon size={18} strokeWidth={1.6} />
                      <h3>{s.title}</h3>
                      <p>{s.text}</p>
                    </div>
                  ))}
                </div>
              </div>
              <footer className="workspace-footer">
                <span>Made for the forms life throws at you.</span>
                <button onClick={() => setModal("help")}>
                  What forms are supported? <ArrowRight size={12} />
                </button>
              </footer>
            </>
          ) : form && active ? (
            <>
              <div className="document-header">
                <div>
                  <span className="eyebrow">
                    {stage === "map"
                      ? "A QUICK CHECK BEFORE WE BEGIN"
                      : stage === "answer"
                        ? "ONE QUESTION AT A TIME"
                        : stage === "done"
                          ? "ONE LESS THING ON YOUR LIST"
                          : "THE FINISHING TOUCHES"}
                  </span>
                  <h1>
                    {stage === "map"
                      ? "Meet your questions."
                      : stage === "answer"
                        ? "Let’s fill this in."
                        : stage === "done"
                          ? "Paperwork, done."
                          : "Looking good?"}
                  </h1>
                  <p className="document-filename">
                    <FileText size={14} />
                    <span>{form.name}</span>
                    <span>·</span>
                    <span>{form.pageCount} pages</span>
                    <span>·</span>
                    <span>{questions.length} questions</span>
                  </p>
                </div>
                <div className="document-header-actions">
                  {stage !== "map" && stage !== "done" && (
                    <Button
                      size="sm"
                      variant="quiet"
                      onClick={() => {
                        setStage("map");
                        setMobileView("questions");
                        setReviewed(false);
                      }}
                    >
                      Edit questions
                    </Button>
                  )}
                  {stage === "answer" && (
                    <Button
                      onClick={() => {
                        setStage("review");
                        setMobileView("questions");
                      }}
                    >
                      Review answers <ArrowRight size={15} />
                    </Button>
                  )}
                  {stage !== "done" && (
                    <span className="session-chip">
                      <LockKeyhole size={12} /> This session only
                    </span>
                  )}
                </div>
              </div>
              <div
                className="mobile-steps"
                aria-label={`Step ${step + 1} of 4`}
              >
                {STEPS.map((s, i) => (
                  <span key={s.short} className={i <= step ? "passed" : ""}>
                    {i < step ? <Check size={11} /> : i + 1} {s.short}
                  </span>
                ))}
              </div>
              <div
                className="mobile-view-toggle"
                role="group"
                aria-label="Document view"
              >
                <button
                  aria-pressed={mobileView === "questions"}
                  onClick={() => setMobileView("questions")}
                >
                  <ClipboardList size={15} />{" "}
                  {stage === "review" || stage === "done"
                    ? "Answers"
                    : "Questions"}
                </button>
                <button
                  aria-pressed={mobileView === "preview"}
                  onClick={() => setMobileView("preview")}
                >
                  <Eye size={15} /> PDF preview
                </button>
              </div>
              {error && (
                <div className="error-banner" role="alert">
                  <AlertCircle size={18} />
                  <span>{error}</span>
                  <button
                    aria-label="Dismiss error"
                    onClick={() => setError("")}
                  >
                    <X size={16} />
                  </button>
                </div>
              )}
              <div className={`editor-layout mobile-${mobileView}`}>
                <section className="question-panel" aria-label="Form questions">
                  {stage === "map" ? (
                    <>
                      <div className="panel-heading">
                        <span>
                          <ClipboardList size={15} /> Check the questions
                        </span>
                        <span className="count-chip">
                          {questions.length} found
                        </span>
                      </div>
                      <div className="mapping-content">
                        <div className="mapping-intro">
                          <span className="success-icon">
                            <CheckCheck size={19} />
                          </span>
                          <div>
                            <h2>
                              {form.mode === "printed"
                                ? "We found your form’s questions."
                                : "We found your form’s fields."}
                            </h2>
                            <p>
                              Check each question against the PDF. You can
                              rename questions and adjust detected answer
                              positions before starting.
                            </p>
                          </div>
                        </div>
                        {questions.some((q) => q.needsReview) && (
                          <div className="notice">
                            <AlertCircle size={16} />
                            <p>
                              {form.mode === "printed"
                                ? "These questions were detected from printed text and checkboxes. Check their labels, choices, and highlighted answer areas. Signature and office-only sections are noted below."
                                : "Some labels come from internal field names. Please check them carefully; Blankbird hasn’t interpreted the surrounding instructions."}
                            </p>
                          </div>
                        )}
                        <div className="mapping-list">
                          {questions.map((q, i) => (
                            <div
                              className={`mapping-row ${active.id === q.id ? "active" : ""}`}
                              key={q.id}
                            >
                              <button
                                className="mapping-number"
                                aria-label={`Show question ${i + 1} in PDF`}
                                onClick={() => {
                                  setCurrent(i);
                                  setPage(q.locations[0].page);
                                }}
                              >
                                {String(i + 1).padStart(2, "0")}
                              </button>
                              <div>
                                {q.section && (
                                  <span className="question-section-label">
                                    {q.section}
                                  </span>
                                )}
                                <label
                                  className="sr-only"
                                  htmlFor={`label-${i}`}
                                >
                                  Question {i + 1} label
                                </label>
                                <input
                                  id={`label-${i}`}
                                  value={q.label}
                                  maxLength={300}
                                  onFocus={() => {
                                    setCurrent(i);
                                    setPage(q.locations[0].page);
                                  }}
                                  onChange={(e) =>
                                    setForm((f) =>
                                      f
                                        ? {
                                            ...f,
                                            questions: f.questions.map((x) =>
                                              x.id === q.id
                                                ? {
                                                    ...x,
                                                    label: e.target.value,
                                                  }
                                                : x,
                                            ),
                                          }
                                        : f,
                                    )
                                  }
                                />
                                <span>
                                  Page {q.locations[0].page} <i>·</i>{" "}
                                  {q.kind === "text"
                                    ? q.multiline
                                      ? "Long answer"
                                      : "Short answer"
                                    : q.kind === "checkbox"
                                      ? "Yes / No"
                                      : q.kind === "multiselect"
                                        ? "Multiple choice"
                                        : "Single choice"}
                                  {q.required && " · Required"}
                                  {q.needsReview &&
                                    (q.source === "printed"
                                      ? " · Check placement"
                                      : " · Check label")}
                                </span>
                                {q.source === "printed" && form.pageSizes && (
                                  <PlacementEditor
                                    key={q.id}
                                    question={q}
                                    pageSizes={form.pageSizes}
                                    onChange={updateQuestion}
                                    canRemove={questions.length > 1}
                                    onRemove={() => removeQuestion(q.id)}
                                    onPreview={(p) => {
                                      setCurrent(i);
                                      setPage(p);
                                      setMobileView("preview");
                                    }}
                                  />
                                )}
                              </div>
                              <PencilLine size={13} />
                            </div>
                          ))}
                        </div>
                        {form.pageSizes && (
                          <Button
                            className="add-question"
                            size="sm"
                            onClick={addQuestion}
                          >
                            <Plus size={14} /> Add a missing text question
                          </Button>
                        )}
                        {form.warnings.length > 0 && (
                          <details className="form-warnings">
                            <summary>
                              {form.warnings.length} field notes to review
                            </summary>
                            <ul>
                              {form.warnings.map((w) => (
                                <li key={w}>{w}</li>
                              ))}
                            </ul>
                          </details>
                        )}
                        <div className="notice subtle">
                          <CircleHelp size={16} />
                          <p>
                            Follow any instructions and conditional sections in
                            your original PDF. This version does not infer when
                            a section applies.
                          </p>
                        </div>
                      </div>
                      <div className="panel-bottom">
                        <span>All questions checked?</span>
                        <Button
                          variant="primary"
                          disabled={questions.some((q) => !q.label.trim())}
                          onClick={() => {
                            setStage("answer");
                            setCurrent(0);
                            setPage(questions[0].locations[0].page);
                            setMobileView("questions");
                          }}
                        >
                          Let’s begin <ArrowRight size={16} />
                        </Button>
                      </div>
                    </>
                  ) : stage === "answer" ? (
                    <>
                      <div className="panel-heading">
                        <span>
                          <Sparkles size={15} /> Your guided form
                        </span>
                        <span>
                          {answered} of {questions.length} answered
                        </span>
                      </div>
                      <div className="answer-progress">
                        <div
                          style={{
                            width: `${(answered / questions.length) * 100}%`,
                          }}
                        />
                      </div>
                      <div className="answer-content">
                        <div className="question-context">
                          <span className="question-index">
                            QUESTION {String(current + 1).padStart(2, "0")}{" "}
                            <span>
                              / {String(questions.length).padStart(2, "0")}
                            </span>
                          </span>
                          <span className="page-chip">
                            Page {active.locations[0].page}
                          </span>
                        </div>
                        {active.section && (
                          <p className="answer-section-label">
                            {active.section}
                          </p>
                        )}
                        <h2
                          tabIndex={-1}
                          ref={questionHeading}
                          className="question-title"
                        >
                          <label
                            htmlFor={
                              active.kind === "text" ||
                              active.kind === "dropdown"
                                ? "current-answer"
                                : undefined
                            }
                          >
                            {active.label}
                          </label>
                        </h2>
                        <div className="question-description">
                          {active.required ? (
                            <span className="required-label">
                              Required by this form
                            </span>
                          ) : (
                            <span>
                              {active.source === "printed"
                                ? "Follow the form’s instructions · Skip if not applicable"
                                : "Optional · Skip if it doesn’t apply"}
                            </span>
                          )}
                          {active.kind === "multiselect" && (
                            <span>Choose all that apply</span>
                          )}
                        </div>
                        {active.helpText && (
                          <div className="question-instructions">
                            <p>{active.helpText}</p>
                          </div>
                        )}
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!validateAnswers([active], answers)[active.id])
                              moveTo(current + 1);
                          }}
                        >
                          <QuestionInput
                            key={active.id}
                            question={active}
                            value={answers[active.id]}
                            onChange={changeAnswer}
                          />
                          {active.maxLength && (
                            <div className="character-count">
                              {typeof answers[active.id] === "string"
                                ? (answers[active.id] as string).length
                                : 0}{" "}
                              / {active.maxLength} characters
                            </div>
                          )}
                          {validateAnswers([active], answers)[active.id] && (
                            <p className="field-error" role="alert">
                              {validateAnswers([active], answers)[active.id]}
                            </p>
                          )}
                          <div className="question-card-footer">
                            <Button
                              variant="quiet"
                              onClick={() => moveTo(current + 1)}
                            >
                              Skip for now
                            </Button>
                            <Button
                              variant="primary"
                              type="submit"
                              disabled={
                                !!validateAnswers([active], answers)[active.id]
                              }
                            >
                              {current === questions.length - 1
                                ? "Review answers"
                                : "Continue"}{" "}
                              <ArrowRight size={16} />
                            </Button>
                          </div>
                        </form>
                        {possibleOverflow(active, answers[active.id]) && (
                          <div className="notice">
                            <AlertCircle size={16} />
                            <p>
                              This answer may be small or crowded in the PDF.
                              Check the preview and shorten it if needed.
                            </p>
                          </div>
                        )}
                        <div className="answer-helper">
                          <ShieldCheck size={14} /> Only your answers go into
                          your form.
                        </div>
                      </div>
                      <div className="question-navigation">
                        <Button
                          size="sm"
                          variant="quiet"
                          disabled={current === 0}
                          onClick={() => moveTo(current - 1)}
                        >
                          <ArrowLeft size={14} /> Previous
                        </Button>
                        <select
                          aria-label="Jump to question"
                          value={active.id}
                          onChange={(e) => selectQuestion(e.target.value)}
                        >
                          {questions.map((q, i) => (
                            <option key={q.id} value={q.id}>
                              {isAnswered(answers[q.id]) ? "✓ " : ""}
                              {i + 1}. {q.section ? `${q.section} — ` : ""}
                              {q.label}
                            </option>
                          ))}
                        </select>
                        <span>
                          {current + 1} / {questions.length}
                        </span>
                      </div>
                      <div className="session-note">
                        <LockKeyhole size={13} /> Answers stay here while this
                        page is open. Download before leaving.
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="panel-heading">
                        <span>
                          <FileCheck2 size={15} />{" "}
                          {stage === "done"
                            ? "Your completed form"
                            : "Review your answers"}
                        </span>
                        <span className="count-chip">
                          {answered} / {questions.length}
                        </span>
                      </div>
                      {stage === "done" ? (
                        <div className="done-content">
                          <div className="done-icon">
                            <CheckCheck size={28} />
                          </div>
                          <span className="eyebrow">NICELY DONE</span>
                          <h2>One less thing to do.</h2>
                          <p>
                            Your completed PDF is ready.
                            <br />
                            It keeps the original layout and editable fields.
                          </p>
                          <div className="completed-file">
                            <FileCheck2 size={24} />
                            <div>
                              <b>{outputName}</b>
                              <span>{form.pageCount} pages · PDF document</span>
                            </div>
                            <Check size={17} />
                          </div>
                          <Button
                            className="download-again"
                            variant="primary"
                            onClick={() =>
                              completed && download(completed, outputName)
                            }
                          >
                            Download again <ArrowDownToLine size={17} />
                          </Button>
                          <Button
                            variant="quiet"
                            onClick={() => {
                              setStage("review");
                              setReviewed(false);
                            }}
                          >
                            Back to answers <PencilLine size={14} />
                          </Button>
                          <div className="done-divider" />
                          <p className="done-note">
                            Blankbird doesn’t submit your form.
                            <br />
                            Send the downloaded PDF wherever it needs to go.
                          </p>
                          <Button onClick={() => setModal("reset")}>
                            <Plus size={15} /> Fill another form
                          </Button>
                        </div>
                      ) : (
                        <>
                          <div className="review-intro">
                            <h2>A quick look, then you’re done.</h2>
                            <p>
                              Check your answers and the PDF preview before
                              downloading.
                            </p>
                          </div>
                          {missing > 0 && (
                            <div className="notice review-notice">
                              <AlertCircle size={16} />
                              <p>
                                {missing} required{" "}
                                {missing === 1
                                  ? "answer needs"
                                  : "answers need"}{" "}
                                attention. Select a question below to finish it.
                              </p>
                            </div>
                          )}
                          {overflow.length > 0 && (
                            <div className="notice review-notice">
                              <Eye size={16} />
                              <p>
                                {overflow.length} long{" "}
                                {overflow.length === 1
                                  ? "answer may"
                                  : "answers may"}{" "}
                                look small or crowded. Check the PDF preview.
                              </p>
                            </div>
                          )}
                          {form.warnings.length > 0 &&
                            form.questions.some(
                              (q) => q.source === "printed",
                            ) && (
                              <div className="notice review-notice">
                                <CircleHelp size={16} />
                                <div>
                                  {form.warnings.map((w) => (
                                    <p key={w}>{w}</p>
                                  ))}
                                </div>
                              </div>
                            )}
                          <div className="review-list">
                            {questions.map((q) => (
                              <button
                                key={q.id}
                                className={`review-row ${validation[q.id] ? "needs-answer" : ""}`}
                                onClick={() => selectQuestion(q.id, true)}
                              >
                                <span
                                  className={`review-check ${isAnswered(answers[q.id]) ? "answered" : ""}`}
                                >
                                  {isAnswered(answers[q.id]) ? (
                                    <Check size={12} />
                                  ) : validation[q.id] ? (
                                    <AlertCircle size={13} />
                                  ) : (
                                    "–"
                                  )}
                                </span>
                                <span>
                                  <b>
                                    {q.section && (
                                      <span className="review-section-label">
                                        {q.section}
                                      </span>
                                    )}
                                    {q.label}
                                    {q.required && (
                                      <span className="required-asterisk">
                                        {" "}
                                        *
                                      </span>
                                    )}
                                  </b>
                                  <span>{answerText(answers[q.id])}</span>
                                  {validation[q.id] && (
                                    <small>{validation[q.id]}</small>
                                  )}
                                </span>
                                <PencilLine size={14} />
                              </button>
                            ))}
                          </div>
                          <div className="review-bottom">
                            <label className="review-confirm">
                              <input
                                type="checkbox"
                                checked={reviewed}
                                onChange={(e) => setReviewed(e.target.checked)}
                              />
                              <span>
                                I’ve checked my answers and the PDF preview.
                              </span>
                            </label>
                            {showErrors && !reviewed && (
                              <p className="field-error">
                                Please check the review box before downloading.
                              </p>
                            )}
                            <Button
                              variant="primary"
                              className="download-button"
                              disabled={busy || missing > 0}
                              onClick={() => void finish()}
                            >
                              {busy ? (
                                <LoaderCircle size={16} className="spin" />
                              ) : (
                                <ArrowDownToLine size={17} />
                              )}
                              {busy
                                ? "Preparing your PDF…"
                                : "Download filled PDF"}
                            </Button>
                            <span className="download-note">
                              Original layout. Editable PDF. All yours.
                            </span>
                          </div>
                        </>
                      )}
                    </>
                  )}
                </section>
                <div className="preview-column">
                  {previewError && (
                    <div className="error-banner" role="alert">
                      <AlertCircle size={16} />
                      <span>
                        {previewError} The preview shows the last successful
                        update.
                      </span>
                    </div>
                  )}
                  {previewBytes && (
                    <PdfPreview
                      bytes={previewBytes}
                      questions={questions}
                      activeId={
                        stage === "map" || stage === "answer"
                          ? active.id
                          : undefined
                      }
                      onSelect={(id) => selectQuestion(id, stage !== "map")}
                      page={page}
                      onPage={setPage}
                      updating={updating}
                    />
                  )}
                </div>
              </div>
              <footer className="editor-footer">
                <span>
                  <LockKeyhole size={12} /> Private session · Nothing stored on
                  a server
                </span>
                <button onClick={() => setModal("help")}>
                  Need a hand? <CircleHelp size={13} />
                </button>
              </footer>
            </>
          ) : null}
        </main>
      </div>
      {modal && (
        <Modal kind={modal} onClose={() => setModal(null)} onReset={reset} />
      )}
    </div>
  );
}
