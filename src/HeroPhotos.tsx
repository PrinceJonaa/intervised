import { Light } from "./Light";
import { useEffect, useState, useRef } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { heroPhotos as photos } from "./portfolio";
import { Reel } from "./ui";

const intervalMs = 6200;
function responsive(id: string) {
  return {
    srcSet: "/photos/" + id + "-small.webp 700w, /photos/" + id + ".webp 1440w",
    sizes: "(max-width: 850px) 92vw, min(44vw, 700px)",
  };
}

export default function HeroPhotos() {
  const frame = useRef<HTMLDivElement>(null);
  const [visible, show] = useState(false);
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) =>
      show(entry.isIntersecting),
    );
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);
  const [index, setIndex] = useState(0);
  const [previous, setPrevious] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [inside, setInside] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    function update() {
      setPlaying(
        !preference.matches &&
          !(navigator as Navigator & { connection?: { saveData?: boolean } })
            .connection?.saveData,
      );
    }
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!visible || !playing || inside || focused) return;
    const timer = window.setInterval(() => {
      if (document.hidden || document.querySelector("dialog[open]")) return;
      setPrevious(index);
      setIndex((index + 1) % photos.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [visible, index, playing, inside, focused]);
  function move(direction: number) {
    setPlaying(false);
    setPrevious(index);
    setIndex((index + direction + photos.length) % photos.length);
  }
  const photo = photos[index];
  return (
    <div
      className="hero-photos"
      data-frame={photo.id}
      aria-label="Intervised portfolio photos"
      onMouseEnter={() => setInside(true)}
      onMouseLeave={() => setInside(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
    >
      <div className="photo-window" ref={frame}>
        {previous !== null && (
          <picture>
            <source
              media="(max-width: 520px)"
              srcSet={"/photos/" + photos[previous].id + "-small.webp"}
            />
            <img
              className="previous-photo"
              {...responsive(photos[previous].id)}
              src={"/photos/" + photos[previous].id + ".webp"}
              alt=""
              style={{ objectPosition: photos[previous].position }}
            />
          </picture>
        )}
        <picture key={photo.id}>
          <source
            media="(max-width: 520px)"
            srcSet={"/photos/" + photo.id + "-small.webp"}
          />
          <img
            {...responsive(photo.id)}
            className={previous === null ? "" : "enter-photo"}
            src={"/photos/" + photo.id + ".webp"}
            alt={photo.alt}
            fetchPriority={index === 0 ? "high" : "auto"}
            style={{ objectPosition: photo.position }}
          />
        </picture>
        <Light enabled={playing} />
        <span className="frame-count" aria-hidden="true">
          {String(index + 1).padStart(2, "0")} /{" "}
          {String(photos.length).padStart(2, "0")}
        </span>
      </div>

      <div className="hero-photo-bar">
        <span className="photo-caption" aria-live={playing ? "off" : "polite"}>
          {photo.title}
        </span>
        <div className="photo-controls">
          <button
            type="button"
            aria-label="Previous hero photo"
            onClick={() => move(-1)}
          >
            <ArrowLeft size={18} />
          </button>
          <button
            type="button"
            aria-label={playing ? "Pause photo shuffle" : "Play photo shuffle"}
            onClick={() => setPlaying(!playing)}
          >
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button
            type="button"
            aria-label="Next hero photo"
            onClick={() => move(1)}
          >
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
      <div className="hero-reel">
        <Reel />
      </div>
    </div>
  );
}
