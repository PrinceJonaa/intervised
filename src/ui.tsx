import {
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type KeyboardEventHandler,
} from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  AudioLines,
  CodeXml,
  Aperture,
  Workflow,
  Play,
  X,
} from "lucide-react";
import { type Service, path } from "./model";
export { catalog } from "./catalog";
export const icons = {
  Audio: AudioLines,
  Web: CodeXml,
  Visuals: Aperture,
  Systems: Workflow,
};
export function Brand() {
  return (
    <Link className="brand" to="/" aria-label="Intervised home">
      <img
        width="644"
        height="246"
        alt="Intervised"
        src="/intervised-night.svg"
      />
    </Link>
  );
}
export function Button({
  to,
  children,
  secondary = false,
}: {
  to: string;
  children: ReactNode;
  secondary?: boolean;
}) {
  return (
    <Link className={secondary ? "button secondary" : "button"} to={to}>
      {children}
      {secondary ? <ArrowUpRight /> : <ArrowRight />}
    </Link>
  );
}
export function Back({
  to = "/services",
  children = "All services",
}: {
  to?: string;
  children?: ReactNode;
}) {
  return (
    <Link className="back" to={to}>
      <ArrowLeft />
      {children}
    </Link>
  );
}
export function Kicker({ children }: { children: ReactNode }) {
  return (
    <div className="kicker">
      <i />
      {children}
    </div>
  );
}
export const servicePhotos = {
  Audio: "/photos/session-detail-small.webp",
  Visuals: "/photos/production-detail-small.webp",
} as const;
export function servicePhoto(division: Service["division"], slug: string) {
  if (slug === "portrait-photography")
    return "/photos/artist-detail-small.webp";
  if (slug === "on-location-filming") return "/photos/live-stage-small.webp";
  if (slug === "mixing-and-mastering")
    return "/photos/violin-detail-small.webp";
  return division === "Audio" || division === "Visuals"
    ? servicePhotos[division]
    : undefined;
}
export function ServiceArtwork({ service }: { service: Service }) {
  const image = servicePhoto(service.division, service.slug);
  const Icon = icons[service.division];
  return image ? (
    <img className="wide" alt="" src={image} />
  ) : (
    <div className="wide service-detail-art" aria-hidden="true">
      <Icon />
    </div>
  );
}
export function Card({ service: s }: { service: Service }) {
  const Icon = icons[s.division];
  const image = servicePhoto(s.division, s.slug);
  return (
    <Link className={image ? "card" : "card without-image"} to={path(s)}>
      {image ? (
        <img loading="lazy" className="cover" src={image} alt="" />
      ) : (
        <Icon className="service-card-icon" aria-hidden="true" />
      )}
      <div className="row">
        <span className="tag">
          <Icon />
          {s.division}
        </span>
        <span className="circle">
          <ArrowUpRight />
        </span>
      </div>
      <div>
        <h3>{s.name}</h3>
        <div className="card-location">
          {s.location}
          {s.model === "session" && <small>{s.timing}</small>}
        </div>
      </div>
    </Link>
  );
}
export function Cards({ items }: { items: Service[] }) {
  return (
    <div className="cards">
      {items.map((s) => (
        <Card key={s.slug} service={s} />
      ))}
    </div>
  );
}
export function Modal({
  label,
  children,
  onClose,
  onKeyDown,
}: {
  label: string;
  children: ReactNode;
  onClose: () => void;
  onKeyDown?: KeyboardEventHandler<HTMLDialogElement>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      aria-label={label}
      ref={ref}
      onCancel={onClose}
      onKeyDown={onKeyDown}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="modal">
        <button
          type="button"
          className="circle close"
          aria-label="Close"
          onClick={onClose}
        >
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
export function Reel() {
  const [open, set] = useState(false);
  const [failed, fail] = useState(false);
  return (
    <>
      <button
        className="reel"
        aria-haspopup="dialog"
        onClick={() => {
          set(true);
          fail(false);
        }}
      >
        <span className="play">
          <Play fill="currentColor" />
        </span>
        <span>
          Play studio reel
          <small>
            <svg
              width="66"
              height="15"
              aria-hidden="true"
              viewBox="0 0 66 16"
              stroke="currentColor"
              strokeLinecap="round"
            >
              <path d="M1 7v2m4-4v6m4-8v10m4-7v4m4-9v14m4-10v6m4-4v2m4-5v8m4-10v12m4-8v4m4-6v8m4-6v4m4-7v10m4-12v14m4-10v6m4-5v4m4-3v2" />
            </svg>
            00:18
          </small>
        </span>
      </button>
      {open && (
        <Modal label="Studio reel" onClose={() => set(false)}>
          <div className="modal-heading">
            Intervised <span> / </span> Studio reel
          </div>
          {failed ? (
            <p>
              Playback is unavailable.{" "}
              <a href="/reel.mp4" download>
                Download the reel
              </a>
            </p>
          ) : (
            <video
              controls
              playsInline
              autoPlay
              poster="/photos/artist-detail-small.webp"
              aria-label="Intervised photography reel with instrumental music"
              src="/reel.mp4"
              onError={() => fail(true)}
            >
              <track
                kind="captions"
                srcLang="en"
                label="English"
                src="/reel.vtt"
              />
            </video>
          )}
          <details>
            <summary>Visual description & credits</summary>
            <p>
              Intervised archive photography from an artist shoot, a live venue
              and a recording session. The edit cuts between the set, a violin,
              a session screen and the studio mark. Original instrumental score.
              No dialogue.
            </p>
          </details>
        </Modal>
      )}
    </>
  );
}
export function Missing() {
  return (
    <div className="wrap page">
      <Kicker>404</Kicker>
      <h1>Page not found.</h1>
      <Button to="/">Back home</Button>
    </div>
  );
}
export async function send(url: string, data: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(15000),
  });
  const json = await response.json().catch(() => null);
  if (!response.ok || !/^IV-[A-F0-9]{12}$/.test(json?.receipt ?? ""))
    throw new Error(
      json?.error || "We couldn’t confirm your request. Please try again.",
    );
  return json;
}
export function key() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

// Prevent lost keystrokes and raw form submissions before hydration completes.
const subscribe = () => () => {};
export function useInteractive() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
