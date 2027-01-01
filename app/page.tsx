import Demo, { Faq, MicroInteractions, Mosaic, OldWay, Reveal, StitchRoute } from "./Demo";
import "./landing.css";

const steps = [
  ["01", "Drop it in", "Choose a fillable or printed PDF. Blankbird reads the form and finds the questions — right in your browser."],
  ["02", "Answer, one at a time", "Check the questions, fix any label that looks off, then answer at your own pace. No hunting for fields."],
  ["03", "Review & download", "See every answer on the original layout, then download a completed PDF that stays editable. You send it yourself."],
] as const;

const limits = [
  ["Image-only scans", "A photo or scan with no readable text still needs OCR first. Blankbird won't guess at pixels."],
  ["XFA forms", "LiveCycle/XFA PDFs use a different engine and aren't supported yet."],
  ["Password-protected", "Locked files stay locked. Remove the password first, then drop the form in."],
  ["Already signed", "Digitally signed PDFs are left untouched so the signature stays valid."],
] as const;

const faqs = [
  ["Is Blankbird free?", "Yes. You can fill out and download a PDF without creating an account."],
  ["Which PDFs can I use?", "Fillable PDFs and printed forms with readable text, up to 20 MB, 100 pages and 500 questions. Image-only scans, XFA forms, password-protected files and already-signed PDFs aren't supported."],
  ["Is my form uploaded anywhere?", "No. Your PDF is processed in your browser's memory and never leaves your device. There's no account, no server copy and no tracking of your answers. Download your copy before closing the tab — drafts aren't saved."],
  ["Can I sign my form?", "Blankbird leaves signature and office-only sections blank. Download the completed PDF and sign it with your usual signing tool."],
  ["Can I try it without a PDF?", "Yes — open the sample form and run through the full workflow with a made-up membership application. No file needed."],
] as const;

const strip = [
  "Application Form", "Just answer.", "PDF", "What's your full name?",
  "Done.", "Review", "No printer.", "Signature",
] as const;

