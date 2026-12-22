import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Expand, Pause, Play } from "lucide-react";
import { Kicker, Modal } from "./ui";
import { Link, useSearchParams, useNavigate } from "react-router";

import { frameCredits } from "./publication";
import {
  photos as archive,
  homeFrames,
  workFrames,
  type PortfolioFrame,
} from "./portfolio";

const number = (n: number) => String(n).padStart(2, "0");

// Keep the previous decoded frame visible until the requested frame is ready.
function ImmersiveFrame({ photo, neighbors }: { photo: PortfolioFrame; neighbors: PortfolioFrame[] }) {
  const [visible, setVisible] = useState(photo);
  const [failed, setFailed] = useState(false);
  const adjacent = neighbors.map((item) => item.id).join(",");
  useEffect(() => {
    let active = true;
    setFailed(false);
    const image = new Image();
    image.src = "/photos/" + photo.id + ".webp";
    const ready = () => { if (active) setVisible(photo); };
    const fail = () => { if (active) setFailed(true); };
    image.decode().then(ready, () => {
      if (image.complete && image.naturalWidth) ready();
      else fail();
    });
    return () => { active = false; };
  }, [photo]);
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;
    const images = adjacent.split(",").filter(Boolean).map((id) => {
      const image = new Image();
      image.src = "/photos/" + id + ".webp";
      return image;
    });
    return () => { images.length = 0; };
  }, [adjacent]);
  return (
    <>
      <img key={visible.id} src={"/photos/" + visible.id + ".webp"} alt={visible.alt} draggable={false} />
      {failed && <span className="frame-load-status" role="status">Photograph unavailable. Choose another frame.</span>}
    </>
  );
}
function adjacentFrames(items: PortfolioFrame[], index: number) {
  return items.length > 1 ? [items[(index + 1) % items.length], items[(index + items.length - 1) % items.length]] : [];
}

