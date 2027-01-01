"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

/* ------------------------------------------------------------------ */
/* Scroll reveal: translateY(34px) + blur(3px) -> clear, .75s          */
/* ------------------------------------------------------------------ */
export function Reveal({
  children,
  delay = "0s",
}: {
  children: ReactNode;
  delay?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(true);
      return;
    }
    const check = () => {
      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight + 160) setShown(true);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setShown(true);
      },
      { rootMargin: "0px 0px 160px 0px" },
    );
    observer.observe(node);
    check();
    const poll = setInterval(check, 350);
    return () => {
      observer.disconnect();
      clearInterval(poll);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`bb-reveal${shown ? " is-shown" : ""}`}
      style={{ "--d": delay } as CSSProperties}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stitched route: weaving stitch line + small plain rolling ball      */
/* ------------------------------------------------------------------ */
export function StitchRoute() {
  const svgRef = useRef<SVGSVGElement>(null);
  const guideRef = useRef<SVGPathElement>(null);
  const stitchRef = useRef<SVGPathElement>(null);
  const maskRef = useRef<SVGPathElement>(null);
  const ballRef = useRef<HTMLDivElement>(null);
  const knotsRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    const guide = guideRef.current;
    const stitch = stitchRef.current;
    const mask = maskRef.current;
    const ball = ballRef.current;
    const knots = knotsRef.current;
    const main = svg?.closest("main");
    if (!svg || !guide || !stitch || !mask || !ball || !knots || !main) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    let current = 0;
    let target = 0;
    let total = 0;
    let knotAt: number[] = [];

    const build = () => {
      const mainRect = main.getBoundingClientRect();
      const width = mainRect.width;
      const height = main.scrollHeight;
      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
      svg.style.height = `${height}px`;

      const anchors = ["old-way", "features", "how", "privacy", "faq", "closing"]
        .map((id) => document.getElementById(id))
        .filter((el): el is HTMLElement => Boolean(el))
        .map((el) => {
          const rect = el.getBoundingClientRect();
          return rect.top - mainRect.top + Math.min(rect.height / 2, 320);
        });

      const left = Math.max(34, width * 0.032);
      const right = width - left;
      const points: Array<[number, number]> = [[left, Math.max(520, anchors[0] - 520)]];
      anchors.forEach((y, i) => points.push([i % 2 === 0 ? left : right, y]));
      points.push([width / 2, height - 260]);

      const radius = 64;
      let d = `M ${points[0][0]} ${points[0][1]}`;
      for (let i = 1; i < points.length; i++) {
        const [x, y] = points[i];
        const [px, py] = points[i - 1];
        const midY = (py + y) / 2;
        const dir = Math.sign(x - px) || 1;
        d += ` L ${px} ${midY - radius} Q ${px} ${midY} ${px + dir * radius} ${midY}`;
        d += ` L ${x - dir * radius} ${midY} Q ${x} ${midY} ${x} ${midY + radius}`;
        d += ` L ${x} ${y}`;
      }
      guide.setAttribute("d", d);
      stitch.setAttribute("d", d);
      mask.setAttribute("d", d);
      total = stitch.getTotalLength();
      mask.style.strokeDasharray = `${total}`;
      // Knot positions: nearest path length for each anchor point.
      knotAt = points.slice(1, -1).map(([x, y]) => {
        let best = 0;
        let bestDist = Infinity;
        for (let len = 0; len <= total; len += 24) {
          const p = stitch.getPointAtLength(len);
          const dist = (p.x - x) ** 2 + (p.y - y) ** 2;
          if (dist < bestDist) { bestDist = dist; best = len; }
        }
        return best;
      });
      knots.innerHTML = points
        .slice(1, -1)
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" class="bb-knot" />`)
        .join("");
    };

    const onScroll = () => {
      const mainTop = main.getBoundingClientRect().top + window.scrollY;
      const focusY = window.scrollY + window.innerHeight * 0.52 - mainTop;
      let lo = 0;
      let hi = total;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (stitch.getPointAtLength(mid).y < focusY) lo = mid;
        else hi = mid;
      }
      target = Math.max(0, Math.min(total, (lo + hi) / 2));
    };

    const render = () => {
      mask.style.strokeDashoffset = `${total - current}`;
      const point = stitch.getPointAtLength(current);
      const radius = window.innerWidth <= 700 ? 5.5 : 7;
      const angle = ((point.x + point.y) / radius) * (180 / Math.PI);
      ball.style.transform =
        `translate(${point.x - radius}px, ${point.y - radius}px) rotate(${angle}deg)`;
      ball.style.opacity = current > 4 ? "1" : "0";
      Array.from(knots.children).forEach((knot, i) => {
        knot.classList.toggle("is-tied", current >= (knotAt[i] ?? Infinity) - 6);
      });
    };

    const tick = () => {
      current += (target - current) * 0.12;
      if (Math.abs(target - current) < 0.4) current = target;
      render();
      raf = requestAnimationFrame(tick);
    };

    build();
    if (reduced) {
      current = total;
      target = total;
      render();
      ball.style.opacity = "1";
      return;
    }
    onScroll();
    current = target;
    raf = requestAnimationFrame(tick);

    const rebuild = () => { build(); onScroll(); };
    window.addEventListener("resize", rebuild);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("load", rebuild);
    document.fonts?.ready.then(rebuild).catch(() => undefined);
    const late = setTimeout(rebuild, 900);
    const faq = document.getElementById("faq");
    const onFaq = () => setTimeout(rebuild, 520);
    faq?.addEventListener("click", onFaq);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(late);
      window.removeEventListener("resize", rebuild);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("load", rebuild);
      faq?.removeEventListener("click", onFaq);
    };
  }, []);

  return (
    <div className="bb-stitch-route" aria-hidden>
      <svg ref={svgRef} preserveAspectRatio="none">
        <defs>
          <mask id="bb-stitch-mask">
            <path ref={maskRef} fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" />
          </mask>
        </defs>
        <path ref={guideRef} className="bb-stitch-guide" fill="none" />
        <path ref={stitchRef} className="bb-stitch-line" fill="none" mask="url(#bb-stitch-mask)" />
        <g ref={knotsRef} />
      </svg>
      <div ref={ballRef} className="bb-stitch-ball" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Live demo                                                           */
/* ------------------------------------------------------------------ */
const fields = [
  { label: "Full name", prompt: "What's your full name?", sample: "Alex Morgan" },
  { label: "Email", prompt: "What's your email?", sample: "alex@example.com" },
  { label: "Phone", prompt: "What's your phone number?", sample: "07123 456789" },
] as const;

export default function Demo() {
  const sectionRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>(["", "", ""]);
  const [mode, setMode] = useState<"auto" | "manual" | "paused">("auto");
  const [leaving, setLeaving] = useState(false);
  const [shake, setShake] = useState(0);
  const [started, setStarted] = useState(false);
  const done = index >= fields.length;
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced.current) {
      setAnswers(fields.map((f) => f.sample));
      setIndex(fields.length);
      setMode("paused");
      return;
    }
    const node = sectionRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setStarted(true);
      },
      { threshold: 0.25 },
    );
    observer.observe(node);
    const fallback = setTimeout(() => setStarted(true), 2500);
    return () => {
      observer.disconnect();
      clearTimeout(fallback);
    };
  }, []);

  const advance = useCallback((next: number) => {
    setLeaving(true);
    setTimeout(() => {
      setIndex(next);
      setLeaving(false);
    }, 260);
  }, []);

  useEffect(() => {
    if (!started || mode !== "auto") return;
    if (done) {
      const timer = setTimeout(() => {
        setAnswers(["", "", ""]);
        setIndex(0);
      }, 3600);
      return () => clearTimeout(timer);
    }
    const target = fields[index].sample;
    const current = answers[index];
    let timer: ReturnType<typeof setTimeout>;
    if (current.length < target.length) {
      timer = setTimeout(
        () => {
          setAnswers((prev) =>
            prev.map((v, i) => (i === index ? target.slice(0, current.length + 1) : v)),
          );
        },
        52 + Math.random() * 68,
      );
    } else {
      timer = setTimeout(() => advance(index + 1), 820 + 420);
    }
    return () => clearTimeout(timer);
  }, [started, mode, answers, index, done, advance]);

  function restart(autoplay: boolean) {
    setAnswers(["", "", ""]);
    setIndex(0);
    setStarted(true);
    setMode(autoplay ? "auto" : "manual");
  }

  function next() {
    if (!done && !answers[index].trim()) {
      setShake((value) => value + 1);
      inputRef.current?.focus();
      return;
    }
    setMode("manual");
    advance(index + 1);
  }

  return (
    <section className="bb-stage" aria-label="Interactive Blankbird demo" ref={sectionRef}>
      <div className="bb-window">
        <div className="bb-window-bar">
          <span className="bb-traffic" aria-hidden><i /><i /><i /></span>
          <span className="bb-window-url">blankbird — community membership form</span>
          <span className="bb-live"><span className="bb-pulse-dot" aria-hidden /> LIVE DEMO</span>
          <button
            type="button"
            className="bb-demo-toggle"
            onClick={() => {
              if (done) restart(true);
              else setMode(mode === "paused" ? "auto" : "paused");
            }}
          >
            {done ? "Replay" : mode === "paused" ? "Resume" : "Pause"}
          </button>
        </div>
        <div className="bb-window-body">
          <aside className="bb-window-side" aria-hidden>
            {["Upload your form", "Check the questions", "Answer at your pace", "Review & download"].map(
              (step, i) => (
                <span key={step} className={i === 2 ? "is-active" : i < 2 ? "is-done" : ""}>
                  <i>{i < 2 ? "✓" : i + 1}</i>
                  {step}
                </span>
              ),
            )}
            <p>Your form. Your business. Files stay on your device.</p>
          </aside>

          <form
            className="bb-demo-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (!done) next();
            }}
          >
            <span aria-live="polite" className="bb-demo-count">
              {done ? "Demo complete" : `Question ${index + 1} of ${fields.length}`}
            </span>
            <div className="bb-progress" aria-hidden>
              <i style={{ width: `${done ? 100 : (index / fields.length) * 100 + (answers[index].length / fields[index].sample.length) * (100 / fields.length)}%` }} />
            </div>
            <div className={`bb-question${leaving ? " is-leaving" : ""}`} key={index}>
              {done ? (
                <>
                  <svg className="bb-done-check" viewBox="0 0 52 52" aria-hidden>
                    <circle cx="26" cy="26" r="24" />
                    <path d="M15 27l7.5 7.5L37 19" />
                  </svg>
                  <h3>Paperwork, done.</h3>
                  <p>That is the whole loop — no printer anywhere. Try it with a real form.</p>
                </>
              ) : (
                <label>
                  {fields[index].prompt}
                  <input
                    ref={inputRef}
                    key={`${index}-${shake}`}
                    className={shake ? "bb-shake" : undefined}
                    maxLength={48}
                    value={answers[index]}
                    placeholder="Type to take over"
                    onChange={(e) => {
                      setMode("manual");
                      setAnswers(answers.map((v, i) => (i === index ? e.target.value : v)));
                    }}
                  />
                </label>
              )}
            </div>
            <div className="bb-demo-controls">
              <button type="button" className="bb-ghost-btn" onClick={() => restart(false)}>
                Try it yourself
              </button>
              {done ? (
                <a href="/fill?sample=1" className="bb-action bb-action-small">
                  Try the sample →
                </a>
              ) : (
                <>
                  <button
                    type="button"
                    className="bb-ghost-btn"
                    disabled={!index}
                    onClick={() => {
                      setMode("manual");
                      advance(index - 1);
                    }}
                  >
                    ← Back
                  </button>
                  <button className="bb-action bb-action-small">
                    {index === fields.length - 1 ? "Finish" : "Next"} →
                  </button>
                </>
              )}
            </div>
          </form>

          <div className="bb-paper" aria-hidden>
            <article>
              <h3><span className="bb-pdf-badge">PDF</span> Membership application</h3>
              {fields.map((field, i) => (
                <div key={field.label} className={!done && index === i ? "is-current" : ""}>
                  <strong>{field.label}</strong>
                  <span>
                    {answers[i]}
                    {!done && index === i && <i className="bb-caret" />}
                  </span>
                </div>
              ))}
              <div className="bb-paper-sign">
                <strong>Signature</strong>
                <span>Left blank for you</span>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* The old way                                                         */
