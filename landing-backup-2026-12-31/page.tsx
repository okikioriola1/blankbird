import { ArrowRight, ArrowUpRight, FileCheck2, MessagesSquare, ScanText, LockKeyhole, Plus } from "lucide-react";
import Demo from "./Demo";
import "./landing.css";

const steps = [
  [ScanText, "Skip the field hunt", "Choose a PDF. Blankbird finds the questions and shows you where each answer will go."],
  [MessagesSquare, "Focus on one answer", "Check the labels, adjust any misplaced fields and answer at your own pace."],
  [FileCheck2, "Keep an editable copy", "Review your answers on the original layout and download a PDF you can still edit."],
] as const;
const questions = [
  ["Is Blankbird free?", "Yes. You can fill out and download a PDF without creating an account."],
  ["Which PDFs can I use?", "Use a fillable PDF or a printed form with selectable text and recognizable blanks. Files can be up to 20 MB, 100 pages and 500 supported questions. Image-only scans, XFA forms, password-protected files and digitally signed PDFs aren’t supported."],
  ["Can I sign my form?", "Blankbird leaves signature fields blank. Download the completed PDF and sign it with a signing tool."],
  ["Can I try it without a PDF?", "Yes. Open the app and choose a sample form to try the full workflow."],
];

function Start() {
  return <a className="bb-action" href="/fill">Fill a PDF for free <ArrowRight/></a>;
}

export default function Landing() {
  return <main className="bb-home">
    <header>
      <a className="bb-logo" href="/">blankbird.</a>
      <nav><a href="#how">How it works</a><a href="#privacy">Privacy</a><a href="#faq">FAQ</a></nav>
      <a href="/fill" className="bb-action">Open app <ArrowUpRight size={18}/></a>
    </header>
    <section className="bb-hero">
      {["pdf","plane","pencil","stamp"].map(id=><span key={id} aria-hidden className={"bb-art bb-"+id}/>)}
      <h1>Fill out a PDF <em>one question at a time.</em></h1>
      <p>Blankbird turns forms into simple questions. Answer them in your browser and download a completed PDF.</p>
      <Start/>
      <small>No sign-up. Your file stays on your device.</small>
    </section>
    <Demo/>
    <section id="how" className="bb-section">
      <h2>From blank to <em>finished.</em></h2>
      <div className="bb-steps">{steps.map(([Icon,title,body])=><article key={title}><Icon size={30} strokeWidth={1.5}/><h3>{title}</h3><p>{body}</p></article>)}</div>
    </section>
    <section id="privacy" className="bb-section">
      <LockKeyhole size={34} strokeWidth={1.5}/>
      <h2>Your form stays <em>yours.</em></h2>
      <p>Blankbird processes your PDF in this browser. Your document and answers stay on your device. Download your copy before closing or refreshing the tab, as drafts aren’t saved.</p>
    </section>
    <section className="bb-section" id="faq">
      <h2>Questions<em>?</em></h2>
      {questions.map(([title,body])=><details key={title}><summary>{title}<Plus/></summary><p>{body}</p></details>)}
    </section>
    <footer><h2>A little less <em>paperwork.</em></h2><Start/></footer>
  </main>;
}
