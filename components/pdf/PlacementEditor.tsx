"use client";
import { useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Minus,
  Plus,
  Scan,
  Trash2,
} from "lucide-react";
import type { FormDocument, Question, FieldLocation } from "@/lib/types";
import { Button } from "@/components/atoms/Button";

type Props = {
  question: Question;
  pageSizes: NonNullable<FormDocument["pageSizes"]>;
  onChange: (q: Question) => void;
  onRemove: () => void;
  canRemove: boolean;
  onPreview: (page: number) => void;
};
export default function PlacementEditor({
  question: q,
  pageSizes,
  onChange,
  onRemove,
  canRemove,
  onPreview,
}: Props) {
  const [selected, setSelected] = useState(0);
  const index = Math.min(selected, q.locations.length - 1);
  const location = q.locations[index];
  if (!location) return null;
  const size = pageSizes[location.page - 1];
  const update = (patch: Partial<FieldLocation>) =>
    onChange({
      ...q,
      locations: q.locations.map((l, i) =>
        i === index ? { ...l, ...patch } : l,
      ),
    });
  const changeRect = (dx: number, dy: number, dw = 0, dh = 0) => {
    const [x1, y1, x2, y2] = location.rect;
    const w = Math.min(size.width, Math.max(4, x2 - x1 + dw)),
      h = Math.min(size.height, Math.max(4, y2 - y1 + dh));
    const x = Math.max(0, Math.min(size.width - w, x1 + dx)),
      y = Math.max(0, Math.min(size.height - h, y1 + dy));
    update({ rect: [x, y, x + w, y + h] });
  };
  return (
    <details className="placement-editor">
      <summary>
        <Scan size={13} /> Adjust answer placement
      </summary>
      <div className="placement-body">
        <p>
          Match the highlighted area to the blank line or checkbox. Arrows move
          it in small steps.
        </p>
        {q.locations.length > 1 && (
          <label>
            Answer area
            <select
              value={index}
              onChange={(e) => setSelected(Number(e.target.value))}
            >
              {q.locations.map((l, i) => (
                <option key={i} value={i}>
                  {l.option || `Area ${i + 1}`}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          PDF page
          <select
            value={location.page}
            onChange={(e) => {
              const page = Number(e.target.value),
                s = pageSizes[page - 1];
              const [x, y, x2, y2] = location.rect;
              const w = Math.min(x2 - x, s.width),
                h = Math.min(y2 - y, s.height);
              const left = Math.min(x, s.width - w),
                bottom = Math.min(y, s.height - h);
              update({ page, rect: [left, bottom, left + w, bottom + h] });
            }}
          >
            {pageSizes.map((_, i) => (
              <option key={i} value={i + 1}>
                Page {i + 1}
              </option>
            ))}
          </select>
        </label>
        <div
          className="placement-actions"
          role="group"
          aria-label={`Move answer area for ${q.label}`}
        >
          <Button
            size="sm"
            aria-label="Move answer left"
            onClick={() => changeRect(-1, 0)}
          >
            <ArrowLeft size={15} />
          </Button>
          <Button
            size="sm"
            aria-label="Move answer up"
            onClick={() => changeRect(0, 1)}
          >
            <ArrowUp size={15} />
          </Button>
          <Button
            size="sm"
            aria-label="Move answer down"
            onClick={() => changeRect(0, -1)}
          >
            <ArrowDown size={15} />
          </Button>
          <Button
            size="sm"
            aria-label="Move answer right"
            onClick={() => changeRect(1, 0)}
          >
            <ArrowRight size={15} />
          </Button>
        </div>
        <div className="placement-size">
          <span>Width</span>
          <Button
            size="sm"
            aria-label="Narrower answer area"
            onClick={() => changeRect(0, 0, -2, 0)}
          >
            <Minus size={13} />
          </Button>
          <Button
            size="sm"
            aria-label="Wider answer area"
            onClick={() => changeRect(0, 0, 2, 0)}
          >
            <Plus size={13} />
          </Button>
          <span>Height</span>
          <Button
            size="sm"
            aria-label="Shorter answer area"
            onClick={() => changeRect(0, 0, 0, -1)}
          >
            <Minus size={13} />
          </Button>
          <Button
            size="sm"
            aria-label="Taller answer area"
            onClick={() => changeRect(0, 0, 0, 1)}
          >
            <Plus size={13} />
          </Button>
        </div>
        {q.kind === "text" && (
          <label className="placement-multiline">
            <input
              type="checkbox"
              checked={q.multiline}
              onChange={(e) => onChange({ ...q, multiline: e.target.checked })}
            />{" "}
            Allow more than one line
          </label>
        )}
        <div className="placement-footer">
          <Button size="sm" onClick={() => onPreview(location.page)}>
            <Scan size={13} /> Show in PDF
          </Button>
          <Button
            size="sm"
            variant="quiet"
            disabled={!canRemove}
            onClick={onRemove}
          >
            <Trash2 size={13} /> Remove
          </Button>
        </div>
      </div>
    </details>
  );
}