/* ------------------------------------------------------------------ */
const loop = [
  { label: "Print", icon: "M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z", r: "-2deg" },
  { label: "Write", icon: "M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z", r: "1.5deg" },
  { label: "Scan", icon: "M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M3 12h18", r: "-1deg" },
  { label: "Send", icon: "m22 2-7 20-4-9-9-4Z M22 2 11 13", r: "2deg" },
] as const;

export function OldWay() {
  const ref = useRef<HTMLElement>(null);
  const [run, setRun] = useState(0);
  const [struck, setStruck] = useState(false);
  const [answer, setAnswer] = useState(false);

  const play = useCallback(() => {
    setStruck(false);
    setAnswer(false);
    setRun((value) => value + 1);
    setTimeout(() => setStruck(true), 1500);
    setTimeout(() => setAnswer(true), 2150);
  }, []);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRun(1);
      setStruck(true);
      setAnswer(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          play();
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [play]);

  return (
    <section id="old-way" className="bb-oldway" ref={ref}>
      <Reveal>
        <p className="bb-eyebrow bb-eyebrow-dark">The old way</p>
        <h2>You know this loop. <em>Skip it.</em></h2>
        <p className="bb-section-copy">
          A form lands in your inbox, it won&rsquo;t accept typing, and suddenly
          you&rsquo;re hunting for a printer. Blankbird cuts the whole loop out.
        </p>
      </Reveal>

      <div className={`bb-loop${struck ? " is-struck" : ""}`} key={run} data-playing={run > 0}>
        {loop.map(({ label, icon, r }, i) => (
          <span key={label} className="bb-loop-item">
            <span
              className="bb-chip"
              style={{ "--d": `${i * 0.2}s`, "--r": r, "--sd": `${i * 0.12}s` } as CSSProperties}
            >
              <svg viewBox="0 0 24 24" aria-hidden><path d={icon} /></svg>
              {label}
            </span>
            {i < loop.length - 1 && <span className="bb-loop-arrow" aria-hidden>→</span>}
          </span>
        ))}
      </div>

      <div className="bb-loop-end">
        <span className={`bb-loop-pill${answer ? " is-in" : ""}`}>
          ✓ With Blankbird: just answer.
        </span>
        <button type="button" className="bb-replay" onClick={play}>
          <span aria-hidden>↻</span> Replay that
        </button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Feature mosaic                                                      */
/* ------------------------------------------------------------------ */
const tiles = [
  {
    title: "Drop it in",
    body: "Drag in a fillable or printed PDF. Blankbird reads it in your browser — nothing is uploaded, ever.",
    tone: "green",
    scene: (
      <span className="bb-scene bb-scene-drop">
        <span className="bb-dropzone"><i className="bb-drop-arrow">↓</i></span>
        <span className="bb-scene-doc">APPLICATION.PDF</span>
      </span>
    ),
  },
  {
    title: "Meet your questions",
    body: "The form becomes a short list of plain questions. Check the labels, fix anything that looks off, then start answering.",
    tone: "orange",
    scene: (
      <span className="bb-scene bb-scene-stack">
        <span className="bb-q-card back" /><span className="bb-q-card mid" />
        <span className="bb-q-card front">What&rsquo;s your full name?</span>
        <span className="bb-q-badge">?</span>
      </span>
    ),
  },
  {
    title: "One question at a time",
    body: "No field hunt, no squinting at tiny boxes. Blankbird asks, you answer, it moves on.",
    tone: "cream",
    scene: (
      <span className="bb-scene bb-scene-single">
        <span className="bb-q-card front">
          Where do you live?
          <span className="bb-answer-pill">London</span>
          <span className="bb-q-dots"><i className="on" /><i className="on" /><i /></span>
        </span>
      </span>
    ),
  },
  {
    title: "Answers land where they belong",
    body: "Every answer is placed on the original layout, and you can check the mapping before you download.",
    tone: "sage",
    scene: (
      <span className="bb-scene bb-scene-pins">
        <span className="bb-scene-doc tall">
          <i className="bb-dc-line w80" /><i className="bb-dc-line w60" /><i className="bb-dc-line w70" />
        </span>
        <span className="bb-pin-check">✓</span>
        <span className="bb-pin-check orange">✓</span>
      </span>
    ),
  },
  {
    title: "Review & download",
    body: "See the finished form, then download a completed PDF that stays editable. You send it yourself — Blankbird never submits for you.",
    tone: "charcoal",
    scene: (
      <span className="bb-scene bb-scene-review">
        <span className="bb-scene-doc tall">
          <span className="bb-big-check">✓</span>
          <span className="bb-download-pill">Download PDF</span>
        </span>
      </span>
    ),
  },
  {
    title: "Private by design",
    body: "Your PDF is processed in your browser's memory. No upload, no server copy, no account, no tracking of your answers.",
    tone: "peach",
    scene: (
      <span className="bb-scene bb-scene-browser">
        <span className="bb-mini-browser">
          <span className="bb-mini-bar"><i /><i /><i /></span>
          <span className="bb-shield-ring">
            <svg viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z" /><path d="m9 12 2 2 4-4" /></svg>
          </span>
        </span>
      </span>
    ),
  },
] as const;

export function Mosaic() {
  const [active, setActive] = useState<number | null>(1);

  return (
    <div className="bb-mosaic">
      {tiles.map(({ title, body, tone, scene }, i) => (
        <button
          key={title}
          type="button"
          className={`bb-tile bb-tile-${tone}`}
          aria-expanded={active === i}
          onClick={() => setActive(active === i ? null : i)}
          onMouseEnter={() => {
            if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) setActive(i);
          }}
          onFocus={() => setActive(i)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setActive(null);
          }}
        >
          <span className="bb-tile-face">
            {scene}
            <span className="bb-tile-foot">
              <strong>{title}</strong>
              <span className="bb-tile-plus" aria-hidden>+</span>
            </span>
          </span>
          <span className="bb-tile-detail" aria-hidden={active !== i}>
            <span>{body}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* FAQ accordion                                                       */
/* ------------------------------------------------------------------ */
export function Faq({ items }: { items: ReadonlyArray<readonly [string, string]> }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="bb-faq-list">
      {items.map(([title, body], i) => (
        <div key={title} className={`bb-faq-item${open === i ? " is-open" : ""}`}>
          <button
            type="button"
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? null : i)}
          >
            {title}
            <span aria-hidden>+</span>
          </button>
          <div className="bb-faq-panel">
            <div><p>{body}</p></div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Button micro-interactions: ripple + gentle magnetic pull            */
/* ------------------------------------------------------------------ */
export function MicroInteractions() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.querySelector(".bb-home");
    if (!root) return;

    const onPointerDown = (event: Event) => {
      const e = event as PointerEvent;
      const target = (e.target as HTMLElement).closest<HTMLElement>(
        ".bb-action, .bb-ghost-btn, .bb-demo-toggle, .bb-nav-pill a",
      );
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const ripple = document.createElement("span");
      ripple.className = "bb-ripple";
      const size = Math.max(rect.width, rect.height) * 2;
      ripple.style.width = ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      target.appendChild(ripple);
      setTimeout(() => ripple.remove(), 650);
    };

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const magnets = fine
      ? Array.from(root.querySelectorAll<HTMLElement>(".bb-hero-ctas .bb-action, .bb-closing .bb-action"))
      : [];
    const cleanups = magnets.map((el) => {
      const move = (e: PointerEvent) => {
        const rect = el.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        el.style.transform = `translate(${x * 8}px, ${y * 6 - 2}px)`;
      };
      const leave = () => { el.style.transform = ""; };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerleave", leave);
      return () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerleave", leave);
      };
    });

    root.addEventListener("pointerdown", onPointerDown);
    return () => {
      root.removeEventListener("pointerdown", onPointerDown);
      cleanups.forEach((fn) => fn());
    };
  }, []);
  return null;
}
