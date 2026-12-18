import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Expand, Play } from "lucide-react";
import { Kicker, Modal } from "./ui";

import { photos } from "./portfolio";

const number = (n: number) => String(n).padStart(2, "0");

function Viewer({ initial, close }: { initial: number; close: () => void }) {
  const [index, set] = useState(initial);
  const start = useRef<{ x: number; y: number } | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = viewport.current!;
    // A horizontal fling can otherwise swallow the next tap on a viewer control.
    function swipe(e: TouchEvent) {
      if (!start.current || e.touches.length !== 1 || !e.cancelable) return;
      const t = e.touches[0];
      if (
        Math.abs(t.clientX - start.current.x) >
        Math.abs(t.clientY - start.current.y)
      ) {
        e.preventDefault();
      }
    }
    element.addEventListener("touchmove", swipe, { passive: false });
    return () => element.removeEventListener("touchmove", swipe);
  }, []);
  const photo = photos[index];
  function move(direction: number) {
    set((i) => (i + direction + photos.length) % photos.length);
  }
  return (
    <Modal
      label="Intervised photography"
      onClose={close}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") move(-1);
        if (e.key === "ArrowRight") move(1);
      }}
    >
      <figure className="viewer">
        <div
          className="negative"
          ref={viewport}
          onTouchStart={(e) => {
            const t = e.touches[0];
            start.current =
              e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
          }}
          onTouchCancel={() => {
            start.current = null;
          }}
          onTouchEnd={(e) => {
            if (!start.current) return;
            const t = e.changedTouches[0];
            const dx = t.clientX - start.current.x;
            const dy = t.clientY - start.current.y;
            if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5))
              move(dx < 0 ? 1 : -1);
            start.current = null;
          }}
        >
          <img
            key={photo.id}
            alt={photo.alt}
            src={"/photos/" + photo.id + ".webp"}
            draggable={false}
          />
        </div>
        <figcaption className="row">
          <div aria-live="polite" aria-atomic="true">
            <small>
              {number(index + 1)} / {number(photos.length)}
            </small>
            {photo.title}
          </div>
          <div className="row">
            <button
              className="circle"
              aria-label="Previous photograph"
              onClick={() => move(-1)}
            >
              <ArrowLeft />
            </button>
            <button
              className="circle"
              aria-label="Next photograph"
              onClick={() => move(1)}
            >
              <ArrowRight />
            </button>
          </div>
        </figcaption>
      </figure>
    </Modal>
  );
}

export function Gallery({ home = false }: { home?: boolean }) {
  const [current, set] = useState<number | null>(null);
  const [clipOpen, setClipOpen] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const Title = home ? "h2" : "h1";
  function scroll(direction: number) {
    const row = strip.current;
    if (!row) return;
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
    row.scrollBy({ left: direction * row.clientWidth * 0.78, behavior });
  }
  return (
    <section className="collection" aria-label="Intervised photography">
      <Kicker>Intervised photography</Kicker>
      <div className="row section-title">
        <Title>
          Behind the <em>work</em>
        </Title>
        <div className="photo-controls">
          <button
            type="button"
            aria-label="Scroll photos left"
            onClick={() => scroll(-1)}
          >
            <ArrowLeft size={18} />
          </button>
          <button
            type="button"
            aria-label="Scroll photos right"
            onClick={() => scroll(1)}
          >
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
      <div className="frames scroll-frames" ref={strip}>
        {photos.map(({ id, title, alt, position }, i) => (
          <div className="archive-item" key={id}>
            {i === 2 && (
              <button
                className="frame clip-tile"
                aria-haspopup="dialog"
                aria-label="Play outdoor performance clip"
                onClick={() => setClipOpen(true)}
              >
                <img
                  src="/clips/live-performance.webp"
                  alt="Performers on a stone outdoor stage"
                  loading="lazy"
                />
                <span className="frame-title">Outdoor performance clip</span>
                <span className="circle">
                  <Play />
                </span>
              </button>
            )}
            <button
              className="frame"
              aria-haspopup="dialog"
              aria-label={"View " + title}
              onClick={() => set(i)}
            >
              <img
                src={"/photos/" + id + "-small.webp"}
                alt={alt}
                loading="lazy"
                style={{ objectPosition: position }}
              />
              <span className="frame-title">{title}</span>
              <span className="circle">
                <Expand />
              </span>
            </button>
          </div>
        ))}
      </div>
      {clipOpen && (
        <Modal
          label="Outdoor performance clip"
          onClose={() => setClipOpen(false)}
        >
          <p className="modal-heading">Outdoor performance clip</p>
          <video
            src="/clips/live-performance.mp4"
            poster="/clips/live-performance.webp"
            aria-label="Four seconds of silent footage of an outdoor live performance"
            controls
            muted
            playsInline
            autoPlay
          />
        </Modal>
      )}
      {current !== null && <Viewer initial={current} close={() => set(null)} />}
    </section>
  );
}
