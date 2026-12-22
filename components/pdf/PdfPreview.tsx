"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Scan,
  Eye,
  LoaderCircle,
} from "lucide-react";
import type { Question } from "@/lib/types";
import { Button } from "@/components/atoms/Button";

type Props = {
  bytes: Uint8Array;
  questions: Question[];
  activeId?: string;
  onSelect: (id: string) => void;
  page: number;
  onPage: (page: number) => void;
  updating?: boolean;
};
export default function PdfPreview({
  bytes,
  questions,
  activeId,
  onSelect,
  page,
  onPage,
  updating,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [width, setWidth] = useState(500);
  const [zoom, setZoom] = useState(1);
  const [dimensions, setDimensions] = useState({ width: 1, height: 1 });
  const [rects, setRects] = useState<
    { id: string; label: string; x: number; y: number; w: number; h: number }[]
  >([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    let loaded: PDFDocumentProxy | undefined;
    let task:
      ReturnType<(typeof import("pdfjs-dist"))["getDocument"]> | undefined;
    setError("");
    setDocument(null);
    (async () => {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      task = pdfjs.getDocument({
        data: bytes.slice(),
        standardFontDataUrl: "/pdf-fonts/",
        cMapUrl: "/cmaps/",
        cMapPacked: true,
      });
      loaded = await task.promise;
      if (!cancelled) setDocument(loaded);
      else await loaded.destroy();
    })().catch(() => {
      if (!cancelled) {
        setError(
          "The preview could not be rendered. Try uploading the PDF again.",
        );
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
      if (loaded) void loaded.destroy();
      else if (task) void task.destroy();
    };
  }, [bytes]);
  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(([e]) =>
      setWidth(Math.max(200, e.contentRect.width - 48)),
    );
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!document) return;
    let cancelled = false;
    let task:
      | ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]>
      | undefined;
    setLoading(true);
    setError("");
    (async () => {
      const p = await document.getPage(Math.min(page, document.numPages));
      if (cancelled || !canvas.current) return;
      const base = p.getViewport({ scale: 1 });
      const view = p.getViewport({
        scale: (Math.min(width, 740) / base.width) * zoom,
      });
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const visibleCanvas = canvas.current;
      const target = window.document.createElement("canvas");
      target.width = Math.floor(view.width * ratio);
      target.height = Math.floor(view.height * ratio);
      visibleCanvas.style.width = `${view.width}px`;
      visibleCanvas.style.height = `${view.height}px`;
      setDimensions({ width: view.width, height: view.height });
      setRects(
        questions.flatMap((q) =>
          q.locations
            .filter((l) => l.page === page)
            .map((l) => {
              const [x1, y1, x2, y2] = view.convertToViewportRectangle(l.rect);
              return {
                id: q.id,
                label: q.label,
                x: Math.min(x1, x2),
                y: Math.min(y1, y2),
                w: Math.abs(x2 - x1),
                h: Math.abs(y2 - y1),
              };
            }),
        ),
      );
      task = p.render({
        canvas: target,
        viewport: view,
        transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0],
      });
      await task.promise;
      if (!cancelled) {
        visibleCanvas.width = target.width;
        visibleCanvas.height = target.height;
        visibleCanvas.getContext("2d")?.drawImage(target, 0, 0);
        setLoading(false);
      }
    })().catch((e) => {
      if (!cancelled && e?.name !== "RenderingCancelledException") {
        setError("This page could not be displayed.");
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [document, page, width, zoom, questions]);
  return (
    <section className="pdf-panel" aria-label="PDF preview">
      <div className="panel-heading">
        <span>
          <Eye size={15} /> Your document
        </span>
        <span className="live-status">
          {updating ? (
            <>
              <LoaderCircle size={12} className="spin" /> Updating
            </>
          ) : (
            <>
              <i /> Live preview
            </>
          )}
        </span>
      </div>
      <div className="pdf-toolbar">
        <div className="toolbar-group">
          <Button
            size="sm"
            variant="quiet"
            aria-label="Previous PDF page"
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
          >
            <ChevronLeft size={16} />
          </Button>
          <span>
            Page {page}{" "}
            <span className="muted">of {document?.numPages ?? "…"}</span>
          </span>
          <Button
            size="sm"
            variant="quiet"
            aria-label="Next PDF page"
            disabled={!document || page >= document.numPages}
            onClick={() => onPage(page + 1)}
          >
            <ChevronRight size={16} />
          </Button>
        </div>
        <div className="toolbar-group">
          <Button
            size="sm"
            variant="quiet"
            aria-label="Zoom out"
            disabled={zoom <= 0.75}
            onClick={() => setZoom((z) => z - 0.25)}
          >
            <Minus size={15} />
          </Button>
          <span>{Math.round(zoom * 100)}%</span>
          <Button
            size="sm"
            variant="quiet"
            aria-label="Zoom in"
            disabled={zoom >= 2}
            onClick={() => setZoom((z) => z + 0.25)}
          >
            <Plus size={15} />
          </Button>
          <Button
            size="sm"
            variant="quiet"
            aria-label="Fit page width"
            onClick={() => setZoom(1)}
          >
            <Scan size={15} />
          </Button>
        </div>
      </div>
      <div className="pdf-scroll" ref={container}>
        {error ? (
          <p className="preview-error" role="alert">
            {error}
          </p>
        ) : (
          <div
            className="pdf-paper"
            style={{ width: dimensions.width, height: dimensions.height }}
            aria-busy={loading}
          >
            <canvas
              ref={canvas}
              aria-label={`PDF page ${page}. Form fields are available as buttons.`}
            />
            <div className="pdf-highlights">
              {rects.map((r, i) => (
                <button
                  key={`${r.id}-${i}`}
                  type="button"
                  className={`pdf-field ${activeId === r.id ? "active" : ""}`}
                  aria-label={`Go to question: ${r.label}`}
                  title={r.label}
                  onClick={() => onSelect(r.id)}
                  style={{ left: r.x, top: r.y, width: r.w, height: r.h }}
                />
              ))}
            </div>
          </div>
        )}
        {loading && !error && (
          <div className="preview-loading">
            <LoaderCircle size={18} className="spin" />
            <span>Preparing preview…</span>
          </div>
        )}
      </div>
      <div className="preview-note">
        <span className="highlight-key" /> Click a field to jump to its
        question.
      </div>
    </section>
  );
}
