import {titles,packages} from "./discovery";
import {choices,priceLabel} from "./serviceMenu"
import {useSessions} from "./studioSessions"
import {offers} from "./offers"
import { useNear } from "./useNear";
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
  Play,
  X,
} from "lucide-react";
import { type Service, path } from "./model";
import { films, type Film } from "./films";
import { serviceCovers } from "./serviceCovers";
export { catalog } from "./catalog";
export {icons} from "./StudioIcons";
import {icons,serviceIcons} from "./StudioIcons";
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
      {secondary ? <ArrowUpRight aria-hidden="true" /> : <ArrowRight />}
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
const servicePhotos: Record<string, string> = {
  "complete-song":"session-playback","artwork":"curated-s-event-poster","music-video":"live-stage","lessons":"violin-detail","artist-website":"artist-detail","local-ai-setup":"session-edit","technical-research":"production-detail","computer-troubleshooting":"session-detail","api-integration":"session-playback","website-maintenance":"production-detail","dns-email-configuration":"session-edit","ai-agent-mcp-integration":"lighting-set",
  "portrait-photography": "curated-s-genesis-flowers",
  "on-location-filming": "curated-s-rose-live-vocal",
  "short-form-video-editing": "curated-s-mel-low-angle",
  "youtube-episode-editing": "lighting-set",
  "ai-video-enhancement": "street-duo",
  "landing-page": "band-stoop",
};
export function servicePhoto(division: Service["division"], slug: string) {
  if (serviceCovers[slug]) return serviceCovers[slug];
  const name =
    servicePhotos[slug] ??
    (division === "Visuals" ? "lighting-set" : undefined);
  return name ? "/photos/" + name + "-small.webp" : undefined;
}
export function ServiceArtwork({ service }: { service: Service }) {
  const image = servicePhoto(service.division, service.slug);
  const Icon = icons[service.division];
  return image ? (
    <img className="wide" alt="" src={image} />
  ) : (
    <div className="wide service-detail-art" aria-hidden="true">
      <Icon aria-hidden="true" />
    </div>
  );
}
export function Card({
  service: s,
  ready = true, rate,query,choice,choiceName,
}: {
  service: Service;
  ready?: boolean;choice?:string;choiceName?:string;rate?:string;query?:string;
}) {
  const Icon = serviceIcons[s.slug] ?? icons[s.division];
  const image = servicePhoto(s.division, s.slug);
  return (
    <Link
      data-division={s.division}
      className={image ? "card" : "card without-image"}
      to={path(s)+(choice?"?item="+encodeURIComponent(choice):query?"?q="+encodeURIComponent(query):"")}
    >
      {image ? (
        <img
          loading="lazy"
          className="cover"
          src={ready ? image : undefined}
          alt=""
        />
      ) : (
        <Icon className="service-card-icon" aria-hidden="true" />
      )}
      <div className="row">
        <span className="tag">
          <Icon aria-hidden="true" />
          {s.division}
        </span>
        <span className="circle">
          <ArrowUpRight aria-hidden="true" />
        </span>
      </div>
      <div>
        <h3>{choiceName || titles[s.slug] || s.name}</h3>
        {titles[s.slug] && !choice && <span className="service-term">{s.name}</span>}
        <div className="card-location">
          {rate || s.location}
        </div>
      </div>
    </Link>
  );
}
export function Cards({
  items,
  defer = false,search,focusItems,
}: {
  items: Service[];
  focusItems?:string[];defer?: boolean;search?:string;
}) {
  const { root, ready } = useNear(defer);
  const {catalog,store}=useSessions();
  return (
    <div ref={root} className="cards">
      {items.map((s) => {
        const list=choices(s.slug,store?catalog:offers);
        const term=search?.trim().toLowerCase();
        const match=term ? list.find(i=>packages[i.slug]?.toLowerCase().includes(term)||i.name.toLowerCase().includes(term)) : list.find(i=>focusItems?.includes(i.slug));
        const pick=match && match!==list[0] ? match : undefined;
        return <Card key={s.slug} service={s} ready={ready} query={search} choice={pick?.slug} choiceName={pick && (packages[pick.slug] || pick.name)} rate={priceLabel(pick?[pick]:list)} />;
      })}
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
export function Reel({ film = films.reel }: { film?: Film }) {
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
          {film.action}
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
            {film.duration}
          </small>
        </span>
      </button>
      {open && (
        <Modal label={film.title} onClose={() => set(false)}>
          <div className="modal-heading">{film.title}</div>
          {failed ? (
            <p>
              Playback is unavailable.{" "}
              <a href={film.src} download>
                Download the reel
              </a>
            </p>
          ) : (
            <video
              controls
              playsInline
              autoPlay
              poster={film.poster}
              aria-label={film.title}
              src={film.src}
              onError={() => fail(true)}
            >
              <track
                kind="captions"
                srcLang="en"
                label="English"
                src={film.captions}
              />
            </video>
          )}
          <details>
            <summary>Visual description & credits</summary>
            <p>{film.description}</p>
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
