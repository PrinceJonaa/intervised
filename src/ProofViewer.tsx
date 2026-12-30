import { useState } from "react";
import { Play, Expand } from "lucide-react";
import { Modal } from "./ui";
import type { Proof } from "./proof";

export function ProofViewer({
  proof,
  cover,
  compact,
}: {
  proof: Proof;
  cover?: string;
  compact?: string;
}) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [second, select] = useState(false);
  const scene = second && proof.next ? proof.next : proof;
  const live = scene.live ?? proof.live;
  return (
    <div className="proof-viewer">
      <button
        type="button"
        className={compact ? "explore-project" : "proof-open"}
        aria-label={compact ? "Explore " + compact : undefined}
        aria-haspopup="dialog"
        onClick={() => {
          select(false);
          setOpen(true);
          setFailed(false);
        }}
      >
        {compact ? (
          <>
            Explore <Play size={13} aria-hidden="true" />
          </>
        ) : (
          <>
            <img src={cover ?? proof.poster} loading="lazy" alt="" />
            <span className="proof-open-label">
              {proof.video ? <Play size={18} /> : <Expand size={18} />}{" "}
              {proof.title}
            </span>
          </>
        )}
      </button>
      {!compact && (
        <>
          <p>{proof.description}</p>
          <p className="fine">{proof.source}</p>
        </>
      )}
      {open && (
        <Modal label={compact || proof.title} onClose={() => setOpen(false)}>
          <h2>{compact || proof.title}</h2>
          {proof.next && (
            <div className="scene-switch" role="group" aria-label="Scenes">
              {[proof, proof.next].map((item, index) => (
                <button
                  type="button"
                  key={item.title}
                  aria-pressed={scene === item}
                  onClick={() => {
                    select(index === 1);
                    setFailed(false);
                  }}
                >
                  {item.title}
                </button>
              ))}
            </div>
          )}
          <div className="scene-media" key={scene.title}>
            {scene.video && !failed ? (
              <video
                aria-label={scene.title}
                src={scene.video}
                poster={scene.poster}
                controls
                muted
                playsInline
                autoPlay={
                  !proof.next ||
                  !window.matchMedia("(prefers-reduced-motion: reduce)").matches
                }
                onError={() => setFailed(true)}
              />
            ) : (
              <img src={cover ?? scene.poster} alt={scene.description} />
            )}
          </div>
          {failed && <p role="status">Video unavailable. Showing a still.</p>}
          <p aria-live="polite">{scene.description}</p>
          <p className="fine">{scene.source}</p>
          {live && (
            <a
              className="text-link"
              target="_blank"
              rel="noopener noreferrer"
              href={live}
            >
              {scene.live?.endsWith("/members/jona")
                ? "Play the game"
                : "Open live site"}{" "}
              (new tab)
            </a>
          )}
        </Modal>
      )}
    </div>
  );
}
