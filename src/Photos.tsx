import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Expand } from "lucide-react";
import { Link } from "react-router";
import { Kicker, Modal } from "./ui";

const photos = [
  {
    id: "stage",
    title: "Before doors",
    alt: "Pink spotlights spill onto an empty stage framed by amps and a red curtain.",
  },
  {
    id: "rain",
    title: "Rain delay",
    alt: "A lone figure reflected in the pavement at a rain-blurred intersection.",
  },
  {
    id: "river",
    title: "At the water’s edge",
    alt: "Two pairs of feet point toward the city lights reflected on the water at night.",
  },
];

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
      label="Between sets · Intervised photography"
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

export function PhotoStack() {
  const [open, show] = useState(false);
  return (
    <>
      <button
        className="photo-stack"
        aria-label="View Intervised photography"
        title="Open photo gallery"
        aria-haspopup="dialog"
        onClick={() => show(true)}
      >
        {photos.slice(0, 3).map(({ id }) => (
          <img
            key={id}
            alt=""
            src={"/art/" + id + ".webp"}
            fetchPriority="low"
          />
        ))}
      </button>
      {open && <Viewer initial={0} close={() => show(false)} />}
    </>
  );
}

export function Gallery({ home = false }: { home?: boolean }) {
  const [current, set] = useState<number | null>(null);
  const Title = home ? "h2" : "h1";
  return (
    <section className="collection" aria-label="Intervised photography">
      <Kicker>Intervised photography</Kicker>
      <div className="row section-title">
        <Title>
          Between <em>sets</em>
        </Title>
        {home && (
          <Link className="text-link" to="/work">
            View all work <ArrowRight />
          </Link>
        )}
      </div>
      <div className="frames">
        {photos.map(({ id, title, alt }, i) => (
          <button
            key={id}
            className="frame"
            aria-haspopup="dialog"
            aria-label={"View " + number(i + 1) + " " + title}
            onClick={() => set(i)}
          >
            <img
              src={"/art/" + id + ".webp"}
              srcSet={
                home
                  ? undefined
                  : "/art/" + id + ".webp 760w, /photos/" + id + ".webp 1800w"
              }
              sizes={
                home
                  ? undefined
                  : "(max-width: 650px) 89vw, (max-width: 1600px) 32vw, 540px"
              }
              alt={alt}
              loading={home ? "lazy" : "eager"}
            />
            <span className="frame-title">
              <small>{number(i + 1)}</small> {title}
            </span>
            <span className="circle">
              <Expand />
            </span>
          </button>
        ))}
      </div>
      {current !== null && <Viewer initial={current} close={() => set(null)} />}
    </section>
  );
}
