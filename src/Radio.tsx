import envelopes from "./waveforms.json" with { type: "json" };
import {
  createContext,
  useContext,
  useRef,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  X,
  AudioLines,
} from "lucide-react";
import { Link } from "react-router";
import { packs, productPath } from "./beat-pack";
import { Modal } from "./ui";

// Build one path per recording so time updates only move the played edge.
const waves: Record<string, { seconds: number; path: string }> =
  Object.fromEntries(
    Object.entries(envelopes).map(([id, { seconds, levels }]) => [
      id,
      {
        seconds,
        path: levels
          .map((level, i) => {
            const height = Math.max(3, level);
            return (
              "M" + (4 * i + 1.5) + " " + (100 - height) / 2 + "v" + height
            );
          })
          .join(""),
      },
    ]),
  );
const library = packs.flatMap((pack) =>
  pack.tracks.map((track) => ({
    ...track,
    pack,
    id: pack.slug + "/" + track.slug,
    url: "/beats/" + track.slug + ".mp3",
  })),
);
type Song = (typeof library)[number];
const Radio = createContext<{
  id: string;
  playing: boolean;
  play: (id: string) => void;
  open: () => void;
  audio?: React.RefObject<HTMLAudioElement | null>;
}>({ id: "", playing: false, play: () => {}, open: () => {} });
export function useRadio() {
  return useContext(Radio);
}
const storage = "intervised.radio.v1";
const cacheName = "intervised-free-mp3-v1";
const time = (n: number) =>
  Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
