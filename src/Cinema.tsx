import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import { Modal } from "./ui";
import { divisions } from "./model";
import { projectProof, serviceProof } from "./proof";

const chapters = [
  { poster: "/cinema/console.webp", video: "/clips/gallery-session.mp4" },
  {
    poster: "/photos/curated-s-genesis-low-key-small.webp",
    video: "/cinema/visuals.mp4",
  },
  projectProof.heartz4sale,
  serviceProof["ai-workflow-setup"],
];
const reel = "/cinema/reel.mp4";
const seconds = 5;

export default function Cinema() {
  const stage = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const touch = useRef<number | null>(null);
  const [index, select] = useState(0);
  const [intro, reveal] = useState(false);
  const [motion, allow] = useState(false);
  const [visible, show] = useState(false);
  const [paused, pause] = useState(false);
  const [open, expand] = useState(false);
  const [failed, fail] = useState(false);
  const [time, clock] = useState(0);
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (
      navigator as Navigator & {
        connection?: EventTarget & { saveData?: boolean };
      }
    ).connection;
    function update() {
      const permitted =
        !preference.matches && !connection?.saveData && !document.hidden;
      allow(permitted);
      if (!permitted) reveal(false);
    }
    update();
    try {
      if (
        !preference.matches &&
        !connection?.saveData &&
        !sessionStorage.getItem("orbit-seen") &&
        !scrollY
      ) {
        sessionStorage.setItem("orbit-seen", "1");
        reveal(true);
      }
    } catch {
      /* Storage is optional. */
    }
    const dismiss = () => reveal(false);
    const timer = setTimeout(dismiss, 1500);
    window.addEventListener("keydown", dismiss);
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("scroll", dismiss);
    preference.addEventListener("change", update);
    connection?.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            ([entry]) => show(entry.intersectionRatio >= 0.5),
            { threshold: 0.5 },
          );
    observer?.observe(stage.current!);
    return () => {
      observer?.disconnect();
      clearTimeout(timer);
      window.removeEventListener("keydown", dismiss);
      window.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("scroll", dismiss);
      preference.removeEventListener("change", update);
      connection?.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const chapter = chapters[index];
  const running = motion && visible && !paused && !open && !intro;
  function timeline(full: boolean) {
    const current = full ? Math.min(3, Math.floor(time / seconds)) : index;
    return (
      <div
        className="chapters"
        role="group"
        aria-label={full ? "Seek reel" : "Preview disciplines"}
      >
        {divisions.map((name, i) => (
          <button
            key={name}
            aria-pressed={current === i}
            onMouseEnter={() => {
              if (!full && matchMedia("(hover:hover)").matches) select(i);
            }}
            onFocus={() => {
              if (!full) select(i);
            }}
            onClick={() => {
              if (full && player.current)
                player.current.currentTime = i * seconds;
              else select(i);
            }}
          >
            <span>0{i + 1}</span> {name}
            {full && (
              <progress
                aria-label={name}
                max={seconds}
                value={Math.max(0, Math.min(seconds, time - i * seconds))}
              />
            )}
          </button>
        ))}
      </div>
    );
  }
  return (
    <section className="home-hero cinema">
      <div
        className="projection"
        data-chapter={index}
        ref={stage}
        onTouchStart={(e) => {
          touch.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (touch.current === null) return;
          const delta = touch.current - e.changedTouches[0].clientX;
          if (Math.abs(delta) > 60) select((index + Math.sign(delta) + 4) % 4);
          touch.current = null;
        }}
      >
        <img
          key={chapter.poster}
          className={running ? "backdrop moving" : "backdrop"}
          fetchPriority="high"
          src={chapter.poster}
          alt=""
        />
        {running && (
          <video
            key={chapter.video}
            className={index === 0 ? "session-cut" : ""}
            muted
            autoPlay
            loop
            playsInline
            aria-hidden="true"
            tabIndex={-1}
            src={chapter.video}
            onPlaying={(e) => e.currentTarget.classList.add("rolling")}
            onError={() => pause(true)}
          />
        )}
        <div className="titles">
          <p>Creative &amp; technical studio · NYC / Remote</p>
          <h1>
            Sound. <span>Image.</span> Systems.
          </h1>
          <button
            className="play-film"
            aria-haspopup="dialog"
            onClick={() => {
              fail(false);
              clock(index * seconds);
              expand(true);
            }}
          >
            <Play fill="currentColor" aria-hidden="true" />
            Play reel <small>00:20</small>
          </button>
        </div>
        {motion && (
          <button
            className="hold"
            aria-label={paused ? "Resume background" : "Pause background"}
            onClick={() => pause(!paused)}
          >
            {paused ? <Play /> : <Pause />}
          </button>
        )}
      </div>
      <div className="transport">
        <Link to="/services">
          Services &amp; pricing <ArrowUpRight aria-hidden="true" />
        </Link>
        {timeline(false)}
        <Link to="/work">
          View our work <ArrowUpRight />
        </Link>
      </div>
      {intro && (
        <div className="ident" aria-hidden="true">
          <img src="/intervised-night.svg" alt="" />
          <svg viewBox="0 0 644 246" aria-hidden="true">
            <path
              pathLength="1"
              d="M245 82 C250 -60 18 14 13 163 C11 261 133 247 206 190"
            />
          </svg>
        </div>
      )}
      {open && (
        <Modal label="Intervised studio reel" onClose={() => expand(false)}>
          <div className="screen">
            {failed ? (
              <p>
                Playback unavailable.{" "}
                <a href={reel} download>
                  Download the reel
                </a>
              </p>
            ) : (
              <>
                <video
                  ref={player}
                  autoPlay
                  controls
                  playsInline
                  aria-label="Intervised studio reel"
                  src={reel}
                  onLoadedMetadata={(e) => {
                    e.currentTarget.currentTime = index * seconds;
                  }}
                  onTimeUpdate={(e) => clock(e.currentTarget.currentTime)}
                  onError={() => fail(true)}
                >
                  <track
                    kind="captions"
                    srcLang="en"
                    label="English"
                    src="/cinema/reel.vtt"
                  />
                </video>
                {timeline(true)}
              </>
            )}
            <details>
              <summary>Visual description &amp; credits</summary>
              Live performances, recording and portrait sessions, Heartz4Sale
              booking and the Intervised service finder. Music from Step Dad,
              “Nothing New”.
            </details>
          </div>
        </Modal>
      )}
    </section>
  );
}
