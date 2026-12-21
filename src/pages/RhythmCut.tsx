import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  ArrowUpRight,
  Maximize,
  Minimize,
  Film,
  ArrowLeft,
  FolderOpen,
  Clapperboard,
} from "lucide-react";
import { rhythm as app, verifyRelease } from "../systems";
import { upload } from "../mediaRequest";
export function RhythmCard({ guide = false }: { guide?: boolean }) {
  return (
    <article className="rc-feature">
      <div>
        <small>01 / VIDEO STUDIO · v{app.release.version}</small>
        {guide ? (
          <h1>
            Rhythm<em>Cut</em>
          </h1>
        ) : (
          <h2>
            Rhythm<em>Cut</em>
          </h2>
        )}
        <p>Turn multiple takes into one beat-synced video.</p>
        <div className="row actions">
          <a className="button" href={app.workspace}>
            Open RhythmCut <ArrowUpRight size={17} />
          </a>
          <Link className="text-link" to={app.docs}>
            How it works
          </Link>
        </div>
      </div>
      <div className="rc-score" aria-hidden="true">
        {Array.from({ length: 48 }, (_, i) => (
          <i
            key={i}
            style={{
              height:
                12 +
                Math.abs(Math.cos(i * 0.27) * Math.sin(i * 1.91)) * 85 +
                "%",
            }}
          />
        ))}
      </div>
    </article>
  );
}
export function Guide() {
  return (
    <div className="wrap page">
      <Link className="text-link" to="/systems">
        ← Systems
      </Link>
      <RhythmCard guide />
      <section className="rc-guide" id="guide">
        <div>
          <h2>First cut</h2>
          <ol>
            {app.operations.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
          <p>
            Choose <strong>Open projects</strong> to resume on this device. The
            editor saves in your browser. Keep your original files and export a
            copy before clearing storage.
          </p>
        </div>
        <div>
          <h2>On your device</h2>
          <p>{app.device}</p>
          <p>{app.permissions}</p>
          <p>
            On a phone, start with short takes. If storage, capture or downloads
            are blocked,{" "}
            <a
              className="text-link"
              href={app.url}
              target="_blank"
              rel="noreferrer"
            >
              open the standalone editor ↗
            </a>
            . That tab may have a separate project library.
          </p>
        </div>
        <div>
          <h2>After export</h2>
          <p>
            Save your film to this device first. Use Outputs in the workspace to
            check the video. Members can send a copy up to 12 MiB to private
            media. Publishing is a separate decision.
          </p>
          <Link className="text-link" to={app.support}>
            Get project support ↗
          </Link>
        </div>
      </section>
    </div>
  );
}
function Output() {
  const [src, setSrc] = useState(""),
    [file, choose] = useState<File>(),
    [note, say] = useState(""),
    [busy, wait] = useState(false),
    [ready, setReady] = useState(false);
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  async function send(title: string) {
    if (!file || !ready || busy || file.size > 12582912) return;
    wait(true);
    try {
      const r = await fetch("/api/session", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "status" }),
      });
      if (!r.ok || !(await r.json()).signedIn) {
        say(
          "Sign in through Account before sending. Your video stays on this device.",
        );
        return;
      }
      const checksum = Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
        ),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
      const form = new FormData();
      form.set("clip", file);
      form.set("title", title);
      form.set("kind", "clip");
      form.set("checksum", checksum);
      const result = await upload(form, say);
      const { items } = JSON.parse(await result.text());
      if (!items.some((x: { checksum: string }) => x.checksum === checksum))
        throw Error();
      say("Verified in private media. No public copy was created.");
    } catch {
      say(
        "Could not confirm storage. Check Account and retry with the same file.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <h2 id="outputs-title">Outputs</h2>
      <p>
        Choose the video you saved from RhythmCut. Preview stays on this device.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(String(new FormData(e.currentTarget).get("title")));
        }}
      >
        <fieldset disabled={busy}>
          <label>
            Exported video
            <input
              type="file"
              accept="video/mp4,video/webm"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setReady(false);
                setSrc("");
                choose(undefined);
                say("");
                if (!f) return;
                if (!["video/mp4", "video/webm"].includes(f.type) || !f.size) {
                  say("Choose a playable MP4 or WebM.");
                  return;
                }
                choose(f);
              }}
            />
          </label>
          {file && src && (
            <>
              <video
                controls
                playsInline
                src={src}
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  if (
                    !v.videoWidth ||
                    !Number.isFinite(v.duration) ||
                    v.duration <= 0
                  ) {
                    say("Video duration or dimensions unavailable.");
                    return;
                  }
                  setReady(true);
                  say(
                    v.videoWidth +
                      " × " +
                      v.videoHeight +
                      " · " +
                      v.duration.toFixed(2) +
                      " s · " +
                      (file.size / 1048576).toFixed(2) +
                      " MiB",
                  );
                }}
                onError={() => {
                  setReady(false);
                  say("This browser cannot preview this export.");
                }}
              />
              {file.size > 12582912 ? (
                <p>
                  Keep the original locally. Private uploads currently support
                  up to 12 MiB.
                </p>
              ) : (
                <>
                  <label>
                    Private clip title
                    <input
                      name="title"
                      required
                      maxLength={120}
                      defaultValue="RhythmCut · First cut"
                    />
                  </label>
                  <button disabled={!ready} className="button">
                    Save to private media
                  </button>
                </>
              )}
            </>
          )}
        </fieldset>
      </form>
      <p role="status">{note}</p>
      <a className="text-link" href="/account" target="_blank" rel="noreferrer">
        Account ↗
      </a>
    </>
  );
}
export function Studio() {
  const [state, set] = useState<"checking" | "open" | "failed">("checking"),
    [attempt, retry] = useState(0),
    [full, expand] = useState(false),
    [note, say] = useState("");
  const dialog = useRef<HTMLDialogElement>(null),
    host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    let active = true;
    const timeout = setTimeout(() => ctrl.abort(), 10000);
    document.querySelector<HTMLAudioElement>("audio[data-radio]")?.pause();
    const radio = document.querySelector<HTMLAudioElement>("audio[data-radio]");
    const quiet = () => radio?.pause();
    radio?.addEventListener("play", quiet);
    const change = () => expand(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", change);
    verifyRelease(ctrl.signal)
      .then(() => {
        if (active) set("open");
      })
      .catch(() => {
        if (active) set("failed");
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      radio?.removeEventListener("play", quiet);
      ctrl.abort();
      clearTimeout(timeout);
      document.removeEventListener("fullscreenchange", change);
    };
  }, [attempt]);
  return (
    <div ref={host} className="rc-studio">
      <nav aria-label="Editor controls">
        <Link to={app.details} aria-label="Back to RhythmCut guide">
          <ArrowLeft size={19} />
          <span>Guide</span>
        </Link>
        <h1>RhythmCut</h1>
        <button onClick={() => dialog.current?.showModal()}>
          <FolderOpen size={18} /> Outputs
        </button>
        <a
          href={app.url}
          target="_blank"
          rel="noreferrer"
          aria-label="Open standalone editor in a new tab"
        >
          <ArrowUpRight size={20} />
        </a>
        <button
          aria-label={full ? "Exit fullscreen" : "Enter fullscreen"}
          onClick={async () => {
            try {
              if (document.fullscreenElement) await document.exitFullscreen();
              else await host.current!.requestFullscreen();
            } catch {
              say("Use the standalone tab for more space.");
            }
          }}
        >
          {full ? <Minimize size={17} /> : <Maximize size={17} />}
        </button>
      </nav>
      {note && (
        <button className="rc-note" onClick={() => say("")}>
          {note} ×
        </button>
      )}
      {state === "open" ? (
        <iframe
          title="RhythmCut video editor"
          src={app.url}
          referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-same-origin allow-downloads allow-forms allow-modals"
          allow="camera https://princejona.me; microphone https://princejona.me; fullscreen https://princejona.me"
        />
      ) : (
        <div className="rc-wait" role="status">
          {state === "checking" ? (
            <>
              <Clapperboard />
              Checking editor release…
            </>
          ) : (
            <>
              <Film />
              <h2>Editor unavailable</h2>
              <p>
                We couldn’t verify the current release. Your projects haven’t
                been changed.
              </p>
              <button
                className="button"
                onClick={() => {
                  set("checking");
                  retry(attempt + 1);
                }}
              >
                Try again
              </button>
              <a
                className="text-link"
                target="_blank"
                rel="noreferrer"
                href={app.url}
              >
                Open upstream editor ↗
              </a>
            </>
          )}
        </div>
      )}
      <dialog
        aria-labelledby="outputs-title"
        ref={dialog}
        className="rc-output"
        onClose={() => dialog.current?.querySelector("video")?.pause()}
      >
        <button className="text-link" onClick={() => dialog.current?.close()}>
          Close outputs ×
        </button>
        <Output />
      </dialog>
    </div>
  );
}