function pauseOthers(active?: HTMLMediaElement) {
  document.querySelectorAll<HTMLMediaElement>("audio,video").forEach((m) => {
    if (m !== active && !m.muted && !m.paused) m.pause();
  });
}
export function RadioProvider({ children }: { children: ReactNode }) {
  const audio = useRef<HTMLAudioElement>(null),
    ticket = useRef(0),
    past = useRef<string[]>([]),
    bag = useRef<string[] | null>(null);
  const [id, select] = useState(""),
    [playing, setPlaying] = useState(false),
    [expanded, expand] = useState(false),
    [error, report] = useState("");
  const [shuffle, mix] = useState(false),
    [repeat, loop] = useState<"off" | "all" | "one">("off"),
    [volume, level] = useState(0.8),
    [saved, save] = useState<string[]>([]),
    [only, filter] = useState(false),
    [loaded, ready] = useState(false);
  const [cached, mark] = useState<string[]>([]),
    [busy, wait] = useState(false);
  const track = library.find((t) => t.id === id);
  useEffect(() => {
    if (!id || !matchMedia("(max-width: 850px)").matches) return;
    const frame = requestAnimationFrame(() => {
      if (document.querySelector("dialog[open]")) return;
      const row = document.querySelector('.record-cut[data-selected="true"]')?.getBoundingClientRect();
      const bar = document.querySelector(".air")?.getBoundingClientRect();
      if (row && bar && row.top >= 0 && row.top < bar.top && row.bottom > bar.top)
        window.scrollBy(0, row.bottom - bar.top + 8);
    });
    return () => cancelAnimationFrame(frame);
  }, [id]);
  const queue = only
    ? saved.flatMap((id) => library.filter((t) => t.id === id))
    : library;
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(storage) || "{}");
      if (typeof p.volume === "number" && p.volume >= 0 && p.volume <= 1)
        level(p.volume);
      if (p.repeat === "one" || p.repeat === "all") loop(p.repeat);
      mix(p.shuffle === true);
      if (Array.isArray(p.saved))
        save(library.filter((t) => p.saved.includes(t.id)).map((t) => t.id));
    } catch {
      /* Storage optional */
    }
    ready(true);
    function exclusive(e: Event) {
      const m = e.target;
      if (m instanceof HTMLMediaElement && !m.muted) {
        pauseOthers(m);
        window.dispatchEvent(new Event("studio-media"));
      }
    }
    document.addEventListener("play", exclusive, true);
    return () => {
      document.removeEventListener("play", exclusive, true);
    };
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      audio.current!.volume = volume;
      localStorage.setItem(
        storage,
        JSON.stringify({ volume, shuffle, repeat, saved }),
      );
    } catch {
      /* Native volume on iOS */
    }
  }, [loaded, volume, shuffle, repeat, saved]);
  useEffect(() => {
    if (expanded && "caches" in window)
      void caches
        .open(cacheName)
        .then((c) => c.keys())
        .then((keys) => mark(keys.map((k) => new URL(k.url).pathname)))
        .catch(() => {});
  }, [expanded]);
  async function offline(song: Song) {
    wait(true);
    report("");
    try {
      const c = await caches.open(cacheName);
      if (await c.delete(song.url)) {
        mark((old) => old.filter((v) => v !== song.url));
        return;
      }
      await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      const res = await fetch(song.url);
      if (
        res.status !== 200 ||
        !res.headers.get("content-type")?.startsWith("audio/")
      )
        throw Error();
      await c.put(song.url, res);
      mark((old) => [...old, song.url]);
    } catch {
      report(
        "Couldn’t update offline audio. Check your connection and storage.",
      );
    } finally {
      wait(false);
    }
  }
  function close() {
    ticket.current++;
    const a = audio.current!;
    a.pause();
    a.removeAttribute("src");
    a.load();
    past.current = [];
    bag.current = null;
    select("");
    expand(false);
    filter(false);
    report("");
  }
  function play(next: string, force = false, remember = true) {
    const song = library.find((t) => t.id === next),
      a = audio.current;
    if (!song || !a) return;
    const serial = ++ticket.current;
    report("");
    if (id === next && !force && !a.paused) {
      a.pause();
      return;
    }
    if (next !== id || a.error) {
      if (id && remember && id !== next)
        past.current = [...past.current.slice(-49), id];
      a.src = song.url;
      select(next);
    } else if (force || a.ended) a.currentTime = 0;
    void a.play().catch(() => {
      if (ticket.current === serial)
        report("Playback interrupted. Tap play to retry.");
    });
  }
  function advance(end = false) {
    if (!queue.length) return;
    if (end && repeat === "one" && queue.some((t) => t.id === id)) {
      play(id, true);
      return;
    }
    if (shuffle) {
      if (!bag.current?.length) {
        if (end && repeat === "off" && bag.current !== null) return;
        const choices = queue.map((t) => t.id).filter((v) => v !== id);
        for (let i = choices.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [choices[i], choices[j]] = [choices[j], choices[i]];
        }
        bag.current = choices;
      }
      play(bag.current.pop() || queue[0].id, true);
      return;
    }
    const index = queue.findIndex((t) => t.id === id) + 1;
    if (index === queue.length && end && repeat === "off") return;
    play(queue[index % queue.length].id, true);
  }
  function previous() {
    if (!queue.length) return;
    const last = past.current.pop();
    bag.current = null;
    play(
      last ||
        queue[
          (queue.findIndex((t) => t.id === id) + queue.length - 1) %
            queue.length
        ].id,
      true,
      false,
    );
  }
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    if (!track) {
      session.metadata = null;
      session.playbackState = "none";
      return;
    }
    session.metadata = new MediaMetadata({
      title: track.title,
      artist: "Intervised",
      album: track.pack.name,
      artwork: [{ src: track.pack.artwork }],
    });
    session.playbackState = playing ? "playing" : "paused";
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      [
        "play",
        () => {
          if (audio.current?.paused) play(id);
        },
      ],
      ["pause", () => audio.current?.pause()],
      ["nexttrack", () => advance()],
      ["previoustrack", previous],
      ["stop", close],
      [
        "seekto",
        (d) => {
          if (d.seekTime !== undefined && audio.current)
            audio.current.currentTime = d.seekTime;
        },
      ],
    ];
    for (const [key, fn] of handlers)
      try {
        session.setActionHandler(key, fn);
      } catch {
        /* Unsupported hardware action */
      }
    return () => {
      for (const [key] of handlers)
        try {
          session.setActionHandler(key, null);
        } catch {
          /* unsupported */
        }
    };
  });
  const controls = (
    <>
      <button aria-label="Previous track" onClick={previous}>
        <SkipBack />
      </button>
      <button
        className="radio-play"
        aria-label={playing ? "Pause radio" : "Play radio"}
        onClick={() => play(id)}
      >
        {playing ? <Pause /> : <Play />}
      </button>
      <button aria-label="Next track" onClick={() => advance()}>
        <SkipForward />
      </button>
    </>
  );
  return (
    <Radio.Provider
      value={{
        id,
        audio,
        playing,
        play: (key) => {
          filter(false);
          bag.current = null;
          play(key);
        },
        open: () => expand(true),
      }}
    >
      {children}
      <audio
        data-radio=""
        data-bpm={track?.bpm}
        ref={audio}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          advance(true);
        }}
        onError={() => {
          if (audio.current?.hasAttribute("src"))
            report("Track unavailable. Try another track.");
        }}
      />
      {track && (
        <aside className="air" aria-label="Intervised radio">
          <button
            className="air-title"
            onClick={() => expand(true)}
            aria-label={"Expand radio · Intervised FM " + track.title}
          >
            <img src={track.pack.artwork} alt="" />
            <span>
              <small>INTERVISED FM</small>
              <strong aria-live="polite">{track.title}</strong>
            </span>
          </button>
          {controls}
          <button aria-label="Close radio" onClick={close}>
            <X />
          </button>
          <Progress element={audio.current!} compact />
          {error && !expanded && <span role="status">{error}</span>}
        </aside>
      )}
      {expanded && (
        <Modal label="Radio queue" onClose={() => expand(false)}>
          <section className="station">
            <small>
              <AudioLines size={16} /> INTERVISED FM
            </small>
            {track && (
              <>
                <div className="station-now">
                  <img src={track.pack.artwork} alt="" />
                  <div>
                    <Link
                      to={productPath(track.pack)}
                      onClick={() => expand(false)}
                    >
                      {track.pack.name}
                    </Link>
                    <h2>{track.title}</h2>
                    <small>
                      {track.bpm} BPM · {track.key}
                    </small>
                  </div>
                </div>
                <Progress
                  key={track.id}
                  element={audio.current!}
                  song={track.id}
                />
                <div className="bank">{controls}</div>
              </>
            )}
            <div className="bank">
              <button
                aria-pressed={shuffle}
                onClick={() => {
                  bag.current = null;
                  mix(!shuffle);
                }}
              >
                Shuffle
              </button>
              <button
                onClick={() =>
                  loop(
                    repeat === "off" ? "all" : repeat === "all" ? "one" : "off",
                  )
                }
              >
                Repeat · {repeat}
              </button>
              <label>
                Volume{" "}
                <input
                  type="range"
                  min="0"
                  max="1"
                  step=".01"
                  value={volume}
                  onChange={(e) => level(+e.target.value)}
                />
              </label>
            </div>
            <div className="bank">
              <button
                aria-pressed={!only}
                onClick={() => {
                  filter(false);
                  bag.current = null;
                }}
              >
                All tracks
              </button>
              <button
                aria-pressed={only}
                onClick={() => {
                  filter(true);
                  bag.current = null;
                }}
              >
                Playlist · {saved.length}
              </button>
            </div>
            {error && <p role="status">{error}</p>}
            {!queue.length && (
              <p>Choose All tracks and save a track to build your playlist.</p>
            )}
            {queue.map((song) => (
              <div className="station-row" key={song.id}>
                <button
                  aria-current={id === song.id ? "true" : undefined}
                  onClick={() => {
                    bag.current = null;
                    play(song.id);
                  }}
                >
                  {song.title}
                  <small>
                    {song.bpm} BPM · {song.key}
                  </small>
                </button>
                <button
                  aria-label={
                    (saved.includes(song.id) ? "Saved " : "Save ") + song.title
                  }
                  aria-pressed={saved.includes(song.id)}
                  onClick={() => {
                    bag.current = null;
                    save(
                      saved.includes(song.id)
                        ? saved.filter((v) => v !== song.id)
                        : [...saved, song.id],
                    );
                  }}
                >
                  {saved.includes(song.id) ? "Saved" : "Save"}
                </button>
                {"serviceWorker" in navigator && "caches" in window && (
                  <button
                    disabled={busy}
                    aria-label={
                      (cached.includes(song.url) ? "Remove · " : "") +
                      "Offline " +
                      song.title
                    }
                    aria-pressed={cached.includes(song.url)}
                    onClick={() => void offline(song)}
                  >
                    {cached.includes(song.url) ? "Remove" : "Offline"}
                  </button>
                )}
              </div>
            ))}
            <p className="fine">
              Save builds a playlist on this device. Offline stores a public MP3
              for replay while the player is open. Storage may be cleared by
              your browser.
            </p>
          </section>
        </Modal>
      )}
    </Radio.Provider>
  );
}
function Progress({
  element,
  compact = false,
  song,
}: {
  element: HTMLAudioElement;
  compact?: boolean;
  song?: string;
}) {
  const [pos, seek] = useState(0),
    [length, duration] = useState(0);
  useEffect(() => {
    const update = () => {
      seek(element.currentTime);
      duration(Number.isFinite(element.duration) ? element.duration : 0);
    };
    update();
    const events = ["timeupdate", "durationchange", "emptied", "seeking", "seeked", "pause", "ended"];
    events.forEach((e) => element.addEventListener(e, update));
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last >= 50) { seek(element.currentTime); last = now; }
      frame = requestAnimationFrame(tick);
    };
    const stop = () => { cancelAnimationFrame(frame); frame = 0; update(); };
    const start = () => {
      if (!frame && !element.paused && !document.hidden && !matchMedia("(prefers-reduced-motion: reduce)").matches)
        frame = requestAnimationFrame(tick);
    };
    const visibility = () => { if (document.hidden) stop(); else start(); };
    element.addEventListener("playing", start);
    ["pause", "ended", "waiting", "emptied"].forEach(e => element.addEventListener(e, stop));
    document.addEventListener("visibilitychange", visibility);
    start();
    return () => {
      cancelAnimationFrame(frame);
      events.forEach(e => element.removeEventListener(e, update));
      element.removeEventListener("playing", start);
      ["pause", "ended", "waiting", "emptied"].forEach(e => element.removeEventListener(e, stop));
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [element]);
  return compact ? (
    <progress aria-label="Playback progress" value={pos} max={length || 1} />
  ) : (
    <label className="seek sound-seek">
      {time(pos)}{" "}
      <span className="sound-scrub">
        <Wave id={song || ""} percent={length ? (100 * pos) / length : 0} />
        <input
          type="range"
          aria-label="Seek"
          aria-valuetext={time(pos) + " of " + time(length)}
          disabled={!length}
          min={0}
          max={length || 1}
          step=".1"
          value={pos}
          onChange={(e) => {
            element.currentTime = +e.target.value;
            seek(+e.target.value);
          }}
        />
      </span>{" "}
      {time(length)}
    </label>
  );
}

function Wave({ id, percent = 0 }: { id: string; percent?: number }) {
  const wave = waves[id];
  return (
    <svg
      className="sound-wave"
      viewBox="0 0 384 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={wave?.path} strokeWidth="2.6" stroke="#8d877e" />
      {percent > 0 && (
        <path
          d={wave?.path}
          strokeWidth="2.6"
          stroke="#f8ce86"
          style={{
            clipPath: "inset(0 " + Math.max(0, 100 - percent) + "% 0 0)",
          }}
        />
      )}
    </svg>
  );
}
export function TrackWave({ song }: { song: string }) {
  const { audio, id } = useRadio();
  const [element, bind] = useState<HTMLAudioElement | null>(null);
  useEffect(() => {
    bind(audio?.current ?? null);
  }, [audio]);
  return id === song && element ? (
    <Progress key={song} element={element} song={song} />
  ) : (
    <div className="idle-wave">
      <Wave id={song} />
      <small>{waves[song] ? time(waves[song].seconds) : ""}</small>
    </div>
  );
}