export default function Landing() {
  return (
    <main className="bb-home" id="bb-top">
      <StitchRoute />
      <MicroInteractions />
      <div className="bb-shell">
        <header className="bb-nav">
          <a className="bb-logo" href="/" aria-label="Blankbird home">
            <span className="bb-logo-mark" aria-hidden><i /><i /><i /></span>
            blankbird<span className="bb-dot">.</span>
          </a>
          <nav className="bb-nav-pill" aria-label="Landing page">
            <a href="#old-way">The old way</a>
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
            <a href="#privacy">Privacy</a>
            <a href="#faq">FAQ</a>
          </nav>
          <a href="/fill" className="bb-action bb-action-small">Open app ↗</a>
        </header>

        <section className="bb-hero">
          <div className="bb-dc bb-dc-form" aria-hidden>
            <strong>APPLICATION FORM</strong>
            <span className="bb-dc-line w80" /><span className="bb-dc-line w60" />
            <span className="bb-dc-line w70" /><span className="bb-dc-line w45" />
            <em>Full name</em>
          </div>
          <div className="bb-dc bb-dc-pdf" aria-hidden>
            <span className="bb-pdf-badge">PDF</span> application.pdf
          </div>
          <div className="bb-dc bb-dc-check" aria-hidden>
            <svg viewBox="0 0 24 24"><path d="M4 12.5 9.5 18 20 6.5" /></svg>
          </div>
          <div className="bb-dc bb-dc-question" aria-hidden>
            What&rsquo;s your full name?
          </div>

          <p className="bb-eyebrow rise" style={{ "--d": ".05s" } as React.CSSProperties}>
            <span className="bb-pulse-dot" aria-hidden /> PDF forms, minus the printer
          </p>
          <h1 className="rise" style={{ "--d": ".16s" } as React.CSSProperties}>
            A little less <em>paperwork.</em>
          </h1>
          <p className="bb-hero-copy rise" style={{ "--d": ".30s" } as React.CSSProperties}>
            Your form becomes simple questions. Your answers go right where
            they belong — and your PDF never leaves this browser.
          </p>
          <div className="bb-hero-ctas rise" style={{ "--d": ".44s" } as React.CSSProperties}>
            <a className="bb-action" href="/fill">Fill a PDF for free →</a>
            <a className="bb-action bb-action-ghost" href="/fill?sample=1">Try a sample form</a>
          </div>
          <small className="rise" style={{ "--d": ".58s" } as React.CSSProperties}>
            Fillable &amp; printed PDFs · Up to 20 MB · No sign-up
          </small>
        </section>

        <Demo />
        <p className="bb-demo-caption">Live demo — watch it answer, or click in and type to take over.</p>

        <OldWay />

        <section className="bb-section" id="features" aria-labelledby="bb-why">
          <Reveal>
            <span className="bb-dc-pin" aria-hidden>✎</span>
            <p className="bb-eyebrow bb-eyebrow-dark">Why Blankbird</p>
            <h2 id="bb-why">Built for the forms <em>that fight back.</em></h2>
            <p className="bb-section-copy">Hover or tap a tile — every claim here is one the app actually keeps.</p>
          </Reveal>
          <Mosaic />
        </section>

        <section id="how" className="bb-section">
          <Reveal>
            <p className="bb-eyebrow bb-eyebrow-dark">How it works</p>
            <h2>From blank to <em>finished.</em></h2>
          </Reveal>
          <div className="bb-steps">
            {steps.map(([no, title, body], i) => (
              <Reveal key={title} delay={`${i * 0.12}s`}>
                <article>
                  <span className="bb-step-no">{no}</span>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="privacy" className="bb-privacy">
          <Reveal>
            <div>
              <p className="bb-eyebrow">Privacy</p>
              <h2>Your form. <em>Your business.</em></h2>
              <p>
                Files stay on your device. No uploads to a server, no account,
                no copy kept anywhere. Private by design — not by promise.
              </p>
              <a className="bb-action" href="/fill">Fill a PDF privately →</a>
            </div>
          </Reveal>
          <Reveal delay=".12s">
            <aside aria-label="What forms work">
              <h3>What forms work?</h3>
              <ul>
                <li>Fillable PDFs with real fields</li>
                <li>Printed forms with readable text</li>
                <li>Up to 20 MB · 100 pages · 500 questions</li>
                <li>Signature sections left blank for you</li>
              </ul>
              <p>Download your copy before closing the tab — drafts aren&rsquo;t saved.</p>
            </aside>
          </Reveal>
        </section>

        <section className="bb-limits">
          <Reveal>
            <p className="bb-eyebrow bb-eyebrow-dark">Honest about the rest</p>
            <h2>What Blankbird <em>won&rsquo;t</em> do.</h2>
            <p className="bb-limits-quote">
              &ldquo;If a form can&rsquo;t be read properly, we&rsquo;d rather tell you
              than fill it in wrong.&rdquo;
            </p>
          </Reveal>
          <div className="bb-limit-grid">
            {limits.map(([title, body], i) => (
              <Reveal key={title} delay={`${i * 0.1}s`}>
                <article className="bb-limit-card">
                  <span aria-hidden>{["▦", "⧉", "⚿", "✒"][i]}</span>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="bb-section bb-faq" id="faq">
          <Reveal>
            <div>
              <p className="bb-eyebrow bb-eyebrow-dark">FAQ</p>
              <h2>Questions<em>?</em></h2>
              <p className="bb-section-copy">
                Still unsure? The sample form takes a minute and needs no file.
              </p>
              <a className="bb-action bb-action-dark" href="/fill?sample=1">Try the sample →</a>
            </div>
          </Reveal>
          <Faq items={faqs} />
        </section>

        <section className="bb-closing" id="closing">
          <Reveal>
            <h2>Paperwork, <em>done.</em></h2>
            <p>No printer. No scanning it back. Just answer the questions.</p>
            <a className="bb-action" href="/fill">Fill a PDF for free →</a>
          </Reveal>
        </section>

        <footer className="bb-footer">
          <a className="bb-logo" href="/">
            <span className="bb-logo-mark" aria-hidden><i /><i /><i /></span>
            blankbird<span className="bb-dot">.</span>
          </a>
          <p>Your PDF never leaves this browser.</p>
          <nav aria-label="Footer">
            <a href="/fill">Open app</a>
            <a href="/fill?sample=1">Sample form</a>
            <a href="#faq">FAQ</a>
          </nav>
        </footer>
        <div className="bb-footer-strip" aria-hidden>
          {strip.map((label, i) => (
            <span
              key={label}
              className={`bb-strip-card tone-${i % 4}`}
              style={{ "--r": `${[-4, 3, -2, 4, -3, 2, -4, 3][i]}deg` } as React.CSSProperties}
            >
              {label === "Done." ? "✓ Done." : label}
            </span>
          ))}
        </div>
      </div>
    </main>
  );
}
