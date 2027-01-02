import { useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";

// Keep experiments mounted in the parent while moving between scenes.
export function VisualLesson({
  title,
  scenes,
  children,
}: {
  title: string;
  scenes: string[];
  children: (step: number, go: (i: number) => void) => ReactNode;
}) {
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const touch = useRef<{ clientX: number; clientY: number } | null>(null);
  const last = step === scenes.length - 1;
  function go(i: number) {
    if (i < 0 || i >= scenes.length) return;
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
      <div className="lesson-rail">
        {scenes.map((name, i) => (
          <button
            type="button"
            key={name}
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
