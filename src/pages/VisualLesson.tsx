import { Capture } from "./Notebook";
import { labs } from "../labs";
import { useSearchParams, Link } from "react-router";
import { blank, count } from "../learningModel";
import { useLibrary, mark } from "../learningStore";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";

// Keep experiments mounted in the parent while moving between scenes.
export function VisualLesson({
  id,
  title,
  scenes,
  children,
}: {
  id: string;
  title: string;
  scenes: string[];
  children: (step: number, go: (i: number) => void) => ReactNode;
}) {
  const { library, paused, ready, scope } = useLibrary();
  const row = library[id] || blank;
  const [q] = useSearchParams();
  const target = Number(q.get("section") ?? 0);
  const [current, setStep] = useState<number | null>(null);
  const step =
    current ??
    (Number.isInteger(target) && target >= 0 && target < scenes.length
      ? target
      : 0);
  const read = !!(row.read & (1 << step));
  const heading = useRef<HTMLHeadingElement>(null);
  // Only record exposure after the heading actually appears. Retain a saved resume point.
  useEffect(() => {
    if (
      !ready ||
      paused ||
      !heading.current ||
      row.seen & (1 << step) ||
      current !== null ||
      (!q.has("section") && row.updated)
    )
      return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        observer.disconnect();
        mark(id, step, "seen");
      }
    });
    observer.observe(heading.current);
    return () => observer.disconnect();
  }, [id, step, ready, paused, current, q, row.seen, row.updated]);
  const touch = useRef<{ clientX: number; clientY: number } | null>(null);
  const last = step === scenes.length - 1;
  function go(i: number) {
    if (i < 0 || i >= scenes.length) return;
    mark(id, i, "seen");
    setStep(i);
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
  }
  return (
    <section aria-label={title} className="lesson">
      <div className="lesson-meta">
        {title}
        <span>
          {step + 1} / {scenes.length}
        </span>
      </div>
      {current === null && row.updated > 0 && step !== row.at && (
        <button type="button" onClick={() => go(row.at)}>
          Resume · {scenes[row.at]}
        </button>
      )}
      <div className="lesson-rail">
        {scenes.map((name, i) => (
          <button
            type="button"
            key={name}
            data-read={!!(row.read & (1 << i))}
            aria-label={name}
            aria-current={step === i ? "step" : undefined}
            onClick={() => go(i)}
          />
        ))}
      </div>
      <h2 ref={heading} tabIndex={-1} aria-live="polite">
        {scenes[step]}
      </h2>
      <div
        onTouchStart={(e) => {
          touch.current = (e.target as HTMLElement).closest(
            "input,textarea,select,button,a",
          )
            ? null
            : e.touches.length === 1
              ? e.touches[0]
              : null;
        }}
        onTouchEnd={(e) => {
          if (touch.current === null) return;
          const delta = e.changedTouches[0].clientX - touch.current.clientX;
          const vertical = e.changedTouches[0].clientY - touch.current.clientY;
          if (Math.abs(delta) > Math.max(75, Math.abs(vertical)))
            go(step + (delta < 0 ? 1 : -1));
          touch.current = null;
        }}
      >
        {children(step, go)}
      </div>
      <div className="reading-tools">
        {paused ? (
          <small>History paused</small>
        ) : (
          <button type="button" onClick={() => mark(id, step, "read", !read)}>
            {read ? "Mark unread" : "Mark read"}
          </button>
        )}
        <Link to="/academy?view=learning">
          {count(row.read)} of {scenes.length} read · My Learning
        </Link>
      </div>
      {!labs.some((l) => l.id === id) && (
        <Capture key={step} lesson={id} section={step} scope={scope} />
      )}
      <div className="lesson-nav">
        <button type="button" disabled={!step} onClick={() => go(step - 1)}>
          <ArrowLeft aria-hidden="true" />
          Back
        </button>
        <button type="button" onClick={() => go(last ? 0 : step + 1)}>
          {last ? (
            <>
              Start over
              <RotateCcw aria-hidden="true" />
            </>
          ) : (
            <>
              {step === 0 ? "See how it works" : "Next"}
              <ArrowRight aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </section>
  );
}