export function Viewer({
  photos,
  index,
  close,
  select,
}: {
  photos: PortfolioFrame[];
  index: number;
  close: () => void;
  select: (i: number) => void;
}) {
  const [zoom, setZoom] = useState(false);
  const [copied, report] = useState("");
  const url = "/photography?photo=" + photos[index].id;
  async function copy() {
    try {
      await navigator.clipboard.writeText(new URL(url, location.origin).href);
      report("Link copied");
    } catch {
      report(new URL(url, location.origin).href);
    }
  }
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
    setZoom(false);
    report("");
    select((index + direction + photos.length) % photos.length);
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
          className={zoom ? "negative zoomed" : "negative"}
          ref={viewport}
          onTouchStart={(e) => {
            const t = e.touches[0];
            start.current =
              !zoom && e.touches.length === 1
                ? { x: t.clientX, y: t.clientY }
                : null;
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
          <ImmersiveFrame photo={photo} neighbors={adjacentFrames(photos, index)} />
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
        <div className="frame-tools">
          <span>
            {photo.series || "Intervised archive"} · {photo.alt}{" "}
            {frameCredits
              .filter((c) => c.subject === photo.id)
              .map((c) => (
                <Link
                  className="text-link"
                  key={c.person}
                  to={"/about?profile=" + c.person}
                >
                  {c.role} · {c.label}
                </Link>
              ))}
          </span>
          <button aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
            {zoom ? "Fit image" : "Zoom in"}
          </button>
          <button onClick={copy}>Copy link</button>
          <span role="status">{copied}</span>
        </div>
      </figure>
    </Modal>
  );
}

function Sequence({
  items,
  inspect,
}: {
  items: PortfolioFrame[];
  inspect: (i: number) => void;
}) {
  const [params, update] = useSearchParams();
  const position = Math.max(
    0,
    items.findIndex((item) => item.id === params.get("frame")),
  );
  function choose(i: number) {
    const next = new URLSearchParams(params);
    next.set("frame", items[i].id);
    update(next, { replace: true });
  }
  const photo = items[position];
  const move = (offset: number) =>
    choose((position + items.length + offset) % items.length);
  return (
    <div
      className="photo-sequence"
      role="group"
      aria-label="Photo sequence"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          move(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <button
        className="sequence-image"
        aria-label={"Enlarge " + photo.title}
        aria-haspopup="dialog"
        onClick={() => inspect(position)}
      >
        <ImmersiveFrame photo={photo} neighbors={adjacentFrames(items, position)} />
        <Expand aria-hidden="true" />
      </button>
      <div className="sequence-copy">
        <div aria-live="polite">
          <small>
            {photo.series || "Studio archive"} · {number(position + 1)} /{" "}
            {number(items.length)}
          </small>
          <h2>{photo.title}</h2>
          <p>{photo.alt}</p>
        </div>
        <div className="sequence-nav">
          <button aria-label="Previous frame" onClick={() => move(-1)}>
            <ArrowLeft />
          </button>
          <button aria-label="Next frame" onClick={() => move(1)}>
            <ArrowRight />
          </button>
        </div>
        <div className="sequence-strip">
          {Array.from({ length: Math.min(5, items.length) }, (_, i) => {
            const n = (position + i) % items.length;
            return (
              <button
                key={i}
                aria-label={"Select " + items[n].title}
                aria-pressed={i === 0}
                onClick={() => choose(n)}
              >
                <img
                  loading="lazy"
                  src={"/photos/" + items[n].id + "-small.webp"}
                  alt=""
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function Gallery({
  home = false,
  editorial = false,
  work = false,
}: {
  home?: boolean;
  editorial?: boolean;
  work?: boolean;
}) {
  const [local, setLocal] = useState<number | null>(null);
  const [query, setQuery] = useSearchParams();
  const navigate = useNavigate();
  const opened = useRef(false);

  const requested =
    query.get("photo") === "floral-portrait"
      ? "curated-s-genesis-gaze"
      : query.get("photo");
  const sequence = editorial && query.get("view") === "sequence";
  const series = query.get("series") || "All";
  const groups = [
    "All",
    "Genesis",
    "Mel",
    "The Rose",
    "Jona & Reina",
    "Artwork",
    "Studio archive",
  ];
  const photos: PortfolioFrame[] = editorial
    ? series === "All" || !groups.includes(series)
      ? archive
      : archive.filter((p) => (p.series || "Studio archive") === series)
    : work
      ? workFrames
      : homeFrames;
  const index = photos.findIndex((p) => p.id === requested);
  const base: Record<string, string> = {};
  if (series !== "All") base.series = series;
  if (sequence) {
    base.view = "sequence";
    const frame = query.get("frame");
    if (frame) base.frame = frame;
  }

  const current = editorial ? (index >= 0 ? index : null) : local;
  function set(i: number | null) {
    if (!editorial) return setLocal(i);
    if (i === null) {
      if (opened.current) {
        opened.current = false;
        navigate(-1);
      } else setQuery(base, { replace: true });
    } else {
      if (current === null) opened.current = true;
      setQuery({ ...base, photo: photos[i].id }, { replace: current !== null });
    }
  }
  const [clipOpen, setClipOpen] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(!home || editorial);
  const [auto, setAuto] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [inView, setInView] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [focused, setFocused] = useState(false);
  const loop = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!home || editorial) return;
    const row = strip.current;
    if (!row) return;
    if (!("IntersectionObserver" in window)) {
      setNear(true);
      return;
    }
    const loading = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          loading.disconnect();
        }
      },
      { rootMargin: "240px 0px" },
    );
    loading.observe(row);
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
      loading.disconnect();
      motion.removeEventListener("change", update);
      connection?.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [home, editorial]);
  const moving =
    near &&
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
    const first = row.querySelector(".frame"),
      repeat = loop.current;
    if (!first || !repeat) return;
    let span = 0;
    const measure = () => {
      span =
        repeat.getBoundingClientRect().left -
        first.getBoundingClientRect().left;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    observer.observe(first);
    const tick = (now: number) => {
      if (last && span > 0 && !document.querySelector("dialog[open]")) {
        position = (position + Math.min(now - last, 50) * 0.023) % span;
        if (Math.round(position) !== Math.round(row.scrollLeft))
          row.scrollLeft = position;
      }
      last = now;
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(id);
    };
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
        <>
          <p className="lead">
            Portraits, live sessions and original artwork from the Intervised
            archive.
          </p>
          <div className="series" role="group" aria-label="Browse by series">
            {groups.map((group) => (
              <button
                key={group}
                aria-pressed={
                  group === (groups.includes(series) ? series : "All")
                }
                onClick={() =>
                  setQuery({
                    ...(sequence ? { view: "sequence" } : {}),
                    ...(group === "All" ? {} : { series: group }),
                  })
                }
              >
                {group}
              </button>
            ))}
          </div>
          <div className="archive-bar">
            <span role="status">{photos.length} frames</span>
            <button
              aria-pressed={!sequence}
              onClick={() => {
                const next = new URLSearchParams(base);
                next.delete("view");
                next.delete("frame");
                setQuery(next);
              }}
            >
              Grid
            </button>
            <button
              aria-pressed={sequence}
              onClick={() => setQuery({ ...base, view: "sequence" })}
            >
              Sequence
            </button>
            <Link to="/request/portrait-photography">Plan a shoot</Link>
          </div>
        </>
      )}
      {sequence && photos.length > 0 ? (
        <Sequence key={series} items={photos} inspect={set} />
      ) : (
        <div
          className={
            editorial
              ? "frames editorial-frames"
              : "frames scroll-frames" + (moving ? " auto-motion" : "")
          }
          ref={strip}
          onMouseEnter={() => setInteracting(true)}
          onMouseLeave={() => setInteracting(false)}
          onWheel={() => setAuto(false)}
          onTouchStart={() => setAuto(false)}
          onFocus={() => {
            setNear(true);
            setFocused(true);
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
          }}
        >
          {photos.map(({ id, title, alt, position, width, height }, i) => (
            <div className="archive-item" key={id}>
              {!editorial && !work && i === 2 && (
                <button
                  className="frame clip-tile"
                  aria-haspopup="dialog"
                  aria-label="Play gallery session clip"
                  onClick={() => setClipOpen(true)}
                >
                  <img
                    src={near ? "/clips/gallery-session.webp" : undefined}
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
                style={
                  editorial ? { aspectRatio: width + "/" + height } : undefined
                }
                aria-haspopup="dialog"
                aria-label={
                  "View " +
                  (photos[i].series === "Artwork" ? "Artwork · " : "") +
                  title
                }
                onClick={() => set(i)}
              >
                <img
                  src={near ? "/photos/" + id + "-small.webp" : undefined}
                  alt={alt}
                  width={width}
                  height={height}
                  loading="lazy"
                  style={{ objectPosition: position }}
                />
                <span className="frame-title">
                  {photos[i].series === "Artwork" ? "Artwork · " : ""}
                  {title}
                </span>
                <span className="circle">
                  <Expand />
                </span>
              </button>
            </div>
          ))}
          {home &&
            near &&
            allowed &&
            !editorial &&
            photos
              .slice(0, 6)
              .flatMap((p, i) => [
                ...(i === 2 && !work
                  ? [
                      {
                        id: "clip",
                        src: "/clips/gallery-session.webp",
                        title: "Gallery session clip",
                      },
                    ]
                  : []),
                {
                  id: p.id,
                  src: "/photos/" + p.id + "-small.webp",
                  title: p.title,
                },
              ])
              .map((p, i) => (
                <div
                  key={"loop" + p.id}
                  ref={i === 0 ? loop : undefined}
                  aria-hidden="true"
                  className="frame loop-frame"
                  onClick={() =>
                    p.id === "clip"
                      ? setClipOpen(true)
                      : set(photos.findIndex((photo) => photo.id === p.id))
                  }
                >
                  <img
                    loading="lazy"
                    src={p.src}
                    alt=""
                    style={{
                      objectPosition: photos.find((photo) => photo.id === p.id)
                        ?.position,
                    }}
                  />
                  <span className="frame-title">{p.title}</span>
                  <span className="circle">
                    {p.id === "clip" ? <Play /> : <Expand />}
                  </span>
                </div>
              ))}
        </div>
      )}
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
      {current !== null && (
        <Viewer
          photos={photos}
          index={current}
          select={set}
          close={() => set(null)}
        />
      )}
    </section>
  );
}
