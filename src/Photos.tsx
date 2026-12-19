import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Expand, Pause, Play } from "lucide-react";
import { Kicker, Modal } from "./ui";
import { Link } from "react-router";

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

export function Gallery({
  home = false,
  editorial = false,
}: {
  home?: boolean;
  editorial?: boolean;
}) {
  const [current, set] = useState<number | null>(null);
  const [clipOpen, setClipOpen] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const [auto, setAuto] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [inView, setInView] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [focused, setFocused] = useState(false);
  const direction = useRef(1);
  useEffect(() => {
    if (!home || editorial) return;
    const row = strip.current;
    if (!row) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (
      navigator as Navigator & {
        connection?: EventTarget & { saveData?: boolean };
      }
    ).connection;
    const allowedNow = () => !motion.matches && !connection?.saveData;
    setAuto(allowedNow());
    const update = () => {
      setAllowed(allowedNow() && !document.hidden);
      if (!allowedNow()) setAuto(false);
    };
    update();
    const observer = new IntersectionObserver(
      ([entry]) =>
        setInView(entry.isIntersecting && entry.intersectionRatio >= 0.35),
      { threshold: [0, 0.35, 1] },
    );
    observer.observe(row);
    motion.addEventListener("change", update);
    connection?.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", update);
      connection?.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [home, editorial]);
  const moving =
    auto &&
    allowed &&
    inView &&
    !interacting &&
    !focused &&
    current === null &&
    !clipOpen;
  useEffect(() => {
    if (!moving || !strip.current) return;
    const row = strip.current;
    let id = 0,
      last = 0,
      position = row.scrollLeft;
    const tick = (now: number) => {
      if (last) {
        const max = row.scrollWidth - row.clientWidth;
        position += direction.current * Math.min(now - last, 32) * 0.023;
        if (position >= max) {
          position = max;
          direction.current = -1;
        }
        if (position <= 0) {
          position = 0;
          direction.current = 1;
        }
        row.scrollLeft = position;
      }
      last = now;
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [moving]);
  const Title = home ? "h2" : "h1";
  function scroll(direction: number) {
    setAuto(false);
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
          {editorial ? (
            "Photography"
          ) : (
            <>
              Behind the <em>work</em>
            </>
          )}
        </Title>
        {!editorial && (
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
        )}
      </div>
      {editorial && (
        <p className="lead">
          Portraits, performances and the spaces where the work happens.
        </p>
      )}
      <div
        className={
          editorial
            ? "frames editorial-frames"
            : "frames scroll-frames" + (moving ? " auto-motion" : "")
        }
        ref={strip}
        onMouseEnter={() => setInteracting(true)}
        onMouseLeave={() => setInteracting(false)}
        onTouchStart={() => setAuto(false)}
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
        }}
      >
        {photos.map(({ id, title, alt, position }, i) => (
          <div className="archive-item" key={id}>
            {!editorial && i === 2 && (
              <button
                className="frame clip-tile"
                aria-haspopup="dialog"
                aria-label="Play gallery session clip"
                onClick={() => setClipOpen(true)}
              >
                <img
                  src="/clips/gallery-session.webp"
                  alt="A violinist and DJ in an art gallery"
                  loading="lazy"
                />
                <span className="frame-title">Gallery session clip</span>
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
      {!editorial && (
        <div className="gallery-actions">
          <Link className="text-link gallery-link" to="/photography">
            Explore photography <ArrowRight aria-hidden="true" />
          </Link>
          {home && allowed && (
            <button
              type="button"
              className="gallery-motion-toggle"
              aria-label={
                auto
                  ? "Pause automatic photography scroll"
                  : "Play automatic photography scroll"
              }
              onClick={() => setAuto(!auto)}
            >
              {auto ? <Pause size={17} /> : <Play size={17} />}
              <span>{auto ? "Pause" : "Play"}</span>
            </button>
          )}
        </div>
      )}
      {clipOpen && (
        <Modal label="Gallery session clip" onClose={() => setClipOpen(false)}>
          <p className="modal-heading">Gallery session clip</p>
          <video
            src="/clips/gallery-session.mp4"
            poster="/clips/gallery-session.webp"
            aria-label="A silent motion cut from two photographs of a gallery performance"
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
